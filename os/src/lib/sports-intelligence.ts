// StrideForge — Prompt 02 Sports Intelligence Engine
// Rolling-window Activity PRs (with e-bike isolation), Independent Segment Engine
// (>=75% route overlap + direction validation), Private Geographical Heatmap,
// Ghost Competitor, Virtual Pacemaker, Structured Workouts, Track Mode,
// Multisport Engine, Race Goals, Shoe & Bike Maintenance, HR Zones, Power/Cadence,
// Activity Comparison, and Environmental Context provenance.

import {
  getSportDefinition,
  haversineMetersWgs84,
  legacyPointsToRawSamples,
  runGpsQualityPipeline,
  type ActivitySportType,
  type ProcessedGpsSample,
} from "./activity-engine";
import type { GpsTrackPoint, RunSession } from "./types";

// ---------------------------------------------------------------------------
// 1. Rolling-Window Activity PR Engine (Section 25)
// ---------------------------------------------------------------------------

export interface ActivityPersonalRecord {
  key: string;
  label: string;
  sportGroup: "running" | "walking" | "cycling_unassisted" | "cycling_ebike" | "all";
  valueLabel: string;
  numericValue: number;
  sessionId: string;
  achievedAt: string;
  method: "rolling_window" | "session_total" | "validated_speed" | "weekly_sum" | "monthly_sum";
}

const RUNNING_PR_DISTANCES_M: { key: string; label: string; meters: number }[] = [
  { key: "pr_1k", label: "Fastest 1K", meters: 1000 },
  { key: "pr_1mi", label: "Fastest 1 Mile", meters: 1609.34 },
  { key: "pr_2k", label: "Fastest 2K", meters: 2000 },
  { key: "pr_5k", label: "Fastest 5K", meters: 5000 },
  { key: "pr_10k", label: "Fastest 10K", meters: 10000 },
  { key: "pr_15k", label: "Fastest 15K", meters: 15000 },
  { key: "pr_hm", label: "Fastest Half Marathon", meters: 21097.5 },
  { key: "pr_marathon", label: "Fastest Marathon", meters: 42195 },
];

/**
 * Finds the fastest continuous rolling sub-segment of `targetDistanceM`
 * across a processed GPS track using two-pointer sliding window + interpolation.
 */
export function findFastestRollingWindowSec(
  processed: ProcessedGpsSample[],
  targetDistanceM: number,
): number | null {
  if (processed.length < 2) return null;
  const totalDist = processed[processed.length - 1].cumulativeDistanceM;
  if (totalDist < targetDistanceM) return null;

  let bestSec: number | null = null;
  let right = 1;

  for (let left = 0; left < processed.length - 1; left++) {
    const startDist = processed[left].cumulativeDistanceM;
    const goalDist = startDist + targetDistanceM;
    while (right < processed.length && processed[right].cumulativeDistanceM < goalDist) {
      right += 1;
    }
    if (right >= processed.length) break;

    // Ensure no unverified GPS gap inside the window
    let hasGap = false;
    for (let k = left + 1; k <= right; k++) {
      if (processed[k].afterGap) {
        hasGap = true;
        break;
      }
    }
    if (hasGap) continue;

    const rPrev = processed[right - 1];
    const rCurr = processed[right];
    const spanDist = rCurr.cumulativeDistanceM - rPrev.cumulativeDistanceM;
    const frac = spanDist > 0 ? (goalDist - rPrev.cumulativeDistanceM) / spanDist : 0;
    const endMonoMs = rPrev.monotonicMs + frac * (rCurr.monotonicMs - rPrev.monotonicMs);
    const durSec = (endMonoMs - processed[left].monotonicMs) / 1000;
    if (durSec > 0 && (bestSec === null || durSec < bestSec)) {
      bestSec = durSec;
    }
  }

  return bestSec !== null ? Math.round(bestSec) : null;
}

function fmtPrDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.round(sec % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function computeActivityPersonalRecords(sessions: RunSession[]): ActivityPersonalRecord[] {
  const records: ActivityPersonalRecord[] = [];
  const bestRolling = new Map<string, { sec: number; sessionId: string; date: string; label: string }>();

  let longestRun: { km: number; id: string; date: string } | null = null;
  let longestWalk: { km: number; id: string; date: string } | null = null;
  let longestRide: { km: number; id: string; date: string } | null = null;
  let longestEBike: { km: number; id: string; date: string } | null = null;
  let highestElev: { m: number; id: string; date: string } | null = null;
  let longestDuration: { min: number; id: string; date: string } | null = null;
  let maxBikeSpeed: { kmh: number; id: string; date: string } | null = null;

  const weeklyDistance = new Map<string, { km: number; id: string; date: string }>();
  const monthlyDistance = new Map<string, { km: number; id: string; date: string }>();

  for (const s of sessions) {
    const sport = getSportDefinition(s.sportType ?? s.activityType ?? "outdoor_run");
    const isRun = sport.category === "running";
    const isWalk = sport.category === "walking" || sport.category === "outdoor_trail";
    const isUnassistedBike = sport.category === "cycling" && !sport.isMotorAssisted;
    const isEBike = sport.isMotorAssisted;

    if (isRun && (!longestRun || s.distanceKm > longestRun.km)) {
      longestRun = { km: s.distanceKm, id: s.id, date: s.date };
    }
    if (isWalk && (!longestWalk || s.distanceKm > longestWalk.km)) {
      longestWalk = { km: s.distanceKm, id: s.id, date: s.date };
    }
    if (isUnassistedBike && (!longestRide || s.distanceKm > longestRide.km)) {
      longestRide = { km: s.distanceKm, id: s.id, date: s.date };
    }
    if (isEBike && (!longestEBike || s.distanceKm > longestEBike.km)) {
      longestEBike = { km: s.distanceKm, id: s.id, date: s.date };
    }
    if ((s.elevationGainM ?? 0) > 0 && (!highestElev || (s.elevationGainM ?? 0) > highestElev.m)) {
      highestElev = { m: s.elevationGainM ?? 0, id: s.id, date: s.date };
    }
    if (!longestDuration || s.durationMin > longestDuration.min) {
      longestDuration = { min: s.durationMin, id: s.id, date: s.date };
    }

    // Weekly & Monthly distance rollups (exclude motor-assisted e-bike from human-powered totals)
    if (!isEBike && s.distanceKm > 0) {
      const d = new Date(s.date);
      if (!Number.isNaN(d.getTime())) {
        const weekStart = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - d.getUTCDay()));
        const wkKey = weekStart.toISOString().slice(0, 10);
        const prevWk = weeklyDistance.get(wkKey);
        weeklyDistance.set(wkKey, { km: (prevWk?.km ?? 0) + s.distanceKm, id: s.id, date: wkKey });

        const moKey = s.date.slice(0, 7);
        const prevMo = monthlyDistance.get(moKey);
        monthlyDistance.set(moKey, { km: (prevMo?.km ?? 0) + s.distanceKm, id: s.id, date: moKey });
      }
    }

    // Analyze GPS track if present for rolling-window PRs & validated speed
    if (s.route && s.route.length >= 2) {
      const pipeline = runGpsQualityPipeline(legacyPointsToRawSamples(s.route), {
        sportType: sport.id,
      });

      if (isUnassistedBike && pipeline.maxValidatedSpeedMs > 0) {
        const kmh = Math.round(pipeline.maxValidatedSpeedMs * 3.6 * 10) / 10;
        if (!maxBikeSpeed || kmh > maxBikeSpeed.kmh) {
          maxBikeSpeed = { kmh, id: s.id, date: s.date };
        }
      }

      if (isRun) {
        for (const target of RUNNING_PR_DISTANCES_M) {
          const sec = findFastestRollingWindowSec(pipeline.processed, target.meters);
          if (sec !== null) {
            const cur = bestRolling.get(target.key);
            if (!cur || sec < cur.sec) {
              bestRolling.set(target.key, {
                sec,
                sessionId: s.id,
                date: s.date,
                label: target.label,
              });
            }
          }
        }
      }
    } else if (isRun && s.distanceKm >= 1 && s.durationMin > 0) {
      // Fallback for manual/no-GPS runs: only qualify exact-or-greater distance at average session pace
      for (const target of RUNNING_PR_DISTANCES_M) {
        if (s.distanceKm * 1000 >= target.meters) {
          const estSec = Math.round(((s.durationMin * 60) / (s.distanceKm * 1000)) * target.meters);
          const cur = bestRolling.get(target.key);
          if (!cur || estSec < cur.sec) {
            bestRolling.set(target.key, {
              sec: estSec,
              sessionId: s.id,
              date: s.date,
              label: target.label,
            });
          }
        }
      }
    }
  }

  for (const [key, v] of bestRolling.entries()) {
    records.push({
      key,
      label: v.label,
      sportGroup: "running",
      valueLabel: fmtPrDuration(v.sec),
      numericValue: v.sec,
      sessionId: v.sessionId,
      achievedAt: v.date,
      method: "rolling_window",
    });
  }
  if (longestRun) {
    records.push({
      key: "longest_run",
      label: "Longest Run",
      sportGroup: "running",
      valueLabel: `${longestRun.km.toFixed(2)} km`,
      numericValue: longestRun.km,
      sessionId: longestRun.id,
      achievedAt: longestRun.date,
      method: "session_total",
    });
  }
  if (longestWalk) {
    records.push({
      key: "longest_walk",
      label: "Longest Walk / Hike",
      sportGroup: "walking",
      valueLabel: `${longestWalk.km.toFixed(2)} km`,
      numericValue: longestWalk.km,
      sessionId: longestWalk.id,
      achievedAt: longestWalk.date,
      method: "session_total",
    });
  }
  if (longestRide) {
    records.push({
      key: "longest_ride",
      label: "Longest Ride (Unassisted)",
      sportGroup: "cycling_unassisted",
      valueLabel: `${longestRide.km.toFixed(2)} km`,
      numericValue: longestRide.km,
      sessionId: longestRide.id,
      achievedAt: longestRide.date,
      method: "session_total",
    });
  }
  if (longestEBike) {
    records.push({
      key: "longest_ebike",
      label: "Longest E-Bike Ride (Assisted)",
      sportGroup: "cycling_ebike",
      valueLabel: `${longestEBike.km.toFixed(2)} km`,
      numericValue: longestEBike.km,
      sessionId: longestEBike.id,
      achievedAt: longestEBike.date,
      method: "session_total",
    });
  }
  if (maxBikeSpeed) {
    records.push({
      key: "max_bike_speed",
      label: "Max Validated Cycling Speed",
      sportGroup: "cycling_unassisted",
      valueLabel: `${maxBikeSpeed.kmh.toFixed(1)} km/h`,
      numericValue: maxBikeSpeed.kmh,
      sessionId: maxBikeSpeed.id,
      achievedAt: maxBikeSpeed.date,
      method: "validated_speed",
    });
  }
  if (highestElev) {
    records.push({
      key: "highest_elevation",
      label: "Highest Elevation Gain",
      sportGroup: "all",
      valueLabel: `+${highestElev.m} m`,
      numericValue: highestElev.m,
      sessionId: highestElev.id,
      achievedAt: highestElev.date,
      method: "session_total",
    });
  }
  if (longestDuration) {
    records.push({
      key: "longest_duration",
      label: "Longest Continuous Activity",
      sportGroup: "all",
      valueLabel: `${Math.round(longestDuration.min)} min`,
      numericValue: longestDuration.min,
      sessionId: longestDuration.id,
      achievedAt: longestDuration.date,
      method: "session_total",
    });
  }

  let bestWeek: { km: number; id: string; date: string } | null = null;
  for (const w of weeklyDistance.values()) {
    if (!bestWeek || w.km > bestWeek.km) bestWeek = w;
  }
  if (bestWeek) {
    records.push({
      key: "best_weekly_distance",
      label: "Best Weekly Distance",
      sportGroup: "all",
      valueLabel: `${bestWeek.km.toFixed(1)} km`,
      numericValue: bestWeek.km,
      sessionId: bestWeek.id,
      achievedAt: bestWeek.date,
      method: "weekly_sum",
    });
  }

  let bestMonth: { km: number; id: string; date: string } | null = null;
  for (const m of monthlyDistance.values()) {
    if (!bestMonth || m.km > bestMonth.km) bestMonth = m;
  }
  if (bestMonth) {
    records.push({
      key: "best_monthly_distance",
      label: "Best Monthly Distance",
      sportGroup: "all",
      valueLabel: `${bestMonth.km.toFixed(1)} km`,
      numericValue: bestMonth.km,
      sessionId: bestMonth.id,
      achievedAt: bestMonth.date,
      method: "monthly_sum",
    });
  }

  return records;
}

