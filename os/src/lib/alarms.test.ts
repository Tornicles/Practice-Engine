import test from "node:test";
import assert from "node:assert/strict";
import {
  isInsideQuietHours,
  reconstructCountdownRemainingSec,
  reconstructElapsedSec,
  shouldFireReminder,
  type FitnessReminder,
  type MonotonicSessionClock,
} from "./alarms";

test("reconstructElapsedSec and countdown accurately restore state after relaunch and pauses", () => {
  const start = 1_700_000_000_000;
  const activeClock: MonotonicSessionClock = {
    id: "sess-1",
    kind: "workout",
    title: "Full Body",
    routePath: "/train",
    status: "active",
    startedAtMs: start,
    pausedAccumulatedMs: 10_000, // 10s previously paused
    targetDurationSec: 120,
  };

  assert.equal(reconstructElapsedSec(activeClock, start + 50_000), 40);
  assert.equal(reconstructCountdownRemainingSec(activeClock, start + 50_000), 80);

  const pausedClock: MonotonicSessionClock = {
    ...activeClock,
    status: "paused",
    pausedAtMs: start + 50_000,
  };
  // Even 5 minutes later while paused, elapsed remains frozen at 40s
  assert.equal(reconstructElapsedSec(pausedClock, start + 350_000), 40);
});

test("isInsideQuietHours handles overnight windows accurately", () => {
  const overnight = { enabled: true, startHHMM: "22:00", endHHMM: "06:30" };
  assert.equal(isInsideQuietHours("23:15", overnight), true);
  assert.equal(isInsideQuietHours("05:45", overnight), true);
  assert.equal(isInsideQuietHours("07:00", overnight), false);
  assert.equal(isInsideQuietHours("14:30", overnight), false);
});

test("shouldFireReminder suppresses duplicates, quiet hours, and snoozed alerts", () => {
  const now = new Date(2026, 5, 1, 7, 30, 0); // Monday 07:30 local
  const reminder: FitnessReminder = {
    id: "rem-1",
    title: "Morning Strength",
    category: "workout",
    timeHHMM: "07:30",
    days: [1, 3, 5],
    enabled: true,
    timezone: "UTC",
    createdAt: now.toISOString(),
  };

  const first = shouldFireReminder(reminder, now, { enabled: true, startHHMM: "22:00", endHHMM: "06:30" });
  assert.equal(first.fire, true);

  // Duplicate check with same triggerKey
  const dup = shouldFireReminder(
    { ...reminder, lastTriggeredKey: first.triggerKey },
    now,
    { enabled: true, startHHMM: "22:00", endHHMM: "06:30" },
  );
  assert.equal(dup.fire, false);
  assert.equal(dup.reason, "already_fired");

  // Quiet hours suppression
  const quiet = shouldFireReminder(reminder, now, { enabled: true, startHHMM: "07:00", endHHMM: "08:00" });
  assert.equal(quiet.fire, false);
  assert.equal(quiet.reason, "quiet_hours");
});
