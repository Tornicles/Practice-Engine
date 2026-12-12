import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  Copy,
  Film,
  Heart,
  Info,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  Upload,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlarmsAndTimersPanel } from "@/components/alarms-panel";
import { CompanionWorkoutDisplay } from "@/components/companion-stage";
import { AreaLink, EmptyState, Field, PageHeader, Panel, Select, SourceNote, StatusBadge, TabBar } from "@/components/engine";
import { ExerciseAvatarDemo } from "@/components/exercise-avatar-demo";
import { ExerciseDetailModal } from "@/components/exercise-detail-modal";
import { HumanCoachStage, type ExternalPlaybackCommand } from "@/components/human-coach-stage";
import { HumanCoachStudio } from "@/components/human-coach-studio";
import { MuscleMap } from "@/components/muscle-map";
import { ProgramsCalendarPanel } from "@/components/programs-calendar-panel";
import { Button } from "@/components/ui/button";
import { WorkoutBuilderPanel } from "@/components/workout-builder";
import { RestTimerBar } from "@/components/workout-timer";
import { WorkoutVideoLibrary, WorkoutVideoModal } from "@/components/workout-video-player";
import { VirtualFitnessWorkspace } from "@/components/virtual-fitness-workspace";
import { generateWorkout, templateWorkout } from "@/lib/ai";
import { computePersonalRecords, computeSessionVolume } from "@/lib/analytics";
import { getCompanionById } from "@/lib/companions";
import {
  getHumanCoachById,
  getStandardVariantForExercise,
  mapExerciseIdToCoreMotionExercise,
  normalizeHumanCoachId,
} from "@/lib/human-coaches";
import {
  EXERCISE_CATEGORY_LABELS,
  EXERCISE_KNOWLEDGE_CATALOG,
  findEquipmentSubstitutions,
  getFullExerciseCatalog,
  isExerciseCompatibleWithEquipment,
  searchExerciseCatalog,
  validateExerciseImport,
  type ExerciseCategory,
  type ExerciseKnowledgeRecord,
} from "@/lib/exercise-catalog";
import { TRAIN_TABS, parseTabSearch } from "@/lib/nav";
import {
  computeDetailedPersonalRecords,
  computeElapsedWorkoutMinutes,
  evaluateProgressionSuggestion,
  getPreviousExercisePerformance,
} from "@/lib/programs-and-sessions";
import { useForge } from "@/lib/store";
import { DIFFICULTY_LABELS, EQUIPMENT_LABELS } from "@/lib/types";
import type {
  DifficultyRating,
  EquipmentKey,
  ExerciseSetLog,
  MuscleGroup,
  SetEntry,
  WorkoutBlock,
} from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";
import { speakCoach } from "@/lib/voice-coach";
import { buildSingleExerciseVideo, type GuidedWorkoutVideo } from "@/lib/workout-videos";

export const Route = createFileRoute("/train")({
  validateSearch: parseTabSearch,
  component: Train,
});

