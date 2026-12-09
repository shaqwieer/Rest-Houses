"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { DateRange } from "./availability-calendar";
import {
  dayUseRate,
  multiNightOffer,
  nightRate,
  quote,
  type Quote,
  type SpecialDayInfo,
  type SpecialDays,
} from "@/lib/pricing";
import { track } from "@/lib/tracking-events";
import { breaksWeekendMinimum } from "@/lib/weekend-minimum";
import type { ISODate, WeekendMode } from "@/lib/dates";

/**
 * Shared booking selection for the listing detail page.
 *
 * The calendar sits in the main column while the price card sits in the sticky
 * sidebar, so they need one source of truth for the selected range and guest
 * count. A context provider keeps that state in the browser without forcing the
 * *rest* of the page — description, amenities, reviews, structured data — to
 * become client components: server-rendered content passes straight through as
 * `children`.
 *
 * The quote is derived here rather than in either consumer, so the total in the
 * sidebar and the total carried into the booking form can't disagree.
 *
 * ─── Two kinds of stay ───────────────────────────────────────────────────────
 * `stayType` is the mode the whole page runs in:
 *
 *   "overnight" — the original behaviour. Two clicks on the calendar pick a
 *                 check-in and a check-out, and the quote is per night.
 *   "dayUse"    — حجز بدون مبيت. ONE click picks the day; check-in and check-out
 *                 are the same date, there are no nights, and the quote comes
 *                 from the listing's day rate.
 *
 * Holding it here rather than on the calendar is what lets the price card, the
 * mobile bar and the link into the booking form all agree about which kind of
 * booking is being made — they read one flag instead of each inferring it from
 * whether the two dates happen to be equal, which is also what an incomplete
 * overnight selection looks like.
 *
 * The mode is only offered when the listing actually has a day rate;
 * `dayUseAvailable` carries that decision down from the server so no component
 * has to re-derive "is 0 the same as not offered" (it is — see
 * `Listing.dayUsePrice` in prisma/schema.prisma).
 */

export type StayType = "overnight" | "dayUse";

type BookingContextValue = {
  range: DateRange;
  setRange: (r: DateRange) => void;
  stayType: StayType;
  setStayType: (t: StayType) => void;
  /** False when this listing has no day rate — the toggle is not rendered. */
  dayUseAvailable: boolean;
  /**
   * True when the listing takes day bookings on weekdays but has no weekend day
   * rate — the calendar then greys out its weekend days in day-use mode, and
   * the guest is told why rather than left to guess.
   */
  dayUseWeekdaysOnly: boolean;
  guests: number;
  setGuests: (n: number) => void;
  /** null until the selection is complete for the current stay type. */
  currentQuote: Quote | null;
  unavailableDates: ISODate[];
  /** Query string for the booking page, e.g. "?from=…&to=…&guests=30". */
  bookingQuery: string;
  /** True once the selection is enough to send a request. */
  ready: boolean;
  /**
   * The listing's weekend, passed down so the calendar shades the same days the
   * quote charges the weekend rate for. Held here rather than threaded through
   * `BookingCard` into `AvailabilityCalendar` by hand, because the calendar is
   * two components below the only place that knows it.
   */
  weekendMode: WeekendMode;
  /**
   * «الويكند ليلتين على الأقل» — `Listing.weekendMinTwoNights`. The calendar
   * reads it so it never offers a stay the server would refuse for it.
   */
  weekendMinTwoNights: boolean;
  /**
   * The occasion nights this listing charges its holiday rate for, so the
   * calendar can mark them and the preview can price them.
   *
   * A PREVIEW ONLY. `createBookingRequest` re-reads these from the database for
   * the listing and range being booked and ignores whatever the browser had —
   * see the authority note at the top of src/lib/pricing.ts. Nothing here is
   * trusted for the stored total.
   */
  specialDays: SpecialDays;
  /**
   * The two-nights-or-more rates a guest will be charged, so the calendar can
   * advertise the offer before anything is picked. null = not offered. See
   * `multiNightOffer` in src/lib/pricing.ts.
   */
  multiNightOffer: { weekday: number; weekend: number } | null;
  /**
   * What one calendar day costs in the current stay type, shown under the day
   * number in each cell. The same `nightRate` / `dayUseRate` the quote walks,
   * so the figure in a cell is exactly what that night adds to the total —
   * inside a selected stay long enough for the multi-night rate, the
   * discounted figure, read straight off the quote.
   */
  priceFor: (iso: ISODate) => number;
};

