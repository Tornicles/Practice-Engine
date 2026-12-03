// StrideForge — Prompt 03 Camera Operating System, Device Capability Registry,
// 14-State Recording Lifecycle Machine, 15 Fitness Recording Modes,
// Simultaneous GPS + Multi-Clip Telemetry Sync, Resource Degradation & Prompt 04/05 Contracts.

import type { TelemetryTimeline, TelemetryTimelinePoint } from "./activity-engine";

// ---------------------------------------------------------------------------
// 1. 15 Fitness Recording Modes (Section 09)
// ---------------------------------------------------------------------------

export type CameraRecordingModeId =
  | "running"
  | "walking"
  | "cycling"
  | "hiking"
  | "exercise"
  | "workout"
  | "set"
  | "form_analysis"
  | "trainer_demo"
  | "tutorial"
  | "progress"
  | "equipment_scanner"
  | "multi_angle"
  | "social_content"
  | "practical_assessment";

export type CameraAspectRatio = "9:16" | "1:1" | "16:9" | "original";
export type CameraResolutionPreset = "480p" | "720p" | "1080p" | "1440p" | "4k";
export type CameraFpsPreset = 24 | 25 | 30 | 50 | 60;
export type CameraLensFacing = "user" | "environment";
export type LiveCameraHudLayoutId =
  | "fullscreen"
  | "stats"
  | "mini_map"
  | "split_map"
  | "large_metrics"
  | "minimal"
  | "creator";

export interface CameraRecordingModeSpec {
  id: CameraRecordingModeId;
  label: string;
  shortLabel: string;
  description: string;
  recommendedAspectRatio: CameraAspectRatio;
  recommendedOrientation: "portrait" | "landscape" | "either";
  recommendedFacing: CameraLensFacing;
  defaultCountdownSec: 0 | 3 | 5 | 10;
  defaultHudLayout: LiveCameraHudLayoutId;
  couplesWithGps: boolean;
  couplesWithExercise: boolean;
  defaultMediaCategory:
    | "activity-video"
    | "exercise-video"
    | "workout-video"
    | "trainer-demo"
    | "progress-video"
    | "analysis-video"
    | "client-submission";
  positioningGuidance: string;
  privacyNote: string;
}

