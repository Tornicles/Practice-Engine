// StrideForge — Prompt 01 Training Programs, Unified Workout Execution State Machine,
// Previous Performance Intelligence, Progressive Overload, Fitness Calendar,
// Comprehensive Personal Records, and Measurable Fitness Goals.

import { EXERCISE_KNOWLEDGE_CATALOG, exerciseKnowledgeById } from "./exercise-catalog";
import type {
  EquipmentKey,
  ExerciseSetLog,
  RunSession,
  SetEntry,
  WorkoutBlock,
  WorkoutSession,
} from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Unified Authoritative Workout Session State Machine (Sections 34 & 37)
// ---------------------------------------------------------------------------

export type SessionLifecycleState =
  | "created"
  | "preparing"
  | "active"
  | "paused"
  | "resting"
  | "interrupted"
  | "recovering"
  | "completed"
  | "abandoned";

const VALID_TRANSITIONS: Record<SessionLifecycleState, SessionLifecycleState[]> = {
  created: ["preparing", "active", "abandoned"],
  preparing: ["active", "abandoned"],
  active: ["paused", "resting", "interrupted", "completed", "abandoned"],
  paused: ["active", "resting", "interrupted", "completed", "abandoned"],
  resting: ["active", "paused", "interrupted", "completed", "abandoned"],
  interrupted: ["recovering", "completed", "abandoned"],
  recovering: ["active", "paused", "completed", "abandoned"],
  completed: [],
  abandoned: [],
};

export function canTransitionSessionState(
  from: SessionLifecycleState,
  to: SessionLifecycleState,
): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from].includes(to);
}

export interface InProgressWorkoutSession {
  id: string;
  planId: string;
  planVersion: number;
  title: string;
  focus: string;
  targetMinutes: number;
  state: SessionLifecycleState;
  startedAtMs: number;
  lastSavedAtMs: number;
  pausedAccumulatedMs: number;
  pausedAtMs?: number;
  /** Snapshot of blocks at start so template edits never corrupt in-progress or completed logs. */
  blocks: WorkoutBlock[];
  /** Per-block logged sets keyed by `${exerciseId}-${index}`. */
  setState: Record<string, SetEntry[]>;
  activeBlockIndex: number;
  substitutions: Record<number, { originalExerciseId: string; replacementExerciseId: string }>;
  notes?: string;
}

export function transitionWorkoutSession(
  session: InProgressWorkoutSession,
  nextState: SessionLifecycleState,
  nowMs = Date.now(),
): { ok: true; session: InProgressWorkoutSession } | { ok: false; error: string } {
  if (!canTransitionSessionState(session.state, nextState)) {
    return {
      ok: false,
      error: `Invalid workout session state transition: ${session.state} → ${nextState}.`,
    };
  }
  let pausedAccumulatedMs = session.pausedAccumulatedMs;
  let pausedAtMs = session.pausedAtMs;

  if (nextState === "paused" && session.state !== "paused") {
    pausedAtMs = nowMs;
  } else if (session.state === "paused" && (nextState === "active" || nextState === "resting")) {
    if (pausedAtMs) {
      pausedAccumulatedMs += Math.max(0, nowMs - pausedAtMs);
    }
    pausedAtMs = undefined;
  }

  return {
    ok: true,
    session: {
      ...session,
      state: nextState,
      lastSavedAtMs: nowMs,
      pausedAccumulatedMs,
      pausedAtMs,
    },
  };
}

export function computeElapsedWorkoutMinutes(
  session: Pick<InProgressWorkoutSession, "startedAtMs" | "pausedAccumulatedMs" | "pausedAtMs" | "state">,
  nowMs = Date.now(),
): number {
  const effectiveNow = session.state === "paused" && session.pausedAtMs ? session.pausedAtMs : nowMs;
  const activeMs = Math.max(0, effectiveNow - session.startedAtMs - session.pausedAccumulatedMs);
  return Math.max(1, Math.round(activeMs / 60_000));
}

// ---------------------------------------------------------------------------
// 2. Previous Exercise Performance Intelligence (Section 36)
// ---------------------------------------------------------------------------

export interface PreviousExercisePerformance {
  exerciseId: string;
  lastDate: string;
  lastSets: SetEntry[];
  bestWeightKg: number;
  bestReps: number;
  totalSessions: number;
  previousNotes?: string;
}

export function getPreviousExercisePerformance(
  exerciseId: string,
  sessions: WorkoutSession[],
): PreviousExercisePerformance | null {
  const matching: { session: WorkoutSession; log: ExerciseSetLog }[] = [];
  for (const s of sessions) {
    const found = (s.setLogs ?? []).find((l) => l.exerciseId === exerciseId && l.sets.some((st) => st.done));
    if (found) matching.push({ session: s, log: found });
  }
  if (matching.length === 0) return null;

  matching.sort((a, b) => b.session.date.localeCompare(a.session.date));
  const latest = matching[0];
  let bestWeightKg = 0;
  let bestReps = 0;
  for (const item of matching) {
    for (const st of item.log.sets) {
      if (!st.done) continue;
      if (st.weightKg > bestWeightKg) bestWeightKg = st.weightKg;
      if (st.reps > bestReps) bestReps = st.reps;
    }
  }

  return {
    exerciseId,
    lastDate: latest.session.date,
    lastSets: latest.log.sets.filter((s) => s.done).map((s) => ({ ...s, done: false })),
    bestWeightKg,
    bestReps,
    totalSessions: matching.length,
    previousNotes: latest.session.notes,
  };
}

// ---------------------------------------------------------------------------
// 3. Progressive Overload Engine (Section 32)
// ---------------------------------------------------------------------------

export interface ProgressionSuggestion {
  id: string;
  exerciseId: string;
  exerciseName: string;
  kind: "weight" | "reps" | "hold" | "maintain";
  currentBaseline: string;
  proposedTarget: string;
  rationale: string;
  proposedWeightKg?: number;
  proposedReps?: number;
  status: "pending" | "accepted" | "dismissed";
  createdAt: string;
}

export interface ProgressionDecision {
  id: string;
  exerciseId: string;
  exerciseName: string;
  decision: "accepted" | "dismissed";
  proposedTarget: string;
  decidedAt: string;
}

/**
 * Evaluates conservative, evidence-based progression proposals from recorded sets.
 * Never increases load if recorded performance is incomplete, uncertain, or high RPE (>= 9).
 */
