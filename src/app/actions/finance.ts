"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, AuthorizationError } from "@/lib/auth";
import { auditData } from "@/lib/audit";
import { isISODate } from "@/lib/dates";
import { normalizeDigits } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { SETTINGS_ID } from "@/lib/settings";
import {
  MAX_RECEIPT_BYTES,
  entryDirection,
  entryFields,
  isAccount,
  isEntryType,
  isExpenseCategory,
  isMoneyHolder,
  parseAmountToFils,
} from "@/lib/finance/model";
import type { Dictionary } from "@/lib/i18n";
import type { ActionResult } from "./listings";

/**
 * Writes behind the finance page (/admin/payments). Admin only, every one of
 * them audited: the books are only worth reading if nobody can change a
 * figure without leaving a trace of who did and what it was before.
 */

const PAGE = "/admin/payments";

async function admin(t: Dictionary) {
  try {
    return { ok: true as const, user: await requireAdmin() };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false as const, result: { ok: false, error: t.validation.unauthorized } as ActionResult };
    }
    throw error;
  }
}

function actorOf(user: { id: string; email: string; role: string }) {
  return { id: user.id, email: user.email, role: user.role };
}

/* -------------------------------------------------------------------------- */
/* Receipts                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * What a receipt really is, read from its first bytes rather than its name or
 * the browser's guess — the same rule as photo uploads (see
 * src/lib/storage/sniff.ts). The served Content-Type comes from here, so a
 * file renamed to .pdf cannot be served as something else.
 */
