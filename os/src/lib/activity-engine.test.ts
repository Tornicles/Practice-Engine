import assert from "node:assert/strict";
import test from "node:test";
import {
  ACTIVITY_LAYOUT_PRESETS,
  BATTERY_MODE_PROFILES,
  SPORT_LIST,
  SPORT_TAXONOMY,
  buildAudioCoachingCue,
  buildTelemetryTimeline,
  computeActivityTiming,
  computeDistanceSplits,
  createActivitySession,
  evaluateAutoPause,
  evaluateResourceLoad,
  getSportDefinition,
  haversineMetersWgs84,
  queryTelemetryRange,
  recommendBatteryMode,
  runGpsQualityPipeline,
  transitionActivityState,
  type RawGpsSample,
} from "./activity-engine";
import { CURRENT_SCHEMA_VERSION, migratePersistedFitnessState } from "./foundation";
import { createSeed } from "./seed";

/** Generates a realistic straight northbound GPS track at constant speed. */
function makeStraightTrack(params: {
  count: number;
  stepSec: number;
  speedMs: number;
  startLat?: number;
  startLng?: number;
  baseAltM?: number;
  altGainPerStepM?: number;
}): RawGpsSample[] {
  const startLat = params.startLat ?? 37.7749;
  const startLng = params.startLng ?? -122.4194;
  const baseWall = Date.UTC(2026, 5, 1, 7, 0, 0);
  const metersPerDegLat = 111_132;
  const samples: RawGpsSample[] = [];
  for (let i = 0; i < params.count; i++) {
    const elapsedSec = i * params.stepSec;
    const distM = elapsedSec * params.speedMs;
    samples.push({
      lat: startLat + distM / metersPerDegLat,
      lng: startLng,
      alt: (params.baseAltM ?? 20) + i * (params.altGainPerStepM ?? 0),
      accuracyM: 6,
      wallClockMs: baseWall + elapsedSec * 1000,
      monotonicMs: elapsedSec * 1000,
      provider: "gps",
    });
  }
  return samples;
}

test("sport taxonomy defines 36+ distinct sports with honest indoor GPS and e-bike isolation", () => {
  assert.ok(SPORT_LIST.length >= 36, `Expected >=36 sports, got ${SPORT_LIST.length}`);
  assert.equal(SPORT_TAXONOMY.treadmill_run.gpsEnabled, false);
  assert.equal(SPORT_TAXONOMY.pool_swim.gpsEnabled, false);
  assert.equal(SPORT_TAXONOMY.indoor_cycling.gpsEnabled, false);
  assert.equal(SPORT_TAXONOMY.e_bike.isMotorAssisted, true);
  assert.equal(SPORT_TAXONOMY.road_cycling.isMotorAssisted, false);
  assert.ok(
    SPORT_TAXONOMY.road_cycling.maxValidSpeedMs > SPORT_TAXONOMY.outdoor_run.maxValidSpeedMs,
  );
  assert.equal(getSportDefinition("cycle").id, "road_cycling");
  assert.equal(getSportDefinition("walk").id, "outdoor_walk");
});

test("15-state activity session lifecycle enforces valid transitions and tracks moving vs paused timing", () => {
  const s0 = createActivitySession({
    id: "act-1",
    sportType: "outdoor_run",
    nowWallClockMs: 1_000_000,
    nowMonotonicMs: 0,
  });
  assert.equal(s0.state, "created");

  const r1 = transitionActivityState(s0, "configuring", 1_001_000, 1_000);
  assert.equal(r1.ok, true);
  if (!r1.ok) return;

  const r2 = transitionActivityState(r1.session, "recording", 1_005_000, 5_000);
  assert.equal(r2.ok, true);
  if (!r2.ok) return;

  // Manually pause after 60s of recording
  const r3 = transitionActivityState(r2.session, "manually_paused", 1_065_000, 65_000);
  assert.equal(r3.ok, true);
  if (!r3.ok) return;

  // Resume after 30s manual pause
  const r4 = transitionActivityState(r3.session, "recording", 1_095_000, 95_000);
  assert.equal(r4.ok, true);
  if (!r4.ok) return;

  // Auto-pause after 30s more recording, then resume 15s later
  const r5 = transitionActivityState(r4.session, "automatically_paused", 1_125_000, 125_000);
  assert.equal(r5.ok, true);
  if (!r5.ok) return;
  const r6 = transitionActivityState(r5.session, "recording", 1_140_000, 140_000);
  assert.equal(r6.ok, true);
  if (!r6.ok) return;

  const timing = computeActivityTiming(r6.session, 170_000);
  assert.equal(timing.elapsedSec, 165);
  assert.equal(timing.manualPausedSec, 30);
  assert.equal(timing.autoPausedSec, 15);
  assert.equal(timing.movingSec, 120);

  // Finish -> Completed -> reject invalid post-completion transition
  const r7 = transitionActivityState(r6.session, "finishing", 1_170_000, 170_000);
  assert.equal(r7.ok, true);
  if (!r7.ok) return;
  const r8 = transitionActivityState(r7.session, "completed", 1_171_000, 171_000);
  assert.equal(r8.ok, true);
  if (!r8.ok) return;

  const invalid = transitionActivityState(r8.session, "recording", 1_180_000, 180_000);
  assert.equal(invalid.ok, false);
});

