use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiKeyEntry {
    pub id: String,
    pub name: String,
    pub provider: String,
    pub key: String,
    pub created_at: String,
    pub last_used: Option<String>,
    pub is_active: bool,
}

fn keys_dir() -> Result<PathBuf, String> {
    let base = dirs::data_dir().ok_or("Could not resolve data directory")?;
    let dir = base.join("01-frontend").join("api_keys");
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("Failed to create api_keys dir: {}", e))?;
    }
    Ok(dir)
}

#[tauri::command]
pub async fn get_api_keys() -> Result<Vec<ApiKeyEntry>, String> {
    let dir = keys_dir()?;
    let mut entries: Vec<ApiKeyEntry> = Vec::new();
    if dir.exists() {
        for entry in fs::read_dir(&dir).map_err(|e| format!("Failed to read api_keys dir: {}", e))? {
            if let Ok(de) = entry {
                if de.path().extension().and_then(|s| s.to_str()) == Some("json") {
                    if let Ok(content) = fs::read_to_string(de.path()) {
                        if let Ok(parsed) = serde_json::from_str::<ApiKeyEntry>(&content) {
                            entries.push(parsed);
                        }
                    }
                }
            }
        }
    }
    Ok(entries)
}

#[tauri::command]
pub async fn save_api_key(name: String, provider: String, key: String) -> Result<(), String> {
    // Basic validation
    if name.trim().is_empty() || name.len() > 100 {
        return Err("Invalid API key name: must be 1-100 characters".to_string());
    }
    if provider.trim().is_empty() || provider.len() > 100 {
        return Err("Invalid provider: must be 1-100 characters".to_string());
    }
    if key.trim().is_empty() || key.len() > 500 {
        return Err("Invalid API key: must be 1-500 characters".to_string());
    }

    let id = Uuid::new_v4().to_string();
    let entry = ApiKeyEntry {
        id: id.clone(),
        name: name.trim().to_string(),
        provider: provider.trim().to_string(),
        key: key.trim().to_string(),
        created_at: format!("{}", chrono::Utc::now().timestamp()),
        last_used: None,
        is_active: true,
    };

    let dir = keys_dir()?;
    let path = dir.join(format!("{}.json", id));
    let content = serde_json::to_string_pretty(&entry)
        .map_err(|e| format!("Failed to serialize key: {}", e))?;
    fs::write(&path, content).map_err(|e| format!("Failed to write key file: {}", e))?;
    Ok(())
}

#[tauri::command]
pub async fn delete_api_key(key_id: String) -> Result<(), String> {
    if key_id.trim().is_empty() || key_id.len() > 100 {
        return Err("Invalid key id".to_string());
    }
    let dir = keys_dir()?;
    let path = dir.join(format!("{}.json", key_id));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Failed to delete key: {}", e))?;
    }
    Ok(())
}
