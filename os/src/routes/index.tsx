import { createFileRoute } from "@tanstack/react-router";
import { Activity, Camera, Droplets, Film, Flame, Footprints, MapPin, Moon, Plus, Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AvatarFigure, AvatarStageBadge } from "@/components/avatar";
import { AvatarModal } from "@/components/avatar-studio";
import { OnboardingCompanionModal } from "@/components/companion-picker";
import { AreaLink, PageHeader, Panel } from "@/components/engine";
import { ExerciseAvatarDemo } from "@/components/exercise-avatar-demo";
import { RadialRing } from "@/components/macro-ring";
import { Button } from "@/components/ui/button";
import {
  calculateTDEE,
  computePersonalRecords,
  dailyMacroTotals,
  getVitalsForDate,
  movingAverageWeight,
  weekStripDays,
} from "@/lib/analytics";
import { avatarDisplayLabel } from "@/lib/avatars";
import { getCompanionById } from "@/lib/companions";
import { readiness, streakDays, todaysSchedule, weeklyVolume } from "@/lib/engine-loop";
import {
  countReviewedAssetsForCoach,
  getHumanCoachById,
  normalizeHumanCoachId,
} from "@/lib/human-coaches";
import { useForge } from "@/lib/store";
import { GOAL_LABELS } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
    onboarding: search.onboarding === "1" || search.onboarding === 1 || search.onboarding === true ? "1" : undefined,
  }),
  component: Home,
});

const SLEEP_OPTIONS = [5.5, 6.5, 7, 7.5, 8, 9] as const;

