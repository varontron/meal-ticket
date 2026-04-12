/**
 * LunchMoney API Write Operations
 * 
 * This file contains write operations (POST/PUT) for the LunchMoney API.
 * These operations are ONLY for use in development scripts (e.g., demo account builder).
 * 
 * IMPORTANT: This file is located outside the `src/` directory and will NOT be included
 * in any production builds. The main application remains read-only.
 */

import { LunchMoneyAPI } from '../src/shared/api/lunchMoney';
import type { Category } from '../src/shared/types/category';
import type { Asset } from '../src/shared/types/asset';
import type { Budget } from '../src/shared/types/budget';

/**
 * Extended LunchMoney API client with write operations
 * 
 * This class extends the read-only LunchMoneyAPI with write methods.
 * Use this ONLY in development scripts, never in the main application.
 */
export class LunchMoneyAPIWrite extends LunchMoneyAPI {
  /**
   * Create a new asset (manual account)
   * POST /v1/assets
   */
  async createAsset(assetData: {
    type_name: string;
    subtype_name?: string | null;
    name: string;
    display_name?: string | null;
    balance: string;
    balance_as_of?: string;
    currency?: string;
    institution_name?: string | null;
    closed_on?: string | null;
    exclude_transactions?: boolean;
  }): Promise<Asset> {
    return this.request<Asset>('/assets', {
      method: 'POST',
      body: JSON.stringify(assetData),
    });
  }

  /**
   * Create transactions
   * POST /v1/transactions
   */
  async createTransactions(transactionsData: {
    transactions: Array<{
      date: string;
      amount: string;
      category_id?: number | null;
      payee?: string;
      currency?: string;
      asset_id?: number | null;
      plaid_account_id?: number | null;
      notes?: string | null;
      status?: string;
      external_id?: string | null;
    }>;
    apply_rules?: boolean;
    skip_duplicates?: boolean;
    check_for_recurring?: boolean;
    skip_balance_update?: boolean;
  }): Promise<{ ids: number[] }> {
    return this.request<{ ids: number[] }>('/transactions', {
      method: 'POST',
      body: JSON.stringify(transactionsData),
    });
  }

  /**
   * Create or update a budget (upsert)
   * PUT /v1/budgets
   */
  async updateBudget(budgetData: {
    start_date: string; // Must be YYYY-MM-01 format for monthly budgets
    category_id: number;
    amount: number;
    currency?: string;
    notes?: string | null;
  }): Promise<Budget> {
    return this.request<Budget>('/budgets', {
      method: 'PUT',
      body: JSON.stringify(budgetData),
    });
  }

  /**
   * Create a new category
   * POST /v1/categories
   * Note: Check v1 API docs to confirm if this endpoint exists
   */
  async createCategory(categoryData: {
    name: string;
    description?: string | null;
    is_income?: boolean;
    exclude_from_budget?: boolean;
    exclude_from_totals?: boolean;
    is_group?: boolean;
    group_id?: number | null;
    archived?: boolean;
    order?: number | null;
  }): Promise<Category> {
    return this.request<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify(categoryData),
    });
  }
}
