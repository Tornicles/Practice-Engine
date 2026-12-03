// StrideForge — Prompt 03 On-Device Computer Vision, Pose Estimation,
// ML Model Registry, 25-Exercise Recognition, Hysteresis Rep/Set Counting,
// 2D Projected Joint Angles, ROM, Tempo, Symmetry, Barbell VBT (Calibrated vs Uncalibrated),
// Running Gait / Cycling / Jump Analysis, Equipment Scanner & Strict Safety Boundaries.

import type { Equipment, EquipmentKey } from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. ML Model Registry & Licensing Honesty (Sections 62 & 129)
// ---------------------------------------------------------------------------

export interface VisionModelRegistryEntry {
  modelId: string;
  name: string;
  version: string;
  task: "pose_estimation_33" | "pose_estimation_17" | "equipment_detection" | "barbell_tracking";
  license: string;
  runtime: "on_device_wasm_webgl" | "android_tflite_gpu_native" | "deterministic_kinematic_pipeline";
  approxSizeMb: number;
  landmarkCount?: number;
  validationStatus: "verified_math_pipeline" | "native_benchmark_pending";
  knownLimitations: string[];
}

export const ML_MODEL_REGISTRY: VisionModelRegistryEntry[] = [
  {
    modelId: "mediapipe-pose-landmarker-lite-v1",
    name: "MediaPipe Pose Landmarker (Lite)",
    version: "0.10.x-lite",
    task: "pose_estimation_33",
    license: "Apache 2.0",
    runtime: "on_device_wasm_webgl",
    approxSizeMb: 5.8,
    landmarkCount: 33,
    validationStatus: "verified_math_pipeline",
    knownLimitations: [
      "Monocular 2D RGB camera input: z-depth values are relative estimates, not true 3D motion capture.",
      "Accuracy degrades under heavy occlusion, baggy dark clothing on dark backgrounds, or clipped limbs.",
      "Android NNAPI/GPU delegate latency benchmarks require physical Android hardware.",
    ],
  },
  {
    modelId: "mediapipe-pose-landmarker-full-v1",
    name: "MediaPipe Pose Landmarker (Full)",
    version: "0.10.x-full",
    task: "pose_estimation_33",
    license: "Apache 2.0",
    runtime: "android_tflite_gpu_native",
    approxSizeMb: 9.4,
    landmarkCount: 33,
    validationStatus: "native_benchmark_pending",
    knownLimitations: [
      "Higher accuracy for side-profile barbell and calisthenics analysis; requires physical Android GPU/NPU thermal benchmarking.",
    ],
  },
  {
    modelId: "movenet-singlepose-thunder-v4",
    name: "MoveNet SinglePose Thunder",
    version: "4.0",
    task: "pose_estimation_17",
    license: "Apache 2.0",
    runtime: "on_device_wasm_webgl",
    approxSizeMb: 12.6,
    landmarkCount: 17,
    validationStatus: "verified_math_pipeline",
    knownLimitations: [
      "17 COCO keypoints only (no foot/heel/toe or finger landmarks); unsuitable for foot-strike gait claims.",
    ],
  },
  {
    modelId: "strideforge-equipment-classifier-v1",
    name: "Gym Equipment Classifier & QR/NFC Parser",
    version: "1.0.0",
    task: "equipment_detection",
    license: "Apache 2.0",
    runtime: "deterministic_kinematic_pipeline",
    approxSizeMb: 4.2,
    validationStatus: "verified_math_pipeline",
    knownLimitations: [
      "Visual equipment detection always requires user confirmation before updating equipment profiles.",
      "Cannot determine plate weight or resistance band tension from a single uncalibrated camera view.",
    ],
  },
];

// ---------------------------------------------------------------------------
// 2. 33-Landmark Pose Model & Quality Validation Gate (Sections 64–66)
// ---------------------------------------------------------------------------

export type PoseLandmarkName =
  | "nose"
  | "left_shoulder"
  | "right_shoulder"
  | "left_elbow"
  | "right_elbow"
  | "left_wrist"
  | "right_wrist"
  | "left_hip"
  | "right_hip"
  | "left_knee"
  | "right_knee"
  | "left_ankle"
  | "right_ankle"
  | "left_heel"
  | "right_heel"
  | "left_foot_index"
  | "right_foot_index";

export interface PoseLandmarkPoint {
  name: PoseLandmarkName;
  x: number; // normalized 0..1 (left to right)
  y: number; // normalized 0..1 (top to bottom)
  z?: number; // monocular relative depth estimate only
  visibility: number; // 0..1
}

export interface PoseFrame {
  frameIndex: number;
  timestampMs: number;
  landmarks: Partial<Record<PoseLandmarkName, PoseLandmarkPoint>>;
  overallConfidence: number; // 0..1
  lightingScore: number; // 0..1
  modelVersion: string;
  cameraAngle: "side" | "front" | "diagonal_45" | "handheld_selfie";
  depthNote: "monocular_estimate_not_3d_mocap";
}

export interface PoseQualityValidation {
  usable: boolean;
  confidenceScore: number;
  missingLandmarks: PoseLandmarkName[];
  issues: string[];
  positioningGuidance: string[];
}

export const POSE_MIN_CONFIDENCE = 0.62;
export const POSE_MIN_LANDMARK_VISIBILITY = 0.55;

export function validatePoseFrameQuality(
  frame: PoseFrame,
  requiredLandmarks: PoseLandmarkName[],
): PoseQualityValidation {
  const issues: string[] = [];
  const guidance: string[] = [];
  const missingLandmarks: PoseLandmarkName[] = [];

  if (frame.overallConfidence < POSE_MIN_CONFIDENCE) {
    issues.push(
      `Pose confidence too low (${Math.round(frame.overallConfidence * 100)}% < ${Math.round(POSE_MIN_CONFIDENCE * 100)}%). Analysis suspended to prevent fabricated metrics.`,
    );
    guidance.push("Step into brighter even lighting and keep a clean contrasting background.");
  }

  if (frame.lightingScore < 0.35) {
    issues.push("Insufficient lighting detected for reliable landmark tracking.");
    guidance.push("Face a light source rather than standing in front of a bright window.");
  }

  let clippedEdge = false;
  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;

  for (const name of requiredLandmarks) {
    const pt = frame.landmarks[name];
    if (!pt || pt.visibility < POSE_MIN_LANDMARK_VISIBILITY) {
      missingLandmarks.push(name);
      continue;
    }
    if (pt.x < 0.03 || pt.x > 0.97 || pt.y < 0.03 || pt.y > 0.97) {
      clippedEdge = true;
    }
  }

  for (const pt of Object.values(frame.landmarks)) {
    if (!pt || pt.visibility < POSE_MIN_LANDMARK_VISIBILITY) continue;
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  if (missingLandmarks.length > 0) {
    issues.push(`Required joints occluded or missing: ${missingLandmarks.slice(0, 4).join(", ")}.`);
    guidance.push("Move camera 2–3 meters back so full body (head to feet) fits inside the frame.");
  }

  if (clippedEdge) {
    issues.push("Body parts are touching or clipped by the frame edge.");
    guidance.push("Center yourself inside the guide box with margin above head and below feet.");
  }

  const bodySpan = Math.max(maxY - minY, maxX - minX);
  if (missingLandmarks.length === 0 && bodySpan > 0 && bodySpan < 0.25) {
    issues.push("Subject appears too far from camera for reliable joint angle estimation.");
    guidance.push("Move camera closer so your body occupies 55%–85% of frame width or height.");
  }

  return {
    usable: issues.length === 0,
    confidenceScore: Math.round(frame.overallConfidence * 100) / 100,
    missingLandmarks,
    issues,
    positioningGuidance: guidance,
  };
}

// ---------------------------------------------------------------------------
// 3. 2D Projected Joint Angles (Section 82 — Explicitly Non-3D)
// ---------------------------------------------------------------------------

export function computeAngle2dDeg(
  a?: PoseLandmarkPoint,
  b?: PoseLandmarkPoint,
  c?: PoseLandmarkPoint,
): number | null {
  if (!a || !b || !c) return null;
  if (
    a.visibility < POSE_MIN_LANDMARK_VISIBILITY ||
    b.visibility < POSE_MIN_LANDMARK_VISIBILITY ||
    c.visibility < POSE_MIN_LANDMARK_VISIBILITY
  ) {
    return null;
  }
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 < 1e-5 || mag2 < 1e-5) return null;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
  return Math.round(((Math.acos(cos) * 180) / Math.PI) * 10) / 10;
}

export interface JointAngles2dSnapshot {
  coordinateSpace: "2d_projected";
  leftKneeDeg: number | null;
  rightKneeDeg: number | null;
  leftHipDeg: number | null;
  rightHipDeg: number | null;
  leftElbowDeg: number | null;
  rightElbowDeg: number | null;
  leftShoulderDeg: number | null;
  rightShoulderDeg: number | null;
  leftAnkleDeg: number | null;
  rightAnkleDeg: number | null;
  torsoInclinationFromVerticalDeg: number | null;
}

