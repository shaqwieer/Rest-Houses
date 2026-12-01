"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import clsx from "clsx";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, TextInput } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useLocale } from "@/lib/i18n/provider";
import { saveMoneyHolderDefault, setBookingCommission, setBookingMoneyHolder } from "@/app/actions/finance";
import { MONEY_HOLDERS, type MoneyHolder } from "@/lib/finance/model";
import type { ActionResult } from "@/app/actions/listings";

function useAction() {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<ActionResult>, after?: () => void) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) {
        if (result.message) toast(result.message);
        after?.();
        router.refresh();
      } else {
        toast(result.error, "error");
      }
    });
  return { pending, run };
}

/** Two-way switch: who holds this booking's money. */
export function HolderSwitch({ bookingId, holder }: { bookingId: string; holder: MoneyHolder }) {
  const { t } = useLocale();
  const { pending, run } = useAction();
  return (
    <div
      role="radiogroup"
      aria-label={t.finance.colHolder}
      className={clsx("inline-flex rounded-full border border-line bg-sand-50 p-0.5", pending && "opacity-60")}
    >
      {MONEY_HOLDERS.map((h) => (
        <button
          key={h}
          type="button"
          role="radio"
          aria-checked={holder === h}
          disabled={pending}
          onClick={() => holder !== h && run(() => setBookingMoneyHolder(bookingId, h))}
          className={clsx(
            "cursor-pointer rounded-full border-0 px-3 py-1 text-[12px] font-bold transition",
            holder === h ? "bg-night-900 text-sand-100" : "bg-transparent text-muted hover:text-ink",
          )}
        >
          {t.finance.holders[h]}
        </button>
      ))}
    </div>
  );
}

/** The commission figure with a pencil, until it is confirmed received. */
export function CommissionEditor({
  bookingId,
  amount,
  label,
  locked,
}: {
  bookingId: string;
  /** Whole dirhams, as stored on the booking. */
  amount: number;
  /** The formatted figure to show. */
  label: string;
  locked: boolean;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(amount));
  const { pending, run } = useAction();

  if (locked) return <span className="font-bold text-bronze">{label}</span>;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setValue(String(amount));
          setOpen(true);
        }}
        className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-bold text-bronze hover:underline"
        aria-label={t.finance.editCommission}
      >
        {label}
        <Icon name="edit" size={14} />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} label={t.finance.editCommission}>
        <form
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => setBookingCommission(bookingId, value), () => setOpen(false));
          }}
        >
          <h2 className="m-0 font-display text-[17px] font-extrabold text-ink">{t.finance.editCommission}</h2>
          <Field label={t.finance.commissionLabel}>
            <TextInput
              value={value}
              onChange={(e) => setValue(e.target.value)}
              inputMode="numeric"
              dir="ltr"
              autoFocus
            />
          </Field>
          <div className="flex gap-2.5">
            <Button type="submit" disabled={pending} className="flex-1">
              {pending ? t.finance.saving : t.common.save}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              {t.finance.cancel}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

/** «من يستلم أموال الحجوزات الجديدة؟» */
export function DefaultHolderCard({ holder }: { holder: MoneyHolder }) {
  const { t } = useLocale();
  const f = t.finance;
  const { pending, run } = useAction();
  const options: { value: MoneyHolder; label: string; icon: "person" | "savings" }[] = [
    { value: "OWNER", label: f.holderDefaultOwner, icon: "person" },
    { value: "RIHLA", label: f.holderDefaultRihla, icon: "savings" },
  ];

  return (
    <section className="rounded-[20px] border border-line bg-surface p-4 shadow-e1">
      <h3 className="m-0 mb-1 font-display text-[15px] font-extrabold text-ink">{f.holderDefaultTitle}</h3>
      <p className="m-0 mb-3 text-[12px] leading-relaxed text-muted">{f.holderDefaultHint}</p>
      <div role="radiogroup" aria-label={f.holderDefaultTitle} className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={holder === o.value}
            disabled={pending}
            onClick={() => holder !== o.value && run(() => saveMoneyHolderDefault(o.value))}
            className={clsx(
              "flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-start text-[13px] font-bold transition disabled:opacity-60",
              holder === o.value
                ? "border-gold-600 bg-gold-100 text-bronze"
                : "border-line bg-sand-50 text-ink hover:border-gold-500",
            )}
          >
            <Icon name={holder === o.value ? "check_circle" : o.icon} size={20} />
            {o.label}
          </button>
        ))}
      </div>
      {holder === "RIHLA" && (
        <p className="m-0 mt-3 flex items-start gap-2 rounded-xl bg-gold-100/60 px-3 py-2.5 text-[12px] leading-relaxed text-ink">
          <Icon name="info" size={16} className="mt-0.5 shrink-0 text-bronze" />
          {f.holderRihlaNote}
        </p>
      )}
    </section>
  );
}
