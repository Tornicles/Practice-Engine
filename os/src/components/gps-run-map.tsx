import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import {
  Activity,
  BatteryCharging,
  Compass,
  Flag,
  Ghost,
  Layers,
  LocateFixed,
  Lock,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  Square,
  Timer,
  Unlock,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AvatarFigure } from "@/components/avatar";
import { Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import {
  ACTIVITY_LAYOUT_PRESETS,
  BATTERY_MODE_PROFILES,
  buildAudioCoachingCue,
  createActivitySession,
  evaluateAutoPause,
  getSportDefinition,
  haversineMetersWgs84,
  legacyPointsToRawSamples,
  runGpsQualityPipeline,
  SPORT_LIST,
  transitionActivityState,
  type ActivityLap,
  type ActivityLayoutPresetId,
  type ActivitySessionState,
  type ActivitySportType,
  type BatteryTrackingMode,
  type ProcessedGpsSample,
  type RawGpsSample,
} from "@/lib/activity-engine";
import {
  formatDurationHms,
  formatPace,
  generateSimulatedStep,
} from "@/lib/gps-tracker";
import {
  buildMultisportTemplate,
  computeDistanceToRouteMeters,
  evaluateGhostCompetitor,
  evaluateStructuredWorkoutStep,
  evaluateVirtualPacemaker,
  type MultisportLegRecord,
  type PacemakerStrategy,
  type SavedRouteRecord,
  type StructuredActivityWorkout,
} from "@/lib/sports-intelligence";
import { useForge } from "@/lib/store";
import type { GpsTrackPoint, RunSession } from "@/lib/types";
import { cn, uid } from "@/lib/utils";
import { speakCoach } from "@/lib/voice-coach";

const DEFAULT_CENTER = { lat: 37.7694, lng: -122.4862 };

type PolylineColorMode = "standard" | "pace" | "elevation";

function colorForSpeed(speedMs: number, isCycling: boolean): string {
  if (isCycling) {
    if (speedMs >= 9.5) return "#ef4444";
    if (speedMs >= 6.5) return "#F7B32B";
    return "#4fd18b";
  }
  if (speedMs >= 4.0) return "#ef4444";
  if (speedMs >= 2.8) return "#F7B32B";
  return "#4fd18b";
}

function colorForGradient(gradientPct: number | undefined): string {
  if (gradientPct === undefined) return "#22d3ee";
  if (gradientPct >= 4) return "#ef4444";
  if (gradientPct >= 1.5) return "#F7B32B";
  if (gradientPct <= -2) return "#38bdf8";
  return "#4fd18b";
}

/** Renders standard or metric-colored polylines on Google Maps without legacy APIs. */
function RoutePolyline({
  points,
  processed,
  colorMode = "standard",
  isCycling = false,
  color = "#F7B32B",
  dashed = false,
}: {
  points: { lat: number; lng: number }[];
  processed?: ProcessedGpsSample[];
  colorMode?: PolylineColorMode;
  isCycling?: boolean;
  color?: string;
  dashed?: boolean;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary("maps");

  useEffect(() => {
    if (!map || !mapsLib || points.length < 2) return;
    const polylines: { setMap: (target: null) => void }[] = [];

    if (colorMode !== "standard" && processed && processed.length >= 2 && !dashed) {
      // Bucket contiguous points to keep polyline count fast & clean
      const step = Math.max(1, Math.floor(processed.length / 45));
      for (let i = 0; i < processed.length - 1; i += step) {
        const end = Math.min(processed.length - 1, i + step);
        const seg = processed.slice(i, end + 1);
        if (seg.some((p, idx) => idx > 0 && p.afterGap)) continue;
        const sample = seg[seg.length - 1];
        const segColor =
          colorMode === "pace"
            ? colorForSpeed(sample.rollingSpeedMs, isCycling)
            : colorForGradient(sample.gradientPct);
        polylines.push(
          new mapsLib.Polyline({
            path: seg.map((p) => ({ lat: p.lat, lng: p.lng })),
            geodesic: true,
            strokeColor: segColor,
            strokeOpacity: 0.95,
            strokeWeight: 5,
            map,
          }),
        );
      }
    } else {
      const polylineOptions: Record<string, unknown> = {
        path: points.map((p) => ({ lat: p.lat, lng: p.lng })),
        geodesic: true,
        strokeColor: color,
        strokeOpacity: dashed ? 0 : 0.95,
        strokeWeight: dashed ? 3 : 5,
        map,
      };
      if (dashed) {
        polylineOptions.icons = [
          {
            icon: { path: "M 0,-1 0,1", strokeOpacity: 0.85, scale: 3, strokeColor: color },
            offset: "0",
            repeat: "14px",
          },
        ];
      }
      polylines.push(new mapsLib.Polyline(polylineOptions as ConstructorParameters<typeof mapsLib.Polyline>[0]));
    }

    return () => {
      for (const pl of polylines) pl.setMap(null);
    };
  }, [map, mapsLib, points, processed, colorMode, isCycling, color, dashed]);

  return null;
}

function MapCameraController({
  target,
  follow,
}: {
  target: { lat: number; lng: number } | null;
  follow: boolean;
}) {
  const map = useMap();
  useEffect(() => {
    if (!map || !target || !follow) return;
    map.panTo(target);
  }, [map, target, follow]);
  return null;
}

function ElevationPaceChart({ processed }: { processed: ProcessedGpsSample[] }) {
  if (processed.length < 3) return null;
  const maxDist = Math.max(1, processed[processed.length - 1].cumulativeDistanceM);
  const alts = processed.map((p) => p.smoothedAltM ?? p.altM ?? 40);
  const minAlt = Math.min(...alts);
  const maxAlt = Math.max(minAlt + 5, ...alts);
  const speeds = processed.map((p) => p.rollingSpeedMs);
  const maxSpeed = Math.max(2, ...speeds);

  const elevPoints = processed
    .map((p, idx) => {
      const x = (p.cumulativeDistanceM / maxDist) * 300;
      const y = 78 - ((alts[idx] - minAlt) / (maxAlt - minAlt)) * 64;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const speedPoints = processed
    .map((p) => {
      const x = (p.cumulativeDistanceM / maxDist) * 300;
      const y = 78 - (p.rollingSpeedMs / maxSpeed) * 64;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="engine-card p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="engine-kicker text-primary">Interactive Telemetry Profile (Elevation & Speed)</span>
        <span className="font-mono text-[0.625rem] text-muted-foreground">
          <span className="text-ok">■ Elevation ({Math.round(minAlt)}–{Math.round(maxAlt)}m)</span> ·{" "}
          <span className="text-primary">■ Speed (max {(maxSpeed * 3.6).toFixed(1)} km/h)</span>
        </span>
      </div>
      <svg viewBox="0 0 300 84" className="h-24 w-full" role="img" aria-label="Elevation and speed telemetry profile">
        <polyline fill="none" stroke="#4fd18b" strokeWidth="2" points={elevPoints} />
        <polyline fill="none" stroke="#F7B32B" strokeWidth="1.75" strokeDasharray="3 2" points={speedPoints} />
      </svg>
    </div>
  );
}

export interface GpsRunMapTrackerProps {
  replaySession?: RunSession | null;
  onClearReplay?: () => void;
  plannedRoute?: SavedRouteRecord | null;
  onClearPlannedRoute?: () => void;
  structuredWorkout?: StructuredActivityWorkout | null;
  onClearStructuredWorkout?: () => void;
  initialSportType?: ActivitySportType;
}

export function GpsRunMapTracker({
  replaySession,
  onClearReplay,
  plannedRoute,
  onClearPlannedRoute,
  structuredWorkout,
  onClearStructuredWorkout,
  initialSportType,
}: GpsRunMapTrackerProps) {
  const state = useForge();
  const logRun = useForge((s) => s.logRun);
  const saveRoute = useForge((s) => s.saveRoute);
  const updateSettings = useForge((s) => s.updateSettings);
  const setInProgressActivity = useForge((s) => s.setInProgressActivity);
  const startActiveSession = useForge((s) => s.startActiveSession);
  const pauseActiveSession = useForge((s) => s.pauseActiveSession);
  const resumeActiveSession = useForge((s) => s.resumeActiveSession);
  const endActiveSession = useForge((s) => s.endActiveSession);

  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? "";

  const [sportType, setSportType] = useState<ActivitySportType>(initialSportType ?? "outdoor_run");
  const [lifecycleState, setLifecycleState] = useState<ActivitySessionState>("ready");
  const [batteryMode, setBatteryMode] = useState<BatteryTrackingMode>(
    state.settings.defaultBatteryMode ?? "balanced",
  );
  const [autoPauseEnabled, setAutoPauseEnabled] = useState<boolean>(
    state.settings.autoPauseEnabled ?? true,
  );
  const [layoutPreset, setLayoutPreset] = useState<ActivityLayoutPresetId>(
    state.settings.activityLayoutPreset ?? "map_focus",
  );
  const [colorMode, setColorMode] = useState<PolylineColorMode>("standard");
  const [screenLocked, setScreenLocked] = useState(false);

  const [simMode, setSimMode] = useState(false);
  const [mapTypeId, setMapTypeId] = useState<"roadmap" | "satellite" | "terrain">("roadmap");
  const [followRunner, setFollowRunner] = useState(true);
  const [currentPos, setCurrentPos] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [rawSamples, setRawSamples] = useState<RawGpsSample[]>([]);
  const [laps, setLaps] = useState<ActivityLap[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [waypoint, setWaypoint] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>("Ready — select sport or tap Start GPS");
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);

  // Ghost & Virtual Pacemaker controls
  const [ghostSessionId, setGhostSessionId] = useState<string>("");
  const [pacemakerEnabled, setPacemakerEnabled] = useState(false);
  const [pacemakerStrategy, setPacemakerStrategy] = useState<PacemakerStrategy>("constant");
  const [pacemakerPaceSec, setPacemakerPaceSec] = useState(360); // 6:00/km
  const [pacemakerDistKm, setPacemakerDistKm] = useState(5);

  // Multisport legs
  const [multisportLegs, setMultisportLegs] = useState<MultisportLegRecord[]>([]);
  const [activeLegIdx, setActiveLegIdx] = useState(0);

  // Last completed summary card
  const [completedSummary, setCompletedSummary] = useState<RunSession | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const simStepRef = useRef(0);
  const simOriginRef = useRef(DEFAULT_CENTER);
  const sessionStartMonoRef = useRef(0);
  const announcedSplitsRef = useRef(0);
  const belowAutoPauseSecRef = useRef(0);
  const aboveAutoPauseSecRef = useRef(0);
  const offRouteWarnedRef = useRef(false);

  useEffect(() => {
    if (initialSportType) {
      setSportType(initialSportType);
      if (
        initialSportType === "triathlon" ||
        initialSportType === "duathlon" ||
        initialSportType === "brick_workout"
      ) {
        setMultisportLegs(
          buildMultisportTemplate(
            initialSportType === "brick_workout" ? "brick" : initialSportType,
          ),
        );
        setActiveLegIdx(0);
      }
    }
  }, [initialSportType]);

  const sportDef = getSportDefinition(sportType);
  const layout = ACTIVITY_LAYOUT_PRESETS[layoutPreset];
  const voiceEnabled = state.settings.voiceCoach !== false;
  const isTrackingActive =
    lifecycleState === "recording" ||
    lifecycleState === "manually_paused" ||
    lifecycleState === "automatically_paused" ||
    lifecycleState === "sensor_interrupted";

  const activeRawSamples = useMemo(() => {
    if (replaySession?.route?.length) return legacyPointsToRawSamples(replaySession.route);
    return rawSamples;
  }, [replaySession, rawSamples]);

  const pipeline = useMemo(() => {
    const modeProfile = BATTERY_MODE_PROFILES[batteryMode];
    return runGpsQualityPipeline(activeRawSamples, {
      sportType,
      maxAccuracyM: modeProfile.maxAccuracyM,
      minDisplacementM: modeProfile.minDisplacementM,
    });
  }, [activeRawSamples, batteryMode, sportType]);

  const activePoints: GpsTrackPoint[] = useMemo(
    () =>
      pipeline.processed.map((p) => ({
        lat: p.lat,
        lng: p.lng,
        alt: p.smoothedAltM ?? p.altM,
        accuracy: p.accuracyM,
        ts: p.wallClockMs,
      })),
    [pipeline.processed],
  );

  const effectiveElapsedSec = replaySession
    ? Math.round(replaySession.durationMin * 60)
    : elapsedSec;
  const effectiveMovingSec = replaySession
    ? replaySession.movingSec ?? Math.round(replaySession.durationMin * 60)
    : Math.max(pipeline.movingTimeSec, lifecycleState === "recording" ? elapsedSec : pipeline.movingTimeSec);
  const distanceKm = Math.round((pipeline.totalDistanceM / 1000) * 100) / 100;
  const calories = Math.round(
    sportDef.metBase * state.profile.weightKg * Math.max(effectiveMovingSec / 3600, 0),
  );
  const estimatedSteps =
    sportDef.category === "cycling" || sportDef.category === "swimming"
      ? 0
      : Math.round(distanceKm * (sportDef.category === "walking" || sportDef.category === "outdoor_trail" ? 1400 : 1280));

  // Ghost & Pacemaker live calculations
  const ghostSessions = useMemo(
    () => state.runSessions.filter((s) => s.route && s.route.length >= 4),
    [state.runSessions],
  );
  const ghostStatus = useMemo(() => {
    const ghost = ghostSessions.find((s) => s.id === ghostSessionId);
    if (!ghost?.route || !isTrackingActive) return null;
    return evaluateGhostCompetitor({
      ghostRoute: ghost.route,
      elapsedSec: effectiveElapsedSec,
      userDistanceM: pipeline.totalDistanceM,
    });
  }, [ghostSessionId, ghostSessions, isTrackingActive, effectiveElapsedSec, pipeline.totalDistanceM]);

  const pacemakerStatus = useMemo(() => {
    if (!pacemakerEnabled || !isTrackingActive) return null;
    return evaluateVirtualPacemaker({
      config: {
        enabled: true,
        strategy: pacemakerStrategy,
        targetDistanceKm: pacemakerDistKm,
        targetPaceSecPerKm: pacemakerPaceSec,
      },
      elapsedSec: effectiveElapsedSec,
      userDistanceM: pipeline.totalDistanceM,
    });
  }, [
    pacemakerEnabled,
    isTrackingActive,
    pacemakerStrategy,
    pacemakerDistKm,
    pacemakerPaceSec,
    effectiveElapsedSec,
    pipeline.totalDistanceM,
  ]);

  const structuredStatus = useMemo(() => {
    if (!structuredWorkout || !isTrackingActive) return null;
    return evaluateStructuredWorkoutStep(
      structuredWorkout,
      effectiveElapsedSec,
      pipeline.totalDistanceM,
    );
  }, [structuredWorkout, isTrackingActive, effectiveElapsedSec, pipeline.totalDistanceM]);

  const latestPoint = activePoints[activePoints.length - 1] ?? currentPos;
  const routeFollowStatus = useMemo(() => {
    if (!plannedRoute || plannedRoute.points.length < 2) return null;
    return computeDistanceToRouteMeters(latestPoint, plannedRoute.points);
  }, [latestPoint, plannedRoute]);

  // Off-route voice alert
  useEffect(() => {
    if (lifecycleState !== "recording" || !routeFollowStatus) return;
    if (routeFollowStatus.isOffRoute && !offRouteWarnedRef.current) {
      offRouteWarnedRef.current = true;
      const cue = buildAudioCoachingCue({
        trigger: "off_route",
        valueLabel: `${routeFollowStatus.distanceM} meters`,
      });
      speakCoach(cue.spokenText, { enabled: voiceEnabled, persona: state.settings.coachPersona });
      toast.warning(`Off planned route (${routeFollowStatus.distanceM}m away)`);
    } else if (!routeFollowStatus.isOffRoute) {
      offRouteWarnedRef.current = false;
    }
  }, [lifecycleState, routeFollowStatus, voiceEnabled, state.settings.coachPersona]);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  // Announce completed splits via Rule-Based Audio Coaching
  useEffect(() => {
    if (lifecycleState !== "recording" || replaySession) return;
    const fullSplits = pipeline.splits.filter((s) => !s.isPartial);
    if (fullSplits.length > announcedSplitsRef.current) {
      const latest = fullSplits[fullSplits.length - 1];
      announcedSplitsRef.current = fullSplits.length;
      const cue = buildAudioCoachingCue({
        trigger: "split_complete",
        valueLabel: `${latest.label}, pace ${formatPace(latest.paceSecPerKm)} per kilometer.`,
        units: state.settings.units,
      });
      speakCoach(cue.spokenText, { enabled: voiceEnabled, persona: state.settings.coachPersona });
      toast.success(`${latest.label} · ${formatPace(latest.paceSecPerKm)} /km`);
    }
  }, [pipeline.splits, lifecycleState, replaySession, voiceEnabled, state.settings.coachPersona, state.settings.units]);

  // Elapsed timer + incremental cold-start persistence + simulated GPS stepping + hysteresis auto-pause
  useEffect(() => {
    if (lifecycleState !== "recording" && lifecycleState !== "automatically_paused") return;
    const id = window.setInterval(() => {
      if (lifecycleState === "recording") {
        setElapsedSec((prev) => prev + 1);
      }

      if (simMode && lifecycleState === "recording") {
        simStepRef.current += 1;
        const now = Date.now();
        const pt = generateSimulatedStep(
          simOriginRef.current,
          simStepRef.current,
          sportDef.legacyKind,
          now,
        );
        const sample: RawGpsSample = {
          lat: pt.lat,
          lng: pt.lng,
          alt: pt.alt,
          accuracyM: pt.accuracy ?? 6,
          wallClockMs: now,
          monotonicMs: Math.max(0, now - sessionStartMonoRef.current),
          provider: "simulated",
        };
        setCurrentPos({ lat: pt.lat, lng: pt.lng });
        setAccuracyM(6);
        setRawSamples((prev) => {
          const next = [...prev, sample];
          // Incremental persistence every 5 samples for cold-start interruption recovery
          if (next.length % 5 === 0) {
            const curPersisted = useForge.getState().inProgressActivity;
            if (curPersisted) {
              setInProgressActivity({
                ...curPersisted,
                rawSamples: next.slice(-600),
                lastSavedWallClockMs: now,
              });
            }
          }
          return next;
        });
      } else if (!simMode && autoPauseEnabled && sportDef.gpsEnabled) {
        const recent = pipeline.processed.slice(-4).map((p) => p.instantSpeedMs);
        const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
        if (avg <= sportDef.autoPauseStopSpeedMs) {
          belowAutoPauseSecRef.current += 1;
          aboveAutoPauseSecRef.current = 0;
        } else if (avg >= sportDef.autoPauseResumeSpeedMs) {
          aboveAutoPauseSecRef.current += 1;
          belowAutoPauseSecRef.current = 0;
        }
        const evalRes = evaluateAutoPause({
          currentState: lifecycleState,
          autoPauseEnabled,
          sportType,
          recentSpeedsMs: recent,
          belowThresholdDurationSec: belowAutoPauseSecRef.current,
          aboveThresholdDurationSec: aboveAutoPauseSecRef.current,
        });
        if (evalRes.recommendedState !== "unchanged") {
          setLifecycleState(evalRes.recommendedState);
          const cue = buildAudioCoachingCue({
            trigger: evalRes.recommendedState === "automatically_paused" ? "auto_paused" : "auto_resumed",
          });
          speakCoach(cue.spokenText, { enabled: voiceEnabled, persona: state.settings.coachPersona });
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    lifecycleState,
    simMode,
    sportDef,
    sportType,
    autoPauseEnabled,
    pipeline.processed,
    setInProgressActivity,
    voiceEnabled,
    state.settings.coachPersona,
  ]);

  useEffect(() => stopWatch, [stopWatch]);

  const locateUser = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("Device GPS unavailable — enable Simulate to preview indoors.");
      toast.info("GPS unavailable in this browser.");
      return;
    }
    setLifecycleState("acquiring_gps");
    setGpsStatus("Acquiring GPS fix…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCurrentPos(next);
        simOriginRef.current = next;
        setAccuracyM(Math.round(pos.coords.accuracy));
        setFollowRunner(true);
        setLifecycleState("ready");
        setGpsStatus(`GPS locked · ±${Math.round(pos.coords.accuracy)}m`);
        toast.success("GPS location locked.");
      },
      (err) => {
        setLifecycleState("ready");
        setGpsStatus(`GPS permission denied/unavailable (${err.message}).`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    );
  }, []);

  const startTracking = useCallback(
    (forceSimulation?: boolean) => {
      onClearReplay?.();
      setCompletedSummary(null);
      const useSim = forceSimulation ?? simMode;
      const now = Date.now();

      if (!isTrackingActive) {
        setRawSamples([]);
        setLaps([]);
        setElapsedSec(0);
        simStepRef.current = 0;
        announcedSplitsRef.current = 0;
        sessionStartMonoRef.current = now;
        simOriginRef.current = plannedRoute?.points?.[0] ?? currentPos;
        if (
          sportType === "triathlon" ||
          sportType === "duathlon" ||
          sportType === "brick_workout"
        ) {
          setMultisportLegs(
            buildMultisportTemplate(sportType === "brick_workout" ? "brick" : sportType),
          );
          setActiveLegIdx(0);
        }
      }

      const persisted = createActivitySession({
        id: uid("act-gps"),
        sportType,
        batteryMode,
        autoPauseEnabled,
        isSimulated: useSim,
        nowWallClockMs: now,
        nowMonotonicMs: now,
        plannedRouteId: plannedRoute?.id,
        ghostActivityId: ghostSessionId || undefined,
      });
      const started = transitionActivityState(
        transitionActivityState(persisted, "ready", now, now).ok
          ? (transitionActivityState(persisted, "ready", now, now) as { ok: true; session: typeof persisted }).session
          : persisted,
        "recording",
        now,
        now,
      );

      if (!sportDef.gpsEnabled) {
        setSimMode(false);
        setLifecycleState("recording");
        setGpsStatus(`${sportDef.label} active (${sportDef.measurementHonestyNote})`);
        if (started.ok) setInProgressActivity(started.session);
        startActiveSession({
          kind: "gps",
          title: sportDef.label,
          routePath: "/run",
          routeTab: "gps",
        });
        speakCoach(`Starting ${sportDef.label}.`, { enabled: voiceEnabled, persona: state.settings.coachPersona });
        return;
      }

      if (useSim || typeof navigator === "undefined" || !navigator.geolocation) {
        setSimMode(true);
        const startPt = generateSimulatedStep(simOriginRef.current, simStepRef.current, sportDef.legacyKind, now);
        const firstSample: RawGpsSample = {
          lat: startPt.lat,
          lng: startPt.lng,
          alt: startPt.alt,
          accuracyM: 6,
          wallClockMs: now,
          monotonicMs: 0,
          provider: "simulated",
        };
        setCurrentPos({ lat: startPt.lat, lng: startPt.lng });
        setAccuracyM(6);
        setRawSamples((prev) => (prev.length ? prev : [firstSample]));
        setGpsStatus(`Demo Simulation active · ${sportDef.label} (${BATTERY_MODE_PROFILES[batteryMode].label})`);
        if (lifecycleState === "manually_paused" || lifecycleState === "automatically_paused") {
          resumeActiveSession();
        } else {
          startActiveSession({
            kind: "gps",
            title: `${sportDef.label} (Demo GPS)`,
            routePath: "/run",
            routeTab: "gps",
          });
        }
        if (started.ok) setInProgressActivity({ ...started.session, rawSamples: [firstSample] });
        setLifecycleState("recording");
        speakCoach(`Starting ${sportDef.label}. Demo GPS active.`, {
          enabled: voiceEnabled,
          persona: state.settings.coachPersona,
        });
        return;
      }

      setGpsStatus(`Live GPS · ${sportDef.label} (${BATTERY_MODE_PROFILES[batteryMode].label})`);
      if (lifecycleState === "manually_paused" || lifecycleState === "automatically_paused") {
        resumeActiveSession();
      } else {
        startActiveSession({
          kind: "gps",
          title: `${sportDef.label} GPS`,
          routePath: "/run",
          routeTab: "gps",
        });
      }
      if (started.ok) setInProgressActivity(started.session);
      setLifecycleState("recording");
      speakCoach(`Starting ${sportDef.label}. GPS tracking active.`, {
        enabled: voiceEnabled,
        persona: state.settings.coachPersona,
      });

      stopWatch();
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const ts = pos.timestamp || Date.now();
          const sample: RawGpsSample = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            alt: pos.coords.altitude,
            accuracyM: Math.round(pos.coords.accuracy),
            speedMs: pos.coords.speed,
            bearingDeg: pos.coords.heading,
            wallClockMs: ts,
            monotonicMs: Math.max(0, Date.now() - sessionStartMonoRef.current),
            provider: "gps",
          };
          setCurrentPos({ lat: sample.lat, lng: sample.lng });
          setAccuracyM(sample.accuracyM ?? null);
          setGpsStatus(`Live GPS · ±${sample.accuracyM ?? "?"}m`);
          setRawSamples((prev) => {
            const next = [...prev, sample];
            if (next.length % 5 === 0) {
              const curP = useForge.getState().inProgressActivity;
              if (curP) setInProgressActivity({ ...curP, rawSamples: next.slice(-600), lastSavedWallClockMs: Date.now() });
            }
            return next;
          });
        },
        (err) => {
          setLifecycleState("sensor_interrupted");
          setGpsStatus(`GPS signal interrupted (${err.message}).`);
          const cue = buildAudioCoachingCue({ trigger: "gps_lost" });
          speakCoach(cue.spokenText, { enabled: voiceEnabled, persona: state.settings.coachPersona });
        },
        {
          enableHighAccuracy: batteryMode === "max_accuracy" || batteryMode === "balanced",
          maximumAge: BATTERY_MODE_PROFILES[batteryMode].intervalMs,
          timeout: 15000,
        },
      );
    },
    [
      autoPauseEnabled,
      batteryMode,
      currentPos,
      ghostSessionId,
      isTrackingActive,
      lifecycleState,
      onClearReplay,
      plannedRoute,
      resumeActiveSession,
      setInProgressActivity,
      simMode,
      sportDef,
      sportType,
      startActiveSession,
      state.settings.coachPersona,
      stopWatch,
      voiceEnabled,
    ],
  );

  const pauseTracking = useCallback(() => {
    stopWatch();
    setLifecycleState("manually_paused");
    pauseActiveSession();
    setGpsStatus("Manually paused (auto-resume locked until you tap Resume)");
    speakCoach("Activity paused.", { enabled: voiceEnabled, persona: state.settings.coachPersona });
  }, [pauseActiveSession, stopWatch, voiceEnabled, state.settings.coachPersona]);

  const markManualLap = useCallback(() => {
    const prevLap = laps[laps.length - 1];
    const startSec = prevLap ? prevLap.endElapsedSec : 0;
    const prevDist = laps.reduce((sum, l) => sum + l.distanceM, 0);
    const lapDistM = Math.max(0, Math.round(pipeline.totalDistanceM - prevDist));
    const durSec = Math.max(1, elapsedSec - startSec);
    const pace = lapDistM >= 20 ? Math.round((durSec / lapDistM) * 1000) : null;
    const nextLap: ActivityLap = {
      lapNumber: laps.length + 1,
      kind: "manual",
      label: `Lap ${laps.length + 1}`,
      startElapsedSec: startSec,
      endElapsedSec: elapsedSec,
      durationSec: durSec,
      distanceM: lapDistM,
      avgPaceSecPerKm: pace,
      avgSpeedKmh: Math.round((lapDistM / durSec) * 3.6 * 10) / 10,
      elevationGainM: 0,
    };
    setLaps((prev) => [...prev, nextLap]);
    const cue = buildAudioCoachingCue({
      trigger: "lap_marked",
      valueLabel: `Lap ${nextLap.lapNumber}, ${lapDistM} meters in ${durSec} seconds.`,
    });
    speakCoach(cue.spokenText, { enabled: voiceEnabled, persona: state.settings.coachPersona });
    toast.success(`Lap ${nextLap.lapNumber} marked (${lapDistM}m · ${durSec}s).`);
  }, [elapsedSec, laps, pipeline.totalDistanceM, state.settings.coachPersona, voiceEnabled]);

  const advanceMultisportLeg = useCallback(() => {
    if (activeLegIdx >= multisportLegs.length - 1) return;
    setMultisportLegs((prev) =>
      prev.map((leg, i) =>
        i === activeLegIdx
          ? { ...leg, durationSec: Math.max(1, elapsedSec), distanceM: Math.round(pipeline.totalDistanceM) }
          : leg,
      ),
    );
    const nextIdx = activeLegIdx + 1;
    setActiveLegIdx(nextIdx);
    const nextLeg = multisportLegs[nextIdx];
    toast.success(`Transitioned to ${nextLeg.label}.`);
    speakCoach(`Starting ${nextLeg.label}.`, { enabled: voiceEnabled, persona: state.settings.coachPersona });
  }, [activeLegIdx, elapsedSec, multisportLegs, pipeline.totalDistanceM, state.settings.coachPersona, voiceEnabled]);

  const resetTracking = useCallback(() => {
    stopWatch();
    setLifecycleState("ready");
    endActiveSession();
    setInProgressActivity(null);
    setRawSamples([]);
    setLaps([]);
    setElapsedSec(0);
    simStepRef.current = 0;
    announcedSplitsRef.current = 0;
    setWaypoint(null);
    setGpsStatus("Ready — select sport or tap Start GPS");
    onClearReplay?.();
  }, [endActiveSession, onClearReplay, setInProgressActivity, stopWatch]);

  const saveActivity = useCallback(() => {
    stopWatch();
    endActiveSession();
    setInProgressActivity(null);
    const durationMin = Math.max(1, Math.round((elapsedSec / 60) * 10) / 10);
    const safeDistKm = Math.max(sportDef.gpsEnabled ? 0.05 : 0, distanceKm);
    const legacySplits = pipeline.splits
      .filter((s) => !s.isPartial)
      .map((s) => ({
        km: s.index,
        splitSec: s.splitSec,
        paceSecPerKm: s.paceSecPerKm,
        lat: s.lat,
        lng: s.lng,
      }));
    const sessionInput: Omit<RunSession, "id"> = {
      date: new Date().toISOString(),
      distanceKm: safeDistKm,
      durationMin,
      movingSec: effectiveMovingSec,
      elapsedSec,
      effort: 3,
      activityType: sportDef.legacyKind,
      sportType,
      elevationGainM: pipeline.elevationGainM,
      elevationLossM: pipeline.elevationLossM,
      calories,
      route: activePoints.length >= 2 ? activePoints : undefined,
      splits: legacySplits.length ? legacySplits : undefined,
      laps: laps.length ? laps : undefined,
      multisportLegs: multisportLegs.length ? multisportLegs : undefined,
      provenance: simMode ? "simulated_demo" : sportDef.gpsEnabled ? "device_gps" : "manual",
      planRef: `GPS ${sportDef.label}`,
      notes: simMode
        ? `${sportDef.label} tracked (Demo Simulation · GPS quality ${pipeline.qualityScorePct}%)`
        : `${sportDef.label} tracked (GPS quality ${pipeline.qualityScorePct}%)`,
    };
    const newId = logRun(sessionInput);
    setCompletedSummary({ ...sessionInput, id: newId });
    speakCoach(
      `${sportDef.label} saved. ${safeDistKm.toFixed(2)} kilometers in ${durationMin} minutes.`,
      { enabled: voiceEnabled, persona: state.settings.coachPersona },
    );
    toast.success(`${sportDef.label} saved (+15 XP · ${safeDistKm.toFixed(2)} km).`);
    setLifecycleState("completed");
    setRawSamples([]);
    setLaps([]);
    setElapsedSec(0);
    simStepRef.current = 0;
    announcedSplitsRef.current = 0;
  }, [
    activePoints,
    calories,
    distanceKm,
    effectiveMovingSec,
    elapsedSec,
    endActiveSession,
    laps,
    logRun,
    multisportLegs,
    pipeline.elevationGainM,
    pipeline.elevationLossM,
    pipeline.qualityScorePct,
    pipeline.splits,
    setInProgressActivity,
    simMode,
    sportDef,
    sportType,
    state.settings.coachPersona,
    stopWatch,
    voiceEnabled,
  ]);

  // Recover interrupted activity persisted across cold start
  const recoveringSession =
    state.inProgressActivity && state.inProgressActivity.state === "recovering"
      ? state.inProgressActivity
      : null;

  const handleResumeRecovered = () => {
    if (!recoveringSession) return;
    setSportType(recoveringSession.sportType);
    setBatteryMode(recoveringSession.batteryMode);
    setRawSamples(recoveringSession.rawSamples);
    setLaps(recoveringSession.laps);
    setSimMode(recoveringSession.isSimulated);
    const spanSec =
      recoveringSession.rawSamples.length >= 2
        ? Math.max(
            1,
            Math.round(
              (recoveringSession.rawSamples[recoveringSession.rawSamples.length - 1].monotonicMs -
                recoveringSession.rawSamples[0].monotonicMs) /
                1000,
            ),
          )
        : 10;
    setElapsedSec(spanSec);
    setLifecycleState("manually_paused");
    setInProgressActivity({ ...recoveringSession, state: "manually_paused" });
    toast.success("Recovered interrupted GPS session. Tap Resume or Finish & Save.");
  };

  // Global voice commands
  useEffect(() => {
    const onVoice = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type: string }>).detail;
      if (!detail) return;
      if (detail.type === "start_run" || detail.type === "resume_session") startTracking();
      else if (detail.type === "pause_session" && lifecycleState === "recording") pauseTracking();
      else if (detail.type === "stop_session") {
        if (isTrackingActive && (rawSamples.length >= 2 || elapsedSec >= 5)) saveActivity();
        else resetTracking();
      }
    };
    window.addEventListener("forge-voice-command", onVoice);
    return () => window.removeEventListener("forge-voice-command", onVoice);
  }, [elapsedSec, isTrackingActive, lifecycleState, pauseTracking, rawSamples.length, resetTracking, saveActivity, startTracking]);

  const mapCenter = replaySession?.route?.[replaySession.route.length - 1]
    ? {
        lat: replaySession.route[replaySession.route.length - 1].lat,
        lng: replaySession.route[replaySession.route.length - 1].lng,
      }
    : latestPoint;

  const startPoint = activePoints[0] ?? null;
  const waypointDistanceKm = useMemo(() => {
    if (!waypoint) return null;
    return Math.round((haversineMetersWgs84(latestPoint, waypoint) / 1000) * 100) / 100;
  }, [latestPoint, waypoint]);

  const rejectedTotal =
    pipeline.rejectionSummary.poor_accuracy +
    pipeline.rejectionSummary.impossible_speed +
    pipeline.rejectionSummary.impossible_acceleration +
    pipeline.rejectionSummary.invalid_coordinates;

  const renderMetricTile = (field: string) => {
    const big = layout.largeText;
    const valClass = cn(
      "mt-1 font-mono font-semibold tabular-nums",
      big ? "text-2xl sm:text-3xl" : "text-lg",
    );
    switch (field) {
      case "distance":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Distance</div>
            <div className={cn(valClass, "text-primary")}>
              {distanceKm.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">km</span>
            </div>
          </div>
        );
      case "moving_time":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Moving Time</div>
            <div className={valClass}>{formatDurationHms(effectiveMovingSec)}</div>
          </div>
        );
      case "elapsed_time":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Elapsed Time</div>
            <div className={valClass}>{formatDurationHms(effectiveElapsedSec)}</div>
          </div>
        );
      case "current_pace":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Rolling Pace</div>
            <div className={valClass}>
              {formatPace(pipeline.currentRollingPaceSecPerKm)}{" "}
              <span className="text-xs font-normal text-muted-foreground">/km</span>
            </div>
          </div>
        );
      case "avg_pace":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Avg Pace</div>
            <div className={valClass}>
              {formatPace(pipeline.movingPaceSecPerKm)}{" "}
              <span className="text-xs font-normal text-muted-foreground">/km</span>
            </div>
          </div>
        );
      case "current_speed":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Speed</div>
            <div className={valClass}>
              {(pipeline.currentRollingSpeedMs * 3.6).toFixed(1)}{" "}
              <span className="text-xs font-normal text-muted-foreground">km/h</span>
            </div>
          </div>
        );
      case "avg_speed":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Avg Speed</div>
            <div className={valClass}>
              {(pipeline.movingSpeedMs * 3.6).toFixed(1)}{" "}
              <span className="text-xs font-normal text-muted-foreground">km/h</span>
            </div>
          </div>
        );
      case "elevation_gain":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Ascent</div>
            <div className={cn(valClass, "text-ok")}>
              +{pipeline.elevationGainM} <span className="text-xs font-normal text-muted-foreground">m</span>
            </div>
          </div>
        );
      case "elevation_loss":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Descent</div>
            <div className={valClass}>
              -{pipeline.elevationLossM} <span className="text-xs font-normal text-muted-foreground">m</span>
            </div>
          </div>
        );
      case "gradient":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Avg Grade</div>
            <div className={valClass}>
              {pipeline.avgGradientPct !== null ? `${pipeline.avgGradientPct}%` : "—"}
            </div>
          </div>
        );
      case "heart_rate":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Heart Rate</div>
            <div className={valClass}>
              <span className="text-xs text-muted-foreground">No BLE HR</span>
            </div>
          </div>
        );
      case "power":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Power</div>
            <div className={valClass}>
              <span className="text-xs text-muted-foreground">No BLE Meter</span>
            </div>
          </div>
        );
      case "cadence":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Cadence</div>
            <div className={valClass}>
              <span className="text-xs text-muted-foreground">Sensor req.</span>
            </div>
          </div>
        );
      case "lap_pace":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Last Lap</div>
            <div className={valClass}>
              {laps.length ? formatPace(laps[laps.length - 1].avgPaceSecPerKm) : "—"}
            </div>
          </div>
        );
      case "steps":
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Est. Steps</div>
            <div className={cn(valClass, "text-info")}>{estimatedSteps.toLocaleString("en-US")}</div>
          </div>
        );
      default:
        return (
          <div key={field} className="engine-card p-3">
            <div className="engine-kicker">Est. Calories</div>
            <div className={valClass}>
              {calories} <span className="text-xs font-normal text-muted-foreground">kcal</span>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Interrupted Activity Cold-Start Recovery Banner */}
      {recoveringSession && !isTrackingActive ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warn/60 bg-warn/10 px-3.5 py-2.5 text-xs">
          <div>
            <span className="font-semibold text-warn">Interrupted GPS Activity Detected:</span>{" "}
            <span className="text-foreground">
              {getSportDefinition(recoveringSession.sportType).label} · {recoveringSession.rawSamples.length} preserved GPS samples
            </span>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={handleResumeRecovered}>
              Recover Session
            </Button>
            <Button size="sm" variant="outline" onClick={() => setInProgressActivity(null)}>
              Discard
            </Button>
          </div>
        </div>
      ) : null}

      {/* Activity Preparation Bar: 30+ Sport Selector, Battery Mode, Layout Preset, Auto-Pause, Voice, Sim */}
      <div className="engine-card space-y-2.5 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Activity sport type"
              value={sportType}
              disabled={isTrackingActive}
              onChange={(e) => {
                const next = e.target.value as ActivitySportType;
                setSportType(next);
                if (next === "road_cycling" || next === "mountain_biking" || next === "gravel_cycling") {
                  setLayoutPreset("cycling");
                } else if (next === "hiking" || next === "trail_run") {
                  setLayoutPreset("hiking");
                }
              }}
              className="!h-9 !w-auto min-w-[175px] text-xs font-medium"
            >
              {SPORT_LIST.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.label} ({sp.category.replace(/_/g, " ")})
                </option>
              ))}
            </Select>

            <Select
              aria-label="Battery tracking mode"
              value={batteryMode}
              onChange={(e) => {
                const m = e.target.value as BatteryTrackingMode;
                setBatteryMode(m);
                updateSettings({ defaultBatteryMode: m });
              }}
              className="!h-9 !w-auto text-xs"
            >
              {(Object.keys(BATTERY_MODE_PROFILES) as BatteryTrackingMode[]).map((k) => (
                <option key={k} value={k}>
                  {BATTERY_MODE_PROFILES[k].label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Live metric layout preset"
              value={layoutPreset}
              onChange={(e) => {
                const p = e.target.value as ActivityLayoutPresetId;
                setLayoutPreset(p);
                updateSettings({ activityLayoutPreset: p });
              }}
              className="!h-9 !w-auto text-xs"
            >
              {(Object.keys(ACTIVITY_LAYOUT_PRESETS) as ActivityLayoutPresetId[]).map((k) => (
                <option key={k} value={k}>
                  Layout: {ACTIVITY_LAYOUT_PRESETS[k].label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge
              status={lifecycleState.replace(/_/g, " ")}
              tone={
                lifecycleState === "recording"
                  ? "ok"
                  : lifecycleState === "manually_paused" || lifecycleState === "automatically_paused"
                    ? "gold"
                    : "muted"
              }
            />

            <button
              type="button"
              onClick={() => {
                const next = !autoPauseEnabled;
                setAutoPauseEnabled(next);
                updateSettings({ autoPauseEnabled: next });
              }}
              aria-pressed={autoPauseEnabled}
              className={cn(
                "min-h-[34px] rounded-md border px-2.5 text-xs font-medium",
                autoPauseEnabled ? "border-ok/50 bg-ok/10 text-ok" : "border-border text-muted-foreground",
              )}
            >
              Auto-Pause {autoPauseEnabled ? "On" : "Off"}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                updateSettings({ voiceCoach: next });
                if (next) speakCoach("Voice coach on.", { enabled: true, persona: state.settings.coachPersona });
              }}
              aria-label={voiceEnabled ? "Mute GPS voice coach" : "Enable GPS voice coach"}
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1 rounded-md border px-2.5 text-xs font-medium",
                voiceEnabled ? "border-primary/50 bg-primary/10 text-primary" : "border-border text-muted-foreground",
              )}
            >
              {voiceEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
              Voice
            </button>

            <button
              type="button"
              onClick={() => setSimMode((v) => !v)}
              aria-pressed={simMode}
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1 rounded-md border px-2.5 text-xs font-medium",
                simMode ? "border-info/60 bg-info/15 text-info" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <Compass className="size-3.5" />
              {simMode ? "Sim GPS On" : "Simulate"}
            </button>
          </div>
        </div>

        {/* Sport Measurement Honesty & Optional Ghost / Pacemaker Config */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-[0.6875rem] text-muted-foreground">
          <span>
            <strong className="text-foreground">{sportDef.label}:</strong> {sportDef.measurementHonestyNote}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Ghost competitor activity"
              value={ghostSessionId}
              onChange={(e) => setGhostSessionId(e.target.value)}
              className="!h-7 !w-auto text-[0.6875rem]"
            >
              <option value="">Ghost: Off</option>
              {ghostSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  Ghost: {s.distanceKm} km ({s.durationMin}m)
                </option>
              ))}
            </Select>

            <button
              type="button"
              onClick={() => setPacemakerEnabled((v) => !v)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded border px-2 text-[0.6875rem]",
                pacemakerEnabled ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground",
              )}
            >
              <Timer className="size-3" />
              Pacemaker {pacemakerEnabled ? `${formatPace(pacemakerPaceSec)}/km` : "Off"}
            </button>
          </div>
        </div>

        {pacemakerEnabled ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-primary/5 p-2 text-xs">
            <span className="font-mono text-[0.6875rem] uppercase text-primary">Virtual Pacemaker</span>
            <Select
              aria-label="Pacemaker strategy"
              value={pacemakerStrategy}
              onChange={(e) => setPacemakerStrategy(e.target.value as PacemakerStrategy)}
              className="!h-7 !w-auto text-xs"
            >
              <option value="constant">Constant Pace</option>
              <option value="negative_split">Negative Split</option>
              <option value="positive_split">Positive Split</option>
            </Select>
            <label className="flex items-center gap-1 text-[0.6875rem]">
              Target sec/km:
              <input
                type="number"
                min={180}
                max={720}
                step={10}
                value={pacemakerPaceSec}
                onChange={(e) => setPacemakerPaceSec(Number(e.target.value) || 360)}
                className="engine-select !h-7 !w-20"
              />
            </label>
            <label className="flex items-center gap-1 text-[0.6875rem]">
              Dist (km):
              <input
                type="number"
                min={1}
                max={42.2}
                step={0.5}
                value={pacemakerDistKm}
                onChange={(e) => setPacemakerDistKm(Number(e.target.value) || 5)}
                className="engine-select !h-7 !w-16"
              />
            </label>
          </div>
        ) : null}
      </div>

      {/* Active Planned Route / Structured Workout / Ghost / Pacemaker / Replay Status Strips */}
      {plannedRoute ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-info/40 bg-info/10 px-3 py-2 text-xs">
          <div>
            <span className="font-semibold text-foreground">Following Planned Route:</span>{" "}
            {plannedRoute.name} ({plannedRoute.distanceKm} km)
            {routeFollowStatus ? (
              <span className={cn("ml-2 font-mono", routeFollowStatus.isOffRoute ? "text-destructive font-semibold" : "text-ok")}>
                · {routeFollowStatus.isOffRoute ? `OFF ROUTE (${routeFollowStatus.distanceM}m)` : `On route (±${routeFollowStatus.distanceM}m)`}
              </span>
            ) : null}
          </div>
          {onClearPlannedRoute ? (
            <Button size="sm" variant="outline" onClick={onClearPlannedRoute}>
              Clear Route
            </Button>
          ) : null}
        </div>
      ) : null}

      {structuredWorkout ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
          <div>
            <span className="font-semibold text-foreground">Structured Workout:</span> {structuredWorkout.name}
            {structuredStatus ? (
              <span className="ml-2 font-mono text-primary">
                · Step {structuredStatus.stepIndex + 1}/{structuredWorkout.steps.length}: {structuredStatus.step.label} ({structuredStatus.remainingLabel})
              </span>
            ) : null}
          </div>
          {onClearStructuredWorkout ? (
            <Button size="sm" variant="outline" onClick={onClearStructuredWorkout}>
              Exit Workout
            </Button>
          ) : null}
        </div>
      ) : null}

      {ghostStatus || pacemakerStatus ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {ghostStatus ? (
            <div className="flex items-center justify-between rounded-md border border-border bg-background/70 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <Ghost className="size-3.5" /> Ghost Competitor
              </span>
              <span className={cn("font-mono font-semibold", ghostStatus.deltaMeters >= 0 ? "text-ok" : "text-warn")}>
                {ghostStatus.statusLabel}
              </span>
            </div>
          ) : null}
          {pacemakerStatus ? (
            <div className="flex items-center justify-between rounded-md border border-border bg-background/70 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-info">
                <Timer className="size-3.5" /> Virtual Pacemaker
              </span>
              <span className={cn("font-mono font-semibold", pacemakerStatus.deltaSeconds >= 0 ? "text-ok" : "text-warn")}>
                {pacemakerStatus.statusLabel}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {replaySession ? (
        <div className="flex items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-xs">
          <div>
            <span className="font-semibold text-foreground">Replaying saved GPS route:</span>{" "}
            <span className="text-muted-foreground">
              {replaySession.distanceKm} km · {replaySession.durationMin} min ({replaySession.route?.length ?? 0} GPS points)
            </span>
          </div>
          <Button size="sm" variant="outline" onClick={onClearReplay}>
            Back to live GPS
          </Button>
        </div>
      ) : null}

      {/* Interactive Google Maps Viewport (hidden in Stats Focus / Outdoor Large / Battery Saver presets) */}
      {layout.showMap ? (
        <div className="relative overflow-hidden rounded-lg border border-border bg-[#0d1117]">
          {apiKey && !mapLoadError ? (
            <div className="h-[310px] w-full sm:h-[370px]" data-testid="google-map-container">
              <APIProvider
                apiKey={apiKey}
                libraries={["marker", "maps"]}
                language="en"
                region="US"
                onError={() => setMapLoadError("Unable to load Google Maps tiles.")}
              >
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  colorScheme="DARK"
                  defaultCenter={mapCenter}
                  defaultZoom={15}
                  mapTypeId={mapTypeId}
                  gestureHandling="greedy"
                  disableDefaultUI
                  internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
                  onDragstart={() => setFollowRunner(false)}
                  onClick={(ev) => {
                    if (screenLocked) return;
                    const ll = ev.detail.latLng;
                    if (!ll) return;
                    setWaypoint({ lat: ll.lat, lng: ll.lng });
                  }}
                >
                  <MapCameraController target={mapCenter} follow={followRunner} />

                  {/* Planned route guide */}
                  {plannedRoute && plannedRoute.points.length >= 2 ? (
                    <RoutePolyline points={plannedRoute.points} color="#22d3ee" dashed />
                  ) : null}

                  {/* Live recorded GPS track polyline with optional pace/elevation color-coding */}
                  {activePoints.length >= 2 ? (
                    <RoutePolyline
                      points={activePoints}
                      processed={pipeline.processed}
                      colorMode={colorMode}
                      isCycling={sportDef.category === "cycling"}
                      color="#F7B32B"
                    />
                  ) : null}

                  {waypoint ? (
                    <RoutePolyline points={[latestPoint, waypoint]} color="#22d3ee" dashed />
                  ) : null}

                  {startPoint && activePoints.length >= 2 ? (
                    <AdvancedMarker position={{ lat: startPoint.lat, lng: startPoint.lng }} title="Start">
                      <Pin background="#4fd18b" borderColor="#113825" glyphColor="#0b0d10" scale={0.85} />
                    </AdvancedMarker>
                  ) : null}

                  {pipeline.splits
                    .filter((s) => !s.isPartial)
                    .map((sp) => (
                      <AdvancedMarker key={sp.index} position={{ lat: sp.lat, lng: sp.lng }} title={sp.label}>
                        <div className="rounded-full border border-primary bg-[#0d1117]/95 px-1.5 py-0.5 font-mono text-[0.625rem] font-bold text-primary shadow">
                          {sp.index}K
                        </div>
                      </AdvancedMarker>
                    ))}

                  {waypoint ? (
                    <AdvancedMarker position={waypoint} title="Target waypoint">
                      <Pin background="#22d3ee" borderColor="#0f3d47" glyphColor="#0b0d10" scale={0.9} />
                    </AdvancedMarker>
                  ) : null}

                  <AdvancedMarker position={{ lat: latestPoint.lat, lng: latestPoint.lng }} title="Current location">
                    <div className="relative flex items-center justify-center">
                      <span
                        className={cn(
                          "absolute size-12 rounded-full bg-primary/25",
                          lifecycleState === "recording" && "animate-ping",
                        )}
                      />
                      <div className="relative rounded-full bg-[#0d1117] p-0.5 shadow-lg">
                        <AvatarFigure spec={state.profile.avatar} stage={state.avatar.stage} size={34} />
                      </div>
                    </div>
                  </AdvancedMarker>
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            <div className="flex h-[310px] w-full flex-col items-center justify-center gap-2 p-6 text-center sm:h-[370px]">
              <MapPin className="size-6 text-primary" />
              <div className="text-sm font-semibold">
                {mapLoadError ? "Map temporarily unavailable" : "Google Maps key not configured"}
              </div>
              <p className="max-w-xs text-xs text-muted-foreground">
                {mapLoadError ?? "Configure VITE_GOOGLE_MAPS_API_KEY to render live interactive Google Maps."}
              </p>
            </div>
          )}

          {/* Floating Map Controls */}
          <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
            <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-[#0d1117]/90 px-2.5 py-1.5 font-mono text-[0.625rem] text-foreground backdrop-blur-sm">
              <span
                className={cn(
                  "size-2 rounded-full",
                  lifecycleState === "recording"
                    ? "bg-ok animate-pulse"
                    : lifecycleState === "manually_paused" || lifecycleState === "automatically_paused"
                      ? "bg-warn"
                      : "bg-muted-foreground",
                )}
              />
              <span className="max-w-[205px] truncate">{gpsStatus}</span>
            </div>

            <div className="pointer-events-auto flex flex-col gap-1.5">
              <button
                type="button"
                onClick={locateUser}
                aria-label="Locate my GPS position"
                title="Locate me"
                className="grid size-9 place-items-center rounded-md border border-border/80 bg-[#0d1117]/90 text-foreground backdrop-blur-sm hover:border-primary/60 hover:text-primary"
              >
                <LocateFixed className="size-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setMapTypeId((prev) =>
                    prev === "roadmap" ? "satellite" : prev === "satellite" ? "terrain" : "roadmap",
                  )
                }
                aria-label={`Switch map layer (current: ${mapTypeId})`}
                title={`Layer: ${mapTypeId}`}
                className="grid size-9 place-items-center rounded-md border border-border/80 bg-[#0d1117]/90 text-foreground backdrop-blur-sm hover:border-primary/60 hover:text-primary"
              >
                <Layers className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setFollowRunner(true)}
                aria-label="Center map on athlete"
                title="Follow athlete"
                className={cn(
                  "grid size-9 place-items-center rounded-md border bg-[#0d1117]/90 backdrop-blur-sm",
                  followRunner ? "border-primary/70 text-primary" : "border-border/80 text-muted-foreground",
                )}
              >
                <Navigation className="size-4" />
              </button>
            </div>
          </div>

          {/* Unobstructed Map Footer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-[#0d1117] px-3 py-2 font-mono text-[0.625rem] text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              {waypoint && waypointDistanceKm !== null ? (
                <span className="inline-flex items-center gap-1.5 text-info">
                  <Flag className="size-3" />
                  Target: {waypointDistanceKm.toFixed(2)} km
                  <button type="button" onClick={() => setWaypoint(null)} className="ml-1 underline hover:text-foreground">
                    Clear
                  </button>
                </span>
              ) : (
                <span>{mapTypeId.toUpperCase()} · Tap map for waypoint</span>
              )}
              <button
                type="button"
                onClick={() =>
                  setColorMode((c) => (c === "standard" ? "pace" : c === "pace" ? "elevation" : "standard"))
                }
                className="rounded border border-border px-1.5 py-0.5 text-foreground hover:border-primary"
              >
                Track Color: {colorMode}
              </button>
            </div>
            <div className="flex items-center gap-2">
              {rejectedTotal > 0 || pipeline.gaps.length > 0 ? (
                <span className="tabular-nums text-warn">
                  Filtered {rejectedTotal} outlier{rejectedTotal === 1 ? "" : "s"}
                  {pipeline.gaps.length > 0 ? ` · ${pipeline.gaps.length} gap` : ""}
                </span>
              ) : null}
              {accuracyM !== null ? <span className="tabular-nums text-ok">GPS ±{accuracyM}m</span> : null}
              <span className="tabular-nums">Quality {pipeline.qualityScorePct}%</span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Customizable Live Telemetry HUD Grid */}
      <div
        className={cn(
          "grid gap-2.5",
          layout.largeText ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
        )}
      >
        {layout.metrics.map((m) => renderMetricTile(m))}
      </div>

      {/* Primary Action Controls + Screen Lock + Lap + Multisport Leg */}
      {!replaySession ? (
        <div className="engine-card flex flex-wrap items-center justify-between gap-2.5 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {!isTrackingActive ? (
              <>
                <Button type="button" onClick={() => startTracking(false)}>
                  <Play className="mr-1.5 size-4" />
                  Start {sportDef.shortLabel}
                </Button>
                {sportDef.gpsEnabled ? (
                  <Button type="button" variant="outline" onClick={() => startTracking(true)}>
                    <Activity className="mr-1.5 size-4" />
                    Demo GPS Route
                  </Button>
                ) : null}
              </>
            ) : lifecycleState === "recording" ? (
              <>
                <Button type="button" variant="outline" disabled={screenLocked} onClick={pauseTracking}>
                  <Pause className="mr-1.5 size-4" />
                  Pause
                </Button>
                <Button type="button" variant="outline" disabled={screenLocked} onClick={markManualLap}>
                  <Flag className="mr-1.5 size-4" />
                  Lap ({laps.length + 1})
                </Button>
                {multisportLegs.length > 0 && activeLegIdx < multisportLegs.length - 1 ? (
                  <Button type="button" variant="outline" disabled={screenLocked} onClick={advanceMultisportLeg}>
                    Next Leg → {multisportLegs[activeLegIdx + 1]?.label}
                  </Button>
                ) : null}
                <Button type="button" disabled={screenLocked} onClick={saveActivity}>
                  <Save className="mr-1.5 size-4" />
                  Finish & Save
                </Button>
              </>
            ) : (
              <>
                <Button type="button" disabled={screenLocked} onClick={() => startTracking(simMode)}>
                  <Play className="mr-1.5 size-4" />
                  Resume
                </Button>
                <Button type="button" variant="outline" disabled={screenLocked} onClick={saveActivity}>
                  <Square className="mr-1.5 size-3.5" />
                  Finish & Save
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isTrackingActive ? (
              <Button
                type="button"
                size="sm"
                variant={screenLocked ? "default" : "outline"}
                onClick={() => setScreenLocked((l) => !l)}
              >
                {screenLocked ? <Unlock className="mr-1 size-3.5" /> : <Lock className="mr-1 size-3.5" />}
                {screenLocked ? "Unlock Controls" : "Lock Screen"}
              </Button>
            ) : null}
            {isTrackingActive || rawSamples.length > 0 ? (
              <Button type="button" size="sm" variant="ghost" disabled={screenLocked} onClick={resetTracking}>
                <RotateCcw className="mr-1 size-3.5" />
                Reset
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Post-Activity Completion Summary Card */}
      {completedSummary ? (
        <div className="engine-card border-ok/50 bg-ok/5 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="engine-kicker text-ok">Activity Completion Summary</div>
              <div className="mt-0.5 text-sm font-semibold text-foreground">
                {getSportDefinition(completedSummary.sportType).label} · {completedSummary.distanceKm} km in{" "}
                {completedSummary.durationMin} min
              </div>
              <div className="mt-0.5 text-muted-foreground">
                Moving {formatDurationHms(completedSummary.movingSec ?? 0)} · Elapsed{" "}
                {formatDurationHms(completedSummary.elapsedSec ?? 0)} · +{completedSummary.elevationGainM ?? 0}m / -
                {completedSummary.elevationLossM ?? 0}m · {completedSummary.calories ?? 0} kcal
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {completedSummary.route && completedSummary.route.length >= 2 ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    saveRoute({
                      name: `${getSportDefinition(completedSummary.sportType).label} ${completedSummary.distanceKm} km`,
                      sportType: completedSummary.sportType ?? "outdoor_run",
                      collection: "neighborhood",
                      distanceKm: completedSummary.distanceKm,
                      elevationGainM: completedSummary.elevationGainM ?? 0,
                      points: completedSummary.route!.map(({ lat, lng, alt }) => ({ lat, lng, alt })),
                      source: "completed_activity",
                      favorite: false,
                    });
                    toast.success("Saved completed route to Route Collections.");
                  }}
                >
                  Save as Planned Route
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => setCompletedSummary(null)}>
                Dismiss
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Interactive Elevation & Speed Profile Chart */}
      <ElevationPaceChart processed={pipeline.processed} />

      {/* Splits & Laps */}
      {pipeline.splits.length > 0 ? (
        <div className="engine-card p-3.5">
          <div className="engine-kicker mb-2 text-primary">Distance Splits (Interpolated + Partial Final)</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {pipeline.splits.map((s) => (
              <div key={s.index} className="rounded-md border border-border bg-background/60 px-3 py-2 font-mono text-xs">
                <div className="text-muted-foreground">{s.label}</div>
                <div className="mt-0.5 font-semibold text-foreground">{formatPace(s.paceSecPerKm)} /km</div>
                <div className="text-[0.625rem] text-muted-foreground">
                  +{s.elevationGainM}m / -{s.elevationLossM}m
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {laps.length > 0 ? (
        <div className="engine-card p-3.5">
          <div className="engine-kicker mb-2 text-info">Manual Laps ({laps.length})</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {laps.map((l) => (
              <div key={l.lapNumber} className="rounded-md border border-border bg-background/60 px-3 py-2 font-mono text-xs">
                <div className="text-muted-foreground">{l.label}</div>
                <div className="mt-0.5 font-semibold text-foreground">
                  {l.distanceM}m · {l.durationSec}s
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Battery & Resource Transparency Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 bg-background/40 px-3 py-2 text-[0.6875rem] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <BatteryCharging className="size-3.5 text-ok" />
          {BATTERY_MODE_PROFILES[batteryMode].label}: {BATTERY_MODE_PROFILES[batteryMode].summary}
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldAlert className="size-3.5 text-primary" />
          GPS & Camera run on independent session lifecycles
        </span>
      </div>
    </div>
  );
}
