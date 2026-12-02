import { DEFAULT_LOCALE, type Locale } from "./i18n/config";

/**
 * Domain vocabulary — amenities, cities, categories and status values.
 *
 * These are the single source of truth for anything stored as an *id* in the
 * database (`Listing.amenities`, `Listing.categories`, `Listing.city`,
 * `BookingRequest.status`, `OwnerProfile.status`, …). Ids are stable ASCII; only
 * the labels here are user-facing, so re-wording a label — in either language —
 * never invalidates stored data.
 *
 * Each entry carries both an `ar` and an `en` label, resolved through
 * `label(entry, locale)`. Every lookup helper takes an optional trailing
 * `locale` that defaults to Arabic, so pre-existing call sites keep their exact
 * previous behaviour.
 *
 * `icon` is a Material Symbols Rounded ligature name, matching the design.
 */

/* --------------------------------------------------------------------------
 * The stand-in photograph.
 *
 * Used wherever a real photo is missing: a listing whose owner has not uploaded
 * one yet, and the home page banner when no hero image has been set in
 * /admin/settings. A desert-and-skyline shot rather than a grey placeholder
 * box — a brand-new listing on the grid should look like a rest house, not like
 * a broken card, because the empty state is what an owner sees the minute after
 * they publish.
 *
 * A file in /public, deliberately, not a database row: it must render on a
 * fresh install with an empty `ListingImage` table, and it must never be
 * something an admin can accidentally delete from the gallery editor. It is
 * resolved at render time only — nothing ever writes this path into the
 * database, so the day an owner uploads a real photo it simply disappears with
 * no orphan row left behind.
 *
 * Kept at 1920px wide (~110 KB). The source was 7595px/4.9 MB, which the image
 * optimiser would have had to decode and re-encode for every card size on a
 * cold cache — on the single-core VPS this runs on, that is seconds of CPU for
 * a picture nobody chose.
 * -------------------------------------------------------------------------- */
export const DEFAULT_PHOTO_URL = "/default-photo.webp";

/** Anything with a label in both languages. */
export type Localized = { ar: string; en: string };

/** Pick the label for a locale. Falls back to Arabic if English is blank. */
export function label(entry: Localized, locale: Locale = DEFAULT_LOCALE): string {
  return locale === "en" ? entry.en || entry.ar : entry.ar;
}

export type Amenity = { id: string; ar: string; en: string; icon: string };

/** Order matters: this is the order chips render in filters and the editor. */
export const AMENITIES: readonly Amenity[] = [
  { id: "pool", ar: "مسبح خاص", en: "Private pool", icon: "pool" },
  { id: "wifi", ar: "إنترنت لاسلكي", en: "Wi-Fi", icon: "wifi" },
  { id: "ac", ar: "تكييف مركزي", en: "Central A/C", icon: "ac_unit" },
  { id: "park", ar: "مواقف واسعة", en: "Ample parking", icon: "local_parking" },
  { id: "bbq", ar: "ركن الشواء", en: "Barbecue area", icon: "outdoor_grill" },
  { id: "kitchen", ar: "مطبخ مجهّز", en: "Equipped kitchen", icon: "kitchen" },
  { id: "majlis", ar: "مجلس عربي", en: "Arabic majlis", icon: "weekend" },
  { id: "pitch", ar: "ملعب كرة", en: "Football pitch", icon: "sports_soccer" },
  { id: "kids", ar: "ألعاب أطفال", en: "Children's play area", icon: "toys" },
  { id: "wc", ar: "دورات مياه", en: "Washrooms", icon: "wc" },
  { id: "tent", ar: "خيمة شتوية", en: "Winter tent", icon: "cabin" },
  { id: "sound", ar: "نظام صوتي", en: "Sound system", icon: "speaker" },
  { id: "screen", ar: "شاشة عرض", en: "Projector screen", icon: "tv" },
  { id: "cctv", ar: "كاميرات مراقبة", en: "CCTV", icon: "videocam" },
  { id: "palm", ar: "نخيل وحديقة", en: "Palms & garden", icon: "park" },
  { id: "fire", ar: "وجار ونار", en: "Fire pit", icon: "local_fire_department" },
] as const;

const AMENITY_BY_ID = new Map(AMENITIES.map((a) => [a.id, a]));

/** Never throws: an unknown id (e.g. removed from this list after being saved)
 *  degrades to a generic chip rather than blanking the card. */
export function getAmenity(id: string): Amenity {
  return AMENITY_BY_ID.get(id) ?? { id, ar: id, en: id, icon: "check" };
}

export function getAmenities(ids: string[]): Amenity[] {
  return ids.map(getAmenity);
}

export function amenityLabel(id: string, locale: Locale = DEFAULT_LOCALE): string {
  return label(getAmenity(id), locale);
}

export type Category = { id: string; ar: string; en: string; icon: string };

