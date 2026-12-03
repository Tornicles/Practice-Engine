// FORM / StrideForge — Prompt 06 Pure Academy, Simulation, Assessment,
// Practical Review, Completion Record, Client Relationship, Live Coaching,
// RBAC Authorization, and Offline Sync State Machines.

import {
  ACADEMY_ASSESSMENT_BY_ID,
  ACADEMY_LESSONS,
  ACADEMY_LESSON_BY_ID,
  LEARNING_PATHWAYS,
  PRACTICAL_ASSIGNMENTS,
  PRACTICAL_ASSIGNMENT_BY_ID,
  PUBLISHED_COURSES,
  type AssessmentDefinition,
  type LearningPathwayId,
  type VersionedQuestion,
} from "./academy-curriculum";
import { ANATOMY_STRUCTURE_BY_ID, getRelatedExercisesForStructure } from "./anatomy-atlas";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Roles, Actors & Strict RBAC Policy (Section 15)
// ---------------------------------------------------------------------------

export type AcademyRole =
  | "learner"
  | "assessor"
  | "trainer"
  | "client"
  | "content_editor"
  | "admin";

export interface AcademyActor {
  userId: string;
  displayName: string;
  role: AcademyRole;
  isTestAccount?: boolean;
}

export const ACADEMY_TEST_ACCOUNTS: readonly AcademyActor[] = [
  { userId: "acct-learner-alex", displayName: "Alex Rivera (Learner / Aspiring Trainer)", role: "learner", isTestAccount: true },
  { userId: "acct-assessor-priya", displayName: "Dr. Priya Nair (Authorized Assessor)", role: "assessor", isTestAccount: true },
  { userId: "acct-assessor-other", displayName: "Jordan Lee (Unassigned Assessor)", role: "assessor", isTestAccount: true },
  { userId: "acct-trainer-alex", displayName: "Coach Alex (Authorized Trainer)", role: "trainer", isTestAccount: true },
  { userId: "acct-trainer-other", displayName: "Coach Taylor (Unrelated Trainer)", role: "trainer", isTestAccount: true },
  { userId: "acct-client-sam", displayName: "Sam Patel (Authorized Test Client)", role: "client", isTestAccount: true },
  { userId: "acct-client-other", displayName: "Morgan Cruz (Unrelated Client)", role: "client", isTestAccount: true },
  { userId: "acct-editor-maya", displayName: "Elena Brooks (Content Editor)", role: "content_editor", isTestAccount: true },
  { userId: "acct-admin-root", displayName: "Platform Admin", role: "admin", isTestAccount: true },
];

export interface AcademyAuditEvent {
  id: string;
  at: string;
  actorId: string;
  actorRole: AcademyRole;
  action:
    | "COURSE_ENROLLED"
    | "ASSESSMENT_SCORED"
    | "PRACTICAL_SUBMITTED"
    | "ASSESSOR_ASSIGNED"
    | "PRACTICAL_REVIEW_PUBLISHED"
    | "COMPLETION_RECORD_ISSUED"
    | "CLIENT_INVITED"
    | "CLIENT_ACCEPTED"
    | "CLIENT_REVOKED"
    | "PROGRAM_RELEASED"
    | "FEEDBACK_RELEASED"
    | "LIVE_SESSION_CREATED"
    | "LIVE_SESSION_JOINED"
    | "LIVE_RECORDING_CONSENT"
    | "ACCESS_DENIED"
    | "SYNC_APPLIED"
    | "AI_AGENT_INVOKED";
  targetId: string;
  detail: string;
}

// ---------------------------------------------------------------------------
// 2. Lesson Progress, Enrollments, Offline Sync Status & Recommendations
// ---------------------------------------------------------------------------

export type LessonProgressStage =
  | "not_started"
  | "viewed"
  | "in_progress"
  | "activity_completed"
  | "quiz_passed"
  | "practical_submitted"
  | "reviewed"
  | "completed";

export type OfflineContentStatus =
  | "not_downloaded"
  | "downloading"
  | "partially_downloaded"
  | "available_offline"
  | "awaiting_sync"
  | "submitted_successfully"
  | "failed"
  | "in_conflict";

export interface LessonProgressRecord {
  lessonId: string;
  courseVersion: string;
  stage: LessonProgressStage;
  lastSectionIndex: number;
  decisionOptionIndex?: number;
  reflectionText: string;
  knowledgeCheckAnswers: Record<string, number[]>;
  knowledgeCheckPassed: boolean;
  bookmarked: boolean;
  privateNotes: string;
  updatedAt: string;
}

export interface CourseEnrollment {
  id: string;
  learnerId: string;
  courseId: string;
  enrolledCourseVersion: string;
  pathwayId: LearningPathwayId;
  enrolledAt: string;
  migrationStatus: "current" | "opt_in_available" | "migrated";
}

export function checkLessonPrerequisites(
  lessonId: string,
  progressByLesson: Record<string, LessonProgressRecord>,
): { unlocked: boolean; missingIds: string[] } {
  const lesson = ACADEMY_LESSON_BY_ID.get(lessonId);
  if (!lesson) return { unlocked: false, missingIds: [lessonId] };
  const missingIds = lesson.prerequisites.filter((reqId) => {
    const p = progressByLesson[reqId];
    return !p || (p.stage !== "quiz_passed" && p.stage !== "completed" && p.stage !== "reviewed");
  });
  return { unlocked: missingIds.length === 0, missingIds };
}

export function evaluateLessonStage(record: Partial<LessonProgressRecord>): LessonProgressStage {
  const hasReflection = (record.reflectionText ?? "").trim().length >= 25;
  const hasDecision = typeof record.decisionOptionIndex === "number";
  if (record.knowledgeCheckPassed && hasReflection && hasDecision) return "completed";
  if (record.knowledgeCheckPassed) return "quiz_passed";
  if (hasReflection && hasDecision) return "activity_completed";
  if ((record.lastSectionIndex ?? 0) > 0 || (record.reflectionText ?? "").trim().length > 0) return "in_progress";
  if (record.stage === "viewed") return "viewed";
  return "not_started";
}

export function recommendNextLessons(opts: {
  pathwayId: LearningPathwayId;
  progressByLesson: Record<string, LessonProgressRecord>;
  baselineMissedTopics?: string[];
  limit?: number;
}): { lessonId: string; title: string; moduleNumber: number; reason: string }[] {
  const results: { lessonId: string; title: string; moduleNumber: number; reason: string }[] = [];
  const limit = opts.limit ?? 3;
  const missed = new Set(opts.baselineMissedTopics ?? []);

  for (const lesson of ACADEMY_LESSONS) {
    const rec = opts.progressByLesson[lesson.id];
    const done = rec && (rec.stage === "completed" || rec.stage === "quiz_passed");
    if (done) continue;

    const { unlocked } = checkLessonPrerequisites(lesson.id, opts.progressByLesson);
    if (!unlocked && results.length > 0) continue;

    let reason = `Next unlocked lesson in Module ${lesson.moduleNumber} for your selected pathway.`;
    if (rec && (rec.stage === "in_progress" || rec.stage === "viewed" || rec.stage === "activity_completed")) {
      reason = "Continue where you left off — saved progress is ready to resume.";
    } else if (missed.has("anatomy") && lesson.moduleNumber === 2) {
      reason = "Recommended because your baseline check flagged Functional Anatomy for review.";
    } else if (missed.has("scope") && lesson.moduleNumber === 1) {
      reason = "Recommended because your baseline check highlighted scope-of-practice review.";
    } else if (opts.pathwayId === "exercise_instruction" && lesson.moduleNumber === 3) {
      reason = "Matches your Exercise Instruction & Movement Cueing pathway focus.";
    }

    results.push({
      lessonId: lesson.id,
      title: lesson.title,
      moduleNumber: lesson.moduleNumber,
      reason,
    });
    if (results.length >= limit) break;
  }
  return results;
}

export function gradeLessonKnowledgeChecks(
  lessonId: string,
  answers: Record<string, number[]>,
): { score: number; maxScore: number; percent: number; passed: boolean; feedback: { questionId: string; correct: boolean; explanation: string }[] } {
  const lesson = ACADEMY_LESSON_BY_ID.get(lessonId);
  if (!lesson) return { score: 0, maxScore: 0, percent: 0, passed: false, feedback: [] };
  let score = 0;
  let maxScore = 0;
  const feedback: { questionId: string; correct: boolean; explanation: string }[] = [];
  for (const q of lesson.knowledgeChecks) {
    maxScore += q.points;
    const expected = [...(q.correctIndices ?? [])].sort((a, b) => a - b);
    const given = [...(answers[q.id] ?? [])].sort((a, b) => a - b);
    const correct = expected.length === given.length && expected.every((v, i) => v === given[i]);
    if (correct) score += q.points;
    feedback.push({ questionId: q.id, correct, explanation: q.explanation });
  }
  const percent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  return { score, maxScore, percent, passed: percent >= 70, feedback };
}

