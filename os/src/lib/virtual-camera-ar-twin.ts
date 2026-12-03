// StrideForge — Prompt 04 Virtual Fitness OS:
// Camera + Avatar Motion Retargeting, Virtual Mirror, Avatar Video Export Bridge,
// AR Fitness Capability Detection & Safety Checklist, Digital Fitness Twin Engine,
// Optional Body Scanning with Explicit Consent, Gamification & Quests,
// Cross-Device / Android TV Contracts, and Prompt 05/06/07 Handover Contracts.

import type { Skeleton3DPose, Vec3 } from "./virtual-animation-engine";
import type { PoseFrame, MovementAnalysisReport } from "./vision-biomechanics";
import type { FitnessGoalRecord } from "./programs-and-sessions";
import type { RunSession, UserProfile, WeightEntry, WorkoutSession } from "./types";
import { createVideoProject, type VideoProject } from "./video-studio";

// ---------------------------------------------------------------------------
// 1. Human-to-Avatar Motion Retargeting & Virtual Mirror (Sections 70–75)
// ---------------------------------------------------------------------------

export interface RetargetedAvatarResult {
  pose: Skeleton3DPose | null;
  status: "active" | "low_confidence_held" | "occluded_paused";
  avgConfidence: number;
  visibleLandmarkRatio: number;
  disclosure: string;
}

const MIN_RETARGET_CONFIDENCE = 0.6;

/**
 * Maps a normalized 2D camera PoseFrame (from Prompt 03 CV engine) onto the
 * Standard 18-Bone Humanoid 3D Skeleton with temporal smoothing.
 * Enforces Section 71: when landmarks are occluded or confidence < 0.60,
 * holds the last reliable pose (or returns null) and NEVER fabricates hidden limb angles.
 */
