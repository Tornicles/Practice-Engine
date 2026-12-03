import assert from "node:assert/strict";
import test from "node:test";
import {
  createLiveShareSession,
  evaluateLiveShareStatus,
  exportActivitiesToCsv,
  exportRedactedActivityJson,
  inspectFitBinary,
  parseGpxDocument,
  parseTcxXml,
  revokeLiveShareSession,
  serializeTcx,
  stripPrivacyZonesFromTrack,
} from "./activity-portability";
import type { GpsTrackPoint, RunSession } from "./types";

function makeSampleRoute(): GpsTrackPoint[] {
  const baseTs = Date.UTC(2026, 6, 1, 7, 0, 0);
  const pts: GpsTrackPoint[] = [];
  // 20 points spaced ~100m apart heading north from 37.7700 -> 37.7871 (~1.9km)
  for (let i = 0; i < 20; i++) {
    pts.push({
      lat: 37.77 + i * 0.0009,
      lng: -122.45,
      alt: 20 + i * 2,
      ts: baseTs + i * 30_000,
    });
  }
  return pts;
}

test("multi-zone location privacy physically strips coordinates inside privacy zones and start/end trim", () => {
  const pts = makeSampleRoute();
  const homeZone = { id: "pz-home", label: "Home", lat: 37.77, lng: -122.45, radiusM: 250 };
  const result = stripPrivacyZonesFromTrack(pts, {
    privacyZones: [homeZone],
    startEndTrimMeters: 200,
  });

  assert.ok(result.removedByZonesCount >= 3, `Expected >=3 points removed near Home, got ${result.removedByZonesCount}`);
  assert.ok(result.removedByStartEndTrimCount >= 4, `Expected start/end trim removal`);
  assert.ok(result.points.length > 0 && result.points.length < pts.length);

  // Verify the actual home coordinate (37.7700) does NOT exist in redacted JSON or TCX export
  const session: RunSession = {
    id: "rs-priv",
    date: "2026-07-01T07:00:00Z",
    distanceKm: 1.9,
    durationMin: 10,
    route: pts,
  };
  const jsonText = exportRedactedActivityJson(session, [homeZone], 200);
  assert.equal(jsonText.includes("37.77,"), false);
  assert.match(jsonText, /"applied": true/);

  const tcx = serializeTcx({ session, points: result.points });
  assert.equal(tcx.includes("37.770000"), false);
});

test("GPX parser distinguishes planned routes (<rte> or untimestamped <trk>) from completed activities", () => {
  const plannedRte = `<?xml version="1.0"?>
  <gpx version="1.1"><rte><name>Park Loop Plan</name>
    <rtept lat="37.770" lon="-122.450"><ele>15</ele></rtept>
    <rtept lat="37.775" lon="-122.450"><ele>25</ele></rtept>
  </rte></gpx>`;
  const p1 = parseGpxDocument(plannedRte);
  assert.ok(p1);
  assert.equal(p1.kind, "planned_route");
  assert.equal(p1.name, "Park Loop Plan");
  assert.equal(p1.points.length, 2);

  const untimestampedTrk = `<?xml version="1.0"?>
  <gpx version="1.1"><trk><name>Trail Plan</name><trkseg>
    <trkpt lat="37.770" lon="-122.450"></trkpt>
    <trkpt lat="37.775" lon="-122.450"></trkpt>
  </trkseg></trk></gpx>`;
  const p2 = parseGpxDocument(untimestampedTrk);
  assert.ok(p2);
  assert.equal(p2.kind, "planned_route");

  const completedTrk = `<?xml version="1.0"?>
  <gpx version="1.1"><trk><name>Morning 5K</name><trkseg>
    <trkpt lat="37.770" lon="-122.450"><ele>10</ele><time>2026-07-01T07:00:00Z</time></trkpt>
    <trkpt lat="37.780" lon="-122.450"><ele>20</ele><time>2026-07-01T07:06:00Z</time></trkpt>
  </trkseg></trk></gpx>`;
  const p3 = parseGpxDocument(completedTrk);
  assert.ok(p3);
  assert.equal(p3.kind, "completed_activity");
  assert.equal(p3.durationMin, 6);
  assert.ok(p3.distanceKm > 1.0 && p3.distanceKm < 1.2);

  assert.equal(parseGpxDocument("<notgpx/>"), null);
});

