"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Icon } from "@/components/ui/icon";
import { useLocale } from "@/lib/i18n/provider";
import { arNum } from "@/lib/format";
import { dayNames, dayNamesShort } from "@/lib/constants";
import type { SpecialDays } from "@/lib/pricing";
import { breaksWeekendMinimum, type WeekendMinimumRule } from "@/lib/weekend-minimum";
import {
  addDays,
  arMonthLabel,
  buildMonthGrid,
  DEFAULT_WEEKEND_MODE,
  nightsInRange,
  parseISODate,
  shiftMonth,
  todayISO,
  type ISODate,
  type WeekendMode,
} from "@/lib/dates";

/**
 * Guest-facing availability calendar with range selection.
 *
 * Unavailable days come from the server as ISO date strings, so a day the owner
 * blocked is the *same* day for every visitor regardless of timezone — see the
 * header comment in src/lib/dates.ts for why this matters.
 *
 * Selection rules, matching the design:
 *   • first click sets check-in, second sets check-out
 *   • clicking a day at or before the current check-in restarts the selection
 *   • a range containing any unavailable night is rejected (you can't book
 *     around a booked night)
 *   • an unavailable day can still END a stay — see `canCheckOutOn`
 *   • on a listing with «الويكند ليلتين على الأقل» switched on, a stay the
 *     server would refuse for it is never offered (src/lib/weekend-minimum.ts)
 */

export type DateRange = { checkIn: ISODate | null; checkOut: ISODate | null };

/** Every night of the stay is free. The check-out day is not one of them. */
function nightsFree(checkIn: ISODate, checkOut: ISODate, unavailable: ReadonlySet<ISODate>) {
  return !nightsInRange(checkIn, checkOut).some((d) => unavailable.has(d));
}

/**
 * Can a stay that began on `checkIn` end on `iso`?
 *
 * True when every night in between is free. The check-out day itself is NOT
 * one of those nights (see `nightsInRange`), so it does not matter whether it
 * is free. That is the whole point. An owner who blocks the 14th has closed
 * the night of the 14th, check-in 14 / check-out 15, and nothing stops a guest
 * staying the 13th and leaving on the morning of the 14th. The server has
 * always agreed (`isRangeAvailable` walks the same nights). It was only the
 * calendar that disabled the 14th's cell, so the guest could never click it.
 *
 * With a weekend rule, the stay must also be one that rule allows: a Friday
 * check-in cannot end on Saturday, free or not.
 */
export function canCheckOutOn(
  checkIn: ISODate,
  iso: ISODate,
  unavailable: ReadonlySet<ISODate>,
  rule?: WeekendMinimumRule,
): boolean {
  return (
    iso > checkIn &&
    nightsFree(checkIn, iso, unavailable) &&
    !(rule && breaksWeekendMinimum(checkIn, iso, rule))
  );
}

/**
 * Can a stay begin on `iso` at all?
 *
 * Without a weekend rule, any free day can: one night is always a stay. With
 * one, a free Friday whose Saturday is taken cannot, because the only stay it
 * could start is the single night the owner refuses. Letting the guest pick it
 * would leave them looking for a check-out that does not exist.
 *
 * The search looks a week ahead, which is longer than any stay the rule needs
 * to find an allowed check-out (two nights). It stops at the first taken night
 * on its own, since no stay can sleep through one.
 */
export function canStartStayOn(
  iso: ISODate,
  unavailable: ReadonlySet<ISODate>,
  rule?: WeekendMinimumRule,
): boolean {
  if (unavailable.has(iso)) return false;
  if (!rule?.weekendMinTwoNights) return true;
  for (let n = 1; n <= 7; n++) {
    if (canCheckOutOn(iso, addDays(iso, n), unavailable, rule)) return true;
  }
  return false;
}

/**
 * What one tap on `iso` does to the overnight selection. Returns null when the
 * tap should be ignored.
 *
 * Kept pure, outside the component, so the rules can be tested without a DOM.
 *
 *   • an unavailable day is only ever a check-out, never a check-in: it
 *     completes the range when it can (`canCheckOutOn`), and is otherwise
 *     ignored — including a second tap on it once the range is complete, which
 *     would otherwise fall into "start over" and put the check-in on a closed
 *     night
 *   • no selection yet, or a complete range → start over from this day
 *   • a tap at or before the check-in restarts rather than inverting the range
 *   • a range that would span an unavailable night restarts from this day
 *   • a range the weekend rule refuses, with every night free, is ignored.
 *     The guest meant that tap as the check-out. Restarting from it would turn
 *     a Friday check-in plus a Saturday tap into a Saturday check-in.
 *   • a restart never lands on a day no allowed stay can begin on
 *     (`canStartStayOn`)
 */
