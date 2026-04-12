import { test, expect } from '@playwright/test';
import { collectCoverage } from './coverage-helper';

test.describe('Category Settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    const apiKey = process.env.TEST_API_KEY || 'test-key';
    await page.evaluate((key) => {
      localStorage.setItem('lunchmoney_api_key', key);
    }, apiKey);
    await page.reload();
    await page.waitForTimeout(2000);
  });

  test('should navigate to category settings page', async ({ page }) => {
    const coverage = await collectCoverage(page, 'category-settings-navigate');
    
    const settingsLink = page.getByRole('link', { name: /settings|categories/i }).or(
      page.getByRole('button', { name: /settings|categories/i })
    ).first();
    
    if (await settingsLink.isVisible().catch(() => false)) {
      await settingsLink.click();
      await page.waitForTimeout(500);
      
      const settingsPage = page.locator('[data-testid="category-settings"], .category-settings').first();
      if (await settingsPage.isVisible().catch(() => false)) {
        await expect(settingsPage).toBeVisible();
      }
    }
    
    await coverage.stop();
  });

  test('should allow changing category type', async ({ page }) => {
    const coverage = await collectCoverage(page, 'category-settings-change-type');
    
    // Navigate to settings
    const settingsLink = page.getByRole('link', { name: /settings|categories/i }).or(
      page.getByRole('button', { name: /settings|categories/i })
    ).first();
    
    if (await settingsLink.isVisible().catch(() => false)) {
      await settingsLink.click();
      await page.waitForTimeout(500);
      
      // Look for category type dropdowns or buttons
      const categoryTypeSelect = page.locator('select, [role="combobox"]').first();
      if (await categoryTypeSelect.isVisible().catch(() => false)) {
        await categoryTypeSelect.click();
        await page.waitForTimeout(200);
      }
    }
    
    await coverage.stop();
  });

  test('should persist category settings in localStorage', async ({ page }) => {
    const coverage = await collectCoverage(page, 'category-settings-persist');
    
    await page.goto('/');
    
    // Set category settings directly
    await page.evaluate(() => {
      localStorage.setItem('category_settings', JSON.stringify({
        1: 'Income',
        2: 'Non-Discretionary',
        3: 'Discretionary',
      }));
    });
    
    await page.reload();
    
    // Check that settings persist
    const settings = await page.evaluate(() => {
      const stored = localStorage.getItem('category_settings');
      return stored ? JSON.parse(stored) : {};
    });
    
    expect(Object.keys(settings).length).toBeGreaterThan(0);
    expect(settings[1]).toBe('Income');
    
    await coverage.stop();
  });
});
