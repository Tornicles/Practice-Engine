# Prompt 04 — Virtual Fitness OS: Audit, Competitive Research & Architecture

## 1. Repository & Avatar Compatibility Audit
- **Preserved Prompt 01 Companions**: All 6 companions in `os/src/lib/companions.ts` (`companion_01_strength`..`companion_06_kettlebell`) and `os/src/components/avatar-studio.tsx` remain intact and untouched on `/settings?tab=companion` and `/settings?tab=avatar`.
- **Single Source of Truth**: `EXERCISE_ANIMATION_LIBRARY` (`os/src/lib/virtual-animation-engine.ts`) links 1:1 to all **122 exercises** in `EXERCISE_KNOWLEDGE_CATALOG` (`os/src/lib/exercise-catalog.ts`) — zero duplicate exercise database created.
- **Prompts 02 & 03 Preserved**: GPS Activity Engine, Places/Routes, Segments, BLE GATT parsers, Camera OS, Video Editor, Media Library, and CV/Biomechanics Pose Lab remain intact and integrated directly with Virtual Running/Cycling, Motion Retargeting, and Avatar Video Export.

## 2. 30-Platform Competitive Landscape Synthesis
Synthesized design principles from Zwift, Rouvy, MyWhoosh, Peloton, Apple Fitness+, Fiit, Freeletics, Centr, Nike Training Club, Fitbod, Tempo, Tonal, Supernatural, FitXR, Les Mills VR, Kinomap, RGT/Wahoo SYSTM, Strava, Garmin Virtual Partner, Runna, Samsung Health, Google Fit, Nike Run Club, MapMyRun, Alo Moves, Glo, Ladder, Zing Coach, Future, and Ready Player Me:
- **Zero-paywall core instruction**: Exercise demos, 20 avatars, and 122 animations are never locked behind cosmetics or quests.
- **Strict telemetry honesty**: Unlike gamified cycling/running platforms that mix uncalibrated estimates into leaderboards, StrideForge separates `verified_measured_sensor` / `gps_outdoor_verified` from `manual_simulation_unranked` and withholds cycling watts (`null`) when only a cadence sensor exists.
- **Accessibility & Low-End Reliability**: Procedural 3D-projected 18-bone Canvas2D rendering + 6 quality profiles (`low` through `accessible_simplified`) + automatic thermal/battery downgrade ensure smooth 360° orbit and muscle highlights without WebGL/SwiftShader freezes.

## 3. Rendering & Architecture Decision
- **Active Web/PWA Stack**: TypeScript + TanStack Start + Tailwind + Zustand (`Schema v6`) + 18-bone Standard Humanoid 3D Kinematic Projection (`strideforge-humanoid-18-v1`) rendered onto DPR-scaled HTML5 Canvas2D with painter's depth sorting, cylindrical lighting, equipment props, anatomical muscle highlighting, and 12 perspective 3D environments.
- **Explicit Native Android Boundaries (`requires_hardware` / `requires_integration`)**:
  - `AVA-005`: Native Android Filament / SceneView `.glb` hardware shader pipeline and physical device GPU/thermal benchmarks require Android Studio + physical Android phones.
  - `AR-001`: Native ARCore world plane tracking and depth occlusion require ARCore-supported physical Android hardware; full non-AR 3D Virtual Studio fallback is active.
  - `MP-002`: Local multi-tab `BroadcastChannel` multiplayer runs live in-browser right now; cross-device internet multiplayer follows the documented TLS WebSocket server-authoritative protocol contract and requires a deployed WSS backend.

## 4. Schema Migration `v5 → v6`
Non-destructive migration in `os/src/lib/foundation.ts` preserves all Prompt 01–03 workouts, runs, custom exercises, routes, video projects, and pose reports while backfilling `virtualFitness`, `personalAvatar`, `virtualAssetDownloads`, `digitalTwinSnapshots`, `bodyMeasurements`, `multiplayerRooms`, and `virtualClassesCompletedCount`, plus all 31 Prompt 04 `ApplicationEventType` events.
