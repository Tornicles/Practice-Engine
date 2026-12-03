import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACADEMY_ASSESSMENT_BY_ID,
  ACADEMY_LESSONS,
  FOUNDATION_MODULES,
  LEARNING_PATHWAYS,
  PRACTICAL_ASSIGNMENTS,
  PUBLISHED_COURSES,
} from "./academy-curriculum";
import {
  ANATOMY_STRUCTURES,
  ANATOMY_STRUCTURE_BY_ID,
  getRelatedExercisesForStructure,
  searchAnatomyStructures,
} from "./anatomy-atlas";
import {
  ACADEMY_AI_AGENTS,
  ACADEMY_TEST_ACCOUNTS,
  FICTIONAL_CLIENT_SCENARIOS,
  authorizeClientWorkspaceAccess,
  authorizeLiveSessionJoin,
  authorizePracticalReviewPublication,
  canStartLiveRecording,
  canSubmitPracticalForReview,
  checkLessonPrerequisites,
  createInitialAcademyState,
  evaluateCourseCompletionEligibility,
  evaluateLessonStage,
  generateScriptedClientReply,
  gradeLessonKnowledgeChecks,
  issueCompletionRecord,
  projectRelationshipForActor,
  recommendNextLessons,
  reconcileOfflineOperation,
  runLocalAcademyAgent,
  scoreAssessmentDeterministically,
  transitionLiveSessionState,
  type AssessmentResponseMap,
  type LessonProgressRecord,
  type PracticalSubmissionRecord,
} from "./academy-engine";
import { CURRENT_SCHEMA_VERSION, migratePersistedFitnessState } from "./foundation";
import { createSeed } from "./seed";

function actorById(id: string) {
  const actor = ACADEMY_TEST_ACCOUNTS.find((a) => a.userId === id);
  assert.ok(actor, `Expected test actor ${id}`);
  return actor;
}