export function extractJointAngles2d(frame: PoseFrame): JointAngles2dSnapshot {
  const lm = frame.landmarks;
  const leftKneeDeg = computeAngle2dDeg(lm.left_hip, lm.left_knee, lm.left_ankle);
  const rightKneeDeg = computeAngle2dDeg(lm.right_hip, lm.right_knee, lm.right_ankle);
  const leftHipDeg = computeAngle2dDeg(lm.left_shoulder, lm.left_hip, lm.left_knee);
  const rightHipDeg = computeAngle2dDeg(lm.right_shoulder, lm.right_hip, lm.right_knee);
  const leftElbowDeg = computeAngle2dDeg(lm.left_shoulder, lm.left_elbow, lm.left_wrist);
  const rightElbowDeg = computeAngle2dDeg(lm.right_shoulder, lm.right_elbow, lm.right_wrist);
  const leftShoulderDeg = computeAngle2dDeg(lm.left_hip, lm.left_shoulder, lm.left_elbow);
  const rightShoulderDeg = computeAngle2dDeg(lm.right_hip, lm.right_shoulder, lm.right_elbow);
  const leftAnkleDeg = computeAngle2dDeg(lm.left_knee, lm.left_ankle, lm.left_foot_index);
  const rightAnkleDeg = computeAngle2dDeg(lm.right_knee, lm.right_ankle, lm.right_foot_index);

  let torsoInclinationFromVerticalDeg: number | null = null;
  const sh = lm.left_shoulder && lm.left_shoulder.visibility >= POSE_MIN_LANDMARK_VISIBILITY
    ? lm.left_shoulder
    : lm.right_shoulder;
  const hp = lm.left_hip && lm.left_hip.visibility >= POSE_MIN_LANDMARK_VISIBILITY
    ? lm.left_hip
    : lm.right_hip;
  if (sh && hp && sh.visibility >= POSE_MIN_LANDMARK_VISIBILITY && hp.visibility >= POSE_MIN_LANDMARK_VISIBILITY) {
    const dx = Math.abs(sh.x - hp.x);
    const dy = Math.abs(hp.y - sh.y);
    if (dx + dy > 1e-4) {
      torsoInclinationFromVerticalDeg = Math.round(((Math.atan2(dx, dy) * 180) / Math.PI) * 10) / 10;
    }
  }

  return {
    coordinateSpace: "2d_projected",
    leftKneeDeg,
    rightKneeDeg,
    leftHipDeg,
    rightHipDeg,
    leftElbowDeg,
    rightElbowDeg,
    leftShoulderDeg,
    rightShoulderDeg,
    leftAnkleDeg,
    rightAnkleDeg,
    torsoInclinationFromVerticalDeg,
  };
}

// ---------------------------------------------------------------------------
// 4. 25-Exercise Compatibility Registry Mapped to StrideForge Catalog (Sections 69–71)
// ---------------------------------------------------------------------------

export type TrackedAngleMetric = "knee" | "elbow" | "hip" | "shoulder" | "isometric_torso";

export interface ExerciseVisionSpec {
  exerciseId: string; // matches exercise-catalog.ts IDs
  displayName: string;
  primaryMetric: TrackedAngleMetric;
  direction: "decrease_to_bottom" | "increase_to_peak" | "hold";
  recommendedAngle: "side" | "front" | "diagonal_45";
  requiredLandmarks: PoseLandmarkName[];
  startThresholdDeg: number; // angle considered "start/top"
  peakThresholdDeg: number; // angle considered "bottom/peak"
  hysteresisDeg: number;
  minRepDurationMs: number;
  idealRomMinDeg: number;
  idealRomMaxDeg: number;
  coachingCues: {
    shortRom: string;
    fastEccentric: string;
    torsoLean?: string;
    asymmetry: string;
  };
}