export function retargetPoseFrameToAvatar(
  frame: PoseFrame | null,
  previousPose: Skeleton3DPose | null,
  smoothingAlpha = 0.35,
): RetargetedAvatarResult {
  if (!frame || !frame.landmarks) {
    return {
      pose: previousPose,
      status: "occluded_paused",
      avgConfidence: 0,
      visibleLandmarkRatio: 0,
      disclosure: "Camera landmarks unavailable — avatar held in neutral/last safe pose.",
    };
  }

  const requiredKeys = [
    "nose",
    "left_shoulder",
    "right_shoulder",
    "left_elbow",
    "right_elbow",
    "left_wrist",
    "right_wrist",
    "left_hip",
    "right_hip",
    "left_knee",
    "right_knee",
    "left_ankle",
    "right_ankle",
  ] as const;

  let confSum = 0;
  let visibleCount = 0;
  for (const k of requiredKeys) {
    const lm = frame.landmarks[k];
    if (lm && lm.visibility >= MIN_RETARGET_CONFIDENCE) {
      visibleCount += 1;
      confSum += lm.visibility;
    } else if (lm) {
      confSum += lm.visibility;
    }
  }
  const avgConfidence = Math.round((confSum / requiredKeys.length) * 100) / 100;
  const visibleRatio = Math.round((visibleCount / requiredKeys.length) * 100) / 100;

  if (avgConfidence < MIN_RETARGET_CONFIDENCE || visibleRatio < 0.7) {
    return {
      pose: previousPose,
      status: visibleRatio < 0.45 ? "occluded_paused" : "low_confidence_held",
      avgConfidence,
      visibleLandmarkRatio: visibleRatio,
      disclosure:
        "Tracking confidence below 0.60 or body partially occluded — holding last verified pose rather than inventing limb motion.",
    };
  }

  // Convert normalized [0..1] camera frame coords into centered metric space (y=0 floor, ~1.72m tall)
  const mapPt = (key: (typeof requiredKeys)[number], zHint = 0): Vec3 => {
    const lm = frame.landmarks[key]!;
    return {
      x: (lm.x - 0.5) * 1.65,
      y: Math.max(0.03, (1 - lm.y) * 1.78),
      z: zHint,
    };
  };

  const mid = (a: Vec3, b: Vec3): Vec3 => ({
    x: (a.x + b.x) * 0.5,
    y: (a.y + b.y) * 0.5,
    z: (a.z + b.z) * 0.5,
  });

  const sL = mapPt("left_shoulder", 0.02);
  const sR = mapPt("right_shoulder", 0.02);
  const hL = mapPt("left_hip", 0);
  const hR = mapPt("right_hip", 0);
  const pelvis = mid(hL, hR);
  const chest = mid(sL, sR);
  const spine = mid(pelvis, chest);
  const head = mapPt("nose", 0.06);
  const neck = mid(chest, head);

  const rawJoints: Skeleton3DPose["joints"] = {
    root: { x: pelvis.x, y: 0, z: pelvis.z },
    pelvis,
    spine,
    chest,
    neck,
    head,
    shoulderL: sL,
    upperArmL: mapPt("left_elbow", 0.04),
    forearmL: mapPt("left_wrist", 0.08),
    handL: mapPt("left_wrist", 0.09),
    shoulderR: sR,
    upperArmR: mapPt("right_elbow", 0.04),
    forearmR: mapPt("right_wrist", 0.08),
    handR: mapPt("right_wrist", 0.09),
    thighL: mapPt("left_knee", 0.05),
    shinL: mapPt("left_ankle", 0),
    footL: { ...mapPt("left_ankle", 0.09), y: Math.max(0.02, mapPt("left_ankle", 0).y - 0.03) },
    thighR: mapPt("right_knee", 0.05),
    shinR: mapPt("right_ankle", 0),
    footR: { ...mapPt("right_ankle", 0.09), y: Math.max(0.02, mapPt("right_ankle", 0).y - 0.03) },
  };

  const alpha = Math.max(0.1, Math.min(1, smoothingAlpha));
  const smoothedJoints = {} as Skeleton3DPose["joints"];
  for (const k of Object.keys(rawJoints) as (keyof Skeleton3DPose["joints"])[]) {
    if (previousPose?.joints[k]) {
      const p = previousPose.joints[k];
      const n = rawJoints[k];
      smoothedJoints[k] = {
        x: p.x + (n.x - p.x) * alpha,
        y: p.y + (n.y - p.y) * alpha,
        z: p.z + (n.z - p.z) * alpha,
      };
    } else {
      smoothedJoints[k] = rawJoints[k];
    }
  }

  return {
    pose: {
      joints: smoothedJoints,
      phaseLabel: "Live Camera Retarget",
      phaseKey: "concentric",
      normalizedCycle01: 0.5,
      equipment: "none",
    },
    status: "active",
    avgConfidence,
    visibleLandmarkRatio: visibleRatio,
    disclosure: "2D camera landmarks retargeted with smoothing; depth axis estimated conservatively.",
  };
}

/** Bridges an Avatar Coaching / Virtual Mirror session into Prompt 03's nondestructive Video Studio. */
export function createAvatarVideoProjectFromSession(params: {
  projectId: string;
  title: string;
  avatarName: string;
  exerciseName: string;
  createdAtIso: string;
}): VideoProject {
  return createVideoProject({
    id: params.projectId,
    name: `${params.title} · ${params.avatarName}`,
    aspectRatio: "9:16",
    overlayTemplateId: "running_performance",
    createdAt: params.createdAtIso,
    clips: [
      {
        id: `clip-${params.projectId}-1`,
        sourceMediaId: `avatar-demo-${params.projectId}`,
        label: `${params.avatarName} · ${params.exerciseName} Demo`,
        sourceDurationSec: 12,
        trimStartSec: 0,
        trimEndSec: 10,
        speed: 1,
        rotationDeg: 0,
        flipHorizontal: false,
        muted: true,
        volume: 0,
        fadeInSec: 0.3,
        fadeOutSec: 0.3,
        transitionAfter: "none",
      },
    ],
  });
}

// ---------------------------------------------------------------------------
// 2. AR Fitness Capability Detection, Safety & Camera Coordination (Sections 76–82)
// ---------------------------------------------------------------------------

export interface ArCapabilityReport {
  supportedInCurrentRuntime: boolean;
  webXrSessionApiPresent: boolean;
  cameraApiPresent: boolean;
  nativeArcoreStatus: "requires_android_hardware_and_arcore_sdk";
  recommendedMode: "webxr_ar_experimental" | "virtual_studio_fallback";
  reason: string;
}

