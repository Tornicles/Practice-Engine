import { createFileRoute } from "@tanstack/react-router";
import { Plus, Search, Target, Trash2, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ActivityHeatmap } from "@/components/activity-heatmap";
import { AvatarFigure, AvatarStageBadge } from "@/components/avatar";
import { AvatarModal } from "@/components/avatar-studio";
import { DigitalTwinPanel } from "@/components/digital-twin-panel";
import { EmptyState, Field, Kpi, PageHeader, Panel, Select, StatusBadge, TabBar } from "@/components/engine";
import { MuscleMap } from "@/components/muscle-map";
import { SportsScienceRecoveryPanel } from "@/components/sports-science-recovery-panel";
import { Button } from "@/components/ui/button";
import {
  activityHeatmapDays,
  movingAverageWeight,
  muscleVolumeBreakdown,
} from "@/lib/analytics";
import { avatarDisplayLabel } from "@/lib/avatars";
import { streakDays, weeklyVolume } from "@/lib/engine-loop";
import { PROGRESS_TABS, parseTabSearch } from "@/lib/nav";
import {
  addDaysToDateKey,
  computeDetailedPersonalRecords,
  computeGoalCurrentProgress,
  formatLocalDateKey,
  type GoalCategory,
} from "@/lib/programs-and-sessions";
import { useForge } from "@/lib/store";
import { AVATAR_STAGES, DIFFICULTY_LABELS } from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";

export const Route = createFileRoute("/progress")({
  validateSearch: parseTabSearch,
  component: Progress,
});

function Progress() {
  const { tab: initialTab } = Route.useSearch();
  const [tab, setTab] = useState(initialTab ?? "overview");

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  return (
    <div>
      <PageHeader
        kicker="Progress & Sports Science"
        title="Analytics, Sports Lab & personal records"
        detail="12-week consistency heatmap, transparent readiness, RMSSD biometrics, strength/endurance lab, Digital Twin, and body weight trends."
      />
      <TabBar tabs={[...PROGRESS_TABS]} value={tab} onChange={setTab} />
      {tab === "overview" ? (
        <Overview />
      ) : tab === "lab" ? (
        <SportsScienceRecoveryPanel />
      ) : tab === "twin" ? (
        <DigitalTwinPanel />
      ) : tab === "strength" ? (
        <Strength />
      ) : tab === "body" ? (
        <BodyWeightDiary />
      ) : (
        <Running />
      )}
    </div>
  );
}

function Bars({
  data,
  max,
  format,
}: {
  data: { label: string; value: number }[];
  max: number;
  format: (v: number) => string;
}) {
  return (
    <div className="flex items-end gap-2 pt-1">
      {data.map((d, i) => {
        const pct = max > 0 && d.value > 0 ? Math.max(12, Math.round((d.value / max) * 100)) : 4;
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
            <span className="font-mono text-[0.6875rem] tabular-nums text-foreground/85">{format(d.value)}</span>
            <div className="flex h-24 w-full items-end rounded-sm bg-secondary/40 px-0.5 pt-1">
              <div
                className={cn(
                  "w-full rounded-t-[3px] transition-all",
                  d.value > 0 ? "bg-primary hover:bg-primary/90" : "bg-border/70",
                )}
                style={{ height: `${pct}%` }}
                title={`${d.label}: ${format(d.value)}`}
              />
            </div>
            <span className="font-mono text-[0.625rem] tabular-nums text-muted-foreground">{d.label.slice(0, 5)}</span>
          </div>
        );
      })}
    </div>
  );
}

