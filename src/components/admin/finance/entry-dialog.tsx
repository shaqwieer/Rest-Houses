"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Select, TextInput } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useLocale } from "@/lib/i18n/provider";
import { deleteFinanceEntry, saveFinanceEntry } from "@/app/actions/finance";
import {
  ACCOUNTS,
  ENTRY_TYPES,
  EXPENSE_CATEGORIES,
  EXPENSE_GROUPS,
  RECEIPT_ACCEPT,
  entryFields,
  isEntryType,
  type EntryType,
} from "@/lib/finance/model";

/**
 * «إضافة حركة مالية» — the one form for every manual money movement.
 *
 * One button and one form rather than a page per kind, as the operator asked:
 * the fields change with the type chosen. An expense asks for a category, a
 * transfer for a second account, a payout for the owner and the booking, and
 * nothing asks for a field its type does not use. The same lists drive the
 * server's validation (src/lib/finance/model.ts), so the form cannot offer a
 * choice the action would refuse.
 */

export type EntryDraft = {
  id?: string;
  date: string;
  type: EntryType;
  category: string;
  amount: string;
  account: string;
  toAccount: string;
  direction: "IN" | "OUT";
  description: string;
  reference: string;
  bookingRef: string;
  ownerId: string;
  attachment?: { id: string; name: string } | null;
};

export type EntryFormContext = {
  owners: { id: string; name: string }[];
  /** Recent booking references, offered as suggestions in the booking field. */
  bookingRefs: string[];
  today: string;
};

export function blankDraft(today: string, over: Partial<EntryDraft> = {}): EntryDraft {
  return {
    date: today,
    type: "EXPENSE",
    category: "",
    amount: "",
    account: "BANK",
    toAccount: "",
    direction: "IN",
    description: "",
    reference: "",
    bookingRef: "",
    ownerId: "",
    attachment: null,
    ...over,
  };
}

export function FinanceEntryButton({
  label,
  icon = "add",
  variant = "primary",
  size = "md",
  draft,
  context,
  className,
}: {
  label: string;
  icon?: IconName;
  variant?: "primary" | "secondary" | "ghost" | "dark";
  size?: "sm" | "md";
  draft?: Partial<EntryDraft>;
  context: EntryFormContext;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const { t } = useLocale();
  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => setOpen(true)} className={className}>
        <Icon name={icon} size={18} />
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} wide label={draft?.id ? t.finance.formTitleEdit : t.finance.formTitleNew}>
        {open && (
          <EntryForm
            initial={blankDraft(context.today, draft)}
            context={context}
            onDone={() => setOpen(false)}
          />
        )}
      </Dialog>
    </>
  );
}

