/**
 * The vocabulary of the finance page: what kinds of money movement exist, what
 * each one does to the books, which accounts money sits in, and how expenses
 * are classified.
 *
 * Client-safe on purpose (no Prisma, no server imports): the entry form needs
 * the same lists the server validates against, and two copies would drift.
 *
 * Every list is stored as a plain String column and validated here, the same
 * rule the rest of the schema follows. Adding a category is a code change, not
 * a migration.
 */

/* -------------------------------------------------------------------------- */
/* Who holds a booking's money                                                */
/* -------------------------------------------------------------------------- */

/**
 *   OWNER — the owner collects from the guest and remits the commission.
 *   RIHLA — the platform collects, keeps the commission, pays the owner.
 */
export const MONEY_HOLDERS = ["OWNER", "RIHLA"] as const;
export type MoneyHolder = (typeof MONEY_HOLDERS)[number];

export function isMoneyHolder(v: unknown): v is MoneyHolder {
  return typeof v === "string" && (MONEY_HOLDERS as readonly string[]).includes(v);
}

/** Anything stored → a holder. An unknown value is the owner: what every booking was. */
export function toMoneyHolder(v: unknown): MoneyHolder {
  return isMoneyHolder(v) ? v : "OWNER";
}

/** A new booking's holder: the rest house's own choice, else the platform's. */
export function resolveMoneyHolder(listing: string | null | undefined, platform: unknown): MoneyHolder {
  return isMoneyHolder(listing) ? listing : toMoneyHolder(platform);
}

/* -------------------------------------------------------------------------- */
/* Accounts                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Where money sits. The first six are the platform's money, and their total is
 * the page's «الرصيد المالي الفعلي».
 *
 * PERSONAL is different: it is the operator paying a platform bill out of
 * their own pocket. That money never was the platform's cash, so it is left
 * out of the balance, and what it paid for counts as capital the operator put
 * in. Without this, a server bill paid from a personal card would either be
 * missing from the expenses or make the bank balance wrong.
 */
export const ACCOUNTS = ["BANK", "CARD", "CASH", "GATEWAY", "TABBY", "TAMARA", "PERSONAL"] as const;
export type Account = (typeof ACCOUNTS)[number];

export function isAccount(v: unknown): v is Account {
  return typeof v === "string" && (ACCOUNTS as readonly string[]).includes(v);
}

/** Accounts whose balance is the platform's own cash. */
export const CASH_ACCOUNTS = ACCOUNTS.filter((a) => a !== "PERSONAL");

export function isCashAccount(a: string): boolean {
  return (CASH_ACCOUNTS as readonly string[]).includes(a);
}

/**
 * Which account a gateway payment lands in. A manual payment — the owner or
 * the operator taking a transfer — lands in the bank account.
 */
export function accountForProvider(provider: string): Account {
  if (provider === "TABBY") return "TABBY";
  if (provider === "TAMARA") return "TAMARA";
  if (provider === "MANUAL") return "BANK";
  return "GATEWAY";
}

/* -------------------------------------------------------------------------- */
/* Entry types                                                                */
/* -------------------------------------------------------------------------- */

export const ENTRY_TYPES = [
  "CAPITAL",
  "EXPENSE",
  "OTHER_INCOME",
  "WITHDRAWAL",
  "OWNER_PAYOUT",
  "COMMISSION_COLLECTION",
  "CUSTOMER_REFUND",
  "TAX",
  "TRANSFER",
  "ADJUSTMENT",
] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

export function isEntryType(v: unknown): v is EntryType {
  return typeof v === "string" && (ENTRY_TYPES as readonly string[]).includes(v);
}

export type Direction = "IN" | "OUT" | "MOVE";

/**
 * What one entry of each type does to the books. The single source for every
 * figure on the finance page.
 *
 *   direction  which way the cash moves. "CHOSEN" = the operator picks
 *              (adjustment); "MOVE" = from one account to another.
 *   pnl        where it lands in profit and loss:
 *                "REVENUE" | "EXPENSE" | "TAX" (below the pre-tax line) | null
 *   equity     "CAPITAL" money the operator put in; "WITHDRAWAL" money taken
 *              out. Neither is profit or loss.
 *   owners     how it moves what the platform owes the owners:
 *                "PAYOUT"  paid to an owner — reduces what is owed to them
 *                "COLLECT" collected from an owner — reduces what they owe
 *   guests     "REFUND" — money handed back to a guest.
 *
 * An owner payout and a guest refund are NOT expenses. That money was never
 * the platform's: it was held for someone else, and giving it back changes the
 * cash, not the profit. Counting either as an expense is the most common way a
 * marketplace's books end up showing a loss it did not make.
 */
export const ENTRY_EFFECTS: Record<
  EntryType,
  {
    direction: "IN" | "OUT" | "MOVE" | "CHOSEN";
    pnl: "REVENUE" | "EXPENSE" | "TAX" | null;
    equity: "CAPITAL" | "WITHDRAWAL" | null;
    owners: "PAYOUT" | "COLLECT" | null;
    guests: "REFUND" | null;
  }
