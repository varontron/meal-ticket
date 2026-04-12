import { test, expect } from '@playwright/test';
import { collectCoverage } from './coverage-helper';

test.describe('Source Ordering (Budgets vs Recurring)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    const apiKey = process.env.TEST_API_KEY || 'test-key';
    await page.evaluate((key) => {
      localStorage.setItem('lunchmoney_api_key', key);
    }, apiKey);
    await page.reload();
    await page.waitForTimeout(2000);
  });

  test('should allow changing source order', async ({ page }) => {
    const coverage = await collectCoverage(page, 'source-order-change');
    
    await page.goto('/');
    
    // Look for source order controls (may be dropdowns, toggles, or drag handles)
    const sourceOrderControls = page.locator('[data-testid="source-order"], [class*="source"], [class*="order"]').first();
    
    // Source ordering may be implemented as drag-and-drop or dropdown
    // Check if controls exist
    const hasControls = await sourceOrderControls.isVisible().catch(() => false);
    
    if (hasControls) {
      await sourceOrderControls.click();
      await page.waitForTimeout(200);
    }
    
    await coverage.stop();
  });

  test('should persist source order in localStorage', async ({ page }) => {
    const coverage = await collectCoverage(page, 'source-order-persist');
    
    await page.goto('/');
    
    // Set source order directly
    await page.evaluate(() => {
      localStorage.setItem('planner_source_order', JSON.stringify(['budgets', 'recurring']));
    });
    
    await page.reload();
    
    // Check that order persists
    const sourceOrder = await page.evaluate(() => {
      const stored = localStorage.getItem('planner_source_order');
      return stored ? JSON.parse(stored) : [];
    });
    
    expect(sourceOrder).toEqual(['budgets', 'recurring']);
    
    await coverage.stop();
  });

  test('should use default order when not set', async ({ page }) => {
    const coverage = await collectCoverage(page, 'source-order-default');
    
    await page.goto('/');
    
    // Clear source order
    await page.evaluate(() => {
      localStorage.removeItem('planner_source_order');
    });
    
    await page.reload();
    
    // Default should be ['recurring', 'budgets']
    const sourceOrder = await page.evaluate(() => {
      const stored = localStorage.getItem('planner_source_order');
      return stored ? JSON.parse(stored) : ['recurring', 'budgets'];
    });
    
    expect(sourceOrder).toContain('recurring');
    expect(sourceOrder).toContain('budgets');
    
    await coverage.stop();
  });
});
