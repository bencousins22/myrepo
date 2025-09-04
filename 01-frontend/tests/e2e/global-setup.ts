import { chromium, FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
  console.log('🚀 Starting global setup...');
  
  // Launch browser for setup
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  try {
    // Perform any global setup tasks here
    // For example, authenticate a user and save auth state
    
    // Navigate to login page
    await page.goto('/');
    
    // Check if the app is running
    await page.waitForSelector('body', { timeout: 30000 });
    
    console.log('✅ Application is running and accessible');
    
    // You can add more setup steps here:
    // - Create test data
    // - Setup authentication
    // - Initialize test databases
    
  } catch (error) {
    console.error('❌ Global setup failed:', error);
    throw error;
  } finally {
    await browser.close();
  }
  
  console.log('✅ Global setup completed');
}

export default globalSetup;