export const CAMERA_RECORDING_MODES: Record<CameraRecordingModeId, CameraRecordingModeSpec> = {
  running: {
    id: "running",
    label: "Running Mode",
    shortLabel: "Running",
    description: "Outdoor or treadmill run clips synced to active GPS distance, pace, and splits.",
    recommendedAspectRatio: "9:16",
    recommendedOrientation: "portrait",
    recommendedFacing: "user",
    defaultCountdownSec: 0,
    defaultHudLayout: "stats",
    couplesWithGps: true,
    couplesWithExercise: false,
    defaultMediaCategory: "activity-video",
    positioningGuidance: "Hold steady at chest height or use a gimbal; keep horizon level.",
    privacyNote: "Privacy zones strip home/work coordinates from route overlays, not raw camera surroundings.",
  },
  walking: {
    id: "walking",
    label: "Walking Mode",
    shortLabel: "Walking",
    description: "Low-motion walk diary clips with optional live stats preview.",
    recommendedAspectRatio: "9:16",
    recommendedOrientation: "portrait",
    recommendedFacing: "environment",
    defaultCountdownSec: 0,
    defaultHudLayout: "minimal",
    couplesWithGps: true,
    couplesWithExercise: false,
    defaultMediaCategory: "activity-video",
    positioningGuidance: "Point rear camera ahead or switch to front lens for quick voice check-ins.",
    privacyNote: "Audio is opt-in and clips stay private on-device until exported.",
  },
  cycling: {
    id: "cycling",
    label: "Cycling Mode",
    shortLabel: "Cycling",
    description: "Mount-ready cycling capture linked to speed, grade, elevation, and power.",
    recommendedAspectRatio: "16:9",
    recommendedOrientation: "landscape",
    recommendedFacing: "environment",
    defaultCountdownSec: 3,
    defaultHudLayout: "mini_map",
    couplesWithGps: true,
    couplesWithExercise: false,
    defaultMediaCategory: "activity-video",
    positioningGuidance: "Use a secure handlebar or chest mount; never operate touchscreen while riding in traffic.",
    privacyNote: "Route overlays apply privacy-zone redaction before export.",
  },
  hiking: {
    id: "hiking",
    label: "Hiking & Trail Mode",
    shortLabel: "Hiking",
    description: "Trail highlights and summit clips anchored to elevation and GPS route progress.",
    recommendedAspectRatio: "16:9",
    recommendedOrientation: "landscape",
    recommendedFacing: "environment",
    defaultCountdownSec: 0,
    defaultHudLayout: "split_map",
    couplesWithGps: true,
    couplesWithExercise: false,
    defaultMediaCategory: "activity-video",
    positioningGuidance: "Capture landscape pans slowly (3–5s) for smooth trail recaps.",
    privacyNote: "Avoid filming bystanders without consent on busy trailheads.",
  },
  exercise: {
    id: "exercise",
    label: "Single Exercise Mode",
    shortLabel: "Exercise",
    description: "Record a single exercise linked directly to your 122-exercise library entry.",
    recommendedAspectRatio: "9:16",
    recommendedOrientation: "portrait",
    recommendedFacing: "environment",
    defaultCountdownSec: 5,
    defaultHudLayout: "minimal",
    couplesWithGps: false,
    couplesWithExercise: true,
    defaultMediaCategory: "exercise-video",
    positioningGuidance: "Place phone 2–3 meters away at hip height so head and feet stay fully in frame.",
    privacyNote: "Stored privately in Media Library; linked to exerciseId.",
  },
  workout: {
    id: "workout",
    label: "Full Workout Mode",
    shortLabel: "Workout",
    description: "Capture multi-clip workout footage tied to your active workout session timeline.",
    recommendedAspectRatio: "9:16",
    recommendedOrientation: "either",
    recommendedFacing: "environment",
    defaultCountdownSec: 5,
    defaultHudLayout: "large_metrics",
    couplesWithGps: false,
    couplesWithExercise: true,
    defaultMediaCategory: "workout-video",
    positioningGuidance: "Mount on tripod covering your full mat or rack area with bright front lighting.",
    privacyNote: "Pause/stop clips freely without ending your active workout session.",
  },
  set: {
    id: "set",
    label: "Set Capture Mode",
    shortLabel: "Set",
    description: "Short focused set recording ready for automatic rep counting and tempo review.",
    recommendedAspectRatio: "9:16",
    recommendedOrientation: "portrait",
    recommendedFacing: "environment",
    defaultCountdownSec: 5,
    defaultHudLayout: "minimal",
    couplesWithGps: false,
    couplesWithExercise: true,
    defaultMediaCategory: "exercise-video",
    positioningGuidance: "Use 45° diagonal or pure side profile depending on the lift; keep joints visible.",
    privacyNote: "Source video remains clean; skeleton overlays are rendered non-destructively.",
  },
  form_analysis: {
    id: "form_analysis",
    label: "Form Analysis Mode",
    shortLabel: "Form Lab",
    description: "High-clarity capture tuned for 2D joint angle, ROM, tempo, and bar-path review.",
    recommendedAspectRatio: "16:9",
    recommendedOrientation: "either",
    recommendedFacing: "environment",
    defaultCountdownSec: 5,
    defaultHudLayout: "fullscreen",
    couplesWithGps: false,
    couplesWithExercise: true,
    defaultMediaCategory: "analysis-video",
    positioningGuidance: "Position camera perpendicular to movement plane at hip height on a stationary stand; 60fps preferred where supported.",
    privacyNote: "2D single-camera observations are educational, never medical diagnostics.",
  },
  trainer_demo: {
    id: "trainer_demo",
    label: "Trainer Demonstration Mode",
    shortLabel: "Trainer Demo",
    description: "Record clean exercise demonstrations linked to exercise library entries with optional teleprompter.",
    recommendedAspectRatio: "9:16",
    recommendedOrientation: "either",
    recommendedFacing: "environment",
    defaultCountdownSec: 5,
    defaultHudLayout: "creator",
    couplesWithGps: false,
    couplesWithExercise: true,
    defaultMediaCategory: "trainer-demo",
    positioningGuidance: "Leave 15% headroom for branding overlays; enable mic only when narrating cues.",
    privacyNote: "Teleprompter text stays preview-only and is never burned into raw source footage.",
  },
  tutorial: {
    id: "tutorial",
    label: "Educational Tutorial Mode",
    shortLabel: "Tutorial",
    description: "Structured coaching lessons with Intro, Setup, Demo, Mistakes, and Summary chapters.",
    recommendedAspectRatio: "16:9",
    recommendedOrientation: "landscape",
    recommendedFacing: "user",
    defaultCountdownSec: 3,
    defaultHudLayout: "creator",
    couplesWithGps: false,
    couplesWithExercise: true,
    defaultMediaCategory: "trainer-demo",
    positioningGuidance: "Landscape 16:9 with front illumination and teleprompter enabled at readable scroll pace.",
    privacyNote: "Draft tutorials stay private until explicitly exported or shared.",
  },
  progress: {
    id: "progress",
    label: "Progress Photo & Video Mode",
    shortLabel: "Progress",
    description: "Private-by-default check-in photos and movement videos with optional framing guides.",
    recommendedAspectRatio: "9:16",
    recommendedOrientation: "portrait",
    recommendedFacing: "user",
    defaultCountdownSec: 5,
    defaultHudLayout: "fullscreen",
    couplesWithGps: false,
    couplesWithExercise: false,
    defaultMediaCategory: "progress-video",
    positioningGuidance: "Keep camera distance, lighting, and neutral background consistent across check-ins.",
    privacyNote: "Strictly private on-device by default. StrideForge never scores body appearance.",
  },
  equipment_scanner: {
    id: "equipment_scanner",
    label: "Equipment Scanner Mode",
    shortLabel: "Scanner",
    description: "Identify gym equipment or scan QR/NFC tags to update your equipment profile.",
    recommendedAspectRatio: "16:9",
    recommendedOrientation: "either",
    recommendedFacing: "environment",
    defaultCountdownSec: 0,
    defaultHudLayout: "fullscreen",
    couplesWithGps: false,
    couplesWithExercise: false,
    defaultMediaCategory: "analysis-video",
    positioningGuidance: "Frame one piece of equipment or QR tag cleanly in well-lit view; always confirm detections.",
    privacyNote: "Equipment scans never require uploading gym photos to external servers.",
  },
  multi_angle: {
    id: "multi_angle",
    label: "Multi-Angle Recording Mode",
    shortLabel: "Multi-Angle",
    description: "Capture sequential or synced multi-angle clips for side-by-side technique comparison.",
    recommendedAspectRatio: "16:9",
    recommendedOrientation: "landscape",
    recommendedFacing: "environment",
    defaultCountdownSec: 5,
    defaultHudLayout: "minimal",
    couplesWithGps: false,
    couplesWithExercise: true,
    defaultMediaCategory: "analysis-video",
    positioningGuidance: "Record Angle A (side view) and Angle B (front 45°) with matching distance and lighting.",
    privacyNote: "Two-angle review is not calibrated 3D motion capture.",
  },
  social_content: {
    id: "social_content",
    label: "Social Creator Mode",
    shortLabel: "Creator",
    description: "Vertical 9:16 fitness creator mode with clean capture and ready-to-edit telemetry overlays.",
    recommendedAspectRatio: "9:16",
    recommendedOrientation: "portrait",
    recommendedFacing: "user",
    defaultCountdownSec: 3,
    defaultHudLayout: "creator",
    couplesWithGps: true,
    couplesWithExercise: true,
    defaultMediaCategory: "activity-video",
    positioningGuidance: "Keep primary subject inside the center 4:5 safe area to avoid platform UI overlaps.",
    privacyNote: "Use bystander blur masks and privacy-zone redaction before sharing externally.",
  },
  practical_assessment: {
    id: "practical_assessment",
    label: "Practical Assessment Mode",
    shortLabel: "Assessment",
    description: "Record structured movement demonstrations for trainer review or Prompt 06 academy rubrics.",
    recommendedAspectRatio: "16:9",
    recommendedOrientation: "landscape",
    recommendedFacing: "environment",
    defaultCountdownSec: 5,
    defaultHudLayout: "minimal",
    couplesWithGps: false,
    couplesWithExercise: true,
    defaultMediaCategory: "client-submission",
    positioningGuidance: "Keep full body visible throughout all required reps with unobstructed lighting.",
    privacyNote: "Recording an assessment clip does not represent accredited certification.",
  },
};

