// StrideForge — Prompt 05 Sports Science Laboratory, Adaptive Training, Endurance & Recovery Intelligence
// Strictly deterministic, provenance-tagged calculations. Never fabricates readiness, VO2 max,
// cycling power, HRV, sleep, or medical/injury diagnoses.

import { EXERCISE_KNOWLEDGE_CATALOG, exerciseKnowledgeById } from "./exercise-catalog";
import { estimate1RM } from "./analytics";
import type {
  Equipment,
  EquipmentKey,
  FitnessState,
  MuscleGroup,
  RunSession,
  WorkoutBlock,
  WorkoutPlan,
  WorkoutSession,
} from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Sports Science Metric Catalog (Section 49)
// ---------------------------------------------------------------------------

export interface SportsScienceMetricDefinition {
  metricId: string;
  name: string;
  domain: "strength" | "endurance" | "cardiovascular" | "workload" | "recovery" | "velocity";
  calculationMethod: string;
  requiredInputs: string[];
  supportedSources: string[];
  unit: string;
  algorithmVersion: string;
  knownLimitations: string;
  confidenceClass: "direct_measurement" | "validated_formula_estimate" | "observational_index";
}

export const SPORTS_SCIENCE_METRICS_CATALOG: readonly SportsScienceMetricDefinition[] = [
  {
    metricId: "SSM-1RM-MULTI",
    name: "Estimated 1-Repetition Maximum (Epley / Brzycki / Lombardi)",
    domain: "strength",
    calculationMethod: "Epley: w*(1+r/30); Brzycki: w*36/(37-r) for r<=10; Lombardi: w*r^0.10",
    requiredInputs: ["External load (kg > 0)", "Completed repetitions (1–12)"],
    supportedSources: ["logged_workout_set"],
    unit: "kg",
    algorithmVersion: "1.2.0",
    knownLimitations:
      "Estimated value only — accuracy decreases above 10 reps. Never treat estimated 1RM as a recommendation to attempt a maximal lift.",
    confidenceClass: "validated_formula_estimate",
  },
  {
    metricId: "SSM-TONNAGE",
    name: "External-Load Training Volume (Tonnage)",
    domain: "strength",
    calculationMethod: "Sum of (weightKg * reps) across completed weighted working sets",
    requiredInputs: ["Completed sets", "weightKg > 0", "reps > 0"],
    supportedSources: ["logged_workout_set"],
    unit: "kg",
    algorithmVersion: "1.0.0",
    knownLimitations: "Excludes bodyweight-only sets unless external load is recorded.",
    confidenceClass: "direct_measurement",
  },
  {
    metricId: "SSM-VBT-MEAN",
    name: "Mean Concentric Velocity & Velocity Loss",
    domain: "velocity",
    calculationMethod: "Concentric bar displacement (m) / concentric duration (s); % loss from fastest rep in set",
    requiredInputs: ["Calibrated reference distance OR external linear/IMU sensor", "Concentric phase timing"],
    supportedSources: ["calibrated_barbell_camera", "external_vbt_sensor", "uncalibrated_relative"],
    unit: "m/s",
    algorithmVersion: "1.1.0",
    knownLimitations:
      "Uncalibrated smartphone video yields relative tempo observations only and must NOT prescribe exact loads.",
    confidenceClass: "validated_formula_estimate",
  },
  {
    metricId: "SSM-SRPE-LOAD",
    name: "Session-RPE Internal Training Load",
    domain: "workload",
    calculationMethod: "Foster sRPE = sessionDurationMin * sessionRPE (1–10 scale)",
    requiredInputs: ["Session duration (min)", "User-reported RPE or effort rating"],
    supportedSources: ["workout_session", "activity_session"],
    unit: "AU (Arbitrary Units)",
    algorithmVersion: "1.0.0",
    knownLimitations:
      "Internal subjective load estimate; do not merge blindly with raw strength tonnage into a single unexplained score.",
    confidenceClass: "observational_index",
  },
  {
    metricId: "SSM-ACUTE-CHRONIC",
    name: "7-Day Acute vs 28-Day Chronic Workload Trend",
    domain: "workload",
    calculationMethod: "Rolling 7-day sRPE load vs 28-day weekly average sRPE load (EWMA option)",
    requiredInputs: ["At least 14 days of recorded sessions for baseline"],
    supportedSources: ["workout_session", "activity_session"],
    unit: "ratio & AU",
    algorithmVersion: "1.1.0",
    knownLimitations:
      "Descriptive workload trend ONLY — workload ratios are NOT validated clinical injury predictors.",
    confidenceClass: "observational_index",
  },
  {
    metricId: "SSM-VO2-FIELD",
    name: "Estimated VO2 Max (Field / Wearable)",
    domain: "cardiovascular",
    calculationMethod:
      "Cooper 12-min equivalent or VDOT/Jack Daniels running velocity approximation for steady maximal efforts >= 3 km",
    requiredInputs: ["Qualified steady run >= 3.0 km (duration >= 12 min) OR authorized wearable VO2 estimate"],
    supportedSources: ["qualified_running_session", "wearable_health_connect"],
    unit: "mL/kg/min",
    algorithmVersion: "1.0.0",
    knownLimitations:
      "Field/smartphone estimates are NOT equivalent to laboratory indirect calorimetry (metabolic cart).",
    confidenceClass: "validated_formula_estimate",
  },
  {
    metricId: "SSM-RIEGEL-RACE",
    name: "Confidence-Aware Race Completion Forecast",
    domain: "endurance",
    calculationMethod: "Riegel T2 = T1 * (D2 / D1)^1.06 with +/- uncertainty band adjusted for distance gap & consistency",
    requiredInputs: ["Comparable run >= 3 km within last 90 days", "Weekly running consistency"],
    supportedSources: ["activity_session"],
    unit: "min:sec range",
    algorithmVersion: "1.1.0",
    knownLimitations:
      "Estimates depend on terrain, heat, pacing, and aerobic durability; short runs (<8 km) cannot reliably guarantee marathon finish times.",
    confidenceClass: "validated_formula_estimate",
  },
  {
    metricId: "SSM-FTP-EST",
    name: "Cycling Functional Threshold Power (FTP) & Zones",
    domain: "endurance",
    calculationMethod: "95% of sustained 20-min measured power (only when power meter data exists)",
    requiredInputs: ["Direct power meter readings (watts) >= 20 min sustained"],
    supportedSources: ["ble_cycling_power_meter", "smart_trainer_power"],
    unit: "W & W/kg",
    algorithmVersion: "1.0.0",
    knownLimitations:
      "Strictly withheld (null) when only cadence or HR is recorded. Never fabricated from speed or cadence.",
    confidenceClass: "validated_formula_estimate",
  },
  {
    metricId: "SSM-READINESS-V1",
    name: "StrideForge Transparent Readiness Index",
    domain: "recovery",
    calculationMethod:
      "Weighted deviation against personal baselines using ONLY available inputs (sleep, RHR, HRV, wellness check-in, acute load). Returns null when <2 inputs exist.",
    requiredInputs: ["At least 2 independent signals (e.g., logged sleep/wellness + recent training load or biometrics)"],
    supportedSources: ["wellness_checkin", "sleep_record", "hrv_record", "rhr_record", "training_load"],
    unit: "0–100 index (or Insufficient Data)",
    algorithmVersion: "1.0.0",
    knownLimitations:
      "Not medical clearance to exercise. Never fabricated for new users without recorded data.",
    confidenceClass: "observational_index",
  },
];

// ---------------------------------------------------------------------------
// 2. Biometric Records, Wellness Check-Ins & Baselines (Sections 59–65)
// ---------------------------------------------------------------------------

export interface BiometricReading {
  id: string;
  date: string; // YYYY-MM-DD
  recordedAt: string;
  source: "health_connect" | "wear_os" | "ble_strap" | "manual_entry";
  deviceLabel?: string;
  restingHrBpm?: number;
  hrvMs?: number;
  hrvMethod?: "rmssd" | "sdnn";
  hrvDurationSec?: number;
  sleepHours?: number;
  bedtimeIso?: string;
  wakeTimeIso?: string;
  sleepStagesEstimated?: { deepMin: number; remMin: number; lightMin: number; awakeMin: number };
  sleepInterruptions?: number;
  wearableVo2Max?: number;
}

export interface WellnessCheckIn {
  id: string;
  date: string; // YYYY-MM-DD
  recordedAt: string;
  energy: 1 | 2 | 3 | 4 | 5;
  fatigue: 1 | 2 | 3 | 4 | 5; // 5 = very fatigued
  soreness: 1 | 2 | 3 | 4 | 5; // 5 = very sore
  stress: 1 | 2 | 3 | 4 | 5;
  motivation: 1 | 2 | 3 | 4 | 5;
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  soreMuscles: MuscleGroup[];
  discomfortNote?: string;
  notes?: string;
}

export interface BiometricBaselineMetric {
  metric: "resting_hr" | "hrv_rmssd" | "sleep_hours" | "wellness_fatigue";
  label: string;
  unit: string;
  baselineValue: number | null;
  latestValue: number | null;
  deviationPct: number | null;
  sampleCount: number;
  minimumRequired: number;
  status: "established" | "insufficient_data";
  provenanceNote: string;
}

