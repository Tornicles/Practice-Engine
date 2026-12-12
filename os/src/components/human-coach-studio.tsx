import {
  Check,
  Download,
  HardDrive,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AreaLink, Panel } from "@/components/engine";
import {
  HumanCoachStage,
  type ExternalPlaybackCommand,
  type StageLoadStatus,
  type StagePlaybackState,
} from "@/components/human-coach-stage";
import { Button } from "@/components/ui/button";
import {
  CORE_MOTION_EXERCISES,
  HUMAN_COACHES,
  REAL_PERSON_REFERENCE_VIDEOS,
  REVIEWED_COACH_MOTION_MANIFEST,
  buildCoachCoverageMatrix,
  countReviewedAssetsForCoach,
  downloadCoachOfflinePack,
  getHumanCoachById,
  inspectCoachOfflinePack,
  normalizeHumanCoachId,
  removeCoachOfflinePack,
  resolveCoachMotionAsset,
  type CoreMotionExerciseId,
  type HumanCoachId,
  type OfflinePackStatus,
} from "@/lib/human-coaches";
import { useForge } from "@/lib/store";
import { cn } from "@/lib/utils";

function formatKb(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HumanCoachPicker({
  compact = false,
  onSelect,
}: {
  compact?: boolean;
  onSelect?: (coachId: HumanCoachId) => void;
}) {
  const storedCoachId = useForge((s) => s.settings.humanCoachId);
  const setHumanCoach = useForge((s) => s.setHumanCoach);
  const selectedId = normalizeHumanCoachId(storedCoachId);
  const selectedCoach = getHumanCoachById(selectedId);

  const handleChoose = (coachId: HumanCoachId, name: string) => {
    setHumanCoach(coachId);
    onSelect?.(coachId);
    toast.success(`Human coach set to ${name} (saved offline across all screens).`);
  };

  return (
    <div className="space-y-4" data-testid="human-coach-picker">
      {/* Selected Coach Full-Body Preview & Identity Spec */}
      <div
        className={cn(
          "grid gap-4 rounded-lg border border-border bg-card/90 p-4",
          compact ? "sm:grid-cols-[150px_1fr]" : "sm:grid-cols-[190px_1fr]",
        )}
      >
        <div
          className={cn(
            "flex items-center justify-center overflow-hidden rounded-md border border-border bg-[#0b0e12]",
            compact ? "h-48" : "h-60",
          )}
        >
          <img
            key={selectedCoach.portraitSrc}
            src={selectedCoach.portraitSrc}
            alt={`${selectedCoach.name} full-body approved coach portrait`}
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs text-muted-foreground">
              Selected Human Coach · {selectedCoach.identityVersion} · Persisted offline
            </div>
            <h3 className="mt-1 text-lg font-semibold text-foreground" data-testid="selected-human-coach-name">
              {selectedCoach.name}
            </h3>
            <div className="mt-0.5 text-xs text-primary">
              {selectedCoach.specialty} · {selectedCoach.coachingStyle} coaching style
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{selectedCoach.bio}</p>
            <div className="mt-2.5 space-y-1 border-t border-border pt-2.5 text-[0.6875rem] text-muted-foreground">
              <div>
                <span className="text-foreground">Outfit &amp; Identity:</span> {selectedCoach.visualSpec.clothing}
              </div>
              <div>
                <span className="text-foreground">Reviewed Motion Clips:</span>{" "}
                {countReviewedAssetsForCoach(selectedCoach.id) > 0
                  ? `${countReviewedAssetsForCoach(selectedCoach.id)} reviewed preview (Bodyweight squat · pulse preview)`
                  : "0 reviewed video clips yet — animated avatar demo performs every exercise in this coach’s likeness"}
              </div>
            </div>
          </div>
          {!compact ? (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <AreaLink to="/train" tab="coaches" className="font-medium text-primary hover:underline">
                Open Coach Studio →
              </AreaLink>
              <AreaLink to="/train" tab="today" className="text-muted-foreground hover:text-foreground">
                Start workout with {selectedCoach.name}
              </AreaLink>
            </div>
          ) : null}
        </div>
      </div>

      {/* Six Approved Human Coach Cards */}
      <div
        role="radiogroup"
        aria-label="Choose your human coach"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3"
      >
        {HUMAN_COACHES.map((coach) => {
          const active = coach.id === selectedId;
          const clips = countReviewedAssetsForCoach(coach.id);
          return (
            <button
              key={coach.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-testid={`human-coach-option-${coach.id}`}
              onClick={() => handleChoose(coach.id, coach.name)}
              className={cn(
                "group relative flex min-h-[44px] flex-col overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:border-primary/50",
              )}
            >
              <div className="relative flex h-44 w-full items-center justify-center bg-[#0b0e12] p-1">
                <img
                  src={coach.portraitSrc}
                  alt={`${coach.name} — ${coach.specialty}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
                {active ? (
                  <span
                    aria-label="Selected coach"
                    className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground"
                  >
                    <Check className="size-3.5" />
                  </span>
                ) : null}
              </div>
              <div className="flex flex-1 flex-col justify-between gap-1 p-2.5">
                <div>
                  <div className="text-sm font-semibold text-foreground">{coach.name}</div>
                  <div className="text-[0.6875rem] text-muted-foreground">{coach.specialty}</div>
                </div>
                <div className="pt-1 font-mono text-[0.625rem] text-muted-foreground">
                  {clips > 0 ? "1 reviewed video · pulse" : "Animated demo · video pending"}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

type StudioSection = "stage" | "partners" | "offline" | "matrix";

export function HumanCoachStudio() {
  const storedCoachId = useForge((s) => s.settings.humanCoachId);
  const storedPartners = useForge((s) => s.settings.virtualPartnerCoachIds);
  const setHumanCoach = useForge((s) => s.setHumanCoach);
  const setVirtualPartnerCoaches = useForge((s) => s.setVirtualPartnerCoaches);
  const reducedMotion = useForge((s) => Boolean(s.settings.reducedMotion));
  const updateSettings = useForge((s) => s.updateSettings);

  const selectedCoachId = normalizeHumanCoachId(storedCoachId);
  const selectedCoach = getHumanCoachById(selectedCoachId);

  const [section, setSection] = useState<StudioSection>("stage");
  const [exerciseId, setExerciseId] = useState<CoreMotionExerciseId>("squat");
  const [selectedVariantId, setSelectedVariantId] = useState<string>("bodyweight-pulse");

  // Group Virtual Training Partner state
  const [groupPlaying, setGroupPlaying] = useState(false);
  const [groupCommand, setGroupCommand] = useState<ExternalPlaybackCommand | null>(null);
  const [partnerStates, setPartnerStates] = useState<
    Record<string, { status: StageLoadStatus; playback: StagePlaybackState }>
  >({});

  // Offline Cache Pack state
  const [packStatuses, setPackStatuses] = useState<Record<string, OfflinePackStatus>>({});
  const [busyPackId, setBusyPackId] = useState<HumanCoachId | null>(null);

  const coverage = useMemo(() => buildCoachCoverageMatrix(), []);
  const currentExercise = CORE_MOTION_EXERCISES.find((e) => e.id === exerciseId) ?? CORE_MOTION_EXERCISES[0];

  // When switching coach or exercise, choose the exact standard variant (or pulse for Nova squat if user selects it)
  const handleSelectExercise = (nextEx: CoreMotionExerciseId) => {
    setExerciseId(nextEx);
    const def = CORE_MOTION_EXERCISES.find((e) => e.id === nextEx)!;
    if (selectedCoachId === "nova" && nextEx === "squat") {
      setSelectedVariantId("bodyweight-pulse");
    } else {
      setSelectedVariantId(def.standardVariantId);
    }
  };

  const handleSelectCoach = (nextCoach: HumanCoachId) => {
    setHumanCoach(nextCoach);
    if (nextCoach === "nova" && exerciseId === "squat") {
      setSelectedVariantId("bodyweight-pulse");
    } else {
      setSelectedVariantId(currentExercise.standardVariantId);
    }
  };

  const partnerIds: HumanCoachId[] = useMemo(() => {
    const base = (storedPartners ?? ["atlas", "maya"]).filter((id) => id !== selectedCoachId);
    return base.slice(0, 2);
  }, [storedPartners, selectedCoachId]);

  const togglePartner = (id: HumanCoachId) => {
    if (id === selectedCoachId) return;
    if (partnerIds.includes(id)) {
      setVirtualPartnerCoaches(partnerIds.filter((x) => x !== id));
    } else if (partnerIds.length < 2) {
      setVirtualPartnerCoaches([...partnerIds, id]);
    } else {
      setVirtualPartnerCoaches([partnerIds[1], id]);
    }
  };

  const triggerGroupCommand = (action: "play" | "pause" | "replay") => {
    setGroupPlaying(action === "play" || action === "replay");
    setGroupCommand({ nonce: Date.now(), action });
  };

  const refreshOfflinePacks = useCallback(async () => {
    const next: Record<string, OfflinePackStatus> = {};
    for (const c of HUMAN_COACHES) {
      next[c.id] = await inspectCoachOfflinePack(c.id);
    }
    setPackStatuses(next);
  }, []);

  useEffect(() => {
    if (section === "offline") {
      void refreshOfflinePacks();
    }
  }, [section, refreshOfflinePacks]);

  const handleDownloadPack = async (id: HumanCoachId) => {
    setBusyPackId(id);
    const status = await downloadCoachOfflinePack(id);
    setPackStatuses((prev) => ({ ...prev, [id]: status }));
    setBusyPackId(null);
    if (status.availableOffline) {
      toast.success(`${getHumanCoachById(id).name} media pack cached for offline playback.`);
    } else {
      toast.error(status.errorMessage ?? "Offline download failed. Retry when connected.");
    }
  };

  const handleRemovePack = async (id: HumanCoachId) => {
    setBusyPackId(id);
    const status = await removeCoachOfflinePack(id);
    setPackStatuses((prev) => ({ ...prev, [id]: status }));
    setBusyPackId(null);
    toast.success(`Removed cached offline copy for ${getHumanCoachById(id).name}.`);
  };

  return (
    <div className="space-y-4" data-testid="human-coach-studio">
      {/* Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Human Coach Studio views">
          {(
            [
              ["stage", "Coach Stage"],
              ["partners", "Virtual Partners"],
              ["offline", "Offline Media Packs"],
              ["matrix", "Coverage & Provenance"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={section === id}
              onClick={() => setSection(id)}
              className={cn(
                "min-h-[40px] rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                section === id
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
              className="size-4 accent-primary"
            />
            <span>Reduced motion</span>
          </label>
          <span aria-hidden="true">·</span>
          <AreaLink to="/train" tab="virtual" className="text-primary hover:underline">
            Separate 3D sample preview →
          </AreaLink>
        </div>
      </div>

      {/* SECTION 1: COACH STAGE */}
      {section === "stage" ? (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-4">
            <HumanCoachStage
              coachId={selectedCoachId}
              exerciseId={exerciseId}
              variantId={selectedVariantId}
              exerciseName={
                selectedVariantId === "bodyweight-pulse"
                  ? "Bodyweight squat (pulse preview)"
                  : currentExercise.name
              }
              autoPlay={false}
              onSelectVariant={setSelectedVariantId}
            />

            {/* Exercise & Variant Selector */}
            <Panel
              title="Exercise & Variant Selection"
              subtitle="Media resolves strictly by exact coach + identity + exercise + variant + view."
            >
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Core movement selection">
                  {CORE_MOTION_EXERCISES.map((ex) => {
                    const exactStd = resolveCoachMotionAsset({
                      coachId: selectedCoachId,
                      exerciseId: ex.id,
                      variantId: ex.standardVariantId,
                    });
                    const hasAlt = exactStd.alternateReviewedVariants.length > 0;
                    const active = exerciseId === ex.id;
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        data-testid={`studio-exercise-${ex.id}`}
                        onClick={() => handleSelectExercise(ex.id)}
                        className={cn(
                          "min-h-[44px] rounded-md border px-3.5 py-2 text-left text-xs transition-colors",
                          active
                            ? "border-primary bg-primary/15 text-foreground"
                            : "border-border bg-background text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <div className="font-medium text-foreground">{ex.name}</div>
                        <div className="mt-0.5 font-mono text-[0.625rem]">
                          {exactStd.available
                            ? "Reviewed video"
                            : hasAlt
                              ? "Pulse preview · Standard pending"
                              : "Animated demo"}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {exerciseId === "squat" ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
                    <span className="text-muted-foreground">Squat variant:</span>
                    <button
                      type="button"
                      onClick={() => setSelectedVariantId("bodyweight-standard")}
                      className={cn(
                        "min-h-[36px] rounded-md border px-2.5 py-1 text-xs",
                        selectedVariantId === "bodyweight-standard"
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      Standard single-rep (pending)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedVariantId("bodyweight-pulse")}
                      className={cn(
                        "min-h-[36px] rounded-md border px-2.5 py-1 text-xs",
                        selectedVariantId === "bodyweight-pulse"
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      Pulse preview ({selectedCoachId === "nova" ? "reviewed 8s video" : "pending"})
                    </button>
                  </div>
                ) : null}

                <div className="border-t border-border pt-3 text-xs text-muted-foreground">
                  <div className="font-medium text-foreground">Movement cues ({currentExercise.muscle} · {currentExercise.equipment})</div>
                  <ul className="mt-1.5 space-y-1">
                    {currentExercise.cues.map((cue, idx) => (
                      <li key={idx}>• {cue}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </Panel>
          </div>

          {/* Right Column: Switch Coach + Capability Truthfulness */}
          <div className="space-y-4">
            <Panel
              title="Select Your Human Coach"
              subtitle="Choosing a coach updates Onboarding, Home, Profile, Studio, Active Workouts, and Recording."
            >
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
                {HUMAN_COACHES.map((coach) => {
                  const active = coach.id === selectedCoachId;
                  const count = countReviewedAssetsForCoach(coach.id);
                  return (
                    <button
                      key={coach.id}
                      type="button"
                      data-testid={`studio-coach-${coach.id}`}
                      onClick={() => handleSelectCoach(coach.id)}
                      className={cn(
                        "flex min-h-[44px] items-center gap-2.5 rounded-md border p-2 text-left transition-colors",
                        active
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border bg-background hover:border-primary/50",
                      )}
                    >
                      <img
                        src={coach.faceSrc}
                        alt={`${coach.name} portrait`}
                        referrerPolicy="no-referrer"
                        className="size-11 shrink-0 rounded-full border border-border object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-foreground">{coach.name}</div>
                        <div className="truncate text-[0.6875rem] text-muted-foreground">{coach.specialty}</div>
                        <div className="mt-0.5 font-mono text-[0.625rem] text-muted-foreground">
                          {count > 0 ? "1 pulse video" : "Animated demo"}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                <div className="font-medium text-foreground">
                  {selectedCoach.name} · Documented Identity ({selectedCoach.identityVersion})
                </div>
                <p className="mt-1">Face &amp; skin: {selectedCoach.visualSpec.faceAndSkin}</p>
                <p className="mt-1">Hair: {selectedCoach.visualSpec.hairstyle}</p>
                <p className="mt-1">Clothing: {selectedCoach.visualSpec.clothing}</p>
                <p className="mt-1">Accessories: {selectedCoach.visualSpec.accessories}</p>
              </div>
            </Panel>

            <Panel
              title="Video Coach vs. Separate 3D Sample Engine"
              subtitle="Honest capability distinction — older 3D bodies are never substituted for human coaches."
            >
              <div className="space-y-2 text-xs text-muted-foreground">
                <p>
                  <strong className="text-foreground">Human Coach Stage (here):</strong> Uses approved portraits and
                  reviewed fixed-camera video clips (`Play / Pause / Replay / Seek`, no free 3D orbit). Only reviewed
                  clips play; missing combinations remain static portraits.
                </p>
                <p>
                  <strong className="text-foreground">Sample 3D Viewer (separate tab):</strong> The older procedural 3D
                  models in Virtual Studio have separate appearances and are never swapped in for Nova, Atlas, Kai,
                  Maya, Jade, or Orion.
                </p>
                <div className="pt-1">
                  <AreaLink to="/train" tab="today" className="font-medium text-primary hover:underline">
                    Start guided workout with {selectedCoach.name} →
                  </AreaLink>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}

      {/* SECTION 2: VIRTUAL TRAINING PARTNERS */}
      {section === "partners" ? (
        <div className="space-y-4">
          <Panel
            title="Virtual Training Partners"
            subtitle="Prerecorded local coaches — NOT live people, multiplayer, or a shared 3D simulation."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => triggerGroupCommand(groupPlaying ? "pause" : "play")}
                >
                  {groupPlaying ? (
                    <>
                      <Pause className="mr-1.5 size-3.5" />
                      Group Pause
                    </>
                  ) : (
                    <>
                      <Play className="mr-1.5 size-3.5" />
                      Group Play Cue
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => triggerGroupCommand("replay")}
                >
                  <RefreshCw className="mr-1.5 size-3.5" />
                  Restart Group
                </Button>
              </div>
            }
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-foreground">Movement:</span>
                {CORE_MOTION_EXERCISES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => handleSelectExercise(ex.id)}
                    className={cn(
                      "min-h-[36px] rounded-md border px-2.5 py-1 text-xs",
                      exerciseId === ex.id
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {ex.name}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Users className="size-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Select up to 2 partners:</span>
                {HUMAN_COACHES.filter((c) => c.id !== selectedCoachId).map((c) => {
                  const chosen = partnerIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => togglePartner(c.id)}
                      className={cn(
                        "min-h-[36px] rounded-md border px-2.5 py-1 text-xs",
                        chosen
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {/* Primary Coach */}
              <HumanCoachStage
                coachId={selectedCoachId}
                exerciseId={exerciseId}
                variantId={
                  selectedCoachId === "nova" && exerciseId === "squat"
                    ? selectedVariantId
                    : currentExercise.standardVariantId
                }
                exerciseName={`${currentExercise.name} · Lead Coach`}
                compact
                muted
                externalCommand={groupCommand}
                onPlaybackSnapshot={(snap) =>
                  setPartnerStates((prev) => ({
                    ...prev,
                    [selectedCoachId]: { status: snap.status, playback: snap.playback },
                  }))
                }
              />

              {/* Selected Virtual Partners — Each resolves strictly its OWN identity & clips */}
              {partnerIds.map((pid) => {
                const partner = getHumanCoachById(pid);
                const partnerState = partnerStates[pid];
                return (
                  <div key={pid} className="space-y-1.5">
                    <HumanCoachStage
                      coachId={pid}
                      exerciseId={exerciseId}
                      variantId={
                        pid === "nova" && exerciseId === "squat"
                          ? "bodyweight-pulse"
                          : currentExercise.standardVariantId
                      }
                      exerciseName={`${currentExercise.name} · Partner`}
                      compact
                      muted
                      externalCommand={groupCommand}
                      onPlaybackSnapshot={(snap) =>
                        setPartnerStates((prev) => ({
                          ...prev,
                          [pid]: { status: snap.status, playback: snap.playback },
                        }))
                      }
                    />
                    <div className="px-1 font-mono text-[0.625rem] text-muted-foreground">
                      {partner.name} state: {partnerState?.status ?? "unavailable"} ·{" "}
                      {partnerState?.playback ?? "paused"} · audio muted
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-muted-foreground">
              Each visible partner resolves strictly its own approved identity and reviewed motion clip. Secondary
              partner players remain muted so multiple clips never overlap audio, and inactive players release media
              when you leave this view.
            </p>
          </Panel>
        </div>
      ) : null}

      {/* SECTION 3: OFFLINE MEDIA PACKS */}
      {section === "offline" ? (
        <Panel
          title="Local & Offline Coach Media Packs"
          subtitle="A coach pack is labeled Available Offline ONLY after its required local assets are verified in Cache Storage."
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => void refreshOfflinePacks()}>
              <RefreshCw className="mr-1.5 size-3.5" />
              Re-check Cache
            </Button>
          }
        >
          <div className="grid gap-3 md:grid-cols-2">
            {HUMAN_COACHES.map((coach) => {
              const pack = packStatuses[coach.id];
              const isBusy = busyPackId === coach.id;
              const isOffline = Boolean(pack?.availableOffline);
              const clips = countReviewedAssetsForCoach(coach.id);
              return (
                <div
                  key={coach.id}
                  data-testid={`offline-pack-${coach.id}`}
                  className="flex flex-col justify-between gap-3 rounded-md border border-border bg-background/60 p-3.5"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={coach.faceSrc}
                      alt={`${coach.name} face`}
                      referrerPolicy="no-referrer"
                      className="size-12 shrink-0 rounded-full border border-border object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">{coach.name}</span>
                        <span
                          className={cn(
                            "font-mono text-[0.6875rem]",
                            isOffline ? "text-ok" : pack?.state === "error" ? "text-destructive" : "text-muted-foreground",
                          )}
                        >
                          {isOffline
                            ? "Available offline"
                            : pack?.state === "error"
                              ? "Download error"
                              : "Not cached offline"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {coach.identityVersion} · {clips} reviewed video ·{" "}
                        {pack ? `${pack.cachedUrls.length}/${pack.requiredUrls.length} files cached` : "Checking…"} · ~
                        {pack ? formatKb(pack.totalEstimatedBytes) : "—"}
                      </div>
                      {pack?.errorMessage ? (
                        <div className="mt-1 text-xs text-destructive">{pack.errorMessage}</div>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleDownloadPack(coach.id)}
                    >
                      <Download className="mr-1.5 size-3.5" />
                      {isBusy ? "Caching…" : isOffline ? "Re-verify Pack" : "Cache Offline"}
                    </Button>
                    {isOffline ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void handleRemovePack(coach.id)}
                      >
                        <Trash2 className="mr-1.5 size-3.5" />
                        Remove Cache
                      </Button>
                    ) : null}
                    <span className="ml-auto flex items-center gap-1 font-mono text-[0.625rem] text-muted-foreground">
                      <HardDrive className="size-3" />
                      v1 local cache
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      ) : null}

      {/* SECTION 4: COVERAGE MATRIX & PROVENANCE */}
      {section === "matrix" ? (
        <div className="space-y-4">
          <Panel
            title="18-Combination Coach × Exercise Coverage Matrix"
            subtitle={`Standard single-rep clips verified: ${coverage.summary.verifiedCoreStandard}/${coverage.summary.totalCoreStandard} · Explicit reviewed variants: ${coverage.summary.verifiedExplicitVariants} · Blocked by missing video-generation credentials: ${coverage.summary.missingOrBlocked}`}
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[0.6875rem] text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Coach</th>
                    <th className="py-2 pr-3 font-medium">Exercise</th>
                    <th className="py-2 pr-3 font-medium">Variant</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Evidence / Blocker</th>
                  </tr>
                </thead>
                <tbody>
                  {coverage.reviewedVariantEntries.map((row) => (
                    <tr key={`${row.coachId}-${row.exerciseId}-${row.variantId}`} className="border-b border-border/60">
                      <td className="py-2 pr-3 font-medium text-foreground">{row.coachName}</td>
                      <td className="py-2 pr-3 text-foreground">{row.exerciseName}</td>
                      <td className="py-2 pr-3 font-mono text-[0.6875rem] text-primary">{row.variantId}</td>
                      <td className="py-2 pr-3 font-mono text-[0.6875rem] text-ok">Implemented &amp; Verified</td>
                      <td className="py-2 text-muted-foreground">{row.detail}</td>
                    </tr>
                  ))}
                  {coverage.coreStandardEntries.map((row) => (
                    <tr key={`${row.coachId}-${row.exerciseId}-${row.variantId}`} className="border-b border-border/40">
                      <td className="py-2 pr-3 font-medium text-foreground">{row.coachName}</td>
                      <td className="py-2 pr-3 text-foreground">{row.exerciseName}</td>
                      <td className="py-2 pr-3 font-mono text-[0.6875rem] text-muted-foreground">{row.variantId}</td>
                      <td className="py-2 pr-3 font-mono text-[0.6875rem] text-warn">Blocked (Missing Media)</td>
                      <td className="py-2 text-muted-foreground">{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel
            title="Verified Asset Provenance & Separate CC BY 3.0 Reference Videos"
            subtitle="All hashes and licenses are preserved verbatim; reference barbell videos are never substituted for human coaches."
          >
            <div className="space-y-3 text-xs">
              {REVIEWED_COACH_MOTION_MANIFEST.assets.map((a) => (
                <div key={a.id} className="rounded-md border border-border bg-background/60 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-foreground">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="size-4 text-ok" />
                      {a.id} ({a.coachId} · {a.identityVersion})
                    </span>
                    <span className="font-mono text-[0.6875rem] text-muted-foreground">
                      {a.width}×{a.height} · {a.frameRate}fps · {a.durationSeconds}s
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground">{a.provenance.reviewOutcome}</p>
                  <p className="mt-1 font-mono text-[0.625rem] text-muted-foreground">
                    Provider: {a.provenance.provider} · Asset: {a.provenance.videoAssetId} · SHA-256:{" "}
                    {a.provenance.sha256}
                  </p>
                </div>
              ))}

              <div className="border-t border-border pt-3">
                <div className="mb-2 flex items-center gap-1.5 font-medium text-foreground">
                  <Video className="size-4 text-primary" />
                  Separate Real-Person Barbell Reference Clips (CC BY 3.0 — FitnessScape)
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  {REAL_PERSON_REFERENCE_VIDEOS.map((ref) => (
                    <div key={ref.id} className="rounded-md border border-border bg-background/60 p-2.5">
                      <video
                        src={ref.src}
                        poster={ref.poster}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        className="aspect-video w-full rounded-sm bg-black object-contain"
                      />
                      <div className="mt-2 font-medium text-foreground">{ref.displayTitle}</div>
                      <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">
                        {ref.author} · {ref.license} · {ref.durationSeconds}s
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
