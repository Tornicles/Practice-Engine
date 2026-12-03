import { Check, Sparkles, UserX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Field, Panel, Select } from "@/components/engine";
import { HumanCoachPicker } from "@/components/human-coach-studio";
import { Button } from "@/components/ui/button";
import {
  COMPANION_CORE_EXERCISES,
  WORKOUT_COMPANIONS,
  getCompanionById,
  normalizeCompanionSelection,
  type WorkoutCompanionSelection,
} from "@/lib/companions";
import { useForge } from "@/lib/store";
import { GOAL_LABELS, type FitnessGoal } from "@/lib/types";
import { cn } from "@/lib/utils";

function CompanionThumbnail({
  src,
  alt,
  name,
  className,
}: {
  src: string;
  alt: string;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-1 bg-background/70 text-center text-[0.6875rem] text-muted-foreground",
          className,
        )}
      >
        <UserX className="size-5" />
        <span>{name}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn("object-contain object-bottom", className)}
    />
  );
}

export function WorkoutCompanionPicker({
  compact = false,
  onSelect,
}: {
  compact?: boolean;
  onSelect?: (selection: WorkoutCompanionSelection) => void;
}) {
  const storedSelection = useForge((s) => s.settings.workoutCompanionId);
  const setWorkoutCompanion = useForge((s) => s.setWorkoutCompanion);
  const selection = normalizeCompanionSelection(storedSelection);
  const selectedCompanion = getCompanionById(selection);

  const handleChoose = (next: WorkoutCompanionSelection, label: string) => {
    setWorkoutCompanion(next);
    onSelect?.(next);
    toast.success(`Workout companion set to ${label} (saved offline).`);
  };

  return (
    <div className="space-y-4" data-testid="companion-picker">
      {/* Full-body preview stage */}
      <div
        className={cn(
          "grid gap-4 rounded-lg border border-border bg-card/85 p-3.5",
          compact ? "sm:grid-cols-[140px_1fr]" : "sm:grid-cols-[176px_1fr]",
        )}
      >
        <div
          className={cn(
            "flex items-center justify-center overflow-hidden rounded-md border border-border bg-[#0b0e13]",
            compact ? "h-40" : "h-52",
          )}
          data-testid="companion-preview-stage"
        >
          {selectedCompanion ? (
            <CompanionThumbnail
              key={selectedCompanion.id}
              src={selectedCompanion.assetPath}
              alt={selectedCompanion.altText}
              name={selectedCompanion.name}
              className="h-full w-full p-2"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 text-center">
              <UserX className="size-8 text-muted-foreground" />
              <div className="text-xs font-medium text-foreground">No companion</div>
              <div className="text-[0.6875rem] text-muted-foreground">
                Workout instructions and timers run without a companion panel.
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs text-muted-foreground">
              Selected companion · Offline ready
            </div>
            <h3 className="mt-1 text-base font-semibold text-foreground" data-testid="selected-companion-name">
              {selectedCompanion ? selectedCompanion.name : "No companion"}
            </h3>
            {selectedCompanion ? (
              <>
                <div className="mt-1 text-xs text-muted-foreground">
                  {selectedCompanion.styleLabel} · {selectedCompanion.outfitSummary}
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  {selectedCompanion.animationNote}
                </p>
                <div className="mt-3 border-t border-border pt-2.5 text-xs">
                  <div className="font-medium text-foreground">
                    {selectedCompanion.animationSupport === "rig-2d"
                      ? "Animated 2D rig moves"
                      : "Display mode in workouts"}
                  </div>
                  <div className="mt-1 text-muted-foreground">
                    {selectedCompanion.animationSupport === "rig-2d"
                      ? COMPANION_CORE_EXERCISES.map((ex) => ex.label).join(" · ")
                      : "Static full-body companion alongside the approved exercise reference demo and independent rep timer."}
                  </div>
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                No companion character will appear during guided sessions. You can re-enable any of the six companions anytime, offline or online.
              </p>
            )}
          </div>

          <div className="text-[0.6875rem] text-muted-foreground">
            Saved locally on this device — persists across app restarts without network access.
          </div>
        </div>
      </div>

      {/* Six selectable characters + No companion option */}
      <div
        className={cn(
          "grid gap-3",
          compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
        )}
        role="group"
        aria-label="Workout companion choices"
      >
        {WORKOUT_COMPANIONS.map((c) => {
          const isSelected = selection === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={isSelected}
              aria-label={`Select ${c.name}, ${c.styleLabel}, ${
                c.animationSupport === "rig-2d" ? "animated 2D rig for 5 core moves" : "static full-body companion"
              }`}
              data-testid={`companion-option-${c.id}`}
              onClick={() => handleChoose(c.id, c.name)}
              className={cn(
                "group relative flex min-h-[44px] flex-col rounded-md border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                isSelected
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card/70 hover:border-primary/45",
              )}
            >
              <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-sm bg-[#0b0e13]">
                <CompanionThumbnail
                  src={c.assetPath}
                  alt={c.altText}
                  name={c.name}
                  className="h-full w-full p-1.5 transition-transform duration-150 group-hover:scale-[1.03]"
                />
                {isSelected ? (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-black"
                  >
                    <Check className="size-3.5" strokeWidth={2.75} />
                  </span>
                ) : null}
              </div>

              <div className="mt-2 min-w-0">
                <div className="truncate text-xs font-semibold text-foreground">{c.name}</div>
                <div className="mt-0.5 truncate text-[0.6875rem] text-muted-foreground">
                  {c.styleLabel}
                </div>
                <div className="mt-0.5 text-[0.625rem] text-muted-foreground">
                  {c.animationSupport === "rig-2d" ? "2D rig · 5 moves" : "Static 3D art"}
                </div>
              </div>
            </button>
          );
        })}

        {/* No companion option */}
        <button
          type="button"
          aria-pressed={selection === "none"}
          aria-label="Select No companion — hide companion during workouts"
          data-testid="companion-option-none"
          onClick={() => handleChoose("none", "No companion")}
          className={cn(
            "relative flex min-h-[44px] flex-col rounded-md border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
            selection === "none"
              ? "border-primary bg-primary/10"
              : "border-border bg-card/70 hover:border-primary/45",
          )}
        >
          <div className="relative flex h-36 w-full flex-col items-center justify-center gap-2 rounded-sm bg-[#0b0e13] text-muted-foreground">
            <UserX className="size-8" />
            <span className="text-[0.6875rem]">Hidden</span>
            {selection === "none" ? (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-black"
              >
                <Check className="size-3.5" strokeWidth={2.75} />
              </span>
            ) : null}
          </div>
          <div className="mt-2 min-w-0">
            <div className="truncate text-xs font-semibold text-foreground">No companion</div>
            <div className="mt-0.5 truncate text-[0.6875rem] text-muted-foreground">
              Clean instructions only
            </div>
            <div className="mt-0.5 text-[0.625rem] text-muted-foreground">Always available</div>
          </div>
        </button>
      </div>
    </div>
  );
}

export function OnboardingCompanionModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const profile = useForge((s) => s.profile);
  const settings = useForge((s) => s.settings);
  const updateProfile = useForge((s) => s.updateProfile);
  const updateSettings = useForge((s) => s.updateSettings);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const finish = () => {
    updateSettings({ onboardingComplete: true });
    toast.success("Onboarding preferences saved locally.");
    onClose();
  };

  const modal = (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-background/85 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Workout onboarding and companion selection"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-xl border border-border bg-card shadow-2xl sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border p-4 pb-3 sm:px-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              <Sparkles className="size-3.5" />
              Onboarding setup
            </div>
            <h2 className="mt-0.5 text-lg font-semibold text-foreground">
              Choose your goal, human coach &amp; companion
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick one of the six approved FORM human coaches (Nova, Atlas, Kai, Maya, Jade, or Orion) plus an optional stylized companion. Everything works offline and persists across restarts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close onboarding"
            className="grid size-10 shrink-0 place-items-center rounded-md border border-border text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:px-5">
          <Panel title="1. Training basics (optional)">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Primary goal">
                <Select
                  value={profile.goal}
                  onChange={(e) => updateProfile({ goal: e.target.value as FitnessGoal })}
                >
                  {(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((g) => (
                    <option key={g} value={g}>
                      {GOAL_LABELS[g]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Units">
                <Select
                  value={settings.units}
                  onChange={(e) => updateSettings({ units: e.target.value as "metric" | "imperial" })}
                >
                  <option value="metric">Metric (kg · km · cm)</option>
                  <option value="imperial">Imperial (lb · mi · ft)</option>
                </Select>
              </Field>
            </div>
          </Panel>

          <Panel title="2. Pick your FORM Human Coach">
            <HumanCoachPicker compact />
          </Panel>

          <Panel title="3. Optional stylized workout companion">
            <WorkoutCompanionPicker compact />
          </Panel>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">
          <Button type="button" variant="ghost" size="sm" className="min-h-[40px]" onClick={onClose}>
            Skip for now
          </Button>
          <Button type="button" size="sm" className="min-h-[40px]" onClick={finish}>
            Save & start training
          </Button>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return modal;
  return createPortal(modal, document.body);
}