export const EXERCISE_VISION_REGISTRY: ExerciseVisionSpec[] = [
  {
    exerciseId: "squat",
    displayName: "Bodyweight Squat",
    primaryMetric: "knee",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_hip", "left_knee", "left_ankle"],
    startThresholdDeg: 158,
    peakThresholdDeg: 102,
    hysteresisDeg: 8,
    minRepDurationMs: 700,
    idealRomMinDeg: 85,
    idealRomMaxDeg: 170,
    coachingCues: {
      shortRom: "Squat depth appears shallower than parallel on this rep; lower hips comfortably if mobility allows.",
      fastEccentric: "Descent was quick (<1.0s); try a smoother 2-second controlled lowering phase.",
      torsoLean: "Noticeable forward torso lean observed; keep chest tall and brace core.",
      asymmetry: "Observable left-right knee angle difference — confirm camera alignment before adjusting stance.",
    },
  },
  {
    exerciseId: "goblet-squat",
    displayName: "Goblet Squat",
    primaryMetric: "knee",
    direction: "decrease_to_bottom",
    recommendedAngle: "diagonal_45",
    requiredLandmarks: ["left_shoulder", "left_hip", "left_knee", "left_ankle"],
    startThresholdDeg: 158,
    peakThresholdDeg: 100,
    hysteresisDeg: 8,
    minRepDurationMs: 800,
    idealRomMinDeg: 80,
    idealRomMaxDeg: 170,
    coachingCues: {
      shortRom: "Aim to bring hips closer to knee level while keeping heels grounded.",
      fastEccentric: "Control the lowering phase before driving out of the bottom.",
      torsoLean: "Keep weight tucked close to chest to maintain an upright torso.",
      asymmetry: "Slight left-right difference observed; verify symmetrical camera angle.",
    },
  },
  {
    exerciseId: "pushup",
    displayName: "Push-up",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist", "left_hip", "left_ankle"],
    startThresholdDeg: 155,
    peakThresholdDeg: 95,
    hysteresisDeg: 8,
    minRepDurationMs: 650,
    idealRomMinDeg: 80,
    idealRomMaxDeg: 170,
    coachingCues: {
      shortRom: "Elbow bend stayed above 95°; lower chest closer to the floor within comfortable range.",
      fastEccentric: "Control the descent rather than dropping rapidly toward the floor.",
      asymmetry: "Verify hands are placed evenly beneath shoulders.",
    },
  },
  {
    exerciseId: "knee-pushup",
    displayName: "Knee Push-up",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist", "left_hip"],
    startThresholdDeg: 155,
    peakThresholdDeg: 98,
    hysteresisDeg: 8,
    minRepDurationMs: 650,
    idealRomMinDeg: 85,
    idealRomMaxDeg: 168,
    coachingCues: {
      shortRom: "Aim for a steady 90° elbow bend with hips aligned.",
      fastEccentric: "Slow down the lowering half for better control.",
      asymmetry: "Check even hand spacing.",
    },
  },
  {
    exerciseId: "diamond-pushup",
    displayName: "Diamond Push-up",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist", "left_hip"],
    startThresholdDeg: 155,
    peakThresholdDeg: 98,
    hysteresisDeg: 8,
    minRepDurationMs: 700,
    idealRomMinDeg: 85,
    idealRomMaxDeg: 168,
    coachingCues: {
      shortRom: "Keep elbows tucked and reach full comfortable depth.",
      fastEccentric: "Lower with control to protect wrist/elbow alignment.",
      asymmetry: "Keep torso steady over centered hands.",
    },
  },
  {
    exerciseId: "pike-pushup",
    displayName: "Pike Push-up",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist", "left_hip"],
    startThresholdDeg: 155,
    peakThresholdDeg: 100,
    hysteresisDeg: 8,
    minRepDurationMs: 750,
    idealRomMinDeg: 88,
    idealRomMaxDeg: 168,
    coachingCues: {
      shortRom: "Lower crown of head steadily toward the triangle ahead of hands.",
      fastEccentric: "Keep eccentric phase smooth and controlled.",
      asymmetry: "Press evenly through both palms.",
    },
  },
  {
    exerciseId: "reverse-lunge",
    displayName: "Reverse Lunge",
    primaryMetric: "knee",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_hip", "left_knee", "left_ankle", "right_hip", "right_knee", "right_ankle"],
    startThresholdDeg: 158,
    peakThresholdDeg: 102,
    hysteresisDeg: 8,
    minRepDurationMs: 800,
    idealRomMinDeg: 88,
    idealRomMaxDeg: 170,
    coachingCues: {
      shortRom: "Drop back knee slightly lower to deepen front-leg flexion.",
      fastEccentric: "Step back smoothly before lowering vertically.",
      torsoLean: "Keep ribs stacked over pelvis.",
      asymmetry: "Compare left vs right leg depth across alternating reps.",
    },
  },
  {
    exerciseId: "split-squat",
    displayName: "Split Squat",
    primaryMetric: "knee",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_hip", "left_knee", "left_ankle"],
    startThresholdDeg: 156,
    peakThresholdDeg: 102,
    hysteresisDeg: 8,
    minRepDurationMs: 750,
    idealRomMinDeg: 88,
    idealRomMaxDeg: 168,
    coachingCues: {
      shortRom: "Lower vertically until front thigh nears parallel.",
      fastEccentric: "Maintain balance with a controlled 2s descent.",
      asymmetry: "Track both sides in separate sets for clean comparison.",
    },
  },
  {
    exerciseId: "bulgarian-split",
    displayName: "Bulgarian Split Squat",
    primaryMetric: "knee",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_hip", "left_knee", "left_ankle"],
    startThresholdDeg: 155,
    peakThresholdDeg: 102,
    hysteresisDeg: 8,
    minRepDurationMs: 800,
    idealRomMinDeg: 88,
    idealRomMaxDeg: 166,
    coachingCues: {
      shortRom: "Control front knee tracking over toes to full comfortable depth.",
      fastEccentric: "Slow down the bottom transition to keep balance steady.",
      asymmetry: "Check stance distance matches on both sides.",
    },
  },
  {
    exerciseId: "jump-squat",
    displayName: "Jump Squat",
    primaryMetric: "knee",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_hip", "left_knee", "left_ankle"],
    startThresholdDeg: 160,
    peakThresholdDeg: 108,
    hysteresisDeg: 8,
    minRepDurationMs: 600,
    idealRomMinDeg: 95,
    idealRomMaxDeg: 175,
    coachingCues: {
      shortRom: "Load hips clearly before exploding upward.",
      fastEccentric: "Absorb landings softly through hips and knees.",
      asymmetry: "Land evenly on both feet.",
    },
  },
  {
    exerciseId: "rdl",
    displayName: "Dumbbell Romanian Deadlift",
    primaryMetric: "hip",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_hip", "left_knee", "left_ankle"],
    startThresholdDeg: 162,
    peakThresholdDeg: 108,
    hysteresisDeg: 8,
    minRepDurationMs: 900,
    idealRomMinDeg: 90,
    idealRomMaxDeg: 172,
    coachingCues: {
      shortRom: "Push hips further back while maintaining a neutral spine.",
      fastEccentric: "Slow the hinge to load hamstrings cleanly.",
      asymmetry: "Keep shoulders square to the camera plane.",
    },
  },
  {
    exerciseId: "glute-bridge",
    displayName: "Glute Bridge",
    primaryMetric: "hip",
    direction: "increase_to_peak",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_hip", "left_knee"],
    startThresholdDeg: 120,
    peakThresholdDeg: 162,
    hysteresisDeg: 7,
    minRepDurationMs: 700,
    idealRomMinDeg: 115,
    idealRomMaxDeg: 172,
    coachingCues: {
      shortRom: "Extend hips fully into a straight shoulder-hip-knee line at the top.",
      fastEccentric: "Pause 1 second at top extension before lowering.",
      asymmetry: "Drive evenly through both heels.",
    },
  },
  {
    exerciseId: "kb-swing",
    displayName: "Kettlebell Swing",
    primaryMetric: "hip",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_hip", "left_knee", "left_wrist"],
    startThresholdDeg: 162,
    peakThresholdDeg: 118,
    hysteresisDeg: 8,
    minRepDurationMs: 550,
    idealRomMinDeg: 105,
    idealRomMaxDeg: 175,
    coachingCues: {
      shortRom: "Hinge crisply at hips rather than squatting vertically.",
      fastEccentric: "Wait until forearms touch ribs before hinging back.",
      asymmetry: "Keep bell tracking midline.",
    },
  },
  {
    exerciseId: "db-curl",
    displayName: "Dumbbell Bicep Curl",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist"],
    startThresholdDeg: 152,
    peakThresholdDeg: 62,
    hysteresisDeg: 10,
    minRepDurationMs: 650,
    idealRomMinDeg: 45,
    idealRomMaxDeg: 168,
    coachingCues: {
      shortRom: "Extend arms fully at the bottom and curl cleanly past 65°.",
      fastEccentric: "Lower weights slowly (2s) without swinging torso.",
      asymmetry: "Keep both elbows pinned near ribs.",
    },
  },
  {
    exerciseId: "band-curl",
    displayName: "Band Bicep Curl",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist"],
    startThresholdDeg: 150,
    peakThresholdDeg: 65,
    hysteresisDeg: 10,
    minRepDurationMs: 650,
    idealRomMinDeg: 50,
    idealRomMaxDeg: 165,
    coachingCues: {
      shortRom: "Complete full elbow flexion under smooth band tension.",
      fastEccentric: "Resist the band on the way down.",
      asymmetry: "Stand centered on the resistance band.",
    },
  },
  {
    exerciseId: "db-ohp",
    displayName: "Dumbbell Overhead Press",
    primaryMetric: "elbow",
    direction: "increase_to_peak",
    recommendedAngle: "front",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist", "right_shoulder", "right_elbow", "right_wrist"],
    startThresholdDeg: 95,
    peakThresholdDeg: 158,
    hysteresisDeg: 8,
    minRepDurationMs: 750,
    idealRomMinDeg: 80,
    idealRomMaxDeg: 170,
    coachingCues: {
      shortRom: "Press smoothly to near-full elbow extension overhead.",
      fastEccentric: "Lower dumbbells with control to shoulder height.",
      asymmetry: "Check left and right lockout height symmetrically.",
    },
  },
  {
    exerciseId: "band-ohp",
    displayName: "Band Overhead Press",
    primaryMetric: "elbow",
    direction: "increase_to_peak",
    recommendedAngle: "front",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist"],
    startThresholdDeg: 95,
    peakThresholdDeg: 155,
    hysteresisDeg: 8,
    minRepDurationMs: 750,
    idealRomMinDeg: 85,
    idealRomMaxDeg: 168,
    coachingCues: {
      shortRom: "Reach full overhead lockout without arching lower back.",
      fastEccentric: "Control band return to shoulders.",
      asymmetry: "Balance band tension evenly left to right.",
    },
  },
  {
    exerciseId: "db-press",
    displayName: "Dumbbell Floor Press",
    primaryMetric: "elbow",
    direction: "increase_to_peak",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist"],
    startThresholdDeg: 96,
    peakThresholdDeg: 156,
    hysteresisDeg: 8,
    minRepDurationMs: 700,
    idealRomMinDeg: 88,
    idealRomMaxDeg: 168,
    coachingCues: {
      shortRom: "Touch triceps gently to floor before pressing smoothly.",
      fastEccentric: "Avoid bouncing elbows off the floor.",
      asymmetry: "Press both arms at a matched tempo.",
    },
  },
  {
    exerciseId: "db-row",
    displayName: "Dumbbell Bent-Over Row",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist", "left_hip"],
    startThresholdDeg: 152,
    peakThresholdDeg: 88,
    hysteresisDeg: 8,
    minRepDurationMs: 700,
    idealRomMinDeg: 75,
    idealRomMaxDeg: 166,
    coachingCues: {
      shortRom: "Pull elbows back past rib line and pause briefly.",
      fastEccentric: "Extend arms smoothly without rounding upper back.",
      asymmetry: "Keep torso angle steady throughout the set.",
    },
  },
  {
    exerciseId: "pullup",
    displayName: "Pull-up",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "front",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist", "right_shoulder", "right_elbow", "right_wrist"],
    startThresholdDeg: 155,
    peakThresholdDeg: 72,
    hysteresisDeg: 10,
    minRepDurationMs: 900,
    idealRomMinDeg: 55,
    idealRomMaxDeg: 170,
    coachingCues: {
      shortRom: "Start near full hang and pull chest smoothly toward the bar.",
      fastEccentric: "Control the lowering phase rather than dropping straight down.",
      asymmetry: "Pull evenly through both shoulders.",
    },
  },
  {
    exerciseId: "chair-dip",
    displayName: "Chair Dip",
    primaryMetric: "elbow",
    direction: "decrease_to_bottom",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_elbow", "left_wrist", "left_hip"],
    startThresholdDeg: 156,
    peakThresholdDeg: 95,
    hysteresisDeg: 8,
    minRepDurationMs: 700,
    idealRomMinDeg: 85,
    idealRomMaxDeg: 168,
    coachingCues: {
      shortRom: "Lower steadily to ~90° elbow bend while keeping shoulders down.",
      fastEccentric: "Avoid dropping quickly into the bottom of the dip.",
      asymmetry: "Keep weight centered between both hands.",
    },
  },
  {
    exerciseId: "jumping-jack",
    displayName: "Jumping Jack",
    primaryMetric: "shoulder",
    direction: "increase_to_peak",
    recommendedAngle: "front",
    requiredLandmarks: ["left_hip", "left_shoulder", "left_elbow", "right_hip", "right_shoulder", "right_elbow"],
    startThresholdDeg: 45,
    peakThresholdDeg: 135,
    hysteresisDeg: 12,
    minRepDurationMs: 420,
    idealRomMinDeg: 25,
    idealRomMaxDeg: 155,
    coachingCues: {
      shortRom: "Sweep arms fully overhead on each jump.",
      fastEccentric: "Keep light rhythmic foot contacts.",
      asymmetry: "Keep both arms rising symmetrically.",
    },
  },
  {
    exerciseId: "step-up",
    displayName: "Chair Step-Up",
    primaryMetric: "knee",
    direction: "increase_to_peak",
    recommendedAngle: "side",
    requiredLandmarks: ["left_hip", "left_knee", "left_ankle"],
    startThresholdDeg: 105,
    peakThresholdDeg: 160,
    hysteresisDeg: 8,
    minRepDurationMs: 850,
    idealRomMinDeg: 92,
    idealRomMaxDeg: 170,
    coachingCues: {
      shortRom: "Stand tall at the top with full hip and knee extension.",
      fastEccentric: "Lower back foot softly to the floor.",
      asymmetry: "Match rep counts between left and right lead legs.",
    },
  },
  {
    exerciseId: "plank",
    displayName: "Plank (Isometric Hold)",
    primaryMetric: "isometric_torso",
    direction: "hold",
    recommendedAngle: "side",
    requiredLandmarks: ["left_shoulder", "left_hip", "left_ankle"],
    startThresholdDeg: 165,
    peakThresholdDeg: 165,
    hysteresisDeg: 10,
    minRepDurationMs: 1000,
    idealRomMinDeg: 162,
    idealRomMaxDeg: 180,
    coachingCues: {
      shortRom: "Hip alignment drifted out of a straight shoulder-hip-ankle line.",
      fastEccentric: "Maintain steady breathing throughout the hold.",
      asymmetry: "Keep shoulders stacked squarely over elbows.",
    },
  },
  {
    exerciseId: "wall-sit",
    displayName: "Wall Sit (Isometric Hold)",
    primaryMetric: "isometric_torso",
    direction: "hold",
    recommendedAngle: "side",
    requiredLandmarks: ["left_hip", "left_knee", "left_ankle"],
    startThresholdDeg: 95,
    peakThresholdDeg: 95,
    hysteresisDeg: 12,
    minRepDurationMs: 1000,
    idealRomMinDeg: 82,
    idealRomMaxDeg: 105,
    coachingCues: {
      shortRom: "Slide slightly lower toward a 90° knee bend if comfortable.",
      fastEccentric: "Keep back pressed steadily against the wall.",
      asymmetry: "Distribute load evenly across both feet.",
    },
  },
];

export function getExerciseVisionSpec(exerciseId: string): ExerciseVisionSpec | undefined {
  return EXERCISE_VISION_REGISTRY.find((e) => e.exerciseId === exerciseId);
}

// ---------------------------------------------------------------------------
// 5. Exercise Recognition Engine (Section 70 — Always Confidence-Gated)
// ---------------------------------------------------------------------------

export interface ExerciseRecognitionResult {
  topExerciseId: string | null;
  topDisplayName: string | null;
  confidence: number;
  acceptedAutomatically: false; // Always requires user confirmation!
  needsUserSelection: boolean;
  alternatives: { exerciseId: string; displayName: string; confidence: number }[];
  limitations: string[];
}

