import {
  CheckCircle2,
  Coffee,
  Download,
  Film,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { STAGE_META } from "@/components/avatar";
import { CompanionWorkoutDisplay } from "@/components/companion-stage";
import { AreaLink } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { resolveAvatarPortrait } from "@/lib/avatars";
import { getCompanionById, type CompanionPlayerState } from "@/lib/companions";
import {
  ARCHETYPE_MOTIONS,
  computeSkeleton,
  interpolatePose,
  resolveAnimationArchetype,
  resolveAvatarAppearance,
  resolveExerciseProp,
  type ComputedSkeleton,
  type ExerciseProp,
} from "@/lib/exercise-animation";
import { useForge } from "@/lib/store";
import type { AvatarSpec, AvatarStage, MuscleGroup } from "@/lib/types";
import { cn } from "@/lib/utils";
import { speakCoach, stopSpeaking } from "@/lib/voice-coach";
import {
  GUIDED_WORKOUT_VIDEOS,
  resolveChapterAtTime,
  totalVideoDurationSec,
  type GuidedWorkoutVideo,
} from "@/lib/workout-videos";

const CANVAS_W = 640;
const CANVAS_H = 360;

function drawLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}

function drawMuscleGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
) {
  const grad = ctx.createRadialGradient(x, y, 2, x, y, radius);
  grad.addColorStop(0, `${color}88`);
  grad.addColorStop(1, `${color}00`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawWorkoutVideoFrame(params: {
  ctx: CanvasRenderingContext2D;
  skel: ComputedSkeleton;
  prop: ExerciseProp;
  palette: ReturnType<typeof resolveAvatarAppearance>;
  stageColor: string;
  portraitImg: HTMLImageElement | null;
  isTallPortrait: boolean;
  muscles: MuscleGroup[];
  chapterTitle: string;
  chapterIndex: number;
  chapterCount: number;
  repNumber: number;
  tempo: string;
  cueText: string;
  chapterProgress: number;
}) {
  const {
    ctx,
    skel,
    prop,
    palette,
    stageColor,
    portraitImg,
    isTallPortrait,
    muscles,
    chapterTitle,
    chapterIndex,
    chapterCount,
    repNumber,
    tempo,
    cueText,
    chapterProgress,
  } = params;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // Dark studio backdrop with cyan/amber studio spotlight
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, "#0b1016");
  bg.addColorStop(0.75, "#0d141c");
  bg.addColorStop(1, "#080b0f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const spot = ctx.createRadialGradient(CANVAS_W * 0.5, CANVAS_H * 0.44, 14, CANVAS_W * 0.5, CANVAS_H * 0.44, 240);
  spot.addColorStop(0, `${palette.kit}30`);
  spot.addColorStop(0.6, "#141e2a14");
  spot.addColorStop(1, "#00000000");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Perspective training mat grid
  const floorY = 286;
  ctx.strokeStyle = "#1d2733";
  ctx.lineWidth = 1;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(CANVAS_W / 2 + i * 44, floorY);
    ctx.lineTo(CANVAS_W / 2 + i * 82, CANVAS_H);
    ctx.stroke();
  }
  drawLine(ctx, 52, floorY, CANVAS_W - 52, floorY, "#2a3644", 2);

  // Scale 180x132 skeleton coordinates into 640x360 HD stage
  const sx = (x: number) => 116 + x * 2.26;
  const sy = (y: number) => 22 + y * 2.24;

  // Dynamic ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.52)";
  ctx.beginPath();
  ctx.ellipse(sx(skel.shadowX), floorY + 2, skel.shadowWidth * 1.18, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Apparatus props
  if (prop === "pullupBar") {
    drawLine(ctx, sx(36), sy(14), sx(144), sy(14), "#64748b", 7);
    drawLine(ctx, sx(42), sy(14), sx(42), floorY, "#26313e", 4);
    drawLine(ctx, sx(138), sy(14), sx(138), floorY, "#26313e", 4);
  } else if (prop === "chair") {
    ctx.fillStyle = "#26303d";
    ctx.strokeStyle = "#415064";
    ctx.lineWidth = 2;
    ctx.fillRect(sx(48), sy(84), 72, 13);
    ctx.strokeRect(sx(48), sy(84), 72, 13);
    drawLine(ctx, sx(53), sy(90), sx(53), floorY, "#334155", 6);
    drawLine(ctx, sx(75), sy(90), sx(75), floorY, "#334155", 6);
  } else if (prop === "band") {
    ctx.save();
    ctx.setLineDash([7, 5]);
    drawLine(ctx, sx(skel.ankleL.x), Math.min(floorY - 2, sy(skel.ankleL.y)), sx(skel.handL.x), sy(skel.handL.y), palette.kit, 4);
    ctx.restore();
  }

  // Active muscle activation highlights
  const midTorsoX = sx((skel.hip.x + skel.shoulder.x) / 2);
  const midTorsoY = sy((skel.hip.y + skel.shoulder.y) / 2);
  if (muscles.includes("legs") || muscles.includes("glutes")) {
    drawMuscleGlow(ctx, sx((skel.hip.x + skel.kneeL.x) / 2), sy((skel.hip.y + skel.kneeL.y) / 2), 34, "#F7B32B");
  }
  if (muscles.includes("chest") || muscles.includes("back") || muscles.includes("core")) {
    drawMuscleGlow(ctx, midTorsoX, midTorsoY, 38, palette.kit);
  }
  if (muscles.includes("shoulders") || muscles.includes("arms")) {
    drawMuscleGlow(ctx, sx(skel.elbowL.x), sy(skel.elbowL.y), 28, "#4fd18b");
  }

  // Back arm + leg (depth shaded)
  ctx.save();
  ctx.globalAlpha = 0.62;
  drawLine(ctx, sx(skel.shoulder.x), sy(skel.shoulder.y), sx(skel.elbowR.x), sy(skel.elbowR.y), palette.skin, 13.5);
  drawLine(ctx, sx(skel.elbowR.x), sy(skel.elbowR.y), sx(skel.handR.x), sy(skel.handR.y), palette.skin, 11.5);
  drawLine(ctx, sx(skel.hip.x), sy(skel.hip.y), sx(skel.kneeR.x), sy(skel.kneeR.y), palette.skin, 16);
  drawLine(
    ctx,
    sx(skel.hip.x),
    sy(skel.hip.y),
    sx(skel.hip.x + (skel.kneeR.x - skel.hip.x) * 0.56),
    sy(skel.hip.y + (skel.kneeR.y - skel.hip.y) * 0.56),
    palette.shorts,
    19,
  );
  drawLine(ctx, sx(skel.kneeR.x), sy(skel.kneeR.y), sx(skel.ankleR.x), sy(skel.ankleR.y), palette.skin, 13.5);
  ctx.restore();

  // Torso athletic kit
  drawLine(ctx, sx(skel.hip.x), sy(skel.hip.y), sx(skel.shoulder.x), sy(skel.shoulder.y), palette.kit, 27);
  drawLine(ctx, sx(skel.hip.x), sy(skel.hip.y), sx(skel.shoulder.x), sy(skel.shoulder.y), stageColor, 4.5);
  ctx.fillStyle = palette.shorts;
  ctx.beginPath();
  ctx.arc(sx(skel.hip.x), sy(skel.hip.y), 14, 0, Math.PI * 2);
  ctx.fill();

  // Head (user portrait inside circular stage ring, or vector fallback)
  const hx = sx(skel.head.x);
  const hy = sy(skel.head.y);
  const headR = 25;
  ctx.save();
  ctx.translate(hx, hy);
  const rotDeg = Math.max(-24, Math.min(24, skel.torsoDeg * 0.28));
  ctx.rotate((rotDeg * Math.PI) / 180);

  ctx.fillStyle = "#0d1117";
  ctx.beginPath();
  ctx.arc(0, 0, headR + 1.5, 0, Math.PI * 2);
  ctx.fill();

  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.clip();
    if (isTallPortrait) {
      ctx.drawImage(portraitImg, -46, -44, 98, 164);
    } else {
      ctx.drawImage(portraitImg, -28, -28, 56, 56);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = palette.skin;
    ctx.beginPath();
    ctx.arc(0, 0, headR - 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = stageColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, headR + 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Front leg
  drawLine(ctx, sx(skel.hip.x), sy(skel.hip.y), sx(skel.kneeL.x), sy(skel.kneeL.y), palette.skin, 17);
  drawLine(
    ctx,
    sx(skel.hip.x),
    sy(skel.hip.y),
    sx(skel.hip.x + (skel.kneeL.x - skel.hip.x) * 0.56),
    sy(skel.hip.y + (skel.kneeL.y - skel.hip.y) * 0.56),
    palette.shorts,
    20,
  );
  drawLine(ctx, sx(skel.kneeL.x), sy(skel.kneeL.y), sx(skel.ankleL.x), sy(skel.ankleL.y), palette.skin, 14.5);

  // Sneaker
  ctx.fillStyle = "#1e2631";
  ctx.beginPath();
  ctx.ellipse(sx(skel.ankleL.x) + 6, sy(skel.ankleL.y) + 2, 13.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  drawLine(ctx, sx(skel.ankleL.x) - 5, sy(skel.ankleL.y) + 7, sx(skel.ankleL.x) + 18, sy(skel.ankleL.y) + 7, palette.kit, 3.2);

  // Front arm
  drawLine(ctx, sx(skel.shoulder.x), sy(skel.shoulder.y), sx(skel.elbowL.x), sy(skel.elbowL.y), palette.skin, 14);
  drawLine(
    ctx,
    sx(skel.shoulder.x),
    sy(skel.shoulder.y),
    sx(skel.shoulder.x + (skel.elbowL.x - skel.shoulder.x) * 0.34),
    sy(skel.shoulder.y + (skel.elbowL.y - skel.shoulder.y) * 0.34),
    palette.kit,
    17,
  );
  drawLine(ctx, sx(skel.elbowL.x), sy(skel.elbowL.y), sx(skel.handL.x), sy(skel.handL.y), palette.skin, 12.5);

  // Hand weights
  if (prop === "dumbbells") {
    const dx = sx(skel.handL.x);
    const dy = sy(skel.handL.y);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(dx - 13, dy - 5, 26, 10);
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = palette.kit;
    ctx.lineWidth = 1.5;
    ctx.fillRect(dx - 18, dy - 11, 8, 22);
    ctx.strokeRect(dx - 18, dy - 11, 8, 22);
    ctx.fillRect(dx + 10, dy - 11, 8, 22);
    ctx.strokeRect(dx + 10, dy - 11, 8, 22);
  } else if (prop === "kettlebell") {
    const kx = sx(skel.handL.x);
    const ky = sy(skel.handL.y) + 9;
    ctx.strokeStyle = "#98a3af";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(kx, ky - 7, 8, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#27303a";
    ctx.strokeStyle = palette.kit;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(kx, ky + 4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Broadcast Video Overlays (Top HUD + Bottom Form Caption)
  ctx.fillStyle = "rgba(11, 13, 16, 0.78)";
  ctx.fillRect(16, 14, 248, 44);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.strokeRect(16, 14, 248, 44);

  ctx.fillStyle = "#F7B32B";
  ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(`FORGE DEMO · CHAPTER ${chapterIndex + 1}/${chapterCount}`, 26, 30);
  ctx.fillStyle = "#f4f6f8";
  ctx.font = "600 14px system-ui, -apple-system, sans-serif";
  ctx.fillText(chapterTitle.slice(0, 26), 26, 48);

  // Top-right Rep & Tempo HUD
  ctx.fillStyle = "rgba(11, 13, 16, 0.78)";
  ctx.fillRect(CANVAS_W - 200, 14, 184, 44);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.strokeRect(CANVAS_W - 200, 14, 184, 44);
  ctx.fillStyle = "#22d3ee";
  ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(`PHASE: ${skel.phase.toUpperCase().slice(0, 16)}`, CANVAS_W - 190, 30);
  ctx.fillStyle = "#f4f6f8";
  ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
  const tempoShort = tempo.replace(/\s*controlled/i, "").slice(0, 14);
  ctx.fillText(`REP ${repNumber} · ${tempoShort}`, CANVAS_W - 190, 48);

  // Bottom form caption subtitle bar
  ctx.fillStyle = "rgba(11, 13, 16, 0.86)";
  ctx.fillRect(0, CANVAS_H - 52, CANVAS_W, 52);
  ctx.fillStyle = "#22d3ee";
  ctx.fillRect(0, CANVAS_H - 52, Math.round(CANVAS_W * chapterProgress), 2.5);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(`MUSCLES: ${muscles.join(" · ").toUpperCase()}`, 18, CANVAS_H - 32);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "500 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Coach cue: ${cueText}`, 18, CANVAS_H - 13);
}

export function WorkoutVideoPlayer({
  video,
  spec,
  stage,
  autoPlay = true,
}: {
  video: GuidedWorkoutVideo;
  spec: AvatarSpec;
  stage: AvatarStage;
  autoPlay?: boolean;
}) {
  const settings = useForge((s) => s.settings);
  const totalSec = useMemo(() => totalVideoDurationSec(video), [video]);
  const palette = useMemo(() => resolveAvatarAppearance(spec), [spec]);
  const portrait = useMemo(() => resolveAvatarPortrait(spec), [spec]);
  const stageColor = stage === "spark" ? palette.kit : STAGE_META[stage].ring;

  const [playing, setPlaying] = useState(autoPlay);
  const [resting, setResting] = useState(false);
  const [restSecLeft, setRestSecLeft] = useState(15);
  const [replayNonce, setReplayNonce] = useState(0);
  const [timeSec, setTimeSec] = useState(0);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [voiceNarration, setVoiceNarration] = useState(false);
  const [exporting, setExporting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const portraitImgRef = useRef<HTMLImageElement | null>(null);
  const lastSpokenChapterRef = useRef<number>(-1);
  const reducedMotion = Boolean(settings.reducedMotion);
  const activeCompanion = useMemo(
    () => getCompanionById(settings.workoutCompanionId),
    [settings.workoutCompanionId],
  );
  const playerState: CompanionPlayerState = resting ? "rest" : playing ? "playing" : "paused";

  // Reset when video changes
  useEffect(() => {
    setTimeSec(0);
    setPlaying(autoPlay);
    setResting(false);
    setRestSecLeft(15);
    setReplayNonce((n) => n + 1);
    lastSpokenChapterRef.current = -1;
  }, [video.id, autoPlay]);

  // Preload avatar portrait image for crisp Canvas rendering
  useEffect(() => {
    if (!portrait.src) {
      portraitImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = portrait.src;
    portraitImgRef.current = img;
  }, [portrait.src]);

  const current = useMemo(() => resolveChapterAtTime(video, timeSec), [video, timeSec]);

  // Voice narration per chapter when toggled on
  useEffect(() => {
    if (!voiceNarration || !playing || resting) return;
    if (lastSpokenChapterRef.current !== current.chapterIndex) {
      lastSpokenChapterRef.current = current.chapterIndex;
      speakCoach(`${current.chapter.title}. ${current.chapter.voiceIntro}`, {
        enabled: true,
        persona: settings.coachPersona,
      });
    }
  }, [current.chapter, current.chapterIndex, playing, resting, settings.coachPersona, voiceNarration]);

  useEffect(() => () => stopSpeaking(), []);

  // Independent monotonic rep/session timer (decoupled from animation/asset loading so asset failures never interrupt workouts)
  useEffect(() => {
    if (!playing || resting) return;
    let lastMs = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.25, Math.max(0, (now - lastMs) / 1000)) * speed;
      lastMs = now;
      setTimeSec((prev) => (prev + dt >= totalSec ? 0 : prev + dt));
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, resting, speed, totalSec]);

  // Independent rest phase countdown timer
  useEffect(() => {
    if (!resting) return;
    const id = window.setInterval(() => {
      setRestSecLeft((prev) => {
        if (prev <= 1) {
          setResting(false);
          setPlaying(true);
          return 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [resting]);

  // Draw current reference demo frame to Canvas whenever timeSec or state updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const archetype = resting ? "rest" : resolveAnimationArchetype(current.chapter.exerciseId);
    const prop = resting ? "none" : resolveExerciseProp(current.chapter.exerciseId);
    const motion = ARCHETYPE_MOTIONS[archetype] ?? ARCHETYPE_MOTIONS.squat;
    const repDurSec = Math.max(0.8, motion.durationMs / 1000);
    const repProgress = reducedMotion ? 0.25 : (current.chapterElapsedSec % repDurSec) / repDurSec;
    const repNumber = Math.floor(current.chapterElapsedSec / repDurSec) + 1;
    const pose = interpolatePose(archetype, repProgress);
    const skel = computeSkeleton(pose);
    const cueIdx = Math.floor(current.chapterElapsedSec / 5) % Math.max(1, current.chapter.formCheckpoints.length);
    const cueText = resting
      ? `Active recovery · ${restSecLeft}s rest remaining`
      : (current.chapter.formCheckpoints[cueIdx] ?? "Control each rep");

    drawWorkoutVideoFrame({
      ctx,
      skel,
      prop,
      palette,
      stageColor,
      portraitImg: portraitImgRef.current,
      isTallPortrait: Boolean(portrait.isTallPortrait),
      muscles: current.chapter.muscles,
      chapterTitle: resting ? "Rest & Recover" : current.chapter.title,
      chapterIndex: current.chapterIndex,
      chapterCount: video.chapters.length,
      repNumber,
      tempo: resting ? `${restSecLeft}s rest` : current.chapter.tempo,
      cueText,
      chapterProgress: current.chapterProgress,
    });
  }, [current, palette, portrait.isTallPortrait, reducedMotion, restSecLeft, resting, stageColor, video.chapters.length]);

  const jumpToChapter = (idx: number) => {
    const clamped = Math.max(0, Math.min(video.chapters.length - 1, idx));
    let offset = 0;
    for (let i = 0; i < clamped; i++) offset += video.chapters[i].durationSec;
    lastSpokenChapterRef.current = -1;
    setResting(false);
    setTimeSec(offset);
    setReplayNonce((n) => n + 1);
  };

  const replayCurrentChapter = () => {
    let offset = 0;
    for (let i = 0; i < current.chapterIndex; i++) offset += video.chapters[i].durationSec;
    lastSpokenChapterRef.current = -1;
    setResting(false);
    setTimeSec(offset);
    setPlaying(true);
    setReplayNonce((n) => n + 1);
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.();
    }
  };

  const exportClip = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === "undefined" || !("captureStream" in canvas)) {
      toast.info("Video clip download is not supported in this browser.");
      return;
    }
    try {
      setExporting(true);
      setPlaying(true);
      const stream = canvas.captureStream(30);
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${video.id}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setExporting(false);
        toast.success("4-second HD workout video clip downloaded (.webm).");
      };
      recorder.start();
      window.setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, 4000);
    } catch {
      setExporting(false);
      toast.info("Unable to record clip in this browser.");
    }
  };

  const fmtSec = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  return (
    <div ref={containerRef} className="overflow-hidden rounded-lg border border-border bg-[#0b0e13]">
      {/* 16:9 HD Reference Demo Canvas Surface */}
      <div className="relative aspect-video w-full max-h-[260px] bg-[#080b0f] sm:max-h-[320px] lg:max-h-[340px]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          data-testid="workout-video-canvas"
          onClick={() => setPlaying((p) => !p)}
          className="mx-auto h-full w-full cursor-pointer object-contain"
        />
        {!playing ? (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label="Play workout video"
            className="absolute inset-0 m-auto grid size-14 place-items-center rounded-full border border-primary/70 bg-[#0d1117]/85 text-primary shadow-xl backdrop-blur-sm transition-transform hover:scale-105"
          >
            <Play className="ml-0.5 size-6 fill-current" />
          </button>
        ) : null}
      </div>

      {/* Scrubbable Timeline + Video Transport Bar */}
      <div className="space-y-2.5 border-t border-border bg-card/90 p-3">
        <div className="flex items-center gap-2">
          <span
            data-testid="workout-player-timer"
            className="font-mono text-[0.6875rem] tabular-nums text-muted-foreground"
          >
            {fmtSec(timeSec)}
          </span>
          <input
            type="range"
            min={0}
            max={totalSec}
            step={0.2}
            value={timeSec}
            aria-label="Scrub workout video timeline"
            onChange={(e) => setTimeSec(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-[#F7B32B]"
          />
          <span className="font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
            {fmtSec(totalSec)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (resting) {
                  setResting(false);
                  setPlaying(true);
                } else {
                  setPlaying((p) => !p);
                }
              }}
              aria-label={playing && !resting ? "Pause workout" : "Play workout"}
            >
              {playing && !resting ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              <span className="ml-1 text-xs">{playing && !resting ? "Pause" : "Play"}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant={resting ? "default" : "outline"}
              onClick={() => {
                if (resting) {
                  setResting(false);
                  setPlaying(true);
                } else {
                  setRestSecLeft(15);
                  setResting(true);
                }
              }}
              aria-label={resting ? "End rest and resume workout" : "Start rest break"}
              aria-pressed={resting}
            >
              <Coffee className="size-3.5" />
              <span className="ml-1 text-xs tabular-nums">{resting ? `Rest ${restSecLeft}s` : "Rest"}</span>
            </Button>
            {video.chapters.length > 1 ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => jumpToChapter(current.chapterIndex - 1)}
                  aria-label="Previous exercise chapter"
                >
                  <SkipBack className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => jumpToChapter(current.chapterIndex + 1)}
                  aria-label="Next exercise chapter"
                >
                  <SkipForward className="size-3.5" />
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={replayCurrentChapter}
              aria-label="Replay current exercise"
            >
              <RotateCcw className="size-3.5" />
              <span className="ml-1 hidden text-xs sm:inline">Replay</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 0.5 : s === 0.5 ? 1.5 : 1))}
              className="min-h-[32px] rounded-sm border border-border px-2 font-mono text-[0.6875rem] text-muted-foreground hover:border-primary/50 hover:text-foreground"
            >
              {speed}×
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !voiceNarration;
                setVoiceNarration(next);
                if (!next) {
                  stopSpeaking();
                } else {
                  lastSpokenChapterRef.current = -1;
                  speakCoach(`${current.chapter.title}. ${current.chapter.voiceIntro}`, {
                    enabled: true,
                    persona: settings.coachPersona,
                  });
                }
              }}
              aria-label={voiceNarration ? "Mute video voice narration" : "Enable video voice narration"}
              className={cn(
                "inline-flex min-h-[32px] items-center gap-1 rounded-sm border px-2 text-xs transition-colors",
                voiceNarration
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {voiceNarration ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
              Voice
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={exportClip}
              aria-label="Download 4-second video clip"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-sm border border-border px-2 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground disabled:opacity-50"
            >
              <Download className="size-3.5" />
              {exporting ? "Saving…" : "Clip"}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Fullscreen video"
              className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground"
            >
              <Maximize2 className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Exercise instructions paired directly beside the chosen Workout Companion */}
        <div
          className={cn(
            "grid gap-3 border-t border-border pt-3",
            activeCompanion ? "md:grid-cols-[1fr_220px]" : "grid-cols-1",
          )}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground" data-testid="workout-player-chapter-title">
                {resting ? `Rest break · Next: ${current.chapter.title}` : current.chapter.title}
              </span>
              <span className="font-mono text-[0.6875rem] tabular-nums text-primary">
                {current.chapter.repsLabel} · {current.chapter.tempo}
              </span>
            </div>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {current.chapter.formCheckpoints.map((cp, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-ok" />
                  <span>{cp}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
              <span className="text-[0.6875rem] text-muted-foreground">
                Companion: {activeCompanion ? activeCompanion.name : "None"}
              </span>
              <AreaLink
                to="/settings"
                tab="companion"
                className="text-xs font-medium text-primary hover:underline"
              >
                Change companion
              </AreaLink>
            </div>

            {video.chapters.length > 1 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {video.chapters.map((ch, idx) => (
                  <button
                    key={ch.exerciseId + idx}
                    type="button"
                    onClick={() => jumpToChapter(idx)}
                    className={cn(
                      "min-h-[34px] rounded-sm border px-2 py-1 text-[0.6875rem] transition-colors",
                      idx === current.chapterIndex
                        ? "border-primary bg-primary/15 font-medium text-foreground"
                        : "border-border bg-background/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {idx + 1}. {ch.title}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {activeCompanion ? (
            <CompanionWorkoutDisplay
              exerciseId={current.chapter.exerciseId}
              exerciseName={current.chapter.title}
              playerState={playerState}
              speed={speed}
              replayNonce={replayNonce}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function WorkoutVideoLibrary() {
  const avatarSpec = useForge((s) => s.profile.avatar);
  const avatarStage = useForge((s) => s.avatar.stage);
  const [selectedId, setSelectedId] = useState<string>(GUIDED_WORKOUT_VIDEOS[0].id);
  const [category, setCategory] = useState<string>("All");

  const activeVideo =
    GUIDED_WORKOUT_VIDEOS.find((v) => v.id === selectedId) ?? GUIDED_WORKOUT_VIDEOS[0];

  const categories = ["All", "Strength", "HIIT", "Upper Body", "Lower Body", "Core"];
  const filtered =
    category === "All"
      ? GUIDED_WORKOUT_VIDEOS
      : GUIDED_WORKOUT_VIDEOS.filter((v) => v.category === category);

  return (
    <div className="space-y-4">
      {/* Featured Active Video Player */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="engine-kicker text-primary">Now playing · {activeVideo.category}</div>
            <h2 className="text-base font-semibold">{activeVideo.title}</h2>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {activeVideo.totalMinutes} min · ~{activeVideo.caloriesEst} kcal · {activeVideo.chapters.length} moves
          </span>
        </div>
        <WorkoutVideoPlayer video={activeVideo} spec={avatarSpec} stage={avatarStage} />
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={cn(
              "min-h-[34px] rounded-md border px-2.5 text-xs transition-colors",
              category === cat
                ? "border-primary bg-primary/15 text-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Guided Workout Video Cards */}
      <div className="grid gap-3 sm:grid-cols-2">
        {filtered.map((vid) => {
          const isCurrent = vid.id === activeVideo.id;
          return (
            <button
              key={vid.id}
              type="button"
              onClick={() => setSelectedId(vid.id)}
              className={cn(
                "engine-card flex flex-col justify-between p-3.5 text-left transition-colors",
                isCurrent ? "border-primary bg-primary/10" : "hover:border-primary/45",
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                    <Film className="size-3" />
                    {vid.category} · {vid.level}
                  </span>
                  <span className="font-mono text-[0.6875rem] text-muted-foreground">
                    {vid.totalMinutes} min
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-semibold text-foreground">{vid.title}</div>
                <p className="mt-1 text-xs text-muted-foreground">{vid.summary}</p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-border pt-2 font-mono text-[0.625rem] text-muted-foreground">
                <span>{vid.equipmentLabel}</span>
                <span className="text-primary">{isCurrent ? "Playing now" : "Watch demo →"}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WorkoutVideoModal({
  video,
  onClose,
}: {
  video: GuidedWorkoutVideo | null;
  onClose: () => void;
}) {
  const avatarSpec = useForge((s) => s.profile.avatar);
  const avatarStage = useForge((s) => s.avatar.stage);

  useEffect(() => {
    if (!video) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [video, onClose]);

  if (!video) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-background/85 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-lg border border-border bg-card p-4 shadow-2xl sm:rounded-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="engine-kicker text-primary">Workout video demo</div>
            <h2 className="truncate text-base font-semibold">{video.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workout video"
            className="grid size-9 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <WorkoutVideoPlayer video={video} spec={avatarSpec} stage={avatarStage} />
      </div>
    </div>
  );
}
