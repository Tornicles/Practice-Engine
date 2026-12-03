import assert from "node:assert/strict";
import test from "node:test";
import {
  activityHeatmapDays,
  calculateTDEE,
  computePersonalRecords,
  computeSessionVolume,
  dailyMacroTotals,
  estimate1RM,
  movingAverageWeight,
  muscleVolumeBreakdown,
} from "./analytics";
import type { FoodEntry, WeightEntry, WorkoutSession } from "./types";

test("calculateTDEE computes Mifflin-St Jeor TDEE and goal-adjusted macros", () => {
  const lose = calculateTDEE(
    { age: 29, sex: "male", heightCm: 178, weightKg: 86, goal: "lose" },
    { workType: "sedentary" },
  );
  assert.ok(lose.bmr > 1700 && lose.bmr < 2000);
  assert.ok(lose.calories < lose.tdee);
  assert.ok(lose.proteinG >= 140);

  const build = calculateTDEE(
    { age: 29, sex: "male", heightCm: 178, weightKg: 86, goal: "build" },
    { workType: "physical" },
  );
  assert.ok(build.tdee > lose.tdee);
  assert.ok(build.calories > build.tdee);
});

test("dailyMacroTotals sums only entries matching the target date", () => {
  const entries: FoodEntry[] = [
    { id: "1", date: "2026-12-01T08:00:00Z", name: "Oats", slot: "breakfast", calories: 400, proteinG: 20, carbsG: 60, fatG: 8 },
    { id: "2", date: "2026-12-01T13:00:00Z", name: "Chicken bowl", slot: "lunch", calories: 600, proteinG: 50, carbsG: 60, fatG: 16 },
    { id: "3", date: "2026-11-30T18:00:00Z", name: "Yesterday", slot: "dinner", calories: 700, proteinG: 40, carbsG: 70, fatG: 20 },
  ];
  const totals = dailyMacroTotals(entries, "2026-12-01");
  assert.equal(totals.calories, 1000);
  assert.equal(totals.proteinG, 70);
  assert.equal(totals.count, 2);
});

test("estimate1RM, computeSessionVolume, and computePersonalRecords compute accurately", () => {
  assert.equal(estimate1RM(100, 1), 100);
  assert.equal(estimate1RM(100, 10), 133.3);
  assert.equal(estimate1RM(0, 15), 0);

  const sessions: WorkoutSession[] = [
    {
      id: "s1",
      title: "Full body",
      date: "2026-12-01T10:00:00Z",
      minutes: 30,
      blocksDone: 2,
      blocksTotal: 2,
      setLogs: [
        {
          exerciseId: "db-press",
          sets: [
            { reps: 10, weightKg: 30, done: true },
            { reps: 8, weightKg: 35, done: true },
            { reps: 10, weightKg: 40, done: false }, // not completed
          ],
        },
      ],
    },
  ];
  assert.equal(computeSessionVolume(sessions[0].setLogs), 300 + 280);
  const prs = computePersonalRecords(sessions);
  assert.equal(prs.length, 1);
  assert.equal(prs[0].exerciseId, "db-press");
  assert.equal(prs[0].bestWeightKg, 35);
  assert.equal(prs[0].est1RM, estimate1RM(35, 8));
});

test("movingAverageWeight and activityHeatmapDays return expected series", () => {
  const weights: WeightEntry[] = [
    { id: "1", date: "2026-11-28T07:00:00Z", weightKg: 87.0 },
    { id: "2", date: "2026-11-29T07:00:00Z", weightKg: 86.6 },
    { id: "3", date: "2026-11-30T07:00:00Z", weightKg: 86.2 },
  ];
  const trend = movingAverageWeight(weights, 3);
  assert.equal(trend.length, 3);
  assert.equal(trend[2].movingAvgKg, 86.6);

  const cells = activityHeatmapDays(
    {
      workoutSessions: [{ id: "w1", title: "W", date: "2026-12-01T09:00:00Z", minutes: 30, blocksDone: 4, blocksTotal: 4 }],
      runSessions: [{ id: "r1", date: "2026-12-01T17:00:00Z", distanceKm: 5, durationMin: 30 }],
    },
    84,
    new Date("2026-12-01T18:00:00Z"),
  );
  assert.equal(cells.length, 84);
  const last = cells[cells.length - 1];
  assert.equal(last.date, "2026-12-01");
  assert.equal(last.total, 2);
  assert.equal(last.level, 2);
});

test("muscleVolumeBreakdown normalizes trained muscle groups between 0 and 1", () => {
  const sessions: WorkoutSession[] = [
    {
      id: "s1",
      title: "Push",
      date: "2026-12-01T10:00:00Z",
      minutes: 25,
      blocksDone: 1,
      blocksTotal: 1,
      setLogs: [
        {
          exerciseId: "pushup",
          sets: [
            { reps: 15, weightKg: 0, done: true },
            { reps: 15, weightKg: 0, done: true },
          ],
        },
      ],
    },
  ];
  const map = muscleVolumeBreakdown(sessions, 14, new Date("2026-12-01T12:00:00Z"));
  assert.equal(map.chest, 1);
  assert.equal(map.legs, 0);
});
