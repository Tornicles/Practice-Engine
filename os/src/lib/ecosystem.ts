import { daysFromNow } from "./utils";

export type UserRole = "athlete" | "aspiring_trainer" | "coach" | "admin";

export type ConsentCategory = "workouts" | "routes" | "nutrition" | "clips";

export interface ClientConsentMap {
  workouts: boolean;
  routes: boolean;
  nutrition: boolean;
  clips: boolean;
}

export interface TrainerClientRecord {
  id: string;
  label: string; // Synthetic non-real client label clearly marked
  isSyntheticSample: boolean;
  goal: string;
  consents: ClientConsentMap;
  assignedPlanTitle?: string;
  nextSessionIso?: string;
  notes: string;
  recentWorkoutCount: number;
  recentRouteKm: number;
  dailyProteinAvgG: number;
  sharedClipsCount: number;
}

export interface AuditLogEntry {
  id: string;
  at: string;
  actorRole: UserRole;
  action: string;
  target: string;
  detail: string;
}

export interface AcademyQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AcademyCourse {
  id: string;
  title: string;
  module: string;
  durationMin: number;
  summary: string;
  keyTakeaways: string[];
  questions: AcademyQuestion[];
}

export interface CommunityChallenge {
  id: string;
  title: string;
  category: "steps" | "running" | "strength";
  targetLabel: string;
  targetValue: number;
  unit: string;
  joined: boolean;
  participantsCount: number;
  syntheticNote: string;
}

export interface ContentReport {
  id: string;
  at: string;
  targetId: string;
  reason: string;
  status: "queued" | "reviewed";
}

/** RBAC & consent gate: a coach can ONLY read client data categories explicitly granted by the client. */
export function canTrainerViewCategory(
  role: UserRole,
  consents: ClientConsentMap,
  category: ConsentCategory,
): boolean {
  if (role === "athlete") return false;
  // Neither coaches nor support/admins bypass explicit client data category consent
  return Boolean(consents[category]);
}

/** Redacts client summary fields whenever their consent category is revoked. */
export function filterClientDataByConsent(role: UserRole, client: TrainerClientRecord) {
  return {
    id: client.id,
    label: client.label,
    goal: client.goal,
    workouts: canTrainerViewCategory(role, client.consents, "workouts") ? client.recentWorkoutCount : null,
    routeKm: canTrainerViewCategory(role, client.consents, "routes") ? client.recentRouteKm : null,
    proteinAvgG: canTrainerViewCategory(role, client.consents, "nutrition") ? client.dailyProteinAvgG : null,
    clips: canTrainerViewCategory(role, client.consents, "clips") ? client.sharedClipsCount : null,
  };
}

export function gradeAcademyQuiz(
  course: AcademyCourse,
  answers: Record<string, number>,
): { correct: number; total: number; percent: number; passed: boolean } {
  const total = course.questions.length;
  let correct = 0;
  for (const q of course.questions) {
    if (answers[q.id] === q.correctIndex) correct += 1;
  }
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  return { correct, total, percent, passed: percent >= 70 };
}

