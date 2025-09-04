use serde::Serialize;
use std::collections::HashMap;
use std::sync::Arc;
use tauri::{AppHandle, State, Window, Emitter};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::Mutex;
use uuid::Uuid;

#[derive(Clone)]
pub struct ShellState {
    sessions: Arc<Mutex<HashMap<String, ShellHandle>>>,
}

impl Default for ShellState {
    fn default() -> Self {
        Self {
            sessions: Arc::new(Mutex::new(HashMap::new())),
        }
    }
}

struct ShellHandle {
    child: Arc<Mutex<Child>>,
    stdin: Arc<Mutex<ChildStdin>>,
}

#[derive(Serialize)]
pub struct ShellSessionInfo {
    pub session_id: String,
    pub pid: Option<u32>,
    pub shell: String,
}

#[derive(Serialize, Clone)]
struct ShellChunkPayload {
    stream: &'static str,
    data: String,
}

fn resolve_shell() -> String {
    if let Ok(shell) = std::env::var("SHELL") {
        return shell;
    }
    #[cfg(target_os = "macos")]
    {
        "/bin/zsh".to_string()
    }
    #[cfg(not(target_os = "macos"))]
    {
        "/bin/bash".to_string()
    }
}

#[tauri::command]
pub async fn start_shell_session(
    cwd: Option<String>,
    _window: Window,
    app: AppHandle,
    state: State<'_, ShellState>,
) -> Result<ShellSessionInfo, String> {
    let shell_path = resolve_shell();

    let mut cmd = Command::new(&shell_path);
    // Interactive login shell to load user profile config
    cmd.arg("-i")
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());

    if let Some(dir) = cwd {
        cmd.current_dir(dir);
    }

    // Provide a sane PS1 if not set, so a prompt appears even without a PTY
    // Only set if PS1 is currently not defined in env
    if std::env::var("PS1").is_err() {
        // macOS hostname placeholder %m is shell-specific; use \h for bash/zsh
        cmd.env("PS1", "\\u@\\h:\\w$ ");
    }

    let mut child = cmd.spawn().map_err(|e| format!("Failed to spawn shell: {}", e))?;

    let pid = child.id();
    let stdout = child.stdout.take().ok_or("Failed to capture stdout")?;
    let stderr = child.stderr.take().ok_or("Failed to capture stderr")?;
    let stdin = child.stdin.take().ok_or("Failed to capture stdin")?;

    let session_id = Uuid::new_v4().to_string();

    // Store handle
    {
        let mut sessions = state.sessions.lock().await;
        sessions.insert(
            session_id.clone(),
            ShellHandle {
                child: Arc::new(Mutex::new(child)),
                stdin: Arc::new(Mutex::new(stdin)),
            },
        );
    }

    // Reader tasks – stream chunks to frontend
    let event_name_stdout = format!("shell-data:{}", session_id);
    let event_name_stderr = event_name_stdout.clone();
    let app_stdout = app.clone();
    let ev1 = event_name_stdout.clone();
    tokio::spawn(async move {
        let mut reader = tokio::io::BufReader::new(stdout);
        let mut buf = vec![0u8; 4096];
        loop {
            match reader.read(&mut buf).await {
                Ok(0) => break, // EOF
                Ok(n) => {
                    let chunk = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app_stdout.emit(&ev1, ShellChunkPayload { stream: "stdout", data: chunk });
                }
                Err(_e) => break,
            }
        }
    });

    let app_stderr = app.clone();
    let ev2 = event_name_stderr.clone();
    tokio::spawn(async move {
        let mut reader = tokio::io::BufReader::new(stderr);
        let mut buf = vec![0u8; 4096];
        loop {
            match reader.read(&mut buf).await {
                Ok(0) => break, // EOF
                Ok(n) => {
                    let chunk = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app_stderr.emit(&ev2, ShellChunkPayload { stream: "stderr", data: chunk });
                }
                Err(_e) => break,
            }
        }
    });

    Ok(ShellSessionInfo { session_id, pid, shell: shell_path })
}

#[tauri::command]
pub async fn write_shell_input(
    session_id: String,
    data: String,
    state: State<'_, ShellState>,
) -> Result<(), String> {
    let sessions = state.sessions.lock().await;
    if let Some(handle) = sessions.get(&session_id) {
        let mut stdin = handle.stdin.lock().await;
        stdin
            .write_all(data.as_bytes())
            .await
            .map_err(|e| format!("Failed to write to shell: {}", e))?;
        stdin.flush().await.ok();
        Ok(())
    } else {
        Err("Shell session not found".to_string())
    }
}

#[tauri::command]
pub async fn stop_shell_session(
    session_id: String,
    state: State<'_, ShellState>,
) -> Result<(), String> {
    let mut sessions = state.sessions.lock().await;
    if let Some(handle) = sessions.remove(&session_id) {
        if let Ok(child_opt) = handle.child.lock().await.try_wait() {
            // If still running, kill
            if child_opt.is_none() {
                let mut child_proc = handle.child.lock().await;
                let _ = child_proc.kill().await;
            }
        } else {
            let mut child_proc = handle.child.lock().await;
            let _ = child_proc.kill().await;
        }
        Ok(())
    } else {
        Err("Shell session not found".to_string())
    }
}