export function recognizeExerciseFromPoseSequence(frames: PoseFrame[]): ExerciseRecognitionResult {
  if (frames.length < 6) {
    return {
      topExerciseId: null,
      topDisplayName: null,
      confidence: 0,
      acceptedAutomatically: false,
      needsUserSelection: true,
      alternatives: [],
      limitations: ["Too few frames (<6) to classify movement pattern."],
    };
  }

  const usableFrames = frames.filter((f) => f.overallConfidence >= POSE_MIN_CONFIDENCE);
  if (usableFrames.length < frames.length * 0.5) {
    return {
      topExerciseId: null,
      topDisplayName: null,
      confidence: 0.25,
      acceptedAutomatically: false,
      needsUserSelection: true,
      alternatives: [],
      limitations: ["Over half of frames had low pose confidence; select exercise manually."],
    };
  }

  const knees: number[] = [];
  const elbows: number[] = [];
  const hips: number[] = [];
  const shoulders: number[] = [];
  const torsoTilts: number[] = [];

  for (const f of usableFrames) {
    const a = extractJointAngles2d(f);
    if (a.leftKneeDeg !== null) knees.push(a.leftKneeDeg);
    if (a.leftElbowDeg !== null) elbows.push(a.leftElbowDeg);
    if (a.leftHipDeg !== null) hips.push(a.leftHipDeg);
    if (a.leftShoulderDeg !== null) shoulders.push(a.leftShoulderDeg);
    if (a.torsoInclinationFromVerticalDeg !== null) torsoTilts.push(a.torsoInclinationFromVerticalDeg);
  }

  const rangeOf = (arr: number[]) => (arr.length >= 2 ? Math.max(...arr) - Math.min(...arr) : 0);
  const meanOf = (arr: number[]) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0);

  const kneeRange = rangeOf(knees);
  const elbowRange = rangeOf(elbows);
  const shoulderRange = rangeOf(shoulders);
  const hipRange = rangeOf(hips);
  const meanTorsoTilt = meanOf(torsoTilts);

  const scored: { exerciseId: string; displayName: string; score: number }[] = [];

  if (kneeRange >= 35 && meanTorsoTilt < 55) {
    scored.push({ exerciseId: "squat", displayName: "Bodyweight Squat", score: Math.min(0.94, 0.65 + kneeRange / 220) });
    scored.push({ exerciseId: "goblet-squat", displayName: "Goblet Squat", score: Math.min(0.84, 0.56 + kneeRange / 240) });
    scored.push({ exerciseId: "reverse-lunge", displayName: "Reverse Lunge", score: Math.min(0.78, 0.5 + kneeRange / 260) });
  }
  if (elbowRange >= 38 && meanTorsoTilt >= 55) {
    scored.push({ exerciseId: "pushup", displayName: "Push-up", score: Math.min(0.93, 0.68 + elbowRange / 230) });
    scored.push({ exerciseId: "knee-pushup", displayName: "Knee Push-up", score: Math.min(0.81, 0.54 + elbowRange / 260) });
  }
  if (elbowRange >= 45 && meanTorsoTilt < 35 && kneeRange < 20) {
    scored.push({ exerciseId: "db-curl", displayName: "Dumbbell Bicep Curl", score: Math.min(0.92, 0.66 + elbowRange / 240) });
    scored.push({ exerciseId: "band-curl", displayName: "Band Bicep Curl", score: Math.min(0.8, 0.56 + elbowRange / 260) });
    scored.push({ exerciseId: "db-ohp", displayName: "Dumbbell Overhead Press", score: Math.min(0.74, 0.48 + shoulderRange / 240) });
  }
  if (shoulderRange >= 60 && kneeRange < 25) {
    scored.push({ exerciseId: "jumping-jack", displayName: "Jumping Jack", score: Math.min(0.9, 0.62 + shoulderRange / 250) });
  }
  if (hipRange >= 30 && kneeRange < 25 && meanTorsoTilt >= 20 && meanTorsoTilt < 65) {
    scored.push({ exerciseId: "rdl", displayName: "Dumbbell Romanian Deadlift", score: Math.min(0.88, 0.6 + hipRange / 200) });
  }
  if (kneeRange < 12 && elbowRange < 12 && meanTorsoTilt >= 65) {
    scored.push({ exerciseId: "plank", displayName: "Plank (Isometric Hold)", score: 0.85 });
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  const confidence = top ? Math.round(top.score * 100) / 100 : 0.35;

  return {
    topExerciseId: top && confidence >= 0.72 ? top.exerciseId : null,
    topDisplayName: top && confidence >= 0.72 ? top.displayName : null,
    confidence,
    acceptedAutomatically: false,
    needsUserSelection: !top || confidence < 0.72,
    alternatives: scored.slice(0, 4).map((s) => ({
      exerciseId: s.exerciseId,
      displayName: s.displayName,
      confidence: Math.round(s.score * 100) / 100,
    })),
    limitations: [
      "Monocular 2D pose classification cannot verify external weight load; confirm or edit the detected exercise.",
    ],
  };
}

// ---------------------------------------------------------------------------
// 6. Hysteresis Repetition Counter, Tempo, ROM, Symmetry & Set Detection (Sections 73–88)
// ---------------------------------------------------------------------------

export interface DetectedRepetition {
  repNumber: number;
  startMs: number;
  peakMs: number;
  endMs: number;
  eccentricSec: number;
  concentricSec: number;
  totalDurationSec: number;
  minAngleDeg: number;
  maxAngleDeg: number;
  romDeg: number;
  peakTorsoTiltDeg: number | null;
  leftRightDiffDeg: number | null;
  confidence: number;
  flaggedIssues: string[];
}

export interface DetectedSetSummary {
  setNumber: number;
  exerciseId: string;
  startMs: number;
  endMs: number;
  repCount: number;
  restBeforeSec: number;
}

export interface UserCorrectionAudit {
  originalDetectedReps: number;
  correctedReps: number;
  originalExerciseId: string;
  correctedExerciseId: string;
  note?: string;
  correctedAtIso: string;
}

export interface MovementAnalysisReport {
  id: string;
  exerciseId: string;
  exerciseName: string;
  modelVersion: string;
  cameraAngle: PoseFrame["cameraAngle"];
  coordinateSpace: "2d_projected";
  isReferenceTestFixture?: boolean;
  suspended: boolean;
  suspensionReasons: string[];
  positioningGuidance: string[];
  usableFrameRatio: number;
  avgConfidence: number;
  detectedRepCount: number;
  holdDurationSec: number;
  repetitions: DetectedRepetition[];
  detectedSets: DetectedSetSummary[];
  avgRomDeg: number | null;
  romConsistencyPct: number | null;
  avgEccentricSec: number | null;
  avgConcentricSec: number | null;
  avgLeftRightDiffDeg: number | null;
  fatigueSlowingDetected: boolean;
  fatigueNote: string | null;
  coachingFeedback: string[];
  limitations: string[];
  medicalSafetyNotice: string;
  userCorrection?: UserCorrectionAudit;
  createdAt: string;
}

export const MOVEMENT_MEDICAL_SAFETY_NOTICE =
  "Educational movement observation from a 2D single-camera view only. Not medical diagnosis, physical therapy, or guaranteed injury prevention.";

function pickTrackedMetric(angles: JointAngles2dSnapshot, metric: TrackedAngleMetric): {
  primary: number | null;
  leftRightDiff: number | null;
} {
  if (metric === "knee") {
    const primary = angles.leftKneeDeg ?? angles.rightKneeDeg;
    const diff =
      angles.leftKneeDeg !== null && angles.rightKneeDeg !== null
        ? Math.round(Math.abs(angles.leftKneeDeg - angles.rightKneeDeg) * 10) / 10
        : null;
    return { primary, leftRightDiff: diff };
  }
  if (metric === "elbow") {
    const primary = angles.leftElbowDeg ?? angles.rightElbowDeg;
    const diff =
      angles.leftElbowDeg !== null && angles.rightElbowDeg !== null
        ? Math.round(Math.abs(angles.leftElbowDeg - angles.rightElbowDeg) * 10) / 10
        : null;
    return { primary, leftRightDiff: diff };
  }
  if (metric === "hip") {
    const primary = angles.leftHipDeg ?? angles.rightHipDeg;
    const diff =
      angles.leftHipDeg !== null && angles.rightHipDeg !== null
        ? Math.round(Math.abs(angles.leftHipDeg - angles.rightHipDeg) * 10) / 10
        : null;
    return { primary, leftRightDiff: diff };
  }
  if (metric === "shoulder") {
    const primary = angles.leftShoulderDeg ?? angles.rightShoulderDeg;
    const diff =
      angles.leftShoulderDeg !== null && angles.rightShoulderDeg !== null
        ? Math.round(Math.abs(angles.leftShoulderDeg - angles.rightShoulderDeg) * 10) / 10
        : null;
    return { primary, leftRightDiff: diff };
  }
  return { primary: angles.leftHipDeg ?? angles.leftKneeDeg, leftRightDiff: null };
}

