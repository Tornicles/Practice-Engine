import { createFileRoute } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CameraWorkoutRecorder, MediaVaultPanel } from "@/components/camera-recorder";
import { EmptyState, Field, PageHeader, Panel, Select, SourceNote, StatusBadge, TabBar } from "@/components/engine";
import { GpsRunMapTracker } from "@/components/gps-run-map";
import { GpxPrivacyStudio } from "@/components/gpx-studio";
import { MapDiscoveryAndRoutesPanel } from "@/components/map-discovery-panel";
import { SportsIntelligencePanel } from "@/components/sports-intelligence-panel";
import { VideoStudioPanel } from "@/components/video-studio-panel";
import { VisionBiomechanicsPanel } from "@/components/vision-biomechanics-panel";
import { Button } from "@/components/ui/button";
import type { ActivitySportType } from "@/lib/activity-engine";
import { planRunProgression, templateRunPlan } from "@/lib/ai";
import { ACTIVITY_LABELS } from "@/lib/gps-tracker";
import { RUN_TABS, parseTabSearch } from "@/lib/nav";
import type { SavedRouteRecord, StructuredActivityWorkout } from "@/lib/sports-intelligence";
import { useForge } from "@/lib/store";
import { RUN_TYPE_LABELS } from "@/lib/types";
import type { RunSession, RunWorkout } from "@/lib/types";
import { fmtDate } from "@/lib/utils";

export const Route = createFileRoute("/run")({
  validateSearch: parseTabSearch,
  component: Run,
});

function Run() {
  const { tab: initialTab } = Route.useSearch();
  const [tab, setTab] = useState(initialTab ?? "gps");
  const [replaySession, setReplaySession] = useState<RunSession | null>(null);
  const [plannedRoute, setPlannedRoute] = useState<SavedRouteRecord | null>(null);
  const [structuredWorkout, setStructuredWorkout] = useState<StructuredActivityWorkout | null>(null);
  const [requestedSport, setRequestedSport] = useState<ActivitySportType | undefined>(undefined);
  const [requestedVisionExerciseId, setRequestedVisionExerciseId] = useState<string | undefined>(undefined);
  const activeSession = useForge((s) => s.activeSession);
  const inProgressActivity = useForge((s) => s.inProgressActivity);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const handleViewRoute = (session: RunSession) => {
    setReplaySession(session);
    setTab("gps");
  };

  return (
    <div>
      <PageHeader
        kicker="Activity, Camera & Vision OS"
        title="GPS, Camera OS, Video Studio & Biomechanics"
        detail="36 sports, Google Places & Routes, 15-mode Camera OS, 20-template nondestructive Video Editor, 25-exercise CV Biomechanics Lab, Equipment Scanner, and private Media Library."
      />
      <TabBar tabs={[...RUN_TABS]} value={tab} onChange={setTab} />
      {tab === "gps" ? (
        <div className="space-y-4">
          <GpsRunMapTracker
            replaySession={replaySession}
            onClearReplay={() => setReplaySession(null)}
            plannedRoute={plannedRoute}
            onClearPlannedRoute={() => setPlannedRoute(null)}
            structuredWorkout={structuredWorkout}
            onClearStructuredWorkout={() => setStructuredWorkout(null)}
            initialSportType={requestedSport}
          />
          <CameraWorkoutRecorder
            activeActivitySessionId={inProgressActivity?.id ?? (activeSession?.kind === "gps" ? activeSession.id : undefined)}
            activeActivityStartedAtMs={inProgressActivity?.startedWallClockMs ?? activeSession?.startedAtMs}
            liveGpsSummary={
              activeSession?.kind === "gps"
                ? `${activeSession.title} active — camera clips sync independently`
                : undefined
            }
            defaultExercise="squat"
            onOpenInStudio={() => setTab("studio")}
            onOpenInVision={(exId) => {
              setRequestedVisionExerciseId(exId);
              setTab("vision");
            }}
          />
        </div>
      ) : tab === "studio" ? (
        <VideoStudioPanel />
      ) : tab === "vision" ? (
        <VisionBiomechanicsPanel initialExerciseId={requestedVisionExerciseId} />
      ) : tab === "discover" ? (
        <MapDiscoveryAndRoutesPanel
          onLaunchPlannedRoute={(route) => {
            setPlannedRoute(route);
            setReplaySession(null);
            setTab("gps");
            toast.success(`Loaded "${route.name}" for live GPS route-following.`);
          }}
        />
      ) : tab === "sports" ? (
        <SportsIntelligencePanel
          onSelectStructuredWorkout={(w) => {
            setStructuredWorkout(w);
            setRequestedSport(w.sportType);
            setTab("gps");
            toast.success(`Loaded "${w.name}" in Live GPS.`);
          }}
          onStartMultisport={(sport) => {
            setRequestedSport(sport);
            setTab("gps");
          }}
        />
      ) : tab === "vault" ? (
        <MediaVaultPanel
          onEditInStudio={() => setTab("studio")}
          onAnalyzeInVision={(exId) => {
            setRequestedVisionExerciseId(exId);
            setTab("vision");
          }}
        />
      ) : tab === "gpx" ? (
        <GpxPrivacyStudio onViewRoute={handleViewRoute} />
      ) : tab === "plan" ? (
        <RunPlanView />
      ) : (
        <RunLog onViewRoute={handleViewRoute} />
      )}
    </div>
  );
}