export function nextRange(
  value: DateRange,
  iso: ISODate,
  unavailable: ReadonlySet<ISODate>,
  rule?: WeekendMinimumRule,
): DateRange | null {
  const { checkIn, checkOut } = value;

  if (unavailable.has(iso)) {
    return checkIn && canCheckOutOn(checkIn, iso, unavailable, rule)
      ? { checkIn, checkOut: iso }
      : null;
  }

  const restart = canStartStayOn(iso, unavailable, rule) ? { checkIn: iso, checkOut: null } : null;

  if (!checkIn || checkOut) return restart;
  if (iso <= checkIn) return restart;
  if (canCheckOutOn(checkIn, iso, unavailable, rule)) return { checkIn, checkOut: iso };
  if (nightsFree(checkIn, iso, unavailable)) return null; // too short for the weekend rule
  return restart;
}

export function AvailabilityCalendar({
  unavailableDates,
  value,
  onChange,
  /** Number of months to render side by side from `md:` up. */
  months = 1,
  /**
   * Single-day selection, for a day booking (حجز بدون مبيت).
   *
   * One click completes the selection: the day becomes both check-in and
   * check-out. The two-click range logic below is skipped entirely rather than
   * being coaxed into producing an equal pair — a "range" of one day would
   * otherwise be indistinguishable from a half-finished overnight selection,
   * and the prompt at the bottom would keep asking for a check-out that is
   * never coming.
   */
  singleDay = false,
  /**
   * The listing's weekend, so the shaded cells are the days it actually charges
   * the weekend rate for. A Sharjah listing prices Friday as a weekend night;
   * leaving Friday plain here while the sidebar quotes the weekend rate for it
   * is the page contradicting itself in front of the guest.
   */
  weekendMode = DEFAULT_WEEKEND_MODE,
  /**
   * Nights the owner marked as a big occasion, date → occasion name and rate.
   *
   * Shown so a guest learns *before* picking the dates that Eid costs more,
   * rather than watching the total jump once the range is set. The rate itself
   * is applied by `quote()`; this only marks the cells.
   */
  specialDays,
  /**
   * What a day costs, printed under its number so a guest can see the price
   * of each night before choosing — the weekend and occasion nights included.
   * Omitted, the cells show the day number alone.
   */
  priceFor,
  /**
   * «الويكند ليلتين على الأقل» — `Listing.weekendMinTwoNights`. Overnight mode
   * only: a day booking has no night for the rule to count.
   */
  weekendMinTwoNights = false,
}: {
  unavailableDates: ISODate[];
  value: DateRange;
  onChange: (next: DateRange) => void;
  months?: number;
  singleDay?: boolean;
  weekendMode?: WeekendMode;
  specialDays?: SpecialDays;
  priceFor?: (iso: ISODate) => number;
  weekendMinTwoNights?: boolean;
}) {
  const today = todayISO();
  const unavailable = useMemo(() => new Set(unavailableDates), [unavailableDates]);
  const rule = useMemo<WeekendMinimumRule | undefined>(
    () => (weekendMinTwoNights ? { weekendMinTwoNights, weekendMode } : undefined),
    [weekendMinTwoNights, weekendMode],
  );

  const { t, locale } = useLocale();
  const [view, setView] = useState(() => {
    const d = parseISODate(value.checkIn ?? today);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
  });

  const grids = useMemo(
    () =>
      Array.from({ length: months }, (_, i) => {
        const { year, month } = shiftMonth(view.year, view.month, i);
        return {
          year,
          month,
          cells: buildMonthGrid(year, month, unavailable, today, locale, weekendMode),
        };
      }),
    [view, months, unavailable, today, locale, weekendMode],
  );

  function pick(iso: ISODate) {
    // A day booking is one click. The day is both ends of the stay, which is
    // what the server requires of a day-use request (`checkOut === checkIn`).
    if (singleDay) {
      onChange({ checkIn: iso, checkOut: iso });
      return;
    }

    const next = nextRange(value, iso, unavailable, rule);
    if (next) onChange(next);
  }

  // Can't page back before the current month.
  const atFirstMonth =
    view.year === parseISODate(today).getUTCFullYear() &&
    view.month === parseISODate(today).getUTCMonth();

  return (
    <div className="rounded-[20px] border border-line bg-surface p-4 shadow-e1">
      {/* month nav */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setView((v) => shiftMonth(v.year, v.month, -1))}
          disabled={atFirstMonth}
          aria-label={t.listing.prevMonth}
          className="grid size-8.5 place-items-center rounded-xl border border-line bg-surface text-ink transition enabled:hover:border-gold-500 disabled:opacity-35"
        >
          {/* In RTL, "previous" points right. */}
          <Icon name="chevron_right" size={19} />
        </button>

        <span className="min-w-30 text-center font-display text-[15px] font-bold text-ink">
          {grids.length > 1
            ? `${arMonthLabel(grids[0].year, grids[0].month, locale)} — ${arMonthLabel(
                grids[grids.length - 1].year,
                grids[grids.length - 1].month,
                locale,
              )}`
            : arMonthLabel(view.year, view.month, locale)}
        </span>

        <button
          type="button"
          onClick={() => setView((v) => shiftMonth(v.year, v.month, 1))}
          aria-label={t.listing.nextMonth}
          className="grid size-8.5 place-items-center rounded-xl border border-line bg-surface text-ink transition hover:border-gold-500"
        >
          <Icon name="chevron_left" size={19} />
        </button>
      </div>

      <div className={clsx("grid gap-5", months > 1 && "md:grid-cols-2")}>
        {grids.map((g) => (
          <div key={`${g.year}-${g.month}`}>
            {months > 1 && (
              <div className="mb-2 text-center font-display text-[13.5px] font-bold text-bronze">
                {arMonthLabel(g.year, g.month, locale)}
              </div>
            )}

            {/* weekday header */}
            <div className="mb-1.5 grid grid-cols-7 gap-1.5">
              {dayNames(locale).map((d, i) => (
                <div
                  key={d}
                  className="py-1 text-center text-[11px] font-bold text-muted"
                  // Full names don't fit at phone widths; abbreviate there.
                  title={d}
                >
                  <span className="sm:hidden">{dayNamesShort(locale)[i]}</span>
                  <span className="hidden sm:inline">{d}</span>
                </div>
              ))}
            </div>

            {/* days */}
            <div className="grid grid-cols-7 gap-1.5">
              {g.cells.map((cell) => {
                if (cell.kind === "blank") {
                  return <div key={cell.key} aria-hidden />;
                }

                const isStart = value.checkIn === cell.iso;
                const isEnd = value.checkOut === cell.iso;
                const inRange =
                  value.checkIn !== null &&
                  value.checkOut !== null &&
                  cell.iso > value.checkIn &&
                  cell.iso < value.checkOut;

                const occasion = specialDays?.get(cell.iso)?.label;
                // A past occasion is history and marking it only adds noise.
                const isSpecial = occasion !== undefined && !cell.isPast;
                const price =
                  !cell.isPast && !cell.isUnavailable && priceFor ? priceFor(cell.iso) : 0;
                // A day booking on a day the listing has no day rate for — a
                // rest house that takes them on weekdays only. The server
                // refuses that day by asking the same question (`dayUseRate`),
                // so it cannot be picked here either.
                const notOffered =
                  singleDay &&
                  priceFor !== undefined &&
                  !cell.isPast &&
                  !cell.isUnavailable &&
                  price <= 0;
                // A closed day that can end the stay being picked: the night
                // that BEGINS on it is taken, but the guest only leaves that
                // morning. Overnight mode only — a day booking occupies the
                // day itself. Still true for the chosen check-out once the
                // range is complete, or the cell would fall back to disabled
                // and lose its selected look.
                const checkOutOnly =
                  !singleDay &&
                  !cell.isPast &&
                  cell.isUnavailable &&
                  value.checkIn !== null &&
                  (value.checkOut === null || value.checkOut === cell.iso) &&
                  canCheckOutOn(value.checkIn, cell.iso, unavailable, rule);
                const isBusy = cell.isUnavailable && !checkOutOnly;
                // A free day the weekend rule leaves nothing to do with: it is
                // neither an allowed check-out for the stay being picked nor the
                // start of any allowed stay. Asked through `nextRange`, so the
                // cell is disabled exactly when a tap would be ignored. The
                // chosen ends keep their selected look whatever the answer.
                const weekendLocked =
                  rule !== undefined &&
                  !singleDay &&
                  !cell.isPast &&
                  !cell.isUnavailable &&
                  !isStart &&
                  !isEnd &&
                  nextRange(value, cell.iso, unavailable, rule) === null;
                const disabled = cell.isPast || isBusy || notOffered || weekendLocked;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => pick(cell.iso)}
                    disabled={disabled}
                    aria-label={`${cell.dayNumber}${
                  checkOutOnly
                    ? ` — ${t.listing.checkOutOnly}`
                    : cell.isUnavailable
                      ? ` — ${t.listing.dayBooked}`
                      : ""
                }${notOffered ? ` — ${t.listing.dayUseNotOffered}` : ""}${
                  weekendLocked ? ` — ${t.listing.weekendMinDay}` : ""
                }${isSpecial ? ` — ${occasion || t.listing.occasionNight}` : ""}`}
                    title={
                      notOffered
                        ? t.listing.dayUseNotOffered
                        : weekendLocked
                          ? t.listing.weekendMinDay
                          : checkOutOnly
                            ? t.listing.checkOutOnly
                            : isSpecial
                              ? occasion || t.listing.occasionNight
                              : undefined
                    }
                    aria-pressed={isStart || isEnd}
                    className={clsx(
                      "relative flex h-12.5 flex-col items-center justify-center rounded-xl border text-[14px] font-bold leading-none transition",
                      // Muted like a past day, not struck through in red: the
                      // day is free, it just is not sold this way.
                      (cell.isPast || notOffered || weekendLocked) &&
                        "cursor-not-allowed border-transparent bg-transparent text-off",
                      !cell.isPast &&
                        isBusy &&
                        "cursor-not-allowed border-busy bg-busy-bg text-busy line-through decoration-[1.5px]",
                      !disabled &&
                        (isStart || isEnd) &&
                        "border-transparent bg-linear-[140deg,var(--gold-500),var(--gold-600)] text-night-900 shadow-gold",
                      !disabled && !isStart && !isEnd && inRange && "border-transparent bg-gold-100 text-bronze",
                      !disabled &&
                        !isStart &&
                        !isEnd &&
                        !inRange &&
                        cell.isWeekend &&
                        "cursor-pointer border-sand-200 bg-sand-100 text-ink hover:border-gold-500",
                      !disabled &&
                        !isStart &&
                        !isEnd &&
                        !inRange &&
                        !cell.isWeekend &&
                        "cursor-pointer border-line bg-surface text-ink hover:border-gold-500",
                    )}
                  >
                    <span>{cell.label}</span>
                    {/* The night's price where the Hijri day used to be. Not
                        on a past or booked day: neither can be picked, and a
                        price there reads as an offer. */}
                    {price > 0 && !weekendLocked && (
                      <span className="mt-1 whitespace-nowrap text-[9.5px] font-semibold tracking-tight opacity-70">
                        {arNum(price, locale)}
                      </span>
                    )}
                    {/* The night is free, so a muted cell with no word on it
                        would read as booked. Name the rule instead. */}
                    {weekendLocked && (
                      <span className="mt-1 whitespace-nowrap text-[9.5px] font-semibold tracking-tight opacity-70">
                        {t.listing.weekendMinShort}
                      </span>
                    )}
                    {/* No price on a check-out-only day — its night is not for
                        sale — so say why it is suddenly tappable instead. */}
                    {checkOutOnly && (
                      <span className="mt-1 whitespace-nowrap text-[9.5px] font-semibold tracking-tight opacity-70">
                        {t.listing.checkOutOnlyShort}
                      </span>
                    )}
                    {/* A dot rather than a colour, so the occasion marker can
                        sit on top of whatever state the cell already has —
                        selected, in-range, weekend or unavailable — instead of
                        competing with it for the background. */}
                    {isSpecial && (
                      <span
                        aria-hidden
                        className="absolute top-1 end-1 size-1.25 rounded-full bg-gold-600"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* legend */}
      <div className="mt-4 flex flex-wrap gap-3.5 border-t border-line pt-3.5">
        <Legend swatch="border border-line bg-surface" label={t.listing.dayAvailable} />
        <Legend swatch="border border-busy bg-busy-bg" label={t.listing.dayBooked} />
        <Legend
          swatch="border border-sand-200 bg-sand-100"
          label={t.listing.weekendHigher}
        />
        <Legend
          swatch="bg-linear-[140deg,var(--gold-500),var(--gold-600)]"
          label={t.listing.yourSelection}
        />
      </div>

      {/* Suppressed in single-day mode: there is no check-out to ask for, and
          the prompt would sit there permanently after a completed selection. */}
      {!singleDay && value.checkIn && !value.checkOut && (
        <p className="m-0 mt-3 rounded-xl bg-gold-100 px-3 py-2.5 text-[12.5px] font-semibold text-bronze">
          {t.listing.pickCheckOutNow}
        </p>
      )}
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[12.5px] text-muted">
      <span className={clsx("size-3.5 rounded-[5px]", swatch)} aria-hidden />
      {label}
    </span>
  );
}

/** Shared helper: the next free night after a date, used to suggest a default. */
export function firstFreeNight(unavailable: Set<ISODate>, from: ISODate = todayISO()): ISODate {
  let cursor = from;
  for (let i = 0; i < 365; i++) {
    if (!unavailable.has(cursor)) return cursor;
    cursor = addDays(cursor, 1);
  }
  return from;
}