function Overview() {
  const state = useForge();
  const addFitnessGoal = useForge((s) => s.addFitnessGoal);
  const deleteFitnessGoal = useForge((s) => s.deleteFitnessGoal);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [goalCategory, setGoalCategory] = useState<GoalCategory>("workout_frequency");
  const [goalTarget, setGoalTarget] = useState(12);
  const [goalExerciseId, setGoalExerciseId] = useState("goblet-squat");

  const streak = streakDays(state);
  const volume = weeklyVolume(state, 8);
  const maxW = Math.max(1, ...volume.map((v) => v.workouts));
  const maxKm = Math.max(1, ...volume.map((v) => v.km));
  const totalKm = state.runSessions.reduce((n, r) => n + r.distanceKm, 0);
  const heatmap = useMemo(
    () => activityHeatmapDays(state, 84, new Date(`${state.todayStamp}T12:00:00Z`)),
    [state.workoutSessions, state.runSessions, state.todayStamp],
  );
  const muscleLoad = useMemo(() => muscleVolumeBreakdown(state.workoutSessions, 14), [state.workoutSessions]);
  const goals = state.fitnessGoals ?? [];

  const handleAddGoal = () => {
    const clean = goalName.trim();
    if (!clean) {
      toast.error("Enter a goal title.");
      return;
    }
    const unitMap: Record<GoalCategory, string> = {
      workout_frequency: "workouts",
      strength_weight: "kg",
      rep_milestone: "reps",
      duration_minutes: "min",
      distance_km: "km",
      trainer_education: "courses",
    };
    const todayKey = formatLocalDateKey(new Date());
    addFitnessGoal({
      name: clean,
      category: goalCategory,
      targetValue: Math.max(1, goalTarget),
      unit: unitMap[goalCategory],
      exerciseId:
        goalCategory === "strength_weight" || goalCategory === "rep_milestone" ? goalExerciseId : undefined,
      startDate: new Date().toISOString(),
      targetDate: addDaysToDateKey(todayKey, 30),
      calculationMethod: "automatic",
    });
    setGoalName("");
    setShowGoalForm(false);
    toast.success(`Created measurable goal "${clean}".`);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Day streak" value={streak} />
        <Kpi label="Total workouts" value={state.workoutSessions.length} />
        <Kpi label="Total run km" value={totalKm.toFixed(0)} />
        <Kpi label="Avatar XP" value={state.avatar.xp} hint={`${state.avatar.stage} stage`} />
      </div>

      {/* Measurable Fitness Goals & Milestones */}
      <Panel
        title={`Measurable fitness goals (${goals.length})`}
        action={
          <Button type="button" size="sm" variant="outline" onClick={() => setShowGoalForm((v) => !v)}>
            <Plus className="mr-1 size-3.5" />
            {showGoalForm ? "Cancel" : "Add goal"}
          </Button>
        }
      >
        {showGoalForm ? (
          <div className="mb-4 rounded-md border border-primary/40 bg-primary/5 p-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Goal title">
                <input
                  className="engine-select"
                  placeholder="e.g. Complete 15 Workouts"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                />
              </Field>
              <Field label="Category (auto-calculated)">
                <Select value={goalCategory} onChange={(e) => setGoalCategory(e.target.value as GoalCategory)}>
                  <option value="workout_frequency">Workout count</option>
                  <option value="strength_weight">Strength load (kg)</option>
                  <option value="rep_milestone">Bodyweight reps</option>
                  <option value="duration_minutes">Active workout minutes</option>
                  <option value="distance_km">Running distance (km)</option>
                  <option value="trainer_education">Academy courses</option>
                </Select>
              </Field>
              <Field label="Target value">
                <input
                  type="number"
                  min={1}
                  className="engine-select font-mono"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(Math.max(1, Number(e.target.value) || 1))}
                />
              </Field>
              {(goalCategory === "strength_weight" || goalCategory === "rep_milestone") ? (
                <Field label="Exercise">
                  <Select value={goalExerciseId} onChange={(e) => setGoalExerciseId(e.target.value)}>
                    <option value="goblet-squat">Goblet Squat</option>
                    <option value="db-press">Dumbbell Floor Press</option>
                    <option value="db-row">Dumbbell Row</option>
                    <option value="rdl">Romanian Deadlift</option>
                    <option value="pushup">Push-up</option>
                    <option value="pullup">Pull-up</option>
                  </Select>
                </Field>
              ) : null}
            </div>
            <Button type="button" size="sm" className="mt-3" onClick={handleAddGoal}>
              Save measurable goal
            </Button>
          </div>
        ) : null}

        {goals.length === 0 ? (
          <EmptyState
            title="No active fitness goals"
            detail="Add a measurable target — progress updates automatically from your real logged workouts and runs."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {goals.map((g) => {
              const prog = computeGoalCurrentProgress(g, {
                workoutSessions: state.workoutSessions,
                runSessions: state.runSessions,
                academyCompletedIds: state.academyCompletedIds ?? [],
              });
              return (
                <div key={g.id} className="rounded-md border border-border bg-background/50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                      <Target className="size-3.5 shrink-0 text-primary" />
                      <span>{g.name}</span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete goal ${g.name}`}
                      onClick={() => {
                        deleteFitnessGoal(g.id);
                        toast.success("Goal removed.");
                      }}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between font-mono text-xs tabular-nums">
                    <span className="text-foreground">
                      {prog.current} / {g.targetValue} {g.unit}
                    </span>
                    <span className={prog.completed ? "text-ok" : "text-primary"}>{prog.pct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn("h-full transition-all", prog.completed ? "bg-ok" : "bg-primary")}
                      style={{ width: `${prog.pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 font-mono text-[0.625rem] text-muted-foreground">
                    {prog.completed ? "Milestone achieved" : g.targetDate ? `Target by ${g.targetDate}` : "Auto-tracked"}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <Panel title="12-week consistency heatmap">
        <ActivityHeatmap cells={heatmap} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Workouts per week">
          <Bars data={volume.map((v) => ({ label: v.label, value: v.workouts }))} max={maxW} format={(v) => `${v}`} />
        </Panel>
        <Panel title="Run km per week">
          <Bars data={volume.map((v) => ({ label: v.label, value: v.km }))} max={maxKm} format={(v) => `${v}`} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="14-day muscle load balance">
          <MuscleMap heat={muscleLoad} compact />
        </Panel>

        <Panel
          title="Avatar evolution"
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => setAvatarOpen(true)}>
              Customize avatar
            </Button>
          }
        >
          <div className="flex flex-wrap items-center gap-5">
            <AvatarFigure spec={state.profile.avatar} stage={state.avatar.stage} size={88} />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="text-sm font-semibold">{avatarDisplayLabel(state.profile.avatar)}</div>
              <AvatarStageBadge stage={state.avatar.stage} xp={state.avatar.xp} />
              <div className="flex flex-wrap gap-3 pt-1">
                {AVATAR_STAGES.map((s) => (
                  <div key={s.id} className="text-center">
                    <AvatarFigure
                      spec={state.profile.avatar}
                      stage={s.id}
                      size={44}
                      className={s.id === state.avatar.stage ? "" : "opacity-45"}
                    />
                    <div className="mt-1 font-mono text-[0.625rem] uppercase text-foreground">{s.label}</div>
                    <div className="font-mono text-[0.5625rem] text-muted-foreground">{s.xp} XP</div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Every workout (+20 XP) and run (+15 XP) evolves your rank ring.
              </p>
            </div>
          </div>
        </Panel>
      </div>

      <AvatarModal open={avatarOpen} onClose={() => setAvatarOpen(false)} />
    </div>
  );
}

function Strength() {
  const sessions = useForge((s) => s.workoutSessions);
  const [historyQuery, setHistoryQuery] = useState("");
  const detailedPrs = useMemo(() => computeDetailedPersonalRecords(sessions), [sessions]);
  const totalVolume = sessions.reduce((n, s) => n + (s.totalVolumeKg ?? 0), 0);
  const rated = sessions.filter((s) => s.difficulty);
  const justRightPct = rated.length
    ? Math.round((rated.filter((s) => s.difficulty === "just_right").length / rated.length) * 100)
    : 0;

  const filteredSessions = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.notes ?? "").toLowerCase().includes(q) ||
        (s.setLogs ?? []).some((l) => l.exerciseId.toLowerCase().includes(q)),
    );
  }, [sessions, historyQuery]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Total external tonnage" value={`${totalVolume.toLocaleString("en-US")} kg`} hint="Weighted sets only" />
        <Kpi label="Personal records" value={detailedPrs.length} hint="Load, reps, holds & est. 1RM" />
        <Kpi label="Sweet-spot rate" value={`${justRightPct}%`} hint="Sessions rated Just right" />
      </div>

      <Panel title="Comprehensive personal records board">
        <p className="mb-3 text-xs text-muted-foreground">
          Direct records (weight, bodyweight reps, hold duration, volume) are separated from Epley estimated 1RM calculations.
        </p>
        {detailedPrs.length === 0 ? (
          <EmptyState
            title="No PRs logged yet"
            detail="Complete sets in Train → Today to populate your personal records."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border font-mono text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                  <th className="py-2 pr-4 font-normal">Movement</th>
                  <th className="py-2 pr-4 font-normal">Record category</th>
                  <th className="py-2 pr-4 text-right font-normal">Value</th>
                  <th className="py-2 pr-4 font-normal">Source</th>
                  <th className="py-2 text-right font-normal">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {detailedPrs.map((pr) => (
                  <tr key={pr.id} className="hover:bg-secondary/40">
                    <td className="py-2.5 pr-4 font-medium">
                      <span className="inline-flex items-center gap-2">
                        <Trophy className="size-3.5 text-primary" />
                        {pr.exerciseName}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                      {pr.categoryLabel}
                      {pr.isEstimate ? (
                        <span className="ml-1.5 rounded-sm border border-info/40 bg-info/10 px-1 py-0.5 font-mono text-[0.5625rem] uppercase text-info">
                          Estimate
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-xs font-semibold tabular-nums text-primary">
                      {pr.value.toLocaleString("en-US")} {pr.unit}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                      {pr.sourceWorkoutTitle}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs text-muted-foreground">
                      {fmtDate(pr.achievedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title={`Searchable workout history (${filteredSessions.length}/${sessions.length})`}>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            className="engine-select !pl-9"
            placeholder="Search workout history by title, exercise ID, or notes…"
            value={historyQuery}
            onChange={(e) => setHistoryQuery(e.target.value)}
            aria-label="Search workout history"
          />
        </div>
        <div className="space-y-2">
          {filteredSessions.map((s) => (
            <div key={s.id} className="rounded-md border border-border bg-background/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium">{s.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {fmtDate(s.date)} · {s.blocksDone}/{s.blocksTotal} blocks · {s.minutes} min
                    {s.totalVolumeKg ? ` · ${s.totalVolumeKg.toLocaleString("en-US")} kg` : ""}
                    {s.notes ? ` · ${s.notes}` : ""}
                  </div>
                </div>
                {s.difficulty ? (
                  <StatusBadge
                    status={DIFFICULTY_LABELS[s.difficulty]}
                    tone={s.difficulty === "just_right" ? "ok" : s.difficulty === "too_hard" ? "danger" : "warn"}
                  />
                ) : null}
              </div>
              {s.setLogs && s.setLogs.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
                  {s.setLogs.map((log, idx) => {
                    const doneSets = log.sets.filter((st) => st.done);
                    if (!doneSets.length) return null;
                    return (
                      <span
                        key={idx}
                        className="rounded-sm border border-border bg-card px-2 py-0.5 font-mono text-[0.625rem] text-muted-foreground"
                      >
                        {log.exerciseId}: {doneSets.length} sets
                      </span>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ))}
          {filteredSessions.length === 0 ? (
            <EmptyState title="No matching workouts" detail="Clear your search filter or complete a session in Train." />
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

function BodyWeightDiary() {
  const profile = useForge((s) => s.profile);
  const weightLog = useForge((s) => s.weightLog);
  const logWeight = useForge((s) => s.logWeight);
  const deleteWeight = useForge((s) => s.deleteWeight);

  const [kg, setKg] = useState("");
  const [note, setNote] = useState("");

  const trend = useMemo(() => movingAverageWeight(weightLog ?? [], 5), [weightLog]);
  const latest = trend[trend.length - 1];
  const first = trend[0];
  const delta = latest && first && trend.length > 1 ? Math.round((latest.weightKg - first.weightKg) * 10) / 10 : 0;
  const heightM = (profile.heightCm || 175) / 100;
  const currentWeight = latest?.weightKg ?? profile.weightKg;
  const bmi = Math.round((currentWeight / (heightM * heightM)) * 10) / 10;

  const submit = () => {
    const val = Number(kg);
    if (!val || val < 25 || val > 300) {
      toast.error("Enter a valid weight in kg.");
      return;
    }
    logWeight(val, note);
    setKg("");
    setNote("");
    toast.success(`Logged ${val.toFixed(1)} kg.`);
  };

  // Build SVG polyline coordinates for weight & moving average
  const chartPoints = useMemo(() => {
    if (trend.length < 2) return null;
    const vals = trend.flatMap((t) => [t.weightKg, t.movingAvgKg]);
    const minV = Math.min(...vals) - 0.5;
    const maxV = Math.max(...vals) + 0.5;
    const span = Math.max(0.5, maxV - minV);
    const W = 560;
    const H = 160;
    const padX = 20;
    const padY = 16;

    const toX = (i: number) => padX + (i / (trend.length - 1)) * (W - padX * 2);
    const toY = (v: number) => H - padY - ((v - minV) / span) * (H - padY * 2);

    return {
      W,
      H,
      minV: Math.round(minV * 10) / 10,
      maxV: Math.round(maxV * 10) / 10,
      rawLine: trend.map((t, i) => `${toX(i)},${toY(t.weightKg)}`).join(" "),
      avgLine: trend.map((t, i) => `${toX(i)},${toY(t.movingAvgKg)}`).join(" "),
      dots: trend.map((t, i) => ({ x: toX(i), y: toY(t.weightKg), t })),
    };
  }, [trend]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Current weight" value={`${currentWeight.toFixed(1)} kg`} />
        <Kpi label="5-day average" value={latest ? `${latest.movingAvgKg.toFixed(1)} kg` : "—"} hint="Smooths daily water shifts" />
        <Kpi
          label="Total change"
          value={`${delta > 0 ? `+${delta}` : delta.toFixed(1)} kg`}
          hint={trend.length > 1 ? `Across ${trend.length} weigh-ins` : "Log 2+ entries"}
        />
        <Kpi label="BMI" value={bmi.toFixed(1)} hint={`Height ${profile.heightCm} cm`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Panel title="Weight & 5-day moving average">
          {chartPoints ? (
            <div className="space-y-2">
              <svg
                viewBox={`0 0 ${chartPoints.W} ${chartPoints.H}`}
                className="h-44 w-full"
                role="img"
                aria-label="Body weight trend chart with 5-day moving average"
              >
                <line x1="20" y1="16" x2="540" y2="16" stroke="#222a31" strokeDasharray="3 4" />
                <line x1="20" y1="80" x2="540" y2="80" stroke="#222a31" strokeDasharray="3 4" />
                <line x1="20" y1="144" x2="540" y2="144" stroke="#222a31" strokeDasharray="3 4" />
                <polyline fill="none" stroke="#5b9bd5" strokeWidth="1.5" strokeOpacity="0.55" points={chartPoints.rawLine} />
                <polyline fill="none" stroke="#F7B32B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={chartPoints.avgLine} />
                {chartPoints.dots.map((d) => (
                  <circle key={d.t.id} cx={d.x} cy={d.y} r="3.5" fill="#0b0d10" stroke="#5b9bd5" strokeWidth="1.8">
                    <title>{`${fmtDate(d.t.date)}: ${d.t.weightKg} kg (avg ${d.t.movingAvgKg} kg)`}</title>
                  </circle>
                ))}
              </svg>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.6875rem] text-muted-foreground">
                <span>Range: {chartPoints.minV} – {chartPoints.maxV} kg</span>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-3 bg-primary" />
                    5-day average
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-3 bg-info" />
                    Daily weigh-in
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState title="Log at least 2 weigh-ins" detail="Your weight trend and 5-day moving average will appear here." />
          )}
        </Panel>

        <Panel title="Log weigh-in">
          <div className="space-y-3">
            <Field label="Weight (kg)">
              <input
                type="number"
                step={0.1}
                min={25}
                max={300}
                className="engine-select font-mono tabular-nums"
                placeholder={currentWeight.toFixed(1)}
                value={kg}
                onChange={(e) => setKg(e.target.value)}
              />
            </Field>
            <Field label="Note (optional)">
              <input
                className="engine-select"
                placeholder="Morning fasted, post-run…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <Button type="button" onClick={submit} className="w-full">
              Save weigh-in
            </Button>
          </div>
        </Panel>
      </div>

      <Panel title="Weight diary">
        {trend.length === 0 ? (
          <EmptyState title="No weigh-ins yet" detail="Log your first weigh-in above." />
        ) : (
          <ul className="divide-y divide-border">
            {[...trend].reverse().map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums">
                    {entry.weightKg.toFixed(1)} kg{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      · trend {entry.movingAvgKg.toFixed(1)} kg
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {fmtDate(entry.date)}{entry.note ? ` · ${entry.note}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete weigh-in ${entry.weightKg} kg`}
                  onClick={() => {
                    deleteWeight(entry.id);
                    toast.success("Weigh-in deleted.");
                  }}
                  className="grid size-8 place-items-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Running() {
  const sessions = useForge((s) => s.runSessions);
  const totalKm = sessions.reduce((n, r) => n + r.distanceKm, 0);
  const volume = weeklyVolume(useForge(), 8);
  const maxKm = Math.max(1, ...volume.map((v) => v.km));
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Total km" value={totalKm.toFixed(1)} />
        <Kpi label="Longest run" value={`${Math.max(0, ...sessions.map((r) => r.distanceKm)).toFixed(1)} km`} />
        <Kpi label="Runs logged" value={sessions.length} />
      </div>
      <Panel title="Weekly kilometers">
        <Bars data={volume.map((v) => ({ label: v.label, value: v.km }))} max={maxKm} format={(v) => `${v}`} />
      </Panel>
      <div className="space-y-2">
        {sessions.map((r) => (
          <div key={r.id} className="engine-card flex flex-wrap items-center justify-between gap-2 p-3">
            <div>
              <div className="text-sm font-medium">{r.distanceKm} km in {r.durationMin} min</div>
              <div className="text-xs text-muted-foreground">
                {fmtDate(r.date)}{r.planRef ? ` · ${r.planRef}` : ""}{r.effort ? ` · effort ${r.effort}/5` : ""}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
