import { describe, expect, it } from "vitest";
import {
  bookingPosition,
  movementsInPeriod,
  summarize,
  type LedgerBooking,
  type LedgerEntry,
} from "@/lib/finance/ledger";
import {
  ENTRY_EFFECTS,
  ENTRY_TYPES,
  EXPENSE_CATEGORIES,
  entryDirection,
  entryFields,
  filsToInput,
  parseAmountToFils,
} from "@/lib/finance/model";

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                   */
/* -------------------------------------------------------------------------- */

const at = (iso: string) => new Date(`${iso}T08:00:00Z`);

function booking(over: Partial<LedgerBooking> = {}): LedgerBooking {
  return {
    id: "b1",
    reference: "RQ-1",
    status: "CONFIRMED",
    source: "RIHLA",
    checkIn: "2026-11-10",
    total: 2000,
    commissionDue: 100,
    commissionPercent: 5,
    moneyHolder: "OWNER",
    depositCollected: null,
    balanceCollected: null,
    securityCollected: null,
    securityReturned: null,
    damageDeduction: null,
    depositConfirmedAt: null,
    balancePaidAt: null,
    securityReturnedAt: null,
    commissionSentAt: null,
    commissionConfirmedAt: null,
    ownerId: "o1",
    ownerName: "Owner One",
    listingName: "Golden Sands",
    customerName: "Guest",
    payments: [],
    ...over,
  };
}

let seq = 0;
function entry(over: Partial<LedgerEntry> & Pick<LedgerEntry, "type">): LedgerEntry {
  const type = over.type;
  return {
    id: `e${++seq}`,
    date: "2026-11-15",
    category: type === "EXPENSE" ? "SERVER" : "",
    direction: entryDirection(type as never, over.direction),
    amountFils: 10_000,
    account: "BANK",
    toAccount: null,
    description: "",
    reference: "",
    bookingId: null,
    bookingReference: null,
    ownerId: null,
    ownerName: null,
    attachmentId: null,
    attachmentName: null,
    createdByEmail: "",
    ...over,
  };
}

const ALL_TIME = { from: null, to: null };

/** The equation in the header of src/lib/finance/ledger.ts. */
function expectBooksBalance(s: ReturnType<typeof summarize>) {
  const b = s.balances;
  expect(b.liquidityFils).toBe(
    b.capitalFils -
      b.withdrawalsFils +
      b.profitToDateFils +
      b.adjustmentsFils +
      b.ownerPayableFils -
      b.rihlaReceivableFils +
      b.guestFundsFils,
  );
  expect(b.rihlaOwnFils).toBe(b.liquidityFils - b.ownerPayableFils - b.guestFundsFils);
}

/* -------------------------------------------------------------------------- */
/* The model                                                                  */
/* -------------------------------------------------------------------------- */