// ---------------------------------------------------------------------------
// 2. Independent Segment Engine (Section 26)
// ---------------------------------------------------------------------------

export interface ActivitySegment {
  id: string;
  name: string;
  sportType: ActivitySportType;
  points: { lat: number; lng: number; alt?: number }[];
  distanceM: number;
  elevationGainM: number;
  avgGradePct: number;
  visibility: "private" | "friends" | "public";
  createdAt: string;
}

export interface SegmentEffort {
  segmentId: string;
  segmentName: string;
  sessionId: string;
  date: string;
  elapsedSec: number;
  distanceM: number;
  avgPaceSecPerKm: number;
  avgSpeedKmh: number;
  overlapRatio: number;
  isPersonalBest: boolean;
}

function boundingBox(pts: { lat: number; lng: number }[]) {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of pts) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }
  return { minLat, maxLat, minLng, maxLng };
}

export function createSegmentFromTrack(input: {
  id: string;
  name: string;
  sportType: ActivitySportType;
  points: { lat: number; lng: number; alt?: number }[];
  visibility?: ActivitySegment["visibility"];
}): ActivitySegment {
  let distanceM = 0;
  let elevationGainM = 0;
  for (let i = 1; i < input.points.length; i++) {
    distanceM += haversineMetersWgs84(input.points[i - 1], input.points[i]);
    const a1 = input.points[i - 1].alt;
    const a2 = input.points[i].alt;
    if (typeof a1 === "number" && typeof a2 === "number" && a2 - a1 > 1.5) {
      elevationGainM += a2 - a1;
    }
  }
  const avgGradePct = distanceM > 20 ? Math.round((elevationGainM / distanceM) * 1000) / 10 : 0;
  return {
    id: input.id,
    name: input.name,
    sportType: input.sportType,
    points: input.points,
    distanceM: Math.round(distanceM),
    elevationGainM: Math.round(elevationGainM),
    avgGradePct,
    visibility: input.visibility ?? "private",
    createdAt: new Date().toISOString(),
  };
}

/**
 * Matches an activity GPS track against saved segments.
 * Enforces:
 * 1) Spatial bounding-box overlap prefilter
 * 2) Start & finish gate proximity (<= toleranceM) in forward direction (startIdx < endIdx)
 * 3) Route overlap >= 75% of segment reference points within toleranceM
 *    so parallel/nearby streets NEVER falsely trigger a segment!
 */
export function matchActivityToSegment(
  activityPoints: GpsTrackPoint[],
  segment: ActivitySegment,
  sessionId: string,
  sessionDate: string,
  toleranceM = 35,
): SegmentEffort | null {
  if (activityPoints.length < 3 || segment.points.length < 2) return null;

  // 1. Bounding box prefilter with ~50m degree buffer
  const padDeg = 0.0006;
  const aBox = boundingBox(activityPoints);
  const sBox = boundingBox(segment.points);
  if (
    aBox.maxLat + padDeg < sBox.minLat ||
    aBox.minLat - padDeg > sBox.maxLat ||
    aBox.maxLng + padDeg < sBox.minLng ||
    aBox.minLng - padDeg > sBox.maxLng
  ) {
    return null;
  }

  const segStart = segment.points[0];
  const segEnd = segment.points[segment.points.length - 1];

  // 2. Find best start gate index and forward finish gate index
  let startIdx = -1;
  let bestStartDist = toleranceM;
  for (let i = 0; i < activityPoints.length - 1; i++) {
    const d = haversineMetersWgs84(activityPoints[i], segStart);
    if (d <= bestStartDist) {
      bestStartDist = d;
      startIdx = i;
    }
  }
  if (startIdx < 0) return null;

  let endIdx = -1;
  let bestEndDist = toleranceM;
  for (let i = startIdx + 1; i < activityPoints.length; i++) {
    const d = haversineMetersWgs84(activityPoints[i], segEnd);
    if (d <= bestEndDist) {
      bestEndDist = d;
      endIdx = i;
    }
  }
  if (endIdx <= startIdx) return null;

  const subTrack = activityPoints.slice(startIdx, endIdx + 1);

  // 3. Route overlap verification (>= 75% of segment points within toleranceM)
  let matchedRefPts = 0;
  for (const refPt of segment.points) {
    let minD = Infinity;
    for (const actPt of subTrack) {
      const d = haversineMetersWgs84(refPt, actPt);
      if (d < minD) minD = d;
      if (minD <= toleranceM) break;
    }
    if (minD <= toleranceM) matchedRefPts += 1;
  }
  const overlapRatio = matchedRefPts / segment.points.length;
  if (overlapRatio < 0.75) return null;

  // 4. Direction check: midpoint of segment must be reached AFTER start and BEFORE end
  const midRef = segment.points[Math.floor(segment.points.length / 2)];
  let midClosestIdx = 0;
  let midBestD = Infinity;
  for (let i = 0; i < subTrack.length; i++) {
    const d = haversineMetersWgs84(subTrack[i], midRef);
    if (d < midBestD) {
      midBestD = d;
      midClosestIdx = i;
    }
  }
  if (midBestD > toleranceM * 1.3 || midClosestIdx === 0 || midClosestIdx === subTrack.length - 1) {
    // Allow 2-point straight segments
    if (segment.points.length > 2) return null;
  }

  const elapsedSec = Math.max(1, Math.round((subTrack[subTrack.length - 1].ts - subTrack[0].ts) / 1000));
  let distM = 0;
  for (let i = 1; i < subTrack.length; i++) {
    distM += haversineMetersWgs84(subTrack[i - 1], subTrack[i]);
  }
  const effectiveDistM = Math.max(distM, 1);
  return {
    segmentId: segment.id,
    segmentName: segment.name,
    sessionId,
    date: sessionDate,
    elapsedSec,
    distanceM: Math.round(effectiveDistM),
    avgPaceSecPerKm: Math.round((elapsedSec / effectiveDistM) * 1000),
    avgSpeedKmh: Math.round((effectiveDistM / elapsedSec) * 3.6 * 10) / 10,
    overlapRatio: Math.round(overlapRatio * 100) / 100,
    isPersonalBest: false,
  };
}

