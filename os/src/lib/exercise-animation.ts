import { exerciseKnowledgeById } from "./exercise-catalog";
import type { AvatarSpec } from "./types";

export type AnimationArchetype =
  | "squat"
  | "lunge"
  | "pushup"
  | "floorPress"
  | "overheadPress"
  | "dip"
  | "row"
  | "superman"
  | "pullup"
  | "curl"
  | "hinge"
  | "gluteBridge"
  | "plank"
  | "crunch"
  | "mountainClimber"
  | "burpee"
  | "jumpingJack"
  | "highKnees"
  | "calfRaise"
  | "run"
  | "rest";

export type ExerciseProp = "none" | "dumbbells" | "kettlebell" | "band" | "chair" | "pullupBar";

/** World-space pose parameters in a 180x132 studio canvas (ground y = 118).
 *  Angles in degrees:
 *  - torso: 0 = upright straight up, +90 = horizontal facing right, -90 = supine on back (head left)
 *  - limb segments (thigh/shin/upperArm/forearm): 0 = straight down, +90 = right/forward, -90 = left/back, 180 = straight up
 */
export interface PoseFrame {
  hipX: number;
  hipY: number;
  torso: number;
  thighL: number;
  shinL: number;
  thighR: number;
  shinR: number;
  upperArmL: number;
  forearmL: number;
  upperArmR: number;
  forearmR: number;
  phase?: string;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ComputedSkeleton {
  hip: Point2D;
  shoulder: Point2D;
  head: Point2D;
  torsoDeg: number;
  kneeL: Point2D;
  ankleL: Point2D;
  kneeR: Point2D;
  ankleR: Point2D;
  elbowL: Point2D;
  handL: Point2D;
  elbowR: Point2D;
  handR: Point2D;
  shadowX: number;
  shadowWidth: number;
  phase: string;
}

export interface ArchetypeMotion {
  durationMs: number;
  frames: PoseFrame[];
  label: string;
}

const STANDING: PoseFrame = {
  hipX: 90,
  hipY: 74,
  torso: 3,
  thighL: 6,
  shinL: -2,
  thighR: -5,
  shinR: -4,
  upperArmL: 10,
  forearmL: 16,
  upperArmR: -8,
  forearmR: 2,
  phase: "Ready",
};

export const ARCHETYPE_MOTIONS: Record<AnimationArchetype, ArchetypeMotion> = {
  squat: {
    durationMs: 2100,
    label: "Squat pattern",
    frames: [
      { ...STANDING, thighL: 6, shinL: -4, thighR: -4, shinR: -4, upperArmL: 24, forearmL: 36, upperArmR: 16, forearmR: 28, phase: "Stand tall" },
      {
        hipX: 84,
        hipY: 94,
        torso: 28,
        thighL: 78,
        shinL: -16,
        thighR: 72,
        shinR: -18,
        upperArmL: 84,
        forearmL: 92,
        upperArmR: 76,
        forearmR: 84,
        phase: "Drop hips",
      },
      { ...STANDING, thighL: 6, shinL: -4, thighR: -4, shinR: -4, upperArmL: 24, forearmL: 36, upperArmR: 16, forearmR: 28, phase: "Drive up" },
    ],
  },
  lunge: {
    durationMs: 2200,
    label: "Split lunge",
    frames: [
      { ...STANDING, thighL: 16, shinL: 8, thighR: -16, shinR: -18, phase: "Split stance" },
      {
        hipX: 90,
        hipY: 92,
        torso: 10,
        thighL: 76,
        shinL: -6,
        thighR: -12,
        shinR: -84,
        upperArmL: -18,
        forearmL: 48,
        upperArmR: 32,
        forearmR: 96,
        phase: "Lower knee",
      },
      { ...STANDING, thighL: 16, shinL: 8, thighR: -16, shinR: -18, phase: "Drive through heel" },
    ],
  },
  pushup: {
    durationMs: 2200,
    label: "Pressing plank",
    frames: [
      {
        hipX: 80,
        hipY: 88,
        torso: 70,
        thighL: -60,
        shinL: -58,
        thighR: -64,
        shinR: -60,
        upperArmL: 6,
        forearmL: 4,
        upperArmR: 2,
        forearmR: 2,
        phase: "Lockout",
      },
      {
        hipX: 80,
        hipY: 100,
        torso: 82,
        thighL: -74,
        shinL: -70,
        thighR: -78,
        shinR: -72,
        upperArmL: -42,
        forearmL: 58,
        upperArmR: -48,
        forearmR: 54,
        phase: "Chest to floor",
      },
      {
        hipX: 80,
        hipY: 88,
        torso: 70,
        thighL: -60,
        shinL: -58,
        thighR: -64,
        shinR: -60,
        upperArmL: 6,
        forearmL: 4,
        upperArmR: 2,
        forearmR: 2,
        phase: "Press up",
      },
    ],
  },
  floorPress: {
    durationMs: 2100,
    label: "Floor press",
    frames: [
      {
        hipX: 98,
        hipY: 110,
        torso: -86,
        thighL: 124,
        shinL: 18,
        thighR: 120,
        shinR: 14,
        upperArmL: 108,
        forearmL: 178,
        upperArmR: 100,
        forearmR: 176,
        phase: "Elbows tap floor",
      },
      {
        hipX: 98,
        hipY: 110,
        torso: -86,
        thighL: 124,
        shinL: 18,
        thighR: 120,
        shinR: 14,
        upperArmL: 174,
        forearmL: 180,
        upperArmR: 168,
        forearmR: 178,
        phase: "Press overhead",
      },
      {
        hipX: 98,
        hipY: 110,
        torso: -86,
        thighL: 124,
        shinL: 18,
        thighR: 120,
        shinR: 14,
        upperArmL: 108,
        forearmL: 178,
        upperArmR: 100,
        forearmR: 176,
        phase: "Control down",
      },
    ],
  },
  overheadPress: {
    durationMs: 2000,
    label: "Overhead press",
    frames: [
      {
        ...STANDING,
        upperArmL: 28,
        forearmL: 156,
        upperArmR: 18,
        forearmR: 152,
        phase: "Rack at shoulders",
      },
      {
        ...STANDING,
        hipY: 73,
        upperArmL: 174,
        forearmL: 178,
        upperArmR: 168,
        forearmR: 176,
        phase: "Press overhead",
      },
      {
        ...STANDING,
        upperArmL: 28,
        forearmL: 156,
        upperArmR: 18,
        forearmR: 152,
        phase: "Lower with control",
      },
    ],
  },
  dip: {
    durationMs: 2100,
    label: "Chair dip",
    frames: [
      {
        hipX: 94,
        hipY: 86,
        torso: 4,
        thighL: 78,
        shinL: 12,
        thighR: 74,
        shinR: 8,
        upperArmL: -36,
        forearmL: -6,
        upperArmR: -40,
        forearmR: -10,
        phase: "Arms extended",
      },
      {
        hipX: 96,
        hipY: 98,
        torso: 8,
        thighL: 92,
        shinL: 18,
        thighR: 88,
        shinR: 14,
        upperArmL: -88,
        forearmL: -18,
        upperArmR: -92,
        forearmR: -22,
        phase: "Dip to 90°",
      },
      {
        hipX: 94,
        hipY: 86,
        torso: 4,
        thighL: 78,
        shinL: 12,
        thighR: 74,
        shinR: 8,
        upperArmL: -36,
        forearmL: -6,
        upperArmR: -40,
        forearmR: -10,
        phase: "Press out",
      },
    ],
  },
  row: {
    durationMs: 1900,
    label: "Bent-over row",
    frames: [
      {
        hipX: 82,
        hipY: 77,
        torso: 50,
        thighL: 18,
        shinL: -14,
        thighR: 10,
        shinR: -16,
        upperArmL: 8,
        forearmL: 6,
        upperArmR: 2,
        forearmR: 2,
        phase: "Hinge & reach",
      },
      {
        hipX: 82,
        hipY: 76,
        torso: 46,
        thighL: 18,
        shinL: -14,
        thighR: 10,
        shinR: -16,
        upperArmL: -48,
        forearmL: 34,
        upperArmR: -54,
        forearmR: 28,
        phase: "Pull to hip",
      },
      {
        hipX: 82,
        hipY: 77,
        torso: 50,
        thighL: 18,
        shinL: -14,
        thighR: 10,
        shinR: -16,
        upperArmL: 8,
        forearmL: 6,
        upperArmR: 2,
        forearmR: 2,
        phase: "Lower slow",
      },
    ],
  },
  superman: {
    durationMs: 2400,
    label: "Back extension",
    frames: [
      {
        hipX: 88,
        hipY: 112,
        torso: 86,
        thighL: -86,
        shinL: -86,
        thighR: -88,
        shinR: -88,
        upperArmL: 92,
        forearmL: 92,
        upperArmR: 88,
        forearmR: 88,
        phase: "Rest on mat",
      },
      {
        hipX: 88,
        hipY: 112,
        torso: 66,
        thighL: -108,
        shinL: -112,
        thighR: -104,
        shinR: -108,
        upperArmL: 118,
        forearmL: 122,
        upperArmR: 112,
        forearmR: 116,
        phase: "Lift & squeeze",
      },
      {
        hipX: 88,
        hipY: 112,
        torso: 86,
        thighL: -86,
        shinL: -86,
        thighR: -88,
        shinR: -88,
        upperArmL: 92,
        forearmL: 92,
        upperArmR: 88,
        forearmR: 88,
        phase: "Lower slow",
      },
    ],
  },
  pullup: {
    durationMs: 2200,
    label: "Pull-up",
    frames: [
      {
        hipX: 90,
        hipY: 74,
        torso: 2,
        thighL: 6,
        shinL: -24,
        thighR: -2,
        shinR: -28,
        upperArmL: 174,
        forearmL: 178,
        upperArmR: 170,
        forearmR: 176,
        phase: "Dead hang",
      },
      {
        hipX: 90,
        hipY: 56,
        torso: 4,
        thighL: 12,
        shinL: -34,
        thighR: 4,
        shinR: -38,
        upperArmL: 68,
        forearmL: 172,
        upperArmR: 60,
        forearmR: 170,
        phase: "Chest to bar",
      },
      {
        hipX: 90,
        hipY: 74,
        torso: 2,
        thighL: 6,
        shinL: -24,
        thighR: -2,
        shinR: -28,
        upperArmL: 174,
        forearmL: 178,
        upperArmR: 170,
        forearmR: 176,
        phase: "Control down",
      },
    ],
  },
  curl: {
    durationMs: 1800,
    label: "Bicep curl",
    frames: [
      { ...STANDING, upperArmL: 6, forearmL: 12, upperArmR: 0, forearmR: 8, phase: "Full extension" },
      { ...STANDING, upperArmL: 10, forearmL: 144, upperArmR: 4, forearmR: 138, phase: "Squeeze biceps" },
      { ...STANDING, upperArmL: 6, forearmL: 12, upperArmR: 0, forearmR: 8, phase: "Lower slow" },
    ],
  },
  hinge: {
    durationMs: 2100,
    label: "Hip hinge",
    frames: [
      { ...STANDING, upperArmL: 10, forearmL: 12, upperArmR: 4, forearmR: 6, phase: "Lockout glutes" },
      {
        hipX: 82,
        hipY: 78,
        torso: 62,
        thighL: 20,
        shinL: -12,
        thighR: 14,
        shinR: -14,
        upperArmL: 6,
        forearmL: 4,
        upperArmR: 0,
        forearmR: 0,
        phase: "Hips back",
      },
      { ...STANDING, upperArmL: 10, forearmL: 12, upperArmR: 4, forearmR: 6, phase: "Snap hips" },
    ],
  },
  gluteBridge: {
    durationMs: 2200,
    label: "Glute bridge",
    frames: [
      {
        hipX: 96,
        hipY: 111,
        torso: -86,
        thighL: 126,
        shinL: 18,
        thighR: 122,
        shinR: 14,
        upperArmL: 86,
        forearmL: 88,
        upperArmR: 82,
        forearmR: 86,
        phase: "Start on mat",
      },
      {
        hipX: 98,
        hipY: 92,
        torso: -56,
        thighL: 100,
        shinL: 8,
        thighR: 96,
        shinR: 6,
        upperArmL: 86,
        forearmL: 88,
        upperArmR: 82,
        forearmR: 86,
        phase: "Drive & squeeze",
      },
      {
        hipX: 96,
        hipY: 111,
        torso: -86,
        thighL: 126,
        shinL: 18,
        thighR: 122,
        shinR: 14,
        upperArmL: 86,
        forearmL: 88,
        upperArmR: 82,
        forearmR: 86,
        phase: "Lower slow",
      },
    ],
  },
  plank: {
    durationMs: 2800,
    label: "Core brace",
    frames: [
      {
        hipX: 80,
        hipY: 90,
        torso: 74,
        thighL: -64,
        shinL: -62,
        thighR: -68,
        shinR: -64,
        upperArmL: 4,
        forearmL: 2,
        upperArmR: 0,
        forearmR: 0,
        phase: "Brace core",
      },
      {
        hipX: 80,
        hipY: 88,
        torso: 72,
        thighL: -62,
        shinL: -60,
        thighR: -66,
        shinR: -62,
        upperArmL: 6,
        forearmL: 4,
        upperArmR: -2,
        forearmR: 2,
        phase: "Hold steady",
      },
      {
        hipX: 80,
        hipY: 90,
        torso: 74,
        thighL: -64,
        shinL: -62,
        thighR: -68,
        shinR: -64,
        upperArmL: 4,
        forearmL: 2,
        upperArmR: 0,
        forearmR: 0,
        phase: "Breathe",
      },
    ],
  },
  crunch: {
    durationMs: 2000,
    label: "Core drive",
    frames: [
      {
        hipX: 94,
        hipY: 110,
        torso: -82,
        thighL: 158,
        shinL: 78,
        thighR: 110,
        shinR: 92,
        upperArmL: 162,
        forearmL: 170,
        upperArmR: 110,
        forearmR: 120,
        phase: "Brace & extend",
      },
      {
        hipX: 94,
        hipY: 110,
        torso: -64,
        thighL: 112,
        shinL: 92,
        thighR: 158,
        shinR: 78,
        upperArmL: 112,
        forearmL: 124,
        upperArmR: 164,
        forearmR: 170,
        phase: "Switch sides",
      },
      {
        hipX: 94,
        hipY: 110,
        torso: -82,
        thighL: 158,
        shinL: 78,
        thighR: 110,
        shinR: 92,
        upperArmL: 162,
        forearmL: 170,
        upperArmR: 110,
        forearmR: 120,
        phase: "Control core",
      },
    ],
  },
  mountainClimber: {
    durationMs: 1200,
    label: "Mountain climbers",
    frames: [
      {
        hipX: 80,
        hipY: 89,
        torso: 72,
        thighL: 46,
        shinL: -48,
        thighR: -62,
        shinR: -60,
        upperArmL: 4,
        forearmL: 4,
        upperArmR: 0,
        forearmR: 0,
        phase: "Drive left knee",
      },
      {
        hipX: 80,
        hipY: 89,
        torso: 72,
        thighL: -62,
        shinL: -60,
        thighR: 46,
        shinR: -48,
        upperArmL: 4,
        forearmL: 4,
        upperArmR: 0,
        forearmR: 0,
        phase: "Drive right knee",
      },
      {
        hipX: 80,
        hipY: 89,
        torso: 72,
        thighL: 46,
        shinL: -48,
        thighR: -62,
        shinR: -60,
        upperArmL: 4,
        forearmL: 4,
        upperArmR: 0,
        forearmR: 0,
        phase: "Keep hips low",
      },
    ],
  },
  burpee: {
    durationMs: 2800,
    label: "Burpee flow",
    frames: [
      { ...STANDING, phase: "Stand" },
      {
        hipX: 84,
        hipY: 94,
        torso: 34,
        thighL: 78,
        shinL: -18,
        thighR: 72,
        shinR: -20,
        upperArmL: 28,
        forearmL: 16,
        upperArmR: 22,
        forearmR: 12,
        phase: "Drop down",
      },
      {
        hipX: 80,
        hipY: 92,
        torso: 74,
        thighL: -64,
        shinL: -60,
        thighR: -68,
        shinR: -62,
        upperArmL: 4,
        forearmL: 4,
        upperArmR: 0,
        forearmR: 0,
        phase: "Kick to plank",
      },
      {
        hipX: 90,
        hipY: 71,
        torso: 2,
        thighL: 10,
        shinL: -8,
        thighR: -8,
        shinR: -14,
        upperArmL: 162,
        forearmL: 170,
        upperArmR: 156,
        forearmR: 166,
        phase: "Jump tall",
      },
      { ...STANDING, phase: "Land soft" },
    ],
  },
  jumpingJack: {
    durationMs: 1200,
    label: "Jumping jack",
    frames: [
      { ...STANDING, thighL: 4, shinL: 2, thighR: -4, shinR: -2, upperArmL: 12, forearmL: 12, upperArmR: -12, forearmR: -12, phase: "In" },
      {
        hipX: 90,
        hipY: 69,
        torso: 0,
        thighL: 28,
        shinL: 20,
        thighR: -28,
        shinR: -20,
        upperArmL: 154,
        forearmL: 166,
        upperArmR: -154,
        forearmR: -166,
        phase: "Out & reach",
      },
      { ...STANDING, thighL: 4, shinL: 2, thighR: -4, shinR: -2, upperArmL: 12, forearmL: 12, upperArmR: -12, forearmR: -12, phase: "Light feet" },
    ],
  },
  highKnees: {
    durationMs: 950,
    label: "High knees",
    frames: [
      {
        hipX: 90,
        hipY: 71,
        torso: 8,
        thighL: 84,
        shinL: -14,
        thighR: -10,
        shinR: -14,
        upperArmL: -36,
        forearmL: 44,
        upperArmR: 48,
        forearmR: 128,
        phase: "Drive left",
      },
      {
        hipX: 90,
        hipY: 71,
        torso: 8,
        thighL: -10,
        shinL: -14,
        thighR: 84,
        shinR: -14,
        upperArmL: 48,
        forearmL: 128,
        upperArmR: -36,
        forearmR: 44,
        phase: "Drive right",
      },
      {
        hipX: 90,
        hipY: 71,
        torso: 8,
        thighL: 84,
        shinL: -14,
        thighR: -10,
        shinR: -14,
        upperArmL: -36,
        forearmL: 44,
        upperArmR: 48,
        forearmR: 128,
        phase: "Pump arms",
      },
    ],
  },
  calfRaise: {
    durationMs: 1600,
    label: "Calf raise",
    frames: [
      { ...STANDING, phase: "Heels flat" },
      { ...STANDING, hipY: 68, upperArmL: 18, forearmL: 28, upperArmR: 10, forearmR: 20, phase: "Rise on toes" },
      { ...STANDING, phase: "Slow lower" },
    ],
  },
  run: {
    durationMs: 900,
    label: "Running stride",
    frames: [
      {
        hipX: 90,
        hipY: 72,
        torso: 14,
        thighL: 54,
        shinL: -6,
        thighR: -36,
        shinR: -84,
        upperArmL: -42,
        forearmL: 42,
        upperArmR: 46,
        forearmR: 124,
        phase: "Stride",
      },
      {
        hipX: 90,
        hipY: 70,
        torso: 14,
        thighL: -36,
        shinL: -84,
        thighR: 54,
        shinR: -6,
        upperArmL: 46,
        forearmL: 124,
        upperArmR: -42,
        forearmR: 42,
        phase: "Cadence",
      },
      {
        hipX: 90,
        hipY: 72,
        torso: 14,
        thighL: 54,
        shinL: -6,
        thighR: -36,
        shinR: -84,
        upperArmL: -42,
        forearmL: 42,
        upperArmR: 46,
        forearmR: 124,
        phase: "Drive",
      },
    ],
  },
  rest: {
    durationMs: 2600,
    label: "Active recovery",
    frames: [
      { ...STANDING, hipY: 74, torso: 4, upperArmL: 18, forearmL: 42, upperArmR: -12, forearmR: 16, phase: "Inhale" },
      { ...STANDING, hipY: 72.5, torso: 2, upperArmL: 26, forearmL: 56, upperArmR: -18, forearmR: 26, phase: "Recover" },
      { ...STANDING, hipY: 74, torso: 4, upperArmL: 18, forearmL: 42, upperArmR: -12, forearmR: 16, phase: "Exhale" },
    ],
  },
};

const EXERCISE_ARCHETYPE_MAP: Record<string, AnimationArchetype> = {
  pushup: "pushup",
  "knee-pushup": "pushup",
  "diamond-pushup": "pushup",
  "archer-pushup": "pushup",
  "pike-pushup": "pushup",
  "wall-hspu": "pushup",
  "chair-dip": "dip",
  "db-press": "floorPress",
  "db-ohp": "overheadPress",
  "band-press": "floorPress",
  "band-ohp": "overheadPress",
  superman: "superman",
  "band-row": "row",
  "db-row": "row",
  pullup: "pullup",
  "band-curl": "curl",
  "db-curl": "curl",
  squat: "squat",
  "goblet-squat": "squat",
  "split-squat": "lunge",
  "reverse-lunge": "lunge",
  "bulgarian-split": "lunge",
  "jump-squat": "squat",
  "glute-bridge": "gluteBridge",
  "single-leg-bridge": "gluteBridge",
  rdl: "hinge",
  "kb-swing": "hinge",
  "band-pullthrough": "hinge",
  plank: "plank",
  "dead-bug": "crunch",
  "plank-shoulder-tap": "plank",
  bicycle: "crunch",
  "hollow-hold": "crunch",
  "mountain-climber": "mountainClimber",
  burpee: "burpee",
  "jumping-jack": "jumpingJack",
  "high-knees": "highKnees",
  skater: "lunge",
  "step-up": "lunge",
  "calf-raise": "calfRaise",
  "wall-sit": "squat",
};

const EXERCISE_PROP_MAP: Record<string, ExerciseProp> = {
  "db-press": "dumbbells",
  "db-ohp": "dumbbells",
  "db-row": "dumbbells",
  "db-curl": "dumbbells",
  "goblet-squat": "dumbbells",
  rdl: "dumbbells",
  "kb-swing": "kettlebell",
  "band-press": "band",
  "band-ohp": "band",
  "band-row": "band",
  "band-curl": "band",
  "band-pullthrough": "band",
  "chair-dip": "chair",
  "bulgarian-split": "chair",
  "step-up": "chair",
  pullup: "pullupBar",
};

export function resolveAnimationArchetype(exerciseId: string): AnimationArchetype {
  const direct = EXERCISE_ARCHETYPE_MAP[exerciseId];
  if (direct) return direct;

  const ex = exerciseKnowledgeById.get(exerciseId);

  // Name patterns run even when the id is missing from the knowledge catalog
  // (custom exercises, alias ids) so e.g. "deadlift" still hinges instead of squatting.
  const id = exerciseId.toLowerCase();
  if (/lunge|split|step-up|curtsy|skater|pistol/.test(id)) return "lunge";
  if (/bridge|hip-thrust|frog-pump|clamshell/.test(id)) return "gluteBridge";
  if (/calf/.test(id)) return "calfRaise";
  if (/pullup|chinup|hang|inverted-row/.test(id)) return "pullup";
  if (/curl|tricep-extension|hammer|skull/.test(id)) return "curl";
  if (/dip/.test(id)) return "dip";
  if (/ohp|overhead|arnold|thruster|raise|halo|windmill|clean-press/.test(id)) return "overheadPress";
  if (/bench|floor-press|fly|chest-press/.test(id)) return "floorPress";
  if (/pushup|push-up|bear-crawl|inchworm/.test(id)) return "pushup";
  if (/row|pull-apart|face-pull|shrug|pulldown|lat/.test(id)) return "row";
  if (/superman|bird-dog|swimmer|cobra|cat-cow|thoracic|extension/.test(id)) return "superman";
  if (/climber/.test(id)) return "mountainClimber";
  if (/burpee|sprawl/.test(id)) return "burpee";
  if (/jack|star-jump|jump-rope/.test(id)) return "jumpingJack";
  if (/high-knee|butt-kick|skip|march|stride|sprint|run|shuffle/.test(id)) return "highKnees";
  if (/plank|side-plank|pallof|carry/.test(id)) return "plank";
  if (/crunch|bug|hollow|v-up|twist|leg-raise|flutter|toe-touch|roll-up|hundred|teaser/.test(id)) return "crunch";
  if (/hinge|rdl|deadlift|swing|good-morning|pullthrough/.test(id)) return "hinge";
  if (/squat|sit|sumo|box-jump|broad-jump/.test(id)) return "squat";
  if (/child|breath|savasana|stretch|pigeon|hamstring|quad-stretch|hip-flexor|downward|warrior|tree/.test(id)) return "rest";

  if (!ex) return "squat";

  switch (ex.pattern) {
    case "push":
      return "pushup";
    case "pull":
      return "row";
    case "hinge":
      return "hinge";
    case "core":
      return "plank";
    case "cardio":
      return "jumpingJack";
    case "squat":
    default:
      return "squat";
  }
}

export function resolveExerciseProp(exerciseId: string): ExerciseProp {
  const direct = EXERCISE_PROP_MAP[exerciseId];
  if (direct) return direct;
  const ex = exerciseKnowledgeById.get(exerciseId);
  if (!ex) return "none";
  if (ex.equipment.includes("kettlebell")) return "kettlebell";
  if (ex.equipment.includes("dumbbells")) return "dumbbells";
  if (ex.equipment.includes("pullupBar")) return "pullupBar";
  if (ex.equipment.includes("bands")) return "band";
  if (ex.equipment.includes("chair")) return "chair";
  return "none";
}

const PRESET_PALETTES: Record<string, { skin: string; kit: string; shorts: string; hair: string }> = {
  maverick: { skin: "#7d4c31", kit: "#22d3ee", shorts: "#141920", hair: "#0f1318" },
  striker: { skin: "#c98d64", kit: "#F7B32B", shorts: "#1a2028", hair: "#161b22" },
  valkyrie: { skin: "#dfa883", kit: "#e07a5f", shorts: "#1a2028", hair: "#2b211c" },
  ironclad: { skin: "#7d4c31", kit: "#4fd18b", shorts: "#171d24", hair: "#12161c" },
  flow: { skin: "#f1c7a6", kit: "#5b9bd5", shorts: "#1a2028", hair: "#2a201b" },
  phoenix: { skin: "#a96e49", kit: "#F7B32B", shorts: "#1b2029", hair: "#181d24" },
  mentor: { skin: "#c98d64", kit: "#c9a84e", shorts: "#1b212a", hair: "#6b7480" },
};

export function resolveAvatarAppearance(spec: AvatarSpec): {
  skin: string;
  kit: string;
  shorts: string;
  hair: string;
  accessory: AvatarSpec["accessory"];
} {
  if (spec.mode === "preset" && spec.presetId && PRESET_PALETTES[spec.presetId]) {
    const p = PRESET_PALETTES[spec.presetId];
    return { ...p, accessory: spec.accessory ?? "headband" };
  }
  return {
    skin: spec.skin || "#c98d64",
    kit: spec.color || "#F7B32B",
    shorts: "#1a2028",
    hair: "#161b22",
    accessory: spec.accessory ?? "none",
  };
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolatePose(archetype: AnimationArchetype, progress01: number): PoseFrame {
  const def = ARCHETYPE_MOTIONS[archetype] ?? ARCHETYPE_MOTIONS.squat;
  const frames = def.frames;
  if (frames.length === 1) return frames[0];

  const p = ((progress01 % 1) + 1) % 1;
  const segCount = frames.length - 1;
  const scaled = p * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = easeInOutSine(scaled - idx);
  const a = frames[idx];
  const b = frames[idx + 1];

  return {
    hipX: lerp(a.hipX, b.hipX, localT),
    hipY: lerp(a.hipY, b.hipY, localT),
    torso: lerp(a.torso, b.torso, localT),
    thighL: lerp(a.thighL, b.thighL, localT),
    shinL: lerp(a.shinL, b.shinL, localT),
    thighR: lerp(a.thighR, b.thighR, localT),
    shinR: lerp(a.shinR, b.shinR, localT),
    upperArmL: lerp(a.upperArmL, b.upperArmL, localT),
    forearmL: lerp(a.forearmL, b.forearmL, localT),
    upperArmR: lerp(a.upperArmR, b.upperArmR, localT),
    forearmR: lerp(a.forearmR, b.forearmR, localT),
    phase: localT < 0.5 ? (a.phase ?? def.label) : (b.phase ?? def.label),
  };
}

const TORSO_LEN = 29;
const NECK_LEN = 10.5;
const THIGH_LEN = 22;
const SHIN_LEN = 21.5;
const UPPER_ARM_LEN = 18;
const FOREARM_LEN = 17.5;

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeSkeleton(pose: PoseFrame): ComputedSkeleton {
  const hip: Point2D = { x: r2(pose.hipX), y: r2(pose.hipY) };
  const tRad = rad(pose.torso);

  const shoulder: Point2D = {
    x: r2(hip.x + TORSO_LEN * Math.sin(tRad)),
    y: r2(hip.y - TORSO_LEN * Math.cos(tRad)),
  };
  const head: Point2D = {
    x: r2(shoulder.x + NECK_LEN * Math.sin(tRad)),
    y: r2(shoulder.y - NECK_LEN * Math.cos(tRad)),
  };

  const downVec = (origin: Point2D, deg: number, len: number): Point2D => ({
    x: r2(origin.x + len * Math.sin(rad(deg))),
    y: r2(origin.y + len * Math.cos(rad(deg))),
  });

  const kneeL = downVec(hip, pose.thighL, THIGH_LEN);
  const ankleL = downVec(kneeL, pose.shinL, SHIN_LEN);
  const kneeR = downVec(hip, pose.thighR, THIGH_LEN);
  const ankleR = downVec(kneeR, pose.shinR, SHIN_LEN);

  const elbowL = downVec(shoulder, pose.upperArmL, UPPER_ARM_LEN);
  const handL = downVec(elbowL, pose.forearmL, FOREARM_LEN);
  const elbowR = downVec(shoulder, pose.upperArmR, UPPER_ARM_LEN);
  const handR = downVec(elbowR, pose.forearmR, FOREARM_LEN);

  const minX = Math.min(hip.x, shoulder.x, ankleL.x, ankleR.x, handL.x, handR.x);
  const maxX = Math.max(hip.x, shoulder.x, ankleL.x, ankleR.x, handL.x, handR.x);
  const shadowX = r2((minX + maxX) / 2);
  const shadowWidth = r2(Math.max(34, Math.min(92, (maxX - minX) * 0.95)));

  return {
    hip,
    shoulder,
    head,
    torsoDeg: r2(pose.torso),
    kneeL,
    ankleL,
    kneeR,
    ankleR,
    elbowL,
    handL,
    elbowR,
    handR,
    shadowX,
    shadowWidth,
    phase: pose.phase ?? "Move",
  };
}