export function analyzePoseSequenceForExercise(params: {
  frames: PoseFrame[];
  exerciseId: string;
  isReferenceTestFixture?: boolean;
  createdAt?: string;
}): MovementAnalysisReport {
  const spec = getExerciseVisionSpec(params.exerciseId) ?? EXERCISE_VISION_REGISTRY[0];
  const createdAt = params.createdAt ?? new Date().toISOString();
  const angle = params.frames[0]?.cameraAngle ?? "side";
  const modelVersion = params.frames[0]?.modelVersion ?? ML_MODEL_REGISTRY[0].version;

  if (params.frames.length < 4) {
    return {
      id: uid("pose"),
      exerciseId: spec.exerciseId,
      exerciseName: spec.displayName,
      modelVersion,
      cameraAngle: angle,
      coordinateSpace: "2d_projected",
      isReferenceTestFixture: params.isReferenceTestFixture,
      suspended: true,
      suspensionReasons: ["Not enough captured frames to run movement analysis."],
      positioningGuidance: ["Record at least 3 seconds of continuous movement."],
      usableFrameRatio: 0,
      avgConfidence: 0,
      detectedRepCount: 0,
      holdDurationSec: 0,
      repetitions: [],
      detectedSets: [],
      avgRomDeg: null,
      romConsistencyPct: null,
      avgEccentricSec: null,
      avgConcentricSec: null,
      avgLeftRightDiffDeg: null,
      fatigueSlowingDetected: false,
      fatigueNote: null,
      coachingFeedback: [],
      limitations: ["Analysis suspended because input sequence is too short."],
      medicalSafetyNotice: MOVEMENT_MEDICAL_SAFETY_NOTICE,
      createdAt,
    };
  }

  // Quality gate across frames
  const validations = params.frames.map((f) => validatePoseFrameQuality(f, spec.requiredLandmarks));
  const usableIndices: number[] = [];
  const allIssues = new Set<string>();
  const allGuidance = new Set<string>();
  validations.forEach((v, idx) => {
    if (v.usable) usableIndices.push(idx);
    else {
      v.issues.forEach((i) => allIssues.add(i));
      v.positioningGuidance.forEach((g) => allGuidance.add(g));
    }
  });

  const usableFrameRatio = Math.round((usableIndices.length / params.frames.length) * 100) / 100;
  const avgConfidence =
    Math.round(
      (params.frames.reduce((s, f) => s + f.overallConfidence, 0) / params.frames.length) * 100,
    ) / 100;

  if (usableFrameRatio < 0.6) {
    return {
      id: uid("pose"),
      exerciseId: spec.exerciseId,
      exerciseName: spec.displayName,
      modelVersion,
      cameraAngle: angle,
      coordinateSpace: "2d_projected",
      isReferenceTestFixture: params.isReferenceTestFixture,
      suspended: true,
      suspensionReasons: [...allIssues].slice(0, 4),
      positioningGuidance: [...allGuidance].slice(0, 4),
      usableFrameRatio,
      avgConfidence,
      detectedRepCount: 0,
      holdDurationSec: 0,
      repetitions: [],
      detectedSets: [],
      avgRomDeg: null,
      romConsistencyPct: null,
      avgEccentricSec: null,
      avgConcentricSec: null,
      avgLeftRightDiffDeg: null,
      fatigueSlowingDetected: false,
      fatigueNote: null,
      coachingFeedback: [],
      limitations: [
        "Rep counting and joint-angle reporting were suspended rather than fabricating metrics from poor visibility.",
      ],
      medicalSafetyNotice: MOVEMENT_MEDICAL_SAFETY_NOTICE,
      createdAt,
    };
  }

  // Isometric hold exercises (Plank / Wall Sit)
  if (spec.direction === "hold") {
    let holdMs = 0;
    for (let i = 1; i < params.frames.length; i++) {
      if (validations[i].usable && validations[i - 1].usable) {
        holdMs += Math.max(0, params.frames[i].timestampMs - params.frames[i - 1].timestampMs);
      }
    }
    const holdDurationSec = Math.round((holdMs / 1000) * 10) / 10;
    return {
      id: uid("pose"),
      exerciseId: spec.exerciseId,
      exerciseName: spec.displayName,
      modelVersion,
      cameraAngle: angle,
      coordinateSpace: "2d_projected",
      isReferenceTestFixture: params.isReferenceTestFixture,
      suspended: false,
      suspensionReasons: [],
      positioningGuidance: [],
      usableFrameRatio,
      avgConfidence,
      detectedRepCount: 0,
      holdDurationSec,
      repetitions: [],
      detectedSets:
        holdDurationSec >= 2
          ? [
              {
                setNumber: 1,
                exerciseId: spec.exerciseId,
                startMs: params.frames[0].timestampMs,
                endMs: params.frames[params.frames.length - 1].timestampMs,
                repCount: 0,
                restBeforeSec: 0,
              },
            ]
          : [],
      avgRomDeg: null,
      romConsistencyPct: null,
      avgEccentricSec: null,
      avgConcentricSec: null,
      avgLeftRightDiffDeg: null,
      fatigueSlowingDetected: false,
      fatigueNote: null,
      coachingFeedback: [
        `Sustained ${holdDurationSec.toFixed(1)}s visible isometric hold. Keep ribs down and breathing steady.`,
      ],
      limitations: ["2D side profile checks alignment only; core bracing tension cannot be measured visually."],
      medicalSafetyNotice: MOVEMENT_MEDICAL_SAFETY_NOTICE,
      createdAt,
    };
  }

  // Dynamic repetition hysteresis state machine:
  // "start" -> "moving_to_peak" -> "at_peak" -> "returning" -> rep completed
  type Phase = "start" | "moving_to_peak" | "at_peak";
  let phase: Phase = "start";
  let repStartMs = 0;
  let repPeakMs = 0;
  let repMinDeg = 999;
  let repMaxDeg = 0;
  let repPeakTorso: number | null = null;
  let repDiffSamples: number[] = [];
  let repConfSamples: number[] = [];

  const repetitions: DetectedRepetition[] = [];

  for (let i = 0; i < params.frames.length; i++) {
    if (!validations[i].usable) continue;
    const f = params.frames[i];
    const angles = extractJointAngles2d(f);
    const { primary, leftRightDiff } = pickTrackedMetric(angles, spec.primaryMetric);
    if (primary === null) continue;

    const enteringMove =
      spec.direction === "decrease_to_bottom"
        ? primary <= spec.startThresholdDeg - spec.hysteresisDeg
        : primary >= spec.startThresholdDeg + spec.hysteresisDeg;

    const reachedPeak =
      spec.direction === "decrease_to_bottom"
        ? primary <= spec.peakThresholdDeg
        : primary >= spec.peakThresholdDeg;

    const returnedToStart =
      spec.direction === "decrease_to_bottom"
        ? primary >= spec.startThresholdDeg
        : primary <= spec.startThresholdDeg;

    if (phase === "start") {
      if (enteringMove) {
        phase = "moving_to_peak";
        repStartMs = f.timestampMs;
        repPeakMs = f.timestampMs;
        repMinDeg = primary;
        repMaxDeg = primary;
        repPeakTorso = angles.torsoInclinationFromVerticalDeg;
        repDiffSamples = leftRightDiff !== null ? [leftRightDiff] : [];
        repConfSamples = [f.overallConfidence];
      }
    } else if (phase === "moving_to_peak") {
      if (primary < repMinDeg) {
        repMinDeg = primary;
        if (spec.direction === "decrease_to_bottom") repPeakMs = f.timestampMs;
      }
      if (primary > repMaxDeg) {
        repMaxDeg = primary;
        if (spec.direction === "increase_to_peak") repPeakMs = f.timestampMs;
      }
      if (angles.torsoInclinationFromVerticalDeg !== null) {
        repPeakTorso =
          repPeakTorso === null
            ? angles.torsoInclinationFromVerticalDeg
            : Math.max(repPeakTorso, angles.torsoInclinationFromVerticalDeg);
      }
      if (leftRightDiff !== null) repDiffSamples.push(leftRightDiff);
      repConfSamples.push(f.overallConfidence);

      if (reachedPeak) {
        phase = "at_peak";
      } else if (returnedToStart) {
        // Jitter or incomplete half-movement rejected cleanly
        phase = "start";
      }
    } else if (phase === "at_peak") {
      if (primary < repMinDeg) {
        repMinDeg = primary;
        if (spec.direction === "decrease_to_bottom") repPeakMs = f.timestampMs;
      }
      if (primary > repMaxDeg) {
        repMaxDeg = primary;
        if (spec.direction === "increase_to_peak") repPeakMs = f.timestampMs;
      }
      if (leftRightDiff !== null) repDiffSamples.push(leftRightDiff);
      repConfSamples.push(f.overallConfidence);

      if (returnedToStart) {
        const totalMs = f.timestampMs - repStartMs;
        if (totalMs >= spec.minRepDurationMs) {
          const romDeg = Math.round((repMaxDeg - repMinDeg) * 10) / 10;
          const eccentricSec = Math.round(((repPeakMs - repStartMs) / 1000) * 100) / 100;
          const concentricSec = Math.round(((f.timestampMs - repPeakMs) / 1000) * 100) / 100;
          const avgDiff =
            repDiffSamples.length > 0
              ? Math.round((repDiffSamples.reduce((s, d) => s + d, 0) / repDiffSamples.length) * 10) / 10
              : null;
          const conf =
            Math.round((repConfSamples.reduce((s, c) => s + c, 0) / repConfSamples.length) * 100) / 100;

          const flaggedIssues: string[] = [];
          if (spec.direction === "decrease_to_bottom" && repMinDeg > spec.idealRomMinDeg + 15) {
            flaggedIssues.push(spec.coachingCues.shortRom);
          }
          if (eccentricSec > 0 && eccentricSec < 0.75) {
            flaggedIssues.push(spec.coachingCues.fastEccentric);
          }
          if (spec.coachingCues.torsoLean && repPeakTorso !== null && repPeakTorso > 42) {
            flaggedIssues.push(spec.coachingCues.torsoLean);
          }
          if (avgDiff !== null && avgDiff > 12) {
            flaggedIssues.push(spec.coachingCues.asymmetry);
          }

          repetitions.push({
            repNumber: repetitions.length + 1,
            startMs: repStartMs,
            peakMs: repPeakMs,
            endMs: f.timestampMs,
            eccentricSec: Math.max(0.1, eccentricSec),
            concentricSec: Math.max(0.1, concentricSec),
            totalDurationSec: Math.round((totalMs / 1000) * 100) / 100,
            minAngleDeg: Math.round(repMinDeg * 10) / 10,
            maxAngleDeg: Math.round(repMaxDeg * 10) / 10,
            romDeg,
            peakTorsoTiltDeg: repPeakTorso,
            leftRightDiffDeg: avgDiff,
            confidence: conf,
            flaggedIssues,
          });
        }
        phase = "start";
      }
    }
  }

  const detectedSets = detectSetsFromRepetitions(repetitions, spec.exerciseId, 8);
  const avgRomDeg =
    repetitions.length > 0
      ? Math.round((repetitions.reduce((s, r) => s + r.romDeg, 0) / repetitions.length) * 10) / 10
      : null;

  let romConsistencyPct: number | null = null;
  if (repetitions.length >= 2 && avgRomDeg && avgRomDeg > 0) {
    const variance =
      repetitions.reduce((s, r) => s + Math.pow(r.romDeg - avgRomDeg, 2), 0) / repetitions.length;
    const sd = Math.sqrt(variance);
    romConsistencyPct = Math.max(0, Math.min(100, Math.round((1 - sd / avgRomDeg) * 100)));
  }

  const avgEccentricSec =
    repetitions.length > 0
      ? Math.round((repetitions.reduce((s, r) => s + r.eccentricSec, 0) / repetitions.length) * 100) / 100
      : null;
  const avgConcentricSec =
    repetitions.length > 0
      ? Math.round((repetitions.reduce((s, r) => s + r.concentricSec, 0) / repetitions.length) * 100) / 100
      : null;

  const diffVals = repetitions.map((r) => r.leftRightDiffDeg).filter((d): d is number => d !== null);
  const avgLeftRightDiffDeg =
    diffVals.length > 0
      ? Math.round((diffVals.reduce((s, d) => s + d, 0) / diffVals.length) * 10) / 10
      : null;

  // Non-medical fatigue-related movement slowing check (Section 88)
  let fatigueSlowingDetected = false;
  let fatigueNote: string | null = null;
  if (repetitions.length >= 4) {
    const firstTwo = (repetitions[0].concentricSec + repetitions[1].concentricSec) / 2;
    const lastTwo =
      (repetitions[repetitions.length - 2].concentricSec + repetitions[repetitions.length - 1].concentricSec) / 2;
    if (firstTwo > 0 && lastTwo >= firstTwo * 1.25) {
      fatigueSlowingDetected = true;
      fatigueNote = `Concentric phase slowed by ${Math.round(((lastTwo - firstTwo) / firstTwo) * 100)}% on final reps — typical fatigue-related tempo slowing (non-medical observation).`;
    }
  }

  // Concise coaching feedback (max 3 actionable cues)
  const feedbackSet = new Set<string>();
  for (const rep of repetitions) {
    for (const issue of rep.flaggedIssues) {
      if (feedbackSet.size < 3) feedbackSet.add(issue);
    }
  }
  if (feedbackSet.size === 0 && repetitions.length > 0) {
    feedbackSet.add(
      `Consistent 2D range of motion across ${repetitions.length} detected reps (${avgRomDeg}° average swing).`,
    );
  }
  if (fatigueNote && feedbackSet.size < 3) {
    feedbackSet.add(fatigueNote);
  }

  return {
    id: uid("pose"),
    exerciseId: spec.exerciseId,
    exerciseName: spec.displayName,
    modelVersion,
    cameraAngle: angle,
    coordinateSpace: "2d_projected",
    isReferenceTestFixture: params.isReferenceTestFixture,
    suspended: false,
    suspensionReasons: [],
    positioningGuidance: [],
    usableFrameRatio,
    avgConfidence,
    detectedRepCount: repetitions.length,
    holdDurationSec: 0,
    repetitions,
    detectedSets,
    avgRomDeg,
    romConsistencyPct,
    avgEccentricSec,
    avgConcentricSec,
    avgLeftRightDiffDeg,
    fatigueSlowingDetected,
    fatigueNote,
    coachingFeedback: [...feedbackSet],
    limitations: [
      "Angles are 2D projections from a single camera; perspective distortion can affect left-right comparisons.",
      "External load/weight is never inferred from video; edit rep counts or weight manually if needed.",
    ],
    medicalSafetyNotice: MOVEMENT_MEDICAL_SAFETY_NOTICE,
    createdAt,
  };
}

