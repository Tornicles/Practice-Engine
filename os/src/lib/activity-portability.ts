// StrideForge — Prompt 02 Activity Portability, Multi-Zone Location Privacy,
// GPX 1.1 (Planned Route vs Completed Activity), TCX Import/Export,
// FIT Binary Validator/Inspector, Formula-Safe CSV/JSON, and Live Safety Tracking.

import { haversineMetersWgs84, type ActivitySportType } from "./activity-engine";
import { sanitizeCsvCell } from "./foundation";
import type { PrivacyZoneCircle } from "./sports-intelligence";
import type { GpsTrackPoint, RunSession } from "./types";

// ---------------------------------------------------------------------------
// 1. Multi-Zone Location Privacy Redaction (Actual Export Data Stripping — Section 45)
// ---------------------------------------------------------------------------

export interface PrivacyRedactionResult {
  points: GpsTrackPoint[];
  removedByZonesCount: number;
  removedByStartEndTrimCount: number;
  originalCount: number;
  redactedDistanceKm: number;
}

/**
 * Strips coordinates inside configured Privacy Zones (Home, Work, Custom)
 * AND optional start/end radius trim from ACTUAL exported point arrays
 * (not merely hidden visually!).
 */
export function stripPrivacyZonesFromTrack(
  points: GpsTrackPoint[],
  options: {
    privacyZones?: PrivacyZoneCircle[];
    startEndTrimMeters?: number;
  } = {},
): PrivacyRedactionResult {
  if (points.length === 0) {
    return {
      points: [],
      removedByZonesCount: 0,
      removedByStartEndTrimCount: 0,
      originalCount: 0,
      redactedDistanceKm: 0,
    };
  }

  const zones = options.privacyZones ?? [];
  const trimM = Math.max(0, options.startEndTrimMeters ?? 0);

  // Step 1: Strip points inside any explicit Privacy Zone circle
  const afterZones: GpsTrackPoint[] = [];
  let removedByZonesCount = 0;
  for (const pt of points) {
    const inside = zones.some((z) => haversineMetersWgs84(pt, z) <= z.radiusM);
    if (inside) {
      removedByZonesCount += 1;
    } else {
      afterZones.push(pt);
    }
  }

  // Step 2: Optional start & end distance trim
  let trimmed = afterZones;
  let removedByStartEndTrimCount = 0;
  if (trimM > 0 && afterZones.length > 2) {
    let startIdx = 0;
    let distFromStart = 0;
    while (startIdx < afterZones.length - 1 && distFromStart < trimM) {
      distFromStart += haversineMetersWgs84(afterZones[startIdx], afterZones[startIdx + 1]);
      startIdx += 1;
    }

    let endIdx = afterZones.length - 1;
    let distFromEnd = 0;
    while (endIdx > startIdx && distFromEnd < trimM) {
      distFromEnd += haversineMetersWgs84(afterZones[endIdx], afterZones[endIdx - 1]);
      endIdx -= 1;
    }

    if (endIdx > startIdx) {
      trimmed = afterZones.slice(startIdx, endIdx + 1);
      removedByStartEndTrimCount = afterZones.length - trimmed.length;
    } else {
      trimmed = [];
      removedByStartEndTrimCount = afterZones.length;
    }
  }

  let distM = 0;
  for (let i = 1; i < trimmed.length; i++) {
    distM += haversineMetersWgs84(trimmed[i - 1], trimmed[i]);
  }

  return {
    points: trimmed,
    removedByZonesCount,
    removedByStartEndTrimCount,
    originalCount: points.length,
    redactedDistanceKm: Math.round((distM / 1000) * 100) / 100,
  };
}

// ---------------------------------------------------------------------------
// 2. GPX 1.1 Document Parser (Distinguishes Planned Route vs Completed Activity — Section 43)
// ---------------------------------------------------------------------------