export function detectArCapabilities(): ArCapabilityReport {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      supportedInCurrentRuntime: false,
      webXrSessionApiPresent: false,
      cameraApiPresent: false,
      nativeArcoreStatus: "requires_android_hardware_and_arcore_sdk",
      recommendedMode: "virtual_studio_fallback",
      reason: "Server-side environment — native ARCore plane detection requires an ARCore-supported Android phone.",
    };
  }
  const nav = navigator as Navigator & { xr?: { isSessionSupported?: (mode: string) => Promise<boolean> } };
  const hasXr = Boolean(nav.xr && typeof nav.xr.isSessionSupported === "function");
  const hasCam = Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function");
  return {
    supportedInCurrentRuntime: hasXr,
    webXrSessionApiPresent: hasXr,
    cameraApiPresent: hasCam,
    nativeArcoreStatus: "requires_android_hardware_and_arcore_sdk",
    recommendedMode: hasXr ? "webxr_ar_experimental" : "virtual_studio_fallback",
    reason: hasXr
      ? "WebXR API detected; plane detection depends on mobile browser ARCore backing. Non-AR Virtual Studio remains available anytime."
      : "This browser/device does not expose WebXR immersive-ar or native ARCore. Using full interactive 3D Virtual Studio fallback.",
  };
}

export interface ArSafetyChecklistItem {
  id: string;
  label: string;
  required: boolean;
}

export const AR_SAFETY_CHECKLIST: readonly ArSafetyChecklistItem[] = [
  { id: "clear_floor", label: "Floor space is clear of furniture, rugs, and tripping hazards (2m × 2m).", required: true },
  { id: "good_lighting", label: "Room lighting is bright enough to see surroundings clearly.", required: true },
  { id: "no_walking_blind", label: "I will stay aware of real surroundings rather than staring only at the screen.", required: true },
];

export function evaluateArReadiness(params: {
  capability: ArCapabilityReport;
  checkedSafetyIds: string[];
  cameraCurrentlyInUseByCvOrRecorder: boolean;
}): { canLaunchAr: boolean; fallbackMode: "virtual_studio"; blockers: string[] } {
  const blockers: string[] = [];
  if (!params.capability.supportedInCurrentRuntime) {
    blockers.push("ARCore / WebXR immersive-ar is unavailable on this device.");
  }
  if (params.cameraCurrentlyInUseByCvOrRecorder) {
    blockers.push("Camera is currently reserved by Prompt 03 Recorder/CV Pose; release camera before starting AR.");
  }
  const missingSafety = AR_SAFETY_CHECKLIST.filter(
    (item) => item.required && !params.checkedSafetyIds.includes(item.id),
  );
  if (missingSafety.length > 0) {
    blockers.push(`Confirm ${missingSafety.length} AR spatial safety check(s) before entering AR.`);
  }
  return {
    canLaunchAr: blockers.length === 0,
    fallbackMode: "virtual_studio",
    blockers,
  };
}

// ---------------------------------------------------------------------------
// 3. Digital Fitness Twin Engine (Sections 83–90)
// ---------------------------------------------------------------------------

export interface DigitalFitnessTwinSnapshot {
  id: string;
  capturedAtIso: string;
  sourceLabel: "recorded_training_data";
  workoutsCompletedCount: number;
  totalWorkoutMinutes: number;
  totalStrengthVolumeKg: number;
  runsCompletedCount: number;
  totalRunDistanceKm: number;
  latestWeightKg: number | null;
  weightTrendDeltaKg: number | null;
  activeGoalsCount: number;
  poseReportsCount: number;
  muscleTrainingCounts: Record<string, number>;
  bodyFatPct: null; // NEVER fabricated! Remains null unless explicitly imported from a calibrated medical/DEXA source
  recoveryScore: null; // NEVER fabricated!
  honestyDisclosure: string;
  milestoneSummary: string;
}

/**
 * Aggregates ONLY genuine recorded workouts, runs, weigh-ins, goals, and pose reports
 * into a structured Digital Fitness Twin snapshot. Zero fabricated physiology!
 */
