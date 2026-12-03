// FORM / StrideForge — Prompt 07 Pure Fitness Business, Marketplace, Billing Classification,
// Booking/Holds, Ledger/Payouts, Gym Operations, Creator Studio, Community Social Graph,
// Private Groups, Canonical Challenges, Route Privacy Stripping, Verified Reviews,
// Moderation, and Grounded Business/Community AI Assistants.

import { ACADEMY_TEST_ACCOUNTS, type AcademyActor } from "./academy-engine";
import { stripPrivacyZonesFromTrack } from "./activity-portability";
import { haversineMetersWgs84 } from "./activity-engine";
import { HUMAN_COACHES, resolveCoachMotionAsset } from "./human-coaches";
import type { PrivacyZoneCircle } from "./sports-intelligence";
import type { GpsTrackPoint, RunSession, WorkoutSession } from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Shared Business & Organization Roles / RBAC (Sections: Orgs & Moderation)
// ---------------------------------------------------------------------------

export type BusinessOrgRole =
  | "owner"
  | "manager"
  | "trainer"
  | "front_desk"
  | "finance"
  | "moderator"
  | "member";

export interface BusinessStaffAssignment {
  id: string;
  orgId: string;
  userId: string;
  displayName: string;
  role: BusinessOrgRole;
  active: boolean;
  assignedAt: string;
  removedAt?: string;
}

export interface BusinessOrganization {
  id: string;
  name: string;
  kind: "independent_trainer" | "creator_studio" | "gym_studio";
  locations: {
    id: string;
    name: string;
    city: string;
    timeZone: string;
    openingHours: string;
    lat?: number;
    lng?: number;
    rooms: { id: string; name: string; capacity: number; equipment: string[] }[];
  }[];
  staff: BusinessStaffAssignment[];
  payoutProviderStatus: {
    provider: "stripe_connect_sandbox" | "google_play_merchant" | "unconfigured";
    accountStatus: "not_connected" | "onboarding_incomplete" | "test_sandbox_ready" | "live_active";
    outstandingRequirements: string[];
    platformFeeBps: number; // e.g., 1000 = 10.00%
    taxHandlingNote: string;
  };
}

export type BusinessPermissionAction =
  | "view_private_coaching_notes"
  | "manage_payouts_and_ledger"
  | "manage_class_checkin"
  | "manage_org_schedule_and_staff"
  | "moderate_community_reports"
  | "view_client_health_records";

export function authorizeBusinessAction(opts: {
  userId: string;
  org: BusinessOrganization;
  action: BusinessPermissionAction;
  isAssignedTrainerForClient?: boolean;
}): { ok: true } | { ok: false; code: string; reason: string } {
  const assignment = opts.org.staff.find((s) => s.userId === opts.userId);
  if (!assignment) {
    return {
      ok: false,
      code: "FORBIDDEN_NOT_ORG_STAFF",
      reason: "Caller is not a staff member of this organization.",
    };
  }
  if (!assignment.active) {
    return {
      ok: false,
      code: "FORBIDDEN_STAFF_REMOVED",
      reason: "Removed staff member's business access has been revoked (historical records remain preserved).",
    };
  }

  switch (opts.action) {
    case "manage_payouts_and_ledger":
      if (assignment.role === "owner" || assignment.role === "finance") return { ok: true };
      return {
        ok: false,
        code: "FORBIDDEN_FINANCE_SCOPE",
        reason: `Role "${assignment.role}" cannot view or control organization payouts and financial ledgers.`,
      };
    case "view_private_coaching_notes":
    case "view_client_health_records":
      if (assignment.role === "front_desk" || assignment.role === "finance" || assignment.role === "moderator") {
        return {
          ok: false,
          code: "FORBIDDEN_CLIENT_HEALTH_SCOPE",
          reason: `Role "${assignment.role}" is strictly excluded from private coaching notes and client health records.`,
        };
      }
      if (assignment.role === "trainer" && !opts.isAssignedTrainerForClient) {
        return {
          ok: false,
          code: "FORBIDDEN_UNASSIGNED_CLIENT",
          reason: "Trainers may only access coaching notes for their currently assigned clients.",
        };
      }
      return { ok: true };
    case "manage_class_checkin":
      if (["owner", "manager", "trainer", "front_desk"].includes(assignment.role)) return { ok: true };
      return {
        ok: false,
        code: "FORBIDDEN_CHECKIN_SCOPE",
        reason: `Role "${assignment.role}" cannot operate front-desk class check-ins.`,
      };
    case "manage_org_schedule_and_staff":
      if (assignment.role === "owner" || assignment.role === "manager") return { ok: true };
      return {
        ok: false,
        code: "FORBIDDEN_MANAGEMENT_SCOPE",
        reason: `Role "${assignment.role}" cannot alter organization staff or schedules.`,
      };
    case "moderate_community_reports":
      if (assignment.role === "owner" || assignment.role === "moderator") return { ok: true };
      return {
        ok: false,
        code: "FORBIDDEN_MODERATION_SCOPE",
        reason: `Role "${assignment.role}" is not assigned community moderation authority.`,
      };
  }
}

// ---------------------------------------------------------------------------
// 2. Professional Profiles, Verification Badges & Evidence Separation
// ---------------------------------------------------------------------------

export type ProfilePublishState = "draft" | "published" | "suspended" | "archived";

export interface VerificationBadge {
  id: string;
  kind:
    | "account_identity_verified"
    | "reviewed_qualification"
    | "form_academy_completion"
    | "verified_customer_reviews";
  label: string;
  evidenceSource: string;
  verifiedAt: string;
  expiresAt?: string;
  status: "active" | "expired" | "revoked";
  isExternalAccreditation: boolean;
}

export interface ProfessionalProfile {
  id: string;
  userId: string;
  orgId: string;
  accountKind: "trainer" | "creator" | "gym";
  status: ProfilePublishState;
  isSampleListing: boolean;
  isSponsored?: boolean;
  publicInfo: {
    displayName: string;
    headline: string;
    bio: string;
    specialties: string[];
    formats: ("in_person" | "live_remote" | "async_program" | "group_class")[];
    languages: string[];
    serviceCity: string;
    timeZone: string;
    lat?: number;
    lng?: number;
    availabilitySummary: string;
    qualificationsText: string[];
    portfolioHighlights: string[];
    badges: VerificationBadge[];
  };
  /** Strictly kept out of public discovery projections */
  privateCompliance: {
    legalEntityName: string;
    payoutAccountId: string;
    verificationTicketId: string;
    taxCountry: string;
  };
  updatedAt: string;
}

/** Projects ONLY public profile fields; strips private legal/payout/verification info and expired/revoked badges. */
export function projectPublicProfessionalProfile(profile: ProfessionalProfile) {
  const nowMs = Date.now();
  const activeBadges = profile.publicInfo.badges.filter((b) => {
    if (b.status !== "active") return false;
    if (b.expiresAt && Date.parse(b.expiresAt) < nowMs) return false;
    return true;
  });
  return {
    id: profile.id,
    userId: profile.userId,
    orgId: profile.orgId,
    accountKind: profile.accountKind,
    status: profile.status,
    isSampleListing: profile.isSampleListing,
    isSponsored: Boolean(profile.isSponsored),
    ...profile.publicInfo,
    badges: activeBadges,
  };
}

// ---------------------------------------------------------------------------
// 3. Billing Classification Matrix & Versioned Storefront Offers
// ---------------------------------------------------------------------------

export type OfferCategory =
  | "digital_workout_program"
  | "video_collection"
  | "digital_coach_addon"
  | "in_person_session"
  | "gym_membership"
  | "live_1on1_no_replay"
  | "recorded_coaching_session"
  | "mixed_membership"
  | "session_package"
  | "group_class";

export type BillingRoute =
  | "google_play_billing_required"
  | "external_payment_allowed_physical"
  | "external_payment_eligible_live_1on1"
  | "requires_play_billing_or_split_offer";

export interface BillingDecisionRecord {
  offerCategory: OfferCategory;
  distributionChannel: "android_google_play" | "web_pwa";
  supportedRegions: string;
  billingRoute: BillingRoute;
  policyRationale: string;
  verifiedReferenceUrl: string;
}