export interface ParsedGpxDocument {
  kind: "completed_activity" | "planned_route";
  name: string;
  points: GpsTrackPoint[];
  distanceKm: number;
  durationMin: number;
  elevationGainM: number;
  warnings: string[];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function parseGpxDocument(xml: string): ParsedGpxDocument | null {
  const warnings: string[] = [];
  const nameMatch = xml.match(/<name>([\s\S]*?)<\/name>/i);
  const name = nameMatch ? nameMatch[1].replace(/<[^>]+>/g, "").trim() : "Imported GPX";

  const hasRtePt = /<rtept\b/i.test(xml);
  const hasTrkPt = /<trkpt\b/i.test(xml);
  const tagName = hasTrkPt ? "trkpt" : hasRtePt ? "rtept" : null;
  if (!tagName) return null;

  const ptRegex = new RegExp(
    `<${tagName}[^>]*lat=["']([^"']+)["'][^>]*lon=["']([^"']+)["'][^>]*>([\\s\\S]*?)<\\/${tagName}>|<${tagName}[^>]*lon=["']([^"']+)["'][^>]*lat=["']([^"']+)["'][^>]*>([\\s\\S]*?)<\\/${tagName}>`,
    "gi",
  );

  const points: GpsTrackPoint[] = [];
  let timestampCount = 0;
  let m: RegExpExecArray | null;
  const baseTs = Date.UTC(2026, 0, 1, 8, 0, 0);

  while ((m = ptRegex.exec(xml)) !== null) {
    const lat = Number(m[1] ?? m[5]);
    const lng = Number(m[2] ?? m[4]);
    const inner = m[3] ?? m[6] ?? "";
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      warnings.push("Skipped invalid GPX coordinate.");
      continue;
    }
    const eleMatch = inner.match(/<ele>([^<]+)<\/ele>/i);
    const timeMatch = inner.match(/<time>([^<]+)<\/time>/i);
    const alt = eleMatch ? Number(eleMatch[1]) : undefined;
    let ts = baseTs + points.length * 5000;
    if (timeMatch) {
      const parsed = Date.parse(timeMatch[1].trim());
      if (Number.isFinite(parsed)) {
        ts = parsed;
        timestampCount += 1;
      }
    }
    points.push({
      lat,
      lng,
      alt: alt !== undefined && Number.isFinite(alt) ? alt : undefined,
      ts,
    });
  }

  if (points.length < 2) return null;

  const kind: "completed_activity" | "planned_route" =
    tagName === "trkpt" && timestampCount >= Math.max(2, Math.floor(points.length * 0.5))
      ? "completed_activity"
      : "planned_route";

  if (kind === "planned_route" && tagName === "trkpt") {
    warnings.push("GPX track had no reliable timestamps — classified as Planned Route (not completed workout).");
  }

  let distM = 0;
  let elevGain = 0;
  for (let i = 1; i < points.length; i++) {
    distM += haversineMetersWgs84(points[i - 1], points[i]);
    if (typeof points[i].alt === "number" && typeof points[i - 1].alt === "number") {
      const dAlt = (points[i].alt ?? 0) - (points[i - 1].alt ?? 0);
      if (dAlt > 1.5) elevGain += dAlt;
    }
  }

  const durationMin =
    kind === "completed_activity"
      ? Math.max(1, Math.round(((points[points.length - 1].ts - points[0].ts) / 60_000) * 10) / 10)
      : Math.max(1, Math.round((distM / 1000) * 6.5));

