# FORM Fitness — Human Coach Training System Delivery & Audit

**Date**: 2026-12-02  
**Workspace Stack**: React 19 + TanStack Start + TypeScript 5.9 + Tailwind CSS + Zustand offline-first store + PWA (`/os/`)  
**Reference Prototype Audited**: `/public/assets/aistudio/FORM_Fitness_Complete__2__639b30ad.html`

---

## 1. Repository Audit Summary

### Complete (Implemented & Connected)
- **Six Approved Human Coaches**: Extracted verbatim from the approved coach sheet in `FORM_Fitness_Complete__2__639b30ad.html` (`1086×1448` WebP) into individual full-body portraits and face crops in `/os/public/human-coaches/portraits/` with stable IDs and identity versions (`nova-v1`, `atlas-v1`, `kai-v1`, `maya-v1`, `jade-v1`, `orion-v1`).
- **Exact Identity & Motion Asset Registry**:
  - Machine-readable manifest: `/os/public/human-coaches/manifest.json`
  - Typed runtime resolver & coverage engine: `/os/src/lib/human-coaches.ts`
  - Strict matching on `(coachId, exerciseId, variantId, viewId)` — never substitutes another coach, never substitutes older 3D models (`Aisha/Priya/Andre/Marcus` or procedural 3D demos), and never stretches portraits as motion.
- **Reviewed Motion Clip — Nova Squat Pulse Preview**:
  - Extracted verbatim from prototype: `/os/public/human-coaches/motion/nova/squat-front-v1.mp4` (`768×1344`, H.264, 24fps, 192 frames, `8.000s`, silent, `1,648,084 bytes`, SHA-256 `fe209f6d9704881def775bad7a7d1d4785140e2a30b894145bc8037d3f2cd8f2`) + poster frame `squat-front-v1-poster.jpg`.
  - Visually audited across start (`0.5s`), mid (`3.5s`), and end (`7.0s`) frames confirming Nova's facial features, curly updo, black/lime tee, charcoal leggings, watch, and sneakers.
  - Registered **strictly** under `variantId: "bodyweight-pulse"` with explicit non-loopable & fixed-camera disclosure — **never** misrepresented as a standard single-rep squat or a rotatable 3D rig.
- **Truthful Video Coach Stage (`/os/src/components/human-coach-stage.tsx`)**:
  - Real HTML5 `<video>` playback driven by actual media events (`loadedmetadata`, `canplay`, `play`, `pause`, `timeupdate`, `waiting`, `ended`, `error`).
  - Play, Pause, Replay, and accessible Seek controls with tabular timestamps.
  - Blocked autoplay recovery button (`Tap to play demonstration`).
  - Reduced-motion preference support (`prefers-reduced-motion` + in-app Reduced Motion toggle).
  - Rapid-switch request-token invalidation (switching Nova → Atlas → Maya → Nova never renders stale media).
  - Saved playback position per exact asset key across unrelated re-renders; switching exercise/coach starts cleanly from `0:00`.
  - Cleanup on `visibilitychange`, `pagehide`, and unmount (`pause()`, `removeAttribute("src")`, `load()`).
- **End-to-End App Integration**:
  - **Persistent Selection**: Stored in `settings.humanCoachId` and `settings.virtualPartnerCoachIds` in Zustand `localStorage` persistence (`/os/src/lib/store.ts`), surviving reloads and offline restarts.
  - **Onboarding**: Step 2 of `OnboardingCompanionModal` (`/os/src/components/companion-picker.tsx`).
  - **Home Dashboard**: `Your Human Coach` card (`/os/src/routes/index.tsx`) showing portrait, identity version, specialty, reviewed clip count, and links to Coach Studio and Start Workout.
  - **Profile & Settings**: Active coach summary on Profile tab and full 6-coach picker on Workout Companion tab (`/os/src/routes/settings.tsx`).
  - **Coach Studio**: Dedicated `/train?tab=coaches` workspace (`/os/src/components/human-coach-studio.tsx`) with Interactive Stage, Virtual Training Partners (group Play/Pause, muted secondary partners, honest per-partner availability), Offline Media Packs (Cache Storage API `form-human-coach-media-v1`, labeled `"Available offline"` only when genuinely cached), Coverage Matrix, and Provenance/Reference Clips.
  - **Active Workout Coordination (`/os/src/routes/train.tsx`)**: Synced to active exercise block (`Prev/Next exercise` + per-block `Focus coach`), coordinated with `Pause workout / Resume workout` while respecting user-initiated demo pause, preserving playback across set logging, stopping cleanly on workout completion, and **never** creating reps, sets, or workout history from video playback.
  - **Camera Recording Coexistence (`/os/src/components/camera-recorder.tsx`)**: Hideable and repositionable (`Coach off` / `Coach side` / `Coach below`) coach reference panel kept strictly separate from the camera viewfinder, never blocking camera controls, never requesting camera/mic permissions automatically, and never fabricating form scores.