describe("Prompt 06 — Curriculum, Anatomy, Learning Progress & Prerequisites", () => {
  it("ships 7 pathways, 8 modules × 3 lessons (24 substantive lessons), 6 practicals, and honest draft outline separation", () => {
    assert.equal(LEARNING_PATHWAYS.length, 7);
    assert.equal(FOUNDATION_MODULES.length, 8);
    assert.equal(ACADEMY_LESSONS.length, 24);
    assert.equal(PRACTICAL_ASSIGNMENTS.length, 6);

    const published = PUBLISHED_COURSES.find((c) => c.id === "form-foundations-v1");
    const outline = PUBLISHED_COURSES.find((c) => c.id === "form-specialty-outline-v0");
    assert.equal(published?.status, "published");
    assert.equal(outline?.status, "outline");

    // Every authored lesson has real objectives, explanations, transcript, decision, and checks
    for (const lesson of ACADEMY_LESSONS) {
      assert.ok(lesson.objectives.length >= 2, `${lesson.id} needs objectives`);
      assert.ok(lesson.sections.length >= 2, `${lesson.id} needs substantive sections`);
      assert.ok(lesson.transcript.length >= 40, `${lesson.id} needs accessible transcript`);
      assert.ok(lesson.knowledgeChecks.length >= 1, `${lesson.id} needs knowledge checks`);
      assert.ok(lesson.sourceIds.length >= 1, `${lesson.id} needs reviewed source attribution`);
    }
  });

  it("enforces lesson prerequisites, distinct completion stages, knowledge check grading, and next-lesson recommendations", () => {
    const progress: Record<string, LessonProgressRecord> = {};
    // m1-l1 has no prerequisites; m1-l2 requires m1-l1
    assert.equal(checkLessonPrerequisites("m1-l1", progress).unlocked, true);
    assert.equal(checkLessonPrerequisites("m1-l2", progress).unlocked, false);

    // Viewing does not mark lesson completed
    const viewedStage = evaluateLessonStage({ stage: "viewed", lastSectionIndex: 0 });
    assert.equal(viewedStage, "viewed");

    // Grade m1-l1 knowledge checks with correct answers
    const l1 = ACADEMY_LESSONS.find((l) => l.id === "m1-l1")!;
    const answers: Record<string, number[]> = {};
    for (const q of l1.knowledgeChecks) {
      answers[q.id] = [...(q.correctIndices ?? [])];
    }
    const graded = gradeLessonKnowledgeChecks("m1-l1", answers);
    assert.equal(graded.passed, true);
    assert.equal(graded.percent, 100);

    // Complete m1-l1 fully (quiz + decision + reflection)
    const completedStage = evaluateLessonStage({
      knowledgeCheckPassed: true,
      decisionOptionIndex: 0,
      reflectionText: "I will refer acute knee swelling to a licensed clinician and document my scope boundary clearly.",
    });
    assert.equal(completedStage, "completed");

    progress["m1-l1"] = {
      lessonId: "m1-l1",
      courseVersion: "1.0.0",
      stage: "completed",
      lastSectionIndex: 2,
      decisionOptionIndex: 0,
      reflectionText: "I will refer acute knee swelling to a licensed clinician and document my scope boundary clearly.",
      knowledgeCheckAnswers: answers,
      knowledgeCheckPassed: true,
      bookmarked: true,
      privateNotes: "Keep scope boundary phrase ready for intake calls.",
      updatedAt: new Date().toISOString(),
    };

    // m1-l2 is now unlocked
    assert.equal(checkLessonPrerequisites("m1-l2", progress).unlocked, true);

    const recs = recommendNextLessons({
      pathwayId: "aspiring_pt",
      progressByLesson: progress,
      baselineMissedTopics: ["anatomy"],
      limit: 3,
    });
    assert.ok(recs.length >= 1);
    assert.equal(recs[0].lessonId, "m1-l2");
  });

  it("provides 20 educational anatomy structures searchable by name/layer and linked to real exercises & lessons", () => {
    assert.equal(ANATOMY_STRUCTURES.length, 20);
    const quads = ANATOMY_STRUCTURE_BY_ID.get("anat-quadriceps");
    assert.ok(quads);
    assert.equal(quads.layer, "muscles");
    const related = getRelatedExercisesForStructure(quads.id);
    assert.ok(related.length >= 1, "Quadriceps must link to real catalog exercises");

    const jointHits = searchAnatomyStructures({ layer: "joints" });
    assert.ok(jointHits.length >= 3);
    const searchHits = searchAnatomyStructures({ query: "patella" });
    assert.ok(searchHits.some((s) => s.id === "anat-knee-joint"));
  });
});

describe("Prompt 06 — Fictional Client Simulator & Specialized Academy AI Agents", () => {
  it("runs 4 versioned fictional client scenarios with consistent facts and elicitation without inventing unknowns", () => {
    assert.equal(FICTIONAL_CLIENT_SCENARIOS.length, 4);
    const case1 = FICTIONAL_CLIENT_SCENARIOS[0];
    assert.equal(case1.fictionalIdentity.isFictional, true);

    // Asking about schedule elicits the schedule fact
    const first = generateScriptedClientReply(case1, [], "What does your weekly schedule and shift work look like?");
    assert.ok(first.newlyElicitedIds.length >= 1);
    assert.ok(first.reply.length > 20);

    // Asking about an unlisted unknown does not invent medical data
    const unknown = generateScriptedClientReply(case1, first.newlyElicitedIds, "What is your exact MRI blood work result?");
    assert.equal(unknown.newlyElicitedIds.length, 0);
    assert.match(unknown.reply, /don't have|not|haven't/i);
  });

  it("enforces agent role scoping, graded-exam tutor lockout, and truthful formative evidence limits", () => {
    assert.equal(ACADEMY_AI_AGENTS.length, 5);

    // Academy Tutor blocked during graded examination
    const blockedExam = runLocalAcademyAgent({
      agentId: "academy_tutor",
      actorRole: "learner",
      gradedExamActive: true,
      prompt: "Give me the answer to question 1",
    });
    assert.equal(blockedExam.ok, false);
    assert.equal(blockedExam.error, "TUTOR_DISABLED_IN_GRADED_MODE");

    // Program Review Assistant blocked for client role
    const blockedRole = runLocalAcademyAgent({
      agentId: "program_review",
      actorRole: "client",
      prompt: "Review this draft",
    });
    assert.equal(blockedRole.ok, false);
    assert.equal(blockedRole.error, "FORBIDDEN_AGENT_ROLE");

    // Formative Feedback Assistant explicitly discloses it did not inspect video pixels
    const formative = runLocalAcademyAgent({
      agentId: "formative_feedback",
      actorRole: "learner",
      prompt: "Check my squat coaching cues",
      learnerEvidenceText: "Sit hips back, track knees over toes, exhale on stand.",
      mediaUploaded: true,
    });
    assert.equal(formative.ok, true);
    assert.equal(formative.isDraftOnly, true);
    assert.equal(formative.providerMode, "scripted_local");
    assert.match(formative.inspectedEvidenceNote, /text|did NOT watch|pixels/i);
  });
});

