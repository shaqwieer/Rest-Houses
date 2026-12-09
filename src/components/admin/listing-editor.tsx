"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { Chip, Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import {
  addListingImages,
  addOwnerListingImages,
  deleteListingImage,
  deleteOwnerListingImage,
  makeImageCover,
  makeOwnerImageCover,
  saveListing,
  saveOwnerListing,
} from "@/app/actions/listings";
import { AMENITIES, CATEGORIES, CITIES, label } from "@/lib/constants";
import { useLocale } from "@/lib/i18n/provider";
import { track } from "@/lib/tracking-events";
import { arNum } from "@/lib/format";
import { PAYMENT_MODES_FIELD } from "@/lib/constants";
import { stayHourOptions } from "@/lib/clock";

import { CANCEL_POLICIES } from "@/lib/policies";
import { resolveMoneyHolder, type MoneyHolder } from "@/lib/finance/model";
import type { Locale } from "@/lib/i18n/config";
import type { WeekendMode } from "@/lib/dates";

/**
 * Listing create/edit form — mobile-first, single column, thumb-sized controls.
 *
 * One component serves both dashboards, switched by `scope`:
 *   • "admin" — every field, including the editorial `verified`/`featured`
 *     badges and the owner assignment
 *   • "owner" — everything except those, because a listing's owner marking it
 *     "verified" would defeat the badge and self-featuring would let owners
 *     promote themselves onto the home page. The server enforces this
 *     independently (see `listingColumns` in actions/listings.ts); hiding the
 *     controls is the UX half of the same rule.
 *
 * Images are handled separately from the text fields, and only for a listing
 * that already exists: uploading needs a listing id to attach rows to. On a new
 * listing the gallery block therefore says to save first, rather than silently
 * dropping the photos.
 */

export type ListingDraft = {
  id: string | null;
  name: string;
  description: string;
  city: string;
  area: string;
  /**
   * English versions of the three free-text fields. All optional — blank means
   * "show the Arabic text to English readers too", which is what
   * `localizeListing()` in src/lib/listings.ts does. See the English card below
   * the description, and the note on `nameEn` in prisma/schema.prisma.
   */
  nameEn: string;
  descriptionEn: string;
  areaEn: string;
  pricePerNight: number;
  weekendPrice: number;
  /** Occasion rate — Eid, National Day. 0 = not offered. Days set on the calendar. */
  holidayPrice: number;
  /** The rates for a stay of two nights or more — weekday, weekend. 0 = not offered. */
  multiNightPrice: number;
  multiNightWeekendPrice: number;
  /** Which days `weekendPrice` covers — "short" (Fri+Sat) or "long" (+Sunday). */
  weekendMode: WeekendMode;
  /** «الويكند ليلتين على الأقل» — no single weekend night for guests. */
  weekendMinTwoNights: boolean;
  /**
   * This rest house's own stay policy.
   *
   * `checkInHour` / `checkOutHour` are 0–23 or null for "inherit the
   * platform's". `checkInTime` / `checkOutTime` are the free text this listing
   * had before the menu existed — passed in only so the first option of the
   * menu can name it, never edited directly again.
   *
   * On `freeCancelHours`, null is NOT 0: 0 is an owner saying they allow no
   * free cancellation. See `resolveFreeCancelHours` in src/lib/policies.ts.
   */
  checkInHour: number | null;
  checkOutHour: number | null;
  checkInTime: string;
  checkOutTime: string;
  /** One of CANCEL_POLICIES, or "" for a listing that predates the list. */
  cancelPolicy: string;
  /** The old number, shown in the first option so the menu tells the truth. */
  freeCancelHours: number | null;
  /**
   * Day-use (بدون مبيت) rates, the hour the guest leaves by, and the refundable
   * security deposit. 0 / "" everywhere means "not offered", and a listing left
   * that way shows nothing extra to a visitor — which is why they are plain
   * numbers rather than nullable: there is no third "inherit" state to model.
   */
  dayUsePrice: number;
  dayUseWeekendPrice: number;
  /** null = day bookings not offered. No platform fallback for this one. */
  dayUseCheckOutHour: number | null;
  dayUseCheckOutTime: string;
  securityDeposit: number;
  /** Full profile URL, or "" for a rest house with no Instagram. */
  instagram: string;
  capacity: number;
  /** 0 = not stated; the card and the page then show nothing for it. */
  bedrooms: number;
  lat: number;
  lng: number;
  /** null = "use the platform default" — distinct from 0, "no deposit". */
  depositPercent: number | null;
  /**
   * Which payment modes this rest house takes — PAYMENT_MODES ids.
   *
   * `null` means "inherit whatever the platform offers", which is what every
   * listing resolves to until an owner narrows it. NOT `[]`: an empty array is
   * a real, different answer ("take nothing online"), and collapsing the two
   * would silently re-enable a checkout an owner switched off. Same
   * nullable-inherit contract as `depositPercent` above.
   */
  paymentModes: string[] | null;
  amenityIds: string[];
  categoryIds: string[];
  verified: boolean;
  featured: boolean;
  published: boolean;
  ownerName: string;
  ownerWhatsapp: string;
  /** Admin only. null = follow the platform's setting. */
  moneyHolder?: MoneyHolder | null;
  ownerId: string | null;
  images: { id: string; url: string; alt: string }[];
};

/** `whatsapp` is display-formatted, for the booking-number placeholder. */
export type OwnerOption = { id: string; name: string; whatsapp: string };

