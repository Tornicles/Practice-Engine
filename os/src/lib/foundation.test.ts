import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertAdminAction,
  canAccessPrivateRecord,
  canSelfAssignRole,
  createApplicationEvent,
  CURRENT_SCHEMA_VERSION,
  deduplicateWorkoutSessions,
  DEFAULT_EQUIPMENT_PROFILES,
  enqueueSyncRecord,
  FEATURE_AVAILABILITY,
  migratePersistedFitnessState,
  resolveSyncConflict,
  sanitizeCsvCell,
  SYSTEM_CATALOG,
} from "./foundation";
import { createSeed } from "./seed";

describe("Prompt 01 Shared Foundation & Security Contracts", () => {
  it("registers all 15 systems and explicit feature availability states", () => {
    assert.equal(SYSTEM_CATALOG.length, 15);
    assert.equal(SYSTEM_CATALOG[0].id, "SYS-01");
    assert.equal(SYSTEM_CATALOG[14].id, "SYS-15");
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "available" && f.assignedPrompt === 1));
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "available" && f.assignedPrompt === 3));
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "available" && f.assignedPrompt === 4));
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "requires_hardware" && f.assignedPrompt === 4));
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "available" && f.assignedPrompt === 5));
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "requires_hardware" && f.assignedPrompt === 5));
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "under_development" && f.assignedPrompt === 6));
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "requires_hardware" && f.assignedPrompt === 2));
    assert.ok(FEATURE_AVAILABILITY.some((f) => f.state === "requires_hardware" && f.assignedPrompt === 3));
    assert.equal(DEFAULT_EQUIPMENT_PROFILES.length, 5);
  });

  it("strips sensitive keys from ApplicationEvent metadata", () => {
    const ev = createApplicationEvent({
      type: "FitnessProfileUpdated",
      entityType: "profile",
      entityId: "u-1",
      metadata: {
        goal: "build",
        password: "secret",
        apiToken: "tok_123",
        email: "a@b.com",
      },
    });
    assert.equal(ev.type, "FitnessProfileUpdated");
    assert.equal(ev.metadata?.goal, "build");
    assert.equal(ev.metadata?.password, undefined);
    assert.equal(ev.metadata?.apiToken, undefined);
    assert.equal(ev.metadata?.email, undefined);
  });

  it("migrates legacy v1 persisted state non-destructively to v3 without losing history", () => {
    const defaults = createSeed();
    const legacyV1 = {
      profile: { ...defaults.profile, name: "Legacy Athlete" },
      workoutSessions: [
        {
          id: "ws-legacy-1",
          title: "Legacy Pull Day",
          date: "2026-01-10T10:00:00.000Z",
          minutes: 40,
          blocksDone: 4,
          blocksTotal: 4,
        },
      ],
      runSessions: [
        {
          id: "rs-legacy-1",
          date: "2026-01-12T08:00:00.000Z",
          distanceKm: 5.2,
          durationMin: 31,
        },
      ],
      customExercises: [
        {
          id: "cx-legacy-1",
          name: "Legacy Landmine Press",
          muscles: ["shoulders" as const],
          pattern: "push" as const,
          equipment: ["dumbbells" as const],
          level: 2 as const,
          impact: "low" as const,
          cues: ["Brace core"],
        },
      ],
    };

    const { state, report } = migratePersistedFitnessState(legacyV1, defaults);
    assert.equal(report.fromVersion, 1);
    assert.equal(report.toVersion, CURRENT_SCHEMA_VERSION);
    assert.equal(report.migrated, true);
    assert.equal(report.preservedWorkouts, 1);
    assert.equal(report.preservedRuns, 1);
    assert.equal(report.preservedCustomExercises, 1);
    assert.equal(state.profile.name, "Legacy Athlete");
    assert.equal(state.workoutSessions[0].id, "ws-legacy-1");
    assert.equal(state.customExercises[0].id, "cx-legacy-1");
    assert.ok(state.equipmentProfiles.length >= 5);
    assert.equal(state.inProgressWorkout, null);
  });

  it("enforces offline sync conflict resolution and deduplication", () => {
    // Completed workout sessions are immutable and never overwritten by stale server updates
    assert.equal(
      resolveSyncConflict({
        entityType: "workoutSession",
        localModifiedAt: "2026-02-01T10:00:00Z",
        serverModifiedAt: "2026-02-02T10:00:00Z",
        isCompletedSession: true,
      }),
      "keep_local",
    );

    // Mutable workout plan prefers newer timestamp
    assert.equal(
      resolveSyncConflict({
        entityType: "workoutPlan",
        localModifiedAt: "2026-02-01T10:00:00Z",
        serverModifiedAt: "2026-02-02T10:00:00Z",
      }),
      "accept_server",
    );

    // Deduplicates duplicate session writes on reconnect
    const deduped = deduplicateWorkoutSessions([
      { id: "ws-a", planId: "wp-1", title: "Full Body", date: "2026-03-01T12:00:00Z", minutes: 30, blocksDone: 4, blocksTotal: 4 },
      { id: "ws-b", planId: "wp-1", title: "Full Body", date: "2026-03-01T12:00:45Z", minutes: 30, blocksDone: 4, blocksTotal: 4 },
      { id: "ws-c", planId: "wp-1", title: "Full Body", date: "2026-03-02T12:00:00Z", minutes: 30, blocksDone: 4, blocksTotal: 4 },
    ]);
    assert.equal(deduped.length, 2);

    // Coalesces pending sync queue records for same entity
    let q = enqueueSyncRecord([], { entityType: "workoutPlan", entityId: "wp-1", operation: "create" });
    q = enqueueSyncRecord(q, { entityType: "workoutPlan", entityId: "wp-1", operation: "update" });
    assert.equal(q.length, 1);
    assert.equal(q[0].operation, "create");
    assert.equal(q[0].entityVersion, 2);
  });

  it("prevents privilege escalation and cross-user private record access", () => {
    assert.equal(canSelfAssignRole("athlete"), true);
    assert.equal(canSelfAssignRole("aspiring_trainer"), true);
    assert.equal(canSelfAssignRole("coach"), true);
    assert.equal(canSelfAssignRole("admin"), false);
    assert.equal(canSelfAssignRole("support"), false);

    assert.equal(assertAdminAction("admin", false), false);
    assert.equal(assertAdminAction("admin", true), true);

    const privateWorkout = { id: "ws-private", ownerId: "user-a", visibility: "private" as const };
    assert.equal(
      canAccessPrivateRecord({ actorUserId: "user-a", actorRole: "athlete", record: privateWorkout }).allowed,
      true,
    );
    assert.equal(
      canAccessPrivateRecord({ actorUserId: "user-b", actorRole: "athlete", record: privateWorkout }).allowed,
      false,
    );
    assert.equal(
      canAccessPrivateRecord({ actorUserId: "sup-1", actorRole: "support", record: privateWorkout }).allowed,
      false,
    );
    assert.equal(
      canAccessPrivateRecord({
        actorUserId: "coach-1",
        actorRole: "coach",
        record: { id: "ws-shared", ownerId: "user-a", visibility: "shared_with_coach" },
        explicitCoachConsent: true,
      }).allowed,
      true,
    );
  });

  it("neutralizes spreadsheet formula injection in CSV export cells", () => {
    assert.equal(sanitizeCsvCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
    assert.equal(sanitizeCsvCell("+SUM(A1:A2)"), `"'+SUM(A1:A2)"`);
    assert.equal(sanitizeCsvCell(`Normal "quoted" text`), `"""Normal ""quoted"" text"""`.slice(2, -2));
  });
});