export function computeAllSegmentEfforts(
  sessions: RunSession[],
  segments: ActivitySegment[],
): SegmentEffort[] {
  const efforts: SegmentEffort[] = [];
  for (const seg of segments) {
    const segEfforts: SegmentEffort[] = [];
    for (const s of sessions) {
      if (!s.route || s.route.length < 3) continue;
      const match = matchActivityToSegment(s.route, seg, s.id, s.date);
      if (match) segEfforts.push(match);
    }
    if (segEfforts.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < segEfforts.length; i++) {
        if (segEfforts[i].elapsedSec < segEfforts[bestIdx].elapsedSec) bestIdx = i;
      }
      segEfforts[bestIdx] = { ...segEfforts[bestIdx], isPersonalBest: true };
      efforts.push(...segEfforts);
    }
  }
  return efforts;
}

// ---------------------------------------------------------------------------
// 3. Personal Geographical Heatmap (Section 27)
// ---------------------------------------------------------------------------

export interface PrivacyZoneCircle {
  id: string;
  label: string;
  lat: number;
  lng: number;
  radiusM: number;
}

export interface HeatmapCell {
  key: string;
  lat: number;
  lng: number;
  hits: number;
  intensity: number; // 0..1
}

export function buildPersonalHeatmap(params: {
  sessions: RunSession[];
  sportFilter?: ActivitySportType | "all";
  fromDateIso?: string;
  toDateIso?: string;
  privacyZones?: PrivacyZoneCircle[];
  redactPrivacyZones?: boolean;
  cellSizeDeg?: number;
}): { cells: HeatmapCell[]; includedActivities: number; redactedPoints: number } {
  const cellSize = params.cellSizeDeg ?? 0.0008; // ~85m grid
  const counts = new Map<string, { lat: number; lng: number; hits: number }>();
  let includedActivities = 0;
  let redactedPoints = 0;

  for (const s of params.sessions) {
    if (!s.route || s.route.length < 2) continue;
    const sport = getSportDefinition(s.sportType ?? s.activityType ?? "outdoor_run");
    if (params.sportFilter && params.sportFilter !== "all" && sport.id !== params.sportFilter) continue;
    if (params.fromDateIso && s.date < params.fromDateIso) continue;
    if (params.toDateIso && s.date > params.toDateIso) continue;
    includedActivities += 1;

    for (const pt of s.route) {
      if (params.redactPrivacyZones && params.privacyZones?.length) {
        const insidePrivate = params.privacyZones.some(
          (z) => haversineMetersWgs84(pt, z) <= z.radiusM,
        );
        if (insidePrivate) {
          redactedPoints += 1;
          continue;
        }
      }
      const qLat = Math.round(pt.lat / cellSize) * cellSize;
      const qLng = Math.round(pt.lng / cellSize) * cellSize;
      const key = `${qLat.toFixed(5)},${qLng.toFixed(5)}`;
      const prev = counts.get(key);
      if (prev) prev.hits += 1;
      else counts.set(key, { lat: qLat, lng: qLng, hits: 1 });
    }
  }

  let maxHits = 1;
  for (const c of counts.values()) {
    if (c.hits > maxHits) maxHits = c.hits;
  }

  const cells: HeatmapCell[] = Array.from(counts.entries()).map(([key, c]) => ({
    key,
    lat: c.lat,
    lng: c.lng,
    hits: c.hits,
    intensity: Math.round((c.hits / maxHits) * 100) / 100,
  }));

  return { cells, includedActivities, redactedPoints };
}

// ---------------------------------------------------------------------------
// 4. Ghost Competitor & Virtual Pacemaker (Sections 28–29)
// ---------------------------------------------------------------------------

export interface GhostProgressStatus {
  ghostDistanceM: number;
  userDistanceM: number;
  deltaMeters: number; // positive = user ahead
  deltaSeconds: number; // positive = user ahead
  statusLabel: string;
}

