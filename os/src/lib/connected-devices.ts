// StrideForge — Prompt 02 Connected Fitness Devices, BLE GATT Parsers,
// Health Connect Reconciliation, Wear OS Coordination & External Ecosystem Registry.
// Strictly honest: never fabricates sensor readings or fake OAuth/native connections.

import type { RunSession } from "./types";

// ---------------------------------------------------------------------------
// 1. Standard Bluetooth SIG GATT Binary Parsers (Section 40)
// ---------------------------------------------------------------------------

export const BLE_STANDARD_SERVICES = {
  HEART_RATE: 0x180d,
  CYCLING_SPEED_CADENCE: 0x1816,
  CYCLING_POWER: 0x1818,
  RUNNING_SPEED_CADENCE: 0x1814,
  FITNESS_MACHINE: 0x1826,
  BATTERY: 0x180f,
} as const;

export const BLE_STANDARD_CHARACTERISTICS = {
  HEART_RATE_MEASUREMENT: 0x2a37,
  CSC_MEASUREMENT: 0x2a5b,
  CYCLING_POWER_MEASUREMENT: 0x2a63,
  RSC_MEASUREMENT: 0x2a53,
  FTMS_TREADMILL_DATA: 0x2acd,
  FTMS_INDOOR_BIKE_DATA: 0x2ad2,
  BATTERY_LEVEL: 0x2a19,
} as const;

export interface ParsedBleHeartRate {
  heartRateBpm: number;
  sensorContactSupported: boolean;
  sensorContactDetected: boolean;
  energyExpendedKj?: number;
  rrIntervalsMs: number[];
}

/** Parses Bluetooth SIG Heart Rate Measurement characteristic (0x2A37). */
export function parseBleHeartRateMeasurement(bytes: Uint8Array): ParsedBleHeartRate | null {
  if (bytes.byteLength < 2) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = view.getUint8(0);
  const is16Bit = (flags & 0x01) !== 0;
  const sensorContactDetected = (flags & 0x02) !== 0;
  const sensorContactSupported = (flags & 0x04) !== 0;
  const hasEnergyExpended = (flags & 0x08) !== 0;
  const hasRrIntervals = (flags & 0x10) !== 0;

  let offset = 1;
  if (is16Bit && bytes.byteLength < 3) return null;
  const heartRateBpm = is16Bit ? view.getUint16(offset, true) : view.getUint8(offset);
  offset += is16Bit ? 2 : 1;

  let energyExpendedKj: number | undefined;
  if (hasEnergyExpended && offset + 2 <= bytes.byteLength) {
    energyExpendedKj = view.getUint16(offset, true);
    offset += 2;
  }

  const rrIntervalsMs: number[] = [];
  if (hasRrIntervals) {
    while (offset + 2 <= bytes.byteLength) {
      const rawRr = view.getUint16(offset, true);
      // Resolution is 1/1024 second
      rrIntervalsMs.push(Math.round((rawRr / 1024) * 1000 * 10) / 10);
      offset += 2;
    }
  }

  return {
    heartRateBpm,
    sensorContactSupported,
    sensorContactDetected,
    energyExpendedKj,
    rrIntervalsMs,
  };
}

export interface ParsedBleCscRaw {
  hasWheelData: boolean;
  hasCrankData: boolean;
  cumulativeWheelRevs?: number;
  lastWheelEventTime1024?: number;
  cumulativeCrankRevs?: number;
  lastCrankEventTime1024?: number;
}

