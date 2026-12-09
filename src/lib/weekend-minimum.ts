import { dayOfWeek, isWeekend, nightsInRange, type ISODate, type WeekendMode } from "./dates";

/**
 * «الويكند ليلتين على الأقل»: a rest house that does not sell a weekend
 * night on its own. The switch is `Listing.weekendMinTwoNights`, and it is off
 * unless the owner turns it on.
 *
 * The owners' own words were "if he picks Friday night he has to take Saturday
 * night with it; the booking is two nights at least". With the switch on, a
 * stay breaks the rule when:
 *
 *   • it is ONE night and that night is a weekend night. "Weekend" is the
 *     listing's own (`weekendMode`), so Sunday counts on a long-weekend
 *     listing. Fri→Sat and Sat→Sun are refused.
 *   • its LAST night is the Friday night. Friday is then sold without the
 *     Saturday after it, so Thu→Sat is refused even though it is two nights.
 *
 * Fri→Sun, Thu→Sun, Sat→Mon and Thu→Fri are all fine. A night is named by the
 * day it begins on (see `nightsInRange`), so "the Friday night" is the one a
 * guest arriving on Friday sleeps.
 *
 * One function for every place that asks, so they cannot drift apart. The
 * calendar asks it so it never offers a stay that will be refused. The booking
 * page asks it so a guest is not handed a form that can only fail.
 * `createBookingRequest` asks it on the server, and that answer is the one that
 * counts.
 *
 * Nothing else is covered. A day booking has no night to count. A booking the
 * owner records by hand (`recordBooking`) is their own decision and never
 * consults this.
 */

/** Friday, in `dayOfWeek` numbering (0 = Sunday). */
const FRIDAY = 5;

export type WeekendMinimumRule = {
  weekendMinTwoNights: boolean;
  weekendMode: WeekendMode;
};

/** True when a guest's overnight stay from `checkIn` to `checkOut` is refused. */
export function breaksWeekendMinimum(
  checkIn: ISODate,
  checkOut: ISODate,
  rule: WeekendMinimumRule,
): boolean {
  if (!rule.weekendMinTwoNights) return false;

  const nights = nightsInRange(checkIn, checkOut);
  // No nights is not a stay at all. Day bookings and malformed ranges are
  // refused, or allowed, elsewhere.
  if (nights.length === 0) return false;

  if (nights.length === 1 && isWeekend(nights[0], rule.weekendMode)) return true;

  return dayOfWeek(nights[nights.length - 1]) === FRIDAY;
}
