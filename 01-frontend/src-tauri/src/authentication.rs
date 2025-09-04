use serde::{Deserialize, Serialize};
use std::time::Duration;
use tauri::State;
use log::{info, warn, error};
use std::sync::{Arc, Mutex};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GoogleOAuthConfig {
    pub client_id: String,
    pub client_secret: String,
    pub redirect_uri: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserAccount {
    pub id: String,
    pub email: String,
    pub name: String,
    pub avatar_url: Option<String>,
    pub created_at: String,
    pub subscription_tier: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GoogleAuthState {
    pub access_token: Option<String>,
    pub refresh_token: Option<String>,
    pub id_token: Option<String>,
    pub user_info: Option<UserAccount>,
    pub expires_at: Option<u64>,
}

#[derive(Debug)]
pub struct OAuthCallbackServer {
    pub code: Mutex<Option<String>>,
    pub server_handle: Mutex<Option<tokio::task::JoinHandle<()>>>,
}

impl OAuthCallbackServer {
    pub fn new() -> Self {
        Self {
            code: Mutex::new(None),
            server_handle: Mutex::new(None),
        }
    }

    pub async fn start_server(&self) -> Result<(), String> {
        let code_clone = Arc::new(Mutex::new(self.code.lock().unwrap().clone()));

        let handle = tokio::spawn(async move {
            let listener = match TcpListener::bind("127.0.0.1:8080").await {
                Ok(l) => l,
                Err(e) => {
                    error!("Failed to bind to port 8080: {}", e);
                    return;
                }
            };

            info!("OAuth callback server listening on http://127.0.0.1:8080");

            loop {
                let (mut socket, _) = match listener.accept().await {
                    Ok(s) => s,
                    Err(e) => {
                        error!("Failed to accept connection: {}", e);
                        continue;
                    }
                };

                let code: Arc<Mutex<Option<String>>> = Arc::clone(&code_clone);
                tokio::spawn(async move {
                    let mut buffer = [0; 1024];
                    match socket.read(&mut buffer).await {
                        Ok(n) => {
                            let request = String::from_utf8_lossy(&buffer[..n]);
                            if let Some(code_param) = extract_code_from_request(&request) {
                                *code.lock().unwrap() = Some(code_param.clone());
                                info!("Received OAuth code: {}", code_param);

                                // Send success response
                                let response = "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n<html><body><h1>Authentication successful!</h1><p>You can close this window.</p></body></html>";
                                let _ = socket.write_all(response.as_bytes()).await;
                            } else {
                                let response = "HTTP/1.1 400 Bad Request\r\nContent-Type: text/html\r\n\r\n<html><body><h1>Invalid request</h1></body></html>";
                                let _ = socket.write_all(response.as_bytes()).await;
                            }
                        }
                        Err(e) => error!("Failed to read from socket: {}", e),
                    }
                });
            }
        });

        *self.server_handle.lock().unwrap() = Some(handle);
        Ok(())
    }

    pub fn get_code(&self) -> Option<String> {
        self.code.lock().unwrap().clone()
    }

    pub fn clear_code(&self) {
        *self.code.lock().unwrap() = None;
    }
}

fn extract_code_from_request(request: &str) -> Option<String> {
    // Parse the request to extract the code parameter
    if let Some(query_start) = request.find('?') {
        let query = &request[query_start + 1..];
        for param in query.split('&') {
            if let Some(code_start) = param.find("code=") {
                return Some(param[code_start + 5..].to_string());
            }
        }
    }
    None
}

// Utility function to create HTTP client with timeout
fn create_http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .connect_timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {}", e))
}

// Utility function for retrying HTTP requests
async fn retry_request<F, Fut, T>(
    operation: F,
    max_retries: u32,
    operation_name: &str,
) -> Result<T, String>
where
    F: Fn() -> Fut,
    Fut: std::future::Future<Output = Result<T, String>>,
{
    let mut last_error = String::new();

    for attempt in 1..=max_retries {
        match operation().await {
            Ok(result) => {
                if attempt > 1 {
                    info!("{} succeeded on attempt {}", operation_name, attempt);
                }
                return Ok(result);
            }
            Err(e) => {
                last_error = e;
                if attempt < max_retries {
                    let delay = Duration::from_millis(500 * attempt as u64);
                    warn!("{} failed on attempt {}: {}. Retrying in {:?}", operation_name, attempt, last_error, delay);
                    tokio::time::sleep(delay).await;
                }
            }
        }
    }

    error!("{} failed after {} attempts: {}", operation_name, max_retries, last_error);
    Err(format!("{} failed after {} attempts: {}", operation_name, max_retries, last_error))
}

#[tauri::command]
pub async fn init_google_oauth(
    client_id: String,
    client_secret: String,
    redirect_uri: String,
    state: State<'_, crate::AppState>,
) -> Result<(), String> {
    // If placeholder values are provided, try to read from environment variables
    let final_client_id = if client_id == "your-google-client-id.apps.googleusercontent.com" {
        std::env::var("GOOGLE_CLIENT_ID").unwrap_or(client_id)
    } else {
        client_id
    };

    let final_client_secret = if client_secret == "your-google-client-secret" {
        std::env::var("GOOGLE_CLIENT_SECRET").unwrap_or(client_secret)
    } else {
        client_secret
    };

    let final_redirect_uri = if redirect_uri == "http://localhost:3000/auth/callback" {
        std::env::var("GOOGLE_REDIRECT_URI").unwrap_or(redirect_uri)
    } else {
        redirect_uri
    };

    let oauth_config = GoogleOAuthConfig {
        client_id: final_client_id,
        client_secret: final_client_secret,
        redirect_uri: final_redirect_uri.clone(),
    };

    *state.oauth_config.lock().unwrap() = Some(oauth_config.clone());

    // Start the callback server if redirect URI is localhost
    if final_redirect_uri.starts_with("http://localhost") {
        state.oauth_callback_server.start_server().await?;
    }

    Ok(())
}

#[tauri::command]
pub async fn get_google_auth_url(state: State<'_, crate::AppState>) -> Result<String, String> {
    let oauth_guard = state.oauth_config.lock().unwrap();

    if let Some(config) = oauth_guard.as_ref() {
        let auth_url = format!(
            "https://accounts.google.com/o/oauth2/auth?client_id={}&redirect_uri={}&response_type=code&scope=openid%20email%20profile&access_type=offline",
            urlencoding::encode(&config.client_id),
            urlencoding::encode(&config.redirect_uri)
        );
        Ok(auth_url)
    } else {
        Err("OAuth not initialized".to_string())
    }
}

#[tauri::command]
pub async fn google_oauth_login(state: State<'_, crate::AppState>) -> Result<String, String> {
    let oauth_guard = state.oauth_config.lock().unwrap();

    if let Some(config) = oauth_guard.as_ref() {
        let auth_url = format!(
            "https://accounts.google.com/o/oauth2/auth?client_id={}&redirect_uri={}&response_type=code&scope=openid%20email%20profile&access_type=offline",
            urlencoding::encode(&config.client_id),
            urlencoding::encode(&config.redirect_uri)
        );

        // Open browser for authentication
        if let Err(e) = webbrowser::open(&auth_url) {
            return Err(format!("Failed to open browser: {}", e));
        }

        Ok(auth_url)
    } else {
        Err("OAuth not configured".to_string())
    }
}

#[tauri::command]
pub async fn google_oauth_callback(
    code: String,
    state: State<'_, crate::AppState>,
) -> Result<UserAccount, String> {
    // Check if code is provided, otherwise try to get from callback server
    let auth_code = if code.is_empty() {
        match state.oauth_callback_server.get_code() {
            Some(c) => {
                state.oauth_callback_server.clear_code();
                c
            }
            None => return Err("No authorization code available".to_string()),
        }
    } else {
        code
    };
    // Get config first, then drop the guard
    let config = {
        let oauth_guard = state.oauth_config.lock().unwrap();
        oauth_guard.as_ref().ok_or("OAuth not configured")?.clone()
    };

    let client = create_http_client()?;

    info!("Exchanging OAuth code for tokens");

    // Exchange code for tokens with retry
    let token_data: serde_json::Value = retry_request(
        || async {
            let response = client
                .post("https://oauth2.googleapis.com/token")
                .form(&[
                    ("client_id", &config.client_id),
                    ("client_secret", &config.client_secret),
                    ("redirect_uri", &config.redirect_uri),
                    ("grant_type", &"authorization_code".to_string()),
                    ("code", &auth_code),
                ])
                .send()
                .await
                .map_err(|e| format!("Failed to exchange code: {}", e))?;

            // Check response status
            if !response.status().is_success() {
                return Err(format!("Token exchange failed with status: {}", response.status()));
            }

            response
                .json()
                .await
                .map_err(|e| format!("Failed to parse token response: {}", e))
        },
        3,
        "Token exchange",
    ).await?;

    let access_token = token_data["access_token"]
        .as_str()
        .ok_or("No access token in response")?;

    // Optional ID token for Firebase sign-in
    let id_token = token_data["id_token"].as_str().map(|s| s.to_string());

    info!("Successfully obtained access token");

    // Get user info from Google with retry
    let user_data: serde_json::Value = retry_request(
        || async {
            let response = client
                .get("https://www.googleapis.com/oauth2/v2/userinfo")
                .bearer_auth(access_token)
                .send()
                .await
                .map_err(|e| format!("Failed to get user info: {}", e))?;

            // Check response status
            if !response.status().is_success() {
                return Err(format!("User info request failed with status: {}", response.status()));
            }

            response
                .json()
                .await
                .map_err(|e| format!("Failed to parse user response: {}", e))
        },
        3,
        "User info fetch",
    ).await?;

    let user_account = UserAccount {
        id: user_data["id"].as_str().unwrap_or("").to_string(),
        email: user_data["email"].as_str().unwrap_or("").to_string(),
        name: user_data["name"].as_str().unwrap_or("").to_string(),
        avatar_url: user_data["picture"].as_str().map(|s| s.to_string()),
        created_at: chrono::Utc::now().to_rfc3339(),
        subscription_tier: "free".to_string(),
    };

    // Store authentication state
    let auth_state = GoogleAuthState {
        access_token: Some(access_token.to_string()),
        refresh_token: token_data["refresh_token"].as_str().map(|s| s.to_string()),
        id_token,
        user_info: Some(user_account.clone()),
        expires_at: Some(chrono::Utc::now().timestamp() as u64 + 3600), // 1 hour
    };

    *state.google_auth.lock().unwrap() = Some(auth_state);
    *state.user_account.lock().unwrap() = Some(user_account.clone());

    info!("User {} authenticated successfully", user_account.email);
    Ok(user_account)
}

#[derive(Debug, Clone, Serialize)]
pub struct OAuthTokens {
    pub access_token: Option<String>,
    pub id_token: Option<String>,
}

#[tauri::command]
pub async fn get_google_oauth_tokens(state: State<'_, crate::AppState>) -> Result<OAuthTokens, String> {
    let auth_guard = state.google_auth.lock().unwrap();
    if let Some(ga) = auth_guard.as_ref() {
        Ok(OAuthTokens {
            access_token: ga.access_token.clone(),
            id_token: ga.id_token.clone(),
        })
    } else {
        Err("Not authenticated".to_string())
    }
}

#[tauri::command]
pub async fn get_user_account(state: State<'_, crate::AppState>) -> Result<UserAccount, String> {
    let user_guard = state.user_account.lock().unwrap();

    if let Some(user) = user_guard.as_ref() {
        Ok(user.clone())
    } else {
        Err("No user account found. Please sign in.".to_string())
    }
}

#[tauri::command]
pub async fn google_oauth_logout(state: State<'_, crate::AppState>) -> Result<(), String> {
    *state.google_auth.lock().unwrap() = None;
    *state.user_account.lock().unwrap() = None;
    Ok(())
}

#[tauri::command]
pub async fn get_oauth_code(state: State<'_, crate::AppState>) -> Result<Option<String>, String> {
    Ok(state.oauth_callback_server.get_code())
}