export const CAMERA_RECORDING_MODE_LIST: CameraRecordingModeSpec[] = Object.values(CAMERA_RECORDING_MODES);

// ---------------------------------------------------------------------------
// 2. 7 Live Camera HUD Layouts (Section 18)
// ---------------------------------------------------------------------------

export interface LiveCameraHudLayoutSpec {
  id: LiveCameraHudLayoutId;
  label: string;
  description: string;
  showMetrics: boolean;
  showMiniRoute: boolean;
  largeText: boolean;
  showTeleprompterSlot: boolean;
  showSafeFrameGuides: boolean;
}

export const LIVE_CAMERA_HUD_LAYOUTS: Record<LiveCameraHudLayoutId, LiveCameraHudLayoutSpec> = {
  fullscreen: {
    id: "fullscreen",
    label: "Full-Screen Camera",
    description: "Clean uncluttered viewfinder with minimal record state indicator.",
    showMetrics: false,
    showMiniRoute: false,
    largeText: false,
    showTeleprompterSlot: false,
    showSafeFrameGuides: false,
  },
  stats: {
    id: "stats",
    label: "Camera + Stats",
    description: "Compact distance, duration, pace/speed, and HR preview bar.",
    showMetrics: true,
    showMiniRoute: false,
    largeText: false,
    showTeleprompterSlot: false,
    showSafeFrameGuides: false,
  },
  mini_map: {
    id: "mini_map",
    label: "Camera + Mini Route",
    description: "Compact privacy-safe SVG route trace corner overlay alongside live stats.",
    showMetrics: true,
    showMiniRoute: true,
    largeText: false,
    showTeleprompterSlot: false,
    showSafeFrameGuides: false,
  },
  split_map: {
    id: "split_map",
    label: "Split Camera + Route",
    description: "Balanced viewfinder + live telemetry and elevation/route summary strip.",
    showMetrics: true,
    showMiniRoute: true,
    largeText: false,
    showTeleprompterSlot: false,
    showSafeFrameGuides: false,
  },
  large_metrics: {
    id: "large_metrics",
    label: "Large Metrics",
    description: "High-visibility tabular timer and pace readout readable from 2–3m away.",
    showMetrics: true,
    showMiniRoute: false,
    largeText: true,
    showTeleprompterSlot: false,
    showSafeFrameGuides: false,
  },
  minimal: {
    id: "minimal",
    label: "Minimal Distraction",
    description: "Only active timer and framing guide edges for form checks.",
    showMetrics: false,
    showMiniRoute: false,
    largeText: false,
    showTeleprompterSlot: false,
    showSafeFrameGuides: true,
  },
  creator: {
    id: "creator",
    label: "Creator + Safe Frame",
    description: "9:16 social safe-zone guides with optional preview-only teleprompter slot.",
    showMetrics: true,
    showMiniRoute: false,
    largeText: false,
    showTeleprompterSlot: true,
    showSafeFrameGuides: true,
  },
};

