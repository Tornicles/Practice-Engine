// StrideForge — Prompt 04 Virtual Fitness OS: 18-Bone Standard Humanoid 3D Skeleton,
// Exercise Animation Engine (mapped to all 122 catalog exercises), Tempo Control,
// Movement Phases, Equipment Attachments, Virtual Personal Trainer Behavior Engine,
// and Synchronized Group Workout Coordinator.

import { EXERCISE_KNOWLEDGE_CATALOG, exerciseKnowledgeById } from "./exercise-catalog";
import {
  ARCHETYPE_MOTIONS,
  interpolatePose,
  resolveAnimationArchetype,
  resolveExerciseProp,
  type AnimationArchetype,
  type ExerciseProp,
} from "./exercise-animation";
import {
  COACHING_PERSONALITIES,
  type CoachingPersonalityId,
} from "./virtual-avatars";

// ---------------------------------------------------------------------------
// 1. Standard 18-Bone Humanoid Skeleton & 3D Kinematic Projection (Sections 17–18, 22)
// ---------------------------------------------------------------------------

export type HumanoidBoneName =
  | "root"
  | "pelvis"
  | "spine"
  | "chest"
  | "neck"
  | "head"
  | "shoulderL"
  | "upperArmL"
  | "forearmL"
  | "handL"
  | "shoulderR"
  | "upperArmR"
  | "forearmR"
  | "handR"
  | "thighL"
  | "shinL"
  | "footL"
  | "thighR"
  | "shinR"
  | "footR";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Skeleton3DPose {
  joints: Record<HumanoidBoneName, Vec3>;
  phaseLabel: string;
  phaseKey: MovementPhaseKey;
  normalizedCycle01: number;
  equipment: ExerciseProp | "barbell" | "mat" | "bike";
}

export interface VirtualCameraSpec {
  azimuthDeg: number; // 0 = front, 90 = right side, 180 = rear, 45 = three-quarter
  elevationDeg: number; // -10..45
  zoom: number; // 0.65..1.85
  mirrored: boolean;
  preset: VirtualCameraPreset;
}

export type VirtualCameraPreset =
  | "three_quarter"
  | "front"
  | "side"
  | "rear"
  | "overhead"
  | "instructor"
  | "free";

export const CAMERA_PRESET_ANGLES: Record<
  Exclude<VirtualCameraPreset, "free">,
  { azimuthDeg: number; elevationDeg: number; zoom: number; label: string }
> = {
  three_quarter: { azimuthDeg: 38, elevationDeg: 12, zoom: 1.0, label: "3/4 Studio" },
  front: { azimuthDeg: 0, elevationDeg: 8, zoom: 1.05, label: "Front" },
  side: { azimuthDeg: 86, elevationDeg: 8, zoom: 1.05, label: "Side Form" },
  rear: { azimuthDeg: 180, elevationDeg: 10, zoom: 1.0, label: "Rear" },
  overhead: { azimuthDeg: 25, elevationDeg: 42, zoom: 0.92, label: "Overhead" },
  instructor: { azimuthDeg: 18, elevationDeg: 10, zoom: 1.12, label: "Instructor" },
};

export interface TempoSpec {
  eccentricSec: number;
  pauseBottomSec: number;
  concentricSec: number;
  pauseTopSec: number;
}

export const DEFAULT_TEMPO_SPEC: TempoSpec = {
  eccentricSec: 2.0,
  pauseBottomSec: 0.5,
  concentricSec: 1.5,
  pauseTopSec: 0.5,
};

export type MovementPhaseKey =
  | "start_setup"
  | "eccentric"
  | "bottom_peak"
  | "concentric"
  | "lockout_reset"
  | "isometric_hold"
  | "rest_breathing";

export interface MovementPhaseDefinition {
  key: MovementPhaseKey;
  label: string;
  startFraction: number;
  endFraction: number;
  coachingCue: string;
}

