import { useMemo, useState } from "react";
import {
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Lock,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Upload,
  UserCheck,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { AnatomyExplorer } from "@/components/anatomy-explorer";
import { AreaLink, Panel } from "@/components/engine";
import { Button } from "@/components/ui/button";
import {
  ACADEMY_ASSESSMENTS,
  ACADEMY_ASSESSMENT_BY_ID,
  ACADEMY_LESSONS,
  ACADEMY_LESSON_BY_ID,
  ACADEMY_SOURCES,
  FOUNDATION_MODULES,
  LEARNING_PATHWAYS,
  PRACTICAL_ASSIGNMENTS,
  PRACTICAL_ASSIGNMENT_BY_ID,
  PUBLISHED_COURSES,
  type LearningPathwayId,
} from "@/lib/academy-curriculum";
import {
  ACADEMY_AI_AGENTS,
  ACADEMY_TEST_ACCOUNTS,
  FICTIONAL_CLIENT_SCENARIOS,
  FICTIONAL_SCENARIO_BY_ID,
  canSubmitPracticalForReview,
  checkLessonPrerequisites,
  createInitialAcademyState,
  evaluateCourseCompletionEligibility,
  evaluateLessonStage,
  gradeLessonKnowledgeChecks,
  issueCompletionRecord,
  recommendNextLessons,
  type AcademyAgentId,
  type AssessmentResponseMap,
  type LessonProgressRecord,
  type PracticalSubmissionRecord,
} from "@/lib/academy-engine";
import {
  invokeAcademyAgentServer,
  publishPracticalReviewServer,
  submitAssessmentServer,
  submitPracticalServer,
} from "@/lib/academy-server";
import { ANATOMY_STRUCTURE_BY_ID } from "@/lib/anatomy-atlas";
import { exerciseKnowledgeById } from "@/lib/exercise-catalog";
import { useForge } from "@/lib/store";
import { uid } from "@/lib/utils";

type AcademySubTab = "home" | "courses" | "anatomy" | "simulator" | "assessments";

function triggerTextDownload(filename: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STAGE_LABEL: Record<string, string> = {
  not_started: "Not started",
  viewed: "Viewed",
  in_progress: "In progress",
  activity_completed: "Activity done",
  quiz_passed: "Quiz passed",
  practical_submitted: "Practical submitted",
  reviewed: "Reviewed",
  completed: "Completed",
};

const OFFLINE_BADGE: Record<string, string> = {
  not_downloaded: "Online only",
  downloading: "Downloading…",
  partially_downloaded: "Partially downloaded",
  available_offline: "Available offline",
  awaiting_sync: "Awaiting synchronization",
  submitted_successfully: "Submitted successfully",
  failed: "Failed",
  in_conflict: "In conflict",
};

export function AcademyWorkspace() {
  const rawAcademy = useForge((s) => s.academy);
  const updateAcademy = useForge((s) => s.updateAcademy);
  const appendAcademyAudit = useForge((s) => s.appendAcademyAudit);
  const academy = rawAcademy ?? createInitialAcademyState();

  const activeActor =
    ACADEMY_TEST_ACCOUNTS.find((a) => a.userId === academy.activeActorId) ?? ACADEMY_TEST_ACCOUNTS[0];

  const [subTab, setSubTab] = useState<AcademySubTab>("home");
  const [selectedLessonId, setSelectedLessonId] = useState<string>("m1-l1");
  const [selectedAnatomyId, setSelectedAnatomyId] = useState<string>("anat-quadriceps");
  const [showTranscript, setShowTranscript] = useState(false);

  // Tutor inline state
  const [tutorQuestion, setTutorQuestion] = useState("");
  const [tutorBusy, setTutorBusy] = useState(false);
  const [tutorReply, setTutorReply] = useState<string | null>(null);

  // Simulator state
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(FICTIONAL_CLIENT_SCENARIOS[0].id);
  const [simInput, setSimInput] = useState("");
  const [simBusy, setSimBusy] = useState(false);

  // Specialized AI Agent tester state
  const [selectedAgentId, setSelectedAgentId] = useState<AcademyAgentId>("academy_tutor");
  const [agentPrompt, setAgentPrompt] = useState("");
  const [agentBusy, setAgentBusy] = useState(false);
  const [gradedExamLockSim, setGradedExamLockSim] = useState(false);
  const [agentOutput, setAgentOutput] = useState<{
    ok: boolean;
    providerMode: string;
    modelVersion: string;
    promptVersion: string;
    responseText: string;
    inspectedEvidenceNote: string;
    citedSources: string[];
  } | null>(null);

  // Assessment state
  const [activeAssessmentId, setActiveAssessmentId] = useState<string>(ACADEMY_ASSESSMENTS[0].id);
  const [assessmentResponses, setAssessmentResponses] = useState<AssessmentResponseMap>({
    selectedIndices: {},
    matchingAnswers: {},
    writtenAnswers: {},
  });
  const [attemptKey, setAttemptKey] = useState<string>(() => `ak-${Date.now().toString(36)}`);
  const [assessmentBusy, setAssessmentBusy] = useState(false);
  const [lastAttemptNotice, setLastAttemptNotice] = useState<string | null>(null);

  // Practical submission & assessor review state
  const [selectedPracticalId, setSelectedPracticalId] = useState<string>(PRACTICAL_ASSIGNMENTS[0].id);
  const [pracExplanation, setPracExplanation] = useState("");
  const [pracAttachment, setPracAttachment] = useState<PracticalSubmissionRecord["attachment"]>();
  const [pracBusy, setPracBusy] = useState(false);
  const [pracAiDraft, setPracAiDraft] = useState<string | null>(null);
  const [reviewTargetSubId, setReviewTargetSubId] = useState<string>("");
  const [reviewScores, setReviewScores] = useState<Record<string, number>>({});
  const [reviewSummary, setReviewSummary] = useState("");
  const [reviewClarification, setReviewClarification] = useState("");
  const [reviewObsTime, setReviewObsTime] = useState("14");
  const [reviewObsText, setReviewObsText] = useState("");
  const [reviewObservations, setReviewObservations] = useState<{ timestampSec?: number; note: string }[]>([]);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const foundationEnrollment = academy.enrollments.find((e) => e.courseId === "form-foundations-v1");
  const eligibility = useMemo(
    () =>
      evaluateCourseCompletionEligibility({
        courseId: "form-foundations-v1",
        learnerId: "acct-learner-alex",
        progressByLesson: academy.progressByLesson,
        attempts: academy.assessmentAttempts,
        submissions: academy.practicalSubmissions,
      }),
    [academy.progressByLesson, academy.assessmentAttempts, academy.practicalSubmissions],
  );

  const latestBaseline = academy.assessmentAttempts.find((a) => a.mode === "baseline");
  const recommendations = useMemo(
    () =>
      recommendNextLessons({
        pathwayId: academy.selectedPathwayId,
        progressByLesson: academy.progressByLesson,
        baselineMissedTopics: latestBaseline?.missedTopics,
        limit: 3,
      }),
    [academy.selectedPathwayId, academy.progressByLesson, latestBaseline],
  );

  const activeLesson = ACADEMY_LESSON_BY_ID.get(selectedLessonId) ?? ACADEMY_LESSONS[0];
  const lessonPrereq = checkLessonPrerequisites(activeLesson.id, academy.progressByLesson);
  const lessonProgress: LessonProgressRecord = academy.progressByLesson[activeLesson.id] ?? {
    lessonId: activeLesson.id,
    courseVersion: "1.0.0",
    stage: "not_started",
    lastSectionIndex: 0,
    reflectionText: "",
    knowledgeCheckAnswers: {},
    knowledgeCheckPassed: false,
    bookmarked: false,
    privateNotes: "",
    updatedAt: new Date().toISOString(),
  };

  const textSizeClass =
    academy.textScale === "xlarge"
      ? "text-base leading-relaxed"
      : academy.textScale === "large"
        ? "text-[15px] leading-relaxed"
        : "text-sm leading-normal";

  const enrollInFoundations = (pathwayId?: LearningPathwayId) => {
    const chosen = pathwayId ?? academy.selectedPathwayId;
    if (foundationEnrollment) {
      updateAcademy((prev) => ({ ...prev, selectedPathwayId: chosen }));
      toast.success("Learning pathway updated.");
      return;
    }
    updateAcademy((prev) => ({
      ...prev,
      selectedPathwayId: chosen,
      enrollments: [
        ...prev.enrollments,
        {
          id: uid("enr"),
          learnerId: activeActor.userId,
          courseId: "form-foundations-v1",
          enrolledCourseVersion: "1.0.0",
          pathwayId: chosen,
          enrolledAt: new Date().toISOString(),
          migrationStatus: "current",
        },
      ],
    }));
    appendAcademyAudit({
      actorId: activeActor.userId,
      actorRole: activeActor.role,
      action: "COURSE_ENROLLED",
      targetId: "form-foundations-v1",
      detail: `Enrolled in FORM Trainer Foundations v1.0.0 (${chosen}).`,
    });
    toast.success("Enrolled in FORM Trainer Foundations Pathway (v1.0.0).");
  };

  const patchLessonProgress = (lessonId: string, patch: Partial<LessonProgressRecord>) => {
    updateAcademy((prev) => {
      const existing: LessonProgressRecord = prev.progressByLesson[lessonId] ?? {
        lessonId,
        courseVersion: "1.0.0",
        stage: "viewed",
        lastSectionIndex: 0,
        reflectionText: "",
        knowledgeCheckAnswers: {},
        knowledgeCheckPassed: false,
        bookmarked: false,
        privateNotes: "",
        updatedAt: new Date().toISOString(),
      };
      const merged: LessonProgressRecord = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      merged.stage = evaluateLessonStage(merged);
      return {
        ...prev,
        progressByLesson: {
          ...prev.progressByLesson,
          [lessonId]: merged,
        },
      };
    });
  };

  const openLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setSubTab("courses");
    setShowTranscript(false);
    setTutorReply(null);
    if (!academy.progressByLesson[lessonId]) {
      patchLessonProgress(lessonId, { stage: "viewed" });
    }
  };

  const toggleOfflineLesson = (lessonId: string) => {
    const current = academy.offlineDownloads[lessonId];
    if (current === "available_offline") {
      updateAcademy((prev) => {
        const next = { ...prev.offlineDownloads };
        delete next[lessonId];
        return { ...prev, offlineDownloads: next };
      });
      toast.message("Removed lesson offline copy.");
      return;
    }
    updateAcademy((prev) => ({
      ...prev,
      offlineDownloads: { ...prev.offlineDownloads, [lessonId]: "available_offline" },
    }));
    toast.success("Lesson text, checks, and reference card saved offline.");
  };

  const gradeActiveLessonChecks = () => {
    const res = gradeLessonKnowledgeChecks(activeLesson.id, lessonProgress.knowledgeCheckAnswers);
    patchLessonProgress(activeLesson.id, { knowledgeCheckPassed: res.passed });
    if (res.passed) {
      toast.success(`Knowledge check passed (${res.percent}%).`);
    } else {
      toast.error(`Scored ${res.percent}% — review the explanations below and retry.`);
    }
  };

  const askLessonTutor = async () => {
    if (!tutorQuestion.trim()) return;
    setTutorBusy(true);
    try {
      const res = await invokeAcademyAgentServer({
        data: {
          actorId: activeActor.userId,
          agentId: "academy_tutor",
          lessonId: activeLesson.id,
          prompt: tutorQuestion.trim(),
        },
      });
      setTutorReply(
        `[${res.providerMode === "gemini_server" ? "Gemini Server" : "Local Reviewed-Source Mode"} · ${res.promptVersion}] ${res.responseText}`,
      );
      setTutorQuestion("");
    } finally {
      setTutorBusy(false);
    }
  };

  // Simulated Client handlers
  const activeScenario = FICTIONAL_SCENARIO_BY_ID.get(selectedScenarioId) ?? FICTIONAL_CLIENT_SCENARIOS[0];
  const activeSim = academy.simulations.find((s) => s.scenarioId === activeScenario.id);

  const ensureSimulationStarted = () => {
    if (activeSim) return activeSim;
    const created = {
      id: uid("sim"),
      scenarioId: activeScenario.id,
      scenarioVersion: activeScenario.version,
      startedAt: new Date().toISOString(),
      completed: false,
      elicitedFactIds: [],
      messages: [
        {
          id: uid("msg"),
          sender: "client" as const,
          text: activeScenario.openingLine,
          at: new Date().toISOString(),
          providerMode: "scripted_practice" as const,
        },
      ],
    };
    updateAcademy((prev) => ({ ...prev, simulations: [created, ...prev.simulations] }));
    return created;
  };

  const sendSimMessage = async (overrideText?: string) => {
    const msg = (overrideText ?? simInput).trim();
    if (!msg) return;
    const sim = ensureSimulationStarted();
    setSimBusy(true);
    try {
      const res = await invokeAcademyAgentServer({
        data: {
          actorId: activeActor.userId,
          agentId: "simulated_client",
          scenarioId: activeScenario.id,
          elicitedFactIds: sim.elicitedFactIds,
          prompt: msg,
        },
      });
      const newlyElicited = "newlyElicitedIds" in res && Array.isArray(res.newlyElicitedIds) ? res.newlyElicitedIds : [];
      const mergedElicited = Array.from(new Set([...sim.elicitedFactIds, ...newlyElicited]));
      const nextMessages = [
        ...sim.messages,
        { id: uid("msg"), sender: "learner" as const, text: msg, at: new Date().toISOString() },
        {
          id: uid("msg"),
          sender: "client" as const,
          text: res.responseText,
          at: new Date().toISOString(),
          revealedFactIds: newlyElicited,
          providerMode: (res.providerMode === "gemini_server" ? "gemini_server" : "scripted_practice") as
            | "gemini_server"
            | "scripted_practice",
          modelVersion: res.modelVersion,
        },
      ];
      const learnerTurns = nextMessages.filter((t) => t.sender === "learner").length;
      const done =
        learnerTurns >= activeScenario.completionCondition.minLearnerTurns &&
        mergedElicited.length >= activeScenario.completionCondition.minElicitedFacts;

      updateAcademy((prev) => ({
        ...prev,
        simulations: prev.simulations.map((item) =>
          item.id === sim.id
            ? {
                ...item,
                elicitedFactIds: mergedElicited,
                messages: nextMessages,
                completed: done,
                completedAt: done ? new Date().toISOString() : item.completedAt,
                debriefNotes: done ? activeScenario.debriefSummary : item.debriefNotes,
              }
            : item,
        ),
      }));
      setSimInput("");
    } finally {
      setSimBusy(false);
    }
  };

  // Assessment handler (server-controlled + idempotent)
  const activeAssessment = ACADEMY_ASSESSMENT_BY_ID.get(activeAssessmentId) ?? ACADEMY_ASSESSMENTS[0];
  const submitAssessment = async (reuseSameKey: boolean) => {
    const keyToSend = reuseSameKey ? attemptKey : `ak-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    if (!reuseSameKey) setAttemptKey(keyToSend);
    setAssessmentBusy(true);
    try {
      const res = await submitAssessmentServer({
        data: {
          actorId: activeActor.userId,
          assessmentId: activeAssessment.id,
          attemptKey: keyToSend,
          responses: assessmentResponses,
          existingAttempts: academy.assessmentAttempts,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        setLastAttemptNotice(res.error);
        return;
      }
      if (res.deduplicated) {
        setLastAttemptNotice(
          `Idempotent retry verified: Server returned existing attempt ${res.attempt.id} (${res.attempt.percent}%) without creating a duplicate record.`,
        );
        toast.message("Retry deduplicated by server — no duplicate attempt created.");
        return;
      }
      updateAcademy((prev) => ({
        ...prev,
        assessmentAttempts: [res.attempt, ...prev.assessmentAttempts],
      }));
      appendAcademyAudit({
        actorId: activeActor.userId,
        actorRole: activeActor.role,
        action: "ASSESSMENT_SCORED",
        targetId: activeAssessment.id,
        detail: `Server scored ${activeAssessment.mode} attempt: ${res.attempt.percent}% (${res.attempt.passed ? "passed" : "needs review"}).`,
      });
      setLastAttemptNotice(
        `Server graded attempt ${res.attempt.id}: ${res.attempt.earnedPoints}/${res.attempt.maxPoints} (${res.attempt.percent}%). ${res.attempt.nextStudyRecommendation}`,
      );
      toast.success(`Assessment graded by server: ${res.attempt.percent}%`);
    } finally {
      setAssessmentBusy(false);
    }
  };

  // Practical submission handlers
  const activePractical = PRACTICAL_ASSIGNMENT_BY_ID.get(selectedPracticalId) ?? PRACTICAL_ASSIGNMENTS[0];
  const mySubmissionsForSelected = academy.practicalSubmissions.filter(
    (s) => s.assignmentId === activePractical.id,
  );

  const handlePracticalFilePick = (file: File | null) => {
    if (!file) return;
    setPracAttachment({
      id: uid("att"),
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      mediaKind: file.type.startsWith("video")
        ? "video"
        : file.type.startsWith("audio")
          ? "audio"
          : "document",
      uploadState: "verified",
      uploadedAt: new Date().toISOString(),
    });
    toast.success(`Attached & verified local evidence: ${file.name}`);
  };

  const handleSubmitPractical = async (parentSubmission?: PracticalSubmissionRecord) => {
    setPracBusy(true);
    try {
      const draft: PracticalSubmissionRecord = {
        id: uid("psub"),
        opId: uid("op"),
        assignmentId: activePractical.id,
        assignmentVersion: activePractical.version,
        rubricVersion: activePractical.rubricVersion,
        learnerId: activeActor.userId,
        learnerName: activeActor.displayName,
        versionNumber: parentSubmission ? parentSubmission.versionNumber + 1 : 1,
        parentSubmissionId: parentSubmission?.id,
        explanationText: pracExplanation.trim(),
        attachment: pracAttachment,
        submissionState: "saved_locally",
        serverAcknowledged: false,
        aiDraftFeedback: pracAiDraft ?? undefined,
        updatedAt: new Date().toISOString(),
      };

      const gate = canSubmitPracticalForReview(draft);
      if (!gate.ok) {
        // Save locally honestly as saved_locally / blocked — NEVER mark submitted!
        updateAcademy((prev) => ({
          ...prev,
          practicalSubmissions: [draft, ...prev.practicalSubmissions],
        }));
        toast.error(gate.reason ?? "Incomplete evidence cannot enter assessor review.");
        return;
      }

      const res = await submitPracticalServer({
        data: { actorId: activeActor.userId, submission: draft },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      updateAcademy((prev) => ({
        ...prev,
        practicalSubmissions: [res.submission, ...prev.practicalSubmissions],
      }));
      appendAcademyAudit({
        actorId: activeActor.userId,
        actorRole: activeActor.role,
        action: "PRACTICAL_SUBMITTED",
        targetId: res.submission.id,
        detail: `Submitted ${activePractical.title} v${res.submission.versionNumber} (assigned to Dr. Priya Nair).`,
      });
      setReviewTargetSubId(res.submission.id);
      toast.success(`Submitted v${res.submission.versionNumber} — server acknowledged & assigned for assessor review.`);
    } finally {
      setPracBusy(false);
    }
  };

  const requestFormativeDraft = async () => {
    setPracBusy(true);
    try {
      const res = await invokeAcademyAgentServer({
        data: {
          actorId: activeActor.userId,
          agentId: "formative_feedback",
          prompt: pracExplanation || activePractical.title,
          learnerEvidenceText: pracExplanation,
          mediaUploaded: pracAttachment?.uploadState === "verified",
        },
      });
      setPracAiDraft(`[${res.inspectedEvidenceNote}] ${res.responseText}`);
    } finally {
      setPracBusy(false);
    }
  };

  const reviewableSubmissions = academy.practicalSubmissions.filter((s) => s.serverAcknowledged);
  const activeReviewSub =
    reviewableSubmissions.find((s) => s.id === reviewTargetSubId) ?? reviewableSubmissions[0];
  const activeReviewSpec = activeReviewSub
    ? PRACTICAL_ASSIGNMENT_BY_ID.get(activeReviewSub.assignmentId)
    : undefined;

  const publishAssessorReview = async (outcome: "requirements_met" | "revision_requested") => {
    if (!activeReviewSub || !activeReviewSpec) return;
    setReviewError(null);
    setPracBusy(true);
    try {
      const scores: Record<string, number> = {};
      for (const r of activeReviewSpec.rubric) {
        scores[r.id] = reviewScores[r.id] ?? (outcome === "requirements_met" ? r.maxPoints : Math.round(r.maxPoints * 0.6));
      }
      const res = await publishPracticalReviewServer({
        data: {
          actorId: activeActor.userId,
          submission: activeReviewSub,
          criterionScores: scores,
          summaryFeedback: reviewSummary || (outcome === "requirements_met" ? "All observable rubric standards met cleanly." : "Please clarify cue sequencing and re-submit linked v2."),
          clarificationRequest: outcome === "revision_requested" ? reviewClarification || "Add a clear regression cue for knee comfort." : undefined,
          observations: reviewObservations,
          outcome,
        },
      });
      if (!res.ok) {
        setReviewError(`[${res.code}] ${res.error}`);
        appendAcademyAudit({
          actorId: activeActor.userId,
          actorRole: activeActor.role,
          action: "ACCESS_DENIED",
          targetId: activeReviewSub.id,
          detail: `Blocked practical review publication: ${res.code} — ${res.error}`,
        });
        toast.error(res.error);
        return;
      }
      updateAcademy((prev) => ({
        ...prev,
        practicalSubmissions: prev.practicalSubmissions.map((s) =>
          s.id === res.submission.id ? res.submission : s,
        ),
      }));
      appendAcademyAudit({
        actorId: activeActor.userId,
        actorRole: activeActor.role,
        action: "PRACTICAL_REVIEW_PUBLISHED",
        targetId: res.submission.id,
        detail: `Published authoritative review (${outcome}, ${res.submission.review?.totalPercent}%).`,
      });
      toast.success(`Authoritative assessor outcome published: ${outcome.replace("_", " ")}.`);
    } finally {
      setPracBusy(false);
    }
  };

  const handleIssueCompletionRecord = () => {
    const res = issueCompletionRecord({
      learnerId: "acct-learner-alex",
      learnerName: "Alex Rivera",
      courseId: "form-foundations-v1",
      progressByLesson: academy.progressByLesson,
      attempts: academy.assessmentAttempts,
      submissions: academy.practicalSubmissions,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    updateAcademy((prev) => ({
      ...prev,
      completionRecords: [res.record, ...prev.completionRecords],
    }));
    appendAcademyAudit({
      actorId: activeActor.userId,
      actorRole: activeActor.role,
      action: "COMPLETION_RECORD_ISSUED",
      targetId: res.record.id,
      detail: `Issued ${res.record.recordLabel} (${res.record.verificationCode}).`,
    });
    toast.success("FORM Course Completion Record issued!");
  };

  const runAgentSandbox = async () => {
    setAgentBusy(true);
    try {
      const res = await invokeAcademyAgentServer({
        data: {
          actorId: activeActor.userId,
          agentId: selectedAgentId,
          prompt: agentPrompt.trim() || "Summarize key principles safely.",
          gradedExamActive: gradedExamLockSim,
          lessonId: activeLesson.id,
          anatomyId: selectedAnatomyId,
          scenarioId: activeScenario.id,
          learnerEvidenceText: agentPrompt.trim() || "30-min dumbbell full body workout: goblet squat, incline push-up, db row, forearm plank at RPE 7.",
          mediaUploaded: true,
        },
      });
      setAgentOutput(res);
      appendAcademyAudit({
        actorId: activeActor.userId,
        actorRole: activeActor.role,
        action: "AI_AGENT_INVOKED",
        targetId: selectedAgentId,
        detail: `Invoked ${selectedAgentId} (${res.providerMode}, ok=${res.ok}).`,
      });
    } finally {
      setAgentBusy(false);
    }
  };

  const bookmarkedLessons = ACADEMY_LESSONS.filter((l) => academy.progressByLesson[l.id]?.bookmarked);
  const offlineCount = Object.values(academy.offlineDownloads).filter((s) => s === "available_offline").length;
  const revisionsNeedingResponse = academy.practicalSubmissions.filter(
    (s) => s.submissionState === "revision_requested",
  );

  return (
    <div className="space-y-4">
      {/* Role & Test Account Bar (explicitly labeled for RBAC verification) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card/80 px-3 py-2.5">
        <div className="flex items-center gap-2 text-xs">
          <UserCheck className="h-4 w-4 text-primary" />
          <span className="font-semibold text-foreground">Active Academy Identity:</span>
          <span className="text-muted-foreground">{activeActor.displayName}</span>
          <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase">
            {activeActor.role}
          </span>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">Switch test account:</span>
          <select
            aria-label="Switch Academy test account"
            value={activeActor.userId}
            onChange={(e) => updateAcademy((prev) => ({ ...prev, activeActorId: e.target.value }))}
            className="min-h-9 rounded-md border border-border bg-background px-2 text-xs text-foreground"
          >
            {ACADEMY_TEST_ACCOUNTS.map((acct) => (
              <option key={acct.userId} value={acct.userId}>
                {acct.displayName} [{acct.role}]
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Academy Sub-Navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {(
          [
            { id: "home", label: "Academy Home" },
            { id: "courses", label: "Courses & Lesson Player (24)" },
            { id: "anatomy", label: "Interactive Anatomy (20)" },
            { id: "simulator", label: "Client Simulator & AI Agents" },
            { id: "assessments", label: "Assessments & Practicals (6)" },
          ] as const
        ).map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={subTab === t.id ? "default" : "outline"}
            onClick={() => setSubTab(t.id)}
            className="min-h-10 text-xs"
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* ======================== TAB 1: ACADEMY HOME ======================== */}
      {subTab === "home" ? (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Panel title="Foundation Course Progress">
              <div className="text-2xl font-bold text-foreground">
                {eligibility.lessonsCompleted} / {eligibility.lessonsTotal}{" "}
                <span className="text-xs font-normal text-muted-foreground">lessons</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Graded exam: {eligibility.gradedQuizPassed ? "Passed" : "Not yet passed"} · Practicals met:{" "}
                {eligibility.practicalsMet}/{eligibility.practicalsTotal}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!foundationEnrollment ? (
                  <Button size="sm" onClick={() => enrollInFoundations()} className="min-h-10">
                    Enroll in FORM Foundations v1.0.0
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => openLesson(recommendations[0]?.lessonId ?? "m1-l1")}
                    className="min-h-10"
                  >
                    Continue learning →
                  </Button>
                )}
              </div>
            </Panel>

            <Panel title="Baseline Placement & Practicals">
              <p className="text-xs text-muted-foreground">
                {latestBaseline
                  ? `Latest baseline check: ${latestBaseline.percent}% (placement guidance only — never grants a credential).`
                  : "Take the quick Baseline Knowledge Check to prioritize your study pathway (non-credentialing)."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setActiveAssessmentId("assess-baseline-v1");
                    setSubTab("assessments");
                  }}
                  className="min-h-10 text-xs"
                >
                  Open Baseline Check
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSubTab("assessments")}
                  className="min-h-10 text-xs"
                >
                  Practicals ({revisionsNeedingResponse.length} revisions)
                </Button>
              </div>
            </Panel>

            <Panel title="Offline & Saved Study Items">
              <div className="space-y-1 text-xs text-muted-foreground">
                <div>
                  <strong className="text-foreground">{offlineCount}</strong> lessons downloaded for offline study
                </div>
                <div>
                  <strong className="text-foreground">{bookmarkedLessons.length}</strong> bookmarked lessons
                </div>
                <div>
                  <strong className="text-foreground">{academy.completionRecords.length}</strong> completion records
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    updateAcademy((prev) => {
                      const next = { ...prev.offlineDownloads };
                      for (const l of ACADEMY_LESSONS.slice(0, 3)) next[l.id] = "available_offline";
                      return { ...prev, offlineDownloads: next };
                    });
                    toast.success("Module 1 (3 lessons + reference cards) saved offline.");
                  }}
                  className="min-h-10 gap-1.5 text-xs"
                >
                  <WifiOff className="h-3.5 w-3.5" />
                  Save Module 1 offline
                </Button>
              </div>
            </Panel>
          </div>

          {/* 7 Learning Pathways */}
          <Panel title="7 Professional Learning Pathways">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {LEARNING_PATHWAYS.map((p) => {
                const selected = academy.selectedPathwayId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => enrollInFoundations(p.id)}
                    className={`rounded-lg border p-3 text-left transition ${
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border bg-background/60 hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">{p.title}</span>
                      {selected ? (
                        <span className="rounded border border-primary/40 px-1.5 py-0.5 text-[10px] text-primary">
                          Active
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{p.audience}</p>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">{p.summary}</p>
                  </button>
                );
              })}
            </div>
          </Panel>

          {/* Published vs Outline Course Separation + Recommended Next Lessons */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Recommended Next Lessons">
              <ul className="space-y-2">
                {recommendations.map((rec) => (
                  <li
                    key={rec.lessonId}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-background/60 p-2.5"
                  >
                    <div>
                      <div className="text-sm font-medium text-foreground">
                        Module {rec.moduleNumber}: {rec.title}
                      </div>
                      <div className="text-xs text-muted-foreground">{rec.reason}</div>
                    </div>
                    <Button size="sm" onClick={() => openLesson(rec.lessonId)} className="min-h-9 shrink-0">
                      Open
                    </Button>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="Courses & Truthful Completion Records">
              <div className="space-y-2.5">
                {PUBLISHED_COURSES.map((c) => (
                  <div key={c.id} className="rounded-md border border-border bg-background/60 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {c.title} <span className="font-mono text-xs text-muted-foreground">v{c.version}</span>
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                          c.status === "published"
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                            : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                        }`}
                      >
                        {c.status === "published" ? "Published Course" : "Draft Outline Only"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{c.subtitle}</p>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">{c.credentialLimitations}</p>
                  </div>
                ))}

                <div className="rounded-md border border-border bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Award className="h-4 w-4 text-primary" />
                      FORM Course Completion Record
                    </div>
                    <Button
                      size="sm"
                      disabled={!eligibility.eligible}
                      onClick={handleIssueCompletionRecord}
                      className="min-h-9 text-xs"
                    >
                      Issue Completion Record
                    </Button>
                  </div>
                  {!eligibility.eligible ? (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
                      {eligibility.missingSummary.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  ) : null}

                  {academy.completionRecords.map((rec) => (
                    <div key={rec.id} className="mt-2 rounded border border-emerald-500/40 bg-emerald-500/10 p-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-emerald-200">
                          {rec.recordLabel} · {rec.verificationCode}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            triggerTextDownload(
                              `${rec.verificationCode}.json`,
                              JSON.stringify(rec, null, 2),
                              "application/json",
                            )
                          }
                          className="h-8 text-[11px]"
                        >
                          Download JSON
                        </Button>
                      </div>
                      <p className="mt-1 text-[11px] text-emerald-100/80">{rec.limitations}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}

      {/* ======================== TAB 2: COURSES & LESSON PLAYER ======================== */}
      {subTab === "courses" ? (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left: 8 Modules × 3 Lessons Navigator */}
          <div className="space-y-2.5 lg:col-span-4">
            <Panel title="Foundation Course v1.0.0 (8 Modules · 24 Lessons)">
              <div className="max-h-[680px] space-y-3 overflow-y-auto pr-1">
                {FOUNDATION_MODULES.map((mod) => (
                  <div key={mod.id} className="rounded-md border border-border bg-background/50 p-2.5">
                    <div className="text-xs font-semibold text-foreground">
                      Module {mod.number}: {mod.title}
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {mod.lessonIds.map((lid) => {
                        const l = ACADEMY_LESSON_BY_ID.get(lid)!;
                        const rec = academy.progressByLesson[lid];
                        const prereq = checkLessonPrerequisites(lid, academy.progressByLesson);
                        const offline = academy.offlineDownloads[lid];
                        const active = lid === activeLesson.id;
                        return (
                          <button
                            key={lid}
                            type="button"
                            onClick={() => openLesson(lid)}
                            className={`flex min-h-10 w-full items-start justify-between gap-2 rounded border px-2 py-1.5 text-left text-xs transition ${
                              active
                                ? "border-primary bg-primary/15 text-foreground"
                                : "border-border/60 bg-background/70 text-muted-foreground hover:border-primary/40"
                            }`}
                          >
                            <span className="line-clamp-2">
                              {l.moduleNumber}.{l.lessonNumber} {l.title}
                            </span>
                            <span className="flex shrink-0 items-center gap-1 text-[10px]">
                              {offline === "available_offline" ? (
                                <span className="text-emerald-400" title="Available offline">
                                  Offline
                                </span>
                              ) : null}
                              {!prereq.unlocked ? (
                                <Lock className="h-3.5 w-3.5 text-amber-400" />
                              ) : rec?.stage === "completed" ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          {/* Right: Full Interactive Lesson Player */}
          <div className="space-y-4 lg:col-span-8">
            <Panel
              title={`Module ${activeLesson.moduleNumber} · Lesson ${activeLesson.lessonNumber}: ${activeLesson.title}`}
              action={
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Lesson text size"
                    value={academy.textScale}
                    onChange={(e) =>
                      updateAcademy((prev) => ({
                        ...prev,
                        textScale: e.target.value as "normal" | "large" | "xlarge",
                      }))
                    }
                    className="min-h-9 rounded border border-border bg-background px-2 text-xs"
                  >
                    <option value="normal">Text: Normal</option>
                    <option value="large">Text: Large</option>
                    <option value="xlarge">Text: X-Large</option>
                  </select>
                  <Button
                    size="sm"
                    variant={lessonProgress.bookmarked ? "default" : "outline"}
                    onClick={() =>
                      patchLessonProgress(activeLesson.id, { bookmarked: !lessonProgress.bookmarked })
                    }
                    className="min-h-9 gap-1 text-xs"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    {lessonProgress.bookmarked ? "Bookmarked" : "Bookmark"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleOfflineLesson(activeLesson.id)}
                    className="min-h-9 text-xs"
                  >
                    {OFFLINE_BADGE[academy.offlineDownloads[activeLesson.id] ?? "not_downloaded"]}
                  </Button>
                </div>
              }
            >
              <div className="space-y-4">
                {/* Status & Prerequisite banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/60 px-3 py-2 text-xs">
                  <span>
                    Stage: <strong className="text-foreground">{STAGE_LABEL[lessonProgress.stage]}</strong> ·{" "}
                    Est. {activeLesson.estimatedMinutes} min · Version {activeLesson.version}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowTranscript((v) => !v)}
                      className="h-8 gap-1 text-[11px]"
                    >
                      <FileText className="h-3 w-3" />
                      {showTranscript ? "Hide transcript" : "Accessible transcript"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        triggerTextDownload(
                          activeLesson.downloadableReference.filename,
                          `${activeLesson.downloadableReference.title}\n\n${activeLesson.downloadableReference.checklist
                            .map((c, i) => `${i + 1}. ${c}`)
                            .join("\n")}`,
                        )
                      }
                      className="h-8 gap-1 text-[11px]"
                    >
                      <Download className="h-3 w-3" />
                      Reference card
                    </Button>
                  </div>
                </div>

                {!lessonPrereq.unlocked ? (
                  <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <strong className="font-semibold">Prerequisite recommended first:</strong> Complete{" "}
                    {lessonPrereq.missingIds.join(", ")} to unlock sequential progression cleanly. You can preview
                    reading notes below at any time.
                  </div>
                ) : null}

                {/* Objectives */}
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Learning Objectives
                  </div>
                  <ul className={`mt-1 list-disc space-y-1 pl-5 text-muted-foreground ${textSizeClass}`}>
                    {activeLesson.objectives.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                </div>

                {/* Substantive Authored Sections */}
                <div className="space-y-3">
                  {activeLesson.sections.map((sec, idx) => (
                    <div
                      key={sec.heading}
                      onClick={() => patchLessonProgress(activeLesson.id, { lastSectionIndex: idx + 1 })}
                      className="rounded-md border border-border bg-background/60 p-3"
                    >
                      <h4 className="font-semibold text-foreground">{sec.heading}</h4>
                      <p className={`mt-1 text-muted-foreground ${textSizeClass}`}>{sec.body}</p>
                    </div>
                  ))}
                </div>

                {/* Practical Coaching Example */}
                <div className="rounded-md border border-primary/30 bg-primary/5 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-primary">
                    Practical Example · {activeLesson.practicalExample.title}
                  </div>
                  <p className={`mt-1 text-foreground ${textSizeClass}`}>{activeLesson.practicalExample.scenario}</p>
                  <p className={`mt-1.5 text-muted-foreground ${textSizeClass}`}>
                    <strong className="text-foreground">Takeaway:</strong> {activeLesson.practicalExample.takeaway}
                  </p>
                </div>

                {/* Accessible Transcript */}
                {showTranscript ? (
                  <div className="rounded-md border border-border bg-background p-3 text-xs text-muted-foreground">
                    <div className="font-semibold text-foreground">Accessible Lesson Transcript</div>
                    <p className="mt-1 whitespace-pre-wrap">{activeLesson.transcript}</p>
                  </div>
                ) : null}

                {/* Linked Anatomy & Exercises */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-border bg-background/50 p-3">
                    <div className="text-xs font-semibold text-foreground">Inspect Linked Anatomy</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeLesson.anatomyStructureIds.map((aid) => {
                        const st = ANATOMY_STRUCTURE_BY_ID.get(aid);
                        if (!st) return null;
                        return (
                          <Button
                            key={aid}
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedAnatomyId(aid);
                              setSubTab("anatomy");
                            }}
                            className="h-8 text-xs"
                          >
                            {st.name}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="rounded-md border border-border bg-background/50 p-3">
                    <div className="text-xs font-semibold text-foreground">Linked Exercise Demonstrations</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeLesson.exerciseIds.map((eid) => {
                        const ex = exerciseKnowledgeById.get(eid);
                        return (
                          <AreaLink
                            key={eid}
                            to="/train"
                            tab="exercises"
                            className="inline-flex h-8 items-center rounded border border-border bg-background px-2 text-xs hover:border-primary/50"
                          >
                            {ex?.name ?? eid}
                          </AreaLink>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Interactive Scenario Decision */}
                <div className="rounded-md border border-border bg-background/60 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Scenario Coaching Decision
                  </div>
                  <p className="mt-1 text-sm font-medium text-foreground">{activeLesson.scenarioDecision.prompt}</p>
                  <div className="mt-2 space-y-1.5">
                    {activeLesson.scenarioDecision.options.map((opt, idx) => {
                      const picked = lessonProgress.decisionOptionIndex === idx;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => patchLessonProgress(activeLesson.id, { decisionOptionIndex: idx })}
                          className={`w-full rounded-md border p-2.5 text-left text-xs transition ${
                            picked
                              ? opt.recommended
                                ? "border-emerald-500/60 bg-emerald-500/10 text-foreground"
                                : "border-amber-500/60 bg-amber-500/10 text-foreground"
                              : "border-border bg-background hover:border-primary/40"
                          }`}
                        >
                          <div className="font-medium">{opt.label}</div>
                          {picked ? <div className="mt-1 text-muted-foreground">{opt.outcome}</div> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Application Activity Reflection */}
                <div className="rounded-md border border-border bg-background/60 p-3">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Applied Reflection ({activeLesson.applicationActivity.minChars}+ chars for completion)
                  </label>
                  <p className="mt-1 text-xs text-foreground">{activeLesson.applicationActivity.prompt}</p>
                  <textarea
                    rows={3}
                    value={lessonProgress.reflectionText}
                    onChange={(e) => patchLessonProgress(activeLesson.id, { reflectionText: e.target.value })}
                    placeholder={activeLesson.applicationActivity.reflectionPlaceholder}
                    className="mt-2 w-full rounded-md border border-border bg-background p-2.5 text-sm"
                  />
                </div>

                {/* Lesson Knowledge Checks */}
                <div className="rounded-md border border-border bg-background/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Lesson Knowledge Checks
                    </div>
                    <Button size="sm" onClick={gradeActiveLessonChecks} className="min-h-9 text-xs">
                      Check answers
                    </Button>
                  </div>
                  <div className="mt-2.5 space-y-3">
                    {activeLesson.knowledgeChecks.map((q) => {
                      const selected = lessonProgress.knowledgeCheckAnswers[q.id] ?? [];
                      return (
                        <div key={q.id} className="rounded border border-border/70 bg-background p-2.5">
                          <div className="text-xs font-medium text-foreground">
                            {q.prompt}{" "}
                            <span className="text-muted-foreground">
                              ({q.kind === "multi" ? "Select all that apply" : "Single choice"})
                            </span>
                          </div>
                          <div className="mt-2 space-y-1">
                            {(q.options ?? []).map((opt, idx) => {
                              const checked = selected.includes(idx);
                              return (
                                <label
                                  key={opt}
                                  className="flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-muted/40"
                                >
                                  <input
                                    type={q.kind === "multi" ? "checkbox" : "radio"}
                                    name={q.id}
                                    checked={checked}
                                    onChange={() => {
                                      const nextArr =
                                        q.kind === "multi"
                                          ? checked
                                            ? selected.filter((i) => i !== idx)
                                            : [...selected, idx]
                                          : [idx];
                                      patchLessonProgress(activeLesson.id, {
                                        knowledgeCheckAnswers: {
                                          ...lessonProgress.knowledgeCheckAnswers,
                                          [q.id]: nextArr,
                                        },
                                      });
                                    }}
                                  />
                                  <span>{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                          {lessonProgress.knowledgeCheckPassed ? (
                            <p className="mt-1.5 text-[11px] text-emerald-300">{q.explanation}</p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Private Study Notes + Inline Academy Tutor */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-border bg-background/60 p-3">
                    <label className="text-xs font-semibold text-foreground">Private Lesson Notes (Saved locally)</label>
                    <textarea
                      rows={3}
                      value={lessonProgress.privateNotes}
                      onChange={(e) => patchLessonProgress(activeLesson.id, { privateNotes: e.target.value })}
                      placeholder="Jot coaching cues, personal reminders, or questions…"
                      className="mt-1.5 w-full rounded-md border border-border bg-background p-2 text-xs"
                    />
                  </div>
                  <div className="rounded-md border border-border bg-background/60 p-3">
                    <div className="text-xs font-semibold text-foreground">Ask Academy Tutor</div>
                    <div className="mt-1.5 flex gap-1.5">
                      <input
                        type="text"
                        value={tutorQuestion}
                        onChange={(e) => setTutorQuestion(e.target.value)}
                        placeholder="Ask about this lesson's concept…"
                        className="min-h-9 flex-1 rounded-md border border-border bg-background px-2 text-xs"
                      />
                      <Button size="sm" onClick={() => void askLessonTutor()} disabled={tutorBusy} className="min-h-9 text-xs">
                        Ask
                      </Button>
                    </div>
                    {tutorReply ? <p className="mt-2 text-xs text-muted-foreground">{tutorReply}</p> : null}
                  </div>
                </div>

                <div className="text-[11px] text-muted-foreground">
                  Reviewed sources:{" "}
                  {activeLesson.sourceIds
                    .map((sid) => ACADEMY_SOURCES.find((s) => s.id === sid)?.title ?? sid)
                    .join(" · ")}
                </div>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}

      {/* ======================== TAB 3: INTERACTIVE ANATOMY ======================== */}
      {subTab === "anatomy" ? (
        <AnatomyExplorer
          selectedId={selectedAnatomyId}
          onSelectId={setSelectedAnatomyId}
          onOpenLesson={openLesson}
          actorId={activeActor.userId}
        />
      ) : null}

      {/* ======================== TAB 4: CLIENT SIMULATOR & AI AGENTS ======================== */}
      {subTab === "simulator" ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-4">
              <Panel title="4 Fictional Client Scenarios">
                <div className="space-y-2">
                  {FICTIONAL_CLIENT_SCENARIOS.map((sc) => {
                    const active = sc.id === activeScenario.id;
                    const sim = academy.simulations.find((s) => s.scenarioId === sc.id);
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setSelectedScenarioId(sc.id)}
                        className={`w-full rounded-md border p-2.5 text-left text-xs transition ${
                          active
                            ? "border-primary bg-primary/15 text-foreground"
                            : "border-border bg-background/60 text-muted-foreground hover:border-primary/40"
                        }`}
                      >
                        <div className="font-semibold text-foreground">{sc.title}</div>
                        <div className="mt-0.5 text-[11px]">
                          {sc.fictionalIdentity.name} · {sc.fictionalIdentity.ageRange} · v{sc.version}
                        </div>
                        <div className="mt-1 text-[10px] text-primary">
                          Fictional Practice Case ·{" "}
                          {sim
                            ? `${sim.elicitedFactIds.length}/${sc.elicitableFacts.length} facts elicited (${sim.completed ? "completed" : "in progress"})`
                            : "Not started"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Panel>

              <Panel title="Case Brief & Fact Elicitation">
                <div className="space-y-2 text-xs">
                  <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                    Fictional Practice Client — NOT a real person or real client record.
                  </div>
                  <div>
                    <div className="font-semibold text-foreground">Known Facts</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                      {activeScenario.knownFacts.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold text-foreground">
                      Elicited Facts ({activeSim?.elicitedFactIds.length ?? 0}/{activeScenario.elicitableFacts.length})
                    </div>
                    <ul className="mt-1 space-y-1">
                      {activeScenario.elicitableFacts.map((ef) => {
                        const found = activeSim?.elicitedFactIds.includes(ef.id);
                        return (
                          <li
                            key={ef.id}
                            className={`rounded border px-2 py-1 text-[11px] ${
                              found
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                                : "border-border bg-background/50 text-muted-foreground"
                            }`}
                          >
                            {found ? `✓ ${ef.factLabel}` : `○ Ask about: ${ef.topicKeywords.slice(0, 2).join(" / ")}`}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </Panel>
            </div>

            <div className="space-y-4 lg:col-span-8">
              <Panel
                title={`Practice Interview · ${activeScenario.fictionalIdentity.name}`}
                action={
                  <span className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    v{activeScenario.version} · Fictional
                  </span>
                }
              >
                <div className="space-y-3">
                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-md border border-border bg-background/60 p-3">
                    {(activeSim?.messages ?? [
                      {
                        id: "opening",
                        sender: "client" as const,
                        text: activeScenario.openingLine,
                        at: "",
                        providerMode: "scripted_practice" as const,
                      },
                    ]).map((turn) => (
                      <div
                        key={turn.id}
                        className={`rounded-md border p-2.5 text-xs ${
                          turn.sender === "learner"
                            ? "ml-6 border-primary/40 bg-primary/10 text-foreground"
                            : "mr-6 border-border bg-card text-foreground"
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
                          <span className="font-semibold uppercase">
                            {turn.sender === "learner" ? "You (Learner)" : activeScenario.fictionalIdentity.name}
                          </span>
                          {turn.providerMode ? (
                            <span>
                              {turn.providerMode === "gemini_server" ? "Gemini Server" : "Scripted Practice Mode"}
                            </span>
                          ) : null}
                        </div>
                        <p>{turn.text}</p>
                      </div>
                    ))}
                  </div>

                  {/* Quick interview starter prompts */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "What does your weekly schedule and available time look like?",
                      "What equipment do you have access to right now?",
                      "Any joint discomfort, injuries, or medical clearance considerations?",
                      "What is your exact MRI blood test result?",
                    ].map((prompt) => (
                      <Button
                        key={prompt}
                        size="sm"
                        variant="outline"
                        disabled={simBusy}
                        onClick={() => void sendSimMessage(prompt)}
                        className="h-8 text-[11px]"
                      >
                        {prompt}
                      </Button>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={simInput}
                      onChange={(e) => setSimInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void sendSimMessage();
                      }}
                      placeholder="Ask an intake question or propose a coaching next step…"
                      className="min-h-10 flex-1 rounded-md border border-border bg-background px-3 text-sm"
                    />
                    <Button onClick={() => void sendSimMessage()} disabled={simBusy} className="min-h-10 gap-1.5">
                      <MessageSquare className="h-4 w-4" />
                      {simBusy ? "Sending…" : "Send"}
                    </Button>
                  </div>

                  {activeSim?.completed ? (
                    <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-100">
                      <div className="font-semibold">Scenario Complete · Coaching Debrief</div>
                      <p className="mt-1">{activeSim.debriefNotes}</p>
                    </div>
                  ) : null}
                </div>
              </Panel>

              {/* 5 Specialized Academy AI Agents Panel */}
              <Panel title="5 Specialized Academy AI Agents (Role-Scoped & Versioned)">
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-5">
                    {ACADEMY_AI_AGENTS.map((ag) => (
                      <button
                        key={ag.id}
                        type="button"
                        onClick={() => setSelectedAgentId(ag.id)}
                        className={`rounded-md border p-2 text-left text-xs transition ${
                          selectedAgentId === ag.id
                            ? "border-primary bg-primary/15 text-foreground"
                            : "border-border bg-background/60 text-muted-foreground"
                        }`}
                      >
                        <div className="font-semibold text-foreground">{ag.name}</div>
                        <div className="mt-0.5 font-mono text-[10px]">{ag.promptVersion}</div>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={gradedExamLockSim}
                        onChange={(e) => setGradedExamLockSim(e.target.checked)}
                      />
                      <span>Simulate active graded exam mode (locks Academy Tutor)</span>
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={agentPrompt}
                      onChange={(e) => setAgentPrompt(e.target.value)}
                      placeholder="Enter question, draft workout program, or learner cues to inspect…"
                      className="min-h-10 flex-1 rounded-md border border-border bg-background px-3 text-sm"
                    />
                    <Button onClick={() => void runAgentSandbox()} disabled={agentBusy} className="min-h-10 gap-1.5">
                      <Sparkles className="h-4 w-4" />
                      {agentBusy ? "Running…" : "Invoke Agent"}
                    </Button>
                  </div>

                  {agentOutput ? (
                    <div
                      className={`rounded-md border p-3 text-xs ${
                        agentOutput.ok
                          ? "border-border bg-background/70 text-foreground"
                          : "border-red-500/40 bg-red-500/10 text-red-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                        <span>
                          Mode: {agentOutput.providerMode === "gemini_server" ? "Gemini Server" : "Scripted / Local Mode"} ·{" "}
                          {agentOutput.modelVersion} · {agentOutput.promptVersion}
                        </span>
                        <span>Evidence: {agentOutput.inspectedEvidenceNote}</span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap">{agentOutput.responseText}</p>
                    </div>
                  ) : null}
                </div>
              </Panel>
            </div>
          </div>
        </div>
      ) : null}

      {/* ======================== TAB 5: ASSESSMENTS & PRACTICAL REVIEW ======================== */}
      {subTab === "assessments" ? (
        <div className="space-y-4">
          {/* Knowledge Assessments */}
          <Panel
            title="Versioned Knowledge Assessments (Server-Controlled & Idempotent)"
            action={
              <div className="flex gap-1.5">
                {ACADEMY_ASSESSMENTS.map((a) => (
                  <Button
                    key={a.id}
                    size="sm"
                    variant={activeAssessment.id === a.id ? "default" : "outline"}
                    onClick={() => {
                      setActiveAssessmentId(a.id);
                      setAttemptKey(`ak-${Date.now().toString(36)}`);
                      setLastAttemptNotice(null);
                    }}
                    className="min-h-9 text-xs"
                  >
                    {a.mode === "baseline" ? "Baseline Check" : "Graded Exam"}
                  </Button>
                ))}
              </div>
            }
          >
            <div className="space-y-3">
              <div className="rounded-md border border-border bg-background/60 p-2.5 text-xs text-muted-foreground">
                <strong className="text-foreground">
                  {activeAssessment.title} (v{activeAssessment.version})
                </strong>{" "}
                — Pass threshold: {activeAssessment.passPercent}% · Max attempts:{" "}
                {activeAssessment.maxAttempts ?? "Unlimited"} ·{" "}
                {activeAssessment.mode === "baseline"
                  ? "Placement guidance only (never grants credentials)."
                  : "Server-graded deterministically; passing alone never grants verified trainer role."}
              </div>

              <div className="space-y-3">
                {activeAssessment.questions.map((q, idx) => {
                  const sel = assessmentResponses.selectedIndices?.[q.id] ?? [];
                  return (
                    <div key={q.id} className="rounded-md border border-border bg-background/50 p-3 text-xs">
                      <div className="font-semibold text-foreground">
                        Q{idx + 1}. {q.prompt}{" "}
                        <span className="font-mono text-[10px] text-muted-foreground">
                          [{q.kind} · {q.points} pts]
                        </span>
                      </div>

                      {q.kind === "matching" && q.matchingPairs ? (
                        <div className="mt-2 space-y-2">
                          {q.matchingPairs.map((pair) => {
                            const current = assessmentResponses.matchingAnswers?.[q.id]?.[pair.left] ?? "";
                            return (
                              <div key={pair.left} className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-foreground">{pair.left}</span>
                                <select
                                  aria-label={`Match ${pair.left}`}
                                  value={current}
                                  onChange={(e) =>
                                    setAssessmentResponses((prev) => ({
                                      ...prev,
                                      matchingAnswers: {
                                        ...prev.matchingAnswers,
                                        [q.id]: {
                                          ...(prev.matchingAnswers?.[q.id] ?? {}),
                                          [pair.left]: e.target.value,
                                        },
                                      },
                                    }))
                                  }
                                  className="min-h-9 rounded border border-border bg-background px-2 text-xs"
                                >
                                  <option value="">Select match…</option>
                                  {q.matchingPairs!.map((opt) => (
                                    <option key={opt.right} value={opt.right}>
                                      {opt.right}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          })}
                        </div>
                      ) : q.kind === "short_written" || q.kind === "program_design" ? (
                        <textarea
                          rows={3}
                          value={assessmentResponses.writtenAnswers?.[q.id] ?? ""}
                          onChange={(e) =>
                            setAssessmentResponses((prev) => ({
                              ...prev,
                              writtenAnswers: {
                                ...prev.writtenAnswers,
                                [q.id]: e.target.value,
                              },
                            }))
                          }
                          placeholder="Write your evidence-based coaching response…"
                          className="mt-2 w-full rounded-md border border-border bg-background p-2 text-xs"
                        />
                      ) : (
                        <div className="mt-2 space-y-1">
                          {(q.options ?? []).map((opt, optIdx) => {
                            const checked = sel.includes(optIdx);
                            return (
                              <label
                                key={opt}
                                className="flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-muted/40"
                              >
                                <input
                                  type={q.kind === "multi" ? "checkbox" : "radio"}
                                  name={`assess-${q.id}`}
                                  checked={checked}
                                  onChange={() => {
                                    const nextArr =
                                      q.kind === "multi"
                                        ? checked
                                          ? sel.filter((i) => i !== optIdx)
                                          : [...sel, optIdx]
                                        : [optIdx];
                                    setAssessmentResponses((prev) => ({
                                      ...prev,
                                      selectedIndices: {
                                        ...prev.selectedIndices,
                                        [q.id]: nextArr,
                                      },
                                    }));
                                  }}
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => void submitAssessment(false)} disabled={assessmentBusy} className="min-h-10 gap-1.5">
                  <ClipboardCheck className="h-4 w-4" />
                  {assessmentBusy ? "Scoring on server…" : "Submit for Server Grading"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void submitAssessment(true)}
                  disabled={assessmentBusy || academy.assessmentAttempts.length === 0}
                  className="min-h-10 text-xs"
                >
                  Test Idempotent Retry (Same Key)
                </Button>
              </div>

              {lastAttemptNotice ? (
                <div className="rounded-md border border-primary/40 bg-primary/10 p-3 text-xs text-foreground">
                  {lastAttemptNotice}
                </div>
              ) : null}

              {academy.assessmentAttempts.length > 0 ? (
                <div className="text-xs text-muted-foreground">
                  Recorded attempts ({academy.assessmentAttempts.length}):{" "}
                  {academy.assessmentAttempts
                    .slice(0, 4)
                    .map((a) => `${a.mode} ${a.percent}% (${a.passed ? "passed" : "retry"})`)
                    .join(" · ")}
                </div>
              ) : null}
            </div>
          </Panel>

          {/* 6 Practical Assignments & Authorized Assessor Review */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              <Panel title="6 Practical Assignments · Learner Submission">
                <div className="space-y-3">
                  <select
                    aria-label="Select practical assignment"
                    value={activePractical.id}
                    onChange={(e) => {
                      setSelectedPracticalId(e.target.value);
                      setPracAiDraft(null);
                    }}
                    className="min-h-10 w-full rounded-md border border-border bg-background px-2.5 text-xs font-medium"
                  >
                    {PRACTICAL_ASSIGNMENTS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>

                  <p className="text-xs text-muted-foreground">{activePractical.taskSummary}</p>

                  <div className="rounded border border-border bg-background/60 p-2.5 text-xs">
                    <div className="font-semibold text-foreground">
                      Rubric v{activePractical.rubricVersion} (Pass ≥ {activePractical.passPercent}%)
                    </div>
                    <ul className="mt-1 space-y-1 text-[11px] text-muted-foreground">
                      {activePractical.rubric.map((r) => (
                        <li key={r.id}>
                          • <strong className="text-foreground">{r.label}</strong> ({r.maxPoints} pts):{" "}
                          {r.observableStandard}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">
                      Coaching Explanation / Evidence Notes (min 20 chars)
                    </label>
                    <textarea
                      rows={3}
                      value={pracExplanation}
                      onChange={(e) => setPracExplanation(e.target.value)}
                      placeholder="Describe setup cues, safety checks, progression/regression, and recording context…"
                      className="mt-1 w-full rounded-md border border-border bg-background p-2 text-xs"
                    />
                  </div>

                  {/* Evidence Attachment & Upload Gate */}
                  <div className="rounded-md border border-border bg-background/60 p-2.5 text-xs">
                    <div className="font-semibold text-foreground">Required Evidence Attachment & Upload Gate</div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs hover:border-primary/50">
                        <Upload className="h-3.5 w-3.5" />
                        Attach file
                        <input
                          type="file"
                          className="sr-only"
                          onChange={(e) => handlePracticalFilePick(e.target.files?.[0] ?? null)}
                        />
                      </label>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPracAttachment({
                            id: uid("att"),
                            fileName: `${activePractical.id}-incomplete.webm`,
                            mimeType: "video/webm",
                            sizeBytes: 180_000,
                            mediaKind: "video",
                            uploadState: "failed",
                            errorMessage: "Simulated interrupted upload",
                          })
                        }
                        className="min-h-9 text-xs"
                      >
                        Simulate Failed Upload
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPracAttachment({
                            id: uid("att"),
                            fileName: `${activePractical.id}-verified-evidence.webm`,
                            mimeType: "video/webm",
                            sizeBytes: 342_000,
                            mediaKind: "video",
                            uploadState: "verified",
                            uploadedAt: new Date().toISOString(),
                          })
                        }
                        className="min-h-9 text-xs"
                      >
                        Verify Sample Evidence Upload
                      </Button>
                    </div>
                    {pracAttachment ? (
                      <div className="mt-2 text-[11px] text-muted-foreground">
                        File: <strong className="text-foreground">{pracAttachment.fileName}</strong> · Upload state:{" "}
                        <strong
                          className={
                            pracAttachment.uploadState === "verified" ? "text-emerald-400" : "text-red-400"
                          }
                        >
                          {pracAttachment.uploadState}
                        </strong>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void requestFormativeDraft()}
                      disabled={pracBusy}
                      className="min-h-10 text-xs"
                    >
                      Get AI Draft Formative Check
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => void handleSubmitPractical()}
                      disabled={pracBusy}
                      className="min-h-10 text-xs"
                    >
                      Submit Practical to Server
                    </Button>
                  </div>

                  {pracAiDraft ? (
                    <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
                      {pracAiDraft}
                    </div>
                  ) : null}

                  {/* Submission History & Linked Revision v2 */}
                  {mySubmissionsForSelected.length > 0 ? (
                    <div className="space-y-2 border-t border-border pt-2">
                      <div className="text-xs font-semibold text-foreground">
                        Submission History ({mySubmissionsForSelected.length})
                      </div>
                      {mySubmissionsForSelected.map((sub) => (
                        <div key={sub.id} className="rounded border border-border bg-background p-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">
                              v{sub.versionNumber} {sub.parentSubmissionId ? `(revision of ${sub.parentSubmissionId})` : ""}
                            </span>
                            <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px]">
                              {sub.submissionState}
                            </span>
                          </div>
                          {sub.review ? (
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              Assessor ({sub.review.assessorName}, {sub.review.totalPercent}%):{" "}
                              {sub.review.summaryFeedback}
                            </p>
                          ) : null}
                          {sub.submissionState === "revision_requested" ? (
                            <Button
                              size="sm"
                              onClick={() => void handleSubmitPractical(sub)}
                              disabled={pracBusy}
                              className="mt-2 h-8 text-xs"
                            >
                              Submit Linked Revision (v{sub.versionNumber + 1})
                            </Button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </Panel>
            </div>

            {/* Right: Authorized Assessor Review Queue (Server RBAC Enforced) */}
            <div className="space-y-3 lg:col-span-6">
              <Panel title="Authorized Assessor Review Queue (Server RBAC Enforced)">
                <div className="space-y-3 text-xs">
                  <div className="rounded border border-border bg-background/60 p-2.5 text-muted-foreground">
                    Switch the identity dropdown above to test RBAC: Learner self-approval, Unassigned Assessor (Jordan
                    Lee), and Content Editor are rejected by the server. Switch to{" "}
                    <strong className="text-foreground">Dr. Priya Nair (Authorized Assessor)</strong> to publish an
                    authoritative rubric outcome.
                  </div>

                  {reviewableSubmissions.length === 0 ? (
                    <p className="py-4 text-center text-muted-foreground">
                      No server-acknowledged practical submissions in the review queue yet. Submit a verified practical on
                      the left to populate the queue.
                    </p>
                  ) : (
                    <>
                      <select
                        aria-label="Select submission to review"
                        value={activeReviewSub?.id ?? ""}
                        onChange={(e) => setReviewTargetSubId(e.target.value)}
                        className="min-h-10 w-full rounded-md border border-border bg-background px-2 text-xs"
                      >
                        {reviewableSubmissions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.assignmentId} · v{s.versionNumber} · {s.learnerName} ({s.submissionState})
                          </option>
                        ))}
                      </select>

                      {activeReviewSub && activeReviewSpec ? (
                        <div className="space-y-2.5 rounded-md border border-border bg-background/50 p-3">
                          <div>
                            <div className="font-semibold text-foreground">
                              Learner Evidence (v{activeReviewSub.versionNumber})
                            </div>
                            <p className="mt-0.5 text-muted-foreground">{activeReviewSub.explanationText}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-emerald-400">
                              Attachment: {activeReviewSub.attachment?.fileName} ({activeReviewSub.attachment?.uploadState})
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            {activeReviewSpec.rubric.map((r) => (
                              <div key={r.id} className="flex items-center justify-between gap-2">
                                <span>
                                  {r.label} (0–{r.maxPoints})
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  max={r.maxPoints}
                                  value={reviewScores[r.id] ?? r.maxPoints}
                                  onChange={(e) =>
                                    setReviewScores((prev) => ({ ...prev, [r.id]: Number(e.target.value) }))
                                  }
                                  className="h-8 w-16 rounded border border-border bg-background px-2 text-right text-xs"
                                />
                              </div>
                            ))}
                          </div>

                          {/* Timestamped observations */}
                          <div className="space-y-1.5">
                            <div className="font-semibold text-foreground">Timestamped Assessor Observations</div>
                            <div className="flex gap-1.5">
                              <input
                                type="number"
                                min={0}
                                value={reviewObsTime}
                                onChange={(e) => setReviewObsTime(e.target.value)}
                                className="h-8 w-16 rounded border border-border bg-background px-2 text-xs"
                                placeholder="Sec"
                                aria-label="Observation timestamp seconds"
                              />
                              <input
                                type="text"
                                value={reviewObsText}
                                onChange={(e) => setReviewObsText(e.target.value)}
                                placeholder="e.g., Clear external squat cue and controlled descent"
                                className="h-8 flex-1 rounded border border-border bg-background px-2 text-xs"
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  if (!reviewObsText.trim()) return;
                                  setReviewObservations((prev) => [
                                    ...prev,
                                    { timestampSec: Number(reviewObsTime) || 0, note: reviewObsText.trim() },
                                  ]);
                                  setReviewObsText("");
                                }}
                                className="h-8 text-xs"
                              >
                                Add
                              </Button>
                            </div>
                            {reviewObservations.map((o, i) => (
                              <div key={`${o.note}-${i}`} className="text-[11px] text-muted-foreground">
                                [{o.timestampSec ?? 0}s] {o.note}
                              </div>
                            ))}
                          </div>

                          <textarea
                            rows={2}
                            value={reviewSummary}
                            onChange={(e) => setReviewSummary(e.target.value)}
                            placeholder="Authoritative assessor summary feedback…"
                            className="w-full rounded border border-border bg-background p-2 text-xs"
                          />
                          <input
                            type="text"
                            value={reviewClarification}
                            onChange={(e) => setReviewClarification(e.target.value)}
                            placeholder="Optional clarification request if requesting revision…"
                            className="h-9 w-full rounded border border-border bg-background px-2 text-xs"
                          />

                          {reviewError ? (
                            <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 p-2 text-red-200">
                              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                              <span>{reviewError}</span>
                            </div>
                          ) : null}

                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={pracBusy}
                              onClick={() => void publishAssessorReview("revision_requested")}
                              className="min-h-10 text-xs"
                            >
                              Publish: Revision Requested
                            </Button>
                            <Button
                              size="sm"
                              disabled={pracBusy}
                              onClick={() => void publishAssessorReview("requirements_met")}
                              className="min-h-10 text-xs"
                            >
                              Publish: Requirements Met
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </Panel>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