> = {
  CAPITAL: { direction: "IN", pnl: null, equity: "CAPITAL", owners: null, guests: null },
  EXPENSE: { direction: "OUT", pnl: "EXPENSE", equity: null, owners: null, guests: null },
  OTHER_INCOME: { direction: "IN", pnl: "REVENUE", equity: null, owners: null, guests: null },
  WITHDRAWAL: { direction: "OUT", pnl: null, equity: "WITHDRAWAL", owners: null, guests: null },
  OWNER_PAYOUT: { direction: "OUT", pnl: null, equity: null, owners: "PAYOUT", guests: null },
  COMMISSION_COLLECTION: {
    direction: "IN",
    pnl: null,
    equity: null,
    owners: "COLLECT",
    guests: null,
  },
  CUSTOMER_REFUND: { direction: "OUT", pnl: null, equity: null, owners: null, guests: "REFUND" },
  TAX: { direction: "OUT", pnl: "TAX", equity: null, owners: null, guests: null },
  TRANSFER: { direction: "MOVE", pnl: null, equity: null, owners: null, guests: null },
  ADJUSTMENT: { direction: "CHOSEN", pnl: null, equity: null, owners: null, guests: null },
};

/** The direction to store for an entry. Only an adjustment takes the form's word for it. */
export function entryDirection(type: EntryType, chosen: unknown): Direction {
  const d = ENTRY_EFFECTS[type].direction;
  if (d !== "CHOSEN") return d;
  return chosen === "OUT" ? "OUT" : "IN";
}

/** Which form fields a type uses. Shared by the form (to show them) and the action (to keep them). */
export function entryFields(type: EntryType) {
  return {
    category: type === "EXPENSE",
    toAccount: type === "TRANSFER",
    direction: type === "ADJUSTMENT",
    // A booking link is how a payout, refund or correction nets off against
    // that booking. A commission collection is deliberately NOT linkable: the
    // commission on one booking is confirmed at step 6 of its workflow, and a
    // second, manual record of the same money would count it twice. This type
    // is for a lump sum an owner pays against several bookings.
    booking: type === "OWNER_PAYOUT" || type === "CUSTOMER_REFUND" || type === "ADJUSTMENT",
    owner: type === "OWNER_PAYOUT" || type === "COMMISSION_COLLECTION",
  };
}

/* -------------------------------------------------------------------------- */
/* Expense categories                                                         */
/* -------------------------------------------------------------------------- */

/**
 * The six groups the operator asked to see expenses by, and the categories
 * an entry is filed under. A category belongs to exactly one group.
 */
export const EXPENSE_GROUPS = ["SETUP", "TECH", "MARKETING", "FEES", "OPERATIONS", "OTHER"] as const;
export type ExpenseGroup = (typeof EXPENSE_GROUPS)[number];

export const EXPENSE_CATEGORIES = [
  { id: "SETUP", group: "SETUP" },
  { id: "DEVELOPMENT", group: "TECH" },
  { id: "SERVER", group: "TECH" },
  { id: "TECH_SUPPORT", group: "TECH" },
  { id: "ADS", group: "MARKETING" },
  { id: "DIGITAL_MARKETING", group: "MARKETING" },
  { id: "MEDIA_BUYER", group: "MARKETING" },
  { id: "CONTENT", group: "MARKETING" },
  { id: "PAYMENT_FEES", group: "FEES" },
  { id: "BANK_FEES", group: "FEES" },
  { id: "SUBSCRIPTIONS", group: "OPERATIONS" },
  { id: "SALARIES", group: "OPERATIONS" },
  { id: "OTHER", group: "OTHER" },
] as const satisfies readonly { id: string; group: ExpenseGroup }[];

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["id"];

export function isExpenseCategory(v: unknown): v is ExpenseCategory {
  return typeof v === "string" && EXPENSE_CATEGORIES.some((c) => c.id === v);
}

/** The group a stored category falls in. An unknown one is "OTHER". */
export function expenseGroupOf(category: string): ExpenseGroup {
  return EXPENSE_CATEGORIES.find((c) => c.id === category)?.group ?? "OTHER";
}

/* -------------------------------------------------------------------------- */
/* Money                                                                      */
/* -------------------------------------------------------------------------- */

/** Whole dirhams (every booking amount) → fils (every ledger amount). */
export function filsFromAed(aed: number | null | undefined): number {
  return Math.round((aed ?? 0) * 100);
}

/** Upper bound for one entry: 100 million dirhams. Anything above is a typo. */
export const MAX_ENTRY_FILS = 100_000_000 * 100;

/**
 * A typed amount → fils, or null if it is not a positive amount with at most
 * two decimals. Accepts Arabic-Indic digits and the Arabic decimal and
 * thousands separators, because the operator types on an Arabic phone keyboard.
 */
export function parseAmountToFils(raw: unknown): number | null {
  const s = String(raw ?? "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/[٬,\s]/g, "")
    .trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const fils = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(fils) || fils <= 0 || fils > MAX_ENTRY_FILS) return null;
  return fils;
}

/** Fils → the string an amount input should show, e.g. 4725 → "47.25", 5000 → "50". */
export function filsToInput(fils: number): string {
  const whole = Math.trunc(fils / 100);
  const frac = Math.abs(fils % 100);
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, "0")}`;
}

/* -------------------------------------------------------------------------- */
/* Receipts                                                                   */
/* -------------------------------------------------------------------------- */

/** 10 MB — a phone photo of a receipt is a few MB; a PDF invoice far less. */
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

export const RECEIPT_ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
