import { haversineMeters } from "./gps-tracker";
import type { ActivityKind, GpsTrackPoint } from "./types";

export interface FilteredTrackResult {
  points: GpsTrackPoint[];
  rejectedAccuracy: number;
  rejectedOutliers: number;
  suppressedDrift: number;
  gapCount: number;
}

/**
 * Validates raw GPS samples by rejecting poor accuracy, impossible jump speeds,
 * and stationary drift without ever inventing synthetic intermediate points.
 */
export function filterGpsTrack(
  rawPoints: readonly GpsTrackPoint[],
  activityType: ActivityKind = "run",
  options?: { maxAccuracyM?: number; minMoveM?: number; maxGapSec?: number },
): FilteredTrackResult {
  const maxAccuracyM = options?.maxAccuracyM ?? 45;
  const minMoveM = options?.minMoveM ?? 2.5;
  const maxGapSec = options?.maxGapSec ?? 45;
  const maxSpeedMs = activityType === "cycle" ? 32 : activityType === "walk" ? 5.5 : 14;

  const accepted: GpsTrackPoint[] = [];
  let rejectedAccuracy = 0;
  let rejectedOutliers = 0;
  let suppressedDrift = 0;
  let gapCount = 0;

  for (const pt of rawPoints) {
    if (!Number.isFinite(pt.lat) || !Number.isFinite(pt.lng) || Math.abs(pt.lat) > 90 || Math.abs(pt.lng) > 180) {
      rejectedOutliers += 1;
      continue;
    }
    if (typeof pt.accuracy === "number" && pt.accuracy > maxAccuracyM) {
      rejectedAccuracy += 1;
      continue;
    }
    if (accepted.length === 0) {
      accepted.push(pt);
      continue;
    }

    const prev = accepted[accepted.length - 1];
    const dtSec = (pt.ts - prev.ts) / 1000;
    if (dtSec <= 0) {
      rejectedOutliers += 1;
      continue;
    }
    const distM = haversineMeters(prev, pt);
    if (dtSec > maxGapSec) {
      // Genuine signal gap — keep the resumed fix honestly without fabricating points
      gapCount += 1;
      accepted.push(pt);
      continue;
    }
    if (distM < minMoveM) {
      suppressedDrift += 1;
      continue;
    }
    const speedMs = distM / dtSec;
    if (speedMs > maxSpeedMs) {
      rejectedOutliers += 1;
      continue;
    }
    accepted.push(pt);
  }

  return {
    points: accepted,
    rejectedAccuracy,
    rejectedOutliers,
    suppressedDrift,
    gapCount,
  };
}

export interface RedactedRouteResult {
  points: GpsTrackPoint[];
  trimmedStartCount: number;
  trimmedEndCount: number;
  trimMeters: number;
}

/**
 * Strips start and end points within the configured privacy zone radius (in meters)
 * so home/work start & finish coordinates are never exposed in shared copies or exports.
 */
