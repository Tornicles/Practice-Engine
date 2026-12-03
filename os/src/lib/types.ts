// StrideForge — Fitness OS domain types.
// AI suggests, you decide: every AI-generated plan starts as a draft.
import type {
  ActivityLap,
  ActivityLayoutPresetId,
  ActivitySportType,
  BatteryTrackingMode,
  InProgressActivitySession,
} from "./activity-engine";
import type { LiveTrackingShareSession, TrustedContact } from "./activity-portability";
import type { FitnessReminder, MonotonicSessionClock, QuietHoursConfig } from "./alarms";
import type { WorkoutCompanionSelection } from "./companions";
import type { HumanCoachId } from "./human-coaches";
import type { ConnectedBleDeviceRecord, HealthConnectPermissionEntry } from "./connected-devices";
import type {
  AuditLogEntry,
  CommunityChallenge,
  ContentReport,
  TrainerClientRecord,
  UserRole,
} from "./ecosystem";
import type {
  AccountModeRole,
  ApplicationEvent,
  EquipmentProfile,
  SyncRecord,
} from "./foundation";
import type {
  FitnessGoalRecord,
  InProgressWorkoutSession,
  OfflineDownloadEntry,
  ProgressionDecision,
  ScheduledWorkout,
  TrainingProgram,
} from "./programs-and-sessions";
import type {
  ActivitySegment,
  BicycleRecord,
  EnvironmentalContext,
  FitnessLocationProfile,
  HrZoneConfig,
  MultisportLegRecord,
  PrivacyZoneCircle,
  RaceGoal,
  RunningShoe,
  SavedRouteRecord,
} from "./sports-intelligence";
import type {
  MediaAccessGrant,
  ProgressMediaEntry,
  TrainerVideoSubmission,
  VideoAnnotation,
  VideoComparisonSession,
} from "./media-analysis-tools";
import type {
  TeleprompterScript,
  TrainerBrandingPreset,
  VideoProject,
} from "./video-studio";
import type {
  EquipmentScanRecord,
  MovementAnalysisReport,
} from "./vision-biomechanics";
import type {
  AvatarVisualStyle,
  CoachingPersonalityId,
  GraphicsQualityProfileId,
  PersonalAvatarProfile,
  VirtualAssetDownloadRecord,
} from "./virtual-avatars";
import type { TrainerInstructionMode } from "./virtual-animation-engine";
import type {
  EnvironmentTimeOfDay,
  MultiplayerSessionRoom,
  SmartTrainerControlConfig,
} from "./virtual-worlds-sports";
import type {
  BodyMeasurementRecord,
  DigitalFitnessTwinSnapshot,
} from "./virtual-camera-ar-twin";
import type {
  AIActionProposal,
  AIAuditEntry,
  AIConsentConfig,
  AIConversationTurn,
  AIMemoryRecord,
  AIUsageRecord,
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
import type { AcademyPersistedState } from "./academy-engine";
import type { BusinessCommunityState } from "./business-community-engine";

export type EquipmentKey =
  | "bodyweight"
  | "dumbbells"
  | "bands"
  | "chair"
  | "pullupBar"
  | "kettlebell";

export type Equipment = Record<EquipmentKey, boolean>;

export const EQUIPMENT_LABELS: Record<EquipmentKey, string> = {
  bodyweight: "Bodyweight",
  dumbbells: "Dumbbells",
  bands: "Resistance bands",
  chair: "Chair / bench",
  pullupBar: "Pull-up bar",
  kettlebell: "Kettlebell",
};

export type WorkType = "sedentary" | "standing" | "physical" | "shift";

export const WORK_TYPE_LABELS: Record<WorkType, string> = {
  sedentary: "Desk / sedentary",
  standing: "Standing / retail / hospitality",
  physical: "Physical labor",
  shift: "Shift work / nights",
};

export interface OccupationProfile {
  workType: WorkType;
  label: string;
  hoursPerDay: number;
  workDays: string[];
  preferredTrainingTime: "morning" | "lunch" | "evening";
  shiftWork: boolean;
  shiftNotes: string;
}

export type DietKind = "omnivore" | "vegetarian" | "vegan" | "halal" | "kosher";

export const DIET_LABELS: Record<DietKind, string> = {
  omnivore: "Omnivore",
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  halal: "Halal",
  kosher: "Kosher",
};

export interface DietaryPrefs {
  diet: DietKind;
  allergies: string[];
  dislikes: string[];
  calorieTarget?: number;
  proteinTargetG?: number;
}

export type FitnessGoal = "lose" | "build" | "endurance" | "habit";

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  lose: "Lose weight",
  build: "Build strength",
  endurance: "Run farther",
  habit: "Build the habit",
};