export function evaluateProgressionSuggestion(
  exerciseId: string,
  targetReps: number,
  sessions: WorkoutSession[],
): ProgressionSuggestion | null {
  const prev = getPreviousExercisePerformance(exerciseId, sessions);
  if (!prev || prev.lastSets.length === 0) return null;

  const ex = exerciseKnowledgeById.get(exerciseId);
  const name = ex?.name ?? exerciseId;
  const maxRpe = Math.max(...prev.lastSets.map((s) => s.rpe ?? 7.5));
  const minCompletedReps = Math.min(...prev.lastSets.map((s) => s.reps));
  const avgWeight =
    prev.lastSets.reduce((sum, s) => sum + s.weightKg, 0) / Math.max(1, prev.lastSets.length);

  // Safeguard: never auto-increase when previous RPE >= 9 or reps fell below target
  if (maxRpe >= 9 || minCompletedReps < targetReps) {
    return {
      id: uid("prog"),
      exerciseId,
      exerciseName: name,
      kind: "maintain",
      currentBaseline:
        avgWeight > 0 ? `${Math.round(avgWeight * 10) / 10} kg × ${minCompletedReps}` : `${minCompletedReps} reps`,
      proposedTarget: "Hold current load and focus on crisp rep quality",
      rationale:
        maxRpe >= 9
          ? `Last session reached RPE ${maxRpe}; consolidate before adding load.`
          : `Completed ${minCompletedReps}/${targetReps} target reps last time; match target across all sets first.`,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
  }

  if (avgWeight > 0) {
    const nextWeight = Math.round((avgWeight + 2) * 2) / 2;
    return {
      id: uid("prog"),
      exerciseId,
      exerciseName: name,
      kind: "weight",
      currentBaseline: `${Math.round(avgWeight * 10) / 10} kg × ${targetReps}`,
      proposedTarget: `${nextWeight} kg × ${targetReps} (+2 kg)`,
      rationale: `All sets met ${targetReps}+ reps at manageable effort (max RPE ${maxRpe}).`,
      proposedWeightKg: nextWeight,
      proposedReps: targetReps,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
  }

  const nextReps = minCompletedReps + 2;
  return {
    id: uid("prog"),
    exerciseId,
    exerciseName: name,
    kind: ex?.metricKind === "duration" ? "hold" : "reps",
    currentBaseline: `${minCompletedReps} ${ex?.metricKind === "duration" ? "sec" : "reps"}`,
    proposedTarget: `${nextReps} ${ex?.metricKind === "duration" ? "sec" : "reps"} (+2)`,
    rationale: `Consistent completion across ${prev.lastSets.length} sets; safe incremental volume step.`,
    proposedReps: nextReps,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 4. Training Program Engine & 30 Validated Starter Programs (Sections 30–33)
// ---------------------------------------------------------------------------

export type PeriodizationPhase =
  | "preparation"
  | "foundation"
  | "accumulation"
  | "strength"
  | "intensification"
  | "deload"
  | "recovery";

export interface ProgramDayWorkout {
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun, 1 = Mon ... 6 = Sat
  title: string;
  minutes: number;
  blocks: WorkoutBlock[];
}

export interface TrainingProgram {
  id: string;
  name: string;
  category: string;
  description: string;
  objective: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  durationWeeks: number;
  daysPerWeek: number;
  requiredEquipment: EquipmentKey[];
  phases: { weekStart: number; weekEnd: number; phase: PeriodizationPhase; note: string }[];
  workouts: ProgramDayWorkout[];
  progressionRule: string;
  status: "catalog" | "active" | "paused" | "completed" | "archived";
  currentWeek: number;
  version: number;
  source: "starter" | "user" | "trainer";
  createdAt: string;
}

function mkBlocks(
  specs: [id: string, sets: number, repsOrSec: number, timed?: boolean, style?: WorkoutBlock["setStyle"]][],
): WorkoutBlock[] {
  return specs.map(([exerciseId, sets, val, timed, setStyle], i) => ({
    exerciseId,
    sets,
    ...(timed ? { seconds: val } : { reps: val }),
    restSec: i === specs.length - 1 ? 0 : styleRest(setStyle),
    setStyle: setStyle ?? "normal",
    rpeTarget: setStyle === "warmup" ? 5 : 7.5,
  }));
}

function styleRest(style?: WorkoutBlock["setStyle"]): number {
  if (style === "warmup") return 20;
  if (style === "superset") return 30;
  return 60;
}

type ProgramSeed = {
  id: string;
  name: string;
  category: string;
  objective: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  durationWeeks: number;
  requiredEquipment: EquipmentKey[];
  progressionRule: string;
  days: { day: 0 | 1 | 2 | 3 | 4 | 5 | 6; title: string; minutes: number; moves: [string, number, number, boolean?, WorkoutBlock["setStyle"]?][] }[];
};

const PROGRAM_SEEDS: ProgramSeed[] = [
  {
    id: "prog-01-beginner-full",
    name: "Beginner Full-Body Foundation",
    category: "Beginner Full-Body",
    objective: "Build consistent 3x/week movement skill and baseline strength",
    difficulty: "beginner",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Add 1–2 reps per set when RPE stays <= 7.5 across all sets.",
    days: [
      { day: 1, title: "Full-Body A", minutes: 25, moves: [["inchworm", 2, 6, false, "warmup"], ["squat", 3, 12], ["pushup", 3, 8], ["glute-bridge", 3, 12], ["plank", 3, 30, true]] },
      { day: 3, title: "Full-Body B", minutes: 25, moves: [["cat-cow", 2, 30, true, "warmup"], ["reverse-lunge", 3, 10], ["superman", 3, 12], ["wall-sit", 3, 30, true], ["dead-bug", 3, 10]] },
      { day: 5, title: "Full-Body C", minutes: 25, moves: [["worlds-greatest-stretch", 2, 6, false, "warmup"], ["sumo-squat", 3, 12], ["knee-pushup", 3, 12], ["bird-dog", 3, 10], ["jumping-jack", 3, 30, true]] },
    ],
  },
  {
    id: "prog-02-intermediate-full",
    name: "Intermediate Full-Body Strength",
    category: "Intermediate Full-Body",
    objective: "Progressive dumbbell compound loading across 4 weekly sessions",
    difficulty: "intermediate",
    durationWeeks: 8,
    requiredEquipment: ["bodyweight", "dumbbells"],
    progressionRule: "Add +2 kg once all target sets finish at RPE <= 8.",
    days: [
      { day: 1, title: "Lower + Push", minutes: 35, moves: [["goblet-squat", 4, 10], ["db-press", 4, 10], ["db-row", 3, 12], ["plank-shoulder-tap", 3, 16]] },
      { day: 3, title: "Hinge + Pull", minutes: 35, moves: [["rdl", 4, 10], ["db-ohp", 3, 10], ["db-reverse-lunge", 3, 10], ["farmers-carry", 3, 40, true]] },
      { day: 5, title: "Total Compound", minutes: 35, moves: [["db-sumo-squat", 4, 12], ["db-arnold-press", 3, 10], ["db-curl", 3, 12, false, "superset"], ["db-tricep-ext", 3, 12, false, "superset"]] },
    ],
  },
  {
    id: "prog-03-upper-lower",
    name: "4-Day Upper / Lower Split",
    category: "Upper / Lower",
    objective: "Balanced hypertrophy and strength split with dedicated recovery",
    difficulty: "intermediate",
    durationWeeks: 8,
    requiredEquipment: ["bodyweight", "dumbbells", "chair"],
    progressionRule: "Double progression: 8→12 reps, then increase dumbbell load +2 kg.",
    days: [
      { day: 1, title: "Upper Strength", minutes: 35, moves: [["db-incline-press", 4, 10], ["db-single-arm-row", 4, 10], ["db-ohp", 3, 10], ["db-hammer-curl", 3, 12]] },
      { day: 2, title: "Lower Strength", minutes: 35, moves: [["goblet-squat", 4, 10], ["rdl", 4, 10], ["db-step-up", 3, 10], ["calf-raise", 3, 15]] },
      { day: 4, title: "Upper Volume", minutes: 35, moves: [["pushup", 3, 15], ["db-reverse-fly", 3, 14], ["db-lateral-raise", 3, 14], ["chair-dip", 3, 12]] },
      { day: 5, title: "Lower Volume", minutes: 35, moves: [["bulgarian-split", 3, 10], ["db-single-leg-rdl", 3, 10], ["glute-bridge", 3, 15], ["hollow-hold", 3, 35, true]] },
    ],
  },
  {
    id: "prog-04-ppl-home",
    name: "Push / Pull / Legs Home",
    category: "Push-Pull-Legs",
    objective: "Classic 3-way split engineered for home dumbbells and bands",
    difficulty: "intermediate",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "dumbbells", "bands"],
    progressionRule: "Add 1 rep per week across weeks 1–4, deload week 5, test week 6.",
    days: [
      { day: 1, title: "Push", minutes: 35, moves: [["db-press", 4, 10], ["db-ohp", 3, 10], ["db-chest-fly", 3, 12], ["band-tricep-pushdown", 3, 15]] },
      { day: 3, title: "Pull", minutes: 35, moves: [["db-row", 4, 10], ["band-lat-pulldown", 3, 12], ["band-face-pull", 3, 15], ["db-curl", 3, 12]] },
      { day: 5, title: "Legs", minutes: 35, moves: [["goblet-squat", 4, 10], ["rdl", 4, 10], ["reverse-lunge", 3, 12], ["side-plank", 3, 30, true]] },
    ],
  },
  {
    id: "prog-05-calisthenics-mastery",
    name: "Calisthenics Progression Track",
    category: "Calisthenics",
    objective: "Build strict push-up, pike, pull-up, and single-leg bodyweight control",
    difficulty: "advanced",
    durationWeeks: 8,
    requiredEquipment: ["bodyweight", "pullupBar", "chair"],
    progressionRule: "Advance exercise variation once 4×12 strict reps are achieved.",
    days: [
      { day: 1, title: "Upper Skill", minutes: 35, moves: [["scapular-pullup", 3, 8, false, "warmup"], ["pullup", 4, 6], ["diamond-pushup", 4, 10], ["pike-pushup", 3, 8], ["hollow-hold", 3, 40, true]] },
      { day: 3, title: "Lower Control", minutes: 30, moves: [["pistol-box-squat", 4, 8], ["bulgarian-split", 3, 10], ["single-leg-bridge", 3, 12], ["single-leg-calf-raise", 3, 15]] },
      { day: 5, title: "Pull & Core", minutes: 35, moves: [["chin-up", 4, 6], ["archer-pushup", 3, 8], ["dead-hang", 3, 45, true], ["leg-raise", 3, 12]] },
    ],
  },
  {
    id: "prog-06-no-equip-express",
    name: "20-Minute No-Equipment Express",
    category: "Equipment-Free",
    objective: "Fast full-body sessions anywhere with zero gear",
    difficulty: "beginner",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Shorten rest by 5s every 2 weeks or add 2 reps per move.",
    days: [
      { day: 1, title: "Express A", minutes: 20, moves: [["squat", 3, 15], ["pushup", 3, 10], ["reverse-lunge", 3, 10], ["plank", 3, 35, true]] },
      { day: 3, title: "Express B", minutes: 20, moves: [["jumping-jack", 3, 40, true], ["glute-bridge", 3, 15], ["superman", 3, 12], ["bicycle", 3, 16]] },
      { day: 5, title: "Express C", minutes: 20, moves: [["sumo-squat", 3, 15], ["mountain-climber", 3, 35, true], ["good-morning-bw", 3, 15], ["side-plank", 2, 30, true]] },
    ],
  },
  {
    id: "prog-07-dumbbell-hypertrophy",
    name: "Dumbbell Only Hypertrophy",
    category: "Dumbbell Training",
    objective: "Build lean upper and lower body muscle with a single pair of dumbbells",
    difficulty: "intermediate",
    durationWeeks: 8,
    requiredEquipment: ["bodyweight", "dumbbells"],
    progressionRule: "Track 8–12 rep range; add load once 12 reps feel controlled.",
    days: [
      { day: 1, title: "Chest & Back", minutes: 40, moves: [["db-press", 4, 12], ["db-row", 4, 12], ["db-chest-fly", 3, 12], ["db-reverse-fly", 3, 14]] },
      { day: 3, title: "Legs & Glutes", minutes: 40, moves: [["goblet-squat", 4, 12], ["rdl", 4, 10], ["db-reverse-lunge", 3, 10], ["db-sumo-squat", 3, 12]] },
      { day: 5, title: "Shoulders & Arms", minutes: 35, moves: [["db-arnold-press", 4, 10], ["db-lateral-raise", 3, 14], ["db-hammer-curl", 3, 12], ["db-tricep-ext", 3, 12]] },
    ],
  },
  {
    id: "prog-08-kettlebell-power",
    name: "Kettlebell Conditioning & Power",
    category: "Kettlebell Training",
    objective: "Posterior-chain power, grip strength, and metabolic conditioning",
    difficulty: "intermediate",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "kettlebell"],
    progressionRule: "Increase swing density (+2 reps/set) while preserving snappy hip drive.",
    days: [
      { day: 1, title: "Hinge & Press", minutes: 30, moves: [["kb-halo", 2, 10, false, "warmup"], ["kb-swing", 5, 15], ["kb-floor-press", 3, 10], ["suitcase-carry", 3, 35, true]] },
      { day: 3, title: "Squat & Row", minutes: 30, moves: [["kb-front-rack-squat", 4, 10], ["kb-gorilla-row", 4, 12], ["kb-deadlift", 3, 12], ["plank", 3, 40, true]] },
      { day: 5, title: "Total Kettlebell", minutes: 30, moves: [["kb-swing", 4, 15], ["kb-clean-press", 3, 8], ["goblet-squat", 3, 12], ["bird-dog", 3, 10]] },
    ],
  },
  {
    id: "prog-09-band-strength",
    name: "Resistance Band Joint-Friendly Strength",
    category: "Resistance Bands",
    objective: "Accommodating-resistance strength anywhere — travel & joint friendly",
    difficulty: "beginner",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "bands"],
    progressionRule: "Step up band tension or add 2 controlled reps each week.",
    days: [
      { day: 1, title: "Band Push & Squat", minutes: 30, moves: [["band-pull-apart", 2, 15, false, "warmup"], ["band-press", 3, 14], ["band-ohp", 3, 12], ["band-monster-walk", 3, 14], ["band-tricep-pushdown", 3, 15]] },
      { day: 3, title: "Band Pull & Hinge", minutes: 30, moves: [["band-row", 4, 14], ["band-lat-pulldown", 3, 12], ["band-pullthrough", 4, 15], ["band-curl", 3, 14]] },
      { day: 5, title: "Band Core & Glutes", minutes: 25, moves: [["band-good-morning", 3, 15], ["band-clamshell", 3, 15], ["band-pallof-press", 3, 12], ["band-face-pull", 3, 15]] },
    ],
  },
  {
    id: "prog-10-hiit-burn",
    name: "HIIT Metabolic Conditioning",
    category: "HIIT",
    objective: "High-output interval blocks for aerobic and anaerobic capacity",
    difficulty: "intermediate",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Extend work interval from 35s to 45s in weeks 3–4.",
    days: [
      { day: 1, title: "HIIT Circuit A", minutes: 20, moves: [["jumping-jack", 4, 40, true], ["jump-squat", 4, 30, true], ["mountain-climber", 4, 35, true], ["plank", 3, 40, true]] },
      { day: 3, title: "HIIT Circuit B", minutes: 20, moves: [["high-knees", 4, 35, true], ["burpee", 4, 30, true], ["skater", 4, 35, true], ["bicycle", 3, 40, true]] },
      { day: 5, title: "Boxing & Core HIIT", minutes: 20, moves: [["shadow-boxing", 4, 45, true], ["reverse-lunge", 3, 14], ["pushup", 3, 12], ["flutter-kicks", 3, 35, true]] },
    ],
  },
  {
    id: "prog-11-low-impact",
    name: "Zero-Jump Low-Impact Fitness",
    category: "Low-Impact",
    objective: "Knee-friendly strength and cardio with zero jumping",
    difficulty: "beginner",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Increase work duration +5s every two weeks.",
    days: [
      { day: 1, title: "Low-Impact Cardio & Core", minutes: 25, moves: [["march-in-place", 3, 45, true], ["step-jack", 3, 45, true], ["glute-bridge", 3, 15], ["dead-bug", 3, 10]] },
      { day: 3, title: "Joint-Friendly Strength", minutes: 25, moves: [["squat", 3, 12], ["knee-pushup", 3, 12], ["good-morning-bw", 3, 12], ["bird-dog", 3, 10]] },
      { day: 5, title: "Balance & Flow", minutes: 25, moves: [["shadow-boxing", 3, 45, true], ["reverse-lunge", 3, 10], ["single-leg-balance", 3, 30, true], ["cat-cow", 2, 40, true]] },
    ],
  },
  {
    id: "prog-12-seated-accessible",
    name: "Seated & Chair-Supported Fitness",
    category: "Accessible / Seated",
    objective: "Inclusive strength, circulation, and posture from a sturdy chair",
    difficulty: "beginner",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight", "chair", "bands", "dumbbells"],
    progressionRule: "Build steady daily consistency before increasing resistance.",
    days: [
      { day: 1, title: "Seated Cardio & Legs", minutes: 20, moves: [["seated-chair-march", 3, 45, true], ["seated-leg-extension", 3, 12], ["seated-band-row", 3, 12]] },
      { day: 3, title: "Seated Upper Strength", minutes: 20, moves: [["seated-db-press", 3, 10], ["seated-band-row", 3, 12], ["db-curl", 3, 12]] },
      { day: 5, title: "Seated Mobility & Core", minutes: 20, moves: [["seated-chair-march", 3, 45, true], ["band-pull-apart", 3, 15], ["russian-twist", 3, 12]] },
    ],
  },
  {
    id: "prog-13-core-stability",
    name: "Core Stability & Spine Resilience",
    category: "Core Training",
    objective: "Anti-extension, anti-rotation, and trunk endurance",
    difficulty: "beginner",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight", "bands"],
    progressionRule: "Add +5s to holds once form remains braced without low-back arch.",
    days: [
      { day: 1, title: "Bracing Foundation", minutes: 15, moves: [["dead-bug", 3, 12], ["plank", 3, 40, true], ["bird-dog", 3, 12], ["side-plank", 2, 30, true]] },
      { day: 3, title: "Anti-Rotation", minutes: 15, moves: [["band-pallof-press", 3, 12], ["plank-shoulder-tap", 3, 14], ["hollow-hold", 3, 30, true]] },
      { day: 5, title: "Pilates Core Flow", minutes: 15, moves: [["pilates-hundred", 3, 35, true], ["pilates-swan", 3, 10], ["bicycle", 3, 16]] },
    ],
  },
  {
    id: "prog-14-desk-mobility",
    name: "Desk Worker Mobility Reset",
    category: "Mobility",
    objective: "Undo hip-flexor tightness, rounded shoulders, and thoracic stiffness",
    difficulty: "beginner",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Move slowly through full pain-free ranges with calm breathing.",
    days: [
      { day: 1, title: "Spine & Hips", minutes: 15, moves: [["cat-cow", 2, 45, true], ["worlds-greatest-stretch", 2, 8], ["hip-90-90", 2, 45, true], ["thoracic-open-book", 2, 8]] },
      { day: 3, title: "Ankles & Glutes", minutes: 15, moves: [["ankle-rocker", 2, 12], ["glute-bridge", 3, 12], ["pigeon-stretch", 2, 45, true], ["childs-pose", 2, 45, true]] },
      { day: 5, title: "Full Body Unwind", minutes: 15, moves: [["inchworm", 2, 6], ["downward-dog", 2, 45, true], ["hamstring-door-stretch", 2, 45, true], ["childs-pose", 2, 45, true]] },
    ],
  },
  {
    id: "prog-15-yoga-flexibility",
    name: "Yoga Flow & Active Flexibility",
    category: "Yoga & Flexibility",
    objective: "Combine steady yoga holds with deep posterior-chain stretching",
    difficulty: "beginner",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Hold each posture 5–10s longer every two weeks.",
    days: [
      { day: 2, title: "Grounding Flow", minutes: 20, moves: [["cat-cow", 2, 45, true], ["downward-dog", 3, 45, true], ["warrior-two", 3, 40, true], ["childs-pose", 2, 45, true]] },
      { day: 4, title: "Hip & Hamstring Open", minutes: 20, moves: [["worlds-greatest-stretch", 2, 8], ["hip-90-90", 2, 45, true], ["pigeon-stretch", 2, 60, true], ["hamstring-door-stretch", 2, 60, true]] },
      { day: 6, title: "Balance & Lengthen", minutes: 20, moves: [["single-leg-balance", 3, 35, true], ["warrior-two", 2, 45, true], ["thoracic-open-book", 2, 10], ["childs-pose", 2, 60, true]] },
    ],
  },
  {
    id: "prog-16-runner-strength",
    name: "Runner's Strength & Injury Resilience",
    category: "Running Conditioning",
    objective: "Single-leg stability, calf stiffness, and glute power for runners",
    difficulty: "intermediate",
    durationWeeks: 8,
    requiredEquipment: ["bodyweight", "dumbbells"],
    progressionRule: "Pair twice weekly on non-long-run days; keep RPE <= 8.",
    days: [
      { day: 2, title: "Single-Leg & Drills", minutes: 30, moves: [["a-skip", 3, 30, true, "warmup"], ["butt-kicks", 3, 30, true, "warmup"], ["db-single-leg-rdl", 3, 10], ["reverse-lunge", 3, 12], ["single-leg-calf-raise", 3, 15]] },
      { day: 4, title: "Hip & Stiffness", minutes: 30, moves: [["pogo-hops", 3, 25, true], ["single-leg-bridge", 3, 12], ["lateral-lunge", 3, 10], ["side-plank", 3, 35, true]] },
    ],
  },
  {
    id: "prog-17-cycling-conditioning",
    name: "Cyclist Power & Posture Support",
    category: "Cycling Conditioning",
    objective: "Quad endurance, glute drive, and upper-back posture off the bike",
    difficulty: "intermediate",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "dumbbells", "chair"],
    progressionRule: "Add +2 kg on split squats and goblet squats every 2 weeks.",
    days: [
      { day: 2, title: "Pedal Power", minutes: 30, moves: [["goblet-squat", 4, 10], ["bulgarian-split", 3, 10], ["db-step-up", 3, 12], ["wall-sit", 3, 45, true]] },
      { day: 5, title: "Back & Core Support", minutes: 25, moves: [["rdl", 3, 12], ["db-row", 3, 12], ["thoracic-open-book", 2, 10], ["plank", 3, 45, true]] },
    ],
  },
  {
    id: "prog-18-glutes-lower",
    name: "Lower Body & Glute Sculpt",
    category: "Lower Body",
    objective: "Targeted hip-hinge, split-stance, and glute medius strength",
    difficulty: "intermediate",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "dumbbells", "bands"],
    progressionRule: "Add 2 reps or +2 kg when all sets hit crisp full hip extension.",
    days: [
      { day: 1, title: "Glute & Quad", minutes: 35, moves: [["band-monster-walk", 2, 15, false, "warmup"], ["db-sumo-squat", 4, 12], ["curtsy-lunge", 3, 12], ["frog-pump", 3, 20]] },
      { day: 4, title: "Hamstring & Glute", minutes: 35, moves: [["rdl", 4, 10], ["single-leg-bridge", 3, 12], ["hamstring-walkout", 3, 10], ["band-clamshell", 3, 15]] },
    ],
  },
  {
    id: "prog-19-upper-sculpt",
    name: "Upper Body Push-Pull Balance",
    category: "Upper Body",
    objective: "Balanced horizontal & vertical pushing and pulling for posture and strength",
    difficulty: "intermediate",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "dumbbells", "bands"],
    progressionRule: "Maintain 1:1 push-to-pull set volume ratio across all weeks.",
    days: [
      { day: 1, title: "Horizontal Focus", minutes: 30, moves: [["db-press", 4, 10], ["db-row", 4, 10], ["pushup", 3, 12], ["band-face-pull", 3, 15]] },
      { day: 4, title: "Vertical & Arms", minutes: 30, moves: [["db-ohp", 4, 10], ["band-lat-pulldown", 4, 12], ["db-lateral-raise", 3, 14], ["db-hammer-curl", 3, 12]] },
    ],
  },
  {
    id: "prog-20-athletic-plyo",
    name: "Athletic Speed & Plyometrics",
    category: "Athletic Conditioning",
    objective: "Explosive lower-body power, lateral agility, and soft landing mechanics",
    difficulty: "advanced",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Prioritize maximal crispness and full rest (75–90s) between jump sets.",
    days: [
      { day: 1, title: "Linear Power", minutes: 25, moves: [["a-skip", 3, 25, true, "warmup"], ["broad-jump", 4, 6], ["jump-squat", 3, 8], ["pogo-hops", 3, 25, true]] },
      { day: 4, title: "Lateral Agility", minutes: 25, moves: [["lateral-bound", 4, 8], ["skater", 3, 35, true], ["lateral-lunge", 3, 10], ["bear-crawl", 3, 30, true]] },
    ],
  },
  {
    id: "prog-21-functional-carry",
    name: "Functional Strength & Loaded Carries",
    category: "Functional Fitness",
    objective: "Real-world trunk stiffness, unilateral control, and work capacity",
    difficulty: "intermediate",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "dumbbells", "kettlebell"],
    progressionRule: "Add +10s per carry set before stepping up bell weight.",
    days: [
      { day: 1, title: "Carry & Hinge", minutes: 30, moves: [["kb-deadlift", 4, 10], ["db-renegade-row", 3, 10], ["farmers-carry", 4, 45, true], ["bear-crawl", 3, 30, true]] },
      { day: 4, title: "Unilateral Flow", minutes: 30, moves: [["kb-front-rack-squat", 3, 10], ["kb-gorilla-row", 3, 12], ["suitcase-carry", 4, 40, true], ["band-pallof-press", 3, 12]] },
    ],
  },
  {
    id: "prog-22-pilates-posture",
    name: "Pilates Control & Posture",
    category: "Pilates",
    objective: "Deep trunk control, spinal articulation, and pelvic stability",
    difficulty: "beginner",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Slow down every rep to a 3-second tempo before increasing sets.",
    days: [
      { day: 1, title: "Mat Control A", minutes: 20, moves: [["pilates-hundred", 3, 40, true], ["dead-bug", 3, 12], ["pilates-swan", 3, 10], ["glute-bridge", 3, 15]] },
      { day: 4, title: "Mat Control B", minutes: 20, moves: [["side-plank", 3, 30, true], ["bird-dog", 3, 12], ["leg-raise", 3, 10], ["childs-pose", 2, 45, true]] },
    ],
  },
  {
    id: "prog-23-hotel-travel",
    name: "Hotel Room Travel Maintenance",
    category: "Home / Travel",
    objective: "Keep strength and energy sharp on business trips with minimal space",
    difficulty: "beginner",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight", "chair"],
    progressionRule: "Complete 3 rounds at steady RPE 7 to arrive refreshed, not depleted.",
    days: [
      { day: 1, title: "Room Circuit A", minutes: 20, moves: [["incline-pushup", 3, 12], ["step-up", 3, 12], ["chair-dip", 3, 10], ["plank", 3, 40, true]] },
      { day: 4, title: "Room Circuit B", minutes: 20, moves: [["split-squat", 3, 10], ["towel-door-row", 3, 12], ["glute-bridge", 3, 15], ["worlds-greatest-stretch", 2, 8]] },
    ],
  },
  {
    id: "prog-24-boxing-conditioning",
    name: "Boxing Stance & Shoulder Endurance",
    category: "Athletic Conditioning",
    objective: "Footwork rhythm, rotational core endurance, and guard stamina",
    difficulty: "intermediate",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Build from 45s rounds to 60s rounds with 20s rest.",
    days: [
      { day: 1, title: "Footwork & Jab Rounds", minutes: 25, moves: [["shadow-boxing", 5, 45, true], ["pushup", 3, 12], ["russian-twist", 3, 16], ["jumping-jack", 3, 40, true]] },
      { day: 4, title: "Core & Conditioning", minutes: 25, moves: [["shadow-boxing", 5, 45, true], ["reverse-lunge", 3, 12], ["mountain-climber", 3, 35, true], ["plank-shoulder-tap", 3, 16]] },
    ],
  },
  {
    id: "prog-25-return-to-training",
    name: "Return After Break (4-Week Ramp)",
    category: "Beginner Full-Body",
    objective: "Gradual volume ramp to rebuild tendon tolerance and habit momentum",
    difficulty: "beginner",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Keep week 1 at 2 sets, week 2–3 at 3 sets, week 4 at full tempo.",
    days: [
      { day: 1, title: "Ramp Session A", minutes: 20, moves: [["cat-cow", 2, 35, true, "warmup"], ["squat", 2, 10], ["incline-pushup", 2, 10], ["glute-bridge", 2, 12], ["plank", 2, 25, true]] },
      { day: 4, title: "Ramp Session B", minutes: 20, moves: [["ankle-rocker", 2, 10, false, "warmup"], ["reverse-lunge", 2, 8], ["superman", 2, 10], ["dead-bug", 2, 10], ["march-in-place", 2, 45, true]] },
    ],
  },
  {
    id: "prog-26-morning-energizer",
    name: "15-Minute Morning Energizer",
    category: "Warm-up & Habit",
    objective: "Daily wake-up mobility and light full-body activation before work",
    difficulty: "beginner",
    durationWeeks: 4,
    requiredEquipment: ["bodyweight"],
    progressionRule: "Focus on unbroken 7-day habit streaks rather than fatigue.",
    days: [
      { day: 1, title: "Wake-Up Flow A", minutes: 15, moves: [["cat-cow", 2, 35, true], ["worlds-greatest-stretch", 2, 6], ["squat", 2, 12], ["pushup", 2, 8], ["step-jack", 2, 40, true]] },
      { day: 3, title: "Wake-Up Flow B", minutes: 15, moves: [["inchworm", 2, 6], ["glute-bridge", 2, 12], ["bird-dog", 2, 10], ["shadow-boxing", 2, 40, true]] },
      { day: 5, title: "Wake-Up Flow C", minutes: 15, moves: [["hip-90-90", 2, 40, true], ["reverse-lunge", 2, 10], ["plank", 2, 30, true], ["childs-pose", 1, 45, true]] },
    ],
  },
  {
    id: "prog-27-pullup-builder",
    name: "First Strict Pull-Up Builder",
    category: "Calisthenics",
    objective: "Build grip, scapular control, and vertical pulling strength",
    difficulty: "intermediate",
    durationWeeks: 8,
    requiredEquipment: ["bodyweight", "pullupBar", "bands"],
    progressionRule: "Increase dead hang +5s and accumulate clean sub-maximal pull reps.",
    days: [
      { day: 1, title: "Grip & Scapula", minutes: 25, moves: [["dead-hang", 4, 30, true], ["scapular-pullup", 4, 8], ["band-lat-pulldown", 4, 12], ["hollow-hold", 3, 35, true]] },
      { day: 4, title: "Vertical Pull", minutes: 25, moves: [["chin-up", 4, 5], ["pullup", 3, 4], ["band-row", 3, 14], ["band-curl", 3, 12]] },
    ],
  },
  {
    id: "prog-28-balance-longevity",
    name: "Balance, Stability & Longevity",
    category: "Balance & Longevity",
    objective: "Ankle mobility, unilateral balance, and functional sit-to-stand power",
    difficulty: "beginner",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "chair"],
    progressionRule: "Perform near a wall or chair for support; progress to eyes-steady free holds.",
    days: [
      { day: 1, title: "Balance & Lower", minutes: 20, moves: [["ankle-rocker", 2, 12], ["single-leg-balance", 3, 35, true], ["step-up", 3, 10], ["calf-raise", 3, 15]] },
      { day: 4, title: "Hinge & Posture", minutes: 20, moves: [["good-morning-bw", 3, 12], ["single-leg-rdl-bw", 3, 8], ["bird-dog", 3, 10], ["thoracic-open-book", 2, 8]] },
    ],
  },
  {
    id: "prog-29-arms-shoulders",
    name: "Shoulders & Arms Specialization",
    category: "Upper Body",
    objective: "Targeted deltoid, biceps, and triceps accessory volume",
    difficulty: "intermediate",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "dumbbells", "bands"],
    progressionRule: "Control 2-second lowering on every isolation rep.",
    days: [
      { day: 2, title: "Delts & Traps", minutes: 25, moves: [["db-arnold-press", 4, 10], ["db-lateral-raise", 4, 14], ["db-front-raise", 3, 12], ["db-shrug", 3, 15]] },
      { day: 5, title: "Biceps & Triceps", minutes: 25, moves: [["db-curl", 3, 12, false, "superset"], ["db-tricep-ext", 3, 12, false, "superset"], ["db-hammer-curl", 3, 12, false, "superset"], ["db-tricep-kickback", 3, 12, false, "superset"]] },
    ],
  },
  {
    id: "prog-30-trainer-practical",
    name: "Aspiring Trainer Movement Foundations",
    category: "Trainer Preparation",
    objective: "Practice coaching cues across all 6 foundational movement patterns (introductory — not accredited certification)",
    difficulty: "intermediate",
    durationWeeks: 6,
    requiredEquipment: ["bodyweight", "dumbbells", "bands"],
    progressionRule: "Focus on demonstrating regression → standard → progression cleanly.",
    days: [
      { day: 1, title: "Squat & Push Coaching Lab", minutes: 35, moves: [["squat", 3, 10], ["goblet-squat", 3, 10], ["knee-pushup", 2, 10], ["pushup", 3, 10], ["diamond-pushup", 2, 8]] },
      { day: 3, title: "Hinge & Pull Coaching Lab", minutes: 35, moves: [["good-morning-bw", 3, 10], ["rdl", 3, 10], ["band-row", 3, 12], ["db-row", 3, 10]] },
      { day: 5, title: "Core, Lunge & Conditioning Lab", minutes: 35, moves: [["reverse-lunge", 3, 10], ["split-squat", 3, 10], ["dead-bug", 3, 10], ["plank", 3, 35, true], ["jumping-jack", 3, 35, true]] },
    ],
  },
];

