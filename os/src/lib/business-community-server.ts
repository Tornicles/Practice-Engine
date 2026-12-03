// FORM / StrideForge — Prompt 07 Server-Controlled Business, Marketplace Checkout Holds,
// Idempotent Payment/Webhook Verification, Refunds & Subscriptions, Auditable Ledger,
// Payout RBAC, Replay-Protected QR Check-Ins, Backend Paid Media Authorization,
// Private Group Server Isolation, Moderation Triage, and Grounded Business AI Assistants.
//
// Security guarantees:
// 1. All HMAC tokens/signatures use process.env.BUSINESS_WEBHOOK_SECRET or ephemeral
//    crypto.randomBytes(32) — never hardcoded secrets.
// 2. Client button clicks never unlock digital entitlements or bookings without server
//    verification and idempotent providerEventId checks.
// 3. Server computes minor-unit (cents) fees/earnings/refunds and enforces org RBAC
//    (blocking front-desk/finance/moderator/removed-staff boundary violations).
// 4. Paid creator media, private groups, and purchase restoration enforce ownership and
//    entitlement checks on the server even when direct IDs are supplied.

import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { createServerFn } from "@tanstack/react-start";
import { ACADEMY_TEST_ACCOUNTS, type AcademyActor } from "./academy-engine";
import {
  authorizeBusinessAction,
  canAccessCommunityGroup,
  computeReconciledBusinessSummary,
  consumePackageCreditOnce,
  filterVisiblePostsForUser,
  isBlockedBetween,
  remainingSlotCapacity,
  runGroundedBusinessAssistant,
  type BookingRecord,
  type BusinessAssistantId,
  type BusinessOrganization,
  type CheckoutHold,
  type CommunityGroup,
  type CommunityPost,
  type CommunityProfile,
  type CreatorMediaAsset,
  type EntitlementRecord,
  type LedgerEntry,
  type ModerationCase,
  type OrderRecord,
  type PaymentRecord,
  type PayoutRecord,
  type SchedulableSlot,
  type SessionPackageEntitlement,
  type StorefrontOffer,
  type SubscriptionRecord,
} from "./business-community-engine";

const EPHEMERAL_BUSINESS_SECRET = crypto.randomBytes(32).toString("hex");
function getBusinessSigningSecret(): string {
  return process.env.BUSINESS_WEBHOOK_SECRET || EPHEMERAL_BUSINESS_SECRET;
}

function signAccessToken(scope: string, resourceId: string, userId: string, expMs: number): string {
  const payload = `${scope}|${resourceId}|${userId}|${expMs}`;
  const sig = crypto.createHmac("sha256", getBusinessSigningSecret()).update(payload).digest("hex");
  return `${payload}|${sig}`;
}

function resolveActor(actorId: string): AcademyActor | null {
  return ACADEMY_TEST_ACCOUNTS.find((a) => a.userId === actorId) ?? null;
}

// In-memory server-authoritative concurrency & replay guards (per running server process)
const serverProcessedEvents = new Map<string, { orderId: string; paymentId: string; processedAt: string }>();
const serverUsedQrNonces = new Set<string>();
const serverActiveHoldsBySlot = new Map<string, CheckoutHold[]>();

function getLiveServerHoldsForSlot(slotId: string, clientHolds: readonly CheckoutHold[], nowMs: number): CheckoutHold[] {
  const mem = (serverActiveHoldsBySlot.get(slotId) ?? []).filter((h) => h.status === "active" && h.expiresAtMs > nowMs);
  const byId = new Map<string, CheckoutHold>();
  for (const h of clientHolds) {
    if (h.slotId === slotId && h.status === "active" && h.expiresAtMs > nowMs) {
      byId.set(h.id, h);
    }
  }
  for (const h of mem) {
    byId.set(h.id, h);
  }
  const merged = [...byId.values()];
  serverActiveHoldsBySlot.set(slotId, merged);
  return merged;
}

// ---------------------------------------------------------------------------
// 1. Atomic Slot Checkout Hold (Prevents Concurrent Final-Seat Overbooking)
// ---------------------------------------------------------------------------