function Home() {
  const { onboarding } = Route.useSearch();
  const state = useForge();
  const dismissNudge = useForge((s) => s.dismissNudge);
  const addWater = useForge((s) => s.addWater);
  const addSteps = useForge((s) => s.addSteps);
  const setSleepHours = useForge((s) => s.setSleepHours);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(onboarding === "1");
  const [pedometerOn, setPedometerOn] = useState(false);
  const lastPeakRef = useRef(0);
  const activeCompanion = getCompanionById(state.settings.workoutCompanionId);
  const activeHumanCoach = getHumanCoachById(normalizeHumanCoachId(state.settings.humanCoachId));
  const activeHumanCoachReviewed = countReviewedAssetsForCoach(activeHumanCoach.id);

  useEffect(() => {
    if (onboarding === "1") setOnboardingOpen(true);
  }, [onboarding]);

  const todayKey = state.todayStamp;

  useEffect(() => {
    if (!pedometerOn || typeof window === "undefined") return;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      const now = Date.now();
      if (mag > 12.2 && now - lastPeakRef.current > 360) {
        lastPeakRef.current = now;
        addSteps(1, todayKey);
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [pedometerOn, addSteps, todayKey]);
  const streak = streakDays(state);
  const ready = readiness(state);
  const sched = todaysSchedule(state);
  const volume = weeklyVolume(state, 4);
  const weekWorkouts = volume[volume.length - 1]?.workouts ?? 0;
  const weekKm = volume[volume.length - 1]?.km ?? 0;
  const firstName = state.profile.name.split(" ")[0];
  const nudges = state.nudges.filter((n) => !n.dismissed);

  const macros = calculateTDEE(state.profile, state.occupation);
  const calTarget = state.dietary.calorieTarget ?? macros.calories;
  const protTarget = state.dietary.proteinTargetG ?? macros.proteinG;
  const logged = dailyMacroTotals(state.foodLog ?? [], todayKey);
  const vitals = getVitalsForDate(state.vitalsByDate, todayKey);
  const strip = weekStripDays(state, new Date(`${todayKey}T12:00:00Z`));
  const prs = computePersonalRecords(state.workoutSessions);
  const weightTrend = movingAverageWeight(state.weightLog ?? []);
  const latestWeight = weightTrend[weightTrend.length - 1];
  const firstWeight = weightTrend[0];
  const weightDelta =
    latestWeight && firstWeight && weightTrend.length > 1
      ? Math.round((latestWeight.weightKg - firstWeight.weightKg) * 10) / 10
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Daily cockpit"
        title={`Morning, ${firstName}.`}
        detail="Training, nutrition, hydration, recovery, and PRs in one offline-first workspace."
        action={
          <button
            type="button"
            onClick={() => setAvatarOpen(true)}
            aria-label="Customize avatar"
            className="group flex items-center gap-3 rounded-md border border-border bg-card px-3 py-2 text-left transition-colors hover:border-primary/50"
          >
            <AvatarFigure spec={state.profile.avatar} stage={state.avatar.stage} size={52} />
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-foreground">
                {avatarDisplayLabel(state.profile.avatar)}
              </div>
              <AvatarStageBadge stage={state.avatar.stage} xp={state.avatar.xp} />
              <div className="mt-0.5 text-[0.6875rem] text-primary group-hover:underline">
                Change avatar
              </div>
            </div>
          </button>
        }
      />
      <AvatarModal open={avatarOpen} onClose={() => setAvatarOpen(false)} />
      <OnboardingCompanionModal open={onboardingOpen} onClose={() => setOnboardingOpen(false)} />

      {/* Active FORM Human Coach card */}
      <div className="engine-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-[#0b0e13]">
            <img
              src={activeHumanCoach.portraitSrc}
              alt={`${activeHumanCoach.name} — ${activeHumanCoach.specialty}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain p-0.5"
            />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-foreground">
              Human Coach · {activeHumanCoach.name}
            </div>
            <div className="truncate text-[0.6875rem] text-muted-foreground">
              {activeHumanCoach.specialty} · Identity {activeHumanCoach.identityVersion}
            </div>
            <div className="truncate text-[0.6875rem] text-muted-foreground">
              {activeHumanCoachReviewed > 0
                ? `${activeHumanCoachReviewed} reviewed motion preview (pulse variation) · Standard reps pending`
                : "Portrait ready · Motion clips pending generation"}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AreaLink to="/train" tab="coaches">
            <Button type="button" size="sm" variant="outline" className="min-h-[40px]">
              Coach Studio
            </Button>
          </AreaLink>
          <AreaLink to="/train" tab="today">
            <Button type="button" size="sm" className="min-h-[40px]">
              Start Workout
            </Button>
          </AreaLink>
        </div>
      </div>

      {/* Active Workout Companion & Onboarding quick bar */}
      <div className="engine-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-[#0b0e13]">
            {activeCompanion ? (
              <img
                src={activeCompanion.assetPath}
                alt={activeCompanion.altText}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain p-0.5"
              />
            ) : (
              <span className="text-[0.5625rem] text-muted-foreground">Off</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-foreground">
              Workout Companion · {activeCompanion ? activeCompanion.name : "No companion"}
            </div>
            <div className="truncate text-[0.6875rem] text-muted-foreground">
              {activeCompanion
                ? `${activeCompanion.styleLabel} · ${activeCompanion.animationSupport === "rig-2d" ? "2D rig for 5 core moves" : "Static full-body companion"}`
                : "Hidden during sessions · Tap to choose any of the 6 characters"}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setOnboardingOpen(true)}>
            Onboarding
          </Button>
          <AreaLink to="/settings" tab="companion">
            <Button type="button" size="sm" variant="outline">
              Change companion
            </Button>
          </AreaLink>
          <AreaLink to="/train" tab="videos">
            <Button type="button" size="sm">
              Guided session
            </Button>
          </AreaLink>
        </div>
      </div>

      {/* 7-day consistency strip */}
      <div className="engine-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="engine-kicker">Last 7 days</div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {streak > 0 ? `${streak}-day active streak` : "Log a workout or run to start your streak"}
            {prs.length > 0 ? ` · ${prs.length} tracked PRs` : ""}
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          {strip.map((d) => {
            const active = d.hasWorkout || d.hasRun;
            return (
              <div
                key={d.date}
                title={`${d.date}${d.hasWorkout ? " · Strength" : ""}${d.hasRun ? " · Run" : ""}`}
                className={cn(
                  "flex w-10 flex-col items-center rounded-md border py-1.5 font-mono text-[0.625rem]",
                  d.isToday
                    ? "border-primary bg-primary/10 text-foreground"
                    : active
                      ? "border-ok/40 bg-ok/10 text-foreground"
                      : "border-border bg-background/60 text-muted-foreground",
                )}
              >
                <span className="uppercase">{d.shortLabel}</span>
                <span className="mt-0.5 text-xs font-semibold tabular-nums">{d.dayNum}</span>
                <span className="mt-0.5 text-[0.5625rem] uppercase text-primary">
                  {d.hasWorkout && d.hasRun ? "S+R" : d.hasWorkout ? "STR" : d.hasRun ? "RUN" : "—"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Contextual nudges */}
      {nudges.length > 0 ? (
        <div className="space-y-2">
          {nudges.map((n) => (
            <div key={n.id} className="engine-card flex items-start justify-between gap-3 border-primary/30 p-3">
              <p className="text-sm">{n.text}</p>
              <div className="flex shrink-0 gap-2">
                <AreaLink to={n.href} className="text-xs font-medium text-primary hover:underline">
                  Open
                </AreaLink>
                <button
                  type="button"
                  onClick={() => dismissNudge(n.id)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Daily Steps Pedometer Tracker + Quick Launch (GPS Map, Food Camera, Workout Videos, HIIT) */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="engine-card grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
          <AreaLink
            to="/run"
            tab="gps"
            className="flex flex-col justify-between rounded-md border border-primary/35 bg-primary/10 p-3 transition-colors hover:bg-primary/15"
          >
            <MapPin className="size-4 text-primary" />
            <div className="mt-2">
              <div className="text-xs font-semibold text-foreground">GPS Run Map</div>
              <div className="text-[0.625rem] text-muted-foreground">Live route & pace</div>
            </div>
          </AreaLink>
          <AreaLink
            to="/fuel"
            tab="groceries"
            className="flex flex-col justify-between rounded-md border border-primary/35 bg-primary/10 p-3 transition-colors hover:bg-primary/15"
          >
            <Camera className="size-4 text-primary" />
            <div className="mt-2">
              <div className="text-xs font-semibold text-foreground">Food Camera</div>
              <div className="text-[0.625rem] text-muted-foreground">Scan & build menu</div>
            </div>
          </AreaLink>
          <AreaLink
            to="/train"
            tab="videos"
            className="flex flex-col justify-between rounded-md border border-border bg-background/70 p-3 transition-colors hover:border-primary/45"
          >
            <Film className="size-4 text-info" />
            <div className="mt-2">
              <div className="text-xs font-semibold text-foreground">Workout Videos</div>
              <div className="text-[0.625rem] text-muted-foreground">HD avatar demos</div>
            </div>
          </AreaLink>
          <AreaLink
            to="/train"
            tab="timer"
            className="flex flex-col justify-between rounded-md border border-border bg-background/70 p-3 transition-colors hover:border-primary/45"
          >
            <Timer className="size-4 text-ok" />
            <div className="mt-2">
              <div className="text-xs font-semibold text-foreground">HIIT Timer</div>
              <div className="text-[0.625rem] text-muted-foreground">Voice intervals</div>
            </div>
          </AreaLink>
        </div>

        <div className="engine-card flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3.5">
            <RadialRing
              value={vitals.steps ?? 0}
              max={vitals.stepGoal ?? 10000}
              size={64}
              strokeWidth={5}
              color="#4fd18b"
              label={`${Math.round(((vitals.steps ?? 0) / Math.max(1, vitals.stepGoal ?? 10000)) * 100)}%`}
            />
            <div className="min-w-0">
              <div className="engine-kicker flex items-center gap-1 text-ok">
                <Footprints className="size-3" />
                Daily steps tracker
              </div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {(vitals.steps ?? 0).toLocaleString("en-US")}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  / {(vitals.stepGoal ?? 10000).toLocaleString("en-US")}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                {vitals.activeMinutes ?? 0} active min · ~{Math.round((vitals.steps ?? 0) * 0.04)} kcal
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                addSteps(500, todayKey);
                toast.success("+500 steps added.");
              }}
              aria-label="Add 500 steps"
              className="inline-flex min-h-[34px] items-center rounded-sm border border-border bg-background px-2.5 font-mono text-[0.6875rem] text-ok hover:border-ok/60"
            >
              +500
            </button>
            <button
              type="button"
              onClick={() => {
                addSteps(1000, todayKey);
                toast.success("+1,000 steps added.");
              }}
              aria-label="Add 1000 steps"
              className="inline-flex min-h-[34px] items-center rounded-sm border border-border bg-background px-2.5 font-mono text-[0.6875rem] text-muted-foreground hover:border-ok/60 hover:text-ok"
            >
              +1K
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !pedometerOn;
                setPedometerOn(next);
                toast.success(next ? "Motion pedometer sensor active." : "Motion pedometer paused.");
              }}
              aria-pressed={pedometerOn}
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1 rounded-sm border px-2.5 font-mono text-[0.6875rem] transition-colors",
                pedometerOn
                  ? "border-ok bg-ok/15 text-ok"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              <Activity className="size-3" />
              {pedometerOn ? "Live" : "Sensor"}
            </button>
          </div>
        </div>
      </div>

      {/* 4-column precision ring KPI row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="engine-card flex items-center gap-3.5 p-4">
          <RadialRing
            value={ready}
            max={100}
            size={60}
            strokeWidth={5}
            color={ready >= 70 ? "#4fd18b" : ready >= 50 ? "#F7B32B" : "#e36d6d"}
            label={String(ready)}
            sublabel="/100"
          />
          <div className="min-w-0">
            <div className="engine-kicker">Readiness</div>
            <div className="mt-1 text-sm font-semibold">
              {ready >= 75 ? "Primed to push" : ready >= 55 ? "Steady load" : "Go light today"}
            </div>
            <div className="mt-0.5 font-mono text-xs text-muted-foreground">
              {vitals.sleepHours ? `${vitals.sleepHours}h sleep` : "Log sleep below"}
            </div>
          </div>
        </div>

        <div className="engine-card flex items-center gap-3.5 p-4">
          <RadialRing
            value={logged.calories}
            max={calTarget}
            size={60}
            strokeWidth={5}
            color="#F7B32B"
            label={`${Math.round((logged.calories / Math.max(1, calTarget)) * 100)}%`}
          />
          <div className="min-w-0">
            <div className="engine-kicker">Fuel today</div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
              {logged.calories} <span className="text-xs font-normal text-muted-foreground">/ {calTarget} kcal</span>
            </div>
            <div className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
              {logged.proteinG}g / {protTarget}g protein
            </div>
          </div>
        </div>

        <div className="engine-card flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <RadialRing
              value={vitals.waterMl}
              max={vitals.waterGoalMl}
              size={60}
              strokeWidth={5}
              color="#5b9bd5"
              label={`${(vitals.waterMl / 1000).toFixed(1)}L`}
            />
            <div className="min-w-0">
              <div className="engine-kicker">Hydration</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
                {vitals.waterMl} <span className="text-xs font-normal text-muted-foreground">ml</span>
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">Goal {vitals.waterGoalMl / 1000}L</div>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                addWater(250, todayKey);
                toast.success("+250 ml water logged.");
              }}
              aria-label="Add 250 ml water"
              className="inline-flex min-h-[32px] items-center justify-center rounded-sm border border-border bg-background px-2 font-mono text-[0.6875rem] text-info hover:border-info/60"
            >
              <Plus className="mr-0.5 size-3" />
              250
            </button>
            <button
              type="button"
              onClick={() => {
                addWater(500, todayKey);
                toast.success("+500 ml water logged.");
              }}
              aria-label="Add 500 ml water"
              className="inline-flex min-h-[32px] items-center justify-center rounded-sm border border-border bg-background px-2 font-mono text-[0.6875rem] text-muted-foreground hover:border-info/60 hover:text-info"
            >
              +500
            </button>
          </div>
        </div>

        <div className="engine-card flex items-center gap-3.5 p-4">
          <RadialRing
            value={weekWorkouts}
            max={4}
            size={60}
            strokeWidth={5}
            color="#4fd18b"
            label={`${weekWorkouts}/4`}
          />
          <div className="min-w-0">
            <div className="engine-kicker">Weekly output</div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
              {weekWorkouts} strength · {weekKm} km
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {latestWeight ? `${latestWeight.weightKg} kg current` : `${streak}d streak`}
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Today's training"
          action={
            <div className="flex items-center gap-3">
              <AreaLink to="/train" tab="timer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                <Timer className="size-3.5" />
                Timer
              </AreaLink>
              <AreaLink to="/train" className="text-xs font-medium text-primary hover:underline">
                Train →
              </AreaLink>
            </div>
          }
        >
          <ExerciseAvatarDemo
            exerciseId={sched.strengthDue ? sched.activePlan?.blocks[0]?.exerciseId : undefined}
            archetype={
              sched.restSuggested
                ? "rest"
                : sched.strengthDue
                  ? undefined
                  : sched.runDue
                    ? "run"
                    : "squat"
            }
            spec={state.profile.avatar}
            stage={state.avatar.stage}
            size="sm"
            className="mb-3.5 w-full"
          />
          {sched.restSuggested ? (
            <div>
              <p className="text-sm font-medium text-warn">Rest day suggested</p>
              <p className="mt-1 text-sm text-muted-foreground">{sched.restReason}</p>
              <p className="mt-3 text-xs text-muted-foreground">A walk or mobility counts. The plan will be here tomorrow.</p>
            </div>
          ) : sched.strengthDue ? (
            <div>
              <div className="engine-kicker text-primary">Strength · {sched.activePlan?.minutes} min</div>
              <h3 className="mt-1 text-base font-semibold">{sched.activePlan?.title}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {sched.activePlan?.blocks.length} exercises · {sched.activePlan?.focus}
                {sched.activePlan?.adaptedNote ? ` · adapted for ${state.occupation.workType} work` : ""}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <AreaLink to="/train" tab="today">
                  <Button size="sm">Start set-by-set session</Button>
                </AreaLink>
                <AreaLink to="/train" tab="timer">
                  <Button size="sm" variant="outline">Interval timer</Button>
                </AreaLink>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-sm text-muted-foreground">
                No strength session scheduled today. {sched.activePlan ? "Your plan runs Mon / Wed / Fri — or launch an open session anytime." : "Generate a plan to get scheduled sessions."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <AreaLink to="/train" tab="today">
                  <Button size="sm" variant="outline">Open strength logger</Button>
                </AreaLink>
                <AreaLink to="/train" tab="timer">
                  <Button size="sm" variant="outline">Tabata / HIIT timer</Button>
                </AreaLink>
              </div>
            </div>
          )}
          {sched.runDue ? (
            <div className="mt-4 border-t border-border pt-4">
              <div className="engine-kicker text-primary">Run · {sched.runDue.day}</div>
              <h3 className="mt-1 text-base font-semibold">{sched.runDue.title}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{sched.runDue.detail}</p>
              <AreaLink to="/run" tab="gps">
                <Button className="mt-3" size="sm" variant="outline">Track with GPS</Button>
              </AreaLink>
            </div>
          ) : null}
        </Panel>

        <Panel
          title="Fuel & recovery check-in"
          action={<AreaLink to="/fuel" className="text-xs font-medium text-primary hover:underline">Fuel →</AreaLink>}
        >
          <div className="space-y-4">
            {/* Macro quick bars */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Protein", val: logged.proteinG, max: protTarget, color: "bg-primary" },
                { label: "Carbs", val: logged.carbsG, max: macros.carbsG, color: "bg-info" },
                { label: "Fat", val: logged.fatG, max: macros.fatG, color: "bg-ok" },
              ].map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex items-baseline justify-between font-mono text-[0.6875rem]">
                    <span className="text-muted-foreground">{m.label}</span>
                    <span className="tabular-nums text-foreground">{m.val}g</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#222a31]">
                    <div
                      className={cn("h-full rounded-full", m.color)}
                      style={{ width: `${Math.min(100, Math.round((m.val / Math.max(1, m.max)) * 100))}%` }}
                    />
                  </div>
                  <div className="font-mono text-[0.625rem] tabular-nums text-muted-foreground">of {m.max}g</div>
                </div>
              ))}
            </div>

            {/* Sleep check-in */}
            <div className="border-t border-border pt-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Moon className="size-3.5 text-primary" />
                  Last night's sleep
                </span>
                <span className="font-mono text-muted-foreground">
                  {vitals.sleepHours ? `${vitals.sleepHours}h logged` : "Tap to tune readiness"}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {SLEEP_OPTIONS.map((hrs) => {
                  const active = vitals.sleepHours === hrs;
                  return (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => {
                        setSleepHours(hrs, todayKey);
                        toast.success(`Sleep set to ${hrs}h — readiness updated.`);
                      }}
                      className={cn(
                        "min-h-[38px] rounded-sm border font-mono text-xs tabular-nums transition-colors",
                        active
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                      )}
                    >
                      {hrs}h
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Droplets className="size-3.5 text-info" />
                <span>{logged.count} food entries today · TDEE {macros.tdee} kcal</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <AreaLink to="/fuel" tab="groceries">
                  <Button size="sm" variant="outline">
                    <Camera className="mr-1.5 size-3.5 text-primary" />
                    Food camera
                  </Button>
                </AreaLink>
                <AreaLink to="/fuel" tab="today">
                  <Button size="sm" variant="outline">Log food</Button>
                </AreaLink>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* Goal & body weight summary */}
      <Panel
        title="Goal & body trend"
        action={<AreaLink to="/progress" tab="body" className="text-xs font-medium text-primary hover:underline">Body diary →</AreaLink>}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
              <Flame className="size-4" />
            </span>
            <div>
              <div className="text-sm font-semibold">{GOAL_LABELS[state.profile.goal]}</div>
              <div className="text-xs text-muted-foreground">{state.profile.goalDetail}</div>
            </div>
          </div>
          {latestWeight ? (
            <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
              <div>
                <div className="text-muted-foreground">Current</div>
                <div className="text-sm font-semibold text-foreground">{latestWeight.weightKg} kg</div>
              </div>
              <div>
                <div className="text-muted-foreground">5d trend</div>
                <div className="text-sm font-semibold text-foreground">{latestWeight.movingAvgKg} kg</div>
              </div>
              {weightDelta !== null ? (
                <div>
                  <div className="text-muted-foreground">Change</div>
                  <div className={cn("text-sm font-semibold", weightDelta <= 0 ? "text-ok" : "text-warn")}>
                    {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}
