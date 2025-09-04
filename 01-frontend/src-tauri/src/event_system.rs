use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tokio::sync::broadcast;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[allow(dead_code)] // Not currently used directly
pub enum TerminalEvent {
    CommandStarted {
        session_id: String,
        command: String,
        process_id: String,
    },
    CommandOutput {
        session_id: String,
        process_id: String,
        output: String,
        output_type: OutputType,
    },
    CommandCompleted {
        session_id: String,
        process_id: String,
        exit_code: Option<i32>,
        execution_time_ms: u64,
    },
    CommandFailed {
        session_id: String,
        process_id: String,
        error: String,
    },
    SessionCreated {
        session_id: String,
    },
    SessionDestroyed {
        session_id: String,
    },
    SecurityViolation {
        session_id: String,
        command: String,
        violation: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[allow(dead_code)] // Not currently used directly
pub enum OutputType {
    Stdout,
    Stderr,
    Info,
    Error,
    Warning,
}

#[allow(dead_code)] // Not currently used directly
pub struct TerminalEventEmitter {
    subscribers: Arc<Mutex<HashMap<String, broadcast::Sender<TerminalEvent>>>>,
}

#[allow(dead_code)] // Methods are not currently used directly
impl TerminalEventEmitter {
    pub fn new() -> Self {
        Self {
            subscribers: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    pub fn subscribe(&self, session_id: &str) -> broadcast::Receiver<TerminalEvent> {
        let mut subscribers = self.subscribers.lock().unwrap();

        if let Some(sender) = subscribers.get(session_id) {
            sender.subscribe()
        } else {
            let (sender, receiver) = broadcast::channel(100);
            subscribers.insert(session_id.to_string(), sender);
            receiver
        }
    }

    pub fn emit(&self, session_id: &str, event: TerminalEvent) {
        let subscribers = self.subscribers.lock().unwrap();

        if let Some(sender) = subscribers.get(session_id) {
            let _ = sender.send(event);
        }
    }

    pub fn emit_global(&self, event: TerminalEvent) {
        let subscribers = self.subscribers.lock().unwrap();

        for sender in subscribers.values() {
            let _ = sender.send(event.clone());
        }
    }

    pub fn unsubscribe(&self, session_id: &str) {
        let mut subscribers = self.subscribers.lock().unwrap();
        subscribers.remove(session_id);
    }

    pub fn get_active_sessions(&self) -> Vec<String> {
        let subscribers = self.subscribers.lock().unwrap();
        subscribers.keys().cloned().collect()
    }
}

impl Default for TerminalEventEmitter {
    fn default() -> Self {
        Self::new()
    }
}

#[allow(dead_code)] // Not currently used directly
pub struct EventLogger {
    event_emitter: Arc<TerminalEventEmitter>,
}

#[allow(dead_code)] // Methods are not currently used directly
impl EventLogger {
    pub fn new(event_emitter: Arc<TerminalEventEmitter>) -> Self {
        Self { event_emitter }
    }

    pub fn log_command_start(&self, session_id: &str, command: &str, process_id: &str) {
        log::info!("Command started: {} in session {}", command, session_id);

        self.event_emitter.emit(session_id, TerminalEvent::CommandStarted {
            session_id: session_id.to_string(),
            command: command.to_string(),
            process_id: process_id.to_string(),
        });
    }

    pub fn log_command_output(&self, session_id: &str, process_id: &str, output: &str, output_type: OutputType) {
        log::debug!("Command output: {} bytes from process {}", output.len(), process_id);

        self.event_emitter.emit(session_id, TerminalEvent::CommandOutput {
            session_id: session_id.to_string(),
            process_id: process_id.to_string(),
            output: output.to_string(),
            output_type,
        });
    }

    pub fn log_command_completion(&self, session_id: &str, process_id: &str, exit_code: Option<i32>, execution_time: u64) {
        log::info!("Command completed with exit code {:?} in {}ms", exit_code, execution_time);

        self.event_emitter.emit(session_id, TerminalEvent::CommandCompleted {
            session_id: session_id.to_string(),
            process_id: process_id.to_string(),
            exit_code,
            execution_time_ms: execution_time,
        });
    }

    pub fn log_command_failure(&self, session_id: &str, process_id: &str, error: &str) {
        log::error!("Command failed: {} in session {}", error, session_id);

        self.event_emitter.emit(session_id, TerminalEvent::CommandFailed {
            session_id: session_id.to_string(),
            process_id: process_id.to_string(),
            error: error.to_string(),
        });
    }

    pub fn log_security_violation(&self, session_id: &str, command: &str, violation: &str) {
        log::warn!("Security violation in session {}: {} - {}", session_id, violation, command);

        self.event_emitter.emit(session_id, TerminalEvent::SecurityViolation {
            session_id: session_id.to_string(),
            command: command.to_string(),
            violation: violation.to_string(),
        });
    }

    pub fn log_session_created(&self, session_id: &str) {
        log::info!("Terminal session created: {}", session_id);

        self.event_emitter.emit_global(TerminalEvent::SessionCreated {
            session_id: session_id.to_string(),
        });
    }

    pub fn log_session_destroyed(&self, session_id: &str) {
        log::info!("Terminal session destroyed: {}", session_id);

        self.event_emitter.emit_global(TerminalEvent::SessionDestroyed {
            session_id: session_id.to_string(),
        });
    }
}