import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AvailabilityCalendar,
  canCheckOutOn,
  canStartStayOn,
  nextRange,
  type DateRange,
} from "@/components/listing/availability-calendar";
import { breaksWeekendMinimum, type WeekendMinimumRule } from "@/lib/weekend-minimum";
import { ar } from "@/lib/i18n/ar";
import { addDays, dayOfWeek, todayISO, type ISODate } from "@/lib/dates";
import { createListing, prisma, resetDatabase, seedSettings } from "./db";
import { humanCheckFields } from "./human-check";
import { resetRateLimits, resetSpentChallenges } from "@/lib/security";
import { findListings } from "@/lib/listings";

/**
 * «الويكند ليلتين على الأقل». Owners asked for it in these words: "if he
 * picks Friday night he has to take Saturday night with it; the booking is two
 * nights at least". See src/lib/weekend-minimum.ts for the rule itself.
 */

vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

vi.mock("@/lib/i18n/server", async () => {
  const { ar } = await import("@/lib/i18n/ar");
  return {
    getLocale: async () => "ar",
    getT: async () => ar,
    getDir: async () => "rtl",
    getI18n: async () => ({ locale: "ar", t: ar, dir: "rtl" }),
  };
});

// A fixed week for the pure cases. 2027-01-07 is a Thursday.
const THU = "2027-01-07";
const FRI = "2027-01-08";
const SAT = "2027-01-09";
const SUN = "2027-01-10";
const MON = "2027-01-11";
const WED = "2027-01-06";

const shortRule: WeekendMinimumRule = { weekendMinTwoNights: true, weekendMode: "short" };
const longRule: WeekendMinimumRule = { weekendMinTwoNights: true, weekendMode: "long" };
const none = new Set<ISODate>();

/**
 * A Friday at least a week from today, so a stay there is bookable, with the
 * Monday before it and the Saturday after it in the same month. A one-month
 * calendar then shows all three, and each day number appears once.
 */
function nextFriday(): ISODate {
  let day = addDays(todayISO(), 7);
  while (dayOfWeek(day) !== 5 || addDays(day, -4).slice(0, 7) !== addDays(day, 1).slice(0, 7)) {
    day = addDays(day, 1);
  }
  return day;
}

describe("breaksWeekendMinimum", () => {
  it("lets every stay through while the switch is off", () => {
    const off: WeekendMinimumRule = { weekendMinTwoNights: false, weekendMode: "short" };
    expect(breaksWeekendMinimum(FRI, SAT, off)).toBe(false);
    expect(breaksWeekendMinimum(THU, SAT, off)).toBe(false);
  });

  it("refuses a single weekend night", () => {
    expect(breaksWeekendMinimum(FRI, SAT, shortRule)).toBe(true);
    expect(breaksWeekendMinimum(SAT, SUN, shortRule)).toBe(true);
  });

  it("refuses a stay whose last night is Friday, however long", () => {
    // Two nights, but Saturday is left behind.
    expect(breaksWeekendMinimum(THU, SAT, shortRule)).toBe(true);
    expect(breaksWeekendMinimum(WED, SAT, shortRule)).toBe(true);
  });

  it("allows Friday with Saturday, a Saturday stay of two, and weekdays", () => {
    expect(breaksWeekendMinimum(FRI, SUN, shortRule)).toBe(false);
    expect(breaksWeekendMinimum(THU, SUN, shortRule)).toBe(false);
    expect(breaksWeekendMinimum(SAT, MON, shortRule)).toBe(false);
    expect(breaksWeekendMinimum(THU, FRI, shortRule)).toBe(false);
    expect(breaksWeekendMinimum(SUN, MON, shortRule)).toBe(false);
  });

  it("follows the listing's own weekend: Sunday counts on a long weekend", () => {
    expect(breaksWeekendMinimum(SUN, MON, longRule)).toBe(true);
    expect(breaksWeekendMinimum(SAT, MON, longRule)).toBe(false);
    expect(breaksWeekendMinimum(FRI, SAT, longRule)).toBe(true);
  });

  it("has nothing to say about a range with no nights", () => {
    expect(breaksWeekendMinimum(FRI, FRI, shortRule)).toBe(false);
  });
});

