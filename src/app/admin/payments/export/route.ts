import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { buildXlsxBook, date, head, num, text, type Row, type Sheet } from "@/lib/xlsx";
import { workbookResponse } from "@/lib/analytics-export";
import { loadLedger } from "@/lib/finance/queries";
import {
  bookingPosition,
  linkedEntriesByBooking,
  movementsInPeriod,
  summarize,
  within,
} from "@/lib/finance/ledger";
import { resolveFinancePeriod } from "@/lib/finance/period";
import { isEntryType } from "@/lib/finance/model";

/**
 * The finance page as an Excel workbook, for the accountant.
 *
 * Exactly the period on screen (the same query string goes through the same
 * `resolveFinancePeriod`), in four sheets: the summary, every movement, the
 * period's bookings, and the balance with each owner. Amounts are real numbers
 * in dirhams with their fils, so the accountant can sum and pivot them.
 */
export async function GET(request: Request) {
  const admin = await requireAdmin().catch(() => null);
  if (!admin) return new Response("Unauthorized", { status: 401 });

  const { t, locale } = await getI18n();
  const f = t.finance;
  const rtl = locale === "ar";
  const resolved = resolveFinancePeriod(new URL(request.url).searchParams);
  const { bookings, entries } = await loadLedger();
  const s = summarize({ bookings, entries, period: resolved.period, noOwnerLabel: f.noOwner });
  const aed = (fils: number) => num(fils / 100);

  const periodLabel =
    resolved.period.from && resolved.period.to ? `${resolved.period.from} → ${resolved.period.to}` : f.periodAll;

  /* ---- summary ----------------------------------------------------------- */
  const p = s.period;
  const b = s.balances;
  const summary: Row[] = [
    [head(f.title)],
    [text(f.exportPeriod), text(periodLabel)],
    [],
    [head(f.colItem), head(f.colValue)],
    [text(f.tileBookings), aed(p.bookingsValueFils)],
    [text(f.pnlCommission), aed(p.commissionFils)],
    [text(f.pnlOtherIncome), aed(p.otherIncomeFils)],
    [text(f.pnlRevenue), aed(p.revenueFils)],
    [text(f.pnlExpenses), aed(p.expensesFils)],
    [text(f.pnlNetBeforeTax), aed(p.netBeforeTaxFils)],
    [text(f.pnlTax), aed(p.taxFils)],
    [text(f.pnlNetAfterTax), aed(p.netAfterTaxFils)],
    [text(f.pnlWithdrawals), aed(p.withdrawalsFils)],
    [],
    [head(f.expensesTitle)],
    ...p.expensesByCategory.map((c): Row => [text(f.categories[c.category] ?? c.category), aed(c.fils)]),
    [],
    [head(`${f.nowBadge}`)],
    [text(f.tileCapital), aed(b.capitalFils)],
    [text(f.tileOwnerPayable), aed(b.ownerPayableFils)],
    [text(f.tileReceivable), aed(b.rihlaReceivableFils)],
    [text(f.guestFunds), aed(b.guestFundsFils)],
    [text(f.rihlaOwn), aed(b.rihlaOwnFils)],
    [text(f.tileLiquidity), aed(b.liquidityFils)],
    ...b.accounts.map((a): Row => [text(f.accounts[a.account]), aed(a.fils)]),
  ];

  /* ---- movements --------------------------------------------------------- */
  const movements: Row[] = [
    [
      head(f.colDate),
      head(f.colOrigin),
      head(f.colType),
      head(f.colCategory),
      head(f.colAccount),
      head(f.colToAccount),
      head(f.colIn),
      head(f.colOut),
      head(f.colDescription),
      head(f.colReference),
      head(f.colBooking),
      head(f.colOwner),
    ],
  ];
  for (const m of movementsInPeriod({ bookings, entries, period: resolved.period })) {
    if (m.origin === "AUTO") {
      const a = m.auto;
      movements.push([
        date(a.date),
        text(f.originAuto),
        text(f.auto[a.kind]),
        null,
        text(f.accounts[a.account]),
        null,
        a.direction === "IN" ? aed(a.amountFils) : null,
        a.direction === "OUT" ? aed(a.amountFils) : null,
        null,
        null,
        text(a.bookingReference),
        null,
      ]);
    } else {
      const e = m.entry;
      movements.push([
        date(e.date),
        text(f.originManual),
        text(isEntryType(e.type) ? f.types[e.type] : e.type),
        e.category ? text(f.categories[e.category] ?? e.category) : null,
        text(f.accounts[e.account] ?? e.account),
        e.toAccount ? text(f.accounts[e.toAccount] ?? e.toAccount) : null,
        // A transfer is neither in nor out of the books as a whole; it shows
        // as leaving its source, with the destination beside it.
        e.direction === "IN" ? aed(e.amountFils) : null,
        e.direction !== "IN" ? aed(e.amountFils) : null,
        e.description ? text(e.description) : null,
        e.reference ? text(e.reference) : null,
        e.bookingReference ? text(e.bookingReference) : null,
        e.ownerName ? text(e.ownerName) : null,
      ]);
    }
  }

  /* ---- bookings ---------------------------------------------------------- */
  const linked = linkedEntriesByBooking(entries);
  const bookingRows: Row[] = [
    [
      head(f.colBooking),
      head(f.colListing),
      head(f.colOwner),
      head(f.colGuest),
      head(f.colCheckIn),
      head(f.colTotal),
      head(f.colCommission),
      head(f.colHolder),
      head(f.colHeld),
      head(f.colOwnerNet),
    ],
  ];
  for (const bk of bookings) {
    if (bk.status !== "CONFIRMED" || bk.source !== "RIHLA" || !within(bk.checkIn, resolved.period)) continue;
    const pos = bookingPosition(bk, linked.get(bk.id) ?? []);
    bookingRows.push([
      text(bk.reference),
      text(bk.listingName),
      text(bk.ownerName || f.noOwner),
      text(bk.customerName),
      date(bk.checkIn),
      num(bk.total),
      aed(pos.commissionFils),
      text(f.holders[pos.holder]),
      aed(pos.heldFils),
      aed(pos.ownerNetFils),
    ]);
  }

  /* ---- owners ------------------------------------------------------------ */
  const ownerRows: Row[] = [
    [head(f.colOwner), head(f.colNet)],
    ...s.owners.map((o): Row => [text(o.name), aed(o.netFils)]),
  ];

  const sheets: Sheet[] = [
    { name: f.sheetSummary, rows: summary, widths: [34, 18], rightToLeft: rtl },
    { name: f.sheetMovements, rows: movements, widths: [12, 10, 26, 26, 20, 20, 12, 12, 32, 16, 12, 22], rightToLeft: rtl },
    { name: f.sheetBookings, rows: bookingRows, widths: [12, 26, 22, 20, 12, 14, 12, 12, 14, 16], rightToLeft: rtl },
    { name: f.sheetOwners, rows: ownerRows, widths: [30, 16], rightToLeft: rtl },
  ];

  const stamp = resolved.period.from ? `${resolved.period.from}-${resolved.period.to}` : "all";
  return workbookResponse(buildXlsxBook(sheets), `rihla-finance-${stamp}.xlsx`);
}