describe("finance model", () => {
  it("gives every entry type an effect", () => {
    for (const type of ENTRY_TYPES) expect(ENTRY_EFFECTS[type]).toBeDefined();
  });

  /** The mistake that makes a marketplace's books show a loss it did not make. */
  it("never counts a payout, a refund, capital or a withdrawal as profit or loss", () => {
    for (const type of ["OWNER_PAYOUT", "CUSTOMER_REFUND", "CAPITAL", "WITHDRAWAL", "TRANSFER"] as const) {
      expect(ENTRY_EFFECTS[type].pnl).toBeNull();
    }
    expect(ENTRY_EFFECTS.EXPENSE.pnl).toBe("EXPENSE");
    expect(ENTRY_EFFECTS.OTHER_INCOME.pnl).toBe("REVENUE");
    expect(ENTRY_EFFECTS.TAX.pnl).toBe("TAX");
  });

  it("lets only an adjustment choose its direction", () => {
    expect(entryDirection("EXPENSE", "IN")).toBe("OUT");
    expect(entryDirection("CAPITAL", "OUT")).toBe("IN");
    expect(entryDirection("TRANSFER", "IN")).toBe("MOVE");
    expect(entryDirection("ADJUSTMENT", "OUT")).toBe("OUT");
    expect(entryDirection("ADJUSTMENT", "IN")).toBe("IN");
    expect(entryDirection("ADJUSTMENT", "junk")).toBe("IN");
  });

  /** Step 6 already records a booking's commission; a second record would double it. */
  it("does not let a commission collection be tied to one booking", () => {
    expect(entryFields("COMMISSION_COLLECTION").booking).toBe(false);
    expect(entryFields("COMMISSION_COLLECTION").owner).toBe(true);
    expect(entryFields("OWNER_PAYOUT").booking).toBe(true);
  });

  it("offers the expense categories the operator named", () => {
    const ids = EXPENSE_CATEGORIES.map((c) => c.id);
    for (const id of ["TECH_SUPPORT", "SERVER", "DIGITAL_MARKETING", "MEDIA_BUYER", "ADS"]) {
      expect(ids).toContain(id);
    }
  });

  it("parses typed amounts into fils, Arabic keyboard included", () => {
    expect(parseAmountToFils("47.25")).toBe(4725);
    expect(parseAmountToFils("1,200")).toBe(120_000);
    expect(parseAmountToFils("٤٧٫٢٥")).toBe(4725);
    expect(parseAmountToFils("١٬٢٠٠")).toBe(120_000);
    expect(parseAmountToFils("50.5")).toBe(5050);
    expect(parseAmountToFils("0")).toBeNull();
    expect(parseAmountToFils("-5")).toBeNull();
    expect(parseAmountToFils("1.234")).toBeNull();
    expect(parseAmountToFils("abc")).toBeNull();
    expect(parseAmountToFils("")).toBeNull();
  });

  it("round-trips fils back into what an input shows", () => {
    expect(filsToInput(4725)).toBe("47.25");
    expect(filsToInput(5000)).toBe("50");
    expect(filsToInput(5005)).toBe("50.05");
  });
});

/* -------------------------------------------------------------------------- */
/* One booking                                                                */
/* -------------------------------------------------------------------------- */

