use serde::{Deserialize, Serialize};
use tauri::State;
use log::{info, warn};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreditBalance {
    pub total_credits: u32,
    pub used_credits: u32,
    pub remaining_credits: u32,
    pub last_updated: String,
    pub expires_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Subscription {
    pub id: String,
    pub status: String,
    pub current_period_start: String,
    pub current_period_end: String,
    pub tier: String,
    pub price: u32,
    pub currency: String,
    pub auto_renew: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Transaction {
    pub id: String,
    pub transaction_type: String,
    pub amount: u32,
    pub credits: Option<u32>,
    pub currency: String,
    pub status: String,
    pub created_at: String,
    pub description: String,
}

#[tauri::command]
pub async fn get_credit_balance(_state: State<'_, crate::AppState>) -> Result<CreditBalance, String> {
    info!("Retrieving credit balance");

    // Mock credit balance - in real implementation, fetch from your backend API
    let balance = CreditBalance {
        total_credits: 1000,
        used_credits: 350,
        remaining_credits: 650,
        last_updated: chrono::Utc::now().to_rfc3339(),
        expires_at: Some((chrono::Utc::now() + chrono::Duration::days(30)).to_rfc3339()),
    };

    info!("Credit balance: {} total, {} remaining", balance.total_credits, balance.remaining_credits);
    Ok(balance)
}

#[tauri::command]
pub async fn get_subscription_info(state: State<'_, crate::AppState>) -> Result<Subscription, String> {
    info!("Retrieving subscription information");

    let user_guard = state.user_account.lock().unwrap();

    if let Some(user) = user_guard.as_ref() {
        info!("Getting subscription for user: {}", user.email);

        // Mock subscription - in real implementation, fetch from Stripe API
        let subscription = Subscription {
            id: "sub_123456".to_string(),
            status: "active".to_string(),
            current_period_start: chrono::Utc::now().to_rfc3339(),
            current_period_end: (chrono::Utc::now() + chrono::Duration::days(30)).to_rfc3339(),
            tier: user.subscription_tier.clone(),
            price: if user.subscription_tier == "pro" {
                2999
            } else if user.subscription_tier == "enterprise" {
                9999
            } else {
                0
            },
            currency: "USD".to_string(),
            auto_renew: true,
        };

        info!("Subscription info: {} tier, status: {}", subscription.tier, subscription.status);
        Ok(subscription)
    } else {
        warn!("Subscription request by unauthenticated user");
        Err("No user account found".to_string())
    }
}

#[tauri::command]
pub async fn get_transaction_history(limit: Option<u32>) -> Result<Vec<Transaction>, String> {
    info!("Retrieving transaction history with limit: {:?}", limit);

    // Validate limit
    let actual_limit = limit.unwrap_or(50).min(100); // Max 100 transactions

    // Mock transaction history - in real implementation, fetch from your backend
    let transactions = vec![
        Transaction {
            id: "tx_1".to_string(),
            transaction_type: "credit_purchase".to_string(),
            amount: 2500,
            credits: Some(250),
            currency: "USD".to_string(),
            status: "completed".to_string(),
            created_at: chrono::Utc::now().to_rfc3339(),
            description: "Credit purchase - 250 credits".to_string(),
        },
        Transaction {
            id: "tx_2".to_string(),
            transaction_type: "subscription".to_string(),
            amount: 2999,
            credits: None,
            currency: "USD".to_string(),
            status: "completed".to_string(),
            created_at: (chrono::Utc::now() - chrono::Duration::days(7)).to_rfc3339(),
            description: "Pro subscription renewal".to_string(),
        },
    ];

    let result = transactions.into_iter().take(actual_limit as usize).collect::<Vec<_>>();
    info!("Retrieved {} transactions", result.len());
    Ok(result)
}