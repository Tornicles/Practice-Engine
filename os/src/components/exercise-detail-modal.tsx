import { ArrowRightLeft, Box, Download, Film, Heart, Play, ShieldCheck, Trophy, Volume2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { ExerciseAvatarDemo } from "@/components/exercise-avatar-demo";
import { Virtual3DViewport } from "@/components/virtual-3d-viewport";
import { Button } from "@/components/ui/button";
import {
  EXERCISE_CATEGORY_LABELS,
  exerciseKnowledgeById,
  findEquipmentSubstitutions,
  type ExerciseKnowledgeRecord,
} from "@/lib/exercise-catalog";
import { computeDetailedPersonalRecords, getPreviousExercisePerformance } from "@/lib/programs-and-sessions";
import { useForge } from "@/lib/store";
import { EQUIPMENT_LABELS } from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";
import { speakCoach } from "@/lib/voice-coach";

export function ExerciseDetailModal({
  exercise,
  onClose,
  onOpenExercise,
  onWatchVideo,
  onAddToActivePlan,
}: {
  exercise: ExerciseKnowledgeRecord | null;
  onClose: () => void;
  onOpenExercise?: (ex: ExerciseKnowledgeRecord) => void;
  onWatchVideo?: (exerciseId: string) => void;
  onAddToActivePlan?: (exerciseId: string) => void;
}) {
  const avatarSpec = useForge((s) => s.profile.avatar);
  const avatarStage = useForge((s) => s.avatar.stage);
  const equipment = useForge((s) => s.equipment);
  const workoutSessions = useForge((s) => s.workoutSessions);
  const coachPersona = useForge((s) => s.settings.coachPersona);
  const favoriteIds = useForge((s) => s.favoriteExerciseIds ?? []);
  const offlineDownloads = useForge((s) => s.offlineDownloads ?? []);
  const virtualFitness = useForge((s) => s.virtualFitness);
  const reducedMotion = useForge((s) => s.settings.reducedMotion);
  const toggleFavorite = useForge((s) => s.toggleFavoriteExercise);
  const recordRecent = useForge((s) => s.recordRecentExercise);
  const toggleOfflineDownload = useForge((s) => s.toggleOfflineDownload);
  const [demoView, setDemoView] = useState<"3d" | "2d">("3d");

  useEffect(() => {
    if (!exercise) return;
    recordRecent(exercise.id);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exercise, onClose, recordRecent]);

  const prevPerf = useMemo(
    () => (exercise ? getPreviousExercisePerformance(exercise.id, workoutSessions) : null),
    [exercise, workoutSessions],
  );

  const exercisePrs = useMemo(() => {
    if (!exercise) return [];
    return computeDetailedPersonalRecords(workoutSessions).filter((p) => p.exerciseId === exercise.id);
  }, [exercise, workoutSessions]);

  const alternatives = useMemo(() => {
    if (!exercise) return [];
    return findEquipmentSubstitutions(exercise.id, equipment).slice(0, 4);
  }, [exercise, equipment]);

  if (!exercise || typeof document === "undefined") return null;

  const isFav = favoriteIds.includes(exercise.id);
  const isDownloaded = offlineDownloads.some((d) => d.kind === "exercise" && d.refId === exercise.id);
  const regressRec = exercise.regressTo ? exerciseKnowledgeById.get(exercise.regressTo) : undefined;
  const progressRec = exercise.progressTo ? exerciseKnowledgeById.get(exercise.progressTo) : undefined;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${exercise.name} exercise detail`}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-card shadow-2xl">
        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border bg-card px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.625rem] uppercase tracking-wider text-primary">
              <span>{EXERCISE_CATEGORY_LABELS[exercise.category]}</span>
              <span>·</span>
              <span>Level {exercise.level}</span>
              <span>·</span>
              <span>{exercise.impact} impact</span>
              {exercise.accessibleSeated ? (
                <>
                  <span>·</span>
                  <span>Seated accessible</span>
                </>
              ) : null}
            </div>
            <h2 className="mt-0.5 truncate text-lg font-semibold text-foreground">{exercise.name}</h2>
            {exercise.aliases.length > 0 ? (
              <p className="text-xs text-muted-foreground">Also known as: {exercise.aliases.join(", ")}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                toggleFavorite(exercise.id);
                toast.success(isFav ? "Removed from favorites." : "Added to favorites.");
              }}
              aria-label={isFav ? "Remove favorite" : "Add favorite"}
              aria-pressed={isFav}
              className={cn(
                "grid size-9 place-items-center rounded-sm border transition-colors",
                isFav
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <Heart className={cn("size-4", isFav && "fill-current")} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close exercise detail"
              className="grid size-9 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <div className="grid gap-4 md:grid-cols-[290px_1fr]">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                  Exercise Demonstration
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setDemoView("3d")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[0.625rem] uppercase",
                      demoView === "3d"
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Box className="size-3" />
                    3D
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoView("2d")}
                    className={cn(
                      "rounded-sm border px-2 py-0.5 font-mono text-[0.625rem] uppercase",
                      demoView === "2d"
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    2D
                  </button>
                </div>
              </div>
              {demoView === "3d" ? (
                <Virtual3DViewport
                  avatarId={virtualFitness?.selectedTrainerAvatarId ?? "vav-03-hiit"}
                  visualStyle={virtualFitness?.selectedVisualStyle ?? "stylized_3d"}
                  exerciseId={exercise.id}
                  environmentId={virtualFitness?.selectedEnvironmentId ?? "env-modern-gym"}
                  graphicsProfile={virtualFitness?.graphicsProfile ?? "medium"}
                  reducedMotion={reducedMotion}
                  showMuscleHighlights
                  compact
                />
              ) : (
                <ExerciseAvatarDemo
                  exerciseId={exercise.id}
                  spec={avatarSpec}
                  stage={avatarStage}
                  size="md"
                  className="w-full"
                />
              )}
              <div className="flex flex-wrap gap-1.5">
                {onWatchVideo ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => onWatchVideo(exercise.id)}
                  >
                    <Film className="mr-1.5 size-3.5" />
                    Guided demo
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    speakCoach(
                      `${exercise.name}. ${exercise.setup} ${exercise.executionSteps.join(" ")}`,
                      { enabled: true, persona: coachPersona },
                    );
                    toast.success("Speaking coaching cues.");
                  }}
                >
                  <Volume2 className="mr-1 size-3.5" />
                  Audio
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                variant={isDownloaded ? "secondary" : "outline"}
                className="w-full"
                onClick={() => {
                  toggleOfflineDownload({
                    kind: "exercise",
                    refId: exercise.id,
                    title: exercise.name,
                    sizeKb: 42,
                    licenseNote: exercise.license,
                  });
                  toast.success(
                    isDownloaded
                      ? `Removed offline package for "${exercise.name}".`
                      : `Saved "${exercise.name}" for offline viewing (42 KB).`,
                  );
                }}
              >
                <Download className="mr-1.5 size-3.5" />
                {isDownloaded ? "Saved offline (Remove)" : "Save offline copy"}
              </Button>
            </div>

            <div className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-md border border-border bg-background/60 p-3">
                  <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                    Muscles &amp; zones
                  </div>
                  <div className="mt-1 text-xs font-medium text-foreground">
                    Primary: {exercise.muscles.join(", ")}
                  </div>
                  {exercise.secondaryMuscles.length > 0 ? (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      Secondary: {exercise.secondaryMuscles.join(", ")}
                    </div>
                  ) : null}
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    Stabilizers: {exercise.stabilizers.join(", ")}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {exercise.detailedZones.map((z) => (
                      <span
                        key={z}
                        className="rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase text-primary"
                      >
                        {z}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-md border border-border bg-background/60 p-3">
                  <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                    Equipment &amp; mechanics
                  </div>
                  <div className="mt-1 text-xs font-medium text-foreground">
                    {exercise.equipment.map((k) => EQUIPMENT_LABELS[k]).join(", ")}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Pattern: {exercise.pattern} · {exercise.laterality}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    Tracking metric: {exercise.metricKind.replace("_", " ")}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1 font-mono text-[0.625rem] text-ok">
                    <ShieldCheck className="size-3" />
                    {exercise.license}
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-border bg-background/60 p-3">
                <div className="font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                  Setup &amp; execution steps
                </div>
                <p className="mt-1 text-xs text-foreground">{exercise.setup}</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-muted-foreground">
                  {exercise.executionSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
                <p className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Breathing:</span> {exercise.breathing}
                </p>
              </div>

              <div className="rounded-md border border-border bg-background/60 p-3">
                <div className="font-mono text-[0.625rem] uppercase tracking-wider text-warn">
                  Common mistakes to avoid
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                  {exercise.commonMistakes.map((m, i) => (
                    <li key={i}>· {m}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Personal History & PRs */}
          <div className="rounded-md border border-border bg-background/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                Your recorded history &amp; personal records
              </div>
              {prevPerf ? (
                <span className="font-mono text-[0.6875rem] text-muted-foreground">
                  Last logged {fmtDate(prevPerf.lastDate)} ({prevPerf.totalSessions} sessions)
                </span>
              ) : null}
            </div>
            {exercisePrs.length > 0 ? (
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {exercisePrs.map((pr) => (
                  <div key={pr.id} className="rounded-sm border border-border bg-card p-2.5">
                    <div className="flex items-center gap-1 font-mono text-[0.625rem] uppercase text-muted-foreground">
                      <Trophy className="size-3 text-primary" />
                      {pr.categoryLabel}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                      {pr.value} {pr.unit}
                    </div>
                    <div className="text-[0.625rem] text-muted-foreground">
                      {pr.isEstimate ? "Formula estimate" : "Direct record"} · {fmtDate(pr.achievedAt)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground">
                No sets logged yet for this movement. Complete a set in Train → Today to start tracking PRs.
              </p>
            )}
          </div>

          {/* Progressions / Regressions & Equipment Substitutions */}
          <div className="grid gap-3 sm:grid-cols-2">
            {(regressRec || progressRec) ? (
              <div className="rounded-md border border-border bg-background/60 p-3">
                <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                  Progressions &amp; regressions
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {regressRec ? (
                    <button
                      type="button"
                      onClick={() => onOpenExercise?.(regressRec)}
                      className="rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs text-foreground hover:border-primary/50"
                    >
                      ← Easier: {regressRec.name}
                    </button>
                  ) : null}
                  {progressRec ? (
                    <button
                      type="button"
                      onClick={() => onOpenExercise?.(progressRec)}
                      className="rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs text-foreground hover:border-primary/50"
                    >
                      Harder: {progressRec.name} →
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="rounded-md border border-border bg-background/60 p-3">
              <div className="flex items-center gap-1.5 font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                <ArrowRightLeft className="size-3 text-primary" />
                Equipment-compatible alternatives
              </div>
              {alternatives.length > 0 ? (
                <div className="mt-2 space-y-1.5">
                  {alternatives.map((alt) => (
                    <button
                      key={alt.replacement.id}
                      type="button"
                      onClick={() => onOpenExercise?.(alt.replacement)}
                      className="block w-full rounded-sm border border-border bg-card px-2.5 py-1.5 text-left transition-colors hover:border-primary/50"
                    >
                      <div className="text-xs font-medium text-foreground">{alt.replacement.name}</div>
                      <div className="text-[0.6875rem] text-muted-foreground">{alt.differenceSummary}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Adjust your active equipment profile in Settings → Equipment to see alternatives.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-4 py-3 sm:px-5">
          <span className="font-mono text-[0.625rem] text-muted-foreground">
            Source: {exercise.source} · Educational guidance, not medical advice
          </span>
          <div className="flex items-center gap-2">
            {onAddToActivePlan ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onAddToActivePlan(exercise.id);
                  onClose();
                }}
              >
                <Play className="mr-1.5 size-3.5" />
                Add to active workout
              </Button>
            ) : null}
            <Button type="button" size="sm" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
