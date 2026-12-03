import type { MuscleGroup } from "@/lib/types";
import { cn } from "@/lib/utils";

const MUSCLE_LABELS: Record<Exclude<MuscleGroup, "full">, string> = {
  chest: "Chest",
  shoulders: "Shoulders",
  arms: "Arms",
  core: "Core",
  back: "Back",
  glutes: "Glutes",
  legs: "Legs",
};

function heatFill(intensity: number, selected: boolean) {
  if (selected) return "#F7B32B";
  if (intensity >= 0.75) return "#F7B32B";
  if (intensity >= 0.45) return "#c98b1e";
  if (intensity >= 0.15) return "#6b5426";
  return "#1f2730";
}

function heatStroke(intensity: number, selected: boolean) {
  if (selected) return "#fde68a";
  if (intensity >= 0.15) return "#d9a23b";
  return "#34404d";
}

export function MuscleMap({
  selected,
  onSelect,
  heat,
  secondaryMuscles,
  compact = false,
}: {
  selected?: "all" | MuscleGroup;
  onSelect?: (muscle: "all" | MuscleGroup) => void;
  heat?: Partial<Record<MuscleGroup, number>>;
  secondaryMuscles?: MuscleGroup[];
  compact?: boolean;
}) {
  const interactive = typeof onSelect === "function";

  const getProps = (m: Exclude<MuscleGroup, "full">) => {
    const isSel = selected === m;
    const isSecondary = !isSel && Boolean(secondaryMuscles?.includes(m));
    const score = heat?.[m] ?? 0;
    return {
      fill: isSecondary ? "#2b6cb0" : heatFill(score, isSel),
      stroke: isSecondary ? "#63b3ed" : heatStroke(score, isSel),
      strokeWidth: isSel ? 1.8 : isSecondary ? 1.5 : 1.1,
      className: cn("transition-colors duration-150", interactive && "cursor-pointer hover:opacity-90"),
      onClick: interactive ? () => onSelect(selected === m ? "all" : m) : undefined,
    };
  };

  return (
    <div className="space-y-3">
      <div className={cn("grid grid-cols-2 items-center justify-items-center gap-4", compact ? "py-1" : "py-2")}>
        {/* Anterior (Front) view */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 120 205"
            className={cn("w-auto", compact ? "h-36" : "h-44")}
            role="img"
            aria-label="Front muscle anatomy map"
          >
            {/* Head & neck silhouette */}
            <circle cx="60" cy="18" r="11" fill="#171d24" stroke="#2d3743" strokeWidth="1.2" />
            <rect x="55" y="29" width="10" height="8" rx="3" fill="#171d24" />

            {/* Shoulders */}
            <ellipse cx="34" cy="48" rx="10" ry="8" {...getProps("shoulders")} />
            <ellipse cx="86" cy="48" rx="10" ry="8" {...getProps("shoulders")} />

            {/* Chest */}
            <path d="M42 42 Q60 39 78 42 L76 62 Q60 66 44 62 Z" {...getProps("chest")} />

            {/* Arms */}
            <rect x="21" y="55" width="11" height="44" rx="5.5" {...getProps("arms")} />
            <rect x="88" y="55" width="11" height="44" rx="5.5" {...getProps("arms")} />

            {/* Core */}
            <path d="M46 65 L74 65 L71 104 Q60 108 49 104 Z" {...getProps("core")} />

            {/* Pelvis connector */}
            <path d="M45 106 L75 106 L78 120 L42 120 Z" fill="#171d24" stroke="#2d3743" strokeWidth="1" />

            {/* Legs (Quads + Calves) */}
            <rect x="40" y="119" width="17" height="42" rx="7" {...getProps("legs")} />
            <rect x="63" y="119" width="17" height="42" rx="7" {...getProps("legs")} />
            <rect x="42" y="164" width="13" height="32" rx="5.5" {...getProps("legs")} />
            <rect x="65" y="164" width="13" height="32" rx="5.5" {...getProps("legs")} />
          </svg>
          <span className="mt-1 font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">Front</span>
        </div>

        {/* Posterior (Back) view */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 120 205"
            className={cn("w-auto", compact ? "h-36" : "h-44")}
            role="img"
            aria-label="Back muscle anatomy map"
          >
            {/* Head & neck silhouette */}
            <circle cx="60" cy="18" r="11" fill="#171d24" stroke="#2d3743" strokeWidth="1.2" />
            <rect x="55" y="29" width="10" height="8" rx="3" fill="#171d24" />

            {/* Rear delts / Shoulders */}
            <ellipse cx="34" cy="48" rx="10" ry="8" {...getProps("shoulders")} />
            <ellipse cx="86" cy="48" rx="10" ry="8" {...getProps("shoulders")} />

            {/* Upper & Mid Back (Traps + Lats) */}
            <path d="M40 40 L60 35 L80 40 L76 92 L60 98 L44 92 Z" {...getProps("back")} />

            {/* Triceps / Arms */}
            <rect x="21" y="55" width="11" height="44" rx="5.5" {...getProps("arms")} />
            <rect x="88" y="55" width="11" height="44" rx="5.5" {...getProps("arms")} />

            {/* Glutes */}
            <ellipse cx="50" cy="112" rx="11" ry="12" {...getProps("glutes")} />
            <ellipse cx="70" cy="112" rx="11" ry="12" {...getProps("glutes")} />

            {/* Hamstrings & Calves */}
            <rect x="40" y="126" width="17" height="36" rx="7" {...getProps("legs")} />
            <rect x="63" y="126" width="17" height="36" rx="7" {...getProps("legs")} />
            <rect x="42" y="165" width="13" height="31" rx="5.5" {...getProps("legs")} />
            <rect x="65" y="165" width="13" height="31" rx="5.5" {...getProps("legs")} />
          </svg>
          <span className="mt-1 font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">Back</span>
        </div>
      </div>

      {/* Accessible legend / interactive muscle toggles */}
      <div className="flex flex-wrap gap-1.5">
        {interactive ? (
          <button
            type="button"
            onClick={() => onSelect("all")}
            className={cn(
              "min-h-[36px] rounded-sm border px-2.5 text-xs transition-colors",
              selected === "all"
                ? "border-primary bg-primary/15 text-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            All muscles
          </button>
        ) : null}
        {(Object.keys(MUSCLE_LABELS) as Exclude<MuscleGroup, "full">[]).map((m) => {
          const score = Math.round((heat?.[m] ?? 0) * 100);
          const isSel = selected === m;
          if (interactive) {
            return (
              <button
                key={m}
                type="button"
                onClick={() => onSelect(isSel ? "all" : m)}
                aria-pressed={isSel}
                className={cn(
                  "min-h-[36px] rounded-sm border px-2.5 text-xs transition-colors",
                  isSel
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                {MUSCLE_LABELS[m]}
              </button>
            );
          }
          return (
            <div
              key={m}
              className="flex items-center gap-1.5 font-mono text-[0.6875rem] text-muted-foreground"
            >
              <span
                className="inline-block size-2.5 rounded-[2px] border border-border"
                style={{ backgroundColor: heatFill(heat?.[m] ?? 0, false) }}
              />
              <span>{MUSCLE_LABELS[m]}</span>
              <span className="tabular-nums text-foreground">{score}%</span>
            </div>
          );
        })}
      </div>
      <p className="font-mono text-[0.625rem] text-muted-foreground">
        Educational anatomy map for exercise filtering &amp; load balance — not a medical diagnostic tool.
      </p>
    </div>
  );
}