export function detectSetsFromRepetitions(
  reps: DetectedRepetition[],
  exerciseId: string,
  restGapThresholdSec = 8,
): DetectedSetSummary[] {
  if (reps.length === 0) return [];
  const sets: DetectedSetSummary[] = [];
  let current: DetectedRepetition[] = [reps[0]];
  let restBefore = 0;

  for (let i = 1; i < reps.length; i++) {
    const gapSec = (reps[i].startMs - reps[i - 1].endMs) / 1000;
    if (gapSec >= restGapThresholdSec) {
      sets.push({
        setNumber: sets.length + 1,
        exerciseId,
        startMs: current[0].startMs,
        endMs: current[current.length - 1].endMs,
        repCount: current.length,
        restBeforeSec: Math.round(restBefore),
      });
      current = [reps[i]];
      restBefore = gapSec;
    } else {
      current.push(reps[i]);
    }
  }

  sets.push({
    setNumber: sets.length + 1,
    exerciseId,
    startMs: current[0].startMs,
    endMs: current[current.length - 1].endMs,
    repCount: current.length,
    restBeforeSec: Math.round(restBefore),
  });
  return sets;
}

/** Non-destructive User Correction: preserves immutable originalDetectedReps alongside correctedReps. */
export function applyUserRepCorrection(
  report: MovementAnalysisReport,
  input: { correctedReps: number; correctedExerciseId?: string; note?: string },
): MovementAnalysisReport {
  return {
    ...report,
    userCorrection: {
      originalDetectedReps: report.detectedRepCount,
      correctedReps: Math.max(0, Math.round(input.correctedReps)),
      originalExerciseId: report.exerciseId,
      correctedExerciseId: input.correctedExerciseId ?? report.exerciseId,
      note: input.note?.trim() || undefined,
      correctedAtIso: new Date().toISOString(),
    },
  };
}

export interface ReconstructedWorkoutProposal {
  exerciseId: string;
  exerciseName: string;
  sets: { setNumber: number; reps: number; restSec: number; weightKg: null }[];
  requiresUserReview: true;
  weightNotInferredNotice: "External weight cannot be detected from video; enter load manually.";
}

export function buildReconstructedWorkoutProposal(
  report: MovementAnalysisReport,
): ReconstructedWorkoutProposal {
  const effectiveReps = report.userCorrection?.correctedReps ?? report.detectedRepCount;
  const sets =
    report.detectedSets.length > 0
      ? report.detectedSets.map((s, idx) => ({
          setNumber: s.setNumber,
          reps: idx === 0 && report.userCorrection ? effectiveReps : s.repCount,
          restSec: s.restBeforeSec,
          weightKg: null,
        }))
      : [{ setNumber: 1, reps: effectiveReps, restSec: 0, weightKg: null }];

  return {
    exerciseId: report.userCorrection?.correctedExerciseId ?? report.exerciseId,
    exerciseName: report.exerciseName,
    sets,
    requiresUserReview: true,
    weightNotInferredNotice: "External weight cannot be detected from video; enter load manually.",
  };
}

// ---------------------------------------------------------------------------
// 7. Barbell Tracking & Calibrated Velocity-Based Training (Section 87)
//    NEVER outputs m/s without explicit calibration!
// ---------------------------------------------------------------------------

export interface BarbellPathPoint {
  timestampMs: number;
  xPx: number;
  yPx: number;
}

export interface BarbellCalibrationInput {
  calibrated: boolean;
  knownObjectDiameterMm?: number; // e.g. 450mm standard Olympic plate
  measuredDiameterPx?: number;
}

export interface BarbellVelocityResult {
  calibrated: boolean;
  pixelsPerMeter: number | null;
  horizontalDriftPx: number;
  verticalDisplacementPx: number;
  relativePeakSpeedPxPerSec: number;
  meanVelocityMs: number | null; // ONLY populated when calibrated === true
  peakVelocityMs: number | null; // ONLY populated when calibrated === true
  velocityLossPct: number | null;
  honestCalibrationNote: string;
}

