"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { BankDetailsPanel, hasBankDetails, type BankDetails } from "./bank-details";
import {
  advanceOwnerRequestStage,
  advanceRequestStage,
  confirmCommissionTransfer,
  revertRequestStage,
  type StageSubmission,
} from "@/app/actions/requests";
import { issueBookingPayLink } from "@/app/actions/payments";
import {
  BOOKING_STAGES,
  isStageComplete,
  stageNumber,
  WORKFLOW_STAGES,
  type BookingStage,
} from "@/lib/constants";
import { arDayMonth, formatInstant } from "@/lib/dates";
import { toMoneyHolder } from "@/lib/finance/model";
import { arNum } from "@/lib/format";
import { useLocale } from "@/lib/i18n/provider";
import { paymentLinkMessage, reviewInviteMessage, whatsappLink } from "@/lib/whatsapp";

/**
 * The booking handover, drawn as the flow it is.
 *
 * ─── Why a stepper and not a row of buttons ─────────────────────────────────
 * The old card offered "confirm" and "reject" and then went quiet. Everything
 * that actually goes wrong in this business happens after that point: a balance
 * nobody chased on arrival day, a security deposit nobody gave back, a
 * commission nobody remitted, a guest nobody asked for a review. None of those
 * were anywhere in the interface, so none of them were anybody's job.
 *
 * So the card shows the whole sequence at once — done, current, and still to
 * come — and only ever offers ONE button. An owner who has never run a booking
 * properly can read the panel top to bottom and see what running one properly
 * consists of. That is the feature; the buttons are incidental.
 *
 * ─── One open step at a time ────────────────────────────────────────────────
 * Completed steps collapse to a line stating what was recorded (the amount, the
 * date). Future steps are visible but inert — deliberately visible, because a
 * step you cannot see is a step you cannot plan for, and the owner needs to
 * know on day one that they will be asked to return the security deposit.
 *
 * ─── …and the whole panel folds away ────────────────────────────────────────
 * All of the above is right for reading ONE booking and wrong for managing
 * thirty. Seven steps is roughly 400px of card, so a phone showing eleven
 * confirmed bookings is several screens of stepper between one guest's name and
 * the next — the list stops being scannable exactly when there is enough
 * business for it to matter.
 *
 * So the panel starts folded, with the header still stating where the booking
 * has got to and what the next step is. Nothing is hidden that was not already
 * a summary; the detail is one tap away.
 *
 * The exception is a request nobody has answered yet. Its step 1 IS the confirm
 * button, and this list exists to get those answered — hiding that button
 * behind a tap would be a page that hides its own purpose.
 */

export type WorkflowBooking = {
  id: string;
  reference: string;
  status: string;
  stage: string;
  checkIn: string;
  checkOut: string;
  customerName: string;
  customerPhone: string;
  listingName: string;

  total: number;
  depositDue: number;
  securityDeposit: number;
  commissionDue: number;
  commissionPercent: number;
  /** Who holds the money — decides what step 6 asks for. */
  moneyHolder: string;

  depositCollected: number | null;
  securityCollected: number | null;
  balanceCollected: number | null;
  damageDeduction: number | null;
  securityReturned: number | null;
  inspectionNotes: string | null;
  commissionReference: string | null;

  depositConfirmedAt: Date | null;
  balancePaidAt: Date | null;
  checkedOutAt: Date | null;
  inspectedAt: Date | null;
  securityReturnedAt: Date | null;
  commissionSentAt: Date | null;
  commissionConfirmedAt: Date | null;
  reviewInvitedAt: Date | null;

  /** Present once step 7 has issued a link. */
  reviewInviteUrl: string | null;
  reviewInviteExpiresAt: Date | null;
  /** The moderation state of the review the guest left, if they left one. */
  reviewStatus: string | null;
};

const STEP_ICONS: Record<string, IconName> = {
  DEPOSIT: "savings",
  BALANCE: "payments",
  CHECKOUT: "logout",
  INSPECTION: "shield",
  SECURITY: "swap_vert",
  COMMISSION: "receipt_long",
  REVIEW: "rate_review",
};

