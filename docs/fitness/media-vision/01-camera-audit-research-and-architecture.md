# Prompt 03 — Camera Audit, Competitive Synthesis & Camera OS Architecture

## 1. Pre-Implementation Audit (Existing Codebase)
- Inspected existing `/os/src/components/camera-recorder.tsx`, `/os/src/lib/media-vault.ts`, `/os/src/routes/run.tsx`, `/os/src/lib/foundation.ts`, and `/os/src/lib/activity-engine.ts`.
- Preserved all Prompt 01 (122 exercises, 30 programs, 6 companions, Maverick, Food Camera, Timers/Alarms, Trainer Portal) and Prompt 02 (36 sports, independent GPS engine, Google Maps Places/Routes, Segments, PRs, GPX/TCX/FIT, BLE GATT) subsystems intact.
- Upgraded `CURRENT_SCHEMA_VERSION` non-destructively from `4` to `5` (`os/src/lib/foundation.ts`).

## 2. Competitive Benchmark Synthesis
Synthesized fitness camera, telemetry overlay, and CV coaching architectures across Strava, Relive, GoPro Quik, CapCut, Telemetry Overlay, Coach's Eye / OnForm, Tempo, Zing Coach, Kemtai, and MediaPipe Pose Landmarker:
- Clean raw capture is always separated from nondestructive telemetry overlays so athletes can change templates, units, or privacy redaction after recording.
- Simultaneous GPS + Camera lifecycles are decoupled so stopping clips or camera permission failures never disrupt an active GPS or workout session.
- Monocular 2D pose estimation explicitly labels coordinate space (`2d_projected`), enforces visibility/confidence quality gates, and refuses to fabricate metrics when occluded or poorly framed.

## 3. Reusable Camera Operating System (`os/src/lib/camera-os.ts`)
- **15 Fitness Recording Modes**: Running, Walking, Cycling, Hiking, Single Exercise, Full Workout, Set, Form Analysis, Trainer Demo, Educational Tutorial, Progress Photo/Video, Equipment Scanner, Multi-Angle, Social Creator, and Practical Assessment.
- **14-State Recording Lifecycle Machine**: `idle`, `initializing`, `awaiting_permission`, `preview_ready`, `countdown`, `recording`, `paused`, `switching_camera`, `finalizing`, `saved`, `interrupted`, `recovering`, `failed`, `cancelled` with duplicate-start guard and saved-clip preservation.
- **Device Capability Registry**: Dynamically detects `MediaDevices`, `MediaRecorder` codecs, and pause/resume support while honestly marking native Android CameraX features (concurrent dual-lens, 4K HDR10, hardware EIS/OIS) as requiring a native Android build.
- **Simultaneous GPS + Multi-Clip Telemetry Sync**: Aligns multiple clips via `activityRelativeStartMs`, `syncOffsetMs`, trim/speed factors, and Prompt 02 `TelemetryTimeline` while withholding telemetry during GPS signal gaps.
- **Resource Monitoring**: Evaluates storage, battery, and thermal load to gracefully degrade capture resolution and CV frame sampling while prioritizing activity persistence.
- **Unified Media Library (`os/src/lib/media-vault.ts`)**: Local IndexedDB store supporting 11 categories, search, favorites, archiving, storage stats, frame stepping (`±1 frame`), slow-motion (`0.1×–1×`), and revocable media consent grants.
