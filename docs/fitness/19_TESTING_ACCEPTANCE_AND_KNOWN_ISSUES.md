# Testing, Acceptance Criteria, Performance Baseline & Known Issues

## 1. Automated Domain & Regression Test Coverage
Executed via `npx --yes tsx --test os/src/lib/*.test.ts` (Node native test runner):
- **58 / 58 automated tests passing (0 failures)** covering:
  - `foundation.test.ts` (6 tests): 15-system registry, sensitive event key redaction, non-destructive `v1→v3` schema migration preserving history, offline sync conflict resolution & session deduplication, RBAC self-escalation & cross-user isolation checks, CSV formula-injection neutralization.
  - `exercise-catalog.test.ts` (4 tests): exact 122 distinct validated exercises preserving all 41 original IDs, offline multi-filter & alias search (`"air squat"`, seated, low-impact, glutes), movement-preserving equipment substitution, JSON/CSV import with duplicate skipping & strict rollback.
  - `programs-and-sessions.test.ts` (5 tests): 30 distinct starter programs with 100% catalog ID integrity, workout session state machine & recovery elapsed-minute accounting, previous performance lookup (`done=false`) + conservative RPE >= 9 overload safeguard, timezone-safe `YYYY-MM-DD` calendar math, comprehensive PRs (bodyweight separate from external load, Epley estimate labeled) + automatic goal progress.
  - Preserved suites (43 tests): `alarms.test.ts`, `analytics.test.ts`, `companions.test.ts`, `ecosystem.test.ts`, `exercise-animation.test.ts`, `gps.test.ts`, `phone-frame.test.ts`, `pwa.test.ts`, `voice-coach.test.ts`, `workout-videos.test.ts`.

## 2. Browser E2E Acceptance Checklist (Verified via `playwright-cli` in Headless Chromium)
1. Exercise Library: 122 exercises searchable offline, alias search, interactive Muscle Map, Exercise Detail Modal, Favorites, JSON/CSV import validation.
2. Workout Builder: Structured blocks (`superset`, `hiit`, `tabata`, etc.), reorder/duplicate, edit template without mutating past logs, equipment substitution banner.
3. Workout Execution & Crash Recovery: Check off set → reload page → Interrupted Workout Recovery banner surfaces with saved set → Resume & Complete → Workout Completion Summary + PR update.
4. Programs & Calendar: 30 starter programs browsable, Activate & Schedule populates local `YYYY-MM-DD` calendar entries, +1 day reschedule works.
5. Progress & Settings: Automatic Measurable Fitness Goals progress bars, Detailed PR board, RBAC-guarded Account Mode (no admin self-assign), Equipment Profiles switching, CSV/JSON export, Workout Companion regression intact.
6. Responsive Layout: Verified at desktop (`1440×900`) and mobile (`390×844`) with zero uncaught console errors.

## 3. Environment Blockers & Known Issues (Transparent Disclosure)
| Item | Status | Detail |
|---|---|---|
| Native Android Kotlin/Compose/Room/Media3 Build & Debug APK | **Environment Blocked** | Container runs Linux Node.js/TypeScript only; no Android SDK (`adb`, `gradle`, `kotlinc`) or physical Android device is available in this runtime. |
| Native Android Background GPS Foreground Service (`GPS-002`) | **Deferred to Prompt 02 (Native)** | Web Geolocation & GPX work in browser; screen-off foreground service requires native Android build & physical device test. |
| Android Health Connect & Wear OS (`DEV-001`) | **Deferred to Prompt 02 (Native)** | Requires `androidx.health.connect:connect-client` (`1.1.0`) and Play policy review. |
| Computer Vision Pose Detection (`VIS-001`) | **Deferred to Prompt 03** | Contract defined (`CameraPoseIntegrationContract`); clearly marked `under_development` in UI. |
| Multiplayer Virtual Studio (`AVA-004`) | **Deferred to Prompt 04** | 6-style companions active; multiplayer rooms clearly marked `under_development`. |
