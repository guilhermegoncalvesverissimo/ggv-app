export type TxType = "income" | "expense";

export type Account = {
  id: string;
  name: string;
  /** Hex color for the dot/ring. */
  color: string;
  /** Optional single emoji shown next to the name. */
  emoji?: string;
  createdAt: number;
};

export type Transaction = {
  id: string;
  accountId: string;
  type: TxType;
  /** Always positive cents. Sign is derived from `type`. */
  amountCents: number;
  /** Category id from `lib/wallet/categories.ts`. */
  category: string;
  note?: string;
  /** ISO date `YYYY-MM-DD`. */
  date: string;
  /** The event (weekend away, wedding…) this belongs to, if any. */
  eventId?: string;
  /**
   * Income only: the parts of expenses this money pays back (friends paying
   * their share of a dinner you paid). See lib/wallet/share.ts.
   */
  covers?: Cover[];
  /** Expense you paid for several people: who owes you, and how much. */
  debtors?: Debtor[];
  /** A part made by "Dividir": the transaction it was split from. */
  splitOf?: string;
  /** Changed in the app after it was created (amount, category, date…). */
  edited?: boolean;
  /** When it was last changed in the app (ISO). */
  editedAt?: string;
  /** Came from the bank sync (not typed in or imported). */
  fromBank?: boolean;
  /** Investment movements: the asset (position) it belongs to. */
  asset?: string;
  /** Merged into another transaction: hidden, its amount counts there. */
  mergedInto?: string;
  /** View only: the transactions merged into this one (see lib/wallet/merge.ts). */
  mergedIds?: string[];
  /** View only: those merged transactions as they were, and this one's own part. */
  mergedItems?: Transaction[];
  mergedOwnCents?: number;
  createdAt: number;
};

export type Cover = {
  txId: string;
  amountCents: number;
  /** Who this money came from, when the expense was shared ("Paguei eu"). */
  person?: string;
};

/** Someone who owes you part of an expense you paid ("Paguei eu"). */
export type Debtor = { name: string; amountCents: number };

/** A group of transactions, to see what something cost in total. */
export type WalletEvent = {
  id: string;
  name: string;
  emoji?: string;
  color: string;
  startDate?: string;
  endDate?: string;
  createdAt: number;
};

/** Recurring monthly budget for a category. */
export type Budget = {
  category: string;
  amountCents: number;
};

export type WalletState = {
  version: 2;
  accounts: Account[];
  transactions: Transaction[];
};

export const STORAGE_KEY = "ggv:wallet:v2";
export const LEGACY_STORAGE_KEY = "ggv:wallet:v1";
