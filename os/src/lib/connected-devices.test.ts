import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_HEALTH_CONNECT_PERMISSIONS,
  EXTERNAL_PROVIDER_REGISTRY,
  checkDuplicateExternalActivity,
  computeBleCscDelta,
  parseBleCscMeasurement,
  parseBleCyclingPowerMeasurement,
  parseBleFtmsIndoorBike,
  parseBleHeartRateMeasurement,
  parseBleRscMeasurement,
  resolveWearOsCoordination,
} from "./connected-devices";
import type { RunSession } from "./types";

test("BLE Heart Rate Measurement (0x2A37) parses 8-bit, 16-bit, contact, energy, and RR intervals", () => {
  // Flags: 0x1E = 8-bit HR (0), contact detected (0x02), contact supported (0x04), energy (0x08), RR (0x10)
  const packet8 = new Uint8Array([
    0x1e,
    148, // 148 bpm
    0x64,
    0x00, // 100 kJ
    0x00,
    0x04, // 1024 / 1024 = 1000.0 ms RR interval
  ]);
  const hr8 = parseBleHeartRateMeasurement(packet8);
  assert.ok(hr8);
  assert.equal(hr8.heartRateBpm, 148);
  assert.equal(hr8.sensorContactSupported, true);
  assert.equal(hr8.sensorContactDetected, true);
  assert.equal(hr8.energyExpendedKj, 100);
  assert.deepEqual(hr8.rrIntervalsMs, [1000]);

  // Flags: 0x01 = 16-bit HR (260 bpm)
  const packet16 = new Uint8Array([0x01, 0x04, 0x01]);
  const hr16 = parseBleHeartRateMeasurement(packet16);
  assert.equal(hr16?.heartRateBpm, 260);

  // Truncated packet returns null
  assert.equal(parseBleHeartRateMeasurement(new Uint8Array([0x01, 0x04])), null);
});

test("BLE Cycling Speed & Cadence (0x2A5B) computes speed & cadence across 16-bit timer rollover", () => {
  const mkCsc = (wheelRevs: number, wheelTime: number, crankRevs: number, crankTime: number) => {
    const buf = new ArrayBuffer(11);
    const v = new DataView(buf);
    v.setUint8(0, 0x03); // wheel + crank present
    v.setUint32(1, wheelRevs, true);
    v.setUint16(5, wheelTime, true);
    v.setUint16(7, crankRevs, true);
    v.setUint16(9, crankTime, true);
    return new Uint8Array(buf);
  };

  // Timer wraps around 65536: 65024 -> 512 is +1024 ticks = exactly 1.0 second!
  const p1 = parseBleCscMeasurement(mkCsc(100, 65024, 50, 65024));
  const p2 = parseBleCscMeasurement(mkCsc(104, 512, 52, 512));
  assert.ok(p1 && p2);

  const delta = computeBleCscDelta(p1, p2, 2100); // 4 revs * 2.1m / 1s = 8.4 m/s; 2 crank revs / 1s = 120 rpm
  assert.equal(delta.speedMs, 8.4);
  assert.equal(delta.cadenceRpm, 120);
});

test("BLE Cycling Power (0x2A63), RSC (0x2A53), and FTMS Indoor Bike (0x2AD2) binary parsers work accurately", () => {
  // Cycling Power: flags 0x0001 (pedal balance present), 245W, 50% (100/2)
  const pwrBuf = new ArrayBuffer(5);
  const pv = new DataView(pwrBuf);
  pv.setUint16(0, 0x0001, true);
  pv.setInt16(2, 245, true);
  pv.setUint8(4, 100);
  const pwr = parseBleCyclingPowerMeasurement(new Uint8Array(pwrBuf));
  assert.equal(pwr?.instantPowerWatts, 245);
  assert.equal(pwr?.pedalBalancePct, 50);

  // RSC: flags 0x05 (stride present + running), speed 3.5 m/s (896 / 256), cadence 176 spm, stride 1.25m (125 / 100)
  const rscBuf = new ArrayBuffer(6);
  const rv = new DataView(rscBuf);
  rv.setUint8(0, 0x05);
  rv.setUint16(1, 896, true);
  rv.setUint8(3, 176);
  rv.setUint16(4, 125, true);
  const rsc = parseBleRscMeasurement(new Uint8Array(rscBuf));
  assert.equal(rsc?.speedMs, 3.5);
  assert.equal(rsc?.cadenceSpm, 176);
  assert.equal(rsc?.isRunning, true);
  assert.equal(rsc?.strideLengthM, 1.25);

  // FTMS Indoor Bike: flags 0x0044 (bit 0 = 0 => speed present; bit 2 = cadence; bit 6 = power)
  const ftmsBuf = new ArrayBuffer(8);
  const fv = new DataView(ftmsBuf);
  fv.setUint16(0, 0x0044, true);
  fv.setUint16(2, 3250, true); // 32.5 km/h
  fv.setUint16(4, 180, true); // 90 rpm (0.5 res)
  fv.setInt16(6, 210, true); // 210 W
  const ftms = parseBleFtmsIndoorBike(new Uint8Array(ftmsBuf));
  assert.equal(ftms?.speedKmh, 32.5);
  assert.equal(ftms?.cadenceRpm, 90);
  assert.equal(ftms?.instantPowerWatts, 210);
});

