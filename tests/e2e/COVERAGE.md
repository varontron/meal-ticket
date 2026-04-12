# E2E Test Coverage Collection

This directory contains utilities for collecting code coverage from Playwright E2E tests.

## How It Works

E2E coverage collection uses Playwright's built-in JavaScript coverage API, which collects coverage data from the browser runtime. This is different from unit test coverage (which uses Vitest's v8 coverage), but provides valuable insights into what code paths are exercised during end-to-end tests.

## Setup

1. **Source maps are enabled** in `vite.config.ts` for dev mode (needed to map coverage back to source files)

2. **Coverage helper** (`coverage-helper.ts`) provides utilities to collect and save coverage data

## Usage

### Basic Usage

Import and use the coverage helper in your E2E tests:

```typescript
import { test } from '@playwright/test';
import { collectCoverage } from './coverage-helper';

test('my test', async ({ page }) => {
  // Start collecting coverage
  const coverage = await collectCoverage(page, 'my-test-name');
  
  // Your test code here
  await page.goto('/');
  // ... test actions ...
  
  // Stop collecting and save coverage
  await coverage.stop();
});
```

### Running Tests with Coverage

```bash
# Run E2E tests with coverage collection
npm run test:e2e:coverage

# Or run all tests (unit + integration + E2E with coverage)
npm run test:coverage:all
```

## Coverage Data

Coverage data is saved to `coverage/e2e/` directory as JSON files. Each test generates a separate coverage file.

## Limitations & Notes

1. **Format Difference**: Playwright coverage uses V8's raw coverage format, which is different from Vitest's coverage format. Merging them requires additional tooling.

2. **Source Maps**: Coverage collection relies on source maps being available. Make sure your dev server has source maps enabled (already configured in `vite.config.ts`).

3. **Browser Support**: Coverage collection works best with Chromium-based browsers. Firefox and WebKit support may be limited.

4. **Performance**: Collecting coverage adds overhead to test execution. Consider only enabling it when needed.

5. **Merging Coverage**: To merge E2E coverage with unit test coverage, you would need to:
   - Convert Playwright's coverage format to Istanbul/V8 format
   - Use a tool like `nyc` or `c8` to merge coverage reports
   - This is complex and may require additional dependencies

## Current Status

- ✅ Coverage collection helper implemented
- ✅ Source maps enabled in Vite config
- ✅ Example test file provided (`planner-with-coverage.spec.ts.example`)
- ⚠️ Manual merging with unit test coverage (requires additional tooling)

## Future Improvements

- Add a script to convert Playwright coverage to Istanbul format
- Automate merging E2E and unit test coverage
- Add coverage reporting to CI/CD pipeline
