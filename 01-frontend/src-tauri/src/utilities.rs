use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};
use log::{info, warn, error};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiKeyUsage {
    pub key_name: String,
    pub usage_today: u32,
    pub usage_month: u32,
    pub cost_today: u32,
    pub cost_month: u32,
    pub last_used: String,
}

#[derive(Debug, Clone)]
#[allow(dead_code)] // Used indirectly via GLOBAL_CACHE
struct CacheEntry {
    data: String,
    timestamp: SystemTime,
    ttl: Duration,
}

#[derive(Debug, Clone)]
#[allow(dead_code)] // Used indirectly via GLOBAL_CACHE
pub struct ResponseCache {
    cache: Arc<Mutex<HashMap<String, CacheEntry>>>,
}

#[allow(dead_code)] // Methods are used via GLOBAL_CACHE
impl ResponseCache {
    pub fn new() -> Self {
        Self {
            cache: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    pub fn get(&self, key: &str) -> Option<String> {
        let mut cache = self.cache.lock().unwrap();
        if let Some(entry) = cache.get(key) {
            if entry.timestamp.elapsed().unwrap_or(Duration::MAX) < entry.ttl {
                info!("Cache hit for key: {}", key);
                return Some(entry.data.clone());
            } else {
                // Remove expired entry
                cache.remove(key);
            }
        }
        info!("Cache miss for key: {}", key);
        None
    }

    pub fn set(&self, key: String, data: String, ttl: Duration) {
        let entry = CacheEntry {
            data,
            timestamp: SystemTime::now(),
            ttl,
        };
        let mut cache = self.cache.lock().unwrap();
        cache.insert(key.clone(), entry);
        info!("Cached response for key: {}", key);
    }

    pub fn clear(&self) {
        let mut cache = self.cache.lock().unwrap();
        cache.clear();
        info!("Cache cleared");
    }
}

// Global cache instance
lazy_static::lazy_static! {
    pub static ref GLOBAL_CACHE: ResponseCache = ResponseCache::new();
}

#[tauri::command]
pub async fn get_api_usage_stats() -> Result<Vec<ApiKeyUsage>, String> {
    info!("Retrieving API usage statistics");

    // Mock API usage stats - in real implementation, fetch from your monitoring system
    let stats = vec![
        ApiKeyUsage {
            key_name: "OpenAI API Key".to_string(),
            usage_today: 1250,
            usage_month: 48300,
            cost_today: 850,   // $8.50 in cents
            cost_month: 15750, // $157.50 in cents
            last_used: chrono::Utc::now().to_rfc3339(),
        },
        ApiKeyUsage {
            key_name: "Deepgram API Key".to_string(),
            usage_today: 320,
            usage_month: 12500,
            cost_today: 180,  // $1.80 in cents
            cost_month: 4250, // $42.50 in cents
            last_used: (chrono::Utc::now() - chrono::Duration::minutes(30)).to_rfc3339(),
        },
    ];

    info!("Retrieved usage stats for {} API keys", stats.len());
    Ok(stats)
}

#[tauri::command]
pub async fn open_external_link(url: String) -> Result<(), String> {
    info!("Opening external link: {}", url);

    // Basic URL validation
    if !url.starts_with("http://") && !url.starts_with("https://") {
        warn!("Invalid URL scheme: {}", url);
        return Err("URL must start with http:// or https://".to_string());
    }

    if let Err(e) = webbrowser::open(&url) {
        error!("Failed to open URL {}: {}", url, e);
        return Err(format!("Failed to open URL: {}", e));
    }

    info!("Successfully opened external link: {}", url);
    Ok(())
}

#[tauri::command]
pub async fn export_research_data(data: serde_json::Value, filename: String) -> Result<(), String> {
    info!("Exporting research data to file: {}", filename);

    // Validate filename
    if filename.is_empty() || filename.len() > 255 {
        return Err("Filename must be 1-255 characters".to_string());
    }

    // Check for potentially dangerous characters
    if filename.contains("..") || filename.contains("/") || filename.contains("\\") {
        return Err("Invalid characters in filename".to_string());
    }

    let export_path = dirs::download_dir().ok_or("Could not find download directory")?;
    let file_path = export_path.join(&filename);

    info!("Exporting to path: {:?}", file_path);

    let json_content = serde_json::to_string_pretty(&data)
        .map_err(|e| {
            error!("Failed to serialize data: {}", e);
            format!("Failed to serialize data: {}", e)
        })?;

    std::fs::write(&file_path, json_content).map_err(|e| {
        error!("Failed to write file {:?}: {}", file_path, e);
        format!("Failed to write file: {}", e)
    })?;

    info!("Successfully exported research data to {:?}", file_path);
    Ok(())
}

#[tauri::command]
pub async fn export_logs() -> Result<(), String> {
    use std::fs;
    
    info!("Exporting application logs");

    // Log file is created in current working directory by fern setup in main.rs
    let src_path = std::env::current_dir()
        .map_err(|e| format!("Failed to get current dir: {}", e))?
        .join("aria_ai_terminal.log");

    if !src_path.exists() {
        return Err("Log file not found".to_string());
    }

    let downloads = dirs::download_dir().ok_or("Could not resolve downloads directory")?;
    let dest = downloads.join(format!("aria_ai_terminal-{}.log", chrono::Utc::now().format("%Y%m%d-%H%M%S")));

    fs::copy(&src_path, &dest)
        .map_err(|e| format!("Failed to copy log file: {}", e))?;

    info!("Logs exported to {:?}", dest);
    Ok(())
}
