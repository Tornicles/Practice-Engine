import { useEffect, useState } from "react";
import {
  resolveCompanionArchetype,
  type CompanionCoreExerciseKey,
  type CompanionPlayerState,
  type CompanionRigPalette,
  type WorkoutCompanion,
} from "@/lib/companions";
import {
  ARCHETYPE_MOTIONS,
  computeSkeleton,
  interpolatePose,
} from "@/lib/exercise-animation";

interface CompanionRig2DProps {
  companion: WorkoutCompanion;
  exerciseKey: CompanionCoreExerciseKey;
  playerState: CompanionPlayerState;
  speed?: number;
  replayNonce?: number;
  className?: string;
}

function renderCharacterHead(
  palette: CompanionRigPalette,
  hx: number,
  hy: number,
  torsoDeg: number,
) {
  const rot = Math.max(-24, Math.min(24, torsoDeg * 0.28));

  if (palette.hairStyle === "hijab" && palette.hijab) {
    // 05 | Functional Fitness — Flat illustration with layered teal sports hijab
    return (
      <g transform={`translate(${hx} ${hy}) rotate(${rot})`}>
        {/* Draped hijab back / neck cover */}
        <path
          d="M-11.5 -2 C-12 6, -9 13, 0 14.5 C9 13, 12 6, 11.5 -2 C11.5 -10.5, 6.5 -14, 0 -14 C-6.5 -14, -11.5 -10.5, -11.5 -2 Z"
          fill={palette.hijab.outer}
        />
        {/* Hijab fold layer */}
        <path
          d="M-9.5 6.5 Q0 12 9.5 6.5 Q8 13 0 14.5 Q-8 13 -9.5 6.5 Z"
          fill={palette.hijab.inner}
        />
        {/* Undercap */}
        <ellipse cx={1} cy={-3.5} rx={7.5} ry={7.5} fill={palette.hijab.undercap} />
        {/* Face */}
        <ellipse cx={1.8} cy={-1.5} rx={6.4} ry={7.1} fill={palette.skin} />
        {/* Warm smile & brows (clean flat illustration, no heavy black outline) */}
        <path d="M-1.2 -4.2 Q1 -5.2 3.2 -4.1" stroke="#2a1d17" strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <path d="M4.3 -4.1 Q5.6 -5 6.8 -4.0" stroke="#2a1d17" strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <circle cx={1.4} cy={-2.2} r={0.95} fill="#1f1713" />
        <circle cx={5.4} cy={-2.2} r={0.95} fill="#1f1713" />
        <path d="M1.2 1.8 Q3.5 3.4 5.5 1.7" stroke="#a66348" strokeWidth={1.1} fill="none" strokeLinecap="round" />
      </g>
    );
  }

  if (palette.hairStyle === "curly-bun") {
    // 04 | Boxing — Comic-book style with voluminous curly bun, bold ink lines, gold hoop
    return (
      <g transform={`translate(${hx} ${hy}) rotate(${rot})`}>
        {/* High curly bun */}
        <circle cx={-7} cy={-11} r={6.2} fill={palette.hair} stroke={palette.outline} strokeWidth={1.6} />
        <circle cx={-10.5} cy={-8.2} r={4.2} fill={palette.hair} stroke={palette.outline} strokeWidth={1.5} />
        <circle cx={-4.5} cy={-13.2} r={4.4} fill={palette.hair} stroke={palette.outline} strokeWidth={1.5} />
        {/* Hair band */}
        <path d="M-6.5 -9 Q-4 -6.5 -2 -9" stroke="#60a5fa" strokeWidth={1.5} fill="none" />
        {/* Head */}
        <circle cx={0.5} cy={-1} r={8.6} fill={palette.skin} stroke={palette.outline} strokeWidth={1.8} />
        {/* Swept dark brown hair */}
        <path
          d="M-8 -1.5 C-8.5 -9, -1 -11, 5.5 -8 C8 -6.5, 8.8 -3.5, 8.2 -1 C6 -5, 1.5 -5.8, -3 -4.2 C-5.2 -3.2, -6.5 -1.5, -8 -1.5 Z"
          fill={palette.hair}
          stroke={palette.outline}
          strokeWidth={1.4}
        />
        {/* Gold hoop earring */}
        <circle cx={-4.5} cy={2.4} r={1.8} fill="none" stroke="#eab308" strokeWidth={1.2} />
        {/* Expressive comic brows & eyes */}
        <path d="M0 -3.2 L3.5 -3.7" stroke={palette.outline} strokeWidth={1.3} strokeLinecap="round" />
        <path d="M5 -3.6 L7.4 -3" stroke={palette.outline} strokeWidth={1.3} strokeLinecap="round" />
        <circle cx={2.2} cy={-1.6} r={1.0} fill={palette.outline} />
        <circle cx={6.0} cy={-1.6} r={1.0} fill={palette.outline} />
        <path d="M2.2 2.4 Q4.3 3.6 6.2 2.2" stroke={palette.outline} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      </g>
    );
  }

  // 03 | HIIT — Sports anime with spiky dark hair & crisp cel-shaded jaw
  return (
    <g transform={`translate(${hx} ${hy}) rotate(${rot})`}>
      {/* Head / angular anime chin */}
      <path
        d="M-7.5 -3 C-7.5 -9.5, 7.5 -9.5, 8 -2.5 C8.2 3, 5.5 7, 1.5 8.2 C-3 7.5, -7.2 3.5, -7.5 -3 Z"
        fill={palette.skin}
        stroke={palette.outline}
        strokeWidth={1.4}
      />
      {/* Spiky sports-anime hair */}
      <path
        d="M-9 -2 L-10.5 -6.5 L-7 -7 L-8.5 -11.5 L-3.5 -9.5 L-2 -13.5 L1.5 -10 L5.5 -12.8 L5.5 -8.8 L9.5 -9.5 L7.5 -5.5 L9.5 -3.5 L6.5 -3.5 C4.5 -6.5, -3.5 -6.5, -6.5 -2.5 Z"
        fill={palette.hair}
        stroke={palette.outline}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      {/* Sharp anime brows & determined eyes */}
      <path d="M-0.5 -2.8 L3.2 -2.1" stroke={palette.outline} strokeWidth={1.3} strokeLinecap="round" />
      <path d="M4.6 -2.1 L7.4 -2.8" stroke={palette.outline} strokeWidth={1.3} strokeLinecap="round" />
      <rect x={1.2} y={-1.2} width={1.8} height={1.4} rx={0.4} fill={palette.outline} />
      <rect x={5.0} y={-1.2} width={1.8} height={1.4} rx={0.4} fill={palette.outline} />
      <path d="M1.6 3.0 Q3.8 4.2 5.8 2.8" stroke={palette.outline} strokeWidth={1.1} fill="none" strokeLinecap="round" />
    </g>
  );
}

