# Prompt 03 — Computer Vision, Biomechanics, Governance, Acceptance Matrix & Prompt 04 Handover

## 1. On-Device Computer Vision & Biomechanics Engine (`os/src/lib/vision-biomechanics.ts`)
- **ML Model Registry**: Documents MediaPipe Pose Landmarker (Lite/Full, Apache 2.0), MoveNet SinglePose Thunder (Apache 2.0), and StrideForge Equipment Classifier + QR/NFC parser with explicit known limitations and native benchmark status.
- **Pose Quality Safety Gate**: `validatePoseFrameQuality` enforces minimum confidence (`>= 0.62`), landmark visibility (`>= 0.55`), lighting, frame-edge clearance, and body span across standing and floor exercises. Low-quality sequences suspend analysis cleanly instead of fabricating metrics.
- **25-Exercise Vision Registry**: Mapped directly to StrideForge's 122-exercise catalog IDs with confidence-gated auto-recognition (`acceptedAutomatically: false` — user confirms or corrects).
- **Hysteresis Rep Counter & Set Detection**: Exercise-specific state machines suppress jitter, measure 2D projected joint angles (`coordinateSpace: "2d_projected"`), ROM, eccentric/concentric tempo, left-right observable differences, and non-medical fatigue-related slowing.
- **Non-Destructive User Correction**: `applyUserRepCorrection` preserves `originalDetectedReps` alongside `correctedReps` and never fabricates external weights in reconstructed workout proposals.
- **Barbell VBT & Gait/Jump Lab**: `analyzeBarbellTrajectory` withholds `m/s` until explicitly calibrated with a known physical reference (e.g., 450mm Olympic plate). `analyzeRunningGait` explicitly rejects handheld selfie/front angles and withholds ground-contact claims below 60 fps.
- **Equipment Scanner**: Parses `strideforge://equip/...` QR/NFC payloads and user-confirmed equipment checklists directly into Prompt 01 `equipmentProfiles`.

## 2. Pro Video Analysis, Trainer Submissions & Media Access RBAC (`os/src/lib/media-analysis-tools.ts`)
- Persistent non-destructive annotations (`line`, `arrow`, `circle`, `rect`, `angle`, `freehand`, `text`, `path`).
- Historical Comparability Guard flags differing camera angle, frame rate, pose model version, or calibration status.
- Client-to-Trainer Video Submissions enforce explicit consent grants with expiration and instant owner revocation (`canAccessMediaAsset` blocks unauthenticated callers, other athletes, support staff, expired grants, and revoked grants).

## 3. Native Android & Physical Hardware Blockers (Honest Disclosure)
- This workspace runs in a Linux Node.js/TypeScript Web/PWA container without Android Studio, CameraX/Camera2, Media3 hardware encoders, NNAPI/GPU delegate hardware, ARCore, or physical phone cameras/sensors.
- Therefore, native Android CameraX dual-camera capture, hardware HEVC/4K HDR10 encoding, on-device Android thermal/battery endurance benchmarks, and physical gym lighting trials remain explicitly marked as `requires_hardware` / pending physical Android device testing.

## 4. Prompt 04 (Virtual Fitness, Avatars & AR) & Prompt 05 (AI Coaching) Handover Contracts
- Exported contracts in `os/src/lib/camera-os.ts`:
  - `AvatarCameraLayoutContract` & `ArCameraSessionContract` (shared Camera OS ownership for Prompt 04)
  - `VisionAgentPayload`, `MediaAgentToolContract`, and `SportsScienceTelemetryContract` (grounded non-diagnostic inputs for Prompt 05)
- Schema migrated cleanly to `CURRENT_SCHEMA_VERSION = 5` with zero breaking changes to Prompt 01/02 records.