export function BookingWorkflow({
  booking,
  scope,
  reviewInviteDays,
  bank,
  canIssuePaymentLink = false,
  siteName,
}: {
  booking: WorkflowBooking;
  scope: "admin" | "owner";
  /** From site settings, so step 7 states the real validity rather than "15". */
  reviewInviteDays: number;
  /** From site settings, to sign the WhatsApp messages the link boxes send. */
  siteName: string;
  /**
   * The platform's bank account, also from site settings, so step 6 can tell
   * the owner where to send the commission it is asking them to transfer.
   * Blank fields render nothing at all — see `BankDetailsPanel`.
   */
  bank?: BankDetails | null;
  /**
   * Whether Rihla can issue a payment link for this booking right now.
   *
   * Computed server-side, because it depends on gateway credentials a browser
   * must not be told about — what crosses is the verdict. False on every
   * deployment today, and the step-2 control renders nothing at all when it is,
   * so the owner's screen is exactly what it was.
   */
  canIssuePaymentLink?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { t, locale } = useLocale();
  const [pending, startTransition] = useTransition();

  // The link the last "create review link" returned. Held in state as well as
  // read from the booking so the owner sees it the instant it exists, without
  // waiting for the router refresh that follows.
  const [freshLink, setFreshLink] = useState<string | null>(null);

  const isOwner = scope === "owner";
  const money = (n: number) => `${arNum(n, locale)} ${t.common.aed}`;
  const percent = (n: number) => `${arNum(n, locale)}${locale === "ar" ? "٪" : "%"}`;

  const stage = booking.stage as BookingStage;
  const isConfirmed = booking.status === "CONFIRMED";
  const isClosed = booking.status === "REJECTED" || booking.status === "CANCELLED";
  const reviewUrl = freshLink ?? booking.reviewInviteUrl;

  // Open by default only for a request still waiting on its first answer — see
  // the note at the top of this file. Derived from props alone: reading the
  // viewport width or localStorage for this would be a hydration mismatch on a
  // server-rendered page, and the wrong default is cheaper than a flash of the
  // wrong panel. It is initial state only, so advancing a step (which triggers
  // `router.refresh()` without unmounting) leaves the panel as the operator
  // left it.
  const [open, setOpen] = useState(booking.status === "NEW");
  const panelId = useId();

  function submit(step: StageSubmission) {
    // Every step says who this card was drawn for; see `StageSubmission`.
    const input = { ...step, moneyHolder: toMoneyHolder(booking.moneyHolder) };
    startTransition(async () => {
      const result = isOwner
        ? await advanceOwnerRequestStage(booking.id, input)
        : await advanceRequestStage(booking.id, input);

      toast(
        result.ok ? (result.message ?? t.common.saved) : result.error,
        result.ok ? "ok" : "error",
      );
      if (result.ok) {
        if (result.reviewUrl) setFreshLink(result.reviewUrl);
        router.refresh();
      }
    });
  }

  function onConfirmCommission() {
    startTransition(async () => {
      const result = await confirmCommissionTransfer(booking.id);
      toast(
        result.ok ? (result.message ?? t.common.saved) : result.error,
        result.ok ? "ok" : "error",
      );
      if (result.ok) router.refresh();
    });
  }

  function onRevert() {
    startTransition(async () => {
      const result = await revertRequestStage(booking.id);
      toast(
        result.ok ? (result.message ?? t.common.saved) : result.error,
        result.ok ? "ok" : "error",
      );
      if (result.ok) router.refresh();
    });
  }

  // A rejected or cancelled request has no workflow to show: nothing was
  // collected and nothing is owed. Showing seven greyed-out steps on it would
  // be noise on the one card that needs none.
  if (isClosed) return null;

  const total = WORKFLOW_STAGES.length;

  return (
    // `min-w-0` for the same reason as on the card that contains this — a
    // shrinkable box is the right default for a panel full of amounts,
    // references and links. See the note on `RequestCard`'s root for why it is
    // a guard rather than the fix for the overflow that was reported.
    <div className="min-w-0 rounded-[18px] border border-line bg-sand-50 p-3.5">
      {/* The header is the toggle — the whole row, not a small chevron, because
          this is used on a phone with a thumb. `text-start` because a button's
          default `text-align: center` would centre the Arabic label away from
          the card's edge it should align with. */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        // `title`, not `aria-label`: the button's own text already names what it
        // opens ("مسار الحجز · الخطوة ٢ من ٧"), and an aria-label would replace
        // that with "show the booking steps" — throwing away the progress a
        // screen-reader user would otherwise hear. `aria-expanded` carries the
        // state; this is only a hover hint for a mouse.
        title={open ? t.workflow.collapse : t.workflow.expand}
        className={clsx("flex w-full flex-col gap-0.5 text-start", open && "mb-3")}
      >
        <span className="flex w-full items-center justify-between gap-2">
          {/* `shrink-0`: this is two short words in either language and always
              fits, whereas "اكتملت جميع خطوات هذا الحجز" beside it does not at
              320px. Letting the long side wrap keeps the title on one line. */}
          <span className="flex shrink-0 items-center gap-2 font-display text-[13.5px] font-extrabold text-ink">
            <Icon name="task_alt" size={17} className="text-gold-600" />
            {t.workflow.title}
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="text-[11.5px] font-semibold text-muted">
              {stage === "DONE"
                ? t.workflow.completed
                : t.workflow.stepOf(
                    arNum(stageNumber(stage), locale),
                    arNum(total, locale),
                  )}
            </span>
            {/* One glyph rotated rather than two icons — the set has
                `expand_more` and a rotation animates, which a swapped path
                would not. */}
            <Icon
              name="expand_more"
              size={18}
              className={clsx("text-muted transition-transform", open && "rotate-180")}
            />
          </span>
        </span>

        {/* Folded, the header has to carry what the panel would have said: which
            step is next by name, not just by number. Its own full-width line, so
            a long step title wraps instead of squeezing the row above it, and
            indented past the icon so the two read as one block. */}
        {!open && stage !== "DONE" && (
          <span className="ps-[25px] text-[11.5px] text-muted">
            {t.workflow.nextStep(nextActionTitle(booking.status, stage, t, booking.moneyHolder))}
          </span>
        )}
      </button>

      {/* Hidden with a class, never unmounted. `StepPanel` holds the typed
          amounts in local state, so conditionally rendering this would throw
          away a half-filled deposit figure the moment somebody folded the card
          to look at the booking above it. */}
      <div id={panelId} className={clsx(!open && "hidden")}>
        <ol className="m-0 flex list-none flex-col gap-0 p-0">
          {WORKFLOW_STAGES.map((step, index) => {
            const done = isStageComplete(booking.stage, step);
            // Step 1 is "current" for a request nobody has answered yet, which is
            // the only stage that exists outside a confirmed booking.
            const current = booking.stage === step && (isConfirmed || step === "DEPOSIT");
            const last = index === WORKFLOW_STAGES.length - 1;

            return (
              <li key={step} className="relative flex gap-3">
                {/* rail */}
                <div className="flex flex-col items-center">
                  <span
                    className={clsx(
                      "grid size-8 shrink-0 place-items-center rounded-full border-2 text-[12px] font-extrabold transition",
                      done && "border-ok bg-ok text-white",
                      current && !done && "border-gold-600 bg-gold-100 text-bronze",
                      !done && !current && "border-line bg-surface text-off",
                    )}
                  >
                    {done ? (
                      <Icon name="check" size={16} />
                    ) : (
                      <Icon name={STEP_ICONS[step]} size={15} />
                    )}
                  </span>
                  {!last && (
                    <span
                      className={clsx(
                        "w-0.5 flex-1 rounded-full",
                        done ? "bg-ok" : "bg-line",
                      )}
                      aria-hidden
                    />
                  )}
                </div>

                {/* body */}
                <div className={clsx("min-w-0 flex-1", last ? "pb-0" : "pb-3.5")}>
                  <div
                    className={clsx(
                      "flex flex-wrap items-baseline gap-x-2 text-[12.5px] font-bold",
                      done && "text-muted",
                      current && "text-ink",
                      !done && !current && "text-off",
                    )}
                  >
                    <span>
                      {arNum(index + 1, locale)}. {stepTitle(step, t, booking.moneyHolder)}
                    </span>
                  </div>

                  {done && (
                    <p className="m-0 mt-0.5 text-[11.5px] text-muted">
                      {doneSummary(step, booking, { money, locale, t })}
                    </p>
                  )}

                  {/* The review link outlives its own step. Issuing it completes
                      step 7 and moves the booking to DONE, but the owner still
                      has to send it — so it stays on screen for as long as it is
                      valid rather than vanishing at the moment it is created. */}
                  {done && step === "REVIEW" && reviewUrl && (
                    <ReviewLinkBox url={reviewUrl} booking={booking} siteName={siteName} />
                  )}

                  {current && (
                    <StepPanel
                      step={step}
                      booking={booking}
                      scope={scope}
                      pending={pending}
                      reviewInviteDays={reviewInviteDays}
                      bank={bank}
                      money={money}
                      percent={percent}
                      reviewUrl={reviewUrl}
                      canIssuePaymentLink={canIssuePaymentLink}
                      siteName={siteName}
                      onSubmit={submit}
                      onConfirmCommission={onConfirmCommission}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {/* Undo — operators only, and never on step 1: undoing a confirmation is
            "cancel the booking", which also has to release the calendar. */}
        {!isOwner && isConfirmed && BOOKING_STAGES.indexOf(stage) > 1 && (
          <button
            type="button"
            onClick={onRevert}
            disabled={pending}
            className="mt-1 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold text-muted transition hover:text-busy disabled:opacity-50"
          >
            <Icon name="history" size={14} />
            {t.workflow.undo}
          </button>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* One step's controls                                                        */
/* -------------------------------------------------------------------------- */

function StepPanel({
  step,
  booking,
  scope,
  pending,
  reviewInviteDays,
  bank,
  money,
  percent,
  reviewUrl,
  canIssuePaymentLink,
  siteName,
  onSubmit,
  onConfirmCommission,
}: {
  step: BookingStage;
  booking: WorkflowBooking;
  scope: "admin" | "owner";
  pending: boolean;
  reviewInviteDays: number;
  bank?: BankDetails | null;
  money: (n: number) => string;
  percent: (n: number) => string;
  reviewUrl: string | null;
  canIssuePaymentLink: boolean;
  siteName: string;
  onSubmit: (input: StageSubmission) => void;
  onConfirmCommission: () => void;
}) {
  const { t, locale } = useLocale();

  // Amounts start at what was quoted and are editable, which is the point:
  // owner and guest settling on a different figure over WhatsApp is the normal
  // case here, and the stored "collected" columns exist to record what really
  // happened rather than what the system assumed.
  const [deposit, setDeposit] = useState(String(booking.depositDue));
  const [security, setSecurity] = useState(String(booking.securityDeposit));
  const outstanding = Math.max(0, booking.total - (booking.depositCollected ?? 0));
  const [balance, setBalance] = useState(String(outstanding));
  const [damage, setDamage] = useState("0");
  const [notes, setNotes] = useState("");
  const [reference, setReference] = useState("");

  const held = booking.securityCollected ?? booking.securityDeposit;
  const returning = Math.max(0, held - (Number(damage) || 0));
  const isOwner = scope === "owner";
  const rihlaHolds = toMoneyHolder(booking.moneyHolder) === "RIHLA";

  const body = (text: string) => (
    <p className="m-0 mt-1 text-[11.5px] leading-relaxed text-muted">{text}</p>
  );

  // Rihla's own money: only an operator can say it arrived or went back, and the
  // server refuses the owner. So the owner reads who does it instead of a form.
  if (isOwner && rihlaHolds && (step === "DEPOSIT" || step === "BALANCE" || step === "SECURITY")) {
    const byRihla = {
      DEPOSIT: t.workflow.depositByRihla,
      BALANCE: t.workflow.balanceByRihla,
      SECURITY: t.workflow.securityByRihla,
    };
    return (
      <p className="m-0 mt-1.5 flex items-start gap-1.5 text-[11.5px] leading-relaxed font-semibold text-bronze">
        <Icon name="schedule" size={14} className="mt-0.5 shrink-0" />
        {byRihla[step]}
      </p>
    );
  }

  if (step === "DEPOSIT") {
    return (
      <div className="mt-1.5">
        {body(t.workflow.depositBody)}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <AmountInput
            label={t.workflow.depositAmount}
            value={deposit}
            onChange={setDeposit}
            hint={money(booking.depositDue)}
          />
          <AmountInput
            label={t.workflow.securityAmount}
            value={security}
            onChange={setSecurity}
            hint={money(booking.securityDeposit)}
          />
        </div>
        <p className="m-0 mt-1.5 text-[11px] text-muted">{t.workflow.depositHint}</p>
        <StepButton
          pending={pending}
          onClick={() =>
            onSubmit({
              step,
              depositCollected: Number(deposit) || 0,
              securityCollected: Number(security) || 0,
            })
          }
          label={t.workflow.depositAction}
          icon="event_available"
        />
      </div>
    );
  }

  if (step === "BALANCE") {
    return (
      <div className="mt-1.5">
        {body(t.workflow.balanceBody(arDayMonth(booking.checkIn, locale)))}
        <div className="mt-2 flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-[11.5px]">
          <span className="text-muted">{t.workflow.outstanding}</span>
          <span className="font-bold text-ink">{money(outstanding)}</span>
        </div>
        <div className="mt-2">
          <AmountInput
            label={t.workflow.balanceAmount}
            value={balance}
            onChange={setBalance}
            hint={money(outstanding)}
          />
        </div>
        {/* ---- the semi-self payment link ----

            Step 2 is where it belongs: the owner has already confirmed the
            booking at step 1 — which is the precondition `issuePaymentLink`
            enforces server-side — and this step is where they are chasing what
            is still owed. Asking the guest to pay before the dates were agreed
            would be the wrong way round, commercially and in the code.

            Renders nothing unless the platform can actually issue one, so on
            every deployment today this step looks exactly as it did. */}
        {canIssuePaymentLink && <PaymentLinkBox booking={booking} siteName={siteName} />}

        <StepButton
          pending={pending}
          onClick={() => onSubmit({ step, balanceCollected: Number(balance) || 0 })}
          label={t.workflow.balanceAction}
          icon="payments"
        />
      </div>
    );
  }

  if (step === "CHECKOUT") {
    return (
      <div className="mt-1.5">
        {body(t.workflow.checkoutBody)}
        <StepButton
          pending={pending}
          onClick={() => onSubmit({ step })}
          label={t.workflow.checkoutAction}
          icon="logout"
        />
      </div>
    );
  }

  if (step === "INSPECTION") {
    return (
      <div className="mt-1.5">
        {body(t.workflow.inspectionBody)}
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder={t.workflow.inspectionNotes}
          className="mt-2 w-full resize-y rounded-xl border border-line bg-surface px-3 py-2 text-[12px] text-ink outline-none focus:border-gold-500"
        />
        <StepButton
          pending={pending}
          onClick={() => onSubmit({ step, inspectionNotes: notes })}
          label={t.workflow.inspectionAction}
          icon="shield"
        />
      </div>
    );
  }

  if (step === "SECURITY") {
    return (
      <div className="mt-1.5">
        {body(t.workflow.securityBody(money(held)))}
        <div className="mt-2">
          <AmountInput
            label={t.workflow.damageAmount}
            value={damage}
            onChange={setDamage}
            max={held}
          />
        </div>
        <div className="mt-2 flex items-center justify-between rounded-xl bg-ok-bg px-3 py-2 text-[11.5px]">
          <span className="font-semibold text-ok">{t.workflow.toReturn}</span>
          <span className="font-extrabold text-ok">{money(returning)}</span>
        </div>
        <StepButton
          pending={pending}
          onClick={() => onSubmit({ step, damageDeduction: Number(damage) || 0 })}
          label={t.workflow.securityAction}
          icon="swap_vert"
        />
      </div>
    );
  }

  if (step === "COMMISSION") {
    // Two halves: the owner says they sent it, then an operator says it landed.
    // While the first is done and the second is not, both sides see the same
    // waiting line rather than an action neither of them should press.
    const sent = Boolean(booking.commissionSentAt);
    // Rihla already has the money and keeps its commission out of it: nothing
    // to transfer, so no bank details and no reference, only a way on. `sent`
    // beside it means the owner declared a transfer before the booking was
    // switched, and only an operator can say whether that money arrived.
    const continueWithout = (
      <StepButton
        pending={pending}
        onClick={() => onSubmit({ step })}
        label={sent ? t.workflow.commissionNotArrivedAction : t.workflow.commissionKeptAction}
        icon="check"
      />
    );

    return (
      <div className="mt-1.5">
        {body(
          (rihlaHolds ? t.workflow.commissionKeptBody : t.workflow.commissionBody)(
            percent(booking.commissionPercent),
            money(booking.commissionDue),
          ),
        )}
        <div className="mt-2 flex items-center justify-between rounded-xl bg-gold-100 px-3 py-2.5">
          <span className="text-[11.5px] font-semibold text-bronze">
            {t.admin.commissionCol}
          </span>
          <span className="font-display text-[15px] font-extrabold text-bronze">
            {money(booking.commissionDue)}
          </span>
        </div>

        {sent ? (
          <>
            <p className="m-0 mt-2 flex items-center gap-1.5 text-[11.5px] font-semibold text-bronze">
              <Icon name="schedule" size={14} />
              {t.workflow.commissionAwaitingAdmin}
            </p>
            {booking.commissionSentAt && (
              <p className="m-0 mt-0.5 text-[11px] text-muted">
                {t.workflow.commissionSentOn(formatInstant(booking.commissionSentAt, locale))}
                {booking.commissionReference && (
                  <>
                    {" · "}
                    <span dir="ltr">{booking.commissionReference}</span>
                  </>
                )}
              </p>
            )}
            {!isOwner && (
              <StepButton
                pending={pending}
                onClick={onConfirmCommission}
                label={t.workflow.commissionConfirmAction}
                icon="verified"
              />
            )}
            {!isOwner && rihlaHolds && continueWithout}
          </>
        ) : rihlaHolds ? (
          continueWithout
        ) : (
          <>
            {/* Where the money goes. Rendered only on the half of this step
                that asks for a transfer — once it has been sent, the account
                details are noise, and the panel is replaced by the "waiting on
                the operator" line above.

                An owner with no account details on screen is told so plainly
                rather than left to guess: the alternative is a transfer to a
                number remembered from somewhere else. */}
            {hasBankDetails(bank) ? (
              <BankDetailsPanel bank={bank!} />
            ) : (
              <p className="m-0 mt-2 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-busy">
                <Icon name="error" size={14} className="mt-0.5 shrink-0" />
                {t.workflow.bankDetailsMissing}
              </p>
            )}

            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              dir="ltr"
              placeholder={t.workflow.commissionRef}
              className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[12px] text-ink outline-none focus:border-gold-500"
            />
            <StepButton
              pending={pending}
              onClick={() => onSubmit({ step, commissionReference: reference })}
              label={t.workflow.commissionAction}
              icon="send"
            />
          </>
        )}
      </div>
    );
  }

  // step === "REVIEW"
  return (
    <div className="mt-1.5">
      {body(t.workflow.reviewBody(arNum(reviewInviteDays, locale)))}
      {reviewUrl ? (
        <ReviewLinkBox url={reviewUrl} booking={booking} siteName={siteName} />
      ) : (
        <StepButton
          pending={pending}
          onClick={() => onSubmit({ step })}
          label={t.workflow.reviewAction}
          icon="link"
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/**
 * "Send the guest a payment link" — the owner-facing half of the semi-self flow.
 *
 * Deliberately modelled on `ReviewLinkBox` below rather than invented: both
 * mint a single-use token for a guest who has no account, both hand it over on
 * WhatsApp, and an owner who has used one already knows how the other works.
 *
 * The link is held in local state as well as returned, so it appears the moment
 * it exists rather than after a router refresh — same reason `freshLink` exists
 * for the review invite.
 *
 * Nothing about the amount is decided here. `issueBookingPayLink` reads what is
 * owed from the booking row, and the link the guest opens reads it back from
 * the `PaymentLink` row; this component never sees a figure it could get wrong.
 */
function PaymentLinkBox({ booking, siteName }: { booking: WorkflowBooking; siteName: string }) {
  const { t, locale } = useLocale();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [url, setUrl] = useState<string | null>(null);

  const message = paymentLinkMessage({
    siteName,
    reference: booking.reference,
    listingName: booking.listingName,
    url: url ?? "",
    locale,
  });

  if (!url) {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await issueBookingPayLink(booking.id, "BALANCE");
            if (!result.ok) {
              toast(result.error, "error");
              return;
            }
            if (result.url) setUrl(result.url);
            toast(result.message ?? t.payments.linkIssued, "ok");
          })
        }
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-gold-500 bg-gold-100 px-3 py-2 text-[11.5px] font-bold text-bronze disabled:opacity-60"
      >
        <Icon name="link" size={14} />
        {t.workflow.issuePaymentLink}
      </button>
    );
  }

  return (
    <div className="mt-2 min-w-0 rounded-xl border border-gold-500 bg-gold-100 p-2.5">
      <p className="m-0 mb-1.5 text-[11.5px] font-bold text-bronze">
        {t.workflow.paymentLinkReady}
      </p>
      {/* `break-all` + `line-clamp-2` for the reason spelled out on the review
          link below: a `truncate`d URL still forces its own min-content width
          onto the whole admin layout and zooms a phone out to fit. */}
      <p
        dir="ltr"
        title={url}
        className="m-0 mb-2 line-clamp-2 rounded-lg bg-surface px-2 py-1.5 text-[10.5px] break-all text-muted"
      >
        {url}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            navigator.clipboard
              ?.writeText(url)
              .then(() => toast(t.workflow.linkCopied, "ok"))
              .catch(() => toast(t.workflow.copyLink, "error"));
          }}
          className="flex min-w-28 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-2 text-[11.5px] font-bold text-ink"
        >
          <Icon name="content_copy" size={14} />
          {t.workflow.copyLink}
        </button>
        <a
          href={whatsappLink(booking.customerPhone, message)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-28 flex-1 items-center justify-center gap-1.5 rounded-lg bg-wa px-2 py-2 text-[11.5px] font-bold text-wa-ink no-underline hover:no-underline"
        >
          <Icon name="chat" size={14} />
          {t.workflow.sendOnWhatsapp}
        </a>
      </div>
    </div>
  );
}

function ReviewLinkBox({
  url,
  booking,
  siteName,
}: {
  url: string;
  booking: WorkflowBooking;
  siteName: string;
}) {
  const { t, locale } = useLocale();
  const { toast } = useToast();

  const message = reviewInviteMessage({
    siteName,
    listingName: booking.listingName,
    url,
    locale,
  });

  return (
    <div className="mt-2 min-w-0 rounded-xl border border-gold-500 bg-gold-100 p-2.5">
      <p className="m-0 mb-1.5 text-[11.5px] font-bold text-bronze">
        {t.workflow.reviewLinkReady}
      </p>
      {/* ─── `break-all`, and why `truncate` was not enough ───────────────────
          This line used to be `truncate`, and it still broke the page on a
          phone: the whole admin layout was pushed wider than the screen and the
          browser zoomed out to fit.

          `truncate` is `overflow:hidden` + `text-overflow:ellipsis` +
          **`white-space:nowrap`**, and that last part is the problem. Clipping
          happens at paint time, but `nowrap` means the element's *min-content*
          width is the entire unbroken string — measured here at 472px for a
          93-character review URL. Min-content is what a grid track with
          `min-width:auto` sizes itself to, so the card, its track and the page
          were all forced to 472px+ no matter how the text was later clipped. An
          element cannot ellipsis its way out of the width it demands.

          Allowing a break anywhere drops min-content from 472px to 23px — it
          becomes one character, so this line can never size anything again.
          `line-clamp-2` keeps it to two lines, which is enough to recognise the
          link; the copy button below is how anyone actually takes it, and the
          full value is in the `title` for a hover. */}
      <p
        dir="ltr"
        title={url}
        className="m-0 mb-2 line-clamp-2 rounded-lg bg-surface px-2 py-1.5 text-[10.5px] break-all text-muted"
      >
        {url}
      </p>
      {/* Wraps rather than squashing: at a phone width these two Arabic labels
          do not fit side by side, and a button whose text is clipped mid-word
          is worse than one on its own line. */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            // `navigator.clipboard` is unavailable over plain HTTP and in some
            // in-app browsers. The link is on screen and selectable either way,
            // so a failure says so rather than silently doing nothing.
            navigator.clipboard
              ?.writeText(url)
              .then(() => toast(t.workflow.linkCopied, "ok"))
              .catch(() => toast(t.workflow.copyLink, "error"));
          }}
          className="flex min-w-28 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-2 text-[11.5px] font-bold text-ink"
        >
          <Icon name="content_copy" size={14} />
          {t.workflow.copyLink}
        </button>
        <a
          href={whatsappLink(booking.customerPhone, message)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-28 flex-1 items-center justify-center gap-1.5 rounded-lg bg-wa px-2 py-2 text-[11.5px] font-bold text-wa-ink no-underline hover:no-underline"
        >
          <Icon name="chat" size={14} />
          {t.workflow.sendOnWhatsapp}
        </a>
      </div>
      {booking.reviewInviteExpiresAt && (
        <p className="m-0 mt-1.5 text-[10.5px] text-bronze">
          {t.workflow.inviteExpires(formatInstant(booking.reviewInviteExpiresAt, locale))}
        </p>
      )}
    </div>
  );
}

function AmountInput({
  label,
  value,
  onChange,
  hint,
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  max?: number;
}) {
  const { t } = useLocale();
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10.5px] font-semibold text-muted">{label}</span>
      <span className="flex items-center gap-1 rounded-xl border border-line bg-surface px-2.5 py-1.5">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-w-0 border-0 bg-transparent text-[13px] font-bold text-ink outline-none"
        />
        <span className="shrink-0 text-[10.5px] text-muted">{t.common.aed}</span>
      </span>
      {hint && <span className="text-[10px] text-off">{hint}</span>}
    </label>
  );
}

function StepButton({
  pending,
  onClick,
  label,
  icon,
}: {
  pending: boolean;
  onClick: () => void;
  label: string;
  icon: IconName;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-ok p-2.5 text-[12.5px] font-bold text-white transition hover:brightness-110 disabled:opacity-60"
    >
      <Icon name={icon} size={16} />
      {label}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                       */
/* -------------------------------------------------------------------------- */

type T = ReturnType<typeof useLocale>["t"];

/**
 * What the folded header names as the next thing to do.
 *
 * Not simply `stepTitle(stage)`, because `stage` is "DEPOSIT" on a request
 * nobody has answered — that is the column's default, not a step in progress
 * (see the note on `stage` in prisma/schema.prisma). Naming step 1's title
 * there would tell the operator the next thing to do is "استلام العربون
 * والتأمين", when the button that step offers actually confirms the booking and
 * closes the calendar. Exported so the rule can be tested without a click:
 * a NEW request renders unfolded, so this line is only reachable by hand.
 */
export function nextActionTitle(
  status: string,
  stage: BookingStage,
  t: T,
  moneyHolder?: string,
): string {
  return status === "NEW" ? t.workflow.depositAction : stepTitle(stage, t, moneyHolder);
}

function stepTitle(step: BookingStage, t: T, moneyHolder?: string): string {
  const titles: Record<string, string> = {
    DEPOSIT: t.workflow.depositTitle,
    BALANCE: t.workflow.balanceTitle,
    CHECKOUT: t.workflow.checkoutTitle,
    INSPECTION: t.workflow.inspectionTitle,
    SECURITY: t.workflow.securityTitle,
    // Nothing to transfer when Rihla holds the money, and the title is visible
    // from day one.
    COMMISSION:
      toMoneyHolder(moneyHolder) === "RIHLA"
        ? t.workflow.commissionKeptTitle
        : t.workflow.commissionTitle,
    REVIEW: t.workflow.reviewTitle,
  };
  return titles[step] ?? step;
}

/**
 * What a completed step collapses to.
 *
 * States the figure that was recorded, not just that it happened: "received
 * 1,500" is the line an owner reconciling their own books needs, and it is the
 * only place the difference between what was quoted and what was taken is
 * visible after the fact.
 */
function doneSummary(
  step: BookingStage,
  b: WorkflowBooking,
  ctx: { money: (n: number) => string; locale: "ar" | "en"; t: T },
): string {
  const { money, locale, t } = ctx;

  switch (step) {
    case "DEPOSIT": {
      const parts = [`${t.workflow.received} ${money(b.depositCollected ?? 0)}`];
      if ((b.securityCollected ?? 0) > 0) {
        parts.push(`${t.listing.securityDepositLabel} ${money(b.securityCollected ?? 0)}`);
      }
      return parts.join(" · ");
    }
    case "BALANCE":
      return `${t.workflow.received} ${money(b.balanceCollected ?? 0)}`;
    case "CHECKOUT":
      return formatInstant(b.checkedOutAt, locale);
    case "INSPECTION":
      return b.inspectionNotes || formatInstant(b.inspectedAt, locale);
    case "SECURITY": {
      const returned = `${t.workflow.toReturn} ${money(b.securityReturned ?? 0)}`;
      return (b.damageDeduction ?? 0) > 0
        ? `${returned} · ${t.workflow.damageAmount} ${money(b.damageDeduction ?? 0)}`
        : returned;
    }
    case "COMMISSION":
      // Passed without a transfer, because Rihla already had the money.
      if (toMoneyHolder(b.moneyHolder) === "RIHLA" && !b.commissionConfirmedAt) {
        return t.workflow.commissionKeptDone(money(b.commissionDue));
      }
      return `${money(b.commissionDue)} · ${formatInstant(b.commissionConfirmedAt, locale)}`;
    case "REVIEW":
      return b.reviewStatus === "APPROVED"
        ? t.workflow.reviewPublished
        : b.reviewStatus === "PENDING"
          ? t.workflow.reviewPending
          : b.reviewStatus === "REJECTED"
            ? t.workflow.reviewRefused
            : t.workflow.reviewNotSubmitted;
    default:
      return "";
  }
}
