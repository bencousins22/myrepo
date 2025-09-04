use serde::{Deserialize, Serialize};
use std::collections::{HashMap, VecDeque};
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use tauri::{Emitter, State};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, Command};
use tokio::sync::mpsc;
use tokio::task;
use uuid::Uuid;

// Import security and process management types
use crate::security::SecurityConfig;
use crate::process_manager::{ProcessManager, ExecuteCommandRequest};
use crate::event_system::TerminalEventEmitter;

// Basic terminal operations without complex sub-modules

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
pub struct TerminalSession {
    pub id: String,
    pub process_id: Option<String>,
    pub cwd: String,
    pub env_vars: HashMap<String, String>,
    pub created_at: u64,
    pub last_activity: u64,
    pub is_active: bool,
}


#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExecuteCommandResponse {
    pub success: bool,
    pub output: String,
    pub error_output: String,
    pub exit_code: Option<i32>,
    pub execution_time_ms: u64,
    pub process_id: String,
}

pub struct TerminalState {
    pub sessions: Arc<Mutex<HashMap<String, TerminalSession>>>,
    pub process_manager: Arc<ProcessManager>,
    pub security_config: Arc<SecurityConfig>,
    pub event_emitter: Arc<TerminalEventEmitter>,
}

impl Default for TerminalState {
    fn default() -> Self {
        Self {
            sessions: Arc::new(Mutex::new(HashMap::new())),
            process_manager: Arc::new(ProcessManager::new()),
            security_config: Arc::new(SecurityConfig::default()),
            event_emitter: Arc::new(TerminalEventEmitter::new()),
        }
    }
}

#[tauri::command]
pub async fn execute_terminal_command(
    request: ExecuteCommandRequest,
    window: tauri::Window,
    state: State<'_, TerminalState>,
) -> Result<ExecuteCommandResponse, String> {
    let start_time = std::time::Instant::now();

    // Validate command
    state.security_config.validate_command(&request.command)?;

    // Create process ID
    let process_id = Uuid::new_v4().to_string();

    // Execute command
    let result = state.process_manager.execute_command(request).await;

    let execution_time = start_time.elapsed().as_millis() as u64;

    match result {
        Ok(output) => {
            let response = ExecuteCommandResponse {
                success: output.exit_code == Some(0),
                output: output.stdout,
                error_output: output.stderr,
                exit_code: output.exit_code,
                execution_time_ms: execution_time,
                process_id: process_id.clone(),
            };

            // Emit event to frontend
            let _ = window.emit("terminal-output", &response.output);

            if !response.error_output.is_empty() {
                let _ = window.emit("terminal-error", &response.error_output);
            }

            Ok(response)
        }
        Err(e) => {
            let error_msg = format!("Command execution failed: {}", e);
            let _ = window.emit("terminal-error", &error_msg);

            Ok(ExecuteCommandResponse {
                success: false,
                output: String::new(),
                error_output: error_msg,
                exit_code: Some(1),
                execution_time_ms: execution_time,
                process_id,
            })
        }
    }
}

#[tauri::command]
pub async fn create_terminal_session(
    cwd: Option<String>,
    env_vars: Option<HashMap<String, String>>,
    state: State<'_, TerminalState>,
) -> Result<String, String> {
    let session_id = Uuid::new_v4().to_string();
    let cwd = cwd.unwrap_or_else(|| std::env::current_dir()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|_| "/".to_string()));

    let session = TerminalSession {
        id: session_id.clone(),
        process_id: None,
        cwd,
        env_vars: env_vars.unwrap_or_default(),
        created_at: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs(),
        last_activity: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs(),
        is_active: true,
    };

    let mut sessions = state.sessions.lock().unwrap();
    sessions.insert(session_id.clone(), session);

    Ok(session_id)
}

#[tauri::command]
pub async fn get_terminal_sessions(
    state: State<'_, TerminalState>,
) -> Result<Vec<TerminalSession>, String> {
    let sessions = state.sessions.lock().unwrap();
    Ok(sessions.values().cloned().collect())
}

#[tauri::command]
pub async fn kill_terminal_session(
    session_id: String,
    state: State<'_, TerminalState>,
) -> Result<(), String> {
    let mut sessions = state.sessions.lock().unwrap();

    if let Some(session) = sessions.get_mut(&session_id) {
        if let Some(process_id) = &session.process_id {
            state.process_manager.kill_process(process_id).await?;
        }
        session.is_active = false;
    }

    Ok(())
}

#[tauri::command]
pub async fn get_command_history(
    session_id: Option<String>,
    state: State<'_, TerminalState>,
) -> Result<Vec<String>, String> {
    // For now, return a basic history. In a real implementation,
    // this would be persisted and session-specific
    Ok(vec![
        "help".to_string(),
        "status".to_string(),
        "ls -la".to_string(),
        "pwd".to_string(),
        "ps aux".to_string(),
    ])
}

#[tauri::command]
pub async fn get_command_suggestions(
    partial: String,
    state: State<'_, TerminalState>,
) -> Result<Vec<String>, String> {
    let common_commands = vec![
        "help", "status", "restart", "stop", "start", "logs", "config",
        "version", "update", "install", "uninstall", "list", "info",
        "clear", "exit", "quit", "ps", "top", "df", "du", "ls", "cd",
        "pwd", "cat", "grep", "find", "chmod", "chown", "mkdir", "rmdir",
        "curl", "wget", "ping", "ssh", "scp", "rsync", "tar", "gzip",
        "npm", "yarn", "git", "docker", "kubectl", "python", "node",
    ];

    let suggestions = common_commands
        .into_iter()
        .filter(|cmd| cmd.starts_with(&partial.to_lowercase()))
        .map(|s| s.to_string())
        .collect::<Vec<_>>();

    Ok(suggestions)
}

#[tauri::command]
pub async fn send_terminal_input(
    input: String,
    state: State<'_, TerminalState>,
) -> Result<(), String> {
    // Simple implementation - just store the input for now
    let mut output = state.sessions.lock().unwrap();
    // For now, just log the input - in a real implementation this would be sent to the active session
    log::info!("Terminal input received: {}", input);
    Ok(())
}

#[tauri::command]
pub async fn get_terminal_output(
    state: State<'_, TerminalState>,
) -> Result<Vec<TerminalOutput>, String> {
    // For now, return empty - in a real implementation this would track output per session
    Ok(vec![])
}

#[tauri::command]
pub async fn clear_terminal_output(
    state: State<'_, TerminalState>,
) -> Result<(), String> {
    // For now, just log - in a real implementation this would clear session output
    log::info!("Terminal output cleared");
    Ok(())
}