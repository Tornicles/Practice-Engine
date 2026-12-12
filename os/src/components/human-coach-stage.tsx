import { AlertCircle, Pause, Play, RefreshCw, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExerciseAvatarDemo } from "@/components/exercise-avatar-demo";
import { Button } from "@/components/ui/button";
import {
  ARCHETYPE_MOTIONS,
  resolveAnimationArchetype,
} from "@/lib/exercise-animation";
import {
  getCoachRigPalette,
  getHumanCoachById,
  getStandardVariantForExercise,
  resolveCoachMotionAsset,
  targetKeyOf,
  type CoachMotionAsset,
  type HumanCoachId,
  type MotionViewId,
} from "@/lib/human-coaches";
import { useForge } from "@/lib/store";
import { cn } from "@/lib/utils";

// Preserves playback position across unrelated UI re-renders/remounts for the exact same asset key.
// Changing exercise or coach uses a different asset key and always starts from 0.
const savedPlaybackPositionByKey = new Map<string, number>();

export type StageLoadStatus = "unavailable" | "loading" | "ready" | "error";
export type StagePlaybackState = "paused" | "waiting" | "playing" | "ended" | "blocked";

export interface ExternalPlaybackCommand {
  nonce: number;
  action: "play" | "pause" | "replay";
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const rounded = Math.floor(sec);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function useEffectiveReducedMotion(): boolean {
  const storeReduced = useForge((s) => Boolean(s.settings.reducedMotion));
  const [mediaReduced, setMediaReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setMediaReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setMediaReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return storeReduced || mediaReduced;
}

export function HumanCoachStage({
  coachId,
  exerciseId,
  variantId,
  viewId = "front",
  exerciseName,
  autoPlay = false,
  compact = false,
  heightClass,
  muted = true,
  allowAlternatePreviewToggle = true,
  externalCommand,
  resetOnExerciseChange = true,
  onSelectVariant,
  onUserPlayStateChange,
  onPlaybackSnapshot,
  className,
}: {
  coachId: HumanCoachId;
  exerciseId: string;
  variantId?: string;
  viewId?: MotionViewId;
  exerciseName?: string;
  autoPlay?: boolean;
  compact?: boolean;
  heightClass?: string;
  muted?: boolean;
  allowAlternatePreviewToggle?: boolean;
  externalCommand?: ExternalPlaybackCommand | null;
  resetOnExerciseChange?: boolean;
  onSelectVariant?: (nextVariantId: string) => void;
  onUserPlayStateChange?: (playing: boolean, currentTimeSec: number) => void;
  onPlaybackSnapshot?: (snapshot: {
    status: StageLoadStatus;
    playback: StagePlaybackState;
    currentTime: number;
    duration: number;
    assetId: string | null;
  }) => void;
  className?: string;
}) {
  const reducedMotion = useEffectiveReducedMotion();
  const coach = getHumanCoachById(coachId);

  const [explicitVariantOverride, setExplicitVariantOverride] = useState<string | null>(null);
  const prevTargetBaseRef = useRef<string>(`${coachId}::${exerciseId}`);

  // Reset explicit variant override when switching coach or exercise
  useEffect(() => {
    const base = `${coachId}::${exerciseId}`;
    if (prevTargetBaseRef.current !== base) {
      prevTargetBaseRef.current = base;
      setExplicitVariantOverride(null);
    }
  }, [coachId, exerciseId]);

  const effectiveVariantId =
    variantId ?? explicitVariantOverride ?? getStandardVariantForExercise(exerciseId);

  const resolution = useMemo(
    () =>
      resolveCoachMotionAsset({
        coachId,
        exerciseId,
        variantId: effectiveVariantId,
        viewId,
      }),
    [coachId, exerciseId, effectiveVariantId, viewId],
  );

  const asset: CoachMotionAsset | null = resolution.available ? resolution.asset : null;
  const assetTargetKey = asset ? targetKeyOf(resolution.target) : null;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const requestGenRef = useRef(0);
  const lastExerciseKeyRef = useRef<string>(`${coachId}::${exerciseId}::${effectiveVariantId}::${viewId}`);
  const lastExternalNonceRef = useRef<number>(0);

  const [loadStatus, setLoadStatus] = useState<StageLoadStatus>(asset ? "loading" : "unavailable");
  const [playback, setPlayback] = useState<StagePlaybackState>("paused");
  // Animated coach rig fallback: when no reviewed video clip exists for this
  // coach + exercise, the coach's own avatar (face + kit colors) performs the
  // movement pattern so the demo always moves with the user.
  const rigMode = !asset;
  const [rigPlaying, setRigPlaying] = useState(false);
  const [rigReplayNonce, setRigReplayNonce] = useState(0);
  const rigMotionSeconds =
    (ARCHETYPE_MOTIONS[resolveAnimationArchetype(exerciseId)]?.durationMs ?? 2100) / 1000;

  useEffect(() => {
    if (rigMode) setRigPlaying(!reducedMotion);
  }, [rigMode, coachId, exerciseId, reducedMotion]);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(asset?.durationSeconds ?? 0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [seeking, setSeeking] = useState<boolean>(false);

  const onPlaybackSnapshotRef = useRef(onPlaybackSnapshot);
  onPlaybackSnapshotRef.current = onPlaybackSnapshot;

  const emitSnapshot = useCallback(
    (nextStatus: StageLoadStatus, nextPlayback: StagePlaybackState, nextTime: number, nextDur: number) => {
      onPlaybackSnapshotRef.current?.({
        status: nextStatus,
        playback: nextPlayback,
        currentTime: nextTime,
        duration: nextDur,
        assetId: asset?.id ?? null,
      });
    },
    [asset?.id],
  );

  const attemptPlay = useCallback(
    async (explicitUserAction: boolean) => {
      const video = videoRef.current;
      if (!video || !asset) return;
      if (!explicitUserAction && reducedMotion) {
        return;
      }

      const token = requestGenRef.current;
      setErrorMessage(null);
      setPlayback("waiting");

      try {
        const endBound = asset.loopEndSeconds ?? (video.duration || asset.durationSeconds);
        const shouldRestartFromBeginning =
          video.ended || (Number.isFinite(endBound) && endBound > 0 && video.currentTime >= endBound - 0.05);
        if (shouldRestartFromBeginning) {
          video.currentTime = asset.loopStartSeconds;
          setCurrentTime(asset.loopStartSeconds);
        }

        const result = video.play();
        if (result && typeof result.then === "function") {
          await result;
        }
        if (token !== requestGenRef.current) {
          // Stale play promise after rapid coach/exercise switch — abort and pause immediately
          video.pause();
          return;
        }
        // Note: playback becomes "playing" strictly on the real media `playing` event.
      } catch (err) {
        if (token !== requestGenRef.current) return;
        const errName = err instanceof DOMException ? err.name : (err as Error)?.name;
        if (errName === "NotAllowedError") {
          setPlayback("blocked");
          setErrorMessage("Playback was blocked by browser policy. Tap Play to start this coach video.");
        } else if (errName === "AbortError") {
          setPlayback("paused");
        } else {
          setPlayback("blocked");
          setErrorMessage("This video clip could not start. Tap Play to retry.");
        }
      }
    },
    [asset, reducedMotion],
  );

  const pauseMedia = useCallback((notifyUser: boolean) => {
    const video = videoRef.current;
    if (video && !video.paused) {
      video.pause();
    }
    const cur = video?.currentTime ?? currentTime;
    if (assetTargetKey) {
      savedPlaybackPositionByKey.set(assetTargetKey, cur);
    }
    setPlayback((prev) => (prev === "ended" ? "ended" : "paused"));
    if (notifyUser) {
      onUserPlayStateChange?.(false, cur);
    }
  }, [assetTargetKey, currentTime, onUserPlayStateChange]);

  const replayMedia = useCallback(() => {
    const video = videoRef.current;
    if (!video || !asset) return;
    video.currentTime = asset.loopStartSeconds;
    setCurrentTime(asset.loopStartSeconds);
    if (assetTargetKey) {
      savedPlaybackPositionByKey.set(assetTargetKey, asset.loopStartSeconds);
    }
    onUserPlayStateChange?.(true, asset.loopStartSeconds);
    void attemptPlay(true);
  }, [asset, assetTargetKey, attemptPlay, onUserPlayStateChange]);

  // Load, switch, invalidate stale requests, and clean up video resources on unmount
  useEffect(() => {
    const token = ++requestGenRef.current;
    const video = videoRef.current;

    if (!asset || !assetTargetKey) {
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      setLoadStatus("unavailable");
      setPlayback("paused");
      setCurrentTime(0);
      setDuration(0);
      setErrorMessage(null);
      return;
    }

    const nextFullKey = `${coachId}::${exerciseId}::${effectiveVariantId}::${viewId}`;
    const exerciseChanged = lastExerciseKeyRef.current !== nextFullKey;
    lastExerciseKeyRef.current = nextFullKey;

    if (exerciseChanged && resetOnExerciseChange) {
      savedPlaybackPositionByKey.set(assetTargetKey, asset.loopStartSeconds);
    }

    const restorePos = savedPlaybackPositionByKey.get(assetTargetKey) ?? asset.loopStartSeconds;

    setLoadStatus("loading");
    setPlayback("paused");
    setCurrentTime(restorePos);
    setDuration(asset.durationSeconds);
    setErrorMessage(null);

    if (!video) return;

    const onLoadedMetadata = () => {
      if (token !== requestGenRef.current) return;
      const measured = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : asset.durationSeconds;
      setDuration(measured);
      if (restorePos > 0 && restorePos < measured - 0.1) {
        try {
          video.currentTime = restorePos;
          setCurrentTime(restorePos);
        } catch {
          // Ignore seek errors before buffer ready
        }
      }
    };

    const onReady = () => {
      if (token !== requestGenRef.current) return;
      setLoadStatus("ready");
      setErrorMessage(null);
      if (autoPlay && !reducedMotion && typeof document !== "undefined" && !document.hidden) {
        void attemptPlay(false);
      }
    };

    const onPlaying = () => {
      if (token !== requestGenRef.current) return;
      setLoadStatus("ready");
      setPlayback("playing");
      setErrorMessage(null);
    };

    const onPause = () => {
      if (token !== requestGenRef.current) return;
      if (video.ended) return;
      setPlayback((prev) => (prev === "blocked" ? "blocked" : "paused"));
      savedPlaybackPositionByKey.set(assetTargetKey, video.currentTime);
    };

    const onWaiting = () => {
      if (token !== requestGenRef.current) return;
      setPlayback("waiting");
    };

    const onEnded = () => {
      if (token !== requestGenRef.current) return;
      setPlayback("ended");
      const finalDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : asset.durationSeconds;
      setCurrentTime(finalDur);
      savedPlaybackPositionByKey.set(assetTargetKey, 0);
      // Strict invariant: video completion NEVER logs a rep, set, or workout record.
    };

    const onTimeUpdate = () => {
      if (token !== requestGenRef.current) return;
      const t = video.currentTime;
      setCurrentTime(t);
      savedPlaybackPositionByKey.set(assetTargetKey, t);
    };

    const onError = () => {
      if (token !== requestGenRef.current) return;
      setLoadStatus("error");
      setPlayback("paused");
      setErrorMessage("Coach demonstration video failed to load or decode. Retry or continue using instructions.");
    };

    video.addEventListener("loadedmetadata", onLoadedMetadata);
    video.addEventListener("loadeddata", onReady);
    video.addEventListener("canplay", onReady);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("pause", onPause);
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("ended", onEnded);
    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("error", onError);

    const primarySource = asset.sources[0];
    video.pause();
    video.muted = muted;
    video.playsInline = true;
    video.loop = asset.loop && asset.loopable;
    video.src = primarySource.src;
    video.load();

    if (video.readyState >= 1) {
      onLoadedMetadata();
    }
    if (video.readyState >= 2) {
      onReady();
    }

    return () => {
      // Save current position for same-asset remounts, then stop and release media cleanly
      if (video.currentTime > 0 && !video.ended) {
        savedPlaybackPositionByKey.set(assetTargetKey, video.currentTime);
      }
      video.removeEventListener("loadedmetadata", onLoadedMetadata);
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("canplay", onReady);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("error", onError);
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [
    asset,
    assetTargetKey,
    autoPlay,
    attemptPlay,
    coachId,
    effectiveVariantId,
    exerciseId,
    muted,
    reducedMotion,
    resetOnExerciseChange,
    retryCount,
    viewId,
  ]);

  // Backgrounding / pagehide lifecycle cleanup
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => {
      if (document.hidden && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    };
    const onPageHide = () => {
      if (videoRef.current) {
        videoRef.current.pause();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  // Coordinate external Play / Pause / Replay commands (e.g., Active Workout pause/resume or Group Partners)
  useEffect(() => {
    if (!externalCommand || externalCommand.nonce === lastExternalNonceRef.current) return;
    lastExternalNonceRef.current = externalCommand.nonce;
    if (!asset) {
      // Animated rig fallback follows the same workout play/pause commands.
      if (externalCommand.action === "pause") {
        setRigPlaying(false);
      } else if (externalCommand.action === "play") {
        setRigPlaying(true);
      } else if (externalCommand.action === "replay") {
        setRigReplayNonce((n) => n + 1);
        setRigPlaying(true);
      }
      return;
    }
    if (externalCommand.action === "pause") {
      pauseMedia(false);
    } else if (externalCommand.action === "play") {
      void attemptPlay(true);
    } else if (externalCommand.action === "replay") {
      replayMedia();
    }
  }, [asset, attemptPlay, externalCommand, pauseMedia, replayMedia]);

  // Emit state snapshots for parent observers
  useEffect(() => {
    if (rigMode) {
      emitSnapshot("ready", rigPlaying ? "playing" : "paused", 0, rigMotionSeconds);
      return;
    }
    emitSnapshot(loadStatus, playback, currentTime, duration);
  }, [currentTime, duration, emitSnapshot, loadStatus, playback, rigMode, rigPlaying, rigMotionSeconds]);

  const handleTogglePlay = () => {
    if (rigMode) {
      const next = !rigPlaying;
      setRigPlaying(next);
      onUserPlayStateChange?.(next, 0);
      return;
    }
    if (!asset || !videoRef.current) return;
    if (playback === "playing") {
      pauseMedia(true);
    } else if (playback === "ended") {
      replayMedia();
    } else {
      onUserPlayStateChange?.(true, videoRef.current.currentTime);
      void attemptPlay(true);
    }
  };

  const handleSeek = (nextSec: number) => {
    const video = videoRef.current;
    if (!video || !asset || !asset.capabilities.seek) return;
    const clamped = Math.max(asset.loopStartSeconds, Math.min(duration || asset.durationSeconds, nextSec));
    video.currentTime = clamped;
    setCurrentTime(clamped);
    if (assetTargetKey) {
      savedPlaybackPositionByKey.set(assetTargetKey, clamped);
    }
  };

  const handleSelectAlternateVariant = (nextVariant: string) => {
    if (onSelectVariant) {
      onSelectVariant(nextVariant);
    } else {
      setExplicitVariantOverride(nextVariant);
    }
  };

  const statusText = useMemo(() => {
    if (!asset) return rigPlaying ? "Animated coach demo · Playing" : "Animated coach demo · Paused";
    if (loadStatus === "loading") return "Loading coach video…";
    if (loadStatus === "error") return "Video playback error";
    if (playback === "playing") return "Video playing · Fixed front view";
    if (playback === "waiting") return "Buffering video…";
    if (playback === "blocked") return "Playback paused by browser · Tap Play";
    if (playback === "ended") return "Preview finished · Tap Replay";
    return "Video ready · Fixed front view";
  }, [asset, loadStatus, playback, rigPlaying]);

  const stageHeight = heightClass ?? (compact ? "h-64 sm:h-72" : "h-[360px] sm:h-[420px]");

  return (
    <section
      aria-label={`Human coach stage for ${coach.name}`}
      data-testid="human-coach-stage"
      data-coach-id={coach.id}
      data-identity-version={coach.identityVersion}
      data-exercise-id={exerciseId}
      data-variant-id={effectiveVariantId}
      data-load-status={rigMode ? "ready" : loadStatus}
      data-playback-state={rigMode ? (rigPlaying ? "playing" : "paused") : playback}
      data-demo-mode={rigMode ? "animated-rig" : "video"}
      data-asset-id={asset?.id ?? "none"}
      className={cn("rounded-lg border border-border bg-card p-3.5", className)}
    >
      {/* Top Identity & Truthful Media Status Header */}
      <div className="mb-2.5 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-foreground">
            <span data-testid="stage-coach-name">{coach.name}</span>
            <span aria-hidden="true" className="text-muted-foreground">·</span>
            <span className="font-normal text-muted-foreground">
              {exerciseName ?? resolution.target.exerciseId}
            </span>
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground" data-testid="stage-status-label">
            {statusText}
            {asset ? (
              <>
                {" · "}
                <span className="font-mono tabular-nums">
                  {asset.width}×{asset.height} · {asset.durationSeconds}s · No 3D orbit
                </span>
              </>
            ) : (
              <>
                {" · "}
                <span>{coach.specialty}</span>
              </>
            )}
          </div>
        </div>
        <div className="text-right font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
          {coach.identityVersion}
        </div>
      </div>

      {/* Full-Body Visual Stage (Preserves source aspect ratio — NEVER crops head/feet or stretches portraits) */}
      <div
        className={cn(
          "relative flex w-full items-center justify-center overflow-hidden rounded-md border border-border bg-[#0b0e12]",
          stageHeight,
        )}
      >
        {asset ? (
          <>
            <video
              ref={videoRef}
              data-testid="human-coach-video"
              poster={asset.poster}
              muted={muted}
              playsInline
              preload="metadata"
              aria-label={asset.label}
              className="h-full w-full object-contain"
            />
            {loadStatus === "loading" ? (
              <div
                role="status"
                className="pointer-events-none absolute inset-x-3 bottom-3 rounded-md bg-black/75 px-3 py-1.5 text-center text-xs text-white"
              >
                Loading {coach.name}’s reviewed video…
              </div>
            ) : null}
            {loadStatus === "error" ? (
              <div
                role="alert"
                className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-black/85 p-4 text-center"
              >
                <AlertCircle className="size-6 text-destructive" />
                <div className="text-xs font-medium text-white">{errorMessage}</div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setRetryCount((n) => n + 1)}
                >
                  <RefreshCw className="mr-1.5 size-3.5" />
                  Retry video
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="relative h-full w-full">
            {/* Animated coach rig: the selected coach's own face + kit colors perform
                the exercise movement pattern, looping in sync with the workout. */}
            <ExerciseAvatarDemo
              exerciseId={exerciseId}
              stage="spark"
              fill
              showControls={false}
              portraitSrc={coach.faceSrc}
              paletteOverride={getCoachRigPalette(coach.id)}
              playing={rigPlaying}
              onPlayingChange={(next) => {
                setRigPlaying(next);
                onUserPlayStateChange?.(next, 0);
              }}
              replayNonce={rigReplayNonce}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-3.5 pb-3 pt-8 text-left">
              <div className="text-xs font-medium text-white">
                {coach.name} is doing this exercise with you
              </div>
              <div className="mt-0.5 text-[0.6875rem] text-neutral-300">
                Animated demo in {coach.name}’s likeness — no reviewed video clip for this exercise yet.
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Explicit Alternate Reviewed Variant Selector (e.g., Nova Squat Pulse Preview) */}
      {!asset && allowAlternatePreviewToggle && resolution.alternateReviewedVariants.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
          <div className="min-w-0 flex-1 text-foreground">
            <strong>Standard single-rep clip pending.</strong> {coach.name} has 1 reviewed{" "}
            <span className="font-medium">squat pulse preview</span> (includes a partial rise &amp; second dip).
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => handleSelectAlternateVariant(resolution.alternateReviewedVariants[0].variantId)}
          >
            <Play className="mr-1.5 size-3.5" />
            Load pulse preview
          </Button>
        </div>
      ) : null}

      {/* Playback Controls — Real Media State Only */}
      {asset ? (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="min-h-[40px] whitespace-nowrap"
              disabled={loadStatus === "loading" || loadStatus === "error"}
              aria-pressed={playback === "playing"}
              onClick={handleTogglePlay}
            >
              {playback === "playing" ? (
                <>
                  <Pause className="mr-1.5 size-3.5" />
                  Pause demonstration
                </>
              ) : playback === "ended" ? (
                <>
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Replay demonstration
                </>
              ) : (
                <>
                  <Play className="mr-1.5 size-3.5" />
                  Play demonstration
                </>
              )}
            </Button>

            {playback !== "ended" && currentTime > 0.25 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-[40px] whitespace-nowrap"
                onClick={replayMedia}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Replay
              </Button>
            ) : null}

            <div className="ml-auto font-mono text-xs tabular-nums text-muted-foreground" data-testid="stage-clock">
              {formatClock(currentTime)} / {formatClock(duration || asset.durationSeconds)}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor={`seek-${coach.id}-${exerciseId}`} className="sr-only">
              Seek {coach.name} demonstration position
            </label>
            <input
              id={`seek-${coach.id}-${exerciseId}`}
              type="range"
              aria-label={`Seek ${coach.name} demonstration`}
              min={asset.loopStartSeconds}
              max={duration > 0 ? duration : asset.durationSeconds}
              step={0.05}
              value={seeking ? currentTime : Math.min(currentTime, duration || asset.durationSeconds)}
              disabled={loadStatus !== "ready" || !asset.capabilities.seek}
              onPointerDown={() => setSeeking(true)}
              onPointerUp={() => setSeeking(false)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          {errorMessage && loadStatus !== "error" ? (
            <div role="status" className="text-xs text-warn">
              {errorMessage}
            </div>
          ) : null}

          <p className="text-[0.6875rem] leading-relaxed text-muted-foreground">
            {asset.presentationNote}
            {reducedMotion ? " Reduced motion is active — automatic playback is suppressed until you press Play." : ""}
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="min-h-[40px] whitespace-nowrap"
              aria-pressed={rigPlaying}
              onClick={handleTogglePlay}
            >
              {rigPlaying ? (
                <>
                  <Pause className="mr-1.5 size-3.5" />
                  Pause demonstration
                </>
              ) : (
                <>
                  <Play className="mr-1.5 size-3.5" />
                  Play demonstration
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-[40px] whitespace-nowrap"
              onClick={() => {
                setRigReplayNonce((n) => n + 1);
                setRigPlaying(true);
                onUserPlayStateChange?.(true, 0);
              }}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Replay
            </Button>
            <div className="ml-auto font-mono text-xs tabular-nums text-muted-foreground">
              {rigMotionSeconds.toFixed(1)}s loop
            </div>
          </div>
          <p className="text-[0.6875rem] leading-relaxed text-muted-foreground">
            {resolution.reason} Until a reviewed clip lands, {coach.name}’s animated avatar performs
            the movement pattern in sync with your workout — a visual reference only; logging sets and
            reps stays strictly under your control.
            {reducedMotion
              ? " Reduced motion is active — the demo holds still until you press Play."
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}