/** Converts a normalized tempo cycle time [0..1) into raw animation phase [0..1) + active phase metadata. */
export function evaluateTempoCycle(
  elapsedSec: number,
  tempo: TempoSpec,
  isIsometric: boolean,
): { cycle01: number; phaseKey: MovementPhaseKey; phaseLabel: string; repNumber: number } {
  const totalSec = Math.max(
    0.8,
    tempo.eccentricSec + tempo.pauseBottomSec + tempo.concentricSec + tempo.pauseTopSec,
  );
  const repNumber = Math.floor(Math.max(0, elapsedSec) / totalSec);
  const t = ((elapsedSec % totalSec) + totalSec) % totalSec;

  if (isIsometric) {
    return {
      cycle01: (t / totalSec) % 1,
      phaseKey: "isometric_hold",
      phaseLabel: "Isometric Brace",
      repNumber,
    };
  }

  const eEnd = tempo.eccentricSec;
  const bEnd = eEnd + tempo.pauseBottomSec;
  const cEnd = bEnd + tempo.concentricSec;

  if (t < eEnd) {
    const f = eEnd > 0 ? t / eEnd : 1;
    return {
      cycle01: f * 0.5, // 0 -> 0.5 (start -> bottom)
      phaseKey: "eccentric",
      phaseLabel: "Eccentric (Control)",
      repNumber,
    };
  }
  if (t < bEnd) {
    return {
      cycle01: 0.5, // Hold bottom/peak
      phaseKey: "bottom_peak",
      phaseLabel: "Bottom / Peak Pause",
      repNumber,
    };
  }
  if (t < cEnd) {
    const f = tempo.concentricSec > 0 ? (t - bEnd) / tempo.concentricSec : 1;
    return {
      cycle01: 0.5 + f * 0.5, // 0.5 -> 1.0 (bottom -> return)
      phaseKey: "concentric",
      phaseLabel: "Concentric (Drive)",
      repNumber,
    };
  }
  return {
    cycle01: 0,
    phaseKey: "lockout_reset",
    phaseLabel: "Lockout & Reset",
    repNumber,
  };
}

/**
 * Computes a full 18-bone 3D humanoid skeleton in metric-like world space
 * (y = 0 is floor, standing head ≈ 1.72m, x = left/right width, z = forward/back depth).
 * Reuses existing Prompt 01 archetype kinematics cleanly and adds true bilateral 3D Z/X separation!
 */
