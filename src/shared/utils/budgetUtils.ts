import type { Budget, BudgetData } from '../types/budget';
import type { Category } from '../types/category';
import { parseDate, getWeekStartDate, formatDate } from './dateUtils';
import type { CategoryType } from '../types/category';
import { getCategoryType } from './categoryMapper';

/**
 * Represents an expected transaction derived from a budget
 */
export interface BudgetExpectedTransaction {
  date: string; // Date in YYYY-MM-DD format
  amount: number;
  category_id: number | null;
  categoryType: CategoryType;
  payee: string;
  source: 'budget';
  budget_id: number; // category_id of the budget
}

/**
 * Options for preparing raw Lunch Money budgets before projecting them.
 */
export interface PrepareBudgetsOptions {
  /** The day the projection is made. Defaults to now. */
  today?: Date;
  /** Last day the planner covers. Periods up to and including the one containing this day can receive carried-forward budgets. */
  horizonEnd: Date;
  /**
   * For the period in progress (week, month or year, depending on the budget), project only what is left
   * of the budget (budget minus activity so far) instead of the full amount. The activity is already
   * reflected in account balances, so counting the full budget again would double count it. Defaults to true.
   */
  useRemainingForCurrentPeriod?: boolean;
  /**
   * Lunch Money only stores a budget for a period once it has been set for that period. For later periods
   * with no budget, reuse the most recent period that has one. Defaults to true.
   */
  carryForward?: boolean;
}

type BudgetGranularity = 'weekly' | 'monthly' | 'yearly';

const DAY_MS = 24 * 60 * 60 * 1000;

function toGranularity(value: string | undefined): BudgetGranularity | null {
  const granularity = value || 'monthly';
  return granularity === 'weekly' || granularity === 'monthly' || granularity === 'yearly' ? granularity : null;
}

/**
 * Start of the budget period containing `date`. Uses the same conventions as
 * deriveExpectedTransactionsFromBudgets: weeks start on Sunday, months on the 1st, years on 1 January.
 */
