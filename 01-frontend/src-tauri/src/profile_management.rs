use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileInfo {
    pub name: String,
    pub path: String,
    pub content: String,
    pub system_message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateProfileRequest {
    pub name: String,
    pub system_message: String,
    pub model: Option<String>,
    pub temperature: Option<f64>,
    pub max_tokens: Option<u32>,
    pub auto_run: Option<bool>,
    pub safe_mode: Option<String>,
}

#[tauri::command]
pub async fn get_available_profiles() -> Result<Vec<ProfileInfo>, String> {
    let profiles_dir =
        PathBuf::from("/home/jamie/jamie/jamie_01/01/software/source/server/profiles");
    let mut profiles = Vec::new();

    if let Ok(entries) = std::fs::read_dir(&profiles_dir) {
        for entry in entries.flatten() {
            if let Some(file_name) = entry.file_name().to_str() {
                if file_name.ends_with(".py") {
                    let file_path = entry.path();
                    if let Ok(content) = std::fs::read_to_string(&file_path) {
                        let system_message = extract_system_message(&content);
                        profiles.push(ProfileInfo {
                            name: file_name.to_string(),
                            path: file_path.to_string_lossy().to_string(),
                            content,
                            system_message,
                        });
                    }
                }
            }
        }
    }

    if profiles.is_empty() {
        return Err("No profiles found".to_string());
    }

    Ok(profiles)
}

fn extract_system_message(content: &str) -> String {
    // Extract system message from the profile Python file
    if let Some(start) = content.find("interpreter.system_message = r\"\"\"") {
        if let Some(end) = content[start..].find("\"\"\"") {
            let start_pos = start + "interpreter.system_message = r\"\"\"".len();
            let end_pos = start + end;
            if start_pos < end_pos {
                return content[start_pos..end_pos].trim().to_string();
            }
        }
    }

    // Fallback: try simpler pattern
    if let Some(start) = content.find("system_message") {
        if let Some(line_end) = content[start..].find('\n') {
            return content[start..start + line_end].to_string();
        }
    }

    "System message not found".to_string()
}

#[tauri::command]
pub async fn update_profile_system_message(
    profile_name: String,
    new_system_message: String,
) -> Result<(), String> {
    let profile_path =
        PathBuf::from("/home/jamie/jamie/jamie_01/01/software/source/server/profiles")
            .join(&profile_name);

    if let Ok(content) = std::fs::read_to_string(&profile_path) {
        let updated_content =
            if let Some(start) = content.find("interpreter.system_message = r\"\"\"") {
                if let Some(end_marker) = content[start..].find("\"\"\"") {
                    let end_pos = start + end_marker + 3; // +3 for the """
                    let before = &content[..start];
                    let after = &content[end_pos..];
                    format!(
                        "{}interpreter.system_message = r\"\"\"\n{}\n\"\"\"{}",
                        before,
                        new_system_message.trim(),
                        after
                    )
                } else {
                    return Err("Invalid system message format in profile".to_string());
                }
            } else {
                return Err("System message not found in profile".to_string());
            };

        std::fs::write(&profile_path, updated_content)
            .map_err(|e| format!("Failed to write profile file: {}", e))?;

        Ok(())
    } else {
        Err(format!("Failed to read profile file: {}", profile_name))
    }
}

#[tauri::command]
pub async fn create_new_profile(request: CreateProfileRequest) -> Result<ProfileInfo, String> {
    let profiles_dir =
        PathBuf::from("/home/jamie/jamie/jamie_01/01/software/source/server/profiles");
    let profile_name = if request.name.ends_with(".py") {
        request.name.clone()
    } else {
        format!("{}.py", request.name)
    };
    let profile_path = profiles_dir.join(&profile_name);

    // Check if profile already exists
    if profile_path.exists() {
        return Err(format!("Profile '{}' already exists", profile_name));
    }

    // Generate the profile content
    let profile_content = generate_profile_content(&request);

    // Write the profile file
    std::fs::write(&profile_path, &profile_content)
        .map_err(|e| format!("Failed to create profile file: {}", e))?;

    Ok(ProfileInfo {
        name: profile_name,
        path: profile_path.to_string_lossy().to_string(),
        content: profile_content,
        system_message: request.system_message,
    })
}

fn generate_profile_content(request: &CreateProfileRequest) -> String {
    let model = request.model.as_deref().unwrap_or("gpt-4");
    let temperature = request.temperature.unwrap_or(0.7);
    let max_tokens = request.max_tokens.unwrap_or(4000);
    let auto_run = request.auto_run.unwrap_or(false);
    let safe_mode = request.safe_mode.as_deref().unwrap_or("ask");

    format!(
        r#"from interpreter import interpreter

# Profile: {}
# Auto-generated profile for Aria AI

# Core settings
interpreter.llm.model = "{}"
interpreter.llm.temperature = {}
interpreter.llm.max_tokens = {}
interpreter.auto_run = {}
interpreter.safe_mode = "{}"

# System message
interpreter.system_message = r"""
{}
"""

# Advanced settings
interpreter.loop = False
interpreter.force_task_completion = True
interpreter.computer.import_computer_api = True
interpreter.computer.import_skills = True

# TTS/STT settings (adjust as needed)
interpreter.tts = "openai"  # or "cartesia", "elevenlabs"
interpreter.stt = "deepgram"  # or "openai"

# Optional: Custom functions or imports
# Add any custom functionality here

print(f"Profile '{}' loaded successfully!")
print(f"Model: {{interpreter.llm.model}}")
print(f"Temperature: {{interpreter.llm.temperature}}")
print(f"Auto-run: {{interpreter.auto_run}}")
"#,
        request.name,
        model,
        temperature,
        max_tokens,
        auto_run,
        safe_mode,
        request.system_message.trim(),
        request.name
    )
}