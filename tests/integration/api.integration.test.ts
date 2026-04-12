import { describe, it, expect, beforeAll } from 'vitest';
import { LunchMoneyAPI } from '../../src/shared/api/lunchMoney';

/**
 * Integration tests for LunchMoney API client
 * 
 * These tests make real HTTP calls to the LunchMoney API.
 * They require a valid API key to be set in the TEST_API_KEY environment variable.
 * 
 * IMPORTANT: These tests only use GET (read-only) operations.
 * No POST/PUT operations are tested to avoid modifying data.
 */
describe('LunchMoneyAPI Integration Tests', () => {
  const testApiKey = process.env.TEST_API_KEY;
  let api: LunchMoneyAPI | null = null;

  beforeAll(() => {
    if (!testApiKey) {
      console.warn('TEST_API_KEY environment variable not set. Skipping integration tests.');
      return;
    }
    api = new LunchMoneyAPI(testApiKey);
  });

  describe('Authentication', () => {
    it('should authenticate with valid API key', async () => {
      if (!api) {
        return; // Skip if no API key
      }

      const user = await api.getUser();
      expect(user).toBeDefined();
      expect(user.user_id).toBeGreaterThan(0);
      expect(user.account_id).toBeGreaterThan(0);
    });

    it('should fail with invalid API key', async () => {
      const invalidApi = new LunchMoneyAPI('invalid-key');
      await expect(invalidApi.getUser()).rejects.toThrow(/401|Unauthorized/i);
    });
  });

  describe('GET /categories', () => {
    it('should fetch categories', async () => {
      if (!api) {
        return;
      }

      const categories = await api.getCategories();
      expect(Array.isArray(categories)).toBe(true);
      
      if (categories.length > 0) {
        const category = categories[0];
        expect(category).toHaveProperty('id');
        expect(category).toHaveProperty('name');
        expect(category).toHaveProperty('is_income');
      }
    });
  });

  describe('GET /assets', () => {
    it('should fetch assets', async () => {
      if (!api) {
        return;
      }

      const assets = await api.getAssets();
      expect(Array.isArray(assets)).toBe(true);
      
      if (assets.length > 0) {
        const asset = assets[0];
        expect(asset).toHaveProperty('id');
        expect(asset).toHaveProperty('name');
        expect(asset).toHaveProperty('balance');
        expect(asset).toHaveProperty('type_name');
      }
    });
  });

  describe('GET /plaid_accounts', () => {
    it('should fetch Plaid accounts', async () => {
      if (!api) {
        return;
      }

      const plaidAccounts = await api.getPlaidAccounts();
      expect(Array.isArray(plaidAccounts)).toBe(true);
      
      if (plaidAccounts.length > 0) {
        const account = plaidAccounts[0];
        expect(account).toHaveProperty('id');
        expect(account).toHaveProperty('name');
      }
    });
  });

  describe('GET /transactions', () => {
    it('should fetch transactions with date range', async () => {
      if (!api) {
        return;
      }

      const startDate = '2024-01-01';
      const endDate = '2024-01-31';
      
      const transactions = await api.getTransactions(startDate, endDate);
      expect(Array.isArray(transactions)).toBe(true);
      
      if (transactions.length > 0) {
        const transaction = transactions[0];
        expect(transaction).toHaveProperty('id');
        expect(transaction).toHaveProperty('date');
        expect(transaction).toHaveProperty('amount');
        expect(transaction).toHaveProperty('payee');
      }
    });

    it('should fetch transactions for specific Plaid account IDs', async () => {
      if (!api) {
        return;
      }

      // First get Plaid accounts to find valid IDs
      const plaidAccounts = await api.getPlaidAccounts();
      
      if (plaidAccounts.length > 0) {
        const accountIds = plaidAccounts.slice(0, 1).map(acc => acc.id);
        const startDate = '2024-01-01';
        const endDate = '2024-01-31';
        
        const transactions = await api.getTransactions(startDate, endDate, accountIds);
        expect(Array.isArray(transactions)).toBe(true);
      }
    });
  });

  describe('GET /recurring_items', () => {
    it('should fetch recurring items with date range', async () => {
      if (!api) {
        return;
      }

      const startDate = '2024-01-01';
      const endDate = '2024-12-31';
      
      const recurringItems = await api.getRecurringItems(startDate, endDate);
      expect(Array.isArray(recurringItems)).toBe(true);
      
      if (recurringItems.length > 0) {
        const item = recurringItems[0];
        expect(item).toHaveProperty('id');
        expect(item).toHaveProperty('payee');
        expect(item).toHaveProperty('amount');
        expect(item).toHaveProperty('occurrences');
      }
    });
  });

  describe('GET /budgets', () => {
    it('should fetch budgets with date range', async () => {
      if (!api) {
        return;
      }

      const startDate = '2024-01-01';
      const endDate = '2024-12-31';
      
      const budgetsResponse = await api.getBudgets(startDate, endDate);
      expect(budgetsResponse).toHaveProperty('budgets');
      expect(Array.isArray(budgetsResponse.budgets)).toBe(true);
      
      if (budgetsResponse.budgets.length > 0) {
        const budget = budgetsResponse.budgets[0];
        expect(budget).toHaveProperty('category_id');
        expect(budget).toHaveProperty('category_name');
        expect(budget).toHaveProperty('data');
      }
    });

    it('should fetch budgets with currency parameter', async () => {
      if (!api) {
        return;
      }

      const startDate = '2024-01-01';
      const endDate = '2024-12-31';
      
      const budgetsResponse = await api.getBudgets(startDate, endDate, 'USD');
      expect(budgetsResponse).toHaveProperty('budgets');
      expect(Array.isArray(budgetsResponse.budgets)).toBe(true);
    });
  });

  describe('Data transformations', () => {
    it('should handle empty responses gracefully', async () => {
      if (!api) {
        return;
      }

      // Test with a date range that likely has no transactions
      const startDate = '2099-01-01';
      const endDate = '2099-01-31';
      
      const transactions = await api.getTransactions(startDate, endDate);
      expect(Array.isArray(transactions)).toBe(true);
      // Should return empty array, not throw error
    });

    it('should handle date formatting correctly', async () => {
      if (!api) {
        return;
      }

      const startDate = '2024-01-01';
      const endDate = '2024-01-31';
      
      // Should not throw errors with properly formatted dates
      await expect(api.getTransactions(startDate, endDate)).resolves.toBeDefined();
      await expect(api.getRecurringItems(startDate, endDate)).resolves.toBeDefined();
      await expect(api.getBudgets(startDate, endDate)).resolves.toBeDefined();
    });
  });
});
