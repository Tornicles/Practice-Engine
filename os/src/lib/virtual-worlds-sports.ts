// StrideForge — Prompt 04 Virtual Fitness OS:
// 12 Virtual Environments, 12 Virtual Fitness Classes, Virtual Running & Cycling OS,
// Virtual Race Engine, Competition Fairness Guards, and Multiplayer Fitness Infrastructure
// (BroadcastChannel multi-tab local sync + documented WebSocket Server-Authoritative Contract).

// ---------------------------------------------------------------------------
// 1. 12 Virtual Environments & Time-of-Day / Lighting Customization (Sections 39–41)
// ---------------------------------------------------------------------------

export type EnvironmentTimeOfDay = "morning" | "day" | "sunset" | "night";

export type VirtualEnvironmentTheme =
  | "modern_gym"
  | "home_studio"
  | "yoga_sanctuary"
  | "athletics_track"
  | "mountain_trail"
  | "coastal_run"
  | "urban_skyline"
  | "cycling_velodrome"
  | "alpine_climb"
  | "minimalist_studio"
  | "outdoor_park"
  | "training_arena";

export interface VirtualEnvironmentSpec {
  id: string;
  theme: VirtualEnvironmentTheme;
  name: string;
  category: "strength" | "mind_body" | "running" | "cycling" | "group" | "minimal";
  description: string;
  skyTop: string;
  skyHorizon: string;
  floorPrimary: string;
  floorAccent: string;
  gridLine: string;
  ambientAccent: string;
  supportsScrollingTrack: boolean;
  defaultGradePct: number;
  bundledOffline: boolean;
  assetSizeKb: number;
  highContrastSafe: boolean;
  license: string;
}