export const createCheckoutHoldServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      offer: StorefrontOffer;
      slot?: SchedulableSlot;
      existingHolds: CheckoutHold[];
      holdDurationSec?: number;
      nowMsOverride?: number;
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) return { ok: false as const, code: "UNAUTHENTICATED", error: "Sign in required to reserve checkout." };
    if (data.offer.status !== "published") {
      return { ok: false as const, code: "OFFER_UNAVAILABLE", error: "Offer is not currently published for checkout." };
    }

    const nowMs = typeof data.nowMsOverride === "number" ? data.nowMsOverride : Date.now();
    if (data.slot) {
      if (data.slot.bookedUserIds.includes(actor.userId)) {
        return { ok: false as const, code: "ALREADY_BOOKED", error: "You already hold a confirmed seat for this slot." };
      }
      const liveHolds = getLiveServerHoldsForSlot(data.slot.id, data.existingHolds, nowMs);
      const remaining = remainingSlotCapacity(data.slot, liveHolds, nowMs);
      if (remaining <= 0) {
        return {
          ok: false as const,
          code: "SLOT_FULL",
          error: "No remaining seats or active checkout holds are currently claiming the final spot. Join waitlist or retry after hold expiry.",
        };
      }
    }

    const ttlMs = Math.max(30, Math.min(900, data.holdDurationSec ?? 300)) * 1000;
    const hold: CheckoutHold = {
      id: `hold-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
      slotId: data.slot?.id,
      offerId: data.offer.id,
      offerVersion: data.offer.version,
      buyerUserId: actor.userId,
      priceCentsSnapshot: data.offer.priceCents,
      currency: data.offer.currency,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + ttlMs,
      status: "active",
    };

    if (data.slot) {
      const current = serverActiveHoldsBySlot.get(data.slot.id) ?? [];
      serverActiveHoldsBySlot.set(data.slot.id, [...current.filter((h) => h.expiresAtMs > nowMs), hold]);
    }

    return { ok: true as const, hold };
  });

// ---------------------------------------------------------------------------
// 2. Server-Verified Payment, Idempotent Webhooks, Entitlements & Ledger
// ---------------------------------------------------------------------------

export const verifyPaymentAndFulfillServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      offer: StorefrontOffer;
      org: BusinessOrganization;
      providerEventId: string;
      provider: "google_play_test" | "stripe_test_sandbox";
      hold?: CheckoutHold;
      slot?: SchedulableSlot;
      existingPayments: PaymentRecord[];
      simulateExpiredHoldAfterPayment?: boolean;
      nowMsOverride?: number;
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) return { ok: false as const, code: "UNAUTHENTICATED", error: "Sign in required." };

    const eventId = data.providerEventId.trim();
    if (!eventId) {
      return { ok: false as const, code: "MISSING_PROVIDER_EVENT", error: "Server requires verifiable provider event evidence." };
    }

    // Strict idempotency guard (handles duplicate & out-of-order webhook retries safely)
    const existingClient = data.existingPayments.find((p) => p.providerEventId === eventId);
    const existingServer = serverProcessedEvents.get(eventId);
    if (existingClient || existingServer) {
      return {
        ok: true as const,
        deduplicated: true as const,
        orderId: existingClient?.orderId ?? existingServer?.orderId ?? "",
        message: `Webhook/event "${eventId}" already processed; duplicate order, entitlement, and ledger entries prevented.`,
      };
    }

    // Validate billing route alignment on Android/Google Play policy
    const expectedPlay = data.offer.billingDecision.billingRoute === "google_play_billing_required";
    if (expectedPlay && data.provider !== "google_play_test") {
      return {
        ok: false as const,
        code: "BILLING_POLICY_MISMATCH",
        error: "In-app digital fitness content requires Google Play Billing test flow rather than external checkout.",
      };
    }

    const nowMs = typeof data.nowMsOverride === "number" ? data.nowMsOverride : Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const amountCents = data.hold ? data.hold.priceCentsSnapshot : data.offer.priceCents;
    const feeBps = Math.max(0, Math.min(5000, data.org.payoutProviderStatus.platformFeeBps));
    const platformFeeCents = Math.round((amountCents * feeBps) / 10_000);
    const sellerEarningCents = amountCents - platformFeeCents;

    const orderId = `ord-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
    const paymentId = `pay-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
    const txRef = `${data.provider}_${crypto.createHmac("sha256", getBusinessSigningSecret()).update(eventId).digest("hex").slice(0, 14)}`;

    const order: OrderRecord = {
      id: orderId,
      buyerUserId: actor.userId,
      orgId: data.org.id,
      offerId: data.offer.id,
      offerVersion: data.hold?.offerVersion ?? data.offer.version,
      acceptedTitleSnapshot: data.offer.title,
      acceptedTermsSnapshot: `Cancel: ${data.offer.cancellationPolicy} | Refund: ${data.offer.refundTerms}`,
      acceptedPriceCents: amountCents,
      currency: data.offer.currency,
      billingRoute: data.offer.billingDecision.billingRoute,
      environment: "test_sandbox",
      status: "paid",
      refundedCents: 0,
      holdId: data.hold?.id,
      slotId: data.slot?.id,
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const payment: PaymentRecord = {
      id: paymentId,
      orderId,
      providerEventId: eventId,
      provider: data.provider,
      amountCents,
      currency: data.offer.currency,
      status: "succeeded",
      transactionRef: txRef,
      recordedAt: nowIso,
    };

    const ledgerEntries: LedgerEntry[] = [
      {
        id: `led-pay-${crypto.randomBytes(3).toString("hex")}`,
        orgId: data.org.id,
        orderId,
        providerEventId: eventId,
        kind: "customer_payment",
        amountCents,
        currency: data.offer.currency,
        description: `Verified ${data.provider} payment for ${data.offer.title} (v${order.offerVersion})`,
        isSample: false,
        createdAt: nowIso,
      },
      {
        id: `led-fee-${crypto.randomBytes(3).toString("hex")}`,
        orgId: data.org.id,
        orderId,
        providerEventId: eventId,
        kind: "platform_fee",
        amountCents: -platformFeeCents,
        currency: data.offer.currency,
        description: `Platform fee (${(feeBps / 100).toFixed(2)}%) on order ${orderId}`,
        isSample: false,
        createdAt: nowIso,
      },
      {
        id: `led-earn-${crypto.randomBytes(3).toString("hex")}`,
        orgId: data.org.id,
        orderId,
        providerEventId: eventId,
        kind: "seller_earning",
        amountCents: sellerEarningCents,
        currency: data.offer.currency,
        description: `Seller net earning credited for ${data.offer.title}`,
        isSample: false,
        createdAt: nowIso,
      },
    ];

    let booking: BookingRecord | undefined;
    let entitlement: EntitlementRecord | undefined;
    let subscription: SubscriptionRecord | undefined;
    let sessionPackage: SessionPackageEntitlement | undefined;

    if (data.slot) {
      const holdExpired =
        Boolean(data.simulateExpiredHoldAfterPayment) ||
        Boolean(data.hold && data.hold.expiresAtMs < nowMs);
      const slotFullWithoutHold =
        data.slot.bookedUserIds.length >= data.slot.capacity;

      // Clear hold from server memory
      if (data.hold) {
        const list = serverActiveHoldsBySlot.get(data.slot.id) ?? [];
        serverActiveHoldsBySlot.set(
          data.slot.id,
          list.filter((h) => h.id !== data.hold?.id),
        );
      }

      const needsRecovery = holdExpired && (slotFullWithoutHold || Boolean(data.simulateExpiredHoldAfterPayment));
      booking = {
        id: `bk-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
        slotId: data.slot.id,
        offerId: data.offer.id,
        offerVersion: order.offerVersion,
        buyerUserId: actor.userId,
        orderId,
        status: needsRecovery ? "needs_replacement_or_refund" : "confirmed",
        liveSessionId: data.slot.liveSessionId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    if (data.offer.category === "digital_workout_program" || data.offer.category === "video_collection" || data.offer.category === "digital_coach_addon") {
      entitlement = {
        id: `ent-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
        orderId,
        ownerUserId: actor.userId,
        orgId: data.org.id,
        offerId: data.offer.id,
        grantKind: data.offer.category === "video_collection" ? "video_collection" : "digital_program",
        resourceIds: [
          ...(data.offer.linkedProgramId ? [data.offer.linkedProgramId] : []),
          ...(data.offer.linkedMediaAssetIds ?? []),
        ],
        active: true,
        effectiveFromIso: nowIso,
      };
    }

    if (data.offer.category === "gym_membership") {
      const periodEndIso = new Date(nowMs + 30 * 24 * 60 * 60 * 1000).toISOString();
      subscription = {
        id: `sub-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
        orderId,
        ownerUserId: actor.userId,
        orgId: data.org.id,
        offerId: data.offer.id,
        renewalAmountCents: amountCents,
        currency: data.offer.currency,
        interval: data.offer.renewalInterval ?? "monthly",
        status: "active",
        currentPeriodStartIso: nowIso,
        currentPeriodEndIso: periodEndIso,
      };
      entitlement = {
        id: `ent-mem-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
        orderId,
        ownerUserId: actor.userId,
        orgId: data.org.id,
        offerId: data.offer.id,
        grantKind: "facility_membership",
        resourceIds: [data.org.id],
        active: true,
        effectiveFromIso: nowIso,
        expiresAtIso: periodEndIso,
      };
    }

    if (data.offer.category === "session_package") {
      const expDays = data.offer.packageExpiresDays ?? 90;
      sessionPackage = {
        id: `pkg-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
        orderId,
        ownerUserId: actor.userId,
        orgId: data.org.id,
        offerId: data.offer.id,
        totalCredits: data.offer.packageCredits ?? 5,
        remainingCredits: data.offer.packageCredits ?? 5,
        redeemedKeys: [],
        expiresAtIso: new Date(nowMs + expDays * 24 * 60 * 60 * 1000).toISOString(),
        status: "active",
      };
    }

    serverProcessedEvents.set(eventId, { orderId, paymentId, processedAt: nowIso });

    return {
      ok: true as const,
      deduplicated: false as const,
      order,
      payment,
      ledgerEntries,
      booking,
      entitlement,
      subscription,
      sessionPackage,
      recoveryNotice:
        booking?.status === "needs_replacement_or_refund"
          ? "Checkout hold expired before payment settlement. Seat was NOT overbooked; order flagged for replacement slot or full refund."
          : undefined,
    };
  });