export const CATEGORIES: readonly Category[] = [
  { id: "family", ar: "عائلية", en: "Family", icon: "diversity_3" },
  { id: "wedding", ar: "أعراس ومناسبات", en: "Weddings & events", icon: "celebration" },
  { id: "small", ar: "تجمعات صغيرة", en: "Small gatherings", icon: "groups" },
  { id: "camp", ar: "مخيمات شتوية", en: "Winter camps", icon: "cabin" },
  { id: "swim", ar: "استراحات بمسبح", en: "With a pool", icon: "pool" },
  { id: "lux", ar: "شاليهات فاخرة", en: "Luxury chalets", icon: "diamond" },
] as const;

const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: string): Category {
  return CATEGORY_BY_ID.get(id) ?? { id, ar: id, en: id, icon: "label" };
}

export function categoryLabel(id: string, locale: Locale = DEFAULT_LOCALE): string {
  return label(getCategory(id), locale);
}

/**
 * Kinds of property a guest searches for by name — "مزارع للإيجار".
 *
 * Not a category: categories are occasions an owner ticks («عائلية»,
 * «أعراس»), while "a farm" is what the owner *called* the place, and that is
 * the only place the fact is recorded — «مزرعة الريف الأخضر», «فلج فارم»,
 * "Golden Dunes Farm". So a type is matched against the listing's name in both
 * languages, never inferred from anything else. A listing that is not named as
 * a farm is not shown as one, which is what keeps a paid "farms" search from
 * landing on rest houses.
 *
 * `terms` covers the spellings owners actually use: the ة/ه ending, the plural,
 * the transliteration and the English word.
 */
export type ListingType = { id: string; ar: string; en: string; terms: readonly string[] };

export const LISTING_TYPES: readonly ListingType[] = [
  {
    id: "farm",
    ar: "مزارع",
    en: "Farms",
    terms: ["مزرعة", "مزرعه", "مزارع", "فارم", "farm"],
  },
] as const;

export function getListingType(id: string | undefined | null): ListingType | undefined {
  return id ? LISTING_TYPES.find((t) => t.id === id) : undefined;
}

export type City = { id: string; ar: string; en: string };

/**
 * The seven emirates.
 *
 * This list is the *emirate*, not the town. It previously mixed the two —
 * "العين" and "الظفرة وليوا" are regions inside Abu Dhabi, so a visitor
 * filtering by "أبوظبي" would not see a rest house in Al Ain even though it is
 * in that emirate. Splitting a level of geography across the same dropdown makes
 * the filter quietly lossy.
 *
 * Town-level detail has a home already: `Listing.area` is free text and holds
 * "لهباب – دبي", "ليوا – الظفرة", "العين – الهيلي". That is what the card and
 * the detail page show, so nothing is lost by making this list the emirates.
 *
 * Ids are stable ASCII and are what `Listing.city` and `OwnerProfile.city`
 * store, so re-wording a label never invalidates data. The two ids that were
 * removed (`alain`, `liwa`) were remapped to `abudhabi` by the migration
 * `20260802..._emirates_city_list` — the emirate those regions belong to.
 */
export const CITIES: readonly City[] = [
  { id: "abudhabi", ar: "أبوظبي", en: "Abu Dhabi" },
  { id: "dubai", ar: "دبي", en: "Dubai" },
  { id: "sharjah", ar: "الشارقة", en: "Sharjah" },
  { id: "rak", ar: "رأس الخيمة", en: "Ras Al Khaimah" },
  { id: "ajman", ar: "عجمان", en: "Ajman" },
  { id: "uaq", ar: "أم القيوين", en: "Umm Al Quwain" },
  { id: "fujairah", ar: "الفجيرة", en: "Fujairah" },
] as const;

/**
 * Ids that no longer exist, and what they became.
 *
 * Kept so a bookmarked `/listings?city=alain` link still lands somewhere
 * sensible rather than silently returning nothing — `normalizeCityId` below
 * translates it. Remove this once no such links can plausibly be in circulation.
 */
const RETIRED_CITY_IDS: Record<string, string> = {
  alain: "abudhabi", // Al Ain is a region of Abu Dhabi
  liwa: "abudhabi", // Liwa / Al Dhafra likewise
};

/**
 * Map a possibly-retired city id onto a current one.
 *
 * Anything unrecognised passes through untouched, so a garbage query string
 * still simply matches nothing rather than being coerced into a real emirate.
 */
export function normalizeCityId(id: string | undefined | null): string | undefined {
  if (!id) return undefined;
  return RETIRED_CITY_IDS[id] ?? id;
}

const CITY_BY_ID = new Map(CITIES.map((c) => [c.id, c]));

export function cityLabel(id: string, locale: Locale = DEFAULT_LOCALE): string {
  const city = CITY_BY_ID.get(id);
  return city ? label(city, locale) : "—";
}

/* --------------------------------------------------------------------------
 * Status values. Kept as string unions rather than Prisma enums — originally
 * because the datasource was SQLite, retained because adding a value stays a
 * code change instead of an `ALTER TYPE` that locks the table. Validate with
 * the guards below whenever a value arrives from a form or query string.
 * -------------------------------------------------------------------------- */