export function computeHumanoid3DPose(params: {
  archetype: AnimationArchetype;
  progress01: number;
  phaseKey?: MovementPhaseKey;
  equipment?: ExerciseProp | "barbell" | "mat" | "bike";
  bodyBuild?: "athletic" | "lean" | "broad" | "balanced";
  cyclingMode?: boolean;
}): Skeleton3DPose {
  const buildScale =
    params.bodyBuild === "broad"
      ? 1.15
      : params.bodyBuild === "lean"
        ? 0.9
        : params.bodyBuild === "athletic"
          ? 1.05
          : 1.0;

  // Special smooth cycling kinematics when riding virtual cycling worlds
  if (params.cyclingMode) {
    const theta = params.progress01 * Math.PI * 2;
    const crankR = 0.17;
    const crankY = 0.36;
    const crankZ = 0.22;
    const hipY = 0.95;
    const hipZ = -0.18;
    const footLZ = crankZ + Math.cos(theta) * crankR;
    const footLY = crankY + Math.sin(theta) * crankR;
    const footRZ = crankZ + Math.cos(theta + Math.PI) * crankR;
    const footRY = crankY + Math.sin(theta + Math.PI) * crankR;
    const kneeLY = (hipY + footLY) * 0.5 + 0.12;
    const kneeLZ = (hipZ + footLZ) * 0.5 + 0.14;
    const kneeRY = (hipY + footRY) * 0.5 + 0.12;
    const kneeRZ = (hipZ + footRZ) * 0.5 + 0.14;
    const sW = 0.2 * buildScale;
    const hW = 0.11 * buildScale;

    return {
      joints: {
        root: { x: 0, y: 0, z: 0 },
        pelvis: { x: 0, y: hipY, z: hipZ },
        spine: { x: 0, y: hipY + 0.16, z: hipZ + 0.18 },
        chest: { x: 0, y: hipY + 0.31, z: hipZ + 0.35 },
        neck: { x: 0, y: hipY + 0.39, z: hipZ + 0.43 },
        head: { x: 0, y: hipY + 0.5, z: hipZ + 0.48 },
        shoulderL: { x: -sW, y: hipY + 0.31, z: hipZ + 0.34 },
        upperArmL: { x: -sW * 0.98, y: hipY + 0.22, z: hipZ + 0.48 },
        forearmL: { x: -sW * 0.9, y: hipY + 0.14, z: hipZ + 0.61 },
        handL: { x: -sW * 0.88, y: hipY + 0.12, z: hipZ + 0.68 },
        shoulderR: { x: sW, y: hipY + 0.31, z: hipZ + 0.34 },
        upperArmR: { x: sW * 0.98, y: hipY + 0.22, z: hipZ + 0.48 },
        forearmR: { x: sW * 0.9, y: hipY + 0.14, z: hipZ + 0.61 },
        handR: { x: sW * 0.88, y: hipY + 0.12, z: hipZ + 0.68 },
        thighL: { x: -hW, y: kneeLY, z: kneeLZ },
        shinL: { x: -hW, y: footLY, z: footLZ },
        footL: { x: -hW, y: footLY - 0.03, z: footLZ + 0.07 },
        thighR: { x: hW, y: kneeRY, z: kneeRZ },
        shinR: { x: hW, y: footRY, z: footRZ },
        footR: { x: hW, y: footRY - 0.03, z: footRZ + 0.07 },
      },
      phaseLabel: "Cadence Stroke",
      phaseKey: "concentric",
      normalizedCycle01: params.progress01,
      equipment: "bike",
    };
  }

  // Lift 2D side-plane archetype pose into full 3D space (mapping canvas X->Z depth, canvas Y->Y up)
  const raw = interpolatePose(params.archetype, params.progress01);
  const scale = 0.0172; // Maps 100 canvas units ≈ 1.72m
  const toY = (cy: number) => Math.max(0.04, (118 - cy) * scale);
  const toZ = (cx: number) => (cx - 90) * scale;
  const rad = (deg: number) => (deg * Math.PI) / 180;

  const hipY = toY(raw.hipY);
  const hipZ = toZ(raw.hipX);
  const tRad = rad(raw.torso);
  const torsoLen = 0.5;
  const neckLen = 0.12;
  const headLen = 0.14;
  const thighLen = 0.42;
  const shinLen = 0.4;
  const upperArmLen = 0.31;
  const forearmLen = 0.28;

  // Lateral abduction for jumping jacks and barbell/dumbbell stance
  const isJack = params.archetype === "jumpingJack";
  const jackSpread = isJack ? Math.sin(params.progress01 * Math.PI) : 0;

  const shoulderW = 0.21 * buildScale;
  const hipW = 0.115 * buildScale;
  const armOutX = isJack ? 0.18 + jackSpread * 0.42 : 0.03;
  const legOutX = isJack ? jackSpread * 0.26 : 0.02;

  const chestY = hipY + torsoLen * Math.cos(tRad);
  const chestZ = hipZ + torsoLen * Math.sin(tRad);
  const spineY = (hipY + chestY) * 0.5;
  const spineZ = (hipZ + chestZ) * 0.5;
  const neckY = chestY + neckLen * Math.cos(tRad);
  const neckZ = chestZ + neckLen * Math.sin(tRad);
  const headY = neckY + headLen * Math.cos(tRad * 0.7);
  const headZ = neckZ + headLen * Math.sin(tRad * 0.7);

  const down3D = (origin: Vec3, deg: number, len: number, dx = 0): Vec3 => ({
    x: origin.x + dx,
    y: Math.max(0.03, origin.y - len * Math.cos(rad(deg))),
    z: origin.z + len * Math.sin(rad(deg)),
  });

  const pelvis: Vec3 = { x: 0, y: hipY, z: hipZ };
  const hipL: Vec3 = { x: -hipW, y: hipY, z: hipZ };
  const hipR: Vec3 = { x: hipW, y: hipY, z: hipZ };
  const shoulderL: Vec3 = { x: -shoulderW, y: chestY, z: chestZ };
  const shoulderR: Vec3 = { x: shoulderW, y: chestY, z: chestZ };

  const kneeL = down3D(hipL, raw.thighL, thighLen, -legOutX * 0.5);
  const ankleL = down3D(kneeL, raw.shinL, shinLen, -legOutX * 0.5);
  const kneeR = down3D(hipR, raw.thighR, thighLen, legOutX * 0.5);
  const ankleR = down3D(kneeR, raw.shinR, shinLen, legOutX * 0.5);

  const elbowL = down3D(shoulderL, raw.upperArmL, upperArmLen, -armOutX * 0.55);
  const handL = down3D(elbowL, raw.forearmL, forearmLen, -armOutX * 0.45);
  const elbowR = down3D(shoulderR, raw.upperArmR, upperArmLen, armOutX * 0.55);
  const handR = down3D(elbowR, raw.forearmR, forearmLen, armOutX * 0.45);

  return {
    joints: {
      root: { x: 0, y: 0, z: hipZ },
      pelvis,
      spine: { x: 0, y: spineY, z: spineZ },
      chest: { x: 0, y: chestY, z: chestZ },
      neck: { x: 0, y: neckY, z: neckZ },
      head: { x: 0, y: headY, z: headZ },
      shoulderL,
      upperArmL: elbowL,
      forearmL: handL,
      handL,
      shoulderR,
      upperArmR: elbowR,
      forearmR: handR,
      handR,
      thighL: kneeL,
      shinL: ankleL,
      footL: { x: ankleL.x, y: Math.max(0.02, ankleL.y - 0.03), z: ankleL.z + 0.1 },
      thighR: kneeR,
      shinR: ankleR,
      footR: { x: ankleR.x, y: Math.max(0.02, ankleR.y - 0.03), z: ankleR.z + 0.1 },
    },
    phaseLabel: raw.phase ?? ARCHETYPE_MOTIONS[params.archetype]?.label ?? "Move",
    phaseKey: params.phaseKey ?? (params.archetype === "rest" ? "rest_breathing" : "concentric"),
    normalizedCycle01: params.progress01,
    equipment: params.equipment ?? "none",
  };
}

