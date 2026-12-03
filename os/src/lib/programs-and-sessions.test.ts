import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDaysToDateKey,
  buildProgramCalendarEntries,
  canTransitionSessionState,
  computeDetailedPersonalRecords,
  computeElapsedWorkoutMinutes,
  computeGoalCurrentProgress,
  evaluateProgressionSuggestion,
  getPreviousExercisePerformance,
  STARTER_TRAINING_PROGRAMS,
  transitionWorkoutSession,
  validateStarterProgramIntegrity,
  type FitnessGoalRecord,
  type InProgressWorkoutSession,
} from "./programs-and-sessions";
import type { WorkoutSession } from "./types";

describe("Prompt 01 Training Programs, Execution Recovery, Progression, Calendar, PRs & Goals", () => {
  it("provides 30 distinct starter programs where every exercise ID exists in the 120-exercise catalog", () => {
    assert.equal(STARTER_TRAINING_PROGRAMS.length, 30);
    const ids = new Set(STARTER_TRAINING_PROGRAMS.map((p) => p.id));
    assert.equal(ids.size, 30);

    const integrity = validateStarterProgramIntegrity();
    assert.equal(integrity.valid, true, `Missing catalog exercise IDs: ${integrity.missingIds.join(", ")}`);
  });

  it("enforces valid workout session state machine transitions and interruption recovery timing", () => {
    assert.equal(canTransitionSessionState("active", "paused"), true);
    assert.equal(canTransitionSessionState("active", "interrupted"), true);
    assert.equal(canTransitionSessionState("interrupted", "recovering"), true);
    assert.equal(canTransitionSessionState("completed", "active"), false);
    assert.equal(canTransitionSessionState("abandoned", "completed"), false);

    const startMs = 1_000_000;
    const base: InProgressWorkoutSession = {
      id: "inp-1",
      planId: "wp-1",
      planVersion: 1,
      title: "Test Session",
      focus: "Full",
      targetMinutes: 30,
      state: "active",
      startedAtMs: startMs,
      lastSavedAtMs: startMs,
      pausedAccumulatedMs: 0,
      blocks: [{ exerciseId: "squat", sets: 3, reps: 10, restSec: 60 }],
      setState: { "squat-0": [{ reps: 10, weightKg: 20, done: true }] },
      activeBlockIndex: 0,
      substitutions: {},
    };

    const paused = transitionWorkoutSession(base, "paused", startMs + 600_000);
    assert.equal(paused.ok, true);
    if (!paused.ok) return;

    const resumed = transitionWorkoutSession(paused.session, "active", startMs + 900_000);
    assert.equal(resumed.ok, true);
    if (!resumed.ok) return;
    assert.equal(resumed.session.pausedAccumulatedMs, 300_000);

    // 20 total minutes elapsed - 5 minutes paused = 15 active minutes
    assert.equal(computeElapsedWorkoutMinutes(resumed.session, startMs + 1_200_000), 15);

    const interrupted = transitionWorkoutSession(resumed.session, "interrupted", startMs + 1_210_000);
    assert.equal(interrupted.ok, true);
    if (!interrupted.ok) return;

    const recovering = transitionWorkoutSession(interrupted.session, "recovering", startMs + 1_220_000);
    assert.equal(recovering.ok, true);
    if (!recovering.ok) return;

    const completed = transitionWorkoutSession(recovering.session, "completed", startMs + 1_250_000);
    assert.equal(completed.ok, true);
    if (!completed.ok) return;

    const invalid = transitionWorkoutSession(completed.session, "active", startMs + 1_260_000);
    assert.equal(invalid.ok, false);
  });

  it("retrieves previous exercise performance with done=false and proposes conservative overload", () => {
    const history: WorkoutSession[] = [
      {
        id: "ws-1",
        title: "Strength A",
        date: "2026-03-10T10:00:00Z",
        minutes: 30,
        blocksDone: 2,
        blocksTotal: 2,
        setLogs: [
          {
            exerciseId: "goblet-squat",
            sets: [
              { reps: 12, weightKg: 20, done: true, rpe: 7.5 },
              { reps: 12, weightKg: 20, done: true, rpe: 8 },
            ],
          },
          {
            exerciseId: "db-press",
            sets: [
              { reps: 10, weightKg: 30, done: true, rpe: 9.5 },
              { reps: 8, weightKg: 30, done: true, rpe: 9.5 },
            ],
          },
        ],
      },
    ];

    const prev = getPreviousExercisePerformance("goblet-squat", history);
    assert.ok(prev);
    assert.equal(prev.lastSets.length, 2);
    assert.equal(prev.lastSets.every((s) => s.done === false), true);
    assert.equal(prev.bestWeightKg, 20);

    // Goblet squat met target at RPE 8 -> safe +2kg proposal
    const progGoblet = evaluateProgressionSuggestion("goblet-squat", 12, history);
    assert.ok(progGoblet);
    assert.equal(progGoblet.kind, "weight");
    assert.equal(progGoblet.proposedWeightKg, 22);

    // DB press hit RPE 9.5 & fell short of 10 reps -> safeguard forces "maintain"
    const progPress = evaluateProgressionSuggestion("db-press", 10, history);
    assert.ok(progPress);
    assert.equal(progPress.kind, "maintain");
  });

  it("schedules timezone-safe local YYYY-MM-DD calendar entries", () => {
    const nextDay = addDaysToDateKey("2026-03-31", 1);
    assert.equal(nextDay, "2026-04-01");

    const entries = buildProgramCalendarEntries(STARTER_TRAINING_PROGRAMS[0], "2026-04-06", 2);
    assert.equal(entries.length, STARTER_TRAINING_PROGRAMS[0].daysPerWeek * 2);
    assert.ok(entries.every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.dateKey)));
  });

  it("computes comprehensive PRs (bodyweight separate from external load, Epley labeled) and automatic goals", () => {
    const sessions: WorkoutSession[] = [
      {
        id: "ws-pr-1",
        title: "Full Body",
        date: "2026-03-15T10:00:00Z",
        minutes: 35,
        blocksDone: 3,
        blocksTotal: 3,
        setLogs: [
          {
            exerciseId: "goblet-squat",
            sets: [{ reps: 10, weightKg: 30, done: true }],
          },
          {
            exerciseId: "pushup",
            sets: [{ reps: 22, weightKg: 0, done: true }],
          },
          {
            exerciseId: "plank",
            sets: [{ reps: 65, weightKg: 0, done: true }],
          },
        ],
      },
    ];

    const prs = computeDetailedPersonalRecords(sessions);
    const est1rm = prs.find((p) => p.exerciseId === "goblet-squat" && p.category === "estimated_1rm");
    assert.ok(est1rm);
    assert.equal(est1rm.isEstimate, true);
    assert.equal(est1rm.value, 40); // 30 * (1 + 10/30) = 40

    const pushupReps = prs.find((p) => p.exerciseId === "pushup" && p.category === "most_reps");
    assert.ok(pushupReps);
    assert.equal(pushupReps.value, 22);
    // Push-ups must never produce an external-load volume PR
    assert.equal(prs.some((p) => p.exerciseId === "pushup" && p.category === "highest_set_volume"), false);

    const plankHold = prs.find((p) => p.exerciseId === "plank" && p.category === "longest_hold");
    assert.ok(plankHold);
    assert.equal(plankHold.value, 65);

    const goal: FitnessGoalRecord = {
      id: "g-1",
      name: "Goblet Squat 40 kg",
      category: "strength_weight",
      exerciseId: "goblet-squat",
      targetValue: 40,
      unit: "kg",
      startDate: "2026-03-01T00:00:00Z",
      calculationMethod: "automatic",
      status: "active",
    };
    const progress = computeGoalCurrentProgress(goal, {
      workoutSessions: sessions,
      runSessions: [],
      academyCompletedIds: [],
    });
    assert.equal(progress.current, 30);
    assert.equal(progress.pct, 75);
    assert.equal(progress.completed, false);
  });
});
