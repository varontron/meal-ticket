import { describe, it, expect, beforeEach, vi } from 'vitest';
import { calculatePlannerData, recurringAmountInBase } from '../../../../src/shared/utils/calculations';
import type { RecurringItem } from '../../../../src/shared/types/recurring';
import type { Category } from '../../../../src/shared/types/category';
import type { BudgetExpectedTransaction } from '../../../../src/shared/utils/budgetUtils';

describe('calculations', () => {
  const mockCategories: Category[] = [
    {
      id: 1,
      name: 'Salary',
      description: null,
      is_income: true,
      exclude_from_budget: false,
      exclude_from_totals: false,
      archived: false,
      archived_on: null,
      updated_at: null,
      created_at: null,
      is_group: false,
      group_id: null,
      order: null,
    },
    {
      id: 2,
      name: 'Rent',
      description: null,
      is_income: false,
      exclude_from_budget: false,
      exclude_from_totals: false,
      archived: false,
      archived_on: null,
      updated_at: null,
      created_at: null,
      is_group: false,
      group_id: null,
      order: null,
    },
    {
      id: 3,
      name: 'Food',
      description: null,
      is_income: false,
      exclude_from_budget: false,
      exclude_from_totals: false,
      archived: false,
      archived_on: null,
      updated_at: null,
      created_at: null,
      is_group: false,
      group_id: null,
      order: null,
    },
  ];

  beforeEach(() => {
    localStorage.clear();
    // Set up category types
    localStorage.setItem('category_settings', JSON.stringify({
      1: 'Income',
      2: 'Non-Discretionary',
      3: 'Discretionary',
    }));
    // Clear adjustments
    localStorage.removeItem('planner_adjustments_detail');
  });

  it('should calculate planner data with recurring items', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'), // Sunday
        end: new Date('2024-01-13'), // Saturday
        date: '2024-01-07',
      },
    ];

    const recurringItems: RecurringItem[] = [
      {
        id: 1,
        payee: 'Employer',
        amount: '-3768.00', // Income (negative in API)
        currency: 'USD',
        category_id: 1,
        category_name: 'Salary',
        occurrences: {
          '2024-01-08': {},
        },
      },
      {
        id: 2,
        payee: 'Landlord',
        amount: '1200.00', // Expense (positive in API)
        currency: 'USD',
        category_id: 2,
        category_name: 'Rent',
        occurrences: {
          '2024-01-10': {},
        },
      },
    ];

    const result = calculatePlannerData(
      weeks,
      recurringItems,
      mockCategories,
      1000, // starting balance
      {},
      2000 // float value
    );

    expect(result.length).toBe(1);
    expect(result[0].income).toBeGreaterThan(0);
    expect(result[0].nonDiscretionary).toBeGreaterThan(0);
    expect(result[0].balance).toBeDefined();
  });

  it('should calculate running balances correctly', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'),
        end: new Date('2024-01-13'),
        date: '2024-01-07',
      },
      {
        start: new Date('2024-01-14'),
        end: new Date('2024-01-20'),
        date: '2024-01-14',
      },
    ];

    const recurringItems: RecurringItem[] = [
      {
        id: 1,
        payee: 'Employer',
        amount: '-1000.00',
        currency: 'USD',
        category_id: 1,
        category_name: 'Salary',
        occurrences: {
          '2024-01-08': {},
          '2024-01-15': {},
        },
      },
    ];

    const result = calculatePlannerData(
      weeks,
      recurringItems,
      mockCategories,
      0,
      {},
      0
    );

    expect(result.length).toBe(2);
    expect(result[1].budgetedNet).toBeGreaterThan(result[0].budgetedNet);
  });

  it('should apply adjustments from localStorage', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'),
        end: new Date('2024-01-13'),
        date: '2024-01-07',
      },
    ];

    // Set up adjustment
    localStorage.setItem('planner_adjustments_detail', JSON.stringify([
      {
        id: 'adj-1',
        date: '2024-01-10',
        categoryId: null,
        amount: 500,
        sign: '+',
        note: 'Bonus',
      },
    ]));

    const result = calculatePlannerData(
      weeks,
      [],
      mockCategories,
      1000,
      {},
      0
    );

    expect(result[0].adjustment).toBe(500);
    expect(result[0].adjustedNet).toBe(500);
    expect(result[0].balance).toBe(1500);
  });

  it('should handle negative adjustments', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'),
        end: new Date('2024-01-13'),
        date: '2024-01-07',
      },
    ];

    localStorage.setItem('planner_adjustments_detail', JSON.stringify([
      {
        id: 'adj-1',
        date: '2024-01-10',
        categoryId: null,
        amount: 300,
        sign: '-',
        note: 'Unexpected expense',
      },
    ]));

    const result = calculatePlannerData(
      weeks,
      [],
      mockCategories,
      1000,
      {},
      0
    );

    expect(result[0].adjustment).toBe(-300);
    expect(result[0].balance).toBe(700);
  });

  it('should use budgets when useBudgets option is enabled', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'),
        end: new Date('2024-01-13'),
        date: '2024-01-07',
      },
    ];

    const budgetExpectedTransactions: BudgetExpectedTransaction[] = [
      {
        date: '2024-01-07',
        amount: 100,
        category_id: 2,
        categoryType: 'Non-Discretionary',
        payee: 'Rent',
        source: 'budget',
        budget_id: 2,
      },
    ];

    const result = calculatePlannerData(
      weeks,
      [],
      mockCategories,
      0,
      {},
      0,
      budgetExpectedTransactions,
      {
        useBudgets: true,
        useRecurring: false,
        budgetOverridesRecurring: true,
      }
    );

    expect(result[0].nonDiscretionary).toBe(100);
  });

  it('should respect budgetOverridesRecurring option', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'),
        end: new Date('2024-01-13'),
        date: '2024-01-07',
      },
    ];

    const recurringItems: RecurringItem[] = [
      {
        id: 1,
        payee: 'Landlord',
        amount: '1200.00',
        currency: 'USD',
        category_id: 2,
        category_name: 'Rent',
        occurrences: {
          '2024-01-10': {},
        },
      },
    ];

    const budgetExpectedTransactions: BudgetExpectedTransaction[] = [
      {
        date: '2024-01-07',
        amount: 600,
        category_id: 2,
        categoryType: 'Non-Discretionary',
        payee: 'Rent',
        source: 'budget',
        budget_id: 2,
      },
    ];

    // When budgetOverridesRecurring is true, budget should be used
    const result1 = calculatePlannerData(
      weeks,
      recurringItems,
      mockCategories,
      0,
      {},
      0,
      budgetExpectedTransactions,
      {
        useBudgets: true,
        useRecurring: true,
        budgetOverridesRecurring: true,
      }
    );

    expect(result1[0].nonDiscretionary).toBe(600); // Budget amount

    // When budgetOverridesRecurring is false, recurring should be used
    const result2 = calculatePlannerData(
      weeks,
      recurringItems,
      mockCategories,
      0,
      {},
      0,
      budgetExpectedTransactions,
      {
        useBudgets: true,
        useRecurring: true,
        budgetOverridesRecurring: false,
      }
    );

    expect(result2[0].nonDiscretionary).toBe(1200); // Recurring amount (recurring overrides budgets)
  });

  it('should calculate buffer balance correctly', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'),
        end: new Date('2024-01-13'),
        date: '2024-01-07',
      },
    ];

    const result = calculatePlannerData(
      weeks,
      [],
      mockCategories,
      5000, // starting balance
      {},
      2000 // buffer value
    );

    expect(result[0].balance).toBe(5000);
    expect(result[0].balanceBuffer).toBe(3000); // 5000 - 2000
  });

  it('should track running minimums', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'),
        end: new Date('2024-01-13'),
        date: '2024-01-07',
      },
      {
        start: new Date('2024-01-14'),
        end: new Date('2024-01-20'),
        date: '2024-01-14',
      },
    ];

    const recurringItems: RecurringItem[] = [
      {
        id: 1,
        payee: 'Expense',
        amount: '500.00',
        currency: 'USD',
        category_id: 3,
        category_name: 'Food',
        occurrences: {
          '2024-01-08': {},
          '2024-01-15': {},
        },
      },
    ];

    const result = calculatePlannerData(
      weeks,
      recurringItems,
      mockCategories,
      1000,
      {},
      0
    );

    expect(result[0].min).toBeGreaterThanOrEqual(result[1].min);
    expect(result[1].min).toBeLessThanOrEqual(result[0].balance);
  });

  it('marks recurring details alreadyAccountedInBalance for past cleared matched txs', () => {
    const weeks = [
      {
        start: new Date('2024-01-07'),
        end: new Date('2024-01-13'),
        date: '2024-01-07',
      },
    ];

    const recurringItems: RecurringItem[] = [
      {
        id: 1,
        start_date: null,
        end_date: null,
        payee: 'PSN',
        currency: 'USD',
        created_by: 1,
        created_at: '',
        updated_at: '',
        billing_date: '2024-01-01',
        original_name: null,
        description: null,
        plaid_account_id: null,
        asset_id: null,
        source: 'manual',
        amount: '70.00',
        notes: null,
        category_id: 2,
        category_group_id: null,
        is_income: false,
        exclude_from_totals: false,
        granularity: 'month',
        quantity: null,
        occurrences: {
          '2024-01-08': [
            {
              id: 424242,
              date: '2024-01-08',
              amount: '70.00',
              currency: 'USD',
              payee: 'PSN',
              category_id: 2,
              recurring_id: 1,
              to_base: 70,
            },
          ],
        },
        transactions_within_range: [],
        missing_dates_within_range: [],
        date: '2024-01-07',
        to_base: 70,
      },
    ];

    const result = calculatePlannerData(
      weeks,
      recurringItems,
      mockCategories,
      0,
      {},
      2000,
      [],
      {
        useRecurring: true,
      }
    );

    const nd = result[0].nonDiscretionaryDetails.find((d) => d.source === 'recurring');
    expect(nd?.alreadyAccountedInBalance).toBe(true);
  });
  describe('recurringAmountInBase', () => {
    it('uses the primary-currency amount when Lunch Money provides one', () => {
      expect(recurringAmountInBase({ amount: '30.0000', to_base: 25.5 })).toBe(25.5);
    });

    it('falls back to the native amount when to_base is missing or zero', () => {
      expect(recurringAmountInBase({ amount: '20.00', to_base: 0 })).toBe(20);
      expect(recurringAmountInBase({ amount: '20.00', to_base: undefined as unknown as number })).toBe(20);
    });

    it('returns 0 for unparseable input', () => {
      expect(recurringAmountInBase({ amount: 'abc', to_base: NaN })).toBe(0);
    });
  });
});
