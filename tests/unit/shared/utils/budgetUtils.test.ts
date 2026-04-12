import { describe, it, expect, beforeEach } from 'vitest';
import { deriveExpectedTransactionsFromBudgets } from '../../../../src/shared/utils/budgetUtils';
import type { Budget } from '../../../../src/shared/types/budget';
import type { Category } from '../../../../src/shared/types/category';

describe('budgetUtils', () => {
  const mockCategories: Category[] = [
    {
      id: 1,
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
  ];

  beforeEach(() => {
    // Set up category types in localStorage
    localStorage.setItem('category_settings', JSON.stringify({
      1: 'Discretionary',
      2: 'Non-Discretionary',
    }));
  });

  it('should derive expected transactions from budgets', () => {
    const budgets: Budget[] = [
      {
        category_id: 1,
        category_name: 'Food',
        exclude_from_budget: false,
        data: {
          '2024-01-01': {
            budget_amount: 500,
            budget_currency: 'USD',
            budget_to_base: 500,
            spending_to_base: 0,
            num_transactions: 0,
            is_automated: false,
          },
        },
        config: null,
        order: 1,
        recurring: [],
      },
    ];

    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');

    const result = deriveExpectedTransactionsFromBudgets(
      budgets,
      mockCategories,
      startDate,
      endDate
    );

    expect(result.length).toBeGreaterThan(0);
    expect(result[0].category_id).toBe(1);
    expect(result[0].source).toBe('budget');
    expect(result[0].payee).toBe('Food');
  });

  it('should skip budgets with exclude_from_budget flag', () => {
    const budgets: Budget[] = [
      {
        category_id: 1,
        category_name: 'Food',
        exclude_from_budget: true, // Excluded
        data: {
          '2024-01-01': {
            budget_amount: 500,
            budget_currency: 'USD',
            budget_to_base: 500,
            spending_to_base: 0,
            num_transactions: 0,
            is_automated: false,
          },
        },
        config: null,
        order: 1,
        recurring: [],
      },
    ];

    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');

    const result = deriveExpectedTransactionsFromBudgets(
      budgets,
      mockCategories,
      startDate,
      endDate
    );

    expect(result.length).toBe(0);
  });

  it('should skip budgets with null budget_to_base', () => {
    const budgets: Budget[] = [
      {
        category_id: 1,
        category_name: 'Food',
        exclude_from_budget: false,
        data: {
          '2024-01-01': {
            budget_amount: null,
            budget_currency: 'USD',
            budget_to_base: null, // No budget amount
            spending_to_base: 0,
            num_transactions: 0,
            is_automated: false,
          },
        },
        config: null,
        order: 1,
        recurring: [],
      },
    ];

    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');

    const result = deriveExpectedTransactionsFromBudgets(
      budgets,
      mockCategories,
      startDate,
      endDate
    );

    expect(result.length).toBe(0);
  });

  it('should distribute budget amount across weeks in the month', () => {
    const budgets: Budget[] = [
      {
        category_id: 1,
        category_name: 'Food',
        exclude_from_budget: false,
        data: {
          '2024-01-01': {
            budget_amount: 400,
            budget_currency: 'USD',
            budget_to_base: 400,
            spending_to_base: 0,
            num_transactions: 0,
            is_automated: false,
          },
        },
        config: null,
        order: 1,
        recurring: [],
      },
    ];

    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');

    const result = deriveExpectedTransactionsFromBudgets(
      budgets,
      mockCategories,
      startDate,
      endDate
    );

    // January 2024 has 5 weeks (Jan 1 is Monday, so weeks start Dec 31, Jan 7, 14, 21, 28)
    // Should have transactions for weeks that overlap with January
    expect(result.length).toBeGreaterThan(0);
    
    // Sum of weekly amounts should approximately equal monthly budget
    const totalAmount = result.reduce((sum, tx) => sum + tx.amount, 0);
    expect(totalAmount).toBeCloseTo(400, 1);
  });

  it('should only process budgets within the date range', () => {
    const budgets: Budget[] = [
      {
        category_id: 1,
        category_name: 'Food',
        exclude_from_budget: false,
        data: {
          '2024-02-01': { // February, outside range
            budget_amount: 500,
            budget_currency: 'USD',
            budget_to_base: 500,
            spending_to_base: 0,
            num_transactions: 0,
            is_automated: false,
          },
        },
        config: null,
        order: 1,
        recurring: [],
      },
    ];

    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');

    const result = deriveExpectedTransactionsFromBudgets(
      budgets,
      mockCategories,
      startDate,
      endDate
    );

    expect(result.length).toBe(0);
  });
});
