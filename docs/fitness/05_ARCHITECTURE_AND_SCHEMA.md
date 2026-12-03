# System Architecture, Database Schema, Migrations & Prompt 02–07 Contracts

## 1. Fifteen-System Architecture & Clean Layer Separation
- **Domain & Engine Layer (`/os/src/lib/`):** Pure TypeScript modules decoupled from React UI and unit-tested directly under `node:test`:
  - `foundation.ts` (`SYS-01`, `SYS-15`): 15-system catalog, `FEATURE_AVAILABILITY`, 24-event `ApplicationEvent` bus, `SyncRecord` queue, conflict resolution, `migratePersistedFitnessState`, RBAC guards, Prompt 02–07 integration contracts, equipment profiles.
  - `exercise-catalog.ts` (`SYS-01`): 122 validated exercises, 18 categories, 18 anatomical zones, offline multi-filter search, equipment substitution engine, JSON/CSV import validator.
  - `programs-and-sessions.ts` (`SYS-01`): 30 starter programs, workout session state machine, previous performance lookup, conservative progressive overload, timezone-safe calendar helpers, comprehensive PR calculator, automatic goal progress.
  - Preserved modules: `exercises.ts`, `exercise-animation.ts`, `companions.ts`, `analytics.ts`, `gps.ts`, `alarms.ts`, `ecosystem.ts`, `voice-coach.ts`, `workout-videos.ts`, `media-vault.ts`.
- **Persistence & Store Layer (`/os/src/lib/store.ts`):** Zustand store persisted to `localStorage["forge-v1"]` with `skipHydration: true` + `migratePersistedFitnessState` on `hydrate()`, plus IndexedDB for recorded clips.
- **UI Presentation Layer (`/os/src/components/` & `/os/src/routes/`):** Responsive dark/light components adhering to reduced-motion and accessibility labels.

## 2. Database Schema Evolution & Non-Destructive Migrations (`v1 → v3`)
- **Schema Version 1 (Legacy):** `profile`, `occupation`, `equipment`, `dietary`, `workoutPlans`, `workoutSessions`, `runPlans`, `runSessions`, `groceryScans`, `mealPlans`, `foodLog`, `vitalsByDate`, `weightLog`.
- **Schema Version 2:** Added `settings.workoutCompanionId`, `activeSession`, `reminders`, `trainerClients`, `academyCompletedIds`, `challenges`, `contentReports`, `auditLog`.
- **Schema Version 3 (Prompt 01):** Added `schemaVersion: 3`, `ownerId`, `equipmentProfiles[]`, `activeEquipmentProfileId`, `inProgressWorkout`, `favoriteExerciseIds[]`, `recentExerciseIds[]`, `trainingPrograms[]`, `scheduledWorkouts[]`, `fitnessGoals[]`, `progressionHistory[]`, `offlineDownloads[]`, `syncQueue[]`, `applicationEvents[]`, `settings.accountMode`, `settings.wifiOnlyDownloads`.
- **Non-Destructive Guarantee:** `migratePersistedFitnessState()` preserves 100% of existing `workoutSessions`, `runSessions`, and `customExercises`, deduplicates duplicate session records, and marks any persisted `active`/`resting` session as `interrupted` on cold start so the Interrupted Workout Recovery banner surfaces safely.

## 3. Offline Sync & Conflict Resolution Policy
1. Mutations enqueue coalesced `SyncRecord` entries (`pending` → `synced` via `flushOfflineSyncQueue()`).
2. **Immutable Completed Sessions:** `resolveSyncConflict()` ALWAYS returns `"keep_local"` for completed `workoutSession` records so stale templates or out-of-order server updates never overwrite recorded performance.
3. **Deduplication:** `deduplicateWorkoutSessions()` eliminates duplicate IDs or identical `(planId, minuteTimestamp, title)` records during reconnect replay.

## 4. Prompt 02–07 Integration Contracts (`os/src/lib/foundation.ts`)
- **Prompt 02 (`GpsActivityIntegrationContract`):** `unifiedSessionId`, `sportType`, `routeRefId`, `healthConnectRecordId`, `provenance`.
- **Prompt 03 (`CameraPoseIntegrationContract`):** `workoutSessionId`, `exerciseSetId`, `mediaVaultRefId`, `videoTimestampMs`, `autoRepCount`, `userCorrectedRepCount`, `confidenceScore`.
- **Prompt 04 (`VirtualAvatarIntegrationContract`):** `companionId`, `workoutPlanId`, `exerciseAnimationRefId`, `tempoSpec`, `sessionMode`.
- **Prompt 05 (`AiCoachingProposalContract`):** `proposalId`, `provenance`, `confidence`, `uncertaintyNote`, `requiresUserApproval: true`.
- **Prompt 06 (`TrainerAssignmentContract`):** `trainerId`, `clientId`, `programId`, `grantedCategories`.
- **Prompt 07 (`SocialMarketplaceContract`):** `publicProfileOptIn`, `sharedWorkoutIds`, `gymFacilityId`, `entitlementTier`.