/** Parses Bluetooth SIG Cycling Speed & Cadence Measurement (0x2A5B). */
export function parseBleCscMeasurement(bytes: Uint8Array): ParsedBleCscRaw | null {
  if (bytes.byteLength < 1) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = view.getUint8(0);
  const hasWheelData = (flags & 0x01) !== 0;
  const hasCrankData = (flags & 0x02) !== 0;
  let offset = 1;

  let cumulativeWheelRevs: number | undefined;
  let lastWheelEventTime1024: number | undefined;
  if (hasWheelData) {
    if (offset + 6 > bytes.byteLength) return null;
    cumulativeWheelRevs = view.getUint32(offset, true);
    lastWheelEventTime1024 = view.getUint16(offset + 4, true);
    offset += 6;
  }

  let cumulativeCrankRevs: number | undefined;
  let lastCrankEventTime1024: number | undefined;
  if (hasCrankData) {
    if (offset + 4 > bytes.byteLength) return null;
    cumulativeCrankRevs = view.getUint16(offset, true);
    lastCrankEventTime1024 = view.getUint16(offset + 2, true);
  }

  return {
    hasWheelData,
    hasCrankData,
    cumulativeWheelRevs,
    lastWheelEventTime1024,
    cumulativeCrankRevs,
    lastCrankEventTime1024,
  };
}

/** Computes speed (m/s) and cadence (RPM) from two CSC packets with 16-bit/32-bit rollover handling. */
export function computeBleCscDelta(
  prev: ParsedBleCscRaw,
  curr: ParsedBleCscRaw,
  wheelCircumferenceMm = 2105, // 700x25c default
): { speedMs: number | null; cadenceRpm: number | null } {
  let speedMs: number | null = null;
  let cadenceRpm: number | null = null;

  if (
    prev.hasWheelData &&
    curr.hasWheelData &&
    prev.cumulativeWheelRevs !== undefined &&
    curr.cumulativeWheelRevs !== undefined &&
    prev.lastWheelEventTime1024 !== undefined &&
    curr.lastWheelEventTime1024 !== undefined
  ) {
    const revDelta = (curr.cumulativeWheelRevs - prev.cumulativeWheelRevs + 0x100000000) % 0x100000000;
    const timeDelta1024 = (curr.lastWheelEventTime1024 - prev.lastWheelEventTime1024 + 0x10000) % 0x10000;
    if (timeDelta1024 > 0 && revDelta < 1000) {
      const dtSec = timeDelta1024 / 1024;
      const distM = (revDelta * wheelCircumferenceMm) / 1000;
      speedMs = Math.round((distM / dtSec) * 100) / 100;
    }
  }

  if (
    prev.hasCrankData &&
    curr.hasCrankData &&
    prev.cumulativeCrankRevs !== undefined &&
    curr.cumulativeCrankRevs !== undefined &&
    prev.lastCrankEventTime1024 !== undefined &&
    curr.lastCrankEventTime1024 !== undefined
  ) {
    const revDelta = (curr.cumulativeCrankRevs - prev.cumulativeCrankRevs + 0x10000) % 0x10000;
    const timeDelta1024 = (curr.lastCrankEventTime1024 - prev.lastCrankEventTime1024 + 0x10000) % 0x10000;
    if (timeDelta1024 > 0 && revDelta < 200) {
      const dtMin = timeDelta1024 / 1024 / 60;
      cadenceRpm = Math.round(revDelta / dtMin);
    }
  }

  return { speedMs, cadenceRpm };
}

export interface ParsedBleCyclingPower {
  instantPowerWatts: number;
  pedalBalancePct?: number;
}

/** Parses Bluetooth SIG Cycling Power Measurement (0x2A63). */
export function parseBleCyclingPowerMeasurement(bytes: Uint8Array): ParsedBleCyclingPower | null {
  if (bytes.byteLength < 4) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = view.getUint16(0, true);
  const instantPowerWatts = view.getInt16(2, true);
  let pedalBalancePct: number | undefined;
  if ((flags & 0x0001) !== 0 && bytes.byteLength >= 5) {
    pedalBalancePct = view.getUint8(4) / 2;
  }
  return { instantPowerWatts: Math.max(0, instantPowerWatts), pedalBalancePct };
}