export function analyzeBarbellTrajectory(
  points: BarbellPathPoint[],
  calibration: BarbellCalibrationInput,
): BarbellVelocityResult {
  if (points.length < 2) {
    return {
      calibrated: false,
      pixelsPerMeter: null,
      horizontalDriftPx: 0,
      verticalDisplacementPx: 0,
      relativePeakSpeedPxPerSec: 0,
      meanVelocityMs: null,
      peakVelocityMs: null,
      velocityLossPct: null,
      honestCalibrationNote: "At least 2 tracked barbell points required.",
    };
  }

  const xs = points.map((p) => p.xPx);
  const ys = points.map((p) => p.yPx);
  const horizontalDriftPx = Math.round((Math.max(...xs) - Math.min(...xs)) * 10) / 10;
  const verticalDisplacementPx = Math.round((Math.max(...ys) - Math.min(...ys)) * 10) / 10;

  const speedsPxPerSec: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const dt = (points[i].timestampMs - points[i - 1].timestampMs) / 1000;
    if (dt <= 0.005) continue;
    const dy = Math.abs(points[i].yPx - points[i - 1].yPx);
    speedsPxPerSec.push(dy / dt);
  }
  const relativePeakSpeedPxPerSec =
    speedsPxPerSec.length > 0 ? Math.round(Math.max(...speedsPxPerSec) * 10) / 10 : 0;
  const meanPxPerSec =
    speedsPxPerSec.length > 0
      ? speedsPxPerSec.reduce((s, v) => s + v, 0) / speedsPxPerSec.length
      : 0;

  const hasValidCalibration =
    calibration.calibrated &&
    typeof calibration.knownObjectDiameterMm === "number" &&
    calibration.knownObjectDiameterMm > 50 &&
    typeof calibration.measuredDiameterPx === "number" &&
    calibration.measuredDiameterPx > 10;

  if (!hasValidCalibration) {
    return {
      calibrated: false,
      pixelsPerMeter: null,
      horizontalDriftPx,
      verticalDisplacementPx,
      relativePeakSpeedPxPerSec,
      meanVelocityMs: null,
      peakVelocityMs: null,
      velocityLossPct: null,
      honestCalibrationNote:
        "Uncalibrated mode: reporting pixel displacement and relative speed only. Calibrate with a known reference (e.g. 450mm Olympic plate) to estimate m/s.",
    };
  }

  const pixelsPerMeter =
    Math.round(((calibration.measuredDiameterPx! / (calibration.knownObjectDiameterMm! / 1000)) * 10)) / 10;
  const meanVelocityMs = Math.round((meanPxPerSec / pixelsPerMeter) * 100) / 100;
  const peakVelocityMs = Math.round((relativePeakSpeedPxPerSec / pixelsPerMeter) * 100) / 100;

  const firstHalf = speedsPxPerSec.slice(0, Math.max(1, Math.floor(speedsPxPerSec.length / 2)));
  const secondHalf = speedsPxPerSec.slice(Math.floor(speedsPxPerSec.length / 2));
  const avg1 = firstHalf.reduce((s, v) => s + v, 0) / Math.max(1, firstHalf.length);
  const avg2 = secondHalf.reduce((s, v) => s + v, 0) / Math.max(1, secondHalf.length);
  const velocityLossPct = avg1 > 0 ? Math.max(0, Math.round(((avg1 - avg2) / avg1) * 100)) : 0;

  return {
    calibrated: true,
    pixelsPerMeter,
    horizontalDriftPx,
    verticalDisplacementPx,
    relativePeakSpeedPxPerSec,
    meanVelocityMs,
    peakVelocityMs,
    velocityLossPct,
    honestCalibrationNote: `Calibrated via ${calibration.knownObjectDiameterMm}mm reference (${pixelsPerMeter} px/m). Camera-estimated VBT; keep camera perpendicular to bar path.`,
  };
}

// ---------------------------------------------------------------------------
// 8. Running Gait, Stationary Cycling & Jump Analysis (Sections 89–91)
// ---------------------------------------------------------------------------

export interface RunningGaitObservation {
  supported: boolean;
  reasonIfUnsupported?: string;
  avgTorsoLeanDeg: number | null;
  peakKneeFlexionDeg: number | null;
  groundContactSupported: boolean;
  observations: string[];
  limitations: string[];
}

export function analyzeRunningGait(
  frames: PoseFrame[],
  fps: number,
  cameraAngle: PoseFrame["cameraAngle"],
): RunningGaitObservation {
  if (cameraAngle === "handheld_selfie" || cameraAngle === "front") {
    return {
      supported: false,
      reasonIfUnsupported:
        "Running gait stride & posture analysis requires a stationary side-profile camera (treadmill or track side view). Handheld selfie or front-only views are rejected.",
      avgTorsoLeanDeg: null,
      peakKneeFlexionDeg: null,
      groundContactSupported: false,
      observations: [],
      limitations: ["Set phone on a tripod perpendicular to your running lane at hip height."],
    };
  }

  const tilts: number[] = [];
  const knees: number[] = [];
  for (const f of frames) {
    if (f.overallConfidence < POSE_MIN_CONFIDENCE) continue;
    const a = extractJointAngles2d(f);
    if (a.torsoInclinationFromVerticalDeg !== null) tilts.push(a.torsoInclinationFromVerticalDeg);
    if (a.leftKneeDeg !== null) knees.push(a.leftKneeDeg);
  }

  const avgTorsoLeanDeg =
    tilts.length > 0 ? Math.round((tilts.reduce((s, v) => s + v, 0) / tilts.length) * 10) / 10 : null;
  const peakKneeFlexionDeg = knees.length > 0 ? Math.round(Math.min(...knees) * 10) / 10 : null;
  const groundContactSupported = fps >= 60;

  return {
    supported: true,
    avgTorsoLeanDeg,
    peakKneeFlexionDeg,
    groundContactSupported,
    observations: [
      avgTorsoLeanDeg !== null
        ? `Average torso lean: ${avgTorsoLeanDeg}° from vertical (2D side-profile observation).`
        : "Torso lean could not be measured reliably.",
      groundContactSupported
        ? `Captured at ${fps} fps — approximate foot-contact windows observable.`
        : `Captured at ${fps} fps — ground contact time withheld because ≥60 fps stationary side view is required.`,
    ],
    limitations: [
      "2D video gait review is educational only and does not replace a clinical gait lab or force-plate assessment.",
    ],
  };
}

export interface JumpAnalysisResult {
  flightTimeSec: number;
  estimatedHeightCm: number | null;
  calibrated: boolean;
  note: string;
}

export function analyzeJumpFlight(params: {
  takeoffMs: number;
  landingMs: number;
  fps: number;
}): JumpAnalysisResult {
  const flightTimeSec = Math.max(0, Math.round(((params.landingMs - params.takeoffMs) / 1000) * 1000) / 1000);
  if (params.fps < 30 || flightTimeSec < 0.12 || flightTimeSec > 1.2) {
    return {
      flightTimeSec,
      estimatedHeightCm: null,
      calibrated: false,
      note: "Jump height estimate withheld: requires ≥30 fps stationary view and clean takeoff/landing frames.",
    };
  }
  // h = g * t^2 / 8 (standard flight-time physics approximation, assuming symmetric takeoff & landing posture)
  const hMeters = (9.81 * flightTimeSec * flightTimeSec) / 8;
  return {
    flightTimeSec,
    estimatedHeightCm: Math.round(hMeters * 1000) / 10,
    calibrated: true,
    note: `Flight-time estimate (${flightTimeSec}s at ${params.fps} fps). Assumes matching ankle/knee posture at takeoff and landing.`,
  };
}

// ---------------------------------------------------------------------------
// 9. Deterministic Reference Pose Fixtures (for Offline Lab & Automated Tests)
// ---------------------------------------------------------------------------

function makePoseFrame(
  idx: number,
  timestampMs: number,
  coords: Record<PoseLandmarkName, [number, number]>,
  opts?: { confidence?: number; lighting?: number; angle?: PoseFrame["cameraAngle"] },
): PoseFrame {
  const conf = opts?.confidence ?? 0.92;
  const landmarks: Partial<Record<PoseLandmarkName, PoseLandmarkPoint>> = {};
  (Object.keys(coords) as PoseLandmarkName[]).forEach((name) => {
    landmarks[name] = {
      name,
      x: coords[name][0],
      y: coords[name][1],
      z: 0,
      visibility: conf,
    };
  });
  return {
    frameIndex: idx,
    timestampMs,
    landmarks,
    overallConfidence: conf,
    lightingScore: opts?.lighting ?? 0.85,
    modelVersion: ML_MODEL_REGISTRY[0].version,
    cameraAngle: opts?.angle ?? "side",
    depthNote: "monocular_estimate_not_3d_mocap",
  };
}

function buildSquatFixture(reps: number): PoseFrame[] {
  const frames: PoseFrame[] = [];
  const framesPerRep = 16;
  let frameIdx = 0;
  let ts = 0;

  for (let r = 0; r < reps; r++) {
    // Slow final 2 reps slightly to exercise realistic tempo & fatigue observation
    const stepMs = r >= reps - 2 ? 150 : 120;
    for (let k = 0; k < framesPerRep; k++) {
      // 0 -> 1 -> 0 smooth depth curve
      const phase = Math.sin((k / (framesPerRep - 1)) * Math.PI);
      const hipY = 0.48 + phase * 0.22;
      const hipX = 0.46 - phase * 0.1;
      const kneeX = 0.5 + phase * 0.11;
      const kneeY = 0.68 + phase * 0.02;
      const shoulderX = 0.47 + phase * 0.04;
      const shoulderY = 0.24 + phase * 0.16;

      frames.push(
        makePoseFrame(frameIdx++, ts, {
          nose: [shoulderX + 0.02, shoulderY - 0.08],
          left_shoulder: [shoulderX, shoulderY],
          right_shoulder: [shoulderX + 0.02, shoulderY],
          left_elbow: [shoulderX + 0.08, shoulderY + 0.08],
          right_elbow: [shoulderX + 0.09, shoulderY + 0.08],
          left_wrist: [shoulderX + 0.15, shoulderY + 0.06],
          right_wrist: [shoulderX + 0.16, shoulderY + 0.06],
          left_hip: [hipX, hipY],
          right_hip: [hipX + 0.02, hipY],
          left_knee: [kneeX, kneeY],
          right_knee: [kneeX + 0.02, kneeY],
          left_ankle: [0.49, 0.88],
          right_ankle: [0.51, 0.88],
          left_heel: [0.47, 0.9],
          right_heel: [0.49, 0.9],
          left_foot_index: [0.54, 0.9],
          right_foot_index: [0.56, 0.9],
        }),
      );
      ts += stepMs;
    }
    ts += 350;
  }
  return frames;
}

function buildPushupFixture(reps: number): PoseFrame[] {
  const frames: PoseFrame[] = [];
  const framesPerRep = 14;
  let frameIdx = 0;
  let ts = 0;

  for (let r = 0; r < reps; r++) {
    for (let k = 0; k < framesPerRep; k++) {
      const phase = Math.sin((k / (framesPerRep - 1)) * Math.PI);
      // Horizontal plank body (side view)
      const shoulderY = 0.46 + phase * 0.2;
      const elbowY = 0.62 + phase * 0.04;
      const elbowX = 0.34 - phase * 0.12;
      const hipY = 0.56 + phase * 0.14;

      frames.push(
        makePoseFrame(frameIdx++, ts, {
          nose: [0.22, shoulderY - 0.03],
          left_shoulder: [0.32, shoulderY],
          right_shoulder: [0.33, shoulderY],
          left_elbow: [elbowX, elbowY],
          right_elbow: [elbowX + 0.01, elbowY],
          left_wrist: [0.34, 0.78],
          right_wrist: [0.35, 0.78],
          left_hip: [0.58, hipY],
          right_hip: [0.59, hipY],
          left_knee: [0.74, 0.68 + phase * 0.07],
          right_knee: [0.75, 0.68 + phase * 0.07],
          left_ankle: [0.88, 0.77],
          right_ankle: [0.89, 0.77],
          left_heel: [0.9, 0.78],
          right_heel: [0.91, 0.78],
          left_foot_index: [0.87, 0.81],
          right_foot_index: [0.88, 0.81],
        }),
      );
      ts += 130;
    }
    ts += 300;
  }
  return frames;
}