describe("the calendar's tap rules with the switch on", () => {
  it("does not offer Saturday as the check-out of a Friday check-in", () => {
    expect(canCheckOutOn(FRI, SAT, none, shortRule)).toBe(false);
    expect(canCheckOutOn(FRI, SUN, none, shortRule)).toBe(true);
    // Not even as the morning of a closed day.
    expect(canCheckOutOn(FRI, SAT, new Set([SAT]), shortRule)).toBe(false);
  });

  it("ignores the Saturday tap rather than restarting from it", () => {
    const pending: DateRange = { checkIn: FRI, checkOut: null };
    expect(nextRange(pending, SAT, none, shortRule)).toBeNull();
    expect(nextRange(pending, SUN, none, shortRule)).toEqual({ checkIn: FRI, checkOut: SUN });
    expect(nextRange({ checkIn: THU, checkOut: null }, SAT, none, shortRule)).toBeNull();
  });

  it("does not let a stay begin where no allowed stay can", () => {
    const satTaken = new Set([SAT]);
    // Friday's only stay would be the single night the owner refuses.
    expect(canStartStayOn(FRI, satTaken, shortRule)).toBe(false);
    expect(nextRange({ checkIn: null, checkOut: null }, FRI, satTaken, shortRule)).toBeNull();
    // Leaving on the morning of a closed Sunday is still a two-night weekend.
    expect(canStartStayOn(FRI, new Set([SUN]), shortRule)).toBe(true);
    // A Thursday can always be one night on its own.
    expect(canStartStayOn(THU, new Set([FRI]), shortRule)).toBe(true);
  });

  it("still sells Thursday on its own when Friday is taken", () => {
    expect(nextRange({ checkIn: THU, checkOut: null }, FRI, new Set([FRI]), shortRule)).toEqual({
      checkIn: THU,
      checkOut: FRI,
    });
  });

  it("changes nothing with the switch off", () => {
    expect(nextRange({ checkIn: FRI, checkOut: null }, SAT, none)).toEqual({
      checkIn: FRI,
      checkOut: SAT,
    });
    expect(canStartStayOn(FRI, new Set([SAT]))).toBe(true);
  });
});

describe("the calendar renders the rule", () => {
  const fri = nextFriday();
  const sat = addDays(fri, 1);

  /**
   * The <button …> opening tag for one day. One month is rendered, the one the
   * selection starts in (see `nextFriday`), so the day number is unique. The
   * aria-label is the day number plus a " — <note>" for each state.
   */
  function cell(iso: ISODate, value: DateRange, opts: { on?: boolean; taken?: ISODate[] } = {}) {
    const html = renderToStaticMarkup(
      <AvailabilityCalendar
        unavailableDates={opts.taken ?? []}
        value={value}
        onChange={() => {}}
        months={1}
        weekendMinTwoNights={opts.on ?? true}
      />,
    );
    const day = Number(iso.slice(8));
    const tags = html.match(new RegExp(`<button[^>]*aria-label="${day}(?: — [^"]*)?"[^>]*>`, "g"));
    expect(tags).toHaveLength(1);
    return tags![0];
  }

  it("mutes Saturday once Friday is the check-in, and names the rule", () => {
    const tag = cell(sat, { checkIn: fri, checkOut: null });
    expect(tag).toContain(ar.listing.weekendMinDay);
    expect(tag).toMatch(/\sdisabled=""/);
  });

  it("leaves Saturday tappable with the switch off", () => {
    const tag = cell(sat, { checkIn: fri, checkOut: null }, { on: false });
    expect(tag).not.toContain(ar.listing.weekendMinDay);
    expect(tag).not.toMatch(/\sdisabled=""/);
  });

  it("mutes a Friday whose Saturday is taken, as the start of a new stay", () => {
    // A finished Monday stay anchors the calendar on Friday's month. A tap on
    // Friday would start over from it, and nothing allowed can start there.
    const monday = addDays(fri, -4);
    const tag = cell(fri, { checkIn: monday, checkOut: addDays(monday, 1) }, { taken: [sat] });
    expect(tag).toContain(ar.listing.weekendMinDay);
    expect(tag).toMatch(/\sdisabled=""/);
  });
});