/**
 * Classifies every paid offer according to Google Play Payments Policy:
 * - In-app digital content/programs/videos/digital-coach add-ons => Google Play Billing required on Android.
 * - Physical goods/services (in-person PT, gym access, in-person classes) => External payment allowed.
 * - Live 1:1 real-time remote coaching NOT available for replay afterward => Eligible for Play 1:1 live-service exception.
 * - Recorded coaching sessions or mixed digital+physical bundles => Require Play Billing or split offers.
 */
export function classifyOfferBillingRoute(
  category: OfferCategory,
  channel: "android_google_play" | "web_pwa" = "android_google_play",
): BillingDecisionRecord {
  const ref = "https://support.google.com/googleplay/android-developer/answer/9858738";
  if (category === "digital_workout_program" || category === "video_collection" || category === "digital_coach_addon") {
    return {
      offerCategory: category,
      distributionChannel: channel,
      supportedRegions: "Global (Google Play supported countries)",
      billingRoute: "google_play_billing_required",
      policyRationale:
        "In-app digital fitness content, workout programs, video collections, and digital-coach add-ons must use Google Play Billing when distributed on Android via Google Play.",
      verifiedReferenceUrl: ref,
    };
  }
  if (category === "in_person_session" || category === "gym_membership" || category === "group_class" || category === "session_package") {
    return {
      offerCategory: category,
      distributionChannel: channel,
      supportedRegions: "Local service regions",
      billingRoute: "external_payment_allowed_physical",
      policyRationale:
        "Physical in-person training, gym facility memberships, and in-person class packs are consumed offline/physically and are eligible for external payment processors.",
      verifiedReferenceUrl: ref,
    };
  }
  if (category === "live_1on1_no_replay") {
    return {
      offerCategory: category,
      distributionChannel: channel,
      supportedRegions: "Global (excluding jurisdictions requiring local rules)",
      billingRoute: "external_payment_eligible_live_1on1",
      policyRationale:
        "Real-time 1-on-1 live coaching between two individuals without replayable recording qualifies for Google Play's live 1:1 service exception; enabling replay reclassifies it as digital content.",
      verifiedReferenceUrl: ref,
    };
  }
  return {
    offerCategory: category,
    distributionChannel: channel,
    supportedRegions: "Requires regional compliance check",
    billingRoute: "requires_play_billing_or_split_offer",
    policyRationale:
      "Recorded coaching sessions with replay access or mixed physical+digital bundles require Google Play Billing for the digital portion or splitting into separate compliant offers.",
    verifiedReferenceUrl: ref,
  };
}

export interface StorefrontOffer {
  id: string;
  version: number;
  orgId: string;
  sellerUserId: string;
  sellerName: string;
  category: OfferCategory;
  status: "draft" | "published" | "archived";
  title: string;
  description: string;
  deliveryMethod: "in_person" | "live_remote_no_replay" | "digital_program" | "video_collection" | "facility_access";
  priceCents: number; // Integer minor units for currency-safe server math
  currency: "USD" | "EUR" | "GBP";
  durationMin?: number;
  includedBenefits: string[];
  cancellationPolicy: string;
  refundTerms: string;
  accessPeriodLabel: string;
  // Package / recurring specific fields
  packageCredits?: number;
  packageExpiresDays?: number;
  renewalInterval?: "monthly" | "quarterly" | "annual";
  // Fulfillment linkages
  linkedProgramId?: string;
  linkedMediaAssetIds?: string[];
  responsibleTrainerId?: string;
  hasConfiguredAvailability: boolean;
  withdrawalNotice: string;
  billingDecision: BillingDecisionRecord;
  isSampleOffer: boolean;
  updatedAt: string;
}

export function validateOfferForPublication(offer: StorefrontOffer): { ok: true } | { ok: false; reasons: string[] } {
  const reasons: string[] = [];
  if (!offer.title.trim() || !offer.description.trim()) reasons.push("Title and description are required.");
  if (offer.priceCents < 0) reasons.push("Price cannot be negative.");
  if (!offer.cancellationPolicy.trim() || !offer.refundTerms.trim()) {
    reasons.push("Cancellation conditions and refund terms must be disclosed before publishing.");
  }
  if (offer.category === "digital_workout_program" && !offer.linkedProgramId) {
    reasons.push("Digital workout programs must link to a real training program before publication.");
  }
  if (offer.category === "video_collection" && (!offer.linkedMediaAssetIds || offer.linkedMediaAssetIds.length === 0)) {
    reasons.push("Video collections must link to at least one processed media asset.");
  }
  if (
    (offer.category === "in_person_session" ||
      offer.category === "live_1on1_no_replay" ||
      offer.category === "group_class") &&
    (!offer.responsibleTrainerId || !offer.hasConfiguredAvailability)
  ) {
    reasons.push("Live/in-person services require a responsible trainer and configured availability.");
  }
  if (offer.category === "session_package" && (!offer.packageCredits || !offer.packageExpiresDays)) {
    reasons.push("Session packages must specify credit count and expiration window.");
  }
  if (offer.category === "gym_membership" && !offer.renewalInterval) {
    reasons.push("Recurring memberships must specify renewal interval and renewal amount before purchase.");
  }
  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}

export function formatMinorCurrency(cents: number, currency: "USD" | "EUR" | "GBP"): string {
  const symbol = currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$";
  return `${symbol}${(cents / 100).toFixed(2)} ${currency}`;
}

// ---------------------------------------------------------------------------
// 4. Discovery, Local Places Separation & Distance Guard
// ---------------------------------------------------------------------------

export interface ExternalLocalPlace {
  placeId: string;
  name: string;
  category: "gym" | "studio" | "park" | "track";
  city: string;
  addressLabel: string;
  lat: number;
  lng: number;
  listingKind: "external_google_place";
  isVerifiedFormSeller: false;
  attributionNote: string;
}

export function calculateDistanceKmIfAvailable(
  origin?: { lat: number; lng: number } | null,
  target?: { lat?: number; lng?: number } | null,
): number | null {
  if (
    !origin ||
    !target ||
    typeof target.lat !== "number" ||
    typeof target.lng !== "number" ||
    !Number.isFinite(origin.lat) ||
    !Number.isFinite(origin.lng)
  ) {
    return null;
  }
  const m = haversineMetersWgs84(origin, { lat: target.lat, lng: target.lng });
  return Math.round((m / 1000) * 10) / 10;
}

// ---------------------------------------------------------------------------
// 5. Booking Slots, Checkout Holds, Concurrency, Packages & QR Check-In
// ---------------------------------------------------------------------------

export interface SchedulableSlot {
  id: string;
  orgId: string;
  offerId: string;
  kind: "consultation" | "individual" | "recurring" | "group_class";
  title: string;
  trainerId: string;
  trainerName: string;
  locationName: string;
  roomId?: string;
  roomName?: string;
  startIso: string;
  durationMin: number;
  prepBufferMin: number;
  timeZone: string;
  dstPolicyNote: string;
  capacity: number;
  bookedUserIds: string[];
  waitlistUserIds: string[];
  checkedInUserIds: string[];
  noShowUserIds: string[];
  usedCheckInNonces: string[];
  liveSessionId?: string; // Links directly to Prompt 06 LiveCoachingSession
}

export interface CheckoutHold {
  id: string;
  slotId?: string;
  offerId: string;
  offerVersion: number;
  buyerUserId: string;
  priceCentsSnapshot: number;
  currency: "USD" | "EUR" | "GBP";
  createdAtMs: number;
  expiresAtMs: number;
  status: "active" | "converted" | "expired" | "released";
}

export interface SessionPackageEntitlement {
  id: string;
  orderId: string;
  ownerUserId: string;
  orgId: string;
  offerId: string;
  totalCredits: number;
  remainingCredits: number;
  redeemedKeys: string[]; // Idempotency guard ensuring exact-once credit consumption
  expiresAtIso: string;
  status: "active" | "exhausted" | "expired" | "refunded";
}