export const VIRTUAL_ENVIRONMENTS: readonly VirtualEnvironmentSpec[] = [
  {
    id: "env-modern-gym",
    theme: "modern_gym",
    name: "Modern Strength Gym",
    category: "strength",
    description: "Clean rubber-floor performance gym with warm architectural spotlights and rack silhouettes.",
    skyTop: "#111827",
    skyHorizon: "#1f2937",
    floorPrimary: "#18181b",
    floorAccent: "#27272a",
    gridLine: "rgba(245, 158, 11, 0.22)",
    ambientAccent: "#f59e0b",
    supportsScrollingTrack: false,
    defaultGradePct: 0,
    bundledOffline: true,
    assetSizeKb: 180,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-home-studio",
    theme: "home_studio",
    name: "Minimalist Home Studio",
    category: "strength",
    description: "Bright hardwood floor with soft daylight window panels for compact living-room workouts.",
    skyTop: "#1e293b",
    skyHorizon: "#334155",
    floorPrimary: "#292524",
    floorAccent: "#44403c",
    gridLine: "rgba(251, 191, 36, 0.18)",
    ambientAccent: "#38bdf8",
    supportsScrollingTrack: false,
    defaultGradePct: 0,
    bundledOffline: true,
    assetSizeKb: 140,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-yoga-sanctuary",
    theme: "yoga_sanctuary",
    name: "Calm Yoga & Mobility Sanctuary",
    category: "mind_body",
    description: "Serene cedar-toned pavilion with misty horizon gradients and quiet mat alignment grid.",
    skyTop: "#0f292c",
    skyHorizon: "#1e4b4f",
    floorPrimary: "#1d2e2e",
    floorAccent: "#2b4240",
    gridLine: "rgba(94, 234, 212, 0.18)",
    ambientAccent: "#2dd4bf",
    supportsScrollingTrack: false,
    defaultGradePct: 0,
    bundledOffline: true,
    assetSizeKb: 150,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-athletics-track",
    theme: "athletics_track",
    name: "400m Athletics Track",
    category: "running",
    description: "Laned synthetic stadium oval with distance markers for tempo runs and interval splits.",
    skyTop: "#0c1e38",
    skyHorizon: "#1e3a5f",
    floorPrimary: "#7c2d12",
    floorAccent: "#9a3412",
    gridLine: "rgba(248, 250, 252, 0.42)",
    ambientAccent: "#fb923c",
    supportsScrollingTrack: true,
    defaultGradePct: 0,
    bundledOffline: true,
    assetSizeKb: 190,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-mountain-trail",
    theme: "mountain_trail",
    name: "Mountain Ridge Trail",
    category: "running",
    description: "Rolling alpine singletrack framed by layered pine silhouettes and ridgeline elevation.",
    skyTop: "#0c1f2e",
    skyHorizon: "#1d4e68",
    floorPrimary: "#2b2620",
    floorAccent: "#3f382e",
    gridLine: "rgba(52, 211, 153, 0.22)",
    ambientAccent: "#34d399",
    supportsScrollingTrack: true,
    defaultGradePct: 4.5,
    bundledOffline: true,
    assetSizeKb: 210,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-coastal-run",
    theme: "coastal_run",
    name: "Coastal Boardwalk Run",
    category: "running",
    description: "Flat oceanfront running path with horizon water shimmer and rhythmic kilometer posts.",
    skyTop: "#0a2540",
    skyHorizon: "#0284c7",
    floorPrimary: "#334155",
    floorAccent: "#475569",
    gridLine: "rgba(125, 211, 252, 0.3)",
    ambientAccent: "#38bdf8",
    supportsScrollingTrack: true,
    defaultGradePct: 0.5,
    bundledOffline: false,
    assetSizeKb: 205,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-urban-skyline",
    theme: "urban_skyline",
    name: "City Skyline Rooftop",
    category: "group",
    description: "Architectural rooftop workout deck overlooking a clean dusk skyline for HIIT and conditioning.",
    skyTop: "#17142e",
    skyHorizon: "#3b2358",
    floorPrimary: "#1e1b2e",
    floorAccent: "#2e2947",
    gridLine: "rgba(244, 114, 182, 0.25)",
    ambientAccent: "#f472b6",
    supportsScrollingTrack: true,
    defaultGradePct: 0,
    bundledOffline: false,
    assetSizeKb: 220,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-cycling-velodrome",
    theme: "cycling_velodrome",
    name: "Indoor Cycling Velodrome",
    category: "cycling",
    description: "Banked timber sprint oval with sprinter's lane lines for cadence drills and virtual races.",
    skyTop: "#181412",
    skyHorizon: "#2e241d",
    floorPrimary: "#6b4423",
    floorAccent: "#85552c",
    gridLine: "rgba(250, 204, 21, 0.4)",
    ambientAccent: "#facc15",
    supportsScrollingTrack: true,
    defaultGradePct: 0,
    bundledOffline: true,
    assetSizeKb: 185,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-alpine-climb",
    theme: "alpine_climb",
    name: "Alpine Pass Cycling Climb",
    category: "cycling",
    description: "High-altitude switchback climb with realistic 6% gradient profile and summit markers.",
    skyTop: "#0f172a",
    skyHorizon: "#334155",
    floorPrimary: "#1f2937",
    floorAccent: "#374151",
    gridLine: "rgba(251, 191, 36, 0.32)",
    ambientAccent: "#fbbf24",
    supportsScrollingTrack: true,
    defaultGradePct: 6.2,
    bundledOffline: false,
    assetSizeKb: 230,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-minimalist-studio",
    theme: "minimalist_studio",
    name: "High-Contrast Clean Studio",
    category: "minimal",
    description: "Zero-distraction neutral backdrop engineered for biomechanical clarity and accessibility.",
    skyTop: "#090d14",
    skyHorizon: "#111827",
    floorPrimary: "#0f172a",
    floorAccent: "#1e293b",
    gridLine: "rgba(148, 163, 184, 0.25)",
    ambientAccent: "#94a3b8",
    supportsScrollingTrack: false,
    defaultGradePct: 0,
    bundledOffline: true,
    assetSizeKb: 95,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-outdoor-park",
    theme: "outdoor_park",
    name: "Sunlit Park Lawn",
    category: "group",
    description: "Open community park turf with soft tree silhouettes for bodyweight circuits and partner classes.",
    skyTop: "#0f2a24",
    skyHorizon: "#1f5947",
    floorPrimary: "#1b3a2c",
    floorAccent: "#254d3b",
    gridLine: "rgba(163, 230, 53, 0.22)",
    ambientAccent: "#a3e635",
    supportsScrollingTrack: true,
    defaultGradePct: 1.0,
    bundledOffline: false,
    assetSizeKb: 195,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
  {
    id: "env-training-arena",
    theme: "training_arena",
    name: "Championship Training Arena",
    category: "group",
    description: "Large-scale performance arena floor for group workouts, virtual races, and live challenges.",
    skyTop: "#0b1120",
    skyHorizon: "#1e293b",
    floorPrimary: "#111827",
    floorAccent: "#1f2937",
    gridLine: "rgba(56, 189, 248, 0.28)",
    ambientAccent: "#0ea5e9",
    supportsScrollingTrack: true,
    defaultGradePct: 0,
    bundledOffline: true,
    assetSizeKb: 240,
    highContrastSafe: true,
    license: "StrideForge Original Procedural Scene",
  },
];

export function getVirtualEnvironmentById(id: string): VirtualEnvironmentSpec {
  return VIRTUAL_ENVIRONMENTS.find((e) => e.id === id) ?? VIRTUAL_ENVIRONMENTS[0];
}

export function resolveEnvironmentPaletteForTime(
  env: VirtualEnvironmentSpec,
  timeOfDay: EnvironmentTimeOfDay,
): { skyTop: string; skyHorizon: string; ambientAlpha: number } {
  switch (timeOfDay) {
    case "morning":
      return { skyTop: env.skyTop, skyHorizon: "#3b526b", ambientAlpha: 0.24 };
    case "day":
      return { skyTop: env.skyTop, skyHorizon: env.skyHorizon, ambientAlpha: 0.18 };
    case "sunset":
      return { skyTop: "#27152e", skyHorizon: "#7c2d34", ambientAlpha: 0.3 };
    case "night":
      return { skyTop: "#050811", skyHorizon: "#0f172a", ambientAlpha: 0.35 };
  }
}

// ---------------------------------------------------------------------------
// 2. 12 Virtual Fitness Classes (Section 37)
// ---------------------------------------------------------------------------

export interface VirtualFitnessClass {
  id: string;
  title: string;
  category: "strength" | "hiit" | "bodyweight" | "mobility" | "yoga" | "core" | "running" | "cycling" | "beginner";
  durationMin: number;
  level: "beginner" | "intermediate" | "advanced";
  instructorAvatarId: string;
  defaultPartnerAvatarIds: string[];
  environmentId: string;
  exerciseIds: string[];
  description: string;
  usesArtificialPartners: true;
}

export const VIRTUAL_FITNESS_CLASSES: readonly VirtualFitnessClass[] = [
  {
    id: "vclass-strength-foundations",
    title: "Strength Foundations 30",
    category: "strength",
    durationMin: 30,
    level: "beginner",
    instructorAvatarId: "vav-01-strength",
    defaultPartnerAvatarIds: ["vav-17-partner-a", "vav-18-partner-b"],
    environmentId: "env-modern-gym",
    exerciseIds: ["goblet-squat", "db-press", "db-row", "rdl", "plank"],
    description: "Controlled compound strength circuit led by Marcus with 2 synchronized AI training partners.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-hiit-rooftop",
    title: "Rooftop HIIT Ignition 20",
    category: "hiit",
    durationMin: 20,
    level: "intermediate",
    instructorAvatarId: "vav-03-hiit",
    defaultPartnerAvatarIds: ["vav-17-partner-a", "vav-18-partner-b", "vav-15-sprinter"],
    environmentId: "env-urban-skyline",
    exerciseIds: ["jumping-jack", "squat", "pushup", "mountain-climber", "reverse-lunge"],
    description: "High-energy bodyweight intervals with crisp work/rest transitions and music-friendly cues.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-mobility-reset",
    title: "Desk-to-Flow Mobility 15",
    category: "mobility",
    durationMin: 15,
    level: "beginner",
    instructorAvatarId: "vav-02-mobility",
    defaultPartnerAvatarIds: ["vav-09-yoga"],
    environmentId: "env-yoga-sanctuary",
    exerciseIds: ["cat-cow", "worlds-greatest-stretch", "glute-bridge", "dead-bug"],
    description: "Hip, thoracic, and shoulder decompression flow led by Priya in the calm sanctuary.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-boxing-conditioning",
    title: "Boxing Conditioning Express",
    category: "hiit",
    durationMin: 25,
    level: "intermediate",
    instructorAvatarId: "vav-04-boxing",
    defaultPartnerAvatarIds: ["vav-18-partner-b", "vav-20-calisthenics"],
    environmentId: "env-training-arena",
    exerciseIds: ["jumping-jack", "pushup", "squat", "plank", "burpee"],
    description: "Athletic conditioning rounds combining brisk footwork drills and upper/core endurance.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-functional-home",
    title: "Functional Full-Body Home",
    category: "bodyweight",
    durationMin: 25,
    level: "beginner",
    instructorAvatarId: "vav-05-functional",
    defaultPartnerAvatarIds: ["vav-11-beginner", "vav-17-partner-a"],
    environmentId: "env-home-studio",
    exerciseIds: ["squat", "reverse-lunge", "pushup", "glute-bridge", "bird-dog"],
    description: "Zero-equipment functional patterns paced cleanly for home spaces of any size.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-kettlebell-power",
    title: "Kettlebell Hinge & Drive",
    category: "strength",
    durationMin: 30,
    level: "intermediate",
    instructorAvatarId: "vav-06-kettlebell",
    defaultPartnerAvatarIds: ["vav-01-strength", "vav-17-partner-a"],
    environmentId: "env-modern-gym",
    exerciseIds: ["kb-swing", "goblet-squat", "db-ohp", "db-row", "plank"],
    description: "Posterior-chain hinge power and overhead stability led by Bjorn.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-yoga-breath",
    title: "Evening Yoga & Breath",
    category: "yoga",
    durationMin: 20,
    level: "beginner",
    instructorAvatarId: "vav-09-yoga",
    defaultPartnerAvatarIds: ["vav-02-mobility"],
    environmentId: "env-yoga-sanctuary",
    exerciseIds: ["cat-cow", "childs-pose", "downward-dog", "glute-bridge"],
    description: "Slow restorative flow with breath pacing and reduced visual motion.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-pilates-core",
    title: "Core Alignment Pilates",
    category: "core",
    durationMin: 20,
    level: "intermediate",
    instructorAvatarId: "vav-10-pilates",
    defaultPartnerAvatarIds: ["vav-09-yoga", "vav-18-partner-b"],
    environmentId: "env-home-studio",
    exerciseIds: ["dead-bug", "plank", "side-plank", "glute-bridge", "bird-dog"],
    description: "Precision trunk stability and slow eccentric control with educational anatomy cues.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-beginner-welcome",
    title: "First-Day Friendly Starter",
    category: "beginner",
    durationMin: 15,
    level: "beginner",
    instructorAvatarId: "vav-11-beginner",
    defaultPartnerAvatarIds: ["vav-12-mentor"],
    environmentId: "env-outdoor-park",
    exerciseIds: ["squat", "incline-pushup", "glute-bridge", "bird-dog"],
    description: "Low-impact welcoming starter class with extra setup time and gentle encouragement.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-longevity-balance",
    title: "Active Longevity & Balance",
    category: "mobility",
    durationMin: 20,
    level: "beginner",
    instructorAvatarId: "vav-12-mentor",
    defaultPartnerAvatarIds: ["vav-11-beginner"],
    environmentId: "env-outdoor-park",
    exerciseIds: ["squat", "reverse-lunge", "glute-bridge", "plank"],
    description: "Joint-friendly leg strength, posture, and balance led by Arthur.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-track-intervals",
    title: "Virtual Track 400m Repeats",
    category: "running",
    durationMin: 25,
    level: "intermediate",
    instructorAvatarId: "vav-07-running",
    defaultPartnerAvatarIds: ["vav-15-sprinter", "vav-16-climber"],
    environmentId: "env-athletics-track",
    exerciseIds: ["high-knees", "jumping-jack", "reverse-lunge", "calf-raise"],
    description: "Guided track warmup and pacing blocks with Elena and AI track pacers.",
    usesArtificialPartners: true,
  },
  {
    id: "vclass-alpine-climb",
    title: "Alpine Climb Cadence Ride",
    category: "cycling",
    durationMin: 30,
    level: "advanced",
    instructorAvatarId: "vav-08-cycling",
    defaultPartnerAvatarIds: ["vav-19-peloton-rival"],
    environmentId: "env-alpine-climb",
    exerciseIds: ["squat", "plank", "glute-bridge"],
    description: "Structured seated-and-standing cadence climb led by Lucas in the Alpine Pass.",
    usesArtificialPartners: true,
  },
];

// ---------------------------------------------------------------------------
// 3. Virtual Running OS & Measurement Integrity (Sections 42–45, 66)
// ---------------------------------------------------------------------------

export type RunMeasurementSource =
  | "device_gps"
  | "ftms_treadmill"
  | "ble_footpod"
  | "step_cadence_estimate"
  | "manual_simulation";

export interface VirtualRunInput {
  source: RunMeasurementSource;
  measuredSpeedKmh?: number | null;
  cadenceSpm?: number | null;
  strideLengthM?: number;
  manualPreviewSpeedKmh?: number;
  gradePct?: number;
  dtSec: number;
}

export interface VirtualRunStepResult {
  effectiveSpeedKmh: number;
  distanceDeltaM: number;
  paceSecPerKm: number | null;
  cadenceSpm: number | null;
  isMeasuredPhysicalData: boolean;
  eligibleForVerifiedPr: boolean;
  sourceLabel: string;
  honestyDisclosure: string;
}

/**
 * Computes one tick of Virtual Running distance/speed.
 * Strictly separates measured physical sources (GPS, FTMS treadmill, BLE footpod)
 * from manual simulation preview (NEVER eligible for verified PRs or ranked leaderboards).
 */
export function computeVirtualRunStep(input: VirtualRunInput): VirtualRunStepResult {
  const dt = Math.max(0, Math.min(10, input.dtSec));
  let speedKmh = 0;
  let isMeasured = false;
  let sourceLabel = "Manual Preview Simulation";
  let honestyDisclosure =
    "Simulated preview mode — NOT measured physical running. Excluded from verified PRs and ranked leaderboards.";

  if (input.source === "device_gps" && typeof input.measuredSpeedKmh === "number" && input.measuredSpeedKmh >= 0) {
    speedKmh = input.measuredSpeedKmh;
    isMeasured = true;
    sourceLabel = "Live Device GPS";
    honestyDisclosure = "Measured outdoor GPS speed.";
  } else if (
    input.source === "ftms_treadmill" &&
    typeof input.measuredSpeedKmh === "number" &&
    input.measuredSpeedKmh >= 0
  ) {
    speedKmh = input.measuredSpeedKmh;
    isMeasured = true;
    sourceLabel = "FTMS Smart Treadmill";
    honestyDisclosure = "Measured smart treadmill belt telemetry.";
  } else if (
    input.source === "ble_footpod" &&
    typeof input.measuredSpeedKmh === "number" &&
    input.measuredSpeedKmh >= 0
  ) {
    speedKmh = input.measuredSpeedKmh;
    isMeasured = true;
    sourceLabel = "BLE Footpod";
    honestyDisclosure = "Measured footpod pace sensor.";
  } else if (input.source === "step_cadence_estimate" && typeof input.cadenceSpm === "number" && input.cadenceSpm > 0) {
    const stride = Math.max(0.55, Math.min(1.6, input.strideLengthM ?? 0.95));
    speedKmh = (input.cadenceSpm * stride * 60) / 1000;
    isMeasured = false;
    sourceLabel = "Step Cadence Estimate";
    honestyDisclosure = "Estimated from step cadence + stride length (not GPS/treadmill verified).";
  } else {
    speedKmh = Math.max(0, Math.min(24, input.manualPreviewSpeedKmh ?? 0));
    isMeasured = false;
    sourceLabel = "Manual Preview Simulation";
  }

  const speedMs = speedKmh / 3.6;
  const distanceDeltaM = speedMs * dt;
  const paceSecPerKm = speedKmh > 0.5 ? Math.round(3600 / speedKmh) : null;

  return {
    effectiveSpeedKmh: Math.round(speedKmh * 100) / 100,
    distanceDeltaM: Math.round(distanceDeltaM * 100) / 100,
    paceSecPerKm,
    cadenceSpm: input.cadenceSpm ?? null,
    isMeasuredPhysicalData: isMeasured,
    eligibleForVerifiedPr: isMeasured,
    sourceLabel,
    honestyDisclosure,
  };
}

// ---------------------------------------------------------------------------
// 4. Virtual Cycling OS & Smart Trainer Safety Controls (Sections 46–50, 66)
// ---------------------------------------------------------------------------

export type CyclingMeasurementSource =
  | "ble_power_meter"
  | "ftms_smart_trainer"
  | "ble_speed_cadence"
  | "cadence_only"
  | "manual_simulation";

export interface SmartTrainerControlConfig {
  connectedDeviceName: string | null;
  ergControlOptIn: boolean; // MUST default to false (read-only)!
  maxResistanceWatts: number;
  maxSimulatedGradePct: number;
  emergencyStopEngaged: boolean;
}

export const DEFAULT_SMART_TRAINER_SAFETY: SmartTrainerControlConfig = {
  connectedDeviceName: null,
  ergControlOptIn: false,
  maxResistanceWatts: 260,
  maxSimulatedGradePct: 8,
  emergencyStopEngaged: false,
};

export interface VirtualCyclingInput {
  source: CyclingMeasurementSource;
  measuredPowerWatts?: number | null;
  measuredCadenceRpm?: number | null;
  measuredSpeedKmh?: number | null;
  manualPreviewWatts?: number;
  riderWeightKg: number;
  bikeWeightKg?: number;
  gradePct: number;
  dtSec: number;
}

export interface VirtualCyclingStepResult {
  powerWatts: number | null; // NULL when only cadence is available — NEVER fabricated!
  wattsPerKg: number | null;
  cadenceRpm: number | null;
  speedKmh: number;
  distanceDeltaM: number;
  elevationGainDeltaM: number;
  isMeasuredPhysicalData: boolean;
  eligibleForVerifiedRanking: boolean;
  honestyNote: string;
}

/**
 * Computes Virtual Cycling kinematics using gravity + rolling + aerodynamic drag physics.
 * Enforces Section 49/66: When only a cadence sensor is connected, powerWatts is explicitly NULL
 * (never invented or guessed as real watt output!).
 */
export function computeVirtualCyclingStep(input: VirtualCyclingInput): VirtualCyclingStepResult {
  const dt = Math.max(0, Math.min(10, input.dtSec));
  const totalMassKg = Math.max(45, input.riderWeightKg + (input.bikeWeightKg ?? 8.5));
  const grade = Math.max(-12, Math.min(20, input.gradePct)) / 100;

  if (input.source === "cadence_only") {
    const cadence = Math.max(0, input.measuredCadenceRpm ?? 0);
    // Cadence-only can animate legs and estimate basic gear roll, but MUST NOT fabricate power!
    const estSpeedKmh = cadence > 0 ? Math.min(36, cadence * 0.28) : 0;
    const distanceDeltaM = (estSpeedKmh / 3.6) * dt;
    return {
      powerWatts: null,
      wattsPerKg: null,
      cadenceRpm: cadence,
      speedKmh: Math.round(estSpeedKmh * 10) / 10,
      distanceDeltaM: Math.round(distanceDeltaM * 100) / 100,
      elevationGainDeltaM: grade > 0 ? Math.round(distanceDeltaM * grade * 100) / 100 : 0,
      isMeasuredPhysicalData: false,
      eligibleForVerifiedRanking: false,
      honestyNote:
        "Cadence-only sensor detected: power (W) is intentionally withheld because no power meter is connected.",
    };
  }

  let watts: number | null = null;
  let isMeasured = false;
  let honestyNote =
    "Manual simulation preview — NOT measured physical riding. Excluded from verified PRs and rankings.";

  if (
    (input.source === "ble_power_meter" || input.source === "ftms_smart_trainer") &&
    typeof input.measuredPowerWatts === "number"
  ) {
    watts = Math.max(0, input.measuredPowerWatts);
    isMeasured = true;
    honestyNote =
      input.source === "ftms_smart_trainer"
        ? "Measured FTMS smart trainer power."
        : "Measured BLE cycling power meter.";
  } else if (input.source === "ble_speed_cadence" && typeof input.measuredSpeedKmh === "number") {
    const speedKmh = Math.max(0, input.measuredSpeedKmh);
    const distanceDeltaM = (speedKmh / 3.6) * dt;
    return {
      powerWatts: null,
      wattsPerKg: null,
      cadenceRpm: input.measuredCadenceRpm ?? null,
      speedKmh: Math.round(speedKmh * 10) / 10,
      distanceDeltaM: Math.round(distanceDeltaM * 100) / 100,
      elevationGainDeltaM: grade > 0 ? Math.round(distanceDeltaM * grade * 100) / 100 : 0,
      isMeasuredPhysicalData: true,
      eligibleForVerifiedRanking: false,
      honestyNote: "Measured speed/cadence sensor; power withheld without power meter.",
    };
  } else {
    watts = Math.max(0, Math.min(800, input.manualPreviewWatts ?? 0));
    isMeasured = false;
  }

  // Solve P = v * (m*g*(grade + Crr) + 0.5*rho*CdA*v^2) via 8 Newton iterations
  const g = 9.81;
  const crr = 0.0045;
  const aeroK = 0.5 * 1.225 * 0.34;
  const linearForce = totalMassKg * g * (grade + crr);
  let v = 6; // m/s initial guess
  if ((watts ?? 0) <= 1) {
    v = grade < -0.01 ? Math.min(18, Math.abs(grade) * 140) : 0;
  } else {
    for (let i = 0; i < 10; i++) {
      const f = aeroK * v * v * v + linearForce * v - (watts ?? 0);
      const df = 3 * aeroK * v * v + Math.max(1, linearForce);
      v = Math.max(0.5, v - f / df);
    }
  }

  const speedKmh = Math.max(0, Math.min(72, v * 3.6));
  const distanceDeltaM = v * dt;
  const elevationGainDeltaM = grade > 0 ? distanceDeltaM * grade : 0;

  return {
    powerWatts: watts,
    wattsPerKg: watts !== null ? Math.round((watts / Math.max(40, input.riderWeightKg)) * 100) / 100 : null,
    cadenceRpm: input.measuredCadenceRpm ?? (watts && watts > 0 ? Math.round(72 + Math.min(35, watts / 10)) : 0),
    speedKmh: Math.round(speedKmh * 10) / 10,
    distanceDeltaM: Math.round(distanceDeltaM * 100) / 100,
    elevationGainDeltaM: Math.round(elevationGainDeltaM * 100) / 100,
    isMeasuredPhysicalData: isMeasured,
    eligibleForVerifiedRanking: isMeasured,
    honestyNote,
  };
}

/** Safeguard check before sending any resistance/grade command to a smart trainer. */
export function evaluateSmartTrainerResistanceCommand(
  config: SmartTrainerControlConfig,
  requestedWatts: number,
  requestedGradePct: number,
): { allowed: boolean; appliedWatts: number; appliedGradePct: number; reason: string } {
  if (config.emergencyStopEngaged) {
    return {
      allowed: false,
      appliedWatts: 0,
      appliedGradePct: 0,
      reason: "Emergency stop engaged — trainer resistance released to 0 W.",
    };
  }
  if (!config.ergControlOptIn) {
    return {
      allowed: false,
      appliedWatts: 0,
      appliedGradePct: 0,
      reason: "Read-only safety mode active: enable explicit Trainer Resistance Control opt-in first.",
    };
  }
  const safeWatts = Math.max(0, Math.min(config.maxResistanceWatts, requestedWatts));
  const safeGrade = Math.max(-5, Math.min(config.maxSimulatedGradePct, requestedGradePct));
  return {
    allowed: true,
    appliedWatts: safeWatts,
    appliedGradePct: safeGrade,
    reason: `Resistance capped safely at ${safeWatts} W / ${safeGrade}% grade.`,
  };
}

// ---------------------------------------------------------------------------
// 5. Virtual Race Engine, AI Competitors & Fairness Categories (Sections 51–55)
// ---------------------------------------------------------------------------

export type AiCompetitorTier = "beginner" | "casual" | "intermediate" | "advanced" | "elite";

export type CompetitionFairnessCategory =
  | "verified_measured_sensor"
  | "gps_outdoor_verified"
  | "cadence_or_step_estimate"
  | "manual_simulation_unranked";

export interface VirtualRaceCompetitor {
  id: string;
  displayName: string;
  avatarId: string;
  kind: "user" | "ai_competitor" | "ghost_pr" | "real_multiplayer_participant";
  isArtificial: boolean;
  aiTier?: AiCompetitorTier;
  targetSpeedKmh: number;
  distanceM: number;
  finished: boolean;
  finishTimeSec: number | null;
}

export interface VirtualRaceState {
  id: string;
  title: string;
  sport: "running" | "cycling";
  environmentId: string;
  targetDistanceM: number;
  fairnessCategory: CompetitionFairnessCategory;
  elapsedSec: number;
  status: "ready" | "running" | "paused" | "completed";
  competitors: VirtualRaceCompetitor[];
}

const AI_RUN_SPEEDS_KMH: Record<AiCompetitorTier, number> = {
  beginner: 8.2,
  casual: 9.8,
  intermediate: 11.6,
  advanced: 13.8,
  elite: 16.5,
};

const AI_BIKE_SPEEDS_KMH: Record<AiCompetitorTier, number> = {
  beginner: 22,
  casual: 26.5,
  intermediate: 31,
  advanced: 36,
  elite: 42,
};

export function createVirtualRace(params: {
  id: string;
  title: string;
  sport: "running" | "cycling";
  environmentId: string;
  targetDistanceM: number;
  userAvatarId: string;
  userDisplayName: string;
  aiTier: AiCompetitorTier;
  fairnessCategory: CompetitionFairnessCategory;
  includePersonalGhostSpeedKmh?: number;
}): VirtualRaceState {
  const baseSpeed =
    params.sport === "running" ? AI_RUN_SPEEDS_KMH[params.aiTier] : AI_BIKE_SPEEDS_KMH[params.aiTier];

  const competitors: VirtualRaceCompetitor[] = [
    {
      id: "racer-user",
      displayName: params.userDisplayName,
      avatarId: params.userAvatarId,
      kind: "user",
      isArtificial: false,
      targetSpeedKmh: baseSpeed,
      distanceM: 0,
      finished: false,
      finishTimeSec: null,
    },
    {
      id: "ai-pacer-1",
      displayName: `AI Competitor · ${params.aiTier.toUpperCase()} Lead`,
      avatarId: params.sport === "running" ? "vav-15-sprinter" : "vav-19-peloton-rival",
      kind: "ai_competitor",
      isArtificial: true,
      aiTier: params.aiTier,
      targetSpeedKmh: Math.round(baseSpeed * 1.03 * 10) / 10,
      distanceM: 0,
      finished: false,
      finishTimeSec: null,
    },
    {
      id: "ai-pacer-2",
      displayName: `AI Competitor · ${params.aiTier.toUpperCase()} Chase`,
      avatarId: params.sport === "running" ? "vav-16-climber" : "vav-08-cycling",
      kind: "ai_competitor",
      isArtificial: true,
      aiTier: params.aiTier,
      targetSpeedKmh: Math.round(baseSpeed * 0.96 * 10) / 10,
      distanceM: 0,
      finished: false,
      finishTimeSec: null,
    },
  ];

  if (params.includePersonalGhostSpeedKmh && params.includePersonalGhostSpeedKmh > 0) {
    competitors.push({
      id: "ghost-pr",
      displayName: "Your Past Ghost PR",
      avatarId: params.userAvatarId,
      kind: "ghost_pr",
      isArtificial: false,
      targetSpeedKmh: params.includePersonalGhostSpeedKmh,
      distanceM: 0,
      finished: false,
      finishTimeSec: null,
    });
  }

  return {
    id: params.id,
    title: params.title,
    sport: params.sport,
    environmentId: params.environmentId,
    targetDistanceM: Math.max(200, params.targetDistanceM),
    fairnessCategory: params.fairnessCategory,
    elapsedSec: 0,
    status: "ready",
    competitors,
  };
}

export function stepVirtualRace(
  race: VirtualRaceState,
  userDistanceDeltaM: number,
  dtSec: number,
): VirtualRaceState {
  if (race.status !== "running") return race;
  const dt = Math.max(0, Math.min(10, dtSec));
  const nextElapsed = race.elapsedSec + dt;

  const nextCompetitors = race.competitors.map((c) => {
    if (c.finished) return c;
    let deltaM = 0;
    if (c.kind === "user") {
      deltaM = Math.max(0, userDistanceDeltaM);
    } else {
      // Deterministic gentle pacing variation for AI competitors
      const wave = c.isArtificial ? 1 + Math.sin(nextElapsed * 0.15 + c.id.length) * 0.025 : 1;
      deltaM = ((c.targetSpeedKmh * wave) / 3.6) * dt;
    }
    const nextDist = Math.min(race.targetDistanceM, c.distanceM + deltaM);
    const finished = nextDist >= race.targetDistanceM;
    return {
      ...c,
      distanceM: Math.round(nextDist * 10) / 10,
      finished,
      finishTimeSec: finished ? Math.round(nextElapsed * 10) / 10 : null,
    };
  });

  const user = nextCompetitors.find((c) => c.kind === "user");
  return {
    ...race,
    elapsedSec: Math.round(nextElapsed * 10) / 10,
    status: user?.finished ? "completed" : "running",
    competitors: nextCompetitors,
  };
}

export function rankVirtualRaceCompetitors(race: VirtualRaceState): VirtualRaceCompetitor[] {
  return [...race.competitors].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTimeSec ?? 9e9) - (b.finishTimeSec ?? 9e9);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distanceM - a.distanceM;
  });
}

