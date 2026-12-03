// StrideForge — Prompt 01 Shared Foundation Contracts
// Fifteen-system architecture, typed application events, feature availability,
// offline synchronization contracts, non-destructive schema migrations,
// user data isolation / RBAC guards, and Prompt 02–07 integration contracts.

import type { Equipment, EquipmentKey, FitnessState, WorkoutSession } from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Fifteen-System Architecture & Feature Availability Infrastructure
// ---------------------------------------------------------------------------

export type SystemId =
  | "SYS-01"
  | "SYS-02"
  | "SYS-03"
  | "SYS-04"
  | "SYS-05"
  | "SYS-06"
  | "SYS-07"
  | "SYS-08"
  | "SYS-09"
  | "SYS-10"
  | "SYS-11"
  | "SYS-12"
  | "SYS-13"
  | "SYS-14"
  | "SYS-15";

export type FeatureAvailabilityState =
  | "available"
  | "disabled"
  | "under_development"
  | "requires_permission"
  | "requires_hardware"
  | "requires_credentials"
  | "requires_integration"
  | "requires_subscription"
  | "temporarily_unavailable";

export interface FeatureAvailabilityRecord {
  featureId: string;
  systemId: SystemId;
  label: string;
  state: FeatureAvailabilityState;
  assignedPrompt: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  reason: string;
}

export const SYSTEM_CATALOG: { id: SystemId; name: string; primaryPrompt: number }[] = [
  { id: "SYS-01", name: "Core Fitness Operating System", primaryPrompt: 1 },
  { id: "SYS-02", name: "Activity Tracking Operating System", primaryPrompt: 2 },
  { id: "SYS-03", name: "AI Coaching Operating System", primaryPrompt: 5 },
  { id: "SYS-04", name: "Camera & Media Operating System", primaryPrompt: 3 },
  { id: "SYS-05", name: "Virtual Fitness Operating System", primaryPrompt: 4 },
  { id: "SYS-06", name: "Sports Science Operating System", primaryPrompt: 5 },
  { id: "SYS-07", name: "Recovery & Wellness Operating System", primaryPrompt: 5 },
  { id: "SYS-08", name: "Nutrition Operating System", primaryPrompt: 5 },
  { id: "SYS-09", name: "Trainer Academy Operating System", primaryPrompt: 6 },
  { id: "SYS-10", name: "Trainer Business Operating System", primaryPrompt: 6 },
  { id: "SYS-11", name: "Social Fitness Operating System", primaryPrompt: 7 },
  { id: "SYS-12", name: "Wearable & Device Operating System", primaryPrompt: 2 },
  { id: "SYS-13", name: "Smart Gym Operating System", primaryPrompt: 7 },
  { id: "SYS-14", name: "Fitness Marketplace Operating System", primaryPrompt: 7 },
  { id: "SYS-15", name: "Security & Data Operating System", primaryPrompt: 1 },
];