export function redactRouteForSharing(
  points: readonly GpsTrackPoint[],
  trimMeters = 250,
): RedactedRouteResult {
  if (points.length === 0 || trimMeters <= 0) {
    return { points: [...points], trimmedStartCount: 0, trimmedEndCount: 0, trimMeters };
  }

  let startIdx = 0;
  let accStart = 0;
  while (startIdx < points.length - 1 && accStart < trimMeters) {
    accStart += haversineMeters(points[startIdx], points[startIdx + 1]);
    startIdx += 1;
  }

  let endIdx = points.length - 1;
  let accEnd = 0;
  while (endIdx > startIdx && accEnd < trimMeters) {
    accEnd += haversineMeters(points[endIdx - 1], points[endIdx]);
    endIdx -= 1;
  }

  if (endIdx <= startIdx) {
    return {
      points: [],
      trimmedStartCount: points.length,
      trimmedEndCount: 0,
      trimMeters,
    };
  }

  const sliced = points.slice(startIdx, endIdx + 1);
  return {
    points: sliced,
    trimmedStartCount: startIdx,
    trimmedEndCount: points.length - 1 - endIdx,
    trimMeters,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Serializes a GPS track into a standards-compliant GPX 1.1 document. */
export function serializeGpx(params: {
  name: string;
  activityType?: ActivityKind;
  points: readonly GpsTrackPoint[];
  privacyTrimMeters?: number;
}): { xml: string; pointCount: number; trimmedCount: number } {
  const redacted =
    params.privacyTrimMeters && params.privacyTrimMeters > 0
      ? redactRouteForSharing(params.points, params.privacyTrimMeters)
      : { points: [...params.points], trimmedStartCount: 0, trimmedEndCount: 0, trimMeters: 0 };

  const trkpts = redacted.points
    .map((p) => {
      const ele = typeof p.alt === "number" ? `<ele>${p.alt.toFixed(1)}</ele>` : "";
      const time = `<time>${new Date(p.ts).toISOString()}</time>`;
      return `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}">${ele}${time}</trkpt>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="StrideForge" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(params.name)}</name>
    <time>${new Date().toISOString()}</time>
  </metadata>
  <trk>
    <name>${escapeXml(params.name)}</name>
    <type>${escapeXml(params.activityType ?? "run")}</type>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;

  return {
    xml,
    pointCount: redacted.points.length,
    trimmedCount: redacted.trimmedStartCount + redacted.trimmedEndCount,
  };
}

export interface ParsedGpxResult {
  ok: true;
  name: string;
  points: GpsTrackPoint[];
  deduplicatedCount: number;
  warning?: string;
}

export interface ParsedGpxError {
  ok: false;
  error: string;
}

/**
 * Sanitizes and parses a GPX 1.1 XML string without executing scripts or external entities.
 * Deduplicates identical timestamps and warns on large track files.
 */
export function parseGpxXml(xml: string, maxPoints = 15000): ParsedGpxResult | ParsedGpxError {
  if (!xml || xml.trim().length < 20) {
    return { ok: false, error: "GPX file is empty or too short." };
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) {
    return { ok: false, error: "Unsafe XML declarations are not permitted in GPX imports." };
  }

  const nameMatch = xml.match(/<trk>[\s\S]*?<name>([\s\S]*?)<\/name>/i) ?? xml.match(/<name>([\s\S]*?)<\/name>/i);
  const name = nameMatch ? nameMatch[1].replace(/<[^>]+>/g, "").trim() || "Imported Route" : "Imported Route";

  const trkptRegex = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/gi;
  const seenTs = new Set<number>();
  const points: GpsTrackPoint[] = [];
  let deduplicatedCount = 0;
  let baseTs = Date.now();
  let match: RegExpExecArray | null;

  while ((match = trkptRegex.exec(xml)) !== null) {
    if (points.length >= maxPoints) break;
    const attrs = match[1];
    const body = match[2];
    const latM = attrs.match(/\blat=["']([^"']+)["']/i);
    const lonM = attrs.match(/\blon=["']([^"']+)["']/i);
    if (!latM || !lonM) continue;

    const lat = Number(latM[1]);
    const lng = Number(lonM[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      continue;
    }

    const eleM = body.match(/<ele>([^<]+)<\/ele>/i);
    const alt = eleM && Number.isFinite(Number(eleM[1])) ? Number(eleM[1]) : undefined;
    const timeM = body.match(/<time>([^<]+)<\/time>/i);
    let ts = timeM ? Date.parse(timeM[1].trim()) : Number.NaN;
    if (!Number.isFinite(ts)) {
      baseTs += 1000;
      ts = baseTs;
    }

    if (seenTs.has(ts)) {
      deduplicatedCount += 1;
      continue;
    }
    seenTs.add(ts);
    points.push({ lat, lng, alt, ts });
  }

  if (points.length < 2) {
    return { ok: false, error: "No valid GPS trackpoints found in GPX file." };
  }

  points.sort((a, b) => a.ts - b.ts);
  const warning =
    points.length >= maxPoints
      ? `Large GPX file capped at ${maxPoints.toLocaleString()} trackpoints for performance.`
      : undefined;

  return { ok: true, name, points, deduplicatedCount, warning };
}