export function ListingEditor({
  draft,
  scope = "admin",
  platformDepositPercent,
  platformPaymentModes,
  platformPolicy,
  platformMoneyHolder = "OWNER",
  owners = [],
  ownerWhatsapp,
  bookingNumberSetByAdmin = false,
}: {
  draft: ListingDraft;
  scope?: "admin" | "owner";
  /** Shown as the fallback hint next to the deposit field. */
  platformDepositPercent: number;
  /**
   * The payment modes the PLATFORM currently offers — the ceiling this listing
   * can narrow but never widen.
   *
   * Computed server-side by `platformPaymentModes()`, because whether a gateway
   * is usable depends on credentials the browser must not be told about. Today
   * it is `["MANUAL"]` on every deployment, which is exactly why the block below
   * renders nothing: one option is not a choice.
   */
  platformPaymentModes: string[];
  /**
   * What a blank policy field resolves to, shown as the placeholder in each
   * box. Without it "leave blank for the default" asks the owner to trust a
   * default they cannot see — and the times are free text, so there is no way
   * for them to guess it.
   */
  platformPolicy: { checkInTime: string; checkOutTime: string; freeCancelHours: number };
  /** Admin only: what "follow the general setting" currently resolves to. */
  platformMoneyHolder?: MoneyHolder;
  /** Admin only: the owners a listing can be assigned to. */
  owners?: OwnerOption[];
  /** Owner only: the number this listing's booking requests go to, shown read-only. */
  ownerWhatsapp?: string;
  /**
   * Owner only: the number above is one the admin set for this rest house,
   * not the owner's profile number — so editing the profile will not change
   * it, and the read-only row must not suggest it will.
   */
  bookingNumberSetByAdmin?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { t, locale } = useLocale();
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  // Which owner the dropdown points at, so the booking-number field can show
  // that owner's number as its placeholder: an empty field means "theirs".
  const [ownerChoice, setOwnerChoice] = useState(draft.ownerId ?? "");
  const chosenOwner = owners.find((o) => o.id === ownerChoice);
  // "" = follow the platform's setting. State, because the note under the
  // choice depends on what it resolves to.
  const [moneyHolder, setMoneyHolder] = useState<MoneyHolder | "">(draft.moneyHolder ?? "");
  /** The photo whose delete button was tapped once and is awaiting a confirm. */
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [amenities, setAmenities] = useState<string[]>(draft.amenityIds);
  const [categories, setCategories] = useState<string[]>(draft.categoryIds);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [coordinates, setCoordinates] = useState(`${draft.lat}, ${draft.lng}`);

  const isNew = draft.id === null;
  const isOwner = scope === "owner";
  const backHref = isOwner ? "/owner/listings" : "/admin/listings";

  function toggle(list: string[], setList: (v: string[]) => void, id: string) {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setErrors({});

    // Split the single "lat, lng" field the owner pastes from Google Maps.
    const [latRaw, lngRaw] = coordinates.split(",").map((p) => p.trim());
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setErrors({ coordinates: t.admin.coordinatesFormat });
      toast(t.admin.coordinatesInvalid, "error");
      return;
    }
    formData.set("lat", String(lat));
    formData.set("lng", String(lng));

    // Chips are React state, not form controls, so append them explicitly.
    for (const id of amenities) formData.append("amenities", id);
    for (const id of categories) formData.append("categories", id);

    startTransition(async () => {
      const result = isOwner
        ? await saveOwnerListing(formData)
        : await saveListing(formData);
      if (result.ok) {
        /**
         * The owner-side half of the plan's funnel: "Add Property" and
         * "Complete Property Setup".
         *
         * Only for an OWNER. An operator adding a rest house from /admin is
         * staff doing their job, not a campaign paying off, and counting it
         * would put the team's own working day into the owner-acquisition
         * numbers.
         *
         * These reach a platform only when the operator has switched owner-area
         * tracking on — /owner sits outside the public shell, which loads no
         * pixel by default. `track` no-ops safely when nothing is loaded, so
         * the call site does not need to know which it is.
         *
         * "Setup complete" is *published*, not *saved*: a draft nobody can book
         * is not a rest house on the platform yet.
         */
        if (isOwner) {
          // The slug comes back from the action, which is the only place that
          // knows it — the draft carries the name, not the URL.
          const payload = { id: result.slug ?? "", name: draft.name };
          const published = formData.get("published") === "on";

          // Split on `isNew` rather than testing `draft.published` in both
          // branches. `draft` is the state BEFORE this save, refreshed by the
          // `router.refresh()` below — so a branch that reads it for a listing
          // that did not exist a moment ago is racing a refresh for an answer
          // it already knows.
          if (isNew) {
            track("AddProperty", payload);
            if (published) track("CompletePropertySetup", payload);
          } else if (published && !draft.published) {
            // The transition, not the state: re-saving a rest house that was
            // already live is an edit, and reporting it would count one
            // successful onboarding once a week forever.
            track("CompletePropertySetup", payload);
          }
        }
        toast(result.message ?? t.common.saved);
        if (isNew && result.id) {
          // Land on the saved listing so images can be uploaded next.
          router.replace(`${backHref}/${result.id}`);
        } else {
          router.refresh();
        }
      } else {
        setErrors(result.fieldErrors ?? {});
        toast(result.error, "error");
      }
    });
  }

  function onPickFiles(files: FileList | null) {
    if (!files || files.length === 0 || !draft.id) return;
    const list = Array.from(files);

    setUploading(true);
    startTransition(async () => {
      const result = isOwner
        ? await addOwnerListingImages(draft.id!, list)
        : await addListingImages(draft.id!, list);
      toast(
        result.ok ? (result.message ?? t.common.saved) : result.error,
        result.ok ? "ok" : "error",
      );
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (result.ok) router.refresh();
    });
  }

  function onDeleteImage(imageId: string) {
    setConfirmingDelete(null);
    startTransition(async () => {
      const result = isOwner
        ? await deleteOwnerListingImage(imageId)
        : await deleteListingImage(imageId);
      toast(
        result.ok ? (result.message ?? t.common.deleted) : result.error,
        result.ok ? "ok" : "error",
      );
      if (result.ok) router.refresh();
    });
  }

  function onMakeCover(imageId: string) {
    startTransition(async () => {
      const result = isOwner ? await makeOwnerImageCover(imageId) : await makeImageCover(imageId);
      toast(
        result.ok ? (result.message ?? t.common.saved) : result.error,
        result.ok ? "ok" : "error",
      );
      if (result.ok) router.refresh();
    });
  }

  const sectionLabel = "mb-2.5 text-[12.5px] font-bold text-bronze";

  /**
   * What "leave the first option selected" currently resolves to.
   *
   * Two cases, same as the hour menus. A listing carrying an old
   * `freeCancelHours` shows that number, because that is the promise its page
   * is making right now; one carrying nothing shows the platform's window. In
   * both cases the owner is looking at the answer they would keep, not a label
   * that merely says "default".
   */
  const cancelWindowLabel = (hours: number) =>
    // 0 goes through the same "in words" branch here as it does on the listing
    // page and in the booking form. The platform's window can be 0 too — the
    // settings field allows it — so guarding only the listing's own figure
    // would print "حتى ٠ ساعة" in the menu of every listing that inherits from
    // a platform allowing no free cancellation.
    hours > 0 ? t.listing.upToHours(arNum(hours, locale)) : t.listing.noFreeCancel;

  const inheritedCancelLabel = cancelWindowLabel(
    draft.freeCancelHours === null ? platformPolicy.freeCancelHours : draft.freeCancelHours,
  );

  return (
    <div className="animate-fade-up">
      <div className="mb-4.5 flex items-center gap-3">
        <Link
          href={backHref}
          aria-label={t.common.back}
          className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-ink no-underline hover:no-underline"
        >
          {/* The glyph points back along the reading direction, so it flips with
              the document: "forward" arrow in RTL is visually a back arrow. */}
          <Icon name={locale === "ar" ? "arrow_forward" : "arrow_back"} size={20} />
        </Link>
        <h1 className="m-0 font-display text-[19px] font-extrabold text-ink">
          {isNew ? t.admin.newListingTitle : t.admin.editListingTitle}
        </h1>
      </div>

      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface p-4 shadow-e1 md:p-5"
      >
        {draft.id && <input type="hidden" name="id" value={draft.id} />}

        {/* ---- images ---- */}
        <div>
          <div className={sectionLabel}>{t.admin.photosLabel}</div>

          {isNew ? (
            <p className="m-0 flex items-center gap-2 rounded-[13px] border border-dashed border-sand-300 bg-sand-50 px-3.5 py-3 text-[12.5px] text-muted">
              <Icon name="info" size={18} className="text-bronze" />
              {t.admin.saveBeforePhotos}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                {draft.images.map((img, i) => (
                  <div
                    key={img.id}
                    className="relative aspect-4/3 overflow-hidden rounded-[13px] border border-line bg-sand-100"
                  >
                    <Image src={img.url} alt={img.alt} fill sizes="120px" className="object-cover" />

                    {i === 0 && (
                      <span className="absolute bottom-1 start-1 rounded-md bg-night-900/85 px-1.5 py-0.5 text-[9.5px] font-bold text-gold-300">
                        {t.admin.coverPhoto}
                      </span>
                    )}

                    {/* Corner buttons, always visible. They used to sit in a
                        hover-revealed overlay, and a phone has no hover: the
                        overlay stayed invisible but still covered the tile, so
                        a tap anywhere near the middle of a photo landed on the
                        hidden delete button and removed it with no warning. */}
                    {confirmingDelete === img.id ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-night-900/70 p-1.5">
                        <span className="text-[11px] font-bold text-white">
                          {t.admin.deletePhotoConfirm}
                        </span>
                        <div className="flex flex-wrap justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onDeleteImage(img.id)}
                            disabled={pending}
                            className="rounded-lg bg-busy px-2 py-1.5 text-[11px] font-bold text-white"
                          >
                            {t.common.delete}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingDelete(null)}
                            className="rounded-lg bg-surface px-2 py-1.5 text-[11px] font-bold text-ink"
                          >
                            {t.common.cancel}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {i !== 0 && (
                          <button
                            type="button"
                            onClick={() => onMakeCover(img.id)}
                            disabled={pending}
                            title={t.admin.makeCover}
                            aria-label={t.admin.makeCover}
                            className="absolute top-1 start-1 grid size-8 place-items-center rounded-lg bg-surface/90 text-ink shadow-e1 disabled:opacity-50"
                          >
                            <Icon name="star" size={17} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(img.id)}
                          disabled={pending}
                          title={t.admin.deletePhoto}
                          aria-label={t.admin.deletePhoto}
                          className="absolute top-1 end-1 grid size-8 place-items-center rounded-lg bg-busy text-white shadow-e1 disabled:opacity-50"
                        >
                          <Icon name="delete" size={17} />
                        </button>
                      </>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading || pending}
                  className="flex aspect-4/3 flex-col items-center justify-center gap-1 rounded-[13px] border-[1.5px] border-dashed border-sand-300 bg-sand-50 text-muted transition hover:border-gold-500 hover:text-bronze disabled:opacity-50"
                >
                  <Icon name={uploading ? "upload" : "add_photo_alternate"} size={22} />
                  <span className="text-[11px] font-semibold">
                    {uploading ? t.admin.uploading : t.common.add}
                  </span>
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                onChange={(e) => onPickFiles(e.target.files)}
                className="hidden"
              />
              <p className="m-0 mt-2 text-[11.5px] text-muted">{t.admin.photoHint}</p>
            </>
          )}
        </div>

        <div className="h-px bg-line" />

        {/* ---- basics ---- */}
        <Field label={t.admin.listingName} required error={errors.name}>
          <TextInput
            name="name"
            defaultValue={draft.name}
            placeholder={t.admin.listingNamePlaceholder}
            required
            invalid={Boolean(errors.name)}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t.listings.city} required error={errors.city}>
            <Select name="city" defaultValue={draft.city} required>
              {CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {label(c, locale)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t.admin.areaLabel} error={errors.area}>
            <TextInput
              name="area"
              defaultValue={draft.area}
              placeholder={t.admin.areaPlaceholder}
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t.admin.pricePerNightLabel} required error={errors.pricePerNight}>
            <TextInput
              name="pricePerNight"
              type="number"
              min={1}
              defaultValue={draft.pricePerNight}
              required
              invalid={Boolean(errors.pricePerNight)}
              className="font-bold"
            />
          </Field>

          <Field
            label={t.admin.weekendPriceLabel}
            hint={t.admin.weekendPriceHint}
            error={errors.weekendPrice}
          >
            <TextInput
              name="weekendPrice"
              type="number"
              min={0}
              defaultValue={draft.weekendPrice}
              invalid={Boolean(errors.weekendPrice)}
              className="font-bold"
            />
          </Field>

          {/* Directly after the weekend price, because it is the next tier up
              of the same ladder — weekday, weekend, occasion — and reading them
              in that order is how an owner checks the three make sense
              together. Which nights it applies to is chosen on the calendar. */}
          <Field
            label={t.admin.holidayPriceLabel}
            hint={t.admin.holidayPriceHint}
            error={errors.holidayPrice}
          >
            <TextInput
              name="holidayPrice"
              type="number"
              min={0}
              defaultValue={draft.holidayPrice}
              invalid={Boolean(errors.holidayPrice)}
              className="font-bold"
            />
          </Field>

          <Field label={t.admin.capacityLabel} required error={errors.capacity}>
            <TextInput
              name="capacity"
              type="number"
              min={1}
              defaultValue={draft.capacity}
              required
              invalid={Boolean(errors.capacity)}
              className="font-bold"
            />
          </Field>

          <Field
            label={t.admin.bedroomsLabel}
            hint={t.admin.bedroomsHint}
            error={errors.bedrooms}
          >
            <TextInput
              name="bedrooms"
              type="number"
              min={0}
              defaultValue={draft.bedrooms}
              invalid={Boolean(errors.bedrooms)}
              className="font-bold"
            />
          </Field>
        </div>

        {/* ---- two nights or more ----
            Directly under the price ladder it discounts, and in its own dashed
            card like day use below: optional, inert at 0, and most owners will
            scroll straight past it. */}
        <div className="rounded-[20px] border border-dashed border-sand-300 bg-sand-50 p-3.5">
          <div className="mb-1.5 flex items-center gap-2">
            <Icon name="savings" size={18} className="text-bronze" />
            <span className="text-[12.5px] font-bold text-bronze">{t.admin.multiNightTitle}</span>
          </div>
          <p className="m-0 mb-3 text-[11.5px] leading-relaxed text-muted">
            {t.admin.multiNightIntro}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={t.admin.multiNightPriceLabel}
              hint={t.admin.multiNightPriceHint}
              error={errors.multiNightPrice}
            >
              <TextInput
                name="multiNightPrice"
                type="number"
                min={0}
                defaultValue={draft.multiNightPrice}
                invalid={Boolean(errors.multiNightPrice)}
                className="font-bold"
              />
            </Field>

            <Field
              label={t.admin.multiNightWeekendPriceLabel}
              hint={t.admin.multiNightWeekendPriceHint}
              error={errors.multiNightWeekendPrice}
            >
              <TextInput
                name="multiNightWeekendPrice"
                type="number"
                min={0}
                defaultValue={draft.multiNightWeekendPrice}
                invalid={Boolean(errors.multiNightWeekendPrice)}
                className="font-bold"
              />
            </Field>
          </div>
        </div>

        {/* ---- weekend days + this rest house's own stay policy ----
            Two things that used to have one platform-wide answer and never
            should have. The weekend is three days in Sharjah and two elsewhere,
            so a single national constant charged Sharjah owners the weekday
            rate on their busiest night. The arrival hour and the cancellation
            window are the individual owner's terms, and printing the
            platform's on their page told guests something that was simply not
            true of that venue.

            Blank inherits, everywhere, and the placeholders show what blank
            resolves to right now — an owner who does not care scrolls past and
            keeps exactly the page they have today. */}
        <div className="rounded-[20px] border border-dashed border-sand-300 bg-sand-50 p-3.5">
          <div className="mb-1.5 flex items-center gap-2">
            <Icon name="event_repeat" size={18} className="text-bronze" />
            <span className="text-[12.5px] font-bold text-bronze">
              {t.admin.weekendModeCardTitle}
            </span>
          </div>
          <p className="m-0 mb-3 text-[11.5px] leading-relaxed text-muted">
            {t.admin.weekendModeCardHint}
          </p>

          <Field label={t.admin.weekendModeLabel} hint={t.admin.weekendModeHint}>
            <Select name="weekendMode" defaultValue={draft.weekendMode}>
              <option value="short">{t.admin.weekendModeShort}</option>
              <option value="long">{t.admin.weekendModeLong}</option>
            </Select>
          </Field>

          {/* Beside the weekend it depends on: which nights count as the
              weekend is the menu just above. */}
          <div className="mt-3">
            <ToggleRow
              name="weekendMinTwoNights"
              defaultChecked={draft.weekendMinTwoNights}
              icon="weekend"
              label={t.admin.weekendMinTwoNightsToggle}
              hint={t.admin.weekendMinTwoNightsHint}
            />
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Field label={t.admin.listingCheckInLabel} error={errors.checkInHour}>
              <StayHourSelect
                name="checkInHour"
                hour={draft.checkInHour}
                legacyText={draft.checkInTime}
                inheritLabel={t.admin.usePlatformTime(platformPolicy.checkInTime)}
                keepLabel={t.admin.keepCurrentTime}
                locale={locale}
              />
            </Field>

            <Field label={t.admin.listingCheckOutLabel} error={errors.checkOutHour}>
              <StayHourSelect
                name="checkOutHour"
                hour={draft.checkOutHour}
                legacyText={draft.checkOutTime}
                inheritLabel={t.admin.usePlatformTime(platformPolicy.checkOutTime)}
                keepLabel={t.admin.keepCurrentTime}
                locale={locale}
              />
            </Field>

            {/* Six answers from a list, replacing a free number box. "No free
                cancellation" is one of the six and is NOT the same as leaving
                the first option selected — that one inherits. The first
                option's label names what is currently inherited or already
                stored, for the same reason the hour menus do: a menu that says
                "platform policy" while the page says something else is lying
                about the page. */}
            <Field
              label={t.admin.listingFreeCancelLabel}
              hint={errors.cancelPolicy ? undefined : t.admin.listingFreeCancelHint}
              error={errors.cancelPolicy}
            >
              <Select name="cancelPolicy" defaultValue={draft.cancelPolicy}>
                <option value="">
                  {t.admin.usePlatformCancel(inheritedCancelLabel)}
                </option>
                {CANCEL_POLICIES.map((id) => (
                  <option key={id} value={id}>
                    {t.admin.cancelPolicyOptions[id]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {/* The English boxes that used to sit here are gone. An hour is the
              same fact in both languages, so it is stored once as a number and
              rendered per locale by `formatHour` — see src/lib/clock.ts. */}
        </div>

        {/* ---- day use (بدون مبيت) ----
            Entirely optional, and the whole block is inert until a price is
            entered: at 0 nothing about it reaches the listing page, so an owner
            who does not offer day bookings sees the same page they have today.
            Grouped in its own dashed card for the same reason as the English
            block below — the common case is scrolling straight past it. */}
        <div className="rounded-[20px] border border-dashed border-sand-300 bg-sand-50 p-3.5">
          <div className="mb-1.5 flex items-center gap-2">
            <Icon name="schedule" size={18} className="text-bronze" />
            <span className="text-[12.5px] font-bold text-bronze">
              {t.admin.dayUseCardTitle}
            </span>
          </div>
          <p className="m-0 mb-3 text-[11.5px] leading-relaxed text-muted">
            {t.admin.dayUseCardHint}
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t.admin.dayUsePriceLabel} error={errors.dayUsePrice}>
              <TextInput
                name="dayUsePrice"
                type="number"
                min={0}
                defaultValue={draft.dayUsePrice}
                invalid={Boolean(errors.dayUsePrice)}
                className="font-bold"
              />
            </Field>

            <Field
              label={t.admin.dayUseWeekendPriceLabel}
              error={errors.dayUseWeekendPrice}
            >
              <TextInput
                name="dayUseWeekendPrice"
                type="number"
                min={0}
                defaultValue={draft.dayUseWeekendPrice}
                invalid={Boolean(errors.dayUseWeekendPrice)}
                className="font-bold"
              />
            </Field>

            {/* The one option that is NOT "use the platform's time". Nothing
                selected here means this rest house does not take day bookings
                at all, so there is nothing to inherit — see
                `resolveDayUseCheckOut` in src/lib/policies.ts. */}
            <Field
              label={t.admin.dayUseCheckOutLabel}
              hint={t.admin.dayUseCheckOutHint}
              error={errors.dayUseCheckOutHour}
            >
              <StayHourSelect
                name="dayUseCheckOutHour"
                hour={draft.dayUseCheckOutHour}
                legacyText={draft.dayUseCheckOutTime}
                inheritLabel={t.admin.dayUseCheckOutNotSet}
                keepLabel={t.admin.keepCurrentTime}
                locale={locale}
              />
            </Field>
          </div>
        </div>

        {/* ---- deposit ----
            Left blank the listing inherits the platform default; an explicit 0
            means no deposit at all. The hint names the default so an owner can
            see what "blank" resolves to without leaving the page. The amount is
            always recomputed on the server at booking time — nothing here is
            trusted for money. */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={t.owner.depositPercent}
            hint={
              errors.depositPercent
                ? undefined
                : `${t.owner.depositPercentHint} ${t.owner.usingPlatformDefault(
                    arNum(platformDepositPercent, locale),
                  )}`
            }
            error={errors.depositPercent}
          >
            <span className="flex items-center gap-2 rounded-[13px] border border-line bg-sand-50 px-3.5 focus-within:border-gold-500 focus-within:bg-surface">
              <Icon name="savings" size={20} className="text-bronze" />
              <input
                name="depositPercent"
                type="number"
                min={0}
                max={100}
                step={1}
                defaultValue={draft.depositPercent ?? ""}
                placeholder={String(platformDepositPercent)}
                className="min-w-0 flex-1 border-0 bg-transparent py-3 text-[14.5px] font-bold text-ink outline-none"
              />
              <span className="shrink-0 text-[12.5px] font-semibold text-muted">
                {t.owner.depositPercentSuffix}
              </span>
            </span>
          </Field>

          {/* ---- refundable security deposit ----
              A separate idea from the العربون above and deliberately next to
              it: the deposit is a share of the booking that the guest pays
              towards it, this is an amount that comes back. It is never added
              to the total, and 0 hides it from the listing page entirely. */}
          <Field
            label={t.owner.securityDeposit}
            hint={errors.securityDeposit ? undefined : t.owner.securityDepositHint}
            error={errors.securityDeposit}
          >
            <span className="flex items-center gap-2 rounded-[13px] border border-line bg-sand-50 px-3.5 focus-within:border-gold-500 focus-within:bg-surface">
              <Icon name="shield" size={20} className="text-bronze" />
              <input
                name="securityDeposit"
                type="number"
                min={0}
                step={1}
                defaultValue={draft.securityDeposit}
                className="min-w-0 flex-1 border-0 bg-transparent py-3 text-[14.5px] font-bold text-ink outline-none"
              />
              <span className="shrink-0 text-[12.5px] font-semibold text-muted">
                {t.common.aed}
              </span>
            </span>
          </Field>
        </div>

        {/* ---- how this rest house takes money ----

            Rendered only when the platform offers more than one mode. With a
            single option there is no choice to make, and a lone checkbox that
            cannot be unticked reads as a broken control rather than as a
            setting — the same "0 hides it everywhere" discipline the day-use
            and security-deposit fields follow.

            Today that means this block is invisible on every deployment: no
            gateway has credentials, so the platform offers "MANUAL" alone. It
            appears by itself the day one is connected, with no code change.

            Unticking everything is allowed and means "talk to me on WhatsApp".
            Manual is re-added server-side regardless — a published rest house
            that can be booked by nobody is not a state an owner can reach from
            here. */}
        {platformPaymentModes.length > 1 && (
          <Field
            label={t.admin.listingPaymentModes}
            hint={t.admin.listingPaymentModesHint}
          >
            {/* Tells the server this control was rendered at all. Unticking
                every box posts nothing, and so does never drawing the group —
                without this marker the save path cannot tell an owner's "none"
                from the platform's "there was no choice to make". */}
            <input type="hidden" name={PAYMENT_MODES_FIELD} value="1" />
            <div className="grid gap-2">
              {platformPaymentModes.map((mode) => (
                <label
                  key={mode}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5"
                >
                  <input
                    type="checkbox"
                    name="paymentModes"
                    value={mode}
                    // null (inherit) ticks everything, which is what inheriting
                    // the platform's full list actually means on screen.
                    defaultChecked={
                      draft.paymentModes === null || draft.paymentModes.includes(mode)
                    }
                    className="mt-0.5 size-4.5 shrink-0 accent-[var(--gold-600)]"
                  />
                  <span className="min-w-0">
                    <span className="block text-[12.5px] font-bold text-ink">
                      {t.payments[`mode${mode}` as "modeMANUAL"]}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                      {t.payments[`mode${mode}Hint` as "modeMANUALHint"]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </Field>
        )}

        {/* ---- the rest house's own Instagram ----
            Not the platform's account (that one lives in /admin/settings and
            appears in the footer) — this is the venue's own feed, which is
            where a guest goes looking for more photos before they book. Blank
            means no icon at all on the listing page. */}
        <Field
          label={t.admin.listingInstagram}
          hint={errors.instagram ? undefined : t.admin.listingInstagramHint}
          error={errors.instagram}
        >
          <TextInput
            name="instagram"
            defaultValue={draft.instagram}
            dir="ltr"
            placeholder="https://instagram.com/username"
            invalid={Boolean(errors.instagram)}
            className="text-end"
          />
        </Field>

        <Field label={t.admin.descriptionLabel} error={errors.description}>
          <TextArea
            name="description"
            rows={5}
            defaultValue={draft.description}
            placeholder={t.admin.descriptionPlaceholder}
          />
        </Field>

        <div className="h-px bg-line" />

        {/* ---- English version ----
            The name, the area line and the description are the only stored
            prose on a listing; everything else (city, amenities, occasions) is
            an id the interface already translates on its own. Without these
            three boxes the English site showed an English frame around Arabic
            content, which is what was reported.

            Grouped in one block rather than paired with each Arabic field so
            the common case — an owner who writes Arabic and stops — stays a
            short form they can scroll past. `dir="ltr"` on the inputs because
            the surrounding document is RTL and English typed into an RTL box
            puts its punctuation on the wrong end. */}
        <div className="rounded-[20px] border border-dashed border-sand-300 bg-sand-50 p-3.5">
          <div className="mb-1.5 flex items-center gap-2">
            <Icon name="public" size={18} className="text-bronze" />
            <span className="text-[12.5px] font-bold text-bronze">
              {t.admin.englishListingCard}
            </span>
          </div>
          <p className="m-0 mb-3 text-[11.5px] leading-relaxed text-muted">
            {t.admin.englishListingHint}
          </p>

          <div className="flex flex-col gap-3">
            <Field label={t.admin.listingNameEnLabel} error={errors.nameEn}>
              <TextInput
                name="nameEn"
                dir="ltr"
                defaultValue={draft.nameEn}
                placeholder={t.admin.listingNameEnPlaceholder}
                invalid={Boolean(errors.nameEn)}
              />
            </Field>

            <Field label={t.admin.areaEnLabel} error={errors.areaEn}>
              <TextInput
                name="areaEn"
                dir="ltr"
                defaultValue={draft.areaEn}
                placeholder={t.admin.areaEnPlaceholder}
                invalid={Boolean(errors.areaEn)}
              />
            </Field>

            <Field label={t.admin.descriptionEnLabel} error={errors.descriptionEn}>
              <TextArea
                name="descriptionEn"
                dir="ltr"
                rows={5}
                defaultValue={draft.descriptionEn}
                placeholder={t.admin.descriptionEnPlaceholder}
              />
            </Field>
          </div>
        </div>

        <div className="h-px bg-line" />

        {/* ---- categories ---- */}
        <div>
          <div className={sectionLabel}>{t.admin.occasionsLabel}</div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <Chip
                key={c.id}
                active={categories.includes(c.id)}
                onClick={() => toggle(categories, setCategories, c.id)}
              >
                <Icon name={c.icon as never} size={16} />
                {label(c, locale)}
              </Chip>
            ))}
          </div>
        </div>

        {/* ---- amenities ---- */}
        <div>
          <div className={sectionLabel}>
            {t.listings.amenities}{" "}
            <span className="font-medium text-muted">
              ({t.admin.selectedCount(arNum(amenities.length, locale))})
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {AMENITIES.map((a) => (
              <Chip
                key={a.id}
                active={amenities.includes(a.id)}
                onClick={() => toggle(amenities, setAmenities, a.id)}
              >
                <Icon name={a.icon as never} size={16} />
                {label(a, locale)}
              </Chip>
            ))}
          </div>
        </div>

        <div className="h-px bg-line" />

        {/* ---- location ---- */}
        <Field
          label={t.admin.mapLocationLabel}
          hint={t.admin.mapLocationHint}
          error={errors.coordinates}
        >
          <span className="flex items-center gap-2.5 rounded-[13px] border border-line bg-sand-50 px-3.5 focus-within:border-gold-500 focus-within:bg-surface">
            <Icon name="pin_drop" size={20} className="text-bronze" />
            <input
              value={coordinates}
              onChange={(e) => setCoordinates(e.target.value)}
              dir="ltr"
              inputMode="decimal"
              placeholder="24.7614, 55.3340"
              className="min-w-0 flex-1 border-0 bg-transparent py-3 text-[14.5px] text-ink outline-none"
            />
          </span>
        </Field>

        {/* ---- contact / owner ---- */}
        {isOwner ? (
          // An owner does not get a per-listing contact field: their listings all
          // resolve to the number on their profile, which is what makes changing
          // it once update every listing at once. Showing it read-only here makes
          // that relationship visible instead of leaving them hunting for a field
          // that isn't there.
          <div className="flex items-center gap-3 rounded-[13px] border border-line bg-sand-50 px-3.5 py-3">
            <Icon name="chat" size={20} className="text-wa" />
            <span className="flex-1">
              <span className="block text-[12.5px] font-bold text-bronze">
                {t.owner.whatsapp}
              </span>
              <span className="block text-[14px] font-bold text-ink" dir="ltr">
                {ownerWhatsapp || "—"}
              </span>
              {bookingNumberSetByAdmin && (
                <span className="mt-0.5 block text-[11.5px] text-muted">
                  {t.owner.bookingNumberSetByAdmin}
                </span>
              )}
            </span>
            {!bookingNumberSetByAdmin && (
              <Link
                href="/owner/profile"
                className="shrink-0 text-[12.5px] font-bold text-bronze no-underline hover:no-underline"
              >
                {t.common.edit}
              </Link>
            )}
          </div>
        ) : (
          <>
            {owners.length > 0 && (
              <Field label={t.admin.assignOwner} hint={t.admin.assignOwnerHint}>
                <Select
                  name="ownerId"
                  value={ownerChoice}
                  onChange={(e) => setOwnerChoice(e.target.value)}
                >
                  <option value="">{t.admin.platformOwned}</option>
                  {owners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t.admin.ownerNameLabel} error={errors.ownerName}>
                <TextInput name="ownerName" defaultValue={draft.ownerName} />
              </Field>

              <Field
                label={t.admin.ownerWhatsappLabel}
                hint={chosenOwner ? t.admin.bookingWhatsappHintOwned : t.admin.ownerWhatsappHint}
                error={errors.ownerWhatsapp}
              >
                <TextInput
                  name="ownerWhatsapp"
                  defaultValue={draft.ownerWhatsapp}
                  dir="ltr"
                  inputMode="tel"
                  placeholder={chosenOwner?.whatsapp || "+971 50 123 4567"}
                />
              </Field>
            </div>

            <div className="h-px bg-line" />

            {/* ---- who receives the money ---- */}
            <div>
              <div className={sectionLabel}>{t.finance.listingHolderTitle}</div>
              <p className="m-0 mb-3 text-[12px] leading-relaxed text-muted">
                {t.finance.listingHolderHint}
              </p>
              <div
                role="radiogroup"
                aria-label={t.finance.listingHolderTitle}
                className="flex flex-col gap-2"
              >
                {(
                  [
                    ["", t.finance.listingHolderInherit(t.finance.holders[platformMoneyHolder])],
                    ["OWNER", t.finance.holderDefaultOwner],
                    ["RIHLA", t.finance.holderDefaultRihla],
                  ] as [MoneyHolder | "", string][]
                ).map(([value, text]) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-center gap-3 rounded-[13px] border px-3.5 py-3 text-[13.5px] font-bold transition ${
                      moneyHolder === value
                        ? "border-gold-600 bg-gold-100 text-bronze"
                        : "border-line bg-sand-50 text-ink hover:border-gold-500"
                    }`}
                  >
                    <input
                      type="radio"
                      name="moneyHolder"
                      value={value}
                      checked={moneyHolder === value}
                      onChange={() => setMoneyHolder(value)}
                      className="size-4.5 shrink-0 accent-[var(--gold-600)]"
                    />
                    {text}
                  </label>
                ))}
              </div>
              {resolveMoneyHolder(moneyHolder, platformMoneyHolder) === "RIHLA" && (
                <p className="m-0 mt-3 flex items-start gap-2 rounded-xl bg-gold-100/60 px-3 py-2.5 text-[12px] leading-relaxed text-ink">
                  <Icon name="info" size={16} className="mt-0.5 shrink-0 text-bronze" />
                  {t.finance.holderRihlaNote}
                </p>
              )}
            </div>
          </>
        )}

        <div className="h-px bg-line" />

        {/* ---- flags ---- */}
        <div className="flex flex-col gap-2.5">
          <ToggleRow
            name="published"
            defaultChecked={draft.published}
            icon="public"
            label={t.admin.publishedToggle}
            hint={t.admin.publishedToggleHint}
          />
          {!isOwner && (
            <>
              <ToggleRow
                name="verified"
                defaultChecked={draft.verified}
                icon="verified"
                label={t.admin.verifiedToggle}
                hint={t.admin.verifiedToggleHint}
              />
              <ToggleRow
                name="featured"
                defaultChecked={draft.featured}
                icon="star"
                label={t.admin.featuredToggle}
                hint={t.admin.featuredToggleHint}
              />
            </>
          )}
        </div>

        {/* ---- save ---- */}
        <div className="sticky bottom-2 flex gap-2.5 pt-1.5">
          <button
            type="submit"
            disabled={pending}
            className="flex-1 rounded-2xl bg-night-900 p-4 font-display text-[15px] font-extrabold text-sand-50 shadow-e2 transition hover:bg-night-700 disabled:opacity-60"
          >
            {pending
              ? t.common.saving
              : isNew
                ? t.admin.createListing
                : t.admin.saveChanges}
          </button>
          <Link
            href={backHref}
            className="rounded-2xl border border-line bg-surface px-5 py-4 text-[14.5px] font-bold text-ink no-underline hover:no-underline"
          >
            {t.common.cancel}
          </Link>
        </div>
      </form>
    </div>
  );
}

/**
 * The hour menu, shared by check-in, check-out and the day-use leave-by time.
 *
 * ─── The first option is the interesting one ─────────────────────────────────
 * Its value is always "" — "no hour picked" — but its *label* depends on what
 * that currently resolves to, and getting this wrong would make the menu lie
 * about the page:
 *
 *   • this listing still has free text from before the menu existed
 *       → "الوقت الحالي: بعد العصر". That text is what the listing page prints
 *         today, so an option reading "use the platform's time" would be false.
 *         Naming it also turns the menu into the migration prompt: the owner
 *         sees their own wording and the twenty-four hours it could become.
 *   • nothing stored at all
 *       → "use the platform's time (4:00 PM)", with the hour spelled out. An
 *         owner cannot decide whether their hour differs from the default
 *         without being shown the default.
 *
 * Picking any hour retires the free text — see `stayHourWrite` in
 * src/lib/clock.ts — so the first case is a one-way door, by design.
 */
function StayHourSelect({
  name,
  hour,
  legacyText,
  inheritLabel,
  keepLabel,
  locale,
}: {
  name: string;
  hour: number | null;
  /** Whatever this field held before hours existed. "" once migrated. */
  legacyText: string;
  /** Shown when there is no legacy text: "use the platform's time (…)". */
  inheritLabel: string;
  /** Shown when there is: takes the legacy text and names it. */
  keepLabel: (current: string) => string;
  locale: Locale;
}) {
  const unset = legacyText.trim() ? keepLabel(legacyText.trim()) : inheritLabel;

  return (
    <Select name={name} defaultValue={hour === null ? "" : String(hour)}>
      <option value="">{unset}</option>
      {stayHourOptions(locale).map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}

/** Big, tappable switch row — sized for thumbs, not cursors. */
function ToggleRow({
  name,
  defaultChecked,
  icon,
  label,
  hint,
}: {
  name: string;
  defaultChecked: boolean;
  icon: "public" | "verified" | "star" | "weekend";
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-[13px] border border-line bg-sand-50 px-3.5 py-3 transition hover:border-gold-500">
      <Icon name={icon} size={20} className="text-bronze" />
      <span className="flex-1">
        <span className="block text-[14px] font-bold text-ink">{label}</span>
        <span className="block text-[11.5px] text-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="size-5.5 shrink-0 accent-[var(--gold-600)]"
      />
    </label>
  );
}
