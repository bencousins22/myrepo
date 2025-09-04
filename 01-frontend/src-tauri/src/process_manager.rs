use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::{Child, Command};
use tokio::sync::mpsc;
use tokio::task;
use tokio::time;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[allow(dead_code)] // Not currently used directly
pub struct ExecuteCommandRequest {
    pub command: String,
    pub cwd: Option<String>,
    pub env_vars: Option<HashMap<String, String>>,
    pub timeout_seconds: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[allow(dead_code)] // Not currently used directly
pub struct ProcessInfo {
    pub id: String,
    pub command: String,
    pub args: Vec<String>,
    pub cwd: String,
    pub env_vars: HashMap<String, String>,
    pub start_time: u64,
    pub status: ProcessStatus,
    pub exit_code: Option<i32>,
    pub execution_time: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[allow(dead_code)] // Not currently used directly
pub enum ProcessStatus {
    Running,
    Completed,
    Failed,
    Killed,
    TimedOut,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[allow(dead_code)] // Not currently used directly
pub struct CommandOutput {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: Option<i32>,
    pub execution_time_ms: u64,
}

#[allow(dead_code)] // Not currently used directly
pub struct ProcessManager {
    processes: Arc<Mutex<HashMap<String, ProcessHandle>>>,
    thread_pool: tokio::runtime::Handle,
}

#[allow(dead_code)] // Not currently used directly
struct ProcessHandle {
    child: Child,
    start_time: Instant,
    timeout_duration: Option<Duration>,
    _abort_handle: tokio::task::AbortHandle,
}

#[allow(dead_code)] // Methods are not currently used directly
impl ProcessManager {
    pub fn new() -> Self {
        Self {
            processes: Arc::new(Mutex::new(HashMap::new())),
            thread_pool: tokio::runtime::Handle::current(),
        }
    }

    pub async fn execute_command(
        &self,
        request: ExecuteCommandRequest,
    ) -> Result<CommandOutput, String> {
        let process_id = Uuid::new_v4().to_string();
        let start_time = Instant::now();

        // Parse command
        let (command, args) = self.parse_command(&request.command)?;

        // Build command
        let mut cmd = Command::new(&command);
        cmd.args(&args)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        // Set working directory
        if let Some(cwd) = &request.cwd {
            cmd.current_dir(cwd);
        }

        // Set environment variables
        if let Some(env_vars) = &request.env_vars {
            for (key, value) in env_vars {
                cmd.env(key, value);
            }
        }

        // Spawn process
        let mut child = cmd.spawn()
            .map_err(|e| format!("Failed to spawn process: {}", e))?;

        // Get stdout and stderr
        let stdout = child.stdout.take()
            .ok_or("Failed to capture stdout")?;
        let stderr = child.stderr.take()
            .ok_or("Failed to capture stderr")?;

        // Create channels for output
        let (tx_stdout, mut rx_stdout) = mpsc::channel(100);
        let (tx_stderr, mut rx_stderr) = mpsc::channel(100);

        // Spawn tasks to read output
        let stdout_task = task::spawn(async move {
            let mut reader = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let _ = tx_stdout.send(line).await;
            }
        });

        let stderr_task = task::spawn(async move {
            let mut reader = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let _ = tx_stderr.send(line).await;
            }
        });

        // Collect output with timeout
        let timeout_duration = request.timeout_seconds
            .map(Duration::from_secs)
            .unwrap_or(Duration::from_secs(30));

        let mut stdout_lines = Vec::new();
        let mut stderr_lines = Vec::new();
        let mut timed_out = false;

        let result = time::timeout(timeout_duration, async {
            loop {
                tokio::select! {
                    Some(line) = rx_stdout.recv() => {
                        stdout_lines.push(line);
                    }
                    Some(line) = rx_stderr.recv() => {
                        stderr_lines.push(line);
                    }
                    else => break,
                }
            }

            // Wait for process to complete
            child.wait().await
        }).await;

        // Clean up tasks
        stdout_task.abort();
        stderr_task.abort();

        let exit_status = match result {
            Ok(Ok(status)) => status,
            Ok(Err(e)) => return Err(format!("Process error: {}", e)),
            Err(_) => {
                // Timeout - kill process
                let _ = child.kill().await;
                timed_out = true;
                std::process::ExitStatus::default() // This is not ideal but works for our purpose
            }
        };

        let execution_time = start_time.elapsed().as_millis() as u64;

        let output = CommandOutput {
            stdout: stdout_lines.join("\n"),
            stderr: stderr_lines.join("\n"),
            exit_code: exit_status.code(),
            execution_time_ms: execution_time,
        };

        // Store process info
        let process_info = ProcessInfo {
            id: process_id,
            command: command.clone(),
            args: args.clone(),
            cwd: request.cwd.unwrap_or_else(|| std::env::current_dir()
                .map(|p| p.to_string_lossy().to_string())
                .unwrap_or_default()),
            env_vars: request.env_vars.unwrap_or_default(),
            start_time: std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_secs(),
            status: if timed_out {
                ProcessStatus::TimedOut
            } else if exit_status.success() {
                ProcessStatus::Completed
            } else {
                ProcessStatus::Failed
            },
            exit_code: exit_status.code(),
            execution_time: Some(execution_time),
        };

        // Store in processes map (with cleanup)
        {
            let mut processes = self.processes.lock().unwrap();
            processes.insert(process_info.id.clone(), ProcessHandle {
                child,
                start_time,
                timeout_duration: Some(timeout_duration),
                _abort_handle: tokio::task::spawn(async {}).abort_handle(),
            });

            // Cleanup old processes
            processes.retain(|_, _handle| {
                start_time.elapsed() < Duration::from_secs(3600) // Keep for 1 hour
            });
        }

        Ok(output)
    }

    pub async fn kill_process(&self, process_id: &str) -> Result<(), String> {
        let mut processes = self.processes.lock().unwrap();

        if let Some(mut handle) = processes.remove(process_id) {
            handle.child.kill().await
                .map_err(|e| format!("Failed to kill process: {}", e))?;
        }

        Ok(())
    }

    pub fn get_process_info(&self, process_id: &str) -> Option<ProcessInfo> {
        let processes = self.processes.lock().unwrap();
        processes.get(process_id).map(|handle| {
            // This is a simplified version - in reality you'd track more state
            ProcessInfo {
                id: process_id.to_string(),
                command: "unknown".to_string(),
                args: vec![],
                cwd: "/".to_string(),
                env_vars: HashMap::new(),
                start_time: 0,
                status: ProcessStatus::Running,
                exit_code: None,
                execution_time: Some(handle.start_time.elapsed().as_millis() as u64),
            }
        })
    }

    pub fn list_processes(&self) -> Vec<ProcessInfo> {
        let processes = self.processes.lock().unwrap();
        processes.keys()
            .filter_map(|id| self.get_process_info(id))
            .collect()
    }

    fn parse_command(&self, command: &str) -> Result<(String, Vec<String>), String> {
        let parts: Vec<&str> = command.split_whitespace().collect();

        if parts.is_empty() {
            return Err("Empty command".to_string());
        }

        let cmd = parts[0].to_string();
        let args = parts[1..].iter().map(|s| s.to_string()).collect();

        Ok((cmd, args))
    }
}

impl Default for ProcessManager {
    fn default() -> Self {
        Self::new()
    }
}