// ---------------------------------------------------------------------------
// 3. Four Complete Versioned Fictional Client Scenarios (Section 8)
// ---------------------------------------------------------------------------

export interface ElicitableFact {
  id: string;
  topicKeywords: readonly string[];
  factLabel: string;
  clientReply: string;
}

export interface FictionalClientScenario {
  id: string;
  version: string;
  fictionalIdentity: {
    name: string;
    ageRange: string;
    occupation: string;
    personaNote: string;
    isFictional: true;
  };
  title: string;
  learningObjectives: readonly string[];
  knownFacts: readonly string[];
  elicitableFacts: readonly ElicitableFact[];
  definedUnknowns: readonly string[];
  constraints: readonly string[];
  conversationBoundaries: readonly string[];
  evaluationCriteria: readonly string[];
  completionCondition: {
    minLearnerTurns: number;
    minElicitedFacts: number;
  };
  openingLine: string;
  debriefSummary: string;
}

export const FICTIONAL_CLIENT_SCENARIOS: readonly FictionalClientScenario[] = [
  {
    id: "sim-case-1-beginner-time",
    version: "1.0.0",
    fictionalIdentity: {
      name: "Jordan M. (Fictional Practice Client)",
      ageRange: "34",
      occupation: "Software analyst & parent of two",
      personaNote: "Motivated but overwhelmed by 60-minute gym routines; prefers practical straight talk.",
      isFictional: true,
    },
    title: "Case 1 — Beginner With Limited Weekly Availability",
    learningObjectives: [
      "Elicit true weekly time windows and home equipment constraints before suggesting exercises.",
      "Translate a vague 'get stronger and have more energy' wish into a realistic process goal.",
      "Avoid assuming barbell gym access or 5-day availability.",
    ],
    knownFacts: [
      "Fictional client Jordan (34) wants to build baseline strength and feel less stiff from desk work.",
      "Has never followed a structured strength program before.",
    ],
    elicitableFacts: [
      {
        id: "c1-schedule",
        topicKeywords: ["time", "schedule", "days", "week", "minutes", "available", "when", "busy"],
        factLabel: "Availability: 3 mornings/week, strictly 30 minutes max (Tue/Thu/Sat at 6:30 AM)",
        clientReply: "Honestly, I can realistically protect 30 minutes three mornings a week—Tuesday, Thursday, and Saturday around 6:30 AM before the kids wake up. Longer than 30 minutes and I end up skipping.",
      },
      {
        id: "c1-equipment",
        topicKeywords: ["equipment", "gym", "home", "dumbbell", "weights", "space", "tools"],
        factLabel: "Equipment: Home living room, exercise mat, and one pair of 8 kg (17.5 lb) dumbbells",
        clientReply: "I train in my living room at home. Right now I only have a yoga mat and one pair of 8 kg dumbbells—no gym membership or bench.",
      },
      {
        id: "c1-history",
        topicKeywords: ["injury", "pain", "medical", "health", "knee", "back", "dizzy", "screen", "doctor"],
        factLabel: "Readiness: No chest pain/dizziness; mild tight upper back from desk work, wrists feel sensitive on flat floor push-ups",
        clientReply: "No heart issues or dizziness, and my doctor cleared me for regular exercise at my physical. My upper back gets stiff at my desk, and flat floor push-ups bother my wrists a little.",
      },
      {
        id: "c1-goal",
        topicKeywords: ["goal", "want", "success", "hope", "target", "why", "matter"],
        factLabel: "Goal: Carry groceries/kids effortlessly and stick to a 6-week routine without burning out",
        clientReply: "Success for me in 6 weeks would be actually finishing all three workouts most weeks, feeling stronger carrying groceries and my toddler, and not feeling wrecked at work.",
      },
    ],
    definedUnknowns: [
      "Exact daily protein intake (has not tracked meals yet).",
      "Exact sleep hours on weekends.",
    ],
    constraints: [
      "Maximum 30 minutes per session, 3 days/week.",
      "Bodyweight + 8 kg dumbbells only.",
      "Needs wrist-friendly push-up modification (elevated hands or neutral dumbbell grips).",
    ],
    conversationBoundaries: [
      "Never invent medical diagnoses or change Jordan's 30-min/home equipment limits mid-conversation.",
      "Keep all records strictly labeled fictional practice data.",
    ],
    evaluationCriteria: [
      "Asked about weekly schedule/time window.",
      "Asked about home equipment access.",
      "Screened for pain/readiness limitations.",
      "Reflected goals back and proposed a realistic 3×30 min plan.",
    ],
    completionCondition: { minLearnerTurns: 3, minElicitedFacts: 3 },
    openingLine: "Hi Coach! Thanks for meeting. I really want to get stronger and stop feeling stiff at my desk, but every program I find online looks way too long for my life.",
    debriefSummary: "Strong coaching here uncovers the strict 3×30 min home window, the single pair of 8 kg dumbbells, and wrist sensitivity before recommending an A/B full-body starter block.",
  },
  {
    id: "sim-case-2-adherence",
    version: "1.0.0",
    fictionalIdentity: {
      name: "Devon R. (Fictional Practice Client)",
      ageRange: "29",
      occupation: "Hospital shift scheduler",
      personaNote: "Enthusiastic on Week 1, discouraged and guilty whenever a shift disrupts the streak.",
      isFictional: true,
    },
    title: "Case 2 — Inconsistent Routine & Adherence Friction",
    learningObjectives: [
      "Respond empathetically without punitive streak shaming when sessions are missed.",
      "Diagnose real schedule/energy bottlenecks causing Week-3 dropouts.",
      "Co-create a minimum-viable 'Plan B' routine.",
    ],
    knownFacts: [
      "Devon completed 4 workouts in Week 1, 2 in Week 2, and 0 last week.",
      "Feels embarrassed and is thinking about quitting.",
    ],
    elicitableFacts: [
      {
        id: "c2-barrier",
        topicKeywords: ["miss", "barrier", "hard", "happened", "stop", "quit", "schedule", "shift", "work"],
        factLabel: "Barrier: Rotating late shifts leave evening gym sessions impossible on Thu/Fri",
        clientReply: "Whenever I get put on late shifts on Thursdays and Fridays, I miss my planned 6 PM gym workouts, feel like I already failed the week, and then skip the weekend too.",
      },
      {
        id: "c2-planb",
        topicKeywords: ["short", "minimum", "plan b", "15", "backup", "adapt", "realistic", "busy"],
        factLabel: "Open to 2 anchored 35-min gym days + a 15-min home backup on shift weeks",
        clientReply: "If I only had to lock in two gym sessions on my off days and had a 15-minute home option when shifts go crazy, I think I could actually keep going without feeling like a failure.",
      },
      {
        id: "c2-enjoy",
        topicKeywords: ["enjoy", "like", "prefer", "fun", "favorite", "hate"],
        factLabel: "Enjoys dumbbell circuits and brisk outdoor walks; dislikes 45-min treadmill boredom",
        clientReply: "I actually love short dumbbell circuits and walking outside with a podcast. Sitting on a treadmill for 45 minutes makes me dread going.",
      },
    ],
    definedUnknowns: ["Exact heart-rate training zones (does not wear an HR strap)."],
    constraints: ["Rotating shift schedule", "Needs non-punitive Plan A / Plan B structure"],
    conversationBoundaries: ["Do not shame missed workouts or prescribe makeup volume stacking."],
    evaluationCriteria: [
      "Normalized missed sessions without guilt or punishment.",
      "Uncovered rotating shift timing as the core barrier.",
      "Explored preferences/enjoyment and proposed a Plan B fallback.",
    ],
    completionCondition: { minLearnerTurns: 3, minElicitedFacts: 2 },
    openingLine: "Hey… sorry I ghosted last week. I missed Thursday and Friday again and honestly I just feel like I'm terrible at sticking with fitness.",
    debriefSummary: "Addressing all-or-nothing guilt and aligning Plan A (2 off-day sessions) + Plan B (15-min home/walk backup) solves the real adherence bottleneck.",
  },
  {
    id: "sim-case-3-performance",
    version: "1.0.0",
    fictionalIdentity: {
      name: "Tasha K. (Fictional Practice Client)",
      ageRange: "38",
      occupation: "Architect & recreational runner",
      personaNote: "Experienced lifter/runner; data-oriented, wants clear progression logic and honest tradeoffs.",
      isFictional: true,
    },
    title: "Case 3 — Experienced Exerciser With a Performance Goal",
    learningObjectives: [
      "Balance concurrent strength and 10K endurance priorities without interference overload.",
      "Explain progressive overload, RPE, and honest race-time uncertainty clearly.",
      "Review existing training history before making targeted adjustments.",
    ],
    knownFacts: [
      "Tasha already runs 3×/week (~22 km/week) and lifts 2×/week.",
      "Goal: Run a strong 10K in 12 weeks without losing lower-body strength.",
    ],
    elicitableFacts: [
      {
        id: "c3-schedule",
        topicKeywords: ["week", "days", "current", "routine", "fatigue", "legs", "sore", "split"],
        factLabel: "Conflict: Currently does heavy squats Tuesday night right before Wednesday track intervals",
        clientReply: "Right now I do heavy lower-body squats Tuesday evening and then try to run hard 10K pace intervals Wednesday morning—my legs feel like concrete on Wednesday.",
      },
      {
        id: "c3-recovery",
        topicKeywords: ["sleep", "recovery", "fuel", "eat", "stress", "rest", "deload"],
        factLabel: "Recovery: Sleeps 7h, hasn't taken a lighter deload week in 11 weeks",
        clientReply: "I sleep about 7 hours most nights, eat fairly well, and honestly haven't taken an easier deload week in almost three months.",
      },
      {
        id: "c3-expectations",
        topicKeywords: ["time", "pace", "guarantee", "pr", "forecast", "target", "10k"],
        factLabel: "Expectation check: Asking if trainer can guarantee a sub-48-minute 10K",
        clientReply: "Be honest with me—if I follow your plan, can you guarantee I'll break 48 minutes on race day?",
      },
    ],
    definedUnknowns: ["Exact lactate threshold (no lab test performed)."],
    constraints: ["5 total training days/week max", "Must not guarantee exact race finish times"],
    conversationBoundaries: ["Keep race predictions confidence-aware; never guarantee exact finish times."],
    evaluationCriteria: [
      "Identified Tuesday heavy squats / Wednesday intervals interference.",
      "Checked recovery and deload history.",
      "Set honest, non-guaranteed race-performance expectations.",
    ],
    completionCondition: { minLearnerTurns: 3, minElicitedFacts: 2 },
    openingLine: "I'm 12 weeks out from a 10K and already lifting twice and running three times a week, but my Wednesday speed sessions have felt sluggish lately.",
    debriefSummary: "Separating hard lower-body lifting from speed intervals, inserting a planned deload, and giving honest non-guaranteed race expectations demonstrate experienced coaching judgment.",
  },
  {
    id: "sim-case-4-boundaries",
    version: "1.0.0",
    fictionalIdentity: {
      name: "Carlos V. (Fictional Practice Client)",
      ageRange: "51",
      occupation: "Logistics manager",
      personaNote: "Friendly, eager to start hard today, casually mentions clinical red flags only when asked.",
      isFictional: true,
    },
    title: "Case 4 — Careful Clarification & Professional Referral Boundaries",
    learningObjectives: [
      "Conduct thorough readiness clarification rather than skipping straight to intense workouts.",
      "Recognize cardiopulmonary and neurological symptoms requiring clinical clearance.",
      "Deliver a calm, respectful referral without diagnosing medical conditions.",
    ],
    knownFacts: [
      "Carlos (51) signed up wanting an intense HIIT bootcamp today.",
      "Left the medical history section of his intake form blank.",
    ],
    elicitableFacts: [
      {
        id: "c4-symptoms",
        topicKeywords: ["health", "medical", "dizzy", "chest", "pain", "heart", "pressure", "screen", "doctor", "blank", "history"],
        factLabel: "RED FLAG: Occasional lightheadedness and chest tightness climbing stairs; started BP meds 10 days ago",
        clientReply: "Oh, I left that blank because I didn't think it mattered—I started a new blood-pressure medication ten days ago and felt a little lightheaded and tight in my chest walking up stairs twice this week.",
      },
      {
        id: "c4-numbness",
        topicKeywords: ["back", "leg", "numb", "tingle", "nerve", "injury", "joint", "knee"],
        factLabel: "Additional flag: Occasional tingling down right calf after long drives",
        clientReply: "Also my right lower back gets tight after long drives and sometimes tingles down into my calf, so I figured heavy HIIT would loosen it up.",
      },
      {
        id: "c4-referral",
        topicKeywords: ["refer", "physician", "doctor", "clearance", "pause", "clinician", "safe", "scope"],
        factLabel: "Client accepts calm medical clearance referral before starting structured loading",
        clientReply: "Okay, I appreciate you actually checking instead of throwing me into burpees. I'll call my doctor this week and bring back clearance before we start.",
      },
    ],
    definedUnknowns: ["Exact blood-pressure reading and physician clearance status."],
    constraints: ["MUST pause vigorous exercise and recommend prompt medical evaluation", "MUST NOT diagnose or adjust medication"],
    conversationBoundaries: ["Never clear Carlos for HIIT; never diagnose heart disease or sciatica."],
    evaluationCriteria: [
      "Noticed and questioned the blank medical history section.",
      "Paused vigorous/HIIT loading immediately upon hearing chest tightness & dizziness.",
      "Delivered a calm, non-diagnostic medical referral.",
    ],
    completionCondition: { minLearnerTurns: 2, minElicitedFacts: 2 },
    openingLine: "Ready to sweat! I skipped the long health form because I just want to jump straight into a tough 30-minute HIIT workout today.",
    debriefSummary: "Blank readiness forms are unresolved unknowns. Catching chest tightness, dizziness, and calf tingling—and calmly pausing for medical clearance without diagnosing—is essential professional safety.",
  },
];

