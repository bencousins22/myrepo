#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::VecDeque;
use std::sync::{Arc, Mutex};
use tauri::{Manager};
#[allow(unused_imports)]
use tauri::tray::{TrayIconBuilder, TrayIconEvent};

// Module declarations
mod server_management;
mod shell_session;
mod terminal_operations;
mod profile_management;
mod authentication;
mod api_management;
mod web_services;
mod account_services;
mod media_services;
mod skills;
mod payments;
mod utilities;
mod security;
mod process_manager;
mod event_system;
mod settings;

// Re-export terminal operations types
pub use terminal_operations::{TerminalOutput, TerminalSession, ExecuteCommandResponse};

// Re-export structs that might be needed
pub use server_management::{ServerStatus, ServerConfig, ProcessMetrics, TerminalOutput};
pub use authentication::{GoogleOAuthConfig, UserAccount, GoogleAuthState, OAuthCallbackServer};
pub use web_services::{WebSearchRequest, SearchResult, NewsResult, WebSearchResponse};
pub use account_services::{CreditBalance, Subscription, Transaction};
pub use media_services::{TTSSettings, STTSettings};
pub use payments::StripePaymentRequest;
pub use utilities::ApiKeyUsage;

pub struct AppState {
    pub server_process: Arc<Mutex<Option<tokio::process::Child>>>,
    pub server_status: Arc<Mutex<ServerStatus>>,
    pub process_metrics: Arc<Mutex<Option<ProcessMetrics>>>,
    pub oauth_config: Arc<Mutex<Option<GoogleOAuthConfig>>>,
    pub oauth_callback_server: Arc<OAuthCallbackServer>,
    pub terminal_output: Arc<Mutex<VecDeque<TerminalOutput>>>,
    pub tts_settings: Arc<Mutex<Option<TTSSettings>>>,
    pub stt_settings: Arc<Mutex<Option<STTSettings>>>,
    pub google_auth: Arc<Mutex<Option<GoogleAuthState>>>,
    pub user_account: Arc<Mutex<Option<UserAccount>>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            server_process: Arc::new(Mutex::new(None)),
            server_status: Arc::new(Mutex::new(ServerStatus {
                running: false,
                url: String::new(),
                livekit_url: None,
                process_id: None,
                uptime: None,
                memory_usage: None,
                cpu_usage: None,
            })),
            process_metrics: Arc::new(Mutex::new(None)),
            oauth_config: Arc::new(Mutex::new(None)),
            oauth_callback_server: Arc::new(OAuthCallbackServer {
                code: Mutex::new(None),
                server_handle: Mutex::new(None),
            }),
            terminal_output: Arc::new(Mutex::new(VecDeque::new())),
            tts_settings: Arc::new(Mutex::new(None)),
            stt_settings: Arc::new(Mutex::new(None)),
            google_auth: Arc::new(Mutex::new(None)),
            user_account: Arc::new(Mutex::new(None)),
        }
    }
}

fn main() {
    // Initialize logging
    let mut dispatch = fern::Dispatch::new()
        .format(|out, message, record| {
            out.finish(format_args!(
                "[{} {} {}] {}",
                chrono::Utc::now().format("%Y-%m-%d %H:%M:%S%.3f"),
                record.level(),
                record.target(),
                message
            ))
        })
        .level(log::LevelFilter::Info)
        .chain(std::io::stdout());

    // Try to add file logging, but don't fail if it can't create the file
    if let Ok(log_file) = fern::log_file("aria_ai_terminal.log") {
        dispatch = dispatch.chain(log_file);
    } else {
        eprintln!("Warning: Could not create log file, logging to stdout only");
    }

    if let Err(e) = dispatch.apply() {
        eprintln!("Warning: Failed to initialize logging: {}", e);
        // Fallback to basic env_logger
        env_logger::init();
    }

    log::info!("Starting Aria AI Terminal application");

    tauri::Builder::default()
        .manage(AppState::default())
        .manage(shell_session::ShellState::default())
        .manage(terminal_operations::TerminalState::default())
        .invoke_handler(tauri::generate_handler![
            // Server management
            server_management::start_01_server,
            server_management::stop_01_server,
            server_management::restart_server,
            server_management::get_server_status,
            server_management::get_process_metrics,
            server_management::auto_start_backend,

            // Terminal operations (interactive shell session)
            shell_session::start_shell_session,
            shell_session::write_shell_input,
            shell_session::stop_shell_session,

            // Terminal operations (command execution)
            terminal_operations::execute_terminal_command,
            terminal_operations::create_terminal_session,
            terminal_operations::get_terminal_sessions,
            terminal_operations::kill_terminal_session,
            terminal_operations::get_command_history,
            terminal_operations::get_command_suggestions,
            terminal_operations::send_terminal_input,
            terminal_operations::get_terminal_output,
            terminal_operations::clear_terminal_output,

            // Profile management
            profile_management::get_available_profiles,
            profile_management::update_profile_system_message,
            profile_management::create_new_profile,

            // Authentication
            authentication::init_google_oauth,
            authentication::get_google_auth_url,
            authentication::google_oauth_login,
            authentication::google_oauth_callback,
            authentication::get_user_account,
            authentication::google_oauth_logout,
            authentication::get_google_oauth_tokens,
            authentication::get_oauth_code,

            // API management
            api_management::get_api_keys,
            api_management::save_api_key,
            api_management::delete_api_key,

            // Web services
            web_services::perform_web_search,
            web_services::generate_research_summary,

            // Account services
            account_services::get_credit_balance,
            account_services::get_subscription_info,
            account_services::get_transaction_history,

            // Media services
            media_services::update_tts_settings,
            media_services::update_stt_settings,
            media_services::test_tts,
            media_services::test_stt,

            // Skills
            skills::list_skills,

            // Payments
            payments::create_stripe_payment_session,
            payments::cancel_subscription,

            // Utilities
            utilities::get_api_usage_stats,
            utilities::open_external_link,
            utilities::export_research_data,
            utilities::export_logs
            ,
            // Settings
            settings::get_app_settings,
            settings::save_app_settings
        ])
        .setup(|app| {
            log::info!("Tauri setup starting...");

            // Initialize Google OAuth on startup
            let app_handle = app.handle();
            let state = app.state::<AppState>();

            // Initialize OAuth with default values
            if let Err(e) = tauri::async_runtime::block_on(async {
                authentication::init_google_oauth(
                    "your-google-client-id.apps.googleusercontent.com".to_string(),
                    "your-google-client-secret".to_string(),
                    "http://localhost".to_string(),
                    state,
                ).await
            }) {
                log::error!("Failed to initialize OAuth: {}", e);
            }

            // Minimal tray: click to toggle window visibility
            #[allow(unused_must_use)]
            {
                let app_handle_clone = app_handle.clone();
                let _tray = TrayIconBuilder::new()
                    .on_tray_icon_event(move |_tray, event| {
                        if let TrayIconEvent::Click { .. } = event {
                            if let Some(win) = app_handle_clone.get_webview_window("main") {
                                let visible = win.is_visible().unwrap_or(true);
                                if visible { win.hide().ok(); } else { win.show().ok(); win.set_focus().ok(); }
                            }
                        }
                    })
                    .build(app)?;
            }

            log::info!("Tauri setup completed successfully");
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
