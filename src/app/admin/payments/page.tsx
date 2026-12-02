import Link from "next/link";
import clsx from "clsx";
import { Icon, type IconName } from "@/components/ui/icon";
import { requireAdminPage } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getI18n } from "@/lib/i18n/server";
import { arNum, arYear } from "@/lib/format";
import { arDayMonth, arFullDate, arMonthLabel, monthRange, todayISO } from "@/lib/dates";
import { loadLedger, financeOwnerOptions } from "@/lib/finance/queries";
import {
  bookingPosition,
  linkedEntriesByBooking,
  movementsInPeriod,
  summarize,
  within,
  type FinanceSummary,
  type LedgerBooking,
  type Movement,
} from "@/lib/finance/ledger";
import { resolveFinancePeriod, shiftMonth, type ResolvedPeriod } from "@/lib/finance/period";
import { formatFils } from "@/lib/finance/format";
import { filsToInput, isEntryType, toMoneyHolder } from "@/lib/finance/model";
import {
  EntryRowActions,
  FinanceEntryButton,
  type EntryDraft,
  type EntryFormContext,
} from "@/components/admin/finance/entry-dialog";
import { CommissionEditor, DefaultHolderCard } from "@/components/admin/finance/booking-controls";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

/**
 * «الإدارة المالية» — the platform's books on one page.
 *
 * It replaced "revenue & commission", which could only say what bookings were
 * worth and what commission was owed on them. The operator asked for the
 * whole of a small marketplace's finances in one place, as automatic as
 * possible: the booking system supplies everything it already knows, and the
 * operator types only what it cannot — capital, expenses, payouts, transfers.
 *
 * Every figure comes from `summarize` in src/lib/finance/ledger.ts, which
 * holds the arithmetic and the reasoning behind it. This file only lays it
 * out. Phone first: the operator runs the business from a phone, so every list
 * is a stack of cards rather than a table that scrolls sideways.
 */

