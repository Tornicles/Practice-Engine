import assert from "node:assert/strict";
import test from "node:test";
import { legacyPointsToRawSamples, runGpsQualityPipeline } from "./activity-engine";
import {
  STARTER_STRUCTURED_ACTIVITY_WORKOUTS,
  buildMultisportTemplate,
  buildPersonalHeatmap,
  compareActivities,
  computeActivityPersonalRecords,
  computeAllSegmentEfforts,
  computeDistanceToRouteMeters,
  computeHrZoneBands,
  computeMeasuredPowerAndCadence,
  computeTrackLapMeters,
  createSegmentFromTrack,
  evaluateGhostCompetitor,
  evaluateRaceGoal,
  evaluateStructuredWorkoutStep,
  evaluateVirtualPacemaker,
  findFastestRollingWindowSec,
  getGearMaintenanceAlerts,
  matchActivityToSegment,
} from "./sports-intelligence";
import type { GpsTrackPoint, RunSession } from "./types";

function makeTimedPoints(
  count: number,
  speedMs: number,
  stepSec = 5,
  startLat = 37.77,
  startLng = -122.45,
): GpsTrackPoint[] {
  const baseTs = Date.UTC(2026, 6, 1, 7, 0, 0);
  const pts: GpsTrackPoint[] = [];
  let lat = startLat;
  for (let i = 0; i < count; i++) {
    pts.push({
      lat,
      lng: startLng,
      alt: 20 + i * 0.4,
      accuracy: 6,
      ts: baseTs + i * stepSec * 1000,
    });
    lat += (speedMs * stepSec) / 111_132;
  }
  return pts;
}

test("rolling-window PR engine finds fastest 1K and strictly isolates e-bike rides", () => {
  // Build a 2.5km run where middle 1km is noticeably faster (5 m/s vs 2.5 m/s)
  const baseTs = Date.UTC(2026, 6, 1, 7, 0, 0);
  const route: GpsTrackPoint[] = [];
  let lat = 37.77;
  let ts = baseTs;
  for (let i = 0; i < 60; i++) {
    route.push({ lat, lng: -122.45, alt: 10, accuracy: 5, ts });
    lat += (2.5 * 5) / 111_132; // 750m slow
    ts += 5000;
  }
  for (let i = 0; i < 42; i++) {
    route.push({ lat, lng: -122.45, alt: 10, accuracy: 5, ts });
    lat += (5.0 * 5) / 111_132; // 1050m fast (~200s/km)
    ts += 5000;
  }
  for (let i = 0; i < 60; i++) {
    route.push({ lat, lng: -122.45, alt: 10, accuracy: 5, ts });
    lat += (2.5 * 5) / 111_132; // 750m slow
    ts += 5000;
  }

  const pipe = runGpsQualityPipeline(legacyPointsToRawSamples(route), { sportType: "outdoor_run" });
  const fastest1k = findFastestRollingWindowSec(pipe.processed, 1000);
  assert.ok(fastest1k !== null && fastest1k >= 195 && fastest1k <= 210, `got ${fastest1k}s`);

  const sessions: RunSession[] = [
    {
      id: "run-1",
      date: "2026-07-01T07:00:00Z",
      activityType: "run",
      sportType: "outdoor_run",
      distanceKm: 2.55,
      durationMin: 13.5,
      elevationGainM: 30,
      route,
    },
    {
      id: "bike-human",
      date: "2026-07-02T07:00:00Z",
      activityType: "cycle",
      sportType: "road_cycling",
      distanceKm: 22,
      durationMin: 50,
      route: makeTimedPoints(40, 8.5, 5),
    },
    {
      id: "bike-ebike",
      date: "2026-07-03T07:00:00Z",
      activityType: "cycle",
      sportType: "e_bike",
      distanceKm: 80,
      durationMin: 120,
      route: makeTimedPoints(40, 14, 5),
    },
  ];

  const prs = computeActivityPersonalRecords(sessions);
  const longestRide = prs.find((p) => p.key === "longest_ride");
  const longestEBike = prs.find((p) => p.key === "longest_ebike");
  const bestWeek = prs.find((p) => p.key === "best_weekly_distance");

  assert.equal(longestRide?.numericValue, 22);
  assert.equal(longestEBike?.numericValue, 80);
  // E-bike 80km MUST be excluded from human-powered weekly distance (2.55 + 22 = 24.55)
  assert.ok(bestWeek && bestWeek.numericValue < 30, `E-bike leaked into weekly sum: ${bestWeek?.numericValue}`);
});