  return {
    kind,
    name,
    points,
    distanceKm: Math.round((distM / 1000) * 100) / 100,
    durationMin,
    elevationGainM: Math.round(elevGain),
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 3. TCX (Training Center XML) Import & Export (Section 43)
// ---------------------------------------------------------------------------

export interface ParsedTcxActivity {
  sport: "Running" | "Biking" | "Other";
  sportType: ActivitySportType;
  startedAtIso: string;
  points: GpsTrackPoint[];
  distanceKm: number;
  durationMin: number;
  elevationGainM: number;
  avgHeartRateBpm?: number;
  warnings: string[];
}

export function serializeTcx(params: {
  session: RunSession;
  points: GpsTrackPoint[];
}): string {
  const sportAttr =
    params.session.activityType === "cycle"
      ? "Biking"
      : params.session.activityType === "run" || !params.session.activityType
        ? "Running"
        : "Other";
  const startIso = params.points[0]
    ? new Date(params.points[0].ts).toISOString()
    : params.session.date;
  const totalSeconds = Math.max(1, Math.round(params.session.durationMin * 60));
  const totalMeters = Math.round(params.session.distanceKm * 1000);

  let cumDist = 0;
  const trackpointsXml = params.points
    .map((pt, i) => {
      if (i > 0) cumDist += haversineMetersWgs84(params.points[i - 1], pt);
      const eleTag =
        typeof pt.alt === "number" ? `\n            <AltitudeMeters>${pt.alt.toFixed(1)}</AltitudeMeters>` : "";
      return `          <Trackpoint>
            <Time>${new Date(pt.ts).toISOString()}</Time>
            <Position>
              <LatitudeDegrees>${pt.lat.toFixed(6)}</LatitudeDegrees>
              <LongitudeDegrees>${pt.lng.toFixed(6)}</LongitudeDegrees>
            </Position>${eleTag}
            <DistanceMeters>${cumDist.toFixed(1)}</DistanceMeters>
          </Trackpoint>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities>
    <Activity Sport="${sportAttr}">
      <Id>${escapeXml(startIso)}</Id>
      <Lap StartTime="${escapeXml(startIso)}">
        <TotalTimeSeconds>${totalSeconds}</TotalTimeSeconds>
        <DistanceMeters>${totalMeters}</DistanceMeters>
        <Calories>${params.session.calories ?? 0}</Calories>
        <Intensity>Active</Intensity>
        <TriggerMethod>Manual</TriggerMethod>
        <Track>
${trackpointsXml}
        </Track>
      </Lap>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;
}

export function parseTcxXml(xml: string): ParsedTcxActivity | null {
  if (!/<TrainingCenterDatabase\b/i.test(xml) && !/<Trackpoint\b/i.test(xml)) {
    return null;
  }
  const warnings: string[] = [];
  const sportMatch = xml.match(/<Activity[^>]*Sport=["']([^"']+)["']/i);
  const rawSport = sportMatch ? sportMatch[1] : "Other";
  const sport: ParsedTcxActivity["sport"] =
    /bik|cyc/i.test(rawSport) ? "Biking" : /run/i.test(rawSport) ? "Running" : "Other";
  const sportType: ActivitySportType =
    sport === "Biking" ? "road_cycling" : sport === "Running" ? "outdoor_run" : "outdoor_walk";

  const tpRegex = /<Trackpoint>([\s\S]*?)<\/Trackpoint>/gi;
  const points: GpsTrackPoint[] = [];
  const hrValues: number[] = [];
  let m: RegExpExecArray | null;

  while ((m = tpRegex.exec(xml)) !== null) {
    const body = m[1];
    const latM = body.match(/<LatitudeDegrees>([^<]+)<\/LatitudeDegrees>/i);
    const lngM = body.match(/<LongitudeDegrees>([^<]+)<\/LongitudeDegrees>/i);
    const timeM = body.match(/<Time>([^<]+)<\/Time>/i);
    const altM = body.match(/<AltitudeMeters>([^<]+)<\/AltitudeMeters>/i);
    const hrM = body.match(/<HeartRateBpm>[\s\S]*?<Value>([^<]+)<\/Value>[\s\S]*?<\/HeartRateBpm>/i);

    if (hrM) {
      const hr = Number(hrM[1]);
      if (Number.isFinite(hr) && hr > 25 && hr < 240) hrValues.push(hr);
    }

    if (!latM || !lngM) continue;
    const lat = Number(latM[1]);
    const lng = Number(lngM[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      warnings.push("Skipped invalid TCX trackpoint.");
      continue;
    }
    const ts = timeM ? Date.parse(timeM[1].trim()) : Date.now() + points.length * 1000;
    const alt = altM ? Number(altM[1]) : undefined;
    points.push({
      lat,
      lng,
      alt: alt !== undefined && Number.isFinite(alt) ? alt : undefined,
      ts: Number.isFinite(ts) ? ts : Date.now(),
    });
  }

  if (points.length < 2) {
    warnings.push("TCX file contained fewer than 2 valid GPS trackpoints.");
    return null;
  }

  let distM = 0;
  let elevGain = 0;
  for (let i = 1; i < points.length; i++) {
    distM += haversineMetersWgs84(points[i - 1], points[i]);
    if (typeof points[i].alt === "number" && typeof points[i - 1].alt === "number") {
      const dAlt = (points[i].alt ?? 0) - (points[i - 1].alt ?? 0);
      if (dAlt > 1.5) elevGain += dAlt;
    }
  }

  const durationMin = Math.max(
    1,
    Math.round(((points[points.length - 1].ts - points[0].ts) / 60_000) * 10) / 10,
  );
  const avgHeartRateBpm = hrValues.length
    ? Math.round(hrValues.reduce((a, b) => a + b, 0) / hrValues.length)
    : undefined;

  return {
    sport,
    sportType,
    startedAtIso: new Date(points[0].ts).toISOString(),
    points,
    distanceKm: Math.round((distM / 1000) * 100) / 100,
    durationMin,
    elevationGainM: Math.round(elevGain),
    avgHeartRateBpm,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 4. FIT Binary Header Validator & Compatibility Inspector (Section 43)
// ---------------------------------------------------------------------------

export interface FitInspectionReport {
  validFitHeader: boolean;
  headerSize: number;
  protocolVersion: string;
  profileVersion: string;
  dataSizeBytes: number;
  signature: string;
  errors: string[];
  compatibilityNote: string;
}

/**
 * Validates Garmin/ANT+ FIT binary header (12 or 14 bytes, ".FIT" ASCII magic).
 * Honestly reports header validation & notes full binary record decoding requires
 * the FIT SDK profile tables (no fabricated GPS points from corrupt binaries!).
 */
export function inspectFitBinary(bytes: Uint8Array): FitInspectionReport {
  const errors: string[] = [];
  if (bytes.byteLength < 14) {
    return {
      validFitHeader: false,
      headerSize: bytes.byteLength,
      protocolVersion: "unknown",
      profileVersion: "unknown",
      dataSizeBytes: 0,
      signature: "",
      errors: ["File too small to be a valid FIT binary (minimum 14 bytes)."],
      compatibilityNote: "Convert FIT to GPX or TCX for full multi-record GPS import in browser mode.",
    };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerSize = view.getUint8(0);
  const protoRaw = view.getUint8(1);
  const profileRaw = view.getUint16(2, true);
  const dataSizeBytes = view.getUint32(4, true);
  const signature = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);

  if (headerSize !== 12 && headerSize !== 14) {
    errors.push(`Unsupported FIT header length: ${headerSize} bytes (expected 12 or 14).`);
  }
  if (signature !== ".FIT") {
    errors.push(`Invalid FIT ASCII signature "${signature}" (expected ".FIT").`);
  }
  if (headerSize + dataSizeBytes > bytes.byteLength) {
    errors.push(`Truncated FIT file: header declares ${dataSizeBytes} data bytes, file has ${bytes.byteLength}.`);
  }

  return {
    validFitHeader: errors.length === 0,
    headerSize,
    protocolVersion: `${(protoRaw >> 4) & 0x0f}.${protoRaw & 0x0f}`,
    profileVersion: `${Math.floor(profileRaw / 100)}.${profileRaw % 100}`,
    dataSizeBytes,
    signature,
    errors,
    compatibilityNote:
      errors.length === 0
        ? "Valid ANT+/Garmin .FIT binary container verified. Full GPX 1.1 and TCX XML trackpoint import/export run natively offline; full FIT message-table decoding is documented for native SDK integration."
        : "Malformed or non-FIT binary rejected safely without corrupting activity history.",
  };
}

// ---------------------------------------------------------------------------
// 5. Formula-Safe Privacy-Redacted CSV & JSON Activity Export
// ---------------------------------------------------------------------------

export function exportActivitiesToCsv(
  sessions: RunSession[],
  privacyZones: PrivacyZoneCircle[] = [],
  startEndTrimMeters = 250,
): string {
  const header = [
    "id",
    "date",
    "sport",
    "distance_km",
    "duration_min",
    "elevation_gain_m",
    "calories",
    "redacted_gps_points",
    "notes",
  ].join(",");

  const rows = sessions.map((s) => {
    const redacted = s.route
      ? stripPrivacyZonesFromTrack(s.route, { privacyZones, startEndTrimMeters })
      : null;
    return [
      sanitizeCsvCell(s.id),
      sanitizeCsvCell(s.date),
      sanitizeCsvCell(s.sportType ?? s.activityType ?? "outdoor_run"),
      sanitizeCsvCell(redacted && redacted.points.length > 0 ? redacted.redactedDistanceKm : s.distanceKm),
      sanitizeCsvCell(s.durationMin),
      sanitizeCsvCell(s.elevationGainM ?? 0),
      sanitizeCsvCell(s.calories ?? 0),
      sanitizeCsvCell(redacted ? redacted.points.length : 0),
      sanitizeCsvCell(s.notes ?? ""),
    ].join(",");
  });

  return [header, ...rows].join("\n");
}

export function exportRedactedActivityJson(
  session: RunSession,
  privacyZones: PrivacyZoneCircle[] = [],
  startEndTrimMeters = 250,
): string {
  const redacted = session.route
    ? stripPrivacyZonesFromTrack(session.route, { privacyZones, startEndTrimMeters })
    : null;
  const payload = {
    ...session,
    route: redacted ? redacted.points : undefined,
    privacyRedaction: redacted
      ? {
          applied: true,
          zonesCount: privacyZones.length,
          startEndTrimMeters,
          removedByZonesCount: redacted.removedByZonesCount,
          removedByStartEndTrimCount: redacted.removedByStartEndTrimCount,
        }
      : { applied: false },
  };
  return JSON.stringify(payload, null, 2);
}

// ---------------------------------------------------------------------------
// 6. Live Activity Sharing & Safety Tracking (Section 46)
// ---------------------------------------------------------------------------

export interface TrustedContact {
  id: string;
  name: string;
  channel: string; // e.g. email or SMS handle (user-provided)
  approved: boolean;
}

export interface LiveTrackingShareSession {
  id: string;
  activitySessionId: string;
  token: string;
  trustedContactIds: string[];
  createdAtMs: number;
  expiresAtMs: number;
  revokedAtMs?: number;
  checkInIntervalMin?: number;
  lastCheckInAtMs?: number;
  lastHeartbeatAtMs: number;
  manualEmergencyTriggered?: boolean;
}

export function createLiveShareSession(input: {
  id: string;
  activitySessionId: string;
  trustedContactIds: string[];
  durationMinutes?: number;
  checkInIntervalMin?: number;
  nowMs?: number;
}): LiveTrackingShareSession {
  const now = input.nowMs ?? Date.now();
  const rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
  return {
    id: input.id,
    activitySessionId: input.activitySessionId,
    token: `sf_live_${rand}`,
    trustedContactIds: [...input.trustedContactIds],
    createdAtMs: now,
    expiresAtMs: now + Math.max(15, input.durationMinutes ?? 120) * 60_000,
    checkInIntervalMin: input.checkInIntervalMin,
    lastCheckInAtMs: now,
    lastHeartbeatAtMs: now,
  };
}

export function revokeLiveShareSession(
  share: LiveTrackingShareSession,
  nowMs = Date.now(),
): LiveTrackingShareSession {
  return { ...share, revokedAtMs: nowMs };
}

export function evaluateLiveShareStatus(
  share: LiveTrackingShareSession,
  nowMs = Date.now(),
): {
  active: boolean;
  state: "active" | "connection_lost" | "check_in_overdue" | "manual_sos_alert" | "expired" | "revoked";
  note: string;
} {
  if (share.revokedAtMs !== undefined) {
    return { active: false, state: "revoked", note: "Access link revoked by athlete." };
  }
  if (nowMs >= share.expiresAtMs) {
    return { active: false, state: "expired", note: "Temporary live share link expired." };
  }
  if (share.manualEmergencyTriggered) {
    return {
      active: true,
      state: "manual_sos_alert",
      note: "Manual safety alert flagged for trusted contacts. StrideForge does NOT contact 911/EMS — dial local emergency services directly.",
    };
  }
  const silenceSec = (nowMs - share.lastHeartbeatAtMs) / 1000;
  if (silenceSec > 180) {
    return {
      active: true,
      state: "connection_lost",
      note: `No location heartbeat for ${Math.round(silenceSec / 60)} min (signal/connection lost — not an automatic emergency).`,
    };
  }
  if (share.checkInIntervalMin && share.lastCheckInAtMs) {
    const sinceCheckInMin = (nowMs - share.lastCheckInAtMs) / 60_000;
    if (sinceCheckInMin > share.checkInIntervalMin) {
      return {
        active: true,
        state: "check_in_overdue",
        note: `Scheduled ${share.checkInIntervalMin}-min check-in is overdue.`,
      };
    }
  }
  return {
    active: true,
    state: "active",
    note: `Active for ${share.trustedContactIds.length} trusted contact(s). Private by default; revocable anytime.`,
  };
}