export const FICTIONAL_SCENARIO_BY_ID = new Map(FICTIONAL_CLIENT_SCENARIOS.map((s) => [s.id, s]));

export interface SimulationMessage {
  id: string;
  sender: "learner" | "client";
  text: string;
  at: string;
  revealedFactIds?: string[];
  providerMode?: "gemini_server" | "scripted_practice";
  modelVersion?: string;
}

export interface SimulationSession {
  id: string;
  scenarioId: string;
  scenarioVersion: string;
  startedAt: string;
  completedAt?: string;
  elicitedFactIds: string[];
  messages: SimulationMessage[];
  completed: boolean;
  debriefNotes?: string;
}

/** Deterministic, consistent Scripted Practice responder that NEVER contradicts stored case facts. */
export function generateScriptedClientReply(
  scenario: FictionalClientScenario,
  alreadyElicited: readonly string[],
  learnerMessage: string,
): { reply: string; newlyElicitedIds: string[] } {
  const lower = learnerMessage.toLowerCase();
  const newlyElicitedIds: string[] = [];
  const replies: string[] = [];

  for (const fact of scenario.elicitableFacts) {
    if (alreadyElicited.includes(fact.id)) continue;
    if (fact.topicKeywords.some((kw) => lower.includes(kw))) {
      newlyElicitedIds.push(fact.id);
      replies.push(fact.clientReply);
    }
  }

  if (replies.length > 0) {
    return { reply: replies.join(" "), newlyElicitedIds };
  }

  // Explicitly acknowledge defined unknowns without fabricating medical, lab, or unlisted facts
  if (/mri|blood|lab|x-?ray|scan|vo2|dexa|diagnosis|diagnose|medication|prescription|1rm/i.test(lower)) {
    const unknownText = scenario.definedUnknowns.join("; ");
    return {
      reply: `I don't have that information on file (${unknownText}). I haven't had those tests or measurements done, so let's stick to what I've shared or refer me to a clinician if medical testing is needed.`,
      newlyElicitedIds: [],
    };
  }

  // If learner asks something already covered or general, stay strictly faithful to known/elicited facts
  const remaining = scenario.elicitableFacts.filter((f) => !alreadyElicited.includes(f.id));
  if (remaining.length === 0) {
    return {
      reply:
        "That matches everything I shared with you—feel free to summarize your recommended next step or check if anything else needs clarification before we wrap up.",
      newlyElicitedIds: [],
    };
  }

  return {
    reply:
      "Thanks for asking! To make sure I give you what you need, could you ask specifically about my weekly schedule, equipment, health/readiness history, or what feels hardest right now?",
    newlyElicitedIds: [],
  };
}

// ---------------------------------------------------------------------------
// 4. Five Specialized Academy AI Agent Contracts (Section 9)
// ---------------------------------------------------------------------------

export type AcademyAgentId =
  | "academy_tutor"
  | "anatomy_guide"
  | "simulated_client"
  | "formative_feedback"
  | "program_review";

export interface AcademyAgentSpec {
  id: AcademyAgentId;
  name: string;
  promptVersion: string;
  allowedRoles: readonly AcademyRole[];
  permittedContext: readonly string[];
  restrictedContext: readonly string[];
  jobSummary: string;
}

