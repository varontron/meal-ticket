export interface Category {
  id: number;
  name: string;
  description: string | null;
  is_income: boolean;
  exclude_from_budget: boolean;
  exclude_from_totals: boolean;
  archived: boolean;
  archived_on: string | null;
  updated_at: string | null;
  created_at: string | null;
  is_group: boolean;
  group_id: number | null;
  order: number | null;
}

export type CategoryType = 'Income' | 'Debt' | 'Non-Discretionary' | 'Discretionary' | null;
