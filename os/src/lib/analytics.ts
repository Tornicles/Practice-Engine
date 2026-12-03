import { exerciseById } from "./exercises";
import { readiness, streakDays, todaysSchedule } from "./engine-loop";
import type {
  DailyVitals,
  ExerciseSetLog,
  FitnessGoal,
  FitnessState,
  FoodEntry,
  MuscleGroup,
  OccupationProfile,
  UserProfile,
  WeightEntry,
  WorkoutSession,
} from "./types";

// ---------------------------------------------------------------------------
// Adaptive TDEE & Macro Engine (openCalory / SparkyFitness pattern)
// ---------------------------------------------------------------------------

export interface MacroTargets {
  bmr: number;
  tdee: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export function calculateTDEE(
  profile: Pick<UserProfile, "age" | "sex" | "heightCm" | "weightKg" | "goal">,
  occupation: Pick<OccupationProfile, "workType">,
): MacroTargets {
  const weight = Math.max(35, profile.weightKg || 75);
  const height = Math.max(120, profile.heightCm || 175);
  const age = Math.max(14, profile.age || 30);

  // Mifflin-St Jeor equation
  const sexOffset = profile.sex === "female" ? -161 : profile.sex === "male" ? 5 : -78;
  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + sexOffset);

  const activityMultiplier =
    occupation.workType === "physical"
      ? 1.65
      : occupation.workType === "standing"
        ? 1.5
        : occupation.workType === "shift"
          ? 1.45
          : 1.38;

  const tdee = Math.round(bmr * activityMultiplier);

  const goalOffset: Record<FitnessGoal, number> = {
    lose: -350,
    build: 250,
    endurance: 150,
    habit: 0,
  };

  const calories = Math.max(1350, Math.round((tdee + goalOffset[profile.goal]) / 10) * 10);
  const proteinPerKg = profile.goal === "build" ? 2.0 : profile.goal === "lose" ? 1.85 : 1.6;
  const proteinG = Math.round(weight * proteinPerKg);
  const fatG = Math.round((calories * 0.27) / 9);
  const carbsG = Math.max(60, Math.round((calories - proteinG * 4 - fatG * 9) / 4));

  return { bmr, tdee, calories, proteinG, carbsG, fatG };
}

export function dailyMacroTotals(foodLog: FoodEntry[], dateKey: string) {
  const todays = foodLog.filter((f) => f.date.slice(0, 10) === dateKey);
  return todays.reduce(
    (acc, f) => ({
      calories: acc.calories + f.calories,
      proteinG: acc.proteinG + f.proteinG,
      carbsG: acc.carbsG + f.carbsG,
      fatG: acc.fatG + f.fatG,
      count: acc.count + 1,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, count: 0 },
  );
}

// ---------------------------------------------------------------------------
// Strength Volume, 1RM & Personal Records (wingfit / logpress pattern)
// ---------------------------------------------------------------------------

/** Epley estimated 1RM formula (returns weight when reps <= 1). */
export function estimate1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function computeSessionVolume(setLogs?: ExerciseSetLog[]): number {
  if (!setLogs?.length) return 0;
  let total = 0;
  for (const log of setLogs) {
    for (const set of log.sets) {
      if (!set.done) continue;
      // Count bodyweight sets with an effective 1kg-per-rep index only when weightKg > 0
      total += Math.max(0, set.weightKg) * Math.max(0, set.reps);
    }
  }
  return Math.round(total);
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  bestWeightKg: number;
  bestReps: number;
  est1RM: number;
  achievedAt: string;
}

export function computePersonalRecords(sessions: WorkoutSession[]): PersonalRecord[] {
  const map = new Map<string, PersonalRecord>();

  for (const session of sessions) {
    for (const log of session.setLogs ?? []) {
      const exName = exerciseById.get(log.exerciseId)?.name ?? log.exerciseId;
      for (const s of log.sets) {
        if (!s.done || s.reps <= 0) continue;
        const est = estimate1RM(s.weightKg, s.reps);
        const cur = map.get(log.exerciseId);
        const better =
          !cur ||
          (est > 0 && est > cur.est1RM) ||
          (est === 0 && cur.est1RM === 0 && s.reps > cur.bestReps) ||
          (est === cur.est1RM && s.weightKg > cur.bestWeightKg);

        if (better) {
          map.set(log.exerciseId, {
            exerciseId: log.exerciseId,
            exerciseName: exName,
            bestWeightKg: s.weightKg,
            bestReps: s.reps,
            est1RM: est,
            achievedAt: session.date,
          });
        }
      }
    }
  }

  return [...map.values()].sort((a, b) => b.est1RM - a.est1RM || b.bestReps - a.bestReps);
}

// ---------------------------------------------------------------------------
// Muscle Load Heatmap (exercises-dataset / fit-dashboard pattern)
// ---------------------------------------------------------------------------

export function muscleVolumeBreakdown(
  sessions: WorkoutSession[],
  days = 14,
  today = new Date(),
): Record<MuscleGroup, number> {
  const counts: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    arms: 0,
    core: 0,
    glutes: 0,
    legs: 0,
    full: 0,
  };
  const cutoff = today.getTime() - days * 86_400_000;

  for (const s of sessions) {
    if (new Date(s.date).getTime() < cutoff) continue;
    if (s.setLogs?.length) {
      for (const log of s.setLogs) {
        const ex = exerciseById.get(log.exerciseId);
        if (!ex) continue;
        const doneSets = log.sets.filter((st) => st.done).length;
        if (doneSets === 0) continue;
        for (const m of ex.muscles) {
          counts[m] += doneSets;
        }
      }
    } else {
      // Older sessions without per-set logs still credit full-body balanced work
      counts.full += Math.max(1, Math.round(s.blocksDone / 2));
      counts.legs += 1;
      counts.core += 1;
    }
  }

  const maxVal = Math.max(1, ...Object.values(counts));
  const normalized = { ...counts };
  for (const k of Object.keys(normalized) as MuscleGroup[]) {
    normalized[k] = Math.round((counts[k] / maxVal) * 100) / 100;
  }
  return normalized;
}

