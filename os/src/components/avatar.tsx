import { useEffect, useId, useState } from "react";
import {
  COACH_AVATAR_SRC,
  getPresetById,
  normalizeAvatarSpec,
  resolveAvatarMode,
} from "@/lib/avatars";
import { AVATAR_STAGES } from "@/lib/types";
import type { AvatarSpec, AvatarStage } from "@/lib/types";
import { cn } from "@/lib/utils";

// Evolving identity: the user's chosen athlete portrait, custom Forge vector,
// or uploaded photo visibly levels up across Spark -> Ember -> Forge -> Titan.

export const STAGE_META: Record<
  AvatarStage,
  { ring: string; secondary: string; glow: string; label: string }
> = {
  spark: { ring: "#8a93a0", secondary: "#4b5563", glow: "transparent", label: "Spark" },
  ember: { ring: "#e0a35c", secondary: "#b87434", glow: "rgba(224,163,92,0.22)", label: "Ember" },
  forge: { ring: "#F7B32B", secondary: "#c98b1e", glow: "rgba(247,179,43,0.28)", label: "Forge" },
  titan: { ring: "#4fd18b", secondary: "#F7B32B", glow: "rgba(79,209,139,0.32)", label: "Titan" },
};

function CustomVectorPortrait({
  spec,
  stage,
  uid,
}: {
  spec: AvatarSpec;
  stage: AvatarStage;
  uid: string;
}) {
  const meta = STAGE_META[stage];
  const accessory = spec.accessory ?? "none";

  return (
    <svg
      viewBox="0 0 96 96"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="34%" r="70%">
          <stop offset="0%" stopColor={spec.color} stopOpacity="0.26" />
          <stop offset="65%" stopColor="#161c24" stopOpacity="1" />
          <stop offset="100%" stopColor="#0d1117" stopOpacity="1" />
        </radialGradient>
        <linearGradient id={`gear-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={spec.color} />
          <stop offset="100%" stopColor="#1b222c" />
        </linearGradient>
      </defs>

      <rect width="96" height="96" fill={`url(#bg-${uid})`} />

      {/* Subtle geometric workout ring backdrop */}
      <circle
        cx="48"
        cy="48"
        r="39"
        fill="none"
        stroke={spec.color}
        strokeOpacity="0.16"
        strokeWidth="1"
      />

      {/* Shoulders & athletic compression top */}
      <path
        d="M14 96 C15 73 28 63 48 63 C68 63 81 73 82 96 Z"
        fill="#1e2631"
      />
      <path
        d="M22 96 C23 76 33 66 48 66 C63 66 73 76 74 96 Z"
        fill={`url(#gear-${uid})`}
        fillOpacity="0.92"
      />
      {/* Athletic V-collar & seam accents */}
      <path
        d="M38 66 L48 77 L58 66"
        fill="none"
        stroke="#0b0d10"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M36 67 L48 79 L60 67"
        fill="none"
        stroke={meta.ring}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.9"
      />

      {/* Neck */}
      <rect x="41.5" y="54" width="13" height="14" rx="5" fill={spec.skin} />
      <path d="M41.5 58 Q48 62 54.5 58 L54.5 63 Q48 66 41.5 63 Z" fill="#000000" fillOpacity="0.16" />

      {/* Ears */}
      <circle cx="31" cy="41" r="4" fill={spec.skin} />
      <circle cx="65" cy="41" r="4" fill={spec.skin} />

      {/* Head */}
      <rect x="32" y="21" width="32" height="37" rx="16" fill={spec.skin} />

      {/* Hair styles */}
      {spec.style === "bolt" ? (
        <path
          d="M30 35 C30 20 39 14 49 14 C60 14 66 22 66 34 C63 27 56 24 47 25 C40 25 34 29 30 35 Z"
          fill="#1b222c"
        />
      ) : spec.style === "wave" ? (
        <path
          d="M29 39 C28 21 37 13 48 13 C59 13 68 21 67 39 C64 31 60 25 53 26 C49 27 45 23 39 26 C34 28 31 33 29 39 Z"
          fill="#1b222c"
        />
      ) : (
        <path
          d="M32 32 C32 19 40 15 48 15 C56 15 64 19 64 32 C59 25 53 23 48 23 C43 23 37 25 32 32 Z"
          fill="#1b222c"
        />
      )}

      {/* Facial expression — focused, composed athlete */}
      <path d="M38 36 Q41.5 34.5 44.5 36" stroke="#1b222c" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M51.5 36 Q54.5 34.5 58 36" stroke="#1b222c" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <circle cx="41.5" cy="40" r="1.9" fill="#11161d" />
      <circle cx="54.5" cy="40" r="1.9" fill="#11161d" />
      <path d="M44 49 Q48 52 52 49" stroke="#1b222c" strokeWidth="1.8" strokeLinecap="round" fill="none" />

      {/* Accessories */}
      {accessory === "headband" ? (
        <path
          d="M31.5 30 Q48 25.5 64.5 30 L64 34 Q48 29.8 32 34 Z"
          fill={spec.color}
        />
      ) : null}

      {accessory === "visor" ? (
        <g>
          <rect
            x="33"
            y="36.5"
            width="30"
            height="7.5"
            rx="3.5"
            fill="#0d1117"
            fillOpacity="0.88"
            stroke={spec.color}
            strokeWidth="1.5"
          />
          <path d="M37 39 L45 39" stroke={spec.color} strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      ) : null}

      {accessory === "crest" ? (
        <g>
          <polygon
            points="48,79 52.5,83.5 48,88 43.5,83.5"
            fill="#0b0d10"
            stroke={meta.ring}
            strokeWidth="1.5"
          />
          <circle cx="48" cy="83.5" r="1.6" fill={meta.ring} />
        </g>
      ) : null}
    </svg>
  );
}

export function AvatarFigure({
  spec,
  stage,
  size = 64,
  className,
}: {
  spec: AvatarSpec;
  stage: AvatarStage;
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const normalized = normalizeAvatarSpec(spec);
  const mode = resolveAvatarMode(normalized);
  const preset = getPresetById(normalized.presetId);
  const meta = STAGE_META[stage];

  const imageSrc =
    mode === "photo"
      ? normalized.photoDataUrl
      : mode === "preset"
        ? preset?.src
        : undefined;

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc, mode]);

  const showImage = Boolean(imageSrc && !imgFailed);
  const ringPadding = size >= 72 ? 4 : 3;
  const innerSize = Math.max(16, size - ringPadding * 2);

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center rounded-full",
        className,
      )}
      style={{
        width: size,
        height: size,
        boxShadow:
          stage === "spark" ? undefined : `0 0 ${Math.round(size * 0.24)}px ${meta.glow}`,
      }}
      role="img"
      aria-label={`Avatar${preset && mode === "preset" ? ` ${preset.name}` : ""}, ${meta.label} stage`}
    >
      {/* Circular portrait or custom vector */}
      <div
        className="overflow-hidden rounded-full bg-[#141a21]"
        style={{ width: innerSize, height: innerSize }}
      >
        {showImage && imageSrc ? (
          <img
            src={imageSrc}
            alt={preset && mode === "preset" ? `${preset.name} athlete avatar` : "User avatar"}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={cn(
              "h-full w-full object-cover",
              mode === "preset" && (preset?.focalClass ?? "scale-[1.12]"),
            )}
          />
        ) : (
          <CustomVectorPortrait spec={normalized} stage={stage} uid={uid} />
        )}
      </div>

      {/* Evolving stage ring overlay */}
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className="pointer-events-none absolute inset-0 overflow-visible"
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r="30.2"
          fill="none"
          stroke={meta.ring}
          strokeWidth={stage === "spark" ? "1.8" : "2.4"}
        />
        {stage === "forge" || stage === "titan" ? (
          <circle
            cx="32"
            cy="32"
            r="32.4"
            fill="none"
            stroke={meta.secondary}
            strokeWidth="1.1"
            strokeDasharray={stage === "titan" ? "7 4" : "4 5"}
            strokeOpacity="0.85"
          />
        ) : null}
        {stage === "titan" && size >= 44 ? (
          <g transform="translate(52, 10)">
            <circle cx="0" cy="0" r="6" fill="#0b0d10" stroke={meta.ring} strokeWidth="1.4" />
            <path
              d="M0 -3.6 L1 -1 L3.6 0 L1 1 L0 3.6 L-1 1 L-3.6 0 L-1 -1 Z"
              fill={meta.secondary}
            />
          </g>
        ) : null}
      </svg>
    </div>
  );
}

export function CoachAvatar({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary bg-[#141a21]",
        className,
      )}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Coach Forge avatar"
    >
      {!failed ? (
        <img
          src={COACH_AVATAR_SRC}
          alt="Coach Forge"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full scale-[1.12] object-cover"
        />
      ) : (
        <span className="font-mono text-xs font-bold text-primary">F</span>
      )}
    </div>
  );
}

export function AvatarStageBadge({ stage, xp }: { stage: AvatarStage; xp: number }) {
  const idx = AVATAR_STAGES.findIndex((s) => s.id === stage);
  const next = AVATAR_STAGES[idx + 1];
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[0.6875rem]">
      <span
        className="font-semibold uppercase tracking-wider"
        style={{ color: STAGE_META[stage].ring }}
      >
        {STAGE_META[stage].label}
      </span>
      <span className="text-muted-foreground">
        {xp} XP{next ? ` · ${next.xp - xp} to ${next.label}` : " · Max rank"}
      </span>
    </div>
  );
}
