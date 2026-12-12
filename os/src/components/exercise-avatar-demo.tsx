import { Pause, Play } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { STAGE_META } from "@/components/avatar";
import { resolveAvatarPortrait } from "@/lib/avatars";
import {
  ARCHETYPE_MOTIONS,
  computeSkeleton,
  interpolatePose,
  resolveAnimationArchetype,
  resolveAvatarAppearance,
  resolveExerciseProp,
  type AnimationArchetype,
  type ExerciseProp,
} from "@/lib/exercise-animation";
import type { AvatarSpec, AvatarStage } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ExerciseAvatarDemo({
  exerciseId,
  archetype: archetypeOverride,
  prop: propOverride,
  spec,
  stage,
  size = "md",
  showControls = true,
  className,
  portraitSrc,
  paletteOverride,
  playing: controlledPlaying,
  onPlayingChange,
  replayNonce = 0,
  fill = false,
}: {
  exerciseId?: string;
  archetype?: AnimationArchetype;
  prop?: ExerciseProp;
  /** User avatar spec. Optional when portraitSrc + paletteOverride fully describe the figure (coach mode). */
  spec?: AvatarSpec;
  stage?: AvatarStage;
  size?: "sm" | "md" | "lg";
  showControls?: boolean;
  className?: string;
  /** Explicit head portrait (e.g. the selected coach's face) — overrides the spec portrait. */
  portraitSrc?: string;
  /** Explicit body palette (e.g. the selected coach's kit) — overrides the spec palette. */
  paletteOverride?: { skin: string; kit: string; shorts: string; hair: string };
  /** Controlled playback. When provided, the internal toggle reports via onPlayingChange. */
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  /** Bump to restart the motion cycle from the first frame. */
  replayNonce?: number;
  /** Fill the parent box instead of the fixed demo heights. */
  fill?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const archetype: AnimationArchetype =
    archetypeOverride ?? (exerciseId ? resolveAnimationArchetype(exerciseId) : "squat");
  const prop: ExerciseProp = propOverride ?? (exerciseId ? resolveExerciseProp(exerciseId) : "none");
  const motion = ARCHETYPE_MOTIONS[archetype] ?? ARCHETYPE_MOTIONS.squat;
  const effectiveSpec: AvatarSpec =
    spec ?? { skin: "#c98d64", color: "#F7B32B", style: "spark" };
  const palette = paletteOverride
    ? { ...paletteOverride, accessory: "none" as const }
    : resolveAvatarAppearance(effectiveSpec);
  const portrait = portraitSrc
    ? { src: portraitSrc, isTallPortrait: false }
    : resolveAvatarPortrait(effectiveSpec);
  const stageMeta = STAGE_META[stage ?? "spark"];

  const [internalPlaying, setInternalPlaying] = useState(true);
  const playing = controlledPlaying ?? internalPlaying;
  const setPlaying = (next: boolean | ((prev: boolean) => boolean)) => {
    const value = typeof next === "function" ? next(playing) : next;
    if (controlledPlaying === undefined) setInternalPlaying(value);
    onPlayingChange?.(value);
  };
  const [progress, setProgress] = useState(0.18);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  // Restart the motion cycle on exercise change or explicit replay.
  useEffect(() => {
    setProgress(0.02);
    lastTsRef.current = null;
  }, [archetype, replayNonce]);

  useEffect(() => {
    if (!playing) {
      lastTsRef.current = null;
      return;
    }
    // In controlled mode the parent owns reduced-motion policy (explicit Play still animates).
    const reduced =
      controlledPlaying === undefined &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const tick = (ts: number) => {
      if (lastTsRef.current !== null) {
        const dt = Math.min(64, ts - lastTsRef.current);
        setProgress((prev) => (prev + dt / motion.durationMs) % 1);
      }
      lastTsRef.current = ts;
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
    };
  }, [playing, motion.durationMs, controlledPlaying]);

  const pose = interpolatePose(archetype, progress);
  const skel = computeSkeleton(pose);

  const r2 = (n: number) => Math.round(n * 100) / 100;
  // Midpoints for realistic shorts/shirt coverage on limbs
  const thighMidL = {
    x: r2(skel.hip.x + (skel.kneeL.x - skel.hip.x) * 0.56),
    y: r2(skel.hip.y + (skel.kneeL.y - skel.hip.y) * 0.56),
  };
  const thighMidR = {
    x: r2(skel.hip.x + (skel.kneeR.x - skel.hip.x) * 0.56),
    y: r2(skel.hip.y + (skel.kneeR.y - skel.hip.y) * 0.56),
  };
  const heightClass = fill ? "h-full w-full" : size === "sm" ? "h-24" : size === "lg" ? "h-40" : "h-32";

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-[#0d1117]",
        fill ? "" : "rounded-md border border-border",
        heightClass,
        className,
      )}
    >
      <svg
        viewBox="0 0 180 132"
        className="h-full w-full"
        role="img"
        aria-label={`Animated athlete avatar demonstrating ${motion.label}`}
      >
        <defs>
          <radialGradient id={`spot-${uid}`} cx="50%" cy="48%" r="58%">
            <stop offset="0%" stopColor={palette.kit} stopOpacity="0.18" />
            <stop offset="68%" stopColor="#0f141b" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#0b0d10" stopOpacity="0" />
          </radialGradient>
          <clipPath id={`head-clip-${uid}`}>
            <circle cx="0" cy="0" r="11.5" />
          </clipPath>
        </defs>

        {/* Studio backdrop glow + subtle gym mat floor */}
        <rect width="180" height="132" fill={`url(#spot-${uid})`} />
        <line x1="16" y1="118" x2="164" y2="118" stroke="#222b35" strokeWidth="1.5" strokeLinecap="round" />

        {/* Dynamic ground shadow */}
        <ellipse
          cx={skel.shadowX}
          cy="118.5"
          rx={r2(skel.shadowWidth * 0.5)}
          ry="3.2"
          fill="#000000"
          fillOpacity="0.5"
        />

        {/* Apparatus: Pull-up bar */}
        {prop === "pullupBar" ? (
          <g>
            <line x1="36" y1="14" x2="144" y2="14" stroke="#4b5563" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="42" y1="14" x2="42" y2="118" stroke="#1f2730" strokeWidth="2" />
            <line x1="138" y1="14" x2="138" y2="118" stroke="#1f2730" strokeWidth="2" />
          </g>
        ) : null}

        {/* Apparatus: Chair / bench */}
        {prop === "chair" ? (
          <g>
            <rect x="48" y="84" width="32" height="6" rx="2" fill="#232c37" stroke="#364252" strokeWidth="1" />
            <line x1="53" y1="90" x2="53" y2="118" stroke="#2e3846" strokeWidth="3" strokeLinecap="round" />
            <line x1="75" y1="90" x2="75" y2="118" stroke="#2e3846" strokeWidth="3" strokeLinecap="round" />
          </g>
        ) : null}

        {/* Apparatus: Resistance band */}
        {prop === "band" ? (
          <line
            x1={skel.ankleL.x}
            y1={Math.min(116, skel.ankleL.y)}
            x2={skel.handL.x}
            y2={skel.handL.y}
            stroke={palette.kit}
            strokeWidth="2.2"
            strokeDasharray="3 2"
            strokeOpacity="0.8"
          />
        ) : null}

        {/* === BACK ARM (depth shaded) === */}
        <g opacity="0.62">
          <line
            x1={skel.shoulder.x}
            y1={skel.shoulder.y}
            x2={skel.elbowR.x}
            y2={skel.elbowR.y}
            stroke={palette.skin}
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <line
            x1={skel.elbowR.x}
            y1={skel.elbowR.y}
            x2={skel.handR.x}
            y2={skel.handR.y}
            stroke={palette.skin}
            strokeWidth="5.4"
            strokeLinecap="round"
          />
          {prop === "dumbbells" ? (
            <g transform={`translate(${skel.handR.x}, ${skel.handR.y})`}>
              <rect x="-5.5" y="-2.5" width="11" height="5" rx="1.5" fill="#98a3af" />
              <rect x="-7" y="-4" width="3" height="8" rx="1" fill="#4b5563" />
              <rect x="4" y="-4" width="3" height="8" rx="1" fill="#4b5563" />
            </g>
          ) : null}
        </g>

        {/* === BACK LEG (depth shaded) === */}
        <g opacity="0.62">
          <line
            x1={skel.hip.x}
            y1={skel.hip.y}
            x2={skel.kneeR.x}
            y2={skel.kneeR.y}
            stroke={palette.skin}
            strokeWidth="7.4"
            strokeLinecap="round"
          />
          <line
            x1={skel.hip.x}
            y1={skel.hip.y}
            x2={thighMidR.x}
            y2={thighMidR.y}
            stroke={palette.shorts}
            strokeWidth="8.6"
            strokeLinecap="round"
          />
          <line
            x1={skel.kneeR.x}
            y1={skel.kneeR.y}
            x2={skel.ankleR.x}
            y2={skel.ankleR.y}
            stroke={palette.skin}
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <ellipse cx={r2(skel.ankleR.x + 2.5)} cy={r2(skel.ankleR.y + 1)} rx="5.5" ry="2.8" fill="#232c37" />
        </g>

        {/* === ATHLETIC TORSO === */}
        <line
          x1={skel.hip.x}
          y1={skel.hip.y}
          x2={skel.shoulder.x}
          y2={skel.shoulder.y}
          stroke={palette.kit}
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        {/* Stage trim stripe along torso */}
        <line
          x1={skel.hip.x}
          y1={skel.hip.y}
          x2={skel.shoulder.x}
          y2={skel.shoulder.y}
          stroke={stageMeta.ring}
          strokeOpacity="0.45"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Shorts waist anchor */}
        <circle cx={skel.hip.x} cy={skel.hip.y} r="6.4" fill={palette.shorts} />

        {/* === HEAD (real cropped portrait for presets/photos, or vector for custom) === */}
        {portrait.src ? (
          <g
            transform={`translate(${skel.head.x}, ${skel.head.y}) rotate(${r2(
              Math.max(-24, Math.min(24, skel.torsoDeg * 0.28)),
            )})`}
          >
            <circle cx="0" cy="0" r="12.2" fill="#0d1117" />
            <g clipPath={`url(#head-clip-${uid})`}>
              {portrait.isTallPortrait ? (
                <image
                  href={portrait.src}
                  x="-21"
                  y="-20.5"
                  width="46"
                  height="76.5"
                  preserveAspectRatio="xMidYMin slice"
                />
              ) : (
                <image
                  href={portrait.src}
                  x="-13"
                  y="-13"
                  width="26"
                  height="26"
                  preserveAspectRatio="xMidYMid slice"
                />
              )}
            </g>
            <circle
              cx="0"
              cy="0"
              r="11.8"
              fill="none"
              stroke={stage === "spark" ? palette.kit : stageMeta.ring}
              strokeWidth="1.7"
            />
          </g>
        ) : (
          <g transform={`translate(${skel.head.x}, ${skel.head.y}) rotate(${r2(skel.torsoDeg * 0.45)})`}>
            {stage !== "spark" ? (
              <circle cx="0" cy="0" r="10.2" fill="none" stroke={stageMeta.ring} strokeOpacity="0.32" strokeWidth="1.2" />
            ) : null}
            <circle cx="0" cy="0" r="8" fill={palette.skin} />
            {/* Sculpted hair cap */}
            <path d="M-8 -1 C-8 -7.5 -3 -9.5 2 -9 C6.5 -8.5 8.5 -5 8 -2 C4.5 -4.5 -3 -4.5 -8 -1 Z" fill={palette.hair} />
            {/* Headband or Sport Visor */}
            {palette.accessory === "headband" ? (
              <rect x="-8" y="-4" width="16" height="2.6" rx="1.2" fill={palette.kit} />
            ) : palette.accessory === "visor" ? (
              <rect x="-1" y="-3.2" width="9.5" height="2.6" rx="1.2" fill="#0b0d10" stroke={palette.kit} strokeWidth="0.9" />
            ) : null}
            {/* Subtle eye facing direction */}
            <circle cx="3.6" cy="-0.4" r="1" fill="#11161d" />
          </g>
        )}

        {/* === FRONT LEG === */}
        <g>
          <line
            x1={skel.hip.x}
            y1={skel.hip.y}
            x2={skel.kneeL.x}
            y2={skel.kneeL.y}
            stroke={palette.skin}
            strokeWidth="7.8"
            strokeLinecap="round"
          />
          <line
            x1={skel.hip.x}
            y1={skel.hip.y}
            x2={thighMidL.x}
            y2={thighMidL.y}
            stroke={palette.shorts}
            strokeWidth="9.2"
            strokeLinecap="round"
          />
          <line
            x1={skel.kneeL.x}
            y1={skel.kneeL.y}
            x2={skel.ankleL.x}
            y2={skel.ankleL.y}
            stroke={palette.skin}
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          {/* Athletic sneaker with accent sole */}
          <ellipse cx={r2(skel.ankleL.x + 2.8)} cy={r2(skel.ankleL.y + 1)} rx="6" ry="3" fill="#1e2631" />
          <line
            x1={r2(skel.ankleL.x - 2)}
            y1={r2(skel.ankleL.y + 3.2)}
            x2={r2(skel.ankleL.x + 8)}
            y2={r2(skel.ankleL.y + 3.2)}
            stroke={palette.kit}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>

        {/* === FRONT ARM + WEIGHTS === */}
        <g>
          <line
            x1={skel.shoulder.x}
            y1={skel.shoulder.y}
            x2={skel.elbowL.x}
            y2={skel.elbowL.y}
            stroke={palette.skin}
            strokeWidth="6.4"
            strokeLinecap="round"
          />
          {/* Short sleeve cuff */}
          <line
            x1={skel.shoulder.x}
            y1={skel.shoulder.y}
            x2={r2(skel.shoulder.x + (skel.elbowL.x - skel.shoulder.x) * 0.34)}
            y2={r2(skel.shoulder.y + (skel.elbowL.y - skel.shoulder.y) * 0.34)}
            stroke={palette.kit}
            strokeWidth="7.6"
            strokeLinecap="round"
          />
          <line
            x1={skel.elbowL.x}
            y1={skel.elbowL.y}
            x2={skel.handL.x}
            y2={skel.handL.y}
            stroke={palette.skin}
            strokeWidth="5.6"
            strokeLinecap="round"
          />
          <circle cx={skel.handL.x} cy={skel.handL.y} r="3.2" fill={palette.skin} />

          {/* Dumbbell prop */}
          {prop === "dumbbells" ? (
            <g transform={`translate(${skel.handL.x}, ${skel.handL.y})`}>
              <rect x="-6" y="-2.2" width="12" height="4.4" rx="1.4" fill="#cbd5e1" />
              <rect x="-8" y="-4.8" width="3.5" height="9.6" rx="1.2" fill="#334155" stroke={palette.kit} strokeWidth="0.7" />
              <rect x="4.5" y="-4.8" width="3.5" height="9.6" rx="1.2" fill="#334155" stroke={palette.kit} strokeWidth="0.7" />
            </g>
          ) : null}

          {/* Kettlebell prop */}
          {prop === "kettlebell" ? (
            <g transform={`translate(${skel.handL.x}, ${skel.handL.y + 4})`}>
              <path d="M-3.5 -3.5 A3.5 3.5 0 0 1 3.5 -3.5" fill="none" stroke="#98a3af" strokeWidth="1.8" />
              <circle cx="0" cy="2" r="5.5" fill="#27303a" stroke={palette.kit} strokeWidth="1" />
            </g>
          ) : null}
        </g>
      </svg>

      {/* Subtle phase label + play/pause control */}
      <div className="pointer-events-none absolute inset-x-2 bottom-1.5 flex items-center justify-between gap-2">
        <span className="rounded-sm bg-background/80 px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase tracking-wider text-muted-foreground backdrop-blur-sm">
          {skel.phase}
        </span>
        {showControls ? (
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause exercise animation" : "Play exercise animation"}
            className="pointer-events-auto grid size-7 place-items-center rounded-sm border border-border bg-background/85 text-muted-foreground backdrop-blur-sm transition-colors hover:border-primary/50 hover:text-foreground"
          >
            {playing ? <Pause className="size-3" /> : <Play className="size-3" />}
          </button>
        ) : null}
      </div>
    </div>
  );
}