// ---------------------------------------------------------------------------
// Activity Consistency Heatmap & 7-Day Strip (fit-dashboard / SparkyFitness)
// ---------------------------------------------------------------------------

export interface HeatmapCell {
  date: string; // YYYY-MM-DD
  workouts: number;
  runs: number;
  total: number;
  level: 0 | 1 | 2 | 3;
}

export function activityHeatmapDays(
  state: Pick<FitnessState, "workoutSessions" | "runSessions">,
  totalDays = 84,
  today = new Date(),
): HeatmapCell[] {
  const workoutMap = new Map<string, number>();
  const runMap = new Map<string, number>();

  for (const w of state.workoutSessions) {
    const key = new Date(w.date).toISOString().slice(0, 10);
    workoutMap.set(key, (workoutMap.get(key) ?? 0) + 1);
  }
  for (const r of state.runSessions) {
    const key = new Date(r.date).toISOString().slice(0, 10);
    runMap.set(key, (runMap.get(key) ?? 0) + 1);
  }

  const cells: HeatmapCell[] = [];
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const workouts = workoutMap.get(key) ?? 0;
    const runs = runMap.get(key) ?? 0;
    const total = workouts + runs;
    const level: 0 | 1 | 2 | 3 = total === 0 ? 0 : total === 1 ? 1 : total === 2 ? 2 : 3;
    cells.push({ date: key, workouts, runs, total, level });
  }
  return cells;
}

export interface WeekStripDay {
  date: string;
  shortLabel: string;
  dayNum: number;
  isToday: boolean;
  hasWorkout: boolean;
  hasRun: boolean;
}