const TABS = ["overview", "movements", "bookings", "owners"] as const;
type Tab = (typeof TABS)[number];

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();

  const sp = await searchParams;
  const { t, locale } = await getI18n();
  const f = t.finance;

  const today = todayISO();
  const resolved = resolveFinancePeriod(sp, today);
  const tab: Tab = (TABS as readonly string[]).includes(String(sp.tab)) ? (sp.tab as Tab) : "overview";
  const kind = sp.kind === "manual" || sp.kind === "auto" ? sp.kind : "all";

  const [{ bookings, entries }, owners, settings] = await Promise.all([
    loadLedger(),
    financeOwnerOptions(),
    getSettings(),
  ]);

  const summary = summarize({ bookings, entries, period: resolved.period, noOwnerLabel: f.noOwner });
  const money = (fils: number, signed = false) => formatFils(fils, locale, { signed });

  const context: EntryFormContext = {
    owners,
    bookingRefs: bookings
      .filter((b) => b.status === "CONFIRMED")
      .slice(0, 200)
      .map((b) => b.reference),
    today,
  };

  const href = (over: Record<string, string | null>) => {
    const params = new URLSearchParams(resolved.query);
    params.set("tab", tab);
    if (kind !== "all") params.set("kind", kind);
    for (const [k, v] of Object.entries(over)) {
      if (v === null) params.delete(k);
      else params.set(k, v);
    }
    if (params.get("tab") === "overview") params.delete("tab");
    return `/admin/payments?${params.toString()}`;
  };

  return (
    <div className="animate-fade-up">
      {/* ---- heading --------------------------------------------------- */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 font-display text-[20px] font-extrabold text-ink">{f.title}</h1>
          <p className="m-0 text-[12.5px] text-muted">{f.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/admin/payments/export?${resolved.query}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-[13px] font-bold text-ink no-underline hover:border-gold-500 hover:no-underline"
          >
            <Icon name="ios_share" size={17} />
            {f.exportExcel}
          </a>
          <FinanceEntryButton label={f.addEntry} context={context} size="sm" />
        </div>
      </div>

      <PeriodBar resolved={resolved} href={href} t={t} locale={locale} today={today} />

      {/* ---- tabs ------------------------------------------------------- */}
      <nav className="no-scrollbar mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((key) => {
          const label = {
            overview: f.tabOverview,
            movements: f.tabMovements,
            bookings: f.tabBookings,
            owners: f.tabOwners,
          }[key];
          return (
            <Link
              key={key}
              href={href({ tab: key, kind: null })}
              className={clsx(
                "-mb-px shrink-0 border-b-2 px-3.5 py-2.5 text-[13.5px] no-underline hover:no-underline",
                tab === key ? "border-gold-600 font-bold text-bronze" : "border-transparent font-medium text-muted hover:text-ink",
              )}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      {tab === "overview" && (
        <Overview
          summary={summary}
          t={t}
          locale={locale}
          money={money}
          holder={toMoneyHolder(settings.bookingMoneyHolder)}
        />
      )}
      {tab === "movements" && (
        <Movements
          movements={movementsInPeriod({ bookings, entries, period: resolved.period }).filter(
            (m) => kind === "all" || (kind === "manual" ? m.origin === "MANUAL" : m.origin === "AUTO"),
          )}
          kind={kind}
          href={href}
          t={t}
          locale={locale}
          money={money}
          context={context}
        />
      )}
      {tab === "bookings" && (
        <Bookings
          bookings={bookings.filter(
            (b) => b.status === "CONFIRMED" && b.source === "RIHLA" && within(b.checkIn, resolved.period),
          )}
          linked={linkedEntriesByBooking(entries)}
          t={t}
          locale={locale}
          money={money}
        />
      )}
      {tab === "owners" && <Owners summary={summary} t={t} money={money} context={context} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Period                                                                     */
/* -------------------------------------------------------------------------- */

function PeriodBar({
  resolved,
  href,
  t,
  locale,
  today,
}: {
  resolved: ResolvedPeriod;
  href: (over: Record<string, string | null>) => string;
  t: Dictionary;
  locale: Locale;
  today: string;
}) {
  const f = t.finance;
  const presets = [
    { key: "month", label: f.periodMonth, over: { p: "month", m: resolved.month, y: null, from: null, to: null } },
    { key: "year", label: f.periodYear, over: { p: "year", y: String(resolved.year), m: null, from: null, to: null } },
    { key: "range", label: f.periodRange, over: { p: "range", m: null, y: null } },
    { key: "all", label: f.periodAll, over: { p: "all", m: null, y: null, from: null, to: null } },
  ] as const;

  const stepper = (label: string, prev: string, next: string) => (
    <div className="flex items-center gap-1.5">
      <Link
        href={prev}
        aria-label={f.previous}
        className="grid size-9 place-items-center rounded-full border border-line bg-surface text-ink no-underline hover:border-gold-500"
      >
        <Icon name={locale === "ar" ? "chevron_right" : "chevron_left"} size={18} />
      </Link>
      <span className="min-w-32 text-center font-display text-[15px] font-extrabold text-ink">{label}</span>
      <Link
        href={next}
        aria-label={f.next}
        className="grid size-9 place-items-center rounded-full border border-line bg-surface text-ink no-underline hover:border-gold-500"
      >
        <Icon name={locale === "ar" ? "chevron_left" : "chevron_right"} size={18} />
      </Link>
    </div>
  );

  return (
    <div className="mb-3 flex flex-col gap-2.5 rounded-[20px] border border-line bg-surface p-3 shadow-e1">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {presets.map((p) => (
          <Link
            key={p.key}
            href={href(p.over)}
            className={clsx(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-[12.5px] no-underline hover:no-underline",
              resolved.preset === p.key
                ? "border-gold-600 bg-gold-100 font-bold text-bronze"
                : "border-line bg-sand-50 font-medium text-ink hover:border-gold-500",
            )}
          >
            {p.label}
          </Link>
        ))}
      </div>

      {resolved.preset === "month" &&
        stepper(
          (() => {
            const r = monthRange(`${resolved.month}-01`);
            return arMonthLabel(r.year, r.month, locale);
          })(),
          href({ m: shiftMonth(resolved.month, -1) }),
          href({ m: shiftMonth(resolved.month, 1) }),
        )}

      {resolved.preset === "year" &&
        stepper(
          arYear(resolved.year, locale),
          href({ y: String(resolved.year - 1) }),
          href({ y: String(resolved.year + 1) }),
        )}

      {resolved.preset === "range" && (
        // A plain GET form: the period lives in the URL, so it can be
        // bookmarked, shared and exported exactly as shown.
        <form action="/admin/payments" method="get" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="p" value="range" />
          <label className="flex flex-1 flex-col gap-1 text-[11.5px] font-bold text-bronze">
            {f.from}
            <input
              type="date"
              name="from"
              defaultValue={resolved.period.from ?? ""}
              max={today}
              className="rounded-xl border border-line bg-sand-50 px-3 py-2 text-[13.5px] text-ink"
            />
          </label>
          <label className="flex flex-1 flex-col gap-1 text-[11.5px] font-bold text-bronze">
            {f.to}
            <input
              type="date"
              name="to"
              defaultValue={resolved.period.to ?? ""}
              className="rounded-xl border border-line bg-sand-50 px-3 py-2 text-[13.5px] text-ink"
            />
          </label>
          <button
            type="submit"
            className="cursor-pointer rounded-xl border-0 bg-night-900 px-4 py-2.5 text-[13px] font-bold text-sand-100"
          >
            {f.apply}
          </button>
        </form>
      )}

      {resolved.preset === "all" || resolved.preset === "range" ? null : (
        <p className="m-0 text-center text-[11.5px] text-muted">
          {arFullDate(resolved.period.from ?? today, locale)} – {arFullDate(resolved.period.to ?? today, locale)}
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Overview                                                                   */
/* -------------------------------------------------------------------------- */

function Overview({
  summary,
  t,
  locale,
  money,
  holder,
}: {
  summary: FinanceSummary;
  t: Dictionary;
  locale: Locale;
  money: (fils: number, signed?: boolean) => string;
  holder: "OWNER" | "RIHLA";
}) {
  const f = t.finance;
  const p = summary.period;
  const b = summary.balances;

  return (
    <div className="flex flex-col gap-4">
      {/*
        The eight figures of the operator's mock-up, in its order. Four are the
        period's flows; four are positions as of now and say so with a badge —
        a balance that silently ignored the month picker would read as a bug.
      */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile icon="savings" label={f.tileCapital} value={money(b.capitalFils)} sub={f.tileCapitalSub(money(p.capitalInFils))} now={f.nowBadge} />
        <Tile
          icon="calendar_today"
          label={f.tileBookings}
          value={money(p.bookingsValueFils)}
          sub={f.tileBookingsSub(arNum(p.bookingsCount, locale))}
        />
        <Tile
          icon="payments"
          label={f.tileRevenue}
          value={money(p.revenueFils)}
          sub={f.tileRevenueSub(money(p.commissionFils), money(p.otherIncomeFils))}
          tone="accent"
        />
        <Tile icon="receipt_long" label={f.tileExpenses} value={money(p.expensesFils)} sub={f.tileExpensesSub} />
        <Tile
          icon="group"
          label={f.tileOwnerPayable}
          value={money(b.ownerPayableFils)}
          sub={f.tileOwnerPayableSub}
          tone={b.ownerPayableFils > 0 ? "busy" : undefined}
          now={f.nowBadge}
        />
        <Tile
          icon="schedule"
          label={f.tileReceivable}
          value={money(b.rihlaReceivableFils)}
          sub={f.tileReceivableSub}
          tone={b.rihlaReceivableFils > 0 ? "busy" : undefined}
          now={f.nowBadge}
        />
        <Tile
          icon="donut_large"
          label={f.tileNet}
          value={money(p.netBeforeTaxFils)}
          sub={f.tileNetSub(money(p.taxFils), money(p.netAfterTaxFils))}
          tone={p.netBeforeTaxFils < 0 ? "busy" : "ok"}
        />
        <Tile
          icon="credit_card"
          label={f.tileLiquidity}
          value={money(b.liquidityFils)}
          sub={f.tileLiquiditySub}
          tone="dark"
          now={f.nowBadge}
        />
      </div>
      <p className="m-0 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-muted">
        <Icon name="info" size={14} className="mt-0.5 shrink-0" />
        {f.periodNote}
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---- whose money is it ---------------------------------------- */}
        <Card title={f.separationTitle} hint={f.separationHint}>
          <Split
            parts={[
              { label: f.rihlaOwn, fils: b.rihlaOwnFils, className: "bg-gold-500" },
              { label: f.ownersFunds, fils: b.ownerPayableFils, className: "bg-night-700" },
              { label: f.guestFunds, fils: b.guestFundsFils, className: "bg-sand-300" },
            ]}
            money={money}
          />
        </Card>

        {/* ---- accounts ------------------------------------------------- */}
        <Card title={f.accountsTitle}>
          <ul className="m-0 flex list-none flex-col p-0">
            {b.accounts
              .filter((a) => a.account !== "PERSONAL" && (a.fils !== 0 || a.account === "BANK"))
              .map((a) => (
                <Row key={a.account} label={f.accounts[a.account]} value={money(a.fils)} negative={a.fils < 0} />
              ))}
            <Row label={f.tileLiquidity} value={money(b.liquidityFils)} strong />
          </ul>
          {b.personalContributionFils !== 0 && (
            <p className="m-0 mt-2 text-[11.5px] leading-relaxed text-muted">
              {f.personalNote(money(b.personalContributionFils))}
            </p>
          )}
        </Card>

        {/* ---- profit and loss ------------------------------------------ */}
        <Card title={f.pnlTitle}>
          <ul className="m-0 flex list-none flex-col p-0">
            <Row label={f.pnlCommission} value={money(p.commissionFils)} />
            <Row label={f.pnlOtherIncome} value={money(p.otherIncomeFils)} />
            <Row label={f.pnlRevenue} value={money(p.revenueFils)} strong />
            <Row label={f.pnlExpenses} value={money(-p.expensesFils)} negative={p.expensesFils > 0} />
            <Row label={f.pnlNetBeforeTax} value={money(p.netBeforeTaxFils)} strong negative={p.netBeforeTaxFils < 0} />
            <Row label={f.pnlTax} value={money(-p.taxFils)} negative={p.taxFils > 0} />
            <Row label={f.pnlNetAfterTax} value={money(p.netAfterTaxFils)} strong negative={p.netAfterTaxFils < 0} />
            {p.withdrawalsFils > 0 && <Row label={f.pnlWithdrawals} value={money(p.withdrawalsFils)} muted />}
          </ul>
        </Card>

        {/* ---- expenses by category ------------------------------------- */}
        <Card title={f.expensesTitle}>
          {p.expensesByCategory.length === 0 ? (
            <p className="m-0 py-3 text-center text-[13px] text-muted">{f.noExpenses}</p>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {p.expensesByGroup
                  .filter((g) => g.fils > 0)
                  .map((g) => (
                    <span key={g.group} className="rounded-full bg-sand-50 px-2.5 py-1 text-[11.5px] text-ink">
                      {f.groups[g.group]} · <b>{money(g.fils)}</b>
                    </span>
                  ))}
              </div>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {p.expensesByCategory.map((c) => (
                  <li key={c.category}>
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-[12.5px]">
                      <span className="text-ink">{f.categories[c.category] ?? c.category}</span>
                      <span className="font-bold text-ink">{money(c.fils)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-sand-100">
                      <div
                        className="h-full rounded-full bg-gold-500"
                        style={{ width: `${Math.max(2, Math.round((c.fils / p.expensesByCategory[0].fils) * 100))}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      <DefaultHolderCard holder={holder} />
    </div>
  );
}

function Tile({
  icon,
  label,
  value,
  sub,
  tone,
  now,
}: {
  icon: IconName;
  label: string;
  value: string;
  sub: string;
  tone?: "accent" | "ok" | "busy" | "dark";
  now?: string;
}) {
  const dark = tone === "dark";
  return (
    <div
      className={clsx(
        "flex min-w-0 flex-col rounded-[18px] border p-3.5 shadow-e1",
        dark ? "border-night-700 bg-night-900" : tone === "accent" ? "border-gold-500 bg-gold-100" : "border-line bg-surface",
      )}
    >
      <div className="mb-1.5 flex items-start justify-between gap-1.5">
        <span className={clsx("text-[11.5px] font-semibold leading-snug", dark ? "text-sand-300" : tone === "accent" ? "text-bronze" : "text-muted")}>
          {label}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {now && (
            <span className={clsx("rounded-full px-1.5 py-0.5 text-[9.5px] font-bold", dark ? "bg-night-700 text-sand-200" : "bg-sand-100 text-muted")}>
              {now}
            </span>
          )}
          <Icon name={icon} size={17} className={dark ? "text-gold-500" : "text-gold-600"} />
        </span>
      </div>
      <div
        className={clsx(
          "font-display text-[19px] font-extrabold leading-tight break-words sm:text-[21px]",
          dark ? "text-sand-100" : tone === "busy" ? "text-busy" : tone === "ok" ? "text-ok" : tone === "accent" ? "text-bronze" : "text-ink",
        )}
      >
        {value}
      </div>
      <p className={clsx("m-0 mt-1 text-[10.5px] leading-snug", dark ? "text-sand-300" : "text-muted")}>{sub}</p>
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[20px] border border-line bg-surface p-4 shadow-e1">
      <h3 className="m-0 font-display text-[15px] font-extrabold text-ink">{title}</h3>
      {hint && <p className="m-0 mt-0.5 text-[12px] leading-relaxed text-muted">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Row({
  label,
  value,
  strong,
  negative,
  muted,
}: {
  label: string;
  value: string;
  strong?: boolean;
  negative?: boolean;
  muted?: boolean;
}) {
  return (
    <li
      className={clsx(
        "flex items-baseline justify-between gap-3 py-1.5 text-[13px]",
        strong && "border-t border-line pt-2 font-bold",
      )}
    >
      <span className={muted ? "text-muted" : "text-ink"}>{label}</span>
      <span className={clsx("shrink-0", negative ? "text-busy" : muted ? "text-muted" : "text-ink", strong && "font-display font-extrabold")}>
        {value}
      </span>
    </li>
  );
}

function Split({
  parts,
  money,
}: {
  parts: { label: string; fils: number; className: string }[];
  money: (fils: number) => string;
}) {
  const positive = parts.reduce((s, p) => s + Math.max(0, p.fils), 0);
  return (
    <>
      <div className="mb-3 flex h-3 overflow-hidden rounded-full bg-sand-100">
        {positive > 0 &&
          parts.map((p) =>
            p.fils > 0 ? (
              <div key={p.label} className={p.className} style={{ width: `${(p.fils / positive) * 100}%` }} />
            ) : null,
          )}
      </div>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="flex items-center gap-2 text-ink">
              <span className={clsx("size-2.5 rounded-full", p.className)} />
              {p.label}
            </span>
            <span className={clsx("font-bold", p.fils < 0 ? "text-busy" : "text-ink")}>{money(p.fils)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Movements                                                                  */
/* -------------------------------------------------------------------------- */

function Movements({
  movements,
  kind,
  href,
  t,
  locale,
  money,
  context,
}: {
  movements: Movement[];
  kind: "all" | "manual" | "auto";
  href: (over: Record<string, string | null>) => string;
  t: Dictionary;
  locale: Locale;
  money: (fils: number, signed?: boolean) => string;
  context: EntryFormContext;
}) {
  const f = t.finance;
  const chips = [
    { value: "all", label: f.filterAll },
    { value: "manual", label: f.filterManual },
    { value: "auto", label: f.filterAuto },
  ] as const;

  return (
    <div className="flex flex-col gap-3">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {chips.map((c) => (
          <Link
            key={c.value}
            href={href({ kind: c.value === "all" ? null : c.value })}
            className={clsx(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-[12.5px] no-underline hover:no-underline",
              kind === c.value
                ? "border-gold-600 bg-gold-100 font-bold text-bronze"
                : "border-line bg-surface font-medium text-ink hover:border-gold-500",
            )}
          >
            {c.label}
          </Link>
        ))}
      </div>
      <p className="m-0 text-[11.5px] text-muted">{f.autoHint}</p>

      {movements.length === 0 ? (
        <p className="m-0 rounded-[20px] border border-dashed border-sand-300 bg-surface p-6 text-center text-[13px] text-muted">
          {f.movementsEmpty}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {movements.map((m) =>
            m.origin === "AUTO" ? (
              <li key={m.sortKey} className="rounded-2xl border border-line bg-sand-50 px-3.5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-bold text-ink">
                      {f.auto[m.auto.kind]}
                      <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[10.5px] font-bold text-bronze">{f.autoBadge}</span>
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-muted">
                      {arDayMonth(m.date, locale)} · {f.accounts[m.auto.account]} ·{" "}
                      <span dir="ltr">{m.auto.bookingReference}</span>
                    </div>
                  </div>
                  <Amount fils={m.auto.direction === "IN" ? m.auto.amountFils : -m.auto.amountFils} money={money} />
                </div>
              </li>
            ) : (
              <ManualRow key={m.sortKey} m={m} t={t} locale={locale} money={money} context={context} />
            ),
          )}
        </ul>
      )}
    </div>
  );
}

function ManualRow({
  m,
  t,
  locale,
  money,
  context,
}: {
  m: Extract<Movement, { origin: "MANUAL" }>;
  t: Dictionary;
  locale: Locale;
  money: (fils: number, signed?: boolean) => string;
  context: EntryFormContext;
}) {
  const f = t.finance;
  const e = m.entry;
  const type = isEntryType(e.type) ? e.type : "ADJUSTMENT";
  const draft: EntryDraft = {
    id: e.id,
    date: e.date,
    type,
    category: e.category,
    amount: filsToInput(e.amountFils),
    account: e.account,
    toAccount: e.toAccount ?? "",
    direction: e.direction === "OUT" ? "OUT" : "IN",
    description: e.description,
    reference: e.reference,
    bookingRef: e.bookingReference ?? "",
    ownerId: e.ownerId ?? "",
    attachment: e.attachmentId ? { id: e.attachmentId, name: e.attachmentName ?? "" } : null,
  };
  const signed = e.direction === "MOVE" ? null : e.direction === "OUT" ? -e.amountFils : e.amountFils;

  return (
    <li className="rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-e1">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13.5px] font-bold text-ink">
            {f.types[type]}
            {e.category && <span className="font-medium text-muted"> · {f.categories[e.category] ?? e.category}</span>}
          </div>
          <div className="mt-0.5 text-[11.5px] text-muted">
            {arDayMonth(e.date, locale)} · {f.accounts[e.account] ?? e.account}
            {e.toAccount && (
              <>
                {/* A text arrow, not an <Icon>: the icon is a block-level SVG and
                    broke the line in two. ← reads "into" in a right-to-left line. */}
                {locale === "ar" ? " ← " : " → "}
                {f.accounts[e.toAccount] ?? e.toAccount}
              </>
            )}
            {e.bookingReference && (
              <>
                {" · "}
                <span dir="ltr">{e.bookingReference}</span>
              </>
            )}
            {e.ownerName && <> · {e.ownerName}</>}
          </div>
          {(e.description || e.reference) && (
            <div className="mt-1 text-[12.5px] text-ink">
              {e.description}
              {e.reference && (
                <span className="text-muted">
                  {e.description ? " · " : ""}
                  <span dir="ltr">{e.reference}</span>
                </span>
              )}
            </div>
          )}
        </div>
        {signed === null ? (
          <span className="shrink-0 font-display text-[15px] font-extrabold text-ink">{money(e.amountFils)}</span>
        ) : (
          <Amount fils={signed} money={money} />
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
        <span className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
          {e.attachmentId && (
            <a
              href={`/admin/payments/receipt/${e.attachmentId}`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2 py-0.5 font-bold text-bronze no-underline hover:no-underline"
            >
              <Icon name="receipt_long" size={13} />
              {f.receipt}
            </a>
          )}
          {e.createdByEmail && <span>{f.by(e.createdByEmail)}</span>}
        </span>
        <EntryRowActions draft={draft} context={context} />
      </div>
    </li>
  );
}

function Amount({ fils, money }: { fils: number; money: (fils: number, signed?: boolean) => string }) {
  return (
    <span
      className={clsx(
        "shrink-0 font-display text-[15px] font-extrabold whitespace-nowrap",
        fils < 0 ? "text-busy" : "text-ok",
      )}
    >
      {money(fils, true)}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Bookings                                                                   */
/* -------------------------------------------------------------------------- */

function Bookings({
  bookings,
  linked,
  t,
  locale,
  money,
}: {
  bookings: LedgerBooking[];
  linked: ReturnType<typeof linkedEntriesByBooking>;
  t: Dictionary;
  locale: Locale;
  money: (fils: number, signed?: boolean) => string;
}) {
  const f = t.finance;

  if (bookings.length === 0) {
    return (
      <p className="m-0 rounded-[20px] border border-dashed border-sand-300 bg-surface p-6 text-center text-[13px] text-muted">
        {f.bookingsEmpty}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-[12px] leading-relaxed text-muted">{f.bookingsHint}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {bookings.map((b) => {
          const pos = bookingPosition(b, linked.get(b.id) ?? []);
          const percent = `${arNum(b.commissionPercent, locale)}${locale === "ar" ? "٪" : "%"}`;
          return (
            <li key={b.id} className="rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-e1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-ink">
                    <span dir="ltr">{b.reference}</span> · {b.listingName}
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-muted">
                    {arDayMonth(b.checkIn, locale)} · {b.customerName}
                    {b.ownerName && <> · {b.ownerName}</>}
                  </div>
                </div>
                <span className="shrink-0 font-display text-[15px] font-extrabold text-ink">{money(b.total * 100)}</span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-[12px]">
                <span className="flex items-center gap-2">
                  <span className="text-muted">{f.colHolder}</span>
                  {/* Read-only: everything listed here is confirmed, and the
                      holder is fixed from step 1. It is chosen on the request. */}
                  <span className="rounded-full bg-night-900 px-3 py-1 font-bold text-sand-100">
                    {f.holders[pos.holder]}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 text-muted">
                  <CommissionEditor
                    bookingId={b.id}
                    amount={b.commissionDue}
                    label={f.commissionOf(money(pos.commissionFils))}
                    locked={Boolean(b.commissionConfirmedAt)}
                  />
                  <span className="text-[10.5px]">({percent})</span>
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                {pos.heldFils !== 0 && (
                  <span className="rounded-full bg-sand-50 px-2.5 py-1 text-ink">{f.heldByRihla(money(pos.heldFils))}</span>
                )}
                {pos.guestFundsFils !== 0 && (
                  <span className="rounded-full bg-sand-50 px-2.5 py-1 text-ink">
                    {f.guestFunds}: {money(pos.guestFundsFils)}
                  </span>
                )}
                <span
                  className={clsx(
                    "rounded-full px-2.5 py-1 font-bold",
                    pos.ownerNetFils === 0 ? "bg-ok-bg text-ok" : "bg-gold-100 text-bronze",
                  )}
                >
                  {pos.ownerNetFils > 0
                    ? f.ownerNetPositive(money(pos.ownerNetFils))
                    : pos.ownerNetFils < 0
                      ? f.ownerNetNegative(money(-pos.ownerNetFils))
                      : f.ownerNetSettled}
                </span>
                {pos.holder === "OWNER" && pos.commissionFils > 0 && <CommissionState booking={b} t={t} />}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Where step 6 has got to, for an owner-collected booking. */
function CommissionState({ booking, t }: { booking: LedgerBooking; t: Dictionary }) {
  if (booking.commissionConfirmedAt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-ok-bg px-2.5 py-1 font-bold text-ok">
        <Icon name="check" size={13} />
        {t.admin.commissionReceived}
      </span>
    );
  }
  if (booking.commissionSentAt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-1 font-bold text-bronze">
        <Icon name="schedule" size={13} />
        {t.admin.commissionSent}
      </span>
    );
  }
  return <span className="rounded-full bg-sand-50 px-2.5 py-1 text-muted">{t.admin.commissionWaiting}</span>;
}

/* -------------------------------------------------------------------------- */
/* Owners                                                                     */
/* -------------------------------------------------------------------------- */

function Owners({
  summary,
  t,
  money,
  context,
}: {
  summary: FinanceSummary;
  t: Dictionary;
  money: (fils: number, signed?: boolean) => string;
  context: EntryFormContext;
}) {
  const f = t.finance;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2.5">
        <Tile icon="group" label={f.tileOwnerPayable} value={money(summary.balances.ownerPayableFils)} sub={f.weOweOwner} now={f.nowBadge} />
        <Tile icon="schedule" label={f.tileReceivable} value={money(summary.balances.rihlaReceivableFils)} sub={f.ownerOwesUs} now={f.nowBadge} />
      </div>
      <p className="m-0 text-[12px] leading-relaxed text-muted">{f.ownersHint}</p>
      {summary.owners.length === 0 ? (
        <p className="m-0 rounded-[20px] border border-dashed border-sand-300 bg-surface p-6 text-center text-[13px] text-muted">
          {f.ownersEmpty}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {summary.owners.map((o) => (
            <li
              key={o.ownerId ?? "none"}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-e1"
            >
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold text-ink">{o.name}</div>
                <div className={clsx("text-[12px] font-bold", o.netFils > 0 ? "text-busy" : "text-ok")}>
                  {o.netFils > 0 ? f.weOweOwner : f.ownerOwesUs}: {money(Math.abs(o.netFils))}
                </div>
              </div>
              {o.ownerId && (
                <FinanceEntryButton
                  label={o.netFils > 0 ? f.payOwner : f.collectFromOwner}
                  icon={o.netFils > 0 ? "send" : "payments"}
                  variant="secondary"
                  size="sm"
                  context={context}
                  draft={{
                    type: o.netFils > 0 ? "OWNER_PAYOUT" : "COMMISSION_COLLECTION",
                    ownerId: o.ownerId,
                    amount: filsToInput(Math.abs(o.netFils)),
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
