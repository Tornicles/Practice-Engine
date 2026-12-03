# Security, Privacy, Content Licensing & Data Governance

## 1. Access Control & Privilege Escalation Prevention
- **Account Mode RBAC Guard (`canSelfAssignRole`, `setAccountMode`):** Ordinary users can ONLY select `athlete`, `aspiring_trainer`, or `coach`. Attempts to self-assign `admin` or `support` are rejected (`{ ok: false }`). Elevated admin actions require `assertAdminAction(role, verifiedServerClaim === true)`.
- **Strict Private Record Ownership (`canAccessPrivateRecord`):**
  - Owners can access their own records (`actorUserId === record.ownerId`).
  - Cross-user access is denied by default.
  - `support` has zero default access to raw private fitness records, health metrics, GPS tracks, or form videos.
  - `coach` access requires BOTH `explicitCoachConsent === true` AND `record.visibility === "shared_with_coach"`, aligned with per-category revocation in `ecosystem.ts`.

## 2. Privacy, Redaction & Safe Data Portability
- **Event Metadata Redaction (`createApplicationEvent`):** Automatically strips keys matching `/password|token|secret|key|email|phone|ssn/i` before persisting `ApplicationEvent` logs.
- **CSV Formula Injection Neutralization (`sanitizeCsvCell`):** Any cell beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` is neutralized with a leading apostrophe and RFC-4180 double-quote escaping prior to CSV export.
- **GPS Privacy Zones (`gps.ts`):** Sensitive start/end coordinates are stripped within the configured privacy radius before sharing or GPX export.
- **Medical & Anatomy Disclaimers:** Non-diagnostic disclaimers are displayed across Settings, MuscleMap, and Exercise Detail views.

## 3. Content Rights & External Licenses
- **Exercise Knowledge Base (122 exercises):** 100% original StrideForge educational instructions, anatomy tags, and animated vector/SVG skeletons (`StrideForge Original — CC-BY-4.0 compatible`). Zero unauthorized scraped videos or third-party streams.
- **Workout Companion Assets:** User-supplied reference sheet preserved unchanged (`/public/assets/aistudio/Gym-Avatars-Six-Styles_0a027674.png`) with 6 clean individually cropped local PNGs (`/public/assets/companions/companion_01`–`06`).
- **Authorized Offline Downloads:** Only bundled original StrideForge exercise metadata and local assets are pinned via `toggleOfflineDownload()`, honoring `settings.wifiOnlyDownloads`.
- **No Secrets Committed:** Environment variables remain externalized (`GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`); zero hardcoded API keys in client bundles.