export const BOOKING_STATUSES = ["NEW", "CONFIRMED", "REJECTED", "CANCELLED"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export function isBookingStatus(v: unknown): v is BookingStatus {
  return typeof v === "string" && (BOOKING_STATUSES as readonly string[]).includes(v);
}

/**
 * Arabic-only status labels, kept for the handful of Arabic-by-construction
 * call sites. Translated UI reads `t.status[status]` from the dictionary
 * instead, which covers both languages.
 */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  NEW: "جديد",
  CONFIRMED: "مؤكد",
  REJECTED: "مرفوض",
  CANCELLED: "ملغى",
};

/**
 * What the filter chips on the two booking lists offer — a superset of
 * `BOOKING_STATUSES`, and deliberately a SEPARATE array.
 *
 * "COMPLETED" (مكتمل) is a booking that is CONFIRMED and whose stage has
 * reached "DONE": all seven handover steps finished, nothing left to do. It is
 * derived at query time and is never written to `BookingRequest.status`.
 *
 * The separation is load-bearing, not tidiness. `isBookingStatus` is the guard
 * `setRequestStatus` uses to decide what a button may write to the column
 * (src/app/actions/requests.ts) — so putting "COMPLETED" in that array would
 * make it a *storable* status, and every `status: "CONFIRMED"` query in the
 * codebase (revenue, occupancy, the commission queue, the calendar release on
 * cancel, the public /booking/[reference] page) would start silently missing
 * the bookings that had been marked complete.
 *
 * Same shape as `OWNER_ACCESS_STATES` above: the stored vocabulary, plus the
 * one state the UI derives rather than stores.
 */
export const BOOKING_FILTERS = [
  "NEW",
  "CONFIRMED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
] as const;
export type BookingFilter = (typeof BOOKING_FILTERS)[number];

export function isBookingFilter(v: unknown): v is BookingFilter {
  return typeof v === "string" && (BOOKING_FILTERS as readonly string[]).includes(v);
}

/**
 * What the badge on a booking should say.
 *
 * The stored status, except that a confirmed booking whose handover has run out
 * of steps reads "مكتمل" rather than a "مؤكد" that never changes again. Falls
 * back to the raw status when the stage is unknown — the read-only surfaces
 * render a request without its workflow, and a missing stage must not be
 * mistaken for a finished one.
 */
export function bookingDisplayStatus(status: string, stage?: string | null): string {
  return status === "CONFIRMED" && stage === "DONE" ? "COMPLETED" : status;
}

/* --------------------------------------------------------------------------
 * The booking handover workflow.
 *
 * `BookingRequest.stage` — where the owner has got to in settling one booking.
 * ORDER IS THE DATA HERE: "which step is this?" is `BOOKING_STAGES.indexOf`,
 * "is this step done?" is an index comparison, and the stepper renders by
 * mapping over this array. Reordering it renumbers the workflow; appending to
 * it is how a step gets added.
 *
 * Orthogonal to `BOOKING_STATUSES`, not an extension of it — `status` says
 * whether the booking holds the calendar, `stage` says how far the handover has
 * got. See the note on `stage` in prisma/schema.prisma for why they are two
 * columns.
 *
 *   DEPOSIT    1 — عربون + تأمين received; confirming closes the calendar
 *   BALANCE    2 — the rest of the booking value, due by check-in day
 *                  (1, 2 and 5 are the operator's alone when Rihla holds the money)
 *   CHECKOUT   3 — the guest has left
 *   INSPECTION 4 — the rest house has been checked over
 *   SECURITY   5 — the تأمين goes back, less any damages
 *   COMMISSION 6 — the owner remits the platform's cut; an operator confirms it.
 *                  When Rihla holds the money there is nothing to remit, and
 *                  the step only moves on
 *   REVIEW     7 — the guest gets a time-limited link to review the stay
 *   DONE         — nothing left to do
 * -------------------------------------------------------------------------- */
export const BOOKING_STAGES = [
  "DEPOSIT",
  "BALANCE",
  "CHECKOUT",
  "INSPECTION",
  "SECURITY",
  "COMMISSION",
  "REVIEW",
  "DONE",
] as const;
export type BookingStage = (typeof BOOKING_STAGES)[number];

export function isBookingStage(v: unknown): v is BookingStage {
  return typeof v === "string" && (BOOKING_STAGES as readonly string[]).includes(v);
}

/** The seven steps the owner actually works through — "DONE" is the terminus. */
export const WORKFLOW_STAGES = BOOKING_STAGES.filter((s) => s !== "DONE") as readonly Exclude<
  BookingStage,
  "DONE"
>[];

/**
 * 1-based step number, for display. Returns 0 for an unknown value rather than
 * -1+1 nonsense, so a row carrying a stage this build doesn't know about
 * degrades to "no step" instead of rendering a negative one.
 */
export function stageNumber(stage: string): number {
  const index = (BOOKING_STAGES as readonly string[]).indexOf(stage);
  return index < 0 ? 0 : index + 1;
}