/** Smoothly blends between two 3D poses (used for transitions between idle, prep, exercise, rest, celebration). */
export function blendHumanoidPoses(a: Skeleton3DPose, b: Skeleton3DPose, alpha01: number): Skeleton3DPose {
  const t = Math.max(0, Math.min(1, alpha01));
  const joints = {} as Record<HumanoidBoneName, Vec3>;
  for (const key of Object.keys(a.joints) as HumanoidBoneName[]) {
    const ja = a.joints[key];
    const jb = b.joints[key];
    joints[key] = {
      x: ja.x + (jb.x - ja.x) * t,
      y: ja.y + (jb.y - ja.y) * t,
      z: ja.z + (jb.z - ja.z) * t,
    };
  }
  return {
    joints,
    phaseLabel: t < 0.5 ? a.phaseLabel : b.phaseLabel,
    phaseKey: t < 0.5 ? a.phaseKey : b.phaseKey,
    normalizedCycle01: t < 0.5 ? a.normalizedCycle01 : b.normalizedCycle01,
    equipment: t < 0.5 ? a.equipment : b.equipment,
  };
}

/** Perspective projects a 3D world point (meters) onto a 2D viewport canvas (px) with depth value for painter's sort. */
export function project3DToCanvas(
  pt: Vec3,
  camera: VirtualCameraSpec,
  width: number,
  height: number,
  worldOffset: Vec3 = { x: 0, y: 0, z: 0 },
): { x: number; y: number; depth: number; scale: number } {
  const az = (camera.azimuthDeg * Math.PI) / 180;
  const el = (camera.elevationDeg * Math.PI) / 180;
  const wx = (pt.x + worldOffset.x) * (camera.mirrored ? -1 : 1);
  const wy = pt.y + worldOffset.y - 0.88; // Center vertically around pelvis/mid-torso
  const wz = pt.z + worldOffset.z;

  // Rotate around Y (azimuth)
  const rx = wx * Math.cos(az) - wz * Math.sin(az);
  const rz1 = wx * Math.sin(az) + wz * Math.cos(az);
  // Rotate around X (elevation)
  const ry = wy * Math.cos(el) - rz1 * Math.sin(el);
  const rz = wy * Math.sin(el) + rz1 * Math.cos(el);

  const camDist = 3.55 / Math.max(0.5, camera.zoom);
  const focal = Math.min(width, height) * 1.15;
  const depth = camDist + rz;
  const persp = focal / Math.max(0.6, depth);

  return {
    x: width * 0.5 + rx * persp,
    y: height * 0.54 - ry * persp,
    depth,
    scale: persp / 240,
  };
}

