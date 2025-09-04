use serde::{Deserialize, Serialize};
use tauri::State;
use log::{info, warn, error};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StripePaymentRequest {
    pub amount: u32,
    pub payment_type: String, // "credits" or "subscription"
    pub tier: Option<String>,
    pub credits: Option<u32>,
}

#[tauri::command]
pub async fn create_stripe_payment_session(
    request: StripePaymentRequest,
    state: State<'_, crate::AppState>,
) -> Result<String, String> {
    info!("Creating Stripe payment session for type: {}", request.payment_type);

    // Validate request
    if request.amount <= 0 {
        error!("Invalid payment amount: {}", request.amount);
        return Err("Payment amount must be greater than 0".to_string());
    }

    if request.amount > 1000000 { // $10,000 limit
        error!("Payment amount exceeds maximum: {}", request.amount);
        return Err("Payment amount exceeds maximum allowed".to_string());
    }

    if !["credits", "subscription"].contains(&request.payment_type.as_str()) {
        error!("Invalid payment type: {}", request.payment_type);
        return Err("Invalid payment type. Must be 'credits' or 'subscription'".to_string());
    }

    // Validate credits for credit purchases
    if request.payment_type == "credits" {
        if let Some(credits) = request.credits {
            if credits <= 0 || credits > 10000 {
                error!("Invalid credits amount: {}", credits);
                return Err("Credits must be between 1 and 10,000".to_string());
            }
        } else {
            return Err("Credits amount required for credit purchases".to_string());
        }
    }

    // Validate tier for subscriptions
    if request.payment_type == "subscription" {
        if let Some(tier) = &request.tier {
            if !["basic", "premium", "enterprise"].contains(&tier.as_str()) {
                error!("Invalid subscription tier: {}", tier);
                return Err("Invalid subscription tier".to_string());
            }
        } else {
            return Err("Subscription tier required for subscription purchases".to_string());
        }
    }

    let user_guard = state.user_account.lock().unwrap();
    let user = user_guard.as_ref().ok_or_else(|| {
        warn!("Payment attempt by unauthenticated user");
        "User not authenticated".to_string()
    })?;

    info!("Processing payment for user: {}", user.email);

    // Mock Stripe session creation - in real implementation, call Stripe API
    let session_id = format!("cs_{}", uuid::Uuid::new_v4().simple());
    let checkout_url = format!("https://checkout.stripe.com/pay/{}", session_id);

    // In a real implementation, you would:
    // 1. Create a Stripe checkout session
    // 2. Include customer ID, line items, success/cancel URLs
    // 3. Return the actual Stripe checkout URL

    info!("Mock Stripe payment session created: {}", session_id);
    info!("  Type: {}", request.payment_type);
    info!("  Amount: ${:.2}", request.amount as f64 / 100.0);
    if let Some(credits) = request.credits {
        info!("  Credits: {}", credits);
    }
    if let Some(tier) = &request.tier {
        info!("  Tier: {}", tier);
    }

    Ok(checkout_url)
}

#[tauri::command]
pub async fn cancel_subscription(state: State<'_, crate::AppState>) -> Result<(), String> {
    info!("Processing subscription cancellation request");

    // Check authentication first, then drop the guard
    let user_email = {
        let user_guard = state.user_account.lock().unwrap();
        let user = user_guard.as_ref().ok_or_else(|| {
            warn!("Subscription cancellation attempt by unauthenticated user");
            "User not authenticated".to_string()
        })?;
        user.email.clone()
    };

    info!("Cancelling subscription for user: {}", user_email);

    // Mock subscription cancellation - in real implementation, call Stripe API
    info!("Mock subscription cancellation initiated for user: {}", user_email);

    // In a real implementation, you would:
    // 1. Call Stripe API to cancel the subscription
    // 2. Update your database
    // 3. Send confirmation email
    // 4. Handle potential errors from Stripe API

    // Simulate processing time
    tokio::time::sleep(tokio::time::Duration::from_millis(1000)).await;

    info!("Subscription cancellation completed for user: {}", user_email);
    Ok(())
}