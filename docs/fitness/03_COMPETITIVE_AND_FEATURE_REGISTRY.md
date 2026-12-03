# Competitive Feature Matrix & Master Feature Registry

## 1. Competitive Feature Comparison Matrix
| Capability | Hevy | Strong | Fitbod | MuscleWiki | Strava | StrideForge (Prompt 01 State) |
|---|---|---|---|---|---|---|
| Offline Set-by-Set Strength Logging | Yes | Yes | Partial | No | No | **Yes (localStorage + recovery)** |
| Interactive Front/Back Muscle Map | Partial | No | Yes | Yes | No | **Yes (filter + 14d heatmap)** |
| Equipment Profiles & Auto-Substitution | No | No | Yes | No | No | **Yes (5 presets + custom + 1-tap swap)** |
| Multi-Week Starter Programs (30+) | Partial | No | Partial | No | Partial | **Yes (30 validated programs + custom)** |
| Timezone-Safe Fitness Calendar | No | No | No | No | No | **Yes (`YYYY-MM-DD` local date keys)** |
| Interrupted Workout Crash Recovery | Yes | Yes | Partial | No | Yes | **Yes (state machine + banner)** |
| Conservative User-Approved Overload | No | No | Auto | No | No | **Yes (RPE >= 9 safeguard + audit)** |
| Previous Performance Copy (`done=false`) | Yes | Yes | Partial | No | No | **Yes** |
| Structured JSON/CSV Exercise Import | No | No | No | No | No | **Yes (atomic rollback + dedup)** |
| Selectable Workout Companions | No | No | No | No | No | **Yes (6 styles + None)** |
| Formula-Safe CSV & JSON Portability | Partial | Partial | No | No | Yes | **Yes (`sanitizeCsvCell` + JSON v3)** |

## 2. Master Feature Registry (Traceable Feature IDs)
| Feature ID | System | Feature | Prompt | Status |
|---|---|---|---|---|
| `CORE-001` | `SYS-01` | 15-System Registry & Feature Availability Matrix | 01 | **Complete** (`foundation.ts`, `settings.tsx`) |
| `CORE-002` | `SYS-01` | 24-Event Typed Application Event Bus (PII-scrubbed) | 01 | **Complete** (`foundation.ts`, `store.ts`) |
| `CORE-003` | `SYS-01` | Non-Destructive Schema Migration Engine (`v1→v3`) | 01 | **Complete** (`foundation.ts`, `store.ts`) |
| `USER-001` | `SYS-01` | Onboarding, Profile, Equipment Profiles & Account Modes | 01 | **Complete** (`settings.tsx`, `companion-picker.tsx`) |
| `EXER-001` | `SYS-01` | 122-Exercise Knowledge Base (18 Categories, 18 Zones) | 01 | **Complete** (`exercise-catalog.ts`) |
| `EXER-002` | `SYS-01` | Offline Multi-Filter Search, Aliases & Muscle Map | 01 | **Complete** (`train.tsx`, `muscle-map.tsx`) |
| `EXER-003` | `SYS-01` | Exercise Detail Modal, Offline Packs & Substitutions | 01 | **Complete** (`exercise-detail-modal.tsx`) |
| `EXER-004` | `SYS-01` | JSON/CSV Exercise Import with Duplicate Check & Rollback | 01 | **Complete** (`exercise-catalog.ts`, `train.tsx`) |
| `WORK-001` | `SYS-01` | Advanced Workout Builder (Structured Blocks, Reorder, Edit) | 01 | **Complete** (`workout-builder.tsx`) |
| `WORK-002` | `SYS-01` | Private Custom Exercises & Equipment Compatibility Swap | 01 | **Complete** (`workout-builder.tsx`, `train.tsx`) |
| `WORK-004` | `SYS-01` | Unified Execution State Machine & Interruption Recovery | 01 | **Complete** (`programs-and-sessions.ts`, `train.tsx`) |
| `WORK-005` | `SYS-01` | Previous Performance Copy & Progressive Overload Proposals | 01 | **Complete** (`programs-and-sessions.ts`, `train.tsx`) |
| `PROG-001` | `SYS-01` | 30 Validated Starter Programs + Custom Program Builder | 01 | **Complete** (`programs-and-sessions.ts`, `programs-calendar-panel.tsx`) |
| `PROG-002` | `SYS-01` | Timezone-Safe `YYYY-MM-DD` Fitness Calendar | 01 | **Complete** (`programs-calendar-panel.tsx`) |
| `TIME-001` | `SYS-01` | Rest Timers, Monotonic Session Clocks & Reminders | 01 | **Complete** (`alarms.ts`, `workout-timer.tsx`) |
| `HIST-001` | `SYS-01` | Immutable Workout History & Searchable Session Log | 01 | **Complete** (`progress.tsx`) |
| `ANAL-001` | `SYS-01` | Comprehensive PR Engine (Weight, Reps, Holds, Est. 1RM) | 01 | **Complete** (`programs-and-sessions.ts`, `progress.tsx`) |
| `ANAL-002` | `SYS-01` | Measurable Fitness Goals & Automatic Milestone Progress | 01 | **Complete** (`programs-and-sessions.ts`, `progress.tsx`) |
| `GPS-001` | `SYS-02` | Web GPS Run Tracking, Privacy Zones & GPX Export | 01/02 | **Web Complete**; Native Background Service → Prompt 02 |
| `CAM-001` | `SYS-04` | Media Vault Video Recorder & Food Camera | 01/03 | **Web Complete**; CV Pose Analysis (`VIS-001`) → Prompt 03 |
| `AVA-001` | `SYS-05` | 6-Style Workout Companions & Guided Player | 01/04 | **Complete**; Multiplayer/3D Studio (`AVA-004`) → Prompt 04 |
| `AI-001` | `SYS-03` | User-Approved AI Workout & Meal Drafts | 01/05 | **Drafts Complete**; Autonomous Agents (`AI-003`) → Prompt 05 |
| `REC-001` / `NUT-001` | `SYS-07`/`08` | Hydration, Sleep, Weight Trend & Nutrition Logging | 01/05 | **Core Complete**; Deep Sports Science → Prompt 05 |
| `EDU-001` / `TRN-001` | `SYS-09`/`10` | Intro Trainer Academy & Per-Category Client Consent Portal | 01/06 | **Core Complete**; 3D Anatomy & Billing → Prompt 06 |
| `SOC-001` / `BUS-001` / `GYM-001` | `SYS-11`/`13`/`14` | Opt-In Challenges & Marketplace Readiness | 07 | **Under Development / Requires Credentials** → Prompt 07 |
| `DEV-001` | `SYS-12` | Android Health Connect & Wear OS Sync | 02 | **Requires Native Android Integration** → Prompt 02 |
| `SEC-001` / `DATA-001` | `SYS-15` | RBAC Guards, Data Isolation, Offline Sync & CSV/JSON Export | 01 | **Complete** (`foundation.ts`, `store.ts`, `export.ts`) |
