// StrideForge — Prompt 02 Independent GPS Activity Tracking Engine
// Extensible 30+ sport taxonomy, 15-state activity lifecycle state machine,
// raw-vs-processed GPS quality pipeline (zero coordinate fabrication),
// WGS-84 distance, moving/paused timing, elevation smoothing, hysteresis auto-pause,
// splits, laps, audio coaching cues, customizable HUD layouts, and Prompt 03–07 contracts.

import type { ActivityKind, GpsTrackPoint } from "./types";

export const ACTIVITY_CALCULATION_VERSION = 2;

// ---------------------------------------------------------------------------
// 1. Extensible Sport & Activity Taxonomy (Section 10)
// ---------------------------------------------------------------------------

export type SportCategory =
  | "running"
  | "walking"
  | "cycling"
  | "outdoor_trail"
  | "multisport"
  | "indoor_equipment"
  | "swimming";

export type ActivitySportType =
  // Running
  | "outdoor_run"
  | "trail_run"
  | "track_run"
  | "treadmill_run"
  | "tempo_run"
  | "interval_run"
  | "race_run"
  | "recovery_jog"
  // Walking
  | "outdoor_walk"
  | "brisk_walk"
  | "power_walk"
  | "treadmill_walk"
  | "nordic_walk"
  | "recovery_walk"
  // Cycling
  | "road_cycling"
  | "mountain_biking"
  | "gravel_cycling"
  | "commute_cycling"
  | "e_bike"
  | "indoor_cycling"
  | "spin_class"
  // Outdoor & Trail
  | "hiking"
  | "rucking"
  | "stair_climbing"
  | "backpacking"
  | "trail_trekking"
  // Multisport
  | "triathlon"
  | "duathlon"
  | "brick_workout"
  | "custom_multisport"
  // Indoor & Smart Equipment
  | "elliptical"
  | "rowing_machine"
  | "stair_stepper"
  | "ski_erg"
  | "jump_rope"
  | "indoor_hiit"
  // Swimming
  | "pool_swim"
  | "open_water_swim";

export type MeasurementSource =
  | "device_gps"
  | "sensor_or_manual"
  | "ble_ftms_or_manual"
  | "gps_surface_or_manual";

export interface SportDefinition {
  id: ActivitySportType;
  label: string;
  shortLabel: string;
  category: SportCategory;
  legacyKind: ActivityKind;
  gpsEnabled: boolean;
  measurementSource: MeasurementSource;
  measurementHonestyNote: string;
  metBase: number;
  maxValidSpeedMs: number;
  maxValidAccelMs2: number;
  autoPauseStopSpeedMs: number;
  autoPauseResumeSpeedMs: number;
  isMotorAssisted: boolean;
  displayMetric: "pace" | "speed" | "swim_pace";
  supportsCadence: boolean;
  supportsPower: boolean;
  supportsElevation: boolean;
}