export function buildDigitalFitnessTwinSnapshot(params: {
  id: string;
  capturedAtIso: string;
  profile: UserProfile;
  workoutSessions: WorkoutSession[];
  runSessions: RunSession[];
  weightLog: WeightEntry[];
  fitnessGoals: FitnessGoalRecord[];
  poseReports: MovementAnalysisReport[];
  exerciseMuscleLookup: (exerciseId: string) => string[];
}): DigitalFitnessTwinSnapshot {
  const workouts = params.workoutSessions ?? [];
  const runs = params.runSessions ?? [];
  const weights = [...(params.weightLog ?? [])].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  const totalWorkoutMinutes = workouts.reduce((sum, w) => sum + Math.max(0, w.minutes || 0), 0);
  const totalStrengthVolumeKg = Math.round(
    workouts.reduce((sum, w) => sum + Math.max(0, w.totalVolumeKg ?? 0), 0),
  );
  const totalRunDistanceKm = Math.round(
    runs.reduce((sum, r) => sum + Math.max(0, r.distanceKm || 0), 0) * 10,
  ) / 10;

  const latestWeightKg = weights.length > 0 ? weights[weights.length - 1].weightKg : params.profile.weightKg ?? null;
  const weightTrendDeltaKg =
    weights.length >= 2
      ? Math.round((weights[weights.length - 1].weightKg - weights[0].weightKg) * 10) / 10
      : null;

  const muscleTrainingCounts: Record<string, number> = {};
  for (const w of workouts) {
    for (const log of w.setLogs ?? []) {
      const completedSets = log.sets.filter((s) => s.done).length;
      if (completedSets <= 0) continue;
      const muscles = params.exerciseMuscleLookup(log.exerciseId);
      for (const m of muscles) {
        muscleTrainingCounts[m] = (muscleTrainingCounts[m] ?? 0) + completedSets;
      }
    }
  }

  const activeGoalsCount = (params.fitnessGoals ?? []).filter((g) => g.status === "active").length;
  const poseReportsCount = (params.poseReports ?? []).length;

  return {
    id: params.id,
    capturedAtIso: params.capturedAtIso,
    sourceLabel: "recorded_training_data",
    workoutsCompletedCount: workouts.length,
    totalWorkoutMinutes,
    totalStrengthVolumeKg,
    runsCompletedCount: runs.length,
    totalRunDistanceKm,
    latestWeightKg,
    weightTrendDeltaKg,
    activeGoalsCount,
    poseReportsCount,
    muscleTrainingCounts,
    bodyFatPct: null,
    recoveryScore: null,
    honestyDisclosure:
      "Digital Fitness Twin reflects ONLY your recorded workouts, runs, weigh-ins, goals, and pose analyses. Body-fat % and clinical recovery scores are intentionally omitted rather than invented.",
    milestoneSummary: `${workouts.length} workouts · ${totalRunDistanceKm} km logged · ${totalStrengthVolumeKg.toLocaleString()} kg volume`,
  };
}

// ---------------------------------------------------------------------------
// 4. Optional Body Scanning & Manual Measurements (Sections 91–94)
// ---------------------------------------------------------------------------

export interface BodyScanConsentState {
  explicitOptIn: boolean;
  understandsNonMedicalEstimate: boolean;
  understandsPrivateLocalStorage: boolean;
  understandsDeleteAnytime: boolean;
}

export interface BodyMeasurementRecord {
  id: string;
  recordedAtIso: string;
  method: "manual_tape_measurement" | "camera_silhouette_estimate";
  heightCm: number;
  waistCm?: number;
  chestCm?: number;
  hipCm?: number;
  armCm?: number;
  thighCm?: number;
  uncertaintyRangeCm: string;
  calibrationNote: string;
  rawImagesDeleted: boolean;
  privacyScope: "private_local_only";
}

export function validateBodyScanConsent(consent: BodyScanConsentState): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!consent.explicitOptIn) missing.push("Explicit opt-in required.");
  if (!consent.understandsNonMedicalEstimate) missing.push("Non-medical estimate disclosure must be acknowledged.");
  if (!consent.understandsPrivateLocalStorage) missing.push("Private local-only storage notice must be confirmed.");
  if (!consent.understandsDeleteAnytime) missing.push("Deletion control confirmation required.");
  return { ok: missing.length === 0, missing };
}