export function computeBiometricBaselines(
  readings: BiometricReading[],
  checkIns: WellnessCheckIn[],
  vitalsByDate?: FitnessState["vitalsByDate"],
): BiometricBaselineMetric[] {
  const sorted = [...readings].sort((a, b) => a.date.localeCompare(b.date));

  // Resting HR
  const rhrVals = sorted.filter((r) => typeof r.restingHrBpm === "number" && r.restingHrBpm > 25 && r.restingHrBpm < 140);
  const rhrLatest = rhrVals[rhrVals.length - 1]?.restingHrBpm ?? null;
  const rhrBase =
    rhrVals.length >= 3
      ? Math.round((rhrVals.reduce((s, r) => s + (r.restingHrBpm ?? 0), 0) / rhrVals.length) * 10) / 10
      : null;

  // HRV — STRICTLY do not mix incompatible HRV methods (filter to RMSSD primary, preserve provenance)
  const rmssdVals = sorted.filter(
    (r) => typeof r.hrvMs === "number" && r.hrvMs > 5 && r.hrvMs < 250 && (r.hrvMethod ?? "rmssd") === "rmssd",
  );
  const hrvLatest = rmssdVals[rmssdVals.length - 1]?.hrvMs ?? null;
  const hrvBase =
    rmssdVals.length >= 3
      ? Math.round((rmssdVals.reduce((s, r) => s + (r.hrvMs ?? 0), 0) / rmssdVals.length) * 10) / 10
      : null;

  // Sleep duration (combine readings + explicit user-logged vitalsByDate.sleepHours without fabricating)
  const sleepMap = new Map<string, number>();
  for (const r of sorted) {
    if (typeof r.sleepHours === "number" && r.sleepHours > 0) sleepMap.set(r.date, r.sleepHours);
  }
  for (const [dk, v] of Object.entries(vitalsByDate ?? {})) {
    if (typeof v.sleepHours === "number" && v.sleepHours > 0 && !sleepMap.has(dk)) {
      sleepMap.set(dk, v.sleepHours);
    }
  }
  const sleepDates = [...sleepMap.keys()].sort();
  const sleepVals = sleepDates.map((d) => sleepMap.get(d)!);
  const sleepLatest = sleepVals[sleepVals.length - 1] ?? null;
  const sleepBase =
    sleepVals.length >= 3
      ? Math.round((sleepVals.reduce((s, n) => s + n, 0) / sleepVals.length) * 10) / 10
      : null;

  // Wellness fatigue
  const sortedCheckIns = [...checkIns].sort((a, b) => a.date.localeCompare(b.date));
  const fatLatest = sortedCheckIns[sortedCheckIns.length - 1]?.fatigue ?? null;
  const fatBase =
    sortedCheckIns.length >= 3
      ? Math.round((sortedCheckIns.reduce((s, c) => s + c.fatigue, 0) / sortedCheckIns.length) * 10) / 10
      : null;

  const pctDiff = (latest: number | null, base: number | null) =>
    latest !== null && base !== null && base > 0 ? Math.round(((latest - base) / base) * 1000) / 10 : null;

  return [
    {
      metric: "resting_hr",
      label: "Resting Heart Rate",
      unit: "bpm",
      baselineValue: rhrBase,
      latestValue: rhrLatest,
      deviationPct: pctDiff(rhrLatest, rhrBase),
      sampleCount: rhrVals.length,
      minimumRequired: 3,
      status: rhrVals.length >= 3 ? "established" : "insufficient_data",
      provenanceNote: rhrVals.length
        ? `Source: ${rhrVals[rhrVals.length - 1].source.replace(/_/g, " ")} (${rhrVals.length} readings)`
        : "No resting HR readings imported or entered.",
    },
    {
      metric: "hrv_rmssd",
      label: "HRV (RMSSD only)",
      unit: "ms",
      baselineValue: hrvBase,
      latestValue: hrvLatest,
      deviationPct: pctDiff(hrvLatest, hrvBase),
      sampleCount: rmssdVals.length,
      minimumRequired: 3,
      status: rmssdVals.length >= 3 ? "established" : "insufficient_data",
      provenanceNote: rmssdVals.length
        ? `Method: RMSSD (${rmssdVals[rmssdVals.length - 1].hrvDurationSec ?? 300}s, ${rmssdVals[rmssdVals.length - 1].source.replace(/_/g, " ")}) — SDNN excluded to prevent mixing methods.`
        : "No compatible RMSSD HRV readings recorded. Ordinary HRV fluctuations do not diagnose illness.",
    },
    {
      metric: "sleep_hours",
      label: "Sleep Duration",
      unit: "h",
      baselineValue: sleepBase,
      latestValue: sleepLatest,
      deviationPct: pctDiff(sleepLatest, sleepBase),
      sampleCount: sleepVals.length,
      minimumRequired: 3,
      status: sleepVals.length >= 3 ? "established" : "insufficient_data",
      provenanceNote: sleepVals.length
        ? `Recorded across ${sleepVals.length} night(s). Consumer wearable sleep stages are estimates, not clinical polysomnography.`
        : "No sleep sessions logged yet.",
    },
    {
      metric: "wellness_fatigue",
      label: "Self-Reported Fatigue",
      unit: "/5",
      baselineValue: fatBase,
      latestValue: fatLatest,
      deviationPct: pctDiff(fatLatest, fatBase),
      sampleCount: sortedCheckIns.length,
      minimumRequired: 3,
      status: sortedCheckIns.length >= 3 ? "established" : "insufficient_data",
      provenanceNote: sortedCheckIns.length
        ? `Voluntary daily check-ins (${sortedCheckIns.length} logged). Context only, not medical diagnosis.`
        : "Optional wellness check-in not yet logged.",
    },
  ];
}

// ---------------------------------------------------------------------------
// 3. Training Load & Rolling Workload Engine (Sections 56–58)
// ---------------------------------------------------------------------------

export interface TrainingLoadSummary {
  acute7dSrpeLoad: number;
  chronic28dWeeklyAvgSrpeLoad: number;
  workloadRatio: number | null; // null if chronic baseline insufficient (<14d or 0)
  weeklyExternalTonnageKg: number;
  weeklyEnduranceKm: number;
  sessionsLast7d: number;
  sessionsLast28d: number;
  intensityDistribution: {
    lowPct: number;
    moderatePct: number;
    highPct: number;
    method: string;
  };
  trendStatus: "insufficient_history" | "deload_light" | "steady" | "elevated_ramp";
  disclaimer: string;
}

function workoutToSrpe(w: WorkoutSession): number {
  const rpe =
    w.difficulty === "too_hard" ? 8.5 : w.difficulty === "too_easy" ? 5 : 6.8;
  return Math.round(Math.max(5, w.minutes) * rpe);
}

function runToSrpe(r: RunSession): number {
  const rpe = r.effort ? Math.min(10, Math.max(2, r.effort * 2)) : 6;
  return Math.round(Math.max(5, r.durationMin) * rpe);
}

export function computeTrainingLoadSummary(
  workoutSessions: WorkoutSession[],
  runSessions: RunSession[],
  referenceDate = new Date(),
): TrainingLoadSummary {
  const refMs = referenceDate.getTime();
  const dayMs = 86_400_000;
  const cutoff7 = refMs - 7 * dayMs;
  const cutoff28 = refMs - 28 * dayMs;

  let acute7d = 0;
  let total28d = 0;
  let tonnage7d = 0;
  let km7d = 0;
  let count7 = 0;
  let count28 = 0;
  let lowMin = 0;
  let modMin = 0;
  let highMin = 0;
  let earliestMs = refMs;

  for (const w of workoutSessions) {
    const t = new Date(w.date).getTime();
    if (t < cutoff28 || t > refMs + dayMs) continue;
    earliestMs = Math.min(earliestMs, t);
    const load = workoutToSrpe(w);
    total28d += load;
    count28++;
    if (w.difficulty === "too_easy") lowMin += w.minutes;
    else if (w.difficulty === "too_hard") highMin += w.minutes;
    else modMin += w.minutes;

    if (t >= cutoff7) {
      acute7d += load;
      tonnage7d += w.totalVolumeKg ?? 0;
      count7++;
    }
  }

  for (const r of runSessions) {
    const t = new Date(r.date).getTime();
    if (t < cutoff28 || t > refMs + dayMs) continue;
    earliestMs = Math.min(earliestMs, t);
    const load = runToSrpe(r);
    total28d += load;
    count28++;
    const effort = r.effort ?? 3;
    if (effort <= 2) lowMin += r.durationMin;
    else if (effort >= 4) highMin += r.durationMin;
    else modMin += r.durationMin;

    if (t >= cutoff7) {
      acute7d += load;
      km7d += r.distanceKm;
      count7++;
    }
  }

  const chronicWeekly = Math.round(total28d / 4);
  const spanDays = (refMs - earliestMs) / dayMs;
  const hasSufficientHistory = count28 >= 4 && chronicWeekly > 0 && spanDays >= 10;
  const ratio = hasSufficientHistory ? Math.round((acute7d / chronicWeekly) * 100) / 100 : null;

  const totalMin = Math.max(1, lowMin + modMin + highMin);
  const hasMin = lowMin + modMin + highMin > 0;

  let trendStatus: TrainingLoadSummary["trendStatus"] = "insufficient_history";
  if (ratio !== null) {
    if (ratio < 0.75) trendStatus = "deload_light";
    else if (ratio <= 1.25) trendStatus = "steady";
    else trendStatus = "elevated_ramp";
  }

  return {
    acute7dSrpeLoad: acute7d,
    chronic28dWeeklyAvgSrpeLoad: chronicWeekly,
    workloadRatio: ratio,
    weeklyExternalTonnageKg: Math.round(tonnage7d),
    weeklyEnduranceKm: Math.round(km7d * 10) / 10,
    sessionsLast7d: count7,
    sessionsLast28d: count28,
    intensityDistribution: {
      lowPct: hasMin ? Math.round((lowMin / totalMin) * 100) : 0,
      moderatePct: hasMin ? Math.round((modMin / totalMin) * 100) : 0,
      highPct: hasMin ? Math.round((highMin / totalMin) * 100) : 0,
      method: "Session-RPE / effort 3-zone estimate (separate from strength tonnage)",
    },
    trendStatus,
    disclaimer:
      "Workload trends summarize recorded session-RPE and external volume separately. Workload ratios are descriptive only and are NOT validated injury predictions.",
  };
}

