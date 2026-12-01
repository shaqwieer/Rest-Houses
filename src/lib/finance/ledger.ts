import { toGulfISODate } from "@/lib/dates";
import {
  ACCOUNTS,
  ENTRY_EFFECTS,
  EXPENSE_CATEGORIES,
  EXPENSE_GROUPS,
  accountForProvider,
  expenseGroupOf,
  filsFromAed,
  isCashAccount,
  isEntryType,
  toMoneyHolder,
  type Account,
  type ExpenseGroup,
} from "./model";

/**
 * The finance page's arithmetic. Pure: rows in, figures out, no database.
 *
 * Two sources feed it, and they never overlap:
 *
 *   * bookings, read live, which produce the commission, the money the
 *     platform collected or returned, and what is owed between the platform
 *     and each owner;
 *   * manual entries (FinanceEntry), for everything the booking system cannot
 *     know.
 *
 * ─── The one equation every figure has to satisfy ──────────────────────────
 *
 *   cash in the platform's accounts
 *     = capital put in − withdrawals
 *     + profit to date (after tax)
 *     + adjustments
 *     + what the platform owes owners − what owners owe the platform
 *     + guests' money it is holding (security deposits, unrefunded payments)
 *
 * tests/finance.test.ts checks it on generated books. It is what makes
 * «الرصيد المالي الفعلي» trustworthy: the cash figure is summed from the money
 * movements, the right-hand side from the profit and the balances, and if the
 * two ever disagree a figure on the page is wrong.
 *
 * All amounts here are fils (1/100 AED). Booking amounts, stored as whole
 * dirhams, are converted on the way in.
 */

/* -------------------------------------------------------------------------- */
/* Inputs                                                                     */
/* -------------------------------------------------------------------------- */

export type LedgerPayment = {
  id: string;
  provider: string;
  status: string;
  amount: number; // whole AED, as stored
  paidAt: Date | null;
  refundedAt: Date | null;
};

export type LedgerBooking = {
  id: string;
  reference: string;
  status: string;
  source: string;
  checkIn: string;
  total: number;
  commissionDue: number;
  commissionPercent: number;
  moneyHolder: string;
  depositCollected: number | null;
  balanceCollected: number | null;
  securityCollected: number | null;
  securityReturned: number | null;
  damageDeduction: number | null;
  depositConfirmedAt: Date | null;
  balancePaidAt: Date | null;
  securityReturnedAt: Date | null;
  commissionSentAt: Date | null;
  commissionConfirmedAt: Date | null;
  ownerId: string | null;
  ownerName: string;
  listingName: string;
  customerName: string;
  payments: LedgerPayment[];
};

export type LedgerEntry = {
  id: string;
  date: string;
  type: string;
  category: string;
  direction: string;
  amountFils: number;
  account: string;
  toAccount: string | null;
  description: string;
  reference: string;
  bookingId: string | null;
  bookingReference: string | null;
  ownerId: string | null;
  ownerName: string | null;
  attachmentId: string | null;
  attachmentName: string | null;
  createdByEmail: string;
};

/** The two dates a period runs between, inclusive. null = unbounded. */
export type Period = { from: string | null; to: string | null };

/* -------------------------------------------------------------------------- */
/* Automatic movements, derived from bookings                                 */
/* -------------------------------------------------------------------------- */

export type AutoKind =
  | "GATEWAY_PAYMENT"
  | "GATEWAY_REFUND"
  | "COLLECTED_DEPOSIT"
  | "COLLECTED_BALANCE"
  | "COLLECTED_SECURITY"
  | "SECURITY_RETURNED"
  | "COMMISSION_REMITTED";

/** One movement of cash the booking system already knows about. */
export type AutoMovement = {
  key: string;
  kind: AutoKind;
  date: string;
  account: Account;
  direction: "IN" | "OUT";
  amountFils: number;
  bookingId: string;
  bookingReference: string;
};

/**
 * The day a movement happened. Falls back to the stay's first day when the
 * timestamp is missing, rather than dropping the movement: an amount that is
 * counted in a balance but has no movement behind it is exactly how the cash
 * total and the balances stop agreeing.
 */
function day(at: Date | null, fallback: string): string {
  return at ? toGulfISODate(at) : fallback;
}

/** A gateway payment the platform collected. MANUAL rows are the owner's ledger, not ours. */
function isGatewayPayment(p: LedgerPayment): boolean {
  return p.provider !== "MANUAL" && (p.status === "PAID" || p.status === "REFUNDED");
}