// ---------------------------------------------------------------------------
// 3. 14-State Camera Recording Lifecycle Machine (Section 08)
// ---------------------------------------------------------------------------

export type RecordingSessionState =
  | "idle"
  | "initializing"
  | "awaiting_permission"
  | "preview_ready"
  | "countdown"
  | "recording"
  | "paused"
  | "switching_camera"
  | "finalizing"
  | "saved"
  | "interrupted"
  | "recovering"
  | "failed"
  | "cancelled";

export const RECORDING_STATE_TRANSITIONS: Record<RecordingSessionState, RecordingSessionState[]> = {
  idle: ["initializing", "awaiting_permission", "recovering"],
  initializing: ["awaiting_permission", "preview_ready", "failed", "cancelled"],
  awaiting_permission: ["preview_ready", "failed", "cancelled", "idle"],
  preview_ready: ["countdown", "recording", "switching_camera", "idle", "cancelled", "failed"],
  countdown: ["recording", "preview_ready", "cancelled", "interrupted", "failed"],
  recording: ["paused", "switching_camera", "finalizing", "interrupted", "failed"],
  paused: ["recording", "finalizing", "interrupted", "cancelled", "failed"],
  switching_camera: ["preview_ready", "recording", "paused", "failed"],
  finalizing: ["saved", "failed", "interrupted"],
  saved: ["preview_ready", "idle", "countdown", "recording"],
  interrupted: ["recovering", "finalizing", "saved", "failed", "idle"],
  recovering: ["preview_ready", "saved", "failed", "idle"],
  failed: ["idle", "initializing", "preview_ready"],
  cancelled: ["idle", "preview_ready"],
};

export interface RecordingLifecycleSnapshot {
  sessionId: string;
  state: RecordingSessionState;
  mode: CameraRecordingModeId;
  clipIndex: number;
  savedClipIds: string[];
  startedAtMs: number | null;
  pausedAccumulatedMs: number;
  lastError: string | null;
  interruptionReason: string | null;
  duplicateStartBlockedCount: number;
}

export function createRecordingLifecycle(
  sessionId: string,
  mode: CameraRecordingModeId = "workout",
): RecordingLifecycleSnapshot {
  return {
    sessionId,
    state: "idle",
    mode,
    clipIndex: 0,
    savedClipIds: [],
    startedAtMs: null,
    pausedAccumulatedMs: 0,
    lastError: null,
    interruptionReason: null,
    duplicateStartBlockedCount: 0,
  };
}