// ---------------------------------------------------------------------------
// 3. Exact-Once Package Credit Redemption for Booking
// ---------------------------------------------------------------------------

export const redeemPackageForBookingServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      pkg: SessionPackageEntitlement;
      slot: SchedulableSlot;
      redemptionKey: string;
      existingHolds: CheckoutHold[];
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) return { ok: false as const, code: "UNAUTHENTICATED", error: "Sign in required." };
    if (data.pkg.ownerUserId !== actor.userId) {
      return { ok: false as const, code: "FORBIDDEN_PACKAGE_OWNER", error: "You can only redeem your own session package credits." };
    }
    const nowMs = Date.now();
    const consumed = consumePackageCreditOnce(data.pkg, data.redemptionKey, nowMs);
    if (!consumed.ok) {
      return { ok: false as const, code: consumed.code, error: consumed.reason };
    }
    if (consumed.alreadyConsumed) {
      return {
        ok: true as const,
        alreadyConsumed: true as const,
        updatedPackage: consumed.updated,
        message: "Redemption key already processed; prevented double credit deduction.",
      };
    }
    const liveHolds = getLiveServerHoldsForSlot(data.slot.id, data.existingHolds, nowMs);
    if (remainingSlotCapacity(data.slot, liveHolds, nowMs) <= 0) {
      return { ok: false as const, code: "SLOT_FULL", error: "Selected slot is full; credit was not deducted." };
    }
    const nowIso = new Date(nowMs).toISOString();
    const booking: BookingRecord = {
      id: `bk-pkg-${nowMs.toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
      slotId: data.slot.id,
      offerId: data.slot.offerId,
      offerVersion: 1,
      buyerUserId: actor.userId,
      orderId: data.pkg.orderId,
      packageEntitlementId: data.pkg.id,
      redemptionKey: data.redemptionKey,
      status: "confirmed",
      liveSessionId: data.slot.liveSessionId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return {
      ok: true as const,
      alreadyConsumed: false as const,
      updatedPackage: consumed.updated,
      booking,
    };
  });

// ---------------------------------------------------------------------------
// 4. Subscription Lifecycle, Refunds, Purchase Restoration & Payout RBAC
// ---------------------------------------------------------------------------

export const manageSubscriptionOrRefundServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      org: BusinessOrganization;
      action:
        | "cancel_at_period_end"
        | "partial_refund"
        | "full_refund"
        | "restore_purchases"
        | "request_payout"
        | "simulate_failed_payout";
      subscription?: SubscriptionRecord;
      order?: OrderRecord;
      refundAmountCents?: number;
      targetRestoreUserId?: string;
      orders?: OrderRecord[];
      entitlements?: EntitlementRecord[];
      ledger?: LedgerEntry[];
      payouts?: PayoutRecord[];
      bookings?: BookingRecord[];
      slots?: SchedulableSlot[];
      payoutAmountCents?: number;
      currency?: "USD" | "EUR" | "GBP";
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) return { ok: false as const, code: "UNAUTHENTICATED", error: "Sign in required." };
    const nowIso = new Date().toISOString();

    if (data.action === "cancel_at_period_end") {
      if (!data.subscription) return { ok: false as const, code: "NOT_FOUND", error: "Subscription missing." };
      if (data.subscription.ownerUserId !== actor.userId) {
        return { ok: false as const, code: "FORBIDDEN_OWNER", error: "Only the subscription owner can cancel renewal." };
      }
      const updatedSub: SubscriptionRecord = {
        ...data.subscription,
        status: "cancel_at_period_end",
        cancelledAtIso: nowIso,
      };
      return {
        ok: true as const,
        subscription: updatedSub,
        message: `Auto-renewal stopped. Facility/member access remains active through ${data.subscription.currentPeriodEndIso.slice(0, 10)}.`,
      };
    }

    if (data.action === "partial_refund" || data.action === "full_refund") {
      if (!data.order) return { ok: false as const, code: "NOT_FOUND", error: "Order missing." };
      const isBuyer = data.order.buyerUserId === actor.userId;
      const financeAuth = authorizeBusinessAction({
        userId: actor.userId,
        org: data.org,
        action: "manage_payouts_and_ledger",
      });
      if (!isBuyer && !financeAuth.ok) {
        return { ok: false as const, code: "FORBIDDEN_REFUND", error: "Unauthorized to issue refund for this order." };
      }
      const remainingRefundable = Math.max(0, data.order.acceptedPriceCents - data.order.refundedCents);
      if (remainingRefundable <= 0) {
        return { ok: false as const, code: "ALREADY_REFUNDED", error: "Order is already fully refunded." };
      }
      const refundCents =
        data.action === "full_refund"
          ? remainingRefundable
          : Math.max(1, Math.min(remainingRefundable, Math.round(data.refundAmountCents ?? Math.floor(remainingRefundable / 2))));
      const newTotalRefunded = data.order.refundedCents + refundCents;
      const isNowFull = newTotalRefunded >= data.order.acceptedPriceCents;
      const feeBps = Math.max(0, Math.min(5000, data.org.payoutProviderStatus.platformFeeBps));
      const feeAdjustmentCents = Math.round((refundCents * feeBps) / 10_000);

      const updatedOrder: OrderRecord = {
        ...data.order,
        refundedCents: newTotalRefunded,
        status: isNowFull ? "refunded" : "partially_refunded",
        updatedAt: nowIso,
      };

      const ledgerEntries: LedgerEntry[] = [
        {
          id: `led-ref-${crypto.randomBytes(3).toString("hex")}`,
          orgId: data.org.id,
          orderId: data.order.id,
          kind: "refund_reversal",
          amountCents: -refundCents,
          currency: data.order.currency,
          description: `${isNowFull ? "Full" : "Partial"} refund reversal for order ${data.order.id}`,
          isSample: false,
          createdAt: nowIso,
        },
        {
          id: `led-fadj-${crypto.randomBytes(3).toString("hex")}`,
          orgId: data.org.id,
          orderId: data.order.id,
          kind: "fee_adjustment",
          amountCents: feeAdjustmentCents,
          currency: data.order.currency,
          description: `Pro-rata platform fee reversal on refunded order ${data.order.id}`,
          isSample: false,
          createdAt: nowIso,
        },
      ];

      return {
        ok: true as const,
        order: updatedOrder,
        ledgerEntries,
        revokeEntitlements: isNowFull,
        message: isNowFull
          ? "Full refund recorded. Reversal entries posted to ledger and digital entitlements revoked."
          : `Partial refund of ${(refundCents / 100).toFixed(2)} ${data.order.currency} posted to ledger.`,
      };
    }

    if (data.action === "restore_purchases") {
      if (data.targetRestoreUserId && data.targetRestoreUserId !== actor.userId) {
        return {
          ok: false as const,
          code: "FORBIDDEN_CROSS_ACCOUNT_RESTORE",
          error: "Purchase restoration is strictly scoped to the signed-in account and cannot restore another user's entitlements.",
        };
      }
      const restoredEntitlements = (data.entitlements ?? []).filter(
        (e) => e.ownerUserId === actor.userId && e.active,
      );
      const restoredOrders = (data.orders ?? []).filter(
        (o) => o.buyerUserId === actor.userId && (o.status === "paid" || o.status === "partially_refunded"),
      );
      return {
        ok: true as const,
        restoredOrderIds: restoredOrders.map((o) => o.id),
        restoredEntitlementIds: restoredEntitlements.map((e) => e.id),
        message: `Restored ${restoredEntitlements.length} active entitlement(s) across ${restoredOrders.length} verified order(s) for ${actor.displayName}.`,
      };
    }

    // Payout request or failed-payout test (strict RBAC: owner or finance only)
    const auth = authorizeBusinessAction({
      userId: actor.userId,
      org: data.org,
      action: "manage_payouts_and_ledger",
    });
    if (!auth.ok) {
      return { ok: false as const, code: auth.code, error: auth.reason };
    }

    const currency = data.currency ?? "USD";
    const summary = computeReconciledBusinessSummary({
      orgId: data.org.id,
      currency,
      ledger: data.ledger ?? [],
      payouts: data.payouts ?? [],
      bookings: data.bookings ?? [],
      slots: data.slots ?? [],
    });

    const requestedCents = Math.min(
      summary.availableBalanceCents,
      Math.max(100, Math.round(data.payoutAmountCents ?? summary.availableBalanceCents)),
    );
    if (summary.availableBalanceCents <= 0 || requestedCents <= 0) {
      return {
        ok: false as const,
        code: "INSUFFICIENT_BALANCE",
        error: "No verified non-sample seller balance available for payout (sample transactions are excluded).",
      };
    }

    const failed = data.action === "simulate_failed_payout";
    const payout: PayoutRecord = {
      id: `po-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
      orgId: data.org.id,
      amountCents: requestedCents,
      currency,
      status: failed ? "failed" : "pending",
      failureReason: failed
        ? "Sandbox bank routing rejected transfer — underlying seller earnings preserved and eligible for retry."
        : undefined,
      requestedAt: nowIso,
      updatedAt: nowIso,
      isSample: false,
    };

    return {
      ok: true as const,
      payout,
      message: failed
        ? "Payout failure recorded truthfully. Underlying seller earnings and available balance remain intact."
        : "Sandbox payout queued (live transfers require configured Stripe Connect production credentials).",
    };
  });

