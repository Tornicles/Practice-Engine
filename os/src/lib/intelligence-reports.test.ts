import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeFlexibleHabitStreak,
  forecastGoalCompletion,
  generateContextualNotifications,
  generatePeriodFitnessReport,
  isWithinQuietHours,
  runFitnessScenarioSimulation,
  summarizeFitnessJournal,
  type FitnessHabit,
} from "./intelligence-reports";
import { CURRENT_SCHEMA_VERSION, migratePersistedFitnessState } from "./foundation";
import { createSeed, todayStamp } from "./seed";

describe("Prompt 05 — Forecasts, Scenario Simulation, Flexible Habits, Quiet Hours, Reports & Schema v7 Migration", () => {
  it("produces goal completion forecasts and strictly labeled scenario simulations", () => {
    const state = createSeed();
    const goal = state.fitnessGoals[0];
    const forecast = forecastGoalCompletion(goal, state);
    assert.ok(forecast.goalName.length > 0);
    assert.ok(forecast.assumptions.length >= 1);

    const sim = runFitnessScenarioSimulation({
      label: "4x Strength + Easy Run Ramp",
      horizonWeeks: 8,
      sessionsPerWeek: 4,
      avgSessionMinutes: 35,
      weeklyRunKmStart: 12,
      weeklyRunRampPct: 8,
    });
    assert.equal(sim.isSimulation, true);
    assert.equal(sim.projectedTotalWorkouts, 32);
    assert.match(sim.uncertaintyNotice, /SIMULATION ONLY/i);
  });

  it("preserves flexible habit streaks across planned rest days", () => {
    const habit: FitnessHabit = {
      id: "h1",
      name: "Strength or Mobility",
      category: "workout",
      targetPerWeek: 4,
      allowRestDays: true,
      completedDates: ["2026-11-28", "2026-11-30", "2026-12-01"],
      plannedRestDates: ["2026-11-29"],
      createdAt: "2026-11-01T00:00:00Z",
    };
    const streak = computeFlexibleHabitStreak(habit, "2026-12-01");
    assert.equal(streak.currentStreakDays, 3);
    assert.equal(streak.completionsLast7Days, 3);
  });

  it("respects quiet hours and journal summary consent gates", () => {
    assert.equal(isWithinQuietHours(23, 22, 6), true);
    assert.equal(isWithinQuietHours(3, 22, 6), true);
    assert.equal(isWithinQuietHours(14, 22, 6), false);

    const state = createSeed();
    const todayKey = todayStamp();
    const lateNotifs = generateContextualNotifications({
      state: {
        ...state,
        settings: { ...state.settings, quietHours: { enabled: true, startHHMM: "22:00", endHHMM: "06:30" } },
      },
      todayKey,
      currentHour24: 23,
    });
    for (const n of lateNotifs) {
      assert.equal(n.suppressedByQuietHours, true);
    }

    const deniedSummary = summarizeFitnessJournal(state.fitnessJournal ?? [], false);
    assert.equal(deniedSummary.allowed, false);
    const allowedSummary = summarizeFitnessJournal(state.fitnessJournal ?? [], true);
    assert.equal(allowedSummary.allowed, true);
  });

  it("separates recorded results from missing data in Weekly & Monthly reports and migrates v6 -> v7 non-destructively", () => {
    const state = createSeed();
    const todayKey = todayStamp();
    const weekly = generatePeriodFitnessReport(state, "weekly", todayKey);
    const monthly = generatePeriodFitnessReport(state, "monthly", todayKey);
    assert.equal(weekly.period, "weekly");
    assert.equal(monthly.period, "monthly");
    assert.ok(monthly.recordedResults.completedWorkouts >= weekly.recordedResults.completedWorkouts);
    assert.ok(monthly.suggestedNextPriorities.length >= 1);

    const v6Legacy = {
      schemaVersion: 6,
      workoutSessions: state.workoutSessions,
      runSessions: state.runSessions,
      customExercises: state.customExercises,
      virtualClassesCompletedCount: 4,
    };
    const { state: migrated, report } = migratePersistedFitnessState(v6Legacy, createSeed());
    assert.ok(CURRENT_SCHEMA_VERSION >= 7);
    assert.equal(report.fromVersion, 6);
    assert.equal(report.toVersion, CURRENT_SCHEMA_VERSION);
    assert.equal(report.migrated, true);
    assert.equal(migrated.workoutSessions.length, state.workoutSessions.length);
    assert.equal(migrated.runSessions.length, state.runSessions.length);
    assert.equal(migrated.virtualClassesCompletedCount, 4);
    assert.equal(migrated.aiConsent?.modelTrainingOptIn, false);
  });
});
