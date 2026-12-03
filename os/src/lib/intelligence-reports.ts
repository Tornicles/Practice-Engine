// StrideForge — Prompt 05 Digital Twin Forecasting, Scenario Simulations, Personal Experiments,
// AI Fitness Journal, Flexible Habits, Contextual Notifications, Weekly & Monthly Reports.

import { computePersonalRecords, dailyMacroTotals } from "./analytics";
import { computeGoalCurrentProgress, type FitnessGoalRecord } from "./programs-and-sessions";
import {
  computeDailyReadiness,
  computeMuscleRecoveryMap,
  computeTrainingLoadSummary,
  type BiometricReading,
  type WellnessCheckIn,
} from "./sports-science-lab";
import type { FitnessState } from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Goal Completion Forecasting (Section 94)
// ---------------------------------------------------------------------------

export interface GoalCompletionForecast {
  goalId: string;
  goalName: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  pctComplete: number;
  weeklyRateEstimate: number | null;
  estimatedWeeksLow: number | null;
  estimatedWeeksHigh: number | null;
  status: "completed" | "forecasted" | "insufficient_trend";
  assumptions: string;
  uncertaintyFactors: string[];
}

export function forecastGoalCompletion(
  goal: FitnessGoalRecord,
  state: Pick<FitnessState, "workoutSessions" | "runSessions" | "academyCompletedIds">,
): GoalCompletionForecast {
  const prog = computeGoalCurrentProgress(goal, {
    workoutSessions: state.workoutSessions,
    runSessions: state.runSessions,
    academyCompletedIds: state.academyCompletedIds ?? [],
  });

  if (prog.completed) {
    return {
      goalId: goal.id,
      goalName: goal.name,
      currentValue: prog.current,
      targetValue: goal.targetValue,
      unit: goal.unit,
      pctComplete: 100,
      weeklyRateEstimate: null,
      estimatedWeeksLow: 0,
      estimatedWeeksHigh: 0,
      status: "completed",
      assumptions: "Recorded activity has already reached your goal target.",
      uncertaintyFactors: [],
    };
  }

  const remaining = Math.max(0, goal.targetValue - prog.current);
  // Estimate 4-week observed weekly pace from real recorded data
  let weeklyRate = 0;
  const nowMs = Date.now();
  const cutoff28 = nowMs - 28 * 86_400_000;

  if (goal.category === "workout_frequency") {
    const recent = state.workoutSessions.filter((w) => new Date(w.date).getTime() >= cutoff28).length;
    weeklyRate = recent / 4;
  } else if (goal.category === "distance_km") {
    const recentKm = state.runSessions
      .filter((r) => new Date(r.date).getTime() >= cutoff28)
      .reduce((s, r) => s + r.distanceKm, 0);
    weeklyRate = recentKm / 4;
  } else if (goal.category === "duration_minutes") {
    const recentMin = state.workoutSessions
      .filter((w) => new Date(w.date).getTime() >= cutoff28)
      .reduce((s, w) => s + w.minutes, 0);
    weeklyRate = recentMin / 4;
  } else {
    weeklyRate = prog.current > 0 ? Math.max(0.25, prog.current / 6) : 0;
  }

  if (weeklyRate <= 0.05) {
    return {
      goalId: goal.id,
      goalName: goal.name,
      currentValue: prog.current,
      targetValue: goal.targetValue,
      unit: goal.unit,
      pctComplete: prog.pct,
      weeklyRateEstimate: null,
      estimatedWeeksLow: null,
      estimatedWeeksHigh: null,
      status: "insufficient_trend",
      assumptions: "Not enough recent 28-day activity to project a completion window.",
      uncertaintyFactors: ["Log at least 2 weeks of consistent activity toward this goal."],
    };
  }

  const estWeeks = remaining / weeklyRate;
  return {
    goalId: goal.id,
    goalName: goal.name,
    currentValue: prog.current,
    targetValue: goal.targetValue,
    unit: goal.unit,
    pctComplete: prog.pct,
    weeklyRateEstimate: Math.round(weeklyRate * 10) / 10,
    estimatedWeeksLow: Math.max(1, Math.floor(estWeeks * 0.8)),
    estimatedWeeksHigh: Math.max(1, Math.ceil(estWeeks * 1.25)),
    status: "forecasted",
    assumptions: `Assumes maintaining ~${(Math.round(weeklyRate * 10) / 10).toString()} ${goal.unit}/week based on your recent 28-day history.`,
    uncertaintyFactors: [
      "Schedule changes, deload weeks, travel, or recovery adjustments can shift completion timing.",
      "Forecast range is informational only — never a guaranteed outcome.",
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. Clearly Labeled Fitness Scenario Simulations (Section 93)
// ---------------------------------------------------------------------------

export interface FitnessScenarioSimulation {
  id: string;
  label: string;
  isSimulation: true;
  horizonWeeks: number;
  sessionsPerWeek: number;
  avgSessionMinutes: number;
  weeklyRunKmStart: number;
  weeklyRunRampPct: number; // capped <= 10%
  projectedTotalWorkouts: number;
  projectedTotalMinutes: number;
  projectedEndWeeklyRunKm: number;
  projectedTotalRunKm: number;
  assumptions: string[];
  uncertaintyNotice: string;
}

export function runFitnessScenarioSimulation(params: {
  label: string;
  horizonWeeks: number;
  sessionsPerWeek: number;
  avgSessionMinutes: number;
  weeklyRunKmStart: number;
  weeklyRunRampPct: number;
}): FitnessScenarioSimulation {
  const weeks = Math.max(1, Math.min(24, Math.round(params.horizonWeeks)));
  const spw = Math.max(1, Math.min(7, Math.round(params.sessionsPerWeek)));
  const minPer = Math.max(10, Math.min(120, Math.round(params.avgSessionMinutes)));
  const safeRamp = Math.max(0, Math.min(10, params.weeklyRunRampPct));

  let curKm = Math.max(0, params.weeklyRunKmStart);
  let totalKm = 0;
  for (let w = 1; w <= weeks; w++) {
    const isDeload = w % 4 === 0 && weeks >= 4;
    const wkKm = isDeload ? curKm * 0.8 : curKm;
    totalKm += wkKm;
    if (!isDeload) curKm = curKm * (1 + safeRamp / 100);
  }

  return {
    id: uid("sim"),
    label: params.label,
    isSimulation: true,
    horizonWeeks: weeks,
    sessionsPerWeek: spw,
    avgSessionMinutes: minPer,
    weeklyRunKmStart: params.weeklyRunKmStart,
    weeklyRunRampPct: safeRamp,
    projectedTotalWorkouts: weeks * spw,
    projectedTotalMinutes: weeks * spw * minPer,
    projectedEndWeeklyRunKm: Math.round(curKm * 10) / 10,
    projectedTotalRunKm: Math.round(totalKm * 10) / 10,
    assumptions: [
      `Arithmetic schedule simulation: ${spw} sessions/wk × ${minPer} min for ${weeks} weeks.`,
      `Running volume ramp capped at <=10%/wk with every 4th week modeled as a 20% deload.`,
    ],
    uncertaintyNotice:
      "SIMULATION ONLY — projects planned volume arithmetic, NOT guaranteed physical transformations or body-composition changes.",
  };
}

// ---------------------------------------------------------------------------
// 3. Personal Fitness Experiments (Section 95)
// ---------------------------------------------------------------------------

export interface PersonalFitnessExperiment {
  id: string;
  objective: string;
  startDate: string;
  endDate: string;
  selectedMetrics: string[];
  notes: string;
  status: "active" | "completed";
  resultSummary?: string;
  limitationNote: string;
}

export function createFitnessExperiment(params: {
  objective: string;
  startDate: string;
  endDate: string;
  selectedMetrics: string[];
  notes: string;
}): PersonalFitnessExperiment {
  return {
    id: uid("exp"),
    objective: params.objective.trim(),
    startDate: params.startDate,
    endDate: params.endDate,
    selectedMetrics: params.selectedMetrics.length ? params.selectedMetrics : ["Workout consistency", "Self-reported energy"],
    notes: params.notes.trim(),
    status: "active",
    limitationNote:
      "Uncontrolled personal self-observation — useful for personal reflection, NOT scientific proof of causation.",
  };
}

// ---------------------------------------------------------------------------
// 4. AI Fitness Journal & Flexible Habits (Sections 96–97)
// ---------------------------------------------------------------------------

export interface FitnessJournalEntry {
  id: string;
  date: string;
  recordedAt: string;
  title: string;
  body: string;
  inputMode: "text" | "voice";
  energy?: 1 | 2 | 3 | 4 | 5;
  motivation?: 1 | 2 | 3 | 4 | 5;
  tags: string[];
  isPrivate: true;
}

export function summarizeFitnessJournal(
  entries: FitnessJournalEntry[],
  consentAllowed: boolean,
): { allowed: boolean; summary: string; themes: string[]; disclaimer: string } {
  if (!consentAllowed) {
    return {
      allowed: false,
      summary: "Journal AI summaries are disabled by your privacy preferences. Private entries remain local only.",
      themes: [],
      disclaimer: "Private journal entries are never shared or analyzed without explicit consent.",
    };
  }
  if (!entries.length) {
    return {
      allowed: true,
      summary: "No journal reflections recorded yet.",
      themes: [],
      disclaimer: "Journal reflections are for training context only — never used for mental health diagnosis.",
    };
  }
  const recent = entries.slice(0, 7);
  const tagCounts = new Map<string, number>();
  for (const e of recent) {
    for (const t of e.tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  }
  const themes = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([t]) => t);

  const energyVals = recent.map((e) => e.energy).filter((n): n is 1 | 2 | 3 | 4 | 5 => typeof n === "number");
  const avgEnergy = energyVals.length
    ? (energyVals.reduce((a, b) => a + b, 0) / energyVals.length).toFixed(1)
    : null;

  return {
    allowed: true,
    summary: `Reviewed ${recent.length} recent reflection(s)${avgEnergy ? ` (average self-reported energy ${avgEnergy}/5)` : ""}${
      themes.length ? `. Recurring focus areas: ${themes.join(", ")}.` : "."
    }`,
    themes,
    disclaimer: "Informational training summary only — does not infer clinical or mental health diagnoses.",
  };
}

export interface FitnessHabit {
  id: string;
  name: string;
  category: "workout" | "walking" | "mobility" | "hydration" | "sleep" | "education";
  targetPerWeek: number;
  allowRestDays: boolean;
  completedDates: string[]; // YYYY-MM-DD
  plannedRestDates: string[]; // YYYY-MM-DD (never breaks flexible streak!)
  createdAt: string;
}

export function computeFlexibleHabitStreak(habit: FitnessHabit, todayKey: string): {
  currentStreakDays: number;
  completionsLast7Days: number;
  targetMetThisWeek: boolean;
} {
  const completed = new Set(habit.completedDates);
  const plannedRest = new Set(habit.plannedRestDates);
  const todayMs = new Date(`${todayKey}T12:00:00Z`).getTime();
  let streak = 0;
  let last7 = 0;

  for (let i = 0; i < 60; i++) {
    const dk = new Date(todayMs - i * 86_400_000).toISOString().slice(0, 10);
    if (i < 7 && completed.has(dk)) last7++;
    if (completed.has(dk)) {
      streak++;
    } else if (habit.allowRestDays && plannedRest.has(dk)) {
      // Planned rest preserves streak without punishing recovery (Section 97)
      continue;
    } else if (i === 0) {
      // Today still in progress
      continue;
    } else {
      break;
    }
  }

  return {
    currentStreakDays: streak,
    completionsLast7Days: last7,
    targetMetThisWeek: last7 >= habit.targetPerWeek,
  };
}

// ---------------------------------------------------------------------------
// 5. Contextual Notifications Respecting Quiet Hours (Section 98)
// ---------------------------------------------------------------------------

export interface ContextualNotification {
  id: string;
  category: "scheduled_workout" | "pr_milestone" | "recovery_checkin" | "hydration" | "race_prep";
  title: string;
  body: string;
  suppressedByQuietHours: boolean;
  createdAt: string;
}

export function isWithinQuietHours(hour24: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return false;
  if (startHour < endHour) return hour24 >= startHour && hour24 < endHour;
  return hour24 >= startHour || hour24 < endHour;
}

function parseHourFromHHMM(hhmm: string | undefined, fallback: number): number {
  if (!hhmm) return fallback;
  const h = Number.parseInt(hhmm.split(":")[0] ?? "", 10);
  return Number.isFinite(h) && h >= 0 && h <= 23 ? h : fallback;
}

export function generateContextualNotifications(params: {
  state: FitnessState;
  todayKey: string;
  currentHour24: number;
}): ContextualNotification[] {
  const qh = params.state.settings.quietHours;
  const startH = parseHourFromHHMM(qh?.startHHMM, 22);
  const endH = parseHourFromHHMM(qh?.endHHMM, 7);
  const suppressed = Boolean(qh?.enabled && isWithinQuietHours(params.currentHour24, startH, endH));
  const out: ContextualNotification[] = [];

  const scheduledToday = (params.state.scheduledWorkouts ?? []).find(
    (sw) => sw.dateKey === params.todayKey && sw.status === "scheduled",
  );
  if (scheduledToday) {
    out.push({
      id: `notif-sched-${scheduledToday.id}`,
      category: "scheduled_workout",
      title: "Scheduled workout today",
      body: `${scheduledToday.title} (${scheduledToday.minutes} min) is on your calendar — reschedule anytime if energy is low.`,
      suppressedByQuietHours: suppressed,
      createdAt: new Date().toISOString(),
    });
  }

  const todayVitals = params.state.vitalsByDate?.[params.todayKey];
  if (todayVitals && todayVitals.waterMl < todayVitals.waterGoalMl * 0.5 && params.currentHour24 >= 14) {
    out.push({
      id: `notif-hydr-${params.todayKey}`,
      category: "hydration",
      title: "Hydration check-in",
      body: `${todayVitals.waterMl}/${todayVitals.waterGoalMl} ml logged so far today.`,
      suppressedByQuietHours: suppressed,
      createdAt: new Date().toISOString(),
    });
  }

  const hasCheckInToday = (params.state.wellnessCheckIns ?? []).some((c) => c.date === params.todayKey);
  if (!hasCheckInToday) {
    out.push({
      id: `notif-rec-${params.todayKey}`,
      category: "recovery_checkin",
      title: "Optional daily wellness check-in",
      body: "Log 20-second energy, sleep quality, and soreness if you want today's readiness guidance calibrated.",
      suppressedByQuietHours: suppressed,
      createdAt: new Date().toISOString(),
    });
  }

  return out;
}

// ---------------------------------------------------------------------------
// 6. Weekly AI Fitness Report & Monthly Fitness Review (Sections 99–100, 146, 160)
// ---------------------------------------------------------------------------

export interface PeriodFitnessReport {
  period: "weekly" | "monthly";
  periodDays: number;
  generatedAt: string;
  recordedResults: {
    completedWorkouts: number;
    totalTrainingMinutes: number;
    totalExternalVolumeKg: number;
    completedRuns: number;
    totalDistanceKm: number;
    topPrSummary: string;
    trainedMuscleGroups: string[];
    nutritionDaysLogged: number;
    avgDailyCalories: number | null;
    readinessStatus: string;
    acuteSrpeLoad: number;
  };
  missingDataDisclosures: string[];
  suggestedNextPriorities: string[];
  disclaimer: string;
}

export function generatePeriodFitnessReport(
  state: FitnessState,
  period: "weekly" | "monthly",
  todayKey: string,
): PeriodFitnessReport {
  const days = period === "weekly" ? 7 : 30;
  const refDate = new Date(`${todayKey}T12:00:00Z`);
  const cutoffMs = refDate.getTime() - days * 86_400_000;

  const periodWorkouts = state.workoutSessions.filter((w) => new Date(w.date).getTime() >= cutoffMs);
  const periodRuns = state.runSessions.filter((r) => new Date(r.date).getTime() >= cutoffMs);
  const prs = computePersonalRecords(periodWorkouts);
  const load = computeTrainingLoadSummary(state.workoutSessions, state.runSessions, refDate);
  const readiness = computeDailyReadiness({
    workoutSessions: state.workoutSessions,
    runSessions: state.runSessions,
    biometrics: state.biometricReadings ?? [],
    checkIns: state.wellnessCheckIns ?? [],
    vitalsByDate: state.vitalsByDate,
    todayDateKey: todayKey,
    referenceDate: refDate,
  });

  const muscles = computeMuscleRecoveryMap(periodWorkouts, state.wellnessCheckIns?.[0], refDate)
    .filter((m) => m.setsLast14Days > 0)
    .map((m) => m.muscle);

  // Authorized nutrition logging consistency
  const aiNutConsent = state.aiConsent?.nutritionAnalysis !== false;
  const foodDates = new Set(
    aiNutConsent
      ? (state.foodLog ?? []).filter((f) => new Date(f.date).getTime() >= cutoffMs).map((f) => f.date.slice(0, 10))
      : [],
  );
  let avgCal: number | null = null;
  if (foodDates.size > 0) {
    let sum = 0;
    for (const dk of foodDates) sum += dailyMacroTotals(state.foodLog ?? [], dk).calories;
    avgCal = Math.round(sum / foodDates.size);
  }

  const missing: string[] = [];
  if (periodWorkouts.length === 0) missing.push(`No strength workouts logged in the last ${days} days.`);
  if (periodRuns.length === 0) missing.push(`No outdoor/cardio activities logged in the last ${days} days.`);
  if (readiness.status === "insufficient_data") missing.push("Biometric/wellness recovery baseline is incomplete.");
  if (!aiNutConsent) missing.push("Nutrition records excluded by your AI consent preference.");
  else if (foodDates.size === 0) missing.push("No confirmed food entries logged during this period.");

  const priorities: string[] = [];
  if (periodWorkouts.length < (period === "weekly" ? 2 : 8)) {
    priorities.push("Schedule 2–3 realistic 20–30 min sessions next period to establish steady momentum.");
  } else {
    priorities.push("Maintain your current weekly cadence and apply conservative double progression on comfortable lifts.");
  }
  if (load.trendStatus === "elevated_ramp") {
    priorities.push("Include a lighter deload or mobility day after your recent workload spike.");
  }
  if (muscles.length > 0 && muscles.length < 4) {
    priorities.push("Broaden exercise selection next period to include underrepresented muscle groups.");
  }

  return {
    period,
    periodDays: days,
    generatedAt: new Date().toISOString(),
    recordedResults: {
      completedWorkouts: periodWorkouts.length,
      totalTrainingMinutes:
        periodWorkouts.reduce((s, w) => s + w.minutes, 0) +
        periodRuns.reduce((s, r) => s + r.durationMin, 0),
      totalExternalVolumeKg: periodWorkouts.reduce((s, w) => s + (w.totalVolumeKg ?? 0), 0),
      completedRuns: periodRuns.length,
      totalDistanceKm: Math.round(periodRuns.reduce((s, r) => s + r.distanceKm, 0) * 10) / 10,
      topPrSummary: prs[0]
        ? `${prs[0].exerciseName} (${prs[0].bestWeightKg > 0 ? `${prs[0].bestWeightKg} kg × ${prs[0].bestReps}` : `${prs[0].bestReps} reps`})`
        : "No weighted PR logged in period",
      trainedMuscleGroups: muscles,
      nutritionDaysLogged: foodDates.size,
      avgDailyCalories: avgCal,
      readinessStatus: readiness.score !== null ? `${readiness.score}/100 (${readiness.status})` : "Insufficient data",
      acuteSrpeLoad: load.acute7dSrpeLoad,
    },
    missingDataDisclosures: missing,
    suggestedNextPriorities: priorities,
    disclaimer:
      "Recorded metrics come strictly from your logged sessions; suggested priorities are optional proposals requiring your review.",
  };
}