test("independent segment engine matches forward route and rejects reverse & parallel street 80m away", () => {
  const forwardTrack = makeTimedPoints(30, 3.5, 5, 37.77, -122.45);
  const segment = createSegmentFromTrack({
    id: "seg-1",
    name: "Meadow Sprint",
    sportType: "outdoor_run",
    points: forwardTrack.slice(5, 25).map((p) => ({ lat: p.lat, lng: p.lng, alt: p.alt })),
  });

  // 1. Valid forward match
  const matched = matchActivityToSegment(forwardTrack, segment, "s-1", "2026-07-01");
  assert.ok(matched !== null, "Expected valid forward segment match");
  assert.ok(matched.overlapRatio >= 0.75);
  assert.ok(matched.elapsedSec >= 90 && matched.elapsedSec <= 105);

  // 2. Reverse direction must NOT match
  const reverseTrack = [...forwardTrack].reverse().map((p, i) => ({
    ...p,
    ts: Date.UTC(2026, 6, 2, 7, 0, 0) + i * 5000,
  }));
  const revMatch = matchActivityToSegment(reverseTrack, segment, "s-rev", "2026-07-02");
  assert.equal(revMatch, null, "Reverse direction must be rejected");

  // 3. Parallel street ~80m east (~0.0009 deg lng at lat 37.77) must NOT match
  const parallelTrack = forwardTrack.map((p) => ({ ...p, lng: p.lng + 0.0009 }));
  const parMatch = matchActivityToSegment(parallelTrack, segment, "s-par", "2026-07-03");
  assert.equal(parMatch, null, "Parallel street 80m away must NOT falsely trigger segment");

  // 4. Personal best marking across multiple efforts
  const fasterTrack = makeTimedPoints(30, 3.5, 4, 37.77, -122.45);
  const efforts = computeAllSegmentEfforts(
    [
      { id: "s-1", date: "2026-07-01", distanceKm: 0.5, durationMin: 2.5, route: forwardTrack },
      { id: "s-2", date: "2026-07-04", distanceKm: 0.5, durationMin: 2.0, route: fasterTrack },
    ],
    [segment],
  );
  assert.equal(efforts.length, 2);
  assert.equal(efforts.find((e) => e.sessionId === "s-2")?.isPersonalBest, true);
  assert.equal(efforts.find((e) => e.sessionId === "s-1")?.isPersonalBest, false);
});

test("personal heatmap aggregates cells and redacts configured privacy zones", () => {
  const track = makeTimedPoints(20, 3.0, 5, 37.77, -122.45);
  const sessions: RunSession[] = [
    { id: "r1", date: "2026-07-01", distanceKm: 0.3, durationMin: 2, route: track },
  ];

  const unredacted = buildPersonalHeatmap({ sessions, redactPrivacyZones: false });
  assert.ok(unredacted.cells.length > 0);
  assert.equal(unredacted.redactedPoints, 0);

  const redacted = buildPersonalHeatmap({
    sessions,
    redactPrivacyZones: true,
    privacyZones: [{ id: "pz-1", label: "Home", lat: 37.77, lng: -122.45, radiusM: 150 }],
  });
  assert.ok(redacted.redactedPoints > 0, "Points near Home privacy zone must be redacted");
});

test("ghost competitor, virtual pacemaker, structured workouts, track mode, and multisport templates work accurately", () => {
  const ghostRoute = makeTimedPoints(25, 3.0, 10);
  const ghost = evaluateGhostCompetitor({
    ghostRoute,
    elapsedSec: 100, // ghost at ~300m
    userDistanceM: 340,
  });
  assert.ok(ghost.deltaMeters > 30);
  assert.match(ghost.statusLabel, /Ahead/);

  const pacerNegEarly = evaluateVirtualPacemaker({
    config: { enabled: true, strategy: "negative_split", targetDistanceKm: 10, targetPaceSecPerKm: 300 },
    elapsedSec: 600,
    userDistanceM: 2100,
  });
  assert.ok(pacerNegEarly.targetPaceSecPerKm > 300); // slower first half
  assert.ok(pacerNegEarly.deltaMeters > 0);

  const pacerNegLate = evaluateVirtualPacemaker({
    config: { enabled: true, strategy: "negative_split", targetDistanceKm: 10, targetPaceSecPerKm: 300 },
    elapsedSec: 2000,
    userDistanceM: 7000,
  });
  assert.ok(pacerNegLate.targetPaceSecPerKm < 300); // faster second half

  const workout = STARTER_STRUCTURED_ACTIVITY_WORKOUTS[0];
  const step0 = evaluateStructuredWorkoutStep(workout, 60, 200);
  assert.equal(step0.stepIndex, 0);
  assert.equal(step0.step.phase, "warmup");
  const stepDone = evaluateStructuredWorkoutStep(workout, 5000, 10000);
  assert.equal(stepDone.completed, true);

  assert.equal(computeTrackLapMeters(400, 1), 400);
  assert.ok(computeTrackLapMeters(400, 4) > 420);
  assert.equal(computeTrackLapMeters(200, 1), 200);

  assert.equal(buildMultisportTemplate("triathlon").length, 5);
  assert.equal(buildMultisportTemplate("duathlon").length, 5);
  assert.equal(buildMultisportTemplate("brick").length, 3);
});