- **Separate Real-Person Reference Videos**:
  - Extracted the 3 FitnessScape CC BY 3.0 barbell clips (`/os/public/human-coaches/videos/{barbell-squat,bent-over-row,shoulder-press}.webm` + posters) and labeled them clearly as **separate reference clips**, never assigned as Nova/Atlas/Kai/Maya/Jade/Orion demonstrations.

### Blocked / Incomplete (Honest Disclosure)
1. **18 Standard Coach × Exercise Motion Clips (`0 / 18` standard clips available)**:
   - None of the 6 coaches currently have a generated standard single-rep `squat` (`bodyweight-standard`), `curl` (`dumbbell-standing`), or `plank` (`forearm-hold`) video clip.
   - **Blocker**: No video-generation provider credentials (`GEMINI_API_KEY`, `GOOGLE_API_KEY`, `CANVA_API_KEY`, `VEO_API_KEY`, `RUNWAY_API_KEY`, `XAI_API_KEY`) or generation CLI/API tool are available in this build environment.
   - **Truthful Behavior**: All 18 standard cells report `unavailable` / `blocked` and show the coach's approved full-body portrait alongside honest status copy. For Nova on Bodyweight Squat, users can explicitly opt into Nova's reviewed `bodyweight-pulse` preview via an explicit disclosure toggle.
2. **Native Android Project / APK (`Not Present`)**:
   - Audited the repository filesystem and runtime (`find`, `which java gradle`): there is **no** `build.gradle`, `AndroidManifest.xml`, Kotlin/Java source directory, JDK, or Android SDK in this workspace.
   - The runnable application in this workspace is the React 19 + TanStack Start + Vite PWA (`/os/`). It is **not** presented as a compiled native Android APK.

---

## 2. Coverage Matrix (6 Coaches × 3 Core Movements + Pilot Preview)

| Coach | Identity | Bodyweight Squat (`bodyweight-standard`) | Dumbbell Curl (`dumbbell-standing`) | Forearm Plank (`forearm-hold`) | Explicit Alternate Preview |
|---|---|---|---|---|---|
| **Nova** | `nova-v1` | Blocked (pending generation) | Blocked (pending generation) | Blocked (pending generation) | **Reviewed (`bodyweight-pulse`, 8.0s front MP4, fixed camera, pulse variation, non-loopable)** |
| **Atlas** | `atlas-v1` | Blocked (pending generation) | Blocked (pending generation) | Blocked (pending generation) | None |
| **Kai** | `kai-v1` | Blocked (pending generation) | Blocked (pending generation) | Blocked (pending generation) | None |
| **Maya** | `maya-v1` | Blocked (pending generation) | Blocked (pending generation) | Blocked (pending generation) | None |
| **Jade** | `jade-v1` | Blocked (pending generation) | Blocked (pending generation) | Blocked (pending generation) | None |
| **Orion** | `orion-v1` | Blocked (pending generation) | Blocked (pending generation) | Blocked (pending generation) | None |

**Totals**: `0 / 18` standard single-rep/hold clips ready · `1` reviewed alternate motion preview (`nova-squat-front-v1`, `bodyweight-pulse`) · `6 / 6` approved coach portraits ready offline.

---

