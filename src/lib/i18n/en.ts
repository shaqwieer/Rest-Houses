import type { Dictionary } from "./ar";
import { plural } from "./config";

/**
 * English dictionary.
 *
 * Typed as `Dictionary` (= `typeof ar`), so a missing, extra or misspelled key
 * fails `npm run typecheck` rather than rendering blank text to a visitor. If
 * you add a string to ar.ts, TypeScript will point at this file until it has an
 * English counterpart.
 *
 * Tone note: the public-facing copy addresses the **customer** searching for a
 * rest house, never the owner listing one. Owner-facing wording lives only in
 * the `owner` group and the "list your property" call to action.
 */
export const en: Dictionary = {
  /* ---------------------------------------------------------------- common */
  common: {
    aed: "AED",
    perNight: "/ night",
    night: "night",
    guest: "guest",
    upToGuests: (n, count) =>
      `Up to ${n} ${plural("en", count, { one: "guest", other: "guests" })}`,
    bedrooms: (n, count) =>
      `${n} ${plural("en", count, { one: "bedroom", other: "bedrooms" })}`,
    viewAll: "View all",
    copy: "Copy",
    copied: "Copied",
    details: "Details",
    browse: "Browse rest houses",
    search: "Search",
    save: "Save",
    saving: "Saving…",
    saved: "Changes saved",
    created: "Added",
    deleted: "Deleted",
    published: "Now visible on the site",
    unpublished: "Hidden from the site",
    requestConfirmed: "Request confirmed and the dates are held",
    requestRejected: "Request rejected",
    requestCancelled: "Request cancelled and the dates released",
    requestReturned: "Request returned to the queue",
    rangeBlocked: "The selected range is now blocked",
    rangeFreed: "The selected range is now free",
    cancel: "Cancel",
    confirm: "Confirm",
    delete: "Delete",
    edit: "Edit",
    add: "Add",
    back: "Back",
    close: "Close",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    loading: "Loading…",
    all: "All",
    optional: "Optional",
    required: "Required",
    status: "Status",
    actions: "Actions",
    notes: "Notes",
    none: "—",
    yes: "Yes",
    no: "No",
    error: "Something went wrong",
    tryAgain: "Please try again",
    new: "New",
    verified: "Verified",
    owner: "Owner",
    page: "Page",
    of: "of",
    next: "Next",
    previous: "Previous",
    results: (n, count) => `${n} ${plural("en", count, { one: "result", other: "results" })}`,
    noResults: "No results",
    reset: "Reset",
    apply: "Apply",
    filter: "Filter",
    sort: "Sort",
    from: "From",
    to: "To",
    date: "Date",
    never: "No expiry",
    unknown: "Unknown",
  },

  /* ------------------------------------------------------------------- nav */
  nav: {
    home: "Home",
    listings: "Browse rest houses",
    about: "About us",
    favorites: "Favourites",
    howItWorks: "How to book",
    policies: "Cancellation policy",
    faq: "FAQ",
    privacy: "Privacy policy",
    terms: "Terms & conditions",
    ownerLogin: "Owner login",
    listYourProperty: "List your property",
    fastWhatsappReply: "Fast replies on WhatsApp",
    language: "Language",
    switchLanguage: "Switch to Arabic",
  },

  /* ------------------------------------------------------------------ home */
  home: {
    inventoryBadge: (listings, cities) =>
      `${listings} rest houses, chalets & farms across ${cities} emirates`,
    mostSearched: "Most searched:",
    browseAll: (n) => `Browse all (${n})`,

    categoriesTitle: "Browse by occasion",
    categoriesSubtitle: "Pick the occasion and we'll show you what's available",
    categoryCount: (n, count) =>
      `${n} ${plural("en", count, { one: "rest house", other: "rest houses" })}`,

    featuredEyebrow: "Something new every visit",
    featuredTitle: "Rest houses you might like",

    whyTitle: "Why book with us",
    whySubtitle:
      "Because you deserve to know exactly what you're getting before you pay — we inspect every rest house in person and show you precisely what you'll find.",
    why1Title: "Verified before it's listed",
    why1Body:
      "We visit and photograph every rest house ourselves before publishing it, so the photos you see are what you'll find on arrival — no surprises.",
    why2Title: "See what's free before you ask",
    why2Body:
      "The calendar shows available and booked days in real time, so you pick your dates in seconds instead of waiting on a phone call.",
    why3Title: "Clear price, no hidden fees",
    why3Body:
      "The total, the deposit and the cancellation policy are stated plainly on every rest house page before you send a request.",
    why4Title: "Fast confirmation from the owner",
    why4Body:
      "Your request reaches the owner directly on WhatsApp with every detail already filled in, so you hear back quickly.",

    ctaTitle: "Haven't found the right rest house? Message us",
    ctaBody:
      "Tell us your dates, guest count and budget, and we'll suggest three available rest houses within minutes.",
    ctaWhatsapp: "Chat on WhatsApp",
  },

  /* -------------------------------------------------------------- listings */
  listings: {
    title: "Available rest houses",
    subtitle: (n) => `${n} rest houses available to book`,
    searchPlaceholder: "Search by name or area",
    city: "Emirate",
    category: "Occasion",
    maxPrice: "Max price per night",
    minCapacity: "Minimum capacity",
    amenities: "Amenities",
    allCities: "All emirates",
    allCategories: "All occasions",
    clearFilters: "Clear filters",
    emptyTitle: "No matching rest houses",
    emptyBody: "Try widening your search or clearing some filters.",
    showMap: "Show map",
    hideMap: "Hide map",
    checkIn: "Check-in",
    checkOut: "Check-out",
    guests: "Guests",
    breadcrumb: "Search results",
    filterResults: "Filter results",
    closeFilters: "Close filters",
    cityGroup: "City / area",
    allCitiesShort: "All cities",
    occasionGroup: "Occasion",
    maxPriceGroup: "Maximum price",
    capacityGroup: "Capacity (guests)",
    anyCapacity: "Any",
    showResults: (n) => `Show ${n} results`,
    resetFilters: "Reset filters",
    filters: "Filters",
    sortResults: "Sort results",
    resultsHeading: (farm, pool, place, query) =>
      `${farm ? "Farms" : "Rest houses & chalets"}${pool ? " with a private pool" : ""} for rent${
        place ? ` in ${place}` : query ? "" : " across the UAE"
      }${query ? ` — “${query}”` : ""}`,
    emptyBodyLong: "Try widening the price range or removing some amenities.",
    metaDescCity: (city, site) =>
      `Rest houses and chalets to rent in ${city} — clear pricing, a live calendar, and direct booking on WhatsApp from ${site}.`,
    destination: "Destination",
    searchButton: "Search",
    anyDate: "Any date",
  },

  /* -------------------------------------------------------------- favorites */
  favorites: {
    title: "Favourites",
    savedCount: (n, count) =>
      `${n} ${plural("en", count, { one: "rest house", other: "rest houses" })} saved`,
    metaDescription: "The rest houses you saved, to compare before booking.",
    savedNote: "Saved on your device — no account needed.",
    loadingList: "Loading your list…",
    addMore: "Add more",
    clearList: "Clear the list",
    emptyTitle: "Your list is empty so far",
    emptyBody:
      "Tap the heart on any rest house to save it here and compare them before you send a request.",
    someUnavailable: "Some saved rest houses are no longer available.",
    browseAlternatives: "Browse alternatives",
    addToFavorites: "Add to favourites",
    removeFromFavorites: "Remove from favourites",
  },

  /* ---------------------------------------------------------------- gallery */
  gallery: {
    verifiedOwner: "Verified owner",
    imageCount: (n, count) =>
      `${n} ${plural("en", count, { one: "photo", other: "photos" })}`,
    imageNumber: (n) => `Photo ${n}`,
    openViewer: "View photos full screen",
    imagePosition: (n: string, total: string) => `Photo ${n} of ${total}`,
    closeViewer: "Close",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    previousImage: "Previous photo",
    nextImage: "Next photo",
    zoomHint: "Swipe to browse · pinch or double-tap to zoom",
  },

  /* --------------------------------------------------------------- listing */
  listing: {
    availabilityTitle: "Availability & booking",
    availabilitySubtitle: "Pick your check-in date, then your check-out date",
    checkInOut: (inTime, outTime) => `Check-in ${inTime} · Check-out ${outTime}`,
    dates: "Dates",
    guests: "Guests",
    guestCount: "Number of guests",
    pickCheckIn: "Pick a check-in date",
    pickCheckOut: "Pick a check-out date",
    weekendRate: (price) => `Fri & Sat ${price}`,
    nightsLine: (price, nights, count) =>
      `${price} AED × ${nights} ${plural("en", count, { one: "night", other: "nights" })}`,
    occasionNightShort: "Occasion",
    occasionLine: (occasion, price, nights, count) =>
      `${occasion} — ${price} AED × ${nights} ${count === 1 ? "night" : "nights"}`,
    multiNightOfferTitle: "Special rate for 2 nights or more",
    multiNightOfferAll: (price) => `${price} AED per night`,
    multiNightOfferWeekday: (price) => `Weekdays ${price} AED per night`,
    multiNightOfferWeekend: (price) => `Weekends ${price} AED per night`,
    multiNightOfferBoth: (weekday, weekend) =>
      `Weekdays ${weekday} · weekends ${weekend} AED per night`,
    multiNightSavingsLine: (amount) => `2+ night rate — you save ${amount} AED`,
    serviceFee: (pct) => `Service fee (${pct}%)`,
    total: "Total",
    depositLine: (pct, amount) =>
      `Deposit ${pct}% (${amount} AED) once the owner confirms`,
    noDepositLine: "No deposit required for this rest house",
    extraPricingTitle: "Other rates and options",
    dayUseNote:
      "Day booking — you arrive and leave the same day. Arrange the details with the owner on WhatsApp.",
    dayUseCheckOut: "Leave by",
    securityDepositLabel: "Security deposit (refundable)",
    securityDepositNote:
      "Paid to the owner before the stay and returned in full once the booking ends and the rest house has been checked. Not part of the total.",
    securityDepositLine: (amount) =>
      `${amount} AED refundable security deposit — returned after the rest house is checked, and not part of the total`,
    pickDatesHint: "Pick two dates on the calendar above to see the total price.",
    requestViaWhatsapp: "Request booking on WhatsApp",
    requestBooking: "Request booking",
    pickDatesFirst: "Pick your dates first",
    pickDates: "Pick dates",
    noDatesChosen: "No dates selected",
    noChargeNow: "Nothing is charged now — the owner will contact you to confirm.",
    ownerLabel: (name) => `${name} — Owner`,
    freeCancel: (hours) => `Free cancellation up to ${hours} hours before`,
    contactOwnerWhatsapp: "Contact the owner on WhatsApp",
    totalSuffix: " AED total",
    perNightSuffix: " AED / night",
    perDaySuffix: " AED / day",
    stayType: "Booking type",
    stayOvernight: "Overnight",
    stayDayUse: "Day only",
    dayUsePickOneDay: "Pick a single day — no overnight stay",
    dayUseNotOffered: "Day bookings are not offered on this day",
    dayUseWeekdaysOnly: "Day bookings are not available on weekend days",
    dayUsePickDay: "Pick a day",
    dayUseLine: "One day, no overnight stay",
    dayUseLeaveBy: (time: string) => `Leave by ${time}`,
    amenitiesTitle: "Amenities & services",
    descriptionTitle: "About this rest house",
    locationTitle: "Location",
    reviewsTitle: "Guest reviews",
    noReviews: "New rest house — no reviews yet",
    instagram: "On Instagram",
    share: "Share",
    shareCopied: "Link copied",
    shareText: (name, where) => `${name} — ${where}`,
    policiesTitle: "Booking policy",
    notFound: "Rest house not found",
    reviewCount: (n, count) =>
      `${n} ${plural("en", count, { one: "review", other: "reviews" })}`,
    pastBookings: (n) => `${n} previous bookings`,
    maxCapacity: "Maximum capacity",
    bedroomsLabel: "Bedrooms",
    checkInOutLabel: "Check-in / check-out",
    depositLabel: "Deposit",
    depositOnConfirm: (pct) => `${pct}% on confirmation`,
    freeCancelLabel: "Free cancellation",
    upToHours: (h) => `Up to ${h} hours before`,
    /** 0 hours is a real answer from the owner — say it in words, not as "0". */
    noFreeCancel: "Not offered for this rest house",
    cancelAskOwner: "Ask the owner",
    locationNote: (where) =>
      `${where} — the exact location is sent on the map once your booking is confirmed.`,
    openInGoogleMaps: "Open in Google Maps",
    directionsFromYou: "Distance from you",
    ratingOutOf: (rating, count) => `${rating} from ${count} reviews`,
    beFirstToReview: "Be the first to review this rest house",
    beFirstToReviewBody:
      "It was added recently and hasn't received any reviews yet. Share your experience after your stay.",
    tooManyImages: (n) => `Maximum ${n} images per rest house`,
    prevMonth: "Previous month",
    nextMonth: "Next month",
    occasionNight: "Occasion night — special rate",
    dayBooked: "Booked",
    checkOutOnly: "Booked — available for check-out only",
    checkOutOnlyShort: "Out",
    dayAvailable: "Available",
    weekendHigher: "Weekend — higher rate",
    yourSelection: "Your selection",
    pickCheckOutNow: "Check-in chosen — now pick your check-out date.",
    loadingMap: "Loading the map…",
    viewDetailsArrow: "View details →",
    sameSpot: (n, count) =>
      `${n} rest ${plural("en", count, { one: "house", other: "houses" })} at this spot`,
    priceFrom: (price) => `From ${price}`,
  },

  /* --------------------------------------------------------------- booking */
  booking: {
    title: "Complete your booking",
    stayDetails: "Stay details",
    contactDetails: "Contact details",
    checkInDate: "Check-in date",
    checkOutDate: "Check-out date",
    dayUseDate: "Booking date",
    dayUseLeaveLabel: "Leave by",
    dayUseSameDay: "Same day — no overnight stay",
    guestCount: "Number of guests",
    maxGuests: (n) => `Maximum ${n}`,
    changeDates: "Change dates on the calendar",
    fullName: "Full name",
    fullNamePlaceholder: "e.g. Khalid Al Mansouri",
    phone: "Mobile number (WhatsApp)",
    email: "Email address (optional)",
    extraNotes: "Additional notes",
    notesPlaceholder:
      "e.g. we'd like the majlis set up before sunset, and children's play equipment.",
    policyIntro: "By sending this request you agree to the",
    policyLink: "booking & cancellation policy",
    policyDetail: (hours, pct) =>
      `. Cancellation is free up to ${hours} hours before check-in, and a ${pct}% deposit is due once the owner confirms.`,
    policyDetailNoDeposit: (hours) =>
      `. Cancellation is free up to ${hours} hours before check-in, and no deposit is required for this rest house.`,
    policyDetailNoCancel: (pct) =>
      `. This rest house offers no free cancellation, and a ${pct}% deposit is due once the owner confirms.`,
    policyDetailAsk: (pct) =>
      `. The cancellation policy is agreed directly with the owner, and a ${pct}% deposit is due once they confirm.`,
    policyDetailAskNoDeposit:
      ". The cancellation policy is agreed directly with the owner, and no deposit is required.",
    policyDetailNoCancelNoDeposit:
      ". This rest house offers no free cancellation, and no deposit is required.",
    submit: "Send request on WhatsApp",
    submitting: "Sending your request…",
    sendFailed: "Your request couldn't be sent — check your connection and press send again. Your details are still in the form.",
    noPaymentOnline:
      "No payment is taken on the site — the owner will contact you to confirm.",
    summaryTitle: "Booking summary",
    subtotal: "Subtotal",
    serviceFee: "Service fee",
    totalAmount: "Total due",
    depositAmount: "Deposit required",
    depositExplain: (pct) => `${pct}% of the total, paid once the owner confirms`,
    noDepositRequired: "No deposit required",
    confirmTitle: "We've got your request",
    confirmBody:
      "Send the details to the owner on WhatsApp now so you get confirmed as quickly as possible.",
    reference: "Request reference",
    openWhatsapp: "Send details on WhatsApp",
    autoSendButton: (seconds) => `Send details on WhatsApp (${seconds})`,
    autoSendCountdown: (seconds, count) =>
      `WhatsApp opens automatically in ${seconds} ${plural("en", count, {
        one: "second",
        other: "seconds",
      })}…`,
    autoSendCancel: "Stop",
    autoSendCancelled: "Automatic opening stopped — use the button above when you're ready.",
    autoSendManual:
      "The button opens WhatsApp with the message ready — nothing is sent until you press send.",
    introBody:
      "Fill in the details below and your request goes straight to the rest house owner on WhatsApp. Nothing is charged at this stage.",
    keepReference: "Keep your reference for future enquiries:",
    depositPayOnline: (amount) =>
      `You can pay the ${amount} AED deposit online once the owner confirms.`,
    securityDepositNote: (amount) =>
      `The ${amount} AED security deposit is handed to the owner before the stay and returned in full once the booking ends and the rest house has been checked — it is not part of the total above.`,
    depositCollectedByOwner: (amount) =>
      `The expected deposit is ${amount} AED, collected directly by the owner once availability is confirmed — there is no online payment on the site at the moment.`,
    bookingNotFound: "Booking request not found",
  },

  /* ------------------------------------------------------------------ auth */
  auth: {
    loginTitle: "Sign in",
    loginSubtitle: "Owner dashboard and platform administration",
    email: "Email address",
    identifier: "Username",
    identifierHint: "Owners: your phone number, as 971503322119",
    password: "Password",
    signIn: "Sign in",
    signingIn: "Signing in…",
    signOut: "Sign out",
    invalidCredentials: "Incorrect username or password",
    missingCredentials: "Please enter your username and password",
    noAccount: "Don't have an owner account?",
    registerHere: "List your rest house",
    haveAccount: "Already have an account?",
    loginHere: "Sign in",
    ownerPortal: "Owner portal",
    ownerPortalTitle: "Manage your rest house from your phone, any time",
    ownerPortalBody:
      "Update prices, block dates, and answer booking requests — all from one screen.",
    ownerPortalPoint1: "Every new booking request appears on your dashboard instantly",
    ownerPortalPoint2: "One calendar for all of your rest houses",
    ownerPortalPoint3: "Reply to a customer with one tap on WhatsApp",
    loginHint: "Enter your email address and password to reach your dashboard.",
    sessionExpired: "Your session has expired, or the account is no longer available. Please sign in again.",
    backToSite: "Back to the site",
    checking: "Checking…",
    enterDashboard: "Sign in to the dashboard",
    showPassword: "Show password",
    hidePassword: "Hide password",
  },

  /* ----------------------------------------------------------------- owner */
  owner: {
    registerTitle: "List your rest house with us",
    registerSubtitle:
      "Add your details and our team will review your request. Once approved you can publish your rest houses and start taking bookings.",
    accountSection: "Account details",
    businessSection: "Owner & business details",
    fullName: "Full name",
    fullNamePlaceholder: "e.g. Salem Al Mansouri",
    email: "Email address",
    emailReadOnlyHint: "For contact only — not used to sign in",
    phone: "Phone number",
    phoneIsUsernameHint: "This number is your sign-in username — in the form 971503322119",
    yourUsername: "Your sign-in username",
    whatsapp: "WhatsApp number",
    whatsappHint: "This number is shown to your customers on all of your listings",
    bookingNumberSetByAdmin: "The platform has set this rest house's booking number",
    password: "Password",
    passwordHint: "At least 8 characters",
    confirmPassword: "Confirm password",
    businessName: "Business or company name",
    businessNamePlaceholder: "Optional — shown to customers",
    idNumber: "Emirates ID or trade licence number",
    idNumberHint: "Optional — used for verification only, never shown to customers",
    city: "Emirate",
    about: "About you",
    aboutPlaceholder: "Optional — a short introduction shown to customers",
    submitRegistration: "Submit registration",
    submittingRegistration: "Submitting…",
    registrationSuccess: "Request received — our team will review it shortly",

    statusTitle: "Your request status",
    statusPendingTitle: "Your request is under review",
    statusPendingBody:
      "We've received your registration and our team is reviewing it now. We'll let you know as soon as a decision is made — you can't publish rest houses until you're approved.",
    statusApprovedTitle: "Your account is approved",
    statusApprovedBody: "You can now add your rest houses and start receiving booking requests.",
    statusRejectedTitle: "Your request was not approved",
    statusRejectedBody: "See the reason below — you're welcome to contact us for more detail.",
    statusSuspendedTitle: "Your account is suspended",
    statusSuspendedBody:
      "An administrator has suspended your account. Your rest houses are currently hidden from the site — contact us to find out more.",
    statusExpiredTitle: "Your membership has expired",
    statusExpiredBody:
      "Your membership has expired, so your rest houses are hidden from the site. Renew it to bring them back exactly as they were.",
    rejectionReason: "Reason for rejection",
    membershipExpiry: "Membership expiry",
    membershipActive: (date) => `Membership active until ${date}`,
    membershipExpired: (date) => `Membership expired on ${date}`,
    membershipNone: "No membership period set yet",
    goToDashboard: "Go to dashboard",

    dashboardTitle: "Owner dashboard",
    myListings: "My rest houses",
    myCalendar: "Calendar",
    myBookings: "Booking requests",
    myProfile: "My profile",
    overview: "Overview",
    calendar: "Calendar",
    listingsCount: (n, count) =>
      `${n} ${plural("en", count, { one: "rest house", other: "rest houses" })}`,
    noListingsTitle: "You haven't added a rest house yet",
    noListingsBody: "Press “Add” to create your first listing on the site.",
    addListing: "Add a rest house",
    editListing: "Edit rest house",
    profileTitle: "Owner details",
    profileSubtitle:
      "The WhatsApp number here is what your customers see on all of your listings.",
    profileSaved: "Your details have been saved",
    depositPercent: "Deposit percentage",
    depositPercentHint:
      "The share of the booking total you require up front. Leave blank to use the platform default.",
    depositPercentSuffix: "% of the total",
    usingPlatformDefault: (pct) => `Platform default: ${pct}%`,
    securityDeposit: "Security deposit (refundable)",
    securityDepositHint:
      "Returned to the guest once the booking ends and the rest house has been checked. Leave at zero if you don't ask for one — it then never appears to the guest.",

    // ---- insights ----
    earningsAhead: "Next 30 days",
    earningsAheadSub: "From confirmed bookings",
    earningsNote: "Booking value, before the refundable deposit",
    unansweredStat: "Awaiting your reply",
    unansweredStatSub: "Waiting over 24 hours",

    adviceTitle: "Notes on your performance",
    insightUnanswered: (n) =>
      `${n} requests have been waiting more than 24 hours — replying quickly raises your confirmation rate`,
    insightLowConfirmation: (pct) =>
      `You confirm only ${pct}% of the requests you answer — check your calendar and pricing so you stop losing guests`,
    insightWeekendDemand: (pct) =>
      `${pct}% of your booked nights fall on the weekend, and your Friday/Saturday rate matches every other day — set a weekend price`,
    insightQuietListing: (name) =>
      `"${name}" has had no requests in this period — review its price, photos and description`,
    insightFewPhotos: (name) =>
      `"${name}" has fewer than 4 photos — rest houses with more photos receive more requests`,
    insightHighOccupancy: (pct) =>
      `You're ${pct}% occupied over the next month — you could raise your rate or open more days`,
    insightNoListings: "Add your first rest house to start receiving requests and see your figures here",

    trendTitle: "Monthly earnings",
    trendSub: (n) => `Last ${n} months — counted by the month the stay starts`,
    trendEmpty: "No confirmed bookings in this period yet",
    trendMonthLabel: (month, amount, count) =>
      `${month}: ${amount} AED from ${count} confirmed bookings`,

    occupancyTitle: "Calendar occupancy",
    occupancySub: (days) => `Next ${days} days`,
    occupancyDetail: (booked, capacity) => `${booked} nights booked out of ${capacity}`,
    occupancyNoListings: "Publish at least one rest house to see occupancy",

    patternsTitle: "How guests book",
    patternsSub: (days) => `Last ${days} days`,
    avgValue: "Average booking",
    avgNightsLabel: "Average nights",
    avgLeadTime: "Booked in advance",
    avgLeadTimeValue: (n) => `${n} days`,
    avgGuestsLabel: "Average guests",
    weekendShare: "Weekend share",
    weekendShareSub: "Of your booked nights",
    repeatGuests: "Guests who came back",
    confirmationRate: "Confirmation rate",
    confirmationRateSub: "Of the requests you answered",
    requestsInWindow: "Total requests",
    notEnoughData: "Not enough data yet",

    listingsTableTitle: "Performance by rest house",
    colListing: "Rest house",
    colRequests: "Requests",
    colConfirmed: "Confirmed",
    colEarnings: "Earnings",
    colOccupancy: "Occupancy",
    colRating: "Rating",
    hiddenListing: "Hidden",
    noReviewsYet: "New",
    neverRequested: "No requests yet",

    upcomingTitle: "Arriving soon",
    upcomingSub: "Confirmed bookings in the next 14 days",
    upcomingEmpty: "No confirmed bookings coming up",
    upcomingLine: (guests, nights) => `${guests} guests · ${nights} nights`,

    blockedPendingTitle: "You can't publish rest houses yet",
    blockedPendingBody: "This page unlocks as soon as an administrator approves your account.",
  },

  /* ----------------------------------------------------------------- admin */
  admin: {
    dashboard: "Dashboard",
    overview: "Overview",
    listings: "Rest houses",
    calendar: "Calendar",
    holidays: "Global calendar",
    requests: "Requests",
    insights: "Analytics",
    settings: "Settings",
    owners: "Owners",
    ownerRequests: "Registrations",
    customers: "Customers",
    bookings: "Bookings",
    payments: "Payments",
    auditLog: "Activity log",
    monthlyRecord: "Monthly record",
    account: "My account",
    accountIntro: "Your dashboard account details and your password.",
    accountDetails: "Account details",
    accountEmailHint: "This is what you sign in to the dashboard with",
    accountPassword: "Password",
    accountPasswordNote: "Changing your password requires your current one.",
    currentPassword: "Current password",
    accountUpdated: "Your account details have been updated",
    accountPasswordChanged: "Your password has been changed",

    greetingNight: "Quiet night",
    greetingMorning: "Good morning",
    greetingAfternoon: "Good afternoon",
    greetingEvening: "Good evening",

    // ---- the overview tiles ----
    // Waiting on this desk (1–4): these carry the indicator dot.
    statNewRequests: "New requests",
    statNewRequestsSub: "awaiting a reply",
    statPendingOwners: "Registrations",
    statPendingOwnersSub: "awaiting review",
    statCommissionToConfirm: "Commissions to confirm",
    statCommissionToConfirmSub: "Sent by the owner, not yet confirmed",
    statReviewsToModerate: "Reviews to moderate",
    statReviewsToModerateSub: "Nothing appears until you approve",

    // How big the platform is (5–8).
    statOwners: "Owners",
    statOwnersSub: "active",
    statListings: "Rest houses",
    statListingsSub: (published) => `${published} published`,
    statConfirmedAll: "Confirmed bookings",
    statConfirmedAllSub: "in progress + completed",
    statReviews: "Reviews",
    statReviewsSub: "live on the site",

    // Still being worked (9).
    statConfirmed: "Confirmed bookings",
    statConfirmedSub: "still in progress",
    // Worded so it needs no plural: `count` is already formatted, "+1".
    statRecordedNote: (count) => `${count} from outside the platform`,

    // The two months (10–13), and how they compare (14–15).
    statOccupancy: "Occupancy",
    statOccupancySub: "next 30 days",
    statRevenue: "Expected revenue",
    statRevenueSub: "AED — confirmed bookings",
    statBookingsThisMonth: "Bookings this month",
    statBookingsNextMonth: "Bookings next month",
    statRevenueThisMonth: "Revenue this month",
    statRevenueNextMonth: "Revenue next month",
    /** Says out loud that the month is counted whole — elapsed days included. */
    statWholeMonth: (month) => `${month} — the whole month`,
    /** Reads on from the figure above it: "20 / confirmed, starting in October 2026". */
    statBookingsMonthSub: (month) => `confirmed, starting in ${month}`,
    statRevenueMonthSub: (month) => `AED — confirmed bookings starting in ${month}`,
    statBookingsChange: "Bookings: next vs this month",
    /** A count of bookings, signed — not a percentage. */
    statBookingsChangeSub: "difference in number of bookings",
    statRevenueChange: "Revenue: next vs this month",
    statRevenueChangeSub: "relative change on this month",

    // Who is carrying the month (16–17).
    statTopRevenue: "Top rest house by revenue",
    statTopBookings: "Top rest house by bookings",
    statTopRevenueSub: (amount, month) => `${amount} AED · ${month}`,
    statTopBookingsSub: (count, month) => `${count} bookings · ${month}`,
    statNoData: "No data yet",

    // ---- the monthly record (/admin/monthly) ----
    monthlyRecordSubtitle:
      "Each month's bookings and revenue, as on the overview: confirmed bookings made on the platform, by the month the stay starts.",
    monthlyRecordNote:
      "A month is saved for good once a full month has passed since it ended, and does not change after that — even if a rest house is deleted. Until then it updates with every booking confirmed or cancelled.",
    monthCol: "Month",
    monthBookingsCol: "Bookings",
    monthRevenueCol: "Revenue (AED)",
    /** Beside a month whose figures can still change. */
    monthStillOpen: "Updating",

    latestRequests: "Latest requests",
    noRequestsYet: "No requests yet.",
    quickAddListing: "Add a rest house",
    quickBlockDates: "Block dates",
    pendingRequestsLine: (n) => `${n} requests awaiting a reply`,
    noPendingRequests: "No pending requests",

    ownersTitle: "Owners",
    ownersSubtitle: (n) => `${n} registered owners`,
    ownerRequestsTitle: "Owner registration requests",
    ownerRequestsSubtitle: (n) => `${n} requests awaiting review`,
    noOwners: "No owners registered yet.",
    noOwnerRequests: "No registration requests awaiting review.",
    approve: "Approve",
    reject: "Reject",
    suspend: "Suspend",
    activate: "Activate",
    setExpiry: "Set membership expiry",
    rejectionReasonLabel: "Reason for rejection (optional)",
    rejectionReasonPlaceholder: "e.g. incomplete details",
    confirmReject: "Confirm rejection",
    membershipExpiresAt: "Membership expiry",
    membershipStatus: "Membership",
    listingsOwned: "Rest houses",
    registeredAt: "Registered",
    ownerApproved: "Owner approved",
    ownerRejected: "Owner request rejected",
    ownerSuspended: "Owner account suspended",
    ownerActivated: "Owner account activated",
    membershipUpdated: "Membership expiry updated",
    expiryHint: "Leave blank for a membership with no expiry date.",
    manageOwner: "Manage account",
    manageOwnerTitle: "Manage owner account",
    ownerDetailsTab: "Details",
    ownerPasswordTab: "Password",
    ownerUpdated: "Owner details saved",
    ownerPasswordChanged: "Password changed",
    newPassword: "New password",
    confirmNewPassword: "Confirm password",
    newPasswordHint:
      "At least 8 characters. Pass it to the owner yourself — it is never emailed, and never appears in the log.",
    changePassword: "Change password",
    ownerNoCity: "Not set",
    ownerCommissionLabel: "This owner's commission (%)",
    ownerCommissionHint: (platform) =>
      `Leave blank to use the platform rate (${platform}). Enter 0 to exempt them entirely.`,
    ownerCommissionPlaceholder: "Platform rate",
    ownerAboutLabel: "About",
    ownerIdNumberLabel: "ID / trade licence number",
    hiddenListingsNote: (n) =>
      `${n} rest houses hidden from the site because of owner status or membership expiry`,

    customersTitle: "Customers",
    customersSubtitle: (n) => `${n} customers`,
    noCustomers: "No customers yet.",
    customerBookings: "Bookings",
    customerLastBooking: "Last booking",
    customerTotalSpend: "Total value",

    bookingsTitle: "All bookings",
    paymentsTitle: "Revenue & commission",
    paymentsSubtitle:
      "The total value of every booking, and the platform commission owed on it.",
    noPayments: "No bookings recorded.",
    depositDue: "Deposit due",
    depositPercentCol: "Deposit %",
    paymentStatus: "Payment status",

    commissionCol: "Commission",
    commissionStateCol: "Commission status",
    commissionNotDue: "Not due yet",
    commissionWaiting: "Awaiting transfer",
    commissionSent: "Sent — awaiting confirmation",
    commissionReceived: "Received",
    stageCol: "Stage",
    confirmedValueTile: "Confirmed booking value",
    commissionConfirmedTile: "Commission on confirmed",
    commissionCollectedTile: "Commission received",
    commissionOutstandingTile: "Commission outstanding",
    allValueTile: "All booking value",
    // "Default" since owners can be given individual rates. The figure actually
    // applied to a booking is snapshotted on its row and shown in the table below.
    commissionRateNote: (percent: string) =>
      `The default commission is ${percent} of the booking value, transferred by the owner at step 6. Some owners may have an agreed rate of their own.`,

    reviews: "Reviews",
    reviewsTitle: "Guest reviews",
    reviewsSubtitle:
      "Reviews submitted through guest links — nothing appears on the site until approved.",
    noReviews: "No reviews.",
    reviewPendingCount: (n: string) => `${n} awaiting moderation`,
    reviewApprove: "Approve & publish",
    reviewReject: "Reject",
    reviewAuthor: "Guest",
    reviewRating: "Rating",
    reviewBody: "Review",
    reviewListing: "Rest house",
    reviewWhen: "Date",

    auditTitle: "Activity log",
    auditSubtitle: "Every consequential administrative action, newest first.",
    noAudit: "No entries yet.",
    auditActor: "Actor",
    auditAction: "Action",
    auditEntity: "Entity",
    auditWhen: "When",

    seedHint:
      "Add your first rest house to see it on the site, or run npm run db:seed to load sample data.",
    customersTruncated: (n) =>
      `Analysing the ${n} most recent booking requests. Use search to narrow it down.`,
    depositConfirmedTile: "Deposits on confirmed bookings",
    revenueConfirmedTile: "Confirmed booking value",
    depositAllTile: "All deposits",
    revenueAllTile: "All bookings",

    datesBooked: "Dates are held in the calendar",
    messageCustomer: "Message the customer on WhatsApp",
    cancelBookingFreeDates: "Cancel booking and free the dates",
    returnToQueue: "Return to the queue",
    deleteRequest: "Delete request",
    cannotBeUndone: "This cannot be undone.",
    pagerLabel: "Archive pages",
    pageOf: (page, total) => `Page ${page} of ${total}`,

    newListingTitle: "Add a new rest house",
    editListingTitle: "Edit rest house",
    photosLabel: "Photos",
    saveBeforePhotos: "Save the rest house first, then you'll be able to upload photos.",
    coverPhoto: "Cover",
    makeCover: "Make this the cover",
    deletePhoto: "Delete photo",
    deletePhotoConfirm: "Delete this photo?",
    uploading: "Uploading…",
    photoHint: "JPG, PNG or WebP — up to 200 MB each. The first photo is the cover.",
    listingName: "Rest house name",
    listingNamePlaceholder: "e.g. Golden Sands Rest House",
    areaLabel: "Area / location",
    areaPlaceholder: "Lahbab – Dubai",
    pricePerNightLabel: "Price per night (AED)",
    holidayPriceLabel: "Occasion & public holiday price (AED)",
    holidayPriceHint:
      "For Eid al-Fitr and al-Adha, National Day and New Year. Leave at zero for no special rate, then pick the days on the calendar.",
    weekendPriceLabel: "Weekend price",
    weekendPriceHint: "Leave at zero to match the weekday rate",
    multiNightTitle: "Special rate for 2 nights or more",
    multiNightIntro:
      "A lower nightly rate when a guest books two nights or more — say 800 instead of 1,000. It is applied automatically to the price the guest sees. Occasion days keep the occasion rate.",
    multiNightPriceLabel: "Nightly rate — weekdays (AED)",
    multiNightPriceHint: "Leave at zero for no special rate",
    multiNightWeekendPriceLabel: "Nightly rate — weekends (AED)",
    multiNightWeekendPriceHint:
      "Leave at zero to keep the normal weekend rate. If the weekend has no rate of its own, the weekday figure applies to it.",
    platformFallbackHint: "Used for rest houses whose owner has not set their own",
    weekendModeLabel: "Weekend days",
    weekendModeHint: "The days the weekend price applies to",
    weekendModeShort: "Short weekend — Friday & Saturday",
    weekendModeLong: "Long weekend — Friday, Saturday & Sunday",
    weekendModeCardTitle: "Weekend & this rest house's policy",
    weekendModeCardHint:
      "Every rest house has its own weekend and its own policy. Choose the long weekend — the weekend rate then covers three nights instead of two.",
    listingCheckInLabel: "Check-in time",
    listingCheckOutLabel: "Check-out time",
    listingCheckTimeHint: "Leave blank to use the platform's time",
    listingCheckInPlaceholder: "e.g. ٤ عصرًا",
    listingCheckOutPlaceholder: "e.g. ١٢ ظهرًا",
    cancelPolicyOptions: {
      NONE: "No free cancellation",
      H24: "Before 24 hours",
      H48: "Before 48 hours",
      H72: "Before 3 days",
      H120: "Before 5 days",
      ASK: "Ask the owner",
    },
    usePlatformCancel: (value) => `Platform policy (${value})`,
    listingFreeCancelLabel: "Free cancellation (hours)",
    listingFreeCancelHint: "Leave blank for the platform's window, or enter 0 to allow none",
    usePlatformTime: (value) => `Platform time (${value})`,
    keepCurrentTime: (value) => `Current: ${value}`,
    dayUseCheckOutNotSet: "No day bookings",
    dayUseCardTitle: "Day booking, no overnight stay (optional)",
    dayUseCardHint:
      "Rates for arriving and leaving on the same day. Leave at zero if you don't offer this — none of it then appears on the rest house's page. A weekend rate of zero means guests cannot make a day booking on weekend days.",
    dayUsePriceLabel: "Weekday rate (AED)",
    dayUseWeekendPriceLabel: "Weekend rate (AED)",
    dayUseCheckOutLabel: "Leave by",
    dayUseCheckOutHint: "The time the guest has to be out",
    capacityLabel: "Capacity (guests)",
    bedroomsLabel: "Number of bedrooms",
    bedroomsHint: "Leave at zero to hide it",
    descriptionLabel: "Description",
    listingPaymentModes: "Payment methods for this rest house",
    listingPaymentModesHint: "You cannot enable a method the platform has not connected. Unticking everything means arranging it on WhatsApp.",
    listingInstagram: "This rest house's Instagram URL",
    listingInstagramHint: "Shown as an Instagram icon on the listing page — leave blank if there isn't one",
    descriptionPlaceholder: "Write a short description highlighting what makes it special.",
    englishListingCard: "English version of this rest house",
    englishListingHint:
      "These are the words a visitor reading the English site sees. Leave one blank and the Arabic text shows instead — translating is optional, field by field.",
    listingNameEnLabel: "Rest house name (English)",
    listingNameEnPlaceholder: "Golden Sands Rest House",
    areaEnLabel: "Area / location (English)",
    areaEnPlaceholder: "Lahbab – Dubai",
    descriptionEnLabel: "Description (English)",
    descriptionEnPlaceholder: "A short description in English.",
    occasionsLabel: "Suitable occasions",
    selectedCount: (n) => `${n} selected`,
    mapLocationLabel: "Location on the map",
    mapLocationHint: "Copy the coordinates from Google Maps and paste them here",
    coordinatesFormat: "Enter coordinates in the format: 24.7614, 55.3340",
    coordinatesInvalid: "Those coordinates aren't valid",
    ownerNameLabel: "Owner name",
    ownerWhatsappLabel: "Booking WhatsApp",
    ownerWhatsappHint: "Leave empty to send booking requests to the platform's number",
    bookingWhatsappHintOwned:
      "Leave empty to send booking requests to the registered owner's WhatsApp. Enter a number to send this rest house's requests there instead",
    assignOwner: "Registered owner",
    assignOwnerHint: "The rest house appears in this owner's dashboard. Its booking number is set in “Booking WhatsApp” below",
    platformOwned: "No owner (platform-managed)",
    publishedToggle: "Published on the site",
    publishedToggleHint: "Turn this off and visitors won't see it",
    verifiedToggle: "Verified",
    verifiedToggleHint: "Shows the “Verified” badge on the card",
    featuredToggle: "Featured on the home page",
    featuredToggleHint: "Appears in the “Featured rest houses” section",
    createListing: "Create rest house",
    saveChanges: "Save changes",

    featured: "Featured",
    publishedBadge: "Published",
    hiddenBadge: "Hidden",
    hiddenByOwnerState: "Hidden from the site — owner status or expired membership",
    viewOnSite: "View on the site",
    deleting: "Deleting…",
    confirmDeleteTitle: (name) => `Delete “${name}”?`,
    confirmDeleteBody:
      "Everything attached to it goes too: photos, calendar, booking requests and reviews. This cannot be undone.",
    confirmDeleteYes: "Yes, delete it",

    searchPlaceholder: "Search…",
    showingRange: (from, to, total) => `${from}–${to} of ${total}`,
    perPage: "per page",
    noMatches: "No matching results",
    availabilityEditor: "Availability editor",
    availabilityEditorHint:
      "Tap any day to block or free it. Blocked days show to visitors as “booked”.",
    selectListing: "Rest house",
    dayBookedConfirmed: "Held by a confirmed booking",
    dayBlocked: "Blocked",
    dayBlockedClickToFree: "Blocked — tap to free",
    availableToBook: "Available to book",
    blockRestOfMonth: "Block the rest of the month",
    freeRestOfMonth: "Free the rest of the month",
    blockedDaysCount: (n) => `${n} days blocked`,
    bookedDaysCount: (n) => `${n} days booked`,
    noListingsForCalendar: "No rest houses to manage a calendar for",
    addListingFirstShort: "Add a rest house first.",
    moreSections: "More",
    allSections: "All dashboard sections",
    englishCopyCard: "English copy",
    englishCopyHint:
      "Leave a field blank and the Arabic text shows in the English interface. Fill in only what you want translated.",
    siteNameEnLabel: "Site name (English)",
    taglineEnLabel: "Tagline (English)",
    heroTitleEnLabel: "Hero heading (English)",
    heroTitleAltEnLabel: "Hero second line (English)",
    heroSubtitleEnLabel: "Hero body (English)",
    footerAboutEnLabel: "Footer blurb (English)",
    seoTitleEnLabel: "SEO title (English)",
    seoDescriptionEnLabel: "SEO description (English)",
    addressLineEnLabel: "Address line (English)",
    paymentDisabled:
      "Online payment is off — the deposit is collected by the owner directly.",
    paymentMisconfigured:
      "The toggle is on, but the gateway keys are not configured on the server (STRIPE_SECRET_KEY).",
    paymentEnabled: "Online payment is enabled.",
    cardIdentity: "Identity",
    cardContact: "Contact",
    cardColors: "Colours",
    cardBanking: "Bank account & trade licence",
    bankingIntro:
      "The account owners transfer the platform's commission into — shown to them at step 6 of the booking workflow. The licence number appears in the site footer. Leave any field blank and it is not shown at all.",
    fieldBankName: "Bank name",
    fieldBankNamePlaceholder: "Emirates NBD",
    fieldAccountHolder: "Account holder name",
    fieldAccountNumber: "Account number",
    fieldIban: "IBAN",
    fieldIbanHint: "Copied with one tap from the owner's screen",
    fieldTradeLicense: "Trade licence number",
    fieldTradeLicenseHint: "Shown in the home page footer",
    cardLocation: "Location",
    cardBooking: "Booking terms",
    cardHomeSeo: "Home page & SEO",
    fieldSiteName: "Site name",
    fieldTagline: "Tagline",
    fieldTaglineHint: "Shown under the name in the header",
    fieldLogoGlyph: "Logo letter",
    fieldLogoGlyphHint: "Shown in the gold square when there is no logo image",
    logoAlt: "Logo",
    logoNote:
      "Shown in the header, the footer and the sign-in page in place of the site name. SVG, PNG and JPG are accepted; the empty margin around the mark is trimmed automatically.",
    uploadLogo: "Upload a logo",
    removeLogo: "Remove the logo",
    fieldWhatsapp: "WhatsApp number",
    fieldWhatsappHint: "Used by every platform WhatsApp button on the site",
    fieldPhone: "Phone number",
    fieldPhoneHint: "Shown in the top strip",
    fieldInstagram: "Instagram",
    fieldFullUrlHint: "The full URL",
    fieldTiktok: "TikTok",
    fieldYoutube: "YouTube",
    colorsIntro:
      "Pick two base colours and the rest of the ramp is derived automatically — buttons, badges, the calendar and the maps.",
    colorPresets: "Ready-made palettes",
    presetDesertGold: "Desert gold",
    presetCopper: "Copper",
    presetClay: "Clay",
    presetOlive: "Olive",
    presetDarkBronze: "Dark bronze",
    colorAccentLabel: "Accent colour",
    colorAccentDeepLabel: "Deeper shade",
    colorNightLabel: "Dark colour",
    colorSandLabel: "Background colour",
    previewLabel: "Preview",
    previewPrimaryButton: "Primary button",
    previewDarkButton: "Dark button",
    previewBadge: "Badge",
    fieldCoordinates: "Google Maps coordinates",
    fieldCoordinatesHint: "Copy them from Google Maps and paste them as they are",
    fieldZoom: "Zoom level",
    fieldZoomHint: "1 (far) – 20 (close)",
    fieldAddressLine: "Address line",
    locationPreview: "Location preview",
    previewAfterSave: "The preview updates after saving.",
    fieldServiceFee: "Service fee (%)",
    fieldServiceFeeHint: "Leave at 0 so the total is exactly the price shown, with no fee line at all",
    fieldDepositDefault: "Default deposit (%)",
    fieldDepositDefaultHint: "Used for rest houses whose owner has not set their own rate",
    fieldCommission: "Platform commission (%)",
    fieldCommissionHint:
      "Deducted from the owner's revenue and transferred by bank — never added to the guest's bill",
    fieldReviewInviteDays: "Review link validity (days)",
    fieldReviewInviteDaysHint: "How long a guest's review link stays usable once issued",
    fieldFreeCancel: "Free cancellation (hours)",
    fieldCheckIn: "Check-in time",
    fieldCheckOut: "Check-out time",
    enableOnlinePayments: "Enable online payments",
    paymentProviders: "Payment gateways",
    providerTelr: "Telr — cards & wallets",
    providerTelrHint: "Visa, Mastercard, Apple Pay and Samsung Pay, as enabled on the merchant account",
    providerTabby: "Tabby — pay in instalments",
    providerTamara: "Tamara — pay in instalments",
    providerBnplHint: "On the platform's own merchant account — owners need no trade licence of their own",
    providerLive: "Ready",
    providerNoKeys: "Awaiting keys",
    providerOffGlobally: "Online payments off",
    providerOff: "Off",
    enablePaymentLinks: "Enable payment links",
    paymentLinksHint:
      "The owner confirms the booking first, then the platform issues a payment link tied to that one booking",
    fieldPaymentLinkDays: "Payment link validity (days)",
    credentialsInEnv:
      "Gateway keys are set as environment variables on the server. They are never stored in, or shown on, this page.",
    gatewayNotWired: "No payment gateway is wired yet. The steps are written in",
    fieldHeroTitle: "Hero heading",
    fieldHeroTitleAlt: "Second line (in the accent colour)",
    fieldHeroSubtitle: "Hero body",
    heroImageNote:
      "The home page hero image. The first featured rest house's photo is used if none is set.",
    uploadHeroImage: "Upload a hero image",
    fieldFooterAbout: "Footer “about” text",
    fieldSeoTitle: "SEO title",
    fieldSeoTitleHint: "Shown in search results",
    fieldSeoDescription: "SEO description",
    seoDescriptionHint: (n) => `Best between 120 and 160 characters — currently ${n}`,
    // The /admin/tracking tab. Its strings moved to the `tracking` group below;
    // what stays here is the name the tab bar shows, because the bar reads
    // `t.admin[labelKey]`.
    tracking: "Tracking",
    settingsTitle: "Site settings",
    settingsSubtitle:
      "Everything you change here appears on the site immediately — no code change, no redeploy.",
  },

  /* -------------------------------------------------------------- tracking */
  /**
   * /admin/tracking.
   *
   * Its own group rather than part of `admin` because a different person reads
   * it: this is the media buyer's page — advertising accounts, events, platform
   * names — while `admin` is the operator's daily surface. Filing it under
   * `admin` would have mixed two dictionaries that change on different days and
   * for different reasons.
   */
  tracking: {
    title: "Tracking & measurement",
    subtitle:
      "Connect your advertising accounts to the site. Paste the identifier only — the site assembles the snippet and puts it where it belongs. A blank field means that platform is off.",

    /* ---- Google card ---- */
    googleCard: "Google",
    googleHint:
      "One tag carries Google Ads and Google Analytics together. A Tag Manager container has its own field because it is loaded by a different file.",
    fieldGoogleTagId: "Google tag ID",
    fieldGoogleTagIdHint:
      "Such as AW-950802645 for Google Ads. G-, GT- and DC- work too; GTM- containers do not.",
    fieldConversionLabel: "Conversion label (booking request)",
    fieldConversionLabelHint:
      "The half after the slash in send_to, e.g. AbCdEfGh12ijKLmnOpQr. Reported once, when a booking request is accepted.",
    fieldGa4: "Google Analytics ID (GA4)",
    fieldGa4Hint: "Starts with G- — e.g. G-ABC123XYZ. Runs alongside the Ads tag.",
    fieldGtm: "Google Tag Manager container",
    fieldGtmHint:
      "Starts with GTM- — e.g. GTM-ABC1234. Use it if you manage your tags inside Tag Manager.",

    /* ---- pixels card ---- */
    pixelsCard: "Advertising pixels",
    pixelsHint:
      "Paste the identifier from each platform's events manager — not the code. The identifier is all the site needs; it builds the rest.",
    fieldMetaPixel: "Meta pixel ID (Facebook & Instagram)",
    fieldMetaPixelHint: "Digits only — from Events Manager → Data sources.",
    fieldTiktokPixel: "TikTok pixel ID",
    fieldTiktokPixelHint: "From TikTok Ads → Assets → Events — e.g. CO4A2JJC77UF1234ABCD.",
    fieldSnapPixel: "Snapchat pixel ID",
    fieldSnapPixelHint: "From Snapchat Ads → Events Manager — a UUID.",

    /* ---- scope ---- */
    scopeCard: "Where tracking runs",
    scopeHint:
      "Pixels run on the public site only. The admin dashboard is never tracked, so your own working day stays out of your campaign numbers.",
    fieldOwnerArea: "Track the owner dashboard too",
    fieldOwnerAreaHint:
      "Turn this on if you run owner-acquisition campaigns: without it, \"Added a rest house\" and \"Published a rest house\" never arrive, because both happen inside the owner dashboard. The admin dashboard stays untracked either way.",

    /* ---- status ---- */
    statusCard: "What is live right now",
    statusHint: "This reads the saved configuration, not what is typed in the fields above.",
    connected: "Connected",
    notConnected: "Not connected",
    platformGoogleAds: "Google Ads",
    platformGa4: "Google Analytics GA4",
    platformGtm: "Tag Manager",
    platformMeta: "Meta",
    platformTiktok: "TikTok",
    platformSnap: "Snapchat",
    conversionOn: "The booking-request conversion is reported to Google Ads",
    conversionOff: "The Google tag loads, but no conversion is reported",
    nothingLive: "No platform is connected — the site reports nothing.",
    gtmWarning:
      "Heads up: a Tag Manager container is running alongside a pixel wired up directly here. If the container also fires that pixel, every page view and every event is counted twice. Keep each pixel in one place — either here or inside the container.",

    /* ---- the events table ---- */
    eventsCard: "What the site reports",
    eventsHint:
      "These are the real names as each platform receives them — use them exactly when building conversions and audiences. \"—\" means the platform has no sensible name for that moment, so nothing is sent to it.",
    colEvent: "The moment",
    colMeta: "Meta",
    colTiktok: "TikTok",
    colSnap: "Snapchat",
    colGoogle: "Google / GA4",
    notSent: "—",
    pageViewNote:
      "PageView is sent by each platform's own snippet whenever a public page opens, and needs no setup.",
    ownerEventsNote:
      "\"Added a rest house\" and \"Published a rest house\" happen inside the owner dashboard, so they only arrive once \"Track the owner dashboard\" is on.",
    eventNames: {
      ViewProperty: "A rest-house page was opened",
      Search: "Search results were shown",
      AvailabilityCheck: "A complete set of dates was picked",
      ContactWhatsapp: "WhatsApp contact was opened",
      InitiateBooking: "The booking form was reached",
      BookingRequested: "A booking request was sent",
      Purchase: "A deposit was confirmed paid",
      Registration: "An owner finished registering",
      AddProperty: "An owner added a rest house",
      CompletePropertySetup: "An owner published a rest house",
    },

    /* ---- testing ---- */
    testCard: "How to check the events arrive",
    testHint:
      "Open each platform's test tool and then perform the action on the site yourself: Events Manager → Test Events on Meta, Pixel Helper on TikTok, Event Manager on Snapchat, DebugView on GA4. No event counts as proof of a real booking or registration until it has been matched against the request itself in the dashboard.",
    saveButton: "Save tracking settings",
  },

  /* -------------------------------------------------------------- calendar */
  /* ------------------------------------------------------------- analytics */
  analytics: {
    title: "Analytics",
    ownerSubtitle: "How your rest houses are doing, financially and day to day",
    adminSubtitle: "The numbers for any rest house on the platform",
    detailedLink: "Detailed analytics",
    backToDashboard: "Back to the dashboard",

    // ---- period filter ----
    period: "Period",
    period7d: "7 days",
    period30d: "30 days",
    period3m: "3 months",
    period6m: "6 months",
    period1y: "1 year",
    periodCustom: "Custom range",
    from: "From",
    to: "To",
    apply: "Show",
    rangeLine: (from, to) => `${from} — ${to}`,
    comparedTo: (from, to) => `compared with ${from} — ${to}`,
    exportExcel: "Export to Excel",
    allListings: "All rest houses",
    pickListing: "Rest house",

    // ---- headline cards ----
    revenue: "Total revenue",
    revenueSub: "AED — value of confirmed bookings",
    netRevenue: "Net revenue",
    netRevenueSub: "AED — after the platform's commission",
    bookings: "Bookings",
    bookingsSub: "confirmed in this period",
    occupancy: "Occupancy",
    occupancySub: "of the days in this period",
    avgBookingValue: "Average booking value",
    avgBookingValueSub: "AED per booking",
    avgDailyRate: "Average daily rate",
    avgDailyRateSub: "AED per booked day",
    daysSplit: "Booked and available days",
    daysSplitValue: (booked, available) => `${booked} / ${available}`,
    daysSplitSub: "booked / available",
    cancellation: "Cancellation rate",
    cancellationSub: "of confirmed and cancelled",
    /** Appended to a change figure so "+12" is never read as a total. */
    vsPrevious: "on the previous period",
    /** The spreadsheet's second value column — the figure itself, not the change. */
    previousPeriod: "Previous period",
    pointsUnit: "points",

    // ---- §3 revenue over time ----
    trendTitle: "Revenue over time",
    trendSub: {
      day: "Revenue for each day in the period",
      week: "Revenue for each week in the period",
      month: "Revenue for each month in the period",
    },
    trendEmpty: "No revenue recorded in this period.",
    trendPoint: (label, revenue, bookings, occupancy) =>
      `${label}: ${revenue} AED · ${bookings} bookings · ${occupancy} occupancy`,
    legendRevenue: "Revenue",
    legendBookings: "Bookings",
    legendOccupancy: "Occupancy",

    // ---- §4 occupancy ----
    occupancyTitle: "Occupancy breakdown",
    occupancyBreakdownSub: "How the days in this period were spent",
    bookedDays: "Booked days",
    availableDays: "Available days",
    blockedDays: "Days you closed",
    capacityDays: "Total bookable days",
    weekdayOccupancy: "Weekday occupancy",
    weekendOccupancy: "Weekend occupancy",
    dayUnit: "days",

    // ---- §5 days of the week ----
    dowTitle: "Days of the week",
    dowSub: "Occupancy and revenue for each day of the week",
    dowRow: (day, occupancy, revenue) => `${day}: ${occupancy} occupancy · ${revenue} AED`,

    // ---- §6 with and without an overnight stay ----
    stayTypeTitle: "Overnight vs day use",
    stayTypeSub: "The two kinds of booking, side by side",
    overnight: "Overnight stays",
    dayUse: "Day-use bookings",

    // ---- §7 sources ----
    sourcesTitle: "Booking sources",
    sourcesSub: "What closed the days on your calendar",
    sourceRihla: "Rihla",
    sourceDirect: "Direct",
    sourceDaysCol: "Days",
    sourceBookingsCol: "Bookings",
    sourceRevenueCol: "Revenue",
    revenueUnknown: "unknown",
    /** The imported half of a channel, shown beside the recorded half. */
    plusImported: (n) => `+${n} imported`,
    /** The same figure as its own spreadsheet column, where "+9" cannot be summed. */
    importedDaysCol: "Imported days",
    /** Said once, plainly, instead of inventing a number for the feeds. */
    sourcesNote:
      "These figures come from recorded bookings — whether they arrived through the platform or you entered them yourself from WhatsApp, Airbnb or Booking.com. “Imported” days are days an external calendar closed with no booking recorded behind them, so their revenue is unknown — record the booking and its amount appears here.",
    sourcesEmpty: "No bookings or booked days in this period.",

    // ---- §8 pricing ----
    pricingTitle: "Pricing",
    pricingSub: "What the days actually went for, not what they were listed at",
    weekdayRate: "Average weekday price",
    weekendRate: "Average weekend price",
    actualRate: "Average booking price",

    // ---- per rest house ----
    listingsTitle: "By rest house",
    colListing: "Rest house",
    colBookings: "Bookings",
    colRevenue: "Revenue",
    colOccupancy: "Occupancy",
    hiddenListing: "unpublished",

    // ---- §9 alerts ----
    alertsTitle: "Signals and alerts",
    alertBestDay: (day, pct) => `Busiest day: ${day} — ${pct} occupancy`,
    alertWorstDay: (day, pct) => `Quietest day: ${day} — ${pct} occupancy`,
    alertRaisePrice: (pct) =>
      `Room to raise the price: weekend occupancy is ${pct} and the weekend still costs what a weekday does.`,
    alertEmptyDays: (n) => `${n} days went unbooked during this period.`,
    // Says "if every one of them sold" out loud: this is a ceiling, not a
    // forecast, and reads as a projection unless the assumption is on screen.
    alertPotentialRevenue: (amount, n) =>
      `If all ${n} available days sold, that would be about ${amount} AED at the rate you actually achieved this period.`,
    alertNoData: "Not enough data in this period yet.",

    // ---- states ----
    noListings: "No rest houses in this scope yet.",
    truncatedNote:
      "This period is large and only part of the data was read — choose a shorter period for exact figures.",
  },

  /* --------------------------------------------------------- record booking */
  recordBooking: {
    open: "Record an outside booking",
    title: "Record an outside booking",
    intro:
      "Record a booking that came from outside the platform — over WhatsApp, on the phone, or from another site — so it shows on your calendar and in your revenue.",
    listing: "Rest house",
    source: "Where it came from",
    sourceDirect: "Direct (WhatsApp or phone)",
    guestName: "Guest name",
    guestPhone: "Guest number",
    dayUse: "Day use — no overnight stay",
    checkIn: "Check-in",
    checkOut: "Check-out",
    theDay: "Day",
    guests: "Guests",
    amount: "Amount received",
    amountHint: "In AED — what you actually received for this booking, not the list price",
    notes: "Notes",
    notesPlaceholder: "Optional",
    submit: "Record booking",
    submitting: "Recording…",
    // Both notices are on screen BEFORE submitting, not discovered afterwards
    // in the figures — see the header comment in actions/manual-booking.ts.
    commissionNote:
      "No platform commission is charged on a booking you record yourself — the amount is entirely yours.",
    pastNote:
      "If every day of the stay has already passed, the calendar is left alone and the booking is recorded for the revenue only. A future booking closes its days on your calendar.",
    backToBookings: "Back to bookings",
    noListings: "Add a rest house first to record bookings against it.",
  },

  calendar: {
    title: "Connect platform calendars",
    introOwner:
      "If your rest house is also listed on Airbnb or Booking.com, connect its calendar here so a day is never sold twice.",
    introAdmin:
      "Link this rest house's calendar to its accounts on other platforms, in both directions.",

    importTitle: "1 — Import bookings from the platforms",
    importHint:
      "Paste the iCal export link from each platform. Any booking there closes the same days here automatically.",
    platform: "Platform",
    platformOther: "Other platform",
    urlLabel: "Calendar link (iCal)",
    urlHint:
      "On Airbnb: Calendar → Availability → Sync calendars. On Booking.com: Rates & Availability → Sync calendars.",
    urlRequired: "Please paste the calendar link",
    labelLabel: "Name for this calendar",
    labelPlaceholder: "e.g. Vrbo, or Google Calendar",
    addFeed: "Add link",
    removeFeed: "Remove link",
    syncNow: "Sync now",
    syncing: "Syncing…",
    neverSynced: "Not synced yet",
    daysImported: (n) => `${n} days imported`,
    lastOkAt: (when) => `Last successful sync: ${when}`,

    feedRemoved: "Link removed and its days released",
    addedAndSynced: (n) => `Added — ${n} days imported`,
    addedButFailed: (reason) =>
      `Link saved but could not be read: ${reason}. We will retry automatically.`,
    syncedAll: (n) => `Synced — ${n} days held externally`,
    syncedWithErrors: (n, failed) => `Partly synced — ${n} days, ${failed} link(s) failed`,
    noFeedsToSync: "No calendar links for this rest house",

    exportTitle: "2 — Export your bookings to the platforms",
    exportHint:
      "Copy this link and paste it into the calendar-import field on Airbnb and Booking.com, so a booking taken here closes the same days there.",
    exportEnable: "Create export link",
    exportDisable: "Turn link off",
    exportEnabled: "Export link created",
    exportDisabled: "Export link turned off — it no longer works",
    exportPrivacy:
      "The link contains no guest details — only which dates are unavailable. Treat it as secret.",
    exportBookingTip:
      "If you paste this link into Booking.com, choose “Booked dates only” there rather than “Booked and closed dates”, so the two sites don't send the same booking back to each other.",

    /* ---- Calendar mode: blocking days vs pricing occasions ---- */
    modeLabel: "What tapping a day does",
    modeBlock: "Block days",
    modeSpecial: "Occasion days",
    specialModeHint:
      "Tap the occasions and public holidays that should charge the occasion rate instead of the normal one, and give any day a price of its own. Tap a marked day to change its price or unmark it. A booked day can be marked too — price and availability are separate questions.",
    occasionName: "Occasion name (optional)",
    occasionPlaceholder: "e.g. Eid al-Fitr, National Day, New Year",
    occasionPrice: "Price for this day (optional)",
    occasionPriceFallback: (price) =>
      `Leave blank to use the general occasion rate: ${price} AED per night`,
    occasionPriceNoFallback: "Leave blank for no special price on this day",
    holidayRateMissing:
      "This rest house has no general occasion rate, so a marked day only costs more if you give it a price of its own. The general rate can be added in the listing settings, just after the weekend price.",
    editOccasionTitle: (date) => `Occasion day — ${date}`,
    removeOccasion: "Unmark this day",
    occasionSaved: "Occasion day saved",
    occasionNoPrice: "No special price",
    specialDay: "Occasion day",
    specialDaysCount: (n) => `${n} occasion days`,
    markRestOfMonth: "Mark rest of month",
    unmarkRestOfMonth: "Unmark the month",
    rangeMarkedSpecial: "Days marked as occasions",
    rangeUnmarkedSpecial: "Days unmarked",

    dayImported: "Booked on another platform",
    externalPlatform: "another platform",
    dayHeldBy: (platform) => `Booked on ${platform} — release it there`,
    importedDaysCount: (n) => `${n} imported days`,

    latencyWarning:
      "Note: this link works over iCal, and the platforms usually take two to three hours to refresh their files. A double booking therefore remains possible within that window — a limit of the platforms themselves, not of this site.",

    fetchError: (code) =>
      ({
        INVALID_URL: "The link is not valid",
        NOT_HTTPS: "The link must start with https",
        PRIVATE_ADDRESS: "That link points at an internal address and is not allowed",
        DNS: "Could not reach the server",
        TIMEOUT: "The connection timed out",
        TOO_MANY_REDIRECTS: "The link redirects too many times",
        HTTP_ERROR: "The platform refused the request — check the link is still valid",
        TOO_LARGE: "The calendar is too large",
        NOT_CALENDAR: "That link does not return a valid calendar file",
        NETWORK: "Could not connect to the platform",
        // Not a problem with the owner's link — the write failed and will retry.
        WRITE_FAILED: "Could not save the calendar — we will retry",
      })[code] ?? "Could not read the calendar",
  },

  /* ------------------------------------------------------------ validation */
  validation: {
    required: "This field is required",
    checkFields: "Please check the required fields",

    stageNotCurrent: "That is no longer the current step — refresh the page",
    bookingNotConfirmed: "The booking has to be confirmed before the later steps",
    amountInvalid: "That amount isn't valid",
    pastBookingLocked: "A booking whose dates have passed can't be confirmed — ask the operator",
    deductionTooLarge: "The damages come to more than the security deposit you took",
    commissionNotSent: "The owner hasn't recorded the transfer yet",
    cannotRevertStage: "This step can't be undone — cancel the booking instead",

    reviewLinkInvalid: "This review link isn't valid",
    reviewLinkExpired: "This review link has expired",
    reviewLinkUsed: "This review link has already been used",
    reviewNotFound: "Review not found",
    reviewTooShort: "Please write at least 10 characters",
    ratingRequired: "Choose a rating from 1 to 5",
    reviewSubmitted: "Thank you — your review has been sent",
    reviewApproved: "Review published",
    reviewRejected: "Review rejected",
    checkInput: "Please check the details you entered",
    nameTooShort: "That name is too short",
    fullNameRequired: "Please enter your full name",
    invalidEmail: "That email address isn't valid",
    emailTaken: "That email address is already registered",
    phoneTaken: "That number already belongs to another account",
    passwordTooShort: "Password must be at least 8 characters",
    passwordMismatch: "The two passwords don't match",
    passwordUnchanged: "That is already your current password",
    currentPasswordRequired: "Enter your current password",
    currentPasswordWrong: "That current password isn't right",
    phoneIncomplete: "That mobile number is incomplete",
    phoneInvalid: "That mobile number isn't valid",
    whatsappInvalid: "That WhatsApp number isn't valid — include the country code",
    invalidCity: "Please choose a valid emirate",
    priceRequired: "A nightly price is required",
    capacityRequired: "A capacity is required",
    holidayBelowWeekday: "The occasion price is lower than the normal nightly rate — check the figures",
    holidayBelowWeekdayShort: "Below the normal rate",
    multiNightAboveRegular:
      "The 2+ night rate can't be higher than the normal rate for the same night — check the figures",
    multiNightAboveRegularShort: "Higher than the normal rate",
    occasionPriceInvalid: "That day price isn't valid — enter a whole number of dirhams",
    weekendBelowWeekday: "The weekend rate can't be lower than the weekday rate",
    weekendBelowWeekdayShort: "Lower than the weekday rate",
    depositRange: "The deposit percentage must be between 0 and 100",
    freeCancelRange: "The free-cancellation window must be between 0 and 720 hours",
    invalidSource: "Choose a valid booking source",
    bookingRecorded: "Booking recorded",
    invalidCheckIn: "That check-in date isn't valid",
    invalidCheckOut: "That check-out date isn't valid",
    checkOutBeforeCheckIn: "The check-out date must be after the check-in date",
    pastDate: "You can't book a date in the past",
    tooManyNights: "The maximum stay is 60 nights — message us for anything longer",
    guestsInvalid: "That guest count isn't valid",
    overCapacity: (n) => `This rest house holds a maximum of ${n} guests`,
    overCapacityShort: "More than the available capacity",
    datesTaken: "Those dates are no longer available — please pick others from the calendar",
    listingUnavailable: "This rest house isn't available",
    listingNotFound: "Rest house not found",
    requestNotFound: "Request not found",
    ownerNotFound: "Owner not found",
    invalidStatus: "That status isn't valid",
    invalidDate: "That date isn't valid",
    saveFailed: "Couldn't save — please try again",
    deleteFailed: "Couldn't delete — please try again",
    unauthorized: "You don't have permission to perform this action",
    ownerNotApproved: "You can't do this until your account has been approved",
    ownerInactive: "Your account is inactive or your membership has expired",
    dateNotEditable: "A past date can't be changed",
    dayHeldByBooking:
      "This day is held by a confirmed booking — cancel it from the requests page to free the day",
    invalidPlatform: "Unknown platform",
    feedAlreadyAdded: "That link is already added for this rest house",
    feedNotFound: "Calendar link not found",
    tooManyFeeds: "You have reached the maximum number of calendar links for this rest house",
    invalidRange: "That date range isn't valid",
    noEditableDays: "There are no editable days in that range",
    rangeTooLong: "That range is too long — the maximum is 400 days",
    dateConflict: (date) => `Date conflict — ${date} is already booked or blocked`,
    settingsSaved: "Settings saved",
    settingsSaveFailed: "Couldn't save the settings — please try again",
    logoUpdated: "Logo updated",
    logoUploadFailed: "Couldn't upload the logo",
    logoRemoved: "Logo removed — the monogram will show instead",
    heroUpdated: "Hero image updated",
    heroUploadFailed: "Couldn't upload the image",
    invalidColor: "That colour isn't valid — use the #RRGGBB form",
    siteNameRequired: "A site name is required",
    whatsappIncomplete: "That WhatsApp number is incomplete",
    invalidUrl: "That link isn't valid",
    invalidGoogleTagId:
      "That tag ID isn't valid — it starts with AW-, G-, GT- or DC-, e.g. AW-950802645. Google Tag Manager containers (GTM-) are not supported here.",
    invalidConversionLabel:
      "That conversion label isn't valid — copy the value after the slash in send_to",
    invalidGa4Id: "That GA4 ID isn't valid — it starts with G-, e.g. G-ABC123XYZ",
    invalidGtmId: "That container ID isn't valid — it starts with GTM-, e.g. GTM-ABC1234",
    invalidMetaPixel: "That Meta pixel ID isn't valid — digits only, e.g. 123456789012345",
    invalidTiktokPixel:
      "That TikTok pixel ID isn't valid — letters and digits, e.g. CO4A2JJC77UF1234ABCD",
    invalidSnapPixel:
      "That Snapchat pixel ID isn't valid — a UUID, e.g. 0a1b2c3d-4e5f-6789-abcd-ef0123456789",
    invalidCoordinates: "Those coordinates aren't valid — use the form: 24.7614, 55.3340",
    invalidFormat: "Wrong format",
    checkTheFields: "Please check the fields",
    uploadNoFile: "No valid file was sent",
    uploadEmpty: "The file is empty",
    uploadTooLarge: "The image is larger than 200 MB",
    uploadBadFormat: "Unsupported format — use JPG, PNG or WebP",
    dayUseSingleDay: "A day booking covers a single day only",
    dayUseUnavailable: "This rest house does not currently offer day bookings",
    duplicateRequest:
      "You already have a request under review for this rest house on these dates — check WhatsApp or wait for the owner to reply",
  },

  /* -------------------------------------------------------------- security */
  security: {
    verifying: "Checking that you're not a robot…",
    verified: "Verified — you can send now",
    protectedNote: "This form is protected against automated submissions",
    retry: "Try again",
    checkFailedShort: "Verification failed",

    checkFailed: "We couldn't verify this request — refresh the page and try again",
    checkUnavailable: "The verification service is unavailable right now — please try shortly",
    challengeExpired: "The security check expired — press send again",
    tooManyAttempts: "Too many attempts in a short time — please wait a moment and try again",
    waitForCheck: "Wait for the security check to finish before sending",
  },

  /* -------------------------------------------------------------- payments */
  payments: {
    // --- how the guest chooses to pay ---
    chooseMethod: "Payment method",
    modeMANUAL: "Bank transfer or cash",
    modeMANUALHint: "Settle the deposit with the owner on WhatsApp — the current method",
    modeONLINE: "Pay online",
    modeONLINEHint: "Card or digital wallet through a secure payment gateway",
    modeLINK: "Payment link",
    modeLINKHint: "The owner confirms your booking first, then sends you a payment link",

    // --- the payment link page ---
    payTitle: "Complete your payment",
    paySubtitle: "Pay the amount due on your booking securely",
    payNow: "Pay now",
    payAmount: "Amount due",
    payBooking: "Booking reference",
    payProvider: "Choose how to pay",
    payRedirecting: "Taking you to the secure payment page…",
    paySecureNote:
      "Payment happens on the provider's own page. Your card details are never stored on this platform.",
    payLinkExpiresOn: (date: string) => `Valid until ${date}`,

    // --- provider names ---
    providerTELR: "Card (Telr)",
    providerTABBY: "Tabby — split it",
    providerTAMARA: "Tamara — split it",

    // --- outcomes ---
    paidBanner: "Your payment has been received",
    pendingBanner: "Your payment is being processed — we will confirm the booking once it clears",
    linkIssued: "Payment link created",
    linkRevoked: "Payment link revoked",

    // --- errors ---
    errorDisabled: "Online payment is not enabled at the moment",
    errorProviderUnavailable: "That payment method is not available right now",
    errorNotPayable: "This booking cannot be paid for in its current state",
    errorNothingDue: "There is nothing outstanding on this booking",
    errorAlreadyPaid: "This booking has already been paid",
    errorAmount: "The amount is not valid — please get in touch",
    errorGateway: "The payment could not be started — please try again shortly",
    errorLinkInvalid: "This payment link is not valid",
    errorLinkExpired: "This payment link has expired — ask the owner for a new one",
    errorLinkUsed: "This payment link has already been used",
    errorLinkSpentByFailure: "The payment could not be completed and this link is no longer valid — ask the owner for a new one",
  },

  /* --------------------------------------------------------------- statuses */
  status: {
    NEW: "New",
    CONFIRMED: "Confirmed",
    COMPLETED: "Completed",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
    PENDING: "Under review",
    APPROVED: "Approved",
    SUSPENDED: "Suspended",
    EXPIRED: "Membership expired",
    ACTIVE: "Active",
    NONE: "None",
    PAYMENT_PENDING: "Awaiting payment",
    PAID: "Paid",
    REFUNDED: "Refunded",
  },

  /* -------------------------------------------------------------- workflow */
  workflow: {
    title: "Booking steps",
    stepOf: (n: string, total: string) => `Step ${n} of ${total}`,
    stepSaved: "Step saved",
    stepReverted: "Step undone",
    completed: "Every step of this booking is done",
    expand: "Show the booking steps",
    collapse: "Hide the booking steps",
    nextStep: (title: string) => `Next: ${title}`,
    undo: "Undo step",
    received: "Received",
    expected: "From settings",

    depositTitle: "Deposit & security deposit received",
    depositBody:
      "Enter what you actually received, then confirm — the nights are written into the calendar and nobody else can take them.",
    depositHint:
      "Pre-filled from the settings — change them if you agreed something else with the guest on WhatsApp.",
    depositAmount: "Deposit received",
    securityAmount: "Security deposit received",
    depositAction: "Confirm booking & block the dates",

    balanceTitle: "Balance received",
    balanceBody: (date: string) =>
      `Waiting for check-in day (${date}) and the rest of the booking value.`,
    balanceAmount: "Amount received",
    balanceAction: "Confirm the balance arrived",
    outstanding: "Still owed",

    checkoutTitle: "Guest checked out",
    checkoutBody: "Waiting for the stay to end and the guest to leave.",
    checkoutAction: "Confirm the guest has left",

    inspectionTitle: "Inspect the rest house",
    inspectionBody:
      "Check the furnishings and equipment for damage or any breach of the house rules before returning the security deposit.",
    inspectionNotes: "Inspection notes (optional)",
    inspectionAction: "Inspected — everything is in order",

    securityTitle: "Return the security deposit",
    securityBody: (amount: string) =>
      `You are holding ${amount}. Enter the cost of any damage and the amount to return is worked out for you.`,
    damageAmount: "Damages withheld",
    toReturn: "Returned to the guest",
    securityAction: "Security deposit returned",

    commissionTitle: "Transfer the platform commission",
    commissionBody: (percent: string, amount: string) =>
      `Commission is ${percent} of the booking value = ${amount}. Send it by bank transfer, then confirm.`,
    commissionRef: "Transfer reference (optional)",
    bankTransferTo: "Transfer to this account",
    bankDetailsMissing: "The bank account has not been set up yet — check with the operator before transferring.",
    commissionAction: "Commission transferred",
    commissionAwaitingAdmin: "Waiting for the operator to confirm the transfer arrived",
    commissionConfirmAction: "Confirm the commission arrived",
    commissionConfirmed: "Commission confirmed",
    commissionSentOn: (date: string) => `Owner sent it on ${date}`,

    reviewTitle: "Invite the guest to review",
    reviewBody: (days: string) =>
      `Create a link valid for ${days} days so the guest can review the stay — the review reaches the operator for approval before it appears.`,
    reviewAction: "Create the review link",
    issuePaymentLink: "Create a payment link for the guest",
    paymentLinkReady: "Payment link ready — send it to the guest",
    reviewLinkReady: "The review link is ready — send it to the guest",
    copyLink: "Copy link",
    linkCopied: "Link copied",
    sendOnWhatsapp: "Send on WhatsApp",
    reviewPending: "Review waiting for approval",
    reviewPublished: "The guest's review is published",
    reviewRefused: "The guest's review was rejected",
    reviewNotSubmitted: "The guest hasn't reviewed yet",
    inviteExpires: (date: string) => `Link expires on ${date}`,
  },

  /* ------------------------------------------------------------ guest review */
  review: {
    title: "Review your stay",
    subtitle: (listing: string) => `Tell us how ${listing} was`,
    stayLabel: "Your stay",
    nameLabel: "Your name, as it will appear",
    ratingLabel: "Your rating",
    bodyLabel: "How was it?",
    bodyPlaceholder: "How were the cleanliness, the service and the location?",
    submit: "Send review",
    moderationNote:
      "Reviews are checked by the operator before they appear on the rest house page.",
    thanksTitle: "Thank you",
    thanksBody: "We have your review — it will appear once it has been checked.",
    invalidTitle: "Link not valid",
    invalidBody: "This link is not correct, or no longer exists.",
    expiredTitle: "Link expired",
    expiredBody:
      "The window for reviewing this stay has closed. Contact the owner if you'd still like to.",
    usedTitle: "Link already used",
    usedBody: "A review has already been submitted through this link.",
    backHome: "Back to the home page",
  },

  /* -------------------------------------------------------------- holidays */
  holidays: {
    title: "Global calendar",
    intro:
      "Mark public holidays and big occasions once and they apply to every rest house, charged at the occasion rate set in each listing's settings.",
    tapHint:
      "Type the occasion's name, then tap its days on the calendar. Tapping a marked day removes it from every rest house.",
    publicHoliday: "Public holiday",
    upcoming: "Upcoming holidays",
    none: "No public holidays marked yet.",
    appliedTo: (n: string, total: string) => `Applied to ${n} of ${total} rest houses`,
    remove: "Remove this holiday from every rest house",
    added: (n: string) => `Holiday added to ${n} rest houses`,
    removed: "Holiday removed from every rest house",
    noRateTitle: (n: string) => `${n} rest houses have no occasion rate`,
    noRateBody:
      "These listings have no occasion rate set, so they keep their normal price on holidays. Add one in the listing's settings.",
    ownerNote:
      "Owners keep the final say: they can unmark any day on their own calendar or add occasions of their own, and editing here never overrides that. New rest houses pick up upcoming holidays automatically.",
  },

  /* ----------------------------------------------------------------- audit */
  audit: {
    BOOKING_STAGE_ADVANCED: "Booking step completed",
    BOOKING_STAGE_REVERTED: "Booking step undone",
    BOOKING_COMMISSION_CONFIRMED: "Commission confirmed",
    BOOKING_RECORDED: "Outside booking recorded",
    REVIEW_INVITED: "Review link issued",
    REVIEW_APPROVED: "Review approved",
    REVIEW_REJECTED: "Review rejected",
    CALENDAR_FEED_ADDED: "External calendar linked",
    CALENDAR_FEED_REMOVED: "External calendar removed",
    CALENDAR_EXPORT_ENABLED: "Calendar export link enabled",
    CALENDAR_EXPORT_DISABLED: "Calendar export link disabled",
    DAYS_BLOCKED: "Calendar days blocked",
    DAYS_UNBLOCKED: "Calendar days unblocked",
    SPECIAL_DAYS_MARKED: "Occasion days marked",
    SPECIAL_DAYS_UNMARKED: "Occasion days unmarked",
    SPECIAL_DAY_UPDATED: "Occasion day edited",
    PAYMENT_INITIATED: "Payment started",
    PAYMENT_SETTLED: "Payment received",
    PAYMENT_FAILED: "Payment failed",
    PAYMENT_REFUNDED: "Payment refunded",
    PAYMENT_LINK_ISSUED: "Payment link issued",
    PAYMENT_LINK_REVOKED: "Payment link revoked",
    PUBLIC_HOLIDAY_ADDED: "Public holiday added",
    PUBLIC_HOLIDAY_REMOVED: "Public holiday removed",
    PAYMENT_NEEDS_REVIEW: "Payment needs review",
    OWNER_APPROVED: "Owner approved",
    OWNER_REJECTED: "Owner request rejected",
    OWNER_SUSPENDED: "Owner suspended",
    OWNER_ACTIVATED: "Owner activated",
    OWNER_UPDATED: "Owner details edited",
    OWNER_PASSWORD_RESET: "Owner password changed",
    ADMIN_ACCOUNT_UPDATED: "Admin account details edited",
    ADMIN_PASSWORD_CHANGED: "Admin password changed",
    OWNER_REGISTERED: "New owner registered",
    MEMBERSHIP_UPDATED: "Membership expiry changed",
    LISTING_VISIBILITY_CHANGED: "Listing visibility changed",
    LISTING_CREATED: "Listing created",
    LISTING_UPDATED: "Listing updated",
    LISTING_DELETED: "Listing deleted",
  },

  /* ---------------------------------------------------------------- footer */
  footer: {
    explore: "Explore",
    help: "Help",
    contact: "Contact us",
    allListings: "All rest houses",
    poolListings: "With a pool",
    weddingVenues: "Wedding venues",
    winterCamps: "Winter camps",
    rights: (year, site) => `© ${year} ${site} — All rights reserved`,
    tradeLicense: "Trade licence no.",
    listYourPropertyCta: "Own a rest house? List it with us",
  },

  /* -------------------------------------------------------------- whatsapp */
  whatsapp: {
    greeting: "Hello 👋",
    bookingIntro: (listing) => `I'd like to book *${listing}*`,
    reference: (ref) => `📋 Reference: ${ref}`,
    checkIn: (date) => `📅 Check-in: ${date}`,
    checkOut: (date) => `📅 Check-out: ${date}`,
    nights: (n) => `🌙 Nights: ${n}`,
    dayUseDate: (date: string) => `📅 Booking date: ${date}`,
    dayUseNoOvernight: "☀️ Day booking — no overnight stay",
    dayUseLeaveBy: (time: string) => `🕘 Leave by: ${time}`,
    guests: (n) => `👥 Guests: ${n}`,
    total: (amount) => `💰 Estimated total: ${amount} AED`,
    deposit: (pct, amount) => `💵 Deposit (${pct}%): ${amount} AED`,
    securityDeposit: (amount) => `🛡️ Security deposit (refundable): ${amount} AED`,
    name: (name) => `👤 Name: ${name}`,
    phone: (phone) => `📱 Mobile: ${phone}`,
    notes: (notes) => `📝 Notes: ${notes}`,
    sentVia: "Sent via",
    enquiryIntro: "I'm looking for a suitable rest house.",
    enquiryDate: "Dates:",
    enquiryGuests: "Guests:",
    enquiryBudget: "Approximate budget:",
    ownerReplyGreeting: (name) => `Hello ${name} 👋`,
    ownerReplyIntro: (ref, listing, date) =>
      `About your request ${ref} for *${listing}* on ${date}:`,
    paymentLinkIntro: (ref, listing) => `Your payment link for request ${ref} at *${listing}*:`,
    reviewInviteIntro: (listing) => `Tell us how *${listing}* was`,
    signature: (site, host) => (host ? `${site}; ${host}` : site),
  },

  /* ------------------------------------------------------- content pages */
  pages: {
    aboutTitle: "About us",
    aboutStatListings: "published rest houses",
    aboutStatBookings: "confirmed bookings",
    aboutStatEmirates: "emirates covered",
    aboutWhyTitle: "Why we started",
    aboutWhyBody: (site) =>
      `Booking a rest house in the UAE used to mean dozens of phone calls, old photos that looked nothing like the place, and prices that changed on arrival. We built ${site} to fix that: our team has visited every rest house listed here, photographed it as it is, and published its price and policy plainly before you have to ask.`,
    aboutVerifyTitle: "How we verify",
    aboutVerifyBody:
      "Before publishing a rest house we visit it in person, check its real size and capacity, and photograph each listed amenity one by one. A rest house carrying the “Verified” badge has been through that step. Any gap between the description and reality gets reported to us, and we step in directly.",
    aboutEarnTitle: "How we earn",
    aboutEarnBody: (pct) =>
      `We take no payment through the site. You send your request, it reaches the owner on WhatsApp with every detail ready, and you agree and pay between yourselves. We earn a ${pct}% service fee that is already included in the price you see — no hidden charges added later.`,
    aboutEarnBodyNoFee:
      "We take no payment through the site. You send your request, it reaches the owner on WhatsApp with every detail ready, and you agree and pay between yourselves. And we add no service fee to the price — what you see on a rest house's page is what you settle with its owner.",
    aboutContactWhatsapp: "Message us on WhatsApp",

    faqTitle: "Frequently asked questions",
    faqSubtitle: "If your question isn't answered here, message us on WhatsApp and we'll reply directly.",
    faqDescription:
      "Answers on payment, cancellation, deposits, capacity, availability, and getting to desert rest houses in the UAE.",
    faqAskWhatsapp: "Ask us on WhatsApp",
    faqQ1: "Do I pay through the site?",
    faqA1:
      "No. The site records your request and delivers it to the owner on WhatsApp; payment happens directly between you. We never ask for a card or a bank transfer at any stage.",
    faqQ2: "How much is the deposit, and when is it paid?",
    faqA2: (pct) =>
      `The deposit is set by each rest house's owner and shown on its page (${pct}% by default). It falls due only once the owner confirms availability — never before. The method is the owner's to decide when you speak.`,
    faqQ3: "Can I cancel?",
    faqA3: (hours) =>
      `Cancellation is free up to ${hours} hours before check-in. After that, the owner's policy — stated on the rest house's page — applies.`,
    faqQ4: "Are the prices shown final?",
    faqA4: (pct) =>
      `The total on a rest house's page covers the nightly rates plus the service fee (${pct}%). Nothing further is added afterwards. Friday and Saturday rates can differ, and the calendar shows them.`,
    faqA4NoFee:
      "Yes. The total on a rest house's page is the nightly rate its owner set — no service fee, and nothing added afterwards. Friday and Saturday rates can differ, and the calendar shows them. If the owner asks for a refundable security deposit, it is shown on the page before you send anything.",
    faqQ5: "Is the calendar accurate?",
    faqA5:
      "Yes — days booked or blocked by the owner appear struck through and can't be selected, and we re-check availability at the moment you send your request.",
    faqQ6: "What if my party is larger than the capacity?",
    faqA6:
      "The system won't accept a request above the stated capacity. If you're close to the limit, message us on WhatsApp and we'll find you somewhere larger.",
    faqQ7: "When do I get the exact location?",
    faqA7:
      "The map on a rest house's page shows the general area. The exact location and gate code are sent by the owner once your booking is confirmed.",
    faqQ8: "I own a rest house — how do I add it?",
    faqA8:
      "Register through the “List your rest house” page. Once our team has reviewed and approved your account, you'll get a dashboard for managing prices, the calendar and requests from your phone.",

    howTitle: "How to book",
    howSubtitle: "Four steps from search to confirmation — no account, no online payment.",
    howDescription:
      "Four steps to book a rest house: search, pick your dates on the calendar, send the request, then confirm with the owner on WhatsApp.",
    howJsonLdName: "How to book a rest house",
    howStep1Title: "Search and filter",
    howStep1Body:
      "Set your destination, dates and guest count, then narrow the results by price, capacity and amenities until you find the right fit.",
    howStep2Title: "Pick your dates on the calendar",
    howStep2Body:
      "Booked days appear struck through and can't be selected. Choose check-in then check-out, and the total is worked out instantly.",
    howStep3Title: "Send the request",
    howStep3Body:
      "Fill in your name, mobile number and any notes. The request is recorded and given a reference, then WhatsApp opens with a message containing every detail.",
    howStep4Title: "Confirm with the owner",
    howStep4Body:
      "The owner contacts you to confirm availability and the deposit stated on the rest house's page. Nothing is charged through the site — you pay the owner directly.",
    howCancelTitle: "Cancellation",
    howCancelBody: (hours) =>
      `Cancellation is free up to ${hours} hours before check-in. After that the deposit falls under the owner's policy, as stated on the rest house's page.`,
    howStartSearch: "Start searching",

    polS1H: "1. What this service is",
    polS1B: (site) =>
      `${site} is an intermediary platform listing rest houses and chalets owned by independent parties. The stay itself is a contract between you and the rest house's owner. Our role is to verify the listings, present availability and pricing accurately, and deliver your request to the owner.`,
    polS2H: "2. Requests and confirmation",
    polS2Lead: "Sending a request through the site is",
    polS2Strong: "not a confirmed booking",
    polS2Tail:
      ". It becomes confirmed only once the owner accepts it and the calendar closes on your dates. Until that moment, the dates may still be taken by another guest.",
    polS3H: "3. Prices",
    polS3L1: (pct) => `Prices are in UAE dirhams and include a ${pct}% service fee.`,
    polS3L1NoFee: "Prices are in UAE dirhams, with no service fee added.",
    polS3L2:
      "Friday and Saturday rates may be higher, and are shown clearly on the calendar before you send anything.",
    polS3L3: "No further charges are added after the total is shown.",
    polS4H: "4. Deposit",
    polS4B: (pct) =>
      `Each owner sets the deposit percentage for their own rest house, and it is shown on that rest house's page before you send a request (the platform default is ${pct}%). The deposit falls due once the owner confirms, not when the request is sent. Nothing is collected through the site; the payment method is the owner's to decide when you speak.`,
    polS5H: "5. Cancellation",
    polS5L1a: "Cancellation is free up to",
    polS5L1b: (hours) => `${hours} hours`,
    polS5L1c: "before check-in, and the deposit is refunded in full.",
    polS5L2: "Cancelling after that falls under the owner's policy, as stated on the rest house's page.",
    polS5L3: "Not turning up without notice is treated as a late cancellation.",
    polS5L4:
      "If the owner cancels a confirmed booking, the deposit is refunded in full and we help you find an alternative.",
    polS6H: "6. Check-in and check-out",
    polS6B: (inT, outT) =>
      `Check-in from ${inT} and check-out by ${outT}, unless otherwise agreed with the owner.`,
    polS7H: "7. House rules",
    polS7L1: "The number of guests must not exceed the stated capacity.",
    polS7L2: "Respect the quiet of the area and local rest hours.",
    polS7L3: "Damage to the property is the guest's responsibility.",
    polS7L4: "Any use contrary to the laws of the United Arab Emirates is prohibited.",
    polS8H: "8. Complaints",
    polS8Lead: "If what you find differs from what was listed, message us on WhatsApp at",
    polS8Tail: "with your booking reference within 24 hours of arrival, and we'll step in directly.",
    policiesTitle: "Terms & booking policy",
    policiesSubtitle: "What the platform commits to, and what the owner and guest commit to — plainly.",
    policiesDescription:
      "Booking, cancellation, deposit and service-fee policy for the rest house booking platform.",

    privCollectH: "What we collect",
    privCollectLead: "When you send a booking request we store only:",
    privCollectL1: "Your name and mobile number (and email address, if you enter one).",
    privCollectL2: "Your stay dates, guest count and the rest house requested.",
    privCollectL3: "Any notes you write yourself.",
    privNoCards:
      "We never ask for or store bank card details, because payment does not pass through the site at all.",
    privWhyH: "Why we collect it",
    privWhyB:
      "For one purpose: delivering your request to the rest house's owner and letting them reply to you. Your details are shared with that owner only — with no other party, and never sold to anyone.",
    privOwnerH: "Owner accounts",
    privOwnerB:
      "If you register as a rest house owner, we store your account and business details (name, email, phone, WhatsApp, and ID number if you provide one) to review your request and manage your membership. Only the WhatsApp number is shown to your customers; the rest stays with administration.",
    privFavH: "Favourites",
    privFavLead: "Your favourites list is kept in your browser's storage (",
    privFavTail: ") on your own device and is never sent to the server. Clearing your browser data erases it.",
    privMapsH: "Maps and images",
    privMapsLead: "We use",
    privMapsTail:
      "maps to show rest house locations on their pages. Loading a map means the provider sees your IP address, under their own privacy policy.",
    // ---- advertising measurement
    //
    // Rendered only when a platform is actually connected: a policy that admits
    // to tracking which never happens is as inaccurate as one that hides
    // tracking which does.
    privTrackH: "Measurement and advertising tools",
    privTrackLead:
      "We use third-party measurement tools to understand where visitors come from and which pages interest them. The platforms currently connected to this site:",
    privTrackBody:
      "These tools set cookies in your browser and can see your IP address and which pages you open on this site, under each of their own privacy policies. We do not send them your name, your phone number or the text of your notes, and they do not run inside the dashboard.",
    privTrackOptOut:
      "You can switch them off in your browser's privacy settings or with any tracker-blocking extension; it will not affect your ability to browse the site or send a booking request.",
    privRetainH: "How long we keep it",
    privRetainB:
      "We keep booking requests for as long as they are needed to manage the booking and refer back to it in any dispute. You can ask us to delete your request at any time.",
    privRightsH: "Your rights",
    privRightsLead:
      "You can ask to access, correct or delete your data. Message us at",
    privRightsTail: "with your booking reference.",
    privacyTitle: "Privacy policy",
    privacySubtitle: "What we collect, why, and who we share it with.",
    privacyDescription:
      "The data we collect when you send a booking request, and how it is used and stored.",
  },

  /* ------------------------------------------------------------- not found */
  notFound: {
    title: "Page not found",
    body: "The link you followed may be out of date, or the rest house has been removed from the site.",
    home: "Back to home",
    browse: "Browse rest houses",
  },

  error: {
    title: "This page could not be shown",
    body: "Something went wrong while loading it. Try again — and if it keeps happening, browse the other rest houses and we will look into it.",
    retry: "Try again",
    updating: "Refreshing the page…",
    reference: "Error reference",
    dashboardBody:
      "That request did not go through. Try again — nothing was saved half-finished. If it keeps happening, send us the error reference below.",
  },
};