export const FEATURE_AVAILABILITY: FeatureAvailabilityRecord[] = [
  {
    featureId: "EXER-001",
    systemId: "SYS-01",
    label: "Exercise Knowledge Engine & Offline Search",
    state: "available",
    assignedPrompt: 1,
    reason: "122 validated exercises with interactive muscle map, filters, and offline search.",
  },
  {
    featureId: "WORK-001",
    systemId: "SYS-01",
    label: "Advanced Workout Builder & Equipment Substitutions",
    state: "available",
    assignedPrompt: 1,
    reason: "Supports structured blocks, supersets, HIIT/Tabata/EMOM/AMRAP, custom exercises, and equipment profiles.",
  },
  {
    featureId: "WORK-004",
    systemId: "SYS-01",
    label: "Unified Workout Execution & Interruption Recovery",
    state: "available",
    assignedPrompt: 1,
    reason: "Incremental local persistence recovers interrupted workouts without losing logged sets.",
  },
  {
    featureId: "PROG-001",
    systemId: "SYS-01",
    label: "Training Program Engine & Fitness Calendar",
    state: "available",
    assignedPrompt: 1,
    reason: "30 validated starter programs, custom builder, progression suggestions, and timezone-safe calendar.",
  },
  {
    featureId: "AVA-001",
    systemId: "SYS-05",
    label: "Selectable Workout Companions (6 Styles)",
    state: "available",
    assignedPrompt: 1,
    reason: "All 6 distinct companions selectable offline; 2D rigs animate 5 core moves, 3D concept art stays unstretched.",
  },
  {
    featureId: "GPS-001",
    systemId: "SYS-02",
    label: "Independent GPS Activity Engine, Places/Routes & Sports Intelligence",
    state: "available",
    assignedPrompt: 2,
    reason: "30+ sports, 15-state lifecycle, GPS quality pipeline, Places API (New), Routes API, Segments, PRs, Heatmap, Ghost/Pacemaker, GPX/TCX/FIT, and BLE GATT parsers active.",
  },
  {
    featureId: "GPS-002",
    systemId: "SYS-02",
    label: "Native Background GPS Service (Screen-Off)",
    state: "requires_hardware",
    assignedPrompt: 2,
    reason: "Foreground location service requires native Android build + physical-device testing.",
  },
  {
    featureId: "CAM-001",
    systemId: "SYS-04",
    label: "Camera OS, Simultaneous GPS Sync & Nondestructive Video Studio",
    state: "available",
    assignedPrompt: 3,
    reason: "15 recording modes, 14-state camera machine, 20 telemetry overlay templates, privacy-redacted route canvas, captions, teleprompter, branding, and WebM export active.",
  },
  {
    featureId: "CAM-002",
    systemId: "SYS-04",
    label: "Native Android CameraX Dual-Lens & Media3 Hardware Codec Pipeline",
    state: "requires_hardware",
    assignedPrompt: 3,
    reason: "Hardware HEVC/4K HDR10, concurrent front+rear capture, EIS/OIS control, and physical thermal benchmarks require native Android build on physical hardware.",
  },
  {
    featureId: "VIS-001",
    systemId: "SYS-04",
    label: "Computer Vision Pose Analysis, Auto Rep Counting & Biomechanics Lab",
    state: "available",
    assignedPrompt: 3,
    reason: "25-exercise registry, hysteresis rep/set counting, 2D projected joint angles, ROM/tempo, calibrated Barbell VBT, equipment scanner, and safety quality gates active.",
  },
  {
    featureId: "AVA-004",
    systemId: "SYS-05",
    label: "Virtual Fitness OS: 20 Animated Avatars, 122-Exercise 3D Viewer, Worlds, Races & Digital Twin",
    state: "available",
    assignedPrompt: 4,
    reason: "20-character 18-bone procedural 3D skeleton, 122 exercise animations, 12 environments, 12 virtual classes, Virtual Run/Cycle/Race engines, local BroadcastChannel multiplayer, camera retargeting, and Digital Fitness Twin active.",
  },
  {
    featureId: "AVA-005",
    systemId: "SYS-05",
    label: "Native Android Filament / SceneView .glb Hardware Rendering Pipeline",
    state: "requires_hardware",
    assignedPrompt: 4,
    reason: "Native Android Filament PBR .glb shader rendering and physical-device GPU thermal benchmarks require Android build + physical devices.",
  },
  {
    featureId: "AR-001",
    systemId: "SYS-05",
    label: "Native Android ARCore Plane & Depth Fitness Placement",
    state: "requires_hardware",
    assignedPrompt: 4,
    reason: "ARCore world plane tracking and depth occlusion require ARCore-supported physical Android hardware; non-AR 3D Virtual Studio fallback is active.",
  },
  {
    featureId: "MP-002",
    systemId: "SYS-05",
    label: "Cross-Device Internet Multiplayer WebSocket Server",
    state: "requires_integration",
    assignedPrompt: 4,
    reason: "Local multi-tab BroadcastChannel multiplayer and server-authoritative protocol contracts are active; cross-device internet sync requires deployed WSS backend.",
  },
  {
    featureId: "AI-003",
    systemId: "SYS-03",
    label: "Master Fitness AI OS & 12 Specialized Agents",
    state: "available",
    assignedPrompt: 5,
    reason: "12 specialized logical agents, 32-tool permission matrix, prompt-injection/safety guards, layered coaching memory, hybrid RAG, and user-approved proposals active offline.",
  },
  {
    featureId: "AI-004",
    systemId: "SYS-03",
    label: "Cloud LLM Coaching (Google Gemini / xAI)",
    state: "requires_credentials",
    assignedPrompt: 5,
    reason: "Optional server-side Gemini/xAI enrichment activates when GEMINI_API_KEY or XAI_API_KEY is configured; deterministic local AI OS operates offline without keys.",
  },
  {
    featureId: "SCI-001",
    systemId: "SYS-06",
    label: "Sports Science Lab, Recovery Intelligence & Readiness Engine",
    state: "available",
    assignedPrompt: 5,
    reason: "Multi-formula 1RM, progressive overload, plateau detection, sRPE vs tonnage, Riegel race forecasts, adaptive running/cycling, categorical muscle recovery, and honest readiness active.",
  },
  {
    featureId: "NUT-001",
    systemId: "SYS-08",
    label: "Unified Nutrition OS: USDA/OFF Catalog, NLP Logger, Meal Planner & Hydration",
    state: "available",
    assignedPrompt: 5,
    reason: "Verified food database, barcode lookup, NLP/voice meal logger, editable meal planner, recipe calculator, pantry-deducted grocery lists, and energy breakdown active offline.",
  },
  {
    featureId: "NUT-002",
    systemId: "SYS-08",
    label: "Native Android MLKit Live Barcode & Depth Portion Scanner",
    state: "requires_hardware",
    assignedPrompt: 5,
    reason: "Native Android MLKit barcode and depth-assisted portion volume require native Android camera hardware; browser BarcodeDetector + manual lookup + photo review fallback is active.",
  },
  {
    featureId: "EDU-002",
    systemId: "SYS-09",
    label: "Professional Trainer Academy, 2D Interactive Anatomy, Simulated Clients & Practical Assessments",
    state: "available",
    assignedPrompt: 6,
    reason: "7 learning pathways, 8-module / 24-lesson Foundation course (v1.0.0), 20-structure 2D interactive anatomy explorer, 4 versioned fictional clients, 5 specialized agents (Scripted Practice Mode + optional server Gemini), server-scored assessments, 6 practical assignments with RBAC assessor review, and truthful FORM Course Completion Records active.",
  },
  {
    featureId: "EDU-003",
    systemId: "SYS-09",
    label: "Specialty Conditioning Outline & Full 3D Anatomical Mesh Layer",
    state: "under_development",
    assignedPrompt: 6,
    reason: "20-structure 2D Interactive Anatomy Explorer and Foundation Course v1.0.0 are active; Specialty Conditioning (form-specialty-outline-v0) is an unpublished outline and a high-detail 3D anatomical mesh remains under development.",
  },
  {
    featureId: "LIVE-001",
    systemId: "SYS-10",
    label: "Client Workspace RBAC & Live Coaching Video Calls",
    state: "requires_integration",
    assignedPrompt: 6,
    reason: "Client lifecycle, RBAC-enforced private vs released records, pre-join camera/mic checks, explicit recording consent gate, server-signed room tokens, and same-origin WebRTC signaling relay are active; cross-network internet calls require configured TURN/SFU credentials (LIVEKIT_URL or TURN_SERVER_URL).",
  },
  {
    featureId: "DEV-001",
    systemId: "SYS-12",
    label: "Android Health Connect & Wear OS Sync",
    state: "requires_integration",
    assignedPrompt: 2,
    reason: "Requires native Android Health Connect SDK (androidx.health.connect:connect-client) and Play review.",
  },
  {
    featureId: "BUS-001",
    systemId: "SYS-14",
    label: "Trainer Storefronts, Billing Classification & Sandbox Commerce",
    state: "requires_credentials",
    assignedPrompt: 7,
    reason: "Versioned offers, Google Play vs External billing classification, timed holds, idempotent sandbox verification, refunds, entitlements, and per-currency reconciled ledgers are active; live charges and real payouts require configured Google Play Billing & Stripe Connect credentials.",
  },
  {
    featureId: "GYM-001",
    systemId: "SYS-13",
    label: "Gym / Studio Operations, Room Capacity, QR Check-In & Org RBAC",
    state: "available",
    assignedPrompt: 7,
    reason: "Multi-location studio rooms, concurrent final-seat protection, replay-protected one-time QR check-ins, front-desk/finance/removed-staff RBAC boundaries, and CRM pipeline active.",
  },
  {
    featureId: "COM-001",
    systemId: "SYS-11",
    label: "Community Hub, Privacy-Stripped Route Sharing, Private Groups, Challenges & Moderation",
    state: "available",
    assignedPrompt: 7,
    reason: "UGC terms gate, privacy-zone stripped route payloads, server-enforced private groups, verified-purchase reviews, single-credit canonical challenges, backend blocklists, and moderation queue active.",
  },
];

