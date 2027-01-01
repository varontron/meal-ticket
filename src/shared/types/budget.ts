export interface BudgetData {
  budget_amount: number | null;
  budget_currency: string | null;
  budget_to_base: number | null;
  spending_to_base: number;
  num_transactions: number;
  is_automated: boolean | null;
}

export interface BudgetConfig {
  quantity: number;
  granularity: string;
  anchor_date: string | null;
  auto_suggest: string;
}

export interface Budget {
  category_id: number;
  category_name: string;
  /** True for income categories. Lunch Money reports income activity as negative spending. */
  is_income?: boolean;
  exclude_from_budget: boolean;
  data: Record<string, BudgetData>; // Key is date in YYYY-MM-DD format
  config: BudgetConfig | null;
  order: number;
  recurring: Array<{
    payee: string;
    amount: string;
    currency: string;
    to_base: number;
  }>;
}

export interface BudgetsResponse {
  budgets: Budget[];
}
