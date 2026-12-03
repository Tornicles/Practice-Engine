import { Camera, CheckCircle2, FlaskConical, Play, Ruler, ShieldAlert, Target, Trash2, UserCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Field, Kpi, Panel, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { Virtual3DViewport } from "@/components/virtual-3d-viewport";
import { exerciseKnowledgeById } from "@/lib/exercise-catalog";
import {
  createFitnessExperiment,
  forecastGoalCompletion,
  runFitnessScenarioSimulation,
} from "@/lib/intelligence-reports";
import { useForge } from "@/lib/store";
import { fmtDate, uid } from "@/lib/utils";
import {
  buildDigitalFitnessTwinSnapshot,
  createBodyMeasurementRecord,
  type BodyScanConsentState,
} from "@/lib/virtual-camera-ar-twin";

export function DigitalTwinPanel() {
  const state = useForge();
  const captureDigitalTwinSnapshot = useForge((s) => s.captureDigitalTwinSnapshot);
  const deleteDigitalTwinSnapshot = useForge((s) => s.deleteDigitalTwinSnapshot);
  const addBodyMeasurement = useForge((s) => s.addBodyMeasurement);
  const deleteBodyMeasurement = useForge((s) => s.deleteBodyMeasurement);
  const addFitnessExperiment = useForge((s) => s.addFitnessExperiment);
  const completeFitnessExperiment = useForge((s) => s.completeFitnessExperiment);

  const personalAvatar = state.personalAvatar;
  const vf = state.virtualFitness;
  const snapshots = state.digitalTwinSnapshots ?? [];
  const measurements = state.bodyMeasurements ?? [];
  const experiments = state.fitnessExperiments ?? [];

  // Scenario Simulation Controls
  const [simWeeks, setSimWeeks] = useState(8);
  const [simSessions, setSimSessions] = useState(4);
  const [simMinutes, setSimMinutes] = useState(35);
  const [simRunKm, setSimRunKm] = useState(14);
  const [simRampPct, setSimRampPct] = useState(8);

  // Personal Experiment Composer
  const [expObjective, setExpObjective] = useState("");
  const [expNotes, setExpNotes] = useState("");

  const goalForecasts = useMemo(
    () => (state.fitnessGoals ?? []).map((g) => forecastGoalCompletion(g, state)),
    [state.fitnessGoals, state.workoutSessions, state.runSessions, state.academyCompletedIds],
  );

  const simulation = useMemo(
    () =>
      runFitnessScenarioSimulation({
        label: `${simWeeks}-Week Schedule Projection`,
        horizonWeeks: simWeeks,
        sessionsPerWeek: simSessions,
        avgSessionMinutes: simMinutes,
        weeklyRunKmStart: simRunKm,
        weeklyRunRampPct: simRampPct,
      }),
    [simWeeks, simSessions, simMinutes, simRunKm, simRampPct],
  );

  const liveTwin = useMemo(
    () =>
      buildDigitalFitnessTwinSnapshot({
        id: "twin-live-preview",
        capturedAtIso: state.todayStamp,
        profile: state.profile,
        workoutSessions: state.workoutSessions,
        runSessions: state.runSessions,
        weightLog: state.weightLog ?? [],
        fitnessGoals: state.fitnessGoals ?? [],
        poseReports: state.poseAnalysisReports ?? [],
        exerciseMuscleLookup: (exId) => exerciseKnowledgeById.get(exId)?.muscles ?? ["full"],
      }),
    [
      state.fitnessGoals,
      state.poseAnalysisReports,
      state.profile,
      state.runSessions,
      state.todayStamp,
      state.weightLog,
      state.workoutSessions,
    ],
  );

  // Body measurement & optional camera body scan consent state
  const [measureMode, setMeasureMode] = useState<"manual_tape_measurement" | "camera_silhouette_estimate">(
    "manual_tape_measurement",
  );
  const [heightCm, setHeightCm] = useState(String(state.profile.heightCm || 178));
  const [waistCm, setWaistCm] = useState("84");
  const [chestCm, setChestCm] = useState("98");
  const [hipCm, setHipCm] = useState("96");
  const [consent, setConsent] = useState<BodyScanConsentState>({
    explicitOptIn: false,
    understandsNonMedicalEstimate: false,
    understandsPrivateLocalStorage: false,
    understandsDeleteAnytime: false,
  });

  const sortedMuscles = useMemo(
    () =>
      Object.entries(liveTwin.muscleTrainingCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [liveTwin.muscleTrainingCounts],
  );

  const handleSaveMeasurement = () => {
    const res = createBodyMeasurementRecord({
      id: uid("bm"),
      method: measureMode,
      heightCm: Number(heightCm),
      waistCm: waistCm ? Number(waistCm) : undefined,
      chestCm: chestCm ? Number(chestCm) : undefined,
      hipCm: hipCm ? Number(hipCm) : undefined,
      recordedAtIso: new Date().toISOString(),
      consent: measureMode === "camera_silhouette_estimate" ? consent : undefined,
    });
    if (!res.ok || !res.record) {
      toast.error(res.error ?? "Unable to save measurement.");
      return;
    }
    addBodyMeasurement(res.record);
    toast.success(
      measureMode === "camera_silhouette_estimate"
        ? "Saved private body scan estimate (raw frame discarded)."
        : "Saved manual tape measurement.",
    );
  };

  return (
    <div className="space-y-4">
      {/* Honesty Banner */}
      <div className="flex items-start gap-2.5 rounded-md border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
          <span className="font-medium text-foreground">Verified Training-Data Digital Twin: </span>
          {liveTwin.honestyDisclosure}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi label="Logged Workouts" value={liveTwin.workoutsCompletedCount} hint={`${liveTwin.totalWorkoutMinutes} min`} />
        <Kpi label="Strength Volume" value={`${liveTwin.totalStrengthVolumeKg.toLocaleString()} kg`} />
        <Kpi label="Logged Run Distance" value={`${liveTwin.totalRunDistanceKm} km`} hint={`${liveTwin.runsCompletedCount} runs`} />
        <Kpi
          label="Recorded Weight"
          value={liveTwin.latestWeightKg !== null ? `${liveTwin.latestWeightKg} kg` : "—"}
          hint={
            liveTwin.weightTrendDeltaKg !== null
              ? `${liveTwin.weightTrendDeltaKg > 0 ? "+" : ""}${liveTwin.weightTrendDeltaKg} kg trend`
              : "Log 2+ weigh-ins"
          }
        />
        <Kpi label="Body Fat / Recovery" value="Not Measured" hint="Never fabricated" />
      </div>

      {/* Twin Viewport + Muscle History */}
      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Panel
          title="Personal Digital Fitness Twin"
          subtitle={`${personalAvatar?.displayName ?? state.profile.name} · ${liveTwin.milestoneSummary}`}
          right={
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const snap = captureDigitalTwinSnapshot();
                toast.success(`Captured Digital Twin snapshot (${snap.milestoneSummary}).`);
              }}
            >
              <UserCheck className="mr-1.5 size-3.5" />
              Capture Snapshot
            </Button>
          }
        >
          <Virtual3DViewport
            avatarId={personalAvatar?.baseAvatarId ?? vf?.selectedTrainerAvatarId ?? "vav-03-hiit"}
            customAppearance={personalAvatar?.appearance}
            visualStyle={vf?.showMuscleHighlights ? "anatomical_muscle" : personalAvatar?.visualStyle ?? "stylized_3d"}
            exerciseId="squat"
            environmentId="env-minimalist-studio"
            graphicsProfile={vf?.graphicsProfile ?? "medium"}
            reducedMotion={state.settings.reducedMotion}
            showMuscleHighlights
            compact
          />
        </Panel>

        <Panel
          title="Muscle Training History"
          subtitle="Completed sets logged per muscle group from your actual workout sessions"
        >
          {sortedMuscles.length > 0 ? (
            <div className="space-y-2.5">
              {sortedMuscles.map(([muscle, sets]) => {
                const maxSets = Math.max(1, sortedMuscles[0][1]);
                const pct = Math.round((sets / maxSets) * 100);
                return (
                  <div key={muscle} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium capitalize text-foreground">{muscle}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">{sets} sets</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-sm bg-secondary">
                      <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Complete sets in Train → Today to build your genuine muscle training distribution.
            </p>
          )}

          {/* Snapshots History */}
          <div className="mt-5 border-t border-border pt-4">
            <div className="font-mono text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
              Saved Historical Snapshots ({snapshots.length})
            </div>
            <div className="mt-2 space-y-2">
              {snapshots.slice(0, 5).map((snap) => (
                <div
                  key={snap.id}
                  className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background/60 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-foreground">{snap.milestoneSummary}</div>
                    <div className="font-mono text-[0.625rem] text-muted-foreground">
                      {fmtDate(snap.capturedAtIso)} · Weight: {snap.latestWeightKg ?? "—"} kg · Pose checks:{" "}
                      {snap.poseReportsCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete snapshot"
                    onClick={() => deleteDigitalTwinSnapshot(snap.id)}
                    className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* Optional Body Scanning & Manual Measurements */}
      <Panel
        title="Optional Body Measurements & Consent-Gated Body Scan"
        subtitle="100% optional, private local-only storage. Choose manual tape entry or opt-in silhouette estimation with honest uncertainty bounds."
      >
        <div className="flex flex-wrap gap-2 pb-3">
          <Button
            type="button"
            size="sm"
            variant={measureMode === "manual_tape_measurement" ? "default" : "outline"}
            onClick={() => setMeasureMode("manual_tape_measurement")}
          >
            <Ruler className="mr-1.5 size-3.5" />
            Manual Tape Entry (±0.5 cm)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={measureMode === "camera_silhouette_estimate" ? "default" : "outline"}
            onClick={() => setMeasureMode("camera_silhouette_estimate")}
          >
            <Camera className="mr-1.5 size-3.5" />
            Optional Camera Scan (±2.5–4.0 cm)
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Height (cm) — Calibration">
            <input
              type="number"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className="h-9 w-full rounded-sm border border-border bg-background px-2.5 text-sm text-foreground"
            />
          </Field>
          <Field label="Waist (cm)">
            <input
              type="number"
              value={waistCm}
              onChange={(e) => setWaistCm(e.target.value)}
              className="h-9 w-full rounded-sm border border-border bg-background px-2.5 text-sm text-foreground"
            />
          </Field>
          <Field label="Chest (cm)">
            <input
              type="number"
              value={chestCm}
              onChange={(e) => setChestCm(e.target.value)}
              className="h-9 w-full rounded-sm border border-border bg-background px-2.5 text-sm text-foreground"
            />
          </Field>
          <Field label="Hips (cm)">
            <input
              type="number"
              value={hipCm}
              onChange={(e) => setHipCm(e.target.value)}
              className="h-9 w-full rounded-sm border border-border bg-background px-2.5 text-sm text-foreground"
            />
          </Field>
        </div>

        {measureMode === "camera_silhouette_estimate" ? (
          <div className="mt-3 space-y-2 rounded-sm border border-border bg-background/70 p-3 text-xs">
            <div className="font-mono text-[0.6875rem] uppercase tracking-wider text-primary">
              Explicit Body Scan Consent Required (All 4 Checks)
            </div>
            {(
              [
                ["explicitOptIn", "I explicitly opt in to optional camera body proportion estimation."],
                [
                  "understandsNonMedicalEstimate",
                  "I understand this is a non-medical visual estimate (±2.5 to ±4.0 cm uncertainty), not a clinical DEXA scan.",
                ],
                [
                  "understandsPrivateLocalStorage",
                  "Measurements remain private on this device and are never uploaded without separate consent.",
                ],
                [
                  "understandsDeleteAnytime",
                  "Raw camera frames are discarded immediately after estimation, and I can delete saved measurements anytime.",
                ],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-start gap-2 text-muted-foreground">
                <input
                  type="checkbox"
                  checked={consent[key]}
                  onChange={(e) => setConsent((c) => ({ ...c, [key]: e.target.checked }))}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[0.6875rem] text-muted-foreground">
            Calibration: level stance, known height ({heightCm || "—"} cm) · Private local record
          </span>
          <Button type="button" size="sm" onClick={handleSaveMeasurement}>
            <CheckCircle2 className="mr-1.5 size-3.5" />
            Save Measurement Record
          </Button>
        </div>

        {measurements.length > 0 ? (
          <div className="mt-4 space-y-2 border-t border-border pt-3">
            {measurements.slice(0, 6).map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-background/50 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-medium text-foreground">
                    {m.method === "camera_silhouette_estimate" ? "Camera Silhouette Estimate" : "Manual Tape Entry"}
                  </span>
                  <span className="mx-1.5 text-muted-foreground">·</span>
                  <span className="font-mono tabular-nums text-foreground">
                    H {m.heightCm} cm · W {m.waistCm ?? "—"} cm · C {m.chestCm ?? "—"} cm · Hip {m.hipCm ?? "—"} cm
                  </span>
                  <div className="font-mono text-[0.625rem] text-muted-foreground">
                    {fmtDate(m.recordedAtIso)} · Uncertainty: {m.uncertaintyRangeCm} · Raw photos purged
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Delete body measurement"
                  onClick={() => deleteBodyMeasurement(m.id)}
                  className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </Panel>
      {/* Goal Completion Forecasts, Scenario Simulator (SIMULATION ONLY) & Personal Experiments */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title={`Goal Completion Forecasts (${goalForecasts.length})`}
          subtitle="Informational range derived strictly from your recent 28-day recorded pace — never guaranteed."
        >
          {goalForecasts.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Add measurable fitness goals in Progress → Overview to view pace-based completion windows.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {goalForecasts.map((gf) => (
                <div key={gf.goalId} className="rounded-sm border border-border bg-background/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Target className="size-3.5 text-primary" />
                      {gf.goalName}
                    </span>
                    <StatusBadge
                      status={
                        gf.status === "completed"
                          ? "Completed"
                          : gf.status === "forecasted"
                            ? `${gf.estimatedWeeksLow}–${gf.estimatedWeeksHigh} wks est.`
                            : "Insufficient Trend"
                      }
                      tone={gf.status === "completed" ? "ok" : gf.status === "forecasted" ? "gold" : "muted"}
                    />
                  </div>
                  <div className="mt-1 font-mono text-[0.6875rem] text-muted-foreground">
                    {gf.currentValue} / {gf.targetValue} {gf.unit} ({gf.pctComplete}%)
                    {gf.weeklyRateEstimate !== null ? ` · Observed ~${gf.weeklyRateEstimate} ${gf.unit}/wk` : ""}
                  </div>
                  <p className="mt-1 text-[0.6875rem] text-muted-foreground">{gf.assumptions}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Fitness Scenario Simulator"
          subtitle="Model schedule & running ramp arithmetic before committing — clearly separated from recorded history."
          right={<StatusBadge status="SIMULATION ONLY" tone="warn" />}
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Field label="Weeks">
              <input
                type="number"
                min={1}
                max={24}
                className="engine-select font-mono text-xs"
                value={simWeeks}
                onChange={(e) => setSimWeeks(Math.max(1, Math.min(24, Number(e.target.value) || 4)))}
              />
            </Field>
            <Field label="Sess/Wk">
              <input
                type="number"
                min={1}
                max={7}
                className="engine-select font-mono text-xs"
                value={simSessions}
                onChange={(e) => setSimSessions(Math.max(1, Math.min(7, Number(e.target.value) || 3)))}
              />
            </Field>
            <Field label="Min/Sess">
              <input
                type="number"
                min={10}
                max={120}
                className="engine-select font-mono text-xs"
                value={simMinutes}
                onChange={(e) => setSimMinutes(Math.max(10, Math.min(120, Number(e.target.value) || 30)))}
              />
            </Field>
            <Field label="Start km">
              <input
                type="number"
                min={0}
                max={80}
                className="engine-select font-mono text-xs"
                value={simRunKm}
                onChange={(e) => setSimRunKm(Math.max(0, Number(e.target.value) || 0))}
              />
            </Field>
            <Field label="Ramp %">
              <input
                type="number"
                min={0}
                max={10}
                className="engine-select font-mono text-xs"
                value={simRampPct}
                onChange={(e) => setSimRampPct(Math.max(0, Math.min(10, Number(e.target.value) || 0)))}
              />
            </Field>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
            <div className="rounded-sm border border-border bg-background/60 p-2">
              <div className="text-[0.625rem] text-muted-foreground">Proj. Workouts</div>
              <div className="font-semibold text-primary">{simulation.projectedTotalWorkouts}</div>
            </div>
            <div className="rounded-sm border border-border bg-background/60 p-2">
              <div className="text-[0.625rem] text-muted-foreground">Proj. Minutes</div>
              <div className="font-semibold">{simulation.projectedTotalMinutes}</div>
            </div>
            <div className="rounded-sm border border-border bg-background/60 p-2">
              <div className="text-[0.625rem] text-muted-foreground">End Wk km</div>
              <div className="font-semibold">{simulation.projectedEndWeeklyRunKm} km</div>
            </div>
            <div className="rounded-sm border border-border bg-background/60 p-2">
              <div className="text-[0.625rem] text-muted-foreground">Total Run km</div>
              <div className="font-semibold">{simulation.projectedTotalRunKm} km</div>
            </div>
          </div>
          <p className="mt-2 text-[0.6875rem] text-warn">
            <Play className="mr-1 inline size-3" />
            {simulation.uncertaintyNotice}
          </p>
        </Panel>
      </div>

      <Panel
        title={`Personal Fitness Experiments (${experiments.length})`}
        subtitle="Self-observation log for personal reflection — explicitly labeled as uncontrolled, non-clinical observations."
      >
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Experiment objective"
            className="engine-select !h-9 min-w-[200px] flex-1 !w-auto text-xs"
            placeholder="e.g. 14 days of 8h bedtime target + 10-min hip mobility"
            value={expObjective}
            onChange={(e) => setExpObjective(e.target.value)}
          />
          <input
            aria-label="Experiment notes"
            className="engine-select !h-9 min-w-[180px] flex-1 !w-auto text-xs"
            placeholder="Notes / what you want to observe…"
            value={expNotes}
            onChange={(e) => setExpNotes(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            onClick={() => {
              if (!expObjective.trim()) {
                toast.error("Enter an experiment objective.");
                return;
              }
              const today = state.todayStamp || new Date().toISOString().slice(0, 10);
              const exp = createFitnessExperiment({
                objective: expObjective,
                startDate: today,
                endDate: today,
                selectedMetrics: ["Workout consistency", "Self-reported energy"],
                notes: expNotes,
              });
              addFitnessExperiment(exp);
              setExpObjective("");
              setExpNotes("");
              toast.success("Started personal fitness experiment.");
            }}
          >
            <FlaskConical className="mr-1.5 size-3.5" />
            Start Experiment
          </Button>
        </div>
        {experiments.length > 0 ? (
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {experiments.map((exp) => (
              <div key={exp.id} className="rounded-sm border border-border bg-background/60 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{exp.objective}</span>
                  <StatusBadge status={exp.status} tone={exp.status === "completed" ? "ok" : "gold"} />
                </div>
                {exp.notes ? <p className="mt-1 text-muted-foreground">{exp.notes}</p> : null}
                {exp.resultSummary ? <p className="mt-1 text-ok">Reflection: {exp.resultSummary}</p> : null}
                <div className="mt-2 flex items-center justify-between gap-2 text-[0.6875rem] text-muted-foreground">
                  <span>{exp.limitationNote}</span>
                  {exp.status === "active" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        completeFitnessExperiment(exp.id, "Completed self-observation period.");
                        toast.success("Marked experiment completed.");
                      }}
                    >
                      Complete
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