export function getFeatureAvailability(featureId: string): FeatureAvailabilityRecord | undefined {
  return FEATURE_AVAILABILITY.find((f) => f.featureId === featureId);
}

// ---------------------------------------------------------------------------
// 2. Typed Application Event Infrastructure (Section 11)
// ---------------------------------------------------------------------------

export type ApplicationEventType =
  | "UserRegistered"
  | "FitnessProfileUpdated"
  | "FitnessGoalCreated"
  | "ExerciseCreated"
  | "WorkoutCreated"
  | "WorkoutUpdated"
  | "WorkoutStarted"
  | "ExerciseStarted"
  | "SetStarted"
  | "SetCompleted"
  | "ExerciseCompleted"
  | "RestStarted"
  | "RestCompleted"
  | "WorkoutPaused"
  | "WorkoutResumed"
  | "WorkoutCompleted"
  | "WorkoutAbandoned"
  | "PersonalRecordAchieved"
  | "TrainingProgramAssigned"
  | "TrainingProgramUpdated"
  | "TrainingProgramCompleted"
  | "ReminderScheduled"
  | "MediaAttached"
  | "SynchronizationCompleted"
  | "ActivityCreated"
  | "ActivityStarted"
  | "GPSAcquired"
  | "GPSInterrupted"
  | "ActivityAutomaticallyPaused"
  | "ActivitySegmentCompleted"
  | "ActivityPersonalRecordAchieved"
  | "RouteSaved"
  | "SensorConnected"
  | "LiveTrackingStarted"
  | "CameraInitialized"
  | "CameraPermissionDenied"
  | "RecordingStarted"
  | "RecordingPaused"
  | "RecordingResumed"
  | "RecordingStopped"
  | "RecordingInterrupted"
  | "RecordingFailed"
  | "MediaSaved"
  | "MediaAttachedToActivity"
  | "MediaAttachedToWorkout"
  | "MediaAttachedToExercise"
  | "PoseAnalysisStarted"
  | "PoseAnalysisCompleted"
  | "PoseAnalysisFailed"
  | "ExerciseRecognized"
  | "RepetitionDetected"
  | "RepetitionCorrected"
  | "SetDetected"
  | "MovementFeedbackGenerated"
  | "EquipmentDetected"
  | "EquipmentScanCompleted"
  | "VideoProjectCreated"
  | "VideoProjectUpdated"
  | "VideoExportStarted"
  | "VideoExportCompleted"
  | "VideoExportFailed"
  | "MediaUploadCompleted"
  | "TrainerVideoSubmitted"
  | "TrainerFeedbackReceived"
  | "AvatarSelected"
  | "AvatarCustomized"
  | "AvatarDownloadStarted"
  | "AvatarDownloadCompleted"
  | "AvatarDownloadFailed"
  | "ExerciseAnimationLoaded"
  | "ExerciseAnimationFailed"
  | "VirtualTrainerSessionStarted"
  | "VirtualTrainerSessionCompleted"
  | "VirtualGroupWorkoutStarted"
  | "VirtualGroupWorkoutCompleted"
  | "VirtualEnvironmentLoaded"
  | "VirtualEnvironmentFailed"
  | "VirtualRunStarted"
  | "VirtualRunCompleted"
  | "VirtualRideStarted"
  | "VirtualRideCompleted"
  | "VirtualRaceJoined"
  | "VirtualRaceCompleted"
  | "MultiplayerSessionCreated"
  | "MultiplayerSessionJoined"
  | "MultiplayerParticipantConnected"
  | "MultiplayerParticipantDisconnected"
  | "MultiplayerSessionEnded"
  | "MotionRetargetingStarted"
  | "MotionRetargetingFailed"
  | "ARSessionStarted"
  | "ARSessionFailed"
  | "DigitalTwinSnapshotCreated"
  | "BodyScanConsentGranted"
  | "BodyScanCompleted"
  | "AIConversationStarted"
  | "AIRecommendationGenerated"
  | "AIRecommendationRejected"
  | "AIRecommendationApproved"
  | "AIActionExecuted"
  | "AIActionFailed"
  | "AIMemoryUpdated"
  | "AIConsentChanged"
  | "WorkoutProposalGenerated"
  | "TrainingProgramAdjusted"
  | "RecoveryEstimateUpdated"
  | "ReadinessEstimateUpdated"
  | "WellnessCheckInCompleted"
  | "TrainingLoadCalculated"
  | "PerformanceForecastGenerated"
  | "MuscleWorkloadUpdated"
  | "FoodRecognized"
  | "FoodEntryConfirmed"
  | "MealLogged"
  | "NutritionGoalUpdated"
  | "HydrationLogged"
  | "FitnessJournalUpdated"
  | "FitnessHabitCompleted"
  | "WeeklyReportGenerated"
  | "MonthlyReportGenerated";

