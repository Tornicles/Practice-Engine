import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  getSportDefinition,
  transitionActivityState,
  type InProgressActivitySession,
} from "./activity-engine";
import {
  createLiveShareSession,
  revokeLiveShareSession,
  type LiveTrackingShareSession,
  type TrustedContact,
} from "./activity-portability";
import type { FitnessReminder, MonotonicSessionClock } from "./alarms";
import { normalizeCompanionSelection, type WorkoutCompanionSelection } from "./companions";
import { normalizeHumanCoachId, type HumanCoachId } from "./human-coaches";
import type {
  ConnectedBleDeviceRecord,
  HealthConnectDataType,
} from "./connected-devices";
import type { ConsentCategory, TrainerClientRecord, UserRole } from "./ecosystem";
import { generateNudges, stageForXp } from "./engine-loop";
import {
  canSelfAssignRole,
  createApplicationEvent,
  CURRENT_SCHEMA_VERSION,
  deduplicateWorkoutSessions,
  enqueueSyncRecord,
  migratePersistedFitnessState,
  sanitizeCsvCell,
  type AccountModeRole,
  type ApplicationEvent,
  type ApplicationEventType,
  type EquipmentProfile,
} from "./foundation";
import type {
  ActivitySegment,
  BicycleRecord,
  FitnessLocationProfile,
  HrZoneConfig,
  PrivacyZoneCircle,
  RaceGoal,
  RunningShoe,
  SavedRouteRecord,
} from "./sports-intelligence";
import { clearMediaVault } from "./media-vault";
import {
  createMediaAccessGrant,
  type MediaAccessGrant,
  type ProgressMediaEntry,
  type TrainerVideoFeedbackItem,
  type TrainerVideoSubmission,
  type VideoAnnotation,
  type VideoComparisonSession,
} from "./media-analysis-tools";
import type {
  TeleprompterScript,
  TrainerBrandingPreset,
  VideoProject,
} from "./video-studio";
import {
  applyUserRepCorrection,
  type EquipmentScanRecord,
  type MovementAnalysisReport,
} from "./vision-biomechanics";
import {
  buildProgramCalendarEntries,
  computeElapsedWorkoutMinutes,
  formatLocalDateKey,
  STARTER_TRAINING_PROGRAMS,
  transitionWorkoutSession,
  type FitnessGoalRecord,
  type InProgressWorkoutSession,
  type OfflineDownloadEntry,
  type ProgressionDecision,
  type ScheduledWorkout,
  type SessionLifecycleState,
  type TrainingProgram,
} from "./programs-and-sessions";
import { createSeed, todayStamp } from "./seed";
import type {
  AppSettings,
  AvatarSpec,
  DietaryPrefs,
  Equipment,
  Exercise,
  ExerciseSetLog,
  FitnessEvent,
  FitnessState,
  FoodEntry,
  GroceryScan,
  MealPlan,
  Nudge,
  OccupationProfile,
  RunPlan,
  RunSession,
  UserProfile,
  WorkoutPlan,
  WorkoutSession,
  DifficultyRating,
  VirtualFitnessPrefs,
} from "./types";
import { exerciseKnowledgeById } from "./exercise-catalog";
import {
  createDefaultPersonalAvatar,
  validateAvatarAsset,
  VIRTUAL_AVATAR_LIBRARY,
  type PersonalAvatarProfile,
  type VirtualAssetDownloadRecord,
} from "./virtual-avatars";
import {
  DEFAULT_SMART_TRAINER_SAFETY,
  VIRTUAL_ENVIRONMENTS,
  type MultiplayerSessionRoom,
} from "./virtual-worlds-sports";
import {
  buildDigitalFitnessTwinSnapshot,
  type BodyMeasurementRecord,
  type DigitalFitnessTwinSnapshot,
} from "./virtual-camera-ar-twin";
import {
  DEFAULT_AI_CONSENT,
  type AIActionProposal,
  type AIAuditEntry,
  type AIConsentConfig,
  type AIConversationTurn,
  type AIMemoryRecord,
  type AIUsageRecord,
} from "./ai-orchestrator";
import type {
  BiometricReading,
  WellnessCheckIn,
} from "./sports-science-lab";
import type {
  FoodRecord,
  GroceryListItem,
  HydrationLogEntry,
  PantryItem,
  RecipeRecord,
} from "./nutrition-os";
import type {
  FitnessHabit,
  FitnessJournalEntry,
  PersonalFitnessExperiment,
} from "./intelligence-reports";
import {
  createInitialAcademyState,
  type AcademyAuditEvent,
  type AcademyPersistedState,
} from "./academy-engine";
import {
  createInitialBusinessCommunityState,
  type BusinessAuditEntry,
  type BusinessCommunityState,
} from "./business-community-engine";
import { uid } from "./utils";

function pushEvent(
  events: FitnessEvent[] | undefined,
  type: string,
  entityType: string,
  entityId: string,
): FitnessEvent[] {
  return [
    { id: uid("ev"), type, entityType, entityId, at: new Date().toISOString() },
    ...(events ?? []),
  ].slice(0, 120);
}

function pushAppEvent(
  events: ApplicationEvent[] | undefined,
  type: ApplicationEventType,
  entityType: string,
  entityId: string,
  metadata?: Record<string, string | number | boolean>,
): ApplicationEvent[] {
  return [
    createApplicationEvent({ type, entityType, entityId, metadata }),
    ...(events ?? []),
  ].slice(0, 150);
}

function awardXp(xp: number, cur: FitnessState["avatar"]): FitnessState["avatar"] {
  const next = xp + cur.xp;
  return { xp: next, stage: stageForXp(next) };
}

type Actions = {
  hydrate: () => void;
  resetDemo: () => void;
  tickDay: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateAvatar: (patch: Partial<AvatarSpec>) => void;
  updateOccupation: (patch: Partial<OccupationProfile>) => void;
  updateEquipment: (patch: Partial<Equipment>) => void;
  updateDietary: (patch: Partial<DietaryPrefs>) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  setAccountMode: (mode: AccountModeRole) => { ok: boolean; reason?: string };
  setWorkoutCompanion: (selection: WorkoutCompanionSelection) => void;
  setHumanCoach: (coachId: HumanCoachId) => void;
  setVirtualPartnerCoaches: (partnerIds: HumanCoachId[]) => void;
  setActiveEquipmentProfile: (profileId: string) => void;
  saveEquipmentProfile: (profile: Omit<EquipmentProfile, "id"> & { id?: string }) => string;
  toggleFavoriteExercise: (exerciseId: string) => void;
  recordRecentExercise: (exerciseId: string) => void;
  importValidatedExercises: (exercises: Exercise[]) => number;
  savePlan: (plan: Omit<WorkoutPlan, "id" | "createdAt">) => string;
  updatePlan: (id: string, patch: Partial<Omit<WorkoutPlan, "id" | "createdAt">>) => void;
  duplicatePlan: (id: string) => string | null;
  activatePlan: (id: string) => void;
  archivePlan: (id: string) => void;
  adaptPlanNote: (id: string, note: string) => void;
  startWorkoutSession: (plan: WorkoutPlan) => InProgressWorkoutSession;
  updateInProgressWorkout: (patch: Partial<InProgressWorkoutSession>) => void;
  transitionInProgressState: (nextState: SessionLifecycleState) => { ok: boolean; error?: string };
  completeInProgressWorkout: (opts?: { difficulty?: DifficultyRating; notes?: string }) => {
    sessionId: string;
    session: WorkoutSession;
  } | null;
  abandonInProgressWorkout: () => void;
  activateTrainingProgram: (programId: string, startDateKey?: string) => string | null;
  createCustomProgram: (program: Omit<TrainingProgram, "id" | "createdAt" | "version" | "status" | "currentWeek" | "source">) => string;
  updateProgramStatus: (programId: string, status: TrainingProgram["status"]) => void;
  scheduleWorkout: (entry: Omit<ScheduledWorkout, "id" | "status">) => string;
  rescheduleWorkout: (id: string, newDateKey: string) => void;
  cancelScheduledWorkout: (id: string) => void;
  addFitnessGoal: (goal: Omit<FitnessGoalRecord, "id" | "status">) => string;
  updateManualGoalProgress: (id: string, value: number) => void;
  deleteFitnessGoal: (id: string) => void;
  recordProgressionDecision: (decision: Omit<ProgressionDecision, "id" | "decidedAt">) => void;
  toggleOfflineDownload: (entry: Omit<OfflineDownloadEntry, "id" | "downloadedAt" | "status" | "version">) => void;
  flushOfflineSyncQueue: () => number;
  logWorkout: (session: Omit<WorkoutSession, "id">) => string;
  rateWorkout: (id: string, difficulty: DifficultyRating) => void;
  logRun: (session: Omit<RunSession, "id">) => string;
  addGroceryScan: (scan: Omit<GroceryScan, "id" | "scannedAt">) => string;
  saveMealPlan: (plan: Omit<MealPlan, "id">) => string;
  logFood: (entry: Omit<FoodEntry, "id">) => string;
  deleteFood: (id: string) => void;
  addWater: (deltaMl: number, date?: string) => void;
  setSleepHours: (hours: number, date?: string) => void;
  addSteps: (deltaSteps: number, date?: string) => void;
  setStepGoal: (goal: number, date?: string) => void;
  logWeight: (weightKg: number, note?: string) => string;
  deleteWeight: (id: string) => void;
  saveRunPlan: (plan: Omit<RunPlan, "id" | "createdAt">) => string;
  activateRunPlan: (id: string) => void;
  advanceRunWeek: (id: string) => void;
  dismissNudge: (id: string) => void;
  addNudge: (nudge: Omit<Nudge, "id" | "createdAt">) => void;
  addCustomExercise: (ex: Omit<Exercise, "id">) => string;
  addReminder: (rem: Omit<FitnessReminder, "id" | "createdAt">) => string;
  toggleReminder: (id: string) => void;
  snoozeReminder: (id: string, minutes: number) => void;
  deleteReminder: (id: string) => void;
  startActiveSession: (session: Omit<MonotonicSessionClock, "id" | "status" | "startedAtMs" | "pausedAccumulatedMs">) => void;
  pauseActiveSession: () => void;
  resumeActiveSession: () => void;
  endActiveSession: () => void;
  toggleClientConsent: (clientId: string, category: ConsentCategory) => void;
  assignPlanToClient: (clientId: string, planTitle: string) => void;
  addTrainerClient: (label: string, goal: string) => string;
  completeAcademyCourse: (courseId: string) => void;
  toggleChallengeJoin: (challengeId: string) => void;
  reportContent: (targetId: string, reason: string) => void;
  setInProgressActivity: (session: InProgressActivitySession | null) => void;
  saveRoute: (route: Omit<SavedRouteRecord, "id" | "createdAt">) => string;
  updateRoute: (id: string, patch: Partial<SavedRouteRecord>) => void;
  deleteRoute: (id: string) => void;
  reverseRoute: (id: string) => string | null;
  saveFitnessLocation: (loc: Omit<FitnessLocationProfile, "id" | "createdAt">) => string;
  deleteFitnessLocation: (id: string) => void;
  addActivitySegment: (seg: Omit<ActivitySegment, "id" | "createdAt">) => string;
  deleteActivitySegment: (id: string) => void;
  addPrivacyZone: (zone: Omit<PrivacyZoneCircle, "id">) => string;
  deletePrivacyZone: (id: string) => void;
  addRaceGoal: (goal: Omit<RaceGoal, "id">) => string;
  toggleRaceChecklistItem: (goalId: string, index: number) => void;
  deleteRaceGoal: (id: string) => void;
  addRunningShoe: (shoe: Omit<RunningShoe, "id">) => string;
  retireRunningShoe: (id: string) => void;
  addBicycle: (bike: Omit<BicycleRecord, "id">) => string;
  serviceBikeComponent: (bikeId: string, componentId: string) => void;
  addTrustedContact: (contact: Omit<TrustedContact, "id">) => string;
  deleteTrustedContact: (id: string) => void;
  startLiveTrackingShare: (input: {
    activitySessionId: string;
    trustedContactIds: string[];
    durationMinutes?: number;
    checkInIntervalMin?: number;
  }) => LiveTrackingShareSession;
  revokeLiveTrackingShare: (id: string) => void;
  triggerLiveShareCheckIn: (id: string) => void;
  toggleHealthConnectPermission: (dataType: HealthConnectDataType, direction: "read" | "write") => void;
  upsertConnectedBleDevice: (device: ConnectedBleDeviceRecord) => void;
  removeConnectedBleDevice: (id: string) => void;
  updateHrZoneConfig: (patch: Partial<HrZoneConfig>) => void;
  upsertVideoProject: (project: VideoProject) => string;
  deleteVideoProject: (id: string) => void;
  saveTrainerBrandingPreset: (preset: TrainerBrandingPreset) => void;
  saveTeleprompterScript: (script: TeleprompterScript) => void;
  addPoseAnalysisReport: (report: MovementAnalysisReport) => string;
  correctPoseReportReps: (
    reportId: string,
    input: { correctedReps: number; correctedExerciseId?: string; note?: string },
  ) => void;
  addVideoAnnotation: (ann: VideoAnnotation) => void;
  deleteVideoAnnotation: (id: string) => void;
  saveVideoComparison: (comp: VideoComparisonSession) => void;
  submitTrainerVideo: (input: {
    mediaId: string;
    exerciseId: string;
    exerciseName: string;
    trainerId?: string;
    clientNotes: string;
    explicitConsent: boolean;
  }) => { ok: boolean; submissionId?: string; reason?: string };
  addTrainerVideoFeedback: (
    submissionId: string,
    item: Omit<TrainerVideoFeedbackItem, "id" | "createdAt">,
  ) => void;
  revokeMediaAccessGrant: (grantId: string) => void;
  addProgressJournalEntry: (entry: Omit<ProgressMediaEntry, "id">) => string;
  recordEquipmentScan: (scan: Omit<EquipmentScanRecord, "id" | "scannedAt">) => string;
  recordMediaApplicationEvent: (
    type: ApplicationEventType,
    entityType: string,
    entityId: string,
    metadata?: Record<string, string | number | boolean>,
  ) => void;
  updateVirtualFitness: (patch: Partial<VirtualFitnessPrefs>) => void;
  updatePersonalAvatar: (patch: Partial<PersonalAvatarProfile>) => void;
  toggleVirtualAssetDownload: (assetId: string, kind: "avatar" | "environment") => void;
  captureDigitalTwinSnapshot: () => DigitalFitnessTwinSnapshot;
  deleteDigitalTwinSnapshot: (id: string) => void;
  addBodyMeasurement: (record: BodyMeasurementRecord) => void;
  deleteBodyMeasurement: (id: string) => void;
  completeVirtualClassSession: (classId: string, title: string, minutes: number) => void;
  upsertMultiplayerRoom: (room: MultiplayerSessionRoom) => void;
  removeMultiplayerRoom: (roomId: string) => void;
  updateAiConsent: (patch: Partial<AIConsentConfig>) => void;
  addAiMemory: (memory: Omit<AIMemoryRecord, "id" | "ownerId" | "createdAt" | "updatedAt">) => string;
  updateAiMemory: (id: string, patch: Partial<Pick<AIMemoryRecord, "content" | "userConfirmed" | "category" | "layer">>) => void;
  deleteAiMemory: (id: string) => void;
  clearAiMemories: () => void;
  appendAiConversationTurns: (turns: AIConversationTurn[]) => void;
  clearAiConversation: () => void;
  addAiProposal: (proposal: AIActionProposal) => void;
  decideAiProposal: (id: string, decision: "approved" | "rejected") => { ok: boolean; message: string };
  recordAiAuditAndUsage: (audit: AIAuditEntry, usage: AIUsageRecord) => void;
  addBiometricReading: (reading: Omit<BiometricReading, "id" | "recordedAt">) => string;
  addWellnessCheckIn: (checkIn: Omit<WellnessCheckIn, "id" | "recordedAt">) => string;
  addCustomFood: (food: Omit<FoodRecord, "id">) => string;
  addRecipe: (recipe: Omit<RecipeRecord, "id" | "createdAt">) => string;
  deleteRecipe: (id: string) => void;
  addPantryItem: (item: Omit<PantryItem, "id">) => string;
  deletePantryItem: (id: string) => void;
  setGroceryList: (items: GroceryListItem[]) => void;
  toggleGroceryItem: (id: string) => void;
  logHydrationEntry: (entry: Omit<HydrationLogEntry, "id" | "recordedAt">) => string;
  addFitnessJournalEntry: (entry: Omit<FitnessJournalEntry, "id" | "recordedAt">) => string;
  deleteFitnessJournalEntry: (id: string) => void;
  addFitnessHabit: (habit: Omit<FitnessHabit, "id" | "createdAt" | "completedDates" | "plannedRestDates">) => string;
  toggleHabitDate: (id: string, dateKey: string) => void;
  toggleHabitPlannedRest: (id: string, dateKey: string) => void;
  addFitnessExperiment: (exp: PersonalFitnessExperiment) => void;
  completeFitnessExperiment: (id: string, resultSummary: string) => void;
  updateAcademy: (updater: (prev: AcademyPersistedState) => AcademyPersistedState) => void;
  appendAcademyAudit: (event: Omit<AcademyAuditEvent, "id" | "at">) => void;
  updateBusinessCommunity: (updater: (prev: BusinessCommunityState) => BusinessCommunityState) => void;
  appendBusinessAudit: (entry: Omit<BusinessAuditEntry, "id" | "at">) => void;
  wipeAllData: () => Promise<void>;
  exportData: () => string;
  exportWorkoutsCsv: () => string;
};

