import { describe, it, expect, beforeEach } from 'vitest';
import { deriveExpectedTransactionsFromBudgets, prepareBudgetsForProjection } from '../../../../src/shared/utils/budgetUtils';
import type { Budget, BudgetData } from '../../../../src/shared/types/budget';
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


describe('prepareBudgetsForProjection', () => {
  const entry = (budget: number | null, spending = 0): BudgetData => ({
    budget_amount: budget,
    budget_currency: budget === null ? null : 'eur',
    budget_to_base: budget,
    spending_to_base: spending,
    num_transactions: 0,
    is_automated: null,
  });

  const makeBudget = (data: Record<string, BudgetData>, overrides: Partial<Budget> = {}): Budget => ({
    category_id: 1,
    category_name: 'Food',
    exclude_from_budget: false,
    data,
    config: null,
    order: 0,
    recurring: [],
    ...overrides,
  });

  const today = new Date(2026, 8, 19); // 19 Sep 2026
  const horizonEnd = new Date(2026, 11, 31); // 31 Dec 2026

  it('projects only the unspent part of the current month', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(400, 150) })],
      { today, horizonEnd, carryForward: false }
    );
    expect(result.data['2026-09-01'].budget_to_base).toBeCloseTo(250);
  });

  it('never projects a negative remainder when a category is overspent', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(100, 140) })],
      { today, horizonEnd, carryForward: false }
    );
    expect(result.data['2026-09-01'].budget_to_base).toBe(0);
  });

  it('treats negative spending as money already received for income categories', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(5000, -2000) }, { is_income: true })],
      { today, horizonEnd, carryForward: false }
    );
    expect(result.data['2026-09-01'].budget_to_base).toBeCloseTo(3000);
  });

  it('does not let a refund inflate an expense budget', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(100, -40) })],
      { today, horizonEnd, carryForward: false }
    );
    expect(result.data['2026-09-01'].budget_to_base).toBe(100);
  });

  it('carries the original budget, not the remainder, into unbudgeted future months', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(400, 150) })],
      { today, horizonEnd }
    );
    expect(result.data['2026-09-01'].budget_to_base).toBeCloseTo(250);
    expect(result.data['2026-10-01'].budget_to_base).toBe(400);
    expect(result.data['2026-11-01'].budget_to_base).toBe(400);
    expect(result.data['2026-12-01'].budget_to_base).toBe(400);
    expect(result.data['2026-10-01'].is_automated).toBe(true);
    expect(result.data['2027-01-01']).toBeUndefined();
  });

  it('keeps explicit future budgets and carries the newest one onward', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(400), '2026-11-01': entry(300) })],
      { today, horizonEnd }
    );
    expect(result.data['2026-10-01'].budget_to_base).toBe(400);
    expect(result.data['2026-11-01'].budget_to_base).toBe(300);
    expect(result.data['2026-11-01'].is_automated).toBeNull();
    expect(result.data['2026-12-01'].budget_to_base).toBe(300);
  });

  it('fills a future month that only has activity data and keeps that activity', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(400), '2026-10-01': { ...entry(null, 12), budget_currency: null } })],
      { today, horizonEnd }
    );
    expect(result.data['2026-10-01'].budget_to_base).toBe(400);
    expect(result.data['2026-10-01'].spending_to_base).toBe(12);
  });

  it('zeroes months that are already over but still carries their budget forward', () => {
    const earlyOctober = new Date(2026, 9, 2); // 2 Oct 2026, first planner week still overlaps September
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(400, 380), '2026-10-01': { ...entry(null, 20), budget_currency: null } })],
      { today: earlyOctober, horizonEnd }
    );
    expect(result.data['2026-09-01'].budget_to_base).toBe(0);
    expect(result.data['2026-10-01'].budget_to_base).toBe(380); // 400 carried, minus 20 already spent
    expect(result.data['2026-11-01'].budget_to_base).toBe(400);
  });

  it('scales the final month to the share of days the planner covers', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(300) })],
      { today, horizonEnd: new Date(2026, 10, 15), useRemainingForCurrentPeriod: false } // 15 of 30 days in November
    );
    expect(result.data['2026-10-01'].budget_to_base).toBe(300);
    expect(result.data['2026-11-01'].budget_to_base).toBeCloseTo(150);
  });

  it('carries across a year boundary', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-12-01': entry(200) })],
      { today: new Date(2026, 11, 5), horizonEnd: new Date(2027, 1, 28), useRemainingForCurrentPeriod: false }
    );
    expect(result.data['2027-01-01'].budget_to_base).toBe(200);
    expect(result.data['2027-02-01'].budget_to_base).toBe(200);
  });

  it('leaves non-monthly budgets and the input untouched', () => {
    const weekly = makeBudget(
      { '2026-09-13': entry(50, 40) },
      { config: { quantity: 1, granularity: 'weekly', anchor_date: null, auto_suggest: 'fixed' } }
    );
    const monthly = makeBudget({ '2026-09-01': entry(400, 150) });
    const result = prepareBudgetsForProjection([weekly, monthly], { today, horizonEnd });
    expect(result[0]).toBe(weekly);
    expect(monthly.data['2026-09-01'].budget_to_base).toBe(400);
    expect(Object.keys(monthly.data)).toEqual(['2026-09-01']);
  });

  it('can be switched off entirely', () => {
    const [result] = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(400, 150) })],
      { today, horizonEnd, carryForward: false, useRemainingForCurrentPeriod: false }
    );
    expect(result.data).toEqual({ '2026-09-01': entry(400, 150) });
  });

  it('feeds the projection: remainder now, full budget in later months', () => {
    const prepared = prepareBudgetsForProjection(
      [makeBudget({ '2026-09-01': entry(400, 150) })],
      { today, horizonEnd: new Date(2026, 9, 31) }
    );
    const weekDates = ['2026-09-13', '2026-09-20', '2026-09-27', '2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25'];
    const txs = deriveExpectedTransactionsFromBudgets(
      prepared,
      [],
      new Date(2026, 8, 13),
      new Date(2026, 9, 31),
      weekDates
    );
    const amountOn = (date: string) => txs.filter(t => t.date === date).reduce((sum, t) => sum + t.amount, 0);
    // The 250 left in September is split over the three planner weeks that overlap September
    expect(amountOn('2026-09-13')).toBeCloseTo(250 / 3);
    expect(amountOn('2026-09-20')).toBeCloseTo(250 / 3);
    // The week of 27 Sep also overlaps October, whose carried 400 is split over five weeks
    expect(amountOn('2026-09-27')).toBeCloseTo(250 / 3 + 80);
    expect(amountOn('2026-10-25')).toBeCloseTo(80);
    expect(txs.reduce((sum, t) => sum + t.amount, 0)).toBeCloseTo(250 + 400);
  });
});