function EntryForm({
  initial,
  context,
  onDone,
}: {
  initial: EntryDraft;
  context: EntryFormContext;
  onDone: () => void;
}) {
  const { t } = useLocale();
  const f = t.finance;
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [type, setType] = useState<EntryType>(initial.type);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const listId = useId();

  const fields = entryFields(type);
  const editing = Boolean(initial.id);

  function onSubmit(formData: FormData) {
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await saveFinanceEntry(formData);
      if (result.ok) {
        toast(result.message ?? f.entrySaved);
        onDone();
        router.refresh();
      } else {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
      }
    });
  }

  return (
    // onSubmit, not `action`. React 19 resets a form after its `action`
    // finishes, error or not. After a refused save that wiped what the operator
    // had typed. Worse, it put the type dropdown back on its first option
    // underneath React's state, so the screen said «مصروفات» while the retry
    // posted «إيداع رأس مال». Reading the form ourselves leaves it untouched.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(new FormData(e.currentTarget));
      }}
      className="flex flex-col gap-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-display text-[18px] font-extrabold text-ink">
          {editing ? f.formTitleEdit : f.formTitleNew}
        </h2>
        <button
          type="button"
          onClick={onDone}
          aria-label={f.cancel}
          className="grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-sand-50 text-muted hover:bg-gold-100"
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      {initial.id && <input type="hidden" name="id" value={initial.id} />}

      <Field label={f.fieldType} required error={fieldErrors.type} hint={f.typeHints[type]}>
        <Select
          name="type"
          value={type}
          onChange={(e) => isEntryType(e.target.value) && setType(e.target.value)}
        >
          {ENTRY_TYPES.map((ty) => (
            <option key={ty} value={ty}>
              {f.types[ty]}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={f.fieldDate} required error={fieldErrors.date}>
          <TextInput name="date" type="date" defaultValue={initial.date} required max="2100-12-31" />
        </Field>
        <Field label={f.fieldAmount} required error={fieldErrors.amount}>
          <TextInput
            name="amount"
            inputMode="decimal"
            dir="ltr"
            defaultValue={initial.amount}
            placeholder="0.00"
            required
            autoComplete="off"
          />
        </Field>
      </div>

      {fields.category && (
        <Field label={f.fieldCategory} required error={fieldErrors.category}>
          <Select name="category" defaultValue={initial.category} required>
            <option value="" disabled>
              —
            </option>
            {EXPENSE_GROUPS.map((group) => (
              <optgroup key={group} label={f.groups[group]}>
                {EXPENSE_CATEGORIES.filter((c) => c.group === group).map((c) => (
                  <option key={c.id} value={c.id}>
                    {f.categories[c.id]}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
      )}

      <div className={fields.toAccount ? "grid grid-cols-2 gap-3" : ""}>
        <Field
          label={fields.toAccount ? f.fieldFromAccount : f.fieldAccount}
          required
          error={fieldErrors.account}
        >
          <Select name="account" defaultValue={initial.account}>
            {ACCOUNTS.map((a) => (
              <option key={a} value={a}>
                {f.accounts[a]}
              </option>
            ))}
          </Select>
        </Field>
        {fields.toAccount && (
          <Field label={f.fieldToAccount} required error={fieldErrors.toAccount}>
            <Select name="toAccount" defaultValue={initial.toAccount || "CASH"}>
              {ACCOUNTS.map((a) => (
                <option key={a} value={a}>
                  {f.accounts[a]}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>

      {fields.direction && (
        <Field label={f.fieldDirection} required>
          <Select name="direction" defaultValue={initial.direction}>
            <option value="IN">{f.directionIn}</option>
            <option value="OUT">{f.directionOut}</option>
          </Select>
        </Field>
      )}

      {(fields.owner || fields.booking) && (
        <div className={fields.owner && fields.booking ? "grid gap-3 sm:grid-cols-2" : ""}>
          {fields.owner && (
            <Field label={f.fieldOwner} error={fieldErrors.ownerId}>
              <Select name="ownerId" defaultValue={initial.ownerId}>
                <option value="">{f.fieldOwnerNone}</option>
                {context.owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {fields.booking && (
            <Field label={f.fieldBooking} hint={f.fieldBookingHint} error={fieldErrors.bookingRef}>
              <TextInput
                name="bookingRef"
                dir="ltr"
                defaultValue={initial.bookingRef}
                placeholder="RQ-2421"
                list={listId}
                autoComplete="off"
              />
              <datalist id={listId}>
                {context.bookingRefs.map((ref) => (
                  <option key={ref} value={ref} />
                ))}
              </datalist>
            </Field>
          )}
        </div>
      )}

      <Field label={f.fieldDescription}>
        <TextInput
          name="description"
          defaultValue={initial.description}
          maxLength={300}
          placeholder={f.fieldDescriptionPlaceholder}
        />
      </Field>

      <Field label={f.fieldReference}>
        <TextInput name="reference" defaultValue={initial.reference} maxLength={120} dir="ltr" autoComplete="off" />
      </Field>

      <Field label={f.fieldReceipt} hint={f.fieldReceiptHint} error={fieldErrors.receipt}>
        <input
          type="file"
          name="receipt"
          accept={RECEIPT_ACCEPT}
          className="block w-full cursor-pointer rounded-[13px] border border-dashed border-sand-300 bg-sand-50 px-3.5 py-3 text-[13px] text-muted file:me-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-gold-100 file:px-3 file:py-1.5 file:text-[12.5px] file:font-bold file:text-bronze"
        />
      </Field>
      {initial.attachment && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[13px] border border-line bg-sand-50 px-3.5 py-2.5 text-[12.5px]">
          <a
            href={`/admin/payments/receipt/${initial.attachment.id}`}
            target="_blank"
            rel="noopener"
            className="flex min-w-0 items-center gap-1.5 font-bold text-bronze no-underline"
          >
            <Icon name="receipt_long" size={16} />
            <span className="truncate">
              {f.currentReceipt}: {initial.attachment.name}
            </span>
          </a>
          <label className="flex cursor-pointer items-center gap-1.5 text-muted">
            <input type="checkbox" name="removeReceipt" value="1" className="size-4 accent-[var(--gold-600)]" />
            {f.removeReceipt}
          </label>
        </div>
      )}

      {error && (
        <p className="m-0 flex items-center gap-2 rounded-xl bg-busy-bg px-3.5 py-3 text-[13px] font-semibold text-busy">
          <Icon name="error" size={17} />
          {error}
        </p>
      )}

      <div className="flex gap-2.5">
        <Button type="submit" disabled={pending} className="flex-1">
          {pending ? f.saving : f.save}
        </Button>
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
          {f.cancel}
        </Button>
      </div>
    </form>
  );
}

/** Edit and delete for one manual entry, as a pair of small buttons. */
export function EntryRowActions({ draft, context }: { draft: EntryDraft; context: EntryFormContext }) {
  const { t } = useLocale();
  const f = t.finance;
  const router = useRouter();
  const { toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-1">
      <FinanceEntryButton
        label={f.edit}
        icon="edit"
        variant="ghost"
        size="sm"
        draft={draft}
        context={context}
        className="!px-2.5 !py-1.5"
      />
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={f.delete}
        className="grid size-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-muted hover:bg-busy-bg hover:text-busy"
      >
        <Icon name="delete" size={17} />
      </button>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        pending={pending}
        icon={<Icon name="delete" size={26} className="text-busy" />}
        title={f.delete}
        body={f.deleteConfirm}
        confirmLabel={f.deleteYes}
        cancelLabel={f.cancel}
        onConfirm={() =>
          startTransition(async () => {
            const result = await deleteFinanceEntry(draft.id ?? "");
            if (result.ok) {
              toast(result.message ?? f.entryDeleted);
              setConfirming(false);
              router.refresh();
            } else {
              toast(result.error, "error");
            }
          })
        }
      />
    </div>
  );
}