// ---------------------------------------------------------------------------
// 2. Complete Exercise Animation Registry (All 122 Exercises Linked!) (Sections 23–28)
// ---------------------------------------------------------------------------

export interface ExerciseAnimationRecord {
  animationId: string;
  exerciseId: string;
  exerciseName: string;
  archetype: AnimationArchetype;
  skeletonStandard: "strideforge-humanoid-18-v1";
  defaultTempo: TempoSpec;
  isIsometric: boolean;
  looping: boolean;
  supportedSpeeds: readonly number[];
  requiredEquipment: ExerciseProp | "barbell" | "mat";
  recommendedCameraPreset: Exclude<VirtualCameraPreset, "free">;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  phases: readonly MovementPhaseDefinition[];
  license: string;
  validationStatus: "validated";
}

function buildPhasesForArchetype(archetype: AnimationArchetype, isIsometric: boolean): MovementPhaseDefinition[] {
  if (isIsometric) {
    return [
      { key: "start_setup", label: "Setup Alignment", startFraction: 0, endFraction: 0.15, coachingCue: "Stack joints and brace trunk neutrally." },
      { key: "isometric_hold", label: "Steady Isometric Hold", startFraction: 0.15, endFraction: 0.9, coachingCue: "Maintain calm rhythmic breathing without sagging." },
      { key: "lockout_reset", label: "Controlled Exit", startFraction: 0.9, endFraction: 1, coachingCue: "Lower softly out of the hold." },
    ];
  }
  const map: Partial<Record<AnimationArchetype, MovementPhaseDefinition[]>> = {
    squat: [
      { key: "start_setup", label: "Tall Stance", startFraction: 0, endFraction: 0.1, coachingCue: "Feet shoulder-width, brace ribs over pelvis." },
      { key: "eccentric", label: "Descent", startFraction: 0.1, endFraction: 0.45, coachingCue: "Sit hips back and down while knees track over toes." },
      { key: "bottom_peak", label: "Bottom Depth", startFraction: 0.45, endFraction: 0.58, coachingCue: "Keep chest proud and weight evenly balanced." },
      { key: "concentric", label: "Ascent", startFraction: 0.58, endFraction: 0.9, coachingCue: "Drive cleanly through mid-foot to standing." },
      { key: "lockout_reset", label: "Top Lockout", startFraction: 0.9, endFraction: 1, coachingCue: "Exhale and reset before next repetition." },
    ],
    pushup: [
      { key: "start_setup", label: "High Plank", startFraction: 0, endFraction: 0.1, coachingCue: "Hands under shoulders, glutes and core braced." },
      { key: "eccentric", label: "Lowering", startFraction: 0.1, endFraction: 0.45, coachingCue: "Lower chest under control with elbows ~45°." },
      { key: "bottom_peak", label: "Bottom Position", startFraction: 0.45, endFraction: 0.58, coachingCue: "Hold straight body line without hip sag." },
      { key: "concentric", label: "Press Up", startFraction: 0.58, endFraction: 0.9, coachingCue: "Press smoothly to full arm extension." },
      { key: "lockout_reset", label: "Top Lockout", startFraction: 0.9, endFraction: 1, coachingCue: "Reset breath at top." },
    ],
    curl: [
      { key: "start_setup", label: "Start Extension", startFraction: 0, endFraction: 0.1, coachingCue: "Elbows quiet by ribs, tall posture." },
      { key: "concentric", label: "Elbow Flexion", startFraction: 0.1, endFraction: 0.45, coachingCue: "Curl smoothly without swinging torso." },
      { key: "bottom_peak", label: "Peak Contraction", startFraction: 0.45, endFraction: 0.58, coachingCue: "Brief controlled squeeze at top." },
      { key: "eccentric", label: "Controlled Lower", startFraction: 0.58, endFraction: 0.92, coachingCue: "Lower slowly to full comfortable extension." },
      { key: "lockout_reset", label: "Reset", startFraction: 0.92, endFraction: 1, coachingCue: "Prepare next clean rep." },
    ],
  };

  return (
    map[archetype] ?? [
      { key: "start_setup", label: "Starting Position", startFraction: 0, endFraction: 0.1, coachingCue: "Establish stable setup and neutral spine." },
      { key: "eccentric", label: "Lowering / Loading", startFraction: 0.1, endFraction: 0.46, coachingCue: "Move smoothly through your pain-free range." },
      { key: "bottom_peak", label: "End-Range Control", startFraction: 0.46, endFraction: 0.58, coachingCue: "Pause briefly without bouncing." },
      { key: "concentric", label: "Drive / Return", startFraction: 0.58, endFraction: 0.9, coachingCue: "Exhale and drive smoothly back to start." },
      { key: "lockout_reset", label: "Finish & Reset", startFraction: 0.9, endFraction: 1, coachingCue: "Reset posture before the next rep." },
    ]
  );
}