export interface ParsedBleRsc {
  speedMs: number;
  cadenceSpm: number;
  isRunning: boolean;
  strideLengthM?: number;
}

/** Parses Bluetooth SIG Running Speed & Cadence Measurement (0x2A53). */
export function parseBleRscMeasurement(bytes: Uint8Array): ParsedBleRsc | null {
  if (bytes.byteLength < 4) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = view.getUint8(0);
  const hasStride = (flags & 0x01) !== 0;
  const isRunning = (flags & 0x04) !== 0;
  const speedMs = Math.round((view.getUint16(1, true) / 256) * 100) / 100;
  const cadenceSpm = view.getUint8(3);
  let strideLengthM: number | undefined;
  if (hasStride && bytes.byteLength >= 6) {
    strideLengthM = Math.round((view.getUint16(4, true) / 100) * 100) / 100;
  }
  return { speedMs, cadenceSpm, isRunning, strideLengthM };
}

export interface ParsedFtmsIndoorBike {
  speedKmh?: number;
  cadenceRpm?: number;
  instantPowerWatts?: number;
}

/** Parses Bluetooth SIG FTMS Indoor Bike Data (0x2AD2). */
export function parseBleFtmsIndoorBike(bytes: Uint8Array): ParsedFtmsIndoorBike | null {
  if (bytes.byteLength < 2) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = view.getUint16(0, true);
  let offset = 2;
  const out: ParsedFtmsIndoorBike = {};

  // Bit 0 = More Data (0 means Instantaneous Speed IS present!)
  if ((flags & 0x0001) === 0 && offset + 2 <= bytes.byteLength) {
    out.speedKmh = Math.round((view.getUint16(offset, true) / 100) * 10) / 10;
    offset += 2;
  }
  if ((flags & 0x0002) !== 0) offset += 2; // Avg Speed
  if ((flags & 0x0004) !== 0 && offset + 2 <= bytes.byteLength) {
    out.cadenceRpm = Math.round(view.getUint16(offset, true) * 0.5);
    offset += 2;
  }
  if ((flags & 0x0008) !== 0) offset += 2; // Avg Cadence
  if ((flags & 0x0010) !== 0) offset += 3; // Total Distance (uint24)
  if ((flags & 0x0020) !== 0) offset += 2; // Resistance Level
  if ((flags & 0x0040) !== 0 && offset + 2 <= bytes.byteLength) {
    out.instantPowerWatts = view.getInt16(offset, true);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Sensor Device State & Priority Manager
// ---------------------------------------------------------------------------

export type BleSensorKind =
  | "heart_rate"
  | "cycling_speed_cadence"
  | "cycling_power"
  | "running_footpod"
  | "ftms_equipment";

export interface ConnectedBleDeviceRecord {
  id: string;
  name: string;
  kind: BleSensorKind;
  status: "connected" | "disconnected" | "reconnecting";
  batteryPct: number | null;
  lastSeenAt: string;
  lastReadingLabel: string;
}

// ---------------------------------------------------------------------------
// 3. Health Connect Permission Center & Anti-Duplicate / Anti-Loop Engine (Section 38)
// ---------------------------------------------------------------------------

export type HealthConnectDataType =
  | "exercise_sessions"
  | "exercise_routes"
  | "distance"
  | "steps"
  | "heart_rate"
  | "calories"
  | "elevation"
  | "sleep"
  | "weight";

export interface HealthConnectPermissionEntry {
  dataType: HealthConnectDataType;
  label: string;
  readGranted: boolean;
  writeGranted: boolean;
}

export const DEFAULT_HEALTH_CONNECT_PERMISSIONS: HealthConnectPermissionEntry[] = [
  { dataType: "exercise_sessions", label: "Exercise Sessions", readGranted: false, writeGranted: false },
  { dataType: "exercise_routes", label: "GPS Exercise Routes", readGranted: false, writeGranted: false },
  { dataType: "distance", label: "Distance", readGranted: false, writeGranted: false },
  { dataType: "steps", label: "Steps", readGranted: false, writeGranted: false },
  { dataType: "heart_rate", label: "Heart Rate", readGranted: false, writeGranted: false },
  { dataType: "calories", label: "Active Calories", readGranted: false, writeGranted: false },
  { dataType: "elevation", label: "Elevation Gained", readGranted: false, writeGranted: false },
  { dataType: "sleep", label: "Sleep Sessions", readGranted: false, writeGranted: false },
  { dataType: "weight", label: "Body Weight", readGranted: false, writeGranted: false },
];

export interface ExternalActivityImportCandidate {
  externalId: string;
  provider: "health_connect" | "wear_os" | "strava" | "gpx_file" | "tcx_file";
  originAppPackage?: string;
  startedAtIso: string;
  durationMin: number;
  distanceKm: number;
}

/**
 * Prevents duplicate activities and write→read feedback loops when syncing
 * with Health Connect, Wear OS, or Strava.
 */
export function checkDuplicateExternalActivity(
  existing: RunSession[],
  candidate: ExternalActivityImportCandidate,
  appPackageId = "com.strideforge.android",
): { isDuplicate: boolean; reason?: string; matchedSessionId?: string } {
  // 1. Prevent write→read feedback loop from our own app
  if (candidate.originAppPackage === appPackageId) {
    return {
      isDuplicate: true,
      reason: `Feedback-loop prevented: record originated from ${appPackageId}.`,
    };
  }

  // 2. Exact external ID match
  const byExternal = existing.find((s) => s.externalRefId && s.externalRefId === candidate.externalId);
  if (byExternal) {
    return {
      isDuplicate: true,
      reason: `Exact external ID match (${candidate.externalId}).`,
      matchedSessionId: byExternal.id,
    };
  }

  // 3. Temporal & distance fuzzy reconciliation (within ±3 minutes start and ±8% distance)
  const candMs = Date.parse(candidate.startedAtIso);
  if (!Number.isNaN(candMs)) {
    for (const s of existing) {
      const sMs = Date.parse(s.date);
      if (Number.isNaN(sMs)) continue;
      const timeDiffMin = Math.abs(candMs - sMs) / 60_000;
      const distTol = Math.max(0.15, candidate.distanceKm * 0.08);
      if (timeDiffMin <= 3 && Math.abs(s.distanceKm - candidate.distanceKm) <= distTol) {
        return {
          isDuplicate: true,
          reason: `Matched existing session within ${timeDiffMin.toFixed(1)} min and ${Math.abs(s.distanceKm - candidate.distanceKm).toFixed(2)} km.`,
          matchedSessionId: s.id,
        };
      }
    }
  }

  return { isDuplicate: false };
}

// ---------------------------------------------------------------------------
// 4. Wear OS Companion & Coordinated Session Model (Section 39)
// ---------------------------------------------------------------------------

export interface WearOsSessionCoordination {
  mode: "standalone_phone" | "standalone_watch" | "coordinated_phone_watch";
  gpsOwner: "phone" | "watch";
  hrOwner: "watch" | "ble_strap" | "none";
  status: "requires_native_wear_os";
  dedupPolicy: string;
}

export function resolveWearOsCoordination(hasWatchPaired: boolean, phonePresent: boolean): WearOsSessionCoordination {
  if (!hasWatchPaired) {
    return {
      mode: "standalone_phone",
      gpsOwner: "phone",
      hrOwner: "ble_strap",
      status: "requires_native_wear_os",
      dedupPolicy: "Single device recording; no watch merge needed.",
    };
  }
  if (phonePresent) {
    return {
      mode: "coordinated_phone_watch",
      gpsOwner: "phone",
      hrOwner: "watch",
      status: "requires_native_wear_os",
      dedupPolicy: "Shared sessionId prevents dual-recording; phone owns GPS/UI while watch streams HR and mirror controls.",
    };
  }
  return {
    mode: "standalone_watch",
    gpsOwner: "watch",
    hrOwner: "watch",
    status: "requires_native_wear_os",
    dedupPolicy: "Watch buffers GPS + HR locally and reconciles via externalRefId on reconnect without duplicates.",
  };
}

// ---------------------------------------------------------------------------
// 5. External Fitness Platform & Wearable Adapter Registry (Sections 41–42)
// ---------------------------------------------------------------------------

export type IntegrationHonestStatus =
  | "live_web_api"
  | "requires_native_android"
  | "requires_native_wear_os"
  | "requires_native_ios"
  | "requires_credentials"
  | "requires_partner_approval";

export interface ExternalProviderAdapter {
  id: string;
  name: string;
  category: "maps" | "ble" | "os_health" | "wearable" | "sports_platform";
  status: IntegrationHonestStatus;
  statusLabel: string;
  supportedCapabilities: string[];
  honestyDetail: string;
  oauthRequired: boolean;
  dedupKeyField: string;
}

export const EXTERNAL_PROVIDER_REGISTRY: ExternalProviderAdapter[] = [
  {
    id: "google_maps_platform",
    name: "Google Maps Platform (Maps JS, Places New, Routes)",
    category: "maps",
    status: "live_web_api",
    statusLabel: "Live (Configured)",
    supportedCapabilities: ["Interactive Maps", "Places Discovery (New)", "Route Computation"],
    honestyDetail: "Active in your selected Cloud project via @vis.gl/react-google-maps with modern non-legacy APIs.",
    oauthRequired: false,
    dedupKeyField: "placeId",
  },
  {
    id: "web_bluetooth_ble",
    name: "Bluetooth LE Fitness Sensors (GATT)",
    category: "ble",
    status: "live_web_api",
    statusLabel: "Live (Browser-Dependent)",
    supportedCapabilities: ["HR 0x180D", "CSC 0x1816", "Power 0x1818", "RSC 0x1814", "FTMS 0x1826"],
    honestyDetail: "Uses real Web Bluetooth GATT binary parsers in Chromium browsers; never fabricates heart rate or watts.",
    oauthRequired: false,
    dedupKeyField: "deviceId",
  },
  {
    id: "health_connect",
    name: "Android Health Connect",
    category: "os_health",
    status: "requires_native_android",
    statusLabel: "Requires Native Android Build",
    supportedCapabilities: ["Read/Write Workouts", "GPS Routes", "HR", "Steps", "Sleep", "Weight"],
    honestyDetail: "Permission center, provenance, and dedup engine are implemented; live OS sync requires native Android Health Connect SDK & Play approval.",
    oauthRequired: false,
    dedupKeyField: "healthConnectRecordId",
  },
  {
    id: "wear_os",
    name: "Wear OS Companion (Health Services)",
    category: "wearable",
    status: "requires_native_wear_os",
    statusLabel: "Requires Native Wear OS Module",
    supportedCapabilities: ["Coordinated Phone+Watch", "Standalone Watch GPS", "Watch HR Stream"],
    honestyDetail: "Coordinated session ownership and sync deduplication contracts are ready; native Wear OS APK requires Android Studio + watch hardware.",
    oauthRequired: false,
    dedupKeyField: "wearSessionId",
  },
  {
    id: "strava",
    name: "Strava Activity & Route Sync",
    category: "sports_platform",
    status: "requires_credentials",
    statusLabel: "Requires Strava OAuth Credentials",
    supportedCapabilities: ["OAuth 2.0", "Activity Upload", "Import & Deduplication", "Disconnect/Revoke"],
    honestyDetail: "StrideForge tracks GPS, segments, PRs, and heatmaps independently without Strava. OAuth sync remains gated until Strava API Client ID/Secret are provisioned.",
    oauthRequired: true,
    dedupKeyField: "stravaActivityId",
  },
  {
    id: "garmin_connect",
    name: "Garmin Connect",
    category: "wearable",
    status: "requires_partner_approval",
    statusLabel: "Requires Partner Approval",
    supportedCapabilities: ["Activity Sync", "FIT Import Fallback Available Now"],
    honestyDetail: "Garmin Health API requires commercial developer approval. You can import exported Garmin GPX/TCX/FIT files locally today.",
    oauthRequired: true,
    dedupKeyField: "garminActivityId",
  },
  {
    id: "fitbit",
    name: "Fitbit Web API",
    category: "wearable",
    status: "requires_credentials",
    statusLabel: "Requires OAuth Credentials",
    supportedCapabilities: ["Workouts", "HR", "Steps", "Sleep"],
    honestyDetail: "Adapter contract ready; requires registered Fitbit OAuth 2.0 client credentials.",
    oauthRequired: true,
    dedupKeyField: "fitbitLogId",
  },
  {
    id: "polar_flow",
    name: "Polar AccessLink",
    category: "wearable",
    status: "requires_credentials",
    statusLabel: "Requires OAuth Credentials",
    supportedCapabilities: ["Exercises", "TCX/GPX Export Compatible Now", "BLE HR Live Now"],
    honestyDetail: "Polar H10/Verity Sense BLE HR straps connect live via Bluetooth LE today; cloud AccessLink sync requires API credentials.",
    oauthRequired: true,
    dedupKeyField: "polarExerciseId",
  },
  {
    id: "wahoo",
    name: "Wahoo Cloud & BLE Sensors",
    category: "wearable",
    status: "requires_credentials",
    statusLabel: "BLE Live / Cloud Needs OAuth",
    supportedCapabilities: ["TICKR/KICKR BLE Live", "Cloud Sync Contract"],
    honestyDetail: "Wahoo BLE HR, speed/cadence, and FTMS trainers work via BLE GATT; Wahoo Cloud OAuth requires developer credentials.",
    oauthRequired: true,
    dedupKeyField: "wahooWorkoutId",
  },
  {
    id: "coros_suunto",
    name: "COROS & Suunto",
    category: "wearable",
    status: "requires_partner_approval",
    statusLabel: "Requires Partner Approval",
    supportedCapabilities: ["GPX/TCX/FIT Local Import Available Now"],
    honestyDetail: "Cloud APIs require partner approval; local GPX/TCX/FIT file imports work offline today.",
    oauthRequired: true,
    dedupKeyField: "partnerActivityId",
  },
  {
    id: "whoop_oura",
    name: "WHOOP & Oura Recovery",
    category: "wearable",
    status: "requires_credentials",
    statusLabel: "Requires OAuth Credentials",
    supportedCapabilities: ["Recovery & Sleep Readiness Contract (Prompt 05)"],
    honestyDetail: "Requires OAuth client credentials; recovery scores are never fabricated.",
    oauthRequired: true,
    dedupKeyField: "recoveryRecordId",
  },
  {
    id: "samsung_health",
    name: "Samsung Health",
    category: "os_health",
    status: "requires_native_android",
    statusLabel: "Via Health Connect on Android",
    supportedCapabilities: ["Health Connect Bridge"],
    honestyDetail: "Integrates through Android Health Connect on native Android devices.",
    oauthRequired: false,
    dedupKeyField: "healthConnectRecordId",
  },
  {
    id: "apple_healthkit",
    name: "Apple HealthKit & watchOS",
    category: "os_health",
    status: "requires_native_ios",
    statusLabel: "Requires Native iOS Build",
    supportedCapabilities: ["HKWorkoutSession", "Apple Watch Companion"],
    honestyDetail: "Requires native iOS/Xcode build with Apple Developer HealthKit entitlements.",
    oauthRequired: false,
    dedupKeyField: "hkUuid",
  },
];