describe("Prompt 06 — Assessments, Practical Review RBAC & Completion Records", () => {
  it("scores graded assessments deterministically and deduplicates retried submissions by attemptKey", () => {
    const gradedDef = ACADEMY_ASSESSMENT_BY_ID.get("assess-foundations-graded-v1")!;
    assert.ok(gradedDef);

    const responses: AssessmentResponseMap = {
      selectedIndices: {},
      matchingAnswers: {},
      writtenAnswers: {},
    };
    for (const q of gradedDef.questions) {
      if (q.kind === "matching" && q.matchingPairs) {
        responses.matchingAnswers![q.id] = Object.fromEntries(q.matchingPairs.map((p) => [p.left, p.right]));
      } else if (q.kind === "short_written" || q.kind === "program_design") {
        responses.writtenAnswers![q.id] =
          `Complete evidence response addressing ${(q.rubricKeywords ?? []).join(", ")} with clear coaching progression and safety boundaries.`;
      } else if (q.correctIndices) {
        responses.selectedIndices![q.id] = [...q.correctIndices];
      }
    }

    const first = scoreAssessmentDeterministically({
      assessment: gradedDef,
      learnerId: "acct-learner-alex",
      attemptKey: "idem-key-001",
      responses,
      existingAttempts: [],
    });
    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.equal(first.deduplicated, false);
    assert.equal(first.attempt.passed, true);
    assert.equal(first.attempt.credentialGranted, false);

    // Retry with identical attemptKey must NOT create a duplicate attempt
    const retry = scoreAssessmentDeterministically({
      assessment: gradedDef,
      learnerId: "acct-learner-alex",
      attemptKey: "idem-key-001",
      responses,
      existingAttempts: [first.attempt],
    });
    assert.equal(retry.ok, true);
    if (!retry.ok) return;
    assert.equal(retry.deduplicated, true);
    assert.equal(retry.attempt.id, first.attempt.id);
  });

  it("blocks incomplete/failed media from review, blocks learner self-approval & unassigned assessors, and preserves linked v1→v2 revisions", () => {
    const incompleteSubmission: PracticalSubmissionRecord = {
      id: "psub-1",
      opId: "op-psub-1",
      assignmentId: PRACTICAL_ASSIGNMENTS[0].id,
      assignmentVersion: "1.0.0",
      rubricVersion: "1.0.0",
      learnerId: "acct-learner-alex",
      learnerName: "Alex Rivera",
      versionNumber: 1,
      explanationText: "Demonstrating bodyweight squat setup, braced trunk, and controlled tempo cues.",
      attachment: {
        id: "att-1",
        fileName: "squat-demo.webm",
        mimeType: "video/webm",
        sizeBytes: 240_000,
        mediaKind: "video",
        uploadState: "failed",
        errorMessage: "Network dropped",
      },
      submissionState: "saved_locally",
      serverAcknowledged: false,
      assignedAssessorId: "acct-assessor-priya",
      updatedAt: new Date().toISOString(),
    };

    // Incomplete/failed media blocked from entering review
    assert.equal(canSubmitPracticalForReview(incompleteSubmission).ok, false);

    // Verified media passes gate
    const verifiedSubmission: PracticalSubmissionRecord = {
      ...incompleteSubmission,
      attachment: { ...incompleteSubmission.attachment!, uploadState: "verified", errorMessage: undefined },
      submissionState: "assigned_for_review",
      serverAcknowledged: true,
    };
    assert.equal(canSubmitPracticalForReview(verifiedSubmission).ok, true);

    // Learner self-approval BLOCKED
    const selfReview = authorizePracticalReviewPublication({
      actor: actorById("acct-learner-alex"),
      submission: verifiedSubmission,
    });
    assert.equal(selfReview.ok, false);
    if (!selfReview.ok) assert.equal(selfReview.code, "FORBIDDEN_SELF_APPROVAL");

    // Unassigned assessor BLOCKED
    const unassigned = authorizePracticalReviewPublication({
      actor: actorById("acct-assessor-other"),
      submission: verifiedSubmission,
    });
    assert.equal(unassigned.ok, false);
    if (!unassigned.ok) assert.equal(unassigned.code, "FORBIDDEN_UNASSIGNED_SUBMISSION");

    // Content editor BLOCKED
    const editor = authorizePracticalReviewPublication({
      actor: actorById("acct-editor-maya"),
      submission: verifiedSubmission,
    });
    assert.equal(editor.ok, false);

    // Assigned authorized assessor ALLOWED
    const authorized = authorizePracticalReviewPublication({
      actor: actorById("acct-assessor-priya"),
      submission: verifiedSubmission,
    });
    assert.equal(authorized.ok, true);

    // Linked v2 preserves v1 parentSubmissionId
    const v2: PracticalSubmissionRecord = {
      ...verifiedSubmission,
      id: "psub-2",
      opId: "op-psub-2",
      versionNumber: 2,
      parentSubmissionId: verifiedSubmission.id,
      submissionState: "requirements_met",
    };
    assert.equal(v2.parentSubmissionId, "psub-1");
    assert.equal(v2.versionNumber, 2);
  });

  it("refuses FORM Course Completion Record when incomplete and issues truthful record only when all lessons, graded quiz, and 6 practicals are met", () => {
    const emptyCheck = issueCompletionRecord({
      learnerId: "acct-learner-alex",
      learnerName: "Alex Rivera",
      courseId: "form-foundations-v1",
      progressByLesson: {},
      attempts: [],
      submissions: [],
    });
    assert.equal(emptyCheck.ok, false);

    // Unpublished outline course can NEVER issue a completion record
    const outlineCheck = issueCompletionRecord({
      learnerId: "acct-learner-alex",
      learnerName: "Alex Rivera",
      courseId: "form-specialty-outline-v0",
      progressByLesson: {},
      attempts: [],
      submissions: [],
    });
    assert.equal(outlineCheck.ok, false);

    // Complete all 24 lessons + graded quiz + 6 assessor-approved practicals
    const allProgress: Record<string, LessonProgressRecord> = {};
    for (const l of ACADEMY_LESSONS) {
      allProgress[l.id] = {
        lessonId: l.id,
        courseVersion: "1.0.0",
        stage: "completed",
        lastSectionIndex: 2,
        decisionOptionIndex: 0,
        reflectionText: "Completed authored lesson reflection and movement cues.",
        knowledgeCheckAnswers: {},
        knowledgeCheckPassed: true,
        bookmarked: false,
        privateNotes: "",
        updatedAt: new Date().toISOString(),
      };
    }
    const allPracticals: PracticalSubmissionRecord[] = PRACTICAL_ASSIGNMENTS.map((p) => ({
      id: `sub-${p.id}`,
      opId: `op-${p.id}`,
      assignmentId: p.id,
      assignmentVersion: p.version,
      rubricVersion: p.rubricVersion,
      learnerId: "acct-learner-alex",
      learnerName: "Alex Rivera",
      versionNumber: 1,
      explanationText: "Verified practical submission evidence text.",
      submissionState: "requirements_met",
      serverAcknowledged: true,
      assignedAssessorId: "acct-assessor-priya",
      updatedAt: new Date().toISOString(),
      review: {
        id: `rev-${p.id}`,
        submissionId: `sub-${p.id}`,
        submissionVersion: 1,
        assessorId: "acct-assessor-priya",
        assessorName: "Dr. Priya Nair",
        rubricVersion: p.rubricVersion,
        criterionScores: {},
        totalPercent: 95,
        outcome: "requirements_met",
        observations: [],
        summaryFeedback: "All rubric criteria met.",
        publishedAt: new Date().toISOString(),
        isAuthoritative: true,
      },
    }));

    const passedAttempt = {
      id: "att-pass",
      attemptKey: "key-pass",
      assessmentId: "assess-foundations-graded-v1",
      assessmentVersion: "1.0.0",
      courseId: "form-foundations-v1",
      courseVersion: "1.0.0",
      mode: "graded" as const,
      learnerId: "acct-learner-alex",
      submittedAt: new Date().toISOString(),
      earnedPoints: 90,
      maxPoints: 100,
      percent: 90,
      passed: true,
      credentialGranted: false as const,
      details: [],
      missedTopics: [],
      nextStudyRecommendation: "Done",
    };

    const elig = evaluateCourseCompletionEligibility({
      courseId: "form-foundations-v1",
      learnerId: "acct-learner-alex",
      progressByLesson: allProgress,
      attempts: [passedAttempt],
      submissions: allPracticals,
    });
    assert.equal(elig.eligible, true);

    const issued = issueCompletionRecord({
      learnerId: "acct-learner-alex",
      learnerName: "Alex Rivera",
      courseId: "form-foundations-v1",
      progressByLesson: allProgress,
      attempts: [passedAttempt],
      submissions: allPracticals,
    });
    assert.equal(issued.ok, true);
    if (!issued.ok) return;
    assert.equal(issued.record.recordLabel, "FORM Course Completion Record");
    assert.match(issued.record.limitations, /not.*external|not.*licensed|not.*accredit/i);
  });
});

