import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { parseIdList } from "./json-list";
import {
  AVAILABILITY_STATUSES,
  cityLabel,
  DEFAULT_PHOTO_URL,
  getAmenities,
  getListingType,
  type AvailabilityStatus,
  type SortId,
} from "./constants";
import { DEFAULT_LOCALE, localized, type Locale } from "./i18n/config";
import { activeOwnerWhere, publicOwnerFields } from "./owners";
import { resolveDayUseCheckOut } from "./policies";
import type { ISODate } from "./dates";
import type { ListingFilters } from "./search";
import type { SpecialDayInfo } from "./pricing";
import { nightsInRange, occupiedDays, todayISO, toWeekendMode } from "./dates";
import { breaksWeekendMinimum } from "./weekend-minimum";

/**
 * Listing queries — the read side of the public site.
 *
 * Every function returns a `ListingView`: the database row with the JSON id
 * columns already parsed and amenities resolved to their Arabic labels, so no
 * component has to know about the storage representation.
 */

/* -------------------------------------------------------------------------- */
/* Public visibility                                                          */
/* -------------------------------------------------------------------------- */

/**
 * The predicate that decides whether a listing may be seen by the public.
 *
 * ─── This is THE security boundary for requirement 3 ─────────────────────────
 * Every public read path must start from this object — the results grid, the
 * featured row, the detail page, the sitemap, favourites, the map, the category
 * tallies on the home page, and the booking action's listing lookup. A path that
 * builds its own `{ published: true }` is a hole: an expired owner's listings
 * stay reachable through it, which is exactly the leak this exists to close.
 * (`tests/visibility.test.ts` asserts the leak is closed on each of them.)
 *
 * Two conditions, and the second is the new one:
 *
 *   1. `published` — the owner's own intent. Untouched by any of this.
 *
 *   2. the owner is eligible, meaning **either**
 *        • there is no owner at all (`ownerId: null`) — platform-owned
 *          listings, including everything seeded before owners existed. These
 *          must keep working; gating them on an owner they don't have would
 *          empty the catalogue on the day this shipped.
 *        • or the owner is APPROVED and inside their membership period.
 *
 * ─── Why expiry is not a stored flag ─────────────────────────────────────────
 * Note what this does *not* do: it never writes to `Listing.published`. Hiding
 * an expired owner's listings by unpublishing them would destroy the owner's
 * own publish/unpublish choices, and renewal could then only guess which
 * listings to restore. Keeping visibility as a query-time predicate means
 * renewal is a single date change and every listing returns to exactly the
 * state its owner left it in — including the ones they had deliberately
 * unpublished, which stay unpublished.
 */
export function publicListingWhere(now: Date = new Date()): Prisma.ListingWhereInput {
  return {
    published: true,
    OR: [{ ownerId: null }, { owner: { is: activeOwnerWhere(now) } }],
  };
}

/**
 * Merge extra filters onto the public predicate.
 *
 * `AND` rather than spreading into one object: several callers add their own
 * `OR` (free-text search across name and area, for one), and a spread would
 * silently overwrite the `OR` that enforces owner eligibility — turning the
 * search box into a way to see hidden listings. Nesting both under `AND` keeps
 * each intact.
 */
export function withPublicListingWhere(
  extra: Prisma.ListingWhereInput,
  now: Date = new Date(),
): Prisma.ListingWhereInput {
  return { AND: [publicListingWhere(now), extra] };
}

const listingInclude = {
  images: { orderBy: { sortOrder: "asc" } },
  // The owner is included on every read so `resolveListingWhatsapp()` can route
  // contact buttons to the right person without a second query per card. Only
  // the public-safe columns are selected — never the private phone, ID number,
  // status or membership dates.
  owner: { select: publicOwnerFields() },
} satisfies Prisma.ListingInclude;

type ListingRow = Prisma.ListingGetPayload<{ include: typeof listingInclude }>;

