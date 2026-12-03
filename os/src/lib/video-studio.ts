// StrideForge — Prompt 03 Nondestructive Fitness Video Editor, Creator Studio,
// 20-Template Telemetry Overlay Library, Privacy-Redacted Original Route Graphics,
// Automatic Activity Recaps, Highlights, Chapters, Captions, Teleprompter, Branding & Export Validation.

import { stripPrivacyZonesFromTrack } from "./activity-portability";
import type { PrivacyZoneCircle } from "./sports-intelligence";
import type { GpsTrackPoint, RunSession, WorkoutSession } from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Nondestructive Video Project & Multitrack Timeline Model (Sections 34–39)
// ---------------------------------------------------------------------------

export type EditorAspectRatio = "9:16" | "1:1" | "16:9" | "4:5";
export type VideoFilterPreset = "none" | "crisp" | "warm_gold" | "high_contrast" | "monochrome" | "cool_track";

export interface VideoColorAdjustments {
  preset: VideoFilterPreset;
  brightness: number; // -100 to 100 (default 0)
  contrast: number; // -100 to 100 (default 0)
  saturation: number; // -100 to 100 (default 0)
  exposure: number; // -50 to 50 (default 0)
  temperature: number; // -50 to 50 (default 0)
  tint: number; // -50 to 50 (default 0)
  vignette: number; // 0 to 100 (default 0)
  grayscale: boolean;
}

export const DEFAULT_COLOR_ADJUSTMENTS: VideoColorAdjustments = {
  preset: "none",
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  temperature: 0,
  tint: 0,
  vignette: 0,
  grayscale: false,
};

export interface TimelineClip {
  id: string;
  sourceMediaId: string;
  label: string;
  sourceDurationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  speed: number; // 0.25 to 4.0
  rotationDeg: 0 | 90 | 180 | 270;
  flipHorizontal: boolean;
  muted: boolean;
  volume: number; // 0 to 1
  fadeInSec: number;
  fadeOutSec: number;
  transitionAfter: "none" | "fade" | "crossfade" | "slide";
  activityRelativeStartMs?: number;
}

export interface TextGraphicOverlay {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
  position: "top" | "center" | "bottom";
  style: "headline" | "callout" | "exercise_tag" | "chapter_banner";
  color: string;
}

export interface AudioTrackItem {
  id: string;
  label: string;
  kind: "voiceover" | "music" | "original_mix";
  startSec: number;
  durationSec: number;
  volume: number; // 0 to 1
  duckingEnabled: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  muted: boolean;
}

export interface CaptionCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  language: string;
  draftNeedsReview?: boolean;
}

export interface VideoChapter {
  id: string;
  title: string;
  startSec: number;
  kind: "intro" | "setup" | "warmup" | "exercise" | "demo" | "mistakes" | "modifications" | "highlight" | "summary";
  exerciseId?: string;
}

export interface BystanderMaskRegion {
  id: string;
  label: string;
  xNorm: number; // 0..1
  yNorm: number; // 0..1
  wNorm: number; // 0..1
  hNorm: number; // 0..1
  blurRadiusPx: number;
  startSec: number;
  endSec: number;
}

export interface VideoProjectSnapshot {
  clips: TimelineClip[];
  textOverlays: TextGraphicOverlay[];
  audioTracks: AudioTrackItem[];
  colorAdjustments: VideoColorAdjustments;
  overlayTemplateId: OverlayTemplateId;
  syncOffsetMs: number;
}