export const SPORT_TAXONOMY: Record<ActivitySportType, SportDefinition> = {
  // Running
  outdoor_run: {
    id: "outdoor_run",
    label: "Outdoor Run",
    shortLabel: "Run",
    category: "running",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Distance & pace derived from filtered device GPS.",
    metBase: 9.8,
    maxValidSpeedMs: 12.5,
    maxValidAccelMs2: 7.5,
    autoPauseStopSpeedMs: 0.65,
    autoPauseResumeSpeedMs: 1.15,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  trail_run: {
    id: "trail_run",
    label: "Trail Run",
    shortLabel: "Trail",
    category: "running",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "GPS + smoothed elevation gain/loss for trail terrain.",
    metBase: 10.6,
    maxValidSpeedMs: 11.5,
    maxValidAccelMs2: 7.5,
    autoPauseStopSpeedMs: 0.55,
    autoPauseResumeSpeedMs: 1.0,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  track_run: {
    id: "track_run",
    label: "Track Run",
    shortLabel: "Track",
    category: "running",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Supports 200m/400m lane-calibrated manual & auto laps.",
    metBase: 10.5,
    maxValidSpeedMs: 13.0,
    maxValidAccelMs2: 8.5,
    autoPauseStopSpeedMs: 0.65,
    autoPauseResumeSpeedMs: 1.15,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: false,
  },
  treadmill_run: {
    id: "treadmill_run",
    label: "Treadmill Run",
    shortLabel: "Treadmill",
    category: "running",
    legacyKind: "run",
    gpsEnabled: false,
    measurementSource: "ble_ftms_or_manual",
    measurementHonestyNote: "GPS disabled indoors; uses BLE FTMS/footpod or manual calibration.",
    metBase: 9.4,
    maxValidSpeedMs: 11.0,
    maxValidAccelMs2: 6.0,
    autoPauseStopSpeedMs: 0.5,
    autoPauseResumeSpeedMs: 0.9,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: false,
  },
  tempo_run: {
    id: "tempo_run",
    label: "Tempo Run",
    shortLabel: "Tempo",
    category: "running",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Sustained threshold pace tracked via filtered GPS.",
    metBase: 11.0,
    maxValidSpeedMs: 12.5,
    maxValidAccelMs2: 7.5,
    autoPauseStopSpeedMs: 0.65,
    autoPauseResumeSpeedMs: 1.15,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  interval_run: {
    id: "interval_run",
    label: "Interval Run",
    shortLabel: "Intervals",
    category: "running",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Structured work/recovery splits tracked via filtered GPS.",
    metBase: 11.2,
    maxValidSpeedMs: 13.0,
    maxValidAccelMs2: 8.5,
    autoPauseStopSpeedMs: 0.55,
    autoPauseResumeSpeedMs: 1.05,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  race_run: {
    id: "race_run",
    label: "Race Run",
    shortLabel: "Race",
    category: "running",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Elapsed gun time & moving chip time recorded side by side.",
    metBase: 11.5,
    maxValidSpeedMs: 13.0,
    maxValidAccelMs2: 8.5,
    autoPauseStopSpeedMs: 0.65,
    autoPauseResumeSpeedMs: 1.15,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  recovery_jog: {
    id: "recovery_jog",
    label: "Recovery Jog",
    shortLabel: "Jog",
    category: "running",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Low-intensity aerobic run tracked via filtered GPS.",
    metBase: 7.5,
    maxValidSpeedMs: 10.0,
    maxValidAccelMs2: 6.5,
    autoPauseStopSpeedMs: 0.55,
    autoPauseResumeSpeedMs: 1.0,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },

  // Walking
  outdoor_walk: {
    id: "outdoor_walk",
    label: "Outdoor Walk",
    shortLabel: "Walk",
    category: "walking",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Filtered GPS with low-speed drift suppression.",
    metBase: 3.8,
    maxValidSpeedMs: 4.5,
    maxValidAccelMs2: 4.5,
    autoPauseStopSpeedMs: 0.35,
    autoPauseResumeSpeedMs: 0.65,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  brisk_walk: {
    id: "brisk_walk",
    label: "Brisk Walk",
    shortLabel: "Brisk",
    category: "walking",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Filtered GPS tuned for brisk walking cadence.",
    metBase: 4.5,
    maxValidSpeedMs: 4.8,
    maxValidAccelMs2: 4.5,
    autoPauseStopSpeedMs: 0.35,
    autoPauseResumeSpeedMs: 0.7,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  power_walk: {
    id: "power_walk",
    label: "Power Walk",
    shortLabel: "Power Walk",
    category: "walking",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Filtered GPS for high-cadence fitness walking.",
    metBase: 5.0,
    maxValidSpeedMs: 5.0,
    maxValidAccelMs2: 5.0,
    autoPauseStopSpeedMs: 0.4,
    autoPauseResumeSpeedMs: 0.75,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  treadmill_walk: {
    id: "treadmill_walk",
    label: "Treadmill Walk",
    shortLabel: "TM Walk",
    category: "walking",
    legacyKind: "walk",
    gpsEnabled: false,
    measurementSource: "ble_ftms_or_manual",
    measurementHonestyNote: "GPS disabled indoors; uses BLE FTMS or manual distance.",
    metBase: 4.0,
    maxValidSpeedMs: 4.5,
    maxValidAccelMs2: 4.0,
    autoPauseStopSpeedMs: 0.35,
    autoPauseResumeSpeedMs: 0.65,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: false,
  },
  nordic_walk: {
    id: "nordic_walk",
    label: "Nordic Walk",
    shortLabel: "Nordic",
    category: "walking",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "GPS distance & elevation tracking with poles MET estimate.",
    metBase: 5.2,
    maxValidSpeedMs: 5.0,
    maxValidAccelMs2: 4.5,
    autoPauseStopSpeedMs: 0.35,
    autoPauseResumeSpeedMs: 0.65,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  recovery_walk: {
    id: "recovery_walk",
    label: "Recovery Walk",
    shortLabel: "Rec Walk",
    category: "walking",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Gentle recovery walk with drift suppression.",
    metBase: 3.0,
    maxValidSpeedMs: 4.0,
    maxValidAccelMs2: 4.0,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },

  // Cycling
  road_cycling: {
    id: "road_cycling",
    label: "Road Cycling",
    shortLabel: "Road Bike",
    category: "cycling",
    legacyKind: "cycle",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Speed & distance from GPS or BLE CSC; power only from BLE power meter.",
    metBase: 8.5,
    maxValidSpeedMs: 33.5, // ~120 km/h extreme descent ceiling
    maxValidAccelMs2: 9.0,
    autoPauseStopSpeedMs: 1.1,
    autoPauseResumeSpeedMs: 1.9,
    isMotorAssisted: false,
    displayMetric: "speed",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },
  mountain_biking: {
    id: "mountain_biking",
    label: "Mountain Biking",
    shortLabel: "MTB",
    category: "cycling",
    legacyKind: "cycle",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Trail GPS + elevation gain/loss; power requires BLE power meter.",
    metBase: 9.0,
    maxValidSpeedMs: 26.0,
    maxValidAccelMs2: 9.0,
    autoPauseStopSpeedMs: 0.9,
    autoPauseResumeSpeedMs: 1.6,
    isMotorAssisted: false,
    displayMetric: "speed",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },
  gravel_cycling: {
    id: "gravel_cycling",
    label: "Gravel Cycling",
    shortLabel: "Gravel",
    category: "cycling",
    legacyKind: "cycle",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Mixed-surface cycling GPS + smoothed elevation.",
    metBase: 8.4,
    maxValidSpeedMs: 28.0,
    maxValidAccelMs2: 8.5,
    autoPauseStopSpeedMs: 1.0,
    autoPauseResumeSpeedMs: 1.7,
    isMotorAssisted: false,
    displayMetric: "speed",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },
  commute_cycling: {
    id: "commute_cycling",
    label: "Commute Cycling",
    shortLabel: "Commute",
    category: "cycling",
    legacyKind: "cycle",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Auto-pause tuned for traffic lights & urban stops.",
    metBase: 6.8,
    maxValidSpeedMs: 22.0,
    maxValidAccelMs2: 8.0,
    autoPauseStopSpeedMs: 1.1,
    autoPauseResumeSpeedMs: 1.8,
    isMotorAssisted: false,
    displayMetric: "speed",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },
  e_bike: {
    id: "e_bike",
    label: "E-Bike Ride",
    shortLabel: "E-Bike",
    category: "cycling",
    legacyKind: "cycle",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Motor-assisted cycling — kept strictly separate from unassisted cycling PRs.",
    metBase: 4.5,
    maxValidSpeedMs: 25.0,
    maxValidAccelMs2: 9.0,
    autoPauseStopSpeedMs: 1.1,
    autoPauseResumeSpeedMs: 1.8,
    isMotorAssisted: true,
    displayMetric: "speed",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },
  indoor_cycling: {
    id: "indoor_cycling",
    label: "Indoor Cycling",
    shortLabel: "Indoor Bike",
    category: "cycling",
    legacyKind: "cycle",
    gpsEnabled: false,
    measurementSource: "ble_ftms_or_manual",
    measurementHonestyNote: "GPS disabled indoors; reads BLE FTMS/power/CSC or manual entry.",
    metBase: 7.5,
    maxValidSpeedMs: 25.0,
    maxValidAccelMs2: 8.0,
    autoPauseStopSpeedMs: 0.5,
    autoPauseResumeSpeedMs: 1.0,
    isMotorAssisted: false,
    displayMetric: "speed",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: false,
  },
  spin_class: {
    id: "spin_class",
    label: "Spin Class",
    shortLabel: "Spin",
    category: "cycling",
    legacyKind: "cycle",
    gpsEnabled: false,
    measurementSource: "ble_ftms_or_manual",
    measurementHonestyNote: "Indoor stationary workout; connects to BLE HR/cadence/FTMS when present.",
    metBase: 8.5,
    maxValidSpeedMs: 22.0,
    maxValidAccelMs2: 7.0,
    autoPauseStopSpeedMs: 0.5,
    autoPauseResumeSpeedMs: 1.0,
    isMotorAssisted: false,
    displayMetric: "speed",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: false,
  },

  // Outdoor & Trail
  hiking: {
    id: "hiking",
    label: "Hiking",
    shortLabel: "Hike",
    category: "outdoor_trail",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Battery-efficient GPS + smoothed ascent/descent & gradient.",
    metBase: 6.0,
    maxValidSpeedMs: 5.5,
    maxValidAccelMs2: 4.5,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  rucking: {
    id: "rucking",
    label: "Rucking",
    shortLabel: "Ruck",
    category: "outdoor_trail",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Weighted pack walking via GPS with elevated load MET estimate.",
    metBase: 7.2,
    maxValidSpeedMs: 5.0,
    maxValidAccelMs2: 4.5,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  stair_climbing: {
    id: "stair_climbing",
    label: "Stair Climbing",
    shortLabel: "Stairs",
    category: "outdoor_trail",
    legacyKind: "hiit",
    gpsEnabled: false,
    measurementSource: "sensor_or_manual",
    measurementHonestyNote: "Tracks elapsed time & manual/barometric floors without faking GPS.",
    metBase: 8.8,
    maxValidSpeedMs: 4.0,
    maxValidAccelMs2: 4.5,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: true,
  },
  backpacking: {
    id: "backpacking",
    label: "Backpacking",
    shortLabel: "Backpack",
    category: "outdoor_trail",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Extended battery mode recommended for multi-hour routes.",
    metBase: 7.0,
    maxValidSpeedMs: 4.5,
    maxValidAccelMs2: 4.0,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.55,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: false,
    supportsPower: false,
    supportsElevation: true,
  },
  trail_trekking: {
    id: "trail_trekking",
    label: "Trail Trekking",
    shortLabel: "Trek",
    category: "outdoor_trail",
    legacyKind: "walk",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "GPS route & vertical ascent tracking.",
    metBase: 5.8,
    maxValidSpeedMs: 5.0,
    maxValidAccelMs2: 4.5,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: false,
    supportsPower: false,
    supportsElevation: true,
  },

  // Multisport
  triathlon: {
    id: "triathlon",
    label: "Triathlon",
    shortLabel: "Triathlon",
    category: "multisport",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Swim → T1 → Bike → T2 → Run preserved in one parent session.",
    metBase: 10.0,
    maxValidSpeedMs: 33.5,
    maxValidAccelMs2: 9.0,
    autoPauseStopSpeedMs: 0.5,
    autoPauseResumeSpeedMs: 1.0,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },
  duathlon: {
    id: "duathlon",
    label: "Duathlon",
    shortLabel: "Duathlon",
    category: "multisport",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Run → T1 → Bike → T2 → Run with per-leg & transition splits.",
    metBase: 10.2,
    maxValidSpeedMs: 33.5,
    maxValidAccelMs2: 9.0,
    autoPauseStopSpeedMs: 0.6,
    autoPauseResumeSpeedMs: 1.1,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },
  brick_workout: {
    id: "brick_workout",
    label: "Brick Workout",
    shortLabel: "Brick",
    category: "multisport",
    legacyKind: "cycle",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Bike → Transition → Run recorded seamlessly in one parent activity.",
    metBase: 9.5,
    maxValidSpeedMs: 33.5,
    maxValidAccelMs2: 9.0,
    autoPauseStopSpeedMs: 0.6,
    autoPauseResumeSpeedMs: 1.1,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },
  custom_multisport: {
    id: "custom_multisport",
    label: "Custom Multisport",
    shortLabel: "Multisport",
    category: "multisport",
    legacyKind: "run",
    gpsEnabled: true,
    measurementSource: "device_gps",
    measurementHonestyNote: "Ordered sport legs with explicit transition intervals.",
    metBase: 9.0,
    maxValidSpeedMs: 33.5,
    maxValidAccelMs2: 9.0,
    autoPauseStopSpeedMs: 0.5,
    autoPauseResumeSpeedMs: 1.0,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: true,
  },

  // Indoor & Smart Equipment
  elliptical: {
    id: "elliptical",
    label: "Elliptical",
    shortLabel: "Elliptical",
    category: "indoor_equipment",
    legacyKind: "hiit",
    gpsEnabled: false,
    measurementSource: "ble_ftms_or_manual",
    measurementHonestyNote: "Indoor cardio — connects to BLE FTMS/HR or manual distance.",
    metBase: 6.5,
    maxValidSpeedMs: 8.0,
    maxValidAccelMs2: 5.0,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: false,
  },
  rowing_machine: {
    id: "rowing_machine",
    label: "Rowing Machine",
    shortLabel: "Row Erg",
    category: "indoor_equipment",
    legacyKind: "hiit",
    gpsEnabled: false,
    measurementSource: "ble_ftms_or_manual",
    measurementHonestyNote: "Indoor ergometer — uses BLE FTMS/HR or manual meters (no GPS).",
    metBase: 8.5,
    maxValidSpeedMs: 8.0,
    maxValidAccelMs2: 6.0,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: false,
  },
  stair_stepper: {
    id: "stair_stepper",
    label: "Stair Stepper",
    shortLabel: "Stepper",
    category: "indoor_equipment",
    legacyKind: "hiit",
    gpsEnabled: false,
    measurementSource: "ble_ftms_or_manual",
    measurementHonestyNote: "Indoor machine — uses BLE HR/FTMS or manual steps.",
    metBase: 8.2,
    maxValidSpeedMs: 4.0,
    maxValidAccelMs2: 4.0,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: false,
  },
  ski_erg: {
    id: "ski_erg",
    label: "Ski Erg",
    shortLabel: "Ski Erg",
    category: "indoor_equipment",
    legacyKind: "hiit",
    gpsEnabled: false,
    measurementSource: "ble_ftms_or_manual",
    measurementHonestyNote: "Indoor ski erg — BLE FTMS/HR or manual meters.",
    metBase: 8.8,
    maxValidSpeedMs: 8.0,
    maxValidAccelMs2: 6.0,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: true,
    supportsElevation: false,
  },
  jump_rope: {
    id: "jump_rope",
    label: "Jump Rope",
    shortLabel: "Jump Rope",
    category: "indoor_equipment",
    legacyKind: "hiit",
    gpsEnabled: false,
    measurementSource: "sensor_or_manual",
    measurementHonestyNote: "Stationary conditioning — tracks timer & BLE HR if connected.",
    metBase: 10.5,
    maxValidSpeedMs: 4.0,
    maxValidAccelMs2: 4.0,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: false,
  },
  indoor_hiit: {
    id: "indoor_hiit",
    label: "Indoor HIIT",
    shortLabel: "HIIT",
    category: "indoor_equipment",
    legacyKind: "hiit",
    gpsEnabled: false,
    measurementSource: "sensor_or_manual",
    measurementHonestyNote: "Interval timer + BLE HR when paired (no fake GPS distance).",
    metBase: 9.0,
    maxValidSpeedMs: 6.0,
    maxValidAccelMs2: 6.0,
    autoPauseStopSpeedMs: 0.3,
    autoPauseResumeSpeedMs: 0.6,
    isMotorAssisted: false,
    displayMetric: "pace",
    supportsCadence: false,
    supportsPower: false,
    supportsElevation: false,
  },

  // Swimming
  pool_swim: {
    id: "pool_swim",
    label: "Pool Swim",
    shortLabel: "Pool",
    category: "swimming",
    legacyKind: "hiit",
    gpsEnabled: false,
    measurementSource: "sensor_or_manual",
    measurementHonestyNote: "GPS is unavailable underwater; log pool length & laps manually or via wearable sync.",
    metBase: 8.0,
    maxValidSpeedMs: 3.0,
    maxValidAccelMs2: 3.0,
    autoPauseStopSpeedMs: 0.2,
    autoPauseResumeSpeedMs: 0.4,
    isMotorAssisted: false,
    displayMetric: "swim_pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: false,
  },
  open_water_swim: {
    id: "open_water_swim",
    label: "Open Water Swim",
    shortLabel: "Open Water",
    category: "swimming",
    legacyKind: "hiit",
    gpsEnabled: true,
    measurementSource: "gps_surface_or_manual",
    measurementHonestyNote: "GPS only tracks when receiver is above water (e.g. tow-buoy or swim watch); signal gaps are preserved.",
    metBase: 8.6,
    maxValidSpeedMs: 3.2,
    maxValidAccelMs2: 3.0,
    autoPauseStopSpeedMs: 0.2,
    autoPauseResumeSpeedMs: 0.45,
    isMotorAssisted: false,
    displayMetric: "swim_pace",
    supportsCadence: true,
    supportsPower: false,
    supportsElevation: false,
  },
};

export const SPORT_LIST: SportDefinition[] = Object.values(SPORT_TAXONOMY);

export function getSportDefinition(sport: ActivitySportType | ActivityKind | undefined): SportDefinition {
  if (!sport) return SPORT_TAXONOMY.outdoor_run;
  if (sport in SPORT_TAXONOMY) return SPORT_TAXONOMY[sport as ActivitySportType];
  if (sport === "walk") return SPORT_TAXONOMY.outdoor_walk;
  if (sport === "cycle") return SPORT_TAXONOMY.road_cycling;
  if (sport === "hiit") return SPORT_TAXONOMY.indoor_hiit;
  return SPORT_TAXONOMY.outdoor_run;
}

// ---------------------------------------------------------------------------
// 2. Battery-Intelligent Tracking Modes (Section 15)
// ---------------------------------------------------------------------------

export type BatteryTrackingMode = "max_accuracy" | "balanced" | "extended" | "low_battery";

export interface BatteryModeProfile {
  id: BatteryTrackingMode;
  label: string;
  intervalMs: number;
  minDisplacementM: number;
  maxAccuracyM: number;
  summary: string;
}

export const BATTERY_MODE_PROFILES: Record<BatteryTrackingMode, BatteryModeProfile> = {
  max_accuracy: {
    id: "max_accuracy",
    label: "Max Accuracy",
    intervalMs: 1000,
    minDisplacementM: 1.5,
    maxAccuracyM: 35,
    summary: "1s GPS cadence for intervals, races, and segment attempts.",
  },
  balanced: {
    id: "balanced",
    label: "Balanced",
    intervalMs: 2000,
    minDisplacementM: 3,
    maxAccuracyM: 45,
    summary: "2s cadence balancing route fidelity and daily battery life.",
  },
  extended: {
    id: "extended",
    label: "Extended Endurance",
    intervalMs: 5000,
    minDisplacementM: 8,
    maxAccuracyM: 60,
    summary: "5s cadence for long hikes, centuries, and ultra sessions.",
  },
  low_battery: {
    id: "low_battery",
    label: "Low-Battery Protection",
    intervalMs: 10000,
    minDisplacementM: 15,
    maxAccuracyM: 75,
    summary: "10s sparse sampling with dimmed UI to safeguard recording.",
  },
};

export function recommendBatteryMode(batteryPercent: number | null, currentMode: BatteryTrackingMode): BatteryTrackingMode {
  if (batteryPercent === null || !Number.isFinite(batteryPercent)) return currentMode;
  if (batteryPercent <= 15) return "low_battery";
  if (batteryPercent <= 30 && currentMode === "max_accuracy") return "extended";
  return currentMode;
}

// ---------------------------------------------------------------------------
// 3. 15-State Activity Session State Machine (Section 11)
// ---------------------------------------------------------------------------

export type ActivitySessionState =
  | "created"
  | "configuring"
  | "awaiting_permission"
  | "acquiring_gps"
  | "ready"
  | "countdown"
  | "recording"
  | "manually_paused"
  | "automatically_paused"
  | "sensor_interrupted"
  | "recovering"
  | "finishing"
  | "completed"
  | "abandoned"
  | "failed";

const ALLOWED_ACTIVITY_TRANSITIONS: Record<ActivitySessionState, ActivitySessionState[]> = {
  created: ["configuring", "awaiting_permission", "acquiring_gps", "ready", "abandoned", "failed"],
  configuring: ["awaiting_permission", "acquiring_gps", "ready", "countdown", "recording", "abandoned"],
  awaiting_permission: ["acquiring_gps", "ready", "configuring", "abandoned", "failed"],
  acquiring_gps: ["ready", "countdown", "recording", "awaiting_permission", "abandoned", "failed"],
  ready: ["countdown", "recording", "configuring", "abandoned"],
  countdown: ["recording", "ready", "abandoned"],
  recording: ["manually_paused", "automatically_paused", "sensor_interrupted", "finishing", "recovering", "failed"],
  manually_paused: ["recording", "finishing", "abandoned", "recovering"],
  automatically_paused: ["recording", "manually_paused", "finishing", "abandoned", "recovering"],
  sensor_interrupted: ["recording", "manually_paused", "finishing", "recovering", "failed"],
  recovering: ["recording", "manually_paused", "finishing", "abandoned", "failed"],
  finishing: ["completed", "failed", "recording"],
  completed: [],
  abandoned: [],
  failed: ["recovering", "abandoned"],
};

export interface ActivityLap {
  lapNumber: number;
  kind: "manual" | "auto" | "interval" | "transition";
  label?: string;
  startElapsedSec: number;
  endElapsedSec: number;
  durationSec: number;
  distanceM: number;
  avgPaceSecPerKm: number | null;
  avgSpeedKmh: number;
  elevationGainM: number;
  avgHeartRateBpm?: number;
}

export interface ActivitySplit {
  index: number;
  label: string;
  distanceM: number;
  targetDistanceM: number;
  isPartial: boolean;
  splitSec: number;
  cumulativeSec: number;
  paceSecPerKm: number;
  speedKmh: number;
  elevationGainM: number;
  elevationLossM: number;
  lat: number;
  lng: number;
}

export interface RawGpsSample {
  lat: number;
  lng: number;
  alt?: number | null;
  accuracyM?: number | null;
  speedMs?: number | null;
  bearingDeg?: number | null;
  wallClockMs: number;
  monotonicMs: number;
  provider?: "gps" | "fused" | "simulated" | "imported";
  heartRateBpm?: number;
  cadenceSpm?: number;
  powerWatts?: number;
}

export type SampleRejectionReason =
  | "invalid_coordinates"
  | "non_monotonic_timestamp"
  | "duplicate_timestamp"
  | "poor_accuracy"
  | "impossible_speed"
  | "impossible_acceleration"
  | "stationary_drift";

export interface ProcessedGpsSample {
  lat: number;
  lng: number;
  altM?: number;
  smoothedAltM?: number;
  accuracyM?: number;
  wallClockMs: number;
  monotonicMs: number;
  segmentDistanceM: number;
  cumulativeDistanceM: number;
  instantSpeedMs: number;
  rollingSpeedMs: number;
  gradientPct?: number;
  afterGap: boolean;
  gapDurationSec?: number;
  heartRateBpm?: number;
  cadenceSpm?: number;
  powerWatts?: number;
}

export interface GpsGapMarker {
  indexBefore: number;
  startedAtMs: number;
  endedAtMs: number;
  durationSec: number;
  straightLineMeters: number;
  reason: "signal_loss" | "pause_resume";
}

export interface InProgressActivitySession {
  id: string;
  sportType: ActivitySportType;
  state: ActivitySessionState;
  batteryMode: BatteryTrackingMode;
  autoPauseEnabled: boolean;
  isSimulated: boolean;
  startedWallClockMs: number;
  startedMonotonicMs: number;
  lastSavedWallClockMs: number;
  stateEnteredMonotonicMs: number;
  manualPausedMs: number;
  autoPausedMs: number;
  rawSamples: RawGpsSample[];
  laps: ActivityLap[];
  plannedRouteId?: string;
  ghostActivityId?: string;
  shoeId?: string;
  bikeId?: string;
  multisportLegIndex?: number;
  notes?: string;
  calculationVersion: number;
}

export function isTerminalActivityState(state: ActivitySessionState): boolean {
  return state === "completed" || state === "abandoned" || state === "failed";
}

export function createActivitySession(input: {
  id: string;
  sportType: ActivitySportType;
  batteryMode?: BatteryTrackingMode;
  autoPauseEnabled?: boolean;
  isSimulated?: boolean;
  nowWallClockMs?: number;
  nowMonotonicMs?: number;
  plannedRouteId?: string;
  ghostActivityId?: string;
  shoeId?: string;
  bikeId?: string;
}): InProgressActivitySession {
  const wall = input.nowWallClockMs ?? Date.now();
  const mono = input.nowMonotonicMs ?? wall;
  return {
    id: input.id,
    sportType: input.sportType,
    state: "created",
    batteryMode: input.batteryMode ?? "balanced",
    autoPauseEnabled: input.autoPauseEnabled ?? true,
    isSimulated: input.isSimulated ?? false,
    startedWallClockMs: wall,
    startedMonotonicMs: mono,
    lastSavedWallClockMs: wall,
    stateEnteredMonotonicMs: mono,
    manualPausedMs: 0,
    autoPausedMs: 0,
    rawSamples: [],
    laps: [],
    plannedRouteId: input.plannedRouteId,
    ghostActivityId: input.ghostActivityId,
    shoeId: input.shoeId,
    bikeId: input.bikeId,
    calculationVersion: ACTIVITY_CALCULATION_VERSION,
  };
}

export function transitionActivityState(
  session: InProgressActivitySession,
  nextState: ActivitySessionState,
  nowWallClockMs = Date.now(),
  nowMonotonicMs = nowWallClockMs,
): { ok: true; session: InProgressActivitySession } | { ok: false; error: string } {
  if (session.state === nextState) {
    return { ok: true, session };
  }
  const allowed = ALLOWED_ACTIVITY_TRANSITIONS[session.state];
  if (!allowed.includes(nextState)) {
    return {
      ok: false,
      error: `Invalid activity state transition: ${session.state} → ${nextState}`,
    };
  }

  // Prevent duplicate start when already recording
  const deltaInPrevMs = Math.max(0, nowMonotonicMs - session.stateEnteredMonotonicMs);
  let manualPausedMs = session.manualPausedMs;
  let autoPausedMs = session.autoPausedMs;

  if (session.state === "manually_paused") {
    manualPausedMs += deltaInPrevMs;
  } else if (session.state === "automatically_paused") {
    autoPausedMs += deltaInPrevMs;
  }

  let startedWallClockMs = session.startedWallClockMs;
  let startedMonotonicMs = session.startedMonotonicMs;
  if (
    nextState === "recording" &&
    (session.state === "created" ||
      session.state === "configuring" ||
      session.state === "acquiring_gps" ||
      session.state === "ready" ||
      session.state === "countdown")
  ) {
    startedWallClockMs = nowWallClockMs;
    startedMonotonicMs = nowMonotonicMs;
    manualPausedMs = 0;
    autoPausedMs = 0;
  }

  return {
    ok: true,
    session: {
      ...session,
      state: nextState,
      startedWallClockMs,
      startedMonotonicMs,
      lastSavedWallClockMs: nowWallClockMs,
      stateEnteredMonotonicMs: nowMonotonicMs,
      manualPausedMs,
      autoPausedMs,
    },
  };
}

export function computeActivityTiming(
  session: InProgressActivitySession,
  nowMonotonicMs = Date.now(),
): {
  elapsedSec: number;
  movingSec: number;
  manualPausedSec: number;
  autoPausedSec: number;
} {
  if (
    session.state === "created" ||
    session.state === "configuring" ||
    session.state === "awaiting_permission" ||
    session.state === "acquiring_gps" ||
    session.state === "ready" ||
    session.state === "countdown"
  ) {
    return { elapsedSec: 0, movingSec: 0, manualPausedSec: 0, autoPausedSec: 0 };
  }
  const elapsedMs = Math.max(0, nowMonotonicMs - session.startedMonotonicMs);
  const currentPauseDelta = Math.max(0, nowMonotonicMs - session.stateEnteredMonotonicMs);
  const manualMs =
    session.manualPausedMs + (session.state === "manually_paused" ? currentPauseDelta : 0);
  const autoMs =
    session.autoPausedMs + (session.state === "automatically_paused" ? currentPauseDelta : 0);
  const movingMs = Math.max(0, elapsedMs - manualMs - autoMs);
  return {
    elapsedSec: Math.round(elapsedMs / 1000),
    movingSec: Math.round(movingMs / 1000),
    manualPausedSec: Math.round(manualMs / 1000),
    autoPausedSec: Math.round(autoMs / 1000),
  };
}

// ---------------------------------------------------------------------------
// 4. Hysteresis Auto-Pause Logic (Section 14)
// ---------------------------------------------------------------------------

export interface AutoPauseInput {
  currentState: ActivitySessionState;
  autoPauseEnabled: boolean;
  sportType: ActivitySportType;
  recentSpeedsMs: number[];
  belowThresholdDurationSec: number;
  aboveThresholdDurationSec: number;
}

/**
 * Evaluates auto-pause with hysteresis.
 * Rule: Manual pause ALWAYS takes precedence over auto-resume!
 */
export function evaluateAutoPause(input: AutoPauseInput): {
  recommendedState: "recording" | "automatically_paused" | "unchanged";
  reason?: string;
} {
  if (!input.autoPauseEnabled) return { recommendedState: "unchanged" };
  // Manual pause must NEVER be overridden by auto-resume
  if (input.currentState === "manually_paused") {
    return { recommendedState: "unchanged", reason: "Manual pause takes precedence." };
  }
  const sport = getSportDefinition(input.sportType);
  if (!sport.gpsEnabled || input.recentSpeedsMs.length === 0) {
    return { recommendedState: "unchanged" };
  }

  const avgRecent =
    input.recentSpeedsMs.reduce((sum, v) => sum + v, 0) / input.recentSpeedsMs.length;

  if (
    input.currentState === "recording" &&
    avgRecent <= sport.autoPauseStopSpeedMs &&
    input.belowThresholdDurationSec >= 5
  ) {
    return {
      recommendedState: "automatically_paused",
      reason: `Speed (${avgRecent.toFixed(2)} m/s) stayed below ${sport.autoPauseStopSpeedMs} m/s for ${input.belowThresholdDurationSec}s.`,
    };
  }

  if (
    input.currentState === "automatically_paused" &&
    avgRecent >= sport.autoPauseResumeSpeedMs &&
    input.aboveThresholdDurationSec >= 3
  ) {
    return {
      recommendedState: "recording",
      reason: `Sustained motion resumed (${avgRecent.toFixed(2)} m/s ≥ ${sport.autoPauseResumeSpeedMs} m/s).`,
    };
  }

  return { recommendedState: "unchanged" };
}

// ---------------------------------------------------------------------------
// 5. WGS-84 Geometry & Advanced GPS Quality Pipeline (Sections 12–13)
// ---------------------------------------------------------------------------

export function haversineMetersWgs84(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371008.8; // IUGG mean Earth radius (meters)
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  // Reject Null Island (0, 0) uninitialized GPS fix
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

export interface GpsPipelineOptions {
  sportType?: ActivitySportType;
  maxAccuracyM?: number;
  minDisplacementM?: number;
  gapThresholdSec?: number;
  elevationDeadbandM?: number;
  rollingWindowSec?: number;
}

export interface GpsPipelineResult {
  calculationVersion: number;
  rawCount: number;
  processed: ProcessedGpsSample[];
  gaps: GpsGapMarker[];
  rejected: { index: number; reason: SampleRejectionReason }[];
  rejectionSummary: Record<SampleRejectionReason, number>;
  totalDistanceM: number;
  elevationGainM: number;
  elevationLossM: number;
  minElevationM: number | null;
  maxElevationM: number | null;
  avgGradientPct: number | null;
  maxValidatedSpeedMs: number;
  movingTimeSec: number;
  elapsedTimeSec: number;
  avgSpeedMs: number;
  movingSpeedMs: number;
  avgPaceSecPerKm: number | null;
  movingPaceSecPerKm: number | null;
  currentRollingPaceSecPerKm: number | null;
  currentRollingSpeedMs: number;
  splits: ActivitySplit[];
  qualityScorePct: number;
}

/**
 * Pure, deterministic GPS sample validation & metrics pipeline.
 * - Keeps raw samples untouched; produces processed samples separately.
 * - Rejects invalid coordinates, duplicate/backwards timestamps, poor accuracy,
 *   impossible speed spikes, impossible acceleration jumps, and stationary drift.
 * - Marks GPS signal gaps without EVER fabricating interpolated coordinates!
 */
export function runGpsQualityPipeline(
  rawSamples: RawGpsSample[],
  options: GpsPipelineOptions = {},
): GpsPipelineResult {
  const sport = getSportDefinition(options.sportType ?? "outdoor_run");
  const maxAccuracyM = options.maxAccuracyM ?? 45;
  const minDisplacementM = options.minDisplacementM ?? 1.5;
  const gapThresholdSec = options.gapThresholdSec ?? 15;
  const elevationDeadbandM = options.elevationDeadbandM ?? 2.5;
  const rollingWindowSec = options.rollingWindowSec ?? 12;

  const rejectionSummary: Record<SampleRejectionReason, number> = {
    invalid_coordinates: 0,
    non_monotonic_timestamp: 0,
    duplicate_timestamp: 0,
    poor_accuracy: 0,
    impossible_speed: 0,
    impossible_acceleration: 0,
    stationary_drift: 0,
  };
  const rejected: { index: number; reason: SampleRejectionReason }[] = [];
  const processed: ProcessedGpsSample[] = [];
  const gaps: GpsGapMarker[] = [];

  let cumulativeDistanceM = 0;
  let movingTimeSec = 0;
  let maxValidatedSpeedMs = 0;

  for (let i = 0; i < rawSamples.length; i++) {
    const raw = rawSamples[i];

    if (!isValidCoordinate(raw.lat, raw.lng)) {
      rejectionSummary.invalid_coordinates += 1;
      rejected.push({ index: i, reason: "invalid_coordinates" });
      continue;
    }

    if (typeof raw.accuracyM === "number" && Number.isFinite(raw.accuracyM) && raw.accuracyM > maxAccuracyM) {
      rejectionSummary.poor_accuracy += 1;
      rejected.push({ index: i, reason: "poor_accuracy" });
      continue;
    }

    const prev = processed[processed.length - 1];
    if (!prev) {
      processed.push({
        lat: raw.lat,
        lng: raw.lng,
        altM: typeof raw.alt === "number" && Number.isFinite(raw.alt) ? raw.alt : undefined,
        accuracyM: typeof raw.accuracyM === "number" ? raw.accuracyM : undefined,
        wallClockMs: raw.wallClockMs,
        monotonicMs: raw.monotonicMs,
        segmentDistanceM: 0,
        cumulativeDistanceM: 0,
        instantSpeedMs: 0,
        rollingSpeedMs: 0,
        afterGap: false,
        heartRateBpm: raw.heartRateBpm,
        cadenceSpm: raw.cadenceSpm,
        powerWatts: raw.powerWatts,
      });
      continue;
    }

    const dtMs = raw.monotonicMs - prev.monotonicMs;
    if (dtMs === 0) {
      rejectionSummary.duplicate_timestamp += 1;
      rejected.push({ index: i, reason: "duplicate_timestamp" });
      continue;
    }
    if (dtMs < 0) {
      rejectionSummary.non_monotonic_timestamp += 1;
      rejected.push({ index: i, reason: "non_monotonic_timestamp" });
      continue;
    }

    const dtSec = dtMs / 1000;
    const distM = haversineMetersWgs84(prev, raw);

    // Check GPS signal loss gap BEFORE rejecting distance
    if (dtSec > gapThresholdSec) {
      // Never fabricate intermediate points across a signal gap; mark gap cleanly
      gaps.push({
        indexBefore: processed.length - 1,
        startedAtMs: prev.wallClockMs,
        endedAtMs: raw.wallClockMs,
        durationSec: Math.round(dtSec),
        straightLineMeters: Math.round(distM),
        reason: "signal_loss",
      });
      processed.push({
        lat: raw.lat,
        lng: raw.lng,
        altM: typeof raw.alt === "number" && Number.isFinite(raw.alt) ? raw.alt : undefined,
        accuracyM: typeof raw.accuracyM === "number" ? raw.accuracyM : undefined,
        wallClockMs: raw.wallClockMs,
        monotonicMs: raw.monotonicMs,
        segmentDistanceM: 0, // Do not blindly inflate distance over unverified GPS gap
        cumulativeDistanceM,
        instantSpeedMs: 0,
        rollingSpeedMs: 0,
        afterGap: true,
        gapDurationSec: Math.round(dtSec),
        heartRateBpm: raw.heartRateBpm,
        cadenceSpm: raw.cadenceSpm,
        powerWatts: raw.powerWatts,
      });
      continue;
    }

    const instantSpeedMs = distM / dtSec;

    // Speed plausibility rejection
    if (instantSpeedMs > sport.maxValidSpeedMs) {
      rejectionSummary.impossible_speed += 1;
      rejected.push({ index: i, reason: "impossible_speed" });
      continue;
    }

    // Acceleration plausibility rejection (skip for first moving step or right after gap)
    if (processed.length >= 2 && !prev.afterGap && dtSec <= 5) {
      const accel = Math.abs(instantSpeedMs - prev.instantSpeedMs) / dtSec;
      if (accel > sport.maxValidAccelMs2 && instantSpeedMs > 5) {
        rejectionSummary.impossible_acceleration += 1;
        rejected.push({ index: i, reason: "impossible_acceleration" });
        continue;
      }
    }

    // Urban canyon / stationary drift suppression
    const effectiveAccuracy = raw.accuracyM ?? 8;
    const driftFloor = Math.max(minDisplacementM, Math.min(effectiveAccuracy * 0.25, 4.5));
    if (distM < driftFloor && instantSpeedMs < sport.autoPauseStopSpeedMs) {
      rejectionSummary.stationary_drift += 1;
      rejected.push({ index: i, reason: "stationary_drift" });
      continue;
    }

    cumulativeDistanceM += distM;
    if (instantSpeedMs >= sport.autoPauseStopSpeedMs * 0.7) {
      movingTimeSec += dtSec;
    }
    if (instantSpeedMs > maxValidatedSpeedMs) {
      maxValidatedSpeedMs = instantSpeedMs;
    }

    // Compute rolling-window smoothed speed over last `rollingWindowSec`
    let windowStartIdx = processed.length - 1;
    while (
      windowStartIdx > 0 &&
      !processed[windowStartIdx].afterGap &&
      (raw.monotonicMs - processed[windowStartIdx].monotonicMs) / 1000 < rollingWindowSec
    ) {
      windowStartIdx -= 1;
    }
    const anchor = processed[windowStartIdx];
    const windowDtSec = (raw.monotonicMs - anchor.monotonicMs) / 1000;
    const windowDistM = cumulativeDistanceM - anchor.cumulativeDistanceM;
    const rollingSpeedMs = windowDtSec >= 1 ? windowDistM / windowDtSec : instantSpeedMs;

    processed.push({
      lat: raw.lat,
      lng: raw.lng,
      altM: typeof raw.alt === "number" && Number.isFinite(raw.alt) ? raw.alt : undefined,
      accuracyM: typeof raw.accuracyM === "number" ? raw.accuracyM : undefined,
      wallClockMs: raw.wallClockMs,
      monotonicMs: raw.monotonicMs,
      segmentDistanceM: distM,
      cumulativeDistanceM,
      instantSpeedMs,
      rollingSpeedMs,
      afterGap: false,
      heartRateBpm: raw.heartRateBpm,
      cadenceSpm: raw.cadenceSpm,
      powerWatts: raw.powerWatts,
    });
  }

  // Elevation smoothing (3-point moving median/average + deadband hysteresis)
  let elevationGainM = 0;
  let elevationLossM = 0;
  let minElevationM: number | null = null;
  let maxElevationM: number | null = null;
  let lastAcceptedAlt: number | null = null;

  for (let i = 0; i < processed.length; i++) {
    const p = processed[i];
    if (typeof p.altM !== "number") continue;
    const neighbors: number[] = [];
    for (let j = Math.max(0, i - 1); j <= Math.min(processed.length - 1, i + 1); j++) {
      const a = processed[j].altM;
      if (typeof a === "number") neighbors.push(a);
    }
    const smoothed = neighbors.reduce((s, v) => s + v, 0) / neighbors.length;
    p.smoothedAltM = Math.round(smoothed * 10) / 10;

    if (minElevationM === null || smoothed < minElevationM) minElevationM = smoothed;
    if (maxElevationM === null || smoothed > maxElevationM) maxElevationM = smoothed;

    if (lastAcceptedAlt === null) {
      lastAcceptedAlt = smoothed;
    } else {
      const delta = smoothed - lastAcceptedAlt;
      if (Math.abs(delta) >= elevationDeadbandM) {
        if (delta > 0) elevationGainM += delta;
        else elevationLossM += Math.abs(delta);
        if (p.segmentDistanceM >= 5) {
          p.gradientPct = Math.round((delta / p.segmentDistanceM) * 1000) / 10;
        }
        lastAcceptedAlt = smoothed;
      }
    }
  }

  const elapsedTimeSec =
    processed.length >= 2
      ? Math.max(0, (processed[processed.length - 1].monotonicMs - processed[0].monotonicMs) / 1000)
      : 0;
  const effectiveMovingSec = Math.min(elapsedTimeSec, Math.round(movingTimeSec));
  const avgSpeedMs = elapsedTimeSec > 0 ? cumulativeDistanceM / elapsedTimeSec : 0;
  const movingSpeedMs = effectiveMovingSec > 0 ? cumulativeDistanceM / effectiveMovingSec : avgSpeedMs;
  const avgPaceSecPerKm = avgSpeedMs > 0.2 ? Math.round(1000 / avgSpeedMs) : null;
  const movingPaceSecPerKm = movingSpeedMs > 0.2 ? Math.round(1000 / movingSpeedMs) : null;

  const latest = processed[processed.length - 1];
  const currentRollingSpeedMs = latest?.rollingSpeedMs ?? 0;
  const currentRollingPaceSecPerKm =
    currentRollingSpeedMs > 0.2 ? Math.round(1000 / currentRollingSpeedMs) : movingPaceSecPerKm;

  const splits = computeDistanceSplits(processed, 1000);
  const qualityScorePct =
    rawSamples.length === 0
      ? 100
      : Math.max(0, Math.min(100, Math.round((processed.length / rawSamples.length) * 100)));

  const avgGradientPct =
    cumulativeDistanceM >= 50 && (elevationGainM > 0 || elevationLossM > 0)
      ? Math.round(((elevationGainM - elevationLossM) / cumulativeDistanceM) * 1000) / 10
      : null;

  return {
    calculationVersion: ACTIVITY_CALCULATION_VERSION,
    rawCount: rawSamples.length,
    processed,
    gaps,
    rejected,
    rejectionSummary,
    totalDistanceM: Math.round(cumulativeDistanceM * 10) / 10,
    elevationGainM: Math.round(elevationGainM),
    elevationLossM: Math.round(elevationLossM),
    minElevationM: minElevationM !== null ? Math.round(minElevationM) : null,
    maxElevationM: maxElevationM !== null ? Math.round(maxElevationM) : null,
    avgGradientPct,
    maxValidatedSpeedMs: Math.round(maxValidatedSpeedMs * 100) / 100,
    movingTimeSec: effectiveMovingSec,
    elapsedTimeSec: Math.round(elapsedTimeSec),
    avgSpeedMs: Math.round(avgSpeedMs * 100) / 100,
    movingSpeedMs: Math.round(movingSpeedMs * 100) / 100,
    avgPaceSecPerKm,
    movingPaceSecPerKm,
    currentRollingPaceSecPerKm,
    currentRollingSpeedMs: Math.round(currentRollingSpeedMs * 100) / 100,
    splits,
    qualityScorePct,
  };
}

/**
 * Computes distance splits (e.g. 1000m for 1km or 1609.34m for 1mi) with
 * linear boundary interpolation and explicit partial final split handling.
 */
export function computeDistanceSplits(
  processed: ProcessedGpsSample[],
  splitDistanceM = 1000,
): ActivitySplit[] {
  if (processed.length < 2 || splitDistanceM <= 0) return [];
  const splits: ActivitySplit[] = [];
  const startMs = processed[0].monotonicMs;
  let nextBoundary = splitDistanceM;
  let lastBoundarySec = 0;
  let lastBoundaryAlt = processed[0].smoothedAltM ?? processed[0].altM ?? 0;
  let splitGain = 0;
  let splitLoss = 0;

  for (let i = 1; i < processed.length; i++) {
    const prev = processed[i - 1];
    const curr = processed[i];
    const alt = curr.smoothedAltM ?? curr.altM;
    if (typeof alt === "number") {
      const dAlt = alt - lastBoundaryAlt;
      if (dAlt > 1.5) splitGain += dAlt;
      else if (dAlt < -1.5) splitLoss += Math.abs(dAlt);
      lastBoundaryAlt = alt;
    }

    while (curr.cumulativeDistanceM >= nextBoundary && curr.cumulativeDistanceM > prev.cumulativeDistanceM) {
      const frac =
        (nextBoundary - prev.cumulativeDistanceM) /
        (curr.cumulativeDistanceM - prev.cumulativeDistanceM);
      const boundaryMs = prev.monotonicMs + frac * (curr.monotonicMs - prev.monotonicMs);
      const cumulativeSec = Math.max(1, (boundaryMs - startMs) / 1000);
      const splitSec = Math.max(1, cumulativeSec - lastBoundarySec);
      const paceSecPerKm = Math.round((splitSec / splitDistanceM) * 1000);
      const speedKmh = Math.round((splitDistanceM / splitSec) * 3.6 * 10) / 10;
      const idx = splits.length + 1;
      splits.push({
        index: idx,
        label: splitDistanceM === 1000 ? `KM ${idx}` : `Split ${idx}`,
        distanceM: splitDistanceM,
        targetDistanceM: splitDistanceM,
        isPartial: false,
        splitSec: Math.round(splitSec),
        cumulativeSec: Math.round(cumulativeSec),
        paceSecPerKm,
        speedKmh,
        elevationGainM: Math.round(splitGain),
        elevationLossM: Math.round(splitLoss),
        lat: prev.lat + frac * (curr.lat - prev.lat),
        lng: prev.lng + frac * (curr.lng - prev.lng),
      });
      lastBoundarySec = cumulativeSec;
      nextBoundary += splitDistanceM;
      splitGain = 0;
      splitLoss = 0;
    }
  }

  // Partial final split if >= 100m beyond last completed boundary
  const finalPt = processed[processed.length - 1];
  const remainderM = finalPt.cumulativeDistanceM - (nextBoundary - splitDistanceM);
  if (remainderM >= 100) {
    const totalSec = Math.max(1, (finalPt.monotonicMs - startMs) / 1000);
    const splitSec = Math.max(1, totalSec - lastBoundarySec);
    const paceSecPerKm = Math.round((splitSec / remainderM) * 1000);
    const speedKmh = Math.round((remainderM / splitSec) * 3.6 * 10) / 10;
    const idx = splits.length + 1;
    splits.push({
      index: idx,
      label: `Partial (${(remainderM / 1000).toFixed(2)} km)`,
      distanceM: Math.round(remainderM),
      targetDistanceM: splitDistanceM,
      isPartial: true,
      splitSec: Math.round(splitSec),
      cumulativeSec: Math.round(totalSec),
      paceSecPerKm,
      speedKmh,
      elevationGainM: Math.round(splitGain),
      elevationLossM: Math.round(splitLoss),
      lat: finalPt.lat,
      lng: finalPt.lng,
    });
  }

  return splits;
}

/** Converts legacy GpsTrackPoint[] into RawGpsSample[] for backward compatibility. */
export function legacyPointsToRawSamples(points: GpsTrackPoint[]): RawGpsSample[] {
  if (!points.length) return [];
  const baseTs = points[0].ts;
  return points.map((p) => ({
    lat: p.lat,
    lng: p.lng,
    alt: p.alt,
    accuracyM: p.accuracy,
    wallClockMs: p.ts,
    monotonicMs: Math.max(0, p.ts - baseTs),
    provider: "gps",
  }));
}

// ---------------------------------------------------------------------------
// 6. Rule-Based Audio Coaching Engine (Section 18)
// ---------------------------------------------------------------------------

export type AudioCueTrigger =
  | "split_complete"
  | "time_milestone"
  | "lap_marked"
  | "pace_deviation"
  | "interval_change"
  | "off_route"
  | "gps_lost"
  | "gps_recovered"
  | "low_battery"
  | "auto_paused"
  | "auto_resumed";

export interface AudioCoachingCue {
  trigger: AudioCueTrigger;
  priority: "low" | "normal" | "high";
  spokenText: string;
}

export function buildAudioCoachingCue(params: {
  trigger: AudioCueTrigger;
  valueLabel?: string;
  targetLabel?: string;
  units?: "metric" | "imperial";
}): AudioCoachingCue {
  const unitWord = params.units === "imperial" ? "mile" : "kilometer";
  switch (params.trigger) {
    case "split_complete":
      return {
        trigger: params.trigger,
        priority: "normal",
        spokenText: `${unitWord} split complete. ${params.valueLabel ?? ""}`.trim(),
      };
    case "lap_marked":
      return {
        trigger: params.trigger,
        priority: "normal",
        spokenText: `Lap marked. ${params.valueLabel ?? ""}`.trim(),
      };
    case "pace_deviation":
      return {
        trigger: params.trigger,
        priority: "normal",
        spokenText: `Pace check: currently ${params.valueLabel ?? "off target"}, target ${params.targetLabel ?? "zone"}.`,
      };
    case "interval_change":
      return {
        trigger: params.trigger,
        priority: "high",
        spokenText: `Next interval: ${params.valueLabel ?? "change pace"}.`,
      };
    case "off_route":
      return {
        trigger: params.trigger,
        priority: "high",
        spokenText: `Off planned route by ${params.valueLabel ?? "more than 50 meters"}. Check map to return.`,
      };
    case "gps_lost":
      return {
        trigger: params.trigger,
        priority: "high",
        spokenText: "GPS signal interrupted. Keep moving safely while signal reacquires.",
      };
    case "gps_recovered":
      return {
        trigger: params.trigger,
        priority: "normal",
        spokenText: "GPS signal recovered.",
      };
    case "low_battery":
      return {
        trigger: params.trigger,
        priority: "high",
        spokenText: `Battery low at ${params.valueLabel ?? "15 percent"}. Switching to low-battery GPS protection.`,
      };
    case "auto_paused":
      return { trigger: params.trigger, priority: "low", spokenText: "Auto-paused." };
    case "auto_resumed":
      return { trigger: params.trigger, priority: "low", spokenText: "Activity resumed." };
    default:
      return {
        trigger: params.trigger,
        priority: "low",
        spokenText: params.valueLabel ?? "Time milestone reached.",
      };
  }
}

// ---------------------------------------------------------------------------
// 7. Customizable Live Activity Metric Layout Presets (Section 17)
// ---------------------------------------------------------------------------

export type ActivityLayoutPresetId =
  | "map_focus"
  | "stats_focus"
  | "large_number"
  | "running"
  | "cycling"
  | "hiking"
  | "interval"
  | "heart_rate"
  | "power"
  | "battery_saver";

export type LiveMetricField =
  | "distance"
  | "moving_time"
  | "elapsed_time"
  | "current_pace"
  | "avg_pace"
  | "current_speed"
  | "avg_speed"
  | "elevation_gain"
  | "elevation_loss"
  | "gradient"
  | "calories"
  | "steps"
  | "heart_rate"
  | "cadence"
  | "power"
  | "lap_pace";

export interface ActivityLayoutPreset {
  id: ActivityLayoutPresetId;
  label: string;
  showMap: boolean;
  largeText: boolean;
  metrics: LiveMetricField[];
}

export const ACTIVITY_LAYOUT_PRESETS: Record<ActivityLayoutPresetId, ActivityLayoutPreset> = {
  map_focus: {
    id: "map_focus",
    label: "Map Focus",
    showMap: true,
    largeText: false,
    metrics: ["distance", "moving_time", "current_pace", "elevation_gain"],
  },
  stats_focus: {
    id: "stats_focus",
    label: "Stats Focus",
    showMap: false,
    largeText: false,
    metrics: ["distance", "moving_time", "current_pace", "avg_pace", "elevation_gain", "calories"],
  },
  large_number: {
    id: "large_number",
    label: "Outdoor Large",
    showMap: false,
    largeText: true,
    metrics: ["distance", "moving_time", "current_pace"],
  },
  running: {
    id: "running",
    label: "Running",
    showMap: true,
    largeText: false,
    metrics: ["distance", "moving_time", "current_pace", "avg_pace", "cadence", "elevation_gain"],
  },
  cycling: {
    id: "cycling",
    label: "Cycling",
    showMap: true,
    largeText: false,
    metrics: ["distance", "moving_time", "current_speed", "avg_speed", "elevation_gain", "power"],
  },
  hiking: {
    id: "hiking",
    label: "Hiking & Trail",
    showMap: true,
    largeText: false,
    metrics: ["distance", "moving_time", "elevation_gain", "elevation_loss", "gradient", "elapsed_time"],
  },
  interval: {
    id: "interval",
    label: "Interval",
    showMap: true,
    largeText: false,
    metrics: ["moving_time", "current_pace", "lap_pace", "distance", "heart_rate", "cadence"],
  },
  heart_rate: {
    id: "heart_rate",
    label: "Heart Rate",
    showMap: true,
    largeText: false,
    metrics: ["heart_rate", "moving_time", "distance", "current_pace", "calories", "elapsed_time"],
  },
  power: {
    id: "power",
    label: "Cycling Power",
    showMap: true,
    largeText: false,
    metrics: ["power", "cadence", "current_speed", "distance", "moving_time", "heart_rate"],
  },
  battery_saver: {
    id: "battery_saver",
    label: "Battery Saver",
    showMap: false,
    largeText: true,
    metrics: ["distance", "moving_time", "avg_pace"],
  },
};

// ---------------------------------------------------------------------------
// 8. Prompt 03–07 Integration Contracts & Synchronized Telemetry Timeline (Sections 49–53)
// ---------------------------------------------------------------------------

export interface TelemetryTimelinePoint {
  monotonicMs: number;
  wallClockMs: number;
  cumulativeDistanceM: number;
  speedMs: number;
  paceSecPerKm: number | null;
  altitudeM?: number;
  gradientPct?: number;
  heartRateBpm?: number;
  cadenceSpm?: number;
  powerWatts?: number;
  lat: number;
  lng: number;
  isAfterGap: boolean;
}

export interface TelemetryTimeline {
  activitySessionId: string;
  sportType: ActivitySportType;
  startedWallClockMs: number;
  startedMonotonicMs: number;
  calculationVersion: number;
  points: TelemetryTimelinePoint[];
  gaps: GpsGapMarker[];
}

export function buildTelemetryTimeline(
  activitySessionId: string,
  sportType: ActivitySportType,
  pipeline: GpsPipelineResult,
): TelemetryTimeline {
  const first = pipeline.processed[0];
  return {
    activitySessionId,
    sportType,
    startedWallClockMs: first?.wallClockMs ?? 0,
    startedMonotonicMs: first?.monotonicMs ?? 0,
    calculationVersion: pipeline.calculationVersion,
    points: pipeline.processed.map((p) => ({
      monotonicMs: p.monotonicMs,
      wallClockMs: p.wallClockMs,
      cumulativeDistanceM: Math.round(p.cumulativeDistanceM * 10) / 10,
      speedMs: Math.round(p.rollingSpeedMs * 100) / 100,
      paceSecPerKm: p.rollingSpeedMs > 0.2 ? Math.round(1000 / p.rollingSpeedMs) : null,
      altitudeM: p.smoothedAltM ?? p.altM,
      gradientPct: p.gradientPct,
      heartRateBpm: p.heartRateBpm,
      cadenceSpm: p.cadenceSpm,
      powerWatts: p.powerWatts,
      lat: p.lat,
      lng: p.lng,
      isAfterGap: p.afterGap,
    })),
    gaps: pipeline.gaps,
  };
}

/**
 * Prompt 03 Video Overlay & Media Synchronization query:
 * Returns telemetry points strictly inside [startMonotonicMs, endMonotonicMs]
 * without fabricating data across GPS gaps.
 */
export function queryTelemetryRange(
  timeline: TelemetryTimeline,
  startMonotonicMs: number,
  endMonotonicMs: number,
): { points: TelemetryTimelinePoint[]; hasGapOverlap: boolean } {
  const points = timeline.points.filter(
    (p) => p.monotonicMs >= startMonotonicMs && p.monotonicMs <= endMonotonicMs,
  );
  const startWall = timeline.startedWallClockMs + (startMonotonicMs - timeline.startedMonotonicMs);
  const endWall = timeline.startedWallClockMs + (endMonotonicMs - timeline.startedMonotonicMs);
  const hasGapOverlap = timeline.gaps.some(
    (g) => g.startedAtMs <= endWall && g.endedAtMs >= startWall,
  );
  return { points, hasGapOverlap };
}

export interface CameraGpsSessionContract {
  activitySessionId: string;
  cameraClipSessionId: string;
  independentLifecycles: true;
  gpsTrackingUnaffectedByCameraError: true;
  startedAtMonotonicMs: number;
  endedAtMonotonicMs?: number;
  overlayFields: ("distance" | "pace" | "speed" | "elevation" | "heart_rate" | "cadence" | "power" | "route_mini")[];
  redactCoordinatesOnExport: boolean;
}

export interface ResourceThermalSnapshot {
  gpsActive: boolean;
  cameraActive: boolean;
  batteryPercent: number | null;
  recommendedBatteryMode: BatteryTrackingMode;
  highLoadWarning: string | null;
}

export function evaluateResourceLoad(params: {
  gpsActive: boolean;
  cameraActive: boolean;
  batteryPercent: number | null;
  currentMode: BatteryTrackingMode;
}): ResourceThermalSnapshot {
  const recommended = recommendBatteryMode(params.batteryPercent, params.currentMode);
  let highLoadWarning: string | null = null;
  if (params.gpsActive && params.cameraActive && params.batteryPercent !== null && params.batteryPercent <= 20) {
    highLoadWarning = "Simultaneous GPS + camera recording at low battery — consider stopping video to preserve GPS track.";
  } else if (params.gpsActive && params.cameraActive) {
    highLoadWarning = "GPS and camera run independently; camera errors will not interrupt GPS tracking.";
  }
  return {
    gpsActive: params.gpsActive,
    cameraActive: params.cameraActive,
    batteryPercent: params.batteryPercent,
    recommendedBatteryMode: recommended,
    highLoadWarning,
  };
}
