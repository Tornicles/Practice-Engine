import {
  Activity,
  Bike,
  Camera,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  Film,
  Flag,
  Footprints,
  Globe2,
  Pause,
  Play,
  Radio,
  Shield,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trophy,
  Tv,
  Users,
  Volume2,
  Wifi,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { DigitalTwinPanel } from "@/components/digital-twin-panel";
import { Field, Kpi, Panel, Select as EngineSelect } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { Virtual3DViewport } from "@/components/virtual-3d-viewport";
import { EXERCISE_KNOWLEDGE_CATALOG, exerciseKnowledgeById } from "@/lib/exercise-catalog";
import { useForge } from "@/lib/store";
import { cn, uid } from "@/lib/utils";
import {
  buildGroupFormation,
  createInitialTrainerSnapshot,
  DEFAULT_TEMPO_SPEC,
  EXERCISE_ANIMATION_LIBRARY,
  getExerciseAnimation,
  reduceVirtualTrainerBehavior,
  TRAINER_INSTRUCTION_MODE_LABELS,
  type TempoSpec,
  type TrainerInstructionMode,
} from "@/lib/virtual-animation-engine";
import {
  adaptGraphicsForThermalAndBattery,
  ASSET_LICENSE_INVENTORY,
  AVATAR_VISUAL_STYLE_LABELS,
  CHARACTER_VOICES,
  COACHING_PERSONALITIES,
  createDefaultPersonalAvatar,
  detectDeviceRenderingCapabilities,
  getVirtualAvatarById,
  GRAPHICS_QUALITY_PROFILES,
  VIRTUAL_AVATAR_LIBRARY,
  type AvatarAccessoryType,
  type AvatarBodyBuild,
  type AvatarBottomStyle,
  type AvatarHairStyle,
  type AvatarTopStyle,
  type AvatarVisualStyle,
  type CoachingPersonalityId,
  type DeviceRenderingCapability,
  type GraphicsQualityProfileId,
} from "@/lib/virtual-avatars";
import {
  AR_SAFETY_CHECKLIST,
  createAvatarVideoProjectFromSession,
  CROSS_DEVICE_CASTING_CONTRACT,
  detectArCapabilities,
  evaluateArReadiness,
  evaluateVirtualQuests,
  retargetPoseFrameToAvatar,
  TRAINER_CAREER_MILESTONES,
  type ArCapabilityReport,
} from "@/lib/virtual-camera-ar-twin";
import {
  applyMultiplayerEvent,
  computeVirtualCyclingStep,
  computeVirtualRunStep,
  createMultiplayerRoom,
  createVirtualRace,
  DEFAULT_SMART_TRAINER_SAFETY,
  evaluateSmartTrainerResistanceCommand,
  MULTIPLAYER_PROTOCOL_CONTRACT,
  openLocalMultiplayerChannel,
  rankVirtualRaceCompetitors,
  stepVirtualRace,
  VIRTUAL_ENVIRONMENTS,
  VIRTUAL_FITNESS_CLASSES,
  type AiCompetitorTier,
  type CyclingMeasurementSource,
  type EnvironmentTimeOfDay,
  type MultiplayerEventEnvelope,
  type MultiplayerSessionRoom,
  type RunMeasurementSource,
  type VirtualRaceState,
} from "@/lib/virtual-worlds-sports";
import { REFERENCE_POSE_FIXTURES } from "@/lib/vision-biomechanics";

type VirtualSectionId =
  | "trainer"
  | "customizer"
  | "classes"
  | "worlds"
  | "multiplayer"
  | "camera_ar"
  | "twin"
  | "quests";

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <EngineSelect value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </EngineSelect>
  );
}

const SECTION_TABS: readonly { id: VirtualSectionId; label: string }[] = [
  { id: "trainer", label: "Trainer & 20 Avatars" },
  { id: "customizer", label: "Customize & Graphics" },
  { id: "classes", label: "Classes & 12 Worlds" },
  { id: "worlds", label: "Run, Cycle & Races" },
  { id: "multiplayer", label: "Multiplayer" },
  { id: "camera_ar", label: "Camera Mirror & AR" },
  { id: "twin", label: "Digital Twin" },
  { id: "quests", label: "Quests & TV" },
];

