# Meal Ticket

A React + TypeScript webapp and Chrome extension for visualizing your Lunch Money budget planner with weekly projections.

## Features

- **Weekly Planner View**: See 75 weeks of projected income and expenses
- **Recurring Items Integration**: Automatically pulls recurring income and expenses from Lunch Money
- **Starting balance & double-count prevention**: **Starting balance** is **what’s in the accounts now**: Plaid cash/depository balances plus manual cash assets (no separate transaction fetch for the baseline). **Cleared** recurring matches (on/before today) are **struck through** in week detail and **omitted** from weekly totals so they aren’t double-counted against those balances.
- **Optional default API key**: For local development, you can set `VITE_LUNCHMONEY_API_KEY` in `.env.local`; it is used only when the browser has no saved API key (saved Settings key still wins).
- **Category Type Detection**: Automatically categorizes expenses as Income, Debt, Non-Discretionary, or Discretionary based on category descriptions
- **Adjustments**: Manually adjust weekly projections
- **Running Calculations**: Track Budgeted Net, Balance, Float Min, and Min values

## Getting Started

### Prerequisites

- Node.js 20.19+ or 22.12+
- A Lunch Money account with API access
- Your Lunch Money API key (get it from https://my.lunchmoney.app/developers)

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser to the URL shown (typically http://localhost:5173)

5. **API key**: Enter your Lunch Money API key in Settings, or copy `.env.example` to `.env.local`, set `VITE_LUNCHMONEY_API_KEY`, restart the dev server, and load the app with no key saved in the browser (see **Configuration**).

### Building

```bash
npm run build
```

The built files will be in the `dist` directory.

## Project Structure

```
├── src/
│   ├── shared/           # Shared code between webapp and extension
│   │   ├── api/         # Lunch Money API client
│   │   ├── types/       # TypeScript type definitions
│   │   ├── utils/       # Utility functions (date, calculations, category mapping)
│   │   └── components/  # Shared React components
│   ├── webapp/          # Webapp-specific code
│   ├── extension/       # Chrome extension code (coming soon)
│   └── styles/          # Shared styles
```

## How It Works

1. **Data Fetching**: Fetches recurring items and categories from Lunch Money API
2. **Category Mapping**: Extracts category types from the `description` field using regex matching:
   - "Income" → Income
   - "Loan" → Debt payments
   - "Non-Discretionary" → Non-Discretionary expenses
   - "Discretionary" → Discretionary expenses (only if not Non-Discretionary)
3. **Week Generation**: Creates 75 weekly periods starting from the current week (Sunday-based)
4. **Calculations**: For each week:
   - Sums income and expenses by type (recurring rows whose matched bank txn is **already cleared** in accounts are listed but **excluded** from these sums)
   - Calculates Budgeted (Income - Expense)
   - Tracks running totals (Budgeted Net, Balance, Float Min, Min)
5. **Display**: Renders a table with all calculated values; expanded rows can show **cleared** recurring lines with **strikethrough**

### How budgets are projected

Lunch Money only stores a budget for a period once it has been set for that period, and its budget
figures ignore what has already happened. Before projecting, budgets are adjusted per period of their
own granularity (week, month or year; `prepareBudgetsForProjection` in `src/shared/utils/budgetUtils.ts`):

- **Period in progress:** only what is left is projected (budget minus activity so far, never below
  zero; for income, expected minus received). That activity is already in the account balances, so
  projecting the full budget would count it twice. Periods that are already over contribute nothing.
- **Future periods with no budget:** reuse the most recent budgeted period. Lunch Money's API does not
  expose budget presets, so the latest real budget is the best available source.
- **Last planner period:** scaled to the share of its days the planner covers.

Weekly budgets follow Lunch Money's Sunday-to-Saturday weeks; if the planner starts weeks on another
day, a budget week is split between the two planner weeks it overlaps. Yearly budgets are treated as
calendar years (January to December).

Recurring items are projected in the account's primary currency, using the `to_base` value Lunch
Money returns, so they are comparable with budgets and balances.

## Configuration

- **API Key**: Stored in browser `localStorage` under `lunchmoney_api_key`. If none is saved, the app can read **`VITE_LUNCHMONEY_API_KEY`** from the environment (Vite embeds it at dev/build time). Restart the dev server after changing `.env.local`.
- **Starting Balance**: On each full data load, computed from Lunch Money **Plaid cash/depository** and **manual cash assets** (filtered to open, non-excluded accounts) only. You can override the displayed starting balance in Settings.
- **Adjustments**: Per-week adjustments stored in localStorage

## Development

The project uses:
- **React 19** with TypeScript
- **Vite** for building and development
- **date-fns** for date manipulation
- **Lunch Money API v1** for data fetching

## Testing

The project includes comprehensive test suites using Vitest (unit/integration) and Playwright (E2E).

### Running Tests

```bash
# Run all unit tests
npm run test:unit

# Run integration tests (requires TEST_API_KEY environment variable)
npm run test:integration

# Run E2E tests (starts dev server automatically)
npm run test:e2e

# Run E2E tests on specific browsers
npm run test:e2e:chrome    # Chrome
npm run test:e2e:safari    # Safari (WebKit)
npm run test:e2e:firefox   # Firefox
npm run test:e2e:duckduckgo # DuckDuckGo (Chromium)

# Run all tests
npm run test:all

# Generate test coverage report
npm run test:coverage

# Run tests in watch mode
npm test
```

### Test Structure

- **Unit Tests**: `src/**/*.test.ts` - Test individual functions and components
- **Integration Tests**: `tests/integration/` - Test API client with real HTTP calls (read-only GET operations)
- **E2E Tests**: `tests/e2e/` - Test full UI workflows across browsers

### Test Configuration

- **Vitest**: Configured in `vitest.config.ts`
- **Playwright**: Configured in `playwright.config.ts` with support for Chrome, Safari, Firefox, and DuckDuckGo

### Integration Test Setup

Integration tests require a valid Lunch Money API key:

```bash
export TEST_API_KEY=your_api_key_here
npm run test:integration
```

**Note**: Integration tests only use GET (read-only) operations to avoid modifying data.

## Demo Account Builder

The demo account builder script creates a realistic demo account with accounts, transactions, recurring patterns, and budgets based on Midwest median income.

### Usage

```bash
# Build demo account (dry run to preview changes)
tsx scripts/build-demo-account.ts --dry-run

# Build demo account (actual execution)
tsx scripts/build-demo-account.ts
```

### Configuration

The script uses environment variables for API keys:

```bash
# Optional: Override default API keys
export SOURCE_API_KEY=source_account_api_key
export TARGET_API_KEY=target_demo_account_api_key
tsx scripts/build-demo-account.ts
```

**Default API Keys** (hardcoded in script):
- Source: `5d4e9676b1e186c5c690b39f27c7d938c83eb8e37be73e0e66`
- Target: `5e62f3c992c8f2392021dc034dd1e27f16b75f13a8c486bef3`

### What It Creates

1. **Accounts**:
   - Checking account with starting balance of $6,760 (2 months expenses)
   - Savings account with $1,000

2. **Categories**: Fetches from source account, maps "mortgage" → "rent", creates missing categories

3. **Historical Transactions** (past 9 months):
   - Monthly income deposits ($3,768/month)
   - Recurring expenses: Rent, Utilities, Mobile Phone, Student Loans, Entertainment, Restaurants, Groceries (weekly), Transportation, Insurance, Other
   - Creates consistent patterns for LunchMoney's automatic recurring item detection

4. **Budgets** (50% of recurring expenses):
   - Rent: $600
   - Utilities: $75
   - Student Loans: $150
   - Entertainment: $100
   - Restaurants: $125
   - Groceries: $250
   - Transportation: $150
   - Insurance: $100
   - Other: $100

### Financial Parameters

- **Annual Income**: $45,210 (Midwest median single adult income)
- **Monthly Income**: $3,768
- **Monthly Expenses**: $3,380
- **Starting Balance**: $6,760 (2 months expenses)

### Notes

- The script creates **historical** transactions (past 6-12 months) rather than future transactions, as LunchMoney's recurring detection works better with historical patterns
- Recurring items will be automatically detected by LunchMoney from the transaction patterns
- You may need to review and convert suggested recurring items in the LunchMoney UI
- The script includes rate limiting and error handling
- Use `--dry-run` flag to preview changes without executing

## License

MIT