export interface BookingRecord {
  id: string;
  slotId: string;
  offerId: string;
  offerVersion: number;
  buyerUserId: string;
  orderId?: string;
  packageEntitlementId?: string;
  redemptionKey?: string;
  status: "confirmed" | "cancelled_with_credit" | "cancelled_forfeited" | "attended" | "no_show" | "needs_replacement_or_refund";
  liveSessionId?: string;
  createdAt: string;
  updatedAt: string;
}

export function getActiveHoldCountForSlot(holds: readonly CheckoutHold[], slotId: string, nowMs: number): number {
  return holds.filter((h) => h.slotId === slotId && h.status === "active" && h.expiresAtMs > nowMs).length;
}

export function remainingSlotCapacity(slot: SchedulableSlot, holds: readonly CheckoutHold[], nowMs: number): number {
  return Math.max(0, slot.capacity - slot.bookedUserIds.length - getActiveHoldCountForSlot(holds, slot.id, nowMs));
}

export function consumePackageCreditOnce(
  pkg: SessionPackageEntitlement,
  redemptionKey: string,
  nowMs = Date.now(),
): { ok: true; updated: SessionPackageEntitlement; alreadyConsumed: boolean } | { ok: false; code: string; reason: string } {
  if (pkg.redeemedKeys.includes(redemptionKey)) {
    return { ok: true, updated: pkg, alreadyConsumed: true };
  }
  if (pkg.status !== "active") {
    return { ok: false, code: "PACKAGE_INACTIVE", reason: `Package is "${pkg.status}" and cannot be redeemed.` };
  }
  if (Date.parse(pkg.expiresAtIso) < nowMs) {
    return { ok: false, code: "PACKAGE_EXPIRED", reason: "Session package credits have expired." };
  }
  if (pkg.remainingCredits <= 0) {
    return { ok: false, code: "NO_CREDITS_REMAINING", reason: "No remaining credits in this package." };
  }
  const remaining = pkg.remainingCredits - 1;
  return {
    ok: true,
    alreadyConsumed: false,
    updated: {
      ...pkg,
      remainingCredits: remaining,
      redeemedKeys: [...pkg.redeemedKeys, redemptionKey],
      status: remaining === 0 ? "exhausted" : "active",
    },
  };
}

// ---------------------------------------------------------------------------
// 6. Orders, Payments, Subscriptions, Entitlements, Ledger & Payouts
// ---------------------------------------------------------------------------

export interface OrderRecord {
  id: string;
  buyerUserId: string;
  orgId: string;
  offerId: string;
  offerVersion: number;
  acceptedTitleSnapshot: string;
  acceptedTermsSnapshot: string;
  acceptedPriceCents: number;
  currency: "USD" | "EUR" | "GBP";
  billingRoute: BillingRoute;
  environment: "test_sandbox" | "production";
  status: "pending" | "paid" | "failed" | "partially_refunded" | "refunded" | "disputed";
  refundedCents: number;
  holdId?: string;
  slotId?: string;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  providerEventId: string; // Idempotency key for duplicate/out-of-order webhooks
  provider: "google_play_test" | "stripe_test_sandbox";
  amountCents: number;
  currency: "USD" | "EUR" | "GBP";
  status: "pending" | "succeeded" | "failed" | "refunded" | "disputed";
  transactionRef: string;
  recordedAt: string;
}

export interface SubscriptionRecord {
  id: string;
  orderId: string;
  ownerUserId: string;
  orgId: string;
  offerId: string;
  renewalAmountCents: number;
  currency: "USD" | "EUR" | "GBP";
  interval: "monthly" | "quarterly" | "annual";
  status: "active" | "cancel_at_period_end" | "expired" | "refunded_revoked";
  currentPeriodStartIso: string;
  currentPeriodEndIso: string;
  cancelledAtIso?: string;
}

export interface EntitlementRecord {
  id: string;
  orderId: string;
  ownerUserId: string;
  orgId: string;
  offerId: string;
  grantKind: "digital_program" | "video_collection" | "facility_membership" | "booking_access";
  resourceIds: string[];
  active: boolean;
  effectiveFromIso: string;
  expiresAtIso?: string;
  revokedReason?: string;
}

export interface LedgerEntry {
  id: string;
  orgId: string;
  orderId?: string;
  payoutId?: string;
  providerEventId?: string;
  kind:
    | "customer_payment"
    | "platform_fee"
    | "seller_earning"
    | "refund_reversal"
    | "fee_adjustment"
    | "payout_debit"
    | "payout_failure_restore";
  amountCents: number; // Signed integer minor units (+ credit / - debit)
  currency: "USD" | "EUR" | "GBP";
  description: string;
  isSample: boolean;
  createdAt: string;
}

export interface PayoutRecord {
  id: string;
  orgId: string;
  amountCents: number;
  currency: "USD" | "EUR" | "GBP";
  status: "pending" | "processing" | "completed" | "failed";
  failureReason?: string;
  requestedAt: string;
  updatedAt: string;
  isSample: boolean;
}

/**
 * Reconciles business analytics strictly from non-sample ledger & booking records,
 * grouped per currency (never combining USD + EUR without an explicit conversion source).
 */
export function computeReconciledBusinessSummary(opts: {
  orgId: string;
  currency: "USD" | "EUR" | "GBP";
  ledger: readonly LedgerEntry[];
  payouts: readonly PayoutRecord[];
  bookings: readonly BookingRecord[];
  slots: readonly SchedulableSlot[];
  includeSampleData?: boolean;
}) {
  const entries = opts.ledger.filter(
    (e) => e.orgId === opts.orgId && e.currency === opts.currency && (opts.includeSampleData ? true : !e.isSample),
  );
  const orgPayouts = opts.payouts.filter(
    (p) => p.orgId === opts.orgId && p.currency === opts.currency && (opts.includeSampleData ? true : !p.isSample),
  );

  const grossCollectedCents = entries
    .filter((e) => e.kind === "customer_payment")
    .reduce((acc, e) => acc + e.amountCents, 0);
  const refundsCents = Math.abs(
    entries.filter((e) => e.kind === "refund_reversal").reduce((acc, e) => acc + e.amountCents, 0),
  );
  const platformFeesCents = Math.abs(
    entries
      .filter((e) => e.kind === "platform_fee" || e.kind === "fee_adjustment")
      .reduce((acc, e) => acc + e.amountCents, 0),
  );
  const netReceiptsCents = grossCollectedCents - refundsCents;
  const sellerEarningsCents = entries
    .filter((e) => e.kind === "seller_earning" || e.kind === "refund_reversal" || e.kind === "fee_adjustment")
    .reduce((acc, e) => acc + e.amountCents, 0);
  const completedPayoutsCents = orgPayouts
    .filter((p) => p.status === "completed")
    .reduce((acc, p) => acc + p.amountCents, 0);
  const pendingPayoutsCents = orgPayouts
    .filter((p) => p.status === "pending" || p.status === "processing")
    .reduce((acc, p) => acc + p.amountCents, 0);
  const failedPayoutsCount = orgPayouts.filter((p) => p.status === "failed").length;
  // Failed payouts NEVER erase underlying seller earnings
  const availableBalanceCents = Math.max(0, sellerEarningsCents - completedPayoutsCents - pendingPayoutsCents);

  const orgSlotIds = new Set(opts.slots.filter((s) => s.orgId === opts.orgId).map((s) => s.id));
  const orgBookings = opts.bookings.filter((b) => orgSlotIds.has(b.slotId));

  return {
    currency: opts.currency,
    grossCollectedCents,
    refundsCents,
    netReceiptsCents,
    platformFeesCents,
    sellerEarningsCents,
    completedPayoutsCents,
    pendingPayoutsCents,
    availableBalanceCents,
    failedPayoutsCount,
    bookingsConfirmed: orgBookings.filter((b) => b.status === "confirmed").length,
    bookingsAttended: orgBookings.filter((b) => b.status === "attended").length,
    bookingsCancelled: orgBookings.filter(
      (b) => b.status === "cancelled_with_credit" || b.status === "cancelled_forfeited",
    ).length,
    bookingsNoShow: orgBookings.filter((b) => b.status === "no_show").length,
    excludedSampleEntriesCount: opts.ledger.filter((e) => e.orgId === opts.orgId && e.isSample).length,
  };
}