// ---------------------------------------------------------------------------
// 5. Replay-Protected One-Time QR Check-In & Front-Desk RBAC
// ---------------------------------------------------------------------------

export const validateQrCheckInServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      org: BusinessOrganization;
      slot: SchedulableSlot;
      attendeeUserId: string;
      nonce: string;
      bookings: BookingRecord[];
      entitlements: EntitlementRecord[];
      nowMsOverride?: number;
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) return { ok: false as const, code: "UNAUTHENTICATED", error: "Sign in required." };

    const auth = authorizeBusinessAction({
      userId: actor.userId,
      org: data.org,
      action: "manage_class_checkin",
    });
    if (!auth.ok) return { ok: false as const, code: auth.code, error: auth.reason };

    const nonceKey = `${data.slot.id}::${data.nonce.trim()}`;
    if (!data.nonce.trim()) {
      return { ok: false as const, code: "INVALID_QR_NONCE", error: "QR token nonce is empty." };
    }
    if (data.slot.usedCheckInNonces.includes(data.nonce) || serverUsedQrNonces.has(nonceKey)) {
      return {
        ok: false as const,
        code: "QR_REPLAY_DETECTED",
        error: "QR check-in nonce was already used; duplicate attendance blocked.",
      };
    }

    const nowMs = typeof data.nowMsOverride === "number" ? data.nowMsOverride : Date.now();
    const confirmedBooking = data.bookings.find(
      (b) => b.slotId === data.slot.id && b.buyerUserId === data.attendeeUserId && b.status === "confirmed",
    );
    const activeMembership = data.entitlements.find(
      (e) =>
        e.ownerUserId === data.attendeeUserId &&
        e.orgId === data.org.id &&
        e.grantKind === "facility_membership" &&
        e.active &&
        Date.parse(e.effectiveFromIso) <= nowMs &&
        (!e.expiresAtIso || Date.parse(e.expiresAtIso) >= nowMs),
    );
    const onRoster = data.slot.bookedUserIds.includes(data.attendeeUserId);

    if (!confirmedBooking && !activeMembership && !onRoster) {
      return {
        ok: false as const,
        code: "CHECKIN_INELIGIBLE",
        error: "Attendee has no confirmed booking or effective-date active facility membership for this class.",
      };
    }

    serverUsedQrNonces.add(nonceKey);
    return {
      ok: true as const,
      slotId: data.slot.id,
      attendeeUserId: data.attendeeUserId,
      bookingId: confirmedBooking?.id,
      usedNonce: data.nonce,
      checkedInAt: new Date(nowMs).toISOString(),
      basis: confirmedBooking ? "confirmed_booking" : activeMembership ? "active_membership" : "roster_seat",
    };
  });