test("Health Connect deduplication prevents feedback loops, exact duplicates, and fuzzy duplicates", () => {
  assert.equal(DEFAULT_HEALTH_CONNECT_PERMISSIONS.length, 9);
  assert.ok(DEFAULT_HEALTH_CONNECT_PERMISSIONS.every((p) => !p.readGranted && !p.writeGranted));

  const existing: RunSession[] = [
    {
      id: "r-existing",
      date: "2026-07-01T07:00:00.000Z",
      distanceKm: 5.0,
      durationMin: 25,
      externalRefId: "hc-record-99",
    },
  ];

  // 1. Feedback loop from own Android package blocked
  const ownLoop = checkDuplicateExternalActivity(existing, {
    externalId: "hc-new",
    provider: "health_connect",
    originAppPackage: "com.strideforge.android",
    startedAtIso: "2026-07-02T07:00:00.000Z",
    durationMin: 20,
    distanceKm: 4,
  });
  assert.equal(ownLoop.isDuplicate, true);
  assert.match(ownLoop.reason ?? "", /Feedback-loop/);

  // 2. Exact externalRefId duplicate blocked
  const exactDup = checkDuplicateExternalActivity(existing, {
    externalId: "hc-record-99",
    provider: "health_connect",
    startedAtIso: "2026-07-05T07:00:00.000Z",
    durationMin: 25,
    distanceKm: 5.0,
  });
  assert.equal(exactDup.isDuplicate, true);
  assert.equal(exactDup.matchedSessionId, "r-existing");

  // 3. Fuzzy ±3 min / ±8% distance match blocked
  const fuzzyDup = checkDuplicateExternalActivity(existing, {
    externalId: "strava-1234",
    provider: "strava",
    startedAtIso: "2026-07-01T07:02:00.000Z",
    durationMin: 25,
    distanceKm: 5.1,
  });
  assert.equal(fuzzyDup.isDuplicate, true);

  // 4. Genuine new workout allowed
  const distinct = checkDuplicateExternalActivity(existing, {
    externalId: "strava-5678",
    provider: "strava",
    startedAtIso: "2026-07-02T08:00:00.000Z",
    durationMin: 35,
    distanceKm: 7.2,
  });
  assert.equal(distinct.isDuplicate, false);
});

test("Wear OS coordination and 13-provider external ecosystem registry remain strictly truthful", () => {
  const coord = resolveWearOsCoordination(true, true);
  assert.equal(coord.mode, "coordinated_phone_watch");
  assert.equal(coord.gpsOwner, "phone");
  assert.equal(coord.hrOwner, "watch");
  assert.equal(coord.status, "requires_native_wear_os");

  const soloWatch = resolveWearOsCoordination(true, false);
  assert.equal(soloWatch.mode, "standalone_watch");
  assert.equal(soloWatch.gpsOwner, "watch");

  assert.equal(EXTERNAL_PROVIDER_REGISTRY.length, 13);
  const strava = EXTERNAL_PROVIDER_REGISTRY.find((p) => p.id === "strava");
  const hc = EXTERNAL_PROVIDER_REGISTRY.find((p) => p.id === "health_connect");
  const wear = EXTERNAL_PROVIDER_REGISTRY.find((p) => p.id === "wear_os");
  const garmin = EXTERNAL_PROVIDER_REGISTRY.find((p) => p.id === "garmin_connect");

  assert.equal(strava?.status, "requires_credentials");
  assert.equal(hc?.status, "requires_native_android");
  assert.equal(wear?.status, "requires_native_wear_os");
  assert.equal(garmin?.status, "requires_partner_approval");
});
