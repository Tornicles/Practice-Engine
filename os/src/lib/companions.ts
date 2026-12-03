import type { AnimationArchetype } from "./exercise-animation";

export type WorkoutCompanionId =
  | "companion_01_strength"
  | "companion_02_mobility"
  | "companion_03_hiit"
  | "companion_04_boxing"
  | "companion_05_functional"
  | "companion_06_kettlebell";

export type WorkoutCompanionSelection = WorkoutCompanionId | "none";

export type CompanionAnimationSupport = "rig-2d" | "static-3d-concept";

export type CompanionPlayerState = "playing" | "paused" | "rest";

export type CompanionCoreExerciseKey =
  | "squat"
  | "pushup"
  | "reverse-lunge"
  | "jumping-jack"
  | "plank";

export type CompanionPlaybackMode =
  | "hidden"
  | "animated-2d"
  | "static-concept"
  | "static-unsupported"
  | "static-reduced-motion"
  | "static-fallback";

export interface CompanionRigPalette {
  style: "anime" | "comic" | "flat";
  skin: string;
  skinShadow: string;
  hair: string;
  top: string;
  topAccent: string;
  bottom: string;
  bottomStripe: string;
  shoe: string;
  shoeSole: string;
  outline: string;
  outlineWidth: number;
  handWraps?: string;
  hijab?: { outer: string; inner: string; undercap: string };
  hairStyle: "spiky-anime" | "curly-bun" | "hijab";
}

export interface WorkoutCompanion {
  id: WorkoutCompanionId;
  code: string;
  specialty: string;
  name: string;
  styleLabel: string;
  outfitSummary: string;
  assetPath: string;
  altText: string;
  accentColor: string;
  animationSupport: CompanionAnimationSupport;
  supportedExercises: readonly CompanionCoreExerciseKey[];
  animationNote: string;
  rigPalette?: CompanionRigPalette;
}

export const COMPANION_CORE_EXERCISES: readonly {
  key: CompanionCoreExerciseKey;
  label: string;
  archetype: AnimationArchetype;
  exerciseIds: readonly string[];
}[] = [
  {
    key: "squat",
    label: "Bodyweight squats",
    archetype: "squat",
    exerciseIds: ["squat", "goblet-squat", "jump-squat"],
  },
  {
    key: "pushup",
    label: "Push-ups",
    archetype: "pushup",
    exerciseIds: ["pushup", "knee-pushup", "diamond-pushup"],
  },
  {
    key: "reverse-lunge",
    label: "Reverse lunges",
    archetype: "lunge",
    exerciseIds: ["reverse-lunge", "split-squat"],
  },
  {
    key: "jumping-jack",
    label: "Jumping jacks",
    archetype: "jumpingJack",
    exerciseIds: ["jumping-jack"],
  },
  {
    key: "plank",
    label: "Planks",
    archetype: "plank",
    exerciseIds: ["plank", "plank-shoulder-tap"],
  },
] as const;

const CORE_KEYS: readonly CompanionCoreExerciseKey[] = [
  "squat",
  "pushup",
  "reverse-lunge",
  "jumping-jack",
  "plank",
];