// ---------------------------------------------------------------------------
// 6. Multiplayer Fitness Infrastructure (Sections 56–64, 110–111)
// ---------------------------------------------------------------------------

export type MultiplayerSessionType = "group_workout" | "virtual_run" | "virtual_ride" | "virtual_race";

export interface MultiplayerParticipant {
  userId: string;
  displayName: string;
  avatarId: string;
  role: "host" | "participant";
  isArtificial: false; // Real browser tabs/users ONLY — AI partners never impersonate humans!
  connectionState: "connected" | "reconnecting" | "disconnected";
  status: "ready" | "active" | "paused" | "completed";
  completedSets: number;
  distanceM: number;
  lastHeartbeatMs: number;
  lastReaction?: string;
}

export interface MultiplayerPrivacySettings {
  shareDisplayName: boolean;
  shareAvatar: boolean;
  shareCompletedSets: boolean;
  shareHeartRate: false; // Private by default
  sharePreciseGpsLocation: false; // NEVER broadcast raw GPS coordinates!
}

export interface MultiplayerSessionRoom {
  roomId: string;
  inviteCode: string;
  title: string;
  sessionType: MultiplayerSessionType;
  environmentId: string;
  workoutId?: string;
  hostUserId: string;
  visibility: "private_invite" | "friends_only";
  maxParticipants: number;
  status: "lobby" | "active" | "paused" | "completed";
  participants: MultiplayerParticipant[];
  blockedUserIds: string[];
  processedEventIds: string[]; // Idempotent event deduplication!
  recentTimestampsByUser: Record<string, number[]>; // Rate limiting window
  moderationLog: { id: string; atIso: string; action: string; targetUserId: string; reason?: string }[];
  transportMode: "broadcast_channel_local" | "websocket_server_contract";
  createdAtIso: string;
}

