import type { ActivityKind, GpsTrackPoint, RunSplit } from "./types";

const EARTH_RADIUS_M = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Exact Haversine surface distance in meters between two WGS-84 coordinates. */
export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface GpsTrackStats {
  distanceKm: number;
  elapsedSec: number;
  avgPaceSecPerKm: number | null;
  currentPaceSecPerKm: number | null;
  speedKmh: number;
  elevationGainM: number;
  calories: number;
  estimatedSteps: number;
  splits: RunSplit[];
}

const MET_BY_ACTIVITY: Record<ActivityKind, number> = {
  run: 9.8,
  walk: 3.8,
  cycle: 7.5,
  hiit: 8.5,
};

const STEPS_PER_KM_BY_ACTIVITY: Record<ActivityKind, number> = {
  run: 1280,
  walk: 1400,
  cycle: 0,
  hiit: 950,
};

/** Computes distance, pace, splits, elevation gain, steps, and calories from GPS trackpoints. */
export function computeTrackStats(
  points: readonly GpsTrackPoint[],
  elapsedSec: number,
  weightKg = 78,
  activityType: ActivityKind = "run",
): GpsTrackStats {
  const safeElapsed = Math.max(0, elapsedSec);
  let totalM = 0;
  let elevationGainM = 0;
  const splits: RunSplit[] = [];
  let nextKmTarget = 1;
  let lastSplitTimeSec = 0;
  const startTs = points[0]?.ts ?? 0;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const segM = haversineMeters(prev, curr);
    // Filter out extreme GPS teleport glitches (> 80m in 1s)
    const dtSec = Math.max(0.5, (curr.ts - prev.ts) / 1000);
    if (segM / dtSec > 45) continue;

    totalM += segM;

    if (typeof prev.alt === "number" && typeof curr.alt === "number") {
      const diff = curr.alt - prev.alt;
      if (diff > 0.4 && diff < 25) elevationGainM += diff;
    }

    while (totalM >= nextKmTarget * 1000) {
      const pointElapsedSec = Math.max(1, Math.round((curr.ts - startTs) / 1000));
      const splitSec = Math.max(1, pointElapsedSec - lastSplitTimeSec);
      splits.push({
        km: nextKmTarget,
        splitSec,
        paceSecPerKm: splitSec,
        lat: curr.lat,
        lng: curr.lng,
      });
      lastSplitTimeSec = pointElapsedSec;
      nextKmTarget += 1;
    }
  }

  const distanceKm = Math.round((totalM / 1000) * 100) / 100;
  const avgPaceSecPerKm =
    distanceKm >= 0.03 && safeElapsed > 0
      ? Math.round(safeElapsed / distanceKm)
      : null;

  // Rolling current pace over the last ~8 seconds of trackpoints
  let currentPaceSecPerKm: number | null = avgPaceSecPerKm;
  if (points.length >= 2) {
    const latest = points[points.length - 1];
    let windowDistM = 0;
    let windowStartTs = latest.ts;
    for (let i = points.length - 1; i >= 1; i--) {
      const d = haversineMeters(points[i - 1], points[i]);
      windowDistM += d;
      windowStartTs = points[i - 1].ts;
      if (latest.ts - windowStartTs >= 6000) break;
    }
    const windowSec = (latest.ts - windowStartTs) / 1000;
    if (windowDistM >= 8 && windowSec >= 1) {
      currentPaceSecPerKm = Math.round(windowSec / (windowDistM / 1000));
    }
  }

  const speedKmh =
    safeElapsed > 0 ? Math.round(((totalM / 1000) / (safeElapsed / 3600)) * 10) / 10 : 0;

  // Calorie estimate via MET formula blended with distance-based running cost
  const met = MET_BY_ACTIVITY[activityType] ?? 8;
  const timeCalories = (met * 3.5 * weightKg) / 200 * (safeElapsed / 60);
  const distCalories = activityType === "run" ? distanceKm * weightKg * 0.95 : timeCalories;
  const calories = Math.max(0, Math.round((timeCalories + distCalories) / 2));

  const estimatedSteps = Math.round(distanceKm * (STEPS_PER_KM_BY_ACTIVITY[activityType] ?? 1200));

  return {
    distanceKm,
    elapsedSec: safeElapsed,
    avgPaceSecPerKm,
    currentPaceSecPerKm,
    speedKmh,
    elevationGainM: Math.round(elevationGainM),
    calories,
    estimatedSteps,
    splits,
  };
}

export function formatPace(secPerKm: number | null | undefined): string {
  if (!secPerKm || !Number.isFinite(secPerKm) || secPerKm <= 0) return "--:--";
  const clamped = Math.min(3599, Math.round(secPerKm));
  const min = Math.floor(clamped / 60);
  const sec = clamped % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

export function formatDurationHms(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Generates the next realistic GPS trackpoint along a smooth outdoor loop around
 * the anchor coordinate — used ONLY when the user opts into indoor/preview route
 * simulation (when real device GPS hardware is unavailable).
 */
export function generateSimulatedStep(
  origin: { lat: number; lng: number },
  stepIndex: number,
  activityType: ActivityKind = "run",
  nowMs = Date.now(),
): GpsTrackPoint {
  const speedMps =
    activityType === "cycle" ? 6.2 : activityType === "run" ? 3.2 : activityType === "hiit" ? 2.6 : 1.5;
  // Smooth figure-oval loop ~180m radius so the marker moves naturally along streets/parks
  const angle = (stepIndex * speedMps) / 140;
  const radiusLat = 0.00145; // ~160m north-south
  const radiusLng = 0.00185 / Math.max(0.25, Math.cos(toRad(origin.lat)));
  const lat = origin.lat + Math.sin(angle) * radiusLat;
  const lng = origin.lng + (1 - Math.cos(angle)) * radiusLng;
  const alt = 28 + Math.sin(angle * 2) * 7.5;
  return {
    lat: Math.round(lat * 1_000_000) / 1_000_000,
    lng: Math.round(lng * 1_000_000) / 1_000_000,
    alt: Math.round(alt * 10) / 10,
    accuracy: 6,
    ts: nowMs,
  };
}

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  run: "Run",
  walk: "Walk",
  cycle: "Cycle",
  hiit: "Outdoor HIIT",
};