export type FitnessLevel = "beginner" | "intermediate" | "advanced";
export type Sex = "male" | "female" | "other";
export type AvatarStyle = "spark" | "bolt" | "wave";
export type AvatarMode = "preset" | "custom" | "photo";
export type AvatarPresetId =
  | "maverick"
  | "striker"
  | "valkyrie"
  | "ironclad"
  | "flow"
  | "phoenix"
  | "mentor";
export type AvatarAccessory = "none" | "headband" | "visor" | "crest";

export interface AvatarSpec {
  mode?: AvatarMode;
  presetId?: AvatarPresetId;
  photoDataUrl?: string;
  skin: string;
  color: string;
  style: AvatarStyle;
  accessory?: AvatarAccessory;
}

export interface UserProfile {
  name: string;
  age: number;
  sex?: Sex;
  heightCm: number;
  weightKg: number;
  goal: FitnessGoal;
  goalDetail: string;
  fitnessLevel: FitnessLevel;
  injuries: string;
  avatar: AvatarSpec;
}

export type MuscleGroup =
  | "chest"
  | "back"
  | "shoulders"
  | "arms"
  | "core"
  | "glutes"
  | "legs"
  | "full";

export type MovementPattern = "push" | "pull" | "squat" | "hinge" | "core" | "cardio";

export interface Exercise {
  id: string;
  name: string;
  muscles: MuscleGroup[];
  pattern: MovementPattern;
  equipment: EquipmentKey[];
  level: 1 | 2 | 3;
  impact: "low" | "high";
  cues: string[];
  regressTo?: string;
  progressTo?: string;
}

export type BlockStructure =
  | "straight"
  | "warmup"
  | "cooldown"
  | "superset"
  | "giant_set"
  | "circuit"
  | "hiit"
  | "tabata"
  | "emom"
  | "amrap"
  | "mobility"
  | "timed"
  | "distance";

export interface WorkoutBlock {
  exerciseId: string;
  sets: number;
  reps?: number;
  seconds?: number;
  restSec: number;
  setStyle?: "normal" | "warmup" | "drop" | "superset";
  blockStructure?: BlockStructure;
  setType?: "standard" | "warmup" | "working" | "top" | "backoff" | "drop" | "amrap" | "timed" | "isometric";
  rpeTarget?: number;
  unilateral?: boolean;
  notes?: string;
}

export interface WorkoutPlan {
  id: string;
  title: string;
  focus: string;
  minutes: number;
  level: "beginner" | "intermediate" | "advanced";
  blocks: WorkoutBlock[];
  status: "draft" | "active" | "archived";
  source: "ai" | "template" | "manual";
  createdAt: string;
  adaptedNote?: string;
}

export type DifficultyRating = "too_easy" | "just_right" | "too_hard";

export const DIFFICULTY_LABELS: Record<DifficultyRating, string> = {
  too_easy: "Too easy",
  just_right: "Just right",
  too_hard: "Too hard",
};

export interface SetEntry {
  reps: number;
  weightKg: number;
  done: boolean;
  setType?: "normal" | "standard" | "warmup" | "working" | "top" | "backoff" | "drop" | "failure" | "amrap" | "timed" | "isometric";
  rpe?: number;
  notes?: string;
}

export interface ExerciseSetLog {
  exerciseId: string;
  sets: SetEntry[];
}

export interface WorkoutSession {
  id: string;
  planId?: string;
  title: string;
  date: string;
  minutes: number;
  blocksDone: number;
  blocksTotal: number;
  difficulty?: DifficultyRating;
  notes?: string;
  setLogs?: ExerciseSetLog[];
  totalVolumeKg?: number;
}

export interface Ingredient {
  name: string;
  qty?: string;
}

export interface GroceryScan {
  id: string;
  scannedAt: string;
  ingredients: Ingredient[];
  note?: string;
  visionUsed: boolean;
}

export interface Meal {
  name: string;
  ingredients: string[];
  prepMin: number;
  calories?: number;
  proteinG?: number;
  tags: string[];
}

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

