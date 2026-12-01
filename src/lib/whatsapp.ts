import { arFullDate, type ISODate } from "./dates";
import { arNum, whatsappDigits } from "./format";
import { formatPhoneDisplay, isValidPhone, normalizePhone } from "./phone";
import { getDictionary } from "./i18n";
import { DEFAULT_LOCALE, type Locale } from "./i18n/config";

/**
 * WhatsApp deep links.
 *
 * `?text=<urlencoded message>` opens the native app (or WhatsApp Web on
 * desktop) with the message pre-typed but NOT sent — the guest still presses
 * send, which is what keeps this compliant and spam-free.
 *
 * Message text comes from the dictionary, so a guest browsing in English sends
 * the owner an English message and an Arabic browser sends Arabic.
 *
 * ─── Why api.whatsapp.com and not wa.me ─────────────────────────────────────
 * `wa.me` is WhatsApp's own shortener, and it does not redirect losslessly: it
 * re-encodes `text` and replaces every **non-BMP** character — every emoji —
 * with U+FFFD, the replacement character. Arabic is BMP and survives, so the
 * damage is invisible in a quick look at an Arabic message and shows up as a
 * single `<?>` box where the 👋 was.
 *
 * Measured against WhatsApp directly, with nothing of ours in the path:
 *
 *   GET https://wa.me/971500000000?text=%F0%9F%91%8B%20test
 *   → location: https://api.whatsapp.com/send/?...&text=%EF%BF%BD+test
 *
 * The same text sent straight to `api.whatsapp.com/send` answers 200 with no
 * redirect at all, so there is nothing in between to re-encode it. That is the
 * endpoint WhatsApp documents for Click to Chat; `wa.me` is only an alias for
 * it, and the alias is the lossy part. This module therefore builds the real
 * endpoint and skips the hop.
 *
 * Worth being precise about, because the obvious diagnosis is wrong: the
 * corruption is NOT in this repo, the dictionary, `encodeURIComponent`, or the
 * Docker build. Every one of those was checked — the source holds the emoji as
 * valid UTF-8 (`f0 9f 91 8b`), the built bundle holds it as an escaped
 * surrogate pair, and the server serves `%F0%9F%91%8B` on the wire. Don't go
 * looking for a charset bug here; there isn't one.
 */

/* -------------------------------------------------------------------------- */
/* Number normalisation                                                       */
/* -------------------------------------------------------------------------- */

/**
 * A WhatsApp number is a phone number, so all three of these are now the
 * canonical helpers in src/lib/phone.ts under their original names.
 *
 * They were duplicated here first, which is how `OwnerProfile.whatsapp` came to
 * be stored normalised while `OwnerProfile.phone` was stored exactly as typed —
 * the same value in two shapes in two adjacent columns. One implementation
 * means the number an owner signs in with, the number on their listings and the
 * number in the admin table cannot drift apart.
 *
 * Kept as aliases rather than renamed at the call sites: these names read
 * correctly where a WhatsApp link is specifically what is being built, and a
 * tree-wide rename would be churn with no behavioural payoff.
 */
export const normalizeWhatsapp = normalizePhone;
export const isValidWhatsapp = isValidPhone;
export const formatWhatsappDisplay = formatPhoneDisplay;

/* -------------------------------------------------------------------------- */
/* Resolving which number a listing uses                                      */
/* -------------------------------------------------------------------------- */

/** The shape `resolveListingWhatsapp` needs — a listing plus its owner, if any. */
export type ListingContact = {
  ownerWhatsapp?: string | null;
  ownerName?: string | null;
  owner?: { whatsapp: string; fullName: string; businessName?: string | null } | null;
};

export type ResolvedContact = {
  /** Digits ready for a wa.me link, or "" when this listing has no number. */
  digits: string;
  /** Pretty form, for display beside a "call" affordance. */
  display: string;
  /** Who the guest will be messaging. */
  name: string;
};

