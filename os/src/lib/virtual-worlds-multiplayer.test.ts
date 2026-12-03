import assert from "node:assert/strict";
import test from "node:test";
import {
  applyMultiplayerEvent,
  computeVirtualCyclingStep,
  computeVirtualRunStep,
  createMultiplayerRoom,
  createVirtualRace,
  DEFAULT_SMART_TRAINER_SAFETY,
  evaluateSmartTrainerResistanceCommand,
  rankVirtualRaceCompetitors,
  stepVirtualRace,
  VIRTUAL_ENVIRONMENTS,
  VIRTUAL_FITNESS_CLASSES,
} from "./virtual-worlds-sports";

test("12 virtual environments and 12 virtual fitness classes are registered with explicit AI partner labels", () => {
  assert.equal(VIRTUAL_ENVIRONMENTS.length, 12);
  assert.equal(VIRTUAL_FITNESS_CLASSES.length, 12);
  assert.ok(VIRTUAL_FITNESS_CLASSES.every((c) => c.usesArtificialPartners === true));
});

test("Virtual Running strictly separates measured GPS/treadmill telemetry from manual simulation", () => {
  const gps = computeVirtualRunStep({
    source: "device_gps",
    measuredSpeedKmh: 10.8,
    dtSec: 2,
  });
  assert.equal(gps.isMeasuredPhysicalData, true);
  assert.equal(gps.eligibleForVerifiedPr, true);
  assert.equal(gps.distanceDeltaM, 6);

  const sim = computeVirtualRunStep({
    source: "manual_simulation",
    manualPreviewSpeedKmh: 12,
    dtSec: 2,
  });
  assert.equal(sim.isMeasuredPhysicalData, false);
  assert.equal(sim.eligibleForVerifiedPr, false);
  assert.match(sim.honestyDisclosure, /NOT measured/i);
});

test("Virtual Cycling withholds power (null) when only cadence sensor exists and enforces smart trainer read-only safeguard", () => {
  const cadenceOnly = computeVirtualCyclingStep({
    source: "cadence_only",
    measuredCadenceRpm: 88,
    riderWeightKg: 75,
    gradePct: 4,
    dtSec: 2,
  });
  assert.equal(cadenceOnly.powerWatts, null);
  assert.equal(cadenceOnly.wattsPerKg, null);
  assert.equal(cadenceOnly.eligibleForVerifiedRanking, false);

  const powerMeter = computeVirtualCyclingStep({
    source: "ble_power_meter",
    measuredPowerWatts: 220,
    riderWeightKg: 75,
    gradePct: 0,
    dtSec: 2,
  });
  assert.equal(powerMeter.powerWatts, 220);
  assert.equal(powerMeter.isMeasuredPhysicalData, true);
  assert.ok(powerMeter.speedKmh > 25);

  // Default smart trainer config MUST block resistance commands (read-only)
  const blocked = evaluateSmartTrainerResistanceCommand(DEFAULT_SMART_TRAINER_SAFETY, 200, 5);
  assert.equal(blocked.allowed, false);

  // Explicit opt-in allows capped resistance; emergency stop overrides immediately
  const optedIn = evaluateSmartTrainerResistanceCommand(
    { ...DEFAULT_SMART_TRAINER_SAFETY, ergControlOptIn: true, maxResistanceWatts: 250 },
    320,
    12,
  );
  assert.equal(optedIn.allowed, true);
  assert.equal(optedIn.appliedWatts, 250);
  assert.equal(optedIn.appliedGradePct, 8);

  const estop = evaluateSmartTrainerResistanceCommand(
    { ...DEFAULT_SMART_TRAINER_SAFETY, ergControlOptIn: true, emergencyStopEngaged: true },
    200,
    4,
  );
  assert.equal(estop.allowed, false);
  assert.equal(estop.appliedWatts, 0);
});

test("Virtual Race steps competitors cleanly, preserves AI disclosure, and ranks finishers first", () => {
  let race = createVirtualRace({
    id: "race-1",
    title: "500m Track Sprint",
    sport: "running",
    environmentId: "env-athletics-track",
    targetDistanceM: 500,
    userAvatarId: "vav-03-hiit",
    userDisplayName: "Alex",
    aiTier: "intermediate",
    fairnessCategory: "manual_simulation_unranked",
    includePersonalGhostSpeedKmh: 10.5,
  });
  race = { ...race, status: "running" };
  assert.equal(race.competitors.length, 4);
  assert.equal(race.competitors.filter((c) => c.isArtificial).length, 2);

  for (let i = 0; i < 60; i++) {
    race = stepVirtualRace(race, 10, 2);
  }
  assert.equal(race.status, "completed");
  const ranked = rankVirtualRaceCompetitors(race);
  assert.equal(ranked[0].kind, "user");
});

