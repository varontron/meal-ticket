export interface TransactionDetail {
  payee: string;
  category: string;
  account: string;
  amount: number;
  source: 'recurring' | 'budget' | 'adjustment';
  note?: string;
  /** Matched bank txn cleared on/before today — already embedded in account balances; struck through and omitted from week totals. */
  alreadyAccountedInBalance?: boolean;
}

export interface WeekData {
  weekStart: Date;
  weekEnd: Date;
  date: string; // Sunday date in YYYY-MM-DD format
  income: number;
  debt: number;
  nonDiscretionary: number;
  discretionary: number;
  expense: number;
  budgeted: number;
  budgetedNet: number;
  adjustment: number;
  adjustedNet: number;
  balance: number;
  balanceBuffer: number;
  bufferMin: number;
  min: number;
  // Transaction details for hover popups
  incomeDetails: TransactionDetail[];
  debtDetails: TransactionDetail[];
  nonDiscretionaryDetails: TransactionDetail[];
  discretionaryDetails: TransactionDetail[];
  adjustmentDetails: TransactionDetail[];
}

export interface PlannerData {
  weeks: WeekData[];
  startingBalance: number;
}
