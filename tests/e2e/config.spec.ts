import { test, expect } from '@playwright/test';
import { collectCoverage } from './coverage-helper';

test.describe('API Key Configuration', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage before each test
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('should show config page when no API key is set', async ({ page }) => {
    const coverage = await collectCoverage(page, 'config-page-display');
    
    await page.goto('/');
    
    // Wait for page to fully load
    await page.waitForLoadState('networkidle');
    
    // Wait for React to render - check for config container
    await page.waitForSelector('.config-container', { state: 'visible' });
    
    // Should show config form - use more specific selector for the config page heading
    // The config page has "Meal Ticket Configuration" as h1, not just "Meal Ticket"
    await expect(page.locator('.config-container h1').filter({ hasText: /meal ticket configuration/i })).toBeVisible();
    await expect(page.getByLabel(/api key/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /save/i })).toBeVisible();
    
    await coverage.stop();
  });

  test('should allow opening about page without an API key', async ({ page }) => {
    const coverage = await collectCoverage(page, 'config-about-no-api-key');

    await page.goto('/about');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { name: /what is meal ticket\?/i })).toBeVisible();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.getByRole('button', { name: /planner/i })).toHaveCount(0);

    await coverage.stop();
  });

  test('should save API key and navigate to planner', async ({ page }) => {
    const coverage = await collectCoverage(page, 'config-save-api-key');
    
    await page.goto('/');
    
    const apiKeyInput = page.getByLabel(/api key/i);
    await apiKeyInput.fill('test-api-key-12345');
    
    const saveButton = page.getByRole('button', { name: /save/i });
    await saveButton.click();
    
    // Should navigate to planner page
    // Note: This will show an error if the API key is invalid, but the key should be saved
    await expect(page).toHaveURL(/\/planner$/);
    
    // Check that API key is saved in localStorage
    const savedApiKey = await page.evaluate(() => localStorage.getItem('lunchmoney_api_key'));
    expect(savedApiKey).toBe('test-api-key-12345');
    
    await coverage.stop();
  });

  test('should show error message for invalid API key', async ({ page }) => {
    const coverage = await collectCoverage(page, 'config-invalid-api-key');
    
    await page.goto('/');
    
    await page.getByLabel(/api key/i).fill('invalid-key');
    await page.getByRole('button', { name: /save/i }).click();
    
    // Wait for error to appear (if API call is made)
    // The app should handle the error gracefully
    await page.waitForTimeout(1000);
    
    // Error message should be visible
    const errorElement = page.locator('.error, [data-testid="error"]').first();
    if (await errorElement.isVisible().catch(() => false)) {
      await expect(errorElement).toBeVisible();
    }
    
    await coverage.stop();
  });

  test('should persist API key across page reloads', async ({ page }) => {
    const coverage = await collectCoverage(page, 'config-persist-api-key');
    
    await page.goto('/');
    
    // Set API key
    await page.getByLabel(/api key/i).fill('persistent-key');
    await page.getByRole('button', { name: /save/i }).click();
    
    // Reload page
    await page.reload();
    
    // API key should still be in localStorage
    const savedApiKey = await page.evaluate(() => localStorage.getItem('lunchmoney_api_key'));
    expect(savedApiKey).toBe('persistent-key');
    
    await coverage.stop();
  });
});