export interface FoodEntry {
  id: string;
  date: string;
  name: string;
  slot: MealSlot;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface DailyVitals {
  date: string; // YYYY-MM-DD
  waterMl: number;
  waterGoalMl: number;
  sleepHours?: number;
  steps?: number;
  stepGoal?: number;
  activeMinutes?: number;
}

export interface WeightEntry {
  id: string;
  date: string;
  weightKg: number;
  note?: string;
}

export interface MealPlan {
  id: string;
  date: string;
  meals: Meal[];
  source: "ai" | "vision" | "template" | "manual";
  groceryScanId?: string;
}

export type RunWorkoutType = "walk_run" | "easy" | "intervals" | "tempo" | "long";

export const RUN_TYPE_LABELS: Record<RunWorkoutType, string> = {
  walk_run: "Walk / run",
  easy: "Easy run",
  intervals: "Intervals",
  tempo: "Tempo",
  long: "Long run",
};

export interface RunWorkout {
  week: number;
  day: string;
  type: RunWorkoutType;
  title: string;
  detail: string;
  targetKm?: number;
  targetMin?: number;
}

export interface RunPlan {
  id: string;
  title: string;
  goal: "5k" | "10k" | "habit";
  weeks: RunWorkout[][];
  currentWeek: number;
  status: "draft" | "active" | "done";
  source: "ai" | "template";
  createdAt: string;
}

export type ActivityKind = "run" | "walk" | "cycle" | "hiit";

export interface GpsTrackPoint {
  lat: number;
  lng: number;
  alt?: number;
  accuracy?: number;
  ts: number;
}

export interface RunSplit {
  km: number;
  splitSec: number;
  paceSecPerKm: number;
  lat: number;
  lng: number;
}

export interface RunSession {
  id: string;
  date: string;
  distanceKm: number;
  durationMin: number;
  effort?: 1 | 2 | 3 | 4 | 5;
  planRef?: string;
  notes?: string;
  activityType?: ActivityKind;
  sportType?: ActivitySportType;
  movingSec?: number;
  elapsedSec?: number;
  elevationGainM?: number;
  elevationLossM?: number;
  calories?: number;
  route?: GpsTrackPoint[];
  splits?: RunSplit[];
  laps?: ActivityLap[];
  shoeId?: string;
  bikeId?: string;
  avgHeartRateBpm?: number;
  avgPowerWatts?: number;
  avgCadence?: number;
  externalRefId?: string;
  provenance?: "device_gps" | "simulated_demo" | "manual" | "gpx_import" | "tcx_import" | "health_connect" | "wear_os";
  multisportLegs?: MultisportLegRecord[];
  weatherContext?: EnvironmentalContext;
}

export type AvatarStage = "spark" | "ember" | "forge" | "titan";

export const AVATAR_STAGES: { id: AvatarStage; label: string; xp: number }[] = [
  { id: "spark", label: "Spark", xp: 0 },
  { id: "ember", label: "Ember", xp: 100 },
  { id: "forge", label: "Forge", xp: 300 },
  { id: "titan", label: "Titan", xp: 600 },
];

export interface AvatarState {
  xp: number;
  stage: AvatarStage;
}

export interface Nudge {
  id: string;
  kind: "reminder" | "cold" | "rest" | "streak" | "fuel";
  text: string;
  href: "/train" | "/fuel" | "/run" | "/progress" | "/coach" | "/settings" | "/";
  createdAt: string;
  dismissed?: boolean;
}

export interface FitnessEvent {
  id: string;
  type: string;
  entityType: string;
  entityId: string;
  at: string;
}

export interface AppSettings {
  units: "metric" | "imperial";
  reminders: boolean;
  coachPersona: "steady" | "drill" | "cheer";
  voiceCoach?: boolean;
  voiceRate?: number;
  theme?: "dark" | "light";
  reducedMotion?: boolean;
  privacyZoneMeters?: number;
  role?: UserRole;
  accountMode?: AccountModeRole;
  subscriptionTier?: "free" | "pro" | "coach";
  aiDataConsent?: boolean;
  quietHours?: QuietHoursConfig;
  timezone?: string;
  onboardingComplete?: boolean;
  workoutCompanionId?: WorkoutCompanionSelection;
  humanCoachId?: HumanCoachId;
  virtualPartnerCoachIds?: HumanCoachId[];
  wifiOnlyDownloads?: boolean;
  defaultBatteryMode?: BatteryTrackingMode;
  autoPauseEnabled?: boolean;
  activityLayoutPreset?: ActivityLayoutPresetId;
  weatherContextOptIn?: boolean;
}

export const PERSONA_LABELS: Record<AppSettings["coachPersona"], string> = {  steady: "Steady",
  drill: "Drill sergeant",
  cheer: "Cheerleader",
};

export interface VirtualFitnessPrefs {
  selectedTrainerAvatarId: string;
  selectedVisualStyle: AvatarVisualStyle;
  selectedPersonalityId: CoachingPersonalityId;
  selectedVoiceId: string;
  selectedEnvironmentId: string;
  timeOfDay: EnvironmentTimeOfDay;
  instructionMode: TrainerInstructionMode;
  graphicsProfile: GraphicsQualityProfileId;
  captionsEnabled: boolean;
  ttsEnabled: boolean;
  mirrorView: boolean;
  showMuscleHighlights: boolean;
  gamificationEnabled: boolean;
  smartTrainerSafety: SmartTrainerControlConfig;
  tvLandscapeMode: boolean;
}

export interface FitnessState {
  hydrated: boolean;
  schemaVersion?: number;
  ownerId?: string;
  profile: UserProfile;
  occupation: OccupationProfile;
  equipment: Equipment;
  equipmentProfiles: EquipmentProfile[];
  activeEquipmentProfileId: string;
  dietary: DietaryPrefs;
  workoutPlans: WorkoutPlan[];
  activePlanId?: string;
  workoutSessions: WorkoutSession[];
  inProgressWorkout: InProgressWorkoutSession | null;
  customExercises: Exercise[];
  favoriteExerciseIds: string[];
  recentExerciseIds: string[];
  trainingPrograms: TrainingProgram[];
  scheduledWorkouts: ScheduledWorkout[];
  fitnessGoals: FitnessGoalRecord[];
  progressionHistory: ProgressionDecision[];
  offlineDownloads: OfflineDownloadEntry[];
  syncQueue: SyncRecord[];
  applicationEvents: ApplicationEvent[];
  groceryScans: GroceryScan[];
  mealPlans: MealPlan[];
  foodLog: FoodEntry[];
  vitalsByDate: Record<string, DailyVitals>;
  weightLog: WeightEntry[];
  runPlans: RunPlan[];
  activeRunPlanId?: string;
  runSessions: RunSession[];
  inProgressActivity?: InProgressActivitySession | null;
  savedRoutes?: SavedRouteRecord[];
  fitnessLocations?: FitnessLocationProfile[];
  activitySegments?: ActivitySegment[];
  privacyZones?: PrivacyZoneCircle[];
  raceGoals?: RaceGoal[];
  runningShoes?: RunningShoe[];
  bicycles?: BicycleRecord[];
  trustedContacts?: TrustedContact[];
  liveTrackingShares?: LiveTrackingShareSession[];
  healthConnectPermissions?: HealthConnectPermissionEntry[];
  connectedBleDevices?: ConnectedBleDeviceRecord[];
  hrZoneConfig?: HrZoneConfig;
  videoProjects?: VideoProject[];
  trainerBrandingPresets?: TrainerBrandingPreset[];
  teleprompterScripts?: TeleprompterScript[];
  poseAnalysisReports?: MovementAnalysisReport[];
  videoAnnotations?: VideoAnnotation[];
  videoComparisons?: VideoComparisonSession[];
  trainerVideoSubmissions?: TrainerVideoSubmission[];
  mediaAccessGrants?: MediaAccessGrant[];
  progressJournalEntries?: ProgressMediaEntry[];
  equipmentScans?: EquipmentScanRecord[];
  virtualFitness?: VirtualFitnessPrefs;
  personalAvatar?: PersonalAvatarProfile;
  virtualAssetDownloads?: VirtualAssetDownloadRecord[];
  digitalTwinSnapshots?: DigitalFitnessTwinSnapshot[];
  bodyMeasurements?: BodyMeasurementRecord[];
  multiplayerRooms?: MultiplayerSessionRoom[];
  virtualClassesCompletedCount?: number;
  aiConsent?: AIConsentConfig;
  aiMemories?: AIMemoryRecord[];
  aiConversation?: AIConversationTurn[];
  aiProposals?: AIActionProposal[];
  aiAuditTrail?: AIAuditEntry[];
  aiUsageRecords?: AIUsageRecord[];
  biometricReadings?: BiometricReading[];
  wellnessCheckIns?: WellnessCheckIn[];
  customFoods?: FoodRecord[];
  recipes?: RecipeRecord[];
  pantryItems?: PantryItem[];
  groceryList?: GroceryListItem[];
  hydrationLog?: HydrationLogEntry[];
  fitnessExperiments?: PersonalFitnessExperiment[];
  fitnessJournal?: FitnessJournalEntry[];
  fitnessHabits?: FitnessHabit[];
  reminders: FitnessReminder[];
  activeSession: MonotonicSessionClock | null;
  trainerClients: TrainerClientRecord[];
  academyCompletedIds: string[];
  academy?: AcademyPersistedState;
  businessCommunity?: BusinessCommunityState;
  challenges: CommunityChallenge[];
  contentReports: ContentReport[];
  auditLog: AuditLogEntry[];
  avatar: AvatarState;
  nudges: Nudge[];
  events: FitnessEvent[];
  todayStamp: string;
  settings: AppSettings;
}

export const MEDICAL_DISCLAIMER =
  "Forge is a fitness companion, not a medical professional. Plans are suggestions, not medical advice. Check with a clinician before starting if you have a health condition, injury, or are pregnant.";

export const FITNESS_LEVEL_LABELS: Record<FitnessLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const SEX_LABELS: Record<Sex, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
};

export const AVATAR_STYLE_LABELS: Record<AvatarStyle, string> = {
  spark: "Spark",
  bolt: "Bolt",
  wave: "Wave",
};