/**
 * Which WhatsApp number a listing's contact buttons open.
 *
 * Precedence, and the reasoning for it:
 *
 *  1. **The listing's own `ownerWhatsapp`, when an admin has typed one.** This
 *     is a deliberate per-listing booking number, and it wins even over a
 *     registered owner. The operator asked for exactly this: keep a rest house
 *     linked to its owner (so it stays in that owner's dashboard) while its
 *     booking requests go to another number, such as the platform's own.
 *     Before this, the only way to reroute one was to unlink the owner, which
 *     took the rest house out of the owner's dashboard. Only the admin editor
 *     writes this column (see `listingColumns` in src/app/actions/listings.ts),
 *     so an owner cannot use it to reroute somebody else.
 *
 *  2. **The owner's number, through the relation**, when the field is empty.
 *     That is the normal case for an owned listing. It is read live rather
 *     than copied onto the listing, so an owner who changes their number in
 *     their profile changes every one of their listings at once.
 *
 *  3. The site-wide number — and **only** for a listing with no owner. An owned
 *     listing must never fall back to the platform's number: that would route a
 *     guest asking about someone's rest house to the platform operator, which is
 *     exactly the dependency requirement 4 exists to remove. An owned listing
 *     whose owner somehow has no usable number resolves to "" and its WhatsApp
 *     buttons are hidden rather than pointed somewhere wrong. (An admin who
 *     wants such a listing to reach the platform says so with step 1.)
 */
export function resolveListingWhatsapp(
  listing: ListingContact,
  siteWhatsapp: string | null | undefined,
  fallbackOwnerLabel = "المالك",
): ResolvedContact {
  const own = normalizeWhatsapp(listing.ownerWhatsapp);

  if (listing.owner) {
    const ownerLabel = listing.owner.businessName || listing.owner.fullName;
    if (own) {
      return {
        digits: own,
        display: formatWhatsappDisplay(listing.ownerWhatsapp),
        // The rest house still belongs to its owner, so the guest still sees
        // the owner's name — unless the admin typed a contact name of their
        // own. «المالك» is that field's default, not a choice, so it does not
        // count as one.
        name: customOwnerName(listing.ownerName) || ownerLabel,
      };
    }
    return {
      digits: normalizeWhatsapp(listing.owner.whatsapp),
      display: formatWhatsappDisplay(listing.owner.whatsapp),
      name: ownerLabel,
    };
  }

  if (own) {
    return {
      digits: own,
      display: formatWhatsappDisplay(listing.ownerWhatsapp),
      name: listing.ownerName || fallbackOwnerLabel,
    };
  }

  return {
    digits: normalizeWhatsapp(siteWhatsapp),
    display: formatWhatsappDisplay(siteWhatsapp),
    name: listing.ownerName || fallbackOwnerLabel,
  };
}

/** The contact name an admin actually typed, or "" for blank or the «المالك» default. */
function customOwnerName(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  return trimmed === "المالك" ? "" : trimmed;
}

/* -------------------------------------------------------------------------- */
/* Links                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * The one place a WhatsApp URL is built.
 *
 * Returns "" when the number is unusable, so a caller can hide the button
 * rather than render a link with no number in it that opens nothing.
 *
 * `encodeURIComponent` is correct for the message and always was — it emits
 * proper UTF-8 percent-encoding for astral characters (`👋` → `%F0%9F%91%8B`).
 * See the note at the top of this file for what was eating them, and why the
 * host in this template is the fix.
 */
export const WHATSAPP_ENDPOINT = "https://api.whatsapp.com/send";

export function whatsappLink(number: string | null | undefined, message?: string): string {
  const digits = whatsappDigits(String(number ?? ""));
  if (!digits) return "";
  const base = `${WHATSAPP_ENDPOINT}?phone=${digits}`;
  return message ? `${base}&text=${encodeURIComponent(message)}` : base;
}