export function createBodyMeasurementRecord(params: {
  id: string;
  method: BodyMeasurementRecord["method"];
  heightCm: number;
  waistCm?: number;
  chestCm?: number;
  hipCm?: number;
  armCm?: number;
  thighCm?: number;
  recordedAtIso: string;
  consent?: BodyScanConsentState;
}): { ok: boolean; record?: BodyMeasurementRecord; error?: string } {
  if (params.method === "camera_silhouette_estimate") {
    if (!params.consent) {
      return { ok: false, error: "Camera body scan requires explicit multi-step consent." };
    }
    const check = validateBodyScanConsent(params.consent);
    if (!check.ok) {
      return { ok: false, error: check.missing.join(" ") };
    }
  }
  if (params.heightCm < 110 || params.heightCm > 240) {
    return { ok: false, error: "Height must be between 110 cm and 240 cm for calibration." };
  }
  return {
    ok: true,
    record: {
      id: params.id,
      recordedAtIso: params.recordedAtIso,
      method: params.method,
      heightCm: params.heightCm,
      waistCm: params.waistCm,
      chestCm: params.chestCm,
      hipCm: params.hipCm,
      armCm: params.armCm,
      thighCm: params.thighCm,
      uncertaintyRangeCm:
        params.method === "camera_silhouette_estimate"
          ? "±2.5 to ±4.0 cm (non-medical visual estimate)"
          : "±0.5 cm (user tape entry)",
      calibrationNote:
        params.method === "camera_silhouette_estimate"
          ? "Requires level camera, 2.5m distance, neutral lighting, and known height calibration."
          : "User-entered manual tape measurement.",
      rawImagesDeleted: true,
      privacyScope: "private_local_only",
    },
  };
}

// ---------------------------------------------------------------------------
// 5. Gamification, Cosmetics & 8 Optional Fitness Quests (Sections 95–98)
// ---------------------------------------------------------------------------

export interface VirtualFitnessQuest {
  id: string;
  title: string;
  description: string;
  metric: "workouts" | "runs_km" | "virtual_classes" | "pose_checks" | "twin_snapshots";
  targetValue: number;
  rewardXp: number;
  rewardCosmeticLabel: string;
  essentialFeatureLocked: false; // NEVER locks core exercise demonstrations!
}

export const VIRTUAL_FITNESS_QUESTS: readonly VirtualFitnessQuest[] = [
  {
    id: "quest-consistency-3",
    title: "Consistency Foundation",
    description: "Complete 3 logged strength or bodyweight workouts.",
    metric: "workouts",
    targetValue: 3,
    rewardXp: 40,
    rewardCosmeticLabel: "Ember Accent Jersey Trim",
    essentialFeatureLocked: false,
  },
  {
    id: "quest-strength-10",
    title: "Ten-Session Builder",
    description: "Accumulate 10 completed workouts in your training history.",
    metric: "workouts",
    targetValue: 10,
    rewardXp: 80,
    rewardCosmeticLabel: "Championship Arena Spotlight Theme",
    essentialFeatureLocked: false,
  },
  {
    id: "quest-run-15k",
    title: "15 km Endurance Milestone",
    description: "Log 15 total km of outdoor or verified treadmill runs.",
    metric: "runs_km",
    targetValue: 15,
    rewardXp: 60,
    rewardCosmeticLabel: "Solar Visor Accessory",
    essentialFeatureLocked: false,
  },
  {
    id: "quest-run-50k",
    title: "50 km Trail & Track Explorer",
    description: "Accumulate 50 total km across running sessions.",
    metric: "runs_km",
    targetValue: 50,
    rewardXp: 120,
    rewardCosmeticLabel: "Alpine Summit Backdrop Accent",
    essentialFeatureLocked: false,
  },
  {
    id: "quest-virtual-class-1",
    title: "First Virtual Class",
    description: "Launch and complete a guided Virtual Trainer or Group Class session.",
    metric: "virtual_classes",
    targetValue: 1,
    rewardXp: 35,
    rewardCosmeticLabel: "Studio Headband Accessory",
    essentialFeatureLocked: false,
  },
  {
    id: "quest-virtual-class-5",
    title: "Studio Regular",
    description: "Complete 5 guided Virtual Fitness sessions.",
    metric: "virtual_classes",
    targetValue: 5,
    rewardXp: 90,
    rewardCosmeticLabel: "Midnight Track Jacket Colorway",
    essentialFeatureLocked: false,
  },
  {
    id: "quest-form-check-1",
    title: "Technique Check-In",
    description: "Save at least 1 CV Pose & Biomechanics report.",
    metric: "pose_checks",
    targetValue: 1,
    rewardXp: 45,
    rewardCosmeticLabel: "Anatomical Grid Floor Accent",
    essentialFeatureLocked: false,
  },
  {
    id: "quest-twin-2",
    title: "Digital Twin Tracker",
    description: "Capture 2 Digital Fitness Twin progress snapshots.",
    metric: "twin_snapshots",
    targetValue: 2,
    rewardXp: 50,
    rewardCosmeticLabel: "Titanium Studio Badge",
    essentialFeatureLocked: false,
  },
];

