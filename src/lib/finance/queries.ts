import { prisma } from "@/lib/prisma";
import type { LedgerBooking, LedgerEntry } from "./ledger";

/**
 * Everything the finance page computes from, read in two queries.
 *
 * ALL bookings and ALL entries, not the period's. The balances on the page are
 * positions as of now, and a payout in November against a booking from August
 * has to find that booking. At this platform's size (hundreds of bookings) one
 * read of the money columns is cheaper and far simpler than reconstructing a
 * balance from a filtered slice. `summarize` does the period filtering.
 *
 * Only the columns the arithmetic needs are selected: guest phone numbers,
 * notes and the rest of the row stay where they are.
 */
export async function loadLedger(): Promise<{ bookings: LedgerBooking[]; entries: LedgerEntry[] }> {
  const [bookingRows, entryRows] = await Promise.all([
    prisma.bookingRequest.findMany({
      select: {
        id: true,
        reference: true,
        status: true,
        source: true,
        checkIn: true,
        total: true,
        commissionDue: true,
        commissionPercent: true,
        moneyHolder: true,
        depositCollected: true,
        balanceCollected: true,
        securityCollected: true,
        securityReturned: true,
        damageDeduction: true,
        depositConfirmedAt: true,
        balancePaidAt: true,
        securityReturnedAt: true,
        commissionSentAt: true,
        commissionConfirmedAt: true,
        customerName: true,
        listing: {
          select: {
            name: true,
            ownerName: true,
            owner: { select: { id: true, fullName: true, businessName: true } },
          },
        },
        payments: {
          select: { id: true, provider: true, status: true, amount: true, paidAt: true, refundedAt: true },
        },
      },
      orderBy: { checkIn: "desc" },
    }),
    prisma.financeEntry.findMany({
      include: {
        booking: { select: { reference: true } },
        owner: { select: { fullName: true, businessName: true } },
        attachment: { select: { id: true, fileName: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const bookings: LedgerBooking[] = bookingRows.map((b) => ({
    id: b.id,
    reference: b.reference,
    status: b.status,
    source: b.source,
    checkIn: b.checkIn,
    total: b.total,
    commissionDue: b.commissionDue,
    commissionPercent: b.commissionPercent,
    moneyHolder: b.moneyHolder,
    depositCollected: b.depositCollected,
    balanceCollected: b.balanceCollected,
    securityCollected: b.securityCollected,
    securityReturned: b.securityReturned,
    damageDeduction: b.damageDeduction,
    depositConfirmedAt: b.depositConfirmedAt,
    balancePaidAt: b.balancePaidAt,
    securityReturnedAt: b.securityReturnedAt,
    commissionSentAt: b.commissionSentAt,
    commissionConfirmedAt: b.commissionConfirmedAt,
    ownerId: b.listing.owner?.id ?? null,
    ownerName: b.listing.owner
      ? b.listing.owner.businessName || b.listing.owner.fullName
      : "",
    listingName: b.listing.name,
    customerName: b.customerName,
    payments: b.payments,
  }));

  const entries: LedgerEntry[] = entryRows.map((e) => ({
    id: e.id,
    date: e.date,
    type: e.type,
    category: e.category,
    direction: e.direction,
    amountFils: e.amountFils,
    account: e.account,
    toAccount: e.toAccount,
    description: e.description,
    reference: e.reference,
    bookingId: e.bookingId,
    bookingReference: e.booking?.reference ?? null,
    ownerId: e.ownerId,
    ownerName: e.owner ? e.owner.businessName || e.owner.fullName : null,
    attachmentId: e.attachment?.id ?? null,
    attachmentName: e.attachment?.fileName ?? null,
    createdByEmail: e.createdByEmail,
  }));

  return { bookings, entries };
}

/** Owners for the entry form's dropdown. */
export async function financeOwnerOptions(): Promise<{ id: string; name: string }[]> {
  const rows = await prisma.ownerProfile.findMany({
    select: { id: true, fullName: true, businessName: true },
    orderBy: { fullName: "asc" },
    take: 500,
  });
  return rows.map((o) => ({ id: o.id, name: o.businessName || o.fullName }));
}