/** Where one booking stands with the platform. */
export type BookingPosition = {
  holder: "OWNER" | "RIHLA";
  confirmed: boolean;
  /** Booking money (not the security deposit) the platform is holding now. */
  heldFils: number;
  /** Security deposit the platform still holds for the guest. */
  guestFundsFils: number;
  /**
   * What the platform owes this booking's owner, net. Negative means the
   * owner owes the platform — typically the commission on a booking the owner
   * collected and has not yet remitted.
   */
  ownerNetFils: number;
  commissionFils: number;
  movements: AutoMovement[];
};

/**
 * One booking's money, from the platform's side.
 *
 * Who holds the money is the whole question:
 *
 *   * Owner holds it → the platform holds nothing and is owed its
 *     commission. Step 6 (commission confirmed) is that commission arriving.
 *   * Rihla holds it → the platform has the booking value and the security
 *     deposit. It keeps its commission, owes the owner the rest, and owes the
 *     guest their security deposit until step 5 returns it. A damage deduction
 *     is the owner's money, so it moves from the guest's side to the owner's.
 *
 * Money paid through a gateway is held by the platform whatever `moneyHolder`
 * says — Telr pays it into the platform's account, not the owner's. Step 1
 * records an online deposit in `depositCollected` too, so the gateway part is
 * taken out of the manual figures rather than counted twice.
 *
 * `linked` is the manual entries attached to this booking: payouts to its
 * owner and refunds to its guest.
 */
export function bookingPosition(b: LedgerBooking, linked: LedgerEntry[] = []): BookingPosition {
  const holder = toMoneyHolder(b.moneyHolder);
  const confirmed = b.status === "CONFIRMED";
  const rihla = holder === "RIHLA";
  const movements: AutoMovement[] = [];
  const ref = b.reference;

  // ---- gateway money: always the platform's to hold ------------------------
  let gatewayPaid = 0;
  let gatewayRefunded = 0;
  for (const p of b.payments) {
    if (!isGatewayPayment(p)) continue;
    const fils = filsFromAed(p.amount);
    gatewayPaid += fils;
    movements.push({
      key: `pay:${p.id}`,
      kind: "GATEWAY_PAYMENT",
      date: day(p.paidAt, b.checkIn),
      account: accountForProvider(p.provider),
      direction: "IN",
      amountFils: fils,
      bookingId: b.id,
      bookingReference: ref,
    });
    if (p.status === "REFUNDED") {
      gatewayRefunded += fils;
      movements.push({
        key: `refund:${p.id}`,
        kind: "GATEWAY_REFUND",
        date: day(p.refundedAt ?? p.paidAt, b.checkIn),
        account: accountForProvider(p.provider),
        direction: "OUT",
        amountFils: fils,
        bookingId: b.id,
        bookingReference: ref,
      });
    }
  }

  // ---- money collected by hand, when the platform is the one collecting ----
  let manualDeposit = 0;
  let manualBalance = 0;
  let securityIn = 0;
  let securityOut = 0;
  let damage = 0;
  if (rihla) {
    const deposit = filsFromAed(b.depositCollected);
    const balance = filsFromAed(b.balanceCollected);
    manualDeposit = Math.max(0, deposit - gatewayPaid);
    const gatewayBeyondDeposit = Math.max(0, gatewayPaid - deposit);
    manualBalance = Math.max(0, balance - gatewayBeyondDeposit);
    securityIn = filsFromAed(b.securityCollected);
    securityOut = filsFromAed(b.securityReturned);
    damage = confirmed ? filsFromAed(b.damageDeduction) : 0;

    if (manualDeposit > 0) {
      movements.push({
        key: `deposit:${b.id}`,
        kind: "COLLECTED_DEPOSIT",
        date: day(b.depositConfirmedAt, b.checkIn),
        account: "BANK",
        direction: "IN",
        amountFils: manualDeposit,
        bookingId: b.id,
        bookingReference: ref,
      });
    }
    if (securityIn > 0) {
      movements.push({
        key: `security:${b.id}`,
        kind: "COLLECTED_SECURITY",
        date: day(b.depositConfirmedAt, b.checkIn),
        account: "BANK",
        direction: "IN",
        amountFils: securityIn,
        bookingId: b.id,
        bookingReference: ref,
      });
    }
    if (manualBalance > 0) {
      movements.push({
        key: `balance:${b.id}`,
        kind: "COLLECTED_BALANCE",
        date: day(b.balancePaidAt, b.checkIn),
        account: "BANK",
        direction: "IN",
        amountFils: manualBalance,
        bookingId: b.id,
        bookingReference: ref,
      });
    }
    if (securityOut > 0) {
      movements.push({
        key: `security-back:${b.id}`,
        kind: "SECURITY_RETURNED",
        date: day(b.securityReturnedAt, b.checkIn),
        account: "BANK",
        direction: "OUT",
        amountFils: securityOut,
        bookingId: b.id,
        bookingReference: ref,
      });
    }
  }

  // ---- commission an owner remitted at step 6 ------------------------------
  const commission = filsFromAed(b.commissionDue);
  const remitted = b.commissionConfirmedAt && commission > 0 ? commission : 0;
  if (remitted > 0 && b.commissionConfirmedAt) {
    movements.push({
      key: `commission:${b.id}`,
      kind: "COMMISSION_REMITTED",
      date: toGulfISODate(b.commissionConfirmedAt),
      account: "BANK",
      direction: "IN",
      amountFils: remitted,
      bookingId: b.id,
      bookingReference: ref,
    });
  }

  // ---- the manual entries attached to this booking -------------------------
  let payouts = 0;
  let refunds = 0;
  for (const e of linked) {
    if (e.type === "OWNER_PAYOUT") payouts += e.amountFils;
    else if (e.type === "CUSTOMER_REFUND") refunds += e.amountFils;
  }

  const held = gatewayPaid - gatewayRefunded + manualDeposit + manualBalance;
  const securityHeld = securityIn - securityOut - damage;

  if (confirmed) {
    // A confirmed booking earns its commission. Whatever booking money the
    // platform holds belongs to the owner less that commission; a refund the
    // platform paid the guest on it comes out of the owner's share.
    return {
      holder,
      confirmed,
      heldFils: held - refunds,
      guestFundsFils: securityHeld,
      ownerNetFils: held - refunds - commission + damage + remitted - payouts,
      commissionFils: commission,
      movements,
    };
  }

  // Not confirmed (cancelled, rejected, still new): no commission is earned,
  // and any money the platform took belongs to the guest until it is refunded.
  // A refund beyond what was held is money the platform paid on the owner's
  // behalf, so it is the owner's to repay.
  const guestHeld = held + securityHeld;
  const refundsFromGuestFunds = Math.min(refunds, Math.max(0, guestHeld));
  return {
    holder,
    confirmed,
    heldFils: held,
    guestFundsFils: guestHeld - refundsFromGuestFunds,
    ownerNetFils: remitted - payouts - (refunds - refundsFromGuestFunds),
    commissionFils: 0,
    movements,
  };
}