export const STARTER_TRAINING_PROGRAMS: TrainingProgram[] = PROGRAM_SEEDS.map((seed) => ({
  id: seed.id,
  name: seed.name,
  category: seed.category,
  description: `${seed.objective}. Structured ${seed.durationWeeks}-week plan (${seed.days.length}×/week).`,
  objective: seed.objective,
  difficulty: seed.difficulty,
  durationWeeks: seed.durationWeeks,
  daysPerWeek: seed.days.length,
  requiredEquipment: seed.requiredEquipment,
  phases:
    seed.durationWeeks >= 6
      ? [
          { weekStart: 1, weekEnd: 2, phase: "foundation", note: "Establish crisp technique and RPE 7 baseline." },
          { weekStart: 3, weekEnd: seed.durationWeeks - 2, phase: "accumulation", note: "Apply gradual progression rule." },
          { weekStart: seed.durationWeeks - 1, weekEnd: seed.durationWeeks - 1, phase: "deload", note: "Reduce working sets by ~30% for recovery." },
          { weekStart: seed.durationWeeks, weekEnd: seed.durationWeeks, phase: "intensification", note: "Consolidate peak week performance." },
        ]
      : [
          { weekStart: 1, weekEnd: 2, phase: "foundation", note: "Build steady movement rhythm." },
          { weekStart: 3, weekEnd: seed.durationWeeks, phase: "accumulation", note: "Progress reps or intervals cleanly." },
        ],
  workouts: seed.days.map((d) => ({
    dayOfWeek: d.day,
    title: d.title,
    minutes: d.minutes,
    blocks: mkBlocks(d.moves),
  })),
  progressionRule: seed.progressionRule,
  status: "catalog",
  currentWeek: 1,
  version: 1,
  source: "starter",
  createdAt: "2026-01-01T00:00:00.000Z",
}));