// ---------------------------------------------------------------------------
// 4. Truthful Daily Readiness Intelligence (Sections 59–60, 133, 147–148)
// ---------------------------------------------------------------------------

export interface DailyReadinessReport {
  status: "ready" | "moderate" | "conservative" | "insufficient_data";
  score: number | null; // STRICTLY null when insufficient data — NEVER fabricated
  availableInputs: string[];
  missingInputs: string[];
  provenanceBreakdown: { signal: string; value: string; source: string }[];
  observations: string[];
  suggestedConsiderations: string[];
  disclaimer: string;
}

export function computeDailyReadiness(params: {
  workoutSessions: WorkoutSession[];
  runSessions: RunSession[];
  biometrics: BiometricReading[];
  checkIns: WellnessCheckIn[];
  vitalsByDate?: FitnessState["vitalsByDate"];
  todayDateKey: string;
  referenceDate?: Date;
}): DailyReadinessReport {
  const refDate = params.referenceDate ?? new Date(`${params.todayDateKey}T12:00:00Z`);
  const baselines = computeBiometricBaselines(params.biometrics, params.checkIns, params.vitalsByDate);
  const load = computeTrainingLoadSummary(params.workoutSessions, params.runSessions, refDate);

  const availableInputs: string[] = [];
  const missingInputs: string[] = [];
  const provenanceBreakdown: { signal: string; value: string; source: string }[] = [];
  const observations: string[] = [];

  // 1. Sleep (today or most recent within 24h)
  const sleepVital = params.vitalsByDate?.[params.todayDateKey]?.sleepHours;
  const recentBio = [...params.biometrics]
    .filter((b) => b.date <= params.todayDateKey)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const sleepHours = recentBio?.sleepHours ?? sleepVital;
  if (typeof sleepHours === "number" && sleepHours > 0) {
    availableInputs.push("Sleep duration");
    provenanceBreakdown.push({
      signal: "Sleep Duration",
      value: `${sleepHours} h`,
      source: recentBio?.sleepHours ? recentBio.source.replace(/_/g, " ") : "user-logged vitals",
    });
  } else {
    missingInputs.push("Sleep duration");
  }

  // 2. Resting HR
  if (typeof recentBio?.restingHrBpm === "number") {
    availableInputs.push("Resting heart rate");
    provenanceBreakdown.push({
      signal: "Resting Heart Rate",
      value: `${recentBio.restingHrBpm} bpm`,
      source: recentBio.source.replace(/_/g, " "),
    });
  } else {
    missingInputs.push("Resting heart rate (wearable / manual)");
  }

  // 3. HRV
  if (typeof recentBio?.hrvMs === "number") {
    availableInputs.push(`HRV (${(recentBio.hrvMethod ?? "rmssd").toUpperCase()})`);
    provenanceBreakdown.push({
      signal: `HRV (${(recentBio.hrvMethod ?? "rmssd").toUpperCase()})`,
      value: `${recentBio.hrvMs} ms`,
      source: recentBio.source.replace(/_/g, " "),
    });
  } else {
    missingInputs.push("HRV measurement (Health Connect / wearable)");
  }

  // 4. Wellness check-in (within last 2 days)
  const latestCheckIn = [...params.checkIns]
    .filter((c) => c.date <= params.todayDateKey)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const checkInFresh =
    latestCheckIn &&
    Math.abs(new Date(`${params.todayDateKey}T12:00:00Z`).getTime() - new Date(`${latestCheckIn.date}T12:00:00Z`).getTime()) <=
      2 * 86_400_000;
  if (checkInFresh && latestCheckIn) {
    availableInputs.push("Daily wellness check-in");
    provenanceBreakdown.push({
      signal: "Self-Reported Wellness",
      value: `Energy ${latestCheckIn.energy}/5 · Fatigue ${latestCheckIn.fatigue}/5 · Soreness ${latestCheckIn.soreness}/5`,
      source: `user check-in (${latestCheckIn.date})`,
    });
  } else {
    missingInputs.push("Daily wellness check-in (optional)");
  }

  // 5. Recent training load
  const hasTrainingHistory = load.sessionsLast28d > 0;
  if (hasTrainingHistory) {
    availableInputs.push("Recent training load");
    provenanceBreakdown.push({
      signal: "7-Day Internal Load",
      value: `${load.acute7dSrpeLoad} AU (${load.sessionsLast7d} sessions)`,
      source: "logged workouts & runs",
    });
  } else {
    missingInputs.push("Recorded workout or activity history");
  }

  // STRICT ANTI-FABRICATION RULE (Sections 60, 133, 148):
  // Require at least 2 independent signals (not workout history alone, and NEVER for empty new users).
  const hasBiometricOrWellness =
    typeof sleepHours === "number" ||
    typeof recentBio?.restingHrBpm === "number" ||
    typeof recentBio?.hrvMs === "number" ||
    Boolean(checkInFresh);

  if (availableInputs.length < 2 || !hasBiometricOrWellness) {
    return {
      status: "insufficient_data",
      score: null,
      availableInputs,
      missingInputs,
      provenanceBreakdown,
      observations: [
        "Insufficient recovery information to compute a readiness index without fabricating biometrics.",
        "Absence of wearable data is never treated as proof of complete recovery.",
      ],
      suggestedConsiderations: [
        "Complete the optional 20-second Daily Wellness Check-In or log sleep hours to establish your personal baseline.",
        "Start with a moderate effort warm-up and auto-regulate intensity based on how you feel.",
      ],
      disclaimer:
        "Readiness estimates are informational training aids based strictly on available inputs — never medical clearance to exercise.",
    };
  }

  // Transparent weighted index across ONLY available signals
  let totalWeight = 0;
  let weightedSum = 0;

  if (typeof sleepHours === "number" && sleepHours > 0) {
    const sleepScore = Math.max(20, Math.min(100, Math.round((sleepHours / 8) * 92)));
    weightedSum += sleepScore * 0.3;
    totalWeight += 0.3;
    if (sleepHours < 6.5) observations.push(`Shorter recorded sleep (${sleepHours}h) — consider moderating top-end intensity.`);
    else observations.push(`Recorded sleep duration (${sleepHours}h) supports normal training volume.`);
  }

  if (checkInFresh && latestCheckIn) {
    const wellnessScore = Math.round(
      ((latestCheckIn.energy + latestCheckIn.sleepQuality + (6 - latestCheckIn.fatigue) + (6 - latestCheckIn.soreness)) / 20) *
        100,
    );
    weightedSum += wellnessScore * 0.35;
    totalWeight += 0.35;
    if (latestCheckIn.soreness >= 4 || latestCheckIn.fatigue >= 4) {
      observations.push(
        `Elevated user-reported fatigue (${latestCheckIn.fatigue}/5) or soreness (${latestCheckIn.soreness}/5)${
          latestCheckIn.soreMuscles.length ? ` in ${latestCheckIn.soreMuscles.join(", ")}` : ""
        }.`,
      );
    }
  }

  const rhrBase = baselines.find((b) => b.metric === "resting_hr");
  if (typeof recentBio?.restingHrBpm === "number") {
    const diff = rhrBase?.baselineValue ? recentBio.restingHrBpm - rhrBase.baselineValue : 0;
    const rhrScore = Math.max(30, Math.min(100, Math.round(82 - diff * 4)));
    weightedSum += rhrScore * 0.15;
    totalWeight += 0.15;
    if (diff >= 5) observations.push(`Resting HR (+${diff.toFixed(1)} bpm above personal baseline) suggests conservative pacing.`);
  }

  const hrvBase = baselines.find((b) => b.metric === "hrv_rmssd");
  if (typeof recentBio?.hrvMs === "number") {
    const pct = hrvBase?.deviationPct ?? 0;
    const hrvScore = Math.max(30, Math.min(100, Math.round(78 + pct * 0.8)));
    weightedSum += hrvScore * 0.2;
    totalWeight += 0.2;
    if (pct <= -12) observations.push(`HRV is ${Math.abs(pct).toFixed(0)}% below your RMSSD baseline (informational trend, not a diagnosis).`);
  }

  if (hasTrainingHistory) {
    const loadScore =
      load.trendStatus === "elevated_ramp" ? 58 : load.trendStatus === "deload_light" ? 86 : 78;
    weightedSum += loadScore * 0.15;
    totalWeight += 0.15;
    if (load.trendStatus === "elevated_ramp") {
      observations.push(`Recent 7-day workload (${load.acute7dSrpeLoad} AU) is noticeably higher than your 28-day average.`);
    }
  }

  const score = Math.max(15, Math.min(98, Math.round(weightedSum / Math.max(0.01, totalWeight))));
  const status: DailyReadinessReport["status"] =
    score >= 74 ? "ready" : score >= 52 ? "moderate" : "conservative";

  const suggestedConsiderations =
    status === "ready"
      ? [
          "Proceed with your planned session if warm-up reps feel crisp.",
          "Maintain hydration and steady warm-up progression.",
        ]
      : status === "moderate"
        ? [
            "Keep your planned session structure, capping working sets around RPE 7–8.",
            "Swap high-impact drills for controlled tempo or mobility alternatives if fatigue rises.",
          ]
        : [
            "Consider a shorter 20–30 minute recovery, mobility, or lower-intensity session today.",
            "Prioritize sleep consistency, hydration, and rest before heavy loading.",
          ];

  return {
    status,
    score,
    availableInputs,
    missingInputs,
    provenanceBreakdown,
    observations,
    suggestedConsiderations,
    disclaimer:
      "Estimated readiness combines ONLY available logged signals (missing inputs are disclosed above) and is NOT medical clearance to exercise.",
  };
}

