import test from "node:test";
import assert from "node:assert/strict";
import {
  canAccessMediaAsset,
  checkHistoricalComparability,
  createMediaAccessGrant,
  createVideoAnnotation,
} from "./media-analysis-tools";
import { CURRENT_SCHEMA_VERSION, migratePersistedFitnessState } from "./foundation";
import { createSeed } from "./seed";

test("Non-destructive video annotations calculate 2D angle when 3 points provided", () => {
  const ann = createVideoAnnotation({
    mediaId: "clip-1",
    tool: "angle",
    startSec: 1.5,
    points: [
      { x: 0.2, y: 0.5 },
      { x: 0.5, y: 0.5 },
      { x: 0.5, y: 0.8 },
    ],
    label: "Knee bend",
  });
  assert.equal(ann.measuredAngleDeg, 90);
  assert.equal(ann.startSec, 1.5);
});

test("Historical comparability guard flags angle, fps, model version, and calibration mismatches", () => {
  const clean = checkHistoricalComparability(
    { mediaId: "a", label: "Week 1", capturedAt: "2026-11-01", exerciseId: "squat", cameraAngle: "side", fps: 30, modelVersion: "0.10.x-lite", calibrated: false },
    { mediaId: "b", label: "Week 4", capturedAt: "2026-12-01", exerciseId: "squat", cameraAngle: "side", fps: 30, modelVersion: "0.10.x-lite", calibrated: false },
  );
  assert.equal(clean.strictlyComparable, true);
  assert.equal(clean.warnings.length, 0);

  const mismatched = checkHistoricalComparability(
    { mediaId: "a", label: "Week 1", capturedAt: "2026-11-01", exerciseId: "squat", cameraAngle: "side", fps: 30, modelVersion: "0.10.x-lite", calibrated: false },
    { mediaId: "b", label: "Week 4", capturedAt: "2026-12-01", exerciseId: "squat", cameraAngle: "front", fps: 60, modelVersion: "0.10.x-full", calibrated: true },
  );
  assert.equal(mismatched.strictlyComparable, false);
  assert.equal(mismatched.warnings.length, 4);
});

test("Media access authorization enforces ownership, explicit consent, support restriction, expiry, and revocation", () => {
  const now = Date.parse("2026-12-02T12:00:00.000Z");
  const validGrant = createMediaAccessGrant({
    mediaId: "vid-1",
    ownerId: "athlete-1",
    granteeId: "coach-1",
    granteeRole: "coach",
    purpose: "form_review",
    ttlHours: 24,
  });
  // Override expiresAtIso to deterministic future timestamp relative to now
  validGrant.expiresAtIso = "2026-12-03T12:00:00.000Z";

  // Owner always allowed
  assert.equal(
    canAccessMediaAsset({ assetOwnerId: "athlete-1", mediaId: "vid-1", requesterId: "athlete-1", requesterRole: "athlete", grants: [], nowMs: now }).allowed,
    true,
  );
  // Random other athlete denied
  assert.equal(
    canAccessMediaAsset({ assetOwnerId: "athlete-1", mediaId: "vid-1", requesterId: "athlete-2", requesterRole: "athlete", grants: [validGrant], nowMs: now }).allowed,
    false,
  );
  // Support denied even with no default access
  assert.equal(
    canAccessMediaAsset({ assetOwnerId: "athlete-1", mediaId: "vid-1", requesterId: "support-1", requesterRole: "support", grants: [], nowMs: now }).allowed,
    false,
  );
  // Coach with active grant allowed
  assert.equal(
    canAccessMediaAsset({ assetOwnerId: "athlete-1", mediaId: "vid-1", requesterId: "coach-1", requesterRole: "coach", grants: [validGrant], nowMs: now }).allowed,
    true,
  );
  // Expired grant denied
  const expiredGrant = { ...validGrant, expiresAtIso: "2026-12-01T12:00:00.000Z" };
  assert.equal(
    canAccessMediaAsset({ assetOwnerId: "athlete-1", mediaId: "vid-1", requesterId: "coach-1", requesterRole: "coach", grants: [expiredGrant], nowMs: now }).allowed,
    false,
  );
  // Revoked grant denied
  const revokedGrant = { ...validGrant, revokedAtIso: "2026-12-02T11:00:00.000Z" };
  assert.equal(
    canAccessMediaAsset({ assetOwnerId: "athlete-1", mediaId: "vid-1", requesterId: "coach-1", requesterRole: "coach", grants: [revokedGrant], nowMs: now }).allowed,
    false,
  );
});

test("Schema migration v4 -> v5 preserves existing workouts/runs and backfills Prompt 03 collections non-destructively", () => {
  const defaults = createSeed();
  const v4Snapshot = {
    schemaVersion: 4,
    workoutSessions: defaults.workoutSessions.slice(0, 2),
    runSessions: defaults.runSessions.slice(0, 1),
  };
  const { state, report } = migratePersistedFitnessState(v4Snapshot, defaults);
  assert.equal(state.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.ok(CURRENT_SCHEMA_VERSION >= 5);
  assert.equal(report.migrated, true);
  assert.equal(report.preservedWorkouts, 2);
  assert.equal(report.preservedRuns, 1);
  assert.ok((state.videoProjects?.length ?? 0) >= 1);
  assert.ok((state.poseAnalysisReports?.length ?? 0) >= 1);
  assert.ok(state.virtualFitness?.selectedTrainerAvatarId);
  assert.ok((state.digitalTwinSnapshots?.length ?? 0) >= 1);
});
