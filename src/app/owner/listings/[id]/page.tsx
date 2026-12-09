import { notFound } from "next/navigation";
import { ListingEditor } from "@/components/admin/listing-editor";
import { getOwnerListingById } from "@/lib/listings";
import { getSettings } from "@/lib/settings";
import { parseListingPaymentModes, platformPaymentModes } from "@/lib/payments";
import { getActiveOwnerSession } from "@/lib/auth";
import { formatWhatsappDisplay, normalizeWhatsapp } from "@/lib/whatsapp";
import { platformPolicyFor } from "@/lib/policies";
import { toWeekendMode } from "@/lib/dates";
import { getI18n } from "@/lib/i18n/server";

/**
 * An owner editing one of their own rest houses.
 *
 * `getOwnerListingById(id, owner.id)` puts the owner id in the WHERE clause, so
 * asking for someone else's listing returns null and this renders a 404 — the
 * same response as for an id that doesn't exist, which is what keeps it from
 * confirming that another owner's listing is there (IDOR).
 */
export default async function EditOwnerListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // null while the owner is pending/rejected/suspended/expired — the layout
  // is rendering the status panel and discards this page's output.
  const session = await getActiveOwnerSession();
  if (!session) return null;
  const { owner } = session;
  const { id } = await params;

  const [listing, settings, { locale }] = await Promise.all([
    getOwnerListingById(id, owner.id),
    getSettings(),
    getI18n(),
  ]);
  if (!listing) notFound();

  return (
    <ListingEditor
      scope="owner"
      platformDepositPercent={settings.depositPercent}
      platformPaymentModes={platformPaymentModes(settings)}
      platformPolicy={platformPolicyFor(settings, locale)}
      // The number this rest house's booking requests actually go to: an
      // admin-set booking number outranks the owner's own (resolveListingWhatsapp),
      // and an owner shown their profile number here would be told something false.
      ownerWhatsapp={formatWhatsappDisplay(
        normalizeWhatsapp(listing.ownerWhatsapp) ? listing.ownerWhatsapp : owner.whatsapp,
      )}
      bookingNumberSetByAdmin={Boolean(normalizeWhatsapp(listing.ownerWhatsapp))}
      draft={{
        id: listing.id,
        name: listing.name,
        description: listing.description,
        city: listing.city,
        area: listing.area,
        nameEn: listing.nameEn ?? "",
        descriptionEn: listing.descriptionEn ?? "",
        areaEn: listing.areaEn ?? "",
        pricePerNight: listing.pricePerNight,
        weekendPrice: listing.weekendPrice,
        holidayPrice: listing.holidayPrice,
        multiNightPrice: listing.multiNightPrice,
        multiNightWeekendPrice: listing.multiNightWeekendPrice,
        weekendMode: toWeekendMode(listing.weekendMode),
        weekendMinTwoNights: listing.weekendMinTwoNights,
        checkInHour: listing.checkInHour,
        checkOutHour: listing.checkOutHour,
        checkInTime: listing.checkInTime,
        checkOutTime: listing.checkOutTime,
        cancelPolicy: listing.cancelPolicy,
        freeCancelHours: listing.freeCancelHours,
        dayUsePrice: listing.dayUsePrice,
        dayUseWeekendPrice: listing.dayUseWeekendPrice,
        dayUseCheckOutHour: listing.dayUseCheckOutHour,
        dayUseCheckOutTime: listing.dayUseCheckOutTime,
        securityDeposit: listing.securityDeposit,
        instagram: listing.instagram ?? "",
        capacity: listing.capacity,
        bedrooms: listing.bedrooms,
        lat: listing.lat,
        lng: listing.lng,
        depositPercent: listing.depositPercent,
        paymentModes: parseListingPaymentModes(listing.paymentModes),
        amenityIds: listing.amenityIds,
        categoryIds: listing.categoryIds,
        verified: listing.verified,
        featured: listing.featured,
        published: listing.published,
        ownerName: listing.ownerName ?? "",
        ownerWhatsapp: listing.ownerWhatsapp ?? "",
        ownerId: listing.ownerId,
        images: listing.images.map((img) => ({ id: img.id, url: img.url, alt: img.alt })),
      }}
    />
  );
}