// ---------------------------------------------------------------------------
// 5. Sleep & Training Observational Relationship (Section 64)
// ---------------------------------------------------------------------------

export interface SleepTrainingComparison {
  sampleDays: number;
  avgSleepOnWorkoutDays: number | null;
  avgSleepOnRestDays: number | null;
  workoutsAfterShortSleepCount: number;
  observation: string;
  disclaimer: string;
}

export function analyzeSleepTrainingRelationship(
  workouts: WorkoutSession[],
  biometrics: BiometricReading[],
  vitalsByDate?: FitnessState["vitalsByDate"],
): SleepTrainingComparison {
  const sleepByDate = new Map<string, number>();
  for (const [dk, v] of Object.entries(vitalsByDate ?? {})) {
    if (typeof v.sleepHours === "number" && v.sleepHours > 0) sleepByDate.set(dk, v.sleepHours);
  }
  for (const b of biometrics) {
    if (typeof b.sleepHours === "number" && b.sleepHours > 0) sleepByDate.set(b.date, b.sleepHours);
  }

  const workoutDates = new Set(workouts.map((w) => w.date.slice(0, 10)));
  const wSleeps: number[] = [];
  const rSleeps: number[] = [];
  let shortSleepWorkouts = 0;

  for (const [dk, hrs] of sleepByDate.entries()) {
    if (workoutDates.has(dk)) {
      wSleeps.push(hrs);
      if (hrs < 6.5) shortSleepWorkouts++;
    } else {
      rSleeps.push(hrs);
    }
  }

  const avg = (arr: number[]) =>
    arr.length ? Math.round((arr.reduce((s, n) => s + n, 0) / arr.length) * 10) / 10 : null;

  const avgW = avg(wSleeps);
  const avgR = avg(rSleeps);

  return {
    sampleDays: sleepByDate.size,
    avgSleepOnWorkoutDays: avgW,
    avgSleepOnRestDays: avgR,
    workoutsAfterShortSleepCount: shortSleepWorkouts,
    observation:
      sleepByDate.size < 3
        ? "Log at least 3 nights of sleep to observe personal sleep-and-training patterns."
        : `Across ${sleepByDate.size} logged nights, average sleep was ${avgW ?? "N/A"}h on training days vs ${avgR ?? "N/A"}h on non-training days (${shortSleepWorkouts} session(s) followed <6.5h sleep).`,
    disclaimer: "Observational comparison only — correlation does not prove causation.",
  };
}

// ---------------------------------------------------------------------------
// 6. Muscle Training Intelligence & Honest Recovery Categories (Sections 67–70)
// ---------------------------------------------------------------------------

export type MuscleRecoveryCategory =
  | "recently_trained"
  | "recovery_in_progress"
  | "lower_recent_workload"
  | "insufficient_info";

export interface MuscleRecoveryEntry {
  muscle: MuscleGroup;
  setsLast7Days: number;
  setsLast14Days: number;
  hoursSinceLastTrained: number | null;
  reportedSore: boolean;
  category: MuscleRecoveryCategory;
  categoryLabel: string;
  recentExercises: string[];
  guidance: string;
}

export interface MuscleBalanceObservation {
  upperBodySets14d: number;
  lowerBodySets14d: number;
  pushSets14d: number;
  pullSets14d: number;
  underrepresentedMuscles: MuscleGroup[];
  observations: string[];
  disclaimer: string;
}

const TRACKED_MUSCLES: readonly MuscleGroup[] = ["chest", "back", "shoulders", "arms", "core", "glutes", "legs"];

export function computeMuscleRecoveryMap(
  sessions: WorkoutSession[],
  latestCheckIn?: WellnessCheckIn,
  referenceDate = new Date(),
): MuscleRecoveryEntry[] {
  const refMs = referenceDate.getTime();
  const dayMs = 86_400_000;
  const soreSet = new Set(latestCheckIn?.soreMuscles ?? []);

  return TRACKED_MUSCLES.map((muscle) => {
    let sets7 = 0;
    let sets14 = 0;
    let latestMs: number | null = null;
    const recentExerciseSet = new Set<string>();

    for (const s of sessions) {
      const t = new Date(s.date).getTime();
      if (t > refMs + dayMs || t < refMs - 14 * dayMs) continue;
      for (const log of s.setLogs ?? []) {
        const ex = exerciseKnowledgeById.get(log.exerciseId);
        if (!ex) continue;
        const involves = ex.muscles.includes(muscle) || ex.secondaryMuscles.includes(muscle);
        if (!involves) continue;
        const doneSets = log.sets.filter((st) => st.done).length;
        if (doneSets <= 0) continue;
        const weight = ex.muscles.includes(muscle) ? 1 : 0.5;
        sets14 += doneSets * weight;
        if (t >= refMs - 7 * dayMs) sets7 += doneSets * weight;
        if (latestMs === null || t > latestMs) latestMs = t;
        recentExerciseSet.add(ex.name);
      }
    }

    const hoursSince = latestMs !== null ? Math.max(0, Math.round((refMs - latestMs) / 3_600_000)) : null;
    const reportedSore = soreSet.has(muscle);

    // Honest categorical labels — NEVER false precision like "87% recovered"
    let category: MuscleRecoveryCategory = "insufficient_info";
    if (sessions.length === 0) {
      category = "insufficient_info";
    } else if (reportedSore || (hoursSince !== null && hoursSince <= 30 && sets7 >= 3)) {
      category = "recently_trained";
    } else if (hoursSince !== null && hoursSince <= 60 && sets7 >= 2) {
      category = "recovery_in_progress";
    } else {
      category = "lower_recent_workload";
    }

    const labelMap: Record<MuscleRecoveryCategory, string> = {
      recently_trained: "Recently Trained",
      recovery_in_progress: "Estimated Recovery in Progress",
      lower_recent_workload: "Lower Recent Workload",
      insufficient_info: "Insufficient Information",
    };

    const guidanceMap: Record<MuscleRecoveryCategory, string> = {
      recently_trained: reportedSore
        ? "User-reported soreness + recent sets — favor gentle mobility or alternate muscle groups today."
        : "Trained within the last 30h — allow recovery or use light technique work if training again.",
      recovery_in_progress: "Moderate recency — suitable for moderate volume if warm-up feels comfortable.",
      lower_recent_workload: "Lower recorded set volume recently — good candidate for today's focus.",
      insufficient_info: "No recent recorded sets for this group yet.",
    };

    return {
      muscle,
      setsLast7Days: Math.round(sets7 * 10) / 10,
      setsLast14Days: Math.round(sets14 * 10) / 10,
      hoursSinceLastTrained: hoursSince,
      reportedSore,
      category,
      categoryLabel: labelMap[category],
      recentExercises: [...recentExerciseSet].slice(0, 4),
      guidance: guidanceMap[category],
    };
  });
}