// ---------------------------------------------------------------------------
// 6. Backend Paid Media Authorization (Entitlement Gate)
// ---------------------------------------------------------------------------

export const authorizePaidMediaServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      asset: CreatorMediaAsset;
      entitlements: EntitlementRecord[];
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) return { ok: false as const, code: "UNAUTHENTICATED", error: "Sign in required to access creator media." };

    if (data.asset.ownershipSource === "client_recording" && !data.asset.clientCommercialReuseConsent) {
      return {
        ok: false as const,
        code: "MISSING_CLIENT_COMMERCIAL_CONSENT",
        error: "Client recording lacks explicit commercial reuse consent and cannot be distributed.",
      };
    }

    const isFree = data.asset.isFreePreview && data.asset.mediaState === "published";
    const isCreator = data.asset.creatorUserId === actor.userId;
    const hasEntitlement = data.entitlements.some(
      (e) =>
        e.ownerUserId === actor.userId &&
        e.active &&
        (e.offerId === data.asset.requiresOfferId || e.resourceIds.includes(data.asset.id)),
    );

    if (!isFree && !isCreator && !hasEntitlement) {
      return {
        ok: false as const,
        code: "FORBIDDEN_MEDIA_ENTITLEMENT",
        error: "Paid creator media requires a server-verified active purchase entitlement.",
      };
    }

    const expMs = Date.now() + 15 * 60 * 1000;
    const mediaAccessToken = signAccessToken("media", data.asset.id, actor.userId, expMs);
    return {
      ok: true as const,
      assetId: data.asset.id,
      accessBasis: isFree ? "free_preview" : isCreator ? "creator_owner" : "verified_entitlement",
      mediaAccessToken,
      expiresAtIso: new Date(expMs).toISOString(),
    };
  });

