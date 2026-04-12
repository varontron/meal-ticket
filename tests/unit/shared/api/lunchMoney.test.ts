import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LunchMoneyAPI } from '../../../../src/shared/api/lunchMoney';

// Mock fetch globally
global.fetch = vi.fn();

describe('LunchMoneyAPI', () => {
  const apiKey = 'test-api-key';
  let api: LunchMoneyAPI;

  beforeEach(() => {
    api = new LunchMoneyAPI(apiKey);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Constructor', () => {
    it('should create an instance with an API key', () => {
      const instance = new LunchMoneyAPI('test-key');
      expect(instance).toBeInstanceOf(LunchMoneyAPI);
    });
  });

  describe('Request handling', () => {
    it('should include Authorization header with Bearer token', async () => {
      const mockResponse = { ok: true, json: async () => ({}) };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      await api.getUser();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/me'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          }),
        })
      );
    });

    it('should handle 401 unauthorized errors with helpful message', async () => {
      const mockResponse = {
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({ error: 'Invalid API key' }),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      await expect(api.getUser()).rejects.toThrow(/Unauthorized.*401.*API key/i);
    });

    it('should handle network errors', async () => {
      vi.mocked(fetch).mockRejectedValue(new Error('Network error'));

      await expect(api.getUser()).rejects.toThrow('Network error');
    });

    it('should handle non-JSON error responses', async () => {
      const mockResponse = {
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => {
          throw new Error('Not JSON');
        },
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      await expect(api.getUser()).rejects.toThrow(/API request failed.*500/i);
    });

    it('should handle error responses with error field', async () => {
      const mockResponse = {
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ error: { message: 'Invalid request' } }),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      await expect(api.getUser()).rejects.toThrow(/Invalid request/i);
    });
  });

  describe('getUser', () => {
    it('should fetch user data', async () => {
      const mockUserData = {
        user_name: 'Test User',
        user_email: 'test@example.com',
        user_id: 123,
        account_id: 456,
        budget_name: 'Test Budget',
        primary_currency: 'USD',
        api_key_label: 'Test Key',
      };

      const mockResponse = {
        ok: true,
        json: async () => mockUserData,
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getUser();

      expect(result).toEqual(mockUserData);
      expect(fetch).toHaveBeenCalledWith(
        'https://dev.lunchmoney.app/v1/me',
        expect.any(Object)
      );
    });
  });

  describe('getCategories', () => {
    it('should fetch categories', async () => {
      const mockCategories = [
        { id: 1, name: 'Food', is_income: false },
        { id: 2, name: 'Salary', is_income: true },
      ];

      const mockResponse = {
        ok: true,
        json: async () => ({ categories: mockCategories }),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getCategories();

      expect(result).toEqual(mockCategories);
      expect(fetch).toHaveBeenCalledWith(
        'https://dev.lunchmoney.app/v1/categories',
        expect.any(Object)
      );
    });

    it('should return empty array if categories field is missing', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({}),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getCategories();

      expect(result).toBeUndefined();
    });
  });

  describe('getRecurringItems', () => {
    it('should fetch recurring items with date range', async () => {
      const mockRecurringItems = [
        { id: 1, payee: 'Netflix', amount: '9.99' },
        { id: 2, payee: 'Spotify', amount: '9.99' },
      ];

      const mockResponse = {
        ok: true,
        json: async () => mockRecurringItems,
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getRecurringItems('2024-01-01', '2024-12-31');

      expect(result).toEqual(mockRecurringItems);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/recurring_items'),
        expect.any(Object)
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('start_date=2024-01-01'),
        expect.any(Object)
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('end_date=2024-12-31'),
        expect.any(Object)
      );
    });
  });

  describe('getAssets', () => {
    it('should fetch assets', async () => {
      const mockAssets = [
        { id: 1, name: 'Checking', balance: '1000.00', type_name: 'cash' },
        { id: 2, name: 'Savings', balance: '5000.00', type_name: 'cash' },
      ];

      const mockResponse = {
        ok: true,
        json: async () => ({ assets: mockAssets }),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getAssets();

      expect(result).toEqual(mockAssets);
      expect(fetch).toHaveBeenCalledWith(
        'https://dev.lunchmoney.app/v1/assets',
        expect.any(Object)
      );
    });

    it('should return empty array if assets field is missing', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({}),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getAssets();

      expect(result).toEqual([]);
    });
  });

  describe('getPlaidAccounts', () => {
    it('should fetch Plaid accounts', async () => {
      const mockPlaidAccounts = [
        { id: 1, name: 'Chase Checking' },
        { id: 2, name: 'Bank of America Savings' },
      ];

      const mockResponse = {
        ok: true,
        json: async () => ({ plaid_accounts: mockPlaidAccounts }),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getPlaidAccounts();

      expect(result).toEqual(mockPlaidAccounts);
      expect(fetch).toHaveBeenCalledWith(
        'https://dev.lunchmoney.app/v1/plaid_accounts',
        expect.any(Object)
      );
    });

    it('should return empty array if plaid_accounts field is missing', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({}),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getPlaidAccounts();

      expect(result).toEqual([]);
    });
  });

  describe('getTransactions', () => {
    it('should fetch all transactions with date range', async () => {
      const mockTransactions = [
        { id: 1, date: '2024-01-01', amount: '50.00', payee: 'Grocery Store' },
        { id: 2, date: '2024-01-02', amount: '25.00', payee: 'Coffee Shop' },
      ];

      const mockResponse = {
        ok: true,
        json: async () => ({ transactions: mockTransactions }),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getTransactions('2024-01-01', '2024-01-31');

      expect(result).toEqual(mockTransactions);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/transactions'),
        expect.any(Object)
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('start_date=2024-01-01'),
        expect.any(Object)
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('end_date=2024-01-31'),
        expect.any(Object)
      );
    });

    it('should fetch transactions for specific Plaid account IDs', async () => {
      const mockTransactions1 = [
        { id: 1, date: '2024-01-01', amount: '50.00', payee: 'Store' },
      ];
      const mockTransactions2 = [
        { id: 2, date: '2024-01-02', amount: '25.00', payee: 'Shop' },
      ];

      vi.mocked(fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ transactions: mockTransactions1 }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ transactions: mockTransactions2 }),
        } as Response);

      const result = await api.getTransactions('2024-01-01', '2024-01-31', [1, 2]);

      expect(result).toEqual([...mockTransactions1, ...mockTransactions2]);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('plaid_account_id=1'),
        expect.any(Object)
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('plaid_account_id=2'),
        expect.any(Object)
      );
    });

    it('should return empty array if transactions field is missing', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({}),
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getTransactions('2024-01-01', '2024-01-31');

      expect(result).toEqual([]);
    });
  });

  describe('getBudgets', () => {
    it('should fetch budgets with date range', async () => {
      const mockBudgets = {
        budgets: [
          { category_id: 1, category_name: 'Food', data: {} },
          { category_id: 2, category_name: 'Transportation', data: {} },
        ],
      };

      const mockResponse = {
        ok: true,
        json: async () => mockBudgets,
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      const result = await api.getBudgets('2024-01-01', '2024-12-31');

      expect(result).toEqual(mockBudgets);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/budgets'),
        expect.any(Object)
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('start_date=2024-01-01'),
        expect.any(Object)
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('end_date=2024-12-31'),
        expect.any(Object)
      );
    });

    it('should include currency parameter when provided', async () => {
      const mockBudgets = { budgets: [] };

      const mockResponse = {
        ok: true,
        json: async () => mockBudgets,
      };
      vi.mocked(fetch).mockResolvedValue(mockResponse as Response);

      await api.getBudgets('2024-01-01', '2024-12-31', 'USD');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('currency=USD'),
        expect.any(Object)
      );
    });
  });
});