export function weekStripDays(
  state: Pick<FitnessState, "workoutSessions" | "runSessions">,
  today = new Date(),
): WeekStripDay[] {
  const labels = ["S", "M", "T", "W", "T", "F", "S"];
  const todayKey = today.toISOString().slice(0, 10);
  const workoutDates = new Set(state.workoutSessions.map((w) => new Date(w.date).toISOString().slice(0, 10)));
  const runDates = new Set(state.runSessions.map((r) => new Date(r.date).toISOString().slice(0, 10)));

  const out: WeekStripDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    out.push({
      date: key,
      shortLabel: labels[d.getUTCDay()],
      dayNum: d.getUTCDate(),
      isToday: key === todayKey,
      hasWorkout: workoutDates.has(key),
      hasRun: runDates.has(key),
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Weight Trend Moving Average (trale pattern)
// ---------------------------------------------------------------------------

export interface WeightTrendPoint {
  id: string;
  date: string;
  weightKg: number;
  movingAvgKg: number;
  note?: string;
}

export function movingAverageWeight(entries: WeightEntry[], window = 5): WeightTrendPoint[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((entry, idx) => {
    const start = Math.max(0, idx - window + 1);
    const slice = sorted.slice(start, idx + 1);
    const avg = slice.reduce((sum, x) => sum + x.weightKg, 0) / slice.length;
    return {
      id: entry.id,
      date: entry.date,
      weightKg: entry.weightKg,
      movingAvgKg: Math.round(avg * 10) / 10,
      note: entry.note,
    };
  });
}

export function getVitalsForDate(
  vitalsByDate: Record<string, DailyVitals> | undefined,
  dateKey: string,
): DailyVitals {
  return (
    vitalsByDate?.[dateKey] ?? {
      date: dateKey,
      waterMl: 0,
      waterGoalMl: 2500,
    }
  );
}

// ---------------------------------------------------------------------------
// Holistic Local Coach Intelligence (ironm pattern — zero external key needed)
// ---------------------------------------------------------------------------

export function offlineCoachReply(message: string, state: FitnessState): string {
  const q = message.toLowerCase();
  const todayKey = new Date().toISOString().slice(0, 10);
  const macros = calculateTDEE(state.profile, state.occupation);
  const logged = dailyMacroTotals(state.foodLog ?? [], todayKey);
  const vitals = getVitalsForDate(state.vitalsByDate, todayKey);
  const ready = readiness(state);
  const streak = streakDays(state);
  const sched = todaysSchedule(state);
  const prs = computePersonalRecords(state.workoutSessions);
  const weightTrend = movingAverageWeight(state.weightLog ?? []);
  const latestWeight = weightTrend[weightTrend.length - 1];

  const tonePrefix =
    state.settings.coachPersona === "drill"
      ? "Straight answer: "
      : state.settings.coachPersona === "cheer"
        ? "Love that you're checking in! "
        : "";

  if (/knee|pain|ache|injur|sore|hurt/.test(q)) {
    return `${tonePrefix}Respect that signal — switch today's Train session to "Low impact only" in the Adapt Gate and swap deep squats for glute bridges or wall sits. Keep RPE under 7/10, and check with a clinician if pain sharpens.`;
  }

  if (/calor|macro|protein|food|eat|meal|diet|tdee/.test(q)) {
    const calTarget = state.dietary.calorieTarget ?? macros.calories;
    const protTarget = state.dietary.proteinTargetG ?? macros.proteinG;
    const calLeft = Math.max(0, calTarget - logged.calories);
    const protLeft = Math.max(0, protTarget - logged.proteinG);
    return `${tonePrefix}Your adaptive target is ${calTarget} kcal (TDEE ${macros.tdee} kcal) with ${protTarget}g protein. Today you've logged ${logged.calories} kcal and ${logged.proteinG}g protein — about ${calLeft} kcal and ${protLeft}g protein left. Aim for a lean protein + fiber dinner from your grocery haul.`;
  }

  if (/water|hydrat|drink|sleep|rest|recover|tired|readiness/.test(q)) {
    const sleepNote = vitals.sleepHours ? `${vitals.sleepHours}h logged` : "not logged yet";
    return `${tonePrefix}Your readiness is ${ready}/100 (sleep: ${sleepNote}, hydration: ${vitals.waterMl}/${vitals.waterGoalMl} ml). ${ready < 60 ? "Prioritize 7.5+ hours of sleep and a 15-min mobility or low-impact session today." : "Recovery looks solid — add 500 ml of water before training and keep your regular plan."}`;
  }

  if (/weight|scale|lose|gain|body/.test(q)) {
    const wtLine = latestWeight
      ? `Latest weigh-in is ${latestWeight.weightKg} kg (rolling trend ${latestWeight.movingAvgKg} kg).`
      : `Current profile weight is ${state.profile.weightKg} kg.`;
    return `${tonePrefix}${wtLine} Focus on the 5-day moving average rather than daily water swings, hit your ${state.dietary.proteinTargetG ?? macros.proteinG}g protein target, and keep your ${streak}-day activity streak rolling.`;
  }

  if (/pr|record|strong|lift|volume|1rm/.test(q)) {
    const top = prs[0];
    return top
      ? `${tonePrefix}Your top tracked lift is ${top.exerciseName} (${top.bestWeightKg > 0 ? `${top.bestWeightKg} kg × ${top.bestReps}, est. 1RM ${top.est1RM} kg` : `${top.bestReps} reps`}). To push the next PR safely, add 1–2 reps or +2 kg once all sets feel "Just right".`
      : `${tonePrefix}Log your sets and weights in Train → Today to start building your PR board and estimated 1RM curve.`;
  }

  const nextAction = sched.restSuggested
    ? "Take an active recovery day (walk + hip mobility)"
    : sched.strengthDue && sched.activePlan
      ? `Hit ${sched.activePlan.title} (${sched.activePlan.minutes} min) — use the 15-min Adapt Gate if work runs long`
      : sched.runDue
        ? `Complete ${sched.runDue.title} (${sched.runDue.detail})`
        : "Keep momentum with a 15-min Tabata interval or mobility block";

  return `${tonePrefix}Readiness is ${ready}/100 with a ${streak}-day streak and ${logged.calories}/${state.dietary.calorieTarget ?? macros.calories} kcal logged today. Recommended move: ${nextAction}. You decide — I'll adapt tomorrow around whatever you log.`;
}