export function analyzeMuscleBalance(sessions: WorkoutSession[], referenceDate = new Date()): MuscleBalanceObservation {
  const refMs = referenceDate.getTime();
  const cutoff14 = refMs - 14 * 86_400_000;
  let upper = 0;
  let lower = 0;
  let push = 0;
  let pull = 0;
  const byMuscle: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    arms: 0,
    core: 0,
    glutes: 0,
    legs: 0,
    full: 0,
  };

  for (const s of sessions) {
    const t = new Date(s.date).getTime();
    if (t < cutoff14 || t > refMs + 86_400_000) continue;
    for (const log of s.setLogs ?? []) {
      const ex = exerciseKnowledgeById.get(log.exerciseId);
      if (!ex) continue;
      const done = log.sets.filter((st) => st.done).length;
      if (done <= 0) continue;
      for (const m of ex.muscles) byMuscle[m] += done;
      if (ex.pattern === "push") push += done;
      if (ex.pattern === "pull") pull += done;
      if (ex.muscles.some((m) => m === "chest" || m === "back" || m === "shoulders" || m === "arms")) {
        upper += done;
      }
      if (ex.muscles.some((m) => m === "legs" || m === "glutes")) {
        lower += done;
      }
    }
  }

  const underrepresented = TRACKED_MUSCLES.filter((m) => byMuscle[m] < 2);
  const observations: string[] = [];
  if (upper + lower === 0) {
    observations.push("Complete strength workouts with set logs to observe 14-day movement balance.");
  } else {
    if (push > pull * 1.5 && push >= 6) {
      observations.push(`Recorded pushing sets (${push}) exceed pulling sets (${pull}) over the last 14 days — consider adding rowing or pull-apart work.`);
    }
    if (upper > lower * 1.6 && upper >= 8) {
      observations.push(`Upper-body volume (${upper} sets) is higher than lower-body (${lower} sets) recently.`);
    }
    if (underrepresented.length) {
      observations.push(`Limited recorded sets recently for: ${underrepresented.join(", ")}.`);
    }
    if (!observations.length) {
      observations.push("Recorded 14-day push/pull and upper/lower distribution looks broadly balanced.");
    }
  }

  return {
    upperBodySets14d: upper,
    lowerBodySets14d: lower,
    pushSets14d: push,
    pullSets14d: pull,
    underrepresentedMuscles: underrepresented,
    observations,
    disclaimer:
      "Exercise distribution summarizes recorded workout logs only and does not diagnose muscular or postural imbalances.",
  };
}

// ---------------------------------------------------------------------------
// 7. Strength Science, Multi-Formula 1RM, Overload & Plateaus (Sections 40–41, 50–51)
// ---------------------------------------------------------------------------

export interface MultiFormula1RM {
  weightKg: number;
  reps: number;
  epleyKg: number;
  brzyckiKg: number | null; // valid up to 10 reps
  lombardiKg: number;
  averageEstKg: number;
  relativeToBodyweight: number | null;
  isEstimate: true;
  warning: string;
}

export function computeMultiFormula1RM(weightKg: number, reps: number, bodyWeightKg?: number): MultiFormula1RM {
  const safeW = Math.max(0, weightKg);
  const safeR = Math.max(1, Math.min(20, Math.round(reps)));
  const epley = estimate1RM(safeW, safeR);
  const brzycki = safeR <= 10 ? Math.round(((safeW * 36) / (37 - safeR)) * 10) / 10 : null;
  const lombardi = safeR === 1 ? Math.round(safeW * 10) / 10 : Math.round(safeW * Math.pow(safeR, 0.1) * 10) / 10;
  const vals = [epley, lombardi, ...(brzycki !== null ? [brzycki] : [])];
  const avg = Math.round((vals.reduce((s, n) => s + n, 0) / vals.length) * 10) / 10;
  return {
    weightKg: safeW,
    reps: safeR,
    epleyKg: epley,
    brzyckiKg: brzycki,
    lombardiKg: lombardi,
    averageEstKg: avg,
    relativeToBodyweight: bodyWeightKg && bodyWeightKg > 25 ? Math.round((avg / bodyWeightKg) * 100) / 100 : null,
    isEstimate: true,
    warning: "Estimated maximum strength only — never a recommendation to attempt a maximal 1RM lift without supervision.",
  };
}

export interface ProgressionProposal {
  exerciseId: string;
  exerciseName: string;
  strategy: "double_progression" | "rep_progression" | "load_progression" | "hold_consolidate" | "insufficient_history";
  currentBestSummary: string;
  proposedNextTarget: string;
  reason: string;
  uncertaintyNote: string;
  requiresApproval: true;
}

export function evaluateProgressiveOverload(
  exerciseId: string,
  sessions: WorkoutSession[],
): ProgressionProposal {
  const ex = exerciseKnowledgeById.get(exerciseId);
  const exerciseName = ex?.name ?? exerciseId;

  const history: { date: string; topWeight: number; topReps: number; avgRpe: number | null; difficulty?: string }[] = [];
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    const log = (s.setLogs ?? []).find((l) => l.exerciseId === exerciseId);
    if (!log) continue;
    const done = log.sets.filter((st) => st.done && st.reps > 0);
    if (!done.length) continue;
    const topWeight = Math.max(...done.map((d) => d.weightKg));
    const topReps = Math.max(...done.map((d) => d.reps));
    const rpes = done.map((d) => d.rpe).filter((r): r is number => typeof r === "number");
    const avgRpe = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null;
    history.push({ date: s.date, topWeight, topReps, avgRpe, difficulty: s.difficulty });
  }

  // Rule (Section 39): Never automatically ramp intensity after just 1 session
  if (history.length < 2) {
    return {
      exerciseId,
      exerciseName,
      strategy: "insufficient_history",
      currentBestSummary: history[0]
        ? `${history[0].topWeight > 0 ? `${history[0].topWeight} kg × ` : ""}${history[0].topReps} reps`
        : "No completed sessions recorded",
      proposedNextTarget: "Complete at least 2 comparable sessions at current target before progressing load.",
      reason: "A single completed workout does not establish repeatable form consistency for load increases.",
      uncertaintyNote: "Insufficient historical sessions (minimum 2 required).",
      requiresApproval: true,
    };
  }

  const recent = history.slice(-2);
  const latest = recent[recent.length - 1];
  const prev = recent[0];
  const tooHard = latest.difficulty === "too_hard" || (latest.avgRpe !== null && latest.avgRpe >= 9);

  if (tooHard) {
    return {
      exerciseId,
      exerciseName,
      strategy: "hold_consolidate",
      currentBestSummary: `${latest.topWeight > 0 ? `${latest.topWeight} kg × ` : ""}${latest.topReps} reps`,
      proposedNextTarget: `Repeat ${latest.topWeight > 0 ? `${latest.topWeight} kg × ` : ""}${latest.topReps} reps focusing on clean tempo`,
      reason: "Recent session exertion was high (too hard or RPE >= 9). Consolidating load supports sustainable recovery.",
      uncertaintyNote: "Exertion ratings are subjective and depend on sleep and daily fatigue.",
      requiresApproval: true,
    };
  }

  // Double progression: once reps >= 12 across two comparable sessions with external load, cap safe load step <= 5% or +2.5kg
  if (latest.topWeight > 0 && latest.topReps >= 12 && prev.topReps >= 10) {
    const safeIncrement = Math.min(2.5, Math.max(1, Math.round(latest.topWeight * 0.05 * 2) / 2));
    return {
      exerciseId,
      exerciseName,
      strategy: "double_progression",
      currentBestSummary: `${latest.topWeight} kg × ${latest.topReps} reps`,
      proposedNextTarget: `${latest.topWeight + safeIncrement} kg × 8–10 reps (+${safeIncrement} kg conservative step)`,
      reason: `You reached ${latest.topReps} reps consecutively at ${latest.topWeight} kg without excessive exertion.`,
      uncertaintyNote: "Verify equipment increments and warm-up readiness before adding weight.",
      requiresApproval: true,
    };
  }

  return {
    exerciseId,
    exerciseName,
    strategy: "rep_progression",
    currentBestSummary: `${latest.topWeight > 0 ? `${latest.topWeight} kg × ` : ""}${latest.topReps} reps`,
    proposedNextTarget: `${latest.topWeight > 0 ? `${latest.topWeight} kg × ` : ""}${latest.topReps + 1}–${latest.topReps + 2} reps`,
    reason: "Adding 1–2 controlled reps builds capacity with lower joint stress than jumping external load immediately.",
    uncertaintyNote: "Stop 1–2 reps shy of technical breakdown.",
    requiresApproval: true,
  };
}

export interface PlateauDetectionResult {
  exerciseId: string;
  exerciseName: string;
  status: "possible_plateau" | "progressing" | "insufficient_data";
  observationCount: number;
  spanDays: number;
  possibleExplanations: string[];
  suggestedOptions: string[];
}