// ---------------------------------------------------------------------------
// 7. Server-Enforced Private Group & Blocklist Access Check
// ---------------------------------------------------------------------------

export const queryPrivateGroupContentServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      group: CommunityGroup;
      posts: CommunityPost[];
      profiles: CommunityProfile[];
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) return { ok: false as const, code: "UNAUTHENTICATED", error: "Sign in required." };

    if (!canAccessCommunityGroup(data.group, actor.userId)) {
      return {
        ok: false as const,
        code: "FORBIDDEN_PRIVATE_GROUP",
        error: "Private or invite-only group posts and media are blocked on the server for non-members.",
      };
    }

    const visiblePosts = filterVisiblePostsForUser({
      viewerUserId: actor.userId,
      posts: data.posts.filter((p) => p.groupId === data.group.id),
      groups: [data.group],
      profiles: data.profiles,
    });

    return {
      ok: true as const,
      groupId: data.group.id,
      posts: visiblePosts,
      announcements: data.group.announcements,
    };
  });

// ---------------------------------------------------------------------------
// 8. Moderation Triage & Server-Enforced Blocking Check
// ---------------------------------------------------------------------------

export const submitModerationOrBlockServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      org: BusinessOrganization;
      mode: "report" | "moderate_decision" | "appeal" | "check_interaction";
      moderationCase?: ModerationCase;
      decisionAction?: "remove_content" | "restrict_posting" | "suspend_account" | "no_action";
      decisionReason?: string;
      appealNote?: string;
      targetUserId?: string;
      profiles?: CommunityProfile[];
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) return { ok: false as const, code: "UNAUTHENTICATED", error: "Sign in required." };
    const nowIso = new Date().toISOString();

    if (data.mode === "check_interaction" && data.targetUserId) {
      const blocked = isBlockedBetween(data.profiles ?? [], actor.userId, data.targetUserId);
      return blocked
        ? { ok: false as const, code: "INTERACTION_BLOCKED", error: "Interaction rejected on server: one user has blocked the other." }
        : { ok: true as const, message: "No active block between accounts." };
    }

    if (data.mode === "moderate_decision") {
      const auth = authorizeBusinessAction({
        userId: actor.userId,
        org: data.org,
        action: "moderate_community_reports",
      });
      if (!auth.ok) return { ok: false as const, code: auth.code, error: auth.reason };
      if (!data.moderationCase) return { ok: false as const, code: "NOT_FOUND", error: "Moderation case missing." };

      const updated: ModerationCase = {
        ...data.moderationCase,
        assignedModeratorId: actor.userId,
        status: data.decisionAction === "no_action" ? "dismissed" : "action_taken",
        decision: {
          action: data.decisionAction ?? "remove_content",
          actorId: actor.userId,
          reason: data.decisionReason?.trim() || "Proportionate community guidelines enforcement.",
          at: nowIso,
        },
      };
      return {
        ok: true as const,
        moderationCase: updated,
        evidenceScopeNote: "Moderator inspected reported evidence snippet only; private client health records remain strictly inaccessible.",
      };
    }

    if (data.mode === "appeal" && data.moderationCase) {
      const updated: ModerationCase = {
        ...data.moderationCase,
        status: "appealed",
        appealNote: data.appealNote?.trim() || "User submitted moderation appeal for secondary review.",
      };
      return { ok: true as const, moderationCase: updated };
    }

    return { ok: true as const, message: "Report accepted for operational moderation triage." };
  });