describe("bookingPosition", () => {
  it("an owner-collected booking owes the platform its commission until step 6", () => {
    const before = bookingPosition(booking({ depositCollected: 600, depositConfirmedAt: at("2026-11-01") }));
    expect(before.heldFils).toBe(0);
    expect(before.ownerNetFils).toBe(-10_000);
    expect(before.movements).toHaveLength(0);

    const after = bookingPosition(booking({ commissionConfirmedAt: at("2026-11-20") }));
    expect(after.ownerNetFils).toBe(0);
    expect(after.movements).toEqual([
      expect.objectContaining({ kind: "COMMISSION_REMITTED", direction: "IN", amountFils: 10_000, date: "2026-11-20" }),
    ]);
  });

  it("a platform-collected booking owes the owner the value less commission", () => {
    const pos = bookingPosition(
      booking({
        moneyHolder: "RIHLA",
        depositCollected: 600,
        securityCollected: 500,
        balanceCollected: 1400,
        depositConfirmedAt: at("2026-11-01"),
        balancePaidAt: at("2026-11-09"),
      }),
    );
    expect(pos.heldFils).toBe(200_000);
    expect(pos.guestFundsFils).toBe(50_000);
    expect(pos.ownerNetFils).toBe(190_000);
    expect(pos.movements.map((m) => m.kind).sort()).toEqual([
      "COLLECTED_BALANCE",
      "COLLECTED_DEPOSIT",
      "COLLECTED_SECURITY",
    ]);
  });

  it("returning the security deposit moves a damage deduction to the owner", () => {
    const pos = bookingPosition(
      booking({
        moneyHolder: "RIHLA",
        depositCollected: 2000,
        securityCollected: 500,
        damageDeduction: 150,
        securityReturned: 350,
        depositConfirmedAt: at("2026-11-01"),
        securityReturnedAt: at("2026-11-12"),
      }),
    );
    expect(pos.guestFundsFils).toBe(0);
    expect(pos.ownerNetFils).toBe(200_000 - 10_000 + 15_000);
  });

  it("a payout attached to the booking settles what the owner is owed", () => {
    const b = booking({ moneyHolder: "RIHLA", depositCollected: 2000, depositConfirmedAt: at("2026-11-01") });
    const payout = entry({ type: "OWNER_PAYOUT", amountFils: 190_000, bookingId: "b1", ownerId: "o1" });
    expect(bookingPosition(b, [payout]).ownerNetFils).toBe(0);
  });

  /** Step 1 writes an online deposit into `depositCollected` as well. */
  it("does not count an online deposit twice", () => {
    const pos = bookingPosition(
      booking({
        moneyHolder: "OWNER",
        depositCollected: 600,
        depositConfirmedAt: at("2026-11-01"),
        payments: [
          { id: "p1", provider: "TELR", status: "PAID", amount: 600, paidAt: at("2026-11-01"), refundedAt: null },
          { id: "p0", provider: "MANUAL", status: "PAID", amount: 600, paidAt: at("2026-11-01"), refundedAt: null },
        ],
      }),
    );
    // The gateway money is the platform's even though the owner holds the rest.
    expect(pos.heldFils).toBe(60_000);
    expect(pos.ownerNetFils).toBe(60_000 - 10_000);
    expect(pos.movements).toEqual([expect.objectContaining({ kind: "GATEWAY_PAYMENT", account: "GATEWAY" })]);

    const rihla = bookingPosition(
      booking({
        moneyHolder: "RIHLA",
        depositCollected: 600,
        balanceCollected: 1400,
        depositConfirmedAt: at("2026-11-01"),
        balancePaidAt: at("2026-11-09"),
        payments: [
          { id: "p1", provider: "TABBY", status: "PAID", amount: 600, paidAt: at("2026-11-01"), refundedAt: null },
        ],
      }),
    );
    expect(rihla.heldFils).toBe(200_000);
    expect(rihla.movements.find((m) => m.kind === "COLLECTED_DEPOSIT")).toBeUndefined();
    expect(rihla.movements.find((m) => m.kind === "GATEWAY_PAYMENT")?.account).toBe("TABBY");
  });

  it("a cancelled booking earns nothing, and the money it took is the guest's", () => {
    const pos = bookingPosition(
      booking({
        status: "CANCELLED",
        moneyHolder: "RIHLA",
        depositCollected: 600,
        depositConfirmedAt: at("2026-11-01"),
      }),
    );
    expect(pos.commissionFils).toBe(0);
    expect(pos.guestFundsFils).toBe(60_000);
    expect(pos.ownerNetFils).toBe(0);

    const refunded = bookingPosition(
      booking({ status: "CANCELLED", moneyHolder: "RIHLA", depositCollected: 600, depositConfirmedAt: at("2026-11-01") }),
      [entry({ type: "CUSTOMER_REFUND", amountFils: 60_000, bookingId: "b1" })],
    );
    expect(refunded.guestFundsFils).toBe(0);
  });

  it("never drops a movement whose timestamp is missing", () => {
    const pos = bookingPosition(booking({ moneyHolder: "RIHLA", depositCollected: 600 }));
    expect(pos.movements).toEqual([expect.objectContaining({ kind: "COLLECTED_DEPOSIT", date: "2026-11-10" })]);
  });
});

/* -------------------------------------------------------------------------- */
/* The whole page                                                             */
/* -------------------------------------------------------------------------- */