/* ----------------------------------------------------------- the server ---- */

describe("createBookingRequest and the search", () => {
  beforeEach(async () => {
    await resetDatabase();
    await seedSettings({ serviceFeePercent: 0, depositPercent: 30 });
    resetRateLimits();
    resetSpentChallenges();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  function form(listingId: string, checkIn: string, checkOut: string, extra: Record<string, string> = {}) {
    const fd = new FormData();
    fd.set("listingId", listingId);
    fd.set("checkIn", checkIn);
    fd.set("checkOut", checkOut);
    fd.set("guests", "10");
    fd.set("customerName", "Khalid Al Mansouri");
    fd.set("customerPhone", extra.customerPhone ?? "+971502148890");
    fd.set("customerEmail", "");
    fd.set("notes", "");
    for (const [k, v] of Object.entries(extra)) fd.set(k, v);
    for (const [k, v] of Object.entries(humanCheckFields("booking"))) fd.set(k, v);
    return fd;
  }

  it("refuses a lone Friday night and accepts Friday with Saturday", async () => {
    const listing = await createListing({ weekendMinTwoNights: true });
    const fri = nextFriday();
    const { createBookingRequest } = await import("@/app/actions/booking");

    const lone = await createBookingRequest(form(listing.id, fri, addDays(fri, 1)));
    expect(lone).toEqual({ ok: false, error: ar.validation.weekendMinTwoNights });

    const thuToSat = await createBookingRequest(
      form(listing.id, addDays(fri, -1), addDays(fri, 1), { customerPhone: "+971502148891" }),
    );
    expect(thuToSat.ok).toBe(false);

    const weekend = await createBookingRequest(
      form(listing.id, fri, addDays(fri, 2), { customerPhone: "+971502148892" }),
    );
    expect(weekend.ok).toBe(true);
    expect(await prisma.bookingRequest.count()).toBe(1);
  });

  it("leaves a rest house with the switch off exactly as it was", async () => {
    const listing = await createListing();
    const fri = nextFriday();
    const { createBookingRequest } = await import("@/app/actions/booking");
    expect((await createBookingRequest(form(listing.id, fri, addDays(fri, 1)))).ok).toBe(true);
  });

  it("does not apply to a day booking", async () => {
    const listing = await createListing({
      weekendMinTwoNights: true,
      dayUsePrice: 300,
      dayUseWeekendPrice: 400,
    });
    const fri = nextFriday();
    const { createBookingRequest } = await import("@/app/actions/booking");
    const result = await createBookingRequest(form(listing.id, fri, fri, { dayUse: "on" }));
    expect(result.ok).toBe(true);
  });

  it("keeps the rest house out of a one-night weekend search", async () => {
    const strict = await createListing({ name: "Strict", weekendMinTwoNights: true });
    const relaxed = await createListing({ name: "Relaxed" });
    const fri = nextFriday();

    const oneNight = await findListings({ availableFrom: fri, availableTo: addDays(fri, 1) });
    expect(oneNight.map((l) => l.id)).toEqual(expect.arrayContaining([relaxed.id]));
    expect(oneNight.map((l) => l.id)).not.toContain(strict.id);

    const twoNights = await findListings({ availableFrom: fri, availableTo: addDays(fri, 2) });
    expect(twoNights.map((l) => l.id)).toEqual(expect.arrayContaining([relaxed.id, strict.id]));
  });
});
