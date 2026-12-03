import {
  Activity,
  AlertTriangle,
  Bike,
  Calculator,
  Footprints,
  Gauge,
  HeartPulse,
  Moon,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Field, Kpi, Panel, Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import {
  analyzeMuscleBalance,
  analyzeSleepTrainingRelationship,
  analyzeVelocityMetrics,
  buildPacingStrategy,
  computeBiometricBaselines,
  computeDailyReadiness,
  computeMultiFormula1RM,
  computeMuscleRecoveryMap,
  computeTrainingLoadSummary,
  detectTrainingPlateaus,
  estimateVo2Max,
  evaluateProgressiveOverload,
  forecastRaceTimes,
  generateAdaptiveCyclingPlan,
  generateAdaptiveRunningPlan,
  SPORTS_SCIENCE_METRICS_CATALOG,
  type BiometricReading,
} from "@/lib/sports-science-lab";
import { useForge } from "@/lib/store";
import type { MuscleGroup } from "@/lib/types";
import { cn } from "@/lib/utils";

const SORE_MUSCLE_OPTIONS: readonly MuscleGroup[] = [
  "legs",
  "glutes",
  "back",
  "chest",
  "shoulders",
  "core",
  "arms",
];

export function SportsScienceRecoveryPanel() {
  const state = useForge();
  const addWellnessCheckIn = useForge((s) => s.addWellnessCheckIn);
  const addBiometricReading = useForge((s) => s.addBiometricReading);

  const todayKey = state.todayStamp || new Date().toISOString().slice(0, 10);
  const refDate = useMemo(() => new Date(`${todayKey}T12:00:00Z`), [todayKey]);

  // Wellness Check-In Form State
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [fatigue, setFatigue] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [soreness, setSoreness] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [stress, setStress] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [motivation, setMotivation] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [soreMuscles, setSoreMuscles] = useState<MuscleGroup[]>([]);
  const [checkInNote, setCheckInNote] = useState("");

  // Biometric Reading Form State
  const [bioSource, setBioSource] = useState<BiometricReading["source"]>("manual_entry");
  const [rhrInput, setRhrInput] = useState("58");
  const [hrvInput, setHrvInput] = useState("64");
  const [sleepInput, setSleepInput] = useState("7.5");

  // 1RM Interactive Calculator State
  const [calcWeightKg, setCalcWeightKg] = useState(60);
  const [calcReps, setCalcReps] = useState(8);

  // VBT Interactive Mode State
  const [vbtSource, setVbtSource] = useState<
    "uncalibrated_relative" | "calibrated_barbell_camera" | "external_vbt_sensor"
  >("uncalibrated_relative");

  // Endurance Lab Controls
  const [runGoal, setRunGoal] = useState<"walk_run" | "5k" | "10k" | "half_marathon" | "marathon">("5k");
  const [paceStrategy, setPaceStrategy] = useState<"constant" | "negative_split" | "interval">("negative_split");
  const [paceTargetMin, setPaceTargetMin] = useState(26);

  const biometrics = state.biometricReadings ?? [];
  const checkIns = state.wellnessCheckIns ?? [];

  const readiness = useMemo(
    () =>
      computeDailyReadiness({
        workoutSessions: state.workoutSessions,
        runSessions: state.runSessions,
        biometrics,
        checkIns,
        vitalsByDate: state.vitalsByDate,
        todayDateKey: todayKey,
        referenceDate: refDate,
      }),
    [state.workoutSessions, state.runSessions, biometrics, checkIns, state.vitalsByDate, todayKey, refDate],
  );

  const baselines = useMemo(
    () => computeBiometricBaselines(biometrics, checkIns, state.vitalsByDate),
    [biometrics, checkIns, state.vitalsByDate],
  );

  const load = useMemo(
    () => computeTrainingLoadSummary(state.workoutSessions, state.runSessions, refDate),
    [state.workoutSessions, state.runSessions, refDate],
  );

  const sleepRel = useMemo(
    () => analyzeSleepTrainingRelationship(state.workoutSessions, biometrics, state.vitalsByDate),
    [state.workoutSessions, biometrics, state.vitalsByDate],
  );

  const muscleMap = useMemo(
    () => computeMuscleRecoveryMap(state.workoutSessions, checkIns[0], refDate),
    [state.workoutSessions, checkIns, refDate],
  );

  const muscleBalance = useMemo(
    () => analyzeMuscleBalance(state.workoutSessions, refDate),
    [state.workoutSessions, refDate],
  );

  const est1rm = useMemo(
    () => computeMultiFormula1RM(calcWeightKg, calcReps, state.profile.weightKg),
    [calcWeightKg, calcReps, state.profile.weightKg],
  );

  const topExerciseIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of state.workoutSessions) {
      for (const log of s.setLogs ?? []) ids.add(log.exerciseId);
    }
    return [...ids].slice(0, 4);
  }, [state.workoutSessions]);

  const overloadProposals = useMemo(
    () => topExerciseIds.map((id) => evaluateProgressiveOverload(id, state.workoutSessions)),
    [topExerciseIds, state.workoutSessions],
  );

  const plateaus = useMemo(() => detectTrainingPlateaus(state.workoutSessions), [state.workoutSessions]);

  const vbtSample = useMemo(
    () =>
      analyzeVelocityMetrics({
        source: vbtSource,
        repMeanVelocitiesMs: [0.76, 0.72, 0.68, 0.61, 0.55],
      }),
    [vbtSource],
  );

  const raceForecast = useMemo(() => forecastRaceTimes(state.runSessions), [state.runSessions]);
  const vo2 = useMemo(() => estimateVo2Max(state.runSessions, biometrics), [state.runSessions, biometrics]);
  const runPlan = useMemo(
    () =>
      generateAdaptiveRunningPlan({
        goal: runGoal,
        recentWeeklyKm: Math.max(8, load.weeklyEnduranceKm || 12),
        daysPerWeek: 3,
      }),
    [runGoal, load.weeklyEnduranceKm],
  );
  const cyclingPlan = useMemo(
    () => generateAdaptiveCyclingPlan({ runSessions: state.runSessions, daysPerWeek: 3, goal: "endurance" }),
    [state.runSessions],
  );
  const pacing = useMemo(
    () =>
      buildPacingStrategy({
        distanceKm: runGoal === "10k" ? 10 : runGoal === "half_marathon" ? 21 : 5,
        targetMinutes: paceTargetMin,
        strategy: paceStrategy,
      }),
    [runGoal, paceTargetMin, paceStrategy],
  );

  const toggleSoreMuscle = (m: MuscleGroup) => {
    setSoreMuscles((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const handleSaveCheckIn = () => {
    addWellnessCheckIn({
      date: todayKey,
      energy,
      fatigue,
      soreness,
      stress,
      motivation,
      sleepQuality,
      soreMuscles,
      notes: checkInNote.trim() || undefined,
    });
    setCheckInNote("");
    toast.success("Daily wellness check-in saved — readiness & muscle recovery updated.");
  };

  const handleSaveBiometric = () => {
    const rhr = rhrInput ? Number(rhrInput) : undefined;
    const hrv = hrvInput ? Number(hrvInput) : undefined;
    const sleep = sleepInput ? Number(sleepInput) : undefined;
    if (!rhr && !hrv && !sleep) {
      toast.error("Enter at least one biometric value (RHR, RMSSD HRV, or sleep hours).");
      return;
    }
    addBiometricReading({
      date: todayKey,
      source: bioSource,
      restingHrBpm: rhr,
      hrvMs: hrv,
      hrvMethod: hrv ? "rmssd" : undefined,
      hrvDurationSec: hrv ? 300 : undefined,
      sleepHours: sleep,
    });
    toast.success("Biometric reading recorded with source provenance.");
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Summary Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Daily Readiness"
          value={readiness.score !== null ? `${readiness.score}/100` : "Insufficient Data"}
          hint={readiness.score !== null ? readiness.status.toUpperCase() : "Never fabricated"}
        />
        <Kpi
          label="7d Internal Load (sRPE)"
          value={`${load.acute7dSrpeLoad} AU`}
          hint={load.workloadRatio !== null ? `Ratio ${load.workloadRatio} vs 28d` : "Building 28d baseline"}
        />
        <Kpi
          label="7d External Tonnage"
          value={`${load.weeklyExternalTonnageKg.toLocaleString("en-US")} kg`}
          hint={`${load.sessionsLast7d} session(s) · ${load.weeklyEnduranceKm} km`}
        />
        <Kpi
          label="Est. VO2 Max"
          value={vo2.estimatedVo2Max !== null ? `${vo2.estimatedVo2Max}` : "Not Measured"}
          hint={vo2.estimatedVo2Max !== null ? "mL/kg/min (field est.)" : "Needs >=3km run / wearable"}
        />
      </div>

      {/* SECTION 1: TRANSPARENT DAILY READINESS & WELLNESS CHECK-IN */}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Panel
          title="Transparent Daily Readiness Intelligence"
          subtitle="Computed strictly from available recorded signals — missing sensors are always disclosed."
          action={
            <StatusBadge
              status={readiness.status.replace(/_/g, " ")}
              tone={
                readiness.status === "ready"
                  ? "ok"
                  : readiness.status === "moderate"
                    ? "gold"
                    : readiness.status === "conservative"
                      ? "warn"
                      : "muted"
              }
            />
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-background/60 p-3 text-xs">
              <div className="engine-kicker text-ok">Available Inputs ({readiness.availableInputs.length})</div>
              {readiness.provenanceBreakdown.length > 0 ? (
                <ul className="mt-2 space-y-1.5">
                  {readiness.provenanceBreakdown.map((item, idx) => (
                    <li key={idx} className="flex flex-col">
                      <span className="font-medium text-foreground">
                        {item.signal}: <span className="font-mono text-primary">{item.value}</span>
                      </span>
                      <span className="text-[0.6875rem] text-muted-foreground">Source: {item.source}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-muted-foreground">No signals logged yet.</p>
              )}
            </div>

            <div className="rounded-md border border-border bg-background/60 p-3 text-xs">
              <div className="engine-kicker text-warn">Missing / Unrecorded Inputs ({readiness.missingInputs.length})</div>
              {readiness.missingInputs.length > 0 ? (
                <ul className="mt-2 space-y-1 text-muted-foreground">
                  {readiness.missingInputs.map((m, idx) => (
                    <li key={idx}>• {m}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-ok">All core recovery signals present.</p>
              )}
            </div>
          </div>

          <div className="mt-3 space-y-1 text-xs">
            {readiness.observations.map((o, i) => (
              <p key={i} className="text-foreground/90">
                • {o}
              </p>
            ))}
            {readiness.suggestedConsiderations.map((c, i) => (
              <p key={i} className="text-muted-foreground">
                → {c}
              </p>
            ))}
          </div>

          <p className="mt-3 border-t border-border pt-2 text-[0.6875rem] text-muted-foreground">
            <ShieldCheck className="mr-1 inline size-3.5 text-primary" />
            {readiness.disclaimer}
          </p>
        </Panel>

        <Panel
          title="Voluntary Daily Wellness Check-In"
          subtitle="20-second subjective calibration — completely optional, never assumes soreness if skipped."
        >
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {(
              [
                ["Energy (5=high)", energy, setEnergy],
                ["Fatigue (5=high)", fatigue, setFatigue],
                ["Soreness (5=high)", soreness, setSoreness],
                ["Stress (5=high)", stress, setStress],
                ["Motivation", motivation, setMotivation],
                ["Sleep Quality", sleepQuality, setSleepQuality],
              ] as const
            ).map(([label, val, setter]) => (
              <Field key={label} label={label}>
                <Select
                  value={String(val)}
                  onChange={(e) => setter(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </Select>
              </Field>
            ))}
          </div>

          <div className="mt-3">
            <div className="engine-kicker mb-1.5">Currently Sore Muscles (optional)</div>
            <div className="flex flex-wrap gap-1.5">
              {SORE_MUSCLE_OPTIONS.map((m) => {
                const active = soreMuscles.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleSoreMuscle(m)}
                    className={cn(
                      "rounded-sm border px-2 py-1 text-xs capitalize transition-colors",
                      active
                        ? "border-warn bg-warn/15 text-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              aria-label="Optional wellness note"
              className="engine-select !h-9 flex-1 !w-auto text-xs"
              placeholder="Optional note (e.g. tight calves after hills)…"
              value={checkInNote}
              onChange={(e) => setCheckInNote(e.target.value)}
            />
            <Button type="button" size="sm" onClick={handleSaveCheckIn}>
              <Plus className="mr-1 size-3.5" />
              Save Check-In
            </Button>
          </div>
        </Panel>
      </div>

      {/* SECTION 2: BIOMETRIC BASELINES, SLEEP RELATIONSHIP & TRAINING LOAD */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Biometric Baselines (RMSSD-Only HRV) & Sleep"
          subtitle="Requires >=3 compatible readings to establish a personal baseline. Never mixes RMSSD and SDNN."
        >
          <div className="grid gap-2.5 sm:grid-cols-2">
            {baselines.map((b) => (
              <div key={b.metric} className="rounded-md border border-border bg-background/60 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{b.label}</span>
                  <StatusBadge
                    status={b.status === "established" ? "Baseline Ready" : `${b.sampleCount}/${b.minimumRequired}`}
                    tone={b.status === "established" ? "ok" : "muted"}
                  />
                </div>
                <div className="mt-1.5 font-mono text-base font-semibold tabular-nums text-primary">
                  {b.latestValue !== null ? `${b.latestValue} ${b.unit}` : "Not recorded"}
                  {b.baselineValue !== null ? (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      (base {b.baselineValue} {b.unit})
                    </span>
                  ) : null}
                </div>
                <div className="mt-1 text-[0.6875rem] text-muted-foreground">{b.provenanceNote}</div>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-md border border-border bg-background/40 p-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <Moon className="size-3.5 text-info" />
              Sleep & Training Observational Comparison
            </div>
            <p className="mt-1 text-muted-foreground">{sleepRel.observation}</p>
            <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">{sleepRel.disclaimer}</p>
          </div>

          {/* Quick Biometric Logger */}
          <div className="mt-3 border-t border-border pt-3">
            <div className="engine-kicker mb-2">Log Biometric Reading</div>
            <div className="grid gap-2 sm:grid-cols-4">
              <Field label="Source">
                <Select
                  value={bioSource}
                  onChange={(e) => setBioSource(e.target.value as BiometricReading["source"])}
                >
                  <option value="manual_entry">Manual</option>
                  <option value="health_connect">Health Connect</option>
                  <option value="wear_os">Wear OS</option>
                  <option value="ble_strap">BLE Strap</option>
                </Select>
              </Field>
              <Field label="RHR (bpm)">
                <input
                  type="number"
                  className="engine-select font-mono"
                  value={rhrInput}
                  onChange={(e) => setRhrInput(e.target.value)}
                />
              </Field>
              <Field label="HRV RMSSD (ms)">
                <input
                  type="number"
                  className="engine-select font-mono"
                  value={hrvInput}
                  onChange={(e) => setHrvInput(e.target.value)}
                />
              </Field>
              <Field label="Sleep (hrs)">
                <input
                  type="number"
                  step={0.5}
                  className="engine-select font-mono"
                  value={sleepInput}
                  onChange={(e) => setSleepInput(e.target.value)}
                />
              </Field>
            </div>
            <Button type="button" size="sm" variant="outline" className="mt-2.5" onClick={handleSaveBiometric}>
              <HeartPulse className="mr-1.5 size-3.5 text-primary" />
              Record Biometric Reading
            </Button>
          </div>
        </Panel>

        <Panel
          title="Training Load, Intensity Zones & Muscle Balance"
          subtitle="Internal sRPE workload is kept strictly separate from external lifted tonnage."
        >
          <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
            <div className="rounded-sm border border-border bg-background/60 p-2.5">
              <div className="text-[0.625rem] uppercase text-muted-foreground">Acute 7d</div>
              <div className="mt-1 text-base font-semibold text-foreground">{load.acute7dSrpeLoad} AU</div>
            </div>
            <div className="rounded-sm border border-border bg-background/60 p-2.5">
              <div className="text-[0.625rem] uppercase text-muted-foreground">Chronic 28d/wk</div>
              <div className="mt-1 text-base font-semibold text-foreground">{load.chronic28dWeeklyAvgSrpeLoad} AU</div>
            </div>
            <div className="rounded-sm border border-border bg-background/60 p-2.5">
              <div className="text-[0.625rem] uppercase text-muted-foreground">Trend</div>
              <div className="mt-1 text-xs font-semibold capitalize text-primary">
                {load.trendStatus.replace(/_/g, " ")}
              </div>
            </div>
          </div>

          {/* 3-Zone Intensity Bar */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">28-Day Intensity Distribution</span>
              <span className="font-mono text-[0.6875rem] text-muted-foreground">
                Low {load.intensityDistribution.lowPct}% · Mod {load.intensityDistribution.moderatePct}% · High{" "}
                {load.intensityDistribution.highPct}%
              </span>
            </div>
            <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-sm bg-secondary">
              <div className="bg-ok" style={{ width: `${load.intensityDistribution.lowPct}%` }} />
              <div className="bg-primary" style={{ width: `${load.intensityDistribution.moderatePct}%` }} />
              <div className="bg-destructive" style={{ width: `${load.intensityDistribution.highPct}%` }} />
            </div>
            <p className="mt-2 text-[0.6875rem] text-muted-foreground">
              <AlertTriangle className="mr-1 inline size-3 text-warn" />
              {load.disclaimer}
            </p>
          </div>

          {/* 14-Day Muscle Balance Observations */}
          <div className="mt-4 border-t border-border pt-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-foreground">14-Day Movement Balance</span>
              <span className="font-mono text-[0.6875rem] text-muted-foreground">
                Upper {muscleBalance.upperBodySets14d} vs Lower {muscleBalance.lowerBodySets14d} · Push{" "}
                {muscleBalance.pushSets14d} vs Pull {muscleBalance.pullSets14d}
              </span>
            </div>
            <ul className="mt-1.5 space-y-1 text-muted-foreground">
              {muscleBalance.observations.map((obs, idx) => (
                <li key={idx}>• {obs}</li>
              ))}
            </ul>
            <p className="mt-1 text-[0.6875rem] text-muted-foreground">{muscleBalance.disclaimer}</p>
          </div>
        </Panel>
      </div>

      {/* SECTION 3: HONEST CATEGORICAL MUSCLE RECOVERY MAP (NO FAKE %) */}
      <Panel
        title="Estimated Muscle Workload & Recovery Map"
        subtitle="Uses honest categorical states based on logged sets, recency, and user-reported soreness — never fabricated recovery percentages."
      >
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {muscleMap.map((m) => (
            <div key={m.muscle} className="rounded-md border border-border bg-background/60 p-3 text-xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-semibold capitalize text-foreground">{m.muscle}</span>
                <StatusBadge
                  status={m.categoryLabel}
                  tone={
                    m.category === "recently_trained"
                      ? "warn"
                      : m.category === "recovery_in_progress"
                        ? "gold"
                        : m.category === "lower_recent_workload"
                          ? "ok"
                          : "muted"
                  }
                />
              </div>
              <div className="mt-1.5 font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
                7d: {m.setsLast7Days} sets · 14d: {m.setsLast14Days} sets
                {m.hoursSinceLastTrained !== null ? ` · ${m.hoursSinceLastTrained}h ago` : ""}
              </div>
              <p className="mt-1 text-[0.6875rem] text-muted-foreground">{m.guidance}</p>
            </div>
          ))}
        </div>
      </Panel>

      {/* SECTION 4: STRENGTH SCIENCE LAB (1RM, PROGRESSIVE OVERLOAD, PLATEAUS, VBT) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Strength Science · Multi-Formula 1RM & VBT Lab"
          subtitle="Epley, Brzycki (<=10 reps), and Lombardi estimates plus calibrated vs uncalibrated velocity-based training."
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Load (kg)">
              <input
                type="number"
                min={1}
                className="engine-select font-mono"
                value={calcWeightKg}
                onChange={(e) => setCalcWeightKg(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
            <Field label="Completed Reps (1–15)">
              <input
                type="number"
                min={1}
                max={15}
                className="engine-select font-mono"
                value={calcReps}
                onChange={(e) => setCalcReps(Math.max(1, Math.min(15, Number(e.target.value) || 1)))}
              />
            </Field>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
            <div className="rounded-sm border border-border bg-background/60 p-2">
              <div className="text-[0.625rem] text-muted-foreground">Average Est.</div>
              <div className="font-semibold text-primary">{est1rm.averageEstKg} kg</div>
            </div>
            <div className="rounded-sm border border-border bg-background/60 p-2">
              <div className="text-[0.625rem] text-muted-foreground">Epley</div>
              <div className="font-semibold">{est1rm.epleyKg} kg</div>
            </div>
            <div className="rounded-sm border border-border bg-background/60 p-2">
              <div className="text-[0.625rem] text-muted-foreground">Brzycki</div>
              <div className="font-semibold">{est1rm.brzyckiKg !== null ? `${est1rm.brzyckiKg} kg` : "N/A (>10r)"}</div>
            </div>
            <div className="rounded-sm border border-border bg-background/60 p-2">
              <div className="text-[0.625rem] text-muted-foreground">Rel. Strength</div>
              <div className="font-semibold">
                {est1rm.relativeToBodyweight !== null ? `${est1rm.relativeToBodyweight}× BW` : "—"}
              </div>
            </div>
          </div>
          <p className="mt-2 text-[0.6875rem] text-muted-foreground">
            <Calculator className="mr-1 inline size-3 text-primary" />
            {est1rm.warning}
          </p>

          {/* Velocity-Based Training Honesty Panel */}
          <div className="mt-4 border-t border-border pt-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Gauge className="size-3.5 text-primary" />
                Velocity-Based Training (VBT) Guard
              </span>
              <Select
                className="!h-8 !w-auto text-xs"
                value={vbtSource}
                onChange={(e) =>
                  setVbtSource(
                    e.target.value as "uncalibrated_relative" | "calibrated_barbell_camera" | "external_vbt_sensor",
                  )
                }
              >
                <option value="uncalibrated_relative">Uncalibrated Phone Video</option>
                <option value="calibrated_barbell_camera">Calibrated Barbell Camera</option>
                <option value="external_vbt_sensor">External VBT Sensor</option>
              </Select>
            </div>
            <div className="mt-2 rounded-sm border border-border bg-background/60 p-2.5">
              <div className="font-mono text-[0.6875rem] text-foreground">
                Mean Vel: {vbtSample.meanConcentricVelocityMs !== null ? `${vbtSample.meanConcentricVelocityMs} m/s` : "Withheld (uncalibrated)"} ·
                Loss: {vbtSample.velocityLossPct}% · Exact Load Prescription:{" "}
                <span className={vbtSample.canPrescribeExactLoad ? "text-ok" : "text-warn"}>
                  {vbtSample.canPrescribeExactLoad ? "Allowed" : "Blocked"}
                </span>
              </div>
              <p className="mt-1 text-[0.6875rem] text-muted-foreground">{vbtSample.interpretation}</p>
            </div>
          </div>
        </Panel>

        <Panel
          title="Progressive Overload & Plateau Detection"
          subtitle="Requires >=2 sessions for progression proposals and >=4 sessions over 14+ days before flagging a possible plateau."
        >
          <div className="space-y-2 text-xs">
            {overloadProposals.length === 0 ? (
              <p className="text-muted-foreground">Log strength workouts with sets to receive progressive overload proposals.</p>
            ) : (
              overloadProposals.map((p) => (
                <div key={p.exerciseId} className="rounded-sm border border-border bg-background/60 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{p.exerciseName}</span>
                    <StatusBadge status={p.strategy.replace(/_/g, " ")} tone={p.strategy === "insufficient_history" ? "muted" : "gold"} />
                  </div>
                  <div className="mt-1 text-foreground/90">Next proposal: {p.proposedNextTarget}</div>
                  <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">{p.reason}</div>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 border-t border-border pt-3 text-xs">
            <div className="engine-kicker mb-1.5">Multi-Week Plateau Check ({plateaus.length} lifts analyzed)</div>
            {plateaus.slice(0, 3).map((pl) => (
              <div key={pl.exerciseId} className="flex items-center justify-between gap-2 py-1">
                <span className="text-foreground/90">
                  {pl.exerciseName} ({pl.observationCount} sessions / {pl.spanDays}d)
                </span>
                <StatusBadge
                  status={pl.status.replace(/_/g, " ")}
                  tone={pl.status === "possible_plateau" ? "warn" : pl.status === "progressing" ? "ok" : "muted"}
                />
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* SECTION 5: ENDURANCE SCIENCE LAB (RACE FORECAST, PACING, RUNNING & CYCLING) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Endurance Science · Race Forecaster & Pacing"
          subtitle={
            raceForecast.referenceRunSummary
              ? `Riegel ranges from ${raceForecast.referenceRunSummary}`
              : "No >=3 km steady run logged yet — estimates withheld honestly."
          }
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {raceForecast.forecasts.map((f) => (
              <div key={f.distanceLabel} className="rounded-sm border border-border bg-background/60 p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">{f.distanceLabel}</span>
                  <StatusBadge
                    status={f.confidence.replace(/_/g, " ")}
                    tone={f.confidence === "moderate" ? "ok" : f.confidence === "low" ? "warn" : "muted"}
                  />
                </div>
                <div className="mt-1 font-mono text-sm font-semibold text-primary">
                  {f.estimatedMinSecLow ? `${f.estimatedMinSecLow} – ${f.estimatedMinSecHigh}` : "Withheld"}
                </div>
                <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">{f.limitationNote}</div>
              </div>
            ))}
          </div>

          <div className="mt-3 border-t border-border pt-3 text-xs">
            <div className="grid gap-2 sm:grid-cols-3">
              <Field label="Goal Distance">
                <Select
                  value={runGoal}
                  onChange={(e) =>
                    setRunGoal(e.target.value as "walk_run" | "5k" | "10k" | "half_marathon" | "marathon")
                  }
                >
                  <option value="walk_run">Walk-Run</option>
                  <option value="5k">5K</option>
                  <option value="10k">10K</option>
                  <option value="half_marathon">Half Marathon</option>
                  <option value="marathon">Marathon</option>
                </Select>
              </Field>
              <Field label="Pacing Strategy">
                <Select
                  value={paceStrategy}
                  onChange={(e) => setPaceStrategy(e.target.value as "constant" | "negative_split" | "interval")}
                >
                  <option value="negative_split">Negative Split</option>
                  <option value="constant">Even Effort</option>
                  <option value="interval">Interval Surge</option>
                </Select>
              </Field>
              <Field label="Target Time (min)">
                <input
                  type="number"
                  min={10}
                  max={360}
                  className="engine-select font-mono"
                  value={paceTargetMin}
                  onChange={(e) => setPaceTargetMin(Math.max(10, Number(e.target.value) || 25))}
                />
              </Field>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[0.6875rem]">
              <span className="rounded-sm bg-primary/15 px-2 py-0.5 text-primary">Avg {pacing.avgPaceLabel}</span>
              {pacing.splits.slice(0, 5).map((sp) => (
                <span key={sp.km} className="rounded-sm border border-border bg-background px-2 py-0.5 text-muted-foreground">
                  KM {sp.km}: {sp.targetPaceLabel}
                </span>
              ))}
            </div>
          </div>
        </Panel>

        <Panel
          title="Adaptive Running (<=10% Ramp) & Cycling Lab"
          subtitle="Running respects <=10% weekly progression + deload weeks; cycling never fabricates watts without a power meter."
        >
          <div className="space-y-3 text-xs">
            <div className="rounded-md border border-border bg-background/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Footprints className="size-3.5 text-primary" />
                  {runPlan.title}
                </span>
                <StatusBadge status={`Max ramp ${runPlan.maxWeeklyIncreasePct}%`} tone="ok" />
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1.5 font-mono text-[0.6875rem]">
                {runPlan.weeks.slice(0, 4).map((w) => (
                  <div key={w.week} className="rounded-sm border border-border bg-card p-1.5 text-center">
                    <div className="text-muted-foreground">
                      W{w.week}
                      {w.isDeload ? " (Deload)" : ""}
                    </div>
                    <div className="font-semibold text-foreground">{w.plannedKm} km</div>
                  </div>
                ))}
              </div>
              <p className="mt-1.5 text-[0.6875rem] text-muted-foreground">{runPlan.safeguardNote}</p>
            </div>

            <div className="rounded-md border border-border bg-background/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Bike className="size-3.5 text-primary" />
                  Adaptive Cycling ({cyclingPlan.mode === "power_based" ? `Est. FTP ${cyclingPlan.estimatedFtpWatts} W` : "Cadence & RPE Mode"})
                </span>
                <StatusBadge
                  status={cyclingPlan.estimatedFtpWatts !== null ? "Power Meter" : "No Power Meter"}
                  tone={cyclingPlan.estimatedFtpWatts !== null ? "ok" : "muted"}
                />
              </div>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {cyclingPlan.sessions.map((s, idx) => (
                  <li key={idx}>
                    <span className="font-medium text-foreground">{s.day}:</span> {s.title} — {s.prescription}
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[0.6875rem] text-muted-foreground">{cyclingPlan.disclosure}</p>
            </div>
          </div>
        </Panel>
      </div>

      {/* SECTION 6: REGISTERED SPORTS SCIENCE METRIC CATALOG */}
      <Panel
        title={`Sports Science Metric Provenance Catalog (${SPORTS_SCIENCE_METRICS_CATALOG.length} formulas)`}
        subtitle="Every analytical index in StrideForge exposes its formula, inputs, algorithm version, and limitations."
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                <th className="py-2 pr-3 font-normal">Metric</th>
                <th className="py-2 pr-3 font-normal">Formula / Method</th>
                <th className="py-2 pr-3 font-normal">Class</th>
                <th className="py-2 font-normal">Known Limitations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {SPORTS_SCIENCE_METRICS_CATALOG.map((m) => (
                <tr key={m.metricId}>
                  <td className="py-2 pr-3 font-medium text-foreground">
                    <div className="flex items-center gap-1.5">
                      <Activity className="size-3 text-primary" />
                      {m.name}
                    </div>
                    <div className="font-mono text-[0.625rem] text-muted-foreground">
                      {m.metricId} · v{m.algorithmVersion} ({m.unit})
                    </div>
                  </td>
                  <td className="py-2 pr-3 text-muted-foreground">{m.calculationMethod}</td>
                  <td className="py-2 pr-3">
                    <StatusBadge status={m.confidenceClass.replace(/_/g, " ")} tone="muted" />
                  </td>
                  <td className="py-2 text-muted-foreground">{m.knownLimitations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