export function VirtualFitnessWorkspace() {
  const [section, setSection] = useState<VirtualSectionId>("trainer");
  const state = useForge();
  const vf = state.virtualFitness ?? {
    selectedTrainerAvatarId: "vav-03-hiit",
    selectedVisualStyle: "cartoon_3d" as AvatarVisualStyle,
    selectedPersonalityId: "energetic" as CoachingPersonalityId,
    selectedVoiceId: "voice-en-energetic",
    selectedEnvironmentId: "env-modern-gym",
    timeOfDay: "day" as EnvironmentTimeOfDay,
    instructionMode: "guided_workout" as TrainerInstructionMode,
    graphicsProfile: "medium" as GraphicsQualityProfileId,
    captionsEnabled: true,
    ttsEnabled: false,
    mirrorView: false,
    showMuscleHighlights: false,
    gamificationEnabled: true,
    smartTrainerSafety: { ...DEFAULT_SMART_TRAINER_SAFETY },
    tvLandscapeMode: false,
  };

  return (
    <div className="space-y-4">
      {/* Compact section header & capability bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <div className="font-mono text-[0.6875rem] uppercase tracking-wider text-primary">
            Virtual Fitness Operating System · 18-Bone 3D Rig
          </div>
          <p className="text-xs text-muted-foreground">
            20 animated avatars (preserving all 6 companions), {EXERCISE_ANIMATION_LIBRARY.length} linked exercise
            demonstrations, 12 virtual environments, virtual races, local multiplayer, and Digital Fitness Twin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[0.6875rem] text-muted-foreground">
          <span className="whitespace-nowrap rounded-sm border border-border/80 bg-card px-2 py-0.5">
            Avatar: {getVirtualAvatarById(vf.selectedTrainerAvatarId).shortLabel}
          </span>
          <span className="whitespace-nowrap rounded-sm border border-border/80 bg-card px-2 py-0.5">
            Quality: {GRAPHICS_QUALITY_PROFILES[vf.graphicsProfile].label}
          </span>
        </div>
      </div>

      {/* Horizontal scrollable sub-tab bar */}
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Virtual Studio sections">
        {SECTION_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={section === t.id}
            onClick={() => setSection(t.id)}
            className={cn(
              "min-h-[38px] shrink-0 rounded-sm border px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-wider transition-colors",
              section === t.id
                ? "border-primary bg-primary/15 text-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {section === "trainer" ? <TrainerAndLibrarySection /> : null}
      {section === "customizer" ? <CustomizerAndGraphicsSection /> : null}
      {section === "classes" ? <GroupClassesAndEnvironmentsSection /> : null}
      {section === "worlds" ? <VirtualRunningCyclingRaceSection /> : null}
      {section === "multiplayer" ? <MultiplayerLobbySection /> : null}
      {section === "camera_ar" ? <CameraRetargetingAndArSection /> : null}
      {section === "twin" ? <DigitalTwinPanel /> : null}
      {section === "quests" ? <QuestsAndCrossDeviceSection /> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Virtual Personal Trainer, 122-Exercise 3D Viewer & 20-Avatar Library
// ---------------------------------------------------------------------------

function TrainerAndLibrarySection() {
  const state = useForge();
  const updateVirtualFitness = useForge((s) => s.updateVirtualFitness);
  const logWorkout = useForge((s) => s.logWorkout);
  const recordEvent = useForge((s) => s.recordMediaApplicationEvent);

  const vf = state.virtualFitness!;
  const [selectedExerciseId, setSelectedExerciseId] = useState("squat");
  const [avatarFilter, setAvatarFilter] = useState<"all" | "companions" | "coaches" | "partners">("all");
  const [tempo, setTempo] = useState<TempoSpec>(DEFAULT_TEMPO_SPEC);
  const [trainerState, setTrainerState] = useState(() =>
    createInitialTrainerSnapshot("squat", vf.instructionMode),
  );
  const [userRepsInput, setUserRepsInput] = useState(10);

  const activeEx = exerciseKnowledgeById.get(selectedExerciseId) ?? EXERCISE_KNOWLEDGE_CATALOG[0];
  const activeAnim = getExerciseAnimation(activeEx.id);
  const activeAvatar = getVirtualAvatarById(vf.selectedTrainerAvatarId);

  const filteredAvatars = useMemo(() => {
    if (avatarFilter === "companions") return VIRTUAL_AVATAR_LIBRARY.slice(0, 6);
    if (avatarFilter === "coaches") {
      return VIRTUAL_AVATAR_LIBRARY.filter(
        (a) =>
          a.category !== "athletic_partner" &&
          a.category !== "beginner_partner" &&
          a.category !== "race_competitor",
      );
    }
    if (avatarFilter === "partners") {
      return VIRTUAL_AVATAR_LIBRARY.filter(
        (a) =>
          a.category === "athletic_partner" ||
          a.category === "beginner_partner" ||
          a.category === "race_competitor",
      );
    }
    return VIRTUAL_AVATAR_LIBRARY;
  }, [avatarFilter]);

  const speakCue = (text: string) => {
    if (!vf.ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const voiceSpec = CHARACTER_VOICES.find((v) => v.id === vf.selectedVoiceId) ?? CHARACTER_VOICES[0];
    if (voiceSpec.engine === "silent_captions") return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = voiceSpec.language;
      u.pitch = voiceSpec.pitch;
      u.rate = voiceSpec.rate;
      window.speechSynthesis.speak(u);
    } catch {
      // Ignore TTS sandbox restrictions
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        {/* Interactive 3D Trainer Stage */}
        <div className="space-y-3">
          <Virtual3DViewport
            avatarId={vf.selectedTrainerAvatarId}
            visualStyle={vf.selectedVisualStyle}
            exerciseId={activeEx.id}
            environmentId={vf.selectedEnvironmentId}
            timeOfDay={vf.timeOfDay}
            graphicsProfile={vf.graphicsProfile}
            tempo={tempo}
            paused={trainerState.sessionPaused}
            reducedMotion={state.settings.reducedMotion}
            mirrored={vf.mirrorView}
            showMuscleHighlights={vf.showMuscleHighlights}
            onAvatarCycleComplete={() =>
              setTrainerState((prev) => reduceVirtualTrainerBehavior(prev, { type: "avatar_loop_tick" }))
            }
          />

          {/* Trainer Subtitles & Behavior State Readout */}
          {vf.captionsEnabled ? (
            <div className="rounded-md border border-border bg-card px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.6875rem] uppercase tracking-wider">
                <span className="text-primary">
                  Trainer State: {trainerState.behaviorState.replace(/_/g, " ")}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  Demo Loops: {trainerState.avatarAnimationLoopsCompleted} · Authoritative User Reps:{" "}
                  <strong className="text-foreground">{trainerState.authoritativeUserRepsLogged}</strong>
                </span>
              </div>
              <p className="mt-1.5 text-sm text-foreground">{trainerState.activeSubtitle}</p>
              <p className="mt-1 font-mono text-[0.625rem] text-muted-foreground">
                Safety Guarantee: Avatar demonstration loops are visual guidance only and NEVER count toward your logged
                workout reps.
              </p>
            </div>
          ) : null}
        </div>

        {/* Authoritative Workout & Trainer Controls */}
        <Panel
          title="Virtual Personal Trainer Controls"
          subtitle={`${activeAvatar.name} · ${activeEx.name}`}
          right={
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const next = !vf.ttsEnabled;
                updateVirtualFitness({ ttsEnabled: next });
                toast.success(next ? "Synthetic TTS cues enabled." : "Audio muted (captions active).");
              }}
            >
              <Volume2 className="mr-1.5 size-3.5" />
              {vf.ttsEnabled ? "TTS On" : "Captions Only"}
            </Button>
          }
        >
          <div className="space-y-3">
            <Field label={`Exercise Demonstration (${EXERCISE_ANIMATION_LIBRARY.length} catalog moves linked)`}>
              <Select
                value={selectedExerciseId}
                onChange={(v) => {
                  setSelectedExerciseId(v);
                  const rec = exerciseKnowledgeById.get(v);
                  setTrainerState((prev) =>
                    reduceVirtualTrainerBehavior(prev, {
                      type: "explain_exercise",
                      exerciseId: v,
                      exerciseName: rec?.name ?? v,
                      cue: rec?.setup ?? "Maintain steady form.",
                    }),
                  );
                  recordEvent("ExerciseAnimationLoaded", "exerciseAnimation", v);
                }}
                options={EXERCISE_KNOWLEDGE_CATALOG.map((e) => ({
                  value: e.id,
                  label: `${e.name} (${e.muscles[0]})`,
                }))}
              />
            </Field>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <Field label="Instruction Mode">
                <Select
                  value={vf.instructionMode}
                  onChange={(v) => {
                    const mode = v as TrainerInstructionMode;
                    updateVirtualFitness({ instructionMode: mode });
                    setTrainerState((prev) => ({ ...prev, instructionMode: mode }));
                  }}
                  options={Object.entries(TRAINER_INSTRUCTION_MODE_LABELS).map(([k, label]) => ({
                    value: k,
                    label,
                  }))}
                />
              </Field>
              <Field label="Coaching Personality">
                <Select
                  value={vf.selectedPersonalityId}
                  onChange={(v) => updateVirtualFitness({ selectedPersonalityId: v as CoachingPersonalityId })}
                  options={COACHING_PERSONALITIES.map((p) => ({ value: p.id, label: p.label }))}
                />
              </Field>
            </div>

            {/* Tempo Control */}
            <div className="rounded-sm border border-border bg-background/60 p-2.5">
              <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                Custom Tempo (Eccentric / Pause / Concentric / Top)
              </div>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {(
                  [
                    ["eccentricSec", "Ecc (s)"],
                    ["pauseBottomSec", "Hold (s)"],
                    ["concentricSec", "Con (s)"],
                    ["pauseTopSec", "Top (s)"],
                  ] as const
                ).map(([k, lbl]) => (
                  <label key={k} className="text-[0.6875rem] text-muted-foreground">
                    <span>{lbl}</span>
                    <input
                      type="number"
                      min={0}
                      max={6}
                      step={0.5}
                      value={tempo[k]}
                      onChange={(e) => setTempo((t) => ({ ...t, [k]: Math.max(0, Number(e.target.value)) }))}
                      className="mt-0.5 h-8 w-full rounded-sm border border-border bg-card px-2 font-mono text-xs tabular-nums text-foreground"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Trainer Session Actions */}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const next = reduceVirtualTrainerBehavior(
                    reduceVirtualTrainerBehavior(trainerState, {
                      type: "start_session",
                      exerciseId: activeEx.id,
                      exerciseName: activeEx.name,
                      personalityId: vf.selectedPersonalityId,
                    }),
                    { type: "begin_exercise", exerciseId: activeEx.id, exerciseName: activeEx.name },
                  );
                  setTrainerState(next);
                  speakCue(next.activeSubtitle);
                  recordEvent("VirtualTrainerSessionStarted", "virtualTrainer", vf.selectedTrainerAvatarId, {
                    exerciseId: activeEx.id,
                  });
                }}
              >
                <Play className="mr-1.5 size-3.5" />
                Start Guided Session
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setTrainerState((prev) =>
                    reduceVirtualTrainerBehavior(prev, { type: prev.sessionPaused ? "resume" : "pause" }),
                  )
                }
              >
                {trainerState.sessionPaused ? <Play className="mr-1 size-3.5" /> : <Pause className="mr-1 size-3.5" />}
                {trainerState.sessionPaused ? "Resume" : "Pause"}
              </Button>
            </div>

            {/* Authoritative User Set Logging */}
            <div className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
              <label className="w-24 text-xs text-muted-foreground">
                <span>Your Reps</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={userRepsInput}
                  onChange={(e) => setUserRepsInput(Math.max(1, Number(e.target.value)))}
                  className="mt-1 h-9 w-full rounded-sm border border-border bg-background px-2 font-mono text-sm tabular-nums text-foreground"
                />
              </label>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  const next = reduceVirtualTrainerBehavior(trainerState, {
                    type: "user_logged_set",
                    completedReps: userRepsInput,
                    totalSets: 3,
                    restSec: 45,
                  });
                  setTrainerState(next);
                  speakCue(next.activeSubtitle);
                  toast.success(`Logged ${userRepsInput} user reps (Set ${trainerState.currentSetIndex}/3).`);
                }}
              >
                <Check className="mr-1.5 size-3.5" />
                Log Completed Set
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (trainerState.authoritativeUserRepsLogged <= 0) {
                    toast.error("Log at least one real user set before saving the session.");
                    return;
                  }
                  const done = reduceVirtualTrainerBehavior(trainerState, { type: "complete_workout" });
                  setTrainerState(done);
                  logWorkout({
                    title: `Virtual Trainer · ${activeEx.name}`,
                    date: new Date().toISOString(),
                    minutes: 15,
                    blocksDone: 1,
                    blocksTotal: 1,
                    notes: `Guided by ${activeAvatar.name} (${vf.selectedPersonalityId}).`,
                    setLogs: [
                      {
                        exerciseId: activeEx.id,
                        sets: [{ reps: trainerState.authoritativeUserRepsLogged, weightKg: 0, done: true }],
                      },
                    ],
                  });
                  recordEvent("VirtualTrainerSessionCompleted", "virtualTrainer", vf.selectedTrainerAvatarId);
                  toast.success("Saved authoritative Virtual Trainer workout to your history.");
                }}
              >
                Save Session
              </Button>
            </div>

            {/* Active Movement Phases */}
            <div className="border-t border-border pt-2.5 text-xs">
              <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                Movement Phases ({activeAnim.phases.length}) · Equipment: {activeAnim.requiredEquipment}
              </div>
              <div className="mt-1.5 space-y-1 text-muted-foreground">
                {activeAnim.phases.map((ph) => (
                  <div key={ph.key}>
                    <span className="font-medium text-foreground">{ph.label}:</span> {ph.coachingCue}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* 20-Character Animated Avatar Library */}
      <Panel
        title="20-Character Animated Avatar Library"
        subtitle="Preserves all 6 Prompt 01 Workout Companions (01–06) alongside 14 diverse coaches, partners, anatomical, and accessible skeletal figures — all genuinely animated via the 18-bone skeleton."
        right={
          <div className="flex flex-wrap gap-1">
            {(
              [
                ["all", "All (20)"],
                ["companions", "01–06 Companions"],
                ["coaches", "Coaches"],
                ["partners", "AI Partners & Racers"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setAvatarFilter(id)}
                className={cn(
                  "min-h-[34px] rounded-sm border px-2.5 py-1 font-mono text-[0.625rem] uppercase",
                  avatarFilter === id
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        }
      >
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredAvatars.map((av) => {
            const selected = vf.selectedTrainerAvatarId === av.id;
            return (
              <button
                key={av.id}
                type="button"
                onClick={() => {
                  updateVirtualFitness({
                    selectedTrainerAvatarId: av.id,
                    selectedVisualStyle: av.defaultVisualStyle,
                    selectedPersonalityId: av.defaultPersonalityId,
                    selectedVoiceId: av.defaultVoiceId,
                  });
                  toast.success(`Selected ${av.name}.`);
                }}
                aria-pressed={selected}
                className={cn(
                  "flex flex-col justify-between rounded-md border p-3 text-left transition-colors",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-background/60 hover:border-primary/40",
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                      {av.shortLabel}
                    </span>
                    <span className="flex items-center gap-1">
                      <span
                        className="inline-block size-3 rounded-full border border-white/20"
                        style={{ backgroundColor: av.appearance.topColor }}
                      />
                      <span
                        className="inline-block size-3 rounded-full border border-white/20"
                        style={{ backgroundColor: av.appearance.topAccent }}
                      />
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-foreground">{av.name}</div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{av.description}</p>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 border-t border-border/60 pt-2 font-mono text-[0.625rem] text-muted-foreground">
                  <span>{AVATAR_VISUAL_STYLE_LABELS[av.defaultVisualStyle]}</span>
                  <span>{av.bundledOffline ? "Offline Ready" : `${av.assetSizeKb} KB`}</span>
                </div>
              </button>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Personal Avatar Customizer, Graphics Quality, Offline Assets & Licensing
// ---------------------------------------------------------------------------

function CustomizerAndGraphicsSection() {
  const state = useForge();
  const updateVirtualFitness = useForge((s) => s.updateVirtualFitness);
  const updatePersonalAvatar = useForge((s) => s.updatePersonalAvatar);
  const toggleVirtualAssetDownload = useForge((s) => s.toggleVirtualAssetDownload);

  const vf = state.virtualFitness!;
  const personal = state.personalAvatar ?? createDefaultPersonalAvatar(vf.selectedTrainerAvatarId);
  const downloads = state.virtualAssetDownloads ?? [];

  const [capability, setCapability] = useState<DeviceRenderingCapability | null>(null);
  const [simBatteryPct, setSimBatteryPct] = useState(82);
  const [simThermal, setSimThermal] = useState<"nominal" | "moderate" | "severe">("nominal");

  useEffect(() => {
    setCapability(detectDeviceRenderingCapabilities());
  }, []);

  const thermalAdapt = useMemo(
    () =>
      adaptGraphicsForThermalAndBattery({
        requested: vf.graphicsProfile,
        batteryPct: simBatteryPct,
        thermalLevel: simThermal,
        cameraAndCvActive: false,
      }),
    [simBatteryPct, simThermal, vf.graphicsProfile],
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Panel
          title="Personal Athlete Avatar Customizer"
          subtitle="Manual visual customization (not a clinical body model). Changes sync locally offline."
        >
          <Virtual3DViewport
            avatarId={personal.baseAvatarId}
            customAppearance={personal.appearance}
            visualStyle={personal.visualStyle}
            exerciseId="squat"
            environmentId={vf.selectedEnvironmentId}
            graphicsProfile={thermalAdapt.effective}
            reducedMotion={state.settings.reducedMotion}
            compact
          />

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Display Name">
              <input
                type="text"
                value={personal.displayName}
                onChange={(e) => updatePersonalAvatar({ displayName: e.target.value })}
                className="h-9 w-full rounded-sm border border-border bg-background px-2.5 text-sm text-foreground"
              />
            </Field>
            <Field label="Rendering Style (8 Styles)">
              <Select
                value={personal.visualStyle}
                onChange={(v) => {
                  const style = v as AvatarVisualStyle;
                  updatePersonalAvatar({ visualStyle: style });
                  updateVirtualFitness({ selectedVisualStyle: style });
                }}
                options={Object.entries(AVATAR_VISUAL_STYLE_LABELS).map(([k, l]) => ({ value: k, label: l }))}
              />
            </Field>
            <Field label="Hairstyle / Headwear">
              <Select
                value={personal.appearance.hairStyle}
                onChange={(v) => updatePersonalAvatar({ appearance: { ...personal.appearance, hairStyle: v as AvatarHairStyle } })}
                options={[
                  { value: "short_fade", label: "Short Fade" },
                  { value: "long_braid", label: "Long Braid" },
                  { value: "spiky_anime", label: "Spiky Athletic" },
                  { value: "curly_bun", label: "Curly Bun" },
                  { value: "sports_hijab", label: "Sports Hijab" },
                  { value: "short_beard", label: "Short Crop + Beard" },
                  { value: "high_ponytail", label: "High Ponytail" },
                  { value: "locs", label: "Locs" },
                  { value: "wavy_bob", label: "Wavy Bob" },
                  { value: "silver_crop", label: "Silver Crop" },
                  { value: "buzz_cut", label: "Buzz Cut" },
                ]}
              />
            </Field>
            <Field label="Athletic Build">
              <Select
                value={personal.appearance.bodyBuild}
                onChange={(v) => updatePersonalAvatar({ appearance: { ...personal.appearance, bodyBuild: v as AvatarBodyBuild } })}
                options={[
                  { value: "balanced", label: "Balanced" },
                  { value: "athletic", label: "Athletic" },
                  { value: "lean", label: "Lean" },
                  { value: "broad", label: "Broad" },
                ]}
              />
            </Field>
            <Field label="Top Style">
              <Select
                value={personal.appearance.topStyle}
                onChange={(v) => updatePersonalAvatar({ appearance: { ...personal.appearance, topStyle: v as AvatarTopStyle } })}
                options={[
                  { value: "tee", label: "Performance Tee" },
                  { value: "tank", label: "Training Tank" },
                  { value: "long_sleeve", label: "Long Sleeve" },
                  { value: "track_jacket", label: "Track Jacket" },
                  { value: "cycling_jersey", label: "Cycling Jersey" },
                ]}
              />
            </Field>
            <Field label="Bottoms & Accessory">
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={personal.appearance.bottomStyle}
                  onChange={(v) =>
                    updatePersonalAvatar({ appearance: { ...personal.appearance, bottomStyle: v as AvatarBottomStyle } })
                  }
                  options={[
                    { value: "joggers", label: "Joggers" },
                    { value: "shorts", label: "Shorts" },
                    { value: "leggings", label: "Leggings" },
                    { value: "cycling_bib", label: "Cycling Bib" },
                  ]}
                />
                <Select
                  value={personal.appearance.accessory}
                  onChange={(v) =>
                    updatePersonalAvatar({
                      appearance: { ...personal.appearance, accessory: v as AvatarAccessoryType },
                    })
                  }
                  options={[
                    { value: "none", label: "None" },
                    { value: "watch", label: "GPS Watch" },
                    { value: "hand_wraps", label: "Hand Wraps" },
                    { value: "headband", label: "Headband" },
                    { value: "visor", label: "Run Visor" },
                    { value: "cycling_helmet", label: "Bike Helmet" },
                  ]}
                />
              </div>
            </Field>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-2.5">
            {(
              [
                ["skinTone", "Skin"],
                ["topColor", "Top"],
                ["topAccent", "Accent"],
                ["bottomColor", "Bottoms"],
              ] as const
            ).map(([k, lbl]) => (
              <label key={k} className="flex flex-col gap-1 text-xs text-muted-foreground">
                <span>{lbl}</span>
                <input
                  type="color"
                  value={personal.appearance[k]}
                  onChange={(e) => updatePersonalAvatar({ appearance: { ...personal.appearance, [k]: e.target.value } })}
                  className="h-9 w-full cursor-pointer rounded-sm border border-border bg-background p-0.5"
                />
              </label>
            ))}
          </div>
        </Panel>

        {/* Graphics Quality & Device Capability Diagnostics */}
        <div className="space-y-4">
          <Panel
            title="Adaptive Graphics & Device Capabilities"
            subtitle="6 quality profiles with automatic thermal/battery downgrade protection"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(GRAPHICS_QUALITY_PROFILES) as GraphicsQualityProfileId[]).map((pid) => {
                const cfg = GRAPHICS_QUALITY_PROFILES[pid];
                const active = vf.graphicsProfile === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => updateVirtualFitness({ graphicsProfile: pid })}
                    className={cn(
                      "rounded-sm border p-2.5 text-left transition-colors",
                      active ? "border-primary bg-primary/10" : "border-border bg-background/60 hover:border-primary/40",
                    )}
                  >
                    <div className="flex items-center justify-between font-mono text-[0.6875rem] text-foreground">
                      <span>{cfg.label}</span>
                      <span className="text-primary">{cfg.targetFps} fps</span>
                    </div>
                    <p className="mt-1 text-[0.6875rem] text-muted-foreground">{cfg.description}</p>
                  </button>
                );
              })}
            </div>

            {/* Thermal / Battery Adaptation Preview */}
            <div className="mt-3 rounded-sm border border-border bg-background/60 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-mono text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                <Cpu className="size-3.5 text-primary" />
                Runtime Capability &amp; Thermal Protection
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-2 font-mono text-[0.6875rem] text-muted-foreground">
                <span>CPU Threads: {capability?.hardwareConcurrency ?? "—"}</span>
                <span>Recommended: {capability?.recommendedProfile ?? "medium"}</span>
                <span>WebGL2: {capability?.hasWebGl2 ? "Present" : "Fallback Canvas2D"}</span>
                <span>Effective Now: {thermalAdapt.effective}</span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <label className="text-[0.6875rem] text-muted-foreground">
                  Test Battery % ({simBatteryPct}%)
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={simBatteryPct}
                    onChange={(e) => setSimBatteryPct(Number(e.target.value))}
                    className="mt-1 w-full accent-primary"
                  />
                </label>
                <Field label="Thermal State Test">
                  <Select
                    value={simThermal}
                    onChange={(v) => setSimThermal(v as "nominal" | "moderate" | "severe")}
                    options={[
                      { value: "nominal", label: "Nominal" },
                      { value: "moderate", label: "Moderate Load" },
                      { value: "severe", label: "Severe Thermal" },
                    ]}
                  />
                </Field>
              </div>
              {thermalAdapt.warning ? (
                <p className="mt-2 text-xs text-warn">{thermalAdapt.warning}</p>
              ) : null}
              <p className="mt-1.5 font-mono text-[0.625rem] text-muted-foreground">
                {capability?.nativeAndroidNote ?? "Native Android Filament .glb & ARCore require physical hardware."}
              </p>
            </div>
          </Panel>

          {/* Offline Asset Manager */}
          <Panel
            title="Offline Virtual Asset Packages"
            subtitle="Bundled assets run 100% offline; optional packs verify integrity hashes before storage."
          >
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {VIRTUAL_AVATAR_LIBRARY.filter((a) => !a.bundledOffline).map((a) => {
                const rec = downloads.find((d) => d.assetId === a.id);
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background/50 px-2.5 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-foreground">{a.name}</div>
                      <div className="font-mono text-[0.625rem] text-muted-foreground">
                        Avatar · {a.assetSizeKb} KB {rec ? `· ${rec.integrityHash}` : ""}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={rec ? "secondary" : "outline"}
                      onClick={() => {
                        toggleVirtualAssetDownload(a.id, "avatar");
                        toast.success(rec ? `Removed ${a.name} offline pack.` : `Saved ${a.name} offline.`);
                      }}
                    >
                      <Download className="mr-1 size-3" />
                      {rec ? "Saved" : "Save"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      </div>

      {/* Asset Licensing & Attribution Inventory */}
      <Panel title="Asset Licensing & Attribution Registry" subtitle="Verified first-party and authorized asset inventory">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ASSET_LICENSE_INVENTORY.map((item) => (
            <div key={item.assetGroup} className="rounded-sm border border-border bg-background/50 p-3 text-xs">
              <div className="font-medium text-foreground">{item.assetGroup}</div>
              <div className="mt-1 font-mono text-[0.625rem] text-primary">{item.license}</div>
              <p className="mt-1 text-muted-foreground">{item.redistributionNotes}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. 12 Virtual Fitness Classes & 12 Virtual Environments
// ---------------------------------------------------------------------------

function GroupClassesAndEnvironmentsSection() {
  const state = useForge();
  const updateVirtualFitness = useForge((s) => s.updateVirtualFitness);
  const completeVirtualClassSession = useForge((s) => s.completeVirtualClassSession);
  const recordEvent = useForge((s) => s.recordMediaApplicationEvent);

  const vf = state.virtualFitness!;
  const [selectedClassId, setSelectedClassId] = useState(VIRTUAL_FITNESS_CLASSES[0].id);
  const [partnerCount, setPartnerCount] = useState(2);
  const [classActive, setClassActive] = useState(false);
  const [exerciseIdx, setExerciseIdx] = useState(0);

  const activeClass =
    VIRTUAL_FITNESS_CLASSES.find((c) => c.id === selectedClassId) ?? VIRTUAL_FITNESS_CLASSES[0];
  const currentExerciseId = activeClass.exerciseIds[exerciseIdx % activeClass.exerciseIds.length] ?? "squat";

  const groupSlots = useMemo(() => {
    const partnerPool = [
      ...activeClass.defaultPartnerAvatarIds,
      "vav-17-partner-a",
      "vav-18-partner-b",
      "vav-11-beginner",
      "vav-15-sprinter",
      "vav-16-climber",
    ];
    const uniquePartners = Array.from(new Set(partnerPool)).slice(0, partnerCount);
    return buildGroupFormation(activeClass.instructorAvatarId, uniquePartners, true);
  }, [activeClass, partnerCount]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-3">
          <Virtual3DViewport
            avatarId={activeClass.instructorAvatarId}
            visualStyle={vf.selectedVisualStyle}
            exerciseId={currentExerciseId}
            environmentId={vf.selectedEnvironmentId}
            timeOfDay={vf.timeOfDay}
            graphicsProfile={vf.graphicsProfile}
            reducedMotion={state.settings.reducedMotion}
            groupSlots={groupSlots}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-4 py-3 text-xs">
            <div>
              <span className="font-semibold text-foreground">{activeClass.title}</span>
              <span className="mx-1.5 text-muted-foreground">·</span>
              <span className="font-mono text-primary">
                1 Virtual Instructor + {partnerCount} AI Training Partner{partnerCount === 1 ? "" : "s"} (Artificial)
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setExerciseIdx((i) => (i + 1) % activeClass.exerciseIds.length)}
              >
                Next Move ({exerciseIdx + 1}/{activeClass.exerciseIds.length})
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (!classActive) {
                    setClassActive(true);
                    recordEvent("VirtualGroupWorkoutStarted", "virtualClass", activeClass.id);
                    toast.success(`Started "${activeClass.title}".`);
                  } else {
                    setClassActive(false);
                    completeVirtualClassSession(activeClass.id, activeClass.title, activeClass.durationMin);
                    toast.success(`Completed "${activeClass.title}" (+25 XP).`);
                  }
                }}
              >
                {classActive ? <CheckCircle2 className="mr-1.5 size-3.5" /> : <Play className="mr-1.5 size-3.5" />}
                {classActive ? "Complete Class (+25 XP)" : "Start Group Class"}
              </Button>
            </div>
          </div>
        </div>

        <Panel
          title="Group Class & Lighting Controls"
          subtitle="AI partners are always clearly labeled artificial — never presented as real humans."
        >
          <div className="space-y-3">
            <Field label={`AI Training Partners (${partnerCount})`}>
              <input
                type="range"
                min={0}
                max={5}
                value={partnerCount}
                onChange={(e) => setPartnerCount(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </Field>

            <Field label="Environment Lighting / Time of Day">
              <div className="grid grid-cols-4 gap-1.5">
                {(["morning", "day", "sunset", "night"] as const).map((tod) => (
                  <button
                    key={tod}
                    type="button"
                    onClick={() => updateVirtualFitness({ timeOfDay: tod })}
                    className={cn(
                      "min-h-[36px] rounded-sm border font-mono text-[0.625rem] uppercase",
                      vf.timeOfDay === tod
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tod}
                  </button>
                ))}
              </div>
            </Field>

            <div className="border-t border-border pt-3">
              <div className="font-mono text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                12 Virtual Fitness Classes
              </div>
              <div className="mt-2 max-h-[240px] space-y-1.5 overflow-y-auto pr-1">
                {VIRTUAL_FITNESS_CLASSES.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setExerciseIdx(0);
                      updateVirtualFitness({ selectedEnvironmentId: cls.environmentId });
                    }}
                    className={cn(
                      "block w-full rounded-sm border p-2.5 text-left transition-colors",
                      selectedClassId === cls.id
                        ? "border-primary bg-primary/10"
                        : "border-border bg-background/50 hover:border-primary/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-foreground">
                      <span>{cls.title}</span>
                      <span className="font-mono text-[0.625rem] text-muted-foreground">
                        {cls.durationMin}m · {cls.level}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">{cls.description}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* 12 Virtual Environments Picker */}
      <Panel
        title="12 Virtual Environments"
        subtitle="Switch environments instantly for solo training, group classes, running, or cycling."
      >
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {VIRTUAL_ENVIRONMENTS.map((env) => {
            const active = vf.selectedEnvironmentId === env.id;
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => updateVirtualFitness({ selectedEnvironmentId: env.id })}
                className={cn(
                  "rounded-md border p-3 text-left transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border bg-background/50 hover:border-primary/40",
                )}
              >
                <div
                  className="mb-2 h-8 w-full rounded-sm border border-white/10"
                  style={{
                    background: `linear-gradient(180deg, ${env.skyTop} 0%, ${env.skyHorizon} 55%, ${env.floorPrimary} 100%)`,
                  }}
                />
                <div className="flex items-center justify-between gap-1 text-xs font-semibold text-foreground">
                  <span>{env.name}</span>
                  <span className="font-mono text-[0.5625rem] uppercase text-primary">{env.category}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[0.6875rem] text-muted-foreground">{env.description}</p>
              </button>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Virtual Running OS, Virtual Cycling OS & Virtual Races
// ---------------------------------------------------------------------------

function VirtualRunningCyclingRaceSection() {
  const state = useForge();
  const updateVirtualFitness = useForge((s) => s.updateVirtualFitness);
  const logRun = useForge((s) => s.logRun);
  const recordEvent = useForge((s) => s.recordMediaApplicationEvent);

  const vf = state.virtualFitness!;
  const [sportMode, setSportMode] = useState<"running" | "cycling">("running");
  const [runSource, setRunSource] = useState<RunMeasurementSource>("manual_simulation");
  const [bikeSource, setBikeSource] = useState<CyclingMeasurementSource>("cadence_only");
  const [simSpeedKmh, setSimSpeedKmh] = useState(10.5);
  const [simWatts, setSimWatts] = useState(195);
  const [simCadence, setSimCadence] = useState(86);
  const [gradePct, setGradePct] = useState(2.5);
  const [aiTier, setAiTier] = useState<AiCompetitorTier>("intermediate");

  const [race, setRace] = useState<VirtualRaceState>(() =>
    createVirtualRace({
      id: "vrace-starter",
      title: "Virtual 1K Track Challenge",
      sport: "running",
      environmentId: "env-athletics-track",
      targetDistanceM: 1000,
      userAvatarId: vf.selectedTrainerAvatarId,
      userDisplayName: state.profile.name,
      aiTier: "intermediate",
      fairnessCategory: "manual_simulation_unranked",
      includePersonalGhostSpeedKmh: 9.8,
    }),
  );

  // Compute live single-second telemetry preview
  const runPreview = useMemo(
    () =>
      computeVirtualRunStep({
        source: runSource,
        measuredSpeedKmh: runSource === "manual_simulation" ? null : simSpeedKmh,
        cadenceSpm: 168,
        manualPreviewSpeedKmh: simSpeedKmh,
        gradePct,
        dtSec: 1,
      }),
    [gradePct, runSource, simSpeedKmh],
  );

  const bikePreview = useMemo(
    () =>
      computeVirtualCyclingStep({
        source: bikeSource,
        measuredPowerWatts: bikeSource === "ble_power_meter" || bikeSource === "ftms_smart_trainer" ? simWatts : null,
        measuredCadenceRpm: simCadence,
        measuredSpeedKmh: bikeSource === "ble_speed_cadence" ? 29.4 : null,
        manualPreviewWatts: simWatts,
        riderWeightKg: state.profile.weightKg || 78,
        gradePct,
        dtSec: 1,
      }),
    [bikeSource, gradePct, simCadence, simWatts, state.profile.weightKg],
  );

  // Live Race ticker
  useEffect(() => {
    if (race.status !== "running") return;
    const timer = window.setInterval(() => {
      const userDeltaM = sportMode === "running" ? runPreview.distanceDeltaM : bikePreview.distanceDeltaM;
      setRace((prev) => stepVirtualRace(prev, userDeltaM, 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [bikePreview.distanceDeltaM, race.status, runPreview.distanceDeltaM, sportMode]);

  const ranked = useMemo(() => rankVirtualRaceCompetitors(race), [race]);
  const trainerSafety = vf.smartTrainerSafety ?? DEFAULT_SMART_TRAINER_SAFETY;
  const resistanceCheck = evaluateSmartTrainerResistanceCommand(trainerSafety, simWatts, gradePct);

  const activeSpeedKmh = sportMode === "running" ? runPreview.effectiveSpeedKmh : bikePreview.speedKmh;

  return (
    <div className="space-y-4">
      {/* Sport Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={sportMode === "running" ? "default" : "outline"}
            onClick={() => {
              setSportMode("running");
              updateVirtualFitness({ selectedEnvironmentId: "env-athletics-track" });
            }}
          >
            <Footprints className="mr-1.5 size-3.5" />
            Virtual Running OS
          </Button>
          <Button
            type="button"
            size="sm"
            variant={sportMode === "cycling" ? "default" : "outline"}
            onClick={() => {
              setSportMode("cycling");
              updateVirtualFitness({ selectedEnvironmentId: "env-alpine-climb" });
            }}
          >
            <Bike className="mr-1.5 size-3.5" />
            Virtual Cycling OS
          </Button>
        </div>

        <span className="font-mono text-[0.6875rem] text-muted-foreground">
          {sportMode === "running"
            ? runPreview.eligibleForVerifiedPr
              ? "Verified Physical Telemetry"
              : "Unranked Simulation / Estimate"
            : bikePreview.eligibleForVerifiedRanking
              ? "Verified Power Sensor"
              : "Unranked / Power Withheld"}
        </span>
      </div>

      {/* Live Viewport + Telemetry Controls */}
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Virtual3DViewport
          avatarId={sportMode === "cycling" ? "vav-08-cycling" : vf.selectedTrainerAvatarId}
          visualStyle={vf.selectedVisualStyle}
          exerciseId={sportMode === "cycling" ? "squat" : "high-knees"}
          environmentId={sportMode === "cycling" ? "env-alpine-climb" : "env-athletics-track"}
          timeOfDay={vf.timeOfDay}
          graphicsProfile={vf.graphicsProfile}
          reducedMotion={state.settings.reducedMotion}
          cyclingMode={sportMode === "cycling"}
          scrollSpeedKmh={race.status === "running" ? activeSpeedKmh : activeSpeedKmh * 0.4}
        />

        <Panel
          title={sportMode === "running" ? "Virtual Running Telemetry & Honesty Gate" : "Virtual Cycling Physics & Trainer Safety"}
          subtitle={sportMode === "running" ? runPreview.honestyDisclosure : bikePreview.honestyNote}
        >
          <div className="space-y-3">
            {sportMode === "running" ? (
              <>
                <Field label="Measurement Source Priority">
                  <Select
                    value={runSource}
                    onChange={(v) => setRunSource(v as RunMeasurementSource)}
                    options={[
                      { value: "manual_simulation", label: "Manual Simulation Preview (Unranked)" },
                      { value: "device_gps", label: "Live Device GPS (Measured)" },
                      { value: "ftms_treadmill", label: "FTMS Smart Treadmill (Measured)" },
                      { value: "ble_footpod", label: "BLE Footpod (Measured)" },
                      { value: "step_cadence_estimate", label: "Step Cadence Estimate" },
                    ]}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2.5">
                  <Kpi label="Speed" value={`${runPreview.effectiveSpeedKmh} km/h`} />
                  <Kpi
                    label="Pace"
                    value={
                      runPreview.paceSecPerKm
                        ? `${Math.floor(runPreview.paceSecPerKm / 60)}:${String(runPreview.paceSecPerKm % 60).padStart(2, "0")}/km`
                        : "—"
                    }
                  />
                </div>
                <label className="block text-xs text-muted-foreground">
                  Preview / Treadmill Speed: <strong className="font-mono text-foreground">{simSpeedKmh} km/h</strong>
                  <input
                    type="range"
                    min={4}
                    max={20}
                    step={0.5}
                    value={simSpeedKmh}
                    onChange={(e) => setSimSpeedKmh(Number(e.target.value))}
                    className="mt-1 w-full accent-primary"
                  />
                </label>
              </>
            ) : (
              <>
                <Field label="Cycling Sensor Source">
                  <Select
                    value={bikeSource}
                    onChange={(v) => setBikeSource(v as CyclingMeasurementSource)}
                    options={[
                      { value: "cadence_only", label: "Cadence Sensor Only (Power Intentionally Withheld)" },
                      { value: "manual_simulation", label: "Manual Simulation Preview (Unranked)" },
                      { value: "ftms_smart_trainer", label: "FTMS Smart Trainer (Measured Power)" },
                      { value: "ble_power_meter", label: "BLE Power Meter (Measured Power)" },
                    ]}
                  />
                </Field>
                <div className="grid grid-cols-3 gap-2">
                  <Kpi
                    label="Power"
                    value={bikePreview.powerWatts !== null ? `${bikePreview.powerWatts} W` : "N/A"}
                    hint={bikePreview.wattsPerKg !== null ? `${bikePreview.wattsPerKg} W/kg` : "No power meter"}
                  />
                  <Kpi label="Speed" value={`${bikePreview.speedKmh} km/h`} hint={`${gradePct}% grade`} />
                  <Kpi label="Cadence" value={`${bikePreview.cadenceRpm ?? 0} rpm`} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-muted-foreground">
                    Cadence: {simCadence} rpm
                    <input
                      type="range"
                      min={40}
                      max={115}
                      value={simCadence}
                      onChange={(e) => setSimCadence(Number(e.target.value))}
                      className="mt-1 w-full accent-primary"
                    />
                  </label>
                  <label className="text-xs text-muted-foreground">
                    Climb Grade: {gradePct}%
                    <input
                      type="range"
                      min={-4}
                      max={12}
                      step={0.5}
                      value={gradePct}
                      onChange={(e) => setGradePct(Number(e.target.value))}
                      className="mt-1 w-full accent-primary"
                    />
                  </label>
                </div>
                {bikeSource !== "cadence_only" ? (
                  <label className="block text-xs text-muted-foreground">
                    Watts Input: {simWatts} W
                    <input
                      type="range"
                      min={60}
                      max={400}
                      step={5}
                      value={simWatts}
                      onChange={(e) => setSimWatts(Number(e.target.value))}
                      className="mt-1 w-full accent-primary"
                    />
                  </label>
                ) : null}

                {/* Smart Trainer Read-Only Safety Guard */}
                <div className="rounded-sm border border-border bg-background/60 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                      Smart Trainer Safety (Read-Only Default)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateVirtualFitness({
                          smartTrainerSafety: {
                            ...trainerSafety,
                            emergencyStopEngaged: !trainerSafety.emergencyStopEngaged,
                          },
                        })
                      }
                      className={cn(
                        "rounded-sm border px-2 py-0.5 font-mono text-[0.625rem] uppercase",
                        trainerSafety.emergencyStopEngaged
                          ? "border-destructive bg-destructive/20 text-destructive"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {trainerSafety.emergencyStopEngaged ? "Release E-Stop" : "Emergency Stop"}
                    </button>
                  </div>
                  <label className="mt-2 flex cursor-pointer items-center gap-2 text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={trainerSafety.ergControlOptIn}
                      onChange={(e) =>
                        updateVirtualFitness({
                          smartTrainerSafety: { ...trainerSafety, ergControlOptIn: e.target.checked },
                        })
                      }
                      className="size-4 accent-primary"
                    />
                    <span>Explicit opt-in: Allow capped trainer resistance control (max {trainerSafety.maxResistanceWatts} W)</span>
                  </label>
                  <p className="mt-1 font-mono text-[0.625rem] text-muted-foreground">{resistanceCheck.reason}</p>
                </div>
              </>
            )}
          </div>
        </Panel>
      </div>

      {/* Live Virtual Race Engine */}
      <Panel
        title="Virtual Race Engine & AI Competitors"
        subtitle={`Fairness Category: ${race.fairnessCategory.replace(/_/g, " ")} · AI racers are explicitly labeled Artificial`}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={aiTier}
              onChange={(v) => setAiTier(v as AiCompetitorTier)}
              options={[
                { value: "beginner", label: "AI Tier: Beginner" },
                { value: "casual", label: "AI Tier: Casual" },
                { value: "intermediate", label: "AI Tier: Intermediate" },
                { value: "advanced", label: "AI Tier: Advanced" },
                { value: "elite", label: "AI Tier: Elite" },
              ]}
            />
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const nextFairness =
                  sportMode === "running"
                    ? runPreview.eligibleForVerifiedPr
                      ? "verified_measured_sensor"
                      : "manual_simulation_unranked"
                    : bikePreview.eligibleForVerifiedRanking
                      ? "verified_measured_sensor"
                      : "manual_simulation_unranked";
                const fresh = createVirtualRace({
                  id: uid("vrace"),
                  title: sportMode === "running" ? "Virtual 1K Track Race" : "Alpine 2K Climb Race",
                  sport: sportMode,
                  environmentId: sportMode === "running" ? "env-athletics-track" : "env-alpine-climb",
                  targetDistanceM: sportMode === "running" ? 1000 : 2000,
                  userAvatarId: vf.selectedTrainerAvatarId,
                  userDisplayName: state.profile.name,
                  aiTier,
                  fairnessCategory: nextFairness,
                  includePersonalGhostSpeedKmh: sportMode === "running" ? 9.8 : 27.5,
                });
                setRace({ ...fresh, status: "running" });
                recordEvent("VirtualRaceJoined", "virtualRace", fresh.id, { sport: sportMode, aiTier });
                toast.success(`Virtual race started (${nextFairness.replace(/_/g, " ")}).`);
              }}
            >
              <Flag className="mr-1.5 size-3.5" />
              {race.status === "running" ? "Restart Race" : "Start Virtual Race"}
            </Button>
            {race.status === "running" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const user = race.competitors.find((c) => c.kind === "user");
                  setRace((r) => ({ ...r, status: "completed" }));
                  if (user && user.distanceM >= 50) {
                    const isMeasured =
                      sportMode === "running" ? runPreview.isMeasuredPhysicalData : bikePreview.isMeasuredPhysicalData;
                    logRun({
                      date: new Date().toISOString(),
                      distanceKm: Math.round((user.distanceM / 1000) * 100) / 100,
                      durationMin: Math.max(1, Math.round(race.elapsedSec / 60)),
                      activityType: sportMode === "cycling" ? "cycle" : "run",
                      sportType: sportMode === "cycling" ? "indoor_cycling" : "treadmill_run",
                      provenance: isMeasured ? "device_gps" : "simulated_demo",
                      notes: isMeasured
                        ? `Virtual Race (${race.title}) — measured telemetry.`
                        : `Virtual Race (${race.title}) — simulated preview (excluded from verified PRs).`,
                    });
                    recordEvent("VirtualRaceCompleted", "virtualRace", race.id);
                    toast.success("Virtual race finished and logged with exact provenance.");
                  }
                }}
              >
                Finish &amp; Save
              </Button>
            ) : null}
          </div>
        }
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
            <span>
              {race.title} · Target: {(race.targetDistanceM / 1000).toFixed(1)} km
            </span>
            <span className="tabular-nums">
              Elapsed: {race.elapsedSec.toFixed(0)}s · Status: {race.status.toUpperCase()}
            </span>
          </div>
          {ranked.map((comp, idx) => {
            const pct = Math.min(100, Math.round((comp.distanceM / race.targetDistanceM) * 100));
            return (
              <div key={comp.id} className="space-y-1 rounded-sm border border-border bg-background/50 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-primary">#{idx + 1}</span>
                    <span className="font-medium text-foreground">{comp.displayName}</span>
                    <span className="font-mono text-[0.625rem] uppercase text-muted-foreground">
                      {comp.isArtificial ? "AI Competitor" : comp.kind === "ghost_pr" ? "Ghost PR" : "You"}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {comp.distanceM.toFixed(0)} m / {race.targetDistanceM} m ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-sm bg-secondary">
                  <div
                    className={cn(
                      "h-full transition-all",
                      comp.kind === "user"
                        ? "bg-primary"
                        : comp.kind === "ghost_pr"
                          ? "bg-sky-400"
                          : "bg-muted-foreground",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Multiplayer Fitness Infrastructure (Live Multi-Tab BroadcastChannel + Server Contract)
// ---------------------------------------------------------------------------

function MultiplayerLobbySection() {
  const state = useForge();
  const upsertMultiplayerRoom = useForge((s) => s.upsertMultiplayerRoom);
  const removeMultiplayerRoom = useForge((s) => s.removeMultiplayerRoom);
  const vf = state.virtualFitness!;

  const [tabClientId] = useState(() => uid("usr"));
  const [roomTitle, setRoomTitle] = useState("Evening Strength Crew");
  const [joinCode, setJoinCode] = useState("");
  const [activeRoom, setActiveRoom] = useState<MultiplayerSessionRoom | null>(
    () => (state.multiplayerRooms ?? [])[0] ?? null,
  );
  const [statusNote, setStatusNote] = useState<string>(
    "Live multi-tab BroadcastChannel sync active locally. Cross-device internet multiplayer requires deployed WSS server.",
  );

  const channelRef = useRef<{ send: (env: MultiplayerEventEnvelope) => void; close: () => void } | null>(null);

  useEffect(() => {
    if (!activeRoom) return;
    const ch = openLocalMultiplayerChannel(activeRoom.inviteCode, (env) => {
      setActiveRoom((prev) => {
        if (!prev || prev.roomId !== env.roomId) return prev;
        const res = applyMultiplayerEvent(prev, env, { suppliedInviteCode: prev.inviteCode });
        if (res.accepted) {
          upsertMultiplayerRoom(res.room);
          return res.room;
        }
        return prev;
      });
    });
    channelRef.current = ch;
    return () => {
      ch?.close();
      channelRef.current = null;
    };
  }, [activeRoom?.inviteCode, activeRoom?.roomId, upsertMultiplayerRoom]);

  const dispatchRoomEvent = (
    type: MultiplayerEventEnvelope["type"],
    payload: Record<string, string | number | boolean>,
  ) => {
    if (!activeRoom) return;
    const env: MultiplayerEventEnvelope = {
      eventId: uid("mpev"),
      roomId: activeRoom.roomId,
      senderUserId: activeRoom.hostUserId,
      sentAtMs: Date.now(),
      type,
      payload,
    };
    const res = applyMultiplayerEvent(activeRoom, env, { suppliedInviteCode: activeRoom.inviteCode });
    if (!res.accepted) {
      toast.error(res.reason);
      return;
    }
    setActiveRoom(res.room);
    upsertMultiplayerRoom(res.room);
    channelRef.current?.send(env);
    setStatusNote(res.reason);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-md border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
        <Wifi className="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
          <span className="font-medium text-foreground">Honest Multiplayer Transport Disclosure: </span>
          Real multi-tab browser rooms synchronize live via <code className="font-mono text-foreground">BroadcastChannel</code>{" "}
          (open a second browser tab and join with the invite code to test live!). Cross-device internet rooms follow the
          documented TLS WebSocket server-authoritative contract below and are marked{" "}
          <code className="font-mono text-foreground">requires_integration</code> until a backend server is deployed.
          Precise GPS coordinates are never broadcast.
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Create or Join Private Room" subtitle="Private invite-code access · Max 8 participants · Zero fake people">
          <div className="space-y-3">
            <Field label="New Private Room Title">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  className="h-9 flex-1 rounded-sm border border-border bg-background px-2.5 text-sm text-foreground"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const room = createMultiplayerRoom({
                      roomId: uid("mpr"),
                      title: roomTitle.trim() || "Private Workout Room",
                      sessionType: "group_workout",
                      environmentId: vf.selectedEnvironmentId,
                      hostUserId: tabClientId,
                      hostDisplayName: state.profile.name,
                      hostAvatarId: vf.selectedTrainerAvatarId,
                    });
                    setActiveRoom(room);
                    upsertMultiplayerRoom(room);
                    toast.success(`Created private room · Invite Code: ${room.inviteCode}`);
                  }}
                >
                  <Users className="mr-1.5 size-3.5" />
                  Create Room
                </Button>
              </div>
            </Field>

            <Field label="Join Existing Room via 6-Character Invite Code">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. FORGE9"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="h-9 flex-1 rounded-sm border border-border bg-background px-2.5 font-mono text-sm uppercase text-foreground"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const clean = joinCode.trim().toUpperCase();
                    if (clean.length < 4) {
                      toast.error("Enter a valid private invite code.");
                      return;
                    }
                    const match = (state.multiplayerRooms ?? []).find(
                      (r) => r.inviteCode.toUpperCase() === clean,
                    );
                    if (!match) {
                      toast.error("No local room found with that invite code on this device.");
                      return;
                    }
                    const joinEnv: MultiplayerEventEnvelope = {
                      eventId: uid("mpev"),
                      roomId: match.roomId,
                      senderUserId: tabClientId,
                      sentAtMs: Date.now(),
                      type: "join",
                      payload: {
                        displayName: `${state.profile.name} (Tab 2)`,
                        avatarId: vf.selectedTrainerAvatarId,
                      },
                    };
                    const res = applyMultiplayerEvent(match, joinEnv, { suppliedInviteCode: clean });
                    if (!res.accepted) {
                      toast.error(res.reason);
                      return;
                    }
                    setActiveRoom(res.room);
                    upsertMultiplayerRoom(res.room);
                    openLocalMultiplayerChannel(clean, () => {})?.send(joinEnv);
                    toast.success(`Joined room "${res.room.title}".`);
                  }}
                >
                  Join Room
                </Button>
              </div>
            </Field>

            <div className="rounded-sm border border-border bg-background/60 p-3 text-xs">
              <div className="font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                Server-Authoritative Protocol Contract
              </div>
              <ul className="mt-1.5 space-y-1 text-muted-foreground">
                {MULTIPLAYER_PROTOCOL_CONTRACT.serverAuthoritativeRules.map((rule) => (
                  <li key={rule}>· {rule}</li>
                ))}
              </ul>
            </div>
          </div>
        </Panel>

        <Panel
          title={activeRoom ? `Active Room: ${activeRoom.title}` : "No Active Multiplayer Room"}
          subtitle={activeRoom ? `Invite Code: ${activeRoom.inviteCode} · Status: ${activeRoom.status.toUpperCase()}` : "Create or join a private room to synchronize workout progress."}
          right={
            activeRoom ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  removeMultiplayerRoom(activeRoom.roomId);
                  setActiveRoom(null);
                  toast.success("Ended multiplayer room (your local workout history remains intact).");
                }}
              >
                End Room
              </Button>
            ) : null
          }
        >
          {activeRoom ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    dispatchRoomEvent("session_state", {
                      status: activeRoom.status === "active" ? "paused" : "active",
                    })
                  }
                >
                  {activeRoom.status === "active" ? "Pause Room" : "Start Room"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const me = activeRoom.participants.find((p) => p.userId === activeRoom.hostUserId);
                    dispatchRoomEvent("progress", {
                      completedSets: (me?.completedSets ?? 0) + 1,
                      distanceM: (me?.distanceM ?? 0) + 250,
                    });
                  }}
                >
                  Sync +1 Set
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => dispatchRoomEvent("reaction", { reaction: "cheer" })}
                >
                  Send Cheer
                </Button>
              </div>

              <div className="space-y-1.5">
                {activeRoom.participants.map((p) => (
                  <div
                    key={p.userId}
                    className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background/50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-foreground">{p.displayName}</span>
                      <span className="ml-2 font-mono text-[0.625rem] uppercase text-primary">{p.role}</span>
                      <div className="font-mono text-[0.625rem] text-muted-foreground">
                        Sets: {p.completedSets} · Status: {p.status} · {p.connectionState}
                        {p.lastReaction ? ` · Reaction: ${p.lastReaction}` : ""}
                      </div>
                    </div>
                    {p.role !== "host" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => dispatchRoomEvent("block", { targetUserId: p.userId, reason: "Host moderation" })}
                      >
                        Block
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
              <div className="font-mono text-[0.625rem] text-muted-foreground">{statusNote}</div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Your local solo workouts always run offline without needing multiplayer. Create a private room anytime to
              train with friends via invite code.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Camera + Avatar Motion Retargeting, Virtual Mirror & AR Fitness
// ---------------------------------------------------------------------------

function CameraRetargetingAndArSection() {
  const state = useForge();
  const upsertVideoProject = useForge((s) => s.upsertVideoProject);
  const recordEvent = useForge((s) => s.recordMediaApplicationEvent);
  const vf = state.virtualFitness!;

  const [arCap, setArCap] = useState<ArCapabilityReport | null>(null);
  const [checkedSafety, setCheckedSafety] = useState<string[]>([]);
  const [fixtureIdx, setFixtureIdx] = useState(0);
  const [simulateOcclusion, setSimulateOcclusion] = useState(false);

  useEffect(() => {
    setArCap(detectArCapabilities());
  }, []);

  const sampleFrame = useMemo(() => {
    const seq = REFERENCE_POSE_FIXTURES[0].frames;
    const base = seq[fixtureIdx % seq.length];
    if (!simulateOcclusion) return base;
    const occluded = Object.fromEntries(
      Object.entries(base.landmarks).map(([k, v]) => [k, { ...v, visibility: 0.28 }]),
    ) as typeof base.landmarks;
    return { ...base, landmarks: occluded };
  }, [fixtureIdx, simulateOcclusion]);

  const retargeted = useMemo(() => retargetPoseFrameToAvatar(sampleFrame, null), [sampleFrame]);

  const arReadiness = useMemo(
    () =>
      evaluateArReadiness({
        capability: arCap ?? detectArCapabilities(),
        checkedSafetyIds: checkedSafety,
        cameraCurrentlyInUseByCvOrRecorder: false,
      }),
    [arCap, checkedSafety],
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Human-to-Avatar Retargeting & Virtual Mirror */}
        <Panel
          title="Camera + Avatar Motion Retargeting & Virtual Mirror"
          subtitle="Confidence-gated pose retargeting (holds safe pose below 0.60 confidence; never fabricates occluded limbs)."
          right={
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const proj = createAvatarVideoProjectFromSession({
                  projectId: uid("vproj"),
                  title: "Avatar Coaching Demo",
                  avatarName: getVirtualAvatarById(vf.selectedTrainerAvatarId).name,
                  exerciseName: "Bodyweight Squat",
                  createdAtIso: new Date().toISOString(),
                });
                upsertVideoProject(proj);
                toast.success("Sent Avatar Demo project to Run → Video Editor.");
              }}
            >
              <Film className="mr-1.5 size-3.5" />
              Send to Video Editor
            </Button>
          }
        >
          <Virtual3DViewport
            avatarId={vf.selectedTrainerAvatarId}
            visualStyle={vf.selectedVisualStyle}
            exerciseId="squat"
            environmentId="env-minimalist-studio"
            graphicsProfile={vf.graphicsProfile}
            externalPoseOverride={retargeted.pose}
            mirrored
            compact
          />

          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.6875rem]">
              <span className={retargeted.status === "active" ? "text-ok" : "text-warn"}>
                Retarget Status: {retargeted.status.replace(/_/g, " ").toUpperCase()}
              </span>
              <span className="tabular-nums text-muted-foreground">
                Confidence: {(retargeted.avgConfidence * 100).toFixed(0)}% · Visible:{" "}
                {(retargeted.visibleLandmarkRatio * 100).toFixed(0)}%
              </span>
            </div>
            <p className="text-muted-foreground">{retargeted.disclosure}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setFixtureIdx((i) => (i + 3) % REFERENCE_POSE_FIXTURES[0].frames.length);
                  recordEvent("MotionRetargetingStarted", "retargeting", "squat-reference");
                }}
              >
                Step Pose Frame ({fixtureIdx + 1})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={simulateOcclusion ? "secondary" : "outline"}
                onClick={() => setSimulateOcclusion((s) => !s)}
              >
                {simulateOcclusion ? "Clear Occlusion Test" : "Test Occlusion Hold (<0.60)"}
              </Button>
            </div>
          </div>
        </Panel>

        {/* AR Fitness Capability & Safety Panel */}
        <Panel
          title="AR Fitness Studio & Spatial Safety Gate"
          subtitle="Honest hardware capability detection with automatic non-AR 3D Virtual Studio fallback."
        >
          <div className="space-y-3 text-xs">
            <div className="rounded-sm border border-border bg-background/60 p-3">
              <div className="flex items-center gap-2 font-mono text-[0.6875rem] uppercase tracking-wider text-primary">
                <Camera className="size-3.5" />
                Device AR Capability Check
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono text-[0.6875rem] text-muted-foreground">
                <span>WebXR AR API: {arCap?.webXrSessionApiPresent ? "Present" : "Not Available"}</span>
                <span>Native ARCore: Requires Android Hardware</span>
              </div>
              <p className="mt-1.5 text-muted-foreground">{arCap?.reason}</p>
            </div>

            <div className="space-y-2 rounded-sm border border-border bg-background/60 p-3">
              <div className="font-mono text-[0.6875rem] uppercase tracking-wider text-foreground">
                AR Floor &amp; Environment Safety Checklist
              </div>
              {AR_SAFETY_CHECKLIST.map((item) => (
                <label key={item.id} className="flex cursor-pointer items-start gap-2 text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={checkedSafety.includes(item.id)}
                    onChange={(e) =>
                      setCheckedSafety((prev) =>
                        e.target.checked ? [...prev, item.id] : prev.filter((id) => id !== item.id),
                      )
                    }
                    className="mt-0.5 size-4 accent-primary"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            {arReadiness.blockers.length > 0 ? (
              <div className="space-y-1 rounded-sm border border-border bg-background/40 p-3">
                <div className="font-mono text-[0.625rem] uppercase text-warn">
                  AR Launch Status: Non-AR 3D Virtual Studio Fallback Active
                </div>
                {arReadiness.blockers.map((b) => (
                  <div key={b} className="text-muted-foreground">
                    · {b}
                  </div>
                ))}
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  recordEvent("ARSessionStarted", "arSession", "webxr");
                  toast.success("AR safety verified.");
                }}
              >
                Launch AR Session
              </Button>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. Gamification, 8 Optional Fitness Quests & Cross-Device / Android TV Mode
// ---------------------------------------------------------------------------

function QuestsAndCrossDeviceSection() {
  const state = useForge();
  const updateVirtualFitness = useForge((s) => s.updateVirtualFitness);
  const vf = state.virtualFitness!;

  const totalRunKm = useMemo(
    () => state.runSessions.reduce((sum, r) => sum + (r.distanceKm || 0), 0),
    [state.runSessions],
  );

  const quests = useMemo(
    () =>
      evaluateVirtualQuests({
        workoutsCount: state.workoutSessions.length,
        runsKm: totalRunKm,
        virtualClassesCount: state.virtualClassesCompletedCount ?? 0,
        poseChecksCount: (state.poseAnalysisReports ?? []).length,
        twinSnapshotsCount: (state.digitalTwinSnapshots ?? []).length,
      }),
    [
      state.digitalTwinSnapshots,
      state.poseAnalysisReports,
      state.virtualClassesCompletedCount,
      state.workoutSessions.length,
      totalRunKm,
    ],
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Panel
          title="8 Optional Virtual Fitness Quests"
          subtitle="Driven by genuine recorded training data. Cosmetics only — core exercise instruction is NEVER locked."
          right={
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => updateVirtualFitness({ gamificationEnabled: !vf.gamificationEnabled })}
            >
              {vf.gamificationEnabled ? "Hide Gamification" : "Enable Gamification"}
            </Button>
          }
        >
          {vf.gamificationEnabled ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {quests.map(({ quest, currentValue, progressPct, completed }) => (
                <div
                  key={quest.id}
                  className={cn(
                    "rounded-sm border p-3 text-xs",
                    completed ? "border-primary/60 bg-primary/10" : "border-border bg-background/50",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{quest.title}</span>
                    <span className="font-mono text-[0.625rem] text-primary">+{quest.rewardXp} XP</span>
                  </div>
                  <p className="mt-1 text-muted-foreground">{quest.description}</p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-sm bg-secondary">
                    <div className="h-full bg-primary" style={{ width: `${progressPct}%` }} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[0.625rem] text-muted-foreground">
                    <span className="tabular-nums">
                      {currentValue} / {quest.targetValue}
                    </span>
                    <span>{completed ? `Unlocked: ${quest.rewardCosmeticLabel}` : quest.rewardCosmeticLabel}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Optional quests and XP badges are hidden. Re-enable anytime — all 20 avatars and 122 exercises remain
              fully accessible.
            </p>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel
            title="Cross-Device, Android TV & Casting Preparation"
            subtitle="Landscape widescreen readiness and native Cast SDK disclosure"
          >
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-sm border border-border bg-background/60 p-3">
                <div className="flex items-center gap-2">
                  <Tv className="size-4 text-primary" />
                  <div>
                    <div className="font-medium text-foreground">Widescreen Living-Room Layout</div>
                    <div className="font-mono text-[0.625rem] text-muted-foreground">
                      Aspect: {CROSS_DEVICE_CASTING_CONTRACT.landscapeWidescreenAspect} · Remote:{" "}
                      {CROSS_DEVICE_CASTING_CONTRACT.phoneRemoteControlContract}
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={vf.tvLandscapeMode ? "default" : "outline"}
                  onClick={() => updateVirtualFitness({ tvLandscapeMode: !vf.tvLandscapeMode })}
                >
                  {vf.tvLandscapeMode ? "Active" : "Preview"}
                </Button>
              </div>
              <p className="font-mono text-[0.625rem] text-muted-foreground">
                Native Chromecast / Android TV casting requires Android Cast SDK + TV receiver hardware (
                {CROSS_DEVICE_CASTING_CONTRACT.nativeCastStatus}).
              </p>
            </div>
          </Panel>

          <Panel
            title="Trainer Practice Milestones (Non-Certification)"
            subtitle="Optional educational workflow milestones for aspiring coaches"
          >
            <div className="space-y-2 text-xs">
              {TRAINER_CAREER_MILESTONES.map((m) => (
                <div key={m.id} className="rounded-sm border border-border bg-background/50 p-2.5">
                  <div className="font-medium text-foreground">{m.title}</div>
                  <div className="mt-0.5 text-muted-foreground">{m.requirement}</div>
                  <div className="mt-1 font-mono text-[0.5625rem] text-warn">{m.disclaimer}</div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