/* -------------------------------------------------------------------------- */
/* The whole picture                                                          */
/* -------------------------------------------------------------------------- */

export type OwnerBalance = {
  ownerId: string | null;
  name: string;
  /** Positive: the platform owes the owner. Negative: the owner owes the platform. */
  netFils: number;
};

export type FinanceSummary = {
  period: {
    bookingsCount: number;
    bookingsValueFils: number;
    commissionFils: number;
    otherIncomeFils: number;
    revenueFils: number;
    expensesFils: number;
    expensesByCategory: { category: string; group: ExpenseGroup; fils: number }[];
    expensesByGroup: { group: ExpenseGroup; fils: number }[];
    taxFils: number;
    netBeforeTaxFils: number;
    netAfterTaxFils: number;
    capitalInFils: number;
    withdrawalsFils: number;
  };
  balances: {
    accounts: { account: Account; fils: number }[];
    /** The platform's cash: every account except the operator's personal one. */
    liquidityFils: number;
    /** Capital entries plus platform bills paid from the personal account. */
    capitalFils: number;
    personalContributionFils: number;
    withdrawalsFils: number;
    profitToDateFils: number;
    adjustmentsFils: number;
    ownerPayableFils: number;
    rihlaReceivableFils: number;
    guestFundsFils: number;
    /** Liquidity less what belongs to owners and guests. */
    rihlaOwnFils: number;
  };
  owners: OwnerBalance[];
};

/** Manual entries grouped by the booking they are attached to. */
export function linkedEntriesByBooking(entries: LedgerEntry[]): Map<string, LedgerEntry[]> {
  const map = new Map<string, LedgerEntry[]>();
  for (const e of entries) {
    if (!e.bookingId) continue;
    const list = map.get(e.bookingId) ?? [];
    list.push(e);
    map.set(e.bookingId, list);
  }
  return map;
}

export function within(date: string, p: Period): boolean {
  return (!p.from || date >= p.from) && (!p.to || date <= p.to);
}

const NO_OWNER = "__none__";

