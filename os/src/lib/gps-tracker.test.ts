import assert from "node:assert/strict";
import test from "node:test";
import {
  computeTrackStats,
  formatDurationHms,
  formatPace,
  generateSimulatedStep,
  haversineMeters,
} from "./gps-tracker";

test("haversineMeters computes accurate geodesic distance", () => {
  const zero = haversineMeters({ lat: 37.7749, lng: -122.4194 }, { lat: 37.7749, lng: -122.4194 });
  assert.equal(zero, 0);

  // ~1 degree latitude is ~111.19 km
  const degLat = haversineMeters({ lat: 37.0, lng: -122.0 }, { lat: 38.0, lng: -122.0 });
  assert.ok(degLat > 111_000 && degLat < 111_400, `Expected ~111.2km, got ${degLat}`);
});

test("computeTrackStats computes distance, pace, splits, elevation, steps, and calories", () => {
  const baseTs = 1_700_000_000_000;
  // Walk north ~1.25 km in 375 seconds (~5:00/km)
  const points = Array.from({ length: 126 }, (_, i) => ({
    lat: 37.7749 + i * 0.00009, // ~10m per step
    lng: -122.4194,
    alt: 20 + i * 0.5, // +0.5m elevation per step -> +62.5m total
    ts: baseTs + i * 3000,
  }));

  const stats = computeTrackStats(points, 375, 80, "run");
  assert.ok(stats.distanceKm >= 1.2 && stats.distanceKm <= 1.3, `Expected ~1.25km, got ${stats.distanceKm}`);
  assert.equal(stats.splits.length, 1);
  assert.equal(stats.splits[0].km, 1);
  assert.ok(stats.avgPaceSecPerKm !== null && stats.avgPaceSecPerKm > 250 && stats.avgPaceSecPerKm < 340);
  assert.ok(stats.elevationGainM >= 55 && stats.elevationGainM <= 70);
  assert.ok(stats.calories > 70);
  assert.ok(stats.estimatedSteps > 1400);
});

test("formatPace, formatDurationHms, and generateSimulatedStep behave deterministically", () => {
  assert.equal(formatPace(null), "--:--");
  assert.equal(formatPace(325), "5:25");
  assert.equal(formatDurationHms(65), "01:05");
  assert.equal(formatDurationHms(3665), "1:01:05");

  const p0 = generateSimulatedStep({ lat: 37.7749, lng: -122.4194 }, 0, "run", 1000);
  const p1 = generateSimulatedStep({ lat: 37.7749, lng: -122.4194 }, 1, "run", 2000);
  const dist = haversineMeters(p0, p1);
  assert.ok(dist > 1 && dist < 12, `Expected realistic 1s running step, got ${dist}m`);
});