/**
 * The three columns that answer "when must a day guest leave?", as one unit.
 *
 * Every read that reaches `localizeListing` with an explicit `select` has to
 * take all three or none, because `resolveDayUseCheckOut` reads the hour first
 * and the free text only as a fallback. A caller that selects the text and
 * forgets the hour gets "" for every listing that has been converted — the hour
 * is set, but unseen, and `stayHourWrite` has already emptied the text it falls
 * back to. No type error, no test failure, just a leave-by line that vanishes
 * from the confirmation page and the owner's WhatsApp message.
 *
 * Spreading this constant is what makes that impossible to get half-right. Same
 * device as `WORKFLOW_INCLUDE` in src/lib/booking-view.ts. Reads that use
 * `listingInclude` need none of this — an `include` takes every scalar.
 */
export const DAY_USE_SELECT = {
  dayUseCheckOutHour: true,
  dayUseCheckOutTime: true,
  dayUseCheckOutTimeEn: true,
} as const satisfies Prisma.ListingSelect;

export type ListingView = ReturnType<typeof toView>;

function toView(row: ListingRow) {
  const amenityIds = parseIdList(row.amenities);
  const categoryIds = parseIdList(row.categories);

  return {
    ...row,
    amenityIds,
    categoryIds,
    amenityList: getAmenities(amenityIds),
    images: row.images,
    /**
     * Never null: a listing with no uploaded photo falls back to the shared
     * stand-in so every card and thumbnail on the site has an image. Resolved
     * here rather than in each of the six components that render a cover, which
     * is how the owner dashboard and the booking summary ended up with a grey
     * icon box while the public grid had one too. Callers that need to know
     * whether a *real* photo exists read `images.length` — the gallery's photo
     * count still does.
     */
    coverUrl: row.images[0]?.url ?? DEFAULT_PHOTO_URL,
    /** 0 reviews drives the design's "استراحة جديدة" state. */
    isNew: row.reviewsCount === 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Language                                                                   */
/* -------------------------------------------------------------------------- */

/** The stored free-text fields a listing carries in both languages. */
export type LocalizedListing = {
  name: string;
  description: string;
  /** Already falls back to the emirate label when no area is set. */
  area: string;
  /** The day-use leave-by time. "" when day bookings aren't offered. */
  dayUseCheckOutTime: string;
};

/**
 * Resolve a listing's own prose for one locale.
 *
 * Everything else on a listing is bilingual without any storage: the city, the
 * amenities and the categories are ids resolved through `label()`, and prices
 * are numbers. These three fields are the only prose the owner types, so they
 * are the only ones that need an English column — see the note on `nameEn` in
 * prisma/schema.prisma.
 *
 * `area` deliberately carries the same "or the emirate" fallback that every
 * call site was already writing by hand (`listing.area || cityLabel(...)`).
 * Folding it in here is what stops an English page from showing an Arabic
 * emirate name in the one branch someone forgot to update.
 */
export function localizeListing(
  listing: {
    name: string;
    nameEn: string | null;
    description: string;
    descriptionEn: string | null;
    area: string;
    areaEn: string | null;
    city: string;
    /**
     * Optional because several callers select only the columns they render —
     * the booking confirmation, for one, needs a listing's name and area and
     * nothing about day bookings. A caller that doesn't ask for these gets ""
     * back, which is the same thing "not offered" means everywhere else.
     */
    dayUseCheckOutHour?: number | null;
    dayUseCheckOutTime?: string;
    dayUseCheckOutTimeEn?: string | null;
  },
  locale: Locale = DEFAULT_LOCALE,
): LocalizedListing {
  return {
    name: localized(listing.name, listing.nameEn, locale),
    description: localized(listing.description, listing.descriptionEn, locale),
    area:
      localized(listing.area, listing.areaEn, locale) || cityLabel(listing.city, locale),
    // Goes through `resolveDayUseCheckOut` rather than `localized` so a listing
    // that has picked an hour renders it in both languages, while one still on
    // the old free text renders exactly what it renders today. Crucially it has
    // no platform fallback — "" here means "no day bookings", not "unset".
    dayUseCheckOutTime: resolveDayUseCheckOut(listing, locale),
  };
}

/* -------------------------------------------------------------------------- */
/* Filters                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Defined beside the parser in ./search.ts, which the browser also imports —
 * re-exported here so the read side keeps one import for its filters.
 */
export type { ListingFilters } from "./search";

const SORT_ORDER: Record<SortId, Prisma.ListingOrderByWithRelationInput[]> = {
  // "Best match" = high rating weighted by how many reviews back it up.
  reco: [{ rating: "desc" }, { reviewsCount: "desc" }],
  low: [{ pricePerNight: "asc" }],
  high: [{ pricePerNight: "desc" }],
  rated: [{ rating: "desc" }],
  cap: [{ capacity: "desc" }],
};

/**
 * Search + filter.
 *
 * ─── Why there is no pagination ──────────────────────────────────────────────
 * Amenity filtering happens in memory, because amenities are stored as JSON
 * text for SQLite/Postgres portability (see prisma/schema.prisma) and neither
 * `contains` on a JSON string nor a LIKE is a correct set-containment test.
 * Adding a SQL-level `take`/`skip` while amenities are filtered afterwards
 * would silently return short or empty pages — page 2 could drop everything.
 *
 * The design has no pagination control anywhere, and a private rest-house
 * catalogue is tens to low hundreds of rows, so fetching the city/price/
 * capacity-filtered set and narrowing it in JS is both correct and cheap.
 *
 * If the catalogue ever outgrows this: move amenities to a `ListingAmenity`
 * join table, express the filter as `amenities: { every: … }`, and only then
 * add `take`/`skip`. Those three changes have to land together.
 * ───────────────────────────────────────────────────────────────────────────
 */
export async function findListings(filters: ListingFilters = {}): Promise<ListingView[]> {
  const {
    city,
    category,
    type,
    maxPrice,
    minCapacity,
    amenities = [],
    sort = "reco",
    q,
    availableFrom,
    availableTo,
  } = filters;

  // Built as a separate object and merged under AND, because the free-text
  // search below sets its own `OR` — spreading it into the visibility predicate
  // would overwrite the `OR` that enforces owner eligibility and turn the
  // search box into a way to surface hidden listings.
  const sqlFilters: Prisma.ListingWhereInput = {};

  if (city && city !== "all") sqlFilters.city = city;
  if (typeof maxPrice === "number") sqlFilters.pricePerNight = { lte: maxPrice };
  if (typeof minCapacity === "number" && minCapacity > 0) {
    sqlFilters.capacity = { gte: minCapacity };
  }
  // Each text condition is its own `OR`, so they are collected here and AND-ed
  // together below — two `OR`s in one object would overwrite each other, and a
  // farm search for «حتا» would quietly become a search for either.
  const textMatches: Prisma.ListingWhereInput[] = [];

  if (q && q.trim()) {
    const term = q.trim();
    // Both languages, always — not just the visitor's current one. Someone
    // reading the English site may well type an Arabic place name they were
    // sent, and the reverse is just as common here. Searching all four columns
    // costs nothing at this catalogue size and removes a whole class of
    // "I searched for it and it wasn't there".
    textMatches.push({
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { nameEn: { contains: term, mode: "insensitive" } },
        { area: { contains: term, mode: "insensitive" } },
        { areaEn: { contains: term, mode: "insensitive" } },
      ],
    });
  }

  // "Farms": the owner named it one, in either language. Name only — an area
  // line like «قرب المزارع» describes the neighbourhood, not the property.
  const listingType = getListingType(type);
  if (listingType) {
    textMatches.push({
      OR: listingType.terms.flatMap((term) => [
        { name: { contains: term, mode: "insensitive" as const } },
        { nameEn: { contains: term, mode: "insensitive" as const } },
      ]),
    });
  }

  if (textMatches.length > 0) sqlFilters.AND = textMatches;

  const rows = await prisma.listing.findMany({
    where: withPublicListingWhere(sqlFilters),
    include: listingInclude,
    orderBy: SORT_ORDER[sort] ?? SORT_ORDER.reco,
  });

  let views = rows.map(toView);

  // Category: same JSON-column constraint as amenities.
  if (category && category !== "all") {
    views = views.filter((v) => v.categoryIds.includes(category));
  }

  // Amenities are AND-ed: "with a pool AND a majlis", matching the design where
  // selecting two chips narrows rather than widens the result set.
  if (amenities.length > 0) {
    views = views.filter((v) => amenities.every((a) => v.amenityIds.includes(a)));
  }

  // Date availability: drop anything with a blocked/booked night in the range.
  if (availableFrom && availableTo) {
    const wanted = nightsInRange(availableFrom, availableTo);
    if (wanted.length > 0) {
      const clashes = await prisma.availability.findMany({
        where: {
          listingId: { in: views.map((v) => v.id) },
          date: { in: wanted },
        },
        select: { listingId: true },
      });
      const busy = new Set(clashes.map((c) => c.listingId));
      views = views.filter((v) => !busy.has(v.id));
    }

    // Free is not enough when the rest house would refuse the stay itself: a
    // one-night Friday search must not list a rest house whose weekend is two
    // nights at least. Its page would open with nothing bookable selected.
    views = views.filter(
      (v) =>
        !breaksWeekendMinimum(availableFrom, availableTo, {
          weekendMinTwoNights: v.weekendMinTwoNights,
          weekendMode: toWeekendMode(v.weekendMode),
        }),
    );
  }

  return views;
}

/**
 * Home page — a random handful of public listings, drawn afresh on every visit.
 *
 * No criteria on purpose: the operator asked for every rest house to get its
 * turn on the front page rather than the same top-rated few. The `featured`
 * flag no longer decides this row.
 *
 * Shuffled in JS over the ids rather than `ORDER BY random()`, which Prisma
 * cannot express; the catalogue is small enough that reading every id is
 * cheaper than a raw query that would have to repeat the public predicate.
 */
export const getRandomListings = cache(async (limit = 4): Promise<ListingView[]> => {
  const ids = (
    await prisma.listing.findMany({ where: withPublicListingWhere({}), select: { id: true } })
  ).map((r) => r.id);

  // Fisher–Yates, stopped after `limit` swaps — every listing equally likely.
  for (let i = 0; i < Math.min(limit, ids.length); i++) {
    const j = i + Math.floor(Math.random() * (ids.length - i));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const picked = ids.slice(0, limit);

  const rows = await prisma.listing.findMany({
    where: withPublicListingWhere({ id: { in: picked } }),
    include: listingInclude,
  });
  // `in` returns rows in whatever order the database likes; keep the draw's.
  const order = new Map(picked.map((id, i) => [id, i]));
  return rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!).map(toView);
});

/**
 * The public detail page.
 *
 * Uses the same predicate as the grid, so a listing that has dropped out of the
 * results because its owner lapsed is *also* a 404 by direct URL. Hiding a
 * listing from the grid while leaving it reachable by slug would not be hiding
 * it at all — the URLs are in the sitemap and in people's history.
 */
export const getListingBySlug = cache(async (slug: string) => {
  const row = await prisma.listing.findFirst({
    where: withPublicListingWhere({ slug }),
    include: {
      ...listingInclude,
      reviews: { where: { published: true }, orderBy: { createdAt: "desc" }, take: 12 },
    },
  });
  if (!row) return null;

  const { reviews, ...rest } = row;
  return { ...toView(rest as ListingRow), reviews };
});

/**
 * Public counts for the home page's hero badge and category tiles.
 *
 * These live here rather than inline in the page for one reason: they are
 * public read paths, and a public read path that builds its own `where` is how
 * an inactive owner's listings leak back into a count. Routing them through the
 * same predicate as everything else makes that impossible by construction.
 */
export const getPublicListingStats = cache(async () => {
  const [total, cities, categoryRows] = await Promise.all([
    prisma.listing.count({ where: publicListingWhere() }),
    prisma.listing
      .findMany({
        where: publicListingWhere(),
        select: { city: true },
        distinct: ["city"],
      })
      .then((r) => r.length),
    // Categories live in a JSON column, so counting them means reading the
    // column and tallying in memory — see the note in `findListings`.
    prisma.listing.findMany({
      where: publicListingWhere(),
      select: { categories: true },
    }),
  ]);

  const perCategory = new Map<string, number>();
  for (const row of categoryRows) {
    for (const id of parseIdList(row.categories)) {
      perCategory.set(id, (perCategory.get(id) ?? 0) + 1);
    }
  }

  return { total, cities, perCategory };
});

/** Public listings by id — for the favourites page, which stores ids locally. */
export async function getPublicListingsByIds(ids: string[]): Promise<ListingView[]> {
  if (ids.length === 0) return [];
  const rows = await prisma.listing.findMany({
    where: withPublicListingWhere({ id: { in: ids } }),
    include: listingInclude,
  });
  return rows.map(toView);
}

/** Slugs for the sitemap — public listings only. */
export async function getPublicListingSlugs(): Promise<{ slug: string; updatedAt: Date }[]> {
  return prisma.listing.findMany({
    where: publicListingWhere(),
    select: { slug: true, updatedAt: true },
  });
}

/** Admin: includes unpublished drafts and every owner's listings. */
export async function getListingById(id: string) {
  const row = await prisma.listing.findUnique({ where: { id }, include: listingInclude });
  return row ? toView(row) : null;
}

/**
 * A single listing scoped to one owner.
 *
 * `ownerId` is part of the WHERE clause, not checked after the read: an owner
 * asking for a listing that isn't theirs gets null, exactly as they would for an
 * id that doesn't exist. That is the difference between "not found" and a
 * confirmation that someone else's listing exists (IDOR).
 */
export async function getOwnerListingById(id: string, ownerId: string) {
  const row = await prisma.listing.findFirst({
    where: { id, ownerId },
    include: listingInclude,
  });
  return row ? toView(row) : null;
}

export async function getAllListingsForAdmin(): Promise<ListingView[]> {
  const rows = await prisma.listing.findMany({
    include: listingInclude,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toView);
}

/** Every listing belonging to one owner — the owner dashboard's grid. */
export async function getListingsForOwner(ownerId: string): Promise<ListingView[]> {
  const rows = await prisma.listing.findMany({
    where: { ownerId },
    include: listingInclude,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toView);
}

/**
 * Slug list, for `uniqueSlug()` when creating or renaming.
 *
 * Retired slugs count as taken. A URL that is still redirecting somewhere must
 * not be handed to a different listing: the live route would win, the redirect
 * row would become a lie, and anyone following an old link would land on a rest
 * house that is not the one they were sent.
 *
 * `exceptId` excludes the listing being saved from *both* tables, not just its
 * current slug. That is what lets a rename be undone — rename «الرمال» to
 * «الكثبان» and back, and the listing gets its original URL (and its original
 * search ranking) rather than «الرمال-2», because its own retired row does not
 * block it.
 */
export async function getTakenSlugs(exceptId?: string): Promise<string[]> {
  const [live, retired] = await Promise.all([
    prisma.listing.findMany({
      where: exceptId ? { id: { not: exceptId } } : undefined,
      select: { slug: true },
    }),
    prisma.listingSlug.findMany({
      where: exceptId ? { listingId: { not: exceptId } } : undefined,
      select: { slug: true },
    }),
  ]);
  return [...live, ...retired].map((r) => r.slug);
}

/**
 * "This URL is not a listing — was it one?"
 *
 * Returns the slug the retired one now points at, or null. The detail page
 * calls this before giving up and 404-ing, and redirects when it gets an
 * answer, so a rename moves a page instead of deleting it.
 *
 * Request-cached like `getListingBySlug`, because both `generateMetadata` and
 * the page body ask the same question on the same request.
 *
 * The public predicate is applied to the *destination*, deliberately. Without
 * it a retired URL belonging to an unpublished listing — or to one hidden
 * because its owner lapsed — would redirect to a page that then 404s, which is
 * a worse answer than the 404 it replaced and, for a suspended owner, a way to
 * confirm the listing still exists.
 */
export const findListingSlugMove = cache(async (retiredSlug: string): Promise<string | null> => {
  const row = await prisma.listingSlug.findFirst({
    where: { slug: retiredSlug, listing: { is: publicListingWhere() } },
    select: { listing: { select: { slug: true } } },
  });
  // A slug that redirects to itself is not a move; returning it would be a loop.
  const current = row?.listing.slug ?? null;
  return current === retiredSlug ? null : current;
});

/**
 * The canonical slug behind a /r/<shortId> share link.
 *
 * Same public predicate as every other read path: a short link to a listing
 * whose owner has lapsed 404s exactly as the listing's own URL does, rather
 * than becoming a side door into hidden inventory.
 */
export async function getPublicSlugByShortId(shortId: string): Promise<string | null> {
  const row = await prisma.listing.findFirst({
    where: withPublicListingWhere({ shortId }),
    select: { slug: true },
  });
  return row?.slug ?? null;
}

/* -------------------------------------------------------------------------- */
/* Availability                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Unavailable days for a listing, as a Set of ISO dates.
 *
 * Only from today forward: past days are already unselectable and loading years
 * of history would bloat the payload for no benefit.
 */
export async function getUnavailableDates(
  listingId: string,
  fromISO: ISODate = todayISO(),
): Promise<Set<ISODate>> {
  const rows = await prisma.availability.findMany({
    where: { listingId, date: { gte: fromISO } },
    select: { date: true },
  });
  return new Set(rows.map((r) => r.date));
}

/**
 * Admin calendar: the status too, to tell the three kinds of closed day apart.
 *
 * One day can now carry more than one row — an owner block and an imported
 * Airbnb hold are independent reasons and each owns its own row — so this
 * collapses them to the single status the cell should display, by precedence:
 *
 *     BOOKED > EXTERNAL > BLOCKED
 *
 * Ordered by how much the operator is *not* allowed to do about it. A confirmed
 * booking on this platform is the strongest claim and the one whose cell must
 * say "cancel the booking to release this". An imported hold is next: also not
 * removable here, but for a different reason and with a different remedy (do it
 * on Airbnb). An owner block is last because it is the only one a click can
 * clear — and showing that affordance on a day that is really sold elsewhere is
 * the one mistake this ordering exists to prevent.
 */
export async function getAvailabilityMap(
  listingId: string,
): Promise<Map<ISODate, AvailabilityStatus>> {
  const rows = await prisma.availability.findMany({
    where: { listingId },
    select: { date: true, status: true },
  });

  const rank: Record<string, number> = { BLOCKED: 0, EXTERNAL: 1, BOOKED: 2 };
  const map = new Map<ISODate, AvailabilityStatus>();

  for (const row of rows) {
    const status = (isAvailabilityStatus(row.status) ? row.status : "BLOCKED") as AvailabilityStatus;
    const current = map.get(row.date);
    if (!current || rank[status] > rank[current]) map.set(row.date, status);
  }

  return map;
}

function isAvailabilityStatus(value: string): value is AvailabilityStatus {
  return (AVAILABILITY_STATUSES as readonly string[]).includes(value);
}

/* -------------------------------------------------------------------------- */
/* Special days                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The nights this listing charges its occasion rate for, as date → the
 * occasion's name and that night's own rate (null → the listing's
 * `holidayPrice`).
 *
 * A Map rather than a Set so the price breakdown can name the occasion instead
 * of showing an unexplained higher figure — see `nightRate` in src/lib/pricing.ts.
 *
 * ─── Bounded by a range on purpose ──────────────────────────────────────────
 * `from`/`to` are half-open and match the stay being priced, so the server-side
 * quote in `createBookingRequest` loads only the nights it is actually charging
 * for. An owner may mark years of Eids ahead; pulling all of them to price a
 * two-night stay would grow without bound as the listing ages.
 *
 * Omit the range and it returns everything from today forward, which is what
 * the calendar and the listing page want.
 */
export async function getSpecialDays(
  listingId: string,
  from: ISODate = todayISO(),
  to?: ISODate,
): Promise<Map<ISODate, SpecialDayInfo>> {
  const rows = await prisma.specialDay.findMany({
    where: {
      listingId,
      // Lexicographic comparison is correct for YYYY-MM-DD — the same property
      // the rest of this codebase's date handling relies on.
      date: to ? { gte: from, lt: to } : { gte: from },
    },
    select: { date: true, label: true, price: true },
    orderBy: { date: "asc" },
  });

  return new Map(rows.map((r) => [r.date, { label: r.label, price: r.price }]));
}

/**
 * Whether every night of a stay is free. Re-checked server-side at submit time,
 * because the visitor's calendar could be minutes stale by the time they send.
 */
export async function isRangeAvailable(
  listingId: string,
  checkIn: ISODate,
  checkOut: ISODate,
  dayUse = false,
): Promise<boolean> {
  // `occupiedDays`, not `nightsInRange`: a day-use stay has zero nights, so the
  // night-based helper returns an empty list and the guard below would report
  // "available" for a day that is fully booked. See src/lib/dates.ts.
  const days = occupiedDays(checkIn, checkOut, dayUse);

  // Still false for an empty list, which now means only one thing: an overnight
  // range with no nights in it. That is not an available stay, it is not a stay.
  if (days.length === 0) return false;

  const clash = await prisma.availability.findFirst({
    where: { listingId, date: { in: days } },
    select: { id: true },
  });
  return clash === null;
}