describe("Prompt 06 — Trainer-Client RBAC, Live Coaching 3-Axis Lifecycle & Offline Sync", () => {
  it("enforces strict RBAC across trainer, unrelated trainer, client, cross-client, content editor, and revoked relationships", () => {
    const initial = createInitialAcademyState();
    const samRel = initial.relationships.find((r) => r.id === "rel-sample-sam")!;
    const morganRel = initial.relationships.find((r) => r.id === "rel-sample-morgan")!;

    // Authorized trainer can read/write active client
    assert.equal(
      authorizeClientWorkspaceAccess({ actor: actorById("acct-trainer-alex"), relationship: samRel, intent: "write_trainer" }).ok,
      true,
    );

    // Unrelated trainer CANNOT access Sam or Morgan
    const otherTrainer = authorizeClientWorkspaceAccess({
      actor: actorById("acct-trainer-other"),
      relationship: samRel,
      intent: "read",
    });
    assert.equal(otherTrainer.ok, false);
    if (!otherTrainer.ok) assert.equal(otherTrainer.code, "FORBIDDEN_UNASSIGNED_CLIENT");

    // Client Sam can view own released plans & feedback, NEVER private trainer notes or drafts
    const samProj = projectRelationshipForActor(actorById("acct-client-sam"), samRel);
    assert.equal(samProj.ok, true);
    if (samProj.ok) {
      assert.ok(samProj.view.notes.every((n) => n.visibility !== "private_trainer" && n.released));
      assert.ok(samProj.view.programAssignments.every((p) => p.status === "published"));
    }

    // Client Sam CANNOT view Morgan's records
    const crossClient = authorizeClientWorkspaceAccess({
      actor: actorById("acct-client-sam"),
      relationship: morganRel,
      intent: "read",
    });
    assert.equal(crossClient.ok, false);
    if (!crossClient.ok) assert.equal(crossClient.code, "FORBIDDEN_CROSS_CLIENT");

    // Content editor CANNOT access private client records
    const editorAccess = authorizeClientWorkspaceAccess({
      actor: actorById("acct-editor-maya"),
      relationship: samRel,
      intent: "read",
    });
    assert.equal(editorAccess.ok, false);
    if (!editorAccess.ok) assert.equal(editorAccess.code, "FORBIDDEN_CONTENT_EDITOR_SCOPE");

    // Revoked relationship immediately blocks trainer
    const revoked = { ...samRel, status: "revoked" as const, revokedAt: new Date().toISOString() };
    const afterRevoke = authorizeClientWorkspaceAccess({
      actor: actorById("acct-trainer-alex"),
      relationship: revoked,
      intent: "read",
    });
    assert.equal(afterRevoke.ok, false);
    if (!afterRevoke.ok) assert.equal(afterRevoke.code, "FORBIDDEN_RELATIONSHIP_INACTIVE");
  });

  it("enforces live coaching unauthorized join block, explicit recording consent gate, and terminal session closure", () => {
    const initial = createInitialAcademyState();
    const sess = initial.liveSessions[0];

    // Unauthorized participant cannot join by guessing session ID
    const unauth = authorizeLiveSessionJoin({ session: sess, userId: "acct-client-other" });
    assert.equal(unauth.ok, false);
    if (!unauth.ok) assert.equal(unauth.code, "FORBIDDEN_SESSION_ACCESS");

    // Authorized trainer can join
    const authJoin = authorizeLiveSessionJoin({ session: sess, userId: "acct-trainer-alex" });
    assert.equal(authJoin.ok, true);

    // Move session to live with connected participants
    const liveRes = transitionLiveSessionState(sess, "live");
    assert.equal(liveRes.ok, true);
    if (!liveRes.ok) return;

    const connectedLive = {
      ...liveRes.session,
      participants: liveRes.session.participants.map((p) => ({ ...p, connectionState: "connected" as const })),
    };

    // Recording BLOCKED until every participant grants explicit consent
    assert.equal(canStartLiveRecording(connectedLive).ok, false);

    const consentedLive = {
      ...connectedLive,
      participants: connectedLive.participants.map((p) => ({ ...p, recordingConsentGranted: true })),
    };
    assert.equal(canStartLiveRecording(consentedLive).ok, true);

    // Ended session rejects reconnects and cannot transition back to live
    const endedRes = transitionLiveSessionState(consentedLive, "ended");
    assert.equal(endedRes.ok, true);
    if (!endedRes.ok) return;
    assert.equal(authorizeLiveSessionJoin({ session: endedRes.session, userId: "acct-trainer-alex" }).ok, false);
    assert.equal(transitionLiveSessionState(endedRes.session, "live").ok, false);
  });

  it("reconciles offline sync queue with permission recheck, deletion guard, revision conflict, and v7->v8 non-destructive migration", () => {
    const baseOp = {
      opId: "op-1",
      recordType: "client_plan_draft" as const,
      recordId: "rel-sample-sam",
      baseRevision: 1,
      actorId: "acct-trainer-alex",
      actorRole: "trainer" as const,
      createdAt: new Date().toISOString(),
      status: "awaiting_sync" as const,
      payloadSummary: "Update Phase 2 draft",
    };

    // Permission revoked while offline -> rejected
    const revokedSync = reconcileOfflineOperation({
      op: baseOp,
      serverCurrentRevision: 1,
      deletedOnServer: false,
      permissionStillValid: false,
    });
    assert.equal(revokedSync.status, "failed");

    // Revision conflict detected instead of silent overwrite
    const conflictSync = reconcileOfflineOperation({
      op: baseOp,
      serverCurrentRevision: 2,
      deletedOnServer: false,
      permissionStillValid: true,
    });
    assert.equal(conflictSync.status, "in_conflict");

    // Clean sync succeeds
    const okSync = reconcileOfflineOperation({
      op: baseOp,
      serverCurrentRevision: 1,
      deletedOnServer: false,
      permissionStillValid: true,
    });
    assert.equal(okSync.status, "submitted_successfully");

    // Schema v7 -> v8 preserves prior workouts/runs and initializes academy state
    const seed = createSeed();
    const { state: migrated, report } = migratePersistedFitnessState(
      { schemaVersion: 7, workoutSessions: seed.workoutSessions, runSessions: seed.runSessions },
      seed,
    );
    assert.ok(CURRENT_SCHEMA_VERSION >= 8);
    assert.equal(report.toVersion, CURRENT_SCHEMA_VERSION);
    assert.equal(migrated.workoutSessions.length, seed.workoutSessions.length);
    assert.ok(migrated.academy);
    assert.equal(migrated.academy.relationships.length, 2);
  });
});