/** Has `stage` already passed `step`? Used to tick completed steps. */
export function isStageComplete(stage: string, step: BookingStage): boolean {
  const at = (BOOKING_STAGES as readonly string[]).indexOf(stage);
  const of = (BOOKING_STAGES as readonly string[]).indexOf(step);
  return at >= 0 && of >= 0 && at > of;
}

/** The step after `stage`. "DONE" is its own successor — the sequence ends. */
export function nextStage(stage: BookingStage): BookingStage {
  const index = BOOKING_STAGES.indexOf(stage);
  return BOOKING_STAGES[Math.min(index + 1, BOOKING_STAGES.length - 1)];
}

/* --------------------------------------------------------------------------
 * Review moderation — `Review.status`.
 *
 * "APPROVED" is the default because every review that existed before guests
 * could submit their own was already published. See the note in the schema.
 * -------------------------------------------------------------------------- */
export const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export function isReviewStatus(v: unknown): v is ReviewStatus {
  return typeof v === "string" && (REVIEW_STATUSES as readonly string[]).includes(v);
}

/** Rating bounds — a review must fall inside these, enforced server-side. */
export const REVIEW_RATING_MIN = 1;
export const REVIEW_RATING_MAX = 5;

/**
 * Availability.status — why a day is closed.
 *
 * "EXTERNAL" is a day imported from Airbnb/Booking.com by the iCal sync. It is
 * a third status rather than a flag on "BLOCKED", and that distinction is
 * load-bearing in the *delete* paths: `setRangeBlocked` frees a month with
 * `deleteMany({ status: "BLOCKED" })` and cancelling a booking releases its
 * nights with `deleteMany({ status: "BOOKED" })`. Because an imported day
 * carries neither status, both stay correct without being touched — a day
 * Airbnb has sold cannot be freed by an owner pressing "free the rest of the
 * month". Folding external days into "BLOCKED" would have moved the required
 * change into exactly those two delete calls, where forgetting one silently
 * re-opens a booked night.
 */
export const AVAILABILITY_STATUSES = ["BLOCKED", "BOOKED", "EXTERNAL"] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

/**
 * The two `Availability.status` values this platform owns.
 *
 * Everything that edits the calendar on behalf of a human filters on these, so
 * an imported day is never in scope: it belongs to the other platform and is
 * removed only by the feed that brought it.
 */
export const LOCAL_AVAILABILITY_STATUSES = ["BLOCKED", "BOOKED"] as const;

/**
 * `Availability.sourceKey` for a row this platform owns. Any other value is a
 * CalendarFeed id. See the note on the model in prisma/schema.prisma.
 */
export const LOCAL_SOURCE_KEY = "LOCAL";

/* --------------------------------------------------------------------------
 * External calendars — CalendarFeed.platform
 *
 * Named platforms rather than free text because the two that matter have
 * different quirks worth telling an owner about (where the URL lives, how often
 * it refreshes), and because the label has to be translatable. "OTHER" covers
 * Vrbo, Agoda, a channel manager's combined feed, or a plain Google Calendar —
 * all of which export the same .ics and need no code of their own.
 * -------------------------------------------------------------------------- */

export const CALENDAR_PLATFORMS = ["AIRBNB", "BOOKING", "OTHER"] as const;
export type CalendarPlatform = (typeof CALENDAR_PLATFORMS)[number];

export function isCalendarPlatform(v: unknown): v is CalendarPlatform {
  return typeof v === "string" && (CALENDAR_PLATFORMS as readonly string[]).includes(v);
}

/**
 * Platform names are proper nouns — "Airbnb" is "Airbnb" in both languages —
 * so these are not in the dictionaries. Only "OTHER" needs translating, and it
 * resolves through `t.calendar.platformOther` at the call site.
 */
export const CALENDAR_PLATFORM_NAMES: Record<CalendarPlatform, string> = {
  AIRBNB: "Airbnb",
  BOOKING: "Booking.com",
  OTHER: "",
};

/**
 * Transport for a CalendarFeed. One value today.
 *
 * Present so that adding an API-backed source later — a channel manager, or
 * partner access to one of the platforms — is a new value here and a new branch
 * in `syncFeed`, rather than a parallel table with its own availability
 * semantics. See the note on CalendarFeed in prisma/schema.prisma.
 */
export const CALENDAR_FEED_KINDS = ["ICAL"] as const;
export type CalendarFeedKind = (typeof CALENDAR_FEED_KINDS)[number];

