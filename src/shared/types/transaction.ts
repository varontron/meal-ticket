export interface Transaction {
  id: number;
  date: string;
  amount: string;
  currency: string;
  to_base: number | null;
  payee: string;
  category_id: number | null;
  category_name: string | null;
  plaid_account_id: number | null;
  status: string;
  is_pending: boolean;
}