export interface MultiplayerEventEnvelope {
  eventId: string;
  roomId: string;
  senderUserId: string;
  sentAtMs: number;
  type:
    | "join"
    | "leave"
    | "progress"
    | "reaction"
    | "session_state"
    | "kick"
    | "block"
    | "heartbeat";
  payload: Record<string, string | number | boolean>;
}

/** Generates a human-friendly 6-char private invite code (no ambiguous O/0/I/1). */
export function generateInviteCode(seedInput?: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let h = 2166136261;
  const src = seedInput ?? `${Date.now()}-${Math.random()}`;
  for (let i = 0; i < src.length; i++) {
    h ^= src.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += alphabet[(h >>> (i * 5)) % alphabet.length];
  }
  return code;
}

export function createMultiplayerRoom(params: {
  roomId: string;
  title: string;
  sessionType: MultiplayerSessionType;
  environmentId: string;
  hostUserId: string;
  hostDisplayName: string;
  hostAvatarId: string;
  inviteCode?: string;
  nowMs?: number;
}): MultiplayerSessionRoom {
  const now = params.nowMs ?? Date.now();
  return {
    roomId: params.roomId,
    inviteCode: params.inviteCode ?? generateInviteCode(params.roomId),
    title: params.title,
    sessionType: params.sessionType,
    environmentId: params.environmentId,
    hostUserId: params.hostUserId,
    visibility: "private_invite",
    maxParticipants: 8,
    status: "lobby",
    participants: [
      {
        userId: params.hostUserId,
        displayName: params.hostDisplayName,
        avatarId: params.hostAvatarId,
        role: "host",
        isArtificial: false,
        connectionState: "connected",
        status: "ready",
        completedSets: 0,
        distanceM: 0,
        lastHeartbeatMs: now,
      },
    ],
    blockedUserIds: [],
    processedEventIds: [],
    recentTimestampsByUser: {},
    moderationLog: [],
    transportMode: "broadcast_channel_local",
    createdAtIso: new Date(now).toISOString(),
  };
}