function sniffReceipt(bytes: Uint8Array): string | null {
  const at = (i: number) => bytes[i];
  if (bytes.length >= 5 && at(0) === 0x25 && at(1) === 0x50 && at(2) === 0x44 && at(3) === 0x46 && at(4) === 0x2d) {
    return "application/pdf"; // %PDF-
  }
  if (bytes.length >= 3 && at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    at(0) === 0x52 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x46 &&
    at(8) === 0x57 && at(9) === 0x45 && at(10) === 0x42 && at(11) === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

async function readReceipt(
  file: FormDataEntryValue | null,
  t: Dictionary,
): Promise<{ ok: true; receipt: { fileName: string; mimeType: string; data: Uint8Array<ArrayBuffer> } | null } | { ok: false; error: string }> {
  if (!file || typeof file === "string" || file.size === 0) return { ok: true, receipt: null };
  if (file.size > MAX_RECEIPT_BYTES) return { ok: false, error: t.finance.receiptTooLarge };
  const data = new Uint8Array(await file.arrayBuffer());
  const mimeType = sniffReceipt(data);
  if (!mimeType) return { ok: false, error: t.finance.receiptType };
  // Keep a readable name for the download, without path parts or control characters.
  const fileName =
    (file.name || "receipt")
      .split(/[\\/]/)
      .pop()!
      .replace(/[\u0000-\u001f"]/g, "")
      .slice(0, 120) || "receipt";
  return { ok: true, receipt: { fileName, mimeType, data } };
}

/* -------------------------------------------------------------------------- */
/* Add / edit an entry                                                        */
/* -------------------------------------------------------------------------- */

export async function saveFinanceEntry(formData: FormData): Promise<ActionResult> {
  const { t } = await getI18n();
  const guard = await admin(t);
  if (!guard.ok) return guard.result;
  const user = guard.user;

  const text = (key: string, max = 300) => String(formData.get(key) ?? "").trim().slice(0, max);
  const id = text("id", 40) || null;
  const errors: Record<string, string> = {};

  const type = text("type", 40);
  if (!isEntryType(type)) return { ok: false, error: t.validation.checkFields, fieldErrors: { type: t.finance.typeRequired } };
  const fields = entryFields(type);

  const date = normalizeDigits(text("date", 10));
  if (!isISODate(date)) errors.date = t.finance.dateRequired;

  const amountFils = parseAmountToFils(formData.get("amount"));
  if (amountFils === null) errors.amount = t.finance.amountInvalid;

  const account = text("account", 20);
  if (!isAccount(account)) errors.account = t.finance.accountRequired;

  // The personal account is where the operator pays a platform bill from their
  // own pocket. Money coming IN to it is not platform money arriving anywhere.
  const direction = entryDirection(type, text("direction", 4));
  if (account === "PERSONAL" && direction === "IN") errors.account = t.finance.personalNotIn;

  let toAccount: string | null = null;
  if (fields.toAccount) {
    toAccount = text("toAccount", 20);
    if (!isAccount(toAccount)) errors.toAccount = t.finance.accountRequired;
    else if (toAccount === account) errors.toAccount = t.finance.sameAccount;
  }

  let category = "";
  if (fields.category) {
    category = text("category", 40);
    if (!isExpenseCategory(category)) errors.category = t.finance.categoryRequired;
  }

  // A booking is named by its reference (RQ-2421), which is what the operator
  // sees on every screen. Matched case-insensitively, in Latin digits.
  let bookingId: string | null = null;
  let bookingOwnerId: string | null = null;
  const bookingRef = normalizeDigits(text("bookingRef", 40)).toUpperCase();
  if (fields.booking && bookingRef) {
    const booking = await prisma.bookingRequest.findUnique({
      where: { reference: bookingRef },
      select: { id: true, listing: { select: { ownerId: true } } },
    });
    if (!booking) errors.bookingRef = t.finance.bookingNotFound;
    else {
      bookingId = booking.id;
      bookingOwnerId = booking.listing.ownerId;
    }
  }

  let ownerId: string | null = null;
  if (fields.owner) {
    ownerId = text("ownerId", 40) || bookingOwnerId;
    if (ownerId) {
      const exists = await prisma.ownerProfile.findUnique({ where: { id: ownerId }, select: { id: true } });
      if (!exists) errors.ownerId = t.finance.ownerRequired;
    }
    // A payout or collection nobody can be credited with would sit in the
    // books as owed to no one.
    if (!ownerId && !bookingId) errors.ownerId = t.finance.ownerRequired;
  }

  const receipt = await readReceipt(formData.get("receipt"), t);
  if (!receipt.ok) errors.receipt = receipt.error;

  if (Object.keys(errors).length > 0 || amountFils === null || !receipt.ok) {
    return { ok: false, error: t.validation.checkFields, fieldErrors: errors };
  }

  const data = {
    date,
    type,
    category,
    direction,
    amountFils,
    account,
    toAccount,
    description: text("description", 300),
    reference: text("reference", 120),
    bookingId,
    ownerId,
  };

  const removeReceipt = formData.get("removeReceipt") === "1";

  if (id) {
    const before = await prisma.financeEntry.findUnique({ where: { id } });
    if (!before) return { ok: false, error: t.finance.entryNotFound };

    await prisma.$transaction([
      prisma.financeEntry.update({ where: { id }, data }),
      ...(receipt.receipt || removeReceipt
        ? [prisma.financeAttachment.deleteMany({ where: { entryId: id } })]
        : []),
      ...(receipt.receipt
        ? [prisma.financeAttachment.create({ data: { entryId: id, ...receipt.receipt, size: receipt.receipt.data.length } })]
        : []),
      prisma.auditLog.create({
        data: auditData({
          actor: actorOf(user),
          action: "FINANCE_ENTRY_UPDATED",
          entityType: "FinanceEntry",
          entityId: id,
          summary: `${type} — ${amountFils / 100} AED`,
          metadata: {
            before: {
              date: before.date,
              type: before.type,
              category: before.category,
              amountFils: before.amountFils,
              account: before.account,
              toAccount: before.toAccount,
              direction: before.direction,
              bookingId: before.bookingId,
              ownerId: before.ownerId,
            },
            after: { ...data },
            receipt: receipt.receipt ? "replaced" : removeReceipt ? "removed" : "kept",
          },
        }),
      }),
    ]);
  } else {
    await prisma.$transaction(async (tx) => {
      const created = await tx.financeEntry.create({
        data: { ...data, createdByEmail: user.email },
        select: { id: true },
      });
      if (receipt.receipt) {
        await tx.financeAttachment.create({
          data: { entryId: created.id, ...receipt.receipt, size: receipt.receipt.data.length },
        });
      }
      await tx.auditLog.create({
        data: auditData({
          actor: actorOf(user),
          action: "FINANCE_ENTRY_CREATED",
          entityType: "FinanceEntry",
          entityId: created.id,
          summary: `${type} — ${amountFils / 100} AED`,
          metadata: { ...data, receipt: Boolean(receipt.receipt) },
        }),
      });
    });
  }

  revalidatePath(PAGE);
  return { ok: true, message: t.finance.entrySaved };
}

export async function deleteFinanceEntry(id: string): Promise<ActionResult> {
  const { t } = await getI18n();
  const guard = await admin(t);
  if (!guard.ok) return guard.result;

  const before = await prisma.financeEntry.findUnique({ where: { id: String(id) } });
  if (!before) return { ok: false, error: t.finance.entryNotFound };

  await prisma.$transaction([
    prisma.financeEntry.delete({ where: { id: before.id } }),
    prisma.auditLog.create({
      data: auditData({
        actor: actorOf(guard.user),
        action: "FINANCE_ENTRY_DELETED",
        entityType: "FinanceEntry",
        entityId: before.id,
        summary: `${before.type} — ${before.amountFils / 100} AED — ${before.date}`,
        // The whole row, so a deleted entry can be put back by hand.
        metadata: { ...before, createdAt: before.createdAt.toISOString(), updatedAt: before.updatedAt.toISOString() },
      }),
    }),
  ]);

  revalidatePath(PAGE);
  return { ok: true, message: t.finance.entryDeleted };
}

/* -------------------------------------------------------------------------- */
/* Bookings: who holds the money, and the commission                          */
/* -------------------------------------------------------------------------- */

/**
 * Change who holds one booking's money — until step 1 records some of it.
 *
 * After that the amounts on the booking belong to whoever really took them, and
 * the ledger reads them by the holder: switching would book an owner's cash as
 * the platform's, or make the platform's disappear. `depositConfirmedAt` outlives
 * a cancellation, as the recorded amounts do, so a booking sent back to the queue
 * stays locked too.
 */
export async function setBookingMoneyHolder(bookingId: string, holder: string): Promise<ActionResult> {
  const { t } = await getI18n();
  const guard = await admin(t);
  if (!guard.ok) return guard.result;
  if (!isMoneyHolder(holder)) return { ok: false, error: t.validation.checkFields };

  const booking = await prisma.bookingRequest.findUnique({
    where: { id: String(bookingId) },
    select: {
      id: true,
      reference: true,
      moneyHolder: true,
      status: true,
      depositConfirmedAt: true,
    },
  });
  if (!booking) return { ok: false, error: t.validation.requestNotFound };
  if (booking.moneyHolder === holder) return { ok: true };
  if (booking.status === "CONFIRMED" || booking.depositConfirmedAt) {
    return { ok: false, error: t.finance.holderLocked };
  }

  await prisma.$transaction([
    prisma.bookingRequest.update({ where: { id: booking.id }, data: { moneyHolder: holder } }),
    prisma.auditLog.create({
      data: auditData({
        actor: actorOf(guard.user),
        action: "BOOKING_MONEY_HOLDER_CHANGED",
        entityType: "BookingRequest",
        entityId: booking.id,
        summary: `${booking.reference} — ${booking.moneyHolder} → ${holder}`,
        metadata: { from: booking.moneyHolder, to: holder },
      }),
    }),
  ]);

  revalidatePath(PAGE);
  // The steps on both cards read the holder.
  revalidatePath("/admin/requests");
  revalidatePath("/owner/bookings");
  return { ok: true, message: t.finance.holderSaved };
}

/**
 * Correct one booking's commission by hand — a discount agreed with an owner,
 * or a rate that should not have applied. Written onto the booking itself, so
 * the owner's step 6 asks for the corrected figure too, and audited with the
 * old value.
 */
export async function setBookingCommission(bookingId: string, rawAmount: string): Promise<ActionResult> {
  const { t } = await getI18n();
  const guard = await admin(t);
  if (!guard.ok) return guard.result;

  const amount = Number(normalizeDigits(String(rawAmount ?? "")).replace(/[٬,\s]/g, ""));
  const booking = await prisma.bookingRequest.findUnique({
    where: { id: String(bookingId) },
    select: { id: true, reference: true, total: true, commissionDue: true, commissionConfirmedAt: true },
  });
  if (!booking) return { ok: false, error: t.validation.requestNotFound };
  if (!Number.isInteger(amount) || amount < 0 || amount > booking.total) {
    return { ok: false, error: t.finance.commissionInvalid };
  }
  // Once the operator has confirmed the money arrived, the figure is a record
  // of a transfer that happened. Changing it would rewrite that transfer.
  if (booking.commissionConfirmedAt) return { ok: false, error: t.finance.commissionLocked };
  if (amount === booking.commissionDue) return { ok: true };

  await prisma.$transaction([
    prisma.bookingRequest.update({ where: { id: booking.id }, data: { commissionDue: amount } }),
    prisma.auditLog.create({
      data: auditData({
        actor: actorOf(guard.user),
        action: "BOOKING_COMMISSION_EDITED",
        entityType: "BookingRequest",
        entityId: booking.id,
        summary: `${booking.reference} — ${booking.commissionDue} → ${amount} AED`,
        metadata: { from: booking.commissionDue, to: amount },
      }),
    }),
  ]);

  revalidatePath(PAGE);
  revalidatePath("/admin/requests");
  revalidatePath("/owner/bookings");
  return { ok: true, message: t.finance.commissionSaved };
}

/** Who collects the money on bookings made from now on. */
export async function saveMoneyHolderDefault(holder: string): Promise<ActionResult> {
  const { t } = await getI18n();
  const guard = await admin(t);
  if (!guard.ok) return guard.result;
  if (!isMoneyHolder(holder)) return { ok: false, error: t.validation.checkFields };

  const before = await prisma.siteSettings.findUnique({
    where: { id: SETTINGS_ID },
    select: { bookingMoneyHolder: true },
  });

  await prisma.$transaction([
    prisma.siteSettings.upsert({
      where: { id: SETTINGS_ID },
      update: { bookingMoneyHolder: holder },
      create: { id: SETTINGS_ID, bookingMoneyHolder: holder },
    }),
    prisma.auditLog.create({
      data: auditData({
        actor: actorOf(guard.user),
        action: "FINANCE_DEFAULT_HOLDER_CHANGED",
        entityType: "SiteSettings",
        entityId: String(SETTINGS_ID),
        summary: `${before?.bookingMoneyHolder ?? "OWNER"} → ${holder}`,
        metadata: { from: before?.bookingMoneyHolder ?? "OWNER", to: holder },
      }),
    }),
  ]);

  revalidatePath(PAGE);
  return { ok: true, message: t.finance.holderSaved };
}