const BookingContext = createContext<BookingContextValue | null>(null);

export function BookingProvider({
  slug,
  listingName,
  unavailableDates,
  pricePerNight,
  weekendPrice,
  weekendMode,
  weekendMinTwoNights,
  holidayPrice,
  multiNightPrice,
  multiNightWeekendPrice,
  specialDays,
  dayUsePrice,
  dayUseWeekendPrice,
  serviceFeePercent,
  depositPercent,
  capacity,
  initialRange,
  initialGuests,
  children,
}: {
  /** This listing's slug and name — the label on the availability event. */
  slug: string;
  listingName: string;
  unavailableDates: ISODate[];
  pricePerNight: number;
  weekendPrice: number;
  weekendMode: WeekendMode;
  weekendMinTwoNights: boolean;
  holidayPrice: number;
  multiNightPrice: number;
  multiNightWeekendPrice: number;
  /** Serialised as pairs: a Map cannot cross the server/client boundary. */
  specialDays: [ISODate, SpecialDayInfo][];
  dayUsePrice: number;
  dayUseWeekendPrice: number;
  serviceFeePercent: number;
  depositPercent: number;
  capacity: number;
  /**
   * A stay the guest already searched for — the dates and head count from a
   * results page, carried in on the card link. The page checks the range is
   * still open before passing it; anything it could not vouch for arrives as
   * undefined and the calendar starts empty, as it always did.
   */
  initialRange?: { checkIn: ISODate; checkOut: ISODate };
  initialGuests?: number;
  children: React.ReactNode;
}) {
  const [range, setRangeState] = useState<DateRange>(
    () => initialRange ?? { checkIn: null, checkOut: null },
  );
  const [stayType, setStayTypeState] = useState<StayType>("overnight");
  // Default to a sensible share of the venue rather than 1 — these are group
  // venues, and the design's mock shows "٣٠ ضيفًا" pre-filled.
  const [guests, setGuests] = useState(() =>
    initialGuests
      ? Math.min(capacity, Math.max(1, Math.floor(initialGuests)))
      : Math.min(capacity, Math.max(1, Math.round(capacity / 2))),
  );

  const dayUseAvailable = dayUsePrice > 0;
  const dayUseWeekdaysOnly = dayUseAvailable && dayUseWeekendPrice <= 0;

  // Rebuilt from the serialised pairs. A Map cannot cross the server/client
  // boundary, and rebuilding it once here beats doing it inside the quote memo,
  // which would make a fresh Map on every keystroke and defeat the memo.
  const specialDayMap = useMemo(() => new Map(specialDays), [specialDays]);

  const offer = useMemo(
    () => multiNightOffer({ pricePerNight, weekendPrice, multiNightPrice, multiNightWeekendPrice }),
    [pricePerNight, weekendPrice, multiNightPrice, multiNightWeekendPrice],
  );

  const setStayType = useCallback((next: StayType) => {
    setStayTypeState(next);
    // Switching mode clears the dates. A range picked as an overnight stay
    // ("the 4th to the 7th") is not a day booking, and silently reinterpreting
    // it as "the 4th" would quietly change what the guest asked for while the
    // price on screen changed under them. Starting over is one extra tap and
    // leaves no room for that.
    setRangeState({ checkIn: null, checkOut: null });
  }, []);

  const isDayUse = stayType === "dayUse";

  const setRange = useCallback(
    (next: DateRange) => {
      // In day-use mode a single click is the whole selection, so check-out is
      // pinned to check-in here — one place, rather than trusting every caller
      // to remember. That equality is exactly what the server then requires.
      if (isDayUse) {
        setRangeState({ checkIn: next.checkIn, checkOut: next.checkIn });
        // A day booking is complete on the first click, so this is the moment
        // the guest asked "is it free". See the note below.
        if (next.checkIn) track("AvailabilityCheck", { id: slug, name: listingName });
        return;
      }
      setRangeState(next);

      /**
       * The plan's "Availability Check", reported here because this callback is
       * the one funnel every calendar click goes through — the sidebar card and
       * the mobile bar both read this provider rather than holding their own
       * selection.
       *
       * Only a COMPLETE range counts. An overnight selection takes two clicks,
       * and the first one is a guest who has not yet asked a question anybody
       * can answer. Firing on it would report roughly twice as many checks as
       * happened and teach every optimiser to buy the wrong half of them.
       *
       * Not de-duplicated: a guest who tries three different weekends really
       * did check availability three times, which is exactly the signal a
       * remarketing audience of "started looking at dates" wants.
       */
      if (next.checkIn && next.checkOut) {
        track("AvailabilityCheck", { id: slug, name: listingName });
      }
    },
    [isDayUse, slug, listingName],
  );

  // The calendar never builds a stay the weekend rule refuses, and the page
  // only carries one in when it passes. This is the backstop behind both: a
  // refused stay gets no quote and no button to the booking form, which would
  // only refuse it again.
  const refusedByWeekendRule =
    !isDayUse &&
    Boolean(range.checkIn && range.checkOut) &&
    breaksWeekendMinimum(range.checkIn!, range.checkOut!, { weekendMinTwoNights, weekendMode });

  const ready = isDayUse
    ? Boolean(range.checkIn)
    : Boolean(range.checkIn && range.checkOut) && !refusedByWeekendRule;

  const currentQuote = useMemo(() => {
    if (!range.checkIn) return null;
    if (!isDayUse && !range.checkOut) return null;
    if (refusedByWeekendRule) return null;

    return quote({
      checkIn: range.checkIn,
      // Same day on the day-use path, which is what `quote` prices from.
      checkOut: isDayUse ? range.checkIn : range.checkOut!,
      pricePerNight,
      weekendPrice,
      weekendMode,
      holidayPrice,
      multiNightPrice,
      multiNightWeekendPrice,
      specialDays: specialDayMap,
      serviceFeePercent,
      depositPercent,
      dayUse: isDayUse,
      dayUsePrice,
      dayUseWeekendPrice,
    });
  }, [
    range,
    isDayUse,
    pricePerNight,
    weekendPrice,
    weekendMode,
    holidayPrice,
    multiNightPrice,
    multiNightWeekendPrice,
    specialDayMap,
    dayUsePrice,
    dayUseWeekendPrice,
    serviceFeePercent,
    depositPercent,
    refusedByWeekendRule,
  ]);

  // The nights of the selected stay at what the quote charged for them. A cell
  // outside the stay has no stay length to price against, so it shows the night
  // on its own — the figure a guest starting a new selection there would pay.
  const quotedNights = useMemo(
    () =>
      new Map(
        (currentQuote && !currentQuote.dayUse ? currentQuote.breakdown : []).map((n) => [
          n.date,
          n.amount,
        ]),
      ),
    [currentQuote],
  );

  const priceFor = useCallback(
    (iso: ISODate) =>
      isDayUse
        ? dayUseRate({ dayUsePrice, dayUseWeekendPrice, weekendMode }, iso)
        : (quotedNights.get(iso) ??
          nightRate({ pricePerNight, weekendPrice, holidayPrice, weekendMode }, iso, specialDayMap)
            .amount),
    [
      isDayUse,
      dayUsePrice,
      dayUseWeekendPrice,
      pricePerNight,
      weekendPrice,
      holidayPrice,
      weekendMode,
      specialDayMap,
      quotedNights,
    ],
  );

  const bookingQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (range.checkIn) p.set("from", range.checkIn);
    // Always sent, and equal to `from` for a day booking — the booking page
    // reads both and re-derives nothing.
    if (isDayUse ? range.checkIn : range.checkOut) {
      p.set("to", isDayUse ? range.checkIn! : range.checkOut!);
    }
    if (isDayUse) p.set("dayUse", "1");
    p.set("guests", String(guests));
    return `?${p.toString()}`;
  }, [range, guests, isDayUse]);

  const value = useMemo<BookingContextValue>(
    () => ({
      range,
      setRange,
      stayType,
      setStayType,
      dayUseAvailable,
      dayUseWeekdaysOnly,
      guests,
      setGuests: (n) => setGuests(Math.min(Math.max(1, n), capacity)),
      currentQuote,
      unavailableDates,
      bookingQuery,
      ready,
      weekendMode,
      weekendMinTwoNights,
      specialDays: specialDayMap,
      multiNightOffer: offer,
      priceFor,
    }),
    [
      range,
      setRange,
      stayType,
      setStayType,
      dayUseAvailable,
      dayUseWeekdaysOnly,
      guests,
      currentQuote,
      unavailableDates,
      bookingQuery,
      ready,
      capacity,
      weekendMode,
      weekendMinTwoNights,
      specialDayMap,
      offer,
      priceFor,
    ],
  );

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking(): BookingContextValue {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error("useBooking must be used inside <BookingProvider>");
  return ctx;
}
