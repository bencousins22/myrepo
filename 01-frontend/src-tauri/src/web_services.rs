use serde::{Deserialize, Serialize};
use log::{info, warn, error};
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WebSearchRequest {
    pub query: String,
    pub include_news: bool,
    pub max_results: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResult {
    pub title: String,
    pub link: String,
    pub snippet: String,
    pub position: u32,
    pub source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NewsResult {
    pub title: String,
    pub link: String,
    pub snippet: String,
    pub date: String,
    pub source: String,
    pub image_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WebSearchResponse {
    pub organic: Vec<SearchResult>,
    pub news: Vec<NewsResult>,
    pub query: String,
    pub timestamp: u64,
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
pub async fn perform_web_search(
    query: String,
    include_news: bool,
    max_results: u32,
) -> Result<WebSearchResponse, String> {
    // Input validation and sanitization
    if query.is_empty() || query.len() > 500 {
        return Err("Query must be 1-500 characters".to_string());
    }

    // Sanitize query - remove potentially harmful characters
    let sanitized_query = query
        .chars()
        .filter(|c| c.is_alphanumeric() || c.is_whitespace() || *c == '-' || *c == '_' || *c == '.')
        .collect::<String>()
        .trim()
        .to_string();

    if sanitized_query.is_empty() {
        return Err("Query contains no valid characters".to_string());
    }

    // Validate max_results
    if max_results == 0 || max_results > 50 {
        return Err("max_results must be between 1 and 50".to_string());
    }

    let serper_api_key = std::env::var("SERPER_API_KEY")
        .map_err(|_| "Serper API key not found. Please set SERPER_API_KEY environment variable.")?;

    if serper_api_key.is_empty() {
        return Err("Serper API key is empty. Please provide a valid API key.".to_string());
    }

    // Create HTTP client with timeout
    let client = create_http_client()?;

    info!("Performing web search for query: '{}'", sanitized_query);

    // Perform web search with retry
    let search_data: serde_json::Value = retry_request(
        || async {
            let search_url = "https://google.serper.dev/search";
            let search_body = serde_json::json!({
                "q": sanitized_query,
                "num": max_results
            });

            let response = client
                .post(search_url)
                .header("X-API-KEY", &serper_api_key)
                .header("Content-Type", "application/json")
                .json(&search_body)
                .send()
                .await
                .map_err(|e| format!("Failed to perform search: {}", e))?;

            // Check response status
            if !response.status().is_success() {
                return Err(format!("Search API returned status: {}", response.status()));
            }

            response
                .json()
                .await
                .map_err(|e| format!("Failed to parse search response: {}", e))
        },
        3,
        "Web search",
    ).await?;

    // Parse organic results
    let mut organic_results = Vec::new();
    if let Some(organic) = search_data["organic"].as_array() {
        for (index, result) in organic.iter().enumerate() {
            if index >= max_results as usize {
                break;
            }

            organic_results.push(SearchResult {
                title: result["title"].as_str().unwrap_or("").to_string(),
                link: result["link"].as_str().unwrap_or("").to_string(),
                snippet: result["snippet"].as_str().unwrap_or("").to_string(),
                position: (index + 1) as u32,
                source: result["source"].as_str().map(|s| s.to_string()),
            });
        }
    }

    // Parse news results if requested
    let mut news_results = Vec::new();
    if include_news {
        info!("Fetching news results for query: '{}'", sanitized_query);

        let news_data_result = retry_request(
            || async {
                let news_url = "https://google.serper.dev/news";
                let news_body = serde_json::json!({
                    "q": sanitized_query,
                    "num": 5
                });

                let response = client
                    .post(news_url)
                    .header("X-API-KEY", &serper_api_key)
                    .header("Content-Type", "application/json")
                    .json(&news_body)
                    .send()
                    .await
                    .map_err(|e| format!("Failed to perform news search: {}", e))?;

                // Check response status
                if !response.status().is_success() {
                    return Err(format!("News API returned status: {}", response.status()));
                }

                response
                    .json::<serde_json::Value>()
                    .await
                    .map_err(|e| format!("Failed to parse news response: {}", e))
            },
            3,
            "News search",
        ).await;

        match news_data_result {
            Ok(news_data) => {
                if let Some(news) = news_data["news"].as_array() {
                    for article in news.iter().take(5) {
                        news_results.push(NewsResult {
                            title: article["title"].as_str().unwrap_or("").to_string(),
                            link: article["link"].as_str().unwrap_or("").to_string(),
                            snippet: article["snippet"].as_str().unwrap_or("").to_string(),
                            date: article["date"].as_str().unwrap_or("").to_string(),
                            source: article["source"].as_str().unwrap_or("").to_string(),
                            image_url: article["imageUrl"].as_str().map(|s| s.to_string()),
                        });
                    }
                    info!("Retrieved {} news articles", news_results.len());
                }
            }
            Err(e) => {
                warn!("Failed to fetch news results: {}. Continuing without news.", e);
            }
        }
    }

    let response = WebSearchResponse {
        organic: organic_results,
        news: news_results,
        query: sanitized_query.clone(),
        timestamp: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs(),
    };

    info!("Web search completed successfully. Found {} organic results and {} news articles",
          response.organic.len(), response.news.len());

    Ok(response)
}

#[tauri::command]
pub async fn generate_research_summary(prompt: String, query: String) -> Result<String, String> {
    info!("Generating research summary for query: '{}'", query);

    // Input validation
    if query.is_empty() || query.len() > 1000 {
        return Err("Query must be 1-1000 characters".to_string());
    }

    if prompt.len() > 2000 {
        return Err("Prompt must be less than 2000 characters".to_string());
    }

    // Mock research summary generation
    // In a real implementation, this would use an LLM API to generate summaries
    info!("Processing research summary with prompt length: {}", prompt.len());

    let summary = format!(
        "Research Summary for '{}':

Based on the search results, here are the key findings:

• Multiple sources discuss various aspects of the topic
• Current trends and developments are highlighted
• Expert opinions and analysis are provided
• Recent news and updates are covered

This summary provides a comprehensive overview of the research findings.",
        query
    );

    // Simulate processing time
    tokio::time::sleep(tokio::time::Duration::from_millis(2000)).await;

    info!("Research summary generated successfully for query: '{}'", query);
    Ok(summary)
}