function buildCurlFixture(reps: number): PoseFrame[] {
  const frames: PoseFrame[] = [];
  const framesPerRep = 14;
  let frameIdx = 0;
  let ts = 0;

  for (let r = 0; r < reps; r++) {
    for (let k = 0; k < framesPerRep; k++) {
      const phase = Math.sin((k / (framesPerRep - 1)) * Math.PI);
      // Standing upright, elbow pinned, wrist sweeps upward
      const wristX = 0.52 + Math.sin(phase * Math.PI * 0.85) * 0.12;
      const wristY = 0.58 - phase * 0.28;
      frames.push(
        makePoseFrame(frameIdx++, ts, {
          nose: [0.5, 0.14],
          left_shoulder: [0.49, 0.26],
          right_shoulder: [0.51, 0.26],
          left_elbow: [0.5, 0.44],
          right_elbow: [0.52, 0.44],
          left_wrist: [wristX, wristY],
          right_wrist: [wristX + 0.02, wristY],
          left_hip: [0.49, 0.54],
          right_hip: [0.51, 0.54],
          left_knee: [0.5, 0.72],
          right_knee: [0.52, 0.72],
          left_ankle: [0.5, 0.9],
          right_ankle: [0.52, 0.9],
          left_heel: [0.48, 0.91],
          right_heel: [0.5, 0.91],
          left_foot_index: [0.54, 0.91],
          right_foot_index: [0.56, 0.91],
        }),
      );
      ts += 130;
    }
    ts += 300;
  }
  return frames;
}

function buildPoorFramingFixture(): PoseFrame[] {
  const frames: PoseFrame[] = [];
  for (let i = 0; i < 12; i++) {
    frames.push(
      makePoseFrame(
        i,
        i * 150,
        {
          nose: [0.5, 0.02],
          left_shoulder: [0.45, 0.25],
          right_shoulder: [0.55, 0.25],
          left_elbow: [0.42, 0.45],
          right_elbow: [0.58, 0.45],
          left_wrist: [0.41, 0.6],
          right_wrist: [0.59, 0.6],
          left_hip: [0.46, 0.62],
          right_hip: [0.54, 0.62],
          left_knee: [0.46, 0.98],
          right_knee: [0.54, 0.98],
          left_ankle: [0.46, 0.99],
          right_ankle: [0.54, 0.99],
          left_heel: [0.46, 0.99],
          right_heel: [0.54, 0.99],
          left_foot_index: [0.46, 0.99],
          right_foot_index: [0.54, 0.99],
        },
        { confidence: 0.34, lighting: 0.22 },
      ),
    );
  }
  return frames;
}

export interface ReferencePoseFixture {
  id: string;
  label: string;
  exerciseId: string;
  expectedReps: number;
  description: string;
  frames: PoseFrame[];
}

export const REFERENCE_POSE_FIXTURES: ReferencePoseFixture[] = [
  {
    id: "ref-squat-5",
    label: "Reference Squat (5 Reps · Side View)",
    exerciseId: "squat",
    expectedReps: 5,
    description: "Deterministic reference landmark fixture with 5 full squats and mild late-set slowing.",
    frames: buildSquatFixture(5),
  },
  {
    id: "ref-pushup-4",
    label: "Reference Push-Up (4 Reps · Side View)",
    exerciseId: "pushup",
    expectedReps: 4,
    description: "Deterministic reference landmark fixture with 4 clean floor push-ups.",
    frames: buildPushupFixture(4),
  },
  {
    id: "ref-curl-5",
    label: "Reference Bicep Curl (5 Reps · Side View)",
    exerciseId: "db-curl",
    expectedReps: 5,
    description: "Deterministic reference landmark fixture with 5 controlled standing bicep curls.",
    frames: buildCurlFixture(5),
  },
  {
    id: "ref-poor-framing",
    label: "Poor Framing & Low Light Test (Expected Suspension)",
    exerciseId: "squat",
    expectedReps: 0,
    description: "Verifies safety gate suspends analysis instead of fabricating reps or angles.",
    frames: buildPoorFramingFixture(),
  },
];

// ---------------------------------------------------------------------------
// 10. AI Gym & Equipment Scanner + QR/NFC Tag Parser (Sections 98–103)
// ---------------------------------------------------------------------------

export interface EquipmentCatalogDetectionItem {
  id: string;
  label: string;
  category: "free_weights" | "bodyweight_station" | "cardio_machine" | "resistance" | "bench_rack";
  mapsToEquipmentKey: EquipmentKey | null;
  starterNote: string;
}

export const EQUIPMENT_RECOGNITION_CATALOG: EquipmentCatalogDetectionItem[] = [
  { id: "eq-item-dumbbells", label: "Dumbbells", category: "free_weights", mapsToEquipmentKey: "dumbbells", starterNote: "Unlocks dumbbell presses, rows, curls, and RDLs." },
  { id: "eq-item-kettlebell", label: "Kettlebell", category: "free_weights", mapsToEquipmentKey: "kettlebell", starterNote: "Unlocks swings and goblet squats." },
  { id: "eq-item-bands", label: "Resistance Bands", category: "resistance", mapsToEquipmentKey: "bands", starterNote: "Unlocks band rows, presses, and pull-throughs." },
  { id: "eq-item-pullup-bar", label: "Pull-Up Bar / Rig", category: "bodyweight_station", mapsToEquipmentKey: "pullupBar", starterNote: "Unlocks pull-ups and hanging core moves." },
  { id: "eq-item-bench", label: "Bench / Plyo Box / Chair", category: "bench_rack", mapsToEquipmentKey: "chair", starterNote: "Unlocks dips, step-ups, and Bulgarian split squats." },
  { id: "eq-item-mat", label: "Exercise Mat / Open Floor", category: "bodyweight_station", mapsToEquipmentKey: "bodyweight", starterNote: "Core bodyweight and mobility space." },
  { id: "eq-item-barbell", label: "Barbell & Squat Rack", category: "bench_rack", mapsToEquipmentKey: "dumbbells", starterNote: "Maps to weighted strength progressions; enter exact plate load manually." },
  { id: "eq-item-treadmill", label: "Treadmill", category: "cardio_machine", mapsToEquipmentKey: null, starterNote: "Tracks indoor treadmill runs in Prompt 02 Activity Engine." },
  { id: "eq-item-bike", label: "Stationary Bike / Erg", category: "cardio_machine", mapsToEquipmentKey: null, starterNote: "Supports BLE FTMS or manual indoor cycling logging." },
  { id: "eq-item-rower", label: "Rowing Machine", category: "cardio_machine", mapsToEquipmentKey: null, starterNote: "Supports indoor rowing mode in Activity Engine." },
  { id: "eq-item-cable", label: "Cable Machine / Functional Trainer", category: "resistance", mapsToEquipmentKey: "bands", starterNote: "Substitutes cleanly with band pull/press patterns." },
  { id: "eq-item-smith", label: "Smith Machine", category: "bench_rack", mapsToEquipmentKey: "dumbbells", starterNote: "Guided bar path strength station." },
];

export interface EquipmentScanRecord {
  id: string;
  scannedAt: string;
  source: "qr_nfc_tag" | "manual_visual_confirm" | "camera_frame_assist";
  detectedItemIds: string[];
  confirmedItemIds: string[];
  savedProfileId?: string;
  note?: string;
}

export function parseEquipmentQrOrNfcPayload(raw: string): {
  matchedItems: EquipmentCatalogDetectionItem[];
  parsedTagLabel: string | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { matchedItems: [], parsedTagLabel: null, error: "Enter a QR code URL, NFC tag string, or equipment keyword." };
  }

  const lower = trimmed.toLowerCase();
  const matched: EquipmentCatalogDetectionItem[] = [];

  // Supports strideforge://equip/<id> or JSON {"equipment":["dumbbells","kettlebell"]} or plain text keywords
  for (const item of EQUIPMENT_RECOGNITION_CATALOG) {
    const tokens = [
      item.id.toLowerCase(),
      item.label.toLowerCase(),
      item.mapsToEquipmentKey?.toLowerCase() ?? "",
    ].filter(Boolean);
    if (tokens.some((t) => lower.includes(t) || t.split(/[\s/]+/).some((w) => w.length >= 4 && lower.includes(w)))) {
      matched.push(item);
    }
  }

  if (matched.length === 0) {
    return {
      matchedItems: [],
      parsedTagLabel: null,
      error: "No supported StrideForge equipment identifier recognized in tag. Select equipment manually below.",
    };
  }

  return {
    matchedItems: matched,
    parsedTagLabel: trimmed.slice(0, 60),
    error: null,
  };
}

export function mapConfirmedEquipmentToFlags(confirmedItemIds: string[]): Equipment {
  const eq: Equipment = {
    bodyweight: true,
    dumbbells: false,
    bands: false,
    chair: false,
    pullupBar: false,
    kettlebell: false,
  };
  for (const id of confirmedItemIds) {
    const found = EQUIPMENT_RECOGNITION_CATALOG.find((e) => e.id === id);
    if (found?.mapsToEquipmentKey) {
      eq[found.mapsToEquipmentKey] = true;
    }
  }
  return eq;
}