// ---------------------------------------------------------------------------
// 5. Timezone-Safe Fitness Calendar Scheduling (Section 40)
// ---------------------------------------------------------------------------

export interface ScheduledWorkout {
  id: string;
  /** Timezone-safe local calendar date key (YYYY-MM-DD), never shifted by UTC offset travel. */
  dateKey: string;
  title: string;
  minutes: number;
  programId?: string;
  planId?: string;
  blocks: WorkoutBlock[];
  status: "scheduled" | "completed" | "missed" | "cancelled";
  completedSessionId?: string;
}

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return formatLocalDateKey(dt);
}

/** Schedules upcoming 2 weeks of a training program onto timezone-safe local calendar dates. */
export function buildProgramCalendarEntries(
  program: TrainingProgram,
  startDateKey: string,
  weeksToSchedule = 2,
): ScheduledWorkout[] {
  const entries: ScheduledWorkout[] = [];
  const totalDays = Math.min(program.durationWeeks, weeksToSchedule) * 7;
  for (let offset = 0; offset < totalDays; offset++) {
    const dk = addDaysToDateKey(startDateKey, offset);
    const [y, m, d] = dk.split("-").map(Number);
    const dow = new Date(y, (m || 1) - 1, d || 1).getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
    const match = program.workouts.find((w) => w.dayOfWeek === dow);
    if (match) {
      entries.push({
        id: uid("sch"),
        dateKey: dk,
        title: `${program.name}: ${match.title}`,
        minutes: match.minutes,
        programId: program.id,
        blocks: match.blocks.map((b) => ({ ...b })),
        status: "scheduled",
      });
    }
  }
  return entries;
}