/* --------------------------------------------------------------------------
 * Where a booking came from — BookingRequest.source
 *
 * A SUPERSET of CALENDAR_PLATFORMS above, and deliberately its own array rather
 * than that one extended. The two answer different questions and are written by
 * different things:
 *
 *   CALENDAR_PLATFORMS  is what kind of .ics feed a URL points at. It is a
 *                       property of a *feed*, and only ever three values
 *                       because only three shapes of feed exist.
 *   BOOKING_SOURCES     is which channel produced a *booking*. It has to carry
 *                       two values a feed never can: "RIHLA" (this platform's
 *                       own flow, which has no feed) and "DIRECT" (the owner's
 *                       phone, which has no feed either).
 *
 * Merging them would put "RIHLA" in the platform dropdown of the calendar-feed
 * form, where it would mean "paste the iCal URL of the site you are already on".
 *
 * The three shared values are spelled identically on purpose: a rest house
 * whose Airbnb feed is synced AND whose Airbnb bookings are recorded by hand
 * shows both under one name, which is the whole point of §7 of the dashboard.
 * -------------------------------------------------------------------------- */

export const BOOKING_SOURCES = ["RIHLA", "DIRECT", "AIRBNB", "BOOKING", "OTHER"] as const;
export type BookingSource = (typeof BOOKING_SOURCES)[number];

export function isBookingSource(v: unknown): v is BookingSource {
  return typeof v === "string" && (BOOKING_SOURCES as readonly string[]).includes(v);
}

/** Any stored value → a source safe to group by. */
export function toBookingSource(v: unknown): BookingSource {
  return isBookingSource(v) ? v : "OTHER";
}

/**
 * The sources an owner may record by hand — everything except "RIHLA".
 *
 * A booking made on this platform is created by the public flow and cannot be
 * typed in: offering it here would let an owner invent a Rihla booking that the
 * platform has no record of taking, and the commission column would then say
 * this platform is owed nothing on a booking it claims to have brokered.
 */
export const RECORDABLE_SOURCES = BOOKING_SOURCES.filter(
  (s) => s !== "RIHLA",
) as readonly Exclude<BookingSource, "RIHLA">[];

/* --------------------------------------------------------------------------
 * Roles and owner lifecycle
 * -------------------------------------------------------------------------- */

export const ROLES = ["ADMIN", "OWNER"] as const;
export type Role = (typeof ROLES)[number];

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

/**
 * OwnerProfile.status.
 *
 * Note what is NOT here: "EXPIRED". Expiry is derived from
 * `membershipExpiresAt` at query time, never stored as a status — otherwise
 * something would have to sweep the table at midnight to flip owners over, and
 * an owner whose membership lapsed and was then renewed would need that flip
 * undone. `ownerAccessState()` in src/lib/owners.ts combines the stored status
 * and the expiry date into the single value the UI displays.
 */
export const OWNER_STATUSES = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const;
export type OwnerStatus = (typeof OWNER_STATUSES)[number];

export function isOwnerStatus(v: unknown): v is OwnerStatus {
  return typeof v === "string" && (OWNER_STATUSES as readonly string[]).includes(v);
}

/** What the UI shows: the stored status, plus the derived expiry case. */
export const OWNER_ACCESS_STATES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
  "EXPIRED",
] as const;
export type OwnerAccessState = (typeof OWNER_ACCESS_STATES)[number];

/**
 * BookingRequest.paymentStatus — the booking-level ROLL-UP over its Payment
 * rows, computed by `rollUpPaymentStatus()` in src/lib/payments/status.ts.
 *
 * Unchanged, deliberately: this is the vocabulary the admin table, the workflow
 * stepper and the public confirmation page already read, and the seven-value
 * lifecycle a single attempt moves through is a different question stored in a
 * different column. See the PAYMENTS block below.
 */
export const PAYMENT_STATUSES = ["NONE", "PENDING", "PAID", "REFUNDED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export function isPaymentStatus(v: unknown): v is PaymentStatus {
  return typeof v === "string" && (PAYMENT_STATUSES as readonly string[]).includes(v);
}

/* --------------------------------------------------------------------------
 * PAYMENTS
 *
 * Four vocabularies, and keeping them apart is the point of this block. Each
 * answers a different question, is written by different code, and is stored in
 * a different column:
 *
 *   PAYMENT_STATUSES   BookingRequest.paymentStatus — "has this BOOKING been
 *                      paid?" Four coarse values, unchanged since before any
 *                      gateway existed, and read by the admin table, the
 *                      workflow stepper and the confirmation page.
 *   PAYMENT_LIFECYCLE  Payment.status — "where has this ATTEMPT got to?" Seven
 *                      values, one row per attempt.
 *   PAYMENT_PROVIDERS  Payment.provider — who moved the money.
 *   PAYMENT_MODES      BookingRequest.paymentMode / Listing.paymentModes —
 *                      which *shape* of payment a guest was offered.
 *
 * The first two are deliberately separate arrays rather than one extended, in
 * exactly the way `BOOKING_STATUSES` and `BOOKING_FILTERS` above are. Folding
 * the seven lifecycle values into `PAYMENT_STATUSES` would make every one of
 * them a storable booking status, and `isPaymentStatus` — the guard on what may
 * be written to that column — would start accepting "PROCESSING" as an answer
 * to "is this booking paid?". `rollUpPaymentStatus()` in
 * src/lib/payments/status.ts is the one place that maps between them.
 * -------------------------------------------------------------------------- */