/* -------------------------------------------------------------------------- */
/* Messages                                                                   */
/* -------------------------------------------------------------------------- */

/*
 * ─── The house style, as the operator wrote it ──────────────────────────────
 * Every message opens with «مرحبا الساع» — the dictionary's `greeting` — and
 * ends on one line naming the platform and its address, «رحلة؛ tryrihla.com».
 * The operator set both for every message that leaves the site, so each lives
 * in one place: the greeting in the dictionary, the last line in `signature`.
 */

/**
 * The line every message ends on: «رحلة؛ tryrihla.com».
 *
 * The address is the host of the site's own origin rather than a literal, so a
 * second deployment of this code signs with its own domain instead of sending
 * its guests to this one. Without a usable origin the line is just the name,
 * which is what every message ended on before.
 */
function signature(siteName: string, siteUrl: string, locale: Locale): string {
  return getDictionary(locale).whatsapp.signature(siteName, siteHost(siteUrl));
}

/** "tryrihla.com" from "https://www.tryrihla.com/anything", or "". */
function siteHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export type BookingMessageInput = {
  siteName: string;
  /** The site's origin, for the signature line. */
  siteUrl: string;
  reference: string;
  listingName: string;
  listingArea?: string | null;
  listingUrl?: string;
  checkIn: ISODate;
  checkOut: ISODate;
  nights: number;
  /** A day booking (حجز بدون مبيت) — one day, no nights. */
  dayUse?: boolean;
  /** The hour the day guest must leave by, if the owner set one. */
  dayUseCheckOutTime?: string | null;
  guests: number;
  customerName: string;
  customerPhone: string;
  total: number;
  depositDue?: number;
  depositPercent?: number;
  /** Refundable security deposit, from the booking's own snapshot. */
  securityDeposit?: number;
  notes?: string | null;
  locale?: Locale;
};

/**
 * The prefilled booking-request message.
 *
 * Written as explicit lines rather than a paragraph because WhatsApp preserves
 * newlines: the owner can read dates and guest count at a glance on a phone.
 *
 * In Arabic, `‏` (RIGHT-TO-LEFT MARK) prefixes every line so a line beginning
 * with a Latin or numeric token — "+971 50…", "RQ-2420" — isn't visually
 * reordered inside an otherwise RTL paragraph. English needs no such mark, and
 * adding one there would be a stray invisible character in every message.
 */
export function bookingRequestMessage(input: BookingMessageInput): string {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = getDictionary(locale).whatsapp;
  const mark = locale === "ar" ? "‏" : "";
  const n = (v: number) => arNum(v, locale);

  const area = input.listingArea ? ` — ${input.listingArea}` : "";

  // A day booking says so in its own words. The owner reads this message on a
  // phone and acts on it — telling them "check-out: 28 July, nights: 0" for a
  // guest arriving and leaving that morning is how somebody's whole day gets
  // held for a stay that was never requested.
  const stayLines = input.dayUse
    ? [
        `${mark}${t.dayUseDate(arFullDate(input.checkIn, locale))}`,
        `${mark}${t.dayUseNoOvernight}`,
        ...(input.dayUseCheckOutTime
          ? [`${mark}${t.dayUseLeaveBy(input.dayUseCheckOutTime)}`]
          : []),
      ]
    : [
        `${mark}${t.checkIn(arFullDate(input.checkIn, locale))}`,
        `${mark}${t.checkOut(arFullDate(input.checkOut, locale))}`,
        `${mark}${t.nights(n(input.nights))}`,
      ];

  const lines: string[] = [
    `${mark}${t.greeting}`,
    `${mark}${t.bookingIntro(input.listingName)}${area}`,
    "",
    `${mark}${t.reference(input.reference)}`,
    ...stayLines,
    `${mark}${t.guests(n(input.guests))}`,
    `${mark}${t.total(n(input.total))}`,
  ];

  // The deposit line is omitted entirely when none is due, rather than sent as
  // "0%" — a guest reading "deposit 0%" wonders whether something is broken.
  if (input.depositDue && input.depositDue > 0) {
    lines.push(`${mark}${t.deposit(n(input.depositPercent ?? 0), n(input.depositDue))}`);
  }

  // Same rule for the refundable security deposit: it goes in the message when
  // there is one, so the owner and the guest are working from the same figure
  // when they settle up, and is absent entirely when there isn't.
  if (input.securityDeposit && input.securityDeposit > 0) {
    lines.push(`${mark}${t.securityDeposit(n(input.securityDeposit))}`);
  }

  lines.push(
    "",
    `${mark}${t.name(input.customerName)}`,
    `${mark}${t.phone(input.customerPhone)}`,
  );

  if (input.notes && input.notes.trim()) {
    lines.push("", `${mark}${t.notes(input.notes.trim())}`);
  }

  if (input.listingUrl) {
    lines.push("", `${mark}🔗 ${input.listingUrl}`);
  }

  lines.push(
    "",
    `${mark}${t.sentVia}`,
    `${mark}${signature(input.siteName, input.siteUrl, locale)}`,
  );

  return lines.join("\n");
}

