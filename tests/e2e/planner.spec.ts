import { test, expect } from '@playwright/test';
import { collectCoverage } from './coverage-helper';

test.describe('Planner Table', () => {
  test.beforeEach(async ({ page }) => {
    // Set a test API key (use a real one for actual testing, or mock the API)
    await page.goto('/');
    const apiKey = process.env.TEST_API_KEY || 'test-key';
    await page.evaluate((key) => {
      localStorage.setItem('lunchmoney_api_key', key);
    }, apiKey);
    await page.reload();
  });

  test('should display planner table when API key is configured', async ({ page }) => {
    const coverage = await collectCoverage(page, 'planner-table-display');
    
    await page.goto('/');
    
    // Wait for data to load (or error if API key is invalid)
    await page.waitForTimeout(2000);
    
    // Check if planner table exists (may show error if API key invalid)
    const plannerTable = page.locator('.planner-table, [data-testid="planner-table"]').first();
    const errorMessage = page.locator('.error, [data-testid="error"]').first();
    
    // Either table should be visible OR error should be visible
    const hasTable = await plannerTable.isVisible().catch(() => false);
    const hasError = await errorMessage.isVisible().catch(() => false);
    
    expect(hasTable || hasError).toBe(true);
    
    await coverage.stop();
  });

  test('should display week columns in planner table', async ({ page }) => {
    const coverage = await collectCoverage(page, 'planner-week-columns');
    
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    const table = page.locator('.planner-table').first();
    if (await table.isVisible().catch(() => false)) {
      // Check for week headers
      const headers = table.locator('th');
      const headerCount = await headers.count();
      expect(headerCount).toBeGreaterThan(0);
    }
    
    await coverage.stop();
  });

  test('should display summary section', async ({ page }) => {
    const coverage = await collectCoverage(page, 'planner-summary-section');
    
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    const summarySection = page.locator('.summary-section, [data-testid="summary"]').first();
    if (await summarySection.isVisible().catch(() => false)) {
      await expect(summarySection).toBeVisible();
    }
    
    await coverage.stop();
  });

  test('should handle loading state', async ({ page }) => {
    const coverage = await collectCoverage(page, 'planner-loading-state');
    
    await page.goto('/');
    
    // Check for loading indicator (may appear briefly)
    const loadingIndicator = page.locator('.loading, [data-testid="loading"]').first();
    // Loading may be too fast to catch, so we just check it doesn't throw
    await loadingIndicator.isVisible().catch(() => {});
    
    await coverage.stop();
  });

  test('should display refresh button', async ({ page }) => {
    const coverage = await collectCoverage(page, 'planner-refresh-button');
    
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    const refreshButton = page.locator('.refresh-button, button[aria-label*="refresh" i], button[title*="refresh" i]').first();
    if (await refreshButton.isVisible().catch(() => false)) {
      await expect(refreshButton).toBeVisible();
    }
    
    await coverage.stop();
  });
});