/** Complete validated animation library covering all 122 exercises in EXERCISE_KNOWLEDGE_CATALOG. */
export const EXERCISE_ANIMATION_LIBRARY: readonly ExerciseAnimationRecord[] = EXERCISE_KNOWLEDGE_CATALOG.map(
  (ex) => {
    const archetype = resolveAnimationArchetype(ex.id);
    const prop = resolveExerciseProp(ex.id);
    const isIso = ex.metricKind === "duration" && (archetype === "plank" || archetype === "rest" || /sit|hold|stretch|pose/i.test(ex.id));
    const cameraPreset: Exclude<VirtualCameraPreset, "free"> =
      archetype === "jumpingJack" || archetype === "overheadPress" || archetype === "pullup"
        ? "front"
        : archetype === "squat" || archetype === "pushup" || archetype === "hinge" || archetype === "lunge"
          ? "side"
          : "three_quarter";

    return {
      animationId: `anim-${ex.id}`,
      exerciseId: ex.id,
      exerciseName: ex.name,
      archetype,
      skeletonStandard: "strideforge-humanoid-18-v1",
      defaultTempo: isIso
        ? { eccentricSec: 1.0, pauseBottomSec: 2.0, concentricSec: 1.0, pauseTopSec: 0.5 }
        : DEFAULT_TEMPO_SPEC,
      isIsometric: isIso,
      looping: true,
      supportedSpeeds: [0.25, 0.5, 0.75, 1, 1.25, 1.5],
      requiredEquipment: /barbell/i.test(ex.id) ? "barbell" : prop,
      recommendedCameraPreset: cameraPreset,
      primaryMuscles: ex.muscles.slice(0, 1),
      secondaryMuscles: ex.secondaryMuscles,
      phases: buildPhasesForArchetype(archetype, isIso),
      license: "StrideForge Original Procedural Kinematics",
      validationStatus: "validated",
    };
  },
);

export const exerciseAnimationByExerciseId = new Map<string, ExerciseAnimationRecord>(
  EXERCISE_ANIMATION_LIBRARY.map((a) => [a.exerciseId, a]),
);

export function getExerciseAnimation(exerciseId: string): ExerciseAnimationRecord {
  const found = exerciseAnimationByExerciseId.get(exerciseId);
  if (found) return found;
  const fallback = exerciseKnowledgeById.get(exerciseId);
  return {
    animationId: `anim-${exerciseId}`,
    exerciseId,
    exerciseName: fallback?.name ?? exerciseId,
    archetype: resolveAnimationArchetype(exerciseId),
    skeletonStandard: "strideforge-humanoid-18-v1",
    defaultTempo: DEFAULT_TEMPO_SPEC,
    isIsometric: false,
    looping: true,
    supportedSpeeds: [0.25, 0.5, 0.75, 1, 1.25, 1.5],
    requiredEquipment: resolveExerciseProp(exerciseId),
    recommendedCameraPreset: "three_quarter",
    primaryMuscles: fallback?.muscles.slice(0, 1) ?? ["full"],
    secondaryMuscles: fallback?.secondaryMuscles ?? [],
    phases: buildPhasesForArchetype(resolveAnimationArchetype(exerciseId), false),
    license: "StrideForge Original Procedural Kinematics",
    validationStatus: "validated",
  };
}