export function detectTrainingPlateaus(sessions: WorkoutSession[]): PlateauDetectionResult[] {
  const byExercise = new Map<string, { dateMs: number; score: number }[]>();
  for (const s of sessions) {
    const dateMs = new Date(s.date).getTime();
    for (const log of s.setLogs ?? []) {
      const done = log.sets.filter((st) => st.done && st.reps > 0);
      if (!done.length) continue;
      const bestScore = Math.max(...done.map((d) => (d.weightKg > 0 ? estimate1RM(d.weightKg, d.reps) : d.reps)));
      const arr = byExercise.get(log.exerciseId) ?? [];
      arr.push({ dateMs, score: bestScore });
      byExercise.set(log.exerciseId, arr);
    }
  }

  const results: PlateauDetectionResult[] = [];
  for (const [exerciseId, pts] of byExercise.entries()) {
    const sorted = [...pts].sort((a, b) => a.dateMs - b.dateMs);
    const exName = exerciseKnowledgeById.get(exerciseId)?.name ?? exerciseId;
    const spanDays =
      sorted.length >= 2 ? Math.round((sorted[sorted.length - 1].dateMs - sorted[0].dateMs) / 86_400_000) : 0;

    // Require >= 4 observations across >= 14 days before flagging possible plateau
    if (sorted.length < 4 || spanDays < 14) {
      results.push({
        exerciseId,
        exerciseName: exName,
        status: "insufficient_data",
        observationCount: sorted.length,
        spanDays,
        possibleExplanations: ["Need at least 4 comparable sessions spanning 14+ days to distinguish a plateau from normal variance."],
        suggestedOptions: ["Keep logging sets consistently with matching units and tempo."],
      });
      continue;
    }

    const lastFour = sorted.slice(-4);
    const firstVal = lastFour[0].score;
    const lastVal = lastFour[lastFour.length - 1].score;
    const pctChange = firstVal > 0 ? ((lastVal - firstVal) / firstVal) * 100 : 0;

    if (pctChange <= 1.5) {
      results.push({
        exerciseId,
        exerciseName: exName,
        status: "possible_plateau",
        observationCount: sorted.length,
        spanDays,
        possibleExplanations: [
          "Recent 4 comparable sessions show flat output (<=1.5% change).",
          "Possible factors include accumulated fatigue, unchanged rep range, inconsistent recovery/sleep, or equipment increment limits.",
        ],
        suggestedOptions: [
          "Try a 1-week deload (-30% sets) or rotate to a close exercise variation.",
          "Shift rep target (e.g., 6–8 vs 10–12) or add a 2-second eccentric pause.",
        ],
      });
    } else {
      results.push({
        exerciseId,
        exerciseName: exName,
        status: "progressing",
        observationCount: sorted.length,
        spanDays,
        possibleExplanations: [`Up +${pctChange.toFixed(1)}% across the last 4 comparable sessions.`],
        suggestedOptions: ["Continue current progression rule and protect recovery."],
      });
    }
  }

  return results.sort((a, b) => b.observationCount - a.observationCount).slice(0, 10);
}

// ---------------------------------------------------------------------------
// 8. Adaptive Workout Generator, Periodization & Smart Rescheduling (Sections 38, 42–44)
// ---------------------------------------------------------------------------

export type PeriodizationModel = "linear" | "undulating" | "block" | "deload" | "race_taper";

export interface ValidatedWorkoutProposal {
  id: string;
  title: string;
  focus: "upper" | "lower" | "full" | "core" | "recovery";
  objective: string;
  minutes: number;
  periodizationModel: PeriodizationModel;
  equipmentRequired: EquipmentKey[];
  blocks: WorkoutBlock[];
  progressionAssumption: string;
  limitations: string[];
  validationPassed: boolean;
  validationErrors: string[];
  requiresApproval: true;
}

export function generateValidatedAdaptiveWorkout(params: {
  focus: "upper" | "lower" | "full" | "core" | "recovery";
  minutes: number;
  equipment: Equipment;
  fitnessLevel: "beginner" | "intermediate" | "advanced";
  soreMuscles?: MuscleGroup[];
  lowImpact?: boolean;
  periodizationModel?: PeriodizationModel;
}): ValidatedWorkoutProposal {
  const safeMin = Math.max(10, Math.min(75, Math.round(params.minutes)));
  const maxDiff = params.fitnessLevel === "beginner" ? 1 : params.fitnessLevel === "intermediate" ? 2 : 3;
  const soreSet = new Set(params.soreMuscles ?? []);
  const model = params.periodizationModel ?? (params.focus === "recovery" ? "deload" : "undulating");

  const availableEq = new Set(
    (Object.keys(params.equipment) as EquipmentKey[]).filter((k) => params.equipment[k]),
  );
  availableEq.add("bodyweight");

  const focusMuscles: Record<typeof params.focus, MuscleGroup[]> = {
    upper: ["chest", "back", "shoulders", "arms"],
    lower: ["legs", "glutes"],
    full: ["legs", "chest", "back", "core", "glutes", "shoulders"],
    core: ["core", "glutes"],
    recovery: ["core", "back", "legs", "glutes"],
  };

  const candidates = EXERCISE_KNOWLEDGE_CATALOG.filter((ex) => {
    if (ex.level > maxDiff) return false;
    if (params.lowImpact && ex.impact === "high") return false;
    if (params.focus === "recovery" && ex.category !== "mobility" && ex.category !== "stretching" && ex.impact === "high") {
      return false;
    }
    const eqOk = ex.equipment.every((e) => availableEq.has(e));
    if (!eqOk) return false;
    const targetsFocus = ex.muscles.some((m) => focusMuscles[params.focus].includes(m));
    if (!targetsFocus) return false;
    // Respect sore muscles by avoiding heavy primary loading on reported sore regions
    if (soreSet.size > 0 && ex.muscles.some((m) => soreSet.has(m)) && params.focus !== "recovery") {
      return false;
    }
    return true;
  });

  const blockCount = safeMin <= 20 ? 4 : safeMin <= 35 ? 5 : 6;
  const picked = (candidates.length >= 3 ? candidates : EXERCISE_KNOWLEDGE_CATALOG.filter((e) => e.equipment.every((eq) => availableEq.has(eq)))).slice(
    0,
    blockCount,
  );

  const setsPerBlock = model === "deload" || safeMin <= 20 ? 2 : 3;
  const blocks: WorkoutBlock[] = picked.map((ex) => ({
    exerciseId: ex.id,
    sets: setsPerBlock,
    reps: ex.metricKind !== "duration" && ex.metricKind !== "distance" ? (model === "linear" ? 8 : 12) : undefined,
    seconds: ex.metricKind === "duration" ? 35 : undefined,
    restSec: model === "deload" ? 45 : 60,
    blockStructure: params.focus === "recovery" ? "mobility" : "straight",
    rpeTarget: model === "deload" ? 5.5 : 7.5,
  }));

  const validation = validateStructuredWorkoutBlocks(blocks, availableEq);
  const reqEq = [...new Set(picked.flatMap((p) => p.equipment))];

  return {
    id: uid("prop-w"),
    title:
      params.focus === "recovery"
        ? `Adaptive Recovery & Mobility (${safeMin}m)`
        : `Adaptive ${params.focus.charAt(0).toUpperCase() + params.focus.slice(1)} · ${model.replace(/_/g, " ")} (${safeMin}m)`,
    focus: params.focus,
    objective:
      soreSet.size > 0
        ? `Adapted around reported soreness (${[...soreSet].join(", ")}) and ${safeMin}-min time window.`
        : `Equipment-aware ${params.focus} session built strictly from validated catalog exercises.`,
    minutes: safeMin,
    periodizationModel: model,
    equipmentRequired: reqEq,
    blocks,
    progressionAssumption:
      model === "deload"
        ? "Reduced set volume to support recovery; no load progression."
        : "Double progression after 2+ comfortable sessions; never auto-escalated.",
    limitations: [
      "Proposed workout requires your review and approval before saving.",
      "Stop immediately if you experience sharp joint pain, dizziness, or chest discomfort.",
    ],
    validationPassed: validation.valid,
    validationErrors: validation.errors,
    requiresApproval: true,
  };
}

