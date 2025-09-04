use serde::{Deserialize, Serialize};
use std::process::Stdio;
use tauri::{State, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::net::TcpStream;
use tokio::time::{timeout, Duration};
use log::{info, warn, error};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerStatus {
    pub running: bool,
    pub url: String,
    pub livekit_url: Option<String>,
    pub process_id: Option<u32>,
    pub uptime: Option<u64>,
    pub memory_usage: Option<u64>,
    pub cpu_usage: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerConfig {
    pub host: String,
    pub port: u16,
    pub profile: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackendConfig {
    pub startup_command: String,
    pub working_directory: String,
    pub host: String,
    pub port: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProcessMetrics {
    // Align with frontend expectations
    pub start_time: u64,
    pub total_output_lines: u64,
    pub error_count: u64,
    pub warning_count: u64,
    pub last_activity: u64,
    pub memory_peak: u64,
    pub cpu_average: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TerminalOutput {
    pub id: String,
    pub timestamp: u64,
    pub content: String,
    pub output_type: String,
    pub ansi_formatted: bool,
    pub process_id: Option<String>,
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MobileConfig {
    pub qr_code_ascii: Option<String>,
    pub server_url: Option<String>,
    pub livekit_url: Option<String>,
    pub connection_urls: Vec<String>,
    pub startup_success: bool,
    pub error_message: Option<String>,
}

#[tauri::command]
pub async fn start_01_server(
    config: ServerConfig,
    state: State<'_, crate::AppState>,
    window: tauri::Window,
) -> Result<ServerStatus, String> {
    info!("Starting 01 server on {}:{}", config.host, config.port);

    // Check if server is already running
    {
        let status_guard = state.server_status.lock().unwrap();
        if status_guard.running {
            return Err("Server is already running".to_string());
        }
    }

    // Build the command to start the server using Poetry
    let mut cmd = Command::new("poetry");
    cmd.arg("run")
        .arg("python")
        .arg("main.py")
        .arg("run")
        .arg("--server")
        .arg("light")
        .arg("--server-host")
        .arg(&config.host)
        .arg("--server-port")
        .arg(config.port.to_string())
        .arg("--multimodal")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        // Clear conflicting environment variables
        .env_remove("PYTHONHOME")
        .env_remove("PYTHONPATH")
        // Set working directory to ensure proper path resolution
        .current_dir("/home/jamie/jamie/jamie_01/01/software");

    // Spawn the process
    match cmd.spawn() {
        Ok(child) => {
            let process_id = child.id();

            // Update server status
            let mut status_guard = state.server_status.lock().unwrap();
            let server_status = ServerStatus {
                running: true,
                url: format!("http://{}:{}", config.host, config.port),
                livekit_url: None,
                process_id: process_id,
                uptime: Some(0),
                memory_usage: None,
                cpu_usage: None,
            };
            *status_guard = server_status.clone();

            // Store the child process
            *state.server_process.lock().unwrap() = Some(child);

            info!("01 server started successfully with PID {:?}", process_id);
            // Emit server status event
            let _ = window.emit("server-status", &server_status);
            Ok(server_status)
        }
        Err(e) => {
            error!("Failed to start 01 server: {}", e);
            Err(format!("Failed to start server: {}", e))
        }
    }
}

#[tauri::command]
pub async fn stop_01_server(state: State<'_, crate::AppState>, window: tauri::Window) -> Result<(), String> {
    info!("Stopping 01 server");

    // Get the process
    let child = {
        let mut process_guard = state.server_process.lock().unwrap();
        process_guard.take()
    };
    
    if let Some(mut process) = child {
        // Kill the process
        match process.kill().await {
            Ok(_) => {
                info!("01 server stopped successfully");
                // Update server status
                let mut status_guard = state.server_status.lock().unwrap();
                *status_guard = ServerStatus {
                    running: false,
                    url: String::new(),
                    livekit_url: None,
                    process_id: None,
                    uptime: None,
                    memory_usage: None,
                    cpu_usage: None,
                };
                // Emit server status event
                let current = state.server_status.lock().unwrap().clone();
                let _ = window.emit("server-status", &current);
                Ok(())
            }
            Err(e) => {
                error!("Failed to stop 01 server: {}", e);
                Err(format!("Failed to stop server: {}", e))
            }
        }
    } else {
        Err("No server process found".to_string())
    }
}

#[tauri::command]
pub async fn restart_server(state: State<'_, crate::AppState>, window: tauri::Window) -> Result<(), String> {
    info!("Restarting 01 server");

    // Stop the current server
    stop_01_server(state.clone(), window.clone()).await?;

    // Wait a moment
    tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;

    // Start the server again with default settings
    let config = ServerConfig {
        host: "localhost".to_string(),
        port: 10101,
        profile: "default.py".to_string(),
    };
    let _result = start_01_server(config, state, window).await?;
    Ok(())
}

#[tauri::command]
pub async fn get_server_status(state: State<'_, crate::AppState>) -> Result<ServerStatus, String> {
    let mut status = state.server_status.lock().unwrap().clone();

    // Determine host/port from stored URL if available
    let (host, port) = if let Some(stripped) = status.url.strip_prefix("http://") {
        let parts: Vec<&str> = stripped.split(':').collect();
        if parts.len() == 2 {
            let h = parts[0].to_string();
            let p = parts[1].parse::<u16>().unwrap_or(10100);
            (h, p)
        } else {
            ("localhost".to_string(), 10100)
        }
    } else if !status.url.is_empty() {
        // Try without scheme
        let parts: Vec<&str> = status.url.split(':').collect();
        if parts.len() == 2 {
            let h = parts[0].to_string();
            let p = parts[1].parse::<u16>().unwrap_or(10100);
            (h, p)
        } else {
            ("localhost".to_string(), 10100)
        }
    } else {
        ("localhost".to_string(), 10100)
    };

    // Auto-detect backend running status
    let is_running = detect_backend_running(&host, port).await;
    if status.running != is_running {
        warn!("Server status mismatch: stored={}, detected={}", status.running, is_running);
        status.running = is_running;
        // Update stored status
        *state.server_status.lock().unwrap() = status.clone();
    }

    Ok(status)
}

#[tauri::command]
pub async fn get_process_metrics(state: State<'_, crate::AppState>) -> Result<Option<ProcessMetrics>, String> {
    let metrics = state.process_metrics.lock().unwrap().clone();
    if metrics.is_some() {
        return Ok(metrics);
    }

    // Provide a minimal default when server is running so the UI can render
    let status = state.server_status.lock().unwrap().clone();
    if status.running {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs();
        let defaults = ProcessMetrics {
            start_time: now.saturating_sub(60),
            total_output_lines: 0,
            error_count: 0,
            warning_count: 0,
            last_activity: now,
            memory_peak: 0,
            cpu_average: 0.0,
        };
        return Ok(Some(defaults));
    }

    Ok(None)
}

pub async fn detect_backend_running(host: &str, port: u16) -> bool {
    let addr = format!("{}:{}", host, port);
    match timeout(Duration::from_secs(5), TcpStream::connect(&addr)).await {
        Ok(Ok(_)) => {
            info!("Backend server detected running on {}", addr);
            true
        }
        _ => {
            warn!("Backend server not detected on {}", addr);
            false
        }
    }
}

#[tauri::command]
pub async fn auto_start_backend(state: State<'_, crate::AppState>, window: tauri::Window) -> Result<(), String> {
    let config = BackendConfig {
        startup_command: "unset PYTHONHOME && unset PYTHONPATH && source /home/jamie/jamie/jamie_01/01/software/.venv/bin/activate && poetry run 01 --server livekit --expose --qr".to_string(),
        working_directory: "/home/jamie/jamie/jamie_01/01/software".to_string(),
        host: "localhost".to_string(),
        port: 10100,
    };

    // Check if already running
    if detect_backend_running(&config.host, config.port).await {
        // Emit success event with empty config since server is already running
        let _ = window.emit("mobile-config-update", MobileConfig {
            qr_code_ascii: None,
            server_url: Some(format!("http://{}:{}", config.host, config.port)),
            livekit_url: None,
            connection_urls: vec![format!("http://{}:{}", config.host, config.port)],
            startup_success: true,
            error_message: None,
        });
        // Emit status event
        let current = state.server_status.lock().unwrap().clone();
        let _ = window.emit("server-status", &current);
        return Ok(());
    }

    info!("Auto-starting backend server with command: {}", config.startup_command);

    // Run the startup command with environment isolation
    match Command::new("sh")
        .arg("-c")
        .arg(&config.startup_command)
        .current_dir(&config.working_directory)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        // Clear conflicting environment variables
        .env_remove("PYTHONHOME")
        .env_remove("PYTHONPATH")
        .spawn()
    {
        Ok(mut child) => {
            let stdout = child.stdout.take().unwrap();
            let stderr = child.stderr.take().unwrap();

            let mut stdout_reader = BufReader::new(stdout).lines();
            let mut stderr_reader = BufReader::new(stderr).lines();

            let mut captured_output = String::new();
            let mut lines_read = 0;
            let max_lines = 1000; // Prevent infinite reading

            // Capture output for up to 30 seconds or until we get enough info
            let capture_timeout = Duration::from_secs(30);
            let start_time = std::time::Instant::now();

            loop {
                if start_time.elapsed() > capture_timeout || lines_read >= max_lines {
                    break;
                }

                tokio::select! {
                    line = stdout_reader.next_line() => {
                        match line {
                            Ok(Some(line)) => {
                                info!("Backend stdout: {}", line);
                                captured_output.push_str(&line);
                                captured_output.push('\n');
                                lines_read += 1;
                            }
                            _ => break,
                        }
                    }
                    line = stderr_reader.next_line() => {
                        match line {
                            Ok(Some(line)) => {
                                warn!("Backend stderr: {}", line);
                                captured_output.push_str(&line);
                                captured_output.push('\n');
                                lines_read += 1;
                            }
                            _ => break,
                        }
                    }
                    _ = tokio::time::sleep(Duration::from_millis(100)) => {
                        // Check if process has exited
                        if let Ok(Some(_)) = child.try_wait() {
                            break;
                        }
                    }
                }
            }

            // Parse the captured output for mobile config
            let mobile_config = parse_mobile_config(&captured_output);

            // Wait a bit more for the server to fully start
            tokio::time::sleep(Duration::from_secs(3)).await;

            // Check if it's now running
            let is_running = detect_backend_running(&config.host, config.port).await;

            if is_running {
                info!("Backend server auto-started successfully");

                // Update mobile config with success status
                let mut final_config = mobile_config;
                final_config.startup_success = true;
                if final_config.server_url.is_none() {
                    final_config.server_url = Some(format!("http://{}:{}", config.host, config.port));
                }
                if final_config.connection_urls.is_empty() {
                    final_config.connection_urls.push(format!("http://{}:{}", config.host, config.port));
                }

                // Emit the mobile config to frontend
                let _ = window.emit("mobile-config-update", final_config.clone());

                // Update status and emit
                {
                    let mut st = state.server_status.lock().unwrap();
                    st.running = true;
                    st.url = format!("http://{}:{}", config.host, config.port);
                }
                let updated = state.server_status.lock().unwrap().clone();
                let _ = window.emit("server-status", &updated);

                // Detach the process so it runs independently
                drop(child);
                Ok(())
            } else {
                warn!("Backend server failed to start or is not responding");

                // Update mobile config with failure status
                let mut final_config = mobile_config;
                final_config.startup_success = false;
                final_config.error_message = Some("Server failed to start or is not responding".to_string());

                // Emit the failure config to frontend
                let _ = window.emit("mobile-config-update", final_config.clone());

                // Kill the process if it's still running
                let _ = child.kill().await;
                Err("Backend server failed to start".to_string())
            }
        }
        Err(e) => {
            error!("Failed to execute backend startup command: {}", e);

            // Emit error config to frontend
            let _ = window.emit("mobile-config-update", MobileConfig {
                qr_code_ascii: None,
                server_url: None,
                livekit_url: None,
                connection_urls: Vec::new(),
                startup_success: false,
                error_message: Some(format!("Failed to execute startup command: {}", e)),
            });

            Err(format!("Failed to start backend: {}", e))
        }
    }
}

fn parse_mobile_config(output: &str) -> MobileConfig {
    // Extract URLs
    let url_re = regex::Regex::new(r"https?://[^\s]+").unwrap();
    let ws_re = regex::Regex::new(r"wss?://[^\s]+").unwrap();

    let mut http_urls: Vec<String> = url_re
        .find_iter(output)
        .map(|m| m.as_str().to_string())
        .collect();
    http_urls.dedup();

    let mut ws_urls: Vec<String> = ws_re
        .find_iter(output)
        .map(|m| m.as_str().to_string())
        .collect();
    ws_urls.dedup();

    let server_url = http_urls.first().cloned();
    let livekit_url = ws_urls.first().cloned();

    // Optional: Try to capture ASCII QR blocks (lines with heavy block characters)
    let qr_ascii = {
        let has_blocks = output.contains('█') || output.contains('▓') || output.contains("###");
        if has_blocks {
            // Heuristic: capture up to 25 lines around the first block character
            let lines: Vec<&str> = output.lines().collect();
            let mut start = None;
            for (i, l) in lines.iter().enumerate() {
                if l.contains('█') || l.contains('▓') || l.to_lowercase().contains("qr") {
                    start = Some(i.saturating_sub(5));
                    break;
                }
            }
            if let Some(s) = start {
                let end = (s + 30).min(lines.len());
                Some(lines[s..end].join("\n"))
            } else { None }
        } else { None }
    };

    MobileConfig {
        qr_code_ascii: qr_ascii,
        server_url,
        livekit_url,
        connection_urls: http_urls,
        startup_success: false,
        error_message: None,
    }
}