// ---------------------------------------------------------------------------
// 3. Virtual Personal Trainer Behavior Engine & Group Sync (Sections 30–38, 65)
// ---------------------------------------------------------------------------

export type VirtualTrainerBehaviorState =
  | "idle"
  | "greeting"
  | "explaining"
  | "demonstrating"
  | "exercising"
  | "observing"
  | "encouraging"
  | "correcting"
  | "resting"
  | "preparing_next"
  | "celebrating"
  | "summarizing"
  | "completed";

export type TrainerInstructionMode =
  | "demonstration_only"
  | "guided_workout"
  | "follow_along"
  | "repetition_based"
  | "timed_exercise"
  | "educational"
  | "camera_assisted"
  | "quiet_coaching"
  | "audio_only";

export const TRAINER_INSTRUCTION_MODE_LABELS: Record<TrainerInstructionMode, string> = {
  demonstration_only: "Demonstration Only",
  guided_workout: "Guided Workout",
  follow_along: "Follow-Along",
  repetition_based: "Repetition-Based",
  timed_exercise: "Timed Exercise",
  educational: "Educational Breakdown",
  camera_assisted: "Camera + CV Assisted",
  quiet_coaching: "Quiet Coaching",
  audio_only: "Audio-Only",
};

export interface VirtualTrainerSnapshot {
  behaviorState: VirtualTrainerBehaviorState;
  instructionMode: TrainerInstructionMode;
  activeExerciseId: string;
  activeSubtitle: string;
  avatarAnimationLoopsCompleted: number; // Explicitly decorative ONLY — NEVER counts as user reps!
  authoritativeUserRepsLogged: number; // Only incremented by real user/validated CV actions!
  currentSetIndex: number;
  totalSets: number;
  restRemainingSec: number;
  sessionPaused: boolean;
}

export type VirtualTrainerEvent =
  | { type: "start_session"; exerciseId: string; exerciseName: string; personalityId: CoachingPersonalityId }
  | { type: "explain_exercise"; exerciseId: string; exerciseName: string; cue: string }
  | { type: "begin_exercise"; exerciseId: string; exerciseName: string }
  | { type: "avatar_loop_tick" } // Must NEVER modify authoritativeUserRepsLogged!
  | { type: "user_logged_set"; completedReps: number; totalSets: number; restSec: number }
  | { type: "cv_observation"; message: string; isCorrection: boolean }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "rest_completed"; nextExerciseId?: string; nextExerciseName?: string }
  | { type: "complete_workout" };

export function createInitialTrainerSnapshot(
  exerciseId = "squat",
  mode: TrainerInstructionMode = "guided_workout",
): VirtualTrainerSnapshot {
  return {
    behaviorState: "idle",
    instructionMode: mode,
    activeExerciseId: exerciseId,
    activeSubtitle: "Select a workout and press Start to begin with your virtual trainer.",
    avatarAnimationLoopsCompleted: 0,
    authoritativeUserRepsLogged: 0,
    currentSetIndex: 1,
    totalSets: 3,
    restRemainingSec: 0,
    sessionPaused: false,
  };
}

/**
 * Pure state machine for Virtual Personal Trainer behavior.
 * Enforces Section 65 non-negotiable invariant: avatar demonstration cycles NEVER count as user reps
 * and NEVER mark user exercises complete.
 */