function periodStartForDate(date: Date, granularity: BudgetGranularity): Date {
  if (granularity === 'weekly') {
    return getWeekStartDate(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
  }
  if (granularity === 'yearly') {
    return new Date(date.getFullYear(), 0, 1);
  }
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Start of the period a Lunch Money budget data key refers to, or null if the key is not recognised. */
function periodStartForKey(key: string, granularity: BudgetGranularity): Date | null {
  let date: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    date = parseDate(key);
  } else if (granularity === 'monthly' && /^\d{4}-\d{2}$/.test(key)) {
    date = parseDate(`${key}-01`);
  } else if (granularity === 'yearly' && /^\d{4}$/.test(key)) {
    date = parseDate(`${key}-01-01`);
  } else {
    return null;
  }
  return isNaN(date.getTime()) ? null : periodStartForDate(date, granularity);
}

function nextPeriodStart(start: Date, granularity: BudgetGranularity): Date {
  if (granularity === 'weekly') {
    return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  }
  if (granularity === 'yearly') {
    return new Date(start.getFullYear() + 1, 0, 1);
  }
  return new Date(start.getFullYear(), start.getMonth() + 1, 1);
}

function periodEnd(start: Date, granularity: BudgetGranularity): Date {
  if (granularity === 'weekly') {
    return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  }
  if (granularity === 'yearly') {
    return new Date(start.getFullYear(), 11, 31);
  }
  return new Date(start.getFullYear(), start.getMonth() + 1, 0);
}

/** Calendar days from `from` to `to`, both included. Rounded so daylight saving changes do not matter. */
function daysInclusive(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
}

function hasBudgetAmount(data: BudgetData | undefined): boolean {
  return !!data && data.budget_to_base !== null && data.budget_to_base !== undefined;
}

/**
 * Prepare weekly, monthly and yearly budgets for projection without mutating the input.
 * "Period" below means the budget's own granularity (week, month or year):
 *
 * 1. Carry forward: periods after the latest budgeted period, up to the planner horizon, reuse that
 *    period's budget. Carried entries are flagged `is_automated: true`.
 * 2. Current period remainder: the period containing `today` keeps only `budget - activity so far`,
 *    never below zero. Income activity is reported by Lunch Money as negative spending.
 *    Earlier periods are zeroed, since they are entirely in the account balances.
 * 3. Partial last period: the planner's final period is scaled to the share of its days the planner covers.
 *
 * Carry forward always uses the original budget, never the reduced current-period remainder.
 * Budgets with an unrecognised granularity are returned unchanged.
 */
export function prepareBudgetsForProjection(
  budgets: Budget[],
  options: PrepareBudgetsOptions
): Budget[] {
  const today = options.today ?? new Date();
  const useRemaining = options.useRemainingForCurrentPeriod ?? true;
  const carryForward = options.carryForward ?? true;

  return budgets.map(budget => {
    const granularity = toGranularity(budget.config?.granularity);
    if (!granularity || !budget.data || typeof budget.data !== 'object') {
      return budget;
    }

    // Periods are identified by their start date (YYYY-MM-DD), which sorts chronologically as a string
    const currentPeriod = formatDate(periodStartForDate(today, granularity));
    const horizonStart = periodStartForDate(options.horizonEnd, granularity);
    const horizonPeriod = formatDate(horizonStart);

    // Index existing entries by period, remembering the original key so it is preserved on output
    const byPeriod = new Map<string, { key: string; data: BudgetData }>();
    Object.entries(budget.data).forEach(([key, data]) => {
      if (!data || typeof data !== 'object') return;
      const start = periodStartForKey(key, granularity);
      if (start) {
        byPeriod.set(formatDate(start), { key, data: { ...data } });
      }
    });

    if (carryForward) {
      const budgetedPeriods = [...byPeriod.keys()]
        .filter(p => hasBudgetAmount(byPeriod.get(p)?.data) && p <= horizonPeriod)
        .sort();

      if (budgetedPeriods.length > 0) {
        // Walk period by period from the earliest budgeted period to the horizon, so gaps are filled too.
        // Copies are taken here, before the current-period reduction below, so the original amount is carried.
        let start = parseDate(budgetedPeriods[0]);
        let lastKnown: BudgetData = { ...byPeriod.get(budgetedPeriods[0])!.data };

        for (;;) {
          start = nextPeriodStart(start, granularity);
          const p = formatDate(start);
          if (p > horizonPeriod) break;

          const existing = byPeriod.get(p);
          if (existing && hasBudgetAmount(existing.data)) {
            lastKnown = { ...existing.data };
            continue;
          }
          // Never invent budgets for periods that are already over
          if (p < currentPeriod) continue;

          byPeriod.set(p, {
            key: existing?.key ?? p,
            data: {
              budget_amount: lastKnown.budget_amount,
              budget_currency: lastKnown.budget_currency,
              budget_to_base: lastKnown.budget_to_base,
              spending_to_base: existing?.data.spending_to_base ?? 0,
              num_transactions: existing?.data.num_transactions ?? 0,
              is_automated: true,
            },
          });
        }
      }
    }

    if (useRemaining) {
      // Periods that are already over are fully reflected in account balances: nothing left to project.
      // (The planner's first week can still overlap the previous period in its first days.)
      byPeriod.forEach((entry, p) => {
        if (p < currentPeriod && hasBudgetAmount(entry.data)) {
          entry.data = { ...entry.data, budget_to_base: 0 };
        }
      });

      const current = byPeriod.get(currentPeriod);
      if (current && hasBudgetAmount(current.data)) {
        const budgeted = Math.abs(current.data.budget_to_base as number);
        const activity = Number(current.data.spending_to_base) || 0;
        // Expenses: positive spending consumes the budget. Income: negative spending is money received.
        const used = budget.is_income ? Math.max(0, -activity) : Math.max(0, activity);
        current.data = {
          ...current.data,
          budget_to_base: Math.max(0, budgeted - used),
        };
      }
    }

    // The planner usually stops part-way through its last period. Only the covered share of that period's
    // budget belongs in the projection, otherwise a whole period is squeezed into the last few weeks.
    if (horizonPeriod > currentPeriod) {
      const last = byPeriod.get(horizonPeriod);
      if (last && hasBudgetAmount(last.data)) {
        const coveredShare = Math.min(
          1,
          daysInclusive(horizonStart, options.horizonEnd) / daysInclusive(horizonStart, periodEnd(horizonStart, granularity))
        );
        last.data = {
          ...last.data,
          budget_to_base: (last.data.budget_to_base as number) * coveredShare,
        };
      }
    }

    const data: Record<string, BudgetData> = {};
    [...byPeriod.keys()].sort().forEach(p => {
      const entry = byPeriod.get(p)!;
      data[entry.key] = entry.data;
    });

    return { ...budget, data };
  });
}

/**
 * Convert budgets into expected transactions for cash flow projections
 * Supports budgets with different granularities (weekly, monthly, yearly):
 * - Weekly budgets: amount is used for the planner week it falls in (split if it spans two planner weeks)
 * - Monthly budgets: amount is distributed evenly across weeks in that month
 * - Yearly budgets: amount is distributed evenly across weeks in that year
 * @param budgets Array of budgets from Lunch Money
 * @param categories Array of categories for type mapping
 * @param startDate Start date of the planning period
 * @param endDate End date of the planning period
 * @param weekDates Optional array of actual week dates (Sunday dates) from the planner. If provided, budget transactions will only be created for these exact dates.
 */
export function deriveExpectedTransactionsFromBudgets(
  budgets: Budget[],
  categories: Category[],
  startDate: Date,
  endDate: Date,
  weekDates?: string[]
): BudgetExpectedTransaction[] {
  const categoryTypeMap = new Map<number, CategoryType>();
  categories.forEach(cat => {
    categoryTypeMap.set(cat.id, getCategoryType(cat));
  });

  const expectedTransactions: BudgetExpectedTransaction[] = [];
  
  budgets.forEach(budget => {
    try {
      // Skip budgets that are excluded
      if (budget.exclude_from_budget) {
        return;
      }

      const categoryType = categoryTypeMap.get(budget.category_id) || null;
      
      // Get granularity from config, default to 'monthly' for backward compatibility
      const granularity = budget.config?.granularity || 'monthly';
      
      // Process each period's budget data
      if (!budget.data || typeof budget.data !== 'object') {
        console.warn(`[Budget] Budget ${budget.category_name} has invalid data`);
        return;
      }
      
      Object.entries(budget.data).forEach(([periodDateStr, budgetData]) => {
        try {
          if (!budgetData || typeof budgetData !== 'object') {
            console.error(`[Budget] Invalid budgetData for ${periodDateStr} in ${budget.category_name}`);
            return;
          }
          
          // Only process budgets that have an amount set (skip null, undefined, and 0)
          // Note: 0 means no budget, so we skip it
          if (budgetData.budget_to_base === null || budgetData.budget_to_base === undefined || budgetData.budget_to_base === 0) {
            return;
          }

          // Parse period start date based on granularity
          let periodStart: Date;
          
          if (granularity === 'weekly') {
            // Weekly: date key is week start (Sunday) in YYYY-MM-DD format
            if (!periodDateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
              console.error(`[Budget] Invalid date format for weekly budget: ${periodDateStr}`);
              return;
            }
            periodStart = parseDate(periodDateStr);
            // Ensure it's a Sunday (week start)
            const dayOfWeek = periodStart.getDay();
            if (dayOfWeek !== 0) {
              // Adjust to Sunday of that week
              periodStart = getWeekStartDate(periodStart);
            }
          } else if (granularity === 'monthly') {
            // Monthly: date key is first day of month
            if (periodDateStr.match(/^\d{4}-\d{2}$/)) {
              // YYYY-MM format - parse as first day of month
              periodStart = parseDate(periodDateStr + '-01');
            } else if (periodDateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
              // YYYY-MM-DD format - parse directly
              periodStart = parseDate(periodDateStr);
              // If it's not the first day of the month, adjust to first day
              if (periodStart.getDate() !== 1) {
                periodStart = new Date(periodStart.getFullYear(), periodStart.getMonth(), 1);
              }
            } else {
              console.error(`[Budget] Invalid date format: ${periodDateStr}`);
              return;
            }
          } else if (granularity === 'yearly') {
            // Yearly: date key is first day of year
            if (periodDateStr.match(/^\d{4}$/)) {
              // YYYY format - parse as first day of year
              periodStart = parseDate(periodDateStr + '-01-01');
            } else if (periodDateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
              // YYYY-MM-DD format - parse and adjust to first day of year
              periodStart = parseDate(periodDateStr);
              periodStart = new Date(periodStart.getFullYear(), 0, 1);
            } else {
              console.error(`[Budget] Invalid date format for yearly budget: ${periodDateStr}`);
              return;
            }
          } else {
            console.error(`[Budget] Unsupported granularity: ${granularity}`);
            return;
          }
          
          if (isNaN(periodStart.getTime())) {
            console.error(`[Budget] Invalid date parsed from ${periodDateStr}`);
            return;
          }
          
          // Calculate period end based on granularity
          let periodEnd: Date;
          if (granularity === 'weekly') {
            // Week ends on Saturday (6 days after Sunday)
            periodEnd = new Date(periodStart);
            periodEnd.setDate(periodEnd.getDate() + 6);
          } else if (granularity === 'monthly') {
            // Month ends on last day of month
            periodEnd = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0);
          } else { // yearly
            // Year ends on December 31
            periodEnd = new Date(periodStart.getFullYear(), 11, 31);
          }
          
          // Check if this period overlaps with our date range
          if (periodEnd < startDate || periodStart > endDate) {
            return;
          }

          // Calculate how many weeks this period spans in our date range
          const effectiveStart = periodStart < startDate ? startDate : periodStart;
          const effectiveEnd = periodEnd > endDate ? endDate : periodEnd;
          
          // Get all weeks that fall within this period
          // If weekDates are provided, use only those exact dates (matching planner weeks)
          // Otherwise, calculate weeks independently
          const weeks: Date[] = [];
          
          if (weekDates && weekDates.length > 0) {
            // Use the exact week dates from the planner
            weekDates.forEach(weekDateStr => {
              try {
                const weekDate = parseDate(weekDateStr);
                if (isNaN(weekDate.getTime())) {
                  console.error(`[Budget] Invalid week date: ${weekDateStr}`);
                  return;
                }
                // Check if this week overlaps with the period
                const weekEnd = new Date(weekDate);
                weekEnd.setDate(weekEnd.getDate() + 6);
                
                if (weekDate <= effectiveEnd && weekEnd >= effectiveStart) {
                  weeks.push(weekDate);
                }
              } catch (error) {
                console.error(`[Budget] Error processing week date ${weekDateStr}:`, error);
              }
            });
          } else {
            // Fallback: calculate weeks independently
            let currentWeekStart = getWeekStartDate(effectiveStart);
            
            while (currentWeekStart <= effectiveEnd) {
              // Check if this week overlaps with the period
              const weekEnd = new Date(currentWeekStart);
              weekEnd.setDate(weekEnd.getDate() + 6);
              
              if (currentWeekStart <= effectiveEnd && weekEnd >= effectiveStart) {
                weeks.push(new Date(currentWeekStart));
              }
              
              currentWeekStart = new Date(currentWeekStart);
              currentWeekStart.setDate(currentWeekStart.getDate() + 7);
            }
          }

          if (weeks.length === 0) {
            return;
          }

          // Calculate weekly amount based on granularity
          // Budget amounts are stored as positive values in Lunch Money
          // We'll use the absolute value and let the calculation logic handle the sign based on category type
          // Divide evenly across the planner weeks the period overlaps. For a weekly budget this is one
          // week when the planner also starts weeks on Sunday; with another start day a budget week
          // overlaps two planner weeks and is split between them instead of being counted twice.
          const weeklyAmount = Math.abs(budgetData.budget_to_base) / weeks.length;

          // Create expected transactions for each week
          // Store amount as positive - the calculation logic will handle categorization
          weeks.forEach(weekStart => {
            const weekDateStr = formatDate(weekStart);
            expectedTransactions.push({
              date: weekDateStr,
              amount: weeklyAmount,
              category_id: budget.category_id,
              categoryType,
              payee: budget.category_name,
              source: 'budget',
              budget_id: budget.category_id,
            });
          });
        } catch (error) {
          console.error(`[Budget] Error processing period ${periodDateStr} for budget ${budget.category_name}:`, error);
        }
      });
    } catch (error) {
      console.error(`[Budget] Error processing budget ${budget.category_name}:`, error);
      console.error(`[Budget] Error stack:`, error instanceof Error ? error.stack : 'No stack trace');
    }
  });

  console.log(`[Budget] Created ${expectedTransactions.length} budget transactions from ${budgets.length} budgets`);
  return expectedTransactions;
}