export const useForge = create<FitnessState & Actions>()(
  persist(
    (set, get) => ({
      ...createSeed(),

      hydrate: () => {
        const stamp = todayStamp();
        const cur = get();
        let shouldUpgradeAvatar = false;
        if (typeof window !== "undefined") {
          try {
            if (!window.localStorage.getItem("forge-avatar-v3-migrated")) {
              window.localStorage.setItem("forge-avatar-v3-migrated", "1");
              if (cur.profile?.avatar?.presetId !== "maverick") {
                shouldUpgradeAvatar = true;
              }
            }
          } catch {
            // ignore storage restrictions
          }
        }
        const needsSchemaMigration = (cur.schemaVersion ?? 1) < CURRENT_SCHEMA_VERSION;
        if (cur.todayStamp === stamp && cur.hydrated && !shouldUpgradeAvatar && !needsSchemaMigration) return;

        const seed = createSeed();
        const { state: migrated } = migratePersistedFitnessState(cur, seed);
        const patch: Partial<FitnessState> = {
          ...migrated,
          hydrated: true,
        };
        if (shouldUpgradeAvatar && cur.profile) {
          patch.profile = { ...migrated.profile, avatar: seed.profile.avatar };
        }
        if (cur.todayStamp !== stamp) {
          patch.todayStamp = stamp;
          patch.nudges = generateNudges({ ...migrated, todayStamp: stamp });
        } else if (!cur.nudges) {
          patch.nudges = generateNudges(migrated);
        }
        if (
          migrated.settings.workoutCompanionId === undefined ||
          migrated.settings.humanCoachId === undefined ||
          migrated.settings.virtualPartnerCoachIds === undefined
        ) {
          patch.settings = {
            ...migrated.settings,
            workoutCompanionId: migrated.settings.workoutCompanionId ?? seed.settings.workoutCompanionId,
            humanCoachId: migrated.settings.humanCoachId ?? seed.settings.humanCoachId,
            virtualPartnerCoachIds:
              migrated.settings.virtualPartnerCoachIds ?? seed.settings.virtualPartnerCoachIds,
          };
        }
        // If an active workout was persisted from a previous page reload/interruption, mark it interrupted for recovery
        if (
          migrated.inProgressWorkout &&
          (migrated.inProgressWorkout.state === "active" || migrated.inProgressWorkout.state === "resting")
        ) {
          const recovered = transitionWorkoutSession(migrated.inProgressWorkout, "interrupted");
          if (recovered.ok) {
            patch.inProgressWorkout = recovered.session;
          }
        }
        // Prompt 02: If an active GPS activity was persisted across cold start, mark recovering
        if (
          migrated.inProgressActivity &&
          (migrated.inProgressActivity.state === "recording" ||
            migrated.inProgressActivity.state === "manually_paused" ||
            migrated.inProgressActivity.state === "automatically_paused" ||
            migrated.inProgressActivity.state === "sensor_interrupted")
        ) {
          const recAct = transitionActivityState(migrated.inProgressActivity, "recovering");
          if (recAct.ok) {
            patch.inProgressActivity = recAct.session;
          }
        }
        set(patch);
      },

      resetDemo: () => set({ ...createSeed(), hydrated: true, todayStamp: todayStamp() }),

      tickDay: () => {
        const cur = get();
        set({
          todayStamp: todayStamp(),
          nudges: generateNudges(cur),
        });
      },

      updateProfile: (patch) => {
        const cur = get();
        set({
          profile: { ...cur.profile, ...patch },
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "profile",
            entityId: cur.ownerId ?? "local-athlete",
            operation: "update",
          }),
          applicationEvents: pushAppEvent(cur.applicationEvents, "FitnessProfileUpdated", "profile", cur.ownerId ?? "local-athlete"),
        });
      },
      updateAvatar: (patch) =>
        set({
          profile: {
            ...get().profile,
            avatar: { ...get().profile.avatar, ...patch },
          },
        }),
      updateOccupation: (patch) => set({ occupation: { ...get().occupation, ...patch } }),
      updateEquipment: (patch) => {
        const cur = get();
        const nextEq = { ...cur.equipment, ...patch };
        set({
          equipment: nextEq,
          equipmentProfiles: (cur.equipmentProfiles ?? []).map((ep) =>
            ep.id === cur.activeEquipmentProfileId ? { ...ep, equipment: nextEq } : ep,
          ),
        });
      },
      updateDietary: (patch) => set({ dietary: { ...get().dietary, ...patch } }),
      updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),

      setAccountMode: (mode) => {
        if (!canSelfAssignRole(mode)) {
          return {
            ok: false,
            reason: `Role "${mode}" cannot be self-assigned. Elevated roles require verified server-side claims.`,
          };
        }
        const cur = get();
        const mappedRole: UserRole =
          mode === "coach" ? "coach" : mode === "aspiring_trainer" ? "aspiring_trainer" : "athlete";
        set({
          settings: { ...cur.settings, accountMode: mode, role: mappedRole },
          auditLog: [
            {
              id: uid("aud"),
              at: new Date().toISOString(),
              actorRole: mappedRole,
              action: "ACCOUNT_MODE_UPDATED",
              target: cur.profile.name,
              detail: `Switched account mode to ${mode}.`,
            },
            ...(cur.auditLog ?? []),
          ].slice(0, 60),
        });
        return { ok: true };
      },

      setWorkoutCompanion: (selection) => {
        const next = normalizeCompanionSelection(selection);
        set({
          settings: { ...get().settings, workoutCompanionId: next },
          events: pushEvent(get().events, "COMPANION_SELECTED", "companion", next),
        });
      },

      setHumanCoach: (coachId) => {
        const next = normalizeHumanCoachId(coachId);
        const cur = get();
        const existingPartners = (cur.settings.virtualPartnerCoachIds ?? ["atlas", "maya"]).filter(
          (id) => id !== next,
        );
        set({
          settings: {
            ...cur.settings,
            humanCoachId: next,
            virtualPartnerCoachIds: existingPartners,
          },
          events: pushEvent(cur.events, "COMPANION_SELECTED", "humanCoach", next),
        });
      },

      setVirtualPartnerCoaches: (partnerIds) => {
        const cur = get();
        const primary = normalizeHumanCoachId(cur.settings.humanCoachId);
        const deduped: HumanCoachId[] = [];
        for (const raw of partnerIds) {
          const norm = normalizeHumanCoachId(raw);
          if (norm !== primary && !deduped.includes(norm)) {
            deduped.push(norm);
          }
          if (deduped.length >= 2) break;
        }
        set({
          settings: { ...cur.settings, virtualPartnerCoachIds: deduped },
        });
      },

      setActiveEquipmentProfile: (profileId) => {
        const cur = get();
        const found = (cur.equipmentProfiles ?? []).find((p) => p.id === profileId);
        if (!found) return;
        set({
          activeEquipmentProfileId: found.id,
          equipment: { ...found.equipment },
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "equipmentProfile",
            entityId: found.id,
            operation: "update",
          }),
        });
      },

      saveEquipmentProfile: (profile) => {
        const cur = get();
        const id = profile.id ?? uid("eq");
        const record: EquipmentProfile = { ...profile, id, equipment: { ...profile.equipment } };
        const exists = (cur.equipmentProfiles ?? []).some((p) => p.id === id);
        const nextList = exists
          ? (cur.equipmentProfiles ?? []).map((p) => (p.id === id ? record : p))
          : [...(cur.equipmentProfiles ?? []), record];
        set({
          equipmentProfiles: nextList,
          activeEquipmentProfileId: id,
          equipment: { ...record.equipment },
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "equipmentProfile",
            entityId: id,
            operation: exists ? "update" : "create",
          }),
        });
        return id;
      },

      toggleFavoriteExercise: (exerciseId) => {
        const cur = get();
        const existing = cur.favoriteExerciseIds ?? [];
        const next = existing.includes(exerciseId)
          ? existing.filter((id) => id !== exerciseId)
          : [exerciseId, ...existing];
        set({ favoriteExerciseIds: next });
      },

      recordRecentExercise: (exerciseId) => {
        const cur = get();
        const next = [exerciseId, ...(cur.recentExerciseIds ?? []).filter((id) => id !== exerciseId)].slice(0, 16);
        set({ recentExerciseIds: next });
      },

      importValidatedExercises: (exercises) => {
        if (!exercises.length) return 0;
        const cur = get();
        const existingIds = new Set((cur.customExercises ?? []).map((e) => e.id));
        const toAdd = exercises.filter((e) => !existingIds.has(e.id));
        if (!toAdd.length) return 0;
        set({
          customExercises: [...toAdd, ...(cur.customExercises ?? [])],
          events: pushEvent(cur.events, "EXERCISES_IMPORTED", "exercise", `${toAdd.length}`),
          applicationEvents: pushAppEvent(cur.applicationEvents, "ExerciseCreated", "exerciseBatch", toAdd[0].id, {
            importedCount: toAdd.length,
          }),
        });
        return toAdd.length;
      },

      savePlan: (plan) => {
        const id = uid("wp");
        const cur = get();
        set({
          workoutPlans: [{ ...plan, id, createdAt: new Date().toISOString() }, ...cur.workoutPlans],
          events: pushEvent(cur.events, "PLAN_SAVED", "workoutPlan", id),
          applicationEvents: pushAppEvent(cur.applicationEvents, "WorkoutCreated", "workoutPlan", id, {
            blocks: plan.blocks.length,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "workoutPlan",
            entityId: id,
            operation: "create",
          }),
        });
        return id;
      },

      updatePlan: (id, patch) => {
        // Editing a workout template NEVER modifies completed WorkoutSession logs.
        const cur = get();
        set({
          workoutPlans: cur.workoutPlans.map((p) => (p.id === id ? { ...p, ...patch } : p)),
          applicationEvents: pushAppEvent(cur.applicationEvents, "WorkoutUpdated", "workoutPlan", id),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "workoutPlan",
            entityId: id,
            operation: "update",
          }),
        });
      },

      duplicatePlan: (id) => {
        const cur = get();
        const src = cur.workoutPlans.find((p) => p.id === id);
        if (!src) return null;
        const newId = uid("wp");
        const copy: WorkoutPlan = {
          ...src,
          id: newId,
          title: `${src.title} (Copy)`,
          status: "draft",
          blocks: src.blocks.map((b) => ({ ...b })),
          createdAt: new Date().toISOString(),
        };
        set({
          workoutPlans: [copy, ...cur.workoutPlans],
          applicationEvents: pushAppEvent(cur.applicationEvents, "WorkoutCreated", "workoutPlan", newId, {
            duplicatedFrom: id,
          }),
        });
        return newId;
      },

      activatePlan: (id) =>
        set({
          workoutPlans: get().workoutPlans.map((p) =>
            p.id === id ? { ...p, status: "active" } : p.status === "active" ? { ...p, status: "archived" } : p,
          ),
          activePlanId: id,
          events: pushEvent(get().events, "PLAN_ACTIVATED", "workoutPlan", id),
        }),

      archivePlan: (id) =>
        set({
          workoutPlans: get().workoutPlans.map((p) => (p.id === id ? { ...p, status: "archived" } : p)),
          activePlanId: get().activePlanId === id ? undefined : get().activePlanId,
        }),

      adaptPlanNote: (id, note) =>
        set({
          workoutPlans: get().workoutPlans.map((p) => (p.id === id ? { ...p, adaptedNote: note } : p)),
        }),

      startWorkoutSession: (plan) => {
        const cur = get();
        const now = Date.now();
        const setState: Record<string, { reps: number; weightKg: number; done: boolean; rpe?: number }[]> = {};
        plan.blocks.forEach((b, idx) => {
          const key = `${b.exerciseId}-${idx}`;
          setState[key] = Array.from({ length: Math.max(1, b.sets) }, () => ({
            reps: b.reps ?? b.seconds ?? 10,
            weightKg: 0,
            done: false,
            rpe: b.rpeTarget,
          }));
        });
        const session: InProgressWorkoutSession = {
          id: uid("inp"),
          planId: plan.id,
          planVersion: 1,
          title: plan.title,
          focus: plan.focus,
          targetMinutes: plan.minutes,
          state: "active",
          startedAtMs: now,
          lastSavedAtMs: now,
          pausedAccumulatedMs: 0,
          blocks: plan.blocks.map((b) => ({ ...b })),
          setState,
          activeBlockIndex: 0,
          substitutions: {},
        };
        set({
          inProgressWorkout: session,
          applicationEvents: pushAppEvent(cur.applicationEvents, "WorkoutStarted", "workoutSession", session.id, {
            planId: plan.id,
            blocks: plan.blocks.length,
          }),
        });
        return session;
      },

      updateInProgressWorkout: (patch) => {
        const cur = get();
        if (!cur.inProgressWorkout) return;
        set({
          inProgressWorkout: {
            ...cur.inProgressWorkout,
            ...patch,
            lastSavedAtMs: Date.now(),
          },
        });
      },

      transitionInProgressState: (nextState) => {
        const cur = get();
        if (!cur.inProgressWorkout) return { ok: false, error: "No in-progress workout session." };
        const res = transitionWorkoutSession(cur.inProgressWorkout, nextState);
        if (!res.ok) return { ok: false, error: res.error };
        const eventType: ApplicationEventType | null =
          nextState === "paused"
            ? "WorkoutPaused"
            : nextState === "active"
              ? "WorkoutResumed"
              : nextState === "resting"
                ? "RestStarted"
                : null;
        set({
          inProgressWorkout: res.session,
          applicationEvents: eventType
            ? pushAppEvent(cur.applicationEvents, eventType, "workoutSession", res.session.id)
            : cur.applicationEvents,
        });
        return { ok: true };
      },

      completeInProgressWorkout: (opts) => {
        const cur = get();
        const inp = cur.inProgressWorkout;
        if (!inp) return null;

        const setLogs: ExerciseSetLog[] = inp.blocks.map((b, idx) => {
          const key = `${b.exerciseId}-${idx}`;
          const sub = inp.substitutions[idx];
          const exerciseId = sub ? sub.replacementExerciseId : b.exerciseId;
          return {
            exerciseId,
            sets: inp.setState[key] ?? [],
          };
        });
        const blocksDone = setLogs.filter((l) => l.sets.some((s) => s.done)).length;
        const totalVolumeKg = Math.round(
          setLogs.reduce(
            (sum, l) =>
              sum +
              l.sets.reduce((sSum, s) => sSum + (s.done && s.weightKg > 0 ? s.reps * s.weightKg : 0), 0),
            0,
          ),
        );
        const minutes = computeElapsedWorkoutMinutes(inp);
        const sessionId = uid("ws");
        const completed: WorkoutSession = {
          id: sessionId,
          planId: inp.planId,
          title: inp.title,
          date: new Date().toISOString(),
          minutes: Math.max(minutes, 1),
          blocksDone: Math.max(blocksDone, 1),
          blocksTotal: inp.blocks.length,
          difficulty: opts?.difficulty ?? "just_right",
          notes: opts?.notes ?? inp.notes,
          setLogs,
          totalVolumeKg,
        };
        const todayKey = formatLocalDateKey(new Date());
        const stamp = todayStamp();
        const map = cur.vitalsByDate ?? {};
        const prevVitals = map[stamp] ?? {
          date: stamp,
          waterMl: 0,
          waterGoalMl: 2500,
          steps: 0,
          stepGoal: 10000,
          activeMinutes: 0,
        };

        const nextScheduled = (cur.scheduledWorkouts ?? []).map((sw) =>
          sw.status === "scheduled" && sw.dateKey === todayKey && (sw.planId === inp.planId || sw.title === inp.title)
            ? { ...sw, status: "completed" as const, completedSessionId: sessionId }
            : sw,
        );

        set({
          inProgressWorkout: null,
          workoutSessions: deduplicateWorkoutSessions([completed, ...cur.workoutSessions]),
          scheduledWorkouts: nextScheduled,
          avatar: awardXp(25, cur.avatar),
          vitalsByDate: {
            ...map,
            [stamp]: {
              ...prevVitals,
              activeMinutes: (prevVitals.activeMinutes ?? 0) + Math.max(1, completed.minutes),
            },
          },
          events: pushEvent(cur.events, "WORKOUT_LOGGED", "workoutSession", sessionId),
          applicationEvents: pushAppEvent(cur.applicationEvents, "WorkoutCompleted", "workoutSession", sessionId, {
            blocksDone: completed.blocksDone,
            totalVolumeKg,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "workoutSession",
            entityId: sessionId,
            operation: "create",
          }),
        });
        return { sessionId, session: completed };
      },

      abandonInProgressWorkout: () => {
        const cur = get();
        if (!cur.inProgressWorkout) return;
        const abandonedId = cur.inProgressWorkout.id;
        set({
          inProgressWorkout: null,
          applicationEvents: pushAppEvent(cur.applicationEvents, "WorkoutAbandoned", "workoutSession", abandonedId),
        });
      },

      activateTrainingProgram: (programId, startDateKey) => {
        const cur = get();
        const found =
          (cur.trainingPrograms ?? []).find((p) => p.id === programId) ??
          STARTER_TRAINING_PROGRAMS.find((p) => p.id === programId);
        if (!found) return null;

        const dk = startDateKey ?? formatLocalDateKey(new Date());
        const activated: TrainingProgram = {
          ...found,
          status: "active",
          currentWeek: 1,
        };
        const existsInUserList = (cur.trainingPrograms ?? []).some((p) => p.id === programId);
        const nextPrograms = existsInUserList
          ? (cur.trainingPrograms ?? []).map((p) =>
              p.id === programId ? activated : p.status === "active" ? { ...p, status: "paused" as const } : p,
            )
          : [
              activated,
              ...(cur.trainingPrograms ?? []).map((p) =>
                p.status === "active" ? { ...p, status: "paused" as const } : p,
              ),
            ];

        const newCalendarEntries = buildProgramCalendarEntries(activated, dk, 2);
        const keptEntries = (cur.scheduledWorkouts ?? []).filter(
          (sw) => !(sw.programId === activated.id && sw.status === "scheduled" && sw.dateKey >= dk),
        );

        // Also promote Day 1 workout into an active workout plan so Today Session reflects it immediately
        const day1 = activated.workouts[0];
        let nextPlans = cur.workoutPlans;
        let nextActivePlanId = cur.activePlanId;
        if (day1) {
          const planId = uid("wp");
          const newPlan: WorkoutPlan = {
            id: planId,
            title: `${activated.name} · ${day1.title}`,
            focus: activated.category,
            minutes: day1.minutes,
            level: activated.difficulty,
            blocks: day1.blocks.map((b) => ({ ...b })),
            status: "active",
            source: "template",
            createdAt: new Date().toISOString(),
            adaptedNote: `Active training program (${activated.durationWeeks} weeks): ${activated.progressionRule}`,
          };
          nextPlans = [
            newPlan,
            ...cur.workoutPlans.map((p) => (p.status === "active" ? { ...p, status: "archived" as const } : p)),
          ];
          nextActivePlanId = planId;
        }

        set({
          trainingPrograms: nextPrograms,
          scheduledWorkouts: [...newCalendarEntries, ...keptEntries],
          workoutPlans: nextPlans,
          activePlanId: nextActivePlanId,
          events: pushEvent(cur.events, "PROGRAM_ACTIVATED", "trainingProgram", activated.id),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            "TrainingProgramAssigned",
            "trainingProgram",
            activated.id,
            { scheduledCount: newCalendarEntries.length },
          ),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "trainingProgram",
            entityId: activated.id,
            operation: "update",
          }),
        });
        return activated.id;
      },

      createCustomProgram: (program) => {
        const cur = get();
        const id = uid("prog-user");
        const created: TrainingProgram = {
          ...program,
          id,
          status: "catalog",
          currentWeek: 1,
          version: 1,
          source: "user",
          createdAt: new Date().toISOString(),
        };
        set({
          trainingPrograms: [created, ...(cur.trainingPrograms ?? [])],
          applicationEvents: pushAppEvent(cur.applicationEvents, "TrainingProgramUpdated", "trainingProgram", id),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "trainingProgram",
            entityId: id,
            operation: "create",
          }),
        });
        return id;
      },

      updateProgramStatus: (programId, status) => {
        const cur = get();
        set({
          trainingPrograms: (cur.trainingPrograms ?? []).map((p) =>
            p.id === programId ? { ...p, status } : p,
          ),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            status === "completed" ? "TrainingProgramCompleted" : "TrainingProgramUpdated",
            "trainingProgram",
            programId,
            { status },
          ),
        });
      },

      scheduleWorkout: (entry) => {
        const cur = get();
        const id = uid("sch");
        const record: ScheduledWorkout = { ...entry, id, status: "scheduled" };
        set({
          scheduledWorkouts: [record, ...(cur.scheduledWorkouts ?? [])],
          applicationEvents: pushAppEvent(cur.applicationEvents, "ReminderScheduled", "scheduledWorkout", id, {
            dateKey: entry.dateKey,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "scheduledWorkout",
            entityId: id,
            operation: "create",
          }),
        });
        return id;
      },

      rescheduleWorkout: (id, newDateKey) => {
        const cur = get();
        set({
          scheduledWorkouts: (cur.scheduledWorkouts ?? []).map((sw) =>
            sw.id === id ? { ...sw, dateKey: newDateKey, status: "scheduled" } : sw,
          ),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "scheduledWorkout",
            entityId: id,
            operation: "update",
          }),
        });
      },

      cancelScheduledWorkout: (id) => {
        const cur = get();
        set({
          scheduledWorkouts: (cur.scheduledWorkouts ?? []).map((sw) =>
            sw.id === id ? { ...sw, status: "cancelled" } : sw,
          ),
        });
      },

      addFitnessGoal: (goal) => {
        const cur = get();
        const id = uid("goal");
        const next: FitnessGoalRecord = { ...goal, id, status: "active" };
        set({
          fitnessGoals: [next, ...(cur.fitnessGoals ?? [])],
          applicationEvents: pushAppEvent(cur.applicationEvents, "FitnessGoalCreated", "fitnessGoal", id, {
            category: goal.category,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "fitnessGoal",
            entityId: id,
            operation: "create",
          }),
        });
        return id;
      },

      updateManualGoalProgress: (id, value) => {
        const cur = get();
        set({
          fitnessGoals: (cur.fitnessGoals ?? []).map((g) => {
            if (g.id !== id) return g;
            const safeVal = Math.max(0, value);
            const completed = safeVal >= g.targetValue;
            return {
              ...g,
              manualProgress: safeVal,
              status: completed ? "completed" : "active",
              completedAt: completed ? g.completedAt ?? new Date().toISOString() : undefined,
            };
          }),
        });
      },

      deleteFitnessGoal: (id) => {
        set({
          fitnessGoals: (get().fitnessGoals ?? []).filter((g) => g.id !== id),
        });
      },

      recordProgressionDecision: (decision) => {
        const cur = get();
        const record: ProgressionDecision = {
          ...decision,
          id: uid("pdec"),
          decidedAt: new Date().toISOString(),
        };
        set({
          progressionHistory: [record, ...(cur.progressionHistory ?? [])].slice(0, 80),
        });
      },

      toggleOfflineDownload: (entry) => {
        const cur = get();
        const existing = (cur.offlineDownloads ?? []).find(
          (d) => d.kind === entry.kind && d.refId === entry.refId,
        );
        if (existing) {
          set({
            offlineDownloads: (cur.offlineDownloads ?? []).filter((d) => d.id !== existing.id),
          });
          return;
        }
        const next: OfflineDownloadEntry = {
          ...entry,
          id: uid("dl"),
          status: "downloaded",
          downloadedAt: new Date().toISOString(),
          version: 1,
        };
        set({
          offlineDownloads: [next, ...(cur.offlineDownloads ?? [])],
        });
      },

      flushOfflineSyncQueue: () => {
        const cur = get();
        const pendingCount = (cur.syncQueue ?? []).filter((r) => r.status !== "synced").length;
        if (pendingCount === 0) return 0;
        const now = new Date().toISOString();
        set({
          workoutSessions: deduplicateWorkoutSessions(cur.workoutSessions),
          syncQueue: (cur.syncQueue ?? []).map((r) => ({
            ...r,
            status: "synced",
            serverModifiedAt: now,
          })),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            "SynchronizationCompleted",
            "syncQueue",
            uid("sync-batch"),
            { syncedRecords: pendingCount },
          ),
        });
        return pendingCount;
      },

      logWorkout: (session) => {
        const id = uid("ws");
        const cur = get();
        const key = todayStamp();
        const map = cur.vitalsByDate ?? {};
        const prev = map[key] ?? { date: key, waterMl: 0, waterGoalMl: 2500, steps: 0, stepGoal: 10000, activeMinutes: 0 };
        set({
          workoutSessions: deduplicateWorkoutSessions([{ ...session, id }, ...cur.workoutSessions]),
          avatar: awardXp(20, cur.avatar),
          vitalsByDate: {
            ...map,
            [key]: { ...prev, activeMinutes: (prev.activeMinutes ?? 0) + Math.max(1, Math.round(session.minutes)) },
          },
          events: pushEvent(cur.events, "WORKOUT_LOGGED", "workoutSession", id),
          applicationEvents: pushAppEvent(cur.applicationEvents, "WorkoutCompleted", "workoutSession", id),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "workoutSession",
            entityId: id,
            operation: "create",
          }),
        });
        return id;
      },

      rateWorkout: (id, difficulty) =>
        set({
          workoutSessions: get().workoutSessions.map((s) => (s.id === id ? { ...s, difficulty } : s)),
          events: pushEvent(get().events, "WORKOUT_RATED", "workoutSession", id),
        }),

      logRun: (session) => {
        const id = uid("rs");
        const cur = get();
        const key = todayStamp();
        const map = cur.vitalsByDate ?? {};
        const prev = map[key] ?? { date: key, waterMl: 0, waterGoalMl: 2500, steps: 0, stepGoal: 10000, activeMinutes: 0 };
        const sport = getSportDefinition(session.sportType ?? session.activityType ?? "outdoor_run");
        const extraSteps =
          sport.category === "cycling" || sport.category === "swimming"
            ? 0
            : Math.round(Math.max(0, session.distanceKm) * (sport.category === "walking" || sport.category === "outdoor_trail" ? 1400 : 1280));

        // Automatically accumulate mileage on assigned or default shoe/bike
        const targetShoeId =
          session.shoeId ??
          (sport.category === "running" || sport.category === "walking"
            ? (cur.runningShoes ?? []).find((sh) => sh.isDefault && !sh.retired)?.id
            : undefined);
        const nextShoes = (cur.runningShoes ?? []).map((sh) =>
          sh.id === targetShoeId
            ? { ...sh, loggedKm: Math.round((sh.loggedKm + Math.max(0, session.distanceKm)) * 100) / 100 }
            : sh,
        );

        const targetBikeId =
          session.bikeId ??
          (sport.category === "cycling" ? (cur.bicycles ?? []).find((b) => b.isDefault)?.id : undefined);
        const nextBikes = (cur.bicycles ?? []).map((b) =>
          b.id === targetBikeId
            ? {
                ...b,
                totalKm: Math.round((b.totalKm + Math.max(0, session.distanceKm)) * 100) / 100,
                components: b.components.map((c) => ({
                  ...c,
                  loggedKm: Math.round((c.loggedKm + Math.max(0, session.distanceKm)) * 100) / 100,
                })),
              }
            : b,
        );

        set({
          runSessions: [
            {
              ...session,
              id,
              sportType: sport.id,
              activityType: session.activityType ?? sport.legacyKind,
              shoeId: targetShoeId,
              bikeId: targetBikeId,
            },
            ...cur.runSessions,
          ],
          runningShoes: nextShoes,
          bicycles: nextBikes,
          avatar: awardXp(15, cur.avatar),
          vitalsByDate: {
            ...map,
            [key]: {
              ...prev,
              steps: (prev.steps ?? 0) + extraSteps,
              activeMinutes: (prev.activeMinutes ?? 0) + Math.max(1, Math.round(session.durationMin)),
            },
          },
          events: pushEvent(cur.events, "RUN_LOGGED", "runSession", id),
          applicationEvents: pushAppEvent(cur.applicationEvents, "ActivityStarted", "activitySession", id, {
            sportType: sport.id,
            distanceKm: session.distanceKm,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "activitySession",
            entityId: id,
            operation: "create",
          }),
        });
        return id;
      },

      addGroceryScan: (scan) => {
        const id = uid("gs");
        set({
          groceryScans: [
            { ...scan, id, scannedAt: new Date().toISOString() },
            ...get().groceryScans,
          ],
          events: pushEvent(get().events, "GROCERIES_SCANNED", "groceryScan", id),
        });
        return id;
      },

      saveMealPlan: (plan) => {
        const id = uid("mp");
        set({
          mealPlans: [{ ...plan, id }, ...get().mealPlans],
          events: pushEvent(get().events, "MEAL_PLAN_SAVED", "mealPlan", id),
        });
        return id;
      },

      logFood: (entry) => {
        const id = uid("fl");
        const cur = get();
        set({
          foodLog: [{ ...entry, id }, ...(cur.foodLog ?? [])],
          events: pushEvent(cur.events, "FOOD_LOGGED", "foodEntry", id),
        });
        return id;
      },

      deleteFood: (id) =>
        set({
          foodLog: (get().foodLog ?? []).filter((f) => f.id !== id),
        }),

      addWater: (deltaMl, date) => {
        const key = date ?? todayStamp();
        const cur = get();
        const map = cur.vitalsByDate ?? {};
        const prev = map[key] ?? { date: key, waterMl: 0, waterGoalMl: 2500 };
        const nextMl = Math.max(0, Math.min(8000, prev.waterMl + deltaMl));
        set({
          vitalsByDate: {
            ...map,
            [key]: { ...prev, waterMl: nextMl },
          },
        });
      },

      setSleepHours: (hours, date) => {
        const key = date ?? todayStamp();
        const cur = get();
        const map = cur.vitalsByDate ?? {};
        const prev = map[key] ?? { date: key, waterMl: 0, waterGoalMl: 2500 };
        set({
          vitalsByDate: {
            ...map,
            [key]: { ...prev, sleepHours: Math.max(0, Math.min(16, hours)) },
          },
        });
      },

      addSteps: (deltaSteps, date) => {
        const key = date ?? todayStamp();
        const cur = get();
        const map = cur.vitalsByDate ?? {};
        const prev = map[key] ?? { date: key, waterMl: 0, waterGoalMl: 2500, steps: 0, stepGoal: 10000, activeMinutes: 0 };
        const nextSteps = Math.max(0, Math.min(100_000, (prev.steps ?? 0) + Math.round(deltaSteps)));
        set({
          vitalsByDate: {
            ...map,
            [key]: { ...prev, steps: nextSteps, stepGoal: prev.stepGoal ?? 10000 },
          },
        });
      },

      setStepGoal: (goal, date) => {
        const key = date ?? todayStamp();
        const cur = get();
        const map = cur.vitalsByDate ?? {};
        const prev = map[key] ?? { date: key, waterMl: 0, waterGoalMl: 2500, steps: 0, stepGoal: 10000, activeMinutes: 0 };
        set({
          vitalsByDate: {
            ...map,
            [key]: { ...prev, stepGoal: Math.max(1000, Math.min(50_000, Math.round(goal))) },
          },
        });
      },

      logWeight: (weightKg, note) => {
        const id = uid("wt");
        const cur = get();
        const rounded = Math.round(weightKg * 10) / 10;
        set({
          weightLog: [
            ...(cur.weightLog ?? []),
            { id, date: new Date().toISOString(), weightKg: rounded, note: note?.trim() || undefined },
          ],
          profile: { ...cur.profile, weightKg: rounded },
          events: pushEvent(cur.events, "WEIGHT_LOGGED", "weightEntry", id),
        });
        return id;
      },

      deleteWeight: (id) =>
        set({
          weightLog: (get().weightLog ?? []).filter((w) => w.id !== id),
        }),

      saveRunPlan: (plan) => {
        const id = uid("rp");
        set({
          runPlans: [{ ...plan, id, createdAt: new Date().toISOString() }, ...get().runPlans],
          events: pushEvent(get().events, "RUN_PLAN_SAVED", "runPlan", id),
        });
        return id;
      },

      activateRunPlan: (id) =>
        set({
          runPlans: get().runPlans.map((p) =>
            p.id === id ? { ...p, status: "active" } : p.status === "active" ? { ...p, status: "done" } : p,
          ),
          activeRunPlanId: id,
          events: pushEvent(get().events, "RUN_PLAN_ACTIVATED", "runPlan", id),
        }),

      advanceRunWeek: (id) =>
        set({
          runPlans: get().runPlans.map((p) =>
            p.id === id ? { ...p, currentWeek: Math.min(p.currentWeek + 1, p.weeks.length) } : p,
          ),
        }),

      dismissNudge: (id) =>
        set({ nudges: get().nudges.map((n) => (n.id === id ? { ...n, dismissed: true } : n)) }),

      addNudge: (nudge) =>
        set({
          nudges: [{ ...nudge, id: uid("ng"), createdAt: new Date().toISOString() }, ...get().nudges].slice(0, 20),
        }),

      addCustomExercise: (ex) => {
        const id = uid("cx");
        set({
          customExercises: [{ ...ex, id }, ...(get().customExercises ?? [])],
          events: pushEvent(get().events, "CUSTOM_EXERCISE_ADDED", "exercise", id),
        });
        return id;
      },

      addReminder: (rem) => {
        const id = uid("rem");
        set({
          reminders: [{ ...rem, id, createdAt: new Date().toISOString() }, ...(get().reminders ?? [])],
        });
        return id;
      },

      toggleReminder: (id) =>
        set({
          reminders: (get().reminders ?? []).map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
        }),

      snoozeReminder: (id, minutes) =>
        set({
          reminders: (get().reminders ?? []).map((r) =>
            r.id === id ? { ...r, snoozedUntilMs: Date.now() + minutes * 60_000 } : r,
          ),
        }),

      deleteReminder: (id) =>
        set({
          reminders: (get().reminders ?? []).filter((r) => r.id !== id),
        }),

      startActiveSession: (session) =>
        set({
          activeSession: {
            ...session,
            id: uid("act"),
            status: "active",
            startedAtMs: Date.now(),
            pausedAccumulatedMs: 0,
          },
        }),

      pauseActiveSession: () => {
        const cur = get().activeSession;
        if (!cur || cur.status === "paused") return;
        set({ activeSession: { ...cur, status: "paused", pausedAtMs: Date.now() } });
      },

      resumeActiveSession: () => {
        const cur = get().activeSession;
        if (!cur || cur.status !== "paused") return;
        const delta = cur.pausedAtMs ? Math.max(0, Date.now() - cur.pausedAtMs) : 0;
        set({
          activeSession: {
            ...cur,
            status: "active",
            pausedAccumulatedMs: cur.pausedAccumulatedMs + delta,
            pausedAtMs: undefined,
          },
        });
      },

      endActiveSession: () => set({ activeSession: null }),

      toggleClientConsent: (clientId, category) => {
        const cur = get();
        const target = (cur.trainerClients ?? []).find((c) => c.id === clientId);
        if (!target) return;
        const nextVal = !target.consents[category];
        set({
          trainerClients: (cur.trainerClients ?? []).map((c) =>
            c.id === clientId ? { ...c, consents: { ...c.consents, [category]: nextVal } } : c,
          ),
          auditLog: [
            {
              id: uid("aud"),
              at: new Date().toISOString(),
              actorRole: cur.settings.role ?? "athlete",
              action: nextVal ? "CONSENT_GRANTED" : "CONSENT_REVOKED",
              target: target.label,
              detail: `${category.toUpperCase()} sharing ${nextVal ? "enabled" : "revoked immediately"}.`,
            },
            ...(cur.auditLog ?? []),
          ].slice(0, 60),
        });
      },

      assignPlanToClient: (clientId, planTitle) => {
        const cur = get();
        const target = (cur.trainerClients ?? []).find((c) => c.id === clientId);
        if (!target) return;
        set({
          trainerClients: (cur.trainerClients ?? []).map((c) =>
            c.id === clientId ? { ...c, assignedPlanTitle: planTitle } : c,
          ),
          auditLog: [
            {
              id: uid("aud"),
              at: new Date().toISOString(),
              actorRole: cur.settings.role ?? "coach",
              action: "PLAN_ASSIGNED",
              target: target.label,
              detail: `Assigned "${planTitle}" (pending client acceptance).`,
            },
            ...(cur.auditLog ?? []),
          ].slice(0, 60),
        });
      },

      addTrainerClient: (label, goal) => {
        const id = uid("cli");
        const cur = get();
        const nextClient: TrainerClientRecord = {
          id,
          label,
          isSyntheticSample: true,
          goal,
          consents: { workouts: true, routes: false, nutrition: false, clips: false },
          notes: "Created locally; all sensitive categories default to private until client grants consent.",
          recentWorkoutCount: 0,
          recentRouteKm: 0,
          dailyProteinAvgG: 0,
          sharedClipsCount: 0,
        };
        set({
          trainerClients: [nextClient, ...(cur.trainerClients ?? [])],
          auditLog: [
            {
              id: uid("aud"),
              at: new Date().toISOString(),
              actorRole: cur.settings.role ?? "coach",
              action: "CLIENT_INVITED",
              target: label,
              detail: "Invited with privacy-first defaults (only workouts granted).",
            },
            ...(cur.auditLog ?? []),
          ].slice(0, 60),
        });
        return id;
      },

      completeAcademyCourse: (courseId) => {
        const cur = get();
        if ((cur.academyCompletedIds ?? []).includes(courseId)) return;
        set({
          academyCompletedIds: [...(cur.academyCompletedIds ?? []), courseId],
          avatar: awardXp(25, cur.avatar),
          events: pushEvent(cur.events, "ACADEMY_COURSE_COMPLETED", "course", courseId),
        });
      },

      toggleChallengeJoin: (challengeId) =>
        set({
          challenges: (get().challenges ?? []).map((ch) =>
            ch.id === challengeId
              ? {
                  ...ch,
                  joined: !ch.joined,
                  participantsCount: ch.joined ? Math.max(1, ch.participantsCount - 1) : ch.participantsCount + 1,
                }
              : ch,
          ),
        }),

      reportContent: (targetId, reason) =>
        set({
          contentReports: [
            { id: uid("rep"), at: new Date().toISOString(), targetId, reason, status: "queued" },
            ...(get().contentReports ?? []),
          ],
          auditLog: [
            {
              id: uid("aud"),
              at: new Date().toISOString(),
              actorRole: get().settings.role ?? "athlete",
              action: "CONTENT_REPORTED",
              target: targetId,
              detail: reason,
            },
            ...(get().auditLog ?? []),
          ].slice(0, 60),
        }),

      setInProgressActivity: (session) => set({ inProgressActivity: session }),

      saveRoute: (route) => {
        const id = uid("rt");
        const cur = get();
        const record: SavedRouteRecord = { ...route, id, createdAt: new Date().toISOString() };
        set({
          savedRoutes: [record, ...(cur.savedRoutes ?? [])],
          applicationEvents: pushAppEvent(cur.applicationEvents, "RouteSaved", "savedRoute", id, {
            distanceKm: route.distanceKm,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "savedRoute",
            entityId: id,
            operation: "create",
          }),
        });
        return id;
      },

      updateRoute: (id, patch) => {
        set({
          savedRoutes: (get().savedRoutes ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
        });
      },

      deleteRoute: (id) => {
        set({
          savedRoutes: (get().savedRoutes ?? []).filter((r) => r.id !== id),
        });
      },

      reverseRoute: (id) => {
        const cur = get();
        const src = (cur.savedRoutes ?? []).find((r) => r.id === id);
        if (!src) return null;
        const newId = uid("rt");
        const reversed: SavedRouteRecord = {
          ...src,
          id: newId,
          name: `${src.name} (Reversed)`,
          points: [...src.points].reverse(),
          createdAt: new Date().toISOString(),
        };
        set({ savedRoutes: [reversed, ...(cur.savedRoutes ?? [])] });
        return newId;
      },

      saveFitnessLocation: (loc) => {
        const id = uid("loc");
        const record: FitnessLocationProfile = { ...loc, id, createdAt: new Date().toISOString() };
        set({ fitnessLocations: [record, ...(get().fitnessLocations ?? [])] });
        return id;
      },

      deleteFitnessLocation: (id) => {
        set({ fitnessLocations: (get().fitnessLocations ?? []).filter((l) => l.id !== id) });
      },

      addActivitySegment: (seg) => {
        const id = uid("seg");
        const cur = get();
        const record: ActivitySegment = { ...seg, id, createdAt: new Date().toISOString() };
        set({
          activitySegments: [record, ...(cur.activitySegments ?? [])],
          syncQueue: enqueueSyncRecord(cur.syncQueue ?? [], {
            entityType: "activitySegment",
            entityId: id,
            operation: "create",
          }),
        });
        return id;
      },

      deleteActivitySegment: (id) => {
        set({ activitySegments: (get().activitySegments ?? []).filter((s) => s.id !== id) });
      },

      addPrivacyZone: (zone) => {
        const id = uid("pz");
        set({ privacyZones: [{ ...zone, id }, ...(get().privacyZones ?? [])] });
        return id;
      },

      deletePrivacyZone: (id) => {
        set({ privacyZones: (get().privacyZones ?? []).filter((z) => z.id !== id) });
      },

      addRaceGoal: (goal) => {
        const id = uid("race");
        set({ raceGoals: [{ ...goal, id }, ...(get().raceGoals ?? [])] });
        return id;
      },

      toggleRaceChecklistItem: (goalId, index) => {
        set({
          raceGoals: (get().raceGoals ?? []).map((g) =>
            g.id === goalId
              ? {
                  ...g,
                  checklist: g.checklist.map((item, idx) =>
                    idx === index ? { ...item, done: !item.done } : item,
                  ),
                }
              : g,
          ),
        });
      },

      deleteRaceGoal: (id) => {
        set({ raceGoals: (get().raceGoals ?? []).filter((g) => g.id !== id) });
      },

      addRunningShoe: (shoe) => {
        const id = uid("shoe");
        const cur = get();
        const prev = (cur.runningShoes ?? []).map((s) =>
          shoe.isDefault ? { ...s, isDefault: false } : s,
        );
        set({ runningShoes: [{ ...shoe, id }, ...prev] });
        return id;
      },

      retireRunningShoe: (id) => {
        set({
          runningShoes: (get().runningShoes ?? []).map((s) =>
            s.id === id ? { ...s, retired: !s.retired, isDefault: false } : s,
          ),
        });
      },

      addBicycle: (bike) => {
        const id = uid("bike");
        const cur = get();
        const prev = (cur.bicycles ?? []).map((b) => (bike.isDefault ? { ...b, isDefault: false } : b));
        set({ bicycles: [{ ...bike, id }, ...prev] });
        return id;
      },

      serviceBikeComponent: (bikeId, componentId) => {
        const stamp = todayStamp();
        set({
          bicycles: (get().bicycles ?? []).map((b) =>
            b.id === bikeId
              ? {
                  ...b,
                  components: b.components.map((c) =>
                    c.id === componentId ? { ...c, loggedKm: 0, lastServicedDateKey: stamp } : c,
                  ),
                }
              : b,
          ),
        });
      },

      addTrustedContact: (contact) => {
        const id = uid("tc");
        set({ trustedContacts: [{ ...contact, id }, ...(get().trustedContacts ?? [])] });
        return id;
      },

      deleteTrustedContact: (id) => {
        set({ trustedContacts: (get().trustedContacts ?? []).filter((c) => c.id !== id) });
      },

      startLiveTrackingShare: (input) => {
        const cur = get();
        const share = createLiveShareSession({ ...input, id: uid("live") });
        set({
          liveTrackingShares: [share, ...(cur.liveTrackingShares ?? [])].slice(0, 20),
          applicationEvents: pushAppEvent(cur.applicationEvents, "LiveTrackingStarted", "liveShare", share.id, {
            contacts: input.trustedContactIds.length,
          }),
        });
        return share;
      },

      revokeLiveTrackingShare: (id) => {
        set({
          liveTrackingShares: (get().liveTrackingShares ?? []).map((s) =>
            s.id === id ? revokeLiveShareSession(s) : s,
          ),
        });
      },

      triggerLiveShareCheckIn: (id) => {
        const now = Date.now();
        set({
          liveTrackingShares: (get().liveTrackingShares ?? []).map((s) =>
            s.id === id ? { ...s, lastCheckInAtMs: now, lastHeartbeatAtMs: now } : s,
          ),
        });
      },

      toggleHealthConnectPermission: (dataType, direction) => {
        set({
          healthConnectPermissions: (get().healthConnectPermissions ?? []).map((entry) =>
            entry.dataType === dataType
              ? {
                  ...entry,
                  readGranted: direction === "read" ? !entry.readGranted : entry.readGranted,
                  writeGranted: direction === "write" ? !entry.writeGranted : entry.writeGranted,
                }
              : entry,
          ),
        });
      },

      upsertConnectedBleDevice: (device) => {
        const cur = get();
        const list = cur.connectedBleDevices ?? [];
        const exists = list.some((d) => d.id === device.id);
        set({
          connectedBleDevices: exists
            ? list.map((d) => (d.id === device.id ? device : d))
            : [device, ...list],
          applicationEvents: pushAppEvent(cur.applicationEvents, "SensorConnected", "bleDevice", device.id, {
            kind: device.kind,
          }),
        });
      },

      removeConnectedBleDevice: (id) => {
        set({
          connectedBleDevices: (get().connectedBleDevices ?? []).filter((d) => d.id !== id),
        });
      },

      updateHrZoneConfig: (patch) => {
        const cur = get();
        set({
          hrZoneConfig: {
            mode: cur.hrZoneConfig?.mode ?? "age_estimated",
            maxHrBpm: cur.hrZoneConfig?.maxHrBpm ?? 188,
            restingHrBpm: cur.hrZoneConfig?.restingHrBpm ?? 60,
            ...patch,
          },
        });
      },

      wipeAllData: async () => {
        await clearMediaVault();
        const blank = createSeed();
        set({
          ...blank,
          workoutSessions: [],
          inProgressWorkout: null,
          inProgressActivity: null,
          runSessions: [],
          savedRoutes: [],
          fitnessLocations: [],
          activitySegments: [],
          privacyZones: [],
          raceGoals: [],
          runningShoes: [],
          bicycles: [],
          trustedContacts: [],
          liveTrackingShares: [],
          connectedBleDevices: [],
          foodLog: [],
          weightLog: [],
          groceryScans: [],
          mealPlans: [],
          customExercises: [],
          favoriteExerciseIds: [],
          recentExerciseIds: [],
          trainingPrograms: [],
          scheduledWorkouts: [],
          fitnessGoals: [],
          progressionHistory: [],
          offlineDownloads: [],
          syncQueue: [],
          applicationEvents: [],
          videoProjects: [],
          trainerBrandingPresets: [],
          teleprompterScripts: [],
          poseAnalysisReports: [],
          videoAnnotations: [],
          videoComparisons: [],
          trainerVideoSubmissions: [],
          mediaAccessGrants: [],
          progressJournalEntries: [],
          equipmentScans: [],
          virtualAssetDownloads: [],
          digitalTwinSnapshots: [],
          bodyMeasurements: [],
          multiplayerRooms: [],
          virtualClassesCompletedCount: 0,
          aiConsent: { ...DEFAULT_AI_CONSENT },
          aiMemories: [],
          aiConversation: [],
          aiProposals: [],
          aiAuditTrail: [],
          aiUsageRecords: [],
          biometricReadings: [],
          wellnessCheckIns: [],
          customFoods: [],
          recipes: [],
          pantryItems: [],
          groceryList: [],
          hydrationLog: [],
          fitnessExperiments: [],
          fitnessJournal: [],
          fitnessHabits: [],
          reminders: [],
          activeSession: null,
          academyCompletedIds: [],
          contentReports: [],
          auditLog: [],
          avatar: { xp: 0, stage: "spark" },
          hydrated: true,
          todayStamp: todayStamp(),
        });
      },

      upsertVideoProject: (project) => {
        const cur = get();
        const existing = (cur.videoProjects ?? []).some((p) => p.id === project.id);
        set({
          videoProjects: existing
            ? (cur.videoProjects ?? []).map((p) => (p.id === project.id ? project : p))
            : [project, ...(cur.videoProjects ?? [])].slice(0, 40),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "videoProject",
            entityId: project.id,
            operation: existing ? "update" : "create",
            ownerId: cur.ownerId,
          }),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            existing ? "VideoProjectUpdated" : "VideoProjectCreated",
            "videoProject",
            project.id,
            { clipCount: project.clips.length },
          ),
        });
        return project.id;
      },

      deleteVideoProject: (id) => {
        const cur = get();
        set({
          videoProjects: (cur.videoProjects ?? []).filter((p) => p.id !== id),
        });
      },

      saveTrainerBrandingPreset: (preset) => {
        const cur = get();
        const list = cur.trainerBrandingPresets ?? [];
        const exists = list.some((b) => b.id === preset.id);
        set({
          trainerBrandingPresets: exists
            ? list.map((b) => (b.id === preset.id ? preset : b))
            : [preset, ...list].slice(0, 12),
        });
      },

      saveTeleprompterScript: (script) => {
        const cur = get();
        const list = cur.teleprompterScripts ?? [];
        const exists = list.some((t) => t.id === script.id);
        set({
          teleprompterScripts: exists
            ? list.map((t) => (t.id === script.id ? script : t))
            : [script, ...list].slice(0, 20),
        });
      },

      addPoseAnalysisReport: (report) => {
        const cur = get();
        set({
          poseAnalysisReports: [report, ...(cur.poseAnalysisReports ?? [])].slice(0, 40),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "poseAnalysisReport",
            entityId: report.id,
            operation: "create",
            ownerId: cur.ownerId,
          }),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            report.suspended ? "PoseAnalysisFailed" : "PoseAnalysisCompleted",
            "poseAnalysisReport",
            report.id,
            { exerciseId: report.exerciseId, detectedReps: report.detectedRepCount, suspended: report.suspended },
          ),
        });
        return report.id;
      },

      correctPoseReportReps: (reportId, input) => {
        const cur = get();
        set({
          poseAnalysisReports: (cur.poseAnalysisReports ?? []).map((r) =>
            r.id === reportId ? applyUserRepCorrection(r, input) : r,
          ),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            "RepetitionCorrected",
            "poseAnalysisReport",
            reportId,
            { correctedReps: input.correctedReps },
          ),
        });
      },

      addVideoAnnotation: (ann) => {
        const cur = get();
        set({
          videoAnnotations: [ann, ...(cur.videoAnnotations ?? [])].slice(0, 120),
        });
      },

      deleteVideoAnnotation: (id) => {
        const cur = get();
        set({
          videoAnnotations: (cur.videoAnnotations ?? []).filter((a) => a.id !== id),
        });
      },

      saveVideoComparison: (comp) => {
        const cur = get();
        set({
          videoComparisons: [comp, ...(cur.videoComparisons ?? [])].slice(0, 20),
        });
      },

      submitTrainerVideo: (input) => {
        if (!input.explicitConsent) {
          return {
            ok: false,
            reason: "Explicit athlete consent is required before granting a trainer access to private video.",
          };
        }
        const cur = get();
        const ownerId = cur.ownerId ?? "local-athlete";
        const trainerId = input.trainerId ?? "coach-demo-1";
        const grant = createMediaAccessGrant({
          mediaId: input.mediaId,
          ownerId,
          granteeId: trainerId,
          granteeRole: "coach",
          purpose: "form_review",
          ttlHours: 168,
        });
        const submission: TrainerVideoSubmission = {
          id: uid("tsub"),
          clientId: ownerId,
          trainerId,
          mediaId: input.mediaId,
          exerciseId: input.exerciseId,
          exerciseName: input.exerciseName,
          explicitClientConsentGranted: true,
          consentGrantId: grant.id,
          status: "submitted",
          clientNotes: input.clientNotes.trim(),
          feedbackItems: [],
          submittedAt: new Date().toISOString(),
        };
        set({
          mediaAccessGrants: [grant, ...(cur.mediaAccessGrants ?? [])].slice(0, 60),
          trainerVideoSubmissions: [submission, ...(cur.trainerVideoSubmissions ?? [])].slice(0, 40),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            "TrainerVideoSubmitted",
            "trainerVideoSubmission",
            submission.id,
            { exerciseId: input.exerciseId },
          ),
        });
        return { ok: true, submissionId: submission.id };
      },

      addTrainerVideoFeedback: (submissionId, item) => {
        const cur = get();
        const fullItem: TrainerVideoFeedbackItem = {
          ...item,
          id: uid("tfb"),
          createdAt: new Date().toISOString(),
        };
        set({
          trainerVideoSubmissions: (cur.trainerVideoSubmissions ?? []).map((s) =>
            s.id === submissionId
              ? { ...s, status: "reviewed", feedbackItems: [...s.feedbackItems, fullItem] }
              : s,
          ),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            "TrainerFeedbackReceived",
            "trainerVideoSubmission",
            submissionId,
            { timestampSec: item.timestampSec },
          ),
        });
      },

      revokeMediaAccessGrant: (grantId) => {
        const cur = get();
        const nowIso = new Date().toISOString();
        set({
          mediaAccessGrants: (cur.mediaAccessGrants ?? []).map((g) =>
            g.id === grantId ? { ...g, revokedAtIso: nowIso } : g,
          ),
          trainerVideoSubmissions: (cur.trainerVideoSubmissions ?? []).map((s) =>
            s.consentGrantId === grantId ? { ...s, status: "revoked" } : s,
          ),
        });
      },

      addProgressJournalEntry: (entry) => {
        const id = uid("prog");
        const cur = get();
        set({
          progressJournalEntries: [{ ...entry, id }, ...(cur.progressJournalEntries ?? [])].slice(0, 60),
        });
        return id;
      },

      recordEquipmentScan: (scan) => {
        const id = uid("eqscan");
        const cur = get();
        const full: EquipmentScanRecord = {
          ...scan,
          id,
          scannedAt: new Date().toISOString(),
        };
        set({
          equipmentScans: [full, ...(cur.equipmentScans ?? [])].slice(0, 30),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            "EquipmentScanCompleted",
            "equipmentScan",
            id,
            { confirmedCount: scan.confirmedItemIds.length },
          ),
        });
        return id;
      },

      recordMediaApplicationEvent: (type, entityType, entityId, metadata) => {
        const cur = get();
        set({
          applicationEvents: pushAppEvent(cur.applicationEvents, type, entityType, entityId, metadata),
        });
      },

      updateVirtualFitness: (patch) => {
        const cur = get();
        const prev: VirtualFitnessPrefs = cur.virtualFitness ?? {
          selectedTrainerAvatarId: "vav-03-hiit",
          selectedVisualStyle: "cartoon_3d",
          selectedPersonalityId: "energetic",
          selectedVoiceId: "voice-en-energetic",
          selectedEnvironmentId: "env-modern-gym",
          timeOfDay: "day",
          instructionMode: "guided_workout",
          graphicsProfile: "medium",
          captionsEnabled: true,
          ttsEnabled: false,
          mirrorView: false,
          showMuscleHighlights: false,
          gamificationEnabled: true,
          smartTrainerSafety: { ...DEFAULT_SMART_TRAINER_SAFETY },
          tvLandscapeMode: false,
        };
        const next = { ...prev, ...patch };
        let appEvents = cur.applicationEvents;
        if (patch.selectedTrainerAvatarId && patch.selectedTrainerAvatarId !== prev.selectedTrainerAvatarId) {
          appEvents = pushAppEvent(appEvents, "AvatarSelected", "virtualAvatar", patch.selectedTrainerAvatarId);
        }
        if (patch.selectedEnvironmentId && patch.selectedEnvironmentId !== prev.selectedEnvironmentId) {
          appEvents = pushAppEvent(appEvents, "VirtualEnvironmentLoaded", "virtualEnvironment", patch.selectedEnvironmentId);
        }
        set({
          virtualFitness: next,
          applicationEvents: appEvents,
        });
      },

      updatePersonalAvatar: (patch) => {
        const cur = get();
        const prev = cur.personalAvatar ?? createDefaultPersonalAvatar("vav-03-hiit", new Date().toISOString());
        const next: PersonalAvatarProfile = {
          ...prev,
          ...patch,
          appearance: patch.appearance ? { ...prev.appearance, ...patch.appearance } : prev.appearance,
          updatedAtIso: new Date().toISOString(),
        };
        set({
          personalAvatar: next,
          applicationEvents: pushAppEvent(cur.applicationEvents, "AvatarCustomized", "personalAvatar", next.id),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "personalAvatar",
            entityId: next.id,
            operation: "update",
            ownerId: cur.ownerId,
          }),
        });
      },

      toggleVirtualAssetDownload: (assetId, kind) => {
        const cur = get();
        const list = cur.virtualAssetDownloads ?? [];
        const existing = list.find((d) => d.assetId === assetId);
        if (existing) {
          if (existing.status === "bundled") return; // Bundled offline assets cannot be broken
          set({
            virtualAssetDownloads: list.filter((d) => d.assetId !== assetId),
          });
          return;
        }
        const nowIso = new Date().toISOString();
        let rec: VirtualAssetDownloadRecord;
        if (kind === "avatar") {
          const av = VIRTUAL_AVATAR_LIBRARY.find((a) => a.id === assetId);
          if (!av) return;
          const validation = validateAvatarAsset(av);
          rec = {
            assetId: av.id,
            kind: "avatar",
            name: av.name,
            version: av.assetVersion,
            sizeKb: av.assetSizeKb,
            status: validation.valid ? "downloaded" : "failed",
            progressPct: validation.valid ? 100 : 0,
            integrityHash: validation.integrityHash,
            updatedAtIso: nowIso,
          };
        } else {
          const env = VIRTUAL_ENVIRONMENTS.find((e) => e.id === assetId);
          if (!env) return;
          rec = {
            assetId: env.id,
            kind: "environment",
            name: env.name,
            version: "1.0.0",
            sizeKb: env.assetSizeKb,
            status: "downloaded",
            progressPct: 100,
            integrityHash: `fnv1a-${env.id}`,
            updatedAtIso: nowIso,
          };
        }
        set({
          virtualAssetDownloads: [rec, ...list],
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            rec.status === "downloaded" ? "AvatarDownloadCompleted" : "AvatarDownloadFailed",
            kind,
            assetId,
            { sizeKb: rec.sizeKb },
          ),
        });
      },

      captureDigitalTwinSnapshot: () => {
        const cur = get();
        const snap = buildDigitalFitnessTwinSnapshot({
          id: uid("twin"),
          capturedAtIso: new Date().toISOString(),
          profile: cur.profile,
          workoutSessions: cur.workoutSessions,
          runSessions: cur.runSessions,
          weightLog: cur.weightLog ?? [],
          fitnessGoals: cur.fitnessGoals ?? [],
          poseReports: cur.poseAnalysisReports ?? [],
          exerciseMuscleLookup: (exId) => exerciseKnowledgeById.get(exId)?.muscles ?? ["full"],
        });
        set({
          digitalTwinSnapshots: [snap, ...(cur.digitalTwinSnapshots ?? [])].slice(0, 30),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            "DigitalTwinSnapshotCreated",
            "digitalTwinSnapshot",
            snap.id,
            { workouts: snap.workoutsCompletedCount, runKm: snap.totalRunDistanceKm },
          ),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "digitalTwinSnapshot",
            entityId: snap.id,
            operation: "create",
            ownerId: cur.ownerId,
          }),
        });
        return snap;
      },

      deleteDigitalTwinSnapshot: (id) => {
        set({
          digitalTwinSnapshots: (get().digitalTwinSnapshots ?? []).filter((s) => s.id !== id),
        });
      },

      addBodyMeasurement: (record) => {
        const cur = get();
        set({
          bodyMeasurements: [record, ...(cur.bodyMeasurements ?? [])].slice(0, 40),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            record.method === "camera_silhouette_estimate" ? "BodyScanCompleted" : "DigitalTwinSnapshotCreated",
            "bodyMeasurement",
            record.id,
            { method: record.method },
          ),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "bodyMeasurement",
            entityId: record.id,
            operation: "create",
            ownerId: cur.ownerId,
          }),
        });
      },

      deleteBodyMeasurement: (id) => {
        set({
          bodyMeasurements: (get().bodyMeasurements ?? []).filter((m) => m.id !== id),
        });
      },

      completeVirtualClassSession: (classId, title, minutes) => {
        const cur = get();
        set({
          virtualClassesCompletedCount: (cur.virtualClassesCompletedCount ?? 0) + 1,
          avatar: awardXp(25, cur.avatar),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            "VirtualGroupWorkoutCompleted",
            "virtualClass",
            classId,
            { title, minutes },
          ),
        });
      },

      upsertMultiplayerRoom: (room) => {
        const cur = get();
        const list = cur.multiplayerRooms ?? [];
        const exists = list.some((r) => r.roomId === room.roomId);
        set({
          multiplayerRooms: exists
            ? list.map((r) => (r.roomId === room.roomId ? room : r))
            : [room, ...list].slice(0, 10),
          applicationEvents: exists
            ? cur.applicationEvents
            : pushAppEvent(cur.applicationEvents, "MultiplayerSessionCreated", "multiplayerRoom", room.roomId, {
                inviteCode: room.inviteCode,
              }),
        });
      },

      removeMultiplayerRoom: (roomId) => {
        const cur = get();
        set({
          multiplayerRooms: (cur.multiplayerRooms ?? []).filter((r) => r.roomId !== roomId),
          applicationEvents: pushAppEvent(cur.applicationEvents, "MultiplayerSessionEnded", "multiplayerRoom", roomId),
        });
      },

      updateAiConsent: (patch) => {
        const cur = get();
        const next: AIConsentConfig = {
          ...(cur.aiConsent ?? DEFAULT_AI_CONSENT),
          ...patch,
          modelTrainingOptIn: false,
        };
        set({
          aiConsent: next,
          settings: {
            ...cur.settings,
            aiDataConsent: next.aiPersonalization,
          },
          applicationEvents: pushAppEvent(cur.applicationEvents, "AIConsentChanged", "aiConsent", cur.ownerId ?? "local-athlete", {
            personalization: next.aiPersonalization,
            cloud: next.externalCloudProcessing,
          }),
        });
      },

      addAiMemory: (memory) => {
        const cur = get();
        const id = uid("mem");
        const now = new Date().toISOString();
        const record: AIMemoryRecord = {
          ...memory,
          id,
          ownerId: cur.ownerId ?? "local-athlete",
          createdAt: now,
          updatedAt: now,
        };
        set({
          aiMemories: [record, ...(cur.aiMemories ?? [])].slice(0, 80),
          applicationEvents: pushAppEvent(cur.applicationEvents, "AIMemoryUpdated", "aiMemory", id, {
            category: memory.category,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "aiMemory",
            entityId: id,
            operation: "create",
            ownerId: cur.ownerId,
          }),
        });
        return id;
      },

      updateAiMemory: (id, patch) => {
        const cur = get();
        const now = new Date().toISOString();
        set({
          aiMemories: (cur.aiMemories ?? []).map((m) =>
            m.id === id ? { ...m, ...patch, updatedAt: now } : m,
          ),
          applicationEvents: pushAppEvent(cur.applicationEvents, "AIMemoryUpdated", "aiMemory", id),
        });
      },

      deleteAiMemory: (id) => {
        const cur = get();
        set({
          aiMemories: (cur.aiMemories ?? []).filter((m) => m.id !== id),
          applicationEvents: pushAppEvent(cur.applicationEvents, "AIMemoryUpdated", "aiMemory", id, { deleted: true }),
        });
      },

      clearAiMemories: () => {
        const cur = get();
        set({
          aiMemories: [],
          applicationEvents: pushAppEvent(cur.applicationEvents, "AIMemoryUpdated", "aiMemory", "all", { cleared: true }),
        });
      },

      appendAiConversationTurns: (turns) => {
        const cur = get();
        set({
          aiConversation: [...(cur.aiConversation ?? []), ...turns].slice(-60),
          applicationEvents: pushAppEvent(cur.applicationEvents, "AIConversationStarted", "aiConversation", turns[turns.length - 1]?.id ?? uid("turn")),
        });
      },

      clearAiConversation: () => set({ aiConversation: [] }),

      addAiProposal: (proposal) => {
        const cur = get();
        set({
          aiProposals: [proposal, ...(cur.aiProposals ?? [])].slice(0, 30),
          applicationEvents: pushAppEvent(
            cur.applicationEvents,
            proposal.kind === "adaptive_workout" ? "WorkoutProposalGenerated" : "AIRecommendationGenerated",
            "aiProposal",
            proposal.id,
            { kind: proposal.kind },
          ),
        });
      },

      decideAiProposal: (id, decision) => {
        const cur = get();
        const target = (cur.aiProposals ?? []).find((p) => p.id === id);
        if (!target) return { ok: false, message: "Proposal not found." };
        if (target.status !== "pending") {
          return { ok: false, message: `Proposal already ${target.status}.` };
        }
        const now = new Date().toISOString();
        const updatedProposals = (cur.aiProposals ?? []).map((p) =>
          p.id === id ? { ...p, status: decision, decidedAt: now } : p,
        );
        const updatedAudit = (cur.aiAuditTrail ?? []).map((a) =>
          a.proposalId === id ? { ...a, approvalStatus: decision } : a,
        );

        if (decision === "rejected") {
          set({
            aiProposals: updatedProposals,
            aiAuditTrail: updatedAudit,
            applicationEvents: pushAppEvent(cur.applicationEvents, "AIRecommendationRejected", "aiProposal", id, {
              kind: target.kind,
            }),
          });
          return { ok: true, message: "Proposal rejected — no records were modified." };
        }

        // Approved: execute through authoritative domain state
        if (target.kind === "adaptive_workout" && target.workoutPayload) {
          const planId = uid("wp");
          const newPlan: WorkoutPlan = {
            id: planId,
            title: target.workoutPayload.title,
            focus: target.workoutPayload.focus,
            minutes: target.workoutPayload.minutes,
            level: cur.profile.fitnessLevel,
            blocks: target.workoutPayload.blocks.map((b) => ({ ...b })),
            status: "active",
            source: "ai",
            createdAt: now,
            adaptedNote: target.reason,
          };
          set({
            aiProposals: updatedProposals,
            aiAuditTrail: updatedAudit,
            workoutPlans: [
              newPlan,
              ...cur.workoutPlans.map((p) => (p.status === "active" ? { ...p, status: "archived" as const } : p)),
            ],
            activePlanId: planId,
            events: pushEvent(cur.events, "PLAN_ACTIVATED", "workoutPlan", planId),
            applicationEvents: pushAppEvent(
              pushAppEvent(cur.applicationEvents, "AIRecommendationApproved", "aiProposal", id, { kind: target.kind }),
              "AIActionExecuted",
              "workoutPlan",
              planId,
            ),
            syncQueue: enqueueSyncRecord(cur.syncQueue, {
              entityType: "workoutPlan",
              entityId: planId,
              operation: "create",
              ownerId: cur.ownerId,
            }),
          });
          return { ok: true, message: `Saved and activated "${newPlan.title}" in Train → Today.` };
        }

        if (target.kind === "meal_log_batch" && target.mealCandidatesPayload?.length) {
          const dateKey = todayStamp();
          const newEntries: FoodEntry[] = target.mealCandidatesPayload
            .filter((c) => c.matchedFood)
            .map((c) => ({
              id: uid("fl"),
              date: dateKey,
              name: `${c.quantity}× ${c.matchedFood!.name}`,
              slot: "lunch",
              calories: c.scaledCalories ?? 0,
              proteinG: c.scaledProteinG ?? 0,
              carbsG: c.scaledCarbsG ?? 0,
              fatG: c.scaledFatG ?? 0,
            }));
          set({
            aiProposals: updatedProposals,
            aiAuditTrail: updatedAudit,
            foodLog: [...newEntries, ...(cur.foodLog ?? [])],
            events: pushEvent(cur.events, "FOOD_LOGGED", "foodEntry", newEntries[0]?.id ?? id),
            applicationEvents: pushAppEvent(
              pushAppEvent(cur.applicationEvents, "FoodEntryConfirmed", "aiProposal", id, { count: newEntries.length }),
              "MealLogged",
              "foodBatch",
              id,
            ),
          });
          return { ok: true, message: `Confirmed and logged ${newEntries.length} food item(s) to Fuel → Today.` };
        }

        if (target.kind === "avatar_control" && target.avatarCommandPayload) {
          set({
            aiProposals: updatedProposals,
            aiAuditTrail: updatedAudit,
            applicationEvents: pushAppEvent(cur.applicationEvents, "AIActionExecuted", "virtualAvatar", id),
          });
          return { ok: true, message: "Applied demonstration adjustment to your Virtual Trainer." };
        }

        set({
          aiProposals: updatedProposals,
          aiAuditTrail: updatedAudit,
          applicationEvents: pushAppEvent(cur.applicationEvents, "AIRecommendationApproved", "aiProposal", id),
        });
        return { ok: true, message: "Proposal confirmed." };
      },

      recordAiAuditAndUsage: (audit, usage) => {
        const cur = get();
        set({
          aiAuditTrail: [audit, ...(cur.aiAuditTrail ?? [])].slice(0, 100),
          aiUsageRecords: [usage, ...(cur.aiUsageRecords ?? [])].slice(0, 150),
        });
      },

      addBiometricReading: (reading) => {
        const cur = get();
        const id = uid("bio");
        const rec: BiometricReading = {
          ...reading,
          id,
          recordedAt: new Date().toISOString(),
        };
        const nextVitals = { ...(cur.vitalsByDate ?? {}) };
        if (typeof reading.sleepHours === "number" && reading.sleepHours > 0) {
          const prev = nextVitals[reading.date] ?? { date: reading.date, waterMl: 0, waterGoalMl: 2500 };
          nextVitals[reading.date] = { ...prev, sleepHours: reading.sleepHours };
        }
        set({
          biometricReadings: [rec, ...(cur.biometricReadings ?? [])].slice(0, 120),
          vitalsByDate: nextVitals,
          applicationEvents: pushAppEvent(cur.applicationEvents, "RecoveryEstimateUpdated", "biometricReading", id, {
            source: reading.source,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "biometricReading",
            entityId: id,
            operation: "create",
            ownerId: cur.ownerId,
          }),
        });
        return id;
      },

      addWellnessCheckIn: (checkIn) => {
        const cur = get();
        const id = uid("well");
        const rec: WellnessCheckIn = {
          ...checkIn,
          id,
          recordedAt: new Date().toISOString(),
        };
        set({
          wellnessCheckIns: [rec, ...(cur.wellnessCheckIns ?? [])].slice(0, 90),
          applicationEvents: pushAppEvent(cur.applicationEvents, "WellnessCheckInCompleted", "wellnessCheckIn", id, {
            energy: checkIn.energy,
            fatigue: checkIn.fatigue,
            soreness: checkIn.soreness,
          }),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "wellnessCheckIn",
            entityId: id,
            operation: "create",
            ownerId: cur.ownerId,
          }),
        });
        return id;
      },

      addCustomFood: (food) => {
        const cur = get();
        const id = uid("cf");
        set({
          customFoods: [{ ...food, id }, ...(cur.customFoods ?? [])].slice(0, 80),
        });
        return id;
      },

      addRecipe: (recipe) => {
        const cur = get();
        const id = uid("rec");
        set({
          recipes: [{ ...recipe, id, createdAt: new Date().toISOString() }, ...(cur.recipes ?? [])].slice(0, 50),
        });
        return id;
      },

      deleteRecipe: (id) => {
        set({ recipes: (get().recipes ?? []).filter((r) => r.id !== id) });
      },

      addPantryItem: (item) => {
        const cur = get();
        const id = uid("pan");
        set({
          pantryItems: [{ ...item, id }, ...(cur.pantryItems ?? [])].slice(0, 100),
        });
        return id;
      },

      deletePantryItem: (id) => {
        set({ pantryItems: (get().pantryItems ?? []).filter((p) => p.id !== id) });
      },

      setGroceryList: (items) => set({ groceryList: items }),

      toggleGroceryItem: (id) => {
        set({
          groceryList: (get().groceryList ?? []).map((g) => (g.id === id ? { ...g, checked: !g.checked } : g)),
        });
      },

      logHydrationEntry: (entry) => {
        const cur = get();
        const id = uid("hyd");
        const rec: HydrationLogEntry = {
          ...entry,
          id,
          recordedAt: new Date().toISOString(),
        };
        const map = cur.vitalsByDate ?? {};
        const prev = map[entry.date] ?? { date: entry.date, waterMl: 0, waterGoalMl: 2500 };
        set({
          hydrationLog: [rec, ...(cur.hydrationLog ?? [])].slice(0, 150),
          vitalsByDate: {
            ...map,
            [entry.date]: { ...prev, waterMl: Math.min(8000, prev.waterMl + entry.ml) },
          },
          applicationEvents: pushAppEvent(cur.applicationEvents, "HydrationLogged", "hydrationLog", id, {
            ml: entry.ml,
            beverage: entry.beverage,
          }),
        });
        return id;
      },

      addFitnessJournalEntry: (entry) => {
        const cur = get();
        const id = uid("jrn");
        const rec: FitnessJournalEntry = {
          ...entry,
          id,
          recordedAt: new Date().toISOString(),
        };
        set({
          fitnessJournal: [rec, ...(cur.fitnessJournal ?? [])].slice(0, 120),
          applicationEvents: pushAppEvent(cur.applicationEvents, "FitnessJournalUpdated", "fitnessJournal", id),
          syncQueue: enqueueSyncRecord(cur.syncQueue, {
            entityType: "fitnessJournal",
            entityId: id,
            operation: "create",
            ownerId: cur.ownerId,
          }),
        });
        return id;
      },

      deleteFitnessJournalEntry: (id) => {
        set({ fitnessJournal: (get().fitnessJournal ?? []).filter((e) => e.id !== id) });
      },

      addFitnessHabit: (habit) => {
        const cur = get();
        const id = uid("hab");
        const rec: FitnessHabit = {
          ...habit,
          id,
          completedDates: [],
          plannedRestDates: [],
          createdAt: new Date().toISOString(),
        };
        set({ fitnessHabits: [rec, ...(cur.fitnessHabits ?? [])].slice(0, 20) });
        return id;
      },

      toggleHabitDate: (id, dateKey) => {
        const cur = get();
        set({
          fitnessHabits: (cur.fitnessHabits ?? []).map((h) => {
            if (h.id !== id) return h;
            const has = h.completedDates.includes(dateKey);
            return {
              ...h,
              completedDates: has
                ? h.completedDates.filter((d) => d !== dateKey)
                : [...h.completedDates, dateKey],
              plannedRestDates: h.plannedRestDates.filter((d) => d !== dateKey),
            };
          }),
          applicationEvents: pushAppEvent(cur.applicationEvents, "FitnessHabitCompleted", "fitnessHabit", id, {
            dateKey,
          }),
        });
      },

      toggleHabitPlannedRest: (id, dateKey) => {
        const cur = get();
        set({
          fitnessHabits: (cur.fitnessHabits ?? []).map((h) => {
            if (h.id !== id) return h;
            const has = h.plannedRestDates.includes(dateKey);
            return {
              ...h,
              plannedRestDates: has
                ? h.plannedRestDates.filter((d) => d !== dateKey)
                : [...h.plannedRestDates, dateKey],
              completedDates: h.completedDates.filter((d) => d !== dateKey),
            };
          }),
        });
      },

      addFitnessExperiment: (exp) => {
        const cur = get();
        set({
          fitnessExperiments: [exp, ...(cur.fitnessExperiments ?? [])].slice(0, 20),
        });
      },

      completeFitnessExperiment: (id, resultSummary) => {
        set({
          fitnessExperiments: (get().fitnessExperiments ?? []).map((e) =>
            e.id === id ? { ...e, status: "completed", resultSummary } : e,
          ),
        });
      },

      exportData: () => {
        const s = get();
        const payload = {
          format: "strideforge-export",
          version: 3,
          schemaVersion: s.schemaVersion ?? CURRENT_SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          profile: s.profile,
          occupation: s.occupation,
          equipment: s.equipment,
          equipmentProfiles: s.equipmentProfiles,
          activeEquipmentProfileId: s.activeEquipmentProfileId,
          dietary: s.dietary,
          workoutPlans: s.workoutPlans,
          workoutSessions: s.workoutSessions,
          customExercises: s.customExercises,
          favoriteExerciseIds: s.favoriteExerciseIds,
          trainingPrograms: s.trainingPrograms,
          scheduledWorkouts: s.scheduledWorkouts,
          fitnessGoals: s.fitnessGoals,
          progressionHistory: s.progressionHistory,
          offlineDownloads: s.offlineDownloads,
          groceryScans: s.groceryScans,
          mealPlans: s.mealPlans,
          foodLog: s.foodLog,
          vitalsByDate: s.vitalsByDate,
          weightLog: s.weightLog,
          runPlans: s.runPlans,
          runSessions: s.runSessions,
          biometricReadings: s.biometricReadings,
          wellnessCheckIns: s.wellnessCheckIns,
          customFoods: s.customFoods,
          recipes: s.recipes,
          pantryItems: s.pantryItems,
          hydrationLog: s.hydrationLog,
          fitnessJournal: s.fitnessJournal,
          fitnessHabits: s.fitnessHabits,
          fitnessExperiments: s.fitnessExperiments,
          aiConsent: s.aiConsent,
          aiMemories: s.aiMemories,
          reminders: s.reminders,
          trainerClients: s.trainerClients,
          academyCompletedIds: s.academyCompletedIds,
          academy: s.academy,
          businessCommunity: s.businessCommunity,
          challenges: s.challenges,
          auditLog: s.auditLog,
          avatar: s.avatar,
          settings: s.settings,
          events: s.events,
          applicationEvents: s.applicationEvents,
        };
        return JSON.stringify(payload, null, 2);
      },

      exportWorkoutsCsv: () => {
        const s = get();
        const headers = [
          "SessionID",
          "Date",
          "WorkoutTitle",
          "DurationMin",
          "ExerciseID",
          "SetNumber",
          "RepsOrSeconds",
          "WeightKg",
          "Done",
          "RPE",
          "Difficulty",
          "Notes",
        ];
        const rows: string[] = [headers.join(",")];
        for (const ws of s.workoutSessions) {
          if (!ws.setLogs || ws.setLogs.length === 0) {
            rows.push(
              [
                sanitizeCsvCell(ws.id),
                sanitizeCsvCell(ws.date),
                sanitizeCsvCell(ws.title),
                sanitizeCsvCell(ws.minutes),
                sanitizeCsvCell(""),
                sanitizeCsvCell(""),
                sanitizeCsvCell(""),
                sanitizeCsvCell(""),
                sanitizeCsvCell("true"),
                sanitizeCsvCell(""),
                sanitizeCsvCell(ws.difficulty ?? ""),
                sanitizeCsvCell(ws.notes ?? ""),
              ].join(","),
            );
            continue;
          }
          for (const log of ws.setLogs) {
            log.sets.forEach((st, idx) => {
              rows.push(
                [
                  sanitizeCsvCell(ws.id),
                  sanitizeCsvCell(ws.date),
                  sanitizeCsvCell(ws.title),
                  sanitizeCsvCell(ws.minutes),
                  sanitizeCsvCell(log.exerciseId),
                  sanitizeCsvCell(idx + 1),
                  sanitizeCsvCell(st.reps),
                  sanitizeCsvCell(st.weightKg),
                  sanitizeCsvCell(st.done ? "true" : "false"),
                  sanitizeCsvCell(st.rpe ?? ""),
                  sanitizeCsvCell(ws.difficulty ?? ""),
                  sanitizeCsvCell(ws.notes ?? ""),
                ].join(","),
              );
            });
          }
        }
        return rows.join("\n");
      },

      updateAcademy: (updater) => {
        const cur = get();
        const prev = cur.academy ?? createInitialAcademyState();
        set({ academy: updater(prev) });
      },

      appendAcademyAudit: (event) => {
        const cur = get();
        const prev = cur.academy ?? createInitialAcademyState();
        const nextEvent: AcademyAuditEvent = {
          ...event,
          id: uid("aud"),
          at: new Date().toISOString(),
        };
        set({
          academy: {
            ...prev,
            auditEvents: [nextEvent, ...prev.auditEvents].slice(0, 200),
          },
        });
      },

      updateBusinessCommunity: (updater) => {
        const cur = get();
        const prev = cur.businessCommunity ?? createInitialBusinessCommunityState();
        set({ businessCommunity: updater(prev) });
      },

      appendBusinessAudit: (entry) => {
        const cur = get();
        const prev = cur.businessCommunity ?? createInitialBusinessCommunityState();
        const nextEntry: BusinessAuditEntry = {
          ...entry,
          id: uid("baud"),
          at: new Date().toISOString(),
        };
        set({
          businessCommunity: {
            ...prev,
            auditLog: [nextEntry, ...prev.auditLog].slice(0, 250),
          },
        });
      },
    }),
    {
      name: "forge-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({
        schemaVersion: s.schemaVersion,
        ownerId: s.ownerId,
        profile: s.profile,
        occupation: s.occupation,
        equipment: s.equipment,
        equipmentProfiles: s.equipmentProfiles,
        activeEquipmentProfileId: s.activeEquipmentProfileId,
        dietary: s.dietary,
        workoutPlans: s.workoutPlans,
        activePlanId: s.activePlanId,
        workoutSessions: s.workoutSessions,
        inProgressWorkout: s.inProgressWorkout,
        customExercises: s.customExercises,
        favoriteExerciseIds: s.favoriteExerciseIds,
        recentExerciseIds: s.recentExerciseIds,
        trainingPrograms: s.trainingPrograms,
        scheduledWorkouts: s.scheduledWorkouts,
        fitnessGoals: s.fitnessGoals,
        progressionHistory: s.progressionHistory,
        offlineDownloads: s.offlineDownloads,
        syncQueue: s.syncQueue,
        applicationEvents: s.applicationEvents,
        groceryScans: s.groceryScans,
        mealPlans: s.mealPlans,
        foodLog: s.foodLog,
        vitalsByDate: s.vitalsByDate,
        weightLog: s.weightLog,
        runPlans: s.runPlans,
        activeRunPlanId: s.activeRunPlanId,
        runSessions: s.runSessions,
        inProgressActivity: s.inProgressActivity,
        savedRoutes: s.savedRoutes,
        fitnessLocations: s.fitnessLocations,
        activitySegments: s.activitySegments,
        privacyZones: s.privacyZones,
        raceGoals: s.raceGoals,
        runningShoes: s.runningShoes,
        bicycles: s.bicycles,
        trustedContacts: s.trustedContacts,
        liveTrackingShares: s.liveTrackingShares,
        healthConnectPermissions: s.healthConnectPermissions,
        connectedBleDevices: s.connectedBleDevices,
        hrZoneConfig: s.hrZoneConfig,
        videoProjects: s.videoProjects,
        trainerBrandingPresets: s.trainerBrandingPresets,
        teleprompterScripts: s.teleprompterScripts,
        poseAnalysisReports: s.poseAnalysisReports,
        videoAnnotations: s.videoAnnotations,
        videoComparisons: s.videoComparisons,
        trainerVideoSubmissions: s.trainerVideoSubmissions,
        mediaAccessGrants: s.mediaAccessGrants,
        progressJournalEntries: s.progressJournalEntries,
        equipmentScans: s.equipmentScans,
        virtualFitness: s.virtualFitness,
        personalAvatar: s.personalAvatar,
        virtualAssetDownloads: s.virtualAssetDownloads,
        digitalTwinSnapshots: s.digitalTwinSnapshots,
        bodyMeasurements: s.bodyMeasurements,
        multiplayerRooms: s.multiplayerRooms,
        virtualClassesCompletedCount: s.virtualClassesCompletedCount,
        aiConsent: s.aiConsent,
        aiMemories: s.aiMemories,
        aiConversation: s.aiConversation,
        aiProposals: s.aiProposals,
        aiAuditTrail: s.aiAuditTrail,
        aiUsageRecords: s.aiUsageRecords,
        biometricReadings: s.biometricReadings,
        wellnessCheckIns: s.wellnessCheckIns,
        customFoods: s.customFoods,
        recipes: s.recipes,
        pantryItems: s.pantryItems,
        groceryList: s.groceryList,
        hydrationLog: s.hydrationLog,
        fitnessExperiments: s.fitnessExperiments,
        fitnessJournal: s.fitnessJournal,
        fitnessHabits: s.fitnessHabits,
        reminders: s.reminders,
        activeSession: s.activeSession,
        trainerClients: s.trainerClients,
        academyCompletedIds: s.academyCompletedIds,
        academy: s.academy,
        businessCommunity: s.businessCommunity,
        challenges: s.challenges,
        contentReports: s.contentReports,
        auditLog: s.auditLog,
        avatar: s.avatar,
        nudges: s.nudges,
        events: s.events,
        todayStamp: s.todayStamp,
        settings: s.settings,
        hydrated: false,
      }),
    },
  ),
);
