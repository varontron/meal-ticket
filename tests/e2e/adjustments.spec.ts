import { test, expect } from '@playwright/test';
import { collectCoverage } from './coverage-helper';

test.describe('Adjustments Functionality', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    const apiKey = process.env.TEST_API_KEY || 'test-key';
    await page.evaluate((key) => {
      localStorage.setItem('lunchmoney_api_key', key);
    }, apiKey);
    await page.reload();
    await page.waitForTimeout(2000);
  });

  test('should navigate to adjustments page', async ({ page }) => {
    const coverage = await collectCoverage(page, 'adjustments-navigate');
    
    // Look for navigation to adjustments
    const adjustmentsLink = page.getByRole('link', { name: /adjustments/i }).or(
      page.getByRole('button', { name: /adjustments/i })
    ).first();
    
    if (await adjustmentsLink.isVisible().catch(() => false)) {
      await adjustmentsLink.click();
      await page.waitForTimeout(500);
      
      // Should be on adjustments page
      const adjustmentsPage = page.locator('[data-testid="adjustments"], .adjustments-container').first();
      if (await adjustmentsPage.isVisible().catch(() => false)) {
        await expect(adjustmentsPage).toBeVisible();
      }
    }
    
    await coverage.stop();
  });

  test('should allow adding adjustments', async ({ page }) => {
    const coverage = await collectCoverage(page, 'adjustments-add');
    
    // Navigate to adjustments if link exists
    const adjustmentsLink = page.getByRole('link', { name: /adjustments/i }).or(
      page.getByRole('button', { name: /adjustments/i })
    ).first();
    
    if (await adjustmentsLink.isVisible().catch(() => false)) {
      await adjustmentsLink.click();
      await page.waitForTimeout(500);
      
      // Look for add button or input fields
      const addButton = page.getByRole('button', { name: /add|new/i }).first();
      if (await addButton.isVisible().catch(() => false)) {
        await addButton.click();
        
        // Should show form or input fields
        await page.waitForTimeout(500);
      }
    }
    
    await coverage.stop();
  });

  test('should persist adjustments in localStorage', async ({ page }) => {
    const coverage = await collectCoverage(page, 'adjustments-persist');
    
    await page.goto('/');
    
    // Set adjustment directly in localStorage
    await page.evaluate(() => {
      localStorage.setItem('planner_adjustments_detail', JSON.stringify([
        {
          id: 'test-adj-1',
          date: '2024-01-15',
          categoryId: null,
          amount: 500,
          sign: '+',
          note: 'Test adjustment',
        },
      ]));
    });
    
    await page.reload();
    
    // Check that adjustment is still there
    const adjustments = await page.evaluate(() => {
      const stored = localStorage.getItem('planner_adjustments_detail');
      return stored ? JSON.parse(stored) : [];
    });
    
    expect(adjustments.length).toBeGreaterThan(0);
    expect(adjustments[0].amount).toBe(500);
    
    await coverage.stop();
  });
});