test("hysteresis auto-pause never overrides manual pause", () => {
  const pausedByUser = evaluateAutoPause({
    currentState: "manually_paused",
    autoPauseEnabled: true,
    sportType: "outdoor_run",
    recentSpeedsMs: [4.2, 4.3, 4.4],
    belowThresholdDurationSec: 0,
    aboveThresholdDurationSec: 12,
  });
  assert.equal(pausedByUser.recommendedState, "unchanged");

  const shouldPause = evaluateAutoPause({
    currentState: "recording",
    autoPauseEnabled: true,
    sportType: "outdoor_run",
    recentSpeedsMs: [0.2, 0.3, 0.25],
    belowThresholdDurationSec: 6,
    aboveThresholdDurationSec: 0,
  });
  assert.equal(shouldPause.recommendedState, "automatically_paused");

  const shouldResume = evaluateAutoPause({
    currentState: "automatically_paused",
    autoPauseEnabled: true,
    sportType: "outdoor_run",
    recentSpeedsMs: [2.5, 2.8, 3.0],
    belowThresholdDurationSec: 0,
    aboveThresholdDurationSec: 4,
  });
  assert.equal(shouldResume.recommendedState, "recording");
});

test("GPS quality pipeline computes WGS-84 distance, interpolated splits, and partial final split", () => {
  // 500 samples * 1s * 3.0 m/s = 1497m (~1.5km)
  const samples = makeStraightTrack({
    count: 500,
    stepSec: 1,
    speedMs: 3.0,
    altGainPerStepM: 0.1,
  });
  const res = runGpsQualityPipeline(samples, { sportType: "outdoor_run" });
  assert.equal(res.rawCount, 500);
  assert.equal(res.processed.length, 500);
  assert.equal(res.gaps.length, 0);
  assert.ok(res.totalDistanceM > 1480 && res.totalDistanceM < 1515, `got ${res.totalDistanceM}m`);
  assert.equal(res.qualityScorePct, 100);
  assert.ok(res.elevationGainM > 35 && res.elevationGainM < 60, `got ${res.elevationGainM}m`);

  const splits = computeDistanceSplits(res.processed, 1000);
  assert.equal(splits.length, 2);
  assert.equal(splits[0].isPartial, false);
  assert.equal(splits[0].distanceM, 1000);
  assert.ok(splits[0].splitSec >= 325 && splits[0].splitSec <= 345);
  assert.equal(splits[1].isPartial, true);
  assert.ok(splits[1].distanceM >= 480 && splits[1].distanceM <= 515);
});