export const WORKOUT_COMPANIONS: readonly WorkoutCompanion[] = [
  {
    id: "companion_01_strength",
    code: "01",
    specialty: "Strength",
    name: "01 · Strength",
    styleLabel: "Realistic 3D",
    outfitSummary: "Charcoal and lime performance kit",
    assetPath: "/companions/companion-01-strength.png",
    altText:
      "Strength workout companion in realistic 3D style wearing a charcoal athletic shirt and joggers with lime trim and matching sneakers",
    accentColor: "#a3e635",
    animationSupport: "static-3d-concept",
    supportedExercises: [],
    animationNote:
      "Static full-body 3D concept asset. Displays alongside the approved exercise reference demo without distorting the image.",
  },
  {
    id: "companion_02_mobility",
    code: "02",
    specialty: "Mobility",
    name: "02 · Mobility",
    styleLabel: "Stylized 3D",
    outfitSummary: "Purple tracksuit and long dark braid",
    assetPath: "/companions/companion-02-mobility.png",
    altText:
      "Mobility workout companion in stylized 3D style with a long dark braid wearing a purple zip tracksuit, dark joggers with lilac stripes, and lavender sneakers",
    accentColor: "#a78bfa",
    animationSupport: "static-3d-concept",
    supportedExercises: [],
    animationNote:
      "Static full-body 3D concept asset. Displays alongside the approved exercise reference demo without distorting the image.",
  },
  {
    id: "companion_03_hiit",
    code: "03",
    specialty: "HIIT",
    name: "03 · HIIT",
    styleLabel: "Sports anime",
    outfitSummary: "Red athletic tee and navy joggers",
    assetPath: "/companions/companion-03-hiit.png",
    altText:
      "HIIT workout companion in sports anime style with spiky dark hair wearing a fitted red athletic shirt, navy joggers with white side stripes, and red trainers",
    accentColor: "#ef4444",
    animationSupport: "rig-2d",
    supportedExercises: CORE_KEYS,
    animationNote:
      "Articulated 2D anime rig animates bodyweight squats, push-ups, reverse lunges, jumping jacks, and planks; static on other moves.",
    rigPalette: {
      style: "anime",
      skin: "#efb786",
      skinShadow: "#cf8f5e",
      hair: "#271b18",
      top: "#c73135",
      topAccent: "#f1f5f9",
      bottom: "#252e4f",
      bottomStripe: "#e2e8f0",
      shoe: "#c73135",
      shoeSole: "#f8fafc",
      outline: "#131720",
      outlineWidth: 1.5,
      hairStyle: "spiky-anime",
    },
  },
  {
    id: "companion_04_boxing",
    code: "04",
    specialty: "Boxing",
    name: "04 · Boxing",
    styleLabel: "Comic-book",
    outfitSummary: "Blue shirt, curly bun, and black hand wraps",
    assetPath: "/companions/companion-04-boxing.png",
    altText:
      "Boxing workout companion in comic-book illustration style with a curly brown bun, wearing a blue t-shirt, black hand wraps, dark joggers, and white trainers",
    accentColor: "#3b82f6",
    animationSupport: "rig-2d",
    supportedExercises: CORE_KEYS,
    animationNote:
      "Articulated 2D comic-book rig animates bodyweight squats, push-ups, reverse lunges, jumping jacks, and planks; static on other moves.",
    rigPalette: {
      style: "comic",
      skin: "#dc9a63",
      skinShadow: "#b57441",
      hair: "#3c2319",
      top: "#2554c7",
      topAccent: "#60a5fa",
      bottom: "#2e2c2e",
      bottomStripe: "#d4cec3",
      shoe: "#eef2f6",
      shoeSole: "#2554c7",
      outline: "#0b0d12",
      outlineWidth: 2.1,
      handWraps: "#1f2430",
      hairStyle: "curly-bun",
    },
  },
  {
    id: "companion_05_functional",
    code: "05",
    specialty: "Functional Fitness",
    name: "05 · Functional Fitness",
    styleLabel: "Flat illustration",
    outfitSummary: "Teal sports hijab and matching athletic outfit",
    assetPath: "/companions/companion-05-functional.png",
    altText:
      "Functional Fitness workout companion in flat illustration style wearing a teal sports hijab, deep slate-teal long-sleeve top with aqua side panels, matching joggers, and teal sneakers",
    accentColor: "#2dd4bf",
    animationSupport: "rig-2d",
    supportedExercises: CORE_KEYS,
    animationNote:
      "Articulated 2D flat-vector rig animates bodyweight squats, push-ups, reverse lunges, jumping jacks, and planks; static on other moves.",
    rigPalette: {
      style: "flat",
      skin: "#e39c67",
      skinShadow: "#c88250",
      hair: "#12262b",
      top: "#1b3a40",
      topAccent: "#38b2ac",
      bottom: "#19353b",
      bottomStripe: "#2dd4bf",
      shoe: "#17343a",
      shoeSole: "#7ee8db",
      outline: "#11282d",
      outlineWidth: 0.7,
      hijab: {
        outer: "#137a78",
        inner: "#0e5d5e",
        undercap: "#152b30",
      },
      hairStyle: "hijab",
    },
  },
  {
    id: "companion_06_kettlebell",
    code: "06",
    specialty: "Kettlebell",
    name: "06 · Kettlebell",
    styleLabel: "Low-poly 3D",
    outfitSummary: "Orange faceted tee and dark geometric pants",
    assetPath: "/companions/companion-06-kettlebell.png",
    altText:
      "Kettlebell workout companion in low-poly 3D style with short beard wearing an orange geometric t-shirt, dark charcoal faceted pants, and orange-accented sneakers",
    accentColor: "#f97316",
    animationSupport: "static-3d-concept",
    supportedExercises: [],
    animationNote:
      "Static full-body low-poly 3D concept asset. Displays alongside the approved exercise reference demo without distorting the image.",
  },
] as const;

export const DEFAULT_WORKOUT_COMPANION: WorkoutCompanionSelection = "companion_03_hiit";

export const WORKOUT_COMPANION_IDS: readonly WorkoutCompanionId[] = WORKOUT_COMPANIONS.map((c) => c.id);

export function getCompanionById(
  selection: WorkoutCompanionSelection | string | undefined | null,
): WorkoutCompanion | null {
  if (!selection || selection === "none") return null;
  return WORKOUT_COMPANIONS.find((c) => c.id === selection) ?? null;
}

