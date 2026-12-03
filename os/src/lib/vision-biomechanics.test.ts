import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeBarbellTrajectory,
  analyzeJumpFlight,
  analyzePoseSequenceForExercise,
  analyzeRunningGait,
  applyUserRepCorrection,
  buildReconstructedWorkoutProposal,
  computeAngle2dDeg,
  EXERCISE_VISION_REGISTRY,
  mapConfirmedEquipmentToFlags,
  ML_MODEL_REGISTRY,
  parseEquipmentQrOrNfcPayload,
  recognizeExerciseFromPoseSequence,
  REFERENCE_POSE_FIXTURES,
} from "./vision-biomechanics";

test("ML Model Registry and 25-exercise vision compatibility registry are properly populated", () => {
  assert.ok(ML_MODEL_REGISTRY.length >= 4);
  assert.equal(EXERCISE_VISION_REGISTRY.length, 25);
  assert.ok(EXERCISE_VISION_REGISTRY.some((e) => e.exerciseId === "squat"));
  assert.ok(EXERCISE_VISION_REGISTRY.some((e) => e.exerciseId === "pushup"));
  assert.ok(EXERCISE_VISION_REGISTRY.some((e) => e.exerciseId === "db-curl"));
});

test("2D projected angle math computes right angles accurately and rejects occluded points", () => {
  const rightAngle = computeAngle2dDeg(
    { name: "left_hip", x: 0, y: 1, visibility: 0.9 },
    { name: "left_knee", x: 0, y: 0, visibility: 0.9 },
    { name: "left_ankle", x: 1, y: 0, visibility: 0.9 },
  );
  assert.equal(rightAngle, 90);

  const occluded = computeAngle2dDeg(
    { name: "left_hip", x: 0, y: 1, visibility: 0.2 },
    { name: "left_knee", x: 0, y: 0, visibility: 0.9 },
    { name: "left_ankle", x: 1, y: 0, visibility: 0.9 },
  );
  assert.equal(occluded, null);
});

test("Reference Squat, Push-Up, and Bicep Curl sequences count exact reps, detect sets, and preserve user corrections", () => {
  const squatFixture = REFERENCE_POSE_FIXTURES.find((f) => f.id === "ref-squat-5")!;
  const recSquat = recognizeExerciseFromPoseSequence(squatFixture.frames);
  assert.equal(recSquat.topExerciseId, "squat");
  assert.equal(recSquat.acceptedAutomatically, false);

  const squatReport = analyzePoseSequenceForExercise({ frames: squatFixture.frames, exerciseId: "squat" });
  assert.equal(squatReport.suspended, false);
  assert.equal(squatReport.detectedRepCount, 5);
  assert.equal(squatReport.detectedSets.length, 1);
  assert.equal(squatReport.coordinateSpace, "2d_projected");
  assert.ok((squatReport.avgRomDeg ?? 0) > 40);

  // User correction preserves original detected count non-destructively
  const corrected = applyUserRepCorrection(squatReport, { correctedReps: 6, note: "First warm-up rep included" });
  assert.equal(corrected.detectedRepCount, 5);
  assert.equal(corrected.userCorrection?.originalDetectedReps, 5);
  assert.equal(corrected.userCorrection?.correctedReps, 6);

  // Reconstructed workout proposal NEVER fabricates weight
  const proposal = buildReconstructedWorkoutProposal(corrected);
  assert.equal(proposal.sets[0].reps, 6);
  assert.equal(proposal.sets[0].weightKg, null);

  // Push-up 4 reps
  const pushupFixture = REFERENCE_POSE_FIXTURES.find((f) => f.id === "ref-pushup-4")!;
  const pushupReport = analyzePoseSequenceForExercise({ frames: pushupFixture.frames, exerciseId: "pushup" });
  assert.equal(pushupReport.detectedRepCount, 4);

  // Bicep curl 5 reps
  const curlFixture = REFERENCE_POSE_FIXTURES.find((f) => f.id === "ref-curl-5")!;
  const curlReport = analyzePoseSequenceForExercise({ frames: curlFixture.frames, exerciseId: "db-curl" });
  assert.equal(curlReport.detectedRepCount, 5);
});

test("Poor framing & low confidence fixture suspends analysis instead of fabricating reps or angles", () => {
  const poor = REFERENCE_POSE_FIXTURES.find((f) => f.id === "ref-poor-framing")!;
  const report = analyzePoseSequenceForExercise({ frames: poor.frames, exerciseId: "squat" });
  assert.equal(report.suspended, true);
  assert.equal(report.detectedRepCount, 0);
  assert.equal(report.avgRomDeg, null);
  assert.ok(report.suspensionReasons.length > 0);
  assert.ok(report.positioningGuidance.length > 0);
});

test("Barbell VBT withholds m/s unless calibrated and emits physical velocity when 450mm plate calibrated", () => {
  const path = [
    { timestampMs: 0, xPx: 200, yPx: 400 },
    { timestampMs: 250, xPx: 205, yPx: 300 },
    { timestampMs: 500, xPx: 202, yPx: 220 },
  ];

  const uncal = analyzeBarbellTrajectory(path, { calibrated: false });
  assert.equal(uncal.calibrated, false);
  assert.equal(uncal.meanVelocityMs, null);
  assert.equal(uncal.peakVelocityMs, null);
  assert.ok(uncal.verticalDisplacementPx === 180);

  const cal = analyzeBarbellTrajectory(path, {
    calibrated: true,
    knownObjectDiameterMm: 450,
    measuredDiameterPx: 180, // 400 px/m
  });
  assert.equal(cal.calibrated, true);
  assert.equal(cal.pixelsPerMeter, 400);
  assert.ok((cal.meanVelocityMs ?? 0) > 0.5);
  assert.ok((cal.peakVelocityMs ?? 0) >= (cal.meanVelocityMs ?? 0));
});

test("Running gait rejects handheld selfie angle, jump flight checks fps, and equipment QR parser maps to Equipment flags", () => {
  const squatFixture = REFERENCE_POSE_FIXTURES[0];
  const rejectedGait = analyzeRunningGait(squatFixture.frames, 30, "handheld_selfie");
  assert.equal(rejectedGait.supported, false);

  const sideGait = analyzeRunningGait(squatFixture.frames, 30, "side");
  assert.equal(sideGait.supported, true);
  assert.equal(sideGait.groundContactSupported, false); // <60fps must withhold ground contact time

  const jump = analyzeJumpFlight({ takeoffMs: 1000, landingMs: 1500, fps: 60 });
  assert.equal(jump.calibrated, true);
  assert.ok((jump.estimatedHeightCm ?? 0) > 25 && (jump.estimatedHeightCm ?? 0) < 35);

  const qr = parseEquipmentQrOrNfcPayload("strideforge://equip/dumbbells+kettlebell");
  assert.equal(qr.error, null);
  assert.ok(qr.matchedItems.length >= 2);
  const flags = mapConfirmedEquipmentToFlags(qr.matchedItems.map((m) => m.id));
  assert.equal(flags.dumbbells, true);
  assert.equal(flags.kettlebell, true);
  assert.equal(flags.pullupBar, false);
});