export function evaluateGhostCompetitor(params: {
  ghostRoute: GpsTrackPoint[];
  elapsedSec: number;
  userDistanceM: number;
}): GhostProgressStatus {
  if (params.ghostRoute.length < 2) {
    return {
      ghostDistanceM: 0,
      userDistanceM: params.userDistanceM,
      deltaMeters: params.userDistanceM,
      deltaSeconds: 0,
      statusLabel: "Ghost unavailable",
    };
  }
  const startTs = params.ghostRoute[0].ts;
  let ghostDist = 0;
  let ghostSpeedMs = 2.8;

  for (let i = 1; i < params.ghostRoute.length; i++) {
    const prev = params.ghostRoute[i - 1];
    const curr = params.ghostRoute[i];
    const segM = haversineMetersWgs84(prev, curr);
    const prevSec = (prev.ts - startTs) / 1000;
    const currSec = (curr.ts - startTs) / 1000;
    if (currSec <= params.elapsedSec) {
      ghostDist += segM;
      if (currSec > prevSec) ghostSpeedMs = Math.max(0.5, segM / (currSec - prevSec));
    } else if (prevSec < params.elapsedSec && currSec > prevSec) {
      const frac = (params.elapsedSec - prevSec) / (currSec - prevSec);
      ghostDist += segM * frac;
      ghostSpeedMs = Math.max(0.5, segM / (currSec - prevSec));
      break;
    } else {
      break;
    }
  }

  const deltaMeters = Math.round(params.userDistanceM - ghostDist);
  const deltaSeconds = Math.round(deltaMeters / Math.max(0.5, ghostSpeedMs));
  const statusLabel =
    deltaMeters >= 5
      ? `Ahead by ${deltaMeters}m (${Math.abs(deltaSeconds)}s)`
      : deltaMeters <= -5
        ? `Behind by ${Math.abs(deltaMeters)}m (${Math.abs(deltaSeconds)}s)`
        : "Even with Ghost";

  return {
    ghostDistanceM: Math.round(ghostDist),
    userDistanceM: Math.round(params.userDistanceM),
    deltaMeters,
    deltaSeconds,
    statusLabel,
  };
}

export type PacemakerStrategy = "constant" | "negative_split" | "positive_split" | "custom";

export interface PacemakerConfig {
  enabled: boolean;
  strategy: PacemakerStrategy;
  targetDistanceKm: number;
  targetPaceSecPerKm: number;
  customSegmentPaces?: { upToKm: number; paceSecPerKm: number }[];
}

export function evaluateVirtualPacemaker(params: {
  config: PacemakerConfig;
  elapsedSec: number;
  userDistanceM: number;
}): {
  targetPaceSecPerKm: number;
  expectedDistanceM: number;
  deltaMeters: number;
  deltaSeconds: number;
  estimatedFinishSec: number | null;
  statusLabel: string;
} {
  const { config, elapsedSec, userDistanceM } = params;
  const currentKm = userDistanceM / 1000;
  const halfKm = config.targetDistanceKm / 2;

  let activeTargetPace = config.targetPaceSecPerKm;
  if (config.strategy === "negative_split") {
    activeTargetPace =
      currentKm < halfKm
        ? Math.round(config.targetPaceSecPerKm * 1.03)
        : Math.round(config.targetPaceSecPerKm * 0.97);
  } else if (config.strategy === "positive_split") {
    activeTargetPace =
      currentKm < halfKm
        ? Math.round(config.targetPaceSecPerKm * 0.97)
        : Math.round(config.targetPaceSecPerKm * 1.03);
  } else if (config.strategy === "custom" && config.customSegmentPaces?.length) {
    const seg = config.customSegmentPaces.find((s) => currentKm <= s.upToKm);
    activeTargetPace = seg?.paceSecPerKm ?? config.targetPaceSecPerKm;
  }

  const targetSpeedMs = 1000 / Math.max(60, config.targetPaceSecPerKm);
  const expectedDistanceM = Math.round(elapsedSec * targetSpeedMs);
  const deltaMeters = Math.round(userDistanceM - expectedDistanceM);
  const deltaSeconds = Math.round(deltaMeters / targetSpeedMs);
  const estimatedFinishSec =
    userDistanceM >= 100 && elapsedSec > 0
      ? Math.round((elapsedSec / userDistanceM) * config.targetDistanceKm * 1000)
      : Math.round(config.targetDistanceKm * config.targetPaceSecPerKm);

  const statusLabel =
    deltaSeconds >= 3
      ? `${deltaSeconds}s ahead of pace`
      : deltaSeconds <= -3
        ? `${Math.abs(deltaSeconds)}s behind pace`
        : "Right on target pace";

  return {
    targetPaceSecPerKm: activeTargetPace,
    expectedDistanceM,
    deltaMeters,
    deltaSeconds,
    estimatedFinishSec,
    statusLabel,
  };
}

// ---------------------------------------------------------------------------
// 5. Structured Running & Cycling Workouts, Track Mode, Multisport (Sections 30–33)
// ---------------------------------------------------------------------------

export interface StructuredIntervalStep {
  id: string;
  phase: "warmup" | "work" | "recovery" | "cooldown";
  label: string;
  goalType: "time" | "distance";
  goalValue: number; // seconds if time, meters if distance
  targetPaceSecPerKm?: number;
  targetPowerWatts?: number;
  targetHrZone?: 1 | 2 | 3 | 4 | 5;
}

export interface StructuredActivityWorkout {
  id: string;
  name: string;
  sportType: ActivitySportType;
  steps: StructuredIntervalStep[];
}