## 3. Asset Provenance & License Records

| Asset Group | Local Path(s) | Format / Specs | Provenance & License |
|---|---|---|---|
| Approved Coach Sheet & Portraits | `/os/public/human-coaches/portraits/trainers-sheet.webp` and `{nova,atlas,kai,maya,jade,orion}-{portrait,face}.png` | `1086×1448` WebP sheet + 6 portrait/face PNG crops | Extracted verbatim from attached `FORM_Fitness_Complete (2).html` prototype (`identityVersion: *-v1`). |
| Nova Squat Pulse Preview | `/os/public/human-coaches/motion/nova/squat-front-v1.mp4` + `-poster.jpg` | `768×1344`, H.264, 24fps, `8.000s`, silent, `1,648,084 bytes`, SHA-256 `fe209f6d9704881def775bad7a7d1d4785140e2a30b894145bc8037d3f2cd8f2` | Extracted verbatim from attached prototype (Canva pilot video). Explicitly tagged `bodyweight-pulse`, non-loopable, fixed camera. |
| Real-Person Reference Clips (Separate) | `/os/public/human-coaches/videos/{barbell-squat,bent-over-row,shoulder-press}.webm` + `-poster.jpg` | VP8/VP9 WebM | FitnessScape reference clips, **CC BY 3.0** attribution preserved in Coach Studio Provenance tab. Never substituted for human coaches. |
| Legacy 3D Demo Characters (Separate) | Separate existing app modules (`ExerciseAvatarDemo` / `VirtualFitnessWorkspace`) | Procedural / separate demo assets | Kept strictly isolated; never substituted for Nova, Atlas, Kai, Maya, Jade, or Orion. |

---

## 4. Build, Test, and Run Instructions

From the workspace root:

```bash
# Run unit tests (includes human coach registry, coverage matrix, workout reducer, and on-disk media checks)
npx --yes tsx --test os/src/lib/human-coaches.test.ts
npx --yes tsx --test os/src/lib/*.test.ts

# Typecheck + production build
npm run build

# Lint / static verification
npm run lint

# Start dev server on port 3000
npm run dev
```

Key routes for manual inspection:
- Home Dashboard: `/` (shows selected Human Coach card + Onboarding trigger)
- Coach Studio: `/train?tab=coaches` (Stage, Virtual Partners, Offline Packs, Coverage & Provenance)
- Active Workout: `/train?tab=today` (Coordinated HumanCoachStage + Pause/Resume + Set Logging)
- Profile & Companion Picker: `/settings?tab=companion` and `/settings?tab=profile`
- Camera Recording Studio: `/run?tab=gps` (Camera Operating System Studio with `Coach off` / `Coach side` / `Coach below` toggle)

---

## 5. Automated & Browser Verification Summary

- **Unit Tests**: `os/src/lib/human-coaches.test.ts` verifies:
  1. All 6 approved coaches with distinct identity versions and portrait/face files on disk.
  2. Exact matching (`nova` + `squat` + `bodyweight-pulse` resolves `nova-squat-front-v1`; `bodyweight-standard` does NOT falsely return the pulse clip).
  3. Zero fallback substitution across coaches (Atlas/Kai/Maya/Jade/Orion never inherit Nova's video).
  4. 18-cell coverage matrix completeness (`0` standard ready, `1` reviewed alternate preview).
  5. Workout-motion state reducer (`reduceCoachWorkoutPlayback`): set logging never alters playback state, workout pause pauses demo, workout resume respects user-paused demo, exercise switch resets playback to `0`, finish stops playback cleanly.
  6. On-disk existence and non-zero byte verification for Nova's MP4, poster, all 12 portrait/face crops, and all 3 CC BY reference clips.
- **Browser Verification (Headless Chromium)**: Executed against live `http://localhost:3000` covering real `<video>` playback timestamp progression (`t1 < t2`), Pause/Seek/Replay, rapid coach switching, reload persistence, active workout set-logging & pause/resume coordination, Virtual Training Partners, Cache Storage offline pack caching, Camera Studio coexistence, and `390×844` mobile full-body framing with zero console errors.