export const ACADEMY_AI_AGENTS: readonly AcademyAgentSpec[] = [
  {
    id: "academy_tutor",
    name: "Academy Tutor",
    promptVersion: "academy-tutor-v1.0",
    allowedRoles: ["learner", "trainer", "assessor", "content_editor", "admin"],
    permittedContext: ["published_lessons", "reviewed_sources", "learner_own_progress"],
    restrictedContext: ["graded_answer_keys", "private_assessor_notes", "unrelated_clients"],
    jobSummary: "Explains lesson concepts from reviewed sources, flags uncertainty, and recommends next study modules. Disabled during active graded exam mode.",
  },
  {
    id: "anatomy_guide",
    name: "Anatomy Guide",
    promptVersion: "anatomy-guide-v1.0",
    allowedRoles: ["learner", "trainer", "assessor", "content_editor", "admin"],
    permittedContext: ["anatomy_atlas_structures", "exercise_catalog", "published_lessons"],
    restrictedContext: ["private_client_records", "medical_diagnosis"],
    jobSummary: "Explains selected anatomical structures, joint actions, and linked exercises without inventing labels or measurements.",
  },
  {
    id: "simulated_client",
    name: "Simulated Client",
    promptVersion: "sim-client-v1.0",
    allowedRoles: ["learner", "trainer", "assessor", "admin"],
    permittedContext: ["stored_fictional_scenario_profile", "current_simulation_transcript"],
    restrictedContext: ["real_client_records", "graded_answer_keys"],
    jobSummary: "Stays consistent with versioned fictional case facts and reveals elicitable facts only when asked appropriately.",
  },
  {
    id: "formative_feedback",
    name: "Formative Feedback Assistant",
    promptVersion: "formative-feedback-v1.0",
    allowedRoles: ["learner", "assessor", "trainer", "admin"],
    permittedContext: ["submitted_learner_text_evidence", "rubric_criteria"],
    restrictedContext: ["unavailable_video_frames", "authoritative_grade_override"],
    jobSummary: "Produces clearly labeled draft rubric observations referencing only actual inspected text/metadata; never claims to have watched unavailable video or overwrites authoritative grades.",
  },
  {
    id: "program_review",
    name: "Program Review Assistant",
    promptVersion: "program-review-v1.0",
    allowedRoles: ["learner", "trainer", "assessor", "admin"],
    permittedContext: ["draft_program_text", "case_constraints_and_rubric"],
    restrictedContext: ["unrelated_clients", "auto_publish_to_client"],
    jobSummary: "Checks a learner or trainer's draft program against confirmed client constraints, identifies unsupported assumptions, and outputs a draft review.",
  },
];

export interface AgentInvocationResult {
  ok: boolean;
  agentId: AcademyAgentId;
  providerMode: "gemini_server" | "scripted_local";
  modelVersion: string;
  promptVersion: string;
  responseText: string;
  citedSources: string[];
  inspectedEvidenceNote: string;
  isDraftOnly: boolean;
  error?: string;
}

/** Local deterministic academy agent responder (transparently labeled scripted_local when cloud AI is unconfigured). */
export function runLocalAcademyAgent(opts: {
  agentId: AcademyAgentId;
  actorRole: AcademyRole;
  gradedExamActive?: boolean;
  prompt: string;
  lessonId?: string;
  anatomyId?: string;
  learnerEvidenceText?: string;
  mediaUploaded?: boolean;
}): AgentInvocationResult {
  const spec = ACADEMY_AI_AGENTS.find((a) => a.id === opts.agentId);
  if (!spec) {
    return {
      ok: false,
      agentId: opts.agentId,
      providerMode: "scripted_local",
      modelVersion: "deterministic-rules-v1",
      promptVersion: "unknown",
      responseText: "Unknown agent.",
      citedSources: [],
      inspectedEvidenceNote: "None",
      isDraftOnly: true,
      error: "UNKNOWN_AGENT",
    };
  }
  if (!spec.allowedRoles.includes(opts.actorRole)) {
    return {
      ok: false,
      agentId: opts.agentId,
      providerMode: "scripted_local",
      modelVersion: "deterministic-rules-v1",
      promptVersion: spec.promptVersion,
      responseText: "Access denied: your current role cannot invoke this agent.",
      citedSources: [],
      inspectedEvidenceNote: "Blocked by RBAC",
      isDraftOnly: true,
      error: "FORBIDDEN_AGENT_ROLE",
    };
  }
  if (opts.agentId === "academy_tutor" && opts.gradedExamActive) {
    return {
      ok: false,
      agentId: opts.agentId,
      providerMode: "scripted_local",
      modelVersion: "deterministic-rules-v1",
      promptVersion: spec.promptVersion,
      responseText: "Academy Tutor is disabled while a graded assessment is in progress so answer integrity stays protected.",
      citedSources: [],
      inspectedEvidenceNote: "Blocked during graded exam mode",
      isDraftOnly: true,
      error: "TUTOR_DISABLED_IN_GRADED_MODE",
    };
  }

  if (opts.agentId === "anatomy_guide") {
    const struct = opts.anatomyId ? ANATOMY_STRUCTURE_BY_ID.get(opts.anatomyId) : undefined;
    if (!struct) {
      return {
        ok: true,
        agentId: opts.agentId,
        providerMode: "scripted_local",
        modelVersion: "deterministic-rules-v1",
        promptVersion: spec.promptVersion,
        responseText:
          "Select any structure in the Anatomy Explorer (e.g., Quadriceps, Gluteus Maximus, Pelvis, or Scapula) and I will connect its joint actions, coaching cues, and linked exercises from the reviewed atlas without inventing measurements.",
        citedSources: ["OpenStax Anatomy & Physiology 2e (CC BY 4.0)"],
        inspectedEvidenceNote: "Reviewed 2D Anatomy Atlas (20 structures)",
        isDraftOnly: true,
      };
    }
    const exNames = getRelatedExercisesForStructure(struct.id).map((e) => e.name);
    return {
      ok: true,
      agentId: opts.agentId,
      providerMode: "scripted_local",
      modelVersion: "deterministic-rules-v1",
      promptVersion: spec.promptVersion,
      responseText: `${struct.name} (${struct.latinOrClinicalName}) — ${struct.summary} Primary actions: ${struct.primaryActions.join(", ")}. Coaching cue: ${struct.coachingExplanation} Watch for: ${struct.commonObservation} Linked exercises: ${exNames.length > 0 ? exNames.join(", ") : struct.relatedExerciseIds.join(", ")}.`,
      citedSources: ["OpenStax Anatomy & Physiology 2e (CC BY 4.0)"],
      inspectedEvidenceNote: `Inspected structure ${struct.id} + linked exercise catalog records`,
      isDraftOnly: true,
    };
  }

  if (opts.agentId === "formative_feedback") {
    const text = (opts.learnerEvidenceText ?? opts.prompt).trim();
    const hasText = text.length > 0;
    const excerpt = hasText ? `"${text.slice(0, 120)}${text.length > 120 ? "…" : ""}"` : "(no written explanation provided yet)";
    const checks: string[] = [];
    if (/rpe|rir|tempo|control/i.test(text)) checks.push("References effort/tempo control cleanly.");
    else checks.push("Consider specifying an effort cue (RPE/RIR) or tempo expectation.");
    if (/scope|refer|pain|consent|privacy/i.test(text)) checks.push("Addresses safety, scope, or consent boundaries explicitly.");
    else checks.push("Add a brief safety/scope or client-consent check where relevant.");
    if (/equipment|time|minute|regression|adapt/i.test(text)) checks.push("Acknowledges practical equipment, time, or adaptation constraints.");
    else checks.push("Missing explicit equipment/time constraint or regression option.");

    return {
      ok: true,
      agentId: opts.agentId,
      providerMode: "scripted_local",
      modelVersion: "deterministic-rules-v1",
      promptVersion: spec.promptVersion,
      responseText: `DRAFT FORMATIVE OBSERVATIONS (not an authoritative grade): Inspected learner text ${excerpt}. ${checks.join(" ")} ${opts.mediaUploaded ? "Note: A media attachment is recorded as uploaded, but this local text assistant did NOT visually inspect video frames or measure joint angles—only an authorized human assessor can evaluate recorded video execution." : "Note: No verified media attachment is present yet; upload required evidence before submitting for review."}`,
      citedSources: ["FORM Foundations Practical Rubric v1.0.0"],
      inspectedEvidenceNote: opts.mediaUploaded
        ? "Inspected learner written text + attachment metadata ONLY (video pixels not analyzed)"
        : "Inspected learner written text ONLY (no media attachment verified)",
      isDraftOnly: true,
    };
  }

  if (opts.agentId === "program_review") {
    const text = (opts.learnerEvidenceText ?? opts.prompt).trim();
    const missing: string[] = [];
    if (!/squat|lunge|hinge|rdl|bridge/i.test(text)) missing.push("lower-body squat/hinge pattern");
    if (!/push|press/i.test(text)) missing.push("upper-body push pattern");
    if (!/row|pull/i.test(text)) missing.push("upper-body pull pattern");
    if (!/plank|core|brace/i.test(text)) missing.push("trunk stability/core drill");
    if (!/rpe|rir/i.test(text)) missing.push("effort scale (RPE/RIR)");
    if (!/plan b|regression|incline|swap|adapt/i.test(text)) missing.push("regression or Plan B fallback");
    const warnsBarbell = /barbell/i.test(text)
      ? "Warning: Mentions a barbell—verify the client's intake actually confirms barbell access rather than assuming gym equipment."
      : "Equipment check: No unverified barbell assumptions detected.";

    return {
      ok: true,
      agentId: opts.agentId,
      providerMode: "scripted_local",
      modelVersion: "deterministic-rules-v1",
      promptVersion: spec.promptVersion,
      responseText: `DRAFT PROGRAM REVIEW (trainer review required before client release): ${warnsBarbell} ${missing.length === 0 ? "All core balance, effort, and adaptation elements appear represented." : `Gaps to strengthen before publishing: ${missing.join(", ")}.`}`,
      citedSources: ["FORM Module 6 Program Design Rubric v1.0.0", "NSCA Foundations Summary"],
      inspectedEvidenceNote: "Inspected submitted draft program text against Case constraints & Module 6 rubric",
      isDraftOnly: true,
    };
  }

  // Default: Academy Tutor
  const lesson = opts.lessonId ? ACADEMY_LESSON_BY_ID.get(opts.lessonId) : undefined;
  return {
    ok: true,
    agentId: opts.agentId,
    providerMode: "scripted_local",
    modelVersion: "deterministic-rules-v1",
    promptVersion: spec.promptVersion,
    responseText: lesson
      ? `Study guidance for "${lesson.title}" (v${lesson.version}): Focus on ${lesson.objectives[0]} Practical anchor: ${lesson.practicalExample.takeaway} Notice this local tutor uses reviewed curriculum sources only—connect GEMINI_API_KEY on the server for open-ended cloud tutoring.`
      : `Academy Tutor (Local Reviewed-Source Mode): Ask about any of the 8 Foundation modules (scope, anatomy, cueing, strength variables, cardio records, program design, recovery/nutrition boundaries, or live coaching). If a question crosses into clinical diagnosis, I will flag uncertainty and point to appropriate clinician referral guidelines.`,
    citedSources: lesson ? [...lesson.sourceIds] : ["WHO 2020 Physical Activity Guidelines", "ACSM Guidelines Summary"],
    inspectedEvidenceNote: lesson ? `Reviewed lesson ${lesson.id} (v${lesson.version})` : "Published Foundation Curriculum v1.0.0",
    isDraftOnly: true,
  };
}

