import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  analyzeVelocityMetrics,
  computeBiometricBaselines,
  computeDailyReadiness,
  computeMultiFormula1RM,
  computeMuscleRecoveryMap,
  detectTrainingPlateaus,
  estimateVo2Max,
  evaluateProgressiveOverload,
  forecastRaceTimes,
  generateAdaptiveCyclingPlan,
  generateAdaptiveRunningPlan,
  generateValidatedAdaptiveWorkout,
  proposeSmartReschedule,
  type BiometricReading,
} from "./sports-science-lab";
import type { RunSession, WorkoutSession } from "./types";

describe("Prompt 05 — Sports Science Lab, Recovery Intelligence & Endurance Science", () => {
  it("computes Epley, Brzycki, and Lombardi 1RM estimates and marks >10 reps as null Brzycki", () => {
    const res = computeMultiFormula1RM(100, 5, 80);
    assert.ok(res.epleyKg > 110 && res.epleyKg < 120);
    assert.ok(res.brzyckiKg !== null && res.brzyckiKg > 110);
    assert.ok(res.lombardiKg > 110);
    assert.equal(res.relativeToBodyweight, Math.round((res.averageEstKg / 80) * 100) / 100);
    assert.equal(res.isEstimate, true);

    const highRep = computeMultiFormula1RM(60, 15);
    assert.equal(highRep.brzyckiKg, null);
  });

  it("requires >=2 sessions for progressive overload and >=4 sessions over >=14 days for plateau detection", () => {
    const singleSession: WorkoutSession[] = [
      {
        id: "w1",
        title: "Full Body",
        date: "2026-11-20T10:00:00Z",
        minutes: 30,
        blocksDone: 1,
        blocksTotal: 1,
        setLogs: [{ exerciseId: "goblet-squat", sets: [{ reps: 12, weightKg: 24, done: true }] }],
      },
    ];
    const singleProg = evaluateProgressiveOverload("goblet-squat", singleSession);
    assert.equal(singleProg.strategy, "insufficient_history");

    const twoSessions: WorkoutSession[] = [
      ...singleSession,
      {
        id: "w2",
        title: "Full Body",
        date: "2026-11-23T10:00:00Z",
        minutes: 30,
        blocksDone: 1,
        blocksTotal: 1,
        setLogs: [{ exerciseId: "goblet-squat", sets: [{ reps: 12, weightKg: 24, done: true }] }],
      },
    ];
    const twoProg = evaluateProgressiveOverload("goblet-squat", twoSessions);
    assert.notEqual(twoProg.strategy, "insufficient_history");

    const flatSessions: WorkoutSession[] = [0, 7, 14, 21].map((dayOffset, i) => ({
      id: `pf-${i}`,
      title: "Upper",
      date: new Date(Date.parse("2026-11-01T10:00:00Z") + dayOffset * 86_400_000).toISOString(),
      minutes: 35,
      blocksDone: 1,
      blocksTotal: 1,
      setLogs: [{ exerciseId: "db-press", sets: [{ reps: 10, weightKg: 30, done: true }] }],
    }));
    const plateaus = detectTrainingPlateaus(flatSessions);
    assert.ok(plateaus.some((p) => p.exerciseId === "db-press" && p.status === "possible_plateau"));
  });

  it("never fabricates readiness for a new user with no biometric or wellness records", () => {
    const emptyReadiness = computeDailyReadiness({
      workoutSessions: [],
      runSessions: [],
      biometrics: [],
      checkIns: [],
      vitalsByDate: {},
      todayDateKey: "2026-12-01",
    });
    assert.equal(emptyReadiness.status, "insufficient_data");
    assert.equal(emptyReadiness.score, null);
    assert.ok(emptyReadiness.missingInputs.length >= 3);
  });

  it("keeps RMSSD HRV separate from SDNN readings when computing baselines", () => {
    const readings: BiometricReading[] = [
      { id: "b1", date: "2026-11-25", recordedAt: "2026-11-25T07:00:00Z", source: "manual_entry", hrvMs: 55, hrvMethod: "rmssd" },
      { id: "b2", date: "2026-11-26", recordedAt: "2026-11-26T07:00:00Z", source: "manual_entry", hrvMs: 58, hrvMethod: "rmssd" },
      { id: "b3", date: "2026-11-27", recordedAt: "2026-11-27T07:00:00Z", source: "manual_entry", hrvMs: 120, hrvMethod: "sdnn" },
    ];
    const baselines = computeBiometricBaselines(readings, []);
    const hrv = baselines.find((b) => b.metric === "hrv_rmssd")!;
    assert.equal(hrv.sampleCount, 2);
    assert.equal(hrv.status, "insufficient_data");
    assert.equal(hrv.baselineValue, null);
  });

  it("uses honest categorical labels for muscle recovery (never false percentages)", () => {
    const sessions: WorkoutSession[] = [
      {
        id: "w-recent",
        title: "Legs",
        date: new Date().toISOString(),
        minutes: 35,
        blocksDone: 2,
        blocksTotal: 2,
        setLogs: [
          {
            exerciseId: "goblet-squat",
            sets: [
              { reps: 10, weightKg: 24, done: true },
              { reps: 10, weightKg: 24, done: true },
              { reps: 10, weightKg: 24, done: true },
              { reps: 10, weightKg: 24, done: true },
            ],
          },
        ],
      },
    ];
    const map = computeMuscleRecoveryMap(sessions);
    const legs = map.find((m) => m.muscle === "legs")!;
    assert.equal(legs.category, "recently_trained");
    assert.doesNotMatch(legs.categoryLabel, /%/);
  });

  it("caps running weekly mileage ramp <=10%, withholds marathon from 5km run, and withholds cycling FTP without power data", () => {
    const runPlan = generateAdaptiveRunningPlan({
      goal: "10k",
      recentWeeklyKm: 20,
      daysPerWeek: 3,
    });
    assert.ok(runPlan.maxWeeklyIncreasePct <= 10, `Weekly build ramp exceeded 10%: ${runPlan.maxWeeklyIncreasePct}`);
    assert.ok(runPlan.weeks.some((w) => w.isDeload));

    const shortRun: RunSession[] = [
      { id: "r1", date: new Date().toISOString(), distanceKm: 5, durationMin: 26 },
    ];
    const forecast = forecastRaceTimes(shortRun);
    const marathon = forecast.forecasts.find((f) => f.distanceKm === 42.195)!;
    assert.equal(marathon.estimatedMinSecLow, null);
    assert.equal(marathon.confidence, "insufficient_data");

    const cadenceOnlyRides: RunSession[] = [
      { id: "c1", date: new Date().toISOString(), distanceKm: 25, durationMin: 55, sportType: "road_cycling", avgCadence: 86 },
    ];
    const cyc = generateAdaptiveCyclingPlan({ runSessions: cadenceOnlyRides, daysPerWeek: 3, goal: "endurance" });
    assert.equal(cyc.mode, "cadence_hr_rpe_fallback");
    assert.equal(cyc.estimatedFtpWatts, null);
  });

  it("returns null VO2 max when no qualified run or wearable exists (including easy jogs), blocks VBT load prescription from uncalibrated video, and never stacks missed workouts", () => {
    const noVo2 = estimateVo2Max([], []);
    assert.equal(noVo2.estimatedVo2Max, null);
    assert.equal(noVo2.status, "insufficient_data");

    const easyJogVo2 = estimateVo2Max(
      [{ id: "r-easy", date: new Date().toISOString(), distanceKm: 3.5, durationMin: 33, effort: 3, activityType: "run" }],
      [],
    );
    assert.equal(easyJogVo2.estimatedVo2Max, null);
    assert.equal(easyJogVo2.status, "insufficient_data");

    const vbt = analyzeVelocityMetrics({
      source: "uncalibrated_relative",
      repMeanVelocitiesMs: [0.72, 0.65, 0.58],
    });
    assert.equal(vbt.canPrescribeExactLoad, false);
    assert.equal(vbt.meanConcentricVelocityMs, null);
    assert.match(vbt.interpretation, /uncalibrated/i);

    const resched = proposeSmartReschedule({
      reason: "missed_workout",
      availableMinutes: 30,
      equipment: { bodyweight: true, dumbbells: true, bands: false, chair: true, pullupBar: false, kettlebell: false },
    });
    assert.equal(resched.neverStackedMissedWorkouts, true);

    const workout = generateValidatedAdaptiveWorkout({
      focus: "full",
      minutes: 25,
      equipment: { bodyweight: true, dumbbells: false, bands: false, chair: false, pullupBar: false, kettlebell: false },
      fitnessLevel: "beginner",
    });
    assert.ok(workout.blocks.length >= 3);
  });
});