export function CompanionRig2D({
  companion,
  exerciseKey,
  playerState,
  speed = 1,
  replayNonce = 0,
  className,
}: CompanionRig2DProps) {
  const palette = companion.rigPalette;
  const archetype = resolveCompanionArchetype(exerciseKey, playerState);
  const motion = ARCHETYPE_MOTIONS[archetype] ?? ARCHETYPE_MOTIONS.squat;
  const [progress, setProgress] = useState(0);

  // Reset phase cleanly when exercise changes or Replay is tapped
  useEffect(() => {
    setProgress(0);
  }, [exerciseKey, replayNonce, archetype]);

  useEffect(() => {
    if (playerState === "paused") return;
    let rafId = 0;
    let lastTs: number | null = null;
    const durMs = Math.max(600, motion.durationMs / Math.max(0.25, speed));

    const tick = (ts: number) => {
      if (lastTs !== null) {
        const dt = Math.min(64, ts - lastTs);
        setProgress((prev) => (prev + dt / durMs) % 1);
      }
      lastTs = ts;
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [motion.durationMs, playerState, speed]);

  if (!palette) return null;

  const pose = interpolatePose(archetype, progress);
  const skel = computeSkeleton(pose);
  const isComic = palette.style === "comic";
  const isFlat = palette.style === "flat";
  const isLongSleeve = palette.style === "flat";
  const hasOutline = !isFlat;
  const ow = palette.outlineWidth;

  const strokeLimb = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number,
    key?: string,
  ) => (
    <g key={key}>
      {hasOutline ? (
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={palette.outline}
          strokeWidth={width + ow * 2}
          strokeLinecap="round"
        />
      ) : null}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
      />
    </g>
  );

  // Midpoint helpers for sleeves & stripes
  const sleeveEnd = (a: { x: number; y: number }, b: { x: number; y: number }, frac: number) => ({
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
  });

  const backUpperEnd = sleeveEnd(skel.shoulder, skel.elbowR, isLongSleeve ? 1 : 0.42);
  const frontUpperEnd = sleeveEnd(skel.shoulder, skel.elbowL, isLongSleeve ? 1 : 0.42);
  const handWrapStartL = sleeveEnd(skel.elbowL, skel.handL, 0.7);
  const handWrapStartR = sleeveEnd(skel.elbowR, skel.handR, 0.7);

  return (
    <svg
      viewBox="0 0 180 138"
      className={className}
      role="img"
      aria-label={`${companion.name} (${companion.styleLabel}) demonstrating ${
        playerState === "rest" ? "active rest breathing" : exerciseKey.replace("-", " ")
      }`}
      data-testid="companion-2d-rig"
      data-companion-id={companion.id}
      data-player-state={playerState}
      data-phase={skel.phase}
    >
      <defs>
        <radialGradient id={`rig-spot-${companion.id}`} cx="50%" cy="46%" r="58%">
          <stop offset="0%" stopColor={companion.accentColor} stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0b0e13" stopOpacity="0" />
        </radialGradient>
        {isComic ? (
          <pattern id="comic-dots" width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.9" fill="#60a5fa" opacity="0.14" />
          </pattern>
        ) : null}
      </defs>

      {/* Studio backdrop subtly tuned per art style */}
      <rect x={0} y={0} width={180} height={138} rx={8} fill="#0d1118" />
      {isComic ? <rect x={0} y={0} width={180} height={138} rx={8} fill="url(#comic-dots)" /> : null}
      <rect x={0} y={0} width={180} height={138} rx={8} fill={`url(#rig-spot-${companion.id})`} />

      {/* Ground line + dynamic shadow */}
      <line x1={16} y1={122} x2={164} y2={122} stroke="#232c38" strokeWidth={1.5} />
      <ellipse
        cx={skel.shadowX}
        cy={122}
        rx={skel.shadowWidth * 0.56}
        ry={3.8}
        fill="#000"
        opacity={0.45}
      />

      {/* Back limbs (depth shaded) */}
      <g opacity={0.74}>
        {/* Back leg (full joggers) */}
        {strokeLimb(skel.hip.x, skel.hip.y, skel.kneeR.x, skel.kneeR.y, palette.bottom, 8.6)}
        {strokeLimb(skel.kneeR.x, skel.kneeR.y, skel.ankleR.x, skel.ankleR.y, palette.bottom, 7.2)}
        {/* Back shoe */}
        <ellipse
          cx={skel.ankleR.x + 2.5}
          cy={skel.ankleR.y + 1.5}
          rx={5.8}
          ry={2.8}
          fill={palette.shoe}
          stroke={hasOutline ? palette.outline : "none"}
          strokeWidth={1.1}
        />
        {/* Back arm */}
        {strokeLimb(
          skel.shoulder.x,
          skel.shoulder.y,
          skel.elbowR.x,
          skel.elbowR.y,
          isLongSleeve ? palette.top : palette.skinShadow,
          6.4,
        )}
        {!isLongSleeve
          ? strokeLimb(skel.shoulder.x, skel.shoulder.y, backUpperEnd.x, backUpperEnd.y, palette.top, 7.4)
          : null}
        {strokeLimb(
          skel.elbowR.x,
          skel.elbowR.y,
          skel.handR.x,
          skel.handR.y,
          isLongSleeve ? palette.top : palette.skinShadow,
          5.6,
        )}
        {palette.handWraps
          ? strokeLimb(handWrapStartR.x, handWrapStartR.y, skel.handR.x, skel.handR.y, palette.handWraps, 6.2)
          : null}
        <circle cx={skel.handR.x} cy={skel.handR.y} r={2.6} fill={palette.handWraps ?? palette.skinShadow} />
      </g>

      {/* Torso */}
      {strokeLimb(skel.hip.x, skel.hip.y, skel.shoulder.x, skel.shoulder.y, palette.top, 13.5)}
      {/* Character-specific outfit torso stripe / panel */}
      <line
        x1={skel.hip.x + 2.2}
        y1={skel.hip.y}
        x2={skel.shoulder.x + 1.8}
        y2={skel.shoulder.y + 2}
        stroke={palette.topAccent}
        strokeWidth={isFlat ? 3.2 : 1.7}
        strokeLinecap="round"
        opacity={0.92}
      />
      {/* Waistband */}
      <circle cx={skel.hip.x} cy={skel.hip.y} r={6.8} fill={palette.bottom} />

      {/* Head with art-style-faithful hair / curly bun / teal sports hijab */}
      {renderCharacterHead(palette, skel.head.x, skel.head.y, skel.torsoDeg)}

      {/* Front leg (joggers + side stripe + sneakers) */}
      {strokeLimb(skel.hip.x, skel.hip.y, skel.kneeL.x, skel.kneeL.y, palette.bottom, 9.2)}
      {strokeLimb(skel.kneeL.x, skel.kneeL.y, skel.ankleL.x, skel.ankleL.y, palette.bottom, 7.8)}
      <line
        x1={skel.hip.x}
        y1={skel.hip.y}
        x2={skel.kneeL.x}
        y2={skel.kneeL.y}
        stroke={palette.bottomStripe}
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.85}
      />
      {/* Front shoe */}
      <g>
        <ellipse
          cx={skel.ankleL.x + 3}
          cy={skel.ankleL.y + 1.5}
          rx={6.6}
          ry={3.1}
          fill={palette.shoe}
          stroke={hasOutline ? palette.outline : "none"}
          strokeWidth={1.2}
        />
        <line
          x1={skel.ankleL.x - 2.5}
          y1={skel.ankleL.y + 3.7}
          x2={skel.ankleL.x + 8.5}
          y2={skel.ankleL.y + 3.7}
          stroke={palette.shoeSole}
          strokeWidth={1.7}
          strokeLinecap="round"
        />
      </g>

      {/* Front arm (short sleeve + skin, OR modest long sleeve for 05 Functional Fitness, OR black hand wraps for 04 Boxing) */}
      {strokeLimb(
        skel.shoulder.x,
        skel.shoulder.y,
        skel.elbowL.x,
        skel.elbowL.y,
        isLongSleeve ? palette.top : palette.skin,
        6.8,
      )}
      {!isLongSleeve
        ? strokeLimb(skel.shoulder.x, skel.shoulder.y, frontUpperEnd.x, frontUpperEnd.y, palette.top, 8.0)
        : null}
      {strokeLimb(
        skel.elbowL.x,
        skel.elbowL.y,
        skel.handL.x,
        skel.handL.y,
        isLongSleeve ? palette.top : palette.skin,
        5.8,
      )}
      {palette.handWraps
        ? strokeLimb(handWrapStartL.x, handWrapStartL.y, skel.handL.x, skel.handL.y, palette.handWraps, 6.5)
        : null}
      <circle
        cx={skel.handL.x}
        cy={skel.handL.y}
        r={2.9}
        fill={palette.handWraps ?? palette.skin}
        stroke={hasOutline ? palette.outline : "none"}
        strokeWidth={0.9}
      />

      {/* Quiet phase caption inside SVG corner */}
      <text
        x={10}
        y={16}
        fill={companion.accentColor}
        fontSize={7.5}
        fontFamily="ui-monospace, SFMono-Regular, monospace"
        fontWeight={600}
      >
        {playerState === "paused"
          ? "PAUSED"
          : playerState === "rest"
            ? "REST · BREATHE"
            : skel.phase.toUpperCase()}
      </text>
    </svg>
  );
}