export interface QuestProgressItem {
  quest: VirtualFitnessQuest;
  currentValue: number;
  progressPct: number;
  completed: boolean;
}

export function evaluateVirtualQuests(stats: {
  workoutsCount: number;
  runsKm: number;
  virtualClassesCount: number;
  poseChecksCount: number;
  twinSnapshotsCount: number;
}): QuestProgressItem[] {
  return VIRTUAL_FITNESS_QUESTS.map((quest) => {
    const raw =
      quest.metric === "workouts"
        ? stats.workoutsCount
        : quest.metric === "runs_km"
          ? stats.runsKm
          : quest.metric === "virtual_classes"
            ? stats.virtualClassesCount
            : quest.metric === "pose_checks"
              ? stats.poseChecksCount
              : stats.twinSnapshotsCount;
    const clamped = Math.max(0, Math.round(raw * 10) / 10);
    const pct = Math.min(100, Math.round((clamped / quest.targetValue) * 100));
    return {
      quest,
      currentValue: clamped,
      progressPct: pct,
      completed: clamped >= quest.targetValue,
    };
  });
}

// Non-certification Trainer Career Simulation Milestones (Section 97)
export const TRAINER_CAREER_MILESTONES: readonly {
  id: string;
  title: string;
  requirement: string;
  disclaimer: string;
}[] = [
  {
    id: "tcm-1",
    title: "Cue Clarity Practice",
    requirement: "Deliver 3 guided demonstrations with tempo & phase callouts.",
    disclaimer: "Educational app practice milestone — NOT a professional personal training certification.",
  },
  {
    id: "tcm-2",
    title: "Form Review Workflow",
    requirement: "Complete 1 consent-gated video form review in the Trainer Portal.",
    disclaimer: "Educational app practice milestone — NOT a professional personal training certification.",
  },
  {
    id: "tcm-3",
    title: "Adaptive Programming",
    requirement: "Build and test a scaled beginner + intermediate workout block.",
    disclaimer: "Educational app practice milestone — NOT a professional personal training certification.",
  },
];

// ---------------------------------------------------------------------------
// 6. Cross-Device / Android TV & Prompt 05/06/07 Contracts (Sections 103–109)
// ---------------------------------------------------------------------------

export interface CrossDeviceCastingContract {
  androidTvLayoutReady: boolean;
  landscapeWidescreenAspect: "16:9";
  phoneRemoteControlContract: "play_pause_skip_tempo_camera";
  nativeCastStatus: "requires_android_cast_sdk_and_tv_hardware";
}

export const CROSS_DEVICE_CASTING_CONTRACT: CrossDeviceCastingContract = {
  androidTvLayoutReady: true,
  landscapeWidescreenAspect: "16:9",
  phoneRemoteControlContract: "play_pause_skip_tempo_camera",
  nativeCastStatus: "requires_android_cast_sdk_and_tv_hardware",
};

/** Prompt 05 Handover Contract: Conversational AI Avatar Agent & Digital Twin Intelligence */
export interface Prompt05AvatarAgentContract {
  selectedAvatarId: string;
  personalityId: string;
  voiceId: string;
  latestDigitalTwinSnapshotId: string | null;
  requiresExplicitUserApprovalForPlanEdits: true;
  medicalDiagnosisDisallowed: true;
}

/** Prompt 06 Handover Contract: Trainer Academy Virtual Classroom & Simulated Clients */
export interface Prompt06VirtualClassroomContract {
  instructorAvatarId: string;
  environmentId: string;
  simulatedClientAvatarsClearlyLabeled: true;
  certificationDisclaimerRequired: true;
}
