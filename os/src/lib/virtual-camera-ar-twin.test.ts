import assert from "node:assert/strict";
import test from "node:test";
import { REFERENCE_POSE_FIXTURES } from "./vision-biomechanics";
import {
  AR_SAFETY_CHECKLIST,
  buildDigitalFitnessTwinSnapshot,
  createBodyMeasurementRecord,
  detectArCapabilities,
  evaluateArReadiness,
  evaluateVirtualQuests,
  retargetPoseFrameToAvatar,
  VIRTUAL_FITNESS_QUESTS,
} from "./virtual-camera-ar-twin";

test("Human-to-Avatar motion retargeting succeeds on high-confidence frames and holds safe pose when occluded/low-confidence", () => {
  const goodFrame = REFERENCE_POSE_FIXTURES[0].frames[5];
  const res = retargetPoseFrameToAvatar(goodFrame, null);
  assert.equal(res.status, "active");
  assert.ok(res.pose !== null);
  assert.ok(res.avgConfidence >= 0.6);

  // Degrade visibility to 0.35 -> MUST hold previous pose and NOT fabricate limbs
  const occludedLandmarks = Object.fromEntries(
    Object.entries(goodFrame.landmarks).map(([k, v]) => [k, { ...v, visibility: 0.3 }]),
  ) as typeof goodFrame.landmarks;
  const held = retargetPoseFrameToAvatar({ ...goodFrame, landmarks: occludedLandmarks }, res.pose);
  assert.notEqual(held.status, "active");
  assert.equal(held.pose, res.pose);
});

test("AR readiness blocks launch when unsupported, camera busy, or safety checklist incomplete", () => {
  const cap = detectArCapabilities();
  assert.equal(cap.supportedInCurrentRuntime, false);
  const blocked = evaluateArReadiness({
    capability: cap,
    checkedSafetyIds: [],
    cameraCurrentlyInUseByCvOrRecorder: true,
  });
  assert.equal(blocked.canLaunchAr, false);
  assert.equal(blocked.fallbackMode, "virtual_studio");
  assert.equal(blocked.blockers.length, 3);

  const readyIfSupported = evaluateArReadiness({
    capability: { ...cap, supportedInCurrentRuntime: true },
    checkedSafetyIds: AR_SAFETY_CHECKLIST.map((c) => c.id),
    cameraCurrentlyInUseByCvOrRecorder: false,
  });
  assert.equal(readyIfSupported.canLaunchAr, true);
});

test("Digital Fitness Twin aggregates ONLY recorded data and never fabricates bodyFatPct or recoveryScore", () => {
  const snap = buildDigitalFitnessTwinSnapshot({
    id: "twin-test-1",
    capturedAtIso: "2026-12-01T10:00:00.000Z",
    profile: {
      name: "Alex",
      age: 29,
      heightCm: 178,
      weightKg: 85,
      goal: "build",
      goalDetail: "Strength",
      fitnessLevel: "intermediate",
      injuries: "",
      avatar: { skin: "#885533", color: "#22d3ee", style: "bolt" },
    },
    workoutSessions: [
      {
        id: "w1",
        title: "Full Body",
        date: "2026-12-01T08:00:00.000Z",
        minutes: 35,
        blocksDone: 4,
        blocksTotal: 4,
        totalVolumeKg: 1800,
        setLogs: [
          { exerciseId: "squat", sets: [{ reps: 10, weightKg: 60, done: true }, { reps: 10, weightKg: 60, done: true }] },
        ],
      },
    ],
    runSessions: [{ id: "r1", date: "2026-12-01T07:00:00.000Z", distanceKm: 5.5, durationMin: 30 }],
    weightLog: [
      { id: "wt1", date: "2026-11-01T07:00:00.000Z", weightKg: 87.0 },
      { id: "wt2", date: "2026-12-01T07:00:00.000Z", weightKg: 85.2 },
    ],
    fitnessGoals: [],
    poseReports: [],
    exerciseMuscleLookup: () => ["legs", "glutes"],
  });

  assert.equal(snap.workoutsCompletedCount, 1);
  assert.equal(snap.totalStrengthVolumeKg, 1800);
  assert.equal(snap.totalRunDistanceKm, 5.5);
  assert.equal(snap.latestWeightKg, 85.2);
  assert.equal(snap.weightTrendDeltaKg, -1.8);
  assert.equal(snap.muscleTrainingCounts.legs, 2);
  assert.equal(snap.bodyFatPct, null);
  assert.equal(snap.recoveryScore, null);
});

test("Body scanning enforces multi-step explicit consent while manual tape measurements work directly", () => {
  const blocked = createBodyMeasurementRecord({
    id: "bm-1",
    method: "camera_silhouette_estimate",
    heightCm: 178,
    waistCm: 84,
    recordedAtIso: "2026-12-01T00:00:00.000Z",
    consent: {
      explicitOptIn: true,
      understandsNonMedicalEstimate: false,
      understandsPrivateLocalStorage: true,
      understandsDeleteAnytime: true,
    },
  });
  assert.equal(blocked.ok, false);

  const allowed = createBodyMeasurementRecord({
    id: "bm-2",
    method: "camera_silhouette_estimate",
    heightCm: 178,
    waistCm: 84,
    recordedAtIso: "2026-12-01T00:00:00.000Z",
    consent: {
      explicitOptIn: true,
      understandsNonMedicalEstimate: true,
      understandsPrivateLocalStorage: true,
      understandsDeleteAnytime: true,
    },
  });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.record?.rawImagesDeleted, true);
  assert.match(allowed.record?.uncertaintyRangeCm ?? "", /±2\.5/);

  const manual = createBodyMeasurementRecord({
    id: "bm-3",
    method: "manual_tape_measurement",
    heightCm: 178,
    waistCm: 83,
    recordedAtIso: "2026-12-01T00:00:00.000Z",
  });
  assert.equal(manual.ok, true);
});

test("8 Virtual Fitness Quests evaluate real progress and never lock essential exercise instruction", () => {
  assert.equal(VIRTUAL_FITNESS_QUESTS.length, 8);
  assert.ok(VIRTUAL_FITNESS_QUESTS.every((q) => q.essentialFeatureLocked === false));

  const progress = evaluateVirtualQuests({
    workoutsCount: 12,
    runsKm: 20,
    virtualClassesCount: 2,
    poseChecksCount: 1,
    twinSnapshotsCount: 2,
  });
  const completedIds = progress.filter((p) => p.completed).map((p) => p.quest.id);
  assert.ok(completedIds.includes("quest-consistency-3"));
  assert.ok(completedIds.includes("quest-strength-10"));
  assert.ok(completedIds.includes("quest-run-15k"));
  assert.ok(completedIds.includes("quest-virtual-class-1"));
  assert.ok(completedIds.includes("quest-form-check-1"));
  assert.ok(completedIds.includes("quest-twin-2"));
});
