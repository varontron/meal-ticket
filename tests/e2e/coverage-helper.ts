import type { Page } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

/**
 * Helper to collect and save coverage data from Playwright E2E tests
 * 
 * Usage in your E2E tests:
 * ```ts
 * import { collectCoverage } from './coverage-helper';
 * 
 * test('my test', async ({ page }) => {
 *   const coverage = await collectCoverage(page, 'my-test');
 *   // ... your test code ...
 *   await coverage.stop();
 * });
 * ```
 */
export async function collectCoverage(page: Page, testName: string) {
  // Start collecting JavaScript coverage
  await page.coverage.startJSCoverage();
  
  return {
    /**
     * Stop collecting and save coverage data
     * Returns the coverage data for potential merging
     */
    stop: async () => {
      const coverage = await page.coverage.stopJSCoverage();
      
      // Filter to only include our source files (exclude node_modules, etc.)
      const sourceCoverage = coverage.filter(entry => {
        const url = entry.url;
        return (
          url.includes('localhost:5173') && 
          (url.includes('/src/') || url.includes('/@fs/')) &&
          !url.includes('node_modules') &&
          !url.includes('vite')
        );
      });
      
      if (sourceCoverage.length > 0) {
        // Create coverage directory if it doesn't exist
        const coverageDir = join(process.cwd(), 'coverage', 'e2e');
        mkdirSync(coverageDir, { recursive: true });
        
        // Save coverage data as JSON
        const safeTestName = testName.replace(/[^a-z0-9]/gi, '-').toLowerCase();
        const coverageFile = join(coverageDir, `${safeTestName}.json`);
        writeFileSync(coverageFile, JSON.stringify(sourceCoverage, null, 2));
        
        console.log(`[Coverage] Saved E2E coverage for: ${testName} (${sourceCoverage.length} files)`);
      }
      
      return sourceCoverage;
    }
  };
}