/** Shorter message for the "ask us anything" CTA on the home page. */
export function generalEnquiryMessage(
  siteName: string,
  siteUrl: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const t = getDictionary(locale).whatsapp;
  const mark = locale === "ar" ? "‏" : "";
  return [
    `${mark}${t.greeting}`,
    `${mark}${t.enquiryIntro}`,
    `${mark}${t.enquiryDate}`,
    `${mark}${t.enquiryGuests}`,
    `${mark}${t.enquiryBudget}`,
    "",
    `${mark}${signature(siteName, siteUrl, locale)}`,
  ].join("\n");
}

/**
 * Owner-side message: replying to a specific request from the dashboard.
 *
 * Names the day the stay starts, because a guest with two requests open — or
 * an owner answering a dozen — needs more than a reference number to know
 * which one this is about.
 */
export function ownerReplyMessage(input: {
  siteName: string;
  siteUrl: string;
  customerName: string;
  reference: string;
  listingName: string;
  checkIn: ISODate;
  locale?: Locale;
}): string {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = getDictionary(locale).whatsapp;
  const mark = locale === "ar" ? "‏" : "";
  const date = arFullDate(input.checkIn, locale);
  return [
    `${mark}${t.ownerReplyGreeting(input.customerName)}`,
    `${mark}${t.ownerReplyIntro(input.reference, input.listingName, date)}`,
    "",
    `${mark}${signature(input.siteName, input.siteUrl, locale)}`,
  ].join("\n");
}

/**
 * Sending a guest their payment link from the booking workflow.
 *
 * `url` is the link itself, already absolute, and doubles as the origin for
 * the signature: this is built in the browser, which cannot read the server's
 * site URL.
 */
export function paymentLinkMessage(input: {
  siteName: string;
  reference: string;
  listingName: string;
  url: string;
  locale?: Locale;
}): string {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = getDictionary(locale).whatsapp;
  const mark = locale === "ar" ? "‏" : "";
  return [
    `${mark}${t.greeting}`,
    `${mark}${t.paymentLinkIntro(input.reference, input.listingName)}`,
    input.url,
    "",
    `${mark}${signature(input.siteName, input.url, locale)}`,
  ].join("\n");
}

/** Asking a guest for a review after their stay. `url` as above. */
export function reviewInviteMessage(input: {
  siteName: string;
  listingName: string;
  url: string;
  locale?: Locale;
}): string {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = getDictionary(locale).whatsapp;
  const mark = locale === "ar" ? "‏" : "";
  return [
    `${mark}${t.greeting}`,
    `${mark}${t.reviewInviteIntro(input.listingName)}`,
    input.url,
    "",
    `${mark}${signature(input.siteName, input.url, locale)}`,
  ].join("\n");
}