/**
 * The internal payment lifecycle. Provider vocabularies are mapped ONTO this
 * and never leak past `src/lib/payments/status.ts`, so the booking domain never
 * learns that Telr says "A" for authorised while Tabby says "AUTHORIZED".
 *
 *   PENDING           a row exists; nothing has been sent to a provider yet
 *   AWAITING_PAYMENT  the guest has a checkout URL and has not finished
 *   PROCESSING        the provider has it and has not settled it (3-D Secure,
 *                     a BNPL underwriting decision, a delayed capture)
 *   PAID              settled, verified SERVER-SIDE. The only status that may
 *                     ever be reached from a provider response this platform
 *                     asked for — never from a browser redirect.
 *   FAILED            declined or errored. The guest may try again, which is a
 *                     NEW row, not an edit of this one.
 *   CANCELLED         abandoned by the guest, or expired unpaid
 *   REFUNDED          money returned after a PAID
 *
 * Order matters here and is used: `isTerminalPayment` below and the roll-up
 * both read it as a progression.
 */
export const PAYMENT_LIFECYCLE = [
  "PENDING",
  "AWAITING_PAYMENT",
  "PROCESSING",
  "PAID",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
] as const;
export type PaymentLifecycle = (typeof PAYMENT_LIFECYCLE)[number];

export function isPaymentLifecycle(v: unknown): v is PaymentLifecycle {
  return typeof v === "string" && (PAYMENT_LIFECYCLE as readonly string[]).includes(v);
}

/**
 * A payment that will not change again on its own.
 *
 * Used to decide whether a callback is worth applying: a delivery describing a
 * payment already in a terminal state is recorded and then ignored, which is
 * the second half of the idempotency story (the first is the unique index on
 * `PaymentEvent`). REFUNDED is terminal too — a refund is applied to a PAID
 * row, and nothing follows it.
 */
export function isTerminalPayment(status: string): boolean {
  return status === "PAID" || status === "FAILED" || status === "CANCELLED" || status === "REFUNDED";
}

/**
 * Who can move money.
 *
 * "MANUAL" is a first-class provider rather than the absence of one. The owner
 * collecting a bank transfer and confirming it at step 1 of the handover *is* a
 * payment: it has an amount, a date, a person who recorded it and a reference
 * the operator can match against a statement. Modelling it as a `Payment` row
 * with `provider: "MANUAL"` means the ledger is complete — "what has this
 * booking been paid" has one answer, whatever route the money took — and it is
 * why `rollUpPaymentStatus` needs no special case for the off-platform path.
 *
 * Telr is the UAE card gateway. Tabby and Tamara are buy-now-pay-later, and are
 * platform-level: they run on Rihla's own merchant accounts because most rest
 * house owners here have no commercial registration of their own and could not
 * hold one. See the note on the provider flags in prisma/schema.prisma.
 */
export const PAYMENT_PROVIDERS = ["MANUAL", "TELR", "TABBY", "TAMARA"] as const;
export type PaymentProviderId = (typeof PAYMENT_PROVIDERS)[number];

export function isPaymentProvider(v: unknown): v is PaymentProviderId {
  return typeof v === "string" && (PAYMENT_PROVIDERS as readonly string[]).includes(v);
}

/** The gateways — everything except the off-platform path. */
export const ONLINE_PAYMENT_PROVIDERS = PAYMENT_PROVIDERS.filter(
  (p) => p !== "MANUAL",
) as readonly Exclude<PaymentProviderId, "MANUAL">[];

/**
 * How a guest pays — the *shape* of the transaction, not the gateway.
 *
 *   MANUAL  bank transfer or cash, settled with the owner off-platform. The
 *           booking stays NEW at stage DEPOSIT until the owner confirms it by
 *           hand, exactly as every booking on this platform does today.
 *   ONLINE  a hosted checkout, taken during the booking flow.
 *   LINK    the owner confirms the request first, and Rihla then issues a link
 *           bound to that one booking (the "semi-self" flow).
 *
 * A separate axis from `PAYMENT_PROVIDERS` because the same gateway serves two
 * of them: a payment link and an in-flow checkout are both Telr, and an owner
 * who wants the first but not the second is expressing something the provider
 * list cannot say.
 */