test("Multiplayer room enforces invite codes, idempotent event deduplication, rate limiting, GPS stripping, and host-only moderation", () => {
  let room = createMultiplayerRoom({
    roomId: "mp-1",
    title: "Evening Strength Crew",
    sessionType: "group_workout",
    environmentId: "env-modern-gym",
    hostUserId: "host-1",
    hostDisplayName: "Alex",
    hostAvatarId: "vav-01-strength",
    inviteCode: "FORGE9",
    nowMs: 1_700_000_000_000,
  });

  // Wrong invite code rejected
  const badJoin = applyMultiplayerEvent(
    room,
    {
      eventId: "e-1",
      roomId: room.roomId,
      senderUserId: "user-2",
      sentAtMs: 1_700_000_001_000,
      type: "join",
      payload: { displayName: "Sam", avatarId: "vav-02-mobility" },
    },
    { suppliedInviteCode: "WRONG1" },
  );
  assert.equal(badJoin.accepted, false);

  // Correct invite code accepted
  const goodJoin = applyMultiplayerEvent(
    room,
    {
      eventId: "e-2",
      roomId: room.roomId,
      senderUserId: "user-2",
      sentAtMs: 1_700_000_001_500,
      type: "join",
      payload: { displayName: "Sam", avatarId: "vav-02-mobility" },
    },
    { suppliedInviteCode: "FORGE9" },
  );
  assert.equal(goodJoin.accepted, true);
  room = goodJoin.room;
  assert.equal(room.participants.length, 2);

  // Duplicate eventId ignored idempotently
  const dup = applyMultiplayerEvent(room, {
    eventId: "e-2",
    roomId: room.roomId,
    senderUserId: "user-2",
    sentAtMs: 1_700_000_001_600,
    type: "join",
    payload: { displayName: "Sam" },
  });
  assert.equal(dup.accepted, false);

  // GPS lat/lng broadcast rejected
  const gpsLeak = applyMultiplayerEvent(room, {
    eventId: "e-gps",
    roomId: room.roomId,
    senderUserId: "user-2",
    sentAtMs: 1_700_000_002_000,
    type: "progress",
    payload: { completedSets: 1, lat: 37.77, lng: -122.41 },
  });
  assert.equal(gpsLeak.accepted, false);
  assert.match(gpsLeak.reason, /GPS/i);

  // Non-host cannot kick
  const badKick = applyMultiplayerEvent(room, {
    eventId: "e-kick-fail",
    roomId: room.roomId,
    senderUserId: "user-2",
    sentAtMs: 1_700_000_002_500,
    type: "kick",
    payload: { targetUserId: "host-1" },
  });
  assert.equal(badKick.accepted, false);

  // Host can block user-2 and subsequent messages from user-2 are rejected
  const blockRes = applyMultiplayerEvent(room, {
    eventId: "e-block",
    roomId: room.roomId,
    senderUserId: "host-1",
    sentAtMs: 1_700_000_003_000,
    type: "block",
    payload: { targetUserId: "user-2", reason: "Disruptive" },
  });
  assert.equal(blockRes.accepted, true);
  room = blockRes.room;
  assert.equal(room.participants.length, 1);

  const blockedAttempt = applyMultiplayerEvent(room, {
    eventId: "e-after-block",
    roomId: room.roomId,
    senderUserId: "user-2",
    sentAtMs: 1_700_000_003_500,
    type: "progress",
    payload: { completedSets: 5 },
  });
  assert.equal(blockedAttempt.accepted, false);

  // Rate limit triggers on >12 events within 5s
  let rateHit = false;
  for (let i = 0; i < 15; i++) {
    const r = applyMultiplayerEvent(room, {
      eventId: `e-rate-${i}`,
      roomId: room.roomId,
      senderUserId: "host-1",
      sentAtMs: 1_700_000_010_000 + i * 50,
      type: "heartbeat",
      payload: {},
    });
    if (!r.accepted && /Rate limit/i.test(r.reason)) {
      rateHit = true;
      break;
    }
    room = r.room;
  }
  assert.equal(rateHit, true);
});
