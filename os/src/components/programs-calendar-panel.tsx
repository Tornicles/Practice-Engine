import { Calendar, CheckCircle2, Pause, Play, Plus, Search, Sparkles, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, Field, Panel, Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { EXERCISE_KNOWLEDGE_CATALOG, isExerciseCompatibleWithEquipment } from "@/lib/exercise-catalog";
import {
  addDaysToDateKey,
  formatLocalDateKey,
  STARTER_TRAINING_PROGRAMS,
  type TrainingProgram,
} from "@/lib/programs-and-sessions";
import { useForge } from "@/lib/store";
import { EQUIPMENT_LABELS } from "@/lib/types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function ProgramsCalendarPanel({ onStartWorkout }: { onStartWorkout?: () => void }) {
  const equipment = useForge((s) => s.equipment);
  const workoutPlans = useForge((s) => s.workoutPlans);
  const userPrograms = useForge((s) => s.trainingPrograms ?? []);
  const scheduledWorkouts = useForge((s) => s.scheduledWorkouts ?? []);
  const activateTrainingProgram = useForge((s) => s.activateTrainingProgram);
  const createCustomProgram = useForge((s) => s.createCustomProgram);
  const updateProgramStatus = useForge((s) => s.updateProgramStatus);
  const scheduleWorkout = useForge((s) => s.scheduleWorkout);
  const rescheduleWorkout = useForge((s) => s.rescheduleWorkout);
  const cancelScheduledWorkout = useForge((s) => s.cancelScheduledWorkout);
  const savePlan = useForge((s) => s.savePlan);
  const activatePlan = useForge((s) => s.activatePlan);

  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState<"all" | "beginner" | "intermediate" | "advanced">("all");
  const [compatibleOnly, setCompatibleOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);

  // Custom Program Builder state
  const [cpName, setCpName] = useState("");
  const [cpCategory, setCpCategory] = useState("Strength & Conditioning");
  const [cpDifficulty, setCpDifficulty] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [cpWeeks, setCpWeeks] = useState(6);
  const [cpRule, setCpRule] = useState("Add +1 rep or +2 kg once all target sets are hit at RPE <= 8.");

  // Calendar scheduler state (initialize from SSR-safe store stamp, then sync to local timezone after mount)
  const storeTodayStamp = useForge((s) => s.todayStamp);
  const [todayKey, setTodayKey] = useState(storeTodayStamp);
  const [schedDate, setSchedDate] = useState(() => addDaysToDateKey(storeTodayStamp, 1));
  const [schedPlanId, setSchedPlanId] = useState(workoutPlans[0]?.id ?? "");

  useEffect(() => {
    const localKey = formatLocalDateKey(new Date());
    setTodayKey(localKey);
    setSchedDate((prev) => (prev === addDaysToDateKey(storeTodayStamp, 1) ? addDaysToDateKey(localKey, 1) : prev));
  }, [storeTodayStamp]);

  const mergedCatalog = useMemo(() => {
    const map = new Map<string, TrainingProgram>();
    for (const starter of STARTER_TRAINING_PROGRAMS) map.set(starter.id, starter);
    for (const userP of userPrograms) map.set(userP.id, userP);
    return Array.from(map.values());
  }, [userPrograms]);

  const activePrograms = useMemo(
    () => userPrograms.filter((p) => p.status === "active" || p.status === "paused"),
    [userPrograms],
  );

  const filteredPrograms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mergedCatalog.filter((p) => {
      if (difficulty !== "all" && p.difficulty !== difficulty) return false;
      if (compatibleOnly && !isExerciseCompatibleWithEquipment({ equipment: p.requiredEquipment }, equipment)) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.category} ${p.objective} ${p.progressionRule}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mergedCatalog, query, difficulty, compatibleOnly, equipment]);

  const upcomingCalendar = useMemo(() => {
    return [...scheduledWorkouts]
      .filter((sw) => sw.status !== "cancelled")
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }, [scheduledWorkouts]);

  const handleCreateCustomProgram = () => {
    const name = cpName.trim();
    if (!name) {
      toast.error("Enter a program name.");
      return;
    }
    const id = createCustomProgram({
      name,
      category: cpCategory,
      description: `User-created ${cpWeeks}-week ${cpCategory.toLowerCase()} program.`,
      objective: cpRule,
      difficulty: cpDifficulty,
      durationWeeks: Math.max(2, Math.min(16, cpWeeks)),
      daysPerWeek: 3,
      requiredEquipment: ["bodyweight", "dumbbells"],
      phases: [
        { weekStart: 1, weekEnd: Math.max(1, Math.floor(cpWeeks / 2)), phase: "foundation", note: "Build technique & base volume." },
        { weekStart: Math.max(2, Math.floor(cpWeeks / 2) + 1), weekEnd: cpWeeks, phase: "accumulation", note: "Apply progressive overload rule." },
      ],
      workouts: [
        {
          dayOfWeek: 1,
          title: "Day 1 · Lower & Core",
          minutes: 30,
          blocks: [
            { exerciseId: "goblet-squat", sets: 3, reps: 10, restSec: 60 },
            { exerciseId: "rdl", sets: 3, reps: 10, restSec: 60 },
            { exerciseId: "plank", sets: 3, seconds: 45, restSec: 45 },
          ],
        },
        {
          dayOfWeek: 3,
          title: "Day 2 · Upper Push & Pull",
          minutes: 30,
          blocks: [
            { exerciseId: "pushup", sets: 3, reps: 12, restSec: 60 },
            { exerciseId: "db-row", sets: 3, reps: 12, restSec: 60 },
            { exerciseId: "db-ohp", sets: 3, reps: 10, restSec: 60 },
          ],
        },
        {
          dayOfWeek: 5,
          title: "Day 3 · Full Body Conditioning",
          minutes: 25,
          blocks: [
            { exerciseId: "reverse-lunge", sets: 3, reps: 10, restSec: 45 },
            { exerciseId: "glute-bridge", sets: 3, reps: 12, restSec: 45 },
            { exerciseId: "jumping-jack", sets: 3, seconds: 40, restSec: 30 },
          ],
        },
      ],
      progressionRule: cpRule,
    });
    activateTrainingProgram(id, todayKey);
    setCpName("");
    setShowCustomForm(false);
    toast.success(`Custom program "${name}" created, activated, and scheduled on your calendar.`);
  };

  const handleScheduleExistingPlan = () => {
    const plan = workoutPlans.find((p) => p.id === schedPlanId) ?? workoutPlans[0];
    if (!plan) {
      toast.error("Create a workout plan first.");
      return;
    }
    scheduleWorkout({
      dateKey: schedDate,
      title: plan.title,
      minutes: plan.minutes,
      planId: plan.id,
      blocks: plan.blocks.map((b) => ({ ...b })),
    });
    toast.success(`Scheduled "${plan.title}" on ${schedDate}.`);
  };

  const startScheduledNow = (entry: (typeof upcomingCalendar)[number]) => {
    const existing = entry.planId ? workoutPlans.find((p) => p.id === entry.planId) : undefined;
    if (existing) {
      activatePlan(existing.id);
    } else {
      const id = savePlan({
        title: entry.title,
        focus: "Scheduled session",
        minutes: entry.minutes,
        level: "intermediate",
        blocks: entry.blocks.map((b) => ({ ...b })),
        status: "draft",
        source: "template",
      });
      activatePlan(id);
    }
    toast.success(`Loaded "${entry.title}" into Today Session.`);
    onStartWorkout?.();
  };

  return (
    <div className="space-y-4">
      {/* Active Programs Strip */}
      {activePrograms.length > 0 ? (
        <Panel title={`Your active & paused programs (${activePrograms.length})`}>
          <div className="space-y-2.5">
            {activePrograms.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background/60 p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{p.name}</span>
                    <StatusBadge status={p.status} tone={p.status === "active" ? "ok" : "warn"} />
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    Week {p.currentWeek} of {p.durationWeeks} · {p.daysPerWeek} days/wk · {p.progressionRule}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {p.status === "active" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        updateProgramStatus(p.id, "paused");
                        toast.success(`Paused "${p.name}".`);
                      }}
                    >
                      <Pause className="mr-1 size-3.5" />
                      Pause
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        activateTrainingProgram(p.id, todayKey);
                        toast.success(`Resumed "${p.name}".`);
                      }}
                    >
                      <Play className="mr-1 size-3.5" />
                      Resume
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      updateProgramStatus(p.id, "archived");
                      toast.success(`Archived "${p.name}".`);
                    }}
                  >
                    Archive
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      {/* Timezone-Safe Fitness Calendar */}
      <Panel
        title={`Fitness calendar (${upcomingCalendar.length} entries · local YYYY-MM-DD)`}
        action={
          <span className="font-mono text-[0.625rem] text-muted-foreground">
            Today: {todayKey}
          </span>
        }
      >
        <div className="mb-3 grid gap-2.5 rounded-md border border-border bg-background/60 p-3 sm:grid-cols-[1fr_160px_auto]">
          <Field label="Schedule saved workout">
            <Select
              value={schedPlanId}
              onChange={(e) => setSchedPlanId(e.target.value)}
            >
              {workoutPlans.map((wp) => (
                <option key={wp.id} value={wp.id}>
                  {wp.title} ({wp.minutes} min)
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Local calendar date">
            <input
              type="date"
              className="engine-select font-mono text-xs"
              value={schedDate}
              onChange={(e) => setSchedDate(e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button type="button" size="sm" onClick={handleScheduleExistingPlan} className="w-full sm:w-auto">
              <Calendar className="mr-1.5 size-3.5" />
              Schedule
            </Button>
          </div>
        </div>

        {upcomingCalendar.length === 0 ? (
          <EmptyState
            title="No workouts scheduled yet"
            detail="Activate any of the 30 starter programs below or schedule a workout above."
          />
        ) : (
          <div className="space-y-2">
            {upcomingCalendar.slice(0, 10).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/50 p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[0.6875rem] text-primary">
                      {entry.dateKey}
                    </span>
                    <span className="text-sm font-medium text-foreground">{entry.title}</span>
                    <StatusBadge
                      status={entry.status}
                      tone={entry.status === "completed" ? "ok" : entry.status === "missed" ? "danger" : "gold"}
                    />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {entry.minutes} min · {entry.blocks.length} exercises
                  </div>
                </div>
                {entry.status === "scheduled" ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button type="button" size="sm" onClick={() => startScheduledNow(entry)}>
                      <Play className="mr-1 size-3" />
                      Start
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const nextDate = addDaysToDateKey(entry.dateKey, 1);
                        rescheduleWorkout(entry.id, nextDate);
                        toast.success(`Rescheduled "${entry.title}" to ${nextDate}.`);
                      }}
                    >
                      +1 day
                    </Button>
                    <button
                      type="button"
                      aria-label={`Cancel ${entry.title}`}
                      onClick={() => {
                        cancelScheduledWorkout(entry.id);
                        toast.success("Scheduled workout cancelled.");
                      }}
                      className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground hover:border-destructive hover:text-destructive"
                    >
                      <XCircle className="size-4" />
                    </button>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-ok">
                    <CheckCircle2 className="size-3.5" />
                    Logged
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* 30 Validated Starter Training Programs + Custom Program Builder */}
      <Panel
        title={`Training program catalog (${STARTER_TRAINING_PROGRAMS.length} starter + ${userPrograms.filter((p) => p.source === "user").length} custom)`}
        action={
          <Button type="button" size="sm" variant="outline" onClick={() => setShowCustomForm((v) => !v)}>
            <Plus className="mr-1 size-3.5" />
            {showCustomForm ? "Close builder" : "Create custom program"}
          </Button>
        }
      >
        {showCustomForm ? (
          <div className="mb-4 rounded-md border border-primary/40 bg-primary/5 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-primary">
              <Sparkles className="size-3.5" />
              Custom multi-week training program
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Program name">
                <input
                  className="engine-select"
                  placeholder="e.g. 6-Week Garage Strength"
                  value={cpName}
                  onChange={(e) => setCpName(e.target.value)}
                />
              </Field>
              <Field label="Category">
                <input
                  className="engine-select"
                  value={cpCategory}
                  onChange={(e) => setCpCategory(e.target.value)}
                />
              </Field>
              <Field label="Difficulty">
                <Select
                  value={cpDifficulty}
                  onChange={(e) => setCpDifficulty(e.target.value as typeof cpDifficulty)}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </Select>
              </Field>
              <Field label="Weeks">
                <input
                  type="number"
                  min={2}
                  max={16}
                  className="engine-select font-mono"
                  value={cpWeeks}
                  onChange={(e) => setCpWeeks(Number(e.target.value) || 6)}
                />
              </Field>
            </div>
            <Field label="Progression rule" className="mt-3">
              <input
                className="engine-select"
                value={cpRule}
                onChange={(e) => setCpRule(e.target.value)}
              />
            </Field>
            <Button type="button" size="sm" className="mt-3" onClick={handleCreateCustomProgram}>
              Save, Activate &amp; Schedule Program
            </Button>
          </div>
        ) : null}

        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              className="engine-select !pl-9"
              placeholder="Search 30 starter programs (hypertrophy, 5K, postpartum, kettlebell, mobility…)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search training programs"
            />
          </div>
          <Select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
            className="w-auto"
          >
            <option value="all">All levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </Select>
          <label className="flex min-h-[36px] items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={compatibleOnly}
              onChange={(e) => setCompatibleOnly(e.target.checked)}
            />
            Fits my equipment
          </label>
          <span className="font-mono text-xs text-muted-foreground">{filteredPrograms.length} shown</span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {filteredPrograms.map((prog) => {
            const expanded = expandedId === prog.id;
            const eqMatch = isExerciseCompatibleWithEquipment({ equipment: prog.requiredEquipment }, equipment);
            return (
              <div key={prog.id} className="rounded-md border border-border bg-background/50 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                      {prog.category} · {prog.difficulty}
                    </div>
                    <h4 className="mt-0.5 text-sm font-semibold text-foreground">{prog.name}</h4>
                  </div>
                  <span className="shrink-0 font-mono text-[0.6875rem] text-muted-foreground">
                    {prog.durationWeeks}w · {prog.daysPerWeek}d/wk
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{prog.objective}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                  <span>Equipment: {prog.requiredEquipment.map((k) => EQUIPMENT_LABELS[k]).join(", ")}</span>
                  {!eqMatch ? (
                    <span className="rounded-sm border border-warn/40 bg-warn/10 px-1.5 py-0.5 font-mono text-[0.5625rem] text-warn">
                      Auto-substitutable
                    </span>
                  ) : null}
                </div>

                {expanded ? (
                  <div className="mt-3 space-y-2 border-t border-border pt-2.5 text-xs">
                    <div>
                      <span className="font-medium text-foreground">Progression rule:</span>{" "}
                      <span className="text-muted-foreground">{prog.progressionRule}</span>
                    </div>
                    <div className="space-y-1">
                      <div className="font-mono text-[0.625rem] uppercase text-muted-foreground">Phases</div>
                      {prog.phases.map((ph, idx) => (
                        <div key={idx} className="text-muted-foreground">
                          · Wk {ph.weekStart}–{ph.weekEnd} ({ph.phase}): {ph.note}
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1">
                      <div className="font-mono text-[0.625rem] uppercase text-muted-foreground">Weekly split</div>
                      {prog.workouts.map((w, idx) => (
                        <div key={idx} className="text-muted-foreground">
                          · {DAY_NAMES[w.dayOfWeek]} — {w.title} ({w.minutes}m, {w.blocks.length} moves:{" "}
                          {w.blocks
                            .slice(0, 3)
                            .map((b) => EXERCISE_KNOWLEDGE_CATALOG.find((e) => e.id === b.exerciseId)?.name ?? b.exerciseId)
                            .join(", ")}
                          {w.blocks.length > 3 ? "…" : ""})
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : prog.id)}
                    className="text-xs text-muted-foreground hover:text-primary"
                  >
                    {expanded ? "Hide schedule & phases" : "View phases & workouts"}
                  </button>
                  <Button
                    type="button"
                    size="sm"
                    variant={prog.status === "active" ? "secondary" : "default"}
                    onClick={() => {
                      activateTrainingProgram(prog.id, todayKey);
                      toast.success(
                        `Activated "${prog.name}" — 2 weeks scheduled onto your calendar & Day 1 ready in Today.`,
                      );
                    }}
                  >
                    {prog.status === "active" ? "Active (Re-schedule)" : "Activate & Schedule"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