test("GPS quality pipeline rejects spikes, poor accuracy, drift, duplicates, and preserves signal gaps without fabricating coordinates", () => {
  const baseWall = Date.UTC(2026, 5, 1, 7, 0, 0);
  const raw: RawGpsSample[] = [
    { lat: 37.7749, lng: -122.4194, alt: 10, accuracyM: 5, wallClockMs: baseWall, monotonicMs: 0 },
    // Invalid Null Island
    { lat: 0, lng: 0, alt: 10, accuracyM: 5, wallClockMs: baseWall + 1000, monotonicMs: 1000 },
    // Poor accuracy (> 45m)
    { lat: 37.775, lng: -122.4194, alt: 10, accuracyM: 120, wallClockMs: baseWall + 2000, monotonicMs: 2000 },
    // Valid second point (+30m north in 10s = 3 m/s)
    { lat: 37.77517, lng: -122.4194, alt: 11, accuracyM: 6, wallClockMs: baseWall + 10_000, monotonicMs: 10_000 },
    // Duplicate timestamp
    { lat: 37.77518, lng: -122.4194, alt: 11, accuracyM: 6, wallClockMs: baseWall + 10_000, monotonicMs: 10_000 },
    // Backwards timestamp
    { lat: 37.7752, lng: -122.4194, alt: 11, accuracyM: 6, wallClockMs: baseWall + 9_000, monotonicMs: 9_000 },
    // Stationary jitter (0.2m move)
    { lat: 37.775171, lng: -122.4194, alt: 11, accuracyM: 6, wallClockMs: baseWall + 12_000, monotonicMs: 12_000 },
    // Teleport spike (~5km in 2s = 2500 m/s)
    { lat: 37.82, lng: -122.4194, alt: 12, accuracyM: 6, wallClockMs: baseWall + 14_000, monotonicMs: 14_000 },
    // Signal gap of 45 seconds (e.g. tunnel) — resumed 120m further north
    { lat: 37.77625, lng: -122.4194, alt: 14, accuracyM: 7, wallClockMs: baseWall + 55_000, monotonicMs: 55_000 },
  ];

  const res = runGpsQualityPipeline(raw, { sportType: "outdoor_run", gapThresholdSec: 15 });
  assert.equal(res.rejectionSummary.invalid_coordinates, 1);
  assert.equal(res.rejectionSummary.poor_accuracy, 1);
  assert.equal(res.rejectionSummary.duplicate_timestamp, 1);
  assert.equal(res.rejectionSummary.non_monotonic_timestamp, 1);
  assert.equal(res.rejectionSummary.stationary_drift, 1);
  assert.equal(res.rejectionSummary.impossible_speed, 1);

  // Only the 3 real valid samples remain — ZERO fabricated points across the tunnel gap!
  assert.equal(res.processed.length, 3);
  assert.equal(res.gaps.length, 1);
  assert.equal(res.gaps[0].reason, "signal_loss");
  assert.equal(res.processed[2].afterGap, true);
  // Straight-line tunnel jump is NOT added into verified distance
  assert.ok(res.totalDistanceM < 50, `Tunnel jump should not inflate distance, got ${res.totalDistanceM}m`);

  // Telemetry timeline query detects gap overlap for Prompt 03 video overlay alignment
  const timeline = buildTelemetryTimeline("act-gap", "outdoor_run", res);
  const query = queryTelemetryRange(timeline, 5_000, 60_000);
  assert.equal(query.hasGapOverlap, true);
  assert.equal(query.points.length, 2);
});

test("battery profiles, layouts, audio cues, resource monitor, and v1->v4 schema migration work cleanly", () => {
  assert.equal(Object.keys(BATTERY_MODE_PROFILES).length, 4);
  assert.equal(recommendBatteryMode(12, "max_accuracy"), "low_battery");
  assert.equal(recommendBatteryMode(25, "max_accuracy"), "extended");
  assert.equal(Object.keys(ACTIVITY_LAYOUT_PRESETS).length, 10);

  const cue = buildAudioCoachingCue({ trigger: "off_route", valueLabel: "65m" });
  assert.equal(cue.priority, "high");
  assert.match(cue.spokenText, /65m/);

  const resLoad = evaluateResourceLoad({
    gpsActive: true,
    cameraActive: true,
    batteryPercent: 18,
    currentMode: "max_accuracy",
  });
  assert.equal(resLoad.recommendedBatteryMode, "extended");
  assert.ok(resLoad.highLoadWarning && resLoad.highLoadWarning.includes("low battery"));

  // Non-destructive v1 -> v4 migration preserves historical workouts & runs
  const legacyV1 = {
    schemaVersion: 1,
    workoutSessions: [
      {
        id: "w-legacy",
        title: "Old Strength",
        date: "2025-12-01",
        minutes: 40,
        blocksDone: 4,
        blocksTotal: 4,
      },
    ],
    runSessions: [{ id: "r-legacy", date: "2025-12-02", distanceKm: 5, durationMin: 26 }],
  };
  const { state: migrated, report } = migratePersistedFitnessState(legacyV1, createSeed());
  assert.equal(migrated.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.ok((migrated.schemaVersion ?? 0) >= 4);
  assert.equal(report.preservedWorkouts, 1);
  assert.equal(report.preservedRuns, 1);
  assert.equal(migrated.workoutSessions.length, 1);
  assert.equal(migrated.runSessions.length, 1);
  assert.ok(Array.isArray(migrated.savedRoutes));
  assert.ok(Array.isArray(migrated.activitySegments));
  assert.ok(Array.isArray(migrated.privacyZones));
  assert.ok(Array.isArray(migrated.runningShoes));
  assert.ok(Array.isArray(migrated.bicycles));
  assert.ok(Array.isArray(migrated.healthConnectPermissions));

  // Sanity check WGS-84 distance (~111.1 km per degree latitude)
  const oneDegM = haversineMetersWgs84({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
  assert.ok(oneDegM > 111_000 && oneDegM < 111_400);
});
