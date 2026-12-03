# FORM Fitness — Prompt 07 Delivery Report: Fitness Business & Community

## 1. Honest Implementation & Verification Status

| Area | Status | Notes |
| --- | --- | --- |
| Professional Profiles, Public Projection & Badge Evidence | **Implemented & Verified** | Public discovery projections physically omit private legal entity, payout account IDs, KYC tickets, and expired/revoked badges. FORM Academy badges are explicitly marked non-accredited. |
| Storefront Offers, Versioning & Fulfillment Guards | **Implemented & Verified** | Offers increment versions (`v1 → v2`) without mutating historical order snapshots; publishing is blocked if required program/media/trainer/availability/policy fields are missing. |
| Google Play vs External Billing Classification | **Implemented & Verified** | Deterministic `classifyOfferBillingRoute` table classifies all 10 offer categories with policy rationale and enforces Play test routing on in-app digital items. |
| Discovery & External Local Places Separation | **Implemented & Verified** | External places (`listingKind: "external_google_place"`, `isVerifiedFormSeller: false`) are strictly separated from verified FORM sellers. Distance computes only when both coordinates exist. |
| Checkout Holds, Final-Seat Concurrency & Idempotent Webhooks | **Implemented & Verified** | Server-authoritative timed holds prevent double-booking Studio Room A's final seat (`SLOT_FULL`), duplicate `providerEventId` webhooks are deduplicated, and expired holds after payment flag `needs_replacement_or_refund` instead of overbooking. |
| Session Packages, Subscriptions, Refunds & Reconciled Ledger | **Implemented & Verified** | Exact-once package credit redemption (`redemptionKey`), subscription cancel-at-period-end access retention, partial/full refunds with ledger reversals & entitlement revocation, per-currency integer-cent reconciliation excluding labeled sample entries, and failed payouts preserving seller earnings. |
| Gym Operations, Replay-Protected QR Check-In & Org RBAC | **Implemented & Verified** | Multi-location studio rooms, one-time QR nonce replay protection (`QR_REPLAY_DETECTED`), and strict RBAC blocking Front Desk from payouts/health notes, Finance from health notes, Moderator from health notes, and Removed Staff from all business actions while preserving history. |
| CRM Pipeline & Creator Paid Media Authorization | **Implemented & Verified** | Lead stages, transactional vs promotional opt-out enforcement, honest delivery state (`provider_accepted`), backend HMAC playback token gating (`FORBIDDEN_MEDIA_ENTITLEMENT`), and client commercial reuse consent gate. |
| Community Hub, Route Privacy Stripping & Private Groups | **Implemented & Verified** | Mandatory UGC terms gate, `buildSharedActivitySummary` using `stripPrivacyZonesFromTrack` (physically removing Home privacy-zone & start/end coordinates from shared JSON), server-enforced private groups (`FORBIDDEN_PRIVATE_GROUP`), separated event states hiding private addresses, single-credit canonical challenges excluding `simulated_demo`, verified-only single reviews, operational moderation queue, backend blocklists, and URL scheme sanitization. |
| Grounded Business & Community AI Assistants (4 Assistants) | **Implemented & Verified (Local + Optional Server Gemini)** | Storefront, Content, Business Analytics (reconciled to non-sample ledger), and Moderation Triage assistants run draft-only with prompt-injection guards. Uses `GEMINI_API_KEY` on server when set; explicitly labels `scripted_local` otherwise. |
| Live Google Play Billing & Stripe Connect Production Processing | **Blocked on Credentials / Native Android** | No live Google Play Merchant console, Android Billing Library APK, or Stripe Connect live secret keys exist in this container. All payment/payout flows run transparently in `test_sandbox` mode. |
| Native Android Device / Emulator Verification | **Blocked (Web PWA Workspace)** | Workspace hosts the React 19 + TanStack Start offline-first PWA (`/os/`). Native Android Gradle/SDK builds remain out of scope until Prompt 8 / Android repo integration. |

---

## 2. Billing Policy Classification Matrix

| Offer Category | Billing Route | Policy Rationale |
| --- | --- | --- |
| `digital_workout_program` | `google_play_billing_required` | In-app digital workout program consumed inside the app. |
| `video_collection` | `google_play_billing_required` | In-app paid creator video library/lessons. |
| `digital_coach_addon` | `google_play_billing_required` | In-app digital coach content/feature unlock. |
| `in_person_session` | `external_payment_allowed_physical` | Physical in-person training service. |
| `gym_membership` | `external_payment_allowed_physical` | Physical facility access membership. |
| `group_class` | `external_payment_allowed_physical` | Physical studio group class seat. |
| `session_package` | `external_payment_allowed_physical` | Physical/in-person session credit bundle. |
| `live_1on1_no_replay` | `external_payment_eligible_live_1on1` | Live 1-on-1 real-time coaching without replayable recording. |
| `recorded_coaching_session` | `requires_play_billing_or_split_offer` | Replayable recorded session requires Play Billing or split offer. |
| `mixed_membership` | `requires_play_billing_or_split_offer` | Mixed physical + digital bundle requires Play Billing or split offers. |

---

## 3. Organization & Community Permission Matrix

| Role | Class QR Check-In | Payouts & Ledger | Client Health / Coaching Notes | Org Staff & Schedules | Community Moderation (Evidence-Only) |
| --- | :---: | :---: | :---: | :---: | :---: |
| `owner` | Yes | Yes | Yes (assigned/org policy) | Yes | Yes |
| `manager` | Yes | No | Yes (org policy) | Yes | No |
| `trainer` | Yes | No | Assigned clients only | No | No |
| `front_desk` | Yes | **Blocked** | **Blocked** | No | No |
| `finance` | No | Yes | **Blocked** | No | No |
| `moderator` | No | **Blocked** | **Blocked** | No | Yes (reported snippet only) |
| Removed Staff | **Blocked** | **Blocked** | **Blocked** | **Blocked** | **Blocked** (history preserved) |

---

## 4. Required Environment Variables (Names Only — No Secrets Committed)

Defined as empty placeholders in `/.env.example`:
- `STRIPE_SECRET_KEY` — Server-side Stripe Connect secret key for live external payments/payouts.
- `STRIPE_WEBHOOK_SECRET` — Server-side Stripe webhook signature verification secret.
- `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` — Server-side Google Play Developer API service account JSON for Play Billing purchase verification.
- `BUSINESS_WEBHOOK_SECRET` — Server-side HMAC signing secret for media/sandbox tokens (falls back to ephemeral `crypto.randomBytes(32)` per process if unset).
- `GEMINI_API_KEY` — Optional server-side Gemini key for Business/Community draft assistants (falls back honestly to `scripted_local`).

---

## 5. Verification Accounts & Workflow Guide

Use the **Test Account** switcher at the top of `/coach?tab=business` and `/coach?tab=community`:
- `acct-trainer-alex` (Coach Alex — Org Owner & Trainer)
- `acct-client-sam` (Sam Patel — Buyer, Private Group Member)
- `acct-client-other` (Jordan Lee — Other Buyer, Non-Member of Private Cohort)
- `acct-editor-maya` (Elena Brooks — Front Desk Staff; toggle Remove Staff to verify revocation)
- `acct-assessor-priya` (Dr. Priya Nair — Finance Role)
- `acct-admin-root` (Platform Admin — Moderator Role)

**Digital Coaches Boundary**: Nova, Atlas, Kai, Maya, Jade, and Orion remain strictly labeled as Digital Coaches in Coach Studio (`/train?tab=coaches`) and never appear as human community accounts or marketplace sellers.