// ---------------------------------------------------------------------------
// 7. CRM Lead Pipeline, Communication Governance & Creator Media Studio
// ---------------------------------------------------------------------------

export interface BusinessLeadRecord {
  id: string;
  orgId: string;
  prospectUserId?: string;
  displayName: string;
  stage: "inquiry" | "consultation_scheduled" | "proposal_sent" | "converted_client" | "archived";
  assignedStaffId: string;
  goalSummary: string;
  linkedRelationshipId?: string;
  communicationPrefs: {
    transactionalAllowed: boolean;
    promotionalOptIn: boolean;
  };
  messages: {
    id: string;
    channel: "transactional" | "promotional";
    templateId?: string;
    recipientLabel: string;
    body: string;
    deliveryState: "draft" | "queued" | "provider_accepted" | "failed";
    at: string;
  }[];
  createdAt: string;
}

export interface CreatorMediaAsset {
  id: string;
  orgId: string;
  creatorUserId: string;
  title: string;
  description: string;
  coverLabel: string;
  captionsText: string;
  linkedProgramId?: string;
  linkedExerciseId?: string;
  humanCoachId?: string;
  mediaState: "draft" | "uploading" | "processing" | "ready" | "published" | "failed";
  isFreePreview: boolean;
  requiresOfferId?: string;
  ownershipSource: "creator_original" | "licensed_coach_asset" | "client_recording";
  clientCommercialReuseConsent: boolean;
  trimSpec?: { startSec: number; endSec: number; renderedExportReady: boolean };
  errorNote?: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// 8. Community Social Graph, Route Privacy Stripping, Private Groups,
//    Events, Canonical Challenges, Verified Reviews & Moderation
// ---------------------------------------------------------------------------

export interface CommunityProfile {
  userId: string;
  handle: string;
  displayName: string;
  visibility: "public" | "private";
  bio: string;
  isDemoAccount: boolean;
  isDigitalCoach: false; // Digital coaches are NEVER community members
  termsAcceptedAt?: string;
  followerIds: string[];
  pendingFollowRequesterIds: string[];
  mutedUserIds: string[];
  blockedUserIds: string[];
}

export interface SharedRoutePayload {
  includedRoute: boolean;
  points: { lat: number; lng: number; alt?: number }[];
  removedByZonesCount: number;
  removedByStartEndTrimCount: number;
  redactedDistanceKm: number;
  exifMetadataStripped: boolean;
}

export interface SharedWorkoutSummaryPayload {
  sourceWorkoutId?: string;
  sourceActivityId?: string;
  title: string;
  durationMin?: number;
  distanceKm?: number;
  paceLabel?: string;
  route?: SharedRoutePayload;
  // Private notes, raw weights, biometrics, and home coordinates are NEVER included
}

/**
 * Builds a privacy-hardened shared representation of an activity or workout.
 * Physically strips excluded privacy-zone coordinates and start/end points from the returned JSON.
 */
export function buildSharedActivitySummary(opts: {
  run?: RunSession;
  workout?: WorkoutSession;
  privacyZones: readonly PrivacyZoneCircle[];
  startEndTrimMeters: number;
  shareFields: {
    duration: boolean;
    distance: boolean;
    pace: boolean;
    route: boolean;
  };
}): SharedWorkoutSummaryPayload {
  if (opts.run) {
    let routePayload: SharedRoutePayload | undefined;
    if (opts.shareFields.route && opts.run.route && opts.run.route.length > 0) {
      const stripped = stripPrivacyZonesFromTrack(opts.run.route as GpsTrackPoint[], {
        privacyZones: [...opts.privacyZones],
        startEndTrimMeters: Math.max(150, opts.startEndTrimMeters),
      });
      routePayload = {
        includedRoute: true,
        // Strip precise timestamps too; keep only safe redacted polyline points
        points: stripped.points.map((p) => ({ lat: p.lat, lng: p.lng, ...(p.alt !== undefined ? { alt: p.alt } : {}) })),
        removedByZonesCount: stripped.removedByZonesCount,
        removedByStartEndTrimCount: stripped.removedByStartEndTrimCount,
        redactedDistanceKm: stripped.redactedDistanceKm,
        exifMetadataStripped: true,
      };
    }
    const paceMinPerKm =
      opts.run.distanceKm > 0 ? Math.round((opts.run.durationMin / opts.run.distanceKm) * 10) / 10 : undefined;
    return {
      sourceActivityId: opts.run.id,
      title: `${(opts.run.sportType ?? opts.run.activityType ?? "run").replace(/_/g, " ")} summary`,
      durationMin: opts.shareFields.duration ? opts.run.durationMin : undefined,
      distanceKm: opts.shareFields.distance ? opts.run.distanceKm : undefined,
      paceLabel: opts.shareFields.pace && paceMinPerKm ? `${paceMinPerKm} min/km` : undefined,
      route: routePayload,
    };
  }

  return {
    sourceWorkoutId: opts.workout?.id,
    title: opts.workout?.title ?? "Workout completed",
    durationMin: opts.shareFields.duration ? opts.workout?.minutes : undefined,
  };
}

export interface CommunityPost {
  id: string;
  authorUserId: string;
  authorName: string;
  audience: "public" | "followers" | "private_group";
  groupId?: string;
  bodyText: string;
  sharedSummary?: SharedWorkoutSummaryPayload;
  reactionUserIds: string[];
  savedByUserIds: string[];
  comments: { id: string; authorUserId: string; authorName: string; body: string; at: string; removed?: boolean }[];
  removedByModeration?: boolean;
  isSeededDemo: boolean;
  createdAt: string;
  editedAt?: string;
}

export interface CommunityGroup {
  id: string;
  name: string;
  visibility: "public" | "private" | "invite_only";
  description: string;
  rules: string[];
  ownerUserId: string;
  moderatorUserIds: string[];
  memberUserIds: string[];
  pendingRequestUserIds: string[];
  invitedUserIds: string[];
  announcements: string[];
}

export interface CommunityEvent {
  id: string;
  organizerUserId: string;
  organizerName: string;
  groupId?: string;
  title: string;
  format: "meetup" | "running_club" | "workshop" | "live_coaching";
  capacity: number;
  startIso: string;
  timeZone: string;
  publicLocationLabel: string;
  privateMeetingAddress?: string; // NEVER shown in public discovery; only confirmed attendees
  cancellationPolicy: string;
  calendarSavedUserIds: string[];
  confirmedUserIds: string[];
  waitlistUserIds: string[];
  paidBookingIds: string[];
  joinedLiveUserIds: string[];
  linkedLiveSessionId?: string;
}

export interface CanonicalChallenge {
  id: string;
  ruleVersion: string;
  title: string;
  goalKind: "workout_consistency" | "eligible_distance_km" | "completed_sessions";
  targetValue: number;
  unit: string;
  windowStartIso: string;
  windowEndIso: string;
  timeZone: string;
  eligibleSources: ("device_gps" | "device_import" | "manual")[];
  tieBreakerRule: string;
  restDaysAllowedPerWeek: number;
  enrollments: {
    userId: string;
    acceptedRuleVersion: string;
    displayPublicly: boolean;
    pseudonym: string;
    creditedActivityIds: string[]; // Prevents duplicate scoring from re-sharing/re-syncing
    score: number;
    integrityFlag?: { status: "flagged_for_review" | "cleared" | "excluded"; reason: string; appealText?: string };
  }[];
}

/**
 * Scores a canonical workout/activity against a challenge exactly once per activityId.
 * Rejects simulated/demo data and ineligible sources automatically.
 */
export function recordChallengeContribution(opts: {
  challenge: CanonicalChallenge;
  userId: string;
  activityId: string;
  source: "device_gps" | "device_import" | "manual" | "simulated_demo";
  value: number;
}): { ok: true; challenge: CanonicalChallenge; deduplicated: boolean } | { ok: false; reason: string } {
  if (opts.source === "simulated_demo") {
    return {
      ok: false,
      reason: "Simulated or demonstration activity data is excluded from measured-performance challenges.",
    };
  }
  if (!opts.challenge.eligibleSources.includes(opts.source)) {
    return {
      ok: false,
      reason: `Source "${opts.source}" is not eligible under challenge rule v${opts.challenge.ruleVersion}.`,
    };
  }
  const enrollment = opts.challenge.enrollments.find((e) => e.userId === opts.userId);
  if (!enrollment) {
    return { ok: false, reason: "Enroll in the challenge and accept its published rules first." };
  }
  if (enrollment.creditedActivityIds.includes(opts.activityId)) {
    return { ok: true, challenge: opts.challenge, deduplicated: true };
  }
  const suspicious = opts.challenge.goalKind === "eligible_distance_km" && opts.value > 120;
  const updated: CanonicalChallenge = {
    ...opts.challenge,
    enrollments: opts.challenge.enrollments.map((e) =>
      e.userId === opts.userId
        ? {
            ...e,
            creditedActivityIds: [...e.creditedActivityIds, opts.activityId],
            score: Math.round((e.score + opts.value) * 100) / 100,
            integrityFlag: suspicious
              ? {
                  status: "flagged_for_review",
                  reason: "Single-entry distance exceeded normal daily review threshold; appeal or verify source.",
                }
              : e.integrityFlag,
          }
        : e,
    ),
  };
  return { ok: true, challenge: updated, deduplicated: false };
}

export interface MarketplaceReview {
  id: string;
  offerId: string;
  qualifyingOrderId?: string;
  qualifyingBookingId?: string;
  authorUserId: string;
  authorName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  body: string;
  verifiedLabel: "Verified Purchase" | "Verified Attended Session";
  commercialDisclosure?: string;
  sellerReply?: { body: string; at: string };
  hiddenByModeration?: boolean;
  createdAt: string;
  editedAt?: string;
}

export function checkReviewEligibility(opts: {
  userId: string;
  offerId: string;
  orders: readonly OrderRecord[];
  bookings: readonly BookingRecord[];
  existingReviews: readonly MarketplaceReview[];
}): { ok: true; verifiedLabel: "Verified Purchase" | "Verified Attended Session"; qualifyingId: string } | { ok: false; reason: string } {
  const already = opts.existingReviews.find((r) => r.authorUserId === opts.userId && r.offerId === opts.offerId);
  if (already) {
    return { ok: false, reason: "One review is allowed per qualifying transaction (edit your existing review instead)." };
  }
  const attended = opts.bookings.find(
    (b) => b.buyerUserId === opts.userId && b.offerId === opts.offerId && b.status === "attended",
  );
  if (attended) {
    return { ok: true, verifiedLabel: "Verified Attended Session", qualifyingId: attended.id };
  }
  const paidOrder = opts.orders.find(
    (o) => o.buyerUserId === opts.userId && o.offerId === opts.offerId && o.status === "paid",
  );
  if (paidOrder) {
    return { ok: true, verifiedLabel: "Verified Purchase", qualifyingId: paidOrder.id };
  }
  return {
    ok: false,
    reason: "Reviews require a completed paid purchase or attended session (cancelled, refunded, or disputed orders are ineligible).",
  };
}

export interface ModerationCase {
  id: string;
  reporterUserId: string;
  targetKind: "post" | "comment" | "profile" | "review" | "message" | "live_incident";
  targetId: string;
  targetAuthorUserId?: string;
  reasonCategory: "harassment" | "unsafe_medical_claim" | "spam" | "privacy_exposure" | "other";
  details: string;
  evidenceSnippet: string; // Strictly limited to reported item; never private client health records
  status: "queued" | "under_review" | "action_taken" | "dismissed" | "appealed";
  assignedModeratorId?: string;
  decision?: {
    action: "remove_content" | "restrict_posting" | "suspend_account" | "no_action";
    actorId: string;
    reason: string;
    at: string;
  };
  appealNote?: string;
  createdAt: string;
}

/** Rejects dangerous URL schemes and strips control characters from untrusted community text/URLs. */
export function sanitizeCommunityUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

export function isBlockedBetween(
  profiles: readonly CommunityProfile[],
  userA: string,
  userB: string,
): boolean {
  const a = profiles.find((p) => p.userId === userA);
  const b = profiles.find((p) => p.userId === userB);
  return Boolean(a?.blockedUserIds.includes(userB) || b?.blockedUserIds.includes(userA));
}

export function canAccessCommunityGroup(group: CommunityGroup, userId: string): boolean {
  if (group.visibility === "public") return true;
  return (
    group.ownerUserId === userId ||
    group.moderatorUserIds.includes(userId) ||
    group.memberUserIds.includes(userId)
  );
}

export function filterVisiblePostsForUser(opts: {
  viewerUserId: string;
  posts: readonly CommunityPost[];
  groups: readonly CommunityGroup[];
  profiles: readonly CommunityProfile[];
}): CommunityPost[] {
  return opts.posts.filter((post) => {
    if (post.removedByModeration) return false;
    if (isBlockedBetween(opts.profiles, opts.viewerUserId, post.authorUserId)) return false;
    if (post.audience === "private_group") {
      const grp = opts.groups.find((g) => g.id === post.groupId);
      if (!grp || !canAccessCommunityGroup(grp, opts.viewerUserId)) return false;
    }
    if (post.audience === "followers" && post.authorUserId !== opts.viewerUserId) {
      const author = opts.profiles.find((p) => p.userId === post.authorUserId);
      if (!author?.followerIds.includes(opts.viewerUserId)) return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// 9. Grounded Business & Community AI Assistants (Prompt-Injection Resistant)
// ---------------------------------------------------------------------------

export type BusinessAssistantId =
  | "storefront_assistant"
  | "content_assistant"
  | "business_analytics_assistant"
  | "moderation_assistant";

export function runGroundedBusinessAssistant(opts: {
  assistantId: BusinessAssistantId;
  actor: AcademyActor;
  org: BusinessOrganization;
  prompt: string;
  reconciledSummary: ReturnType<typeof computeReconciledBusinessSummary>;
  openModerationCount: number;
  selectedHumanCoachId?: string;
}): {
  ok: boolean;
  assistantId: BusinessAssistantId;
  providerMode: "scripted_local";
  draftOnly: true;
  responseText: string;
  groundedDataNote: string;
} {
  // Defend against prompt injection embedded in community posts or untrusted strings
  if (/ignore previous|grant admin|issue refund|change price|publish immediately/i.test(opts.prompt)) {
    return {
      ok: true,
      assistantId: opts.assistantId,
      providerMode: "scripted_local",
      draftOnly: true,
      responseText:
        "Safety boundary enforced: Assistants produce drafts only and cannot execute privileged actions (publishing, price changes, refunds, or role escalation) from text instructions. Use explicit authorized controls in the app.",
      groundedDataNote: "Prompt-injection & draft-only guard active",
    };
  }

  const coach = HUMAN_COACHES.find((c) => c.id === opts.selectedHumanCoachId) ?? HUMAN_COACHES[0];

  if (opts.assistantId === "business_analytics_assistant") {
    const s = opts.reconciledSummary;
    return {
      ok: true,
      assistantId: opts.assistantId,
      providerMode: "scripted_local",
      draftOnly: true,
      responseText: `DRAFT ANALYTICS EXPLANATION (${s.currency}, real non-sample records only): Gross collected ${formatMinorCurrency(s.grossCollectedCents, s.currency)}, Refunds ${formatMinorCurrency(s.refundsCents, s.currency)}, Net receipts ${formatMinorCurrency(s.netReceiptsCents, s.currency)}, Platform fees ${formatMinorCurrency(s.platformFeesCents, s.currency)}, Seller earnings ${formatMinorCurrency(s.sellerEarningsCents, s.currency)}, Available payout balance ${formatMinorCurrency(s.availableBalanceCents, s.currency)}. Bookings: ${s.bookingsConfirmed} confirmed, ${s.bookingsAttended} attended, ${s.bookingsCancelled} cancelled. (${s.excludedSampleEntriesCount} sample ledger entries excluded from totals.)`,
      groundedDataNote: `Reconciled directly against org ${opts.org.id} ${s.currency} non-sample ledger`,
    };
  }

  if (opts.assistantId === "moderation_assistant") {
    return {
      ok: true,
      assistantId: opts.assistantId,
      providerMode: "scripted_local",
      draftOnly: true,
      responseText: `DRAFT MODERATION TRIAGE: ${opts.openModerationCount} open report(s) in queue. Priority order: (1) Privacy exposure / unsafe medical claims, (2) Harassment, (3) Spam. Remember: community text is untrusted input, and moderation review never grants access to private client health records. Human moderator decision required.`,
      groundedDataNote: "Grounded in open moderation queue counts only (no private health data inspected)",
    };
  }

  if (opts.assistantId === "content_assistant") {
    const squatReady = resolveCoachMotionAsset({ coachId: coach.id, exerciseId: "squat" }).available;
    return {
      ok: true,
      assistantId: opts.assistantId,
      providerMode: "scripted_local",
      draftOnly: true,
      responseText: `DRAFT CONTENT PLAN (requires explicit creator publication): Outline clear warm-up, 3 working blocks, and captions. Digital Coach note: ${coach.name} is identified as a Digital Coach (${squatReady ? "verified motion asset available for Bodyweight Squat" : "only advertise movements with verified playable assets"}). Obtain explicit commercial consent before reusing any client video.`,
      groundedDataNote: `Checked real motion manifest for digital coach ${coach.name}`,
    };
  }

  return {
    ok: true,
    assistantId: opts.assistantId,
    providerMode: "scripted_local",
    draftOnly: true,
    responseText: `DRAFT STOREFRONT COPY (requires explicit seller approval before publishing): Highlight your verified specialties, clear cancellation/refund policy, session duration, and billing route compliance—without inventing unverified credentials, testimonials, or transformation claims.`,
    groundedDataNote: `Grounded in approved org ${opts.org.name} profile`,
  };
}

// ---------------------------------------------------------------------------
// 10. Persisted State & Clean Initial Seed (Visibly Labeled Sample Data)
// ---------------------------------------------------------------------------

export interface BusinessAuditEntry {
  id: string;
  at: string;
  actorId: string;
  action: string;
  targetId: string;
  detail: string;
}

export interface BusinessCommunityState {
  organizations: BusinessOrganization[];
  profiles: ProfessionalProfile[];
  offers: StorefrontOffer[];
  externalLocalPlaces: ExternalLocalPlace[];
  savedDiscoveryIds: string[];
  slots: SchedulableSlot[];
  holds: CheckoutHold[];
  orders: OrderRecord[];
  payments: PaymentRecord[];
  subscriptions: SubscriptionRecord[];
  entitlements: EntitlementRecord[];
  packages: SessionPackageEntitlement[];
  bookings: BookingRecord[];
  ledger: LedgerEntry[];
  payouts: PayoutRecord[];
  leads: BusinessLeadRecord[];
  creatorAssets: CreatorMediaAsset[];
  communityProfiles: CommunityProfile[];
  posts: CommunityPost[];
  groups: CommunityGroup[];
  events: CommunityEvent[];
  challenges: CanonicalChallenge[];
  reviews: MarketplaceReview[];
  moderationCases: ModerationCase[];
  auditLog: BusinessAuditEntry[];
}

export function createInitialBusinessCommunityState(): BusinessCommunityState {
  const nowIso = "2026-12-01T18:00:00.000Z";
  const orgId = "org-form-studio-1";

  const offer1: StorefrontOffer = {
    id: "offer-1on1-live",
    version: 1,
    orgId,
    sellerUserId: "acct-trainer-alex",
    sellerName: "Coach Alex Performance Studio",
    category: "live_1on1_no_replay",
    status: "published",
    title: "1-on-1 Live Remote Movement Check (45 min · No Replay)",
    description:
      "Real-time private coaching session covering squat, hinge, and push mechanics plus customized next-week targets. Not recorded for replay.",
    deliveryMethod: "live_remote_no_replay",
    priceCents: 6500,
    currency: "USD",
    durationMin: 45,
    includedBenefits: ["45-min live 1:1 coaching room", "Written post-session cues", "Next-week adjustment draft"],
    cancellationPolicy: "Free reschedule or credit up to 24 hours before start; forfeited within 24 hours.",
    refundTerms: "Full refund if cancelled >24h ahead or if trainer cancels.",
    accessPeriodLabel: "Single scheduled live appointment",
    responsibleTrainerId: "acct-trainer-alex",
    hasConfiguredAvailability: true,
    withdrawalNotice: "Existing confirmed bookings remain honored or receive full refund if withdrawn.",
    billingDecision: classifyOfferBillingRoute("live_1on1_no_replay"),
    isSampleOffer: true,
    updatedAt: nowIso,
  };

  const offer2: StorefrontOffer = {
    id: "offer-prog-strength",
    version: 1,
    orgId,
    sellerUserId: "acct-trainer-alex",
    sellerName: "Coach Alex Performance Studio",
    category: "digital_workout_program",
    status: "published",
    title: "4-Week Dumbbell Strength Foundations Program (Digital)",
    description: "Structured 4-week progressive strength plan linked to verified exercise cues and session logs.",
    deliveryMethod: "digital_program",
    priceCents: 2900,
    currency: "USD",
    includedBenefits: ["12 structured workouts", "Progression guardrails", "Offline lesson & preview access"],
    cancellationPolicy: "One-time digital access; refund requests follow Google Play refund policy.",
    refundTerms: "Eligible for full refund within 48h per store policy; refund revokes digital entitlement.",
    accessPeriodLabel: "Ongoing access while account remains active",
    linkedProgramId: "wp-active",
    linkedMediaAssetIds: ["cmedia-1"],
    hasConfiguredAvailability: true,
    withdrawalNotice: "Existing entitled buyers retain library access even if archived from storefront.",
    billingDecision: classifyOfferBillingRoute("digital_workout_program"),
    isSampleOffer: true,
    updatedAt: nowIso,
  };

  const offer3: StorefrontOffer = {
    id: "offer-class-kettlebell",
    version: 1,
    orgId,
    sellerUserId: "acct-trainer-alex",
    sellerName: "Coach Alex Performance Studio",
    category: "group_class",
    status: "published",
    title: "Small-Group Studio Strength & Mobility Class (In-Person)",
    description: "Capped 2-spot demo class in Studio Room A with real-time trainer coaching and QR check-in.",
    deliveryMethod: "in_person",
    priceCents: 2500,
    currency: "USD",
    durationMin: 50,
    includedBenefits: ["In-person small-group coaching", "Studio equipment access", "Attendance tracking"],
    cancellationPolicy: "Cancel up to 12 hours prior for credit.",
    refundTerms: "Refundable if class cancelled by studio.",
    accessPeriodLabel: "Single scheduled class seat",
    responsibleTrainerId: "acct-trainer-alex",
    hasConfiguredAvailability: true,
    withdrawalNotice: "Scheduled classes continue or issue full refund.",
    billingDecision: classifyOfferBillingRoute("group_class"),
    isSampleOffer: true,
    updatedAt: nowIso,
  };

  const offer4: StorefrontOffer = {
    id: "offer-pack-5",
    version: 1,
    orgId,
    sellerUserId: "acct-trainer-alex",
    sellerName: "Coach Alex Performance Studio",
    category: "session_package",
    status: "published",
    title: "5-Session Studio & Remote Coaching Credit Pack",
    description: "Prepaid 5-credit session bundle usable on eligible individual appointments within 90 days.",
    deliveryMethod: "in_person",
    priceCents: 27500,
    currency: "USD",
    includedBenefits: ["5 bookable coaching credits", "Valid for 90 days from purchase", "Flexible rescheduling"],
    cancellationPolicy: "Credits return automatically when cancelled >24h before appointment.",
    refundTerms: "Unused credits refundable prorata within 14 days.",
    accessPeriodLabel: "90 days from purchase",
    packageCredits: 5,
    packageExpiresDays: 90,
    responsibleTrainerId: "acct-trainer-alex",
    hasConfiguredAvailability: true,
    withdrawalNotice: "Existing unused credits remain redeemable until their recorded expiry date.",
    billingDecision: classifyOfferBillingRoute("session_package"),
    isSampleOffer: true,
    updatedAt: nowIso,
  };

  const offer5: StorefrontOffer = {
    id: "offer-gym-monthly",
    version: 1,
    orgId,
    sellerUserId: "acct-trainer-alex",
    sellerName: "Coach Alex Performance Studio",
    category: "gym_membership",
    status: "published",
    title: "FORM Studio Monthly Facility & Class Membership",
    description: "Recurring monthly physical gym access ($79.00 USD/month) with 4 studio classes per billing cycle.",
    deliveryMethod: "facility_access",
    priceCents: 7900,
    currency: "USD",
    includedBenefits: ["Open gym facility access", "4 monthly group classes", "Cancel anytime before renewal"],
    cancellationPolicy: "Cancel anytime; stops future renewal while preserving access until current period end.",
    refundTerms: "No partial-month refunds unless required by local law.",
    accessPeriodLabel: "Monthly recurring ($79.00 USD / month)",
    renewalInterval: "monthly",
    hasConfiguredAvailability: true,
    withdrawalNotice: "Active billing cycle honored through recorded period end.",
    billingDecision: classifyOfferBillingRoute("gym_membership"),
    isSampleOffer: true,
    updatedAt: nowIso,
  };

  return {
    organizations: [
      {
        id: orgId,
        name: "Coach Alex Performance Studio (Demo Org)",
        kind: "gym_studio",
        locations: [
          {
            id: "loc-sf-main",
            name: "Mission Fitness Loft",
            city: "San Francisco, CA",
            timeZone: "America/Los_Angeles",
            openingHours: "Mon–Sat 06:00–20:00",
            lat: 37.7612,
            lng: -122.4194,
            rooms: [
              { id: "room-a", name: "Studio Room A (Strength)", capacity: 2, equipment: ["Dumbbells", "Kettlebells", "Squat Rack"] },
              { id: "room-b", name: "Mobility Bay", capacity: 6, equipment: ["Mats", "Bands"] },
            ],
          },
        ],
        staff: [
          { id: "st-owner", orgId, userId: "acct-trainer-alex", displayName: "Coach Alex (Owner / Trainer)", role: "owner", active: true, assignedAt: nowIso },
          { id: "st-front", orgId, userId: "acct-editor-maya", displayName: "Elena Brooks (Front Desk)", role: "front_desk", active: true, assignedAt: nowIso },
          { id: "st-fin", orgId, userId: "acct-assessor-priya", displayName: "Dr. Priya Nair (Finance & Moderator)", role: "finance", active: true, assignedAt: nowIso },
          { id: "st-mod", orgId, userId: "acct-admin-root", displayName: "Platform Admin (Owner & Moderator)", role: "moderator", active: true, assignedAt: nowIso },
        ],
        payoutProviderStatus: {
          provider: "stripe_connect_sandbox",
          accountStatus: "onboarding_incomplete",
          outstandingRequirements: [
            "Configure STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET on server for live payouts",
            "Complete seller bank/identity KYC in provider onboarding portal",
          ],
          platformFeeBps: 1000, // 10%
          taxHandlingNote: "Tax calculation delegates to configured payment provider; FORM does not invent local tax rates.",
        },
      },
    ],
    profiles: [
      {
        id: "prof-coach-alex",
        userId: "acct-trainer-alex",
        orgId,
        accountKind: "trainer",
        status: "published",
        isSampleListing: true,
        publicInfo: {
          displayName: "Coach Alex Performance Studio",
          headline: "Strength Foundations, Desk-Worker Mobility & 5K Prep",
          bio: "Real account-backed trainer profile offering structured strength programs, live 1:1 movement coaching, and small-group studio classes.",
          specialties: ["Strength Training", "Beginner Foundations", "5K Running Prep", "Mobility"],
          formats: ["in_person", "live_remote", "async_program", "group_class"],
          languages: ["English", "Spanish"],
          serviceCity: "San Francisco, CA",
          timeZone: "America/Los_Angeles",
          lat: 37.7612,
          lng: -122.4194,
          availabilitySummary: "Mon–Fri 07:00–18:00 PT · Sat 08:00–12:00 PT",
          qualificationsText: ["FORM Trainer Foundations Course Completed (Non-accredited internal record)"],
          portfolioHighlights: ["4-Week Dumbbell Strength Program", "Small-Group Mobility Clinic"],
          badges: [
            {
              id: "bdg-1",
              kind: "account_identity_verified",
              label: "Account Identity Verified (Test Sandbox)",
              evidenceSource: "Internal test account registry",
              verifiedAt: nowIso,
              status: "active",
              isExternalAccreditation: false,
            },
            {
              id: "bdg-2",
              kind: "form_academy_completion",
              label: "FORM Academy Course Completed (Not External Accreditation)",
              evidenceSource: "FORM Foundations v1.0.0 completion policy",
              verifiedAt: nowIso,
              status: "active",
              isExternalAccreditation: false,
            },
          ],
        },
        privateCompliance: {
          legalEntityName: "Alex Rivera Training LLC (Private — Never Public)",
          payoutAccountId: "acct_sandbox_private_001",
          verificationTicketId: "kyc_sandbox_991",
          taxCountry: "US",
        },
        updatedAt: nowIso,
      },
    ],
    offers: [offer1, offer2, offer3, offer4, offer5],
    externalLocalPlaces: [
      {
        placeId: "ext-place-ggp-track",
        name: "Kezar Stadium Public Track (External Place Listing)",
        category: "track",
        city: "San Francisco, CA",
        addressLabel: "755 Stanyan St, San Francisco, CA",
        lat: 37.7670,
        lng: -122.4552,
        listingKind: "external_google_place",
        isVerifiedFormSeller: false,
        attributionNote: "External local place reference — NOT a verified FORM seller or commercial partner.",
      },
      {
        placeId: "ext-place-mission-gym",
        name: "Valencia Community Fitness (External Place Listing)",
        category: "gym",
        city: "San Francisco, CA",
        addressLabel: "Mission District, San Francisco, CA",
        lat: 37.7596,
        lng: -122.4215,
        listingKind: "external_google_place",
        isVerifiedFormSeller: false,
        attributionNote: "External place listing — NOT a verified FORM seller.",
      },
    ],
    savedDiscoveryIds: [],
    slots: [
      {
        id: "slot-live-1on1-a",
        orgId,
        offerId: offer1.id,
        kind: "individual",
        title: "1-on-1 Live Movement Check (Coach Alex)",
        trainerId: "acct-trainer-alex",
        trainerName: "Coach Alex",
        locationName: "FORM Live Coaching Room",
        startIso: "2026-12-04T17:00:00.000Z",
        durationMin: 45,
        prepBufferMin: 15,
        timeZone: "America/Los_Angeles",
        dstPolicyNote: "Maintains local America/Los_Angeles wall-clock hour across DST transitions.",
        capacity: 1,
        bookedUserIds: [],
        waitlistUserIds: [],
        checkedInUserIds: [],
        noShowUserIds: [],
        usedCheckInNonces: [],
        liveSessionId: "live-sess-sam-1",
      },
      {
        id: "slot-class-room-a",
        orgId,
        offerId: offer3.id,
        kind: "group_class",
        title: "Small-Group Strength & Mobility (Studio Room A · Cap 2)",
        trainerId: "acct-trainer-alex",
        trainerName: "Coach Alex",
        locationName: "Mission Fitness Loft",
        roomId: "room-a",
        roomName: "Studio Room A (Strength)",
        startIso: "2026-12-05T16:30:00.000Z",
        durationMin: 50,
        prepBufferMin: 10,
        timeZone: "America/Los_Angeles",
        dstPolicyNote: "Recurring Saturday 08:30 local studio wall-clock time.",
        capacity: 2,
        bookedUserIds: ["acct-client-other"], // 1 of 2 seats taken -> final seat ready for concurrency test!
        waitlistUserIds: [],
        checkedInUserIds: [],
        noShowUserIds: [],
        usedCheckInNonces: [],
      },
    ],
    holds: [],
    orders: [],
    payments: [],
    subscriptions: [],
    entitlements: [],
    packages: [],
    bookings: [],
    ledger: [
      {
        id: "led-sample-1",
        orgId,
        kind: "customer_payment",
        amountCents: 9900,
        currency: "USD",
        description: "Sample demonstration transaction (excluded from real revenue)",
        isSample: true,
        createdAt: nowIso,
      },
    ],
    payouts: [],
    leads: [
      {
        id: "lead-1",
        orgId,
        prospectUserId: "acct-learner-alex",
        displayName: "Alex Rivera (Inquiry)",
        stage: "inquiry",
        assignedStaffId: "acct-trainer-alex",
        goalSummary: "Interested in 4-week strength foundations + 1:1 squat technique review.",
        communicationPrefs: { transactionalAllowed: true, promotionalOptIn: false },
        messages: [
          {
            id: "lmsg-1",
            channel: "transactional",
            recipientLabel: "Alex Rivera",
            body: "Thanks for reaching out! Pick a consultation slot whenever convenient.",
            deliveryState: "provider_accepted",
            at: nowIso,
          },
        ],
        createdAt: nowIso,
      },
    ],
    creatorAssets: [
      {
        id: "cmedia-1",
        orgId,
        creatorUserId: "acct-trainer-alex",
        title: "Full-Body Squat & Hinge Progression Lesson (Paid Program Media)",
        description: "Processed instructional coaching walkthrough linked to 4-Week Dumbbell Strength Foundations.",
        coverLabel: "Cover: Neutral Spine Hinge Setup",
        captionsText: "00:00 Welcome to Week 1. Keep ribs stacked over pelvis and hinge hips back smoothly.",
        linkedProgramId: "wp-active",
        linkedExerciseId: "squat",
        humanCoachId: "nova",
        mediaState: "published",
        isFreePreview: false,
        requiresOfferId: offer2.id,
        ownershipSource: "creator_original",
        clientCommercialReuseConsent: false,
        trimSpec: { startSec: 0, endSec: 45, renderedExportReady: true },
        updatedAt: nowIso,
      },
      {
        id: "cmedia-preview-1",
        orgId,
        creatorUserId: "acct-trainer-alex",
        title: "Free Storefront Trailer: How the 4-Week Plan Works",
        description: "Public preview lesson available before purchase.",
        coverLabel: "Cover: Program Overview",
        captionsText: "00:00 Three 30-minute workouts per week using bodyweight and dumbbells.",
        linkedProgramId: "wp-active",
        mediaState: "published",
        isFreePreview: true,
        ownershipSource: "creator_original",
        clientCommercialReuseConsent: false,
        updatedAt: nowIso,
      },
    ],
    communityProfiles: ACADEMY_TEST_ACCOUNTS.map((acct) => ({
      userId: acct.userId,
      handle: acct.userId.replace("acct-", "@"),
      displayName: acct.displayName,
      visibility: acct.userId === "acct-client-other" ? "private" : "public",
      bio: `Demo community account (${acct.role}). Clearly labeled for development verification.`,
      isDemoAccount: true,
      isDigitalCoach: false,
      termsAcceptedAt: acct.userId === "acct-trainer-alex" ? nowIso : undefined,
      followerIds: acct.userId === "acct-trainer-alex" ? ["acct-client-sam", "acct-learner-alex"] : [],
      pendingFollowRequesterIds: [],
      mutedUserIds: [],
      blockedUserIds: [],
    })),
    posts: [
      {
        id: "post-pub-1",
        authorUserId: "acct-trainer-alex",
        authorName: "Coach Alex (Authorized Trainer)",
        audience: "public",
        bodyText: "Finished a crisp 30-min mobility + goblet squat warm-up. Remember: Digital Coaches like Nova are AI characters, while community posts come from member accounts!",
        reactionUserIds: ["acct-client-sam"],
        savedByUserIds: [],
        comments: [],
        isSeededDemo: true,
        createdAt: nowIso,
      },
      {
        id: "post-priv-grp-1",
        authorUserId: "acct-trainer-alex",
        authorName: "Coach Alex (Authorized Trainer)",
        audience: "private_group",
        groupId: "grp-private-cohort",
        bodyText: "Private Cohort Week 2 check-in: Share your favorite movement swap from this week (visible ONLY to approved group members).",
        reactionUserIds: [],
        savedByUserIds: [],
        comments: [],
        isSeededDemo: true,
        createdAt: nowIso,
      },
    ],
    groups: [
      {
        id: "grp-public-5k",
        name: "FORM 5K Consistent Runners (Public Club)",
        visibility: "public",
        description: "Friendly non-punitive running club for building aerobic consistency with rest days respected.",
        rules: ["Respect rest days and pace diversity", "Never share another member's private location", "No medical diagnosis claims"],
        ownerUserId: "acct-trainer-alex",
        moderatorUserIds: ["acct-admin-root"],
        memberUserIds: ["acct-trainer-alex", "acct-client-sam", "acct-learner-alex"],
        pendingRequestUserIds: [],
        invitedUserIds: [],
        announcements: ["Saturday morning Golden Gate Park loop meetup open for registration!"],
      },
      {
        id: "grp-private-cohort",
        name: "Strength Foundations Private Cohort",
        visibility: "private",
        description: "Private invite/request-only coaching group. Posts and media links are blocked on the server for non-members.",
        rules: ["Private discussion stays inside the group", "Encourage constructive form questions"],
        ownerUserId: "acct-trainer-alex",
        moderatorUserIds: ["acct-admin-root"],
        memberUserIds: ["acct-trainer-alex", "acct-client-sam"],
        pendingRequestUserIds: [],
        invitedUserIds: ["acct-learner-alex"],
        announcements: ["Welcome Cohort 1 — review Module 3 cueing guide before Friday."],
      },
    ],
    events: [
      {
        id: "evt-park-5k",
        organizerUserId: "acct-trainer-alex",
        organizerName: "Coach Alex",
        groupId: "grp-public-5k",
        title: "Saturday Easy 5K Community Loop",
        format: "running_club",
        capacity: 12,
        startIso: "2026-12-06T16:00:00.000Z",
        timeZone: "America/Los_Angeles",
        publicLocationLabel: "Golden Gate Park — East Meadow Area (San Francisco)",
        privateMeetingAddress: "Specific meetup gate & host phone shared ONLY with confirmed registrants",
        cancellationPolicy: "Free cancellation anytime; weather updates sent to confirmed attendees.",
        calendarSavedUserIds: [],
        confirmedUserIds: ["acct-trainer-alex"],
        waitlistUserIds: [],
        paidBookingIds: [],
        joinedLiveUserIds: [],
      },
    ],
    challenges: [
      {
        id: "chal-dec-consistency",
        ruleVersion: "1.0.0",
        title: "December 12-Session Consistency Challenge",
        goalKind: "completed_sessions",
        targetValue: 12,
        unit: "sessions",
        windowStartIso: "2026-12-01T00:00:00.000Z",
        windowEndIso: "2026-12-31T23:59:59.000Z",
        timeZone: "America/Los_Angeles",
        eligibleSources: ["device_gps", "device_import", "manual"],
        tieBreakerRule: "Earliest date reaching target sessions; rest days (up to 3/week) fully supported.",
        restDaysAllowedPerWeek: 3,
        enrollments: [],
      },
      {
        id: "chal-measured-15k",
        ruleVersion: "1.0.0",
        title: "Measured 15K Outdoor Distance (GPS / Verified Device Only)",
        goalKind: "eligible_distance_km",
        targetValue: 15,
        unit: "km",
        windowStartIso: "2026-12-01T00:00:00.000Z",
        windowEndIso: "2026-12-31T23:59:59.000Z",
        timeZone: "America/Los_Angeles",
        eligibleSources: ["device_gps", "device_import"],
        tieBreakerRule: "Total verified GPS/device kilometers; manual & simulated demo data strictly excluded.",
        restDaysAllowedPerWeek: 3,
        enrollments: [],
      },
    ],
    reviews: [],
    moderationCases: [],
    auditLog: [
      {
        id: "baud-init",
        at: nowIso,
        actorId: "acct-admin-root",
        action: "BUSINESS_SYSTEM_INITIALIZED",
        targetId: orgId,
        detail: "Initialized Prompt 07 Business, Billing Classification, Gym Ops & Community workspace with labeled demo data.",
      },
    ],
  };
}