test("race goal, gear alerts, HR zones, honest power/cadence, comparison, and off-route alerts", () => {
  const race = evaluateRaceGoal(
    {
      id: "rg-1",
      name: "City 10K",
      sportType: "race_run",
      distanceKm: 10,
      eventDateKey: "2026-08-01",
      targetTimeMin: 48,
      checklist: [],
    },
    "2026-07-01",
    [{ id: "r1", date: "2026-06-25", distanceKm: 5, durationMin: 23 }],
  );
  assert.equal(race.daysUntil, 31);
  assert.ok(race.estimatedFinishMin !== null && race.estimatedFinishMin > 46 && race.estimatedFinishMin < 50);

  const alerts = getGearMaintenanceAlerts(
    [
      {
        id: "sh-1",
        brand: "Nike",
        model: "Pegasus",
        purchaseDateKey: "2025-01-01",
        initialKm: 0,
        loggedKm: 620,
        maxTargetKm: 600,
        isDefault: true,
        retired: false,
      },
      {
        id: "sh-retired",
        brand: "Old",
        model: "Shoe",
        purchaseDateKey: "2024-01-01",
        initialKm: 0,
        loggedKm: 900,
        maxTargetKm: 500,
        isDefault: false,
        retired: true,
      },
    ],
    [
      {
        id: "bk-1",
        name: "Roadie",
        bikeType: "road",
        totalKm: 3200,
        isDefault: true,
        components: [{ id: "c1", name: "Chain", loggedKm: 3100, serviceIntervalKm: 3000 }],
      },
    ],
  );
  assert.equal(alerts.length, 2);

  const hrEst = computeHrZoneBands({ mode: "age_estimated", maxHrBpm: 190 }, 30);
  assert.equal(hrEst.isEstimated, true);
  assert.equal(hrEst.bands.length, 5);
  assert.equal(hrEst.bands[4].maxBpm, 187); // 208 - 0.7 * 30 = 187

  // Honest sensor rule: no power/cadence samples => null (never fabricated!)
  const noSensor = computeMeasuredPowerAndCadence([
    {
      lat: 37.77,
      lng: -122.45,
      wallClockMs: 0,
      monotonicMs: 0,
      segmentDistanceM: 0,
      cumulativeDistanceM: 0,
      instantSpeedMs: 10,
      rollingSpeedMs: 10,
      afterGap: false,
    },
  ]);
  assert.equal(noSensor.avgPowerWatts, null);
  assert.equal(noSensor.avgCadence, null);

  const withSensor = computeMeasuredPowerAndCadence([
    { lat: 37.77, lng: -122.45, wallClockMs: 0, monotonicMs: 0, segmentDistanceM: 0, cumulativeDistanceM: 0, instantSpeedMs: 9, rollingSpeedMs: 9, afterGap: false, powerWatts: 220, cadenceSpm: 88 },
    { lat: 37.771, lng: -122.45, wallClockMs: 1000, monotonicMs: 1000, segmentDistanceM: 9, cumulativeDistanceM: 9, instantSpeedMs: 9, rollingSpeedMs: 9, afterGap: false, powerWatts: 260, cadenceSpm: 92 },
  ]);
  assert.equal(withSensor.avgPowerWatts, 240);
  assert.equal(withSensor.maxPowerWatts, 260);
  assert.equal(withSensor.avgCadence, 90);

  const cmp = compareActivities(
    { id: "a", date: "2026-07-02", distanceKm: 6, durationMin: 30, elevationGainM: 80 },
    { id: "b", date: "2026-07-01", distanceKm: 5, durationMin: 27.5, elevationGainM: 50 },
  );
  assert.equal(cmp.distanceDeltaKm, 1);
  assert.equal(cmp.elevationDeltaM, 30);
  assert.equal(cmp.paceDeltaSecPerKm, -30); // 300s/km vs 330s/km

  const onRoute = computeDistanceToRouteMeters({ lat: 37.77, lng: -122.45 }, [{ lat: 37.77, lng: -122.45 }]);
  assert.equal(onRoute.isOffRoute, false);
  const offRoute = computeDistanceToRouteMeters({ lat: 37.771, lng: -122.45 }, [{ lat: 37.77, lng: -122.45 }]);
  assert.equal(offRoute.isOffRoute, true);
});