export const STARTER_STRUCTURED_ACTIVITY_WORKOUTS: StructuredActivityWorkout[] = [
  {
    id: "sw-5k-intervals",
    name: "5K Speed 4×400m Intervals",
    sportType: "interval_run",
    steps: [
      { id: "s1", phase: "warmup", label: "Easy Warm-Up", goalType: "time", goalValue: 300 },
      { id: "s2", phase: "work", label: "400m Fast Rep 1", goalType: "distance", goalValue: 400, targetPaceSecPerKm: 280 },
      { id: "s3", phase: "recovery", label: "Recovery Jog 1", goalType: "time", goalValue: 90 },
      { id: "s4", phase: "work", label: "400m Fast Rep 2", goalType: "distance", goalValue: 400, targetPaceSecPerKm: 280 },
      { id: "s5", phase: "recovery", label: "Recovery Jog 2", goalType: "time", goalValue: 90 },
      { id: "s6", phase: "work", label: "400m Fast Rep 3", goalType: "distance", goalValue: 400, targetPaceSecPerKm: 280 },
      { id: "s7", phase: "recovery", label: "Recovery Jog 3", goalType: "time", goalValue: 90 },
      { id: "s8", phase: "work", label: "400m Fast Rep 4", goalType: "distance", goalValue: 400, targetPaceSecPerKm: 280 },
      { id: "s9", phase: "cooldown", label: "Easy Cool-Down", goalType: "time", goalValue: 300 },
    ],
  },
  {
    id: "sw-tempo-20",
    name: "Threshold Tempo 20 min",
    sportType: "tempo_run",
    steps: [
      { id: "t1", phase: "warmup", label: "Warm-Up Jog", goalType: "time", goalValue: 480 },
      { id: "t2", phase: "work", label: "Tempo Block", goalType: "time", goalValue: 1200, targetPaceSecPerKm: 315 },
      { id: "t3", phase: "cooldown", label: "Cool-Down Walk/Jog", goalType: "time", goalValue: 300 },
    ],
  },
  {
    id: "sw-bike-sweetspot",
    name: "Cycling 2×10m Sweet-Spot",
    sportType: "road_cycling",
    steps: [
      { id: "b1", phase: "warmup", label: "Spin Warm-Up", goalType: "time", goalValue: 480 },
      { id: "b2", phase: "work", label: "Sweet-Spot Block 1", goalType: "time", goalValue: 600, targetHrZone: 3 },
      { id: "b3", phase: "recovery", label: "Easy Spin", goalType: "time", goalValue: 240 },
      { id: "b4", phase: "work", label: "Sweet-Spot Block 2", goalType: "time", goalValue: 600, targetHrZone: 3 },
      { id: "b5", phase: "cooldown", label: "Cool-Down Spin", goalType: "time", goalValue: 300 },
    ],
  },
];

export function evaluateStructuredWorkoutStep(
  workout: StructuredActivityWorkout,
  elapsedSec: number,
  distanceM: number,
): {
  stepIndex: number;
  step: StructuredIntervalStep;
  remainingLabel: string;
  completed: boolean;
} {
  let accSec = 0;
  let accDist = 0;
  for (let i = 0; i < workout.steps.length; i++) {
    const st = workout.steps[i];
    if (st.goalType === "time") {
      if (elapsedSec < accSec + st.goalValue) {
        const rem = Math.ceil(accSec + st.goalValue - elapsedSec);
        return { stepIndex: i, step: st, remainingLabel: `${rem}s left`, completed: false };
      }
      accSec += st.goalValue;
    } else {
      if (distanceM < accDist + st.goalValue) {
        const rem = Math.ceil(accDist + st.goalValue - distanceM);
        return { stepIndex: i, step: st, remainingLabel: `${rem}m left`, completed: false };
      }
      accDist += st.goalValue;
    }
  }
  const last = workout.steps[workout.steps.length - 1];
  return { stepIndex: workout.steps.length - 1, step: last, remainingLabel: "Complete", completed: true };
}

/** Standard IAAF/World Athletics lane distance adjustment for a 400m or 200m track. */
export function computeTrackLapMeters(trackLengthM: 200 | 400, lane: number): number {
  const safeLane = Math.max(1, Math.min(8, Math.round(lane)));
  if (safeLane === 1) return trackLengthM;
  // Standard stagger ~7.67m per outer lane on a 400m track (~3.84m on 200m)
  const deltaPerLane = trackLengthM === 400 ? 7.67 : 3.84;
  return Math.round((trackLengthM + (safeLane - 1) * deltaPerLane) * 10) / 10;
}

export interface MultisportLegRecord {
  legIndex: number;
  kind: "sport" | "transition";
  label: string;
  sportType?: ActivitySportType;
  durationSec: number;
  distanceM: number;
}

export function buildMultisportTemplate(preset: "triathlon" | "duathlon" | "brick"): MultisportLegRecord[] {
  if (preset === "triathlon") {
    return [
      { legIndex: 0, kind: "sport", label: "Swim Leg", sportType: "open_water_swim", durationSec: 0, distanceM: 0 },
      { legIndex: 1, kind: "transition", label: "T1 (Swim → Bike)", durationSec: 0, distanceM: 0 },
      { legIndex: 2, kind: "sport", label: "Bike Leg", sportType: "road_cycling", durationSec: 0, distanceM: 0 },
      { legIndex: 3, kind: "transition", label: "T2 (Bike → Run)", durationSec: 0, distanceM: 0 },
      { legIndex: 4, kind: "sport", label: "Run Leg", sportType: "outdoor_run", durationSec: 0, distanceM: 0 },
    ];
  }
  if (preset === "duathlon") {
    return [
      { legIndex: 0, kind: "sport", label: "Run 1", sportType: "outdoor_run", durationSec: 0, distanceM: 0 },
      { legIndex: 1, kind: "transition", label: "T1 (Run → Bike)", durationSec: 0, distanceM: 0 },
      { legIndex: 2, kind: "sport", label: "Bike Leg", sportType: "road_cycling", durationSec: 0, distanceM: 0 },
      { legIndex: 3, kind: "transition", label: "T2 (Bike → Run)", durationSec: 0, distanceM: 0 },
      { legIndex: 4, kind: "sport", label: "Run 2", sportType: "outdoor_run", durationSec: 0, distanceM: 0 },
    ];
  }
  return [
    { legIndex: 0, kind: "sport", label: "Bike Leg", sportType: "road_cycling", durationSec: 0, distanceM: 0 },
    { legIndex: 1, kind: "transition", label: "Transition", durationSec: 0, distanceM: 0 },
    { legIndex: 2, kind: "sport", label: "Run Off The Bike", sportType: "outdoor_run", durationSec: 0, distanceM: 0 },
  ];
}