export interface VideoProject {
  id: string;
  name: string;
  aspectRatio: EditorAspectRatio;
  clips: TimelineClip[];
  textOverlays: TextGraphicOverlay[];
  audioTracks: AudioTrackItem[];
  captions: CaptionCue[];
  chapters: VideoChapter[];
  bystanderMasks: BystanderMaskRegion[];
  colorAdjustments: VideoColorAdjustments;
  overlayTemplateId: OverlayTemplateId;
  overlayEnabled: boolean;
  overlayOpacity: number; // 0.2 to 1
  overlayUnits: "metric" | "imperial";
  showRedactedRouteOverlay: boolean;
  redactStartEndMeters: number;
  activitySessionId?: string;
  workoutSessionId?: string;
  syncOffsetMs: number;
  brandingPresetId?: string;
  undoStack: VideoProjectSnapshot[];
  redoStack: VideoProjectSnapshot[];
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export function computeClipEffectiveDurationSec(clip: TimelineClip): number {
  const span = Math.max(0.2, clip.trimEndSec - clip.trimStartSec);
  const speed = Math.max(0.25, Math.min(4, clip.speed || 1));
  return Math.round((span / speed) * 100) / 100;
}

export function computeProjectDurationSec(project: Pick<VideoProject, "clips">): number {
  const total = project.clips.reduce((acc, c) => acc + computeClipEffectiveDurationSec(c), 0);
  return Math.round(total * 100) / 100;
}

function captureSnapshot(project: VideoProject): VideoProjectSnapshot {
  return {
    clips: project.clips.map((c) => ({ ...c })),
    textOverlays: project.textOverlays.map((t) => ({ ...t })),
    audioTracks: project.audioTracks.map((a) => ({ ...a })),
    colorAdjustments: { ...project.colorAdjustments },
    overlayTemplateId: project.overlayTemplateId,
    syncOffsetMs: project.syncOffsetMs,
  };
}

function withUndo(project: VideoProject, mutate: (p: VideoProject) => Partial<VideoProject>): VideoProject {
  const snap = captureSnapshot(project);
  const nextUndo = [snap, ...project.undoStack].slice(0, 25);
  return {
    ...project,
    ...mutate(project),
    undoStack: nextUndo,
    redoStack: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createVideoProject(input: {
  id?: string;
  name: string;
  aspectRatio?: EditorAspectRatio;
  activitySessionId?: string;
  workoutSessionId?: string;
  overlayTemplateId?: OverlayTemplateId;
  clips?: TimelineClip[];
  createdAt?: string;
}): VideoProject {
  const now = input.createdAt ?? new Date().toISOString();
  return {
    id: input.id ?? uid("vproj"),
    name: input.name,
    aspectRatio: input.aspectRatio ?? "9:16",
    clips: input.clips ?? [],
    textOverlays: [],
    audioTracks: [],
    captions: [],
    chapters: [],
    bystanderMasks: [],
    colorAdjustments: { ...DEFAULT_COLOR_ADJUSTMENTS },
    overlayTemplateId: input.overlayTemplateId ?? "running_performance",
    overlayEnabled: true,
    overlayOpacity: 0.92,
    overlayUnits: "metric",
    showRedactedRouteOverlay: true,
    redactStartEndMeters: 200,
    activitySessionId: input.activitySessionId,
    workoutSessionId: input.workoutSessionId,
    syncOffsetMs: 0,
    undoStack: [],
    redoStack: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function trimTimelineClip(
  project: VideoProject,
  clipId: string,
  trimStartSec: number,
  trimEndSec: number,
): VideoProject {
  return withUndo(project, (p) => ({
    clips: p.clips.map((c) => {
      if (c.id !== clipId) return c;
      const safeStart = Math.max(0, Math.min(trimStartSec, c.sourceDurationSec - 0.5));
      const safeEnd = Math.max(safeStart + 0.5, Math.min(trimEndSec, c.sourceDurationSec));
      return { ...c, trimStartSec: Math.round(safeStart * 10) / 10, trimEndSec: Math.round(safeEnd * 10) / 10 };
    }),
  }));
}

export function splitTimelineClip(project: VideoProject, clipId: string, splitAtSourceSec: number): VideoProject {
  const idx = project.clips.findIndex((c) => c.id === clipId);
  if (idx < 0) return project;
  const target = project.clips[idx];
  if (splitAtSourceSec <= target.trimStartSec + 0.4 || splitAtSourceSec >= target.trimEndSec - 0.4) {
    return project;
  }
  const splitPoint = Math.round(splitAtSourceSec * 10) / 10;
  const left: TimelineClip = { ...target, trimEndSec: splitPoint, label: `${target.label} (A)` };
  const right: TimelineClip = {
    ...target,
    id: uid("clip"),
    trimStartSec: splitPoint,
    label: `${target.label} (B)`,
    activityRelativeStartMs:
      target.activityRelativeStartMs !== undefined
        ? Math.round(target.activityRelativeStartMs + (splitPoint - target.trimStartSec) * 1000)
        : undefined,
  };
  return withUndo(project, (p) => ({
    clips: [...p.clips.slice(0, idx), left, right, ...p.clips.slice(idx + 1)],
  }));
}

export function reorderTimelineClips(project: VideoProject, fromIndex: number, toIndex: number): VideoProject {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= project.clips.length ||
    toIndex >= project.clips.length ||
    fromIndex === toIndex
  ) {
    return project;
  }
  return withUndo(project, (p) => {
    const next = [...p.clips];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return { clips: next };
  });
}

export function duplicateTimelineClip(project: VideoProject, clipId: string): VideoProject {
  const idx = project.clips.findIndex((c) => c.id === clipId);
  if (idx < 0) return project;
  const copy: TimelineClip = {
    ...project.clips[idx],
    id: uid("clip"),
    label: `${project.clips[idx].label} copy`,
  };
  return withUndo(project, (p) => ({
    clips: [...p.clips.slice(0, idx + 1), copy, ...p.clips.slice(idx + 1)],
  }));
}

export function deleteTimelineClip(project: VideoProject, clipId: string): VideoProject {
  return withUndo(project, (p) => ({
    clips: p.clips.filter((c) => c.id !== clipId),
  }));
}

export function mergeAdjacentClips(project: VideoProject, firstIndex: number): VideoProject {
  if (firstIndex < 0 || firstIndex >= project.clips.length - 1) return project;
  const a = project.clips[firstIndex];
  const b = project.clips[firstIndex + 1];
  const merged: TimelineClip = {
    ...a,
    label: `${a.label} + ${b.label}`,
    sourceDurationSec: Math.round((a.sourceDurationSec + b.sourceDurationSec) * 10) / 10,
    trimEndSec: Math.round((a.trimEndSec + (b.trimEndSec - b.trimStartSec)) * 10) / 10,
  };
  return withUndo(project, (p) => ({
    clips: [...p.clips.slice(0, firstIndex), merged, ...p.clips.slice(firstIndex + 2)],
  }));
}

export function setClipSpeed(project: VideoProject, clipId: string, speed: number): VideoProject {
  const clamped = Math.max(0.25, Math.min(4, Math.round(speed * 100) / 100));
  return withUndo(project, (p) => ({
    clips: p.clips.map((c) => (c.id === clipId ? { ...c, speed: clamped } : c)),
  }));
}

export function applyColorAdjustments(
  project: VideoProject,
  patch: Partial<VideoColorAdjustments>,
): VideoProject {
  return withUndo(project, (p) => ({
    colorAdjustments: { ...p.colorAdjustments, ...patch },
  }));
}

export function undoProjectEdit(project: VideoProject): VideoProject {
  if (project.undoStack.length === 0) return project;
  const [prev, ...restUndo] = project.undoStack;
  const currentSnap = captureSnapshot(project);
  return {
    ...project,
    ...prev,
    undoStack: restUndo,
    redoStack: [currentSnap, ...project.redoStack].slice(0, 25),
    updatedAt: new Date().toISOString(),
  };
}

export function redoProjectEdit(project: VideoProject): VideoProject {
  if (project.redoStack.length === 0) return project;
  const [next, ...restRedo] = project.redoStack;
  const currentSnap = captureSnapshot(project);
  return {
    ...project,
    ...next,
    undoStack: [currentSnap, ...project.undoStack].slice(0, 25),
    redoStack: restRedo,
    updatedAt: new Date().toISOString(),
  };
}

export function buildCssFilterFromAdjustments(adj: VideoColorAdjustments): string {
  const b = 1 + adj.brightness / 100 + adj.exposure / 100;
  const c = 1 + adj.contrast / 100;
  const s = adj.grayscale ? 0 : Math.max(0, 1 + adj.saturation / 100);
  const sepia = adj.preset === "warm_gold" || adj.temperature > 15 ? Math.min(0.4, Math.max(0.12, adj.temperature / 120)) : 0;
  const hue = Math.round(adj.tint * 0.6 + (adj.preset === "cool_track" ? -12 : 0));
  const extraContrast = adj.preset === "high_contrast" ? 0.2 : adj.preset === "crisp" ? 0.1 : 0;
  const mono = adj.preset === "monochrome" || adj.grayscale ? 1 : 0;
  return `brightness(${b.toFixed(2)}) contrast(${(c + extraContrast).toFixed(2)}) saturate(${s.toFixed(2)}) sepia(${sepia.toFixed(2)}) hue-rotate(${hue}deg) grayscale(${mono})`;
}

// ---------------------------------------------------------------------------
// 2. 20 Genuinely Distinct Fitness Telemetry Overlay Templates (Section 44)
// ---------------------------------------------------------------------------

export type OverlayTemplateId =
  | "minimal_stats"
  | "sports_broadcast"
  | "running_performance"
  | "cycling_pro"
  | "strength_power"
  | "trainer_education"
  | "social_vertical_916"
  | "cinematic_letterbox"
  | "route_focused"
  | "hr_zone_ribbon"
  | "race_split_telemetry"
  | "pr_celebration"
  | "cadence_power_meter"
  | "tempo_metronome"
  | "elevation_climber"
  | "interval_countdown"
  | "trail_explorer"
  | "indoor_erg"
  | "comparison_split"
  | "clean_watermark";

export type AnimatedGraphicKind =
  | "speedometer"
  | "pace_gauge"
  | "hr_gauge"
  | "distance_counter"
  | "elevation_chart"
  | "route_trace"
  | "progress_bar"
  | "rep_counter";

export interface OverlayTemplateSpec {
  id: OverlayTemplateId;
  name: string;
  category: "running" | "cycling" | "strength" | "creator" | "broadcast" | "trainer";
  layoutGeometry: "bottom_bar" | "top_ticker" | "corner_hud" | "split_card" | "letterbox" | "vertical_stack" | "minimal_corner";
  accentHex: string;
  fields: ("distance" | "pace" | "speed" | "duration" | "elevation" | "heart_rate" | "cadence" | "power" | "reps" | "set" | "calories" | "date" | "exercise")[];
  graphics: AnimatedGraphicKind[];
  description: string;
}

export const OVERLAY_TEMPLATE_LIBRARY: OverlayTemplateSpec[] = [
  {
    id: "minimal_stats",
    name: "Minimal Stats",
    category: "creator",
    layoutGeometry: "minimal_corner",
    accentHex: "#F59E0B",
    fields: ["distance", "pace", "duration"],
    graphics: ["distance_counter"],
    description: "Clean unboxed typography in bottom-left corner with subtle gradient scrim.",
  },
  {
    id: "sports_broadcast",
    name: "Sports Broadcast Lower-Third",
    category: "broadcast",
    layoutGeometry: "bottom_bar",
    accentHex: "#EAB308",
    fields: ["distance", "pace", "duration", "heart_rate", "elevation"],
    graphics: ["progress_bar", "route_trace"],
    description: "Live sports broadcast telemetry bar with split progress track.",
  },
  {
    id: "running_performance",
    name: "Running Performance",
    category: "running",
    layoutGeometry: "corner_hud",
    accentHex: "#F97316",
    fields: ["distance", "pace", "cadence", "heart_rate", "duration"],
    graphics: ["pace_gauge", "route_trace"],
    description: "Tabular pace gauge, cadence spm, and privacy-redacted route trace.",
  },
  {
    id: "cycling_pro",
    name: "Cycling Pro Telemetry",
    category: "cycling",
    layoutGeometry: "bottom_bar",
    accentHex: "#38BDF8",
    fields: ["speed", "power", "cadence", "elevation", "distance"],
    graphics: ["speedometer", "elevation_chart", "route_trace"],
    description: "Speedometer arc, elevation profile ribbon, and power/cadence stack.",
  },
  {
    id: "strength_power",
    name: "Strength & Set Counter",
    category: "strength",
    layoutGeometry: "corner_hud",
    accentHex: "#F59E0B",
    fields: ["exercise", "set", "reps", "duration"],
    graphics: ["rep_counter", "progress_bar"],
    description: "Clean exercise header with synchronized rep counter and set progress bar.",
  },
  {
    id: "trainer_education",
    name: "Trainer Education Frame",
    category: "trainer",
    layoutGeometry: "top_ticker",
    accentHex: "#10B981",
    fields: ["exercise", "reps", "duration"],
    graphics: ["progress_bar"],
    description: "Top coaching cue banner leaving center body framing completely unobstructed.",
  },
  {
    id: "social_vertical_916",
    name: "Social Vertical 9:16",
    category: "creator",
    layoutGeometry: "vertical_stack",
    accentHex: "#F59E0B",
    fields: ["distance", "pace", "duration", "calories"],
    graphics: ["route_trace", "distance_counter"],
    description: "Safe-area vertical layout built for Reels, Shorts, and TikTok feeds.",
  },
  {
    id: "cinematic_letterbox",
    name: "Cinematic Letterbox",
    category: "creator",
    layoutGeometry: "letterbox",
    accentHex: "#E2E8F0",
    fields: ["distance", "duration", "elevation", "date"],
    graphics: ["progress_bar"],
    description: "Widescreen 2.35:1 matte bars with ultra-clean tabular metadata in bottom matte.",
  },
  {
    id: "route_focused",
    name: "Route-Focused Canvas",
    category: "running",
    layoutGeometry: "split_card",
    accentHex: "#34D399",
    fields: ["distance", "elevation", "pace", "duration"],
    graphics: ["route_trace", "elevation_chart"],
    description: "Prominent animated privacy-redacted GPS route trace with live position marker.",
  },
  {
    id: "hr_zone_ribbon",
    name: "Heart Rate Zone Ribbon",
    category: "broadcast",
    layoutGeometry: "top_ticker",
    accentHex: "#FB7185",
    fields: ["heart_rate", "pace", "duration", "calories"],
    graphics: ["hr_gauge", "progress_bar"],
    description: "Live BPM gauge & zone bar (renders only when real HR telemetry exists).",
  },
  {
    id: "race_split_telemetry",
    name: "Race Split Telemetry",
    category: "running",
    layoutGeometry: "bottom_bar",
    accentHex: "#FBBF24",
    fields: ["distance", "pace", "duration"],
    graphics: ["pace_gauge", "distance_counter"],
    description: "Race clock style cumulative distance & split pace strip.",
  },
  {
    id: "pr_celebration",
    name: "PR Milestone Banner",
    category: "creator",
    layoutGeometry: "split_card",
    accentHex: "#F59E0B",
    fields: ["distance", "pace", "duration", "date"],
    graphics: ["route_trace", "progress_bar"],
    description: "Clean editorial highlight card showcasing verified activity totals and route.",
  },
  {
    id: "cadence_power_meter",
    name: "Cadence & Power Meter",
    category: "cycling",
    layoutGeometry: "corner_hud",
    accentHex: "#60A5FA",
    fields: ["power", "cadence", "speed", "heart_rate"],
    graphics: ["speedometer", "hr_gauge"],
    description: "Dual numeric meter designed for cycling climbs and smart trainer clips.",
  },
  {
    id: "tempo_metronome",
    name: "Strength Tempo & ROM",
    category: "strength",
    layoutGeometry: "bottom_bar",
    accentHex: "#A78BFA",
    fields: ["exercise", "reps", "set", "duration"],
    graphics: ["rep_counter"],
    description: "Displays eccentric/concentric tempo and rep count during technique clips.",
  },
  {
    id: "elevation_climber",
    name: "Elevation Climber Profile",
    category: "cycling",
    layoutGeometry: "bottom_bar",
    accentHex: "#2DD4BF",
    fields: ["elevation", "distance", "speed", "duration"],
    graphics: ["elevation_chart", "route_trace"],
    description: "Full-width gradient-filled elevation silhouette with live climb progress.",
  },
  {
    id: "interval_countdown",
    name: "HIIT & Interval Timer",
    category: "strength",
    layoutGeometry: "top_ticker",
    accentHex: "#FB923C",
    fields: ["exercise", "duration", "heart_rate", "reps"],
    graphics: ["progress_bar", "rep_counter"],
    description: "High-contrast interval progress bar across top edge.",
  },
  {
    id: "trail_explorer",
    name: "Trail Explorer Stamp",
    category: "running",
    layoutGeometry: "corner_hud",
    accentHex: "#4ADE80",
    fields: ["distance", "elevation", "duration", "date"],
    graphics: ["route_trace", "elevation_chart"],
    description: "Topographic-inspired minimal route trace & elevation gain stamp.",
  },
  {
    id: "indoor_erg",
    name: "Indoor Erg & Treadmill",
    category: "broadcast",
    layoutGeometry: "bottom_bar",
    accentHex: "#F472B6",
    fields: ["duration", "pace", "heart_rate", "calories"],
    graphics: ["hr_gauge", "progress_bar"],
    description: "Designed for indoor treadmill, rower, and bike erg sessions without GPS map.",
  },
  {
    id: "comparison_split",
    name: "Technique Comparison Bar",
    category: "trainer",
    layoutGeometry: "top_ticker",
    accentHex: "#94A3B8",
    fields: ["exercise", "reps", "date"],
    graphics: ["progress_bar"],
    description: "Side-by-side label header with session dates and comparable camera metadata.",
  },
  {
    id: "clean_watermark",
    name: "Clean Branding Only",
    category: "trainer",
    layoutGeometry: "minimal_corner",
    accentHex: "#D4D4D8",
    fields: ["date"],
    graphics: [],
    description: "Subtle unobtrusive trainer/creator handle stamp with zero metric clutter.",
  },
];

export function getOverlayTemplate(id: OverlayTemplateId): OverlayTemplateSpec {
  return OVERLAY_TEMPLATE_LIBRARY.find((t) => t.id === id) ?? OVERLAY_TEMPLATE_LIBRARY[0];
}

// ---------------------------------------------------------------------------
// 3. Original Privacy-Redacted Route Overlay Geometry (Sections 46 & 145)
//    ZERO Google Maps restricted tiles embedded in exported videos!
// ---------------------------------------------------------------------------

export interface RedactedRouteOverlayGeometry {
  normalizedPoints: { x: number; y: number }[];
  svgPathD: string;
  currentMarker: { x: number; y: number } | null;
  removedByPrivacyZones: number;
  removedByStartEndTrim: number;
  redactedDistanceKm: number;
  usesOriginalCanvasVectorOnly: true;
}

export function buildRedactedRouteOverlay(params: {
  routePoints: GpsTrackPoint[];
  privacyZones?: PrivacyZoneCircle[];
  startEndTrimMeters?: number;
  progressFraction?: number; // 0..1
  width?: number;
  height?: number;
  padding?: number;
}): RedactedRouteOverlayGeometry {
  const width = params.width ?? 160;
  const height = params.height ?? 100;
  const pad = params.padding ?? 12;

  const redacted = stripPrivacyZonesFromTrack(params.routePoints, {
    privacyZones: params.privacyZones,
    startEndTrimMeters: params.startEndTrimMeters ?? 0,
  });

  if (redacted.points.length < 2) {
    return {
      normalizedPoints: [],
      svgPathD: "",
      currentMarker: null,
      removedByPrivacyZones: redacted.removedByZonesCount,
      removedByStartEndTrim: redacted.removedByStartEndTrimCount,
      redactedDistanceKm: redacted.redactedDistanceKm,
      usesOriginalCanvasVectorOnly: true,
    };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of redacted.points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const latSpan = Math.max(0.0001, maxLat - minLat);
  const lngSpan = Math.max(0.0001, maxLng - minLng);
  const innerW = Math.max(10, width - pad * 2);
  const innerH = Math.max(10, height - pad * 2);

  const normalizedPoints = redacted.points.map((p) => ({
    x: Math.round((pad + ((p.lng - minLng) / lngSpan) * innerW) * 10) / 10,
    y: Math.round((pad + (1 - (p.lat - minLat) / latSpan) * innerH) * 10) / 10,
  }));

  const svgPathD = normalizedPoints
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x} ${pt.y}`)
    .join(" ");

  const frac = Math.max(0, Math.min(1, params.progressFraction ?? 1));
  const idx = Math.min(normalizedPoints.length - 1, Math.floor(frac * (normalizedPoints.length - 1)));

  return {
    normalizedPoints,
    svgPathD,
    currentMarker: normalizedPoints[idx] ?? null,
    removedByPrivacyZones: redacted.removedByZonesCount,
    removedByStartEndTrim: redacted.removedByStartEndTrimCount,
    redactedDistanceKm: redacted.redactedDistanceKm,
    usesOriginalCanvasVectorOnly: true,
  };
}

// ---------------------------------------------------------------------------
// 4. Automatic Activity Recaps, Highlights & Chapters (Sections 47–49)
// ---------------------------------------------------------------------------

export type RecapDurationPresetSec = 15 | 30 | 60 | 90 | 180;

export interface HighlightMoment {
  id: string;
  label: string;
  kind: "start" | "fastest_split" | "elevation_peak" | "finish" | "heavy_set" | "pr_moment";
  activityRelativeSec: number;
  summaryMetric: string;
}

export function detectActivityHighlights(
  run?: RunSession,
  workout?: WorkoutSession,
): HighlightMoment[] {
  const highlights: HighlightMoment[] = [];

  if (run) {
    highlights.push({
      id: uid("hl"),
      label: "Activity Launch",
      kind: "start",
      activityRelativeSec: 0,
      summaryMetric: `${run.distanceKm.toFixed(2)} km · ${run.durationMin} min`,
    });

    if (run.splits && run.splits.length > 0) {
      const fastest = [...run.splits].sort((a, b) => a.paceSecPerKm - b.paceSecPerKm)[0];
      const elapsedBefore = run.splits
        .filter((s) => s.km < fastest.km)
        .reduce((acc, s) => acc + s.splitSec, 0);
      const mins = Math.floor(fastest.paceSecPerKm / 60);
      const secs = Math.round(fastest.paceSecPerKm % 60);
      highlights.push({
        id: uid("hl"),
        label: `Fastest Split (Km ${fastest.km})`,
        kind: "fastest_split",
        activityRelativeSec: elapsedBefore,
        summaryMetric: `${mins}:${String(secs).padStart(2, "0")} /km`,
      });
    }

    if (run.elevationGainM && run.elevationGainM >= 15) {
      highlights.push({
        id: uid("hl"),
        label: "Climb Highlight",
        kind: "elevation_peak",
        activityRelativeSec: Math.round((run.durationMin * 60) * 0.55),
        summaryMetric: `+${Math.round(run.elevationGainM)} m gain`,
      });
    }

    highlights.push({
      id: uid("hl"),
      label: "Finish Line",
      kind: "finish",
      activityRelativeSec: Math.max(10, Math.round(run.durationMin * 60) - 10),
      summaryMetric: `${run.distanceKm.toFixed(2)} km completed`,
    });
  }

  if (workout?.setLogs?.length) {
    let bestVol = 0;
    let bestEx = "";
    workout.setLogs.forEach((log, idx) => {
      const vol = log.sets.reduce((s, x) => s + (x.done ? x.reps * Math.max(1, x.weightKg) : 0), 0);
      if (vol > bestVol) {
        bestVol = vol;
        bestEx = log.exerciseId;
      }
      if (idx === 0) {
        highlights.push({
          id: uid("hl"),
          label: `Opening Block (${log.exerciseId})`,
          kind: "start",
          activityRelativeSec: 0,
          summaryMetric: `${log.sets.length} sets logged`,
        });
      }
    });
    if (bestEx) {
      highlights.push({
        id: uid("hl"),
        label: `Top Working Block (${bestEx})`,
        kind: "heavy_set",
        activityRelativeSec: Math.round((workout.minutes * 60) * 0.5),
        summaryMetric: bestVol > 0 ? `${Math.round(bestVol)} kg·reps` : "Peak set",
      });
    }
  }

  return highlights;
}

export function generateAutoVideoChapters(params: {
  mode: "workout" | "tutorial" | "activity";
  workout?: WorkoutSession;
  run?: RunSession;
  totalDurationSec: number;
}): VideoChapter[] {
  const total = Math.max(10, params.totalDurationSec);

  if (params.mode === "tutorial") {
    return [
      { id: uid("ch"), title: "Intro & Target Outcome", startSec: 0, kind: "intro" },
      { id: uid("ch"), title: "Setup & Stance", startSec: Math.round(total * 0.12), kind: "setup" },
      { id: uid("ch"), title: "Movement Demonstration", startSec: Math.round(total * 0.28), kind: "demo" },
      { id: uid("ch"), title: "Common Mistakes to Avoid", startSec: Math.round(total * 0.58), kind: "mistakes" },
      { id: uid("ch"), title: "Regressions & Modifications", startSec: Math.round(total * 0.78), kind: "modifications" },
      { id: uid("ch"), title: "Summary & Next Cue", startSec: Math.round(total * 0.9), kind: "summary" },
    ];
  }

  if (params.mode === "workout" && params.workout?.setLogs?.length) {
    const count = params.workout.setLogs.length;
    const step = total / Math.max(1, count + 1);
    const chapters: VideoChapter[] = [
      { id: uid("ch"), title: "Warm-up & Intro", startSec: 0, kind: "warmup" },
    ];
    params.workout.setLogs.forEach((log, i) => {
      chapters.push({
        id: uid("ch"),
        title: `Exercise ${i + 1}: ${log.exerciseId}`,
        startSec: Math.round((i + 1) * step),
        kind: "exercise",
        exerciseId: log.exerciseId,
      });
    });
    return chapters;
  }

  const highlights = detectActivityHighlights(params.run, params.workout);
  if (highlights.length === 0) {
    return [
      { id: uid("ch"), title: "Intro", startSec: 0, kind: "intro" },
      { id: uid("ch"), title: "Main Effort", startSec: Math.round(total * 0.3), kind: "highlight" },
      { id: uid("ch"), title: "Summary", startSec: Math.round(total * 0.8), kind: "summary" },
    ];
  }

  return highlights.map((h, i) => ({
    id: uid("ch"),
    title: h.label,
    startSec: Math.round((i / highlights.length) * total),
    kind: h.kind === "start" ? "intro" : h.kind === "finish" ? "summary" : "highlight",
  }));
}

export function generateActivityRecapProject(params: {
  run: RunSession;
  durationPresetSec: RecapDurationPresetSec;
  sourceClips?: { id: string; label: string; durationSec: number; activityRelativeStartMs?: number }[];
  aspectRatio?: EditorAspectRatio;
}): VideoProject {
  const targetSec = params.durationPresetSec;
  const highlights = detectActivityHighlights(params.run);
  const clipCount = Math.max(1, Math.min(4, params.sourceClips?.length || highlights.length || 3));
  const perClipSec = Math.max(3, Math.round((targetSec / clipCount) * 10) / 10);

  const clips: TimelineClip[] =
    params.sourceClips && params.sourceClips.length > 0
      ? params.sourceClips.slice(0, 6).map((src, i) => {
          const trimEnd = Math.min(src.durationSec, perClipSec);
          return {
            id: uid("clip"),
            sourceMediaId: src.id,
            label: src.label || `Clip ${i + 1}`,
            sourceDurationSec: Math.max(3, src.durationSec),
            trimStartSec: 0,
            trimEndSec: Math.max(1, trimEnd),
            speed: 1,
            rotationDeg: 0,
            flipHorizontal: false,
            muted: false,
            volume: 0.85,
            fadeInSec: i === 0 ? 0.5 : 0.2,
            fadeOutSec: 0.3,
            transitionAfter: "crossfade",
            activityRelativeStartMs: src.activityRelativeStartMs ?? i * perClipSec * 1000,
          };
        })
      : highlights.slice(0, clipCount).map((hl, i) => ({
          id: uid("clip"),
          sourceMediaId: `telemetry-card-${params.run.id}-${i + 1}`,
          label: hl.label,
          sourceDurationSec: perClipSec,
          trimStartSec: 0,
          trimEndSec: perClipSec,
          speed: 1,
          rotationDeg: 0,
          flipHorizontal: false,
          muted: true,
          volume: 0,
          fadeInSec: 0.4,
          fadeOutSec: 0.4,
          transitionAfter: "crossfade",
          activityRelativeStartMs: hl.activityRelativeSec * 1000,
        }));

  const proj = createVideoProject({
    name: `${params.run.distanceKm.toFixed(1)} km Recap (${targetSec}s)`,
    aspectRatio: params.aspectRatio ?? "9:16",
    activitySessionId: params.run.id,
    overlayTemplateId: "running_performance",
    clips,
  });

  proj.chapters = generateAutoVideoChapters({
    mode: "activity",
    run: params.run,
    totalDurationSec: computeProjectDurationSec(proj),
  });

  proj.textOverlays = [
    {
      id: uid("txt"),
      text: `${params.run.distanceKm.toFixed(2)} km · ${params.run.durationMin} min`,
      startSec: 0,
      endSec: Math.min(4, targetSec),
      position: "top",
      style: "headline",
      color: "#F8FAFC",
    },
  ];

  return proj;
}

// ---------------------------------------------------------------------------
// 5. Captions & Subtitles (.srt / .vtt Import & Export) (Sections 50–51)
// ---------------------------------------------------------------------------

function formatSrtTimestamp(sec: number): string {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(r).padStart(3, "0")}`;
}

function formatVttTimestamp(sec: number): string {
  return formatSrtTimestamp(sec).replace(",", ".");
}

export function serializeSrtCaptions(cues: CaptionCue[]): string {
  return [...cues]
    .sort((a, b) => a.startSec - b.startSec)
    .map(
      (c, i) =>
        `${i + 1}\n${formatSrtTimestamp(c.startSec)} --> ${formatSrtTimestamp(c.endSec)}\n${c.text.trim()}`,
    )
    .join("\n\n");
}

export function serializeVttCaptions(cues: CaptionCue[]): string {
  const body = [...cues]
    .sort((a, b) => a.startSec - b.startSec)
    .map(
      (c) =>
        `${formatVttTimestamp(c.startSec)} --> ${formatVttTimestamp(c.endSec)}\n${c.text.trim()}`,
    )
    .join("\n\n");
  return `WEBVTT\n\n${body}`;
}

export function parseSrtCaptions(raw: string, language = "en"): CaptionCue[] {
  const blocks = raw.replace(/\r/g, "").trim().split(/\n\n+/);
  const cues: CaptionCue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx < 0) continue;
    const [startRaw, endRaw] = lines[timeLineIdx].split("-->").map((s) => s.trim());
    const parseTs = (t: string): number => {
      const m = t.match(/(\d+):(\d+):(\d+)[,.](\d+)/);
      if (!m) return 0;
      return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
    };
    const text = lines.slice(timeLineIdx + 1).join(" ").trim();
    if (!text) continue;
    cues.push({
      id: uid("cap"),
      startSec: Math.round(parseTs(startRaw) * 100) / 100,
      endSec: Math.round(parseTs(endRaw) * 100) / 100,
      text,
      language,
    });
  }
  return cues;
}

// ---------------------------------------------------------------------------
// 6. Controlled AI Video Assistant (Section 52 — Strictly Grounded, Zero Fabrication)
// ---------------------------------------------------------------------------

export interface VideoAssistantSuggestion {
  suggestedTitle: string;
  suggestedDescription: string;
  suggestedOverlayTemplate: OverlayTemplateId;
  suggestedChapters: VideoChapter[];
  groundedFactsUsed: string[];
  requiresUserReview: true;
}

export function suggestVideoMetadataFromVerifiedData(params: {
  run?: RunSession;
  workout?: WorkoutSession;
  durationSec: number;
}): VideoAssistantSuggestion {
  const facts: string[] = [];
  let title = "Fitness Session Highlight";
  let template: OverlayTemplateId = "minimal_stats";

  if (params.run) {
    const paceSec = params.run.distanceKm > 0 ? Math.round((params.run.durationMin * 60) / params.run.distanceKm) : 0;
    const paceStr = paceSec > 0 ? `${Math.floor(paceSec / 60)}:${String(paceSec % 60).padStart(2, "0")}/km` : "paced";
    facts.push(`Recorded distance: ${params.run.distanceKm.toFixed(2)} km`);
    facts.push(`Recorded duration: ${params.run.durationMin} min`);
    if (params.run.elevationGainM) facts.push(`Elevation gain: +${Math.round(params.run.elevationGainM)} m`);
    if (params.run.avgHeartRateBpm) facts.push(`Average HR: ${Math.round(params.run.avgHeartRateBpm)} bpm`);
    title = `${params.run.distanceKm.toFixed(1)} km ${params.run.activityType ?? "Run"} (${paceStr})`;
    template = params.run.activityType === "cycle" ? "cycling_pro" : "running_performance";
  } else if (params.workout) {
    facts.push(`Workout: ${params.workout.title}`);
    facts.push(`Duration: ${params.workout.minutes} min`);
    facts.push(`Blocks completed: ${params.workout.blocksDone}/${params.workout.blocksTotal}`);
    if (params.workout.totalVolumeKg) facts.push(`Volume logged: ${params.workout.totalVolumeKg} kg`);
    title = `${params.workout.title} — Session Clip`;
    template = "strength_power";
  } else {
    facts.push("No linked GPS or workout session selected — keeping copy strictly neutral.");
  }

  const suggestedDescription =
    facts.length > 0
      ? `Verified session summary: ${facts.join(" · ")}. Review and edit before sharing.`
      : "Recorded training clip. Add your own coaching notes before publishing.";

  return {
    suggestedTitle: title,
    suggestedDescription,
    suggestedOverlayTemplate: template,
    suggestedChapters: generateAutoVideoChapters({
      mode: params.run ? "activity" : params.workout ? "workout" : "tutorial",
      run: params.run,
      workout: params.workout,
      totalDurationSec: params.durationSec,
    }),
    groundedFactsUsed: facts,
    requiresUserReview: true,
  };
}

// ---------------------------------------------------------------------------
// 7. Teleprompter, Trainer Branding & Social Export Presets (Sections 53–58)
// ---------------------------------------------------------------------------

export interface TeleprompterScript {
  id: string;
  title: string;
  body: string;
  scrollSpeedPxPerSec: number;
  fontSizePx: number;
  mirrorHorizontal: boolean;
  opacity: number;
  updatedAt: string;
}

export interface TrainerBrandingPreset {
  id: string;
  brandName: string;
  handle: string;
  accentHex: string;
  watermarkPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  introBannerText: string;
  outroCtaText: string;
  showWatermark: boolean;
}

export interface SocialExportPreset {
  id: string;
  label: string;
  platform: string;
  aspectRatio: EditorAspectRatio;
  width: number;
  height: number;
  maxRecommendedDurationSec: number;
  recommendedFps: 30 | 60;
  notes: string;
}

export const SOCIAL_EXPORT_PRESETS: SocialExportPreset[] = [
  {
    id: "tiktok_916",
    label: "TikTok (9:16)",
    platform: "TikTok",
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    maxRecommendedDurationSec: 180,
    recommendedFps: 30,
    notes: "Vertical full-screen; keeps telemetry inside center safe frame.",
  },
  {
    id: "ig_reels_916",
    label: "Instagram Reels (9:16)",
    platform: "Instagram Reels",
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    maxRecommendedDurationSec: 90,
    recommendedFps: 30,
    notes: "9:16 vertical export with bottom caption clearance.",
  },
  {
    id: "yt_shorts_916",
    label: "YouTube Shorts (9:16)",
    platform: "YouTube Shorts",
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    maxRecommendedDurationSec: 60,
    recommendedFps: 30,
    notes: "Up to 60s vertical highlight format.",
  },
  {
    id: "yt_landscape_169",
    label: "YouTube Landscape (16:9)",
    platform: "YouTube",
    aspectRatio: "16:9",
    width: 1920,
    height: 1080,
    maxRecommendedDurationSec: 1800,
    recommendedFps: 30,
    notes: "Full HD horizontal format ideal for tutorials and long run recaps.",
  },
  {
    id: "feed_square_11",
    label: "Square Feed (1:1)",
    platform: "Instagram / Facebook",
    aspectRatio: "1:1",
    width: 1080,
    height: 1080,
    maxRecommendedDurationSec: 120,
    recommendedFps: 30,
    notes: "Balanced square frame for form checks and PR posts.",
  },
  {
    id: "whatsapp_share",
    label: "WhatsApp / Telegram Fast Share",
    platform: "Messaging",
    aspectRatio: "9:16",
    width: 720,
    height: 1280,
    maxRecommendedDurationSec: 90,
    recommendedFps: 30,
    notes: "Compact 720p bitrate for quick messaging delivery to coaches or friends.",
  },
  {
    id: "local_archive",
    label: "Local Private Archive",
    platform: "On-Device Storage",
    aspectRatio: "16:9",
    width: 1280,
    height: 720,
    maxRecommendedDurationSec: 3600,
    recommendedFps: 30,
    notes: "Saves playable WebM file directly to Media Library or device Downloads.",
  },
];

export interface ExportValidationReport {
  valid: boolean;
  durationSec: number;
  preset: SocialExportPreset;
  privacyZonesApplied: boolean;
  googleMapsTilesExcluded: true;
  errors: string[];
  warnings: string[];
}

export function validateVideoExportJob(
  project: VideoProject,
  presetId: string,
): ExportValidationReport {
  const preset = SOCIAL_EXPORT_PRESETS.find((p) => p.id === presetId) ?? SOCIAL_EXPORT_PRESETS[0];
  const durationSec = computeProjectDurationSec(project);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (project.clips.length === 0) {
    errors.push("Add at least one clip or recap segment before exporting.");
  }
  if (durationSec <= 0) {
    errors.push("Total project duration must be greater than 0 seconds.");
  }
  if (durationSec > preset.maxRecommendedDurationSec) {
    warnings.push(
      `Project duration (${durationSec}s) exceeds ${preset.platform} recommended max (${preset.maxRecommendedDurationSec}s).`,
    );
  }
  if (project.showRedactedRouteOverlay && project.redactStartEndMeters < 100) {
    warnings.push("Start/end route redaction is under 100m — consider raising privacy trim before public sharing.");
  }

  return {
    valid: errors.length === 0,
    durationSec,
    preset,
    privacyZonesApplied: project.showRedactedRouteOverlay,
    googleMapsTilesExcluded: true,
    errors,
    warnings,
  };
}
