import test from "node:test";
import assert from "node:assert/strict";
import { filterGpsTrack, parseGpxXml, redactRouteForSharing, serializeGpx } from "./gpx";
import type { GpsTrackPoint } from "./types";

function makeLineTrack(count: number, stepMeters = 50): GpsTrackPoint[] {
  const startTs = Date.UTC(2026, 5, 1, 7, 0, 0);
  const degStep = stepMeters / 111_320;
  return Array.from({ length: count }, (_, i) => ({
    lat: 37.7749 + i * degStep,
    lng: -122.4194,
    alt: 10 + i * 0.5,
    accuracy: 6,
    ts: startTs + i * 15_000,
  }));
}

test("filterGpsTrack drops bad accuracy, impossible jumps, and stationary drift while preserving gaps", () => {
  const base = makeLineTrack(5, 45);
  const noisy: GpsTrackPoint[] = [
    base[0],
    { ...base[0], ts: base[0].ts + 2000, lat: base[0].lat + 0.000002 }, // stationary drift (< 2.5m)
    { ...base[1], accuracy: 90 }, // poor accuracy (> 45m)
    { lat: 38.5, lng: -122.0, accuracy: 5, ts: base[1].ts + 1000 }, // impossible jump speed
    base[1],
    { ...base[2], ts: base[1].ts + 120_000 }, // genuine 2-minute tunnel gap
  ];

  const res = filterGpsTrack(noisy, "run");
  assert.equal(res.rejectedAccuracy, 1);
  assert.equal(res.rejectedOutliers, 1);
  assert.equal(res.suppressedDrift, 1);
  assert.equal(res.gapCount, 1);
  assert.equal(res.points.length, 3);
});

test("redactRouteForSharing strips sensitive start and end points within privacy radius", () => {
  const track = makeLineTrack(20, 50); // ~950m total
  const redacted = redactRouteForSharing(track, 200);

  assert.ok(redacted.trimmedStartCount >= 4);
  assert.ok(redacted.trimmedEndCount >= 4);
  assert.ok(redacted.points.length > 0 && redacted.points.length < track.length);
  assert.notDeepEqual(redacted.points[0], track[0]);
  assert.notDeepEqual(redacted.points[redacted.points.length - 1], track[track.length - 1]);
});

test("serializeGpx and parseGpxXml round-trip cleanly and reject unsafe XML", () => {
  const track = makeLineTrack(12, 60);
  const exported = serializeGpx({ name: "Morning Loop", activityType: "run", points: track, privacyTrimMeters: 150 });
  assert.ok(exported.trimmedCount > 0);

  const parsed = parseGpxXml(exported.xml);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.name, "Morning Loop");
    assert.equal(parsed.points.length, exported.pointCount);
  }

  const unsafe = parseGpxXml(`<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><gpx></gpx>`);
  assert.equal(unsafe.ok, false);
});