// ---------------------------------------------------------------------------
// 6. Race Goals, Shoe Tracker, Bike Maintenance (Sections 32, 34–35)
// ---------------------------------------------------------------------------

export interface RaceGoal {
  id: string;
  name: string;
  sportType: ActivitySportType;
  distanceKm: number;
  eventDateKey: string; // YYYY-MM-DD
  targetTimeMin: number;
  checklist: { label: string; done: boolean }[];
}

export function evaluateRaceGoal(goal: RaceGoal, todayDateKey: string, recentRuns: RunSession[]): {
  daysUntil: number;
  targetPaceSecPerKm: number;
  estimatedFinishMin: number | null;
  estimateDisclaimer: string;
} {
  const t1 = Date.parse(`${todayDateKey}T00:00:00Z`);
  const t2 = Date.parse(`${goal.eventDateKey}T00:00:00Z`);
  const daysUntil = Number.isFinite(t1) && Number.isFinite(t2) ? Math.round((t2 - t1) / 86_400_000) : 0;
  const targetPaceSecPerKm = Math.round((goal.targetTimeMin * 60) / Math.max(0.5, goal.distanceKm));

  // Riegel estimate from best recent run >= 2km (explicitly labeled non-guaranteed estimate)
  let bestEstimate: number | null = null;
  for (const r of recentRuns) {
    if (r.distanceKm < 2 || r.durationMin <= 0) continue;
    const est = r.durationMin * Math.pow(goal.distanceKm / r.distanceKm, 1.06);
    if (bestEstimate === null || est < bestEstimate) bestEstimate = est;
  }

  return {
    daysUntil,
    targetPaceSecPerKm,
    estimatedFinishMin: bestEstimate !== null ? Math.round(bestEstimate * 10) / 10 : null,
    estimateDisclaimer:
      "Estimated finish time uses the Riegel scaling formula from recent runs and is not a performance guarantee.",
  };
}

export interface RunningShoe {
  id: string;
  brand: string;
  model: string;
  nickname?: string;
  purchaseDateKey: string;
  initialKm: number;
  loggedKm: number;
  maxTargetKm: number;
  isDefault: boolean;
  retired: boolean;
}

export interface BikeComponent {
  id: string;
  name: "Chain" | "Tires" | "Brake Pads" | "Cassette" | "Bar Tape" | "Suspension Service";
  loggedKm: number;
  serviceIntervalKm: number;
  lastServicedDateKey?: string;
}

export interface BicycleRecord {
  id: string;
  name: string;
  bikeType: "road" | "gravel" | "mtb" | "commuter" | "ebike";
  totalKm: number;
  isDefault: boolean;
  components: BikeComponent[];
}

export function getGearMaintenanceAlerts(shoes: RunningShoe[], bikes: BicycleRecord[]): string[] {
  const alerts: string[] = [];
  for (const sh of shoes) {
    if (sh.retired) continue;
    const total = sh.initialKm + sh.loggedKm;
    if (total >= sh.maxTargetKm) {
      alerts.push(`${sh.brand} ${sh.model} reached ${Math.round(total)}/${sh.maxTargetKm} km — consider inspecting midsole wear.`);
    } else if (total >= sh.maxTargetKm * 0.85) {
      alerts.push(`${sh.brand} ${sh.model} is at ${Math.round((total / sh.maxTargetKm) * 100)}% of target lifespan.`);
    }
  }
  for (const b of bikes) {
    for (const c of b.components) {
      if (c.loggedKm >= c.serviceIntervalKm) {
        alerts.push(`${b.name} · ${c.name} reached ${Math.round(c.loggedKm)}/${c.serviceIntervalKm} km service interval (inspect physically before riding).`);
      }
    }
  }
  return alerts;
}

// ---------------------------------------------------------------------------
// 7. Heart Rate Zones, Power/Cadence (Honest Sensor Rules), Activity Comparison
// ---------------------------------------------------------------------------

export interface HrZoneConfig {
  mode: "custom" | "age_estimated";
  maxHrBpm: number;
  restingHrBpm?: number;
}

export interface HrZoneBand {
  zone: 1 | 2 | 3 | 4 | 5;
  label: string;
  minBpm: number;
  maxBpm: number;
}

export function computeHrZoneBands(config: HrZoneConfig, ageYears: number): {
  bands: HrZoneBand[];
  isEstimated: boolean;
  note: string;
} {
  const maxHr = config.mode === "custom" ? Math.max(120, Math.min(220, config.maxHrBpm)) : Math.max(140, Math.round(208 - 0.7 * ageYears));
  const bands: HrZoneBand[] = [
    { zone: 1, label: "Z1 Recovery", minBpm: Math.round(maxHr * 0.5), maxBpm: Math.round(maxHr * 0.6) },
    { zone: 2, label: "Z2 Aerobic Base", minBpm: Math.round(maxHr * 0.6) + 1, maxBpm: Math.round(maxHr * 0.7) },
    { zone: 3, label: "Z3 Tempo", minBpm: Math.round(maxHr * 0.7) + 1, maxBpm: Math.round(maxHr * 0.8) },
    { zone: 4, label: "Z4 Threshold", minBpm: Math.round(maxHr * 0.8) + 1, maxBpm: Math.round(maxHr * 0.9) },
    { zone: 5, label: "Z5 VO2 Max", minBpm: Math.round(maxHr * 0.9) + 1, maxBpm: maxHr },
  ];
  return {
    bands,
    isEstimated: config.mode === "age_estimated",
    note:
      config.mode === "age_estimated"
        ? `Estimated Max HR (${maxHr} bpm via Tanaka 208 − 0.7×age). Set your own tested Max HR for higher accuracy.`
        : `User-configured Max HR (${maxHr} bpm).`,
  };
}