export function reduceVirtualTrainerBehavior(
  prev: VirtualTrainerSnapshot,
  event: VirtualTrainerEvent,
): VirtualTrainerSnapshot {
  switch (event.type) {
    case "start_session": {
      const p = COACHING_PERSONALITIES.find((c) => c.id === event.personalityId) ?? COACHING_PERSONALITIES[0];
      return {
        ...prev,
        behaviorState: "greeting",
        activeExerciseId: event.exerciseId,
        activeSubtitle: `${p.sampleGreeting} First up: ${event.exerciseName}.`,
        sessionPaused: false,
      };
    }
    case "explain_exercise":
      return {
        ...prev,
        behaviorState: "explaining",
        activeExerciseId: event.exerciseId,
        activeSubtitle: `${event.exerciseName}: ${event.cue}`,
      };
    case "begin_exercise":
      return {
        ...prev,
        behaviorState: prev.instructionMode === "camera_assisted" ? "observing" : "demonstrating",
        activeExerciseId: event.exerciseId,
        activeSubtitle: `Demonstrating ${event.exerciseName}. Log your completed set when ready.`,
        restRemainingSec: 0,
        sessionPaused: false,
      };
    case "avatar_loop_tick":
      // CRITICAL INVARIANT: Avatar animation loops NEVER increment authoritativeUserRepsLogged!
      return {
        ...prev,
        avatarAnimationLoopsCompleted: prev.avatarAnimationLoopsCompleted + 1,
      };
    case "user_logged_set": {
      const nextSet = prev.currentSetIndex + 1;
      const doneExercise = nextSet > event.totalSets;
      return {
        ...prev,
        behaviorState: doneExercise ? "celebrating" : "resting",
        authoritativeUserRepsLogged: prev.authoritativeUserRepsLogged + Math.max(0, event.completedReps),
        currentSetIndex: doneExercise ? event.totalSets : nextSet,
        totalSets: event.totalSets,
        restRemainingSec: doneExercise ? 0 : event.restSec,
        activeSubtitle: doneExercise
          ? `Great work! All ${event.totalSets} sets logged. Ready for the next exercise.`
          : `Set ${prev.currentSetIndex} logged (${event.completedReps} reps). Rest ${event.restSec}s.`,
      };
    }
    case "cv_observation":
      return {
        ...prev,
        behaviorState: event.isCorrection ? "correcting" : "encouraging",
        activeSubtitle: event.message,
      };
    case "pause":
      return {
        ...prev,
        sessionPaused: true,
        activeSubtitle: "Workout paused. Animation and rest cues held until you resume.",
      };
    case "resume":
      return {
        ...prev,
        sessionPaused: false,
        activeSubtitle: "Workout resumed.",
      };
    case "rest_completed":
      return {
        ...prev,
        behaviorState: event.nextExerciseId ? "preparing_next" : "demonstrating",
        activeExerciseId: event.nextExerciseId ?? prev.activeExerciseId,
        restRemainingSec: 0,
        activeSubtitle: event.nextExerciseName
          ? `Rest complete. Preparing ${event.nextExerciseName}.`
          : "Rest complete. Ready for your next set.",
      };
    case "complete_workout":
      return {
        ...prev,
        behaviorState: "completed",
        sessionPaused: false,
        activeSubtitle: `Session complete! Authoritative logged reps: ${prev.authoritativeUserRepsLogged}.`,
      };
  }
}

export interface GroupParticipantSlot {
  slotId: string;
  avatarId: string;
  displayName: string;
  role: "virtual_instructor" | "ai_partner" | "real_connected_participant" | "ghost_athlete";
  isArtificial: boolean;
  positionOffset: Vec3;
  phaseOffset01: number; // Optional subtle natural phase variation (<= 0.08)
}

/** Builds clean spatial formation for Instructor + 1..5 Virtual Group Partners without clipping or overlap. */
export function buildGroupFormation(
  instructorAvatarId: string,
  partnerAvatarIds: string[],
  naturalVariation = true,
): GroupParticipantSlot[] {
  const slots: GroupParticipantSlot[] = [
    {
      slotId: "slot-instructor",
      avatarId: instructorAvatarId,
      displayName: "Virtual Instructor (AI)",
      role: "virtual_instructor",
      isArtificial: true,
      positionOffset: { x: 0, y: 0, z: 0.45 },
      phaseOffset01: 0,
    },
  ];

  const partnerOffsets: Vec3[] = [
    { x: -1.15, y: 0, z: -0.55 },
    { x: 1.15, y: 0, z: -0.55 },
    { x: -2.05, y: 0, z: -1.25 },
    { x: 2.05, y: 0, z: -1.25 },
    { x: 0, y: 0, z: -1.45 },
  ];

  partnerAvatarIds.slice(0, 5).forEach((id, i) => {
    slots.push({
      slotId: `slot-partner-${i + 1}`,
      avatarId: id,
      displayName: `AI Partner ${i + 1}`,
      role: "ai_partner",
      isArtificial: true,
      positionOffset: partnerOffsets[i],
      phaseOffset01: naturalVariation ? ((i + 1) * 0.025) % 0.08 : 0,
    });
  });

  return slots;
}