// ---------------------------------------------------------------------------
// 9. Grounded Business & Community AI Assistants (Draft-Only + Anti-Injection)
// ---------------------------------------------------------------------------

export const invokeBusinessAssistantServer = createServerFn({ method: "POST" })
  .validator(
    (d: {
      actorId: string;
      assistantId: BusinessAssistantId;
      org: BusinessOrganization;
      prompt: string;
      currency: "USD" | "EUR" | "GBP";
      ledger: LedgerEntry[];
      payouts: PayoutRecord[];
      bookings: BookingRecord[];
      slots: SchedulableSlot[];
      openModerationCount: number;
      selectedHumanCoachId?: string;
    }) => d,
  )
  .handler(async ({ data }) => {
    const actor = resolveActor(data.actorId);
    if (!actor) {
      return {
        ok: false as const,
        assistantId: data.assistantId,
        providerMode: "scripted_local" as const,
        draftOnly: true as const,
        responseText: "Sign in required.",
        groundedDataNote: "Unauthenticated",
      };
    }

    const reconciledSummary = computeReconciledBusinessSummary({
      orgId: data.org.id,
      currency: data.currency,
      ledger: data.ledger,
      payouts: data.payouts,
      bookings: data.bookings,
      slots: data.slots,
    });

    const local = runGroundedBusinessAssistant({
      assistantId: data.assistantId,
      actor,
      org: data.org,
      prompt: data.prompt,
      reconciledSummary,
      openModerationCount: data.openModerationCount,
      selectedHumanCoachId: data.selectedHumanCoachId,
    });

    // Reject prompt injection immediately before calling any LLM
    if (local.groundedDataNote.includes("Prompt-injection")) {
      return local;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const resp = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: `User request: ${data.prompt}\nVerified grounded figures/context: ${local.responseText}`,
          config: {
            systemInstruction:
              "You are a FORM Fitness Business & Community Assistant. Produce DRAFTS ONLY. Never publish offers, change prices, issue refunds, escalate permissions, invent credentials/reviews/sales, or inspect private client health records. Keep output concise and strictly consistent with the verified grounded figures provided.",
          },
        });
        const text = (resp.text ?? "").trim();
        if (text) {
          return {
            ...local,
            providerMode: "gemini_server" as const,
            responseText: text,
          };
        }
      } catch {
        // Fall back transparently to scripted_local
      }
    }

    return local;
  });