/**
 * Every figure on the page.
 *
 * `period` filters the FLOWS — bookings, revenue, expenses, capital put in
 * during those dates. Bookings fall in a period by the day the stay starts,
 * matching /admin/monthly, so October reads the same on both pages.
 *
 * The BALANCES — cash, what is owed between the platform and the owners,
 * guests' money held — are always as of now. A balance is a position, not a
 * flow, and "the bank balance for October" would only mislead.
 */
export function summarize(input: {
  bookings: LedgerBooking[];
  entries: LedgerEntry[];
  period: Period;
  noOwnerLabel?: string;
}): FinanceSummary {
  const { bookings, entries, period } = input;

  const linkedByBooking = linkedEntriesByBooking(entries);

  const accountFils = new Map<string, number>(ACCOUNTS.map((a) => [a, 0]));
  const addTo = (account: string, fils: number) =>
    accountFils.set(account, (accountFils.get(account) ?? 0) + fils);

  const ownerNet = new Map<string, OwnerBalance>();
  const addOwner = (ownerId: string | null, name: string, fils: number) => {
    const key = ownerId ?? NO_OWNER;
    const row = ownerNet.get(key) ?? { ownerId, name, netFils: 0 };
    if (!row.name && name) row.name = name;
    row.netFils += fils;
    ownerNet.set(key, row);
  };

  const p = {
    bookingsCount: 0,
    bookingsValueFils: 0,
    commissionFils: 0,
    otherIncomeFils: 0,
    expensesFils: 0,
    taxFils: 0,
    capitalInFils: 0,
    withdrawalsFils: 0,
  };
  const byCategory = new Map<string, number>();

  let commissionToDate = 0;
  let guestFunds = 0;

  /* ---- bookings ---------------------------------------------------------- */
  for (const b of bookings) {
    const pos = bookingPosition(b, linkedByBooking.get(b.id) ?? []);

    for (const m of pos.movements) addTo(m.account, m.direction === "IN" ? m.amountFils : -m.amountFils);
    guestFunds += pos.guestFundsFils;
    commissionToDate += pos.commissionFils;
    if (pos.ownerNetFils !== 0 || b.ownerId) {
      addOwner(b.ownerId, b.ownerName || input.noOwnerLabel || "", pos.ownerNetFils);
    }

    if (pos.confirmed && within(b.checkIn, period)) {
      p.commissionFils += pos.commissionFils;
      // The booking count and value are the platform's own bookings only, like
      // the overview and the monthly record. A recorded outside booking is the
      // owner's business, and it carries no commission anyway.
      if (b.source === "RIHLA") {
        p.bookingsCount += 1;
        p.bookingsValueFils += filsFromAed(b.total);
      }
    }
  }

  /* ---- manual entries ---------------------------------------------------- */
  let capitalToDate = 0;
  let withdrawalsToDate = 0;
  let otherIncomeToDate = 0;
  let expensesToDate = 0;
  let taxToDate = 0;
  let adjustments = 0;
  let personalNet = 0;
  let unlinkedRefunds = 0;

  for (const e of entries) {
    if (!isEntryType(e.type)) continue;
    const effect = ENTRY_EFFECTS[e.type];
    const fils = e.amountFils;
    const inPeriod = within(e.date, period);

    // Cash, per account.
    if (e.direction === "MOVE") {
      addTo(e.account, -fils);
      if (e.toAccount) addTo(e.toAccount, fils);
      if (e.account === "PERSONAL") personalNet -= fils;
      if (e.toAccount === "PERSONAL") personalNet += fils;
    } else {
      const signed = e.direction === "OUT" ? -fils : fils;
      addTo(e.account, signed);
      if (e.account === "PERSONAL") personalNet += signed;
      if (e.type === "ADJUSTMENT") adjustments += signed;
    }

    // Profit and loss.
    if (effect.pnl === "REVENUE") {
      otherIncomeToDate += fils;
      if (inPeriod) p.otherIncomeFils += fils;
    } else if (effect.pnl === "EXPENSE") {
      expensesToDate += fils;
      if (inPeriod) {
        p.expensesFils += fils;
        byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + fils);
      }
    } else if (effect.pnl === "TAX") {
      taxToDate += fils;
      if (inPeriod) p.taxFils += fils;
    }

    // Equity.
    if (effect.equity === "CAPITAL") {
      capitalToDate += fils;
      if (inPeriod) p.capitalInFils += fils;
    } else if (effect.equity === "WITHDRAWAL") {
      withdrawalsToDate += fils;
      if (inPeriod) p.withdrawalsFils += fils;
    }

    // Owners. A payout attached to a booking was already netted off by that
    // booking's position; only the ones paid against an owner as a whole are
    // netted here.
    if (effect.owners === "PAYOUT" && !e.bookingId) {
      addOwner(e.ownerId, e.ownerName ?? "", -fils);
    } else if (effect.owners === "COLLECT") {
      addOwner(e.ownerId, e.ownerName ?? "", fils);
    }

    // Guests. Same rule: a refund on a booking was netted by the booking.
    if (effect.guests === "REFUND" && !e.bookingId) unlinkedRefunds += fils;
  }

  guestFunds -= unlinkedRefunds;

  /* ---- roll-up ------------------------------------------------------------ */
  const owners = [...ownerNet.values()]
    .map((o) => ({ ...o, name: o.name || input.noOwnerLabel || "" }))
    .sort((a, b) => Math.abs(b.netFils) - Math.abs(a.netFils));
  const ownerPayable = owners.reduce((s, o) => s + Math.max(0, o.netFils), 0);
  const rihlaReceivable = owners.reduce((s, o) => s + Math.max(0, -o.netFils), 0);

  const accounts = ACCOUNTS.map((account) => ({ account, fils: accountFils.get(account) ?? 0 }));
  const liquidity = accounts.filter((a) => isCashAccount(a.account)).reduce((s, a) => s + a.fils, 0);

  const personalContribution = -personalNet;
  const profitToDate = commissionToDate + otherIncomeToDate - expensesToDate - taxToDate;

  const revenue = p.commissionFils + p.otherIncomeFils;
  const netBeforeTax = revenue - p.expensesFils;

  const expensesByCategory = EXPENSE_CATEGORIES.map((c) => ({
    category: c.id as string,
    group: c.group as ExpenseGroup,
    fils: byCategory.get(c.id) ?? 0,
  }));
  // A category this build no longer knows still has to be counted somewhere.
  for (const [category, fils] of byCategory) {
    if (!EXPENSE_CATEGORIES.some((c) => c.id === category)) {
      expensesByCategory.push({ category, group: expenseGroupOf(category), fils });
    }
  }
  const expensesByGroup = EXPENSE_GROUPS.map((group) => ({
    group,
    fils: expensesByCategory.filter((c) => c.group === group).reduce((s, c) => s + c.fils, 0),
  }));

  return {
    period: {
      ...p,
      revenueFils: revenue,
      expensesByCategory: expensesByCategory.filter((c) => c.fils !== 0).sort((a, b) => b.fils - a.fils),
      expensesByGroup,
      netBeforeTaxFils: netBeforeTax,
      netAfterTaxFils: netBeforeTax - p.taxFils,
    },
    balances: {
      accounts,
      liquidityFils: liquidity,
      capitalFils: capitalToDate + personalContribution,
      personalContributionFils: personalContribution,
      withdrawalsFils: withdrawalsToDate,
      profitToDateFils: profitToDate,
      adjustmentsFils: adjustments,
      ownerPayableFils: ownerPayable,
      rihlaReceivableFils: rihlaReceivable,
      guestFundsFils: guestFunds,
      rihlaOwnFils: liquidity - ownerPayable - guestFunds,
    },
    owners: owners.filter((o) => o.netFils !== 0),
  };
}

