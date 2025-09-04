use log::info;
use serde_json::json;
use std::fs;
use std::path::PathBuf;

fn settings_path() -> Result<PathBuf, String> {
    let base = dirs::data_dir().ok_or("Could not resolve data directory")?;
    let dir = base.join("01-frontend");
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("Failed to create settings dir: {}", e))?;
    }
    Ok(dir.join("settings.json"))
}

#[tauri::command]
pub async fn get_app_settings() -> Result<serde_json::Value, String> {
    let path = settings_path()?;
    if !path.exists() {
        // Provide sane defaults aligned with frontend expectations
        let defaults = json!({
            "theme": "dark",
            "auto_start": false,
            "save_conversations": true,
            "terminal_font_size": 12,
            "terminal_theme": "dark",
            "notification_enabled": true,
            "shortcuts_enabled": true,
            "last_used_profile": "default",
            "model_providers": [
                {"name":"OpenAI","api_base":"https://api.openai.com/v1","models":["gpt-4","gpt-4-turbo","gpt-4o","gpt-3.5-turbo"],"requires_key":true,"supports_vision":true,"supports_tools":true},
                {"name":"Anthropic","api_base":"https://api.anthropic.com","models":["claude-3-opus","claude-3-sonnet","claude-3-haiku"],"requires_key":true,"supports_vision":true,"supports_tools":true},
                {"name":"Google","api_base":"https://generativelanguage.googleapis.com/v1beta","models":["gemini-pro","gemini-pro-vision","gemini-1.5-pro"],"requires_key":true,"supports_vision":true,"supports_tools":true},
                {"name":"Local (LM Studio)","api_base":"http://localhost:1234/v1","models":["local-model"],"requires_key":false,"supports_vision":false,"supports_tools":true}
            ],
            "custom_profiles": []
        });
        return Ok(defaults);
    }

    let content = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read settings: {}", e))?;
    let json: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Invalid settings JSON: {}", e))?;
    Ok(json)
}

#[tauri::command]
pub async fn save_app_settings(settings: serde_json::Value) -> Result<(), String> {
    let path = settings_path()?;
    let content = serde_json::to_string_pretty(&settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;
    fs::write(&path, content).map_err(|e| format!("Failed to write settings: {}", e))?;
    info!("Settings saved to {:?}", path);
    Ok(())
}