export function validateStructuredWorkoutBlocks(
  blocks: WorkoutBlock[],
  allowedEquipment?: Set<EquipmentKey>,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(blocks) || blocks.length === 0) {
    errors.push("Workout must contain at least 1 exercise block.");
  }
  if (blocks.length > 14) {
    errors.push("Workout exceeds safe maximum block count (14).");
  }
  for (const b of blocks) {
    const ex = exerciseKnowledgeById.get(b.exerciseId);
    if (!ex) {
      errors.push(`Unknown exerciseId rejected: "${b.exerciseId}".`);
      continue;
    }
    if (b.sets < 1 || b.sets > 8) {
      errors.push(`Unsafe set count (${b.sets}) for ${ex.name}.`);
    }
    if ((b.reps ?? 0) > 60) {
      errors.push(`Unreasonable rep count (${b.reps}) for ${ex.name}.`);
    }
    if ((b.seconds ?? 0) > 600) {
      errors.push(`Unreasonable duration (${b.seconds}s) for ${ex.name}.`);
    }
    if (allowedEquipment && !ex.equipment.every((eq) => allowedEquipment.has(eq))) {
      errors.push(`${ex.name} requires unavailable equipment (${ex.equipment.join(", ")}).`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function proposeSmartReschedule(params: {
  reason: "missed_workout" | "time_crunch" | "hotel_travel" | "sore_fatigued";
  availableMinutes: number;
  equipment: Equipment;
  plannedWorkout?: WorkoutPlan;
}): {
  strategy: string;
  explanation: string;
  tradeOffs: string[];
  neverStackedMissedWorkouts: true;
  proposedWorkout: ValidatedWorkoutProposal;
} {
  const isRecovery = params.reason === "sore_fatigued";
  const eq =
    params.reason === "hotel_travel"
      ? { bodyweight: true, dumbbells: params.equipment.dumbbells, bands: false, chair: true, pullupBar: false, kettlebell: false }
      : params.equipment;

  const proposedWorkout = generateValidatedAdaptiveWorkout({
    focus: isRecovery ? "recovery" : "full",
    minutes: Math.min(params.availableMinutes, isRecovery ? 25 : params.availableMinutes),
    equipment: eq,
    fitnessLevel: "intermediate",
    lowImpact: isRecovery,
    periodizationModel: isRecovery ? "deload" : "undulating",
  });

  return {
    strategy:
      params.reason === "missed_workout"
        ? "Shift forward cleanly (no double-stacking)"
        : params.reason === "time_crunch"
          ? `Express ${params.availableMinutes}-minute priority session`
          : params.reason === "hotel_travel"
            ? "Travel-compatible substitution preserving primary patterns"
            : "Recovery-first low-impact swap",
    explanation:
      params.reason === "missed_workout"
        ? "Rather than cramming two missed workouts into one excessive session, resume with one clean full-body session and push the schedule forward by one slot."
        : `Adapted "${params.plannedWorkout?.title ?? "today's session"}" to fit your current constraints while keeping your long-term program intact.`,
    tradeOffs: [
      "Accessory volume is trimmed first so core movement patterns stay covered.",
      "Original training program remains unchanged unless you approve a permanent update.",
    ],
    neverStackedMissedWorkouts: true,
    proposedWorkout,
  };
}

// ---------------------------------------------------------------------------
// 9. Adaptive Running, Cycling, Race Forecasting, Pacing & VO2 Max (Sections 45–48, 53–55)
// ---------------------------------------------------------------------------

export interface RaceForecastEntry {
  distanceLabel: "5K" | "10K" | "Half Marathon" | "Marathon";
  distanceKm: number;
  estimatedMinSecLow: string | null;
  estimatedMinSecHigh: string | null;
  confidence: "moderate" | "low" | "insufficient_data";
  limitationNote: string;
}

function fmtMinSec(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = Math.round(totalSec % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

export function forecastRaceTimes(runSessions: RunSession[]): {
  referenceRunSummary: string | null;
  forecasts: RaceForecastEntry[];
  disclaimer: string;
} {
  // Only use real non-simulated runs >= 3 km with valid duration
  const eligible = runSessions
    .filter((r) => r.provenance !== "simulated_demo" && r.distanceKm >= 3 && r.durationMin >= 10)
    .sort((a, b) => a.durationMin / a.distanceKm - b.durationMin / b.distanceKm);

  const best = eligible[0];
  const targets: { label: RaceForecastEntry["distanceLabel"]; km: number }[] = [
    { label: "5K", km: 5 },
    { label: "10K", km: 10 },
    { label: "Half Marathon", km: 21.0975 },
    { label: "Marathon", km: 42.195 },
  ];

  if (!best) {
    return {
      referenceRunSummary: null,
      forecasts: targets.map((t) => ({
        distanceLabel: t.label,
        distanceKm: t.km,
        estimatedMinSecLow: null,
        estimatedMinSecHigh: null,
        confidence: "insufficient_data",
        limitationNote: "Requires at least one recorded steady run >= 3.0 km.",
      })),
      disclaimer: "Race estimates are never fabricated when comparable running history is missing.",
    };
  }

  const t1Sec = best.durationMin * 60;
  const d1 = best.distanceKm;

  const forecasts: RaceForecastEntry[] = targets.map((t) => {
    // Do not extrapolate marathon from short runs (< 10 km) without withholding or flagging very low confidence
    if (t.km >= 42 && d1 < 10) {
      return {
        distanceLabel: t.label,
        distanceKm: t.km,
        estimatedMinSecLow: null,
        estimatedMinSecHigh: null,
        confidence: "insufficient_data",
        limitationNote: `Longest comparable run is ${d1.toFixed(1)} km — marathon extrapolation withheld until runs >= 10 km are recorded.`,
      };
    }
    const riegelSec = t1Sec * Math.pow(t.km / d1, 1.06);
    const ratio = Math.max(t.km / d1, d1 / t.km);
    const bandPct = ratio <= 1.5 ? 0.04 : ratio <= 3 ? 0.07 : 0.11;
    return {
      distanceLabel: t.label,
      distanceKm: t.km,
      estimatedMinSecLow: fmtMinSec(riegelSec * (1 - bandPct)),
      estimatedMinSecHigh: fmtMinSec(riegelSec * (1 + bandPct)),
      confidence: ratio <= 2.2 && eligible.length >= 3 ? "moderate" : "low",
      limitationNote:
        ratio > 2.2
          ? `Extrapolated from ${d1.toFixed(1)} km reference run — actual race pacing depends on durability, terrain, and weather.`
          : "Estimate range based on Riegel exponent (1.06); not a guaranteed finish time.",
    };
  });

  return {
    referenceRunSummary: `${best.distanceKm.toFixed(1)} km in ${best.durationMin} min (${fmtMinSec(t1Sec / d1)}/km)`,
    forecasts,
    disclaimer: "Forecasts are Riegel statistical ranges — never guaranteed outcomes or medical clearance to race.",
  };
}

export function buildPacingStrategy(params: {
  distanceKm: number;
  targetMinutes: number;
  strategy: "constant" | "negative_split" | "interval";
}): {
  avgPaceSecPerKm: number;
  avgPaceLabel: string;
  splits: { km: number; targetPaceLabel: string; note: string }[];
  safetyNote: string;
} {
  const safeKm = Math.max(1, Math.min(50, Math.round(params.distanceKm)));
  const totalSec = Math.max(180, params.targetMinutes * 60);
  const avgSec = totalSec / safeKm;
  const splits = Array.from({ length: Math.min(safeKm, 12) }, (_, idx) => {
    const km = idx + 1;
    let factor = 1;
    let note = "Steady rhythm";
    if (params.strategy === "negative_split") {
      const progress = idx / Math.max(1, Math.min(safeKm, 12) - 1);
      factor = 1.03 - progress * 0.06;
      note = progress < 0.5 ? "Controlled opening half" : "Gradual finish build";
    } else if (params.strategy === "interval") {
      factor = idx % 2 === 0 ? 0.94 : 1.06;
      note = idx % 2 === 0 ? "Quality surge km" : "Float recovery km";
    }
    return {
      km,
      targetPaceLabel: `${fmtMinSec(avgSec * factor)}/km`,
      note,
    };
  });

  return {
    avgPaceSecPerKm: Math.round(avgSec),
    avgPaceLabel: `${fmtMinSec(avgSec)}/km`,
    splits,
    safetyNote: "Adjust pace down immediately if you feel dizziness, heat distress, or sharp pain.",
  };
}

export function generateAdaptiveRunningPlan(params: {
  goal: "walk_run" | "5k" | "10k" | "half_marathon" | "marathon";
  recentWeeklyKm: number;
  daysPerWeek: number;
}): {
  title: string;
  weeks: { week: number; plannedKm: number; isDeload: boolean; isTaper: boolean; sessions: { day: string; type: string; detail: string }[] }[];
  maxWeeklyIncreasePct: number;
  safeguardNote: string;
} {
  const safeDays = Math.max(2, Math.min(6, Math.round(params.daysPerWeek)));
  const baseKm = Math.max(params.goal === "walk_run" ? 6 : 10, Math.min(60, params.recentWeeklyKm || 12));
  const totalWeeks = params.goal === "marathon" ? 12 : params.goal === "half_marathon" ? 10 : 8;
  const dayNames = ["Tuesday", "Thursday", "Saturday", "Sunday", "Wednesday", "Friday"].slice(0, safeDays);

  let currentKm = baseKm;
  let maxStep = 0;
  const weeks = [];

  for (let w = 1; w <= totalWeeks; w++) {
    const isDeload = w % 4 === 0 && w < totalWeeks;
    const isTaper = w === totalWeeks;
    const prevKm = currentKm;
    // Enforce <= 10% weekly progression safeguard (Section 45)
    if (w > 1 && !isDeload && !isTaper) {
      currentKm = Math.round(currentKm * 1.08 * 10) / 10;
      const pct = ((currentKm - prevKm) / prevKm) * 100;
      maxStep = Math.max(maxStep, Math.round(pct * 10) / 10);
    }
    const plannedKm = isTaper
      ? Math.round(currentKm * 0.72 * 10) / 10
      : isDeload
        ? Math.round(currentKm * 0.8 * 10) / 10
        : currentKm;

    const sessions = dayNames.map((day, idx) => {
      if (idx === dayNames.length - 1) {
        return {
          day,
          type: isTaper ? "Race / Tune-up" : "Long Run",
          detail: `${Math.round(plannedKm * 0.42 * 10) / 10} km conversational aerobic pace`,
        };
      }
      if (idx === 1 && !isDeload && params.goal !== "walk_run") {
        return {
          day,
          type: "Tempo / Intervals",
          detail: `${Math.round(plannedKm * 0.28 * 10) / 10} km total with controlled threshold repeats`,
        };
      }
      return {
        day,
        type: params.goal === "walk_run" ? "Walk-Run" : "Easy Aerobic",
        detail: `${Math.round((plannedKm / safeDays) * 10) / 10} km easy effort (talk test)`,
      };
    });

    weeks.push({ week: w, plannedKm, isDeload, isTaper, sessions });
  }

  return {
    title: `Adaptive ${params.goal.replace(/_/g, " ").toUpperCase()} Program (${totalWeeks} wks)`,
    weeks,
    maxWeeklyIncreasePct: maxStep,
    safeguardNote:
      "Weekly mileage increases are capped at <=10% with scheduled recovery/deload weeks every 4th week.",
  };
}

export function generateAdaptiveCyclingPlan(params: {
  runSessions: RunSession[];
  daysPerWeek: number;
  goal: "endurance" | "intervals" | "cadence";
}): {
  mode: "power_based" | "cadence_hr_rpe_fallback";
  estimatedFtpWatts: number | null;
  powerZones: { zone: string; rangeWatts: string }[] | null;
  sessions: { day: string; title: string; prescription: string }[];
  disclosure: string;
} {
  const ridesWithPower = params.runSessions.filter(
    (r) => (r.activityType === "cycle" || r.sportType?.includes("cycling")) && typeof r.avgPowerWatts === "number" && r.avgPowerWatts > 40 && r.durationMin >= 20,
  );
  const bestPower = ridesWithPower.length ? Math.max(...ridesWithPower.map((r) => r.avgPowerWatts!)) : null;
  const ftp = bestPower !== null ? Math.round(bestPower * 0.95) : null;

  const days = ["Tuesday", "Thursday", "Saturday", "Sunday"].slice(0, Math.max(2, Math.min(4, params.daysPerWeek)));

  if (ftp !== null) {
    return {
      mode: "power_based",
      estimatedFtpWatts: ftp,
      powerZones: [
        { zone: "Z1 Active Recovery", rangeWatts: `< ${Math.round(ftp * 0.55)} W` },
        { zone: "Z2 Endurance", rangeWatts: `${Math.round(ftp * 0.56)}–${Math.round(ftp * 0.75)} W` },
        { zone: "Z3 Tempo", rangeWatts: `${Math.round(ftp * 0.76)}–${Math.round(ftp * 0.9)} W` },
        { zone: "Z4 Threshold", rangeWatts: `${Math.round(ftp * 0.91)}–${Math.round(ftp * 1.05)} W` },
        { zone: "Z5 VO2 Max", rangeWatts: `> ${Math.round(ftp * 1.06)} W` },
      ],
      sessions: days.map((day, idx) => ({
        day,
        title: idx === 1 ? "Threshold Intervals" : idx === days.length - 1 ? "Aerobic Base Ride" : "Cadence & Tempo",
        prescription:
          idx === 1
            ? `3 × 10 min @ ${Math.round(ftp * 0.92)}–${ftp} W (5 min Z1 recovery)`
            : idx === days.length - 1
              ? `60–75 min steady Z2 (${Math.round(ftp * 0.6)}–${Math.round(ftp * 0.73)} W)`
              : `45 min @ 85–95 rpm in Z2–Z3`,
      })),
      disclosure: `Estimated FTP (${ftp} W) derived strictly from recorded >=20-min power meter ride (${bestPower} W avg).`,
    };
  }

  return {
    mode: "cadence_hr_rpe_fallback",
    estimatedFtpWatts: null,
    powerZones: null,
    sessions: days.map((day, idx) => ({
      day,
      title: idx === 1 ? "RPE / Cadence Intervals" : idx === days.length - 1 ? "Endurance Spin" : "Smooth Cadence Drill",
      prescription:
        idx === 1
          ? "4 × 6 min @ RPE 7–8 (88–95 rpm) with 3 min easy spin"
          : idx === days.length - 1
            ? "55 min conversational pace (RPE 4–5, 80–90 rpm)"
            : "35 min alternating 85 rpm / 95 rpm seated spin (RPE 5–6)",
    })),
    disclosure:
      "No cycling power meter data recorded — FTP and power zones are strictly withheld (null) and prescriptions use cadence & RPE instead.",
  };
}

export function estimateVo2Max(
  runSessions: RunSession[],
  biometrics: BiometricReading[],
): {
  estimatedVo2Max: number | null;
  source: string;
  method: string;
  date: string | null;
  status: "estimated" | "insufficient_data";
  limitations: string;
} {
  const wearable = [...biometrics]
    .filter((b) => typeof b.wearableVo2Max === "number" && b.wearableVo2Max > 15 && b.wearableVo2Max < 95)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (wearable) {
    return {
      estimatedVo2Max: Math.round(wearable.wearableVo2Max! * 10) / 10,
      source: wearable.source.replace(/_/g, " "),
      method: "Authorized wearable VO2 max estimate",
      date: wearable.date,
      status: "estimated",
      limitations: "Wearable estimate only — not equivalent to laboratory metabolic cart oxygen consumption testing.",
    };
  }

  const qualified = runSessions
    .filter((r) => {
      const isRun = !r.activityType || r.activityType === "run";
      if (!isRun || r.provenance === "simulated_demo" || r.distanceKm < 3 || r.durationMin < 12) return false;
      const metersPerMin = (r.distanceKm * 1000) / r.durationMin;
      const effortOk = typeof r.effort === "number" ? r.effort >= 4 : true;
      return effortOk && metersPerMin >= 150;
    })
    .sort((a, b) => a.durationMin / a.distanceKm - b.durationMin / b.distanceKm)[0];

  if (!qualified) {
    return {
      estimatedVo2Max: null,
      source: "none",
      method: "Requires >=3.0 km sustained hard run (effort >= 4, <=6:40/km) or wearable reading",
      date: null,
      status: "insufficient_data",
      limitations:
        "VO2 max is withheld when no wearable reading or sustained high-effort run is recorded; easy jogs are never misread as maximal aerobic capacity.",
    };
  }

  // Cooper 12-min equivalent projection from steady run speed (m/min)
  const metersPerMin = (qualified.distanceKm * 1000) / qualified.durationMin;
  const est12MinMeters = metersPerMin * 12;
  const vo2 = Math.max(22, Math.min(78, Math.round(((est12MinMeters - 504.9) / 44.73) * 10) / 10));

  return {
    estimatedVo2Max: vo2,
    source: "recorded_run_session",
    method: "Cooper 12-min running speed field approximation",
    date: qualified.date.slice(0, 10),
    status: "estimated",
    limitations:
      "Field approximation assuming flat terrain and sustained effort — NOT equivalent to laboratory-measured VO2 max.",
  };
}

export function analyzeVelocityMetrics(params: {
  source: "calibrated_barbell_camera" | "external_vbt_sensor" | "uncalibrated_relative";
  repMeanVelocitiesMs: number[];
}): {
  meanConcentricVelocityMs: number | null;
  peakVelocityMs: number | null;
  velocityLossPct: number | null;
  canPrescribeExactLoad: boolean;
  interpretation: string;
} {
  const valid = params.repMeanVelocitiesMs.filter((v) => Number.isFinite(v) && v > 0.05 && v < 4.5);
  if (!valid.length) {
    return {
      meanConcentricVelocityMs: null,
      peakVelocityMs: null,
      velocityLossPct: null,
      canPrescribeExactLoad: false,
      interpretation: "No valid concentric velocity observations recorded.",
    };
  }

  const peak = Math.max(...valid);
  const last = valid[valid.length - 1];
  const avg = Math.round((valid.reduce((s, n) => s + n, 0) / valid.length) * 100) / 100;
  const lossPct = Math.max(0, Math.round(((peak - last) / peak) * 1000) / 10);
  const canPrescribe = params.source === "external_vbt_sensor";

  return {
    meanConcentricVelocityMs: params.source === "uncalibrated_relative" ? null : avg,
    peakVelocityMs: params.source === "uncalibrated_relative" ? null : Math.round(peak * 100) / 100,
    velocityLossPct: lossPct,
    canPrescribeExactLoad: canPrescribe,
    interpretation:
      params.source === "uncalibrated_relative"
        ? `Uncalibrated camera observation (~${lossPct}% relative tempo slowdown across reps). Absolute m/s is withheld and must NOT prescribe exact loads.`
        : params.source === "calibrated_barbell_camera"
          ? `Calibrated camera estimate (${avg} m/s avg, ${lossPct}% velocity loss). Useful for trend tracking; verify against external sensors for exact load prescription.`
          : `External VBT sensor (${avg} m/s avg, ${lossPct}% velocity loss).`,
  };
}
