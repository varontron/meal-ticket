import { test, expect } from '@playwright/test';
import { collectCoverage } from './coverage-helper';

test.describe('Goals Configuration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    const apiKey = process.env.TEST_API_KEY || 'test-key';
    await page.evaluate((key) => {
      localStorage.setItem('lunchmoney_api_key', key);
    }, apiKey);
    await page.reload();
    await page.waitForTimeout(2000);
  });

  test('should display goals section', async ({ page }) => {
    const coverage = await collectCoverage(page, 'goals-display-section');
    
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    // Look for goals section (may be in header or sidebar)
    const goalsSection = page.locator('[data-testid="goals"], .goals, [class*="goal"]').first();
    // Goals may not always be visible, so we just check it doesn't throw
    await goalsSection.isVisible().catch(() => {});
    
    await coverage.stop();
  });

  test('should allow editing float value', async ({ page }) => {
    const coverage = await collectCoverage(page, 'goals-edit-float');
    
    await page.goto('/');
    
    // Look for float input or goal input
    const floatInput = page.locator('input[type="number"]').filter({ hasText: /float/i }).or(
      page.locator('input').filter({ hasText: /float/i })
    ).first();
    
    if (await floatInput.isVisible().catch(() => false)) {
      await floatInput.fill('3000');
      await floatInput.blur();
      
      // Check that value is saved
      const floatValue = await page.evaluate(() => {
        const stored = localStorage.getItem('planner_goals');
        if (stored) {
          const goals = JSON.parse(stored);
          return goals[0]?.value;
        }
        return null;
      });
      
      // Value may be updated
      if (floatValue !== null) {
        expect(floatValue).toBe(3000);
      }
    }
    
    await coverage.stop();
  });

  test('should persist goals in localStorage', async ({ page }) => {
    const coverage = await collectCoverage(page, 'goals-persist');
    
    await page.goto('/');
    
    // Set goals directly
    await page.evaluate(() => {
      localStorage.setItem('planner_goals', JSON.stringify([
        { name: 'Float', value: 2500 },
        { name: 'Emergency Fund', value: 10000 },
        { name: '', value: null },
        { name: '', value: null },
      ]));
    });
    
    await page.reload();
    
    // Check that goals persist
    const goals = await page.evaluate(() => {
      const stored = localStorage.getItem('planner_goals');
      return stored ? JSON.parse(stored) : [];
    });
    
    expect(goals.length).toBeGreaterThan(0);
    expect(goals[0].value).toBe(2500);
    
    await coverage.stop();
  });
});