/**
 * Authoritative multiplayer room reducer with:
 * - Invite code & blocklist authorization
 * - Idempotent event deduplication (never duplicates progress on reconnect)
 * - Per-user rate limiting (max 12 events / 5 seconds)
 * - Host-only kick/moderation enforcement
 * - Strict privacy guard (strips any GPS lat/lng fields)
 */
export function applyMultiplayerEvent(
  room: MultiplayerSessionRoom,
  envelope: MultiplayerEventEnvelope,
  opts?: { suppliedInviteCode?: string },
): { room: MultiplayerSessionRoom; accepted: boolean; reason: string } {
  // 1. Deduplication check
  if (room.processedEventIds.includes(envelope.eventId)) {
    return { room, accepted: false, reason: "Duplicate event ignored idempotently." };
  }

  // 2. Blocklist check
  if (room.blockedUserIds.includes(envelope.senderUserId)) {
    return { room, accepted: false, reason: "Blocked user cannot interact with this room." };
  }

  // 3. Rate limit check (max 12 events per 5s window per sender)
  const windowStart = envelope.sentAtMs - 5_000;
  const prevTimes = (room.recentTimestampsByUser[envelope.senderUserId] ?? []).filter((t) => t >= windowStart);
  if (prevTimes.length >= 12) {
    return { room, accepted: false, reason: "Rate limit exceeded (max 12 updates / 5s)." };
  }

  // 4. Privacy guard: reject raw GPS coordinates in multiplayer payloads
  if ("lat" in envelope.payload || "lng" in envelope.payload || "latitude" in envelope.payload) {
    return { room, accepted: false, reason: "Precise GPS coordinates are blocked from multiplayer broadcast." };
  }

  const nextRecent = {
    ...room.recentTimestampsByUser,
    [envelope.senderUserId]: [...prevTimes, envelope.sentAtMs],
  };
  const nextProcessed = [...room.processedEventIds, envelope.eventId].slice(-200);

  if (envelope.type === "join") {
    if (
      room.visibility === "private_invite" &&
      envelope.senderUserId !== room.hostUserId &&
      opts?.suppliedInviteCode?.trim().toUpperCase() !== room.inviteCode.toUpperCase()
    ) {
      return { room, accepted: false, reason: "Invalid private room invite code." };
    }
    const existing = room.participants.find((p) => p.userId === envelope.senderUserId);
    if (!existing && room.participants.length >= room.maxParticipants) {
      return { room, accepted: false, reason: "Room is at maximum participant capacity." };
    }
    const nextParticipants: MultiplayerParticipant[] = existing
      ? room.participants.map((p) =>
          p.userId === envelope.senderUserId
            ? { ...p, connectionState: "connected", lastHeartbeatMs: envelope.sentAtMs }
            : p,
        )
      : [
          ...room.participants,
          {
            userId: envelope.senderUserId,
            displayName: String(envelope.payload.displayName ?? "Athlete").slice(0, 32),
            avatarId: String(envelope.payload.avatarId ?? "vav-03-hiit"),
            role: "participant",
            isArtificial: false,
            connectionState: "connected",
            status: "ready",
            completedSets: 0,
            distanceM: 0,
            lastHeartbeatMs: envelope.sentAtMs,
          },
        ];
    return {
      room: {
        ...room,
        participants: nextParticipants,
        processedEventIds: nextProcessed,
        recentTimestampsByUser: nextRecent,
      },
      accepted: true,
      reason: "Participant joined room.",
    };
  }

  // Require membership for non-join events
  const member = room.participants.find((p) => p.userId === envelope.senderUserId);
  if (!member) {
    return { room, accepted: false, reason: "Unauthorized: caller is not a member of this session." };
  }

  if (envelope.type === "progress") {
    const sets = Math.max(member.completedSets, Number(envelope.payload.completedSets ?? member.completedSets));
    const dist = Math.max(member.distanceM, Number(envelope.payload.distanceM ?? member.distanceM));
    return {
      room: {
        ...room,
        participants: room.participants.map((p) =>
          p.userId === envelope.senderUserId
            ? {
                ...p,
                completedSets: sets,
                distanceM: dist,
                status: "active",
                connectionState: "connected",
                lastHeartbeatMs: envelope.sentAtMs,
              }
            : p,
        ),
        processedEventIds: nextProcessed,
        recentTimestampsByUser: nextRecent,
      },
      accepted: true,
      reason: "Progress synced.",
    };
  }

  if (envelope.type === "reaction") {
    const allowedReactions = ["cheer", "fist_bump", "great_pace", "keep_going"];
    const rx = String(envelope.payload.reaction ?? "cheer");
    if (!allowedReactions.includes(rx)) {
      return { room, accepted: false, reason: "Unsupported reaction type." };
    }
    return {
      room: {
        ...room,
        participants: room.participants.map((p) =>
          p.userId === envelope.senderUserId
            ? { ...p, lastReaction: rx, lastHeartbeatMs: envelope.sentAtMs }
            : p,
        ),
        processedEventIds: nextProcessed,
        recentTimestampsByUser: nextRecent,
      },
      accepted: true,
      reason: "Encouragement sent.",
    };
  }

  if (envelope.type === "kick" || envelope.type === "block") {
    if (envelope.senderUserId !== room.hostUserId) {
      return { room, accepted: false, reason: "Only the room host may kick or block participants." };
    }
    const targetId = String(envelope.payload.targetUserId ?? "");
    if (!targetId || targetId === room.hostUserId) {
      return { room, accepted: false, reason: "Invalid moderation target." };
    }
    return {
      room: {
        ...room,
        participants: room.participants.filter((p) => p.userId !== targetId),
        blockedUserIds:
          envelope.type === "block"
            ? Array.from(new Set([...room.blockedUserIds, targetId]))
            : room.blockedUserIds,
        moderationLog: [
          {
            id: envelope.eventId,
            atIso: new Date(envelope.sentAtMs).toISOString(),
            action: envelope.type,
            targetUserId: targetId,
            reason: String(envelope.payload.reason ?? "Host moderation"),
          },
          ...room.moderationLog,
        ].slice(0, 40),
        processedEventIds: nextProcessed,
        recentTimestampsByUser: nextRecent,
      },
      accepted: true,
      reason: `Participant ${envelope.type}ed by host.`,
    };
  }

  if (envelope.type === "session_state") {
    if (envelope.senderUserId !== room.hostUserId) {
      return { room, accepted: false, reason: "Only the room host may change session state." };
    }
    const nextStatus = String(envelope.payload.status ?? "active") as MultiplayerSessionRoom["status"];
    return {
      room: {
        ...room,
        status: nextStatus,
        processedEventIds: nextProcessed,
        recentTimestampsByUser: nextRecent,
      },
      accepted: true,
      reason: `Room status changed to ${nextStatus}.`,
    };
  }

  if (envelope.type === "leave") {
    return {
      room: {
        ...room,
        participants: room.participants.filter((p) => p.userId !== envelope.senderUserId),
        processedEventIds: nextProcessed,
        recentTimestampsByUser: nextRecent,
      },
      accepted: true,
      reason: "Participant left room.",
    };
  }

  return {
    room: {
      ...room,
      participants: room.participants.map((p) =>
        p.userId === envelope.senderUserId
          ? { ...p, connectionState: "connected", lastHeartbeatMs: envelope.sentAtMs }
          : p,
      ),
      processedEventIds: nextProcessed,
      recentTimestampsByUser: nextRecent,
    },
    accepted: true,
    reason: "Heartbeat recorded.",
  };
}