function pace(distanceKm: number, durationMin: number) {
  if (!distanceKm || !durationMin) return "—";
  const perKm = durationMin / distanceKm;
  const m = Math.floor(perKm);
  const s = Math.round((perKm - m) * 60);
  return `${m}:${String(s).padStart(2, "0")} /km`;
}

function RunPlanView() {
  const state = useForge();
  const saveRunPlan = useForge((s) => s.saveRunPlan);
  const activateRunPlan = useForge((s) => s.activateRunPlan);
  const advanceRunWeek = useForge((s) => s.advanceRunWeek);
  const plan = state.runPlans.find((p) => p.id === state.activeRunPlanId && p.status === "active");
  const [goal, setGoal] = useState<"5k" | "10k" | "habit">("5k");
  const [longest, setLongest] = useState("2");
  const [days, setDays] = useState("3");
  const [busy, setBusy] = useState(false);

  const useTemplate = () => {
    const id = saveRunPlan({ ...templateRunPlan(goal), status: "draft" });
    activateRunPlan(id);
    toast.success("Template run plan activated.");
  };

  const useAi = async () => {
    setBusy(true);
    try {
      const res = await planRunProgression({
        data: { goal, longestRunKm: Number(longest) || 0, daysPerWeek: Number(days) || 3 },
      });
      if (!res.ok) {
        toast.error(`AI unavailable (${res.error}). Template used instead — clearly labeled.`);
        useTemplate();
        return;
      }
      const data = res as { ok: true; title: string; weeks: RunWorkout[][] };
      const id = saveRunPlan({
        title: data.title,
        goal,
        weeks: data.weeks,
        currentWeek: 1,
        status: "draft",
        source: "ai",
      });
      activateRunPlan(id);
      toast.success("AI run plan drafted and activated. Review the weeks below.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {plan ? (
        <Panel
          title={`${plan.title} · Week ${plan.currentWeek} of ${plan.weeks.length}`}
          action={<SourceNote source={plan.source} />}
        >
          <div className="space-y-2">
            {(plan.weeks[plan.currentWeek - 1] ?? []).map((w, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
                <div>
                  <div className="text-sm font-medium">{w.title}</div>
                  <div className="text-xs text-muted-foreground">{w.day} · {w.detail}</div>
                </div>
                <StatusBadge status={RUN_TYPE_LABELS[w.type]} tone="muted" />
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {plan.currentWeek < plan.weeks.length ? (
              <Button size="sm" onClick={() => { advanceRunWeek(plan.id); toast.success(`Week ${plan.currentWeek + 1} unlocked.`); }}>
                Complete week → next
              </Button>
            ) : (
              <span className="font-mono text-[0.625rem] uppercase tracking-wider text-ok">Final week — finish strong</span>
            )}
          </div>
        </Panel>
      ) : (
        <EmptyState title="No active run plan" detail="Start a walk/run progression below — from Couch to 5K to a 10K base." />
      )}

      <Panel title="New run plan">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Goal">
            <Select value={goal} onChange={(e) => setGoal(e.target.value as typeof goal)}>
              <option value="5k">Run 5K</option>
              <option value="10k">Run 10K</option>
              <option value="habit">Build the habit</option>
            </Select>
          </Field>
          <Field label="Longest recent run (km)">
            <input type="number" min={0} step={0.5} className="engine-select" value={longest} onChange={(e) => setLongest(e.target.value)} />
          </Field>
          <Field label="Days per week">
            <Select value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
            </Select>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={useAi} disabled={busy}>{busy ? "Drafting…" : "Generate with AI"}</Button>
          <Button variant="outline" onClick={useTemplate}>Use template</Button>
        </div>
      </Panel>
    </div>
  );
}

function RunLog({ onViewRoute }: { onViewRoute: (session: RunSession) => void }) {
  const state = useForge();
  const logRun = useForge((s) => s.logRun);
  const [km, setKm] = useState("");
  const [min, setMin] = useState("");
  const [effort, setEffort] = useState("3");
  const [notes, setNotes] = useState("");

  const submit = () => {
    const distanceKm = Number(km);
    const durationMin = Number(min);
    if (!distanceKm || !durationMin) {
      toast.error("Enter distance and duration.");
      return;
    }
    logRun({
      date: new Date().toISOString(),
      distanceKm,
      durationMin,
      effort: Number(effort) as 1 | 2 | 3 | 4 | 5,
      notes: notes || undefined,
    });
    setKm(""); setMin(""); setNotes("");
    toast.success("Run logged. +15 XP.");
  };

  const totalKm = state.runSessions.reduce((n, r) => n + r.distanceKm, 0);
  const longest = Math.max(0, ...state.runSessions.map((r) => r.distanceKm));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Panel title="Total distance"><div className="font-mono text-2xl font-semibold">{totalKm.toFixed(1)} km</div></Panel>
        <Panel title="Longest run"><div className="font-mono text-2xl font-semibold">{longest.toFixed(1)} km</div></Panel>
        <Panel title="Runs logged"><div className="font-mono text-2xl font-semibold">{state.runSessions.length}</div></Panel>
      </div>

      <Panel title="Log a run">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Distance (km)">
            <input type="number" min={0} step={0.1} className="engine-select" value={km} onChange={(e) => setKm(e.target.value)} placeholder="3.5" />
          </Field>
          <Field label="Duration (min)">
            <input type="number" min={0} step={1} className="engine-select" value={min} onChange={(e) => setMin(e.target.value)} placeholder="32" />
          </Field>
          <Field label="Effort (1–5)">
            <Select value={effort} onChange={(e) => setEffort(e.target.value)}>
              {["1", "2", "3", "4", "5"].map((v) => <option key={v} value={v}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Notes">
            <input className="engine-select" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Felt smooth…" />
          </Field>
        </div>
        <Button className="mt-4" onClick={submit}>Log run</Button>
      </Panel>

      <div className="space-y-2">
        {state.runSessions.map((r) => (
          <div key={r.id} className="engine-card flex flex-wrap items-center justify-between gap-2 p-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                <span>
                  {r.distanceKm} km · {r.durationMin} min
                </span>
                {r.activityType ? (
                  <span className="font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                    {ACTIVITY_LABELS[r.activityType]}
                  </span>
                ) : null}
                {r.route && r.route.length >= 2 ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[0.625rem] text-ok">
                    <MapPin className="size-3" />
                    GPS · {r.route.length} pts
                  </span>
                ) : null}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {fmtDate(r.date)}
                {r.elevationGainM ? ` · +${r.elevationGainM}m elev` : ""}
                {r.calories ? ` · ${r.calories} kcal` : ""}
                {r.planRef ? ` · ${r.planRef}` : ""}
                {r.notes ? ` · ${r.notes}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">{pace(r.distanceKm, r.durationMin)}</span>
              {r.route && r.route.length >= 2 ? (
                <Button size="sm" variant="outline" onClick={() => onViewRoute(r)}>
                  <MapPin className="mr-1 size-3.5" />
                  View on Map
                </Button>
              ) : null}
            </div>
          </div>
        ))}
        {state.runSessions.length === 0 ? <EmptyState title="No runs yet" detail="Your first walk/run counts. Track it with GPS or log it above." /> : null}
      </div>
    </div>
  );
}