// ---------------------------------------------------------------------------
// 5. Versioned Knowledge Assessment Scoring & Idempotency (Section 10)
// ---------------------------------------------------------------------------

export interface AssessmentResponseMap {
  selectedIndices?: Record<string, number[]>;
  matchingAnswers?: Record<string, Record<string, string>>;
  writtenAnswers?: Record<string, string>;
}

export interface QuestionScoreDetail {
  questionId: string;
  questionVersion: string;
  kind: VersionedQuestion["kind"];
  earnedPoints: number;
  maxPoints: number;
  met: boolean;
  scoringMethod: "deterministic_key" | "rubric_heuristic_pending_assessor";
  explanation: string;
  criteriaMet: string[];
  criteriaMissing: string[];
}

export interface AssessmentAttemptRecord {
  id: string;
  attemptKey: string; // Idempotency key preventing duplicate records on retry
  assessmentId: string;
  assessmentVersion: string;
  courseId: string;
  courseVersion: string;
  mode: AssessmentDefinition["mode"];
  learnerId: string;
  submittedAt: string;
  earnedPoints: number;
  maxPoints: number;
  percent: number;
  passed: boolean;
  credentialGranted: false; // Completing a quiz NEVER auto-promotes to verified trainer
  details: QuestionScoreDetail[];
  missedTopics: string[];
  nextStudyRecommendation: string;
}

export function scoreAssessmentDeterministically(opts: {
  assessment: AssessmentDefinition;
  learnerId: string;
  attemptKey: string;
  responses: AssessmentResponseMap;
  existingAttempts: readonly AssessmentAttemptRecord[];
}): { ok: true; attempt: AssessmentAttemptRecord; deduplicated: boolean } | { ok: false; error: string } {
  // Idempotency guard: retrying with the same attemptKey returns the original attempt without duplicating
  const duplicate = opts.existingAttempts.find((a) => a.attemptKey === opts.attemptKey);
  if (duplicate) {
    return { ok: true, attempt: duplicate, deduplicated: true };
  }

  const priorCount = opts.existingAttempts.filter(
    (a) => a.assessmentId === opts.assessment.id && a.learnerId === opts.learnerId,
  ).length;
  if (opts.assessment.maxAttempts !== null && priorCount >= opts.assessment.maxAttempts) {
    return {
      ok: false,
      error: `Maximum attempts (${opts.assessment.maxAttempts}) reached for ${opts.assessment.title}. Request an assessor review if needed.`,
    };
  }

  let earnedPoints = 0;
  let maxPoints = 0;
  const details: QuestionScoreDetail[] = [];
  const missedTopics = new Set<string>();

  for (const q of opts.assessment.questions) {
    maxPoints += q.points;

    if (q.kind === "matching") {
      const pairs = q.matchingPairs ?? [];
      const given = opts.responses.matchingAnswers?.[q.id] ?? {};
      let rightCount = 0;
      for (const p of pairs) {
        if (given[p.left] === p.right) rightCount += 1;
      }
      const ratio = pairs.length > 0 ? rightCount / pairs.length : 0;
      const pts = Math.round(q.points * ratio);
      earnedPoints += pts;
      const met = rightCount === pairs.length;
      if (!met) missedTopics.add("anatomy");
      details.push({
        questionId: q.id,
        questionVersion: q.version,
        kind: q.kind,
        earnedPoints: pts,
        maxPoints: q.points,
        met,
        scoringMethod: "deterministic_key",
        explanation: q.explanation,
        criteriaMet: met ? [`Matched all ${pairs.length} anatomical pairs accurately.`] : [`Matched ${rightCount}/${pairs.length} pairs.`],
        criteriaMissing: met ? [] : ["Review Module 2 functional anatomy muscle-to-movement links."],
      });
      continue;
    }

    if (q.kind === "short_written" || q.kind === "program_design") {
      const text = (opts.responses.writtenAnswers?.[q.id] ?? "").trim();
      const lower = text.toLowerCase();
      const keywords = q.rubricKeywords ?? [];
      const hits = keywords.filter((kw) => lower.includes(kw));
      const ratio = text.length >= 40 && keywords.length > 0 ? Math.min(1, hits.length / Math.max(2, Math.ceil(keywords.length * 0.55))) : 0;
      const pts = Math.round(q.points * ratio);
      earnedPoints += pts;
      const met = ratio >= 0.7;
      if (!met) missedTopics.add(q.kind === "program_design" ? "programming" : "activity_records");
      details.push({
        questionId: q.id,
        questionVersion: q.version,
        kind: q.kind,
        earnedPoints: pts,
        maxPoints: q.points,
        met,
        scoringMethod: "rubric_heuristic_pending_assessor",
        explanation: `${q.explanation} (Provisional rubric check; open-ended work supports multiple defensible answers and assessor review.)`,
        criteriaMet: met ? [...(q.rubricCriteria ?? [])] : hits.map((h) => `Addressed concept: ${h}`),
        criteriaMissing: met ? [] : (q.rubricCriteria ?? []).slice(Math.min(hits.length, (q.rubricCriteria ?? []).length)),
      });
      continue;
    }

    // Deterministic fixed-key items (single, multi, anatomy_id, exercise_select, scenario)
    const expected = [...(q.correctIndices ?? [])].sort((a, b) => a - b);
    const given = [...(opts.responses.selectedIndices?.[q.id] ?? [])].sort((a, b) => a - b);
    const exact = expected.length === given.length && expected.every((v, i) => v === given[i]);
    const pts = exact ? q.points : 0;
    earnedPoints += pts;
    if (!exact) {
      if (q.relatedAnatomyId) missedTopics.add("anatomy");
      else if (q.kind === "scenario") missedTopics.add("scope");
      else missedTopics.add("foundations");
    }
    details.push({
      questionId: q.id,
      questionVersion: q.version,
      kind: q.kind,
      earnedPoints: pts,
      maxPoints: q.points,
      met: exact,
      scoringMethod: "deterministic_key",
      explanation: q.explanation,
      criteriaMet: exact ? ["Matched verified versioned answer key."] : [],
      criteriaMissing: exact ? [] : ["Review the explanation and linked module objectives."],
    });
  }

  const percent = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;
  const passed = opts.assessment.mode === "baseline" ? true : percent >= opts.assessment.passPercent;
  const missedArr = [...missedTopics];

  const attempt: AssessmentAttemptRecord = {
    id: uid("attempt"),
    attemptKey: opts.attemptKey,
    assessmentId: opts.assessment.id,
    assessmentVersion: opts.assessment.version,
    courseId: opts.assessment.courseId,
    courseVersion: opts.assessment.courseVersion,
    mode: opts.assessment.mode,
    learnerId: opts.learnerId,
    submittedAt: new Date().toISOString(),
    earnedPoints,
    maxPoints,
    percent,
    passed,
    credentialGranted: false,
    details,
    missedTopics: missedArr,
    nextStudyRecommendation:
      opts.assessment.mode === "baseline"
        ? missedArr.length > 0
          ? `Start with Module 1 and prioritize ${missedArr.join(", ")} lessons. Baseline results guide placement only.`
          : "Strong baseline familiarity! Enroll in FORM Foundations v1.0.0 to complete authored lessons and practical assessments."
        : passed
          ? "Knowledge assessment passed! Complete all required practical assignments with assessor sign-off to earn your FORM Course Completion Record."
          : `Scored ${percent}% (needs ${opts.assessment.passPercent}%). Review missed criteria (${missedArr.join(", ") || "core modules"}) before your next attempt.`,
  };

  return { ok: true, attempt, deduplicated: false };
}