/**
 * Opens a real browser BroadcastChannel for live multi-tab local multiplayer sync.
 * Gracefully degrades to null on SSR/environments without BroadcastChannel.
 */
export function openLocalMultiplayerChannel(
  roomCode: string,
  onEnvelope: (env: MultiplayerEventEnvelope) => void,
): { send: (env: MultiplayerEventEnvelope) => void; close: () => void } | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  const channel = new BroadcastChannel(`strideforge-mp-${roomCode.toUpperCase()}`);
  channel.onmessage = (ev) => {
    if (ev.data && typeof ev.data === "object" && "eventId" in ev.data) {
      onEnvelope(ev.data as MultiplayerEventEnvelope);
    }
  };
  return {
    send: (env) => channel.postMessage(env),
    close: () => channel.close(),
  };
}

export interface ServerMultiplayerProtocolContract {
  transport: "wss_tls_1_3";
  authHeader: "Bearer <short-lived-jwt>";
  heartbeatIntervalMs: 5000;
  reconnectBackoffMs: [1000, 2000, 4000, 8000, 15000];
  serverAuthoritativeRules: string[];
  currentRuntimeStatus: "local_broadcast_channel_active_remote_wss_requires_backend_deployment";
}

export const MULTIPLAYER_PROTOCOL_CONTRACT: ServerMultiplayerProtocolContract = {
  transport: "wss_tls_1_3",
  authHeader: "Bearer <short-lived-jwt>",
  heartbeatIntervalMs: 5000,
  reconnectBackoffMs: [1000, 2000, 4000, 8000, 15000],
  serverAuthoritativeRules: [
    "Server validates room membership and private invite tokens before accepting progress frames.",
    "Clients submit idempotent eventId keys so network retries never duplicate reps or distance.",
    "Local workout sessions always continue uninterrupted if multiplayer disconnects.",
    "Precise GPS latitude/longitude coordinates are stripped before broadcast.",
  ],
  currentRuntimeStatus: "local_broadcast_channel_active_remote_wss_requires_backend_deployment",
};