export function transitionRecordingState(
  current: RecordingLifecycleSnapshot,
  nextState: RecordingSessionState,
  opts?: { nowMs?: number; error?: string; interruptionReason?: string; savedClipId?: string },
): { ok: boolean; snapshot: RecordingLifecycleSnapshot; reason?: string } {
  // Duplicate-start guard: prevent overlapping active recording sessions
  if (
    nextState === "recording" &&
    (current.state === "recording" || current.state === "finalizing")
  ) {
    return {
      ok: false,
      snapshot: {
        ...current,
        duplicateStartBlockedCount: current.duplicateStartBlockedCount + 1,
      },
      reason: `Duplicate recording start rejected while in '${current.state}' state.`,
    };
  }

  const allowed = RECORDING_STATE_TRANSITIONS[current.state] ?? [];
  if (!allowed.includes(nextState)) {
    return {
      ok: false,
      snapshot: current,
      reason: `Invalid camera state transition: '${current.state}' → '${nextState}'.`,
    };
  }

  const nowMs = opts?.nowMs ?? 0;
  const nextSaved =
    opts?.savedClipId && !current.savedClipIds.includes(opts.savedClipId)
      ? [...current.savedClipIds, opts.savedClipId]
      : current.savedClipIds;

  return {
    ok: true,
    snapshot: {
      ...current,
      state: nextState,
      clipIndex:
        nextState === "recording" && current.state !== "paused" && current.state !== "switching_camera"
          ? current.clipIndex + 1
          : current.clipIndex,
      savedClipIds: nextSaved,
      startedAtMs:
        nextState === "recording" && current.startedAtMs === null ? nowMs : current.startedAtMs,
      lastError: nextState === "failed" ? opts?.error ?? "Camera error occurred." : null,
      interruptionReason:
        nextState === "interrupted" ? opts?.interruptionReason ?? "System interruption." : current.interruptionReason,
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Device Capability Detection Registry (Section 07 — Zero Fake Controls)
// ---------------------------------------------------------------------------

export interface CameraCapabilityProfile {
  runtimePlatform: "web_pwa" | "android_native_unavailable";
  hasMediaDevices: boolean;
  hasMediaRecorder: boolean;
  supportedMimeTypes: string[];
  preferredMimeType: string | null;
  supportedResolutions: CameraResolutionPreset[];
  supportedFps: CameraFpsPreset[];
  supportsPauseResume: boolean;
  supportsConcurrentMultiCamera: boolean;
  supportsHardwareStabilizationControl: boolean;
  supportsTorchControl: boolean;
  supportsZoomControl: boolean;
  nativeCameraXStatus: string;
}

export function detectBrowserCameraCapabilities(): CameraCapabilityProfile {
  const isBrowser = typeof window !== "undefined" && typeof navigator !== "undefined";
  const hasMediaDevices = Boolean(isBrowser && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const hasMediaRecorder = Boolean(isBrowser && typeof window.MediaRecorder !== "undefined");

  const candidateMimes = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=h264,opus",
    "video/mp4;codecs=h264,aac",
    "video/webm",
  ];
  const supportedMimeTypes = hasMediaRecorder
    ? candidateMimes.filter((m) => {
        try {
          return window.MediaRecorder.isTypeSupported(m);
        } catch {
          return false;
        }
      })
    : [];

  return {
    runtimePlatform: "web_pwa",
    hasMediaDevices,
    hasMediaRecorder,
    supportedMimeTypes,
    preferredMimeType: supportedMimeTypes[0] ?? null,
    supportedResolutions: hasMediaDevices ? ["480p", "720p", "1080p"] : [],
    supportedFps: hasMediaDevices ? [24, 30, 60] : [],
    supportsPauseResume: hasMediaRecorder && typeof window.MediaRecorder?.prototype?.pause === "function",
    supportsConcurrentMultiCamera: false, // Browsers do not expose CameraX concurrent dual-lens API
    supportsHardwareStabilizationControl: false, // Requires native Android CameraX / Camera2 EIS/OIS control
    supportsTorchControl: false, // Only enabled dynamically when an active VideoTrack reports torch capability
    supportsZoomControl: false, // Only enabled dynamically when an active VideoTrack reports zoom capability
    nativeCameraXStatus:
      "Web/PWA runtime uses MediaDevices + MediaRecorder. Native Android CameraX/Camera2 (dual-camera, 4K HDR10, EIS/OIS, hardware HEVC/Media3) requires native Android build on physical hardware.",
  };
}

// ---------------------------------------------------------------------------
// 5. Camera Configuration, Resource Monitoring & Graceful Degradation (Section 12)
// ---------------------------------------------------------------------------

export interface CameraRecordingConfig {
  mode: CameraRecordingModeId;
  facing: CameraLensFacing;
  resolution: CameraResolutionPreset;
  fps: CameraFpsPreset;
  aspectRatio: CameraAspectRatio;
  countdownSec: 0 | 3 | 5 | 10;
  includeAudio: boolean;
  mirrorFrontOnSave: boolean;
  hudLayout: LiveCameraHudLayoutId;
  continueVideoDuringActivityPause: boolean;
  showPositioningGrid: boolean;
  teleprompterEnabled: boolean;
}

export function createDefaultCameraConfig(mode: CameraRecordingModeId = "workout"): CameraRecordingConfig {
  const spec = CAMERA_RECORDING_MODES[mode];
  return {
    mode,
    facing: spec.recommendedFacing,
    resolution: "720p",
    fps: 30,
    aspectRatio: spec.recommendedAspectRatio,
    countdownSec: spec.defaultCountdownSec,
    includeAudio: false, // Silent-by-default privacy guarantee
    mirrorFrontOnSave: false, // Keep text/orientation readable unless user opts in
    hudLayout: spec.defaultHudLayout,
    continueVideoDuringActivityPause: false,
    showPositioningGrid: true,
    teleprompterEnabled: mode === "trainer_demo" || mode === "tutorial",
  };
}

export function resolutionToConstraints(res: CameraResolutionPreset): { width: number; height: number } {
  switch (res) {
    case "480p":
      return { width: 854, height: 480 };
    case "720p":
      return { width: 1280, height: 720 };
    case "1080p":
      return { width: 1920, height: 1080 };
    case "1440p":
      return { width: 2560, height: 1440 };
    case "4k":
      return { width: 3840, height: 2160 };
  }
}

export function estimateRecordingStorageMbPerMin(
  resolution: CameraResolutionPreset,
  fps: CameraFpsPreset,
): number {
  const baseMbps: Record<CameraResolutionPreset, number> = {
    "480p": 2.5,
    "720p": 5.5,
    "1080p": 11,
    "1440p": 18,
    "4k": 34,
  };
  const fpsFactor = fps >= 50 ? 1.45 : fps <= 25 ? 0.85 : 1.0;
  // Mbps * 60s / 8 bits = MB/min
  return Math.round(((baseMbps[resolution] * fpsFactor * 60) / 8) * 10) / 10;
}

export type ThermalSeverity = "nominal" | "moderate" | "elevated" | "critical";

export interface CameraResourceAssessment {
  canStartRecording: boolean;
  recommendedResolution: CameraResolutionPreset;
  recommendedCvFps: number;
  disablePreviewEffects: boolean;
  estimatedMinutesRemaining: number | null;
  warnings: string[];
  degradationActions: string[];
}

export function evaluateCameraResources(input: {
  storageFreeMb: number | null;
  batteryPct: number | null;
  thermalLevel: ThermalSeverity;
  requestedResolution: CameraResolutionPreset;
  requestedFps: CameraFpsPreset;
  gpsActive: boolean;
  cvActive: boolean;
}): CameraResourceAssessment {
  const warnings: string[] = [];
  const degradationActions: string[] = [];
  let recommendedResolution = input.requestedResolution;
  let recommendedCvFps = input.cvActive ? 15 : 0;
  let disablePreviewEffects = false;
  let canStartRecording = true;

  const mbPerMin = estimateRecordingStorageMbPerMin(input.requestedResolution, input.requestedFps);
  const estimatedMinutesRemaining =
    input.storageFreeMb !== null ? Math.max(0, Math.floor(input.storageFreeMb / Math.max(1, mbPerMin))) : null;

  if (input.storageFreeMb !== null && input.storageFreeMb < 120) {
    canStartRecording = false;
    warnings.push("Critically low local storage (<120 MB). Free up media cache before recording.");
    degradationActions.push("Block new recording; preserve existing finalized clips and GPS activity.");
  } else if (input.storageFreeMb !== null && input.storageFreeMb < 500) {
    warnings.push("Low local storage (<500 MB). Dropping capture target to 720p to prevent truncation.");
    if (recommendedResolution === "1080p" || recommendedResolution === "1440p" || recommendedResolution === "4k") {
      recommendedResolution = "720p";
      degradationActions.push("Downscale video capture to 720p.");
    }
  }

  if (input.thermalLevel === "critical") {
    canStartRecording = false;
    disablePreviewEffects = true;
    recommendedCvFps = 0;
    warnings.push("Critical thermal load. Pausing camera recording to protect active GPS/workout data.");
    degradationActions.push("Halt camera capture; prioritize activity persistence.");
  } else if (input.thermalLevel === "elevated") {
    disablePreviewEffects = true;
    recommendedCvFps = input.cvActive ? 8 : 0;
    if (recommendedResolution === "4k" || recommendedResolution === "1440p" || recommendedResolution === "1080p") {
      recommendedResolution = "720p";
    }
    warnings.push("Elevated device temperature: lowering pose inference rate and disabling preview FX.");
    degradationActions.push("Reduce CV frame sampling to 8 fps and disable non-essential preview shaders.");
  } else if (input.thermalLevel === "moderate" && input.gpsActive && input.cvActive) {
    recommendedCvFps = 12;
    degradationActions.push("Cap pose sampling to 12 fps while GPS + camera run concurrently.");
  }

  if (input.batteryPct !== null && input.batteryPct <= 15) {
    disablePreviewEffects = true;
    warnings.push("Battery at 15% or lower. Consider stopping video capture to keep GPS/workout tracking alive.");
    degradationActions.push("Recommend audio-only or GPS-only mode; protect workout persistence.");
  }

  return {
    canStartRecording,
    recommendedResolution,
    recommendedCvFps,
    disablePreviewEffects,
    estimatedMinutesRemaining,
    warnings,
    degradationActions,
  };
}

// ---------------------------------------------------------------------------
// 6. Simultaneous GPS + Multi-Clip Telemetry Synchronization (Sections 13–17)
// ---------------------------------------------------------------------------

export interface ActivityMediaSyncLink {
  clipId: string;
  recordingSessionId: string;
  userId: string;
  activitySessionId?: string;
  workoutSessionId?: string;
  exerciseId?: string;
  clipIndexInSession: number;
  activityRelativeStartMs: number;
  activityRelativeEndMs: number;
  videoDurationMs: number;
  syncOffsetMs: number;
  playbackSpeedFactor: number;
  activityWasPausedDuringClip: boolean;
  capturedAtIso: string;
}

export interface SynchronizedVideoTelemetrySample {
  videoTimeMs: number;
  activityRelativeMs: number;
  matchedPoint: TelemetryTimelinePoint | null;
  inGpsGap: boolean;
  inOutOfRange: boolean;
  telemetryNote: string | null;
}

/**
 * Aligns a video clip timestamp (possibly trimmed, speed-adjusted, or offset)
 * against an authoritative Prompt 02 TelemetryTimeline WITHOUT mutating the
 * activity timeline and WITHOUT fabricating missing telemetry across GPS gaps.
 */
export function alignVideoTimeToTelemetry(params: {
  videoTimeMs: number;
  link: ActivityMediaSyncLink;
  timeline: TelemetryTimeline;
  trimStartMs?: number;
}): SynchronizedVideoTelemetrySample {
  const trimStart = Math.max(0, params.trimStartMs ?? 0);
  const speed = Math.max(0.1, params.link.playbackSpeedFactor || 1);
  const sourceVideoMs = trimStart + params.videoTimeMs * speed;
  const activityRelativeMs = Math.round(
    params.link.activityRelativeStartMs + sourceVideoMs + params.link.syncOffsetMs,
  );
  const targetMonotonicMs = params.timeline.startedMonotonicMs + activityRelativeMs;

  if (params.timeline.points.length === 0) {
    return {
      videoTimeMs: params.videoTimeMs,
      activityRelativeMs,
      matchedPoint: null,
      inGpsGap: false,
      inOutOfRange: true,
      telemetryNote: "No telemetry points available for this activity.",
    };
  }

  const first = params.timeline.points[0];
  const last = params.timeline.points[params.timeline.points.length - 1];
  if (targetMonotonicMs < first.monotonicMs - 3000 || targetMonotonicMs > last.monotonicMs + 3000) {
    return {
      videoTimeMs: params.videoTimeMs,
      activityRelativeMs,
      matchedPoint: null,
      inGpsGap: false,
      inOutOfRange: true,
      telemetryNote: "Video timestamp lies outside recorded activity window.",
    };
  }

  // Check GPS gap overlap strictly using wall-clock range
  const targetWallMs = params.timeline.startedWallClockMs + activityRelativeMs;
  const overlappingGap = params.timeline.gaps.find(
    (g) => targetWallMs >= g.startedAtMs && targetWallMs <= g.endedAtMs,
  );
  if (overlappingGap) {
    return {
      videoTimeMs: params.videoTimeMs,
      activityRelativeMs,
      matchedPoint: null,
      inGpsGap: true,
      inOutOfRange: false,
      telemetryNote: "GPS signal gap at this moment — telemetry withheld rather than fabricated.",
    };
  }

  // Find nearest point within 10s tolerance (binary/linear scan)
  let nearest: TelemetryTimelinePoint | null = null;
  let bestDelta = Infinity;
  for (const pt of params.timeline.points) {
    const delta = Math.abs(pt.monotonicMs - targetMonotonicMs);
    if (delta < bestDelta) {
      bestDelta = delta;
      nearest = pt;
    }
  }

  if (!nearest || bestDelta > 15_000) {
    return {
      videoTimeMs: params.videoTimeMs,
      activityRelativeMs,
      matchedPoint: null,
      inGpsGap: true,
      inOutOfRange: false,
      telemetryNote: "No telemetry sample within 15s of video frame.",
    };
  }

  return {
    videoTimeMs: params.videoTimeMs,
    activityRelativeMs,
    matchedPoint: nearest,
    inGpsGap: false,
    inOutOfRange: false,
    telemetryNote: null,
  };
}

// ---------------------------------------------------------------------------
// 7. External & Multi-Camera Capability Registry (Section 19 — Honest Status)
// ---------------------------------------------------------------------------

export interface ExternalCameraAdapterRecord {
  id: string;
  vendor: string;
  transport: "usb_uvc" | "wifi_direct" | "bluetooth_remote" | "local_file_import";
  supportStatus: "supported_via_import" | "browser_conditional" | "requires_native_sdk";
  honestNote: string;
}

export const EXTERNAL_CAMERA_REGISTRY: ExternalCameraAdapterRecord[] = [
  {
    id: "cam-usb-uvc",
    vendor: "USB / External Webcam (UVC)",
    transport: "usb_uvc",
    supportStatus: "browser_conditional",
    honestNote: "Selectable via MediaDevices enumerateDevices() when connected and permitted by OS/browser.",
  },
  {
    id: "cam-action-import",
    vendor: "GoPro / DJI / Insta360 Clip Import",
    transport: "local_file_import",
    supportStatus: "supported_via_import",
    honestNote: "Import MP4/WebM clips into the Media Library and align with GPX/Activity telemetry via manual sync offset.",
  },
  {
    id: "cam-vendor-live",
    vendor: "Action Camera Live Wi-Fi / BLE Remote SDK",
    transport: "wifi_direct",
    supportStatus: "requires_native_sdk",
    honestNote: "Direct vendor Wi-Fi/BLE camera control requires native Android SDK + vendor hardware validation.",
  },
  {
    id: "cam-dual-concurrent",
    vendor: "Concurrent Dual-Lens (Front + Rear)",
    transport: "bluetooth_remote",
    supportStatus: "requires_native_sdk",
    honestNote: "Simultaneous front+rear recording requires Android CameraX concurrent camera support on verified hardware.",
  },
];

// ---------------------------------------------------------------------------
// 8. Prompt 04 & Prompt 05 Integration Contracts (Sections 147–151)
// ---------------------------------------------------------------------------

export interface AvatarCameraLayoutContract {
  companionId: string;
  cameraSessionId: string;
  splitLayout: "side_by_side" | "picture_in_picture" | "mirror_coach";
  poseStreamEnabled: boolean;
  cameraOwnership: "shared_camera_os";
}

export interface ArCameraSessionContract {
  sessionId: string;
  requiresNativeArCore: true;
  webXrSupported: boolean;
  cameraOwnership: "shared_camera_os";
  statusNote: string;
}

export interface VisionAgentPayload {
  reportId: string;
  userId: string;
  exerciseId: string;
  modelVersion: string;
  detectedReps: number;
  userCorrectedReps?: number;
  confidence: number;
  coordinateSpace: "2d_projected";
  observableMetrics: {
    avgRomDeg?: number;
    avgTempoSec?: number;
    leftRightDiffDeg?: number;
    fatigueSlowingDetected: boolean;
  };
  limitations: string[];
  disclaimer: "Educational movement observation only; not medical diagnosis.";
}

export interface MediaAgentToolContract {
  toolId: "create_recap" | "apply_overlay_template" | "generate_chapters" | "suggest_captions";
  requiresUserReview: true;
  groundedInVerifiedSessionId: string;
  neverFabricatesMetrics: true;
}

export interface SportsScienceTelemetryContract {
  activitySessionId?: string;
  workoutSessionId?: string;
  poseReportId?: string;
  vbtCalibrated: boolean;
  meanVelocityMs?: number;
  velocityLossPct?: number;
  cadenceSpm?: number;
  recordedAtIso: string;
}
