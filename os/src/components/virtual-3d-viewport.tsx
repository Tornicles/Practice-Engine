import { Eye, FlipHorizontal2, Pause, Play, RotateCcw, Sparkles, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CAMERA_PRESET_ANGLES,
  computeHumanoid3DPose,
  DEFAULT_TEMPO_SPEC,
  evaluateTempoCycle,
  getExerciseAnimation,
  project3DToCanvas,
  type GroupParticipantSlot,
  type Skeleton3DPose,
  type TempoSpec,
  type VirtualCameraPreset,
  type VirtualCameraSpec,
} from "@/lib/virtual-animation-engine";
import {
  AVATAR_VISUAL_STYLE_LABELS,
  getVirtualAvatarById,
  GRAPHICS_QUALITY_PROFILES,
  type AvatarAppearanceConfig,
  type AvatarVisualStyle,
  type GraphicsQualityProfileId,
} from "@/lib/virtual-avatars";
import {
  getVirtualEnvironmentById,
  resolveEnvironmentPaletteForTime,
  type EnvironmentTimeOfDay,
} from "@/lib/virtual-worlds-sports";
import { cn } from "@/lib/utils";

export interface Virtual3DViewportProps {
  avatarId: string;
  customAppearance?: AvatarAppearanceConfig;
  visualStyle?: AvatarVisualStyle;
  exerciseId?: string;
  environmentId?: string;
  timeOfDay?: EnvironmentTimeOfDay;
  graphicsProfile?: GraphicsQualityProfileId;
  tempo?: TempoSpec;
  speedMultiplier?: number;
  paused?: boolean;
  reducedMotion?: boolean;
  mirrored?: boolean;
  showMuscleHighlights?: boolean;
  cyclingMode?: boolean;
  scrollSpeedKmh?: number;
  groupSlots?: GroupParticipantSlot[];
  externalPoseOverride?: Skeleton3DPose | null;
  onAvatarCycleComplete?: () => void;
  compact?: boolean;
  heightClassName?: string;
  showControls?: boolean;
}

interface LimbSegment {
  a: { x: number; y: number; depth: number; scale: number };
  b: { x: number; y: number; depth: number; scale: number };
  radiusPx: number;
  color: string;
  highlightColor?: string;
  depth: number;
  muscleTag?: string;
}

function drawRoundedSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  style: AvatarVisualStyle,
  glowColor?: string,
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (glowColor) {
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = width + 6;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (style === "cartoon_3d") {
    ctx.strokeStyle = "#090d14";
    ctx.lineWidth = width + 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  if (style === "realistic_3d" || style === "stylized_3d" || style === "athletic_game_3d") {
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = Math.max(1.5, width * 0.28);
    ctx.beginPath();
    ctx.moveTo(x1 - width * 0.14, y1 - width * 0.1);
    ctx.lineTo(x2 - width * 0.14, y2 - width * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnvironmentBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  envId: string,
  timeOfDay: EnvironmentTimeOfDay,
  scrollOffset: number,
  enableEffects: boolean,
) {
  const env = getVirtualEnvironmentById(envId);
  const palette = resolveEnvironmentPaletteForTime(env, timeOfDay);
  const horizonY = h * 0.56;

  // Sky / studio wall gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Subtle ambient architectural / scenic landmarks per environment theme
  if (enableEffects) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    if (env.theme === "mountain_trail" || env.theme === "alpine_climb") {
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w * 0.18, horizonY - h * 0.24);
      ctx.lineTo(w * 0.38, horizonY - h * 0.11);
      ctx.lineTo(w * 0.62, horizonY - h * 0.29);
      ctx.lineTo(w * 0.84, horizonY - h * 0.14);
      ctx.lineTo(w, horizonY - h * 0.2);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
    } else if (env.theme === "urban_skyline") {
      const towers = [0.05, 0.15, 0.24, 0.36, 0.52, 0.66, 0.78, 0.89];
      towers.forEach((tx, idx) => {
        const bw = w * (0.06 + (idx % 3) * 0.02);
        const bh = h * (0.14 + ((idx * 7) % 5) * 0.04);
        ctx.fillRect(w * tx, horizonY - bh, bw, bh);
      });
    } else if (env.theme === "modern_gym" || env.theme === "training_arena") {
      // Studio light beams
      const beam = ctx.createRadialGradient(w * 0.5, horizonY * 0.25, 10, w * 0.5, horizonY * 0.5, w * 0.45);
      beam.addColorStop(0, `${env.ambientAccent}33`);
      beam.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, w, horizonY);
    }
    ctx.restore();
  }

  // Floor plane gradient
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  floorGrad.addColorStop(0, env.floorAccent);
  floorGrad.addColorStop(1, env.floorPrimary);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Horizon line
  ctx.strokeStyle = `${env.ambientAccent}55`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w, horizonY);
  ctx.stroke();

  // Perspective floor grid / track lanes
  ctx.save();
  ctx.strokeStyle = env.gridLine;
  ctx.lineWidth = 1;
  const vanishX = w * 0.5;
  const rays = env.supportsScrollingTrack ? 8 : 10;
  for (let i = -rays; i <= rays; i++) {
    const spread = (i / rays) * w * 1.15;
    ctx.beginPath();
    ctx.moveTo(vanishX + spread * 0.08, horizonY);
    ctx.lineTo(vanishX + spread, h);
    ctx.stroke();
  }

  const rows = 7;
  const phase = env.supportsScrollingTrack ? scrollOffset % 1 : 0;
  for (let r = 0; r < rows; r++) {
    const frac = (r + phase) / rows;
    const y = horizonY + Math.pow(frac, 1.75) * (h - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAvatar3D(
  ctx: CanvasRenderingContext2D,
  pose: Skeleton3DPose,
  appearance: AvatarAppearanceConfig,
  visualStyle: AvatarVisualStyle,
  camera: VirtualCameraSpec,
  width: number,
  height: number,
  worldOffset: { x: number; y: number; z: number },
  options: {
    showShadows: boolean;
    showMuscleHighlights: boolean;
    primaryMuscles: string[];
    secondaryMuscles: string[];
    badgeLabel?: string;
    badgeIsArtificial?: boolean;
  },
) {
  const proj = (k: keyof Skeleton3DPose["joints"]) =>
    project3DToCanvas(pose.joints[k], camera, width, height, worldOffset);

  const pRoot = proj("root");
  const pPelvis = proj("pelvis");
  const pSpine = proj("spine");
  const pChest = proj("chest");
  const pNeck = proj("neck");
  const pHead = proj("head");
  const pSL = proj("shoulderL");
  const pUL = proj("upperArmL");
  const pFL = proj("forearmL");
  const pSR = proj("shoulderR");
  const pUR = proj("upperArmR");
  const pFR = proj("forearmR");
  const pTL = proj("thighL");
  const pShL = proj("shinL");
  const pFtL = proj("footL");
  const pTR = proj("thighR");
  const pShR = proj("shinR");
  const pFtR = proj("footR");

  // Ground contact shadow
  if (options.showShadows) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.ellipse(pRoot.x, pRoot.y + 4, Math.max(18, 30 * pRoot.scale), Math.max(5, 8 * pRoot.scale), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Optional bike frame when cycling
  if (pose.equipment === "bike") {
    const wheelBack = project3DToCanvas({ x: 0, y: 0.34, z: -0.45 }, camera, width, height, worldOffset);
    const wheelFront = project3DToCanvas({ x: 0, y: 0.34, z: 0.68 }, camera, width, height, worldOffset);
    const crank = project3DToCanvas({ x: 0, y: 0.36, z: 0.22 }, camera, width, height, worldOffset);
    const bar = project3DToCanvas({ x: 0, y: 1.06, z: 0.48 }, camera, width, height, worldOffset);
    const seat = project3DToCanvas({ x: 0, y: 0.92, z: -0.18 }, camera, width, height, worldOffset);
    const wR = Math.max(16, 28 * wheelBack.scale);

    ctx.save();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = Math.max(2, 3 * wheelBack.scale);
    ctx.beginPath();
    ctx.arc(wheelBack.x, wheelBack.y, wR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wheelFront.x, wheelFront.y, wR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = appearance.topAccent;
    ctx.lineWidth = Math.max(2.5, 4 * wheelBack.scale);
    ctx.beginPath();
    ctx.moveTo(wheelBack.x, wheelBack.y);
    ctx.lineTo(crank.x, crank.y);
    ctx.lineTo(seat.x, seat.y);
    ctx.lineTo(bar.x, bar.y);
    ctx.lineTo(wheelFront.x, wheelFront.y);
    ctx.moveTo(crank.x, crank.y);
    ctx.lineTo(bar.x, bar.y);
    ctx.stroke();
    ctx.restore();
  }

  const isAnatomical = visualStyle === "anatomical_muscle" || options.showMuscleHighlights;
  const isSkeletal = visualStyle === "accessible_skeletal";

  const muscleGlowFor = (tag: string): string | undefined => {
    if (!isAnatomical) return undefined;
    if (options.primaryMuscles.some((m) => m.toLowerCase().includes(tag))) return "#ef4444";
    if (options.secondaryMuscles.some((m) => m.toLowerCase().includes(tag))) return "#f59e0b";
    return undefined;
  };

  const buildFactor =
    appearance.bodyBuild === "broad" ? 1.18 : appearance.bodyBuild === "lean" ? 0.88 : 1.0;

  const topCol = isSkeletal ? "#38bdf8" : visualStyle === "anatomical_muscle" ? "#475569" : appearance.topColor;
  const botCol = isSkeletal ? "#0284c7" : visualStyle === "anatomical_muscle" ? "#334155" : appearance.bottomColor;
  const skinCol = isSkeletal ? "#e2e8f0" : appearance.skinTone;
  const armUpperCol = appearance.topStyle === "long_sleeve" || appearance.topStyle === "track_jacket" ? topCol : skinCol;
  const armForeCol =
    appearance.topStyle === "long_sleeve" || appearance.topStyle === "track_jacket"
      ? topCol
      : appearance.accessory === "hand_wraps"
        ? "#18181b"
        : skinCol;
  const shinCol = appearance.bottomStyle === "shorts" ? skinCol : botCol;

  const segments: LimbSegment[] = [
    // Legs
    { a: pPelvis, b: pTL, radiusPx: 12 * buildFactor, color: botCol, depth: (pPelvis.depth + pTL.depth) / 2, highlightColor: muscleGlowFor("leg") ?? muscleGlowFor("glute") },
    { a: pTL, b: pShL, radiusPx: 9.5 * buildFactor, color: shinCol, depth: (pTL.depth + pShL.depth) / 2, highlightColor: muscleGlowFor("leg") },
    { a: pShL, b: pFtL, radiusPx: 7.5, color: appearance.shoeColor, depth: (pShL.depth + pFtL.depth) / 2 },
    { a: pPelvis, b: pTR, radiusPx: 12 * buildFactor, color: botCol, depth: (pPelvis.depth + pTR.depth) / 2, highlightColor: muscleGlowFor("leg") ?? muscleGlowFor("glute") },
    { a: pTR, b: pShR, radiusPx: 9.5 * buildFactor, color: shinCol, depth: (pTR.depth + pShR.depth) / 2, highlightColor: muscleGlowFor("leg") },
    { a: pShR, b: pFtR, radiusPx: 7.5, color: appearance.shoeColor, depth: (pShR.depth + pFtR.depth) / 2 },
    // Torso
    { a: pPelvis, b: pSpine, radiusPx: 15 * buildFactor, color: topCol, depth: (pPelvis.depth + pSpine.depth) / 2, highlightColor: muscleGlowFor("core") },
    { a: pSpine, b: pChest, radiusPx: 17 * buildFactor, color: topCol, depth: (pSpine.depth + pChest.depth) / 2, highlightColor: muscleGlowFor("chest") ?? muscleGlowFor("back") },
    { a: pSL, b: pSR, radiusPx: 12 * buildFactor, color: topCol, depth: (pSL.depth + pSR.depth) / 2, highlightColor: muscleGlowFor("shoulder") },
    { a: pChest, b: pNeck, radiusPx: 7.5, color: appearance.hairStyle === "sports_hijab" ? (appearance.hijabColor ?? "#137a78") : skinCol, depth: (pChest.depth + pNeck.depth) / 2 },
    // Arms
    { a: pSL, b: pUL, radiusPx: 9 * buildFactor, color: armUpperCol, depth: (pSL.depth + pUL.depth) / 2, highlightColor: muscleGlowFor("arm") ?? muscleGlowFor("shoulder") },
    { a: pUL, b: pFL, radiusPx: 7.5 * buildFactor, color: armForeCol, depth: (pUL.depth + pFL.depth) / 2, highlightColor: muscleGlowFor("arm") },
    { a: pSR, b: pUR, radiusPx: 9 * buildFactor, color: armUpperCol, depth: (pSR.depth + pUR.depth) / 2, highlightColor: muscleGlowFor("arm") ?? muscleGlowFor("shoulder") },
    { a: pUR, b: pFR, radiusPx: 7.5 * buildFactor, color: armForeCol, depth: (pUR.depth + pFR.depth) / 2, highlightColor: muscleGlowFor("arm") },
  ];

  // Painter's depth sort (furthest segments drawn first)
  segments.sort((u, v) => v.depth - u.depth);

  for (const seg of segments) {
    const wPx = Math.max(isSkeletal ? 3 : 4, (isSkeletal ? seg.radiusPx * 0.45 : seg.radiusPx) * seg.a.scale);
    drawRoundedSegment(ctx, seg.a.x, seg.a.y, seg.b.x, seg.b.y, wPx, seg.color, visualStyle, seg.highlightColor);
  }

  // Skeletal joint markers when accessible_skeletal mode active
  if (isSkeletal) {
    ctx.save();
    ctx.fillStyle = "#facc15";
    for (const pt of [pPelvis, pChest, pSL, pSR, pUL, pUR, pTL, pTR, pShL, pShR]) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(3, 4.5 * pt.scale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Head + Hairstyle / Hijab / Helmet
  const headR = Math.max(8, 12.5 * pHead.scale);
  ctx.save();
  if (appearance.hairStyle === "sports_hijab") {
    ctx.fillStyle = appearance.hijabColor ?? "#137a78";
    ctx.beginPath();
    ctx.arc(pHead.x, pHead.y, headR * 1.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skinCol;
    ctx.beginPath();
    ctx.arc(pHead.x, pHead.y + headR * 0.06, headR * 0.78, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = skinCol;
    ctx.beginPath();
    ctx.arc(pHead.x, pHead.y, headR, 0, Math.PI * 2);
    ctx.fill();
    if (!isSkeletal) {
      ctx.fillStyle = appearance.hairColor;
      ctx.beginPath();
      ctx.arc(pHead.x, pHead.y - headR * 0.22, headR * 0.96, Math.PI, Math.PI * 2);
      ctx.fill();
      if (appearance.hairStyle === "curly_bun" || appearance.hairStyle === "high_ponytail") {
        ctx.beginPath();
        ctx.arc(pHead.x - headR * 0.35, pHead.y - headR * 1.02, headR * 0.48, 0, Math.PI * 2);
        ctx.fill();
      } else if (appearance.hairStyle === "long_braid") {
        ctx.strokeStyle = appearance.hairColor;
        ctx.lineWidth = Math.max(3, headR * 0.35);
        ctx.beginPath();
        ctx.moveTo(pHead.x + headR * 0.45, pHead.y + headR * 0.2);
        ctx.lineTo(pHead.x + headR * 0.75, pHead.y + headR * 1.9);
        ctx.stroke();
      } else if (appearance.hairStyle === "short_beard") {
        ctx.beginPath();
        ctx.arc(pHead.x, pHead.y + headR * 0.25, headR * 0.85, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.fill();
      }
      if (appearance.accessory === "cycling_helmet") {
        ctx.fillStyle = appearance.topAccent;
        ctx.beginPath();
        ctx.ellipse(pHead.x, pHead.y - headR * 0.45, headR * 1.18, headR * 0.65, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      } else if (appearance.accessory === "headband" || appearance.accessory === "visor") {
        ctx.strokeStyle = appearance.topAccent;
        ctx.lineWidth = Math.max(2.5, headR * 0.26);
        ctx.beginPath();
        ctx.moveTo(pHead.x - headR * 0.95, pHead.y - headR * 0.35);
        ctx.lineTo(pHead.x + headR * 0.95, pHead.y - headR * 0.35);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // Equipment Props attached to hands (dumbbells, kettlebell, barbell, band)
  if (pose.equipment === "dumbbells") {
    ctx.save();
    ctx.fillStyle = "#e2e8f0";
    for (const hPt of [pFL, pFR]) {
      const r = Math.max(4, 6.5 * hPt.scale);
      ctx.fillRect(hPt.x - r * 1.3, hPt.y - r * 0.55, r * 2.6, r * 1.1);
    }
    ctx.restore();
  } else if (pose.equipment === "kettlebell") {
    ctx.save();
    const mx = (pFL.x + pFR.x) * 0.5;
    const my = (pFL.y + pFR.y) * 0.5 + 8 * pFL.scale;
    ctx.fillStyle = "#18181b";
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(7, 10 * pFL.scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (pose.equipment === "barbell") {
    ctx.save();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = Math.max(2.5, 4 * pFL.scale);
    const dx = pFR.x - pFL.x;
    const dy = pFR.y - pFL.y;
    const ext = 0.55;
    ctx.beginPath();
    ctx.moveTo(pFL.x - dx * ext, pFL.y - dy * ext);
    ctx.lineTo(pFR.x + dx * ext, pFR.y + dy * ext);
    ctx.stroke();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(pFL.x - dx * ext, pFL.y - dy * ext, Math.max(6, 9 * pFL.scale), 0, Math.PI * 2);
    ctx.arc(pFR.x + dx * ext, pFR.y + dy * ext, Math.max(6, 9 * pFR.scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (pose.equipment === "band") {
    ctx.save();
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = Math.max(2, 3 * pFL.scale);
    ctx.beginPath();
    ctx.moveTo(pFL.x, pFL.y);
    ctx.lineTo(pFR.x, pFR.y);
    ctx.stroke();
    ctx.restore();
  }

  // Optional clean participant nameplate above head (for Group Classes & Races)
  if (options.badgeLabel) {
    ctx.save();
    ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
    const text = options.badgeIsArtificial ? `${options.badgeLabel}` : options.badgeLabel;
    const tw = ctx.measureText(text).width + 12;
    const bx = pHead.x - tw / 2;
    const by = pHead.y - headR - 22;
    ctx.fillStyle = "rgba(9, 13, 20, 0.84)";
    ctx.strokeStyle = options.badgeIsArtificial ? "rgba(56, 189, 248, 0.55)" : "rgba(245, 158, 11, 0.7)";
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, tw, 16);
    ctx.strokeRect(bx, by, tw, 16);
    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.fillText(text, pHead.x, by + 11.5);
    ctx.restore();
  }
}

export function Virtual3DViewport({
  avatarId,
  customAppearance,
  visualStyle,
  exerciseId = "squat",
  environmentId = "env-modern-gym",
  timeOfDay = "day",
  graphicsProfile = "medium",
  tempo = DEFAULT_TEMPO_SPEC,
  speedMultiplier = 1,
  paused = false,
  reducedMotion = false,
  mirrored = false,
  showMuscleHighlights = false,
  cyclingMode = false,
  scrollSpeedKmh = 0,
  groupSlots,
  externalPoseOverride = null,
  onAvatarCycleComplete,
  compact = false,
  heightClassName,
  showControls = true,
}: Virtual3DViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const avatar = useMemo(() => getVirtualAvatarById(avatarId), [avatarId]);
  const anim = useMemo(() => getExerciseAnimation(exerciseId), [exerciseId]);
  const env = useMemo(() => getVirtualEnvironmentById(environmentId), [environmentId]);
  const quality = GRAPHICS_QUALITY_PROFILES[graphicsProfile] ?? GRAPHICS_QUALITY_PROFILES.medium;

  const effectiveStyle: AvatarVisualStyle =
    graphicsProfile === "accessible_simplified"
      ? "accessible_skeletal"
      : visualStyle ?? avatar.defaultVisualStyle;

  const [camera, setCamera] = useState<VirtualCameraSpec>({
    ...CAMERA_PRESET_ANGLES.three_quarter,
    mirrored,
    preset: "three_quarter",
  });
  const [localPaused, setLocalPaused] = useState(paused);
  const [localSpeed, setLocalSpeed] = useState(speedMultiplier);
  const [localMuscle, setLocalMuscle] = useState(showMuscleHighlights);
  const [phaseLabel, setPhaseLabel] = useState("Setup");

  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const elapsedRef = useRef(0);
  const lastRepRef = useRef(0);
  const scrollRef = useRef(0);
  const onCycleRef = useRef(onAvatarCycleComplete);
  onCycleRef.current = onAvatarCycleComplete;

  useEffect(() => {
    setLocalPaused(paused);
  }, [paused]);

  useEffect(() => {
    setLocalSpeed(speedMultiplier);
  }, [speedMultiplier]);

  useEffect(() => {
    setLocalMuscle(showMuscleHighlights);
  }, [showMuscleHighlights]);

  useEffect(() => {
    setCamera((c) => ({ ...c, mirrored }));
  }, [mirrored]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastFrameMs = performance.now();
    const minFrameIntervalMs = 1000 / quality.targetFps;

    const renderFrame = (nowMs: number, force = false) => {
      const dtMs = nowMs - lastFrameMs;
      if (!force && dtMs < minFrameIntervalMs) {
        rafId = requestAnimationFrame((t) => renderFrame(t, false));
        return;
      }
      lastFrameMs = nowMs;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(240, Math.round(rect.width || 480));
      const cssH = Math.max(200, Math.round(rect.height || (compact ? 250 : 340)));
      const dpr = Math.min(window.devicePixelRatio || 1, quality.pixelRatioCap);

      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isPlaying = !localPaused && !reducedMotion;
      if (isPlaying && !force) {
        const dtSec = Math.min(0.1, dtMs / 1000) * localSpeed;
        elapsedRef.current += dtSec;
        if (scrollSpeedKmh > 0) {
          scrollRef.current += (scrollSpeedKmh / 10) * dtSec;
        }
      }

      const tempoEval = evaluateTempoCycle(
        reducedMotion ? 1.2 : elapsedRef.current,
        tempo,
        anim.isIsometric,
      );

      if (tempoEval.repNumber > lastRepRef.current) {
        lastRepRef.current = tempoEval.repNumber;
        onCycleRef.current?.();
      }
      setPhaseLabel((prev) => (prev === tempoEval.phaseLabel ? prev : tempoEval.phaseLabel));

      // Draw 3D environment backdrop
      drawEnvironmentBackdrop(
        ctx,
        cssW,
        cssH,
        environmentId,
        timeOfDay,
        scrollRef.current,
        quality.enableEnvironmentEffects,
      );

      // Draw either Group Formation or Single Hero Avatar
      if (groupSlots && groupSlots.length > 0) {
        const visibleSlots = groupSlots.slice(0, Math.max(1, quality.maxVisibleGroupAvatars));
        // Sort group avatars back-to-front by world Z
        const sorted = [...visibleSlots].sort((a, b) => a.positionOffset.z - b.positionOffset.z);
        for (const slot of sorted) {
          const slotAvatar = getVirtualAvatarById(slot.avatarId);
          const p01 = (tempoEval.cycle01 + slot.phaseOffset01) % 1;
          const pose = computeHumanoid3DPose({
            archetype: anim.archetype,
            progress01: p01,
            phaseKey: tempoEval.phaseKey,
            equipment: anim.requiredEquipment,
            bodyBuild: slotAvatar.appearance.bodyBuild,
            cyclingMode,
          });
          drawAvatar3D(ctx, pose, slotAvatar.appearance, effectiveStyle, camera, cssW, cssH, slot.positionOffset, {
            showShadows: quality.enableShadows,
            showMuscleHighlights: localMuscle,
            primaryMuscles: anim.primaryMuscles,
            secondaryMuscles: anim.secondaryMuscles,
            badgeLabel: slot.displayName,
            badgeIsArtificial: slot.isArtificial,
          });
        }
      } else {
        const appearance = customAppearance ?? avatar.appearance;
        const pose =
          externalPoseOverride ??
          computeHumanoid3DPose({
            archetype: anim.archetype,
            progress01: tempoEval.cycle01,
            phaseKey: tempoEval.phaseKey,
            equipment: anim.requiredEquipment,
            bodyBuild: appearance.bodyBuild,
            cyclingMode,
          });
        drawAvatar3D(ctx, pose, appearance, effectiveStyle, camera, cssW, cssH, { x: 0, y: 0, z: 0 }, {
          showShadows: quality.enableShadows,
          showMuscleHighlights: localMuscle,
          primaryMuscles: anim.primaryMuscles,
          secondaryMuscles: anim.secondaryMuscles,
        });
      }

      if (isPlaying) {
        rafId = requestAnimationFrame((t) => renderFrame(t, false));
      }
    };

    // Always draw synchronously on mount/prop update so canvas is never blank!
    renderFrame(performance.now(), true);
    if (!localPaused && !reducedMotion) {
      rafId = requestAnimationFrame((t) => renderFrame(t, false));
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    anim,
    avatar,
    camera,
    compact,
    customAppearance,
    cyclingMode,
    effectiveStyle,
    environmentId,
    externalPoseOverride,
    groupSlots,
    localMuscle,
    localPaused,
    localSpeed,
    quality,
    reducedMotion,
    scrollSpeedKmh,
    tempo,
    timeOfDay,
  ]);

  const applyPreset = (preset: Exclude<VirtualCameraPreset, "free">) => {
    const spec = CAMERA_PRESET_ANGLES[preset];
    setCamera((c) => ({ ...c, ...spec, preset }));
  };

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="relative select-none">
        <canvas
          ref={canvasRef}
          aria-label={`Interactive 3D virtual demonstration of ${anim.exerciseName} by ${avatar.name}`}
          onPointerDown={(e) => {
            dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
            (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.lastX;
            const dy = e.clientY - dragRef.current.lastY;
            dragRef.current.lastX = e.clientX;
            dragRef.current.lastY = e.clientY;
            setCamera((c) => ({
              ...c,
              preset: "free",
              azimuthDeg: (c.azimuthDeg + dx * 0.7 + 360) % 360,
              elevationDeg: Math.max(-5, Math.min(48, c.elevationDeg + dy * 0.35)),
            }));
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          className={cn(
            "block w-full cursor-grab touch-none active:cursor-grabbing",
            heightClassName ?? (compact ? "h-[240px]" : "h-[320px] sm:h-[360px]"),
          )}
        />

        {/* Minimal unboxed HUD readout (top bar, zero overlap on narrow mobile screens) */}
        <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-start justify-between gap-2 text-[0.6875rem]">
          <div className="min-w-0 flex-1 flex flex-col gap-0.5">
            <div className="truncate font-mono uppercase tracking-wider text-foreground/95 drop-shadow">
              {anim.exerciseName} · {phaseLabel}
            </div>
            <div className="truncate font-mono text-[0.625rem] text-muted-foreground drop-shadow">
              {env.name} · {AVATAR_VISUAL_STYLE_LABELS[effectiveStyle]} · {Math.round(camera.azimuthDeg)}°
            </div>
          </div>

          <div className="shrink-0 text-right font-mono text-[0.625rem]">
            {localMuscle || effectiveStyle === "anatomical_muscle" ? (
              <span className="inline-block max-w-[140px] truncate rounded-sm bg-black/65 px-2 py-0.5 text-foreground sm:max-w-none">
                Primary: {anim.primaryMuscles.join(", ")}
              </span>
            ) : (
              <span className="inline-block rounded-sm bg-black/55 px-2 py-0.5 text-muted-foreground">
                <span className="sm:hidden">Orbit 360°</span>
                <span className="hidden sm:inline">Drag to orbit 360°</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {showControls ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background/70 px-3 py-2">
          {/* Camera Angle Presets */}
          <div className="flex flex-wrap items-center gap-1">
            {(["three_quarter", "front", "side", "rear", "overhead"] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPreset(preset)}
                className={cn(
                  "min-h-[34px] rounded-sm border px-2 py-1 font-mono text-[0.625rem] uppercase tracking-wider transition-colors",
                  camera.preset === preset
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {CAMERA_PRESET_ANGLES[preset].label}
              </button>
            ))}
          </div>

          {/* Playback, Mirror, Muscle & Zoom Controls */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setLocalPaused((p) => !p)}
              aria-label={localPaused ? "Play 3D demonstration" : "Pause 3D demonstration"}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-sm border border-border bg-card px-2.5 py-1 font-mono text-[0.625rem] uppercase text-foreground hover:border-primary/50"
            >
              {localPaused ? <Play className="size-3" /> : <Pause className="size-3" />}
              {localPaused ? "Play" : "Pause"}
            </button>
            <button
              type="button"
              onClick={() => setLocalSpeed((s) => (s === 1 ? 0.5 : s === 0.5 ? 1.25 : 1))}
              className="min-h-[34px] rounded-sm border border-border bg-card px-2 py-1 font-mono text-[0.625rem] tabular-nums text-foreground hover:border-primary/50"
              title="Toggle demonstration playback speed"
            >
              {localSpeed}×
            </button>
            <button
              type="button"
              onClick={() => setCamera((c) => ({ ...c, mirrored: !c.mirrored }))}
              aria-pressed={camera.mirrored}
              title="Mirror left/right view"
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1 rounded-sm border px-2 py-1 font-mono text-[0.625rem] uppercase",
                camera.mirrored
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <FlipHorizontal2 className="size-3" />
              Mirror
            </button>
            <button
              type="button"
              onClick={() => setLocalMuscle((m) => !m)}
              aria-pressed={localMuscle}
              title="Toggle muscle highlight overlay"
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1 rounded-sm border px-2 py-1 font-mono text-[0.625rem] uppercase",
                localMuscle
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Sparkles className="size-3" />
              Muscles
            </button>
            <button
              type="button"
              onClick={() => setCamera((c) => ({ ...c, zoom: Math.min(1.65, c.zoom + 0.15) }))}
              aria-label="Zoom in"
              className="grid size-[34px] place-items-center rounded-sm border border-border bg-card text-muted-foreground hover:text-foreground"
            >
              <ZoomIn className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCamera((c) => ({ ...c, zoom: Math.max(0.7, c.zoom - 0.15) }))}
              aria-label="Zoom out"
              className="grid size-[34px] place-items-center rounded-sm border border-border bg-card text-muted-foreground hover:text-foreground"
            >
              <ZoomOut className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyPreset("three_quarter")}
              aria-label="Reset camera angle"
              className="grid size-[34px] place-items-center rounded-sm border border-border bg-card text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function CompactStylePreviewNote({ style }: { style: AvatarVisualStyle }) {
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[0.625rem] text-muted-foreground">
      <Eye className="size-3" />
      {AVATAR_VISUAL_STYLE_LABELS[style]}
    </span>
  );
}