describe("summarize", () => {
  it("adds up the period's revenue, expenses and profit", () => {
    const s = summarize({
      bookings: [
        booking({ id: "a", checkIn: "2026-11-02", total: 2000, commissionDue: 100 }),
        booking({ id: "b", checkIn: "2026-11-20", total: 3000, commissionDue: 150 }),
        booking({ id: "c", checkIn: "2026-12-05", total: 9000, commissionDue: 450 }),
        // A recorded outside booking is not the platform's business.
        booking({ id: "d", checkIn: "2026-11-05", total: 5000, commissionDue: 0, source: "DIRECT" }),
        booking({ id: "e", checkIn: "2026-11-06", status: "CANCELLED" }),
      ],
      entries: [
        entry({ type: "EXPENSE", category: "ADS", amountFils: 120_000, date: "2026-11-03" }),
        entry({ type: "EXPENSE", category: "SERVER", amountFils: 4725, date: "2026-11-04" }),
        entry({ type: "EXPENSE", category: "SERVER", amountFils: 99_999, date: "2026-10-04" }),
        entry({ type: "OTHER_INCOME", amountFils: 50_000, date: "2026-11-08" }),
        entry({ type: "TAX", amountFils: 1000, date: "2026-11-30" }),
      ],
      period: { from: "2026-11-01", to: "2026-11-30" },
    });

    expect(s.period.bookingsCount).toBe(2);
    expect(s.period.bookingsValueFils).toBe(500_000);
    expect(s.period.commissionFils).toBe(25_000);
    expect(s.period.revenueFils).toBe(75_000);
    expect(s.period.expensesFils).toBe(124_725);
    expect(s.period.netBeforeTaxFils).toBe(75_000 - 124_725);
    expect(s.period.netAfterTaxFils).toBe(75_000 - 124_725 - 1000);
    expect(s.period.expensesByCategory[0]).toEqual({ category: "ADS", group: "MARKETING", fils: 120_000 });
    expect(s.period.expensesByGroup.find((g) => g.group === "TECH")?.fils).toBe(4725);
  });

  /** The operator's own illustration: 50,000 capital, 2,000 profit, 10,000 held for owners, 1,000 not yet collected. */
  it("reproduces the shape of the operator's mock-up", () => {
    const s = summarize({
      bookings: [
        // Held by the platform: owes the owner 10,000 after a 500 commission.
        booking({
          id: "r",
          moneyHolder: "RIHLA",
          total: 10_500,
          commissionDue: 500,
          depositCollected: 10_500,
          depositConfirmedAt: at("2026-11-01"),
        }),
        // Collected by the owner: 1,000 commission not yet remitted.
        booking({ id: "o", ownerId: "o2", ownerName: "Owner Two", total: 20_000, commissionDue: 1000 }),
        // Collected by the owner and remitted.
        booking({ id: "p", ownerId: "o3", ownerName: "Owner Three", total: 70_000, commissionDue: 3500, commissionConfirmedAt: at("2026-11-21") }),
      ],
      entries: [
        entry({ type: "CAPITAL", amountFils: 5_000_000 }),
        entry({ type: "EXPENSE", category: "ADS", amountFils: 300_000 }),
      ],
      period: ALL_TIME,
    });

    expect(s.balances.capitalFils).toBe(5_000_000);
    expect(s.balances.profitToDateFils).toBe(500_000 - 300_000);
    expect(s.balances.ownerPayableFils).toBe(1_000_000);
    expect(s.balances.rihlaReceivableFils).toBe(100_000);
    expect(s.balances.liquidityFils).toBe(5_000_000 + 200_000 + 1_000_000 - 100_000);
    expectBooksBalance(s);
  });

  it("counts a bill paid from the personal account as an expense and as capital, not as cash", () => {
    const s = summarize({
      bookings: [],
      entries: [entry({ type: "EXPENSE", category: "SERVER", amountFils: 4725, account: "PERSONAL" })],
      period: ALL_TIME,
    });
    expect(s.period.expensesFils).toBe(4725);
    expect(s.balances.liquidityFils).toBe(0);
    expect(s.balances.personalContributionFils).toBe(4725);
    expect(s.balances.capitalFils).toBe(4725);
    expectBooksBalance(s);
  });

  it("nets an owner's bookings and lump-sum payments into one balance", () => {
    const s = summarize({
      bookings: [
        booking({ id: "a", moneyHolder: "RIHLA", depositCollected: 2000, depositConfirmedAt: at("2026-11-01") }),
        booking({ id: "b" }),
      ],
      entries: [entry({ type: "OWNER_PAYOUT", amountFils: 50_000, ownerId: "o1", ownerName: "Owner One" })],
      period: ALL_TIME,
    });
    // Owed 190,000 on a, owes 10,000 on b, paid 50,000 on account.
    expect(s.owners).toEqual([{ ownerId: "o1", name: "Owner One", netFils: 130_000 }]);
    expect(s.balances.ownerPayableFils).toBe(130_000);
    expect(s.balances.rihlaReceivableFils).toBe(0);
    expectBooksBalance(s);
  });

  it("moves money between accounts without touching the total", () => {
    const s = summarize({
      bookings: [],
      entries: [
        entry({ type: "CAPITAL", amountFils: 100_000, account: "BANK" }),
        entry({ type: "TRANSFER", amountFils: 30_000, account: "BANK", toAccount: "CASH" }),
      ],
      period: ALL_TIME,
    });
    expect(s.balances.accounts.find((a) => a.account === "BANK")?.fils).toBe(70_000);
    expect(s.balances.accounts.find((a) => a.account === "CASH")?.fils).toBe(30_000);
    expect(s.balances.liquidityFils).toBe(100_000);
    expectBooksBalance(s);
  });

  /** Random books of every shape: the equation has to hold for all of them. */
  it("keeps cash equal to capital + profit + what is owed, on generated books", () => {
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    const pick = <T,>(xs: readonly T[]) => xs[rnd(xs.length)];
    const day = () => `2026-${String(1 + rnd(12)).padStart(2, "0")}-${String(1 + rnd(28)).padStart(2, "0")}`;

    for (let round = 0; round < 200; round++) {
      const bookings: LedgerBooking[] = [];
      for (let i = 0; i < 1 + rnd(6); i++) {
        const total = 500 + rnd(5000);
        const security = rnd(2) ? rnd(800) : 0;
        const damage = security ? rnd(security + 1) : 0;
        const stepped = rnd(4);
        bookings.push(
          booking({
            id: `b${i}`,
            reference: `RQ-${i}`,
            status: pick(["CONFIRMED", "CONFIRMED", "CANCELLED", "NEW"]),
            source: pick(["RIHLA", "RIHLA", "DIRECT"]),
            checkIn: day(),
            total,
            commissionDue: rnd(300),
            moneyHolder: pick(["OWNER", "RIHLA"]),
            ownerId: pick(["o1", "o2", null]),
            depositCollected: stepped >= 1 ? rnd(total) : null,
            securityCollected: stepped >= 1 ? security : null,
            depositConfirmedAt: stepped >= 1 && rnd(3) ? at(day()) : null,
            balanceCollected: stepped >= 2 ? rnd(total) : null,
            balancePaidAt: stepped >= 2 ? at(day()) : null,
            damageDeduction: stepped >= 3 ? damage : null,
            securityReturned: stepped >= 3 ? security - damage : null,
            securityReturnedAt: stepped >= 3 ? at(day()) : null,
            commissionConfirmedAt: rnd(3) === 0 ? at(day()) : null,
            payments: rnd(3)
              ? []
              : [
                  {
                    id: `p${i}`,
                    provider: pick(["TELR", "TABBY", "TAMARA", "MANUAL"]),
                    status: pick(["PAID", "REFUNDED", "FAILED"]),
                    amount: rnd(total),
                    paidAt: rnd(4) ? at(day()) : null,
                    refundedAt: rnd(2) ? at(day()) : null,
                  },
                ],
          }),
        );
      }

      const entries: LedgerEntry[] = [];
      for (let i = 0; i < rnd(12); i++) {
        const type = pick(ENTRY_TYPES);
        const fields = entryFields(type);
        const account = pick(["BANK", "CARD", "CASH", "GATEWAY", "PERSONAL"] as const);
        entries.push(
          entry({
            type,
            date: day(),
            amountFils: 1 + rnd(500_000),
            account,
            toAccount: fields.toAccount ? pick(["BANK", "CASH", "PERSONAL", "TABBY"]) : null,
            direction: entryDirection(type, pick(["IN", "OUT"])),
            bookingId: fields.booking && rnd(2) ? pick(bookings).id : null,
            ownerId: fields.owner ? pick(["o1", "o2", "o3", null]) : null,
            category: fields.category ? pick(EXPENSE_CATEGORIES).id : "",
          }),
        );
      }

      expectBooksBalance(summarize({ bookings, entries, period: ALL_TIME }));
      // A period changes the flows, never the balances.
      const narrowed = summarize({ bookings, entries, period: { from: "2026-03-01", to: "2026-05-31" } });
      expect(narrowed.balances).toEqual(summarize({ bookings, entries, period: ALL_TIME }).balances);
    }
  });
});

describe("movementsInPeriod", () => {
  it("lists manual and automatic movements together, newest first, in the period", () => {
    const list = movementsInPeriod({
      bookings: [booking({ commissionConfirmedAt: at("2026-11-20") })],
      entries: [
        entry({ type: "EXPENSE", date: "2026-11-25" }),
        entry({ type: "EXPENSE", date: "2026-11-05" }),
        entry({ type: "EXPENSE", date: "2026-10-05" }),
      ],
      period: { from: "2026-11-01", to: "2026-11-30" },
    });
    expect(list.map((m) => m.date)).toEqual(["2026-11-25", "2026-11-20", "2026-11-05"]);
    expect(list[1].origin).toBe("AUTO");
  });
});
