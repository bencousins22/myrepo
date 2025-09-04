use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TTSSettings {
    pub provider: String,
    pub voice: Option<String>,
    pub speed: Option<f64>,
    pub pitch: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct STTSettings {
    pub provider: String,
    pub language: Option<String>,
    pub model: Option<String>,
    pub punctuation: Option<bool>,
}

#[tauri::command]
pub async fn update_tts_settings(
    settings: TTSSettings,
    state: State<'_, crate::AppState>,
) -> Result<(), String> {
    let mut tts_guard = state.tts_settings.lock().unwrap();
    *tts_guard = Some(settings.clone());

    // Update environment variables for TTS provider
    std::env::set_var("01_TTS", &settings.provider);
    if let Some(voice) = &settings.voice {
        std::env::set_var("TTS_VOICE", voice);
    }

    Ok(())
}

#[tauri::command]
pub async fn update_stt_settings(
    settings: STTSettings,
    state: State<'_, crate::AppState>,
) -> Result<(), String> {
    let mut stt_guard = state.stt_settings.lock().unwrap();
    *stt_guard = Some(settings.clone());

    // Update environment variables for STT provider
    std::env::set_var("01_STT", &settings.provider);
    if let Some(language) = &settings.language {
        std::env::set_var("STT_LANGUAGE", language);
    }

    Ok(())
}

#[tauri::command]
pub async fn test_tts(provider: String, voice: Option<String>, text: String) -> Result<(), String> {
    // Mock TTS test - in real implementation, this would play audio
    println!(
        "Testing TTS - Provider: {}, Voice: {:?}, Text: {}",
        provider, voice, text
    );

    // Add actual TTS testing logic here
    tokio::time::sleep(tokio::time::Duration::from_millis(1000)).await;

    Ok(())
}

#[tauri::command]
pub async fn test_stt(provider: String, language: Option<String>) -> Result<(), String> {
    // Mock STT test - in real implementation, this would start recording
    println!(
        "Testing STT - Provider: {}, Language: {:?}",
        provider, language
    );

    // Add actual STT testing logic here
    tokio::time::sleep(tokio::time::Duration::from_millis(1000)).await;

    Ok(())
}