// ---------------------------------------------------------------------------
// 6. Comprehensive Personal Record Engine (Section 44)
// ---------------------------------------------------------------------------

export type PersonalRecordCategory =
  | "heaviest_weight"
  | "most_reps"
  | "highest_set_volume"
  | "estimated_1rm"
  | "longest_hold"
  | "highest_workout_volume";

export interface DetailedPersonalRecord {
  id: string;
  exerciseId?: string;
  exerciseName: string;
  category: PersonalRecordCategory;
  categoryLabel: string;
  value: number;
  unit: string;
  isEstimate: boolean;
  calculationMethod: string;
  sourceWorkoutId: string;
  sourceWorkoutTitle: string;
  achievedAt: string;
}

export function computeDetailedPersonalRecords(
  sessions: WorkoutSession[],
): DetailedPersonalRecord[] {
  const records: DetailedPersonalRecord[] = [];
  const bestByKey = new Map<string, DetailedPersonalRecord>();

  const consider = (key: string, candidate: DetailedPersonalRecord) => {
    const cur = bestByKey.get(key);
    if (!cur || candidate.value > cur.value) {
      bestByKey.set(key, candidate);
    }
  };

  for (const session of sessions) {
    let workoutExternalVolume = 0;

    for (const log of session.setLogs ?? []) {
      const ex = exerciseKnowledgeById.get(log.exerciseId);
      const exName = ex?.name ?? log.exerciseId;
      const isDuration = ex?.metricKind === "duration";

      for (const s of log.sets) {
        if (!s.done || s.reps <= 0) continue;

        if (isDuration) {
          consider(`${log.exerciseId}:longest_hold`, {
            id: `pr-${log.exerciseId}-hold`,
            exerciseId: log.exerciseId,
            exerciseName: exName,
            category: "longest_hold",
            categoryLabel: "Longest hold / interval",
            value: s.reps,
            unit: "sec",
            isEstimate: false,
            calculationMethod: "Direct recorded duration",
            sourceWorkoutId: session.id,
            sourceWorkoutTitle: session.title,
            achievedAt: session.date,
          });
          continue;
        }

        if (s.weightKg > 0) {
          const setVol = Math.round(s.weightKg * s.reps);
          workoutExternalVolume += setVol;
          const est1RM =
            s.reps === 1
              ? Math.round(s.weightKg * 10) / 10
              : Math.round(s.weightKg * (1 + s.reps / 30) * 10) / 10;

          consider(`${log.exerciseId}:heaviest_weight`, {
            id: `pr-${log.exerciseId}-weight`,
            exerciseId: log.exerciseId,
            exerciseName: exName,
            category: "heaviest_weight",
            categoryLabel: "Heaviest weight",
            value: s.weightKg,
            unit: "kg",
            isEstimate: false,
            calculationMethod: "Direct completed external load",
            sourceWorkoutId: session.id,
            sourceWorkoutTitle: session.title,
            achievedAt: session.date,
          });

          consider(`${log.exerciseId}:highest_set_volume`, {
            id: `pr-${log.exerciseId}-setvol`,
            exerciseId: log.exerciseId,
            exerciseName: exName,
            category: "highest_set_volume",
            categoryLabel: "Highest set volume",
            value: setVol,
            unit: "kg",
            isEstimate: false,
            calculationMethod: "Weight × completed reps (external load only)",
            sourceWorkoutId: session.id,
            sourceWorkoutTitle: session.title,
            achievedAt: session.date,
          });

          consider(`${log.exerciseId}:estimated_1rm`, {
            id: `pr-${log.exerciseId}-1rm`,
            exerciseId: log.exerciseId,
            exerciseName: exName,
            category: "estimated_1rm",
            categoryLabel: "Estimated 1RM (Epley)",
            value: est1RM,
            unit: "kg (est.)",
            isEstimate: true,
            calculationMethod: "Epley formula: weight × (1 + reps / 30)",
            sourceWorkoutId: session.id,
            sourceWorkoutTitle: session.title,
            achievedAt: session.date,
          });
        } else {
          // Bodyweight exercise: never apply external-load volume formulas
          consider(`${log.exerciseId}:most_reps`, {
            id: `pr-${log.exerciseId}-reps`,
            exerciseId: log.exerciseId,
            exerciseName: exName,
            category: "most_reps",
            categoryLabel: "Most bodyweight reps",
            value: s.reps,
            unit: "reps",
            isEstimate: false,
            calculationMethod: "Direct completed bodyweight repetitions",
            sourceWorkoutId: session.id,
            sourceWorkoutTitle: session.title,
            achievedAt: session.date,
          });
        }
      }
    }

    if (workoutExternalVolume > 0) {
      consider("global:highest_workout_volume", {
        id: "pr-global-workout-volume",
        exerciseName: "Single-session external volume",
        category: "highest_workout_volume",
        categoryLabel: "Highest workout volume",
        value: workoutExternalVolume,
        unit: "kg",
        isEstimate: false,
        calculationMethod: "Sum of completed external-load sets",
        sourceWorkoutId: session.id,
        sourceWorkoutTitle: session.title,
        achievedAt: session.date,
      });
    }
  }

  for (const r of bestByKey.values()) records.push(r);
  return records.sort((a, b) => b.achievedAt.localeCompare(a.achievedAt));
}

