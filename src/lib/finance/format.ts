import type { Locale } from "@/lib/i18n/config";

/**
 * Fils → a dirham figure for the finance page.
 *
 * Its own formatter because `arNum` rounds to whole numbers, which is right for
 * a nightly price and wrong for a ledger: a 47.25 AED server bill must read
 * 47.25. Whole amounts still print without ".00", so a page of round figures
 * stays as clean as the rest of the dashboard.
 *
 * The sign is Intl's, not a character glued on in front. In Arabic, Intl puts
 * an Arabic letter mark (U+061C) before the minus, which is what keeps it on
 * the reading side of the number in a right-to-left line. A bare "-" followed
 * by Arabic-Indic digits is reordered by the bidi algorithm and lands after
 * the figure — «١٬٨٤٧٫٢٥-» — which reads as a different, wrong number.
 */
const LOCALE_TAG: Record<Locale, string> = { ar: "ar-EG", en: "en-AE" };

function formatter(locale: Locale, signDisplay: "auto" | "exceptZero") {
  return new Intl.NumberFormat(LOCALE_TAG[locale], {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
    signDisplay,
  });
}

const plain: Record<Locale, Intl.NumberFormat> = { ar: formatter("ar", "auto"), en: formatter("en", "auto") };
const signed: Record<Locale, Intl.NumberFormat> = {
  ar: formatter("ar", "exceptZero"),
  en: formatter("en", "exceptZero"),
};

const UNIT: Record<Locale, string> = { ar: "د.إ", en: "AED" };

export function formatFils(fils: number, locale: Locale, opts: { signed?: boolean } = {}): string {
  const value = fils / 100;
  return `${(opts.signed ? signed : plain)[locale].format(value)} ${UNIT[locale]}`;
}