/* -------------------------------------------------------------------------- */
/* One list of movements                                                      */
/* -------------------------------------------------------------------------- */

export type Movement =
  | { origin: "AUTO"; date: string; sortKey: string; auto: AutoMovement }
  | { origin: "MANUAL"; date: string; sortKey: string; entry: LedgerEntry };

/**
 * Manual entries and automatic movements in one list, newest first, filtered
 * to the period. The automatic ones are read-only here: they change when the
 * booking changes.
 */
export function movementsInPeriod(input: {
  bookings: LedgerBooking[];
  entries: LedgerEntry[];
  period: Period;
}): Movement[] {
  const linkedByBooking = linkedEntriesByBooking(input.entries);

  const out: Movement[] = [];
  for (const b of input.bookings) {
    for (const m of bookingPosition(b, linkedByBooking.get(b.id) ?? []).movements) {
      if (within(m.date, input.period)) {
        out.push({ origin: "AUTO", date: m.date, sortKey: `${m.date}|a|${m.key}`, auto: m });
      }
    }
  }
  for (const e of input.entries) {
    if (within(e.date, input.period)) {
      out.push({ origin: "MANUAL", date: e.date, sortKey: `${e.date}|m|${e.id}`, entry: e });
    }
  }
  return out.sort((a, b) => (a.sortKey < b.sortKey ? 1 : a.sortKey > b.sortKey ? -1 : 0));
}