// ---------------------------------------------------------------------------
// 7. Measurable Fitness Goals & Milestones Engine (Section 46)
// ---------------------------------------------------------------------------

export type GoalCategory =
  | "workout_frequency"
  | "strength_weight"
  | "rep_milestone"
  | "duration_minutes"
  | "distance_km"
  | "trainer_education";

export interface FitnessGoalRecord {
  id: string;
  name: string;
  category: GoalCategory;
  targetValue: number;
  manualProgress?: number;
  unit: string;
  exerciseId?: string;
  startDate: string;
  targetDate?: string;
  calculationMethod: "automatic" | "manual";
  status: "active" | "completed";
  completedAt?: string;
}

export function computeGoalCurrentProgress(
  goal: FitnessGoalRecord,
  data: {
    workoutSessions: WorkoutSession[];
    runSessions: RunSession[];
    academyCompletedIds: string[];
  },
): { current: number; pct: number; completed: boolean } {
  let current = 0;

  if (goal.calculationMethod === "manual") {
    current = Math.max(0, goal.manualProgress ?? 0);
  } else {
    const startMs = Date.parse(goal.startDate) || 0;
    if (goal.category === "workout_frequency") {
      current = data.workoutSessions.filter((s) => Date.parse(s.date) >= startMs).length;
    } else if (goal.category === "duration_minutes") {
      current = data.workoutSessions
        .filter((s) => Date.parse(s.date) >= startMs)
        .reduce((sum, s) => sum + Math.max(0, s.minutes), 0);
    } else if (goal.category === "distance_km") {
      current =
        Math.round(
          data.runSessions
            .filter((r) => Date.parse(r.date) >= startMs)
            .reduce((sum, r) => sum + Math.max(0, r.distanceKm), 0) * 10,
        ) / 10;
    } else if (goal.category === "trainer_education") {
      current = data.academyCompletedIds.length;
    } else if (goal.category === "strength_weight" && goal.exerciseId) {
      const prs = computeDetailedPersonalRecords(data.workoutSessions);
      const match = prs.find(
        (p) => p.exerciseId === goal.exerciseId && p.category === "heaviest_weight",
      );
      current = match?.value ?? 0;
    } else if (goal.category === "rep_milestone" && goal.exerciseId) {
      const prs = computeDetailedPersonalRecords(data.workoutSessions);
      const match = prs.find((p) => p.exerciseId === goal.exerciseId && p.category === "most_reps");
      current = match?.value ?? 0;
    }
  }

  const target = Math.max(1, goal.targetValue);
  const pct = Math.min(100, Math.round((current / target) * 100));
  return { current, pct, completed: current >= target };
}

// ---------------------------------------------------------------------------
// 8. Authorized Offline Exercise Content Downloads (Section 24)
// ---------------------------------------------------------------------------

export interface OfflineDownloadEntry {
  id: string;
  kind: "workout" | "program" | "exercise";
  refId: string;
  title: string;
  sizeKb: number;
  licenseNote: string;
  status: "queued" | "downloaded" | "failed";
  downloadedAt: string;
  version: number;
}

/** Validates that every exercise ID across all 30 starter programs exists in the knowledge catalog. */
export function validateStarterProgramIntegrity(): { valid: boolean; missingIds: string[] } {
  const validSet = new Set(EXERCISE_KNOWLEDGE_CATALOG.map((e) => e.id));
  const missingIds: string[] = [];
  for (const p of STARTER_TRAINING_PROGRAMS) {
    for (const w of p.workouts) {
      for (const b of w.blocks) {
        if (!validSet.has(b.exerciseId)) {
          missingIds.push(`${p.id}:${b.exerciseId}`);
        }
      }
    }
  }
  return { valid: missingIds.length === 0, missingIds };
}
