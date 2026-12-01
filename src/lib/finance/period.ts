import { isISODate, monthRange, todayISO, addDays } from "@/lib/dates";
import type { Period } from "./ledger";

/**
 * The period the finance page is showing, read from the query string.
 *
 *   ?p=month&m=2026-11       one month (the default: this month)
 *   ?p=year&y=2026           one calendar year
 *   ?p=range&from=…&to=…     any span of days, both ends included
 *   ?p=all                   everything
 *
 * Shared by the page and the Excel export, so the file always holds exactly
 * what was on screen.
 */
export const PERIOD_PRESETS = ["month", "year", "range", "all"] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

export type ResolvedPeriod = {
  preset: PeriodPreset;
  period: Period;
  /** "YYYY-MM" for a month view. */
  month: string;
  /** The year of a year view. */
  year: number;
  /** For links: the query string that reproduces this period. */
  query: string;
};

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function read(params: Params, key: string): string {
  const v = params instanceof URLSearchParams ? params.get(key) : params[key];
  return typeof v === "string" ? v : "";
}

export function resolveFinancePeriod(params: Params, today: string = todayISO()): ResolvedPeriod {
  const preset = (PERIOD_PRESETS as readonly string[]).includes(read(params, "p"))
    ? (read(params, "p") as PeriodPreset)
    : "month";

  const thisMonth = today.slice(0, 7);
  const thisYear = Number(today.slice(0, 4));

  if (preset === "all") {
    return { preset, period: { from: null, to: null }, month: thisMonth, year: thisYear, query: "p=all" };
  }

  if (preset === "year") {
    const y = Number(read(params, "y"));
    const year = Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : thisYear;
    return {
      preset,
      period: { from: `${year}-01-01`, to: `${year}-12-31` },
      month: thisMonth,
      year,
      query: `p=year&y=${year}`,
    };
  }

  if (preset === "range") {
    let from = read(params, "from");
    let to = read(params, "to");
    if (!isISODate(from)) from = `${thisMonth}-01`;
    if (!isISODate(to)) to = today;
    if (from > to) [from, to] = [to, from];
    return {
      preset,
      period: { from, to },
      month: thisMonth,
      year: thisYear,
      query: `p=range&from=${from}&to=${to}`,
    };
  }

  const m = read(params, "m");
  const month = MONTH_RE.test(m) ? m : thisMonth;
  const range = monthRange(`${month}-01`);
  return {
    preset: "month",
    period: { from: range.from, to: addDays(range.to, -1) },
    month,
    year: thisYear,
    query: `p=month&m=${month}`,
  };
}

/** The month before or after "YYYY-MM". */
export function shiftMonth(month: string, by: number): string {
  return monthRange(`${month}-01`, by).from.slice(0, 7);
}