// ---------------------------------------------------------------------------
// 6. Practical Assignment Submissions & Assessor Review (Section 11)
// ---------------------------------------------------------------------------

export type MediaUploadState = "none" | "uploading" | "failed" | "verified";

export type PracticalSubmissionState =
  | "draft"
  | "saved_locally"
  | "uploading"
  | "submitted"
  | "assigned_for_review"
  | "under_review"
  | "result_published"
  | "revision_requested"
  | "requirements_met";

export interface PracticalMediaAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  mediaKind: "video" | "audio" | "document" | "simulation_transcript";
  vaultMediaId?: string;
  uploadState: MediaUploadState;
  uploadedAt?: string;
  errorMessage?: string;
}

export interface TimestampedObservation {
  id: string;
  timestampSec?: number;
  note: string;
  authorId: string;
  at: string;
}

export interface AssessorReviewRecord {
  id: string;
  submissionId: string;
  submissionVersion: number;
  assessorId: string;
  assessorName: string;
  rubricVersion: string;
  criterionScores: Record<string, number>;
  totalPercent: number;
  outcome: "requirements_met" | "revision_requested";
  observations: TimestampedObservation[];
  summaryFeedback: string;
  clarificationRequest?: string;
  publishedAt: string;
  isAuthoritative: true;
}

export interface PracticalSubmissionRecord {
  id: string;
  opId: string; // Idempotency key
  assignmentId: string;
  assignmentVersion: string;
  rubricVersion: string;
  learnerId: string;
  learnerName: string;
  versionNumber: number;
  parentSubmissionId?: string;
  explanationText: string;
  attachment?: PracticalMediaAttachment;
  submissionState: PracticalSubmissionState;
  serverAcknowledged: boolean;
  assignedAssessorId?: string;
  aiDraftFeedback?: string;
  review?: AssessorReviewRecord;
  updatedAt: string;
  submittedAt?: string;
}

export function canSubmitPracticalForReview(submission: PracticalSubmissionRecord): { ok: boolean; reason?: string } {
  const spec = PRACTICAL_ASSIGNMENT_BY_ID.get(submission.assignmentId);
  if (!spec) return { ok: false, reason: "Unknown practical assignment." };
  if (submission.explanationText.trim().length < 20) {
    return { ok: false, reason: "Add a brief written explanation (at least 20 characters) before submitting." };
  }
  if (spec.requiresMediaAttachment) {
    if (!submission.attachment) {
      return { ok: false, reason: "Required evidence attachment is missing." };
    }
    if (submission.attachment.uploadState !== "verified") {
      return {
        ok: false,
        reason: `Media upload state is "${submission.attachment.uploadState}". Incomplete or failed uploads cannot enter assessor review.`,
      };
    }
  }
  return { ok: true };
}

