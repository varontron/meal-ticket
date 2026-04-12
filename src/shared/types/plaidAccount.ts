export interface PlaidAccount {
  id: number;
  date_linked: string;
  name: string;
  type: string;
  subtype: string | null;
  mask: string | null;
  institution_name: string;
  status: string;
  last_import: string | null;
  balance: string;
  currency: string;
  balance_last_update: string | null;
  limit: string | null;
  to_base?: number | null;
}