function Train() {
  const { tab: initialTab } = Route.useSearch();
  const [tab, setTab] = useState(initialTab ?? "today");

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  return (
    <div>
      <PageHeader
        kicker="Train"
        title="Strength, programs & knowledge engine"
        detail="Set-by-set tracking with interruption recovery, progressive overload, 30 starter programs, calendar scheduling, 122+ exercises, and HD guided workouts."
      />
      <TabBar tabs={[...TRAIN_TABS]} value={tab} onChange={setTab} />
      {tab === "today" ? (
        <TodaySession />
      ) : tab === "coaches" ? (
        <HumanCoachStudio />
      ) : tab === "virtual" ? (
        <VirtualFitnessWorkspace />
      ) : tab === "videos" ? (
        <WorkoutVideoLibrary />
      ) : tab === "builder" ? (
        <WorkoutBuilderPanel onActivated={() => setTab("today")} />
      ) : tab === "timer" ? (
        <AlarmsAndTimersPanel />
      ) : tab === "plans" ? (
        <Plans onGoToday={() => setTab("today")} />
      ) : (
        <Library onAddedToPlan={() => setTab("today")} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Today ---

function defaultWeightForExercise(
  exerciseId: string,
  prMap: Map<string, { bestWeightKg: number }>,
  catalogById: Map<string, ExerciseKnowledgeRecord>,
): number {
  const pr = prMap.get(exerciseId);
  if (pr && pr.bestWeightKg > 0) return pr.bestWeightKg;
  const ex = catalogById.get(exerciseId);
  if (!ex) return 0;
  if (ex.equipment.includes("dumbbells") || ex.equipment.includes("kettlebell")) return 16;
  return 0;
}

function TodaySession() {
  const state = useForge();
  const logWorkout = useForge((s) => s.logWorkout);
  const rateWorkout = useForge((s) => s.rateWorkout);
  const startActiveSession = useForge((s) => s.startActiveSession);
  const pauseActiveSession = useForge((s) => s.pauseActiveSession);
  const resumeActiveSession = useForge((s) => s.resumeActiveSession);
  const endActiveSession = useForge((s) => s.endActiveSession);
  const startWorkoutSession = useForge((s) => s.startWorkoutSession);
  const updateInProgressWorkout = useForge((s) => s.updateInProgressWorkout);
  const transitionInProgressState = useForge((s) => s.transitionInProgressState);
  const completeInProgressWorkout = useForge((s) => s.completeInProgressWorkout);
  const abandonInProgressWorkout = useForge((s) => s.abandonInProgressWorkout);
  const recordProgressionDecision = useForge((s) => s.recordProgressionDecision);

  const plan = state.workoutPlans.find((p) => p.id === state.activePlanId && p.status === "active");
  const inProgress = state.inProgressWorkout;

  const fullCatalog = useMemo(
    () => getFullExerciseCatalog(state.customExercises ?? []),
    [state.customExercises],
  );
  const catalogById = useMemo(() => new Map(fullCatalog.map((e) => [e.id, e])), [fullCatalog]);

  const [adapt, setAdapt] = useState<"none" | "short" | "lowimpact" | "bodyweight">("none");
  const [loggedSummary, setLoggedSummary] = useState<{
    id: string;
    title: string;
    setsDone: number;
    totalVolumeKg: number;
    minutes: number;
    newPrCount: number;
  } | null>(null);
  const [setState, setSetState] = useState<Record<string, SetEntry[]>>({});
  const setStateRef = useRef<Record<string, SetEntry[]>>({});
  setStateRef.current = setState;
  const restoredSessionIdRef = useRef<string | null>(null);
  const [sessionSubs, setSessionSubs] = useState<Record<number, string>>({});
  const [dismissedProgIds, setDismissedProgIds] = useState<string[]>([]);
  const [activeVideo, setActiveVideo] = useState<GuidedWorkoutVideo | null>(null);
  const [detailEx, setDetailEx] = useState<ExerciseKnowledgeRecord | null>(null);
  const [activeBlockIdx, setActiveBlockIdx] = useState(0);
  const [workoutPaused, setWorkoutPaused] = useState(false);
  const [coachVariantByExercise, setCoachVariantByExercise] = useState<Record<string, string>>({});
  const [coachCommand, setCoachCommand] = useState<ExternalPlaybackCommand | null>(null);
  const coachCommandNonceRef = useRef(0);
  const demoPausedByUserRef = useRef(false);
  const demoWasPlayingRef = useRef(false);

  // Auto Rest Timer state
  const [restSec, setRestSec] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState<number>(45);
  const [restRunning, setRestRunning] = useState(false);

  const chosenCompanion = useMemo(
    () => getCompanionById(state.settings.workoutCompanionId),
    [state.settings.workoutCompanionId],
  );
  const activeHumanCoach = useMemo(
    () => getHumanCoachById(normalizeHumanCoachId(state.settings.humanCoachId)),
    [state.settings.humanCoachId],
  );

  const sendCoachCommand = (action: ExternalPlaybackCommand["action"]) => {
    coachCommandNonceRef.current += 1;
    setCoachCommand({ nonce: coachCommandNonceRef.current, action });
  };

  const handleToggleWorkoutPause = () => {
    if (!workoutPaused) {
      setWorkoutPaused(true);
      if (state.activeSession?.kind === "workout" && state.activeSession.status === "active") {
        pauseActiveSession();
      }
      if (inProgress?.state === "active") {
        transitionInProgressState("paused");
      }
      sendCoachCommand("pause");
      toast.message("Workout paused — coach demonstration paused.");
    } else {
      setWorkoutPaused(false);
      if (state.activeSession?.kind === "workout" && state.activeSession.status === "paused") {
        resumeActiveSession();
      }
      if (inProgress?.state === "paused") {
        transitionInProgressState("active");
      }
      if (!demoPausedByUserRef.current && demoWasPlayingRef.current) {
        sendCoachCommand("play");
      }
      toast.success("Workout resumed.");
    }
  };

  const focusBlock = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(blocks.length - 1, nextIdx));
    if (clamped === activeBlockIdx) return;
    setActiveBlockIdx(clamped);
    demoPausedByUserRef.current = false;
    demoWasPlayingRef.current = false;
  };

  const voiceEnabled = state.settings.voiceCoach !== false;
  const coachPersona = state.settings.coachPersona;

  const prs = useMemo(() => computePersonalRecords(state.workoutSessions), [state.workoutSessions]);
  const prMap = useMemo(() => new Map(prs.map((p) => [p.exerciseId, p])), [prs]);

  // If an active or interrupted in-progress session exists, restore its persisted setState once per session ID
  useEffect(() => {
    if (!inProgress) {
      restoredSessionIdRef.current = null;
      return;
    }
    if (restoredSessionIdRef.current === inProgress.id) return;
    if (Object.keys(inProgress.setState ?? {}).length > 0) {
      restoredSessionIdRef.current = inProgress.id;
      setSetState(inProgress.setState);
      const restoredSubs: Record<number, string> = {};
      for (const [k, v] of Object.entries(inProgress.substitutions ?? {})) {
        restoredSubs[Number(k)] = v.replacementExerciseId;
      }
      setSessionSubs(restoredSubs);
      setActiveBlockIdx(inProgress.activeBlockIndex ?? 0);
    }
  }, [inProgress]);

  const sourceBlocks = useMemo(() => {
    if (inProgress) return inProgress.blocks;
    return plan?.blocks ?? [];
  }, [inProgress, plan]);

  const blocks: (WorkoutBlock & { key: string; effectiveExerciseId: string; rawIndex: number })[] = useMemo(() => {
    let list = sourceBlocks.map((b, i) => ({
      ...b,
      rawIndex: i,
      key: `${b.exerciseId}-${i}`,
      effectiveExerciseId: sessionSubs[i] ?? b.exerciseId,
    }));
    if (!inProgress) {
      if (adapt === "short") list = list.slice(0, 3);
      if (adapt === "lowimpact") list = list.filter((b) => catalogById.get(b.effectiveExerciseId)?.impact === "low");
      if (adapt === "bodyweight")
        list = list.filter((b) => {
          const eq = catalogById.get(b.effectiveExerciseId)?.equipment ?? [];
          return eq.length === 1 && eq[0] === "bodyweight";
        });
    }
    return list;
  }, [sourceBlocks, sessionSubs, inProgress, adapt, catalogById]);

  // Initialize sets for visible blocks when plan/adapt changes
  useEffect(() => {
    setSetState((prev) => {
      let changed = false;
      const next: Record<string, SetEntry[]> = { ...prev };
      for (const b of blocks) {
        if (!next[b.key]) {
          changed = true;
          const w = defaultWeightForExercise(b.effectiveExerciseId, prMap, catalogById);
          next[b.key] = Array.from({ length: Math.max(1, b.sets) }, () => ({
            reps: b.reps ?? b.seconds ?? 10,
            weightKg: w,
            done: false,
            rpe: b.rpeTarget,
          }));
        }
      }
      return changed ? next : prev;
    });
  }, [blocks, prMap, catalogById]);

  // Rest countdown ticker with voice callouts
  useEffect(() => {
    if (!restRunning || restSec === null) return;
    const id = window.setInterval(() => {
      setRestSec((prev) => {
        if (prev === null) return null;
        if (prev === 11 && voiceEnabled) {
          speakCoach("10 seconds of rest left.", { enabled: true, persona: coachPersona });
        }
        if (prev <= 1) {
          setRestRunning(false);
          toast.success("Rest complete — ready for next set.");
          if (voiceEnabled) {
            speakCoach("Rest complete. Ready for your next set.", { enabled: true, persona: coachPersona });
          }
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, restSec, voiceEnabled, coachPersona]);

  // Listen for hands-free voice rest timer commands
  useEffect(() => {
    const onVoice = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type: string; seconds?: number }>).detail;
      if (!detail) return;
      if (detail.type === "start_rest") {
        const dur = Math.max(10, detail.seconds ?? 45);
        setRestTotal(dur);
        setRestSec(dur);
        setRestRunning(true);
      } else if (detail.type === "pause_session" && restRunning) {
        setRestRunning(false);
      } else if (detail.type === "resume_session" && restSec !== null && !restRunning) {
        setRestRunning(true);
      }
    };
    window.addEventListener("forge-voice-command", onVoice);
    return () => window.removeEventListener("forge-voice-command", onVoice);
  }, [restRunning, restSec]);

  if (!plan && !inProgress) {
    return (
      <EmptyState
        title="No active plan"
        detail="Activate one of the 30 starter training programs in Plans or build a custom workout in Builder."
      />
    );
  }

  const activeTitle = inProgress?.title ?? plan?.title ?? "Workout Session";
  const activeSource = plan?.source ?? "template";

  const persistProgress = (
    nextSetState: Record<string, SetEntry[]>,
    nextSubs: Record<number, string> = sessionSubs,
    blockIdx = activeBlockIdx,
  ) => {
    const subRecord: Record<number, { originalExerciseId: string; replacementExerciseId: string }> = {};
    for (const [idxStr, replacementId] of Object.entries(nextSubs)) {
      const idx = Number(idxStr);
      const orig = sourceBlocks[idx]?.exerciseId;
      if (orig) subRecord[idx] = { originalExerciseId: orig, replacementExerciseId: replacementId };
    }
    if (!inProgress && plan) {
      startWorkoutSession(plan);
    }
    updateInProgressWorkout({
      setState: nextSetState,
      substitutions: subRecord,
      activeBlockIndex: blockIdx,
    });
  };

  const startRest = (seconds: number) => {
    const dur = Math.max(15, seconds || 45);
    setRestTotal(dur);
    setRestSec(dur);
    setRestRunning(true);
  };

  const updateSet = (blockKey: string, idx: number, patch: Partial<SetEntry>, triggerRestSec?: number, blockIdx?: number) => {
    const prev = setStateRef.current;
    const rows = [...(prev[blockKey] ?? [])];
    if (!rows[idx]) return;
    const wasDone = rows[idx].done;
    rows[idx] = { ...rows[idx], ...patch };
    const next = { ...prev, [blockKey]: rows };
    setStateRef.current = next;
    setSetState(next);
    if (!wasDone && rows[idx].done && triggerRestSec) {
      startRest(triggerRestSec);
    }
    persistProgress(next, sessionSubs, blockIdx ?? activeBlockIdx);
  };

  const addSet = (blockKey: string) => {
    const prev = setStateRef.current;
    const rows = prev[blockKey] ?? [];
    const last = rows[rows.length - 1] ?? { reps: 10, weightKg: 0, done: false };
    const next = {
      ...prev,
      [blockKey]: [...rows, { reps: last.reps, weightKg: last.weightKg, done: false }],
    };
    setStateRef.current = next;
    setSetState(next);
    persistProgress(next);
  };

  const copyPreviousPerformance = (blockKey: string, prevSets: SetEntry[]) => {
    if (!prevSets.length) return;
    // Copy previous weight/reps with done=false so historical data never auto-completes current sets
    const copied = prevSets.map((s) => ({ ...s, done: false }));
    const next = { ...setStateRef.current, [blockKey]: copied };
    setStateRef.current = next;
    setSetState(next);
    persistProgress(next);
    toast.success("Copied previous weights & reps (sets remain unchecked until you complete them).");
  };

  const applySessionSubstitution = (rawIndex: number, replacementId: string, originalName: string, replacementName: string) => {
    const nextSubs = { ...sessionSubs, [rawIndex]: replacementId };
    setSessionSubs(nextSubs);
    persistProgress(setState, nextSubs);
    toast.success(`Swapped ${originalName} → ${replacementName} for this session only (template preserved).`);
  };

  const currentSetLogs: ExerciseSetLog[] = blocks.map((b) => ({
    exerciseId: b.effectiveExerciseId,
    sets: setState[b.key] ?? [],
  }));

  const completedSets = currentSetLogs.reduce((n, l) => n + l.sets.filter((s) => s.done).length, 0);
  const totalSets = currentSetLogs.reduce((n, l) => n + l.sets.length, 0);
  const completedBlocks = currentSetLogs.filter((l) => l.sets.some((s) => s.done)).length;
  const liveVolumeKg = computeSessionVolume(currentSetLogs);

  const incompatibleBlocks = blocks
    .map((b) => {
      const ex = catalogById.get(b.effectiveExerciseId);
      if (!ex || isExerciseCompatibleWithEquipment(ex, state.equipment)) return null;
      const subs = findEquipmentSubstitutions(ex.id, state.equipment, fullCatalog, 2);
      return { block: b, ex, subs };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const complete = () => {
    const prevPrCount = computeDetailedPersonalRecords(state.workoutSessions).length;
    let savedId = "";
    let savedMinutes = adapt === "short" ? 15 : (plan?.minutes ?? 30);

    if (inProgress) {
      const result = completeInProgressWorkout({
        notes: adapt !== "none" ? `Adapted: ${adapt}` : undefined,
      });
      if (result) {
        savedId = result.sessionId;
        savedMinutes = result.session.minutes;
      }
    } else if (plan) {
      savedId = logWorkout({
        planId: plan.id,
        title: plan.title,
        date: new Date().toISOString(),
        minutes: savedMinutes,
        blocksDone: completedBlocks || blocks.length,
        blocksTotal: blocks.length,
        setLogs: currentSetLogs,
        totalVolumeKg: liveVolumeKg,
        notes: adapt !== "none" ? `Adapted: ${adapt}` : undefined,
      });
    }

    const updatedSessions = useForge.getState().workoutSessions;
    const afterPrCount = computeDetailedPersonalRecords(updatedSessions).length;
    setRestSec(null);
    setRestRunning(false);
    setWorkoutPaused(false);
    demoPausedByUserRef.current = false;
    demoWasPlayingRef.current = false;
    sendCoachCommand("pause");
    endActiveSession();
    setLoggedSummary({
      id: savedId,
      title: activeTitle,
      setsDone: completedSets,
      totalVolumeKg: liveVolumeKg,
      minutes: savedMinutes,
      newPrCount: Math.max(0, afterPrCount - prevPrCount),
    });
    setSetState({});
    setSessionSubs({});
    toast.success(`Workout completed & saved (+25 XP${liveVolumeKg > 0 ? ` · ${liveVolumeKg.toLocaleString()} kg` : ""}).`);
  };

  const rate = (d: DifficultyRating) => {
    if (!loggedSummary) return;
    rateWorkout(loggedSummary.id, d);
    setLoggedSummary(null);
    toast.success(`Rated "${DIFFICULTY_LABELS[d]}" — progression intelligence updated.`);
  };

  const recoveredCompletedSets = inProgress
    ? Object.values(inProgress.setState ?? {}).reduce((n, arr) => n + arr.filter((s) => s.done).length, 0)
    : 0;

  return (
    <div className="space-y-4">
      {/* Interrupted / Active Workout Recovery Banner */}
      {inProgress ? (
        <div
          role="region"
          aria-label="Workout session recovery banner"
          className={cn(
            "rounded-md border p-3.5",
            inProgress.state === "interrupted"
              ? "border-warn/60 bg-warn/10"
              : "border-primary/40 bg-primary/10",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-mono text-[0.6875rem] uppercase tracking-wider text-foreground">
                {inProgress.state === "interrupted" ? (
                  <>
                    <AlertTriangle className="size-3.5 text-warn" />
                    Interrupted workout recovered automatically
                  </>
                ) : (
                  <>
                    <RotateCcw className="size-3.5 text-primary" />
                    In-progress workout auto-saved locally ({inProgress.state})
                  </>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {inProgress.title} · {recoveredCompletedSets} set{recoveredCompletedSets === 1 ? "" : "s"} saved ·{" "}
                {computeElapsedWorkoutMinutes(inProgress)} min elapsed. Reloading or going offline preserves every logged set.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {inProgress.state === "interrupted" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    transitionInProgressState("recovering");
                    transitionInProgressState("active");
                    toast.success("Workout session resumed cleanly.");
                  }}
                >
                  Resume workout
                </Button>
              ) : null}
              <Button type="button" size="sm" variant="outline" onClick={complete}>
                Complete &amp; save
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() => {
                  if (window.confirm("Abandon this in-progress workout? Unsaved session progress will be discarded.")) {
                    abandonInProgressWorkout();
                    setSetState({});
                    setSessionSubs({});
                    toast.success("In-progress workout abandoned.");
                  }
                }}
              >
                Abandon
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {restSec !== null ? (
        <RestTimerBar
          seconds={restSec}
          totalSeconds={restTotal}
          running={restRunning}
          onToggleRun={() => setRestRunning((r) => !r)}
          onAdjust={(delta) => setRestSec((s) => Math.max(5, (s ?? 0) + delta))}
          onDismiss={() => {
            setRestSec(null);
            setRestRunning(false);
          }}
        />
      ) : null}

      <Panel
        title={activeTitle}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {state.activeSession?.kind !== "workout" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (!inProgress && plan) startWorkoutSession(plan);
                  startActiveSession({
                    kind: "workout",
                    title: activeTitle,
                    routePath: "/train",
                    routeTab: "today",
                  });
                  setWorkoutPaused(false);
                  toast.success("Live session timer started (restorable from every tab).");
                }}
              >
                <Play className="mr-1 size-3" />
                Live timer
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant={workoutPaused ? "default" : "outline"}
              onClick={handleToggleWorkoutPause}
            >
              {workoutPaused ? (
                <>
                  <Play className="mr-1 size-3" />
                  Resume workout
                </>
              ) : (
                <>
                  <Pause className="mr-1 size-3" />
                  Pause workout
                </>
              )}
            </Button>
            {liveVolumeKg > 0 ? (
              <span className="font-mono text-xs tabular-nums text-primary">
                {liveVolumeKg.toLocaleString("en-US")} kg
              </span>
            ) : null}
            <SourceNote source={activeSource} />
          </div>
        }
      >
        <div className="engine-kicker mb-2.5 text-primary">Adapt gate — tune before you start</div>
        <div className="mb-4 flex flex-wrap gap-2">
          {(
            [
              ["none", "As planned"],
              ["short", "15-min version"],
              ["lowimpact", "Low impact only"],
              ["bodyweight", "Bodyweight only"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAdapt(id)}
              className={cn(
                "min-h-[40px] rounded-md border px-3 py-1.5 text-xs transition-colors",
                adapt === id
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Equipment-Aware Session Substitution Preview */}
        {incompatibleBlocks.length > 0 ? (
          <div className="mb-4 rounded-md border border-warn/40 bg-warn/10 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[0.6875rem] uppercase tracking-wider text-warn">
              <ArrowRightLeft className="size-3.5" />
              Equipment substitution available ({incompatibleBlocks.length} move{incompatibleBlocks.length > 1 ? "s" : ""})
            </div>
            <div className="mt-2 space-y-2">
              {incompatibleBlocks.map(({ block, ex, subs }) => (
                <div key={block.key} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-foreground">
                    <strong>{ex.name}</strong> needs {ex.equipment.map((k) => EQUIPMENT_LABELS[k]).join(", ")}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {subs.map((sub) => (
                      <Button
                        key={sub.replacement.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          applySessionSubstitution(block.rawIndex, sub.replacement.id, ex.name, sub.replacement.name)
                        }
                      >
                        Swap → {sub.replacement.name}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {plan?.adaptedNote ? <p className="mb-4 text-xs text-muted-foreground">Work-aware: {plan.adaptedNote}</p> : null}

        {/* Active FORM Human Coach Stage coordinated with workout exercise & pause/resume */}
        {blocks.length > 0 ? (() => {
          const safeIdx = Math.min(activeBlockIdx, blocks.length - 1);
          const focusedBlock = blocks[safeIdx];
          const focusedEx = catalogById.get(focusedBlock.effectiveExerciseId);
          const coreMotionId = mapExerciseIdToCoreMotionExercise(focusedBlock.effectiveExerciseId);
          const stageExId = coreMotionId ?? focusedBlock.effectiveExerciseId;
          const stageVariant =
            coachVariantByExercise[stageExId] ?? getStandardVariantForExercise(stageExId);

          return (
            <div className="mb-4 rounded-md border border-border bg-background/60 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-foreground">
                    Human Coach · {activeHumanCoach.name}
                  </span>
                  <span className="ml-1.5 text-muted-foreground">
                    · Exercise {safeIdx + 1}/{blocks.length}: {focusedEx?.name ?? focusedBlock.effectiveExerciseId}
                    {workoutPaused ? " · Workout paused" : ""}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={safeIdx <= 0}
                    onClick={() => focusBlock(safeIdx - 1)}
                    className="min-h-[36px] px-2.5 text-xs"
                  >
                    Prev exercise
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={safeIdx >= blocks.length - 1}
                    onClick={() => focusBlock(safeIdx + 1)}
                    className="min-h-[36px] px-2.5 text-xs"
                  >
                    Next exercise
                  </Button>
                  <AreaLink to="/train" tab="coaches" className="ml-1 text-primary hover:underline">
                    Coach Studio
                  </AreaLink>
                </div>
              </div>
              <HumanCoachStage
                coachId={activeHumanCoach.id}
                exerciseId={stageExId}
                variantId={stageVariant}
                exerciseName={focusedEx?.name ?? focusedBlock.effectiveExerciseId}
                compact
                externalCommand={coachCommand}
                onSelectVariant={(nextVariant) =>
                  setCoachVariantByExercise((prev) => ({ ...prev, [stageExId]: nextVariant }))
                }
                onUserPlayStateChange={(isPlaying) => {
                  demoPausedByUserRef.current = !isPlaying;
                  if (isPlaying) demoWasPlayingRef.current = true;
                }}
              />
              <p className="mt-2 text-[0.6875rem] text-muted-foreground">
                Your coach demonstrates each movement with you — a visual reference only; logging sets and reps below stays strictly under your control.
              </p>
            </div>
          );
        })() : null}

        {chosenCompanion && blocks.length > 0 ? (
          <div className="mb-4 rounded-md border border-border bg-background/60 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-foreground">
                Active companion ·{" "}
                {catalogById.get(blocks[Math.min(activeBlockIdx, blocks.length - 1)].effectiveExerciseId)?.name ??
                  blocks[0].effectiveExerciseId}
              </span>
              <div className="flex items-center gap-3">
                <AreaLink to="/train" tab="videos" className="text-primary hover:underline">
                  Guided player
                </AreaLink>
                <AreaLink to="/settings" tab="companion" className="text-muted-foreground hover:text-foreground">
                  Switch companion
                </AreaLink>
              </div>
            </div>
            <CompanionWorkoutDisplay
              exerciseId={blocks[Math.min(activeBlockIdx, blocks.length - 1)].effectiveExerciseId}
              exerciseName={
                catalogById.get(blocks[Math.min(activeBlockIdx, blocks.length - 1)].effectiveExerciseId)?.name
              }
              playerState={
                restRunning
                  ? "rest"
                  : state.activeSession?.status === "paused"
                    ? "paused"
                    : "playing"
              }
              compact
            />
          </div>
        ) : null}

        <div className="space-y-3">
          {blocks.map((b, blockIdx) => {
            const ex = catalogById.get(b.effectiveExerciseId);
            const rows = setState[b.key] ?? [];
            const pr = prMap.get(b.effectiveExerciseId);
            const isTimed = Boolean(b.seconds && !b.reps);
            const prevPerf = getPreviousExercisePerformance(b.effectiveExerciseId, state.workoutSessions);
            const prog = evaluateProgressionSuggestion(
              b.effectiveExerciseId,
              b.reps ?? b.seconds ?? 10,
              state.workoutSessions,
            );
            const showProg = prog && prog.kind !== "maintain" && !dismissedProgIds.includes(b.effectiveExerciseId);

            return (
              <div key={b.key} className="rounded-md border border-border bg-background/50 p-3.5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <ExerciseAvatarDemo
                    exerciseId={b.effectiveExerciseId}
                    spec={state.profile.avatar}
                    stage={state.avatar.stage}
                    size="md"
                    className="w-full shrink-0 sm:w-44"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => ex && setDetailEx(ex)}
                            className="text-left text-sm font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            {ex?.name ?? b.effectiveExerciseId}
                          </button>
                          {sessionSubs[b.rawIndex] ? (
                            <span className="rounded-sm border border-info/40 bg-info/10 px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase text-info">
                              Substituted
                            </span>
                          ) : null}
                          {b.blockStructure && b.blockStructure !== "straight" ? (
                            <span className="rounded-sm border border-primary/40 bg-primary/10 px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase tracking-wider text-primary">
                              {b.blockStructure.replace("_", " ")}
                            </span>
                          ) : b.setStyle && b.setStyle !== "normal" ? (
                            <span className="rounded-sm border border-primary/40 bg-primary/10 px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase tracking-wider text-primary">
                              {b.setStyle}
                            </span>
                          ) : null}
                          {b.unilateral ? (
                            <span className="rounded-sm border border-border px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase tracking-wider text-muted-foreground">
                              L/R
                            </span>
                          ) : null}
                          {b.rpeTarget ? (
                            <span className="font-mono text-[0.625rem] text-info">RPE {b.rpeTarget}</span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {ex?.muscles.join(" · ")} · rest {b.restSec || 45}s
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => focusBlock(blockIdx)}
                          className={cn(
                            "rounded-sm border px-2 py-1 text-[0.6875rem] font-medium transition-colors",
                            activeBlockIdx === blockIdx
                              ? "border-primary bg-primary/15 text-foreground"
                              : "border-border text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {activeBlockIdx === blockIdx ? "Coach active" : "Focus coach"}
                        </button>
                        {pr ? (
                          <div className="inline-flex items-center gap-1 font-mono text-[0.6875rem] tabular-nums text-primary">
                            <Trophy className="size-3" />
                            {pr.bestWeightKg > 0 ? `PR ${pr.bestWeightKg}kg × ${pr.bestReps}` : `PR ${pr.bestReps} reps`}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Previous Exercise Performance Intelligence Strip */}
                    {prevPerf ? (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border/80 bg-card/70 px-2.5 py-1.5 text-xs">
                        <span className="text-muted-foreground">
                          <strong className="text-foreground">Last ({fmtDate(prevPerf.lastDate)}):</strong>{" "}
                          {prevPerf.lastSets
                            .slice(0, 3)
                            .map((s) => (s.weightKg > 0 ? `${s.weightKg}kg×${s.reps}` : `${s.reps}${isTimed ? "s" : ""}`))
                            .join(", ")}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyPreviousPerformance(b.key, prevPerf.lastSets)}
                          className="inline-flex items-center gap-1 font-mono text-[0.6875rem] text-primary hover:underline"
                        >
                          <Copy className="size-3" />
                          Copy previous
                        </button>
                      </div>
                    ) : null}

                    {/* User-Approved Progressive Overload Proposal */}
                    {showProg && prog ? (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-primary/35 bg-primary/10 px-2.5 py-1.5 text-xs">
                        <div className="min-w-0 flex-1">
                          <span className="inline-flex items-center gap-1 font-medium text-primary">
                            <Sparkles className="size-3" />
                            Progression suggestion: {prog.proposedTarget}
                          </span>
                          <span className="ml-1.5 text-[0.6875rem] text-muted-foreground">{prog.rationale}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSetState((prev) => {
                                const updated = (prev[b.key] ?? []).map((row) => ({
                                  ...row,
                                  weightKg: prog.proposedWeightKg ?? row.weightKg,
                                  reps: prog.proposedReps ?? row.reps,
                                }));
                                const next = { ...prev, [b.key]: updated };
                                persistProgress(next);
                                return next;
                              });
                              recordProgressionDecision({
                                exerciseId: prog.exerciseId,
                                exerciseName: prog.exerciseName,
                                decision: "accepted",
                                proposedTarget: prog.proposedTarget,
                              });
                              setDismissedProgIds((ids) => [...ids, b.effectiveExerciseId]);
                              toast.success(`Applied progression target (${prog.proposedTarget}).`);
                            }}
                            className="rounded-sm bg-primary px-2 py-0.5 font-mono text-[0.625rem] font-semibold text-primary-foreground"
                          >
                            Apply
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              recordProgressionDecision({
                                exerciseId: prog.exerciseId,
                                exerciseName: prog.exerciseName,
                                decision: "dismissed",
                                proposedTarget: prog.proposedTarget,
                              });
                              setDismissedProgIds((ids) => [...ids, b.effectiveExerciseId]);
                            }}
                            className="font-mono text-[0.625rem] text-muted-foreground hover:text-foreground"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {ex?.cues?.length ? (
                      <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                        {ex.cues.slice(0, 2).map((cue, ci) => (
                          <li key={ci}>· {cue}</li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveVideo(buildSingleExerciseVideo(b.effectiveExerciseId))}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-2.5 text-[0.6875rem] font-medium text-primary transition-colors hover:bg-primary/20"
                      >
                        <Film className="size-3" />
                        Watch video
                      </button>
                      {ex ? (
                        <button
                          type="button"
                          onClick={() => setDetailEx(ex)}
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-sm border border-border bg-card px-2.5 text-[0.6875rem] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                        >
                          <Info className="size-3" />
                          Guide &amp; swaps
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          const cueLine = `${ex?.name ?? b.effectiveExerciseId}. ${(ex?.cues ?? []).join(". ")}`;
                          speakCoach(cueLine, { enabled: true, persona: coachPersona });
                          toast.success(`Voice cue: ${ex?.name ?? b.effectiveExerciseId}`);
                        }}
                        aria-label={`Speak form cues for ${ex?.name ?? b.effectiveExerciseId}`}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-sm border border-border bg-card px-2.5 text-[0.6875rem] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                      >
                        <Volume2 className="size-3" />
                        Voice cue
                      </button>
                    </div>
                  </div>
                </div>

                {/* Set-by-set interactive grid */}
                <div className="mt-3 space-y-1.5">
                  <div className="grid grid-cols-[2.25rem_1fr_1fr_2.75rem] items-center gap-2 px-1 font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground sm:grid-cols-[2.5rem_8.5rem_7.5rem_1fr_2.75rem]">
                    <span>Set</span>
                    <span>Weight (kg)</span>
                    <span>{isTimed ? "Seconds" : "Reps"}</span>
                    <span className="hidden text-right sm:block">Volume</span>
                    <span className="text-center">Done</span>
                  </div>
                  {rows.map((row, idx) => {
                    const setVol = row.weightKg > 0 ? row.weightKg * row.reps : 0;
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "grid grid-cols-[2.25rem_1fr_1fr_2.75rem] items-center gap-2 rounded-sm px-1 py-1 sm:grid-cols-[2.5rem_8.5rem_7.5rem_1fr_2.75rem]",
                          row.done && "bg-ok/10",
                        )}
                      >
                        <span className="font-mono text-xs tabular-nums text-muted-foreground">{idx + 1}</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label={`${ex?.name ?? b.effectiveExerciseId} set ${idx + 1} weight kg`}
                          className="engine-select !h-9 font-mono text-xs tabular-nums"
                          value={row.weightKg}
                          onChange={(e) =>
                            updateSet(b.key, idx, { weightKg: Math.max(0, Number(e.target.value) || 0) }, undefined, blockIdx)
                          }
                        />
                        <input
                          type="number"
                          min={1}
                          step={1}
                          aria-label={`${ex?.name ?? b.effectiveExerciseId} set ${idx + 1} ${isTimed ? "seconds" : "reps"}`}
                          className="engine-select !h-9 font-mono text-xs tabular-nums"
                          value={row.reps}
                          onChange={(e) =>
                            updateSet(b.key, idx, { reps: Math.max(1, Number(e.target.value) || 1) }, undefined, blockIdx)
                          }
                        />
                        <span className="hidden text-right font-mono text-xs tabular-nums text-muted-foreground sm:block">
                          {setVol > 0 ? `${setVol} kg` : isTimed ? `${row.reps}s` : "Bodyweight"}
                        </span>
                        <button
                          type="button"
                          aria-label={`Mark ${ex?.name ?? b.effectiveExerciseId} set ${idx + 1} complete`}
                          aria-pressed={row.done}
                          onClick={() => {
                            setActiveBlockIdx(blockIdx);
                            updateSet(b.key, idx, { done: !row.done }, b.restSec || 45, blockIdx);
                          }}
                          className={cn(
                            "grid h-9 w-11 place-items-center rounded-sm border transition-colors",
                            row.done
                              ? "border-ok bg-ok text-black"
                              : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                          )}
                        >
                          <Check className="size-4" strokeWidth={2.5} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2 flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => addSet(b.key)}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Plus className="size-3.5" />
                    Add set
                  </button>
                  <button
                    type="button"
                    onClick={() => startRest(b.restSec || 45)}
                    className="font-mono text-[0.6875rem] text-muted-foreground hover:text-primary"
                  >
                    Start {b.restSec || 45}s rest
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Workout Completion Summary + Difficulty Rating */}
        {loggedSummary ? (
          <div className="mt-4 rounded-md border border-ok/50 bg-ok/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-xs uppercase tracking-wider text-ok">Workout completed &amp; saved</div>
                <div className="mt-0.5 text-sm font-semibold text-foreground">{loggedSummary.title}</div>
                <div className="mt-1 font-mono text-xs text-muted-foreground">
                  {loggedSummary.setsDone} sets · {loggedSummary.minutes} min
                  {loggedSummary.totalVolumeKg > 0 ? ` · ${loggedSummary.totalVolumeKg.toLocaleString("en-US")} kg external volume` : ""}
                  {loggedSummary.newPrCount > 0 ? ` · ${loggedSummary.newPrCount} new PR${loggedSummary.newPrCount > 1 ? "s" : ""}` : ""}
                </div>
              </div>
              <Trophy className="size-7 text-primary" />
            </div>
            <div className="mt-3 border-t border-border pt-3">
              <div className="engine-kicker mb-2 text-primary">Rate this session — it tunes future progression</div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(DIFFICULTY_LABELS) as DifficultyRating[]).map((d) => (
                  <Button key={d} size="sm" variant="outline" onClick={() => rate(d)}>
                    {DIFFICULTY_LABELS[d]}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="font-mono text-xs tabular-nums text-muted-foreground">
              {completedSets}/{totalSets} sets done
              {liveVolumeKg > 0 ? ` · ${liveVolumeKg.toLocaleString("en-US")} kg external load` : ""}
            </div>
            <Button onClick={complete} disabled={blocks.length === 0}>
              Complete workout ({completedSets}/{totalSets} sets)
            </Button>
          </div>
        )}
      </Panel>

      <WorkoutVideoModal video={activeVideo} onClose={() => setActiveVideo(null)} />
      <ExerciseDetailModal
        exercise={detailEx}
        onClose={() => setDetailEx(null)}
        onOpenExercise={setDetailEx}
        onWatchVideo={(id) => {
          setDetailEx(null);
          setActiveVideo(buildSingleExerciseVideo(id));
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------- Plans ---

function Plans({ onGoToday }: { onGoToday: () => void }) {
  const state = useForge();
  const savePlan = useForge((s) => s.savePlan);
  const activatePlan = useForge((s) => s.activatePlan);
  const duplicatePlan = useForge((s) => s.duplicatePlan);
  const [focus, setFocus] = useState<"upper" | "lower" | "full" | "core" | "conditioning">("full");
  const [minutes, setMinutes] = useState<"15" | "20" | "30" | "45">("30");
  const [level, setLevel] = useState<"1" | "2" | "3">("1");
  const [busy, setBusy] = useState(false);

  const base = {
    focus,
    minutes: Number(minutes) as 15 | 20 | 30 | 45,
    equipment: state.equipment,
    level: Number(level) as 1 | 2 | 3,
    lowImpact: state.profile.injuries.length > 0,
  };

  const useTemplate = () => {
    savePlan({ ...templateWorkout(base), status: "draft" });
    toast.success("Template plan saved as draft. Confirm it to activate.");
  };

  const useAi = async () => {
    setBusy(true);
    try {
      const res = await generateWorkout({
        data: {
          focus,
          minutes: base.minutes,
          level: base.level,
          equipment: (Object.keys(state.equipment) as EquipmentKey[]).filter((k) => state.equipment[k]),
          injuries: state.profile.injuries,
          occupationNote: `${state.occupation.workType}, ${state.occupation.hoursPerDay}h/day`,
        },
      });
      if (!res.ok) {
        toast.error(`AI unavailable (${res.error}). Template saved instead — clearly labeled.`);
        useTemplate();
        return;
      }
      const raw = res as { ok: true; title: string; blocks: { name: string; sets: number; reps?: number; seconds?: number; restSec: number; cue?: string }[] };
      const mapped: WorkoutBlock[] = [];
      for (const b of raw.blocks) {
        const match = EXERCISE_KNOWLEDGE_CATALOG.find(
          (e) => e.name.toLowerCase() === String(b.name).toLowerCase() || e.name.toLowerCase().includes(String(b.name).toLowerCase()),
        );
        if (match) mapped.push({ exerciseId: match.id, sets: b.sets || 3, reps: b.reps, seconds: b.seconds, restSec: b.restSec ?? 45 });
      }
      if (mapped.length < 3) {
        toast.error("AI returned too few known exercises. Template saved instead.");
        useTemplate();
        return;
      }
      savePlan({
        title: raw.title,
        focus,
        minutes: base.minutes,
        level: base.level === 1 ? "beginner" : base.level === 2 ? "intermediate" : "advanced",
        blocks: mapped,
        status: "draft",
        source: "ai",
      });
      toast.success("AI plan drafted. Review it, then confirm to activate.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <ProgramsCalendarPanel onStartWorkout={onGoToday} />

      <Panel title="Quick workout draft generator">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Focus">
            <Select value={focus} onChange={(e) => setFocus(e.target.value as typeof focus)}>
              <option value="upper">Upper body</option>
              <option value="lower">Lower body</option>
              <option value="full">Full body</option>
              <option value="core">Core</option>
              <option value="conditioning">Conditioning</option>
            </Select>
          </Field>
          <Field label="Minutes">
            <Select value={minutes} onChange={(e) => setMinutes(e.target.value as typeof minutes)}>
              <option value="15">15</option>
              <option value="20">20</option>
              <option value="30">30</option>
              <option value="45">45</option>
            </Select>
          </Field>
          <Field label="Level">
            <Select value={level} onChange={(e) => setLevel(e.target.value as typeof level)}>
              <option value="1">Beginner</option>
              <option value="2">Intermediate</option>
              <option value="3">Advanced</option>
            </Select>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={useAi} disabled={busy}>{busy ? "Drafting…" : "Generate with AI"}</Button>
          <Button variant="outline" onClick={useTemplate}>Use template</Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">AI drafts only — nothing becomes active until you confirm it.</p>
      </Panel>

      <div className="space-y-3">
        {state.workoutPlans.map((p) => (
          <div key={p.id} className="engine-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{p.title}</span>
                <StatusBadge status={p.status} />
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {p.blocks.length} blocks · {p.minutes} min · {p.focus} · {p.level}
              </div>
              <SourceNote source={p.source} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  duplicatePlan(p.id);
                  toast.success(`Duplicated "${p.title}".`);
                }}
              >
                <Copy className="mr-1 size-3.5" />
                Duplicate
              </Button>
              {p.status !== "active" ? (
                <Button size="sm" variant="outline" onClick={() => { activatePlan(p.id); toast.success("Plan activated."); }}>
                  Confirm &amp; activate
                </Button>
              ) : (
                <span className="font-mono text-[0.625rem] uppercase tracking-wider text-ok">Active</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// --------------------------------------------------------------- Library ---

function Library({ onAddedToPlan }: { onAddedToPlan?: () => void }) {
  const equipment = useForge((s) => s.equipment);
  const customExercises = useForge((s) => s.customExercises ?? []);
  const favoriteIds = useForge((s) => s.favoriteExerciseIds ?? []);
  const workoutPlans = useForge((s) => s.workoutPlans);
  const activePlanId = useForge((s) => s.activePlanId);
  const toggleFavorite = useForge((s) => s.toggleFavoriteExercise);
  const importValidatedExercises = useForge((s) => s.importValidatedExercises);
  const updatePlan = useForge((s) => s.updatePlan);
  const avatarSpec = useForge((s) => s.profile.avatar);
  const avatarStage = useForge((s) => s.avatar.stage);
  const coachPersona = useForge((s) => s.settings.coachPersona);

  const [muscle, setMuscle] = useState<"all" | MuscleGroup>("all");
  const [category, setCategory] = useState<"all" | ExerciseCategory>("all");
  const [level, setLevel] = useState<"all" | 1 | 2 | 3>("all");
  const [query, setQuery] = useState("");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [lowImpact, setLowImpact] = useState(false);
  const [seatedOnly, setSeatedOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [activeVideo, setActiveVideo] = useState<GuidedWorkoutVideo | null>(null);
  const [detailEx, setDetailEx] = useState<ExerciseKnowledgeRecord | null>(null);

  // JSON/CSV Import & Validation state
  const [importOpen, setImportOpen] = useState(false);
  const [importRaw, setImportRaw] = useState(
    'name,muscles,pattern,equipment,level,impact,cues\n"Tempo Box Squat",legs|glutes,squat,chair,1,low,"Control 3s down|Pause 1s on bench"',
  );
  const [importReport, setImportReport] = useState<string | null>(null);

  const fullCatalog = useMemo(() => getFullExerciseCatalog(customExercises), [customExercises]);

  const list = useMemo(() => {
    return searchExerciseCatalog(fullCatalog, {
      query,
      muscle,
      category,
      level,
      ownedEquipment: ownedOnly ? equipment : undefined,
      lowImpactOnly: lowImpact,
      seatedOnly,
      favoritesOnly,
      favoriteIds,
    });
  }, [fullCatalog, query, muscle, category, level, ownedOnly, equipment, lowImpact, seatedOnly, favoritesOnly, favoriteIds]);

  const handleImport = () => {
    const report = validateExerciseImport(importRaw, fullCatalog, true);
    if (report.rolledBack) {
      setImportReport(`Rolled back (${report.format.toUpperCase()}): ${report.errors.join(" · ")}`);
      toast.error("Import validation failed — zero records added.");
      return;
    }
    const added = importValidatedExercises(report.accepted);
    setImportReport(
      `Imported ${added} exercise${added === 1 ? "" : "s"} (${report.format.toUpperCase()}). Skipped ${report.duplicatesSkipped.length} duplicate(s).`,
    );
    toast.success(`Imported ${added} validated exercise${added === 1 ? "" : "s"}.`);
  };

  const addExerciseToActivePlan = (exerciseId: string) => {
    const active = workoutPlans.find((p) => p.id === activePlanId && p.status === "active");
    if (!active) {
      toast.error("Activate a workout plan first.");
      return;
    }
    const ex = fullCatalog.find((e) => e.id === exerciseId);
    updatePlan(active.id, {
      blocks: [
        ...active.blocks,
        {
          exerciseId,
          sets: 3,
          ...(ex?.metricKind === "duration" ? { seconds: 40 } : { reps: 10 }),
          restSec: 45,
          blockStructure: "straight",
          setType: "working",
        },
      ],
    });
    toast.success(`Added "${ex?.name ?? exerciseId}" to "${active.title}".`);
    onAddedToPlan?.();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      {/* Interactive SVG Muscle Anatomy Filter */}
      <Panel title={`Muscle anatomy filter (${fullCatalog.length} moves)`} className="h-fit lg:sticky lg:top-20">
        <p className="mb-2 text-xs text-muted-foreground">
          Tap any muscle region on the front or back body map to filter exercises offline.
        </p>
        <MuscleMap selected={muscle} onSelect={setMuscle} compact />
        <div className="mt-3 border-t border-border pt-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full"
            onClick={() => setImportOpen((v) => !v)}
          >
            <Upload className="mr-1.5 size-3.5" />
            {importOpen ? "Close JSON/CSV importer" : "Import JSON / CSV exercises"}
          </Button>
        </div>
      </Panel>

      {/* Searchable Exercise Knowledge Explorer */}
      <div className="space-y-4">
        {importOpen ? (
          <Panel title="Structured exercise import & validation (JSON / CSV)">
            <p className="mb-2 text-xs text-muted-foreground">
              Validates muscle/equipment schemas, skips duplicates automatically, and rolls back atomically if any row is malformed.
            </p>
            <textarea
              rows={4}
              value={importRaw}
              onChange={(e) => setImportRaw(e.target.value)}
              className="w-full rounded-md border border-border bg-background p-2.5 font-mono text-xs text-foreground"
              aria-label="Exercise import JSON or CSV payload"
            />
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" onClick={handleImport}>
                Validate &amp; Import
              </Button>
              {importReport ? (
                <span className="font-mono text-xs text-muted-foreground">{importReport}</span>
              ) : null}
            </div>
          </Panel>
        ) : null}

        <div className="engine-card space-y-3 p-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className="engine-select !pl-9"
                placeholder={`Search ${fullCatalog.length} exercises by name, alias ("air squat"), muscle, or category…`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search exercises"
              />
            </div>
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="w-auto"
              aria-label="Filter by category"
            >
              <option value="all">All 18 categories</option>
              {(Object.keys(EXERCISE_CATEGORY_LABELS) as ExerciseCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {EXERCISE_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </Select>
            <Select
              value={String(level)}
              onChange={(e) => setLevel(e.target.value === "all" ? "all" : (Number(e.target.value) as 1 | 2 | 3))}
              className="w-auto"
              aria-label="Filter by difficulty"
            >
              <option value="all">All levels</option>
              <option value="1">Level 1 (Beginner)</option>
              <option value="2">Level 2 (Intermediate)</option>
              <option value="3">Level 3 (Advanced)</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-[32px] items-center gap-1.5">
                <input type="checkbox" checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)} />
                My equipment
              </label>
              <label className="flex min-h-[32px] items-center gap-1.5">
                <input type="checkbox" checked={lowImpact} onChange={(e) => setLowImpact(e.target.checked)} />
                Low impact
              </label>
              <label className="flex min-h-[32px] items-center gap-1.5">
                <input type="checkbox" checked={seatedOnly} onChange={(e) => setSeatedOnly(e.target.checked)} />
                Seated / accessible
              </label>
              <label className="flex min-h-[32px] items-center gap-1.5">
                <input type="checkbox" checked={favoritesOnly} onChange={(e) => setFavoritesOnly(e.target.checked)} />
                Favorites ({favoriteIds.length})
              </label>
            </div>
            <span className="font-mono tabular-nums text-foreground">
              {list.length} / {fullCatalog.length} shown
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {list.slice(0, 60).map((e) => {
            const isFav = favoriteIds.includes(e.id);
            return (
              <div key={e.id} className="engine-card p-3.5">
                <ExerciseAvatarDemo
                  exerciseId={e.id}
                  spec={avatarSpec}
                  stage={avatarStage}
                  size="sm"
                  className="mb-3 w-full"
                />
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailEx(e)}
                    className="text-left text-sm font-semibold text-foreground hover:text-primary hover:underline"
                  >
                    {e.name}
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono text-[0.625rem] uppercase text-primary">
                      {EXERCISE_CATEGORY_LABELS[e.category]}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(e.id)}
                      aria-label={isFav ? `Unfavorite ${e.name}` : `Favorite ${e.name}`}
                      className={cn(
                        "grid size-7 place-items-center rounded-sm border transition-colors",
                        isFav
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Heart className={cn("size-3.5", isFav && "fill-current")} />
                    </button>
                  </div>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  L{e.level} · {e.impact} · {e.muscles.join(" · ")} · {e.equipment.map((k) => EQUIPMENT_LABELS[k]).join(", ")}
                </div>
                <ul className="mt-2 space-y-0.5 border-t border-border pt-2">
                  {e.cues.slice(0, 2).map((c, i) => (
                    <li key={i} className="text-xs text-muted-foreground">
                      {i + 1}. {c}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-2.5">
                  <button
                    type="button"
                    onClick={() => setDetailEx(e)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-2.5 text-[0.6875rem] font-medium text-primary transition-colors hover:bg-primary/20"
                  >
                    <Info className="size-3" />
                    Details &amp; swaps
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(buildSingleExerciseVideo(e.id))}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-sm border border-border bg-card px-2.5 text-[0.6875rem] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    <Film className="size-3" />
                    Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      speakCoach(`${e.name}. ${e.cues.join(". ")}`, { enabled: true, persona: coachPersona });
                      toast.success(`Voice cue: ${e.name}`);
                    }}
                    aria-label={`Speak form cues for ${e.name}`}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-sm border border-border bg-card px-2.5 text-[0.6875rem] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    <Volume2 className="size-3" />
                    Cue
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {list.length > 60 ? (
          <p className="text-center font-mono text-xs text-muted-foreground">
            Showing first 60 of {list.length} matching exercises — narrow filters or search to inspect specific movements.
          </p>
        ) : null}

        {list.length === 0 ? (
          <EmptyState
            title="No exercises match those filters"
            detail="Clear your search text, category, or tap All muscles on the anatomy map."
          />
        ) : null}
      </div>

      <WorkoutVideoModal video={activeVideo} onClose={() => setActiveVideo(null)} />
      <ExerciseDetailModal
        exercise={detailEx}
        onClose={() => setDetailEx(null)}
        onOpenExercise={setDetailEx}
        onWatchVideo={(id) => {
          setDetailEx(null);
          setActiveVideo(buildSingleExerciseVideo(id));
        }}
        onAddToActivePlan={addExerciseToActivePlan}
      />
    </div>
  );
}