export const PAYMENT_MODES = ["MANUAL", "ONLINE", "LINK"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export function isPaymentMode(v: unknown): v is PaymentMode {
  return typeof v === "string" && (PAYMENT_MODES as readonly string[]).includes(v);
}

/** Which part of a booking an attempt is for. */
export const PAYMENT_KINDS = ["DEPOSIT", "BALANCE", "FULL"] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export function isPaymentKind(v: unknown): v is PaymentKind {
  return typeof v === "string" && (PAYMENT_KINDS as readonly string[]).includes(v);
}

/**
 * What the guest paid with, as the provider reported it.
 *
 * Recorded, never requested: this platform does not ask a guest to pick "Apple
 * Pay" and then tell the gateway so. The gateway's hosted page offers whatever
 * the merchant account has enabled, the guest chooses there, and the answer
 * comes back on the verification response. Anything a provider names that is
 * not in this list is stored as "OTHER" with the raw string kept in
 * `Payment.metadata`, so an unrecognised wallet is never silently recorded as a
 * card.
 */
export const PAYMENT_METHODS = [
  "CARD",
  "APPLE_PAY",
  "SAMSUNG_PAY",
  "GOOGLE_PAY",
  "BNPL",
  "BANK_TRANSFER",
  "CASH",
  "OTHER",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export function isPaymentMethod(v: unknown): v is PaymentMethod {
  return typeof v === "string" && (PAYMENT_METHODS as readonly string[]).includes(v);
}

/**
 * The hidden field the listing editor posts whenever it renders the
 * payment-mode control.
 *
 * It lives HERE rather than beside the mode helpers in
 * src/lib/payments/methods.ts, and the reason is the module graph: the listing
 * editor is a client component, and `@/lib/payments` reaches `links.ts`, which
 * imports `node:crypto`. Pulling that into a browser bundle fails the build.
 * This file is already imported by client components throughout — it is the
 * project's home for shared vocabulary with no server dependencies — so the one
 * string both sides need belongs in it.
 *
 * What it is for: `FormData` cannot distinguish an unticked checkbox group from
 * one that was never rendered, because both post nothing. The save path reads
 * this field's presence to tell an owner's "none" from the platform's "there was
 * no choice to offer". See `readPaymentModes` in src/app/actions/listings.ts.
 */
export const PAYMENT_MODES_FIELD = "paymentModesPresent";

/**
 * The one currency this platform quotes, prices and charges in.
 *
 * Every stored amount is whole dirhams (see the schema's note on `Payment`), so
 * a payment in anything else could not be reconciled against a booking total
 * without a rate nobody has recorded. `assertChargeable()` in
 * src/lib/payments/service.ts refuses anything else server-side rather than
 * trusting a provider or a form to have sent the right one.
 */
export const PAYMENT_CURRENCY = "AED";

/* -------------------------------------------------------------------------- */

/* --------------------------------------------------------------------------
 * Audit actions — the vocabulary written to AuditLog.action.
 * -------------------------------------------------------------------------- */

export const AUDIT_ACTIONS = [
  "OWNER_REGISTERED",
  "OWNER_APPROVED",
  "OWNER_REJECTED",
  "OWNER_SUSPENDED",
  "OWNER_ACTIVATED",
  // An admin editing an owner's own details, and an admin setting their
  // password. Two actions rather than one because they answer different
  // questions in the log: "who changed this owner's WhatsApp number" and "who
  // has been able to sign in as this owner since". The password action records
  // that it happened and never what was set.
  "OWNER_UPDATED",
  "OWNER_PASSWORD_RESET",
  // The operator editing their OWN account, kept separate from the two above
  // for the reason those two are separate from each other: the log has to be
  // able to answer "who changed the admin sign-in address" without that being
  // indistinguishable from an admin editing somebody else's. The password entry
  // records that a change happened and never what was set.
  "ADMIN_ACCOUNT_UPDATED",
  "ADMIN_PASSWORD_CHANGED",
  "MEMBERSHIP_UPDATED",
  "LISTING_CREATED",
  "LISTING_UPDATED",
  "LISTING_DELETED",
  "LISTING_VISIBILITY_CHANGED",
  // The booking handover. One action for every step an owner completes, with
  // the amount they entered in `metadata` — this is where money is declared
  // received and returned, so who said what and when has to be recoverable
  // after the fact. `BOOKING_STAGE_ADVANCED` carries the step in its metadata
  // rather than getting seven action names, so adding a step to
  // BOOKING_STAGES stays a one-line change.
  "BOOKING_STAGE_ADVANCED",
  "BOOKING_STAGE_REVERTED",
  "BOOKING_COMMISSION_CONFIRMED",
  // A stay taken somewhere else — the owner's phone, Airbnb, Booking.com —
  // entered by hand. Its own action because it is the one path on which a human
  // STATES the amount instead of `quote()` computing it from the price list, so
  // "who entered this figure, and when" is a question the log has to answer.
  // The source and the amount travel in `metadata`.
  "BOOKING_RECORDED",
  "REVIEW_INVITED",
  "REVIEW_APPROVED",
  "REVIEW_REJECTED",
  // External calendar sync. Which platform and which listing, never the URL —
  // an iCal export URL is a credential for the owner's account on the other
  // platform, and the audit log is readable by every operator.
  "CALENDAR_FEED_ADDED",
  "CALENDAR_FEED_REMOVED",
  // Minting a token publishes a calendar; rotating one revokes the published
  // URL and breaks whatever was importing it. Both are worth a line in the log
  // because both change who can read a listing's calendar.
  "CALENDAR_EXPORT_ENABLED",
  "CALENDAR_EXPORT_DISABLED",
  // Calendar edits by hand, owner or operator (src/app/actions/availability.ts):
  // closing nights and pricing them as occasions. One line per tap or per
  // "rest of the month" button, with the date — or the first and last night
  // and how many changed — in `metadata`.
  "DAYS_BLOCKED",
  "DAYS_UNBLOCKED",
  "SPECIAL_DAYS_MARKED",
  "SPECIAL_DAYS_UNMARKED",
  // An occasion night already marked, given a new name or a price of its own.
  "SPECIAL_DAY_UPDATED",
  // Payments. Every movement of money leaves a line here, whether a gateway or
  // a person caused it — which is the point: "who confirmed this booking" must
  // be answerable when the answer is "a Telr webhook did". The actor on a
  // gateway-driven entry is the named system actor in src/lib/payments/service.ts
  // rather than a blank, because a blank actor is indistinguishable from a bug
  // that forgot to record one.
  //
  // The metadata carries the amount, the currency, the booking reference and
  // the provider's reference — never a credential, never a card number, and
  // never the provider payload verbatim.
  "PAYMENT_INITIATED",
  "PAYMENT_SETTLED",
  "PAYMENT_FAILED",
  "PAYMENT_REFUNDED",
  // Issuing a link authorises a payment against one booking, and revoking it
  // takes that authority back. Both are worth a line for the same reason the
  // calendar-token actions above are.
  "PAYMENT_LINK_ISSUED",
  "PAYMENT_LINK_REVOKED",
  // A payment verified and settled, but the booking it belongs to could not be
  // confirmed — almost always because the nights were taken while the guest was
  // on the provider's page. The guest has paid and has no reservation, so this
  // is the one payment entry that is a WORK QUEUE rather than a record: an
  // operator has to refund or rebook. See `confirmBookingForPayment`.
  "PAYMENT_NEEDS_REVIEW",
  // A date marked or unmarked on «التقويم الشامل» (/admin/holidays). One line
  // per date, not per listing: the copies it fans out are the consequence, and
  // the date and label travel in `metadata`.
  "PUBLIC_HOLIDAY_ADDED",
  "PUBLIC_HOLIDAY_REMOVED",
  // The finance page (/admin/payments). Every change to the books leaves a
  // line: an entry's before and after on an edit, and the whole row on a
  // delete so it can be put back by hand.
  "FINANCE_ENTRY_CREATED",
  "FINANCE_ENTRY_UPDATED",
  "FINANCE_ENTRY_DELETED",
  "BOOKING_MONEY_HOLDER_CHANGED",
  "BOOKING_COMMISSION_EDITED",
  "FINANCE_DEFAULT_HOLDER_CHANGED",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/* -------------------------------------------------------------------------- */

/** Deposit percentage bounds — enforced server-side wherever one is accepted. */
export const DEPOSIT_PERCENT_MIN = 0;
export const DEPOSIT_PERCENT_MAX = 100;

/**
 * How many nights a stay needs before a listing's multi-night rate applies —
 * «ليلتين أو أكثر». See `Listing.multiNightPrice` in prisma/schema.prisma.
 */
export const MULTI_NIGHT_MIN_NIGHTS = 2;

/** Sort options for the listings page — ids appear in the URL (?sort=low). */
export const SORT_OPTIONS = [
  { id: "reco", ar: "الأنسب لك", en: "Best match" },
  { id: "low", ar: "الأقل سعرًا", en: "Lowest price" },
  { id: "high", ar: "الأعلى سعرًا", en: "Highest price" },
  { id: "rated", ar: "الأعلى تقييمًا", en: "Top rated" },
  { id: "cap", ar: "الأكبر سعة", en: "Largest capacity" },
] as const;

export type SortId = (typeof SORT_OPTIONS)[number]["id"];

export function isSortId(v: unknown): v is SortId {
  return typeof v === "string" && SORT_OPTIONS.some((s) => s.id === v);
}

/** Price-filter bounds — also the min/max of the range slider in the sidebar. */
export const PRICE_MIN = 800;
export const PRICE_MAX = 4000;
export const CAPACITY_MAX = 120;

/** Arabic month names, index 0 = January (matches Date#getMonth). */
export const MONTHS_AR = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
] as const;

/** English month names, same indexing. */
export const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export function monthNames(locale: Locale = DEFAULT_LOCALE): readonly string[] {
  return locale === "en" ? MONTHS_EN : MONTHS_AR;
}

/** Day-of-week names, index 0 = Sunday (matches Date#getDay). */
export const DOW_AR = [
  "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت",
] as const;

export const DOW_EN = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
] as const;

export function dayNames(locale: Locale = DEFAULT_LOCALE): readonly string[] {
  return locale === "en" ? DOW_EN : DOW_AR;
}

/** Short forms for the compact calendar headers. */
export const DOW_AR_SHORT = ["ح", "ن", "ث", "ر", "خ", "ج", "س"] as const;

export const DOW_EN_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

export function dayNamesShort(locale: Locale = DEFAULT_LOCALE): readonly string[] {
  return locale === "en" ? DOW_EN_SHORT : DOW_AR_SHORT;
}