export type EventProvenance = "user_action" | "local_engine" | "offline_sync" | "migration";

export interface ApplicationEvent {
  eventId: string;
  type: ApplicationEventType;
  userId: string;
  entityType: string;
  entityId: string;
  timestamp: string;
  version: number;
  provenance: EventProvenance;
  correlationId: string;
  metadata?: Record<string, string | number | boolean>;
}

export function createApplicationEvent(input: {
  type: ApplicationEventType;
  userId?: string;
  entityType: string;
  entityId: string;
  provenance?: EventProvenance;
  correlationId?: string;
  metadata?: Record<string, string | number | boolean>;
}): ApplicationEvent {
  // Strip any accidental sensitive keys from metadata before persisting
  const safeMeta: Record<string, string | number | boolean> = {};
  if (input.metadata) {
    for (const [k, v] of Object.entries(input.metadata)) {
      if (/password|token|secret|key|email|phone|ssn/i.test(k)) continue;
      safeMeta[k] = v;
    }
  }
  return {
    eventId: uid("aev"),
    type: input.type,
    userId: input.userId ?? "local-athlete",
    entityType: input.entityType,
    entityId: input.entityId,
    timestamp: new Date().toISOString(),
    version: 1,
    provenance: input.provenance ?? "user_action",
    correlationId: input.correlationId ?? uid("cor"),
    metadata: Object.keys(safeMeta).length ? safeMeta : undefined,
  };
}

// ---------------------------------------------------------------------------
// 3. Offline-First Synchronization & Conflict Resolution Contract (Section 55)
// ---------------------------------------------------------------------------

export type SyncStatus = "synced" | "pending" | "syncing" | "conflict" | "failed";
export type SyncOperation = "create" | "update" | "delete";

export interface SyncRecord {
  id: string;
  entityType:
    | "workoutSession"
    | "workoutPlan"
    | "trainingProgram"
    | "scheduledWorkout"
    | "fitnessGoal"
    | "customExercise"
    | "profile"
    | "equipmentProfile"
    | "activitySession"
    | "savedRoute"
    | "activitySegment"
    | "videoProject"
    | "poseAnalysisReport"
    | "trainerVideoSubmission"
    | "personalAvatar"
    | "digitalTwinSnapshot"
    | "bodyMeasurement"
    | "biometricReading"
    | "wellnessCheckIn"
    | "fitnessJournal"
    | "aiMemory";
  entityId: string;
  entityVersion: number;
  ownerId: string;
  operation: SyncOperation;
  status: SyncStatus;
  localModifiedAt: string;
  serverModifiedAt?: string;
  retryCount: number;
  deleted?: boolean;
  idempotencyKey: string;
}

export function enqueueSyncRecord(
  queue: SyncRecord[],
  input: {
    entityType: SyncRecord["entityType"];
    entityId: string;
    operation: SyncOperation;
    ownerId?: string;
  },
): SyncRecord[] {
  const now = new Date().toISOString();
  const existingIdx = queue.findIndex(
    (r) => r.entityType === input.entityType && r.entityId === input.entityId && r.status !== "synced",
  );
  if (existingIdx >= 0) {
    const existing = queue[existingIdx];
    const updated: SyncRecord = {
      ...existing,
      operation: existing.operation === "create" && input.operation === "update" ? "create" : input.operation,
      entityVersion: existing.entityVersion + 1,
      localModifiedAt: now,
      status: "pending",
      deleted: input.operation === "delete" ? true : existing.deleted,
    };
    return queue.map((r, i) => (i === existingIdx ? updated : r));
  }
  const next: SyncRecord = {
    id: uid("sync"),
    entityType: input.entityType,
    entityId: input.entityId,
    entityVersion: 1,
    ownerId: input.ownerId ?? "local-athlete",
    operation: input.operation,
    status: "pending",
    localModifiedAt: now,
    retryCount: 0,
    deleted: input.operation === "delete",
    idempotencyKey: `${input.entityType}:${input.entityId}:${Date.now()}`,
  };
  return [next, ...queue].slice(0, 200);
}

