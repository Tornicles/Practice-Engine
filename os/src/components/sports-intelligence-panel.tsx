// StrideForge — Prompt 02 Sports Intelligence Hub
// Rolling-window Activity PRs (with E-Bike separation), Independent Segment Engine,
// Structured Running/Cycling Workouts, Track Mode, Multisport Templates,
// Race Preparation Goals, Running Shoes & Cycling Maintenance, HR Zones,
// and Side-by-Side Activity Comparison.

import {
  Award,
  Bike,
  CheckCircle2,
  Flag,
  Footprints,
  GitCompare,
  HeartPulse,
  Layers,
  Plus,
  Timer,
  Trash2,
  Trophy,
  Wrench,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Field, Panel, Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { getSportDefinition, type ActivitySportType } from "@/lib/activity-engine";
import { formatPace } from "@/lib/gps-tracker";
import {
  buildMultisportTemplate,
  compareActivities,
  computeActivityPersonalRecords,
  computeAllSegmentEfforts,
  computeHrZoneBands,
  computeTrackLapMeters,
  createSegmentFromTrack,
  evaluateRaceGoal,
  getGearMaintenanceAlerts,
  STARTER_STRUCTURED_ACTIVITY_WORKOUTS,
  type StructuredActivityWorkout,
} from "@/lib/sports-intelligence";
import { useForge } from "@/lib/store";
import { cn, fmtDate } from "@/lib/utils";

export function SportsIntelligencePanel({
  onSelectStructuredWorkout,
  onStartMultisport,
}: {
  onSelectStructuredWorkout?: (workout: StructuredActivityWorkout) => void;
  onStartMultisport?: (sport: ActivitySportType) => void;
}) {
  const runSessions = useForge((s) => s.runSessions);
  const segments = useForge((s) => s.activitySegments ?? []);
  const raceGoals = useForge((s) => s.raceGoals ?? []);
  const shoes = useForge((s) => s.runningShoes ?? []);
  const bikes = useForge((s) => s.bicycles ?? []);
  const hrZoneConfig = useForge(
    (s) => s.hrZoneConfig ?? { mode: "age_estimated" as const, maxHrBpm: 188, restingHrBpm: 60 },
  );
  const profileAge = useForge((s) => s.profile.age);
  const todayKey = useForge((s) => s.todayStamp);

  const addActivitySegment = useForge((s) => s.addActivitySegment);
  const deleteActivitySegment = useForge((s) => s.deleteActivitySegment);
  const addRaceGoal = useForge((s) => s.addRaceGoal);
  const toggleRaceChecklistItem = useForge((s) => s.toggleRaceChecklistItem);
  const deleteRaceGoal = useForge((s) => s.deleteRaceGoal);
  const addRunningShoe = useForge((s) => s.addRunningShoe);
  const retireRunningShoe = useForge((s) => s.retireRunningShoe);
  const addBicycle = useForge((s) => s.addBicycle);
  const serviceBikeComponent = useForge((s) => s.serviceBikeComponent);
  const updateHrZoneConfig = useForge((s) => s.updateHrZoneConfig);

  const [section, setSection] = useState<"prs" | "segments" | "training" | "gear" | "compare">("prs");

  // Segment creator state
  const gpsSessions = useMemo(
    () => runSessions.filter((s) => s.route && s.route.length >= 6),
    [runSessions],
  );
  const [segName, setSegName] = useState("");
  const [segSourceId, setSegSourceId] = useState(gpsSessions[0]?.id ?? "");

  // Race goal state
  const [raceName, setRaceName] = useState("");
  const [raceDistKm, setRaceDistKm] = useState("10");
  const [raceDate, setRaceDate] = useState("2027-03-15");
  const [raceTargetMin, setRaceTargetMin] = useState("55");

  // Track mode state
  const [trackLen, setTrackLen] = useState<200 | 400>(400);
  const [trackLane, setTrackLane] = useState(1);

  // Gear form state
  const [shoeBrand, setShoeBrand] = useState("");
  const [shoeModel, setShoeModel] = useState("");
  const [shoeMaxKm, setShoeMaxKm] = useState("600");
  const [bikeName, setBikeName] = useState("");
  const [bikeType, setBikeType] = useState<"road" | "gravel" | "mtb" | "commuter" | "ebike">("road");

  // Compare state
  const [cmpA, setCmpA] = useState(runSessions[0]?.id ?? "");
  const [cmpB, setCmpB] = useState(runSessions[1]?.id ?? "");

  const prs = useMemo(() => computeActivityPersonalRecords(runSessions), [runSessions]);
  const segmentEfforts = useMemo(
    () => computeAllSegmentEfforts(runSessions, segments),
    [runSessions, segments],
  );
  const gearAlerts = useMemo(() => getGearMaintenanceAlerts(shoes, bikes), [shoes, bikes]);
  const hrBands = useMemo(() => computeHrZoneBands(hrZoneConfig, profileAge), [hrZoneConfig, profileAge]);

  const sessionA = runSessions.find((s) => s.id === cmpA);
  const sessionB = runSessions.find((s) => s.id === cmpB);
  const comparison = useMemo(
    () => (sessionA && sessionB ? compareActivities(sessionA, sessionB) : null),
    [sessionA, sessionB],
  );

  const handleCreateSegment = () => {
    const src = gpsSessions.find((s) => s.id === (segSourceId || gpsSessions[0]?.id));
    if (!src || !src.route || src.route.length < 6) {
      toast.error("Record or import a GPS activity with at least 6 points first.");
      return;
    }
    const slice = src.route.slice(1, Math.max(4, Math.floor(src.route.length * 0.5)));
    const built = createSegmentFromTrack({
      id: "tmp",
      name: segName.trim() || `Segment from ${fmtDate(src.date)}`,
      sportType: src.sportType ?? "outdoor_run",
      points: slice.map(({ lat, lng, alt }) => ({ lat, lng, alt })),
      visibility: "private",
    });
    addActivitySegment({
      name: built.name,
      sportType: built.sportType,
      points: built.points,
      distanceM: built.distanceM,
      elevationGainM: built.elevationGainM,
      avgGradePct: built.avgGradePct,
      visibility: built.visibility,
    });
    setSegName("");
    toast.success(`Segment "${built.name}" created (${built.distanceM}m).`);
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="engine-card flex flex-wrap gap-1.5 p-3">
        {[
          { id: "prs", label: "Activity PRs & HR Zones", icon: Trophy },
          { id: "segments", label: `Segments (${segments.length})`, icon: Flag },
          { id: "training", label: "Intervals, Track & Races", icon: Timer },
          { id: "gear", label: `Shoes & Bikes (${shoes.length + bikes.length})`, icon: Footprints },
          { id: "compare", label: "Compare Activities", icon: GitCompare },
        ].map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id as typeof section)}
              className={cn(
                "inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: Rolling-Window Activity PRs + Heart Rate Zones */}
      {section === "prs" ? (
        <div className="space-y-4">
          <Panel
            title="Rolling-Window Activity Personal Records"
            action={<StatusBadge status="E-Bike Isolated" tone="ok" />}
          >
            <p className="mb-3 text-xs text-muted-foreground">
              Computed via rolling GPS distance windows after outlier/spike filtering. Motor-assisted E-Bike rides are strictly separated from unassisted cycling PRs.
            </p>
            {prs.length === 0 ? (
              <p className="text-xs text-muted-foreground">Complete a run, walk, or ride to populate activity PRs.</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {prs.map((pr) => (
                  <div key={pr.key} className="rounded-md border border-border bg-background/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                        {pr.label}
                      </span>
                      <Award className="size-3.5 text-primary" />
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold text-foreground">{pr.valueLabel}</div>
                    <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">
                      {fmtDate(pr.achievedAt)} · {pr.sportGroup.replace(/_/g, " ")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title="Heart Rate Training Zones"
            action={
              <StatusBadge
                status={hrBands.isEstimated ? "Age-Estimated" : "User-Defined"}
                tone={hrBands.isEstimated ? "gold" : "ok"}
              />
            }
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Zone calculation mode">
                <Select
                  value={hrZoneConfig.mode}
                  onChange={(e) =>
                    updateHrZoneConfig({ mode: e.target.value as "custom" | "age_estimated" })
                  }
                >
                  <option value="age_estimated">Age-estimated (Tanaka formula)</option>
                  <option value="custom">Custom tested Max HR</option>
                </Select>
              </Field>
              <Field label="Max HR (bpm)">
                <input
                  type="number"
                  min={120}
                  max={220}
                  disabled={hrZoneConfig.mode === "age_estimated"}
                  className="engine-select"
                  value={hrZoneConfig.maxHrBpm}
                  onChange={(e) => updateHrZoneConfig({ maxHrBpm: Number(e.target.value) || 185 })}
                />
              </Field>
              <Field label="Resting HR (bpm)">
                <input
                  type="number"
                  min={35}
                  max={110}
                  className="engine-select"
                  value={hrZoneConfig.restingHrBpm ?? 60}
                  onChange={(e) => updateHrZoneConfig({ restingHrBpm: Number(e.target.value) || 60 })}
                />
              </Field>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{hrBands.note}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-5">
              {hrBands.bands.map((b) => (
                <div key={b.zone} className="rounded-md border border-border bg-background/60 p-2.5 text-xs">
                  <div className="flex items-center gap-1 font-semibold text-primary">
                    <HeartPulse className="size-3" />
                    Z{b.zone}
                  </div>
                  <div className="text-[0.6875rem] text-muted-foreground">{b.label.replace(/^Z\d\s/, "")}</div>
                  <div className="mt-1 font-mono font-semibold text-foreground">
                    {b.minBpm}–{b.maxBpm} bpm
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      ) : null}

      {/* SECTION 2: Independent Segment Engine */}
      {section === "segments" ? (
        <div className="space-y-4">
          <Panel title="Create Independent Segment from Recorded GPS Track">
            <p className="mb-3 text-xs text-muted-foreground">
              Segments validate start/finish gates, travel direction, and ≥75% route overlap so nearby parallel streets never falsely match. Private by default.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Segment name">
                <input
                  className="engine-select"
                  value={segName}
                  onChange={(e) => setSegName(e.target.value)}
                  placeholder="e.g. Riverfront Sprint"
                />
              </Field>
              <Field label="Source GPS activity">
                <Select value={segSourceId} onChange={(e) => setSegSourceId(e.target.value)}>
                  {gpsSessions.length === 0 ? (
                    <option value="">No GPS tracks available</option>
                  ) : (
                    gpsSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {fmtDate(s.date)} · {s.distanceKm} km ({s.route?.length ?? 0} pts)
                      </option>
                    ))
                  )}
                </Select>
              </Field>
              <div className="flex items-end">
                <Button size="sm" onClick={handleCreateSegment}>
                  <Plus className="mr-1.5 size-3.5" />
                  Create Segment
                </Button>
              </div>
            </div>
          </Panel>

          <Panel title={`Saved Segments & Matched Efforts (${segments.length})`}>
            {segments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No segments yet.</p>
            ) : (
              <div className="space-y-2.5">
                {segments.map((seg) => {
                  const efforts = segmentEfforts.filter((e) => e.segmentId === seg.id);
                  const best = efforts.find((e) => e.isPersonalBest);
                  return (
                    <div key={seg.id} className="rounded-md border border-border bg-background/60 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-foreground">{seg.name}</div>
                          <div className="text-muted-foreground">
                            {seg.distanceM}m · +{seg.elevationGainM}m · {seg.avgGradePct}% avg grade ·{" "}
                            {getSportDefinition(seg.sportType).label} · {seg.visibility}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {best ? (
                            <span className="rounded border border-primary/50 bg-primary/15 px-2 py-0.5 font-mono text-[0.6875rem] font-semibold text-primary">
                              PR {best.elapsedSec}s ({formatPace(best.avgPaceSecPerKm)} /km)
                            </span>
                          ) : (
                            <span className="font-mono text-[0.6875rem] text-muted-foreground">
                              0 matched efforts
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete segment ${seg.name}`}
                            onClick={() => deleteActivitySegment(seg.id)}
                          >
                            <Trash2 className="size-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                      {efforts.length > 0 ? (
                        <div className="mt-2 border-t border-border pt-2 font-mono text-[0.6875rem] text-muted-foreground">
                          {efforts.length} verified effort(s) · Overlap ≥ {Math.round(efforts[0].overlapRatio * 100)}%
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      ) : null}

      {/* SECTION 3: Structured Intervals, Track Mode, Multisport & Race Goals */}
      {section === "training" ? (
        <div className="space-y-4">
          <Panel title="Structured Running & Cycling Interval Workouts">
            <div className="grid gap-2.5 sm:grid-cols-3">
              {STARTER_STRUCTURED_ACTIVITY_WORKOUTS.map((w) => (
                <div key={w.id} className="flex flex-col justify-between rounded-md border border-border bg-background/60 p-3 text-xs">
                  <div>
                    <div className="font-semibold text-foreground">{w.name}</div>
                    <div className="mt-1 text-muted-foreground">
                      {getSportDefinition(w.sportType).label} · {w.steps.length} steps
                    </div>
                    <ul className="mt-2 space-y-0.5 text-[0.6875rem] text-muted-foreground">
                      {w.steps.slice(0, 4).map((st) => (
                        <li key={st.id}>
                          • {st.label} ({st.goalType === "time" ? `${st.goalValue}s` : `${st.goalValue}m`})
                        </li>
                      ))}
                      {w.steps.length > 4 ? <li>• +{w.steps.length - 4} more steps</li> : null}
                    </ul>
                  </div>
                  {onSelectStructuredWorkout ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 w-full"
                      onClick={() => onSelectStructuredWorkout(w)}
                    >
                      Load in Live GPS
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </Panel>

          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Running Track Mode Calibration">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Track length">
                  <Select value={String(trackLen)} onChange={(e) => setTrackLen(Number(e.target.value) as 200 | 400)}>
                    <option value="400">400m Standard Outdoor</option>
                    <option value="200">200m Indoor Track</option>
                  </Select>
                </Field>
                <Field label="Lane (1–8)">
                  <Select value={String(trackLane)} onChange={(e) => setTrackLane(Number(e.target.value))}>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((l) => (
                      <option key={l} value={l}>
                        Lane {l}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="mt-3 rounded-md border border-border bg-background/60 p-3 font-mono text-xs">
                Calibrated lap distance:{" "}
                <span className="font-bold text-primary">{computeTrackLapMeters(trackLen, trackLane)} m</span> per lap
              </div>
            </Panel>

            <Panel title="Multisport Engine (Triathlon / Duathlon / Brick)">
              <p className="mb-3 text-xs text-muted-foreground">
                Preserves ordered sport legs and T1/T2 transition splits inside one unified parent activity.
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "triathlon", label: "Triathlon (5 legs)" },
                    { id: "duathlon", label: "Duathlon (5 legs)" },
                    { id: "brick_workout", label: "Brick Bike→Run (3 legs)" },
                  ] as const
                ).map((m) => (
                  <Button
                    key={m.id}
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onStartMultisport?.(m.id);
                      toast.success(`Prepared ${m.label} in Live GPS.`);
                    }}
                  >
                    <Layers className="mr-1.5 size-3.5" />
                    {m.label}
                  </Button>
                ))}
              </div>
              <div className="mt-2 text-[0.6875rem] text-muted-foreground">
                Triathlon legs: {buildMultisportTemplate("triathlon").map((l) => l.label).join(" → ")}
              </div>
            </Panel>
          </div>

          <Panel title={`Race Preparation Goals (${raceGoals.length})`}>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <Field label="Event name">
                <input
                  className="engine-select"
                  value={raceName}
                  onChange={(e) => setRaceName(e.target.value)}
                  placeholder="e.g. Autumn Half Marathon"
                />
              </Field>
              <Field label="Distance (km)">
                <input
                  type="number"
                  min={1}
                  step={0.1}
                  className="engine-select"
                  value={raceDistKm}
                  onChange={(e) => setRaceDistKm(e.target.value)}
                />
              </Field>
              <Field label="Event date">
                <input
                  type="date"
                  className="engine-select"
                  value={raceDate}
                  onChange={(e) => setRaceDate(e.target.value)}
                />
              </Field>
              <Field label="Target time (min)">
                <input
                  type="number"
                  min={5}
                  className="engine-select"
                  value={raceTargetMin}
                  onChange={(e) => setRaceTargetMin(e.target.value)}
                />
              </Field>
            </div>
            <Button
              size="sm"
              className="mt-3"
              onClick={() => {
                if (!raceName.trim()) {
                  toast.error("Enter a race name.");
                  return;
                }
                addRaceGoal({
                  name: raceName.trim(),
                  sportType: "race_run",
                  distanceKm: Math.max(1, Number(raceDistKm) || 5),
                  eventDateKey: raceDate,
                  targetTimeMin: Math.max(5, Number(raceTargetMin) || 30),
                  checklist: [
                    { label: "Confirm race bib & start corral", done: false },
                    { label: "Final taper & gear check", done: false },
                  ],
                });
                setRaceName("");
                toast.success("Race goal added.");
              }}
            >
              <Plus className="mr-1.5 size-3.5" />
              Add Race Goal
            </Button>

            <div className="mt-4 space-y-3">
              {raceGoals.map((g) => {
                const ev = evaluateRaceGoal(g, todayKey, runSessions);
                return (
                  <div key={g.id} className="rounded-md border border-border bg-background/60 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-foreground">
                          {g.name} · {g.distanceKm} km
                        </div>
                        <div className="text-muted-foreground">
                          {ev.daysUntil >= 0 ? `${ev.daysUntil} days to go` : "Event date passed"} · Target{" "}
                          {g.targetTimeMin} min ({formatPace(ev.targetPaceSecPerKm)} /km)
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {ev.estimatedFinishMin !== null ? (
                          <span className="rounded border border-info/40 bg-info/10 px-2 py-0.5 font-mono text-[0.6875rem] text-info">
                            Est. Finish: {ev.estimatedFinishMin} min
                          </span>
                        ) : null}
                        <Button size="sm" variant="ghost" onClick={() => deleteRaceGoal(g.id)}>
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[0.6875rem] text-muted-foreground">{ev.estimateDisclaimer}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {g.checklist.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleRaceChecklistItem(g.id, idx)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded border px-2 py-1 text-[0.6875rem]",
                            item.done
                              ? "border-ok/40 bg-ok/10 text-ok line-through"
                              : "border-border text-foreground",
                          )}
                        >
                          <CheckCircle2 className="size-3" />
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      ) : null}

      {/* SECTION 4: Running Shoes & Cycling Equipment Maintenance */}
      {section === "gear" ? (
        <div className="space-y-4">
          {gearAlerts.length > 0 ? (
            <div className="rounded-md border border-warn/50 bg-warn/10 p-3 text-xs text-warn">
              <div className="font-semibold">Maintenance Reminders</div>
              {gearAlerts.map((a, i) => (
                <div key={i}>• {a}</div>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={`Running Shoe Tracker (${shoes.length})`}>
              <p className="mb-3 text-xs text-muted-foreground">
                Mileage increments automatically when you log runs/walks. Lifespan thresholds are user-configurable guides — always inspect outsole and cushioning wear physically.
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  className="engine-select"
                  placeholder="Brand (e.g. Brooks)"
                  value={shoeBrand}
                  onChange={(e) => setShoeBrand(e.target.value)}
                />
                <input
                  className="engine-select"
                  placeholder="Model (e.g. Ghost 16)"
                  value={shoeModel}
                  onChange={(e) => setShoeModel(e.target.value)}
                />
                <input
                  type="number"
                  className="engine-select"
                  placeholder="Max km"
                  value={shoeMaxKm}
                  onChange={(e) => setShoeMaxKm(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                className="mt-2.5"
                onClick={() => {
                  if (!shoeBrand.trim() || !shoeModel.trim()) {
                    toast.error("Enter shoe brand and model.");
                    return;
                  }
                  addRunningShoe({
                    brand: shoeBrand.trim(),
                    model: shoeModel.trim(),
                    purchaseDateKey: todayKey,
                    initialKm: 0,
                    loggedKm: 0,
                    maxTargetKm: Math.max(100, Number(shoeMaxKm) || 600),
                    isDefault: true,
                    retired: false,
                  });
                  setShoeBrand("");
                  setShoeModel("");
                  toast.success("Running shoe added as default.");
                }}
              >
                <Plus className="mr-1.5 size-3.5" />
                Add Shoe
              </Button>

              <div className="mt-3 space-y-2">
                {shoes.map((sh) => {
                  const total = Math.round((sh.initialKm + sh.loggedKm) * 10) / 10;
                  const pct = Math.min(100, Math.round((total / Math.max(1, sh.maxTargetKm)) * 100));
                  return (
                    <div key={sh.id} className="rounded-md border border-border bg-background/60 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold">
                          {sh.brand} {sh.model}
                          {sh.isDefault ? <span className="ml-2 text-primary">· Default</span> : null}
                          {sh.retired ? <span className="ml-2 text-muted-foreground">(Retired)</span> : null}
                        </div>
                        <Button size="sm" variant="outline" onClick={() => retireRunningShoe(sh.id)}>
                          {sh.retired ? "Unretire" : "Retire"}
                        </Button>
                      </div>
                      <div className="mt-1.5 flex justify-between font-mono text-[0.6875rem] text-muted-foreground">
                        <span>
                          {total} / {sh.maxTargetKm} km
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div className="engine-progress mt-1">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>

            <Panel title={`Cycling Equipment & Components (${bikes.length})`}>
              <p className="mb-3 text-xs text-muted-foreground">
                Track drivetrain, tire, and brake-pad intervals. Mileage alerts do not replace physical pre-ride safety inspection.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  className="engine-select"
                  placeholder="Bike name (e.g. Gravel Rig)"
                  value={bikeName}
                  onChange={(e) => setBikeName(e.target.value)}
                />
                <Select value={bikeType} onChange={(e) => setBikeType(e.target.value as typeof bikeType)}>
                  <option value="road">Road</option>
                  <option value="gravel">Gravel</option>
                  <option value="mtb">Mountain</option>
                  <option value="commuter">Commuter</option>
                  <option value="ebike">E-Bike</option>
                </Select>
              </div>
              <Button
                size="sm"
                className="mt-2.5"
                onClick={() => {
                  if (!bikeName.trim()) {
                    toast.error("Enter a bike name.");
                    return;
                  }
                  addBicycle({
                    name: bikeName.trim(),
                    bikeType,
                    totalKm: 0,
                    isDefault: true,
                    components: [
                      { id: "c-chain", name: "Chain", loggedKm: 0, serviceIntervalKm: 3000 },
                      { id: "c-tires", name: "Tires", loggedKm: 0, serviceIntervalKm: 4000 },
                      { id: "c-pads", name: "Brake Pads", loggedKm: 0, serviceIntervalKm: 2500 },
                    ],
                  });
                  setBikeName("");
                  toast.success("Bicycle added with default maintenance intervals.");
                }}
              >
                <Bike className="mr-1.5 size-3.5" />
                Add Bike
              </Button>

              <div className="mt-3 space-y-2.5">
                {bikes.map((b) => (
                  <div key={b.id} className="rounded-md border border-border bg-background/60 p-3 text-xs">
                    <div className="font-semibold">
                      {b.name} · {b.bikeType.toUpperCase()} ({b.totalKm} km)
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {b.components.map((c) => (
                        <div key={c.id} className="flex items-center justify-between gap-2 text-[0.6875rem]">
                          <span className="text-muted-foreground">
                            {c.name}: {c.loggedKm} / {c.serviceIntervalKm} km
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-[0.625rem]"
                            onClick={() => {
                              serviceBikeComponent(b.id, c.id);
                              toast.success(`Marked ${c.name} serviced (counter reset).`);
                            }}
                          >
                            <Wrench className="mr-1 size-2.5" />
                            Serviced
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      ) : null}

      {/* SECTION 5: Activity Comparison Engine */}
      {section === "compare" ? (
        <Panel title="Side-by-Side Activity Comparison">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Activity A">
              <Select value={cmpA} onChange={(e) => setCmpA(e.target.value)}>
                {runSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {fmtDate(s.date)} · {s.distanceKm} km · {s.durationMin} min
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Activity B (Baseline)">
              <Select value={cmpB} onChange={(e) => setCmpB(e.target.value)}>
                {runSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {fmtDate(s.date)} · {s.distanceKm} km · {s.durationMin} min
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {comparison ? (
            <div className="mt-4 grid gap-2.5 sm:grid-cols-4">
              <div className="rounded-md border border-border bg-background/60 p-3">
                <div className="engine-kicker">Distance Delta</div>
                <div className="mt-1 font-mono text-lg font-semibold text-primary">
                  {comparison.distanceDeltaKm >= 0 ? "+" : ""}
                  {comparison.distanceDeltaKm} km
                </div>
              </div>
              <div className="rounded-md border border-border bg-background/60 p-3">
                <div className="engine-kicker">Duration Delta</div>
                <div className="mt-1 font-mono text-lg font-semibold">
                  {comparison.durationDeltaMin >= 0 ? "+" : ""}
                  {comparison.durationDeltaMin} min
                </div>
              </div>
              <div className="rounded-md border border-border bg-background/60 p-3">
                <div className="engine-kicker">Pace Delta</div>
                <div
                  className={cn(
                    "mt-1 font-mono text-lg font-semibold",
                    comparison.paceDeltaSecPerKm !== null && comparison.paceDeltaSecPerKm < 0
                      ? "text-ok"
                      : "text-foreground",
                  )}
                >
                  {comparison.paceDeltaSecPerKm === null
                    ? "—"
                    : `${comparison.paceDeltaSecPerKm > 0 ? "+" : ""}${comparison.paceDeltaSecPerKm} s/km`}
                </div>
              </div>
              <div className="rounded-md border border-border bg-background/60 p-3">
                <div className="engine-kicker">Elevation Delta</div>
                <div className="mt-1 font-mono text-lg font-semibold">
                  {comparison.elevationDeltaM >= 0 ? "+" : ""}
                  {comparison.elevationDeltaM} m
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">Select two activities to compare metrics.</p>
          )}
        </Panel>
      ) : null}
    </div>
  );
}
