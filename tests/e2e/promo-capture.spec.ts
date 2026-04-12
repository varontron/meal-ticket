import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';

const PROMO_API_KEY = process.env.PROMO_CAPTURE_LUNCHMONEY_API_KEY?.trim() ?? '';

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../artifacts/promo',
);

function buildPromoStorageState() {
  return {
    localStorage: {
      lunchmoney_api_key: PROMO_API_KEY,
      planner_starting_balance: '3595',
      planner_source_order: '["recurring","budgets"]',
      planner_goals:
        '[{"name":"Buffer","value":2000},{"name":"Downpayment","value":18000},{"name":"","value":null},{"name":"","value":null}]',
      planner_week_start_day: '0',
      planner_adjustments_detail:
        '[{"id":"1773597017677","date":"2026-12-15","categoryId":2571535,"amount":1500,"sign":"-","note":"Xmas gifts for my peeps"},{"id":"1773596801483","date":"2027-04-05","categoryId":2571576,"amount":18000,"sign":"-","note":"Downpayment on Condo"},{"id":"1773596468833","date":"2026-06-27","categoryId":2581901,"amount":400,"sign":"-","note":"Scuba Lesson"},{"id":"1773595953510","date":"2026-04-24","categoryId":2571557,"amount":1200,"sign":"-","note":"Dental Crown"},{"id":"1773595854170","date":"2026-07-13","categoryId":2571547,"amount":3000,"sign":"-","note":"Mexico"}]',
      category_settings:
        '{"859800":"Income","859801":"Debt","859802":"Debt","859803":"Income","859804":null,"859805":null,"859807":"Debt","859809":"Debt","859810":"Debt","859812":"Debt","859813":"Debt","859814":"Debt","859816":"Debt","859818":null,"859821":"Debt","859822":null,"859823":"Debt","859824":"Debt","859827":"Debt","859828":"Debt","859829":null,"859833":null,"859835":null,"899126":null,"899289":null,"899290":null,"899677":"Non-Discretionary","899712":"Non-Discretionary","899718":"Discretionary","901800":"Non-Discretionary","1136751":null,"1139172":"Non-Discretionary","1139718":"Debt","1144444":"Non-Discretionary","1147323":"Debt","1147327":"Debt","1147418":"Debt","1191167":"Debt","2571476":null,"2571495":"Debt","2571567":"Income","2571568":"Income","2571570":"Non-Discretionary","2571571":null,"2571572":null,"2571574":null,"2571575":null,"2571585":null,"2571586":null,"2581897":"Non-Discretionary","2581898":"Non-Discretionary","2581899":"Non-Discretionary","2581900":"Debt"}',
    },
    sessionStorage: {
      adjustmentFocusDate: '2027-03-14',
    },
  };
}

const FOCUS_WEEK_LABEL = '14-Mar';

test.describe('Promo Capture', () => {
  test.describe.configure({ mode: 'serial' });
  test.use({
    colorScheme: 'light',
    viewport: { width: 1600, height: 1200 },
  });

  test('captures a screenshot-led promo sequence', async ({ page }) => {
    test.skip(!PROMO_API_KEY, 'Set PROMO_CAPTURE_LUNCHMONEY_API_KEY (e.g. in .env) to run promo capture');
    await mkdir(SCREENSHOT_DIR, { recursive: true });
    await seedPromoState(page);

    await page.getByRole('button', { name: /settings/i }).click();
    await expect(page.locator('.config-container h1')).toHaveText(/meal ticket configuration/i);
    await scrollToTop(page);
    await capturePage(page, '01-settings-overview');

    await page.getByRole('button', { name: /planner/i }).click();
    await waitForPlanner(page);
    await scrollToTop(page);
    await capturePage(page, '02-planner-balance-trends');

    await page.getByRole('button', { name: /spending habits/i }).click();
    await page.waitForTimeout(400);
    await capturePage(page, '03-planner-spending-habits');

    await page.getByRole('button', { name: /adjustments/i }).click();
    await expect(page.locator('.adjustments-container')).toBeVisible();
    await capturePage(page, '04-adjustments-existing');

    await page.getByRole('button', { name: /planner/i }).click();
    await waitForPlanner(page);
    await expandFocusWeek(page);
    await page.waitForTimeout(400);
    await capturePage(page, '05-planner-downpayment-impact');
  });
});

async function seedPromoState(page: Page) {
  await page.addInitScript(
    ({ storageState }) => {
      localStorage.clear();
      sessionStorage.clear();

      Object.entries(storageState.localStorage).forEach(([key, value]) => {
        if (value !== null) {
          localStorage.setItem(key, value);
        }
      });

      Object.entries(storageState.sessionStorage).forEach(([key, value]) => {
        if (value !== null) {
          sessionStorage.setItem(key, value);
        }
      });
    },
    { storageState: buildPromoStorageState() },
  );

  await page.goto('/');
  await waitForPlanner(page);
}

async function waitForPlanner(page: Page) {
  await expect(page.locator('.planner-table')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.loading')).toHaveCount(0);
  await page.waitForTimeout(1200);
}

async function scrollToTop(page: Page) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'auto' }));
  await page.waitForTimeout(250);
}

async function expandFocusWeek(page: Page) {
  const focusRow = page.locator('tr', {
    has: page.locator('.date-cell', { hasText: FOCUS_WEEK_LABEL }),
  }).first();

  await focusRow.scrollIntoViewIfNeeded();
  await focusRow.locator('.toggle-column-cell').click();
}

async function capturePage(page: Page, fileName: string) {
  await page.screenshot({
    animations: 'disabled',
    caret: 'hide',
    path: path.join(SCREENSHOT_DIR, `${fileName}.png`),
  });
}
