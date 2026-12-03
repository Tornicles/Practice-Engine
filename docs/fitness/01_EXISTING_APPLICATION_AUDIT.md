# Existing Application Audit (StrideForge Repository)

**Audit Date:** 2026-12-01 · **Audited Workspace:** `/os/src/` (package `practice-engine-os`)

## 1. Existing Stack & Architecture
- **Frontend & Routing:** React 19, TanStack Start + TanStack Router (`/`, `/train`, `/run`, `/fuel`, `/progress`, `/coach`, `/settings`), Tailwind CSS v4, Lucide icons, Sonner toasts.
- **State & Local Persistence:** Zustand (`useForge` in `os/src/lib/store.ts`) persisted offline under `localStorage` key `"forge-v1"`, plus IndexedDB (`os/src/lib/media-vault.ts`) for local media vault recordings, and PWA manifest (`public/manifest.webmanifest`).
- **Testing:** Node native test runner via `npx --yes tsx --test os/src/lib/*.test.ts`.

## 2. Preserved Pre-Existing Capabilities (Verified Working — Zero Regressions)
| Area | Source Files | Verified Capabilities |
|---|---|---|
| Workout Companions (6 styles + None) | `os/src/lib/companions.ts`, `os/src/components/companion-picker.tsx`, `os/src/components/companion-stage.tsx` | All 6 distinct companion characters (`01`–`06`) + `No companion`, portaled Onboarding modal, 2D animated rig for 5 core moves (`squat`, `pushup`, `reverse-lunge`, `jumping-jack`, `plank`), static unstretched display for 3D concept art |
| Avatar Studio & Maverick Portrait | `os/src/lib/avatars.ts`, `os/src/components/avatar-studio.tsx` | Maverick portrait preset, custom vector avatar builder, photo upload, XP stage evolution (`spark`→`ember`→`forge`→`titan`) |
| Guided Workout Videos & Player | `os/src/lib/workout-videos.ts`, `os/src/components/workout-video-player.tsx` | Play, Pause, Rest, Skip, Replay controls with independent timer |
| Outdoor GPS & Google Maps | `os/src/lib/gps.ts`, `os/src/components/run-map.tsx`, `os/src/routes/run.tsx` | Live browser Geolocation, Haversine distance, GPS accuracy filtering, privacy-zone redaction, GPX export/import |
| Food Camera & Nutrition | `os/src/routes/fuel.tsx`, `os/src/lib/ai.ts` | Grocery/food photo scan, meal plan drafts, daily food & macro logging, hydration & sleep tracking |
| Voice Coach & Alarms/Timers | `os/src/lib/voice-coach.ts`, `os/src/lib/alarms.ts`, `os/src/components/alarms-panel.tsx` | Speech synthesis cues, hands-free commands, monotonic session clocks, recurring reminders & quiet hours |
| Trainer Portal & Academy | `os/src/lib/ecosystem.ts`, `os/src/routes/coach.tsx` | Per-category client consent gates, audit log, 3 introductory Academy courses with graded quizzes |

## 3. Gaps Identified & Resolved in Prompt 01
1. **Exercise Catalog Depth:** Previously 41 exercises without aliases, detailed setup/breathing/common mistakes, categories, or structured JSON/CSV import → **Expanded to 122 validated exercises** (all 41 original IDs preserved) across 18 categories & 18 detailed anatomical zones.
2. **Role Self-Escalation Vulnerability:** `os/src/routes/settings.tsx` previously allowed selecting `Workspace Admin` directly in the dropdown → **Fixed** via `setAccountMode()` + `canSelfAssignRole()` RBAC guard (only `athlete`, `aspiring_trainer`, `coach` self-assignable; `admin`/`support` require verified server claims).
3. **Workout Interruption Loss:** Previously active set logs lived only in React component `useState`, lost on reload → **Fixed** via `inProgressWorkout` incremental local persistence, formal session state machine (`created`→`active`→`interrupted`→`recovering`→`completed`/`abandoned`), and Interrupted Workout Recovery banner.
4. **Program & Calendar Engine:** Previously only single-session templates → **Expanded** with 30 distinct validated starter training programs (verified against catalog), custom program builder, and timezone-safe `YYYY-MM-DD` Fitness Calendar.
5. **Equipment Profiles & Substitutions:** Previously single flat checklist → **Expanded** with 5 environment presets (`Home Gym`, `Commercial Gym`, `No Equipment`, `Hotel / Travel`, `Outdoor Park`) + custom profiles and movement-preserving Equipment Substitution Engine.
6. **Analytics, PRs, Goals & Exports:** Expanded with comprehensive PR categories (heaviest weight, bodyweight reps, longest hold, set/workout volume, explicitly labeled Epley est. 1RM), measurable automatic Fitness Goals, offline exercise packs, deduplicated sync queue, and formula-safe CSV export.
