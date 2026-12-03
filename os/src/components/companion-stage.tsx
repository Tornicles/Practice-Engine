import { UserX } from "lucide-react";
import { useEffect, useState } from "react";
import { CompanionRig2D } from "@/components/companion-rig-2d";
import {
  resolveCompanionPlaybackMode,
  type CompanionPlayerState,
} from "@/lib/companions";
import { useForge } from "@/lib/store";
import { cn } from "@/lib/utils";

function usePrefersReducedMotion(): boolean {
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

export function CompanionWorkoutDisplay({
  exerciseId,
  exerciseName,
  playerState = "playing",
  speed = 1,
  replayNonce = 0,
  compact = false,
  className,
}: {
  exerciseId: string;
  exerciseName?: string;
  playerState?: CompanionPlayerState;
  speed?: number;
  replayNonce?: number;
  compact?: boolean;
  className?: string;
}) {
  const selection = useForge((s) => s.settings.workoutCompanionId);
  const reducedMotion = usePrefersReducedMotion();
  const [imgError, setImgError] = useState(false);

  // Reset image load error state when switching companions
  useEffect(() => {
    setImgError(false);
  }, [selection]);

  const resolved = resolveCompanionPlaybackMode({
    selection,
    exerciseId,
    playerState,
    reducedMotion,
    assetError: imgError,
  });

  if (resolved.mode === "hidden" || !resolved.companion) {
    return null;
  }

  const { companion } = resolved;

  return (
    <aside
      aria-label={`Workout companion: ${companion.name}`}
      data-testid="companion-workout-stage"
      data-companion-id={companion.id}
      data-companion-mode={resolved.mode}
      data-player-state={playerState}
      className={cn(
        "rounded-md border border-border bg-card/85 p-3",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-foreground">{companion.name}</div>
          <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">
            {companion.styleLabel} · {resolved.statusLabel}
          </div>
        </div>
        {resolved.mode === "animated-2d" && !imgError ? (
          <img
            src={companion.assetPath}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-9 w-7 shrink-0 object-contain object-top"
          />
        ) : null}
      </div>

      {/* Visual stage: NEVER stretches or distorts static concept PNGs */}
      <div
        className={cn(
          "mt-2.5 flex items-center justify-center overflow-hidden rounded-md border border-border bg-[#0b0e13]",
          compact ? "h-36" : "h-48 sm:h-52",
        )}
      >
        {resolved.mode === "animated-2d" && resolved.exerciseKey ? (
          <CompanionRig2D
            companion={companion}
            exerciseKey={resolved.exerciseKey}
            playerState={playerState}
            speed={speed}
            replayNonce={replayNonce}
            className="h-full w-full"
          />
        ) : resolved.mode === "static-fallback" || imgError ? (
          <div
            data-testid="companion-asset-fallback"
            className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-3 text-center"
          >
            <UserX className="size-6 text-muted-foreground" />
            <div className="text-xs font-medium text-foreground">{companion.name}</div>
            <div className="text-[0.6875rem] text-muted-foreground">
              Asset unavailable · Rep timer active
            </div>
          </div>
        ) : (
          <img
            src={companion.assetPath}
            alt={companion.altText}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            data-testid="companion-static-image"
            className="h-full w-auto max-w-full object-contain py-1.5"
          />
        )}
      </div>

      <p className="mt-2 text-[0.6875rem] leading-snug text-muted-foreground">
        {resolved.detailText}
        {exerciseName && resolved.mode === "animated-2d" ? ` Active move: ${exerciseName}.` : ""}
      </p>
    </aside>
  );
}
