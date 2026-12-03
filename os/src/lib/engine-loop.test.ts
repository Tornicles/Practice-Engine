import test from "node:test";
import assert from "node:assert/strict";
import { readiness, stageForXp, streakDays, todaysSchedule } from "./engine-loop";
import { buildTemplateSession } from "./exercises";
import type { FitnessState } from "./types";

function makeFixture(): FitnessState {
  return {
    hydrated: true,
    profile: {
      name: "Alex Rivera",
      age: 29,
      heightCm: 178,
      weightKg: 86,
      goal: "lose",
      goalDetail: "Lose 8 kg and run 5K",
      fitnessLevel: "beginner",
      injuries: "",
      avatar: { skin: "#c98d64", color: "#c9a84e", style: "bolt" },
    },
    occupation: {
      workType: "sedentary",
      label: "Engineer",
      hoursPerDay: 8,
      workDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      preferredTrainingTime: "morning",
      shiftWork: false,
      shiftNotes: "",
    },
    equipment: {
      bodyweight: true,
      dumbbells: true,
      bands: true,
      chair: true,
      pullupBar: false,
      kettlebell: false,
    },
    dietary: {
      diet: "omnivore",
      allergies: [],
      dislikes: [],
    },
    workoutPlans: [
      {
        id: "wp-1",
        title: "Full Body 30",
        focus: "Full body",
        minutes: 30,
        level: "beginner",
        blocks: [{ exerciseId: "squat", sets: 3, reps: 12, restSec: 45 }],
        status: "active",
        source: "template",
        createdAt: "2026-11-01T00:00:00Z",
      },
    ],
    activePlanId: "wp-1",
    workoutSessions: [],
    groceryScans: [],
    mealPlans: [],
    foodLog: [],
    vitalsByDate: {},
    weightLog: [],
    runPlans: [],
    runSessions: [],
    avatar: { xp: 200, stage: "ember" },
    nudges: [],
    events: [],
    todayStamp: "2026-12-01",
    settings: { units: "metric", reminders: true, coachPersona: "steady" },
    customExercises: [],
    reminders: [],
    activeSession: null,
    trainerClients: [],
    academyCompletedIds: [],
    challenges: [],
    contentReports: [],
    auditLog: [],
    equipmentProfiles: [],
    activeEquipmentProfileId: "eq-home-basic",
    inProgressWorkout: null,
    favoriteExerciseIds: [],
    recentExerciseIds: [],
    trainingPrograms: [],
    scheduledWorkouts: [],
    fitnessGoals: [],
    progressionHistory: [],
    offlineDownloads: [],
    syncQueue: [],
    applicationEvents: [],
  };
}

test("stageForXp maps XP thresholds across all avatar stages", () => {
  assert.equal(stageForXp(0), "spark");
  assert.equal(stageForXp(150), "ember");
  assert.equal(stageForXp(450), "forge");
  assert.equal(stageForXp(1000), "titan");
});

test("readiness responds to difficulty ratings and physical work load", () => {
  const base = makeFixture();
  const baseScore = readiness(base);
  assert.equal(baseScore, 70);

  const harder: FitnessState = {
    ...base,
    occupation: { ...base.occupation, workType: "physical", hoursPerDay: 11 },
  };
  assert.equal(readiness(harder), 55);
});

test("streakDays counts consecutive active days and todaysSchedule suggests rest after too_hard", () => {
  const base = makeFixture();
  const today = new Date("2026-12-02T12:00:00Z"); // Wednesday (normally strengthDue)
  const yesterdayIso = "2026-12-01T12:00:00Z";
  const state: FitnessState = {
    ...base,
    workoutSessions: [
      {
        id: "w-1",
        title: "Full Body 30",
        date: yesterdayIso,
        minutes: 30,
        blocksDone: 5,
        blocksTotal: 5,
        difficulty: "too_hard",
      },
    ],
  };

  assert.equal(streakDays(state, today), 1);
  const schedule = todaysSchedule(state, today);
  assert.equal(schedule.restSuggested, true);
  assert.equal(schedule.strengthDue, false);
});

test("buildTemplateSession builds equipment-compatible workout blocks", () => {
  const session = buildTemplateSession({
    focus: "full",
    minutes: 30,
    equipment: {
      bodyweight: true,
      dumbbells: false,
      bands: false,
      chair: false,
      pullupBar: false,
      kettlebell: false,
    },
    level: 1,
    lowImpact: true,
  });

  assert.ok(session.blocks.length >= 3);
  assert.ok(session.title.length > 0);
});