test("TCX serializer & parser round-trip coordinates, sport, elevation, and heart rate", () => {
  const pts = makeSampleRoute().slice(0, 6);
  const session: RunSession = {
    id: "rs-tcx",
    date: "2026-07-01T07:00:00Z",
    activityType: "cycle",
    distanceKm: 0.5,
    durationMin: 2.5,
    calories: 65,
    route: pts,
  };
  const xml = serializeTcx({ session, points: pts }).replace(
    "</Trackpoint>",
    "<HeartRateBpm><Value>152</Value></HeartRateBpm></Trackpoint>",
  );

  const parsed = parseTcxXml(xml);
  assert.ok(parsed);
  assert.equal(parsed.sport, "Biking");
  assert.equal(parsed.sportType, "road_cycling");
  assert.equal(parsed.points.length, 6);
  assert.equal(parsed.avgHeartRateBpm, 152);
  assert.ok(parsed.distanceKm > 0.45 && parsed.distanceKm < 0.55);

  assert.equal(parseTcxXml("<invalid/>"), null);
});

test("FIT binary validator verifies valid 14-byte .FIT headers and rejects corrupt or truncated buffers", () => {
  // Valid 14-byte FIT header + 4-byte data body
  const valid = new Uint8Array(18);
  const v = new DataView(valid.buffer);
  v.setUint8(0, 14); // header size
  v.setUint8(1, 0x20); // protocol 2.0
  v.setUint16(2, 2140, true); // profile 21.40
  v.setUint32(4, 4, true); // data size 4 bytes
  valid[8] = ".".charCodeAt(0);
  valid[9] = "F".charCodeAt(0);
  valid[10] = "I".charCodeAt(0);
  valid[11] = "T".charCodeAt(0);

  const okReport = inspectFitBinary(valid);
  assert.equal(okReport.validFitHeader, true);
  assert.equal(okReport.signature, ".FIT");
  assert.equal(okReport.protocolVersion, "2.0");

  // Bad magic
  const badMagic = new Uint8Array(valid);
  badMagic[8] = 88;
  assert.equal(inspectFitBinary(badMagic).validFitHeader, false);

  // Truncated
  assert.equal(inspectFitBinary(new Uint8Array([14, 0x20, 0, 0])).validFitHeader, false);
});

test("CSV activity export neutralizes formula injection", () => {
  const csv = exportActivitiesToCsv([
    {
      id: "r-inj",
      date: "2026-07-01",
      distanceKm: 5,
      durationMin: 25,
      notes: "=CMD|' /C calc'!A0",
    },
  ]);
  const lines = csv.split("\n");
  assert.equal(lines.length, 2);
  assert.equal(lines[1].includes(",=CMD"), false, "Formula prefix must be neutralized");
  assert.ok(lines[1].includes("'=CMD"));
});

test("live safety tracking supports active, connection_lost, check_in_overdue, manual_sos, revoked, and expired states", () => {
  const now = 1_700_000_000_000;
  const share = createLiveShareSession({
    id: "ls-1",
    activitySessionId: "act-1",
    trustedContactIds: ["tc-1"],
    durationMinutes: 60,
    checkInIntervalMin: 15,
    nowMs: now,
  });

  assert.equal(evaluateLiveShareStatus(share, now + 60_000).state, "active");
  assert.equal(evaluateLiveShareStatus(share, now + 200_000).state, "connection_lost");

  const overdue = evaluateLiveShareStatus(
    { ...share, lastHeartbeatAtMs: now + 20 * 60_000 },
    now + 20 * 60_000,
  );
  assert.equal(overdue.state, "check_in_overdue");

  const sos = evaluateLiveShareStatus(
    { ...share, manualEmergencyTriggered: true },
    now + 60_000,
  );
  assert.equal(sos.state, "manual_sos_alert");
  assert.match(sos.note, /does NOT contact 911/i);

  const expired = evaluateLiveShareStatus(share, now + 61 * 60_000);
  assert.equal(expired.state, "expired");
  assert.equal(expired.active, false);

  const revoked = revokeLiveShareSession(share, now + 120_000);
  const revStatus = evaluateLiveShareStatus(revoked, now + 130_000);
  assert.equal(revStatus.state, "revoked");
  assert.equal(revStatus.active, false);
});