export function isValidCompanionSelection(value: unknown): value is WorkoutCompanionSelection {
  if (value === "none") return true;
  return typeof value === "string" && WORKOUT_COMPANIONS.some((c) => c.id === value);
}

export function normalizeCompanionSelection(value: unknown): WorkoutCompanionSelection {
  return isValidCompanionSelection(value) ? value : DEFAULT_WORKOUT_COMPANION;
}

export function resolveCompanionExerciseKey(exerciseId: string): CompanionCoreExerciseKey | null {
  const normalized = exerciseId.trim().toLowerCase();
  for (const entry of COMPANION_CORE_EXERCISES) {
    if (entry.exerciseIds.includes(normalized)) return entry.key;
  }
  return null;
}

export function resolveCompanionArchetype(
  exerciseKey: CompanionCoreExerciseKey,
  playerState: CompanionPlayerState,
): AnimationArchetype {
  if (playerState === "rest") return "rest";
  const match = COMPANION_CORE_EXERCISES.find((e) => e.key === exerciseKey);
  return match?.archetype ?? "squat";
}

export interface CompanionPlaybackResolution {
  mode: CompanionPlaybackMode;
  companion: WorkoutCompanion | null;
  exerciseKey: CompanionCoreExerciseKey | null;
  isAnimated: boolean;
  statusLabel: string;
  detailText: string;
}

export function resolveCompanionPlaybackMode(params: {
  selection: WorkoutCompanionSelection | undefined;
  exerciseId: string;
  playerState: CompanionPlayerState;
  reducedMotion: boolean;
  assetError?: boolean;
}): CompanionPlaybackResolution {
  const companion = getCompanionById(params.selection ?? DEFAULT_WORKOUT_COMPANION);
  if (!companion) {
    return {
      mode: "hidden",
      companion: null,
      exerciseKey: null,
      isAnimated: false,
      statusLabel: "No companion",
      detailText: "Companion hidden in settings.",
    };
  }

  const exerciseKey = resolveCompanionExerciseKey(params.exerciseId);

  if (params.assetError && companion.animationSupport === "static-3d-concept") {
    return {
      mode: "static-fallback",
      companion,
      exerciseKey,
      isAnimated: false,
      statusLabel: "Static fallback · Asset unavailable",
      detailText: "Companion image could not load. Reference demo and rep timer continue uninterrupted.",
    };
  }

  if (companion.animationSupport === "static-3d-concept") {
    return {
      mode: "static-concept",
      companion,
      exerciseKey,
      isAnimated: false,
      statusLabel: "Static companion · Reference demo active",
      detailText: `${companion.styleLabel} concept art stays crisp and unstretched while the approved demo guides movement.`,
    };
  }

  if (params.reducedMotion) {
    return {
      mode: "static-reduced-motion",
      companion,
      exerciseKey,
      isAnimated: false,
      statusLabel: "Static view · Reduced motion",
      detailText: "Reduced motion is active. Companion movement is paused.",
    };
  }

  if (!exerciseKey || !companion.supportedExercises.includes(exerciseKey)) {
    return {
      mode: "static-unsupported",
      companion,
      exerciseKey: null,
      isAnimated: false,
      statusLabel: "Static companion · No rig for this move",
      detailText: "Animation is not available for this exercise yet. Follow the reference demo and instructions.",
    };
  }

  if (params.assetError) {
    return {
      mode: "static-fallback",
      companion,
      exerciseKey,
      isAnimated: false,
      statusLabel: "Static fallback · Asset unavailable",
      detailText: "Companion image fallback active. Workout timer continues uninterrupted.",
    };
  }

  const stateWord =
    params.playerState === "paused"
      ? "Paused"
      : params.playerState === "rest"
        ? "Rest & recover"
        : "Demonstrating";

  return {
    mode: "animated-2d",
    companion,
    exerciseKey,
    isAnimated: params.playerState !== "paused",
    statusLabel: `Animated 2D rig · ${stateWord}`,
    detailText: `Synced to workout player (${params.playerState}).`,
  };
}

export const COMPANION_ANIMATION_MATRIX = WORKOUT_COMPANIONS.map((c) => ({
  id: c.id,
  name: c.name,
  styleLabel: c.styleLabel,
  animationSupport: c.animationSupport,
  exercises: Object.fromEntries(
    COMPANION_CORE_EXERCISES.map((ex) => [
      ex.key,
      c.animationSupport === "rig-2d" && c.supportedExercises.includes(ex.key) ? "animated-2d" : "static",
    ]),
  ) as Record<CompanionCoreExerciseKey, "animated-2d" | "static">,
}));