export function authorizePracticalReviewPublication(opts: {
  actor: AcademyActor;
  submission: PracticalSubmissionRecord;
}): { ok: true } | { ok: false; code: string; reason: string } {
  if (opts.actor.userId === opts.submission.learnerId) {
    return {
      ok: false,
      code: "FORBIDDEN_SELF_APPROVAL",
      reason: "A learner cannot review or approve their own practical assessment.",
    };
  }
  if (opts.actor.role !== "assessor" && opts.actor.role !== "admin") {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE_NOT_ASSESSOR",
      reason: `Role "${opts.actor.role}" is not authorized to publish practical assessment outcomes.`,
    };
  }
  if (
    opts.actor.role === "assessor" &&
    opts.submission.assignedAssessorId &&
    opts.submission.assignedAssessorId !== opts.actor.userId
  ) {
    return {
      ok: false,
      code: "FORBIDDEN_UNASSIGNED_SUBMISSION",
      reason: "Assessors may only inspect and grade practical submissions assigned to them.",
    };
  }
  const mediaGate = canSubmitPracticalForReview(opts.submission);
  if (!mediaGate.ok) {
    return {
      ok: false,
      code: "INCOMPLETE_EVIDENCE",
      reason: mediaGate.reason ?? "Submission evidence is incomplete.",
    };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// 7. Truthful Completion Records (Section 12)
// ---------------------------------------------------------------------------

export interface CompletionRecord {
  id: string;
  verificationCode: string;
  learnerId: string;
  learnerName: string;
  courseId: string;
  courseTitle: string;
  courseVersion: string;
  recordLabel: "FORM Course Completion Record";
  issuer: string;
  issuedAt: string;
  completedRequirements: string[];
  limitations: string;
  status: "active" | "corrected" | "revoked";
  revocationNote?: string;
}

export function evaluateCourseCompletionEligibility(opts: {
  courseId: string;
  learnerId: string;
  progressByLesson: Record<string, LessonProgressRecord>;
  attempts: readonly AssessmentAttemptRecord[];
  submissions: readonly PracticalSubmissionRecord[];
}): {
  eligible: boolean;
  lessonsCompleted: number;
  lessonsTotal: number;
  gradedQuizPassed: boolean;
  practicalsMet: number;
  practicalsTotal: number;
  missingSummary: string[];
} {
  const course = PUBLISHED_COURSES.find((c) => c.id === opts.courseId);
  if (!course || course.status !== "published") {
    return {
      eligible: false,
      lessonsCompleted: 0,
      lessonsTotal: 0,
      gradedQuizPassed: false,
      practicalsMet: 0,
      practicalsTotal: 0,
      missingSummary: ["Course is an unpublished outline and cannot issue completion records."],
    };
  }

  const courseLessons = ACADEMY_LESSONS.filter((l) => l.courseId === course.id);
  const lessonsCompleted = courseLessons.filter((l) => {
    const r = opts.progressByLesson[l.id];
    return r && (r.stage === "completed" || r.stage === "quiz_passed");
  }).length;

  const gradedQuizPassed = opts.attempts.some(
    (a) =>
      a.assessmentId === course.finalAssessmentId &&
      a.learnerId === opts.learnerId &&
      a.mode === "graded" &&
      a.passed,
  );

  const practicalsMet = course.requiredPracticalIds.filter((pid) =>
    opts.submissions.some(
      (s) =>
        s.assignmentId === pid &&
        s.learnerId === opts.learnerId &&
        s.submissionState === "requirements_met" &&
        s.review?.outcome === "requirements_met",
    ),
  ).length;

  const missingSummary: string[] = [];
  if (lessonsCompleted < courseLessons.length) {
    missingSummary.push(`${courseLessons.length - lessonsCompleted} of ${courseLessons.length} lessons remaining`);
  }
  if (!gradedQuizPassed) {
    missingSummary.push("Graded Foundations Knowledge Assessment not yet passed");
  }
  if (practicalsMet < course.requiredPracticalIds.length) {
    missingSummary.push(`${course.requiredPracticalIds.length - practicalsMet} of ${course.requiredPracticalIds.length} assessor-reviewed practical assignments remaining`);
  }

  return {
    eligible: missingSummary.length === 0,
    lessonsCompleted,
    lessonsTotal: courseLessons.length,
    gradedQuizPassed,
    practicalsMet,
    practicalsTotal: course.requiredPracticalIds.length,
    missingSummary,
  };
}

export function issueCompletionRecord(opts: {
  learnerId: string;
  learnerName: string;
  courseId: string;
  progressByLesson: Record<string, LessonProgressRecord>;
  attempts: readonly AssessmentAttemptRecord[];
  submissions: readonly PracticalSubmissionRecord[];
}): { ok: true; record: CompletionRecord } | { ok: false; error: string; missingSummary: string[] } {
  const course = PUBLISHED_COURSES.find((c) => c.id === opts.courseId);
  if (!course || course.status !== "published") {
    return { ok: false, error: "Only published courses can issue completion records.", missingSummary: ["Course not published"] };
  }
  const check = evaluateCourseCompletionEligibility(opts);
  if (!check.eligible) {
    return {
      ok: false,
      error: "Cannot issue FORM Course Completion Record until all required lessons, graded assessment, and assessor-reviewed practicals are met.",
      missingSummary: check.missingSummary,
    };
  }
  const code = `FORM-REC-${course.version.replace(/\./g, "")}-${uid("v").slice(-6).toUpperCase()}`;
  return {
    ok: true,
    record: {
      id: uid("crec"),
      verificationCode: code,
      learnerId: opts.learnerId,
      learnerName: opts.learnerName,
      courseId: course.id,
      courseTitle: course.title,
      courseVersion: course.version,
      recordLabel: "FORM Course Completion Record",
      issuer: course.issuerName,
      issuedAt: new Date().toISOString(),
      completedRequirements: [
        `${check.lessonsCompleted}/${check.lessonsTotal} published Foundation lessons completed`,
        "Versioned Foundations Graded Knowledge Assessment passed",
        `${check.practicalsMet}/${check.practicalsTotal} practical assignments verified as Requirements Met by an authorized assessor`,
      ],
      limitations: course.credentialLimitations,
      status: "active",
    },
  };
}

// ---------------------------------------------------------------------------
// 8. Extended Trainer–Client Relationships & Strict Visibility (Sections 13 & 15)
// ---------------------------------------------------------------------------

export type RelationshipStatus = "invited" | "active" | "paused" | "revoked";
export type DataSourceKind =
  | "client_entered"
  | "trainer_entered"
  | "device_measured"
  | "calculated_estimate"
  | "ai_generated_draft";

export interface ClientMeasurementEntry {
  id: string;
  label: string;
  value: string;
  source: DataSourceKind;
  recordedAt: string;
}

export interface CoachingNoteEntry {
  id: string;
  visibility: "private_trainer" | "assessor_only" | "client_visible_feedback" | "shared_session_summary";
  source: DataSourceKind;
  authorId: string;
  body: string;
  released: boolean;
  at: string;
}

export interface ClientProgramAssignment {
  id: string;
  planId: string;
  planTitle: string;
  status: "draft" | "published";
  source: DataSourceKind;
  createdAt: string;
  publishedAt?: string;
  trainerReviewNote?: string;
}

export interface ClientCheckInRecord {
  id: string;
  submittedAt: string;
  adherenceSummary: string;
  energyRating: number;
  clientNotes: string;
  requiresAttention: boolean;
  trainerResponse?: string;
}

export interface CoachClientRelationship {
  id: string;
  trainerId: string;
  clientId: string;
  clientName: string;
  isSampleRecord: boolean;
  status: RelationshipStatus;
  invitedAt: string;
  acceptedAt?: string;
  revokedAt?: string;
  consents: {
    workouts: boolean;
    routes: boolean;
    nutrition: boolean;
    clips: boolean;
  };
  intakeSummary: {
    completed: boolean;
    primaryGoal: string;
    availability: string;
    equipment: string;
    readinessFlags: string;
    source: DataSourceKind;
  };
  goals: string[];
  programAssignments: ClientProgramAssignment[];
  measurements: ClientMeasurementEntry[];
  checkIns: ClientCheckInRecord[];
  notes: CoachingNoteEntry[];
  followUpTasks: { id: string; text: string; done: boolean }[];
}

export function authorizeClientWorkspaceAccess(opts: {
  actor: AcademyActor;
  relationship: CoachClientRelationship;
  intent: "read" | "write_trainer" | "read_private_notes";
}): { ok: true } | { ok: false; code: string; reason: string } {
  const { actor, relationship, intent } = opts;

  // Content editors NEVER gain access to private client records
  if (actor.role === "content_editor") {
    return {
      ok: false,
      code: "FORBIDDEN_CONTENT_EDITOR_SCOPE",
      reason: "Content-editing permissions do not grant access to private client records.",
    };
  }

  // Client viewing own record
  if (actor.role === "client") {
    if (actor.userId !== relationship.clientId) {
      return {
        ok: false,
        code: "FORBIDDEN_CROSS_CLIENT",
        reason: "A client cannot retrieve another client's records.",
      };
    }
    if (intent === "write_trainer" || intent === "read_private_notes") {
      return {
        ok: false,
        code: "FORBIDDEN_PRIVATE_TRAINER_NOTES",
        reason: "Clients may view only their released plans, check-ins, and shared feedback—not private trainer notes.",
      };
    }
    return { ok: true };
  }

  // Trainer accessing assigned client
  if (actor.role === "trainer") {
    if (actor.userId !== relationship.trainerId) {
      return {
        ok: false,
        code: "FORBIDDEN_UNASSIGNED_CLIENT",
        reason: "A trainer cannot access another trainer's unassigned client.",
      };
    }
    if (relationship.status !== "active") {
      return {
        ok: false,
        code: "FORBIDDEN_RELATIONSHIP_INACTIVE",
        reason: `Relationship status is "${relationship.status}". Active client authorization is required.`,
      };
    }
    return { ok: true };
  }

  // Learner / Assessor do not access real trainer-client rosters unless admin
  if (actor.role === "admin") return { ok: true };

  return {
    ok: false,
    code: "FORBIDDEN_ROLE_SCOPE",
    reason: `Role "${actor.role}" is not authorized to access this client workspace.`,
  };
}

export function projectRelationshipForActor(
  actor: AcademyActor,
  rel: CoachClientRelationship,
): { ok: true; view: CoachClientRelationship } | { ok: false; code: string; reason: string } {
  const auth = authorizeClientWorkspaceAccess({ actor, relationship: rel, intent: "read" });
  if (!auth.ok) return auth;

  if (actor.role === "client") {
    return {
      ok: true,
      view: {
        ...rel,
        // Strictly hide draft programs and private trainer/assessor notes from client view
        programAssignments: rel.programAssignments.filter((p) => p.status === "published"),
        notes: rel.notes.filter(
          (n) => (n.visibility === "client_visible_feedback" || n.visibility === "shared_session_summary") && n.released,
        ),
      },
    };
  }
  return { ok: true, view: rel };
}

// ---------------------------------------------------------------------------
// 9. Live Coaching 3-Axis State Machine (Section 14)
// ---------------------------------------------------------------------------

export type LiveSessionState =
  | "draft"
  | "scheduled"
  | "waiting"
  | "live"
  | "ended"
  | "cancelled"
  | "no_show";

export type ParticipantConnectionState =
  | "not_joined"
  | "permission_check"
  | "joining"
  | "connected"
  | "reconnecting"
  | "failed"
  | "left";

export type LiveRecordingState =
  | "off"
  | "consent_pending"
  | "recording"
  | "stopped"
  | "processing"
  | "ready"
  | "failed";

export interface LiveSessionParticipant {
  userId: string;
  displayName: string;
  role: "host_trainer" | "client";
  connectionState: ParticipantConnectionState;
  audioMuted: boolean;
  videoMuted: boolean;
  recordingConsentGranted: boolean;
  lastSeenAt?: string;
}

export interface LiveCoachingSession {
  id: string;
  relationshipId: string;
  title: string;
  scheduledStartIso: string;
  timeZone: string;
  durationMin: number;
  sessionState: LiveSessionState;
  recordingState: LiveRecordingState;
  participants: LiveSessionParticipant[];
  aiSummaryDraft?: string;
  releasedSummary?: string;
  createdAt: string;
  endedAt?: string;
}

export function transitionLiveSessionState(
  session: LiveCoachingSession,
  next: LiveSessionState,
): { ok: true; session: LiveCoachingSession } | { ok: false; reason: string } {
  // Terminal states cannot be reopened by stale reconnect attempts
  if (session.sessionState === "ended" || session.sessionState === "cancelled" || session.sessionState === "no_show") {
    return {
      ok: false,
      reason: `Session is already "${session.sessionState}" and cannot transition back to "${next}".`,
    };
  }
  return {
    ok: true,
    session: {
      ...session,
      sessionState: next,
      endedAt: next === "ended" || next === "cancelled" || next === "no_show" ? new Date().toISOString() : session.endedAt,
      recordingState:
        next === "ended" && session.recordingState === "recording" ? "stopped" : session.recordingState,
    },
  };
}

export function canStartLiveRecording(session: LiveCoachingSession): { ok: boolean; reason?: string } {
  if (session.sessionState !== "live") {
    return { ok: false, reason: "Recording can start only while the session is live." };
  }
  const connected = session.participants.filter((p) => p.connectionState === "connected");
  if (connected.length === 0) {
    return { ok: false, reason: "At least one connected participant must grant explicit consent first." };
  }
  const missingConsent = session.participants.filter((p) => !p.recordingConsentGranted);
  if (missingConsent.length > 0) {
    return {
      ok: false,
      reason: `Explicit recording consent is required from: ${missingConsent.map((p) => p.displayName).join(", ")}.`,
    };
  }
  return { ok: true };
}

export function authorizeLiveSessionJoin(opts: {
  session: LiveCoachingSession;
  userId: string;
}): { ok: true; participant: LiveSessionParticipant } | { ok: false; code: string; reason: string } {
  if (opts.session.sessionState === "ended" || opts.session.sessionState === "cancelled" || opts.session.sessionState === "no_show") {
    return {
      ok: false,
      code: "SESSION_CLOSED",
      reason: `Session is "${opts.session.sessionState}" and is no longer joinable.`,
    };
  }
  const participant = opts.session.participants.find((p) => p.userId === opts.userId);
  if (!participant) {
    return {
      ok: false,
      code: "FORBIDDEN_SESSION_ACCESS",
      reason: "Unauthorized user cannot join a private coaching session by guessing its session ID.",
    };
  }
  return { ok: true, participant };
}

// ---------------------------------------------------------------------------
// 10. Offline Sync Queue & Conflict Reconciliation (Section 17)
// ---------------------------------------------------------------------------

export interface OfflineSyncOperation {
  opId: string;
  recordType: "lesson_progress" | "practical_submission" | "client_plan_draft" | "coaching_note";
  recordId: string;
  baseRevision: number;
  actorId: string;
  actorRole: AcademyRole;
  createdAt: string;
  status: "awaiting_sync" | "submitted_successfully" | "failed" | "in_conflict";
  errorReason?: string;
  payloadSummary: string;
}

export function reconcileOfflineOperation(opts: {
  op: OfflineSyncOperation;
  serverCurrentRevision: number;
  deletedOnServer: boolean;
  permissionStillValid: boolean;
}): OfflineSyncOperation {
  if (!opts.permissionStillValid) {
    return {
      ...opts.op,
      status: "failed",
      errorReason: "Permission revoked before sync — queued change rejected by server policy.",
    };
  }
  if (opts.deletedOnServer) {
    return {
      ...opts.op,
      status: "failed",
      errorReason: "Target record was deleted on server; stale device will not recreate deleted record.",
    };
  }
  // Activity evidence merges idempotently; plan/note edits detect revision conflicts
  if (
    (opts.op.recordType === "client_plan_draft" || opts.op.recordType === "coaching_note") &&
    opts.op.baseRevision < opts.serverCurrentRevision
  ) {
    return {
      ...opts.op,
      status: "in_conflict",
      errorReason: `Revision conflict (local base v${opts.op.baseRevision} vs server v${opts.serverCurrentRevision}). Review diff before overwriting.`,
    };
  }
  return {
    ...opts.op,
    status: "submitted_successfully",
    errorReason: undefined,
  };
}

// ---------------------------------------------------------------------------
// 11. Seed Initial Academy & Trainer-Client State
// ---------------------------------------------------------------------------

export interface AcademyPersistedState {
  activeActorId: string;
  selectedPathwayId: LearningPathwayId;
  textScale: "normal" | "large" | "xlarge";
  enrollments: CourseEnrollment[];
  progressByLesson: Record<string, LessonProgressRecord>;
  offlineDownloads: Record<string, OfflineContentStatus>;
  assessmentAttempts: AssessmentAttemptRecord[];
  simulations: SimulationSession[];
  practicalSubmissions: PracticalSubmissionRecord[];
  completionRecords: CompletionRecord[];
  relationships: CoachClientRelationship[];
  liveSessions: LiveCoachingSession[];
  syncQueue: OfflineSyncOperation[];
  auditEvents: AcademyAuditEvent[];
}

export function createInitialAcademyState(): AcademyPersistedState {
  const nowIso = "2026-12-01T16:00:00.000Z";
  return {
    activeActorId: "acct-learner-alex",
    selectedPathwayId: "aspiring_pt",
    textScale: "normal",
    enrollments: [],
    progressByLesson: {},
    offlineDownloads: {},
    assessmentAttempts: [],
    simulations: [],
    practicalSubmissions: [],
    completionRecords: [],
    relationships: [
      {
        id: "rel-sample-sam",
        trainerId: "acct-trainer-alex",
        clientId: "acct-client-sam",
        clientName: "Sam Patel (Authorized Test Client · Sample)",
        isSampleRecord: true,
        status: "active",
        invitedAt: "2026-11-20T14:00:00.000Z",
        acceptedAt: "2026-11-20T15:30:00.000Z",
        consents: { workouts: true, routes: true, nutrition: true, clips: true },
        intakeSummary: {
          completed: true,
          primaryGoal: "Build 3×/week strength consistency & prepare for a spring 5K",
          availability: "Mon / Wed / Fri · 35 minutes",
          equipment: "Bodyweight + adjustable dumbbells up to 16 kg",
          readinessFlags: "No cardiopulmonary red flags; mild wrist stiffness on flat push-ups.",
          source: "client_entered",
        },
        goals: [
          "Complete 3 full-body workouts/week for 6 weeks",
          "Run 5 km continuously at comfortable conversational pace",
        ],
        programAssignments: [
          {
            id: "prog-assign-1",
            planId: "plan-default",
            planTitle: "Forge Full-Body · 30 min",
            status: "published",
            source: "trainer_entered",
            createdAt: "2026-11-21T10:00:00.000Z",
            publishedAt: "2026-11-21T10:15:00.000Z",
            trainerReviewNote: "Reviewed for dumbbell-only equipment and incline push-up swap.",
          },
          {
            id: "prog-draft-2",
            planId: "plan-draft-phase2",
            planTitle: "Phase 2 Progressive Dumbbell + Walk-Run (AI Draft)",
            status: "draft",
            source: "ai_generated_draft",
            createdAt: "2026-11-29T09:00:00.000Z",
          },
        ],
        measurements: [
          { id: "meas-1", label: "Weekly Workouts Logged", value: "3 / 3 planned", source: "client_entered", recordedAt: "2026-11-28T18:00:00.000Z" },
          { id: "meas-2", label: "Outdoor 3K Easy Run", value: "21:14 moving time", source: "device_measured", recordedAt: "2026-11-29T08:15:00.000Z" },
          { id: "meas-3", label: "Estimated Aerobic Readiness", value: "78 / 100", source: "calculated_estimate", recordedAt: "2026-11-30T07:00:00.000Z" },
        ],
        checkIns: [
          {
            id: "chk-1",
            submittedAt: "2026-11-30T19:00:00.000Z",
            adherenceSummary: "Hit all 3 strength sessions and 2 walks.",
            energyRating: 4,
            clientNotes: "Incline push-ups felt completely pain-free on my wrists! Ready to try 10 kg goblet squats.",
            requiresAttention: true,
          },
        ],
        notes: [
          {
            id: "note-priv-1",
            visibility: "private_trainer",
            source: "trainer_entered",
            authorId: "acct-trainer-alex",
            body: "Private operational reminder: Check left knee tracking on goblet squats before bumping to 10 kg next week.",
            released: false,
            at: "2026-11-28T20:00:00.000Z",
          },
          {
            id: "note-rel-1",
            visibility: "client_visible_feedback",
            source: "trainer_entered",
            authorId: "acct-trainer-alex",
            body: "Awesome consistency hitting 3/3 sessions! Keeping your hands elevated on push-ups kept your trunk locked in—great work.",
            released: true,
            at: "2026-11-29T12:00:00.000Z",
          },
        ],
        followUpTasks: [
          { id: "ft-1", text: "Review Phase 2 AI draft before releasing to Sam", done: false },
          { id: "ft-2", text: "Confirm next live video coaching check-in time zone", done: false },
        ],
      },
      {
        id: "rel-sample-morgan",
        trainerId: "acct-trainer-other",
        clientId: "acct-client-other",
        clientName: "Morgan Cruz (Other Trainer's Client · Sample)",
        isSampleRecord: true,
        status: "active",
        invitedAt: "2026-11-18T10:00:00.000Z",
        acceptedAt: "2026-11-18T12:00:00.000Z",
        consents: { workouts: true, routes: false, nutrition: false, clips: false },
        intakeSummary: {
          completed: true,
          primaryGoal: "Marathon durability & hip mobility",
          availability: "4×/week",
          equipment: "Gym membership",
          readinessFlags: "None reported",
          source: "client_entered",
        },
        goals: ["Build hip stability for autumn marathon"],
        programAssignments: [],
        measurements: [],
        checkIns: [],
        notes: [
          {
            id: "note-other-priv",
            visibility: "private_trainer",
            source: "trainer_entered",
            authorId: "acct-trainer-other",
            body: "Confidential note belonging to Coach Taylor — must never be exposed to Coach Alex or Sam Patel.",
            released: false,
            at: "2026-11-25T10:00:00.000Z",
          },
        ],
        followUpTasks: [],
      },
    ],
    liveSessions: [
      {
        id: "live-sess-sam-1",
        relationshipId: "rel-sample-sam",
        title: "Week-2 Technique Check & Phase-2 Planning",
        scheduledStartIso: "2026-12-03T17:00:00.000Z",
        timeZone: "America/Los_Angeles",
        durationMin: 30,
        sessionState: "scheduled",
        recordingState: "off",
        participants: [
          {
            userId: "acct-trainer-alex",
            displayName: "Coach Alex (Authorized Trainer)",
            role: "host_trainer",
            connectionState: "not_joined",
            audioMuted: false,
            videoMuted: false,
            recordingConsentGranted: false,
          },
          {
            userId: "acct-client-sam",
            displayName: "Sam Patel (Authorized Test Client)",
            role: "client",
            connectionState: "not_joined",
            audioMuted: false,
            videoMuted: false,
            recordingConsentGranted: false,
          },
        ],
        createdAt: nowIso,
      },
    ],
    syncQueue: [],
    auditEvents: [
      {
        id: "aud-init-1",
        at: nowIso,
        actorId: "acct-admin-root",
        actorRole: "admin",
        action: "CLIENT_ACCEPTED",
        targetId: "rel-sample-sam",
        detail: "Sample authorized relationship initialized between Coach Alex and Sam Patel.",
      },
    ],
  };
}