/**
 * Conflict resolution policy (Section 55):
 * - Completed workout sessions are immutable append-only performance facts:
 *   stale workout templates or older server versions NEVER overwrite a completed session.
 * - Mutable entities (plans, goals, schedules) prefer latest timestamp and flag conflict if equal.
 */
export function resolveSyncConflict(params: {
  entityType: SyncRecord["entityType"];
  localModifiedAt: string;
  serverModifiedAt: string;
  isCompletedSession?: boolean;
}): "keep_local" | "accept_server" | "manual_merge" {
  if (params.entityType === "workoutSession" || params.isCompletedSession) {
    return "keep_local";
  }
  const localMs = Date.parse(params.localModifiedAt);
  const serverMs = Date.parse(params.serverModifiedAt);
  if (Number.isNaN(localMs) || Number.isNaN(serverMs)) return "manual_merge";
  if (localMs > serverMs) return "keep_local";
  if (serverMs > localMs) return "accept_server";
  return "manual_merge";
}

/** Deduplicate completed workouts by id or matching (planId + date + title) during reconnect sync. */
export function deduplicateWorkoutSessions(sessions: WorkoutSession[]): WorkoutSession[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const out: WorkoutSession[] = [];
  for (const s of sessions) {
    const key = `${s.planId ?? "custom"}::${s.date.slice(0, 16)}::${s.title.trim().toLowerCase()}`;
    if (seenIds.has(s.id) || seenKeys.has(key)) continue;
    seenIds.add(s.id);
    seenKeys.add(key);
    out.push(s);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 4. Security, Privacy & User Data Isolation Controls (Sections 13, 56–58)
// ---------------------------------------------------------------------------

export type AccountModeRole =
  | "athlete"
  | "aspiring_trainer"
  | "coach"
  | "admin"
  | "support";

export const SELF_ASSIGNABLE_ROLES: AccountModeRole[] = [
  "athlete",
  "aspiring_trainer",
  "coach",
];

/** Prevents privilege escalation: ordinary users cannot self-assign admin or support roles. */
export function canSelfAssignRole(role: AccountModeRole): boolean {
  return SELF_ASSIGNABLE_ROLES.includes(role);
}

export interface OwnedPrivateRecord {
  id: string;
  ownerId?: string;
  visibility?: "private" | "shared_with_coach" | "public";
}

/** Strict ownership & isolation boundary check for private workout, exercise, and goal records. */
export function canAccessPrivateRecord(params: {
  actorUserId: string;
  actorRole: AccountModeRole;
  record: OwnedPrivateRecord;
  explicitCoachConsent?: boolean;
}): { allowed: boolean; reason: string } {
  const owner = params.record.ownerId ?? "local-athlete";
  if (!params.actorUserId.trim()) {
    return { allowed: false, reason: "Unauthenticated caller rejected." };
  }
  if (params.actorUserId === owner) {
    return { allowed: true, reason: "Owner access granted." };
  }
  if (params.actorRole === "coach" && params.explicitCoachConsent && params.record.visibility === "shared_with_coach") {
    return { allowed: true, reason: "Explicit client consent verified." };
  }
  if (params.actorRole === "support") {
    return { allowed: false, reason: "Support has no default access to raw private fitness records." };
  }
  return { allowed: false, reason: "Cross-user access denied by ownership isolation policy." };
}

export function assertAdminAction(actorRole: AccountModeRole, verifiedServerClaim = false): boolean {
  return actorRole === "admin" && verifiedServerClaim;
}

/** Sanitize formula-injection prefixes when exporting CSV data (Section 58). */
export function sanitizeCsvCell(value: string | number | undefined | null): string {
  const raw = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

// ---------------------------------------------------------------------------
// 5. Non-Destructive Database Schema Migration Engine (Section 53)
// ---------------------------------------------------------------------------

export const CURRENT_SCHEMA_VERSION = 9;

export interface MigrationReport {
  fromVersion: number;
  toVersion: number;
  migrated: boolean;
  preservedWorkouts: number;
  preservedRuns: number;
  preservedCustomExercises: number;
  notes: string[];
}

export function migratePersistedFitnessState<T extends Partial<FitnessState> & { schemaVersion?: number }>(
  raw: T,
  defaults: FitnessState,
): { state: FitnessState; report: MigrationReport } {
  const fromVersion = typeof raw.schemaVersion === "number" ? raw.schemaVersion : 1;
  const notes: string[] = [];

  // Preserve all existing user records non-destructively
  const mergedWorkoutSessions = deduplicateWorkoutSessions(
    Array.isArray(raw.workoutSessions) ? raw.workoutSessions : defaults.workoutSessions,
  );
  const mergedRunSessions = Array.isArray(raw.runSessions) ? raw.runSessions : defaults.runSessions;
  const mergedCustomExercises = Array.isArray(raw.customExercises)
    ? raw.customExercises
    : defaults.customExercises;

  if (fromVersion < 2) {
    notes.push("v1→v2: Backfilled companion selection, active session clock, and trainer consent records.");
  }
  if (fromVersion < 3) {
    notes.push(
      "v2→v3: Added equipment profiles, training programs, fitness calendar, measurable goals, interrupted workout recovery, offline downloads, and sync queue without altering historical logs.",
    );
  }
  if (fromVersion < 4) {
    notes.push(
      "v3→v4: Added independent GPS activity recovery, saved routes, fitness locations, segments, privacy zones, race goals, shoe/bike gear trackers, HR zone config, trusted contacts, live tracking shares, and Health Connect permission center.",
    );
  }
  if (fromVersion < 5) {
    notes.push(
      "v4→v5: Added nondestructive video projects, trainer branding presets, teleprompter scripts, pose/biomechanics reports, non-destructive video annotations, side-by-side comparisons, trainer video submissions, media consent grants, progress journal, and equipment scan logs.",
    );
  }
  if (fromVersion < 6) {
    notes.push(
      "v5→v6: Added Virtual Fitness OS preferences, 20-avatar customization profile, offline virtual asset registry, Digital Fitness Twin snapshots, optional consent-gated body measurements, and multiplayer room state while preserving all Prompts 01–03 history.",
    );
  }
  if (fromVersion < 7) {
    notes.push(
      "v6→v7: Added Master Fitness AI OS consent, layered coaching memories, audit/usage logs, biometric readings, voluntary wellness check-ins, unified nutrition OS (custom foods, recipes, pantry, grocery list, hydration log), fitness journal, flexible habits, and personal experiments while preserving all Prompts 01–04 history.",
    );
  }
  if (fromVersion < 8) {
    notes.push(
      "v7→v8: Added Prompt 06 Professional Trainer Academy (enrollments, 24-lesson progress, offline downloads, versioned assessments, simulated clients, practical submissions/reviews, completion records), RBAC client relationships, live coaching sessions, and audit events while preserving all Prompts 01–05 history.",
    );
  }
  if (fromVersion < 9) {
    notes.push(
      "v8→v9: Added Prompt 07 Fitness Business & Community state (professional profiles, versioned storefront offers, billing classification, checkout holds, orders/payments/subscriptions/entitlements/packages, reconciled ledgers, gym ops, CRM leads, creator media, privacy-stripped community posts, private groups, events, canonical challenges, verified reviews, and moderation cases) while preserving all Prompts 01–06 history.",
    );
  }

  const migratedState: FitnessState = {
    ...defaults,
    ...raw,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profile: raw.profile ? { ...defaults.profile, ...raw.profile } : defaults.profile,
    occupation: raw.occupation ? { ...defaults.occupation, ...raw.occupation } : defaults.occupation,
    equipment: raw.equipment ? { ...defaults.equipment, ...raw.equipment } : defaults.equipment,
    dietary: raw.dietary ? { ...defaults.dietary, ...raw.dietary } : defaults.dietary,
    settings: raw.settings ? { ...defaults.settings, ...raw.settings } : defaults.settings,
    workoutPlans: Array.isArray(raw.workoutPlans) ? raw.workoutPlans : defaults.workoutPlans,
    workoutSessions: mergedWorkoutSessions,
    runSessions: mergedRunSessions,
    customExercises: mergedCustomExercises,
    equipmentProfiles:
      Array.isArray(raw.equipmentProfiles) && raw.equipmentProfiles.length > 0
        ? raw.equipmentProfiles
        : defaults.equipmentProfiles,
    activeEquipmentProfileId: raw.activeEquipmentProfileId ?? defaults.activeEquipmentProfileId,
    trainingPrograms: Array.isArray(raw.trainingPrograms)
      ? raw.trainingPrograms
      : defaults.trainingPrograms,
    scheduledWorkouts: Array.isArray(raw.scheduledWorkouts)
      ? raw.scheduledWorkouts
      : defaults.scheduledWorkouts,
    fitnessGoals: Array.isArray(raw.fitnessGoals) ? raw.fitnessGoals : defaults.fitnessGoals,
    favoriteExerciseIds: Array.isArray(raw.favoriteExerciseIds) ? raw.favoriteExerciseIds : [],
    recentExerciseIds: Array.isArray(raw.recentExerciseIds) ? raw.recentExerciseIds : [],
    inProgressWorkout: raw.inProgressWorkout === undefined ? null : raw.inProgressWorkout,
    inProgressActivity: raw.inProgressActivity === undefined ? null : raw.inProgressActivity,
    savedRoutes: Array.isArray(raw.savedRoutes) ? raw.savedRoutes : defaults.savedRoutes,
    fitnessLocations: Array.isArray(raw.fitnessLocations) ? raw.fitnessLocations : defaults.fitnessLocations,
    activitySegments: Array.isArray(raw.activitySegments) ? raw.activitySegments : defaults.activitySegments,
    privacyZones: Array.isArray(raw.privacyZones) ? raw.privacyZones : defaults.privacyZones,
    raceGoals: Array.isArray(raw.raceGoals) ? raw.raceGoals : defaults.raceGoals,
    runningShoes: Array.isArray(raw.runningShoes) ? raw.runningShoes : defaults.runningShoes,
    bicycles: Array.isArray(raw.bicycles) ? raw.bicycles : defaults.bicycles,
    trustedContacts: Array.isArray(raw.trustedContacts) ? raw.trustedContacts : defaults.trustedContacts,
    liveTrackingShares: Array.isArray(raw.liveTrackingShares) ? raw.liveTrackingShares : defaults.liveTrackingShares,
    healthConnectPermissions: Array.isArray(raw.healthConnectPermissions)
      ? raw.healthConnectPermissions
      : defaults.healthConnectPermissions,
    connectedBleDevices: Array.isArray(raw.connectedBleDevices)
      ? raw.connectedBleDevices
      : defaults.connectedBleDevices,
    hrZoneConfig: raw.hrZoneConfig ?? defaults.hrZoneConfig,
    videoProjects: Array.isArray(raw.videoProjects) ? raw.videoProjects : defaults.videoProjects,
    trainerBrandingPresets: Array.isArray(raw.trainerBrandingPresets)
      ? raw.trainerBrandingPresets
      : defaults.trainerBrandingPresets,
    teleprompterScripts: Array.isArray(raw.teleprompterScripts)
      ? raw.teleprompterScripts
      : defaults.teleprompterScripts,
    poseAnalysisReports: Array.isArray(raw.poseAnalysisReports)
      ? raw.poseAnalysisReports
      : defaults.poseAnalysisReports,
    videoAnnotations: Array.isArray(raw.videoAnnotations)
      ? raw.videoAnnotations
      : defaults.videoAnnotations,
    videoComparisons: Array.isArray(raw.videoComparisons)
      ? raw.videoComparisons
      : defaults.videoComparisons,
    trainerVideoSubmissions: Array.isArray(raw.trainerVideoSubmissions)
      ? raw.trainerVideoSubmissions
      : defaults.trainerVideoSubmissions,
    mediaAccessGrants: Array.isArray(raw.mediaAccessGrants)
      ? raw.mediaAccessGrants
      : defaults.mediaAccessGrants,
    progressJournalEntries: Array.isArray(raw.progressJournalEntries)
      ? raw.progressJournalEntries
      : defaults.progressJournalEntries,
    equipmentScans: Array.isArray(raw.equipmentScans)
      ? raw.equipmentScans
      : defaults.equipmentScans,
    virtualFitness: raw.virtualFitness
      ? { ...defaults.virtualFitness!, ...raw.virtualFitness }
      : defaults.virtualFitness,
    personalAvatar: raw.personalAvatar ?? defaults.personalAvatar,
    virtualAssetDownloads: Array.isArray(raw.virtualAssetDownloads)
      ? raw.virtualAssetDownloads
      : defaults.virtualAssetDownloads,
    digitalTwinSnapshots: Array.isArray(raw.digitalTwinSnapshots)
      ? raw.digitalTwinSnapshots
      : defaults.digitalTwinSnapshots,
    bodyMeasurements: Array.isArray(raw.bodyMeasurements)
      ? raw.bodyMeasurements
      : defaults.bodyMeasurements,
    multiplayerRooms: Array.isArray(raw.multiplayerRooms)
      ? raw.multiplayerRooms
      : defaults.multiplayerRooms,
    virtualClassesCompletedCount:
      typeof raw.virtualClassesCompletedCount === "number"
        ? raw.virtualClassesCompletedCount
        : defaults.virtualClassesCompletedCount ?? 0,
    aiConsent: raw.aiConsent
      ? { ...defaults.aiConsent!, ...raw.aiConsent, modelTrainingOptIn: false }
      : defaults.aiConsent,
    aiMemories: Array.isArray(raw.aiMemories) ? raw.aiMemories : defaults.aiMemories,
    aiConversation: Array.isArray(raw.aiConversation) ? raw.aiConversation : defaults.aiConversation,
    aiProposals: Array.isArray(raw.aiProposals) ? raw.aiProposals : defaults.aiProposals,
    aiAuditTrail: Array.isArray(raw.aiAuditTrail) ? raw.aiAuditTrail : defaults.aiAuditTrail,
    aiUsageRecords: Array.isArray(raw.aiUsageRecords) ? raw.aiUsageRecords : defaults.aiUsageRecords,
    biometricReadings: Array.isArray(raw.biometricReadings) ? raw.biometricReadings : defaults.biometricReadings,
    wellnessCheckIns: Array.isArray(raw.wellnessCheckIns) ? raw.wellnessCheckIns : defaults.wellnessCheckIns,
    customFoods: Array.isArray(raw.customFoods) ? raw.customFoods : defaults.customFoods,
    recipes: Array.isArray(raw.recipes) ? raw.recipes : defaults.recipes,
    pantryItems: Array.isArray(raw.pantryItems) ? raw.pantryItems : defaults.pantryItems,
    groceryList: Array.isArray(raw.groceryList) ? raw.groceryList : defaults.groceryList,
    hydrationLog: Array.isArray(raw.hydrationLog) ? raw.hydrationLog : defaults.hydrationLog,
    fitnessExperiments: Array.isArray(raw.fitnessExperiments) ? raw.fitnessExperiments : defaults.fitnessExperiments,
    fitnessJournal: Array.isArray(raw.fitnessJournal) ? raw.fitnessJournal : defaults.fitnessJournal,
    fitnessHabits: Array.isArray(raw.fitnessHabits) ? raw.fitnessHabits : defaults.fitnessHabits,
    academy: raw.academy && defaults.academy ? { ...defaults.academy, ...raw.academy } : defaults.academy,
    businessCommunity:
      raw.businessCommunity && defaults.businessCommunity
        ? { ...defaults.businessCommunity, ...raw.businessCommunity }
        : defaults.businessCommunity,
    progressionHistory: Array.isArray(raw.progressionHistory) ? raw.progressionHistory : [],
    offlineDownloads: Array.isArray(raw.offlineDownloads) ? raw.offlineDownloads : [],
    syncQueue: Array.isArray(raw.syncQueue) ? raw.syncQueue : [],
    applicationEvents: Array.isArray(raw.applicationEvents) ? raw.applicationEvents : [],
    ownerId: raw.ownerId ?? "local-athlete",
  };

  return {
    state: migratedState,
    report: {
      fromVersion,
      toVersion: CURRENT_SCHEMA_VERSION,
      migrated: fromVersion < CURRENT_SCHEMA_VERSION,
      preservedWorkouts: mergedWorkoutSessions.length,
      preservedRuns: mergedRunSessions.length,
      preservedCustomExercises: mergedCustomExercises.length,
      notes,
    },
  };
}

// ---------------------------------------------------------------------------
// 6. Future Integration Contracts (Prompts 02–07)
// ---------------------------------------------------------------------------

/** Prompt 02 Contract: Outdoor GPS & Wearable Activity Integration */
export interface GpsActivityIntegrationContract {
  unifiedSessionId: string;
  sportType: "run" | "walk" | "cycle" | "hike" | "indoor_cardio" | "swim";
  routeRefId?: string;
  externalActivityId?: string;
  healthConnectRecordId?: string;
  provenance: "device_gps" | "health_connect" | "wear_os" | "manual";
}

/** Prompt 03 Contract: Camera Recording & Computer Vision Pose Integration */
export interface CameraPoseIntegrationContract {
  workoutSessionId: string;
  exerciseSetId: string;
  mediaVaultRefId: string;
  videoTimestampMs: number;
  autoRepCount?: number;
  userCorrectedRepCount?: number;
  poseModelVersion?: string;
  confidenceScore?: number;
}

/** Prompt 04 Contract: Virtual Fitness, Animated Avatars & Multiplayer Integration */
export interface VirtualAvatarIntegrationContract {
  companionId: string;
  workoutPlanId: string;
  exerciseAnimationRefId?: string;
  tempoSpec: string;
  virtualEnvironmentId?: string;
  sessionMode: "solo" | "virtual_trainer" | "group_room";
}

/** Prompt 05 Contract: AI Coaching & Sports Science Proposal Integration */
export interface AiCoachingProposalContract {
  proposalId: string;
  provenance: "local_rules" | "gemini_coach";
  confidence: number;
  uncertaintyNote: string;
  requiresUserApproval: true;
  approvedAt?: string;
}

/** Prompt 06 Contract: Trainer Academy & Client Assignment Integration */
export interface TrainerAssignmentContract {
  trainerId: string;
  clientId: string;
  programId: string;
  grantedCategories: ("workouts" | "routes" | "nutrition" | "clips")[];
  assignedAt: string;
}

/** Prompt 07 Contract: Social Sharing, Smart Gym & Marketplace Integration */
export interface SocialMarketplaceContract {
  publicProfileOptIn: boolean;
  sharedWorkoutIds: string[];
  gymFacilityId?: string;
  entitlementTier: "free" | "pro" | "coach";
}

// ---------------------------------------------------------------------------
// 7. Equipment Profile Presets
// ---------------------------------------------------------------------------

export interface EquipmentProfile {
  id: string;
  name: string;
  environment: "home" | "commercial_gym" | "hotel" | "outdoor" | "bodyweight" | "studio";
  equipment: Equipment;
}

export const DEFAULT_EQUIPMENT_PROFILES: EquipmentProfile[] = [
  {
    id: "eq-home",
    name: "Home Gym",
    environment: "home",
    equipment: {
      bodyweight: true,
      dumbbells: true,
      bands: true,
      chair: true,
      pullupBar: false,
      kettlebell: true,
    },
  },
  {
    id: "eq-commercial",
    name: "Commercial Gym",
    environment: "commercial_gym",
    equipment: {
      bodyweight: true,
      dumbbells: true,
      bands: true,
      chair: true,
      pullupBar: true,
      kettlebell: true,
    },
  },
  {
    id: "eq-bodyweight",
    name: "No Equipment (Bodyweight)",
    environment: "bodyweight",
    equipment: {
      bodyweight: true,
      dumbbells: false,
      bands: false,
      chair: false,
      pullupBar: false,
      kettlebell: false,
    },
  },
  {
    id: "eq-hotel",
    name: "Hotel / Travel",
    environment: "hotel",
    equipment: {
      bodyweight: true,
      dumbbells: true,
      bands: false,
      chair: true,
      pullupBar: false,
      kettlebell: false,
    },
  },
  {
    id: "eq-outdoor",
    name: "Outdoor Park",
    environment: "outdoor",
    equipment: {
      bodyweight: true,
      dumbbells: false,
      bands: true,
      chair: true,
      pullupBar: true,
      kettlebell: false,
    },
  },
];

export function ownedEquipmentKeys(eq: Equipment): EquipmentKey[] {
  return (Object.keys(eq) as EquipmentKey[]).filter((k) => eq[k]);
}
