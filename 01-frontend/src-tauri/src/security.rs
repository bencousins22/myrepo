use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityConfig {
    pub allowed_commands: HashSet<String>,
    pub blocked_commands: HashSet<String>,
    pub allowed_paths: Vec<String>,
    pub max_command_length: usize,
    pub max_execution_time: u64,
    pub enable_path_validation: bool,
    pub enable_command_whitelist: bool,
}

impl Default for SecurityConfig {
    fn default() -> Self {
        let mut allowed_commands = HashSet::new();
        let blocked_commands = HashSet::new();

        // Common safe commands
        let safe_commands = vec![
            "ls", "pwd", "cd", "cat", "head", "tail", "grep", "find", "which",
            "echo", "printf", "wc", "sort", "uniq", "cut", "awk", "sed",
            "ps", "top", "df", "du", "free", "uptime", "whoami", "id",
            "mkdir", "rmdir", "touch", "cp", "mv", "chmod", "chown",
            "ping", "curl", "wget", "ssh", "scp", "rsync",
            "tar", "gzip", "gunzip", "zip", "unzip",
            "git", "npm", "yarn", "python", "python3", "node",
            "docker", "kubectl", "systemctl", "service",
            "journalctl", "dmesg", "netstat", "ss", "lsof",
        ];

        for cmd in safe_commands {
            allowed_commands.insert(cmd.to_string());
        }

        Self {
            allowed_commands,
            blocked_commands,
            allowed_paths: vec!["/".to_string(), "/home".to_string(), "/tmp".to_string()],
            max_command_length: 1000,
            max_execution_time: 300, // 5 minutes
            enable_path_validation: true,
            enable_command_whitelist: false, // Disabled by default for flexibility
        }
    }
}

pub struct CommandValidator {
    config: SecurityConfig,
    dangerous_patterns: Vec<Regex>,
}

impl CommandValidator {
    pub fn new(config: SecurityConfig) -> Self {
        let dangerous_patterns = vec![
            Regex::new(r"rm\s+-rf\s+/").unwrap(),
            Regex::new(r"dd\s+if=").unwrap(),
            Regex::new(r">\s*/dev/").unwrap(),
            Regex::new(r"mkfs\.").unwrap(),
            Regex::new(r"fdisk").unwrap(),
            Regex::new(r"format").unwrap(),
            Regex::new(r"shutdown").unwrap(),
            Regex::new(r"reboot").unwrap(),
            Regex::new(r"halt").unwrap(),
            Regex::new(r"poweroff").unwrap(),
            Regex::new(r"sudo").unwrap(),
            Regex::new(r"su\s").unwrap(),
        ];

        Self {
            config,
            dangerous_patterns,
        }
    }

    pub fn validate_command(&self, command: &str) -> Result<(), String> {
        // Check command length
        if command.len() > self.config.max_command_length {
            return Err("Command too long".to_string());
        }

        // Check for dangerous patterns
        for pattern in &self.dangerous_patterns {
            if pattern.is_match(command) {
                return Err(format!("Command contains dangerous pattern: {}", pattern.as_str()));
            }
        }

        // Check blocked commands
        let cmd_parts: Vec<&str> = command.split_whitespace().collect();
        if let Some(cmd) = cmd_parts.first() {
            if self.config.blocked_commands.contains(*cmd) {
                return Err(format!("Command '{}' is blocked", cmd));
            }

            // Check whitelist if enabled
            if self.config.enable_command_whitelist && !self.config.allowed_commands.contains(*cmd) {
                return Err(format!("Command '{}' is not in allowed list", cmd));
            }
        }

        // Validate paths if enabled
        if self.config.enable_path_validation {
            self.validate_paths(command)?;
        }

        Ok(())
    }

    fn validate_paths(&self, command: &str) -> Result<(), String> {
        // Extract paths from command (basic implementation)
        let path_patterns = vec![
            Regex::new(r"\s+/[^\s]*").unwrap(),
            Regex::new(r"\s+~/[^\s]*").unwrap(),
            Regex::new(r"\s+\./[^\s]*").unwrap(),
            Regex::new(r"\s+\.\./[^\s]*").unwrap(),
        ];

        for pattern in &path_patterns {
            for cap in pattern.captures_iter(command) {
                if let Some(path_match) = cap.get(0) {
                    let path = path_match.as_str().trim();

                    // Check if path is in allowed paths
                    let mut is_allowed = false;
                    for allowed_path in &self.config.allowed_paths {
                        if path.starts_with(allowed_path) {
                            is_allowed = true;
                            break;
                        }
                    }

                    if !is_allowed {
                        return Err(format!("Path '{}' is not in allowed paths", path));
                    }
                }
            }
        }

        Ok(())
    }

    pub fn sanitize_command(&self, command: &str) -> String {
        // Basic sanitization - remove potentially harmful characters
        command.chars()
            .filter(|&c| c.is_alphanumeric() || " ./-_".contains(c))
            .collect()
    }
}

impl SecurityConfig {
    pub fn validate_command(&self, command: &str) -> Result<(), String> {
        let validator = CommandValidator::new(self.clone());
        validator.validate_command(command)
    }
}