/**
 * Computes cycling power & cadence summary ONLY from real measured sensor samples.
 * Never fabricates watts from GPS speed!
 */
export function computeMeasuredPowerAndCadence(samples: ProcessedGpsSample[]): {
  avgPowerWatts: number | null;
  maxPowerWatts: number | null;
  normalizedPowerWatts: number | null;
  avgCadence: number | null;
  maxCadence: number | null;
  sourceNote: string;
} {
  const powerSamples = samples.map((s) => s.powerWatts).filter((v): v is number => typeof v === "number" && v >= 0);
  const cadenceSamples = samples.map((s) => s.cadenceSpm).filter((v): v is number => typeof v === "number" && v > 0);

  const avgPowerWatts = powerSamples.length
    ? Math.round(powerSamples.reduce((a, b) => a + b, 0) / powerSamples.length)
    : null;
  const maxPowerWatts = powerSamples.length ? Math.round(Math.max(...powerSamples)) : null;
  const normalizedPowerWatts = powerSamples.length >= 4
    ? Math.round(
        Math.pow(
          powerSamples.reduce((sum, w) => sum + Math.pow(w, 4), 0) / powerSamples.length,
          0.25,
        ),
      )
    : avgPowerWatts;

  const avgCadence = cadenceSamples.length
    ? Math.round(cadenceSamples.reduce((a, b) => a + b, 0) / cadenceSamples.length)
    : null;
  const maxCadence = cadenceSamples.length ? Math.round(Math.max(...cadenceSamples)) : null;

  return {
    avgPowerWatts,
    maxPowerWatts,
    normalizedPowerWatts,
    avgCadence,
    maxCadence,
    sourceNote:
      powerSamples.length > 0 || cadenceSamples.length > 0
        ? "Computed exclusively from measured Bluetooth LE sensor samples."
        : "No power meter or cadence sensor connected — values are not fabricated from GPS speed.",
  };
}

export interface ActivityComparisonResult {
  distanceDeltaKm: number;
  durationDeltaMin: number;
  paceDeltaSecPerKm: number | null;
  elevationDeltaM: number;
  summary: string;
}

export function compareActivities(a: RunSession, b: RunSession): ActivityComparisonResult {
  const distanceDeltaKm = Math.round((a.distanceKm - b.distanceKm) * 100) / 100;
  const durationDeltaMin = Math.round((a.durationMin - b.durationMin) * 10) / 10;
  const paceA = a.distanceKm > 0 ? Math.round((a.durationMin * 60) / a.distanceKm) : null;
  const paceB = b.distanceKm > 0 ? Math.round((b.durationMin * 60) / b.distanceKm) : null;
  const paceDeltaSecPerKm = paceA !== null && paceB !== null ? paceA - paceB : null;
  const elevationDeltaM = (a.elevationGainM ?? 0) - (b.elevationGainM ?? 0);

  const paceNote =
    paceDeltaSecPerKm === null
      ? "Pace unavailable"
      : paceDeltaSecPerKm < 0
        ? `${Math.abs(paceDeltaSecPerKm)}s/km faster`
        : paceDeltaSecPerKm > 0
          ? `${paceDeltaSecPerKm}s/km slower`
          : "Same pace";

  return {
    distanceDeltaKm,
    durationDeltaMin,
    paceDeltaSecPerKm,
    elevationDeltaM,
    summary: `${distanceDeltaKm >= 0 ? "+" : ""}${distanceDeltaKm} km · ${paceNote} · ${elevationDeltaM >= 0 ? "+" : ""}${elevationDeltaM}m elev`,
  };
}

// ---------------------------------------------------------------------------
// 8. Saved Routes, Route Collections & Fitness Location Profiles (Sections 21–24)
// ---------------------------------------------------------------------------

export interface SavedRouteRecord {
  id: string;
  name: string;
  sportType: ActivitySportType;
  collection: "favorites" | "neighborhood" | "trail" | "long_run" | "cycling" | "imported";
  distanceKm: number;
  elevationGainM: number;
  points: { lat: number; lng: number; alt?: number }[];
  source: "planned_routes_api" | "manual_draw" | "gpx_import" | "tcx_import" | "completed_activity";
  favorite: boolean;
  archived?: boolean;
  createdAt: string;
  notes?: string;
}

export interface FitnessLocationProfile {
  id: string;
  name: string;
  category: "home_gym" | "commercial_gym" | "park" | "running_track" | "trailhead" | "pool" | "studio";
  placeId?: string;
  address?: string;
  lat: number;
  lng: number;
  isPrivate: boolean;
  linkedEquipmentProfileId?: string;
  notes?: string;
  createdAt: string;
}

export function computeDistanceToRouteMeters(
  point: { lat: number; lng: number },
  routePoints: { lat: number; lng: number }[],
): { distanceM: number; nearestIndex: number; isOffRoute: boolean } {
  if (routePoints.length === 0) return { distanceM: 0, nearestIndex: 0, isOffRoute: false };
  let minD = Infinity;
  let nearestIndex = 0;
  for (let i = 0; i < routePoints.length; i++) {
    const d = haversineMetersWgs84(point, routePoints[i]);
    if (d < minD) {
      minD = d;
      nearestIndex = i;
    }
  }
  const distanceM = Math.round(minD);
  return { distanceM, nearestIndex, isOffRoute: distanceM > 50 };
}

export interface EnvironmentalContext {
  source: string;
  capturedAt: string;
  kind: "observed" | "forecast" | "unavailable";
  temperatureC?: number;
  humidityPct?: number;
  windKmh?: number;
  conditionLabel?: string;
  advisory?: string;
}
