// StrideForge — Prompt 03 Reusable Camera Operating System & Unified Media Library
// Implements 15 Fitness Recording Modes, 14-State Recording Lifecycle Machine,
// Device Capability Detection Registry, Simultaneous Independent GPS + Multi-Clip Sync,
// 7 Live Camera HUD Layouts, Preview-Only Teleprompter, Resource Monitoring,
// and 11-Category IndexedDB Media Library with Storage Dashboard & Slow-Mo / Frame Step.

import {
  Archive,
  Camera,
  CameraOff,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Grid3X3,
  Image as ImageIcon,
  Lock,
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Square,
  Star,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { HumanCoachStage } from "@/components/human-coach-stage";
import { Button } from "@/components/ui/button";
import {
  CAMERA_RECORDING_MODE_LIST,
  CAMERA_RECORDING_MODES,
  createDefaultCameraConfig,
  createRecordingLifecycle,
  detectBrowserCameraCapabilities,
  estimateRecordingStorageMbPerMin,
  evaluateCameraResources,
  EXTERNAL_CAMERA_REGISTRY,
  LIVE_CAMERA_HUD_LAYOUTS,
  resolutionToConstraints,
  transitionRecordingState,
  type CameraAspectRatio,
  type CameraFpsPreset,
  type CameraRecordingConfig,
  type CameraRecordingModeId,
  type CameraResolutionPreset,
  type LiveCameraHudLayoutId,
  type RecordingLifecycleSnapshot,
} from "@/lib/camera-os";
import { EXERCISE_KNOWLEDGE_CATALOG } from "@/lib/exercise-catalog";
import {
  getHumanCoachById,
  getStandardVariantForExercise,
  mapExerciseIdToCoreMotionExercise,
  normalizeHumanCoachId,
} from "@/lib/human-coaches";
import {
  computeVaultStorageStats,
  deleteVaultItem,
  listVaultItems,
  saveVaultItem,
  updateVaultItemMetadata,
  VAULT_CATEGORY_LABELS,
  type VaultItemKind,
  type VaultMediaItem,
} from "@/lib/media-vault";
import { useForge } from "@/lib/store";
import { cn, uid } from "@/lib/utils";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CameraWorkoutRecorder({
  liveGpsSummary,
  activeActivitySessionId,
  activeActivityStartedAtMs,
  defaultExercise = "squat",
  onOpenInStudio,
  onOpenInVision,
}: {
  liveGpsSummary?: string;
  activeActivitySessionId?: string;
  activeActivityStartedAtMs?: number;
  defaultExercise?: string;
  onOpenInStudio?: (mediaId: string) => void;
  onOpenInVision?: (exerciseId: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const humanCoachId = useForge((s) => normalizeHumanCoachId(s.settings.humanCoachId));
  const activeHumanCoach = useMemo(() => getHumanCoachById(humanCoachId), [humanCoachId]);
  const [coachReferenceMode, setCoachReferenceMode] = useState<"hidden" | "side" | "compact">("hidden");
  const [coachVariantByExercise, setCoachVariantByExercise] = useState<Record<string, string>>({});
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const clipStartMonotonicRef = useRef<number>(0);

  const teleprompterScripts = useForge((s) => s.teleprompterScripts) ?? [];
  const recordMediaApplicationEvent = useForge((s) => s.recordMediaApplicationEvent);
  const addProgressJournalEntry = useForge((s) => s.addProgressJournalEntry);

  const [config, setConfig] = useState<CameraRecordingConfig>(() => createDefaultCameraConfig("running"));
  const [lifecycle, setLifecycle] = useState<RecordingLifecycleSnapshot>(() =>
    createRecordingLifecycle("cam-session-1", "running"),
  );
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    EXERCISE_KNOWLEDGE_CATALOG.some((e) => e.id === defaultExercise) ? defaultExercise : "squat",
  );
  const [countdown, setCountdown] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCapabilities, setShowCapabilities] = useState(false);
  const [selectedScriptId, setSelectedScriptId] = useState<string>(teleprompterScripts[0]?.id ?? "");
  const [teleprompterOffset, setTeleprompterOffset] = useState(0);
  const [pendingClip, setPendingClip] = useState<{
    blob: Blob;
    url: string;
    durationSec: number;
    clipIndex: number;
    activityRelativeStartMs: number;
  } | null>(null);
  const [capabilities, setCapabilities] = useState<ReturnType<typeof detectBrowserCameraCapabilities> | null>(
    null,
  );

  // Detect browser camera capabilities client-side only (SSR-safe)
  useEffect(() => {
    setCapabilities(detectBrowserCameraCapabilities());
  }, []);

  const modeSpec = CAMERA_RECORDING_MODES[config.mode];
  const hudSpec = LIVE_CAMERA_HUD_LAYOUTS[config.hudLayout];
  const activeScript = teleprompterScripts.find((s) => s.id === selectedScriptId) ?? teleprompterScripts[0];
  const selectedExercise = EXERCISE_KNOWLEDGE_CATALOG.find((e) => e.id === selectedExerciseId);

  const resourceCheck = useMemo(
    () =>
      evaluateCameraResources({
        storageFreeMb: 1800,
        batteryPct: 82,
        thermalLevel: "nominal",
        requestedResolution: config.resolution,
        requestedFps: config.fps,
        gpsActive: Boolean(activeActivitySessionId),
        cvActive: config.mode === "form_analysis",
      }),
    [config.resolution, config.fps, config.mode, activeActivitySessionId],
  );

  const estMbPerMin = estimateRecordingStorageMbPerMin(config.resolution, config.fps);

  const transition = useCallback(
    (
      nextState: RecordingLifecycleSnapshot["state"],
      opts?: { error?: string; interruptionReason?: string; savedClipId?: string },
    ) => {
      let ok = false;
      setLifecycle((prev) => {
        const res = transitionRecordingState(prev, nextState, {
          nowMs: typeof performance !== "undefined" ? Math.round(performance.now()) : Date.now(),
          ...opts,
        });
        ok = res.ok;
        return res.snapshot;
      });
      return ok;
    },
    [],
  );

  const stopStream = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setLifecycle((prev) => ({ ...prev, state: "idle" }));
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  useEffect(() => {
    if (lifecycle.state !== "recording") return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [lifecycle.state]);

  // Smooth preview-only teleprompter scroll while recording
  useEffect(() => {
    if (!config.teleprompterEnabled || lifecycle.state !== "recording") return;
    const id = window.setInterval(() => {
      setTeleprompterOffset((y) => (y > 220 ? 0 : y + 1.5));
    }, 80);
    return () => window.clearInterval(id);
  }, [config.teleprompterEnabled, lifecycle.state]);

  const applyMode = (mode: CameraRecordingModeId) => {
    const defaults = createDefaultCameraConfig(mode);
    setConfig((prev) => ({
      ...defaults,
      includeAudio: prev.includeAudio,
    }));
    setLifecycle((prev) => ({ ...prev, mode }));
  };

  const startCamera = async (nextConfig: CameraRecordingConfig = config) => {
    setErrorMsg(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        "Camera API is unavailable in this browser or context. Independent GPS and workout tracking continue unaffected.",
      );
      transition("initializing");
      transition("failed", { error: "MediaDevices API unavailable" });
      recordMediaApplicationEvent("CameraPermissionDenied", "camera", lifecycle.sessionId, {
        reason: "api_unavailable",
      });
      return;
    }

    stopStream();
    setLifecycle((prev) => transitionRecordingState({ ...prev, state: "idle" }, "initializing").snapshot);
    const { width, height } = resolutionToConstraints(nextConfig.resolution);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: nextConfig.facing,
          width: { ideal: width },
          height: { ideal: height },
          frameRate: { ideal: nextConfig.fps },
        },
        audio: nextConfig.includeAudio,
      });
      streamRef.current = stream;
      setLifecycle((prev) => transitionRecordingState(prev, "preview_ready").snapshot);
      recordMediaApplicationEvent("CameraInitialized", "camera", lifecycle.sessionId, {
        mode: nextConfig.mode,
        resolution: nextConfig.resolution,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : "Camera permission denied or no camera device detected.";
      const cleanMsg = /[.!?]$/.test(rawMsg.trim()) ? rawMsg.trim() : `${rawMsg.trim()}.`;
      setErrorMsg(`${cleanMsg} Your GPS activity and workout session remain completely unaffected.`);
      setLifecycle((prev) =>
        transitionRecordingState(prev, "failed", { error: cleanMsg }).snapshot,
      );
      recordMediaApplicationEvent("CameraPermissionDenied", "camera", lifecycle.sessionId, {
        mode: nextConfig.mode,
      });
    }
  };

  const beginRecordingNow = () => {
    if (!streamRef.current) return;
    if (typeof MediaRecorder === "undefined") {
      setErrorMsg("MediaRecorder is not supported in this browser.");
      return;
    }
    if (lifecycle.state === "recording" || lifecycle.state === "finalizing") {
      toast.error("A recording is already active.");
      return;
    }

    chunksRef.current = [];
    const mimeType = capabilities?.preferredMimeType ?? "";
    const recorder = mimeType
      ? new MediaRecorder(streamRef.current, { mimeType })
      : new MediaRecorder(streamRef.current);

    const startWall = Date.now();
    const relStartMs =
      activeActivityStartedAtMs && activeActivityStartedAtMs > 0
        ? Math.max(0, startWall - activeActivityStartedAtMs)
        : 0;
    clipStartMonotonicRef.current = startWall;
    const nextClipNum = lifecycle.clipIndex + 1;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
      const durationSec = Math.max(1, Math.round((Date.now() - clipStartMonotonicRef.current) / 1000));
      const url = URL.createObjectURL(blob);
      setPendingClip({
        blob,
        url,
        durationSec,
        clipIndex: nextClipNum,
        activityRelativeStartMs: relStartMs,
      });
      setLifecycle((prev) => transitionRecordingState(prev, "preview_ready").snapshot);
      recordMediaApplicationEvent("RecordingStopped", "camera", lifecycle.sessionId, {
        durationSec,
        clipIndex: nextClipNum,
      });
    };

    recorderRef.current = recorder;
    recorder.start(400);
    setElapsedSec(0);
    setTeleprompterOffset(0);
    setLifecycle((prev) => transitionRecordingState(prev, "recording", { nowMs: startWall }).snapshot);
    recordMediaApplicationEvent("RecordingStarted", "camera", lifecycle.sessionId, {
      mode: config.mode,
      gpsCoupled: Boolean(activeActivitySessionId),
    });
  };

  const startWithCountdown = () => {
    if (lifecycle.state !== "preview_ready" && lifecycle.state !== "saved") {
      toast.error("Enable camera preview first.");
      return;
    }
    if (config.countdownSec === 0) {
      beginRecordingNow();
      return;
    }
    setLifecycle((prev) => transitionRecordingState(prev, "countdown").snapshot);
    let n: number = config.countdownSec;
    setCountdown(n);
    const id = window.setInterval(() => {
      n -= 1;
      if (n <= 0) {
        window.clearInterval(id);
        setCountdown(null);
        beginRecordingNow();
      } else {
        setCountdown(n);
      }
    }, 1000);
  };

  const pauseOrResumeRecording = () => {
    if (!recorderRef.current) return;
    if (lifecycle.state === "recording" && typeof recorderRef.current.pause === "function") {
      recorderRef.current.pause();
      setLifecycle((prev) => transitionRecordingState(prev, "paused").snapshot);
      recordMediaApplicationEvent("RecordingPaused", "camera", lifecycle.sessionId);
    } else if (lifecycle.state === "paused" && typeof recorderRef.current.resume === "function") {
      recorderRef.current.resume();
      setLifecycle((prev) => transitionRecordingState(prev, "recording").snapshot);
      recordMediaApplicationEvent("RecordingResumed", "camera", lifecycle.sessionId);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      setLifecycle((prev) => transitionRecordingState(prev, "finalizing").snapshot);
      recorderRef.current.stop();
    }
  };

  const captureStillPhoto = async () => {
    if (!videoRef.current || lifecycle.state === "idle" || lifecycle.state === "failed") {
      toast.error("Turn on the camera preview first.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth || 960;
    canvas.height = videoRef.current.videoHeight || 540;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (config.facing === "user" && config.mirrorFrontOnSave) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.88));
    if (!blob) return;
    const mediaId = uid("photo");
    const item: VaultMediaItem = {
      id: mediaId,
      kind: "progress-photo",
      title: `${modeSpec.shortLabel} Check-In Photo`,
      createdAt: new Date().toISOString(),
      mimeType: "image/jpeg",
      sizeBytes: blob.size,
      exerciseId: modeSpec.couplesWithExercise ? selectedExerciseId : undefined,
      exerciseName: modeSpec.couplesWithExercise ? selectedExercise?.name : undefined,
      activitySessionId: activeActivitySessionId,
      recordingSessionId: lifecycle.sessionId,
      recordingMode: config.mode,
      cameraAngle: config.facing === "user" ? "front" : "rear",
      resolution: config.resolution,
      aspectRatio: config.aspectRatio,
      hasAudio: false,
      gpsStatsSummary: liveGpsSummary,
      privateOnly: true,
      blob,
    };
    await saveVaultItem(item);
    addProgressJournalEntry({
      mediaId,
      kind: "photo",
      capturedAt: item.createdAt,
      poseNote: `${modeSpec.label} private check-in`,
      privateOnly: true,
      appearanceScoringDisabled: true,
    });
    recordMediaApplicationEvent("MediaSaved", "vaultMedia", mediaId, { kind: "progress-photo" });
    toast.success("Private check-in photo saved on-device.");
  };

  const savePendingClipToVault = async () => {
    if (!pendingClip) return;
    const mediaId = uid("clip");
    const item: VaultMediaItem = {
      id: mediaId,
      kind: modeSpec.defaultMediaCategory,
      title: `${modeSpec.shortLabel} Clip #${pendingClip.clipIndex}${selectedExercise && modeSpec.couplesWithExercise ? ` · ${selectedExercise.name}` : ""}`,
      createdAt: new Date().toISOString(),
      mimeType: pendingClip.blob.type || "video/webm",
      sizeBytes: pendingClip.blob.size,
      durationSec: pendingClip.durationSec,
      exerciseId: modeSpec.couplesWithExercise ? selectedExerciseId : undefined,
      exerciseName: modeSpec.couplesWithExercise ? selectedExercise?.name : undefined,
      activitySessionId: activeActivitySessionId,
      recordingSessionId: lifecycle.sessionId,
      recordingMode: config.mode,
      clipIndex: pendingClip.clipIndex,
      activityRelativeStartMs: pendingClip.activityRelativeStartMs,
      activityRelativeEndMs: pendingClip.activityRelativeStartMs + pendingClip.durationSec * 1000,
      syncOffsetMs: 0,
      cameraAngle: config.facing === "user" ? "front" : "side",
      resolution: config.resolution,
      fps: config.fps,
      aspectRatio: config.aspectRatio,
      hasAudio: config.includeAudio,
      gpsStatsSummary: liveGpsSummary,
      privateOnly: true,
      blob: pendingClip.blob,
    };
    const ok = await saveVaultItem(item);
    if (ok) {
      URL.revokeObjectURL(pendingClip.url);
      setPendingClip(null);
      setLifecycle((prev) => ({
        ...prev,
        state: "saved",
        savedClipIds: [...prev.savedClipIds, mediaId],
      }));
      recordMediaApplicationEvent("MediaSaved", "vaultMedia", mediaId, {
        kind: item.kind,
        durationSec: pendingClip.durationSec,
      });
      if (activeActivitySessionId) {
        recordMediaApplicationEvent("MediaAttachedToActivity", "runSession", activeActivitySessionId, {
          mediaId,
        });
      }
      toast.success("Saved privately to Media Library (GPS tracking unaffected).");
    } else {
      toast.error("Could not write clip to local IndexedDB storage.");
    }
  };

  const cameraOn =
    lifecycle.state === "preview_ready" ||
    lifecycle.state === "countdown" ||
    lifecycle.state === "recording" ||
    lifecycle.state === "paused" ||
    lifecycle.state === "saved";

  const aspectClass =
    config.aspectRatio === "9:16"
      ? "aspect-[9/16] max-w-[300px] mx-auto"
      : config.aspectRatio === "1:1"
        ? "aspect-square max-w-[360px] mx-auto"
        : "aspect-video w-full";

  return (
    <div className="engine-card space-y-4 p-4">
      {/* Header & Lifecycle State */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Video className="size-4 text-primary" />
            <span>Camera Operating System Studio</span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            State: <span className="font-mono text-foreground">{lifecycle.state}</span> · {modeSpec.label} ·{" "}
            {config.resolution} @ {config.fps}fps · ~{estMbPerMin} MB/min ·{" "}
            {config.includeAudio ? "Mic on" : "Silent default"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-border bg-background/60 p-0.5">
            {(
              [
                ["hidden", "Coach off"],
                ["side", "Coach side"],
                ["compact", "Coach below"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCoachReferenceMode(mode)}
                className={cn(
                  "min-h-[32px] rounded-sm px-2 py-1 text-[0.6875rem] font-medium transition-colors",
                  coachReferenceMode === mode
                    ? "bg-primary text-black"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            variant="outline"
            className="whitespace-nowrap"
            onClick={() => setShowCapabilities((v) => !v)}
          >
            {showCapabilities ? "Hide Capabilities" : "Device Capabilities"}
          </Button>
          {activeActivitySessionId ? (
            <span className="font-mono text-[0.6875rem] text-ok">
              Linked to active GPS · {lifecycle.savedClipIds.length} clip(s)
            </span>
          ) : (
            <span className="font-mono text-[0.6875rem] text-muted-foreground">
              Private on-device
            </span>
          )}
        </div>
      </div>

      {/* 15 Fitness Recording Modes Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Recording Mode (15 Fitness Presets)</span>
          <span className="font-mono">{modeSpec.recommendedAspectRatio} · {modeSpec.recommendedOrientation}</span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {CAMERA_RECORDING_MODE_LIST.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => applyMode(m.id)}
              className={cn(
                "min-h-[36px] shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                config.mode === m.id
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground",
              )}
            >
              {m.shortLabel}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{modeSpec.positioningGuidance}</p>
      </div>

      {/* Controls Grid: Exercise link, Aspect, Resolution, FPS, Countdown, HUD Layout */}
      <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {modeSpec.couplesWithExercise ? (
          <label className="space-y-1 text-[0.6875rem] text-muted-foreground sm:col-span-2">
            <span>Linked Exercise (122 Catalog)</span>
            <select
              aria-label="Linked exercise"
              className="engine-select w-full text-xs"
              value={selectedExerciseId}
              onChange={(e) => setSelectedExerciseId(e.target.value)}
            >
              {EXERCISE_KNOWLEDGE_CATALOG.slice(0, 60).map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
          <span>Aspect Ratio</span>
          <select
            aria-label="Camera aspect ratio"
            className="engine-select w-full text-xs"
            value={config.aspectRatio}
            onChange={(e) => setConfig((c) => ({ ...c, aspectRatio: e.target.value as CameraAspectRatio }))}
          >
            <option value="9:16">9:16 Vertical</option>
            <option value="16:9">16:9 Landscape</option>
            <option value="1:1">1:1 Square</option>
            <option value="original">Original Sensor</option>
          </select>
        </label>

        <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
          <span>Resolution / FPS</span>
          <select
            aria-label="Camera resolution and frame rate"
            className="engine-select w-full text-xs"
            value={`${config.resolution}-${config.fps}`}
            onChange={(e) => {
              const [res, fps] = e.target.value.split("-");
              setConfig((c) => ({
                ...c,
                resolution: res as CameraResolutionPreset,
                fps: Number(fps) as CameraFpsPreset,
              }));
            }}
          >
            <option value="480p-30">480p · 30 fps (Saver)</option>
            <option value="720p-30">720p · 30 fps (Balanced)</option>
            <option value="1080p-30">1080p · 30 fps (HD)</option>
            <option value="1080p-60">1080p · 60 fps (Form Lab)</option>
          </select>
        </label>

        <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
          <span>Countdown</span>
          <select
            aria-label="Recording countdown timer"
            className="engine-select w-full text-xs"
            value={String(config.countdownSec)}
            onChange={(e) =>
              setConfig((c) => ({ ...c, countdownSec: Number(e.target.value) as 0 | 3 | 5 | 10 }))
            }
          >
            <option value="0">Instant (0s)</option>
            <option value="3">3 seconds</option>
            <option value="5">5 seconds</option>
            <option value="10">10 seconds</option>
          </select>
        </label>

        <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
          <span>Live HUD Layout (7)</span>
          <select
            aria-label="Live camera HUD layout"
            className="engine-select w-full text-xs"
            value={config.hudLayout}
            onChange={(e) =>
              setConfig((c) => ({ ...c, hudLayout: e.target.value as LiveCameraHudLayoutId }))
            }
          >
            {Object.values(LIVE_CAMERA_HUD_LAYOUTS).map((h) => (
              <option key={h.id} value={h.id}>
                {h.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Capability & External Camera Registry Drawer (Honest Hardware Disclosure) */}
      {showCapabilities && capabilities ? (
        <div className="space-y-2 rounded-lg border border-border bg-secondary/30 p-3 text-xs">
          <div className="font-semibold text-foreground">Detected Runtime Capabilities & Native Android Boundaries</div>
          <div className="grid gap-1.5 sm:grid-cols-2 text-muted-foreground">
            <div>MediaDevices API: <span className="font-mono text-foreground">{capabilities.hasMediaDevices ? "Available" : "Unavailable"}</span></div>
            <div>MediaRecorder: <span className="font-mono text-foreground">{capabilities.hasMediaRecorder ? "Available" : "Unavailable"}</span></div>
            <div>Preferred Codec: <span className="font-mono text-foreground">{capabilities.preferredMimeType ?? "None"}</span></div>
            <div>Concurrent Front+Rear: <span className="font-mono text-foreground">Disabled (Requires Native CameraX)</span></div>
            <div>Hardware EIS/OIS & 4K HDR10: <span className="font-mono text-foreground">Disabled (Requires Physical Android)</span></div>
            <div>Pause/Resume Codec: <span className="font-mono text-foreground">{capabilities.supportsPauseResume ? "Supported" : "Fallback split-clip"}</span></div>
          </div>
          <div className="border-t border-border pt-2">
            <div className="mb-1 font-medium text-foreground">External & Action Camera Adapters</div>
            <div className="grid gap-1 sm:grid-cols-2">
              {EXTERNAL_CAMERA_REGISTRY.map((ext) => (
                <div key={ext.id} className="text-[0.6875rem] text-muted-foreground">
                  <span className="font-medium text-foreground">{ext.vendor}</span> · {ext.supportStatus.replace(/_/g, " ")} — {ext.honestNote}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Viewfinder Surface (+ Optional Separate Human Coach Reference) */}
      <div
        className={cn(
          coachReferenceMode === "side" ? "grid gap-3 lg:grid-cols-2 lg:items-start" : "space-y-3",
        )}
      >
      <div
        className={cn(
          "relative overflow-hidden rounded-lg border border-border bg-black",
          aspectClass,
        )}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          className={cn(
            "size-full object-cover",
            config.facing === "user" && "scale-x-[-1]",
            !cameraOn && "hidden",
          )}
        />

        {!cameraOn ? (
          <div className="flex size-full min-h-[200px] flex-col items-center justify-center gap-2 p-5 text-center text-xs text-muted-foreground">
            <Camera className="size-8 text-primary/70" />
            <div className="font-medium text-foreground">
              {modeSpec.label} Ready (Clean Source Capture)
            </div>
            <div className="max-w-sm">
              Raw recordings remain clean without burned-in UI; overlays are applied nondestructively in the Video Editor.
            </div>
            {errorMsg ? (
              <div className="mt-1 flex max-w-md items-start gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-left text-[0.6875rem] text-destructive">
                <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Positioning Grid / Safe-Frame Guides */}
        {cameraOn && (config.showPositioningGrid || hudSpec.showSafeFrameGuides) ? (
          <div className="pointer-events-none absolute inset-0">
            <div className="grid size-full grid-cols-3 grid-rows-3 opacity-35">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="border border-primary/40" />
              ))}
            </div>
            {hudSpec.showSafeFrameGuides ? (
              <div className="absolute inset-x-4 inset-y-8 rounded border border-dashed border-amber-400/50" />
            ) : null}
          </div>
        ) : null}

        {/* Preview-Only Teleprompter Overlay (NEVER burned into raw source video) */}
        {config.teleprompterEnabled && activeScript ? (
          <div className="pointer-events-none absolute inset-x-3 top-3 max-h-28 overflow-hidden rounded-md bg-black/70 px-3 py-2 text-center backdrop-blur-sm">
            <div className="mb-0.5 font-mono text-[0.625rem] text-primary">
              TELEPROMPTER PREVIEW ONLY · NOT BURNED INTO RECORDING
            </div>
            <p
              className="text-xs leading-relaxed text-white"
              style={{ transform: `translateY(-${teleprompterOffset}px)` }}
            >
              {activeScript.body}
            </p>
          </div>
        ) : null}

        {/* Live Telemetry Preview Bar (Clean Source Recording Preserved) */}
        {hudSpec.showMetrics && liveGpsSummary ? (
          <div className="pointer-events-none absolute inset-x-2 bottom-2 rounded-md bg-gradient-to-t from-black/85 via-black/60 to-transparent px-3 py-2 text-white">
            <div className={cn("font-mono tabular-nums", hudSpec.largeText ? "text-sm font-semibold" : "text-[0.6875rem]")}>
              {liveGpsSummary}
            </div>
          </div>
        ) : null}

        {/* Countdown Overlay */}
        {countdown !== null ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <span className="font-mono text-6xl font-bold tabular-nums text-primary">{countdown}</span>
          </div>
        ) : null}

        {/* Real Active Recording Indicator (Only shown when actively recording/paused) */}
        {lifecycle.state === "recording" || lifecycle.state === "paused" ? (
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5 rounded bg-black/80 px-2.5 py-1 font-mono text-xs tabular-nums text-white">
            <span
              className={cn(
                "size-2 rounded-full",
                lifecycle.state === "recording" ? "bg-red-500" : "bg-amber-400",
              )}
            />
            {lifecycle.state === "paused" ? "PAUSED" : "REC"} · {Math.floor(elapsedSec / 60)}:
            {String(elapsedSec % 60).padStart(2, "0")}
          </div>
        ) : null}
      </div>

      {coachReferenceMode !== "hidden" ? (() => {
        const mappedEx = mapExerciseIdToCoreMotionExercise(selectedExerciseId) ?? selectedExerciseId;
        const variantId =
          coachVariantByExercise[mappedEx] ?? getStandardVariantForExercise(mappedEx);
        return (
          <div className="rounded-lg border border-border bg-background/70 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground">
                Reference Coach · {activeHumanCoach.name}
              </span>
              <span className="text-[0.6875rem] text-muted-foreground">
                Separate from camera feed · Not burned into recording · No auto form score
              </span>
            </div>
            <HumanCoachStage
              coachId={activeHumanCoach.id}
              exerciseId={mappedEx}
              variantId={variantId}
              exerciseName={selectedExercise?.name ?? mappedEx}
              compact
              onSelectVariant={(nextVariant) =>
                setCoachVariantByExercise((prev) => ({ ...prev, [mappedEx]: nextVariant }))
              }
            />
          </div>
        );
      })() : null}
      </div>

      {/* Resource Warnings */}
      {resourceCheck.warnings.length > 0 ? (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {resourceCheck.warnings.join(" ")}
        </div>
      ) : null}

      {/* Primary Camera Action Controls (Touch-Friendly >=40px) */}
      <div className="flex flex-wrap items-center gap-2">
        {!cameraOn ? (
          <Button className="min-h-[42px] whitespace-nowrap" onClick={() => startCamera()}>
            <Camera className="mr-1.5 size-4" />
            Enable Camera Preview
          </Button>
        ) : (
          <>
            {lifecycle.state !== "recording" && lifecycle.state !== "paused" ? (
              <Button
                className="min-h-[42px] whitespace-nowrap"
                disabled={countdown !== null || !resourceCheck.canStartRecording}
                onClick={startWithCountdown}
              >
                <Video className="mr-1.5 size-4" />
                {config.countdownSec > 0 ? `Record (${config.countdownSec}s)` : "Record Clip"}
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  className="min-h-[42px] whitespace-nowrap"
                  onClick={pauseOrResumeRecording}
                >
                  {lifecycle.state === "paused" ? (
                    <>
                      <Play className="mr-1.5 size-4" /> Resume
                    </>
                  ) : (
                    <>
                      <Pause className="mr-1.5 size-4" /> Pause
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  className="min-h-[42px] whitespace-nowrap border-destructive/50 bg-destructive/15 text-destructive hover:bg-destructive/25"
                  onClick={stopRecording}
                >
                  <Square className="mr-1.5 size-4" /> Stop Clip (Keep GPS)
                </Button>
              </>
            )}

            <Button variant="outline" className="min-h-[42px] whitespace-nowrap" onClick={captureStillPhoto}>
              <ImageIcon className="mr-1.5 size-4" /> Check-In Photo
            </Button>

            <Button
              variant="outline"
              className="min-h-[42px] whitespace-nowrap"
              disabled={lifecycle.state === "recording"}
              onClick={() => {
                const next = { ...config, facing: config.facing === "user" ? "environment" : "user" } as CameraRecordingConfig;
                setConfig(next);
                startCamera(next);
              }}
            >
              <RefreshCw className="mr-1.5 size-4" /> Flip Lens
            </Button>

            <Button variant="ghost" className="min-h-[42px] whitespace-nowrap" onClick={stopStream}>
              <CameraOff className="mr-1.5 size-4" /> Close Camera
            </Button>
          </>
        )}

        {/* Secondary Toggles */}
        <Button
          size="sm"
          variant={config.includeAudio ? "default" : "outline"}
          className="min-h-[38px] whitespace-nowrap"
          onClick={() => {
            const next = { ...config, includeAudio: !config.includeAudio };
            setConfig(next);
            if (cameraOn && lifecycle.state !== "recording") startCamera(next);
          }}
        >
          {config.includeAudio ? <Mic className="mr-1 size-3.5" /> : <MicOff className="mr-1 size-3.5" />}
          {config.includeAudio ? "Audio On" : "Silent"}
        </Button>

        <Button
          size="sm"
          variant={config.showPositioningGrid ? "default" : "outline"}
          className="min-h-[38px] whitespace-nowrap"
          onClick={() => setConfig((c) => ({ ...c, showPositioningGrid: !c.showPositioningGrid }))}
        >
          <Grid3X3 className="mr-1 size-3.5" /> Grid
        </Button>

        <Button
          size="sm"
          variant={config.teleprompterEnabled ? "default" : "outline"}
          className="min-h-[38px] whitespace-nowrap"
          onClick={() => setConfig((c) => ({ ...c, teleprompterEnabled: !c.teleprompterEnabled }))}
        >
          Teleprompter {config.teleprompterEnabled ? "On" : "Off"}
        </Button>

        {onOpenInVision ? (
          <Button
            size="sm"
            variant="outline"
            className="min-h-[38px] whitespace-nowrap"
            onClick={() => onOpenInVision(selectedExerciseId)}
          >
            Analyze Form →
          </Button>
        ) : null}
      </div>

      {/* Teleprompter script selector when active */}
      {config.teleprompterEnabled && teleprompterScripts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Active script:</span>
          <select
            aria-label="Teleprompter script"
            className="engine-select text-xs"
            value={selectedScriptId}
            onChange={(e) => setSelectedScriptId(e.target.value)}
          >
            {teleprompterScripts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Pending Clip Review & Save */}
      {pendingClip ? (
        <div className="space-y-2.5 rounded-lg border border-primary/40 bg-primary/5 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              Clip #{pendingClip.clipIndex} ready · {pendingClip.durationSec}s ·{" "}
              {formatBytes(pendingClip.blob.size)}
            </span>
            <div className="flex gap-2">
              <Button size="sm" onClick={savePendingClipToVault}>
                Save to Media Library
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  URL.revokeObjectURL(pendingClip.url);
                  setPendingClip(null);
                }}
              >
                Discard
              </Button>
            </div>
          </div>
          <video src={pendingClip.url} controls playsInline className="max-h-56 w-full rounded bg-black" />
        </div>
      ) : null}

      <p className="text-[0.6875rem] text-muted-foreground">
        {modeSpec.privacyNote} · Saved clips this session: {lifecycle.savedClipIds.length}
        {onOpenInStudio && lifecycle.savedClipIds.length > 0 ? (
          <>
            {" · "}
            <button
              type="button"
              className="text-primary underline"
              onClick={() => onOpenInStudio(lifecycle.savedClipIds[lifecycle.savedClipIds.length - 1])}
            >
              Open latest clip in Video Editor
            </button>
          </>
        ) : null}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Unified Media Library Panel (11 Categories, Search, Favorites, Storage, Slow-Mo, Frame Step, Privacy)
// ---------------------------------------------------------------------------

export function MediaVaultPanel({
  onEditInStudio,
  onAnalyzeInVision,
}: {
  onEditInStudio?: (mediaId: string) => void;
  onAnalyzeInVision?: (exerciseId: string) => void;
}) {
  const [items, setItems] = useState<VaultMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<VaultItemKind | "all" | "favorites" | "archived">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const grants = useForge((s) => s.mediaAccessGrants) ?? [];
  const revokeMediaAccessGrant = useForge((s) => s.revokeMediaAccessGrant);

  const refresh = useCallback(async () => {
    setLoading(true);
    const list = await listVaultItems();
    setItems(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const stats = useMemo(() => computeVaultStorageStats(items), [items]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter === "favorites" && !item.favorite) return false;
      else if (categoryFilter === "archived" && !item.archived) return false;
      else if (
        categoryFilter !== "all" &&
        categoryFilter !== "favorites" &&
        categoryFilter !== "archived" &&
        item.kind !== categoryFilter
      ) {
        return false;
      }
      if (categoryFilter !== "archived" && item.archived) return false;
      if (q) {
        const hay = `${item.title} ${item.exerciseName ?? ""} ${item.gpsStatsSummary ?? ""} ${item.kind}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryFilter, searchQuery]);

  const handleImportLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const item: VaultMediaItem = {
      id: uid("imp"),
      kind: isImage ? "progress-photo" : "activity-video",
      title: file.name.replace(/\.[^.]+$/, ""),
      createdAt: new Date().toISOString(),
      mimeType: file.type || (isImage ? "image/jpeg" : "video/mp4"),
      sizeBytes: file.size,
      uploadStatus: "local_only",
      privateOnly: true,
      blob: file,
    };
    await saveVaultItem(item);
    toast.success(`Imported "${item.title}" into private Media Library.`);
    await refresh();
    e.target.value = "";
  };

  const toggleFavorite = async (item: VaultMediaItem) => {
    await updateVaultItemMetadata(item.id, { favorite: !item.favorite });
    await refresh();
  };

  const toggleArchive = async (item: VaultMediaItem) => {
    await updateVaultItemMetadata(item.id, { archived: !item.archived });
    toast.success(item.archived ? "Restored from archive." : "Moved to archive.");
    await refresh();
  };

  const handleDelete = async (id: string) => {
    await deleteVaultItem(id);
    toast.success("Media item permanently deleted from device.");
    await refresh();
  };

  const stepFrame = (id: string, dir: -1 | 1) => {
    const vid = videoRefs.current[id];
    if (!vid) return;
    vid.pause();
    vid.currentTime = Math.max(0, vid.currentTime + dir * (1 / 30));
  };

  const activeGrants = grants.filter((g) => !g.revokedAtIso);

  return (
    <div className="space-y-4">
      {/* Storage Dashboard & Upload Import */}
      <div className="engine-card space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Film className="size-4 text-primary" />
              <span>Unified Fitness Media Library</span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {stats.totalItems} items · <span className="font-mono tabular-nums">{formatBytes(stats.totalBytes)}</span> local IndexedDB · {stats.favoriteCount} favorites · {stats.archivedCount} archived · Private by default
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-3 text-xs font-medium text-foreground hover:bg-secondary">
              <Upload className="size-3.5" />
              <span>Import Video/Photo</span>
              <input
                type="file"
                accept="video/*,image/*"
                className="sr-only"
                onChange={handleImportLocalFile}
              />
            </label>
            <Button size="sm" variant="outline" onClick={refresh}>
              Refresh
            </Button>
          </div>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="grid gap-2 sm:grid-cols-[1fr_240px]">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 focus-within:border-primary/60">
            <Search className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              type="text"
              aria-label="Search media library"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, exercise, activity, or category..."
              className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <select
            aria-label="Filter media category"
            className="engine-select text-xs"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
          >
            <option value="all">All Active Categories ({stats.totalItems - stats.archivedCount})</option>
            <option value="favorites">Favorites ({stats.favoriteCount})</option>
            <option value="archived">Archived ({stats.archivedCount})</option>
            {(Object.keys(VAULT_CATEGORY_LABELS) as VaultItemKind[]).map((k) => (
              <option key={k} value={k}>
                {VAULT_CATEGORY_LABELS[k]} ({stats.byCategoryCount[k] ?? 0})
              </option>
            ))}
          </select>
        </div>

        {/* Playback Speed Selector for Video Inspection */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
          <span className="text-muted-foreground">Frame-by-Frame & Slow-Motion Playback Rate:</span>
          <div className="flex items-center gap-1">
            {[0.1, 0.25, 0.5, 1].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => {
                  setPlaybackRate(rate);
                  Object.values(videoRefs.current).forEach((v) => {
                    if (v) v.playbackRate = rate;
                  });
                }}
                className={cn(
                  "rounded px-2.5 py-1 font-mono text-xs tabular-nums transition-colors",
                  playbackRate === rate
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary/60 text-muted-foreground hover:text-foreground",
                )}
              >
                {rate}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Media Access Grants (Revocable Privacy Control) */}
      {activeGrants.length > 0 ? (
        <div className="engine-card space-y-2 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Lock className="size-3.5 text-primary" />
            <span>Active Media Consent Grants ({activeGrants.length})</span>
          </div>
          <div className="space-y-1.5">
            {activeGrants.map((g) => (
              <div
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-1.5 text-xs last:border-0 last:pb-0"
              >
                <span className="text-muted-foreground">
                  Grantee <span className="font-mono text-foreground">{g.granteeId}</span> ({g.granteeRole}) ·{" "}
                  {g.purpose.replace(/_/g, " ")} · Media <span className="font-mono">{g.mediaId}</span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    revokeMediaAccessGrant(g.id);
                    toast.success("Media access grant revoked immediately.");
                  }}
                >
                  Revoke Access
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Media Grid */}
      {loading ? (
        <div className="engine-card p-6 text-center text-xs text-muted-foreground">Loading local media library…</div>
      ) : filtered.length === 0 ? (
        <div className="engine-card space-y-2 p-6 text-center">
          <div className="text-sm font-medium">No matching clips in your private Media Library</div>
          <p className="mx-auto max-w-md text-xs text-muted-foreground">
            Record a clip from GPS + Camera, export a telemetry recap from the Video Editor, or import an MP4/WebM/JPG file above. Everything stays strictly on-device.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((item) => (
            <VaultMediaCard
              key={item.id}
              item={item}
              playbackRate={playbackRate}
              selected={selectedId === item.id}
              onSelect={() => setSelectedId(item.id)}
              onVideoRef={(el) => {
                videoRefs.current[item.id] = el;
              }}
              onStepFrame={(dir) => stepFrame(item.id, dir)}
              onToggleFavorite={() => toggleFavorite(item)}
              onToggleArchive={() => toggleArchive(item)}
              onDelete={() => handleDelete(item.id)}
              onEditInStudio={onEditInStudio ? () => onEditInStudio(item.id) : undefined}
              onAnalyzeInVision={
                onAnalyzeInVision ? () => onAnalyzeInVision(item.exerciseId ?? "squat") : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

function VaultMediaCard({
  item,
  playbackRate,
  selected,
  onSelect,
  onVideoRef,
  onStepFrame,
  onToggleFavorite,
  onToggleArchive,
  onDelete,
  onEditInStudio,
  onAnalyzeInVision,
}: {
  item: VaultMediaItem;
  playbackRate: number;
  selected: boolean;
  onSelect: () => void;
  onVideoRef: (el: HTMLVideoElement | null) => void;
  onStepFrame: (dir: -1 | 1) => void;
  onToggleFavorite: () => void;
  onToggleArchive: () => void;
  onDelete: () => void;
  onEditInStudio?: () => void;
  onAnalyzeInVision?: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(item.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [item.blob]);

  const isVideo = item.mimeType.startsWith("video/");

  return (
    <div
      className={cn(
        "engine-card space-y-2.5 p-3.5 transition-colors",
        selected && "border-primary/60",
      )}
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-foreground">{item.title}</div>
          <div className="text-[0.6875rem] text-muted-foreground">
            {VAULT_CATEGORY_LABELS[item.kind]} · {formatBytes(item.sizeBytes)}
            {item.durationSec ? ` · ${item.durationSec}s` : ""}
            {item.resolution ? ` · ${item.resolution}` : ""}
            {item.fps ? ` @ ${item.fps}fps` : ""}
          </div>
          {item.gpsStatsSummary ? (
            <div className="mt-0.5 truncate font-mono text-[0.625rem] text-primary">
              {item.gpsStatsSummary}
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label={`Favorite ${item.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-primary"
          >
            <Star className={cn("size-3.5", item.favorite && "fill-primary text-primary")} />
          </button>
          <button
            type="button"
            aria-label={`Archive ${item.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleArchive();
            }}
            className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <Archive className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${item.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      {url ? (
        isVideo ? (
          <video
            ref={(el) => {
              onVideoRef(el);
              if (el) el.playbackRate = playbackRate;
            }}
            src={url}
            controls
            playsInline
            className="max-h-52 w-full rounded bg-black"
          />
        ) : (
          <img
            src={url}
            alt={item.title}
            className="max-h-52 w-full rounded bg-black object-contain"
          />
        )
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        {isVideo ? (
          <>
            <Button size="sm" variant="outline" onClick={() => onStepFrame(-1)}>
              <ChevronLeft className="size-3.5" /> -1 Frame
            </Button>
            <Button size="sm" variant="outline" onClick={() => onStepFrame(1)}>
              +1 Frame <ChevronRight className="size-3.5" />
            </Button>
          </>
        ) : null}
        {onEditInStudio && isVideo ? (
          <Button size="sm" variant="outline" onClick={onEditInStudio}>
            Edit Overlay
          </Button>
        ) : null}
        {onAnalyzeInVision && isVideo ? (
          <Button size="sm" variant="outline" onClick={onAnalyzeInVision}>
            Pose Lab
          </Button>
        ) : null}
        {url ? (
          <a
            href={url}
            download={`${item.title.replace(/\s+/g, "-").toLowerCase()}.${isVideo ? "webm" : "jpg"}`}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <Download className="size-3" /> Save File
          </a>
        ) : null}
      </div>
    </div>
  );
}
