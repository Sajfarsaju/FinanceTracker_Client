export interface AppUser {
  id: string;
  email: string;
  fullName?: string;
}

export type ExpenseTxnType = "expense" | "receivable" | "transfer";

export type ReceivableStatus = "pending" | "repaid";

export interface Expense {
  id: string;
  amount: number;
  category: string;
  /** Parent group for spending (null = unassigned / legacy). */
  categoryGroup?: string | null;
  description: string | null;
  date: string;
  user_id?: string;
  /** Defaults to `expense` when omitted (legacy rows). */
  type?: ExpenseTxnType | null;
  /** Optional on create/update (mirrors `type`); API responses use `type` from the server. */
  txnKind?: ExpenseTxnType | null;
  person?: string | null;
  /** Same as person; duplicated on lent-money creates so the API resolves the borrower reliably. */
  borrower?: string | null;
  status?: ReceivableStatus | null;
}

export type CustomCategoryDef = {
  category: string;
  categoryGroup: string | null;
};

export interface Income {
  id: string;
  amount: number;
  source: string;
  description: string | null;
  date: string;
  user_id?: string;
}