export const ACADEMY_COURSES: readonly AcademyCourse[] = [
  {
    id: "course-anatomy",
    title: "Functional Anatomy & Biomechanics",
    module: "Module 1 · Foundations",
    durationMin: 15,
    summary: "Joint mechanics, prime movers vs stabilizers, and safe cueing for hinge, squat, push, and pull patterns.",
    keyTakeaways: [
      "Hinge patterns load the posterior chain (glutes & hamstrings) while keeping a neutral lumbar spine.",
      "Knee valgus under load is addressed via tempo control, stance width, and glute medius cueing.",
      "Always differentiate coaching form cues from medical diagnosis — refer pain to licensed clinicians.",
    ],
    questions: [
      {
        id: "q-anat-1",
        prompt: "Which muscle group acts as the primary hip extensor during a Romanian deadlift?",
        options: ["Biceps brachii", "Gluteus maximus & hamstrings", "Anterior deltoid", "Gastrocnemius"],
        correctIndex: 1,
        explanation: "Hip hinge mechanics primarily recruit the glutes and hamstrings.",
      },
      {
        id: "q-anat-2",
        prompt: "A client reports sharp radiating knee pain during squats. What is the trainer's proper scope of practice?",
        options: [
          "Diagnose a meniscus tear and prescribe rehab exercises",
          "Stop the painful movement, offer a pain-free regression or rest, and advise clinical evaluation",
          "Push through with heavier weight to warm up the joint",
          "Recommend anti-inflammatory medication dosage",
        ],
        correctIndex: 1,
        explanation: "Personal trainers do not diagnose injuries or prescribe medications; stop painful loading and refer out.",
      },
    ],
  },
  {
    id: "course-programming",
    title: "Progressive Overload & Deload Design",
    module: "Module 2 · Program Architecture",
    durationMin: 18,
    summary: "Structuring multi-week blocks, autoregulation via RPE/RIR, and preserving completed session history when editing plans.",
    keyTakeaways: [
      "Progress one variable at a time (reps, load, or set volume) while keeping form quality high.",
      "Schedule deload weeks every 4–6 weeks or when readiness and recovery markers dip.",
      "Never mutate completed historical logs when updating a future program template.",
    ],
    questions: [
      {
        id: "q-prog-1",
        prompt: "What does an RPE of 8 (2 RIR) signify on a working strength set?",
        options: [
          "Maximum failure with zero reps left",
          "Approximately 2 controlled reps left in reserve",
          "A light warm-up set with 8+ reps left",
          "80% heart rate max",
        ],
        correctIndex: 1,
        explanation: "RPE 8 corresponds to leaving roughly 2 quality repetitions in reserve.",
      },
      {
        id: "q-prog-2",
        prompt: "When modifying a training plan mid-block, what must happen to previously completed sessions?",
        options: [
          "Overwrite them with the new target weights",
          "Delete them to keep charts clean",
          "Preserve them immutably as actual recorded performance",
          "Average them with planned targets",
        ],
        correctIndex: 2,
        explanation: "Completed workout records must remain immutable historical truth.",
      },
    ],
  },
  {
    id: "course-ethics",
    title: "Client Consent, Privacy & Ethical Coaching",
    module: "Module 3 · Business & Ethics",
    durationMin: 12,
    summary: "Granular client data consent, route privacy zones, non-punitive language, and safe media handling.",
    keyTakeaways: [
      "Client GPS routes, health metrics, and form videos require explicit per-category consent and instant revocation.",
      "Strip start/end coordinates via privacy zones before sharing any route outside the athlete's private account.",
      "Never use punitive streak shaming or body-rating scores on progress photos.",
    ],
    questions: [
      {
        id: "q-eth-1",
        prompt: "If a client revokes consent for 'GPS Routes', what should the coach dashboard show?",
        options: [
          "Cached copies of old routes",
          "Immediate access removal with no route metrics exposed",
          "Only start and finish coordinates",
          "A public leaderboard fallback",
        ],
        correctIndex: 1,
        explanation: "Revoked consent categories must immediately block access across views and exports.",
      },
    ],
  },
];

export const DEFAULT_TRAINER_CLIENTS: TrainerClientRecord[] = [
  {
    id: "client-sample-1",
    label: "Sample Client A (Synthetic Demo)",
    isSyntheticSample: true,
    goal: "First 5K & 3×/week strength consistency",
    consents: { workouts: true, routes: true, nutrition: true, clips: false },
    assignedPlanTitle: "Forge Full-Body · 30 min",
    nextSessionIso: daysFromNow(2),
    notes: "Prefers low-impact warmups; progressing goblet squats cleanly.",
    recentWorkoutCount: 11,
    recentRouteKm: 18.4,
    dailyProteinAvgG: 132,
    sharedClipsCount: 2,
  },
  {
    id: "client-sample-2",
    label: "Sample Client B (Synthetic Demo)",
    isSyntheticSample: true,
    goal: "Upper body strength & desk mobility",
    consents: { workouts: true, routes: false, nutrition: false, clips: true },
    assignedPlanTitle: "Upper Body Push · 20 min",
    nextSessionIso: daysFromNow(4),
    notes: "Routes & nutrition intentionally private per client consent settings.",
    recentWorkoutCount: 8,
    recentRouteKm: 6.2,
    dailyProteinAvgG: 118,
    sharedClipsCount: 4,
  },
];

export const DEFAULT_CHALLENGES: CommunityChallenge[] = [
  {
    id: "ch-steps-50k",
    title: "Weekly 50K Steps Base",
    category: "steps",
    targetLabel: "50,000 steps this week",
    targetValue: 50000,
    unit: "steps",
    joined: true,
    participantsCount: 142,
    syntheticNote: "Opt-in community challenge (pseudonym only; routes & biometrics stay private)",
  },
  {
    id: "ch-run-15k",
    title: "Steady 15K Outdoor Month",
    category: "running",
    targetLabel: "15 km total logged",
    targetValue: 15,
    unit: "km",
    joined: false,
    participantsCount: 89,
    syntheticNote: "Opt-in community challenge (GPS start/end never shared)",
  },
  {
    id: "ch-strength-12",
    title: "12 Sessions Consistency Block",
    category: "strength",
    targetLabel: "12 completed workouts",
    targetValue: 12,
    unit: "sessions",
    joined: true,
    participantsCount: 204,
    syntheticNote: "Opt-in challenge with non-punitive pacing",
  },
];
