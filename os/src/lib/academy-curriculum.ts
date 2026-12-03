// FORM / StrideForge — Prompt 06 Professional Trainer Academy Curriculum,
// Pathways, Baseline Check, 8-Module × 3-Lesson Foundation Course (24 Lessons),
// Reviewed Sources, Version Migration Policy, and 6 Practical Assignments with Rubrics.

export type LearningPathwayId =
  | "beginner_explorer"
  | "aspiring_pt"
  | "foundations_refresher"
  | "exercise_instruction"
  | "client_communication"
  | "online_coaching"
  | "strength_specialty";

export interface LearningPathway {
  id: LearningPathwayId;
  title: string;
  audience: string;
  summary: string;
  courseIds: readonly string[];
  estimatedHours: number;
  status: "published" | "outline";
  recommendationKeywords: readonly string[];
}

export interface ContentSourceReference {
  id: string;
  title: string;
  publisher: string;
  url: string;
  reviewedDate: string;
  license: string;
}

export type QuestionKind =
  | "single"
  | "multi"
  | "matching"
  | "anatomy_id"
  | "exercise_select"
  | "scenario"
  | "short_written"
  | "program_design";

export interface VersionedQuestion {
  id: string;
  version: string;
  kind: QuestionKind;
  prompt: string;
  options?: readonly string[];
  correctIndices?: readonly number[];
  matchingPairs?: readonly { left: string; right: string }[];
  rubricKeywords?: readonly string[];
  rubricCriteria?: readonly string[];
  relatedAnatomyId?: string;
  relatedExerciseId?: string;
  explanation: string;
  points: number;
}

export interface AcademyLesson {
  id: string;
  courseId: string;
  moduleId: string;
  moduleNumber: number;
  lessonNumber: number;
  version: string;
  reviewStatus: "published" | "draft";
  title: string;
  estimatedMinutes: number;
  prerequisites: readonly string[];
  objectives: readonly string[];
  sections: readonly {
    heading: string;
    body: string;
  }[];
  practicalExample: {
    title: string;
    scenario: string;
    takeaway: string;
  };
  anatomyStructureIds: readonly string[];
  exerciseIds: readonly string[];
  applicationActivity: {
    prompt: string;
    reflectionPlaceholder: string;
    minChars: number;
  };
  scenarioDecision: {
    prompt: string;
    options: readonly { label: string; outcome: string; recommended: boolean }[];
  };
  knowledgeChecks: readonly VersionedQuestion[];
  transcript: string;
  downloadableReference: {
    title: string;
    filename: string;
    checklist: readonly string[];
  };
  completionRequirement: string;
  sourceIds: readonly string[];
}

export interface AcademyModule {
  id: string;
  number: number;
  title: string;
  summary: string;
  lessonIds: readonly string[];
}

export interface PublishedCourse {
  id: string;
  version: string;
  publishedAt: string;
  status: "published" | "outline";
  title: string;
  subtitle: string;
  estimatedHours: number;
  issuerName: string;
  credentialLabel: string;
  credentialLimitations: string;
  migrationPolicy: string;
  modules: readonly AcademyModule[];
  requiredPracticalIds: readonly string[];
  finalAssessmentId: string;
}

export interface RubricCriterion {
  id: string;
  label: string;
  observableStandard: string;
  maxPoints: number;
}

export interface PracticalAssignmentSpec {
  id: string;
  courseId: string;
  moduleId: string;
  version: string;
  rubricVersion: string;
  title: string;
  taskSummary: string;
  objectives: readonly string[];
  requiredEquipment: readonly string[];
  evidenceRequirements: string;
  acceptedMediaKinds: readonly ("video" | "audio" | "document" | "simulation_transcript")[];
  requiresMediaAttachment: boolean;
  recordingGuidance: readonly string[];
  relatedExerciseIds: readonly string[];
  relatedAnatomyIds: readonly string[];
  rubric: readonly RubricCriterion[];
  passPercent: number;
  completionRules: string;
  revisionPolicy: string;
}

export interface AssessmentDefinition {
  id: string;
  courseId: string;
  courseVersion: string;
  version: string;
  title: string;
  purpose: string;
  mode: "baseline" | "practice" | "graded";
  passPercent: number;
  maxAttempts: number | null;
  retakeRule: string;
  feedbackPolicy: string;
  appealProcess: string;
  scoringPolicy: string;
  questions: readonly VersionedQuestion[];
}

// ---------------------------------------------------------------------------
// 1. Reviewed Reference Sources (Section 4)
// ---------------------------------------------------------------------------

export const ACADEMY_SOURCES: readonly ContentSourceReference[] = [
  {
    id: "src-who-pa-2020",
    title: "WHO Guidelines on Physical Activity and Sedentary Behaviour",
    publisher: "World Health Organization",
    url: "https://www.who.int/publications/i/item/9789240015128",
    reviewedDate: "2026-11-15",
    license: "CC BY-NC-SA 3.0 IGO",
  },
  {
    id: "src-acsm-guidelines",
    title: "ACSM's Guidelines for Exercise Testing and Prescription (11th Ed., summary principles)",
    publisher: "American College of Sports Medicine",
    url: "https://www.acsm.org/education-resources/books/guidelines-exercise-testing-prescription",
    reviewedDate: "2026-11-15",
    license: "Educational summary reference (original teaching text)",
  },
  {
    id: "src-openstax-ap2e",
    title: "Anatomy and Physiology 2e — Muscular & Skeletal Systems",
    publisher: "OpenStax / Rice University",
    url: "https://openstax.org/details/books/anatomy-and-physiology-2e",
    reviewedDate: "2026-11-20",
    license: "CC BY 4.0",
  },
  {
    id: "src-parq-plus",
    title: "PAR-Q+ Physical Activity Readiness Questionnaire for Everyone",
    publisher: "PAR-Q+ Collaboration",
    url: "https://eparmedx.com/",
    reviewedDate: "2026-11-18",
    license: "Public screening reference",
  },
  {
    id: "src-nsca-essentials",
    title: "NSCA Resistance Training & Coaching Foundations (original summary notes)",
    publisher: "National Strength and Conditioning Association",
    url: "https://www.nsca.com/",
    reviewedDate: "2026-11-18",
    license: "Educational summary reference (original teaching text)",
  },
  {
    id: "src-usda-dga",
    title: "Dietary Guidelines for Americans 2020–2025 (General Nutrition Education Scope)",
    publisher: "USDA & HHS",
    url: "https://www.dietaryguidelines.gov/",
    reviewedDate: "2026-11-20",
    license: "Public Domain (US Government)",
  },
];

export const ACADEMY_SOURCE_BY_ID = new Map(ACADEMY_SOURCES.map((s) => [s.id, s]));

// ---------------------------------------------------------------------------
// 2. Seven Learning Pathways (Section 3)
// ---------------------------------------------------------------------------

export const LEARNING_PATHWAYS: readonly LearningPathway[] = [
  {
    id: "aspiring_pt",
    title: "Aspiring Personal Trainer — Complete Foundations",
    audience: "Aspiring personal trainer building core coaching competence",
    summary:
      "Full 8-module, 24-lesson foundation curriculum spanning scope of practice, functional anatomy, movement cueing, strength, cardio, program design, recovery/nutrition scope, and live session delivery.",
    courseIds: ["form-foundations-v1"],
    estimatedHours: 8.5,
    status: "published",
    recommendationKeywords: ["aspiring_trainer", "foundations", "beginner", "strength", "programming"],
  },
  {
    id: "beginner_explorer",
    title: "Exploring Fitness Coaching",
    audience: "Beginner curious about how professional trainers work",
    summary:
      "Start with coaching responsibilities, client listening, functional anatomy basics, and clear exercise setup before committing to practical assessments.",
    courseIds: ["form-foundations-v1"],
    estimatedHours: 3.0,
    status: "published",
    recommendationKeywords: ["athlete", "explore", "basics"],
  },
  {
    id: "foundations_refresher",
    title: "Practicing Trainer — Foundations Refresher",
    audience: "Active trainer refreshing biomechanics, load progression, and intake boundaries",
    summary:
      "Focused pathway through Modules 2, 4, 6, and 7 with versioned knowledge checks and updated privacy/scope checklists.",
    courseIds: ["form-foundations-v1"],
    estimatedHours: 4.0,
    status: "published",
    recommendationKeywords: ["coach", "refresh", "anatomy", "load"],
  },
  {
    id: "exercise_instruction",
    title: "Exercise Instruction & Movement Cueing Lab",
    audience: "Trainer improving live demonstrations, observable error coaching, and adaptations",
    summary:
      "Pairs Modules 2 & 3 with the Interactive Anatomy Explorer, exercise teaching cards, and recorded demonstration practicals.",
    courseIds: ["form-foundations-v1"],
    estimatedHours: 3.5,
    status: "published",
    recommendationKeywords: ["cueing", "movement", "demonstration", "anatomy"],
  },
  {
    id: "client_communication",
    title: "Client Communication, Intake & Boundaries",
    audience: "Trainer strengthening listening, adherence coaching, and safe clinical referral",
    summary:
      "Combines Modules 1, 7, and 8 with all four fictional AI simulated client conversations and intake debrief rubrics.",
    courseIds: ["form-foundations-v1"],
    estimatedHours: 3.5,
    status: "published",
    recommendationKeywords: ["communication", "intake", "habits", "referral"],
  },
  {
    id: "online_coaching",
    title: "Hybrid & Online Coaching Operations",
    audience: "Trainer delivering remote check-ins, program drafts, and live video sessions",
    summary:
      "Connects Modules 6 & 8 to client consent management, asynchronous check-in reviews, and live video session facilitation.",
    courseIds: ["form-foundations-v1"],
    estimatedHours: 3.0,
    status: "published",
    recommendationKeywords: ["online", "remote", "live", "check-ins"],
  },
  {
    id: "strength_specialty",
    title: "Specialty Track Outline: Endurance & Strength Periodization",
    audience: "Trainer planning future advanced specialty study (Outline only)",
    summary:
      "Draft outline for future specialty modules beyond the Foundation Path. Clearly marked as an outline; no completion record is issued for outline tracks.",
    courseIds: ["form-specialty-outline-v0"],
    estimatedHours: 4.0,
    status: "outline",
    recommendationKeywords: ["specialty", "outline", "advanced"],
  },
];

// ---------------------------------------------------------------------------
// 3. Complete 8-Module × 3-Lesson Foundation Curriculum (24 Lessons, Section 4)
// ---------------------------------------------------------------------------

interface LessonSeed {
  id: string;
  moduleId: string;
  moduleNumber: number;
  lessonNumber: number;
  title: string;
  minutes: number;
  prereq: string[];
  objectives: string[];
  teachA: { heading: string; body: string };
  teachB: { heading: string; body: string };
  example: { title: string; scenario: string; takeaway: string };
  anatomyIds: string[];
  exerciseIds: string[];
  activityPrompt: string;
  decisionPrompt: string;
  decisionOptions: { label: string; outcome: string; recommended: boolean }[];
  q1: { prompt: string; options: string[]; correct: number; explanation: string };
  q2: { prompt: string; options: string[]; correctIndices: number[]; explanation: string };
  checklist: string[];
  sources: string[];
}

const LESSON_SEEDS: readonly LessonSeed[] = [
  // MODULE 1 — The professional coaching role
  {
    id: "m1-l1",
    moduleId: "mod-1",
    moduleNumber: 1,
    lessonNumber: 1,
    title: "Responsibilities and Professional Boundaries",
    minutes: 18,
    prereq: [],
    objectives: [
      "Define the core responsibilities of a fitness trainer during exercise instruction and programming.",
      "Distinguish coaching scope from licensed medical, physical therapy, and clinical dietetics scopes.",
      "Document clear client boundaries before starting physical training.",
    ],
    teachA: {
      heading: "What a Professional Trainer Owns",
      body: "A fitness coach designs safe, progressive exercise plans, teaches sound movement mechanics, monitors observable exertion and adherence, and educates clients on general health-promoting habits. Every recommendation must stay grounded in observable client data, consent, and safety.",
    },
    teachB: {
      heading: "Non-Negotiable Scope Boundaries",
      body: "Trainers do not diagnose injuries or illnesses, prescribe rehabilitation protocols for acute pathology, recommend medication changes, or write medical nutrition therapy for clinical conditions. When red-flag symptoms appear—such as sharp joint pain, dizziness, chest discomfort, or unexplained swelling—pause loading immediately and refer the client to a qualified licensed clinician.",
    },
    example: {
      title: "Responding to Unexplained Shoulder Pain",
      scenario: "Mid-session, a client reports sharp pinching pain in the anterior shoulder during overhead pressing and asks if they tore their rotator cuff.",
      takeaway: "Stop overhead pressing immediately, avoid diagnosing tissue damage, switch to pain-free lower-body or core work if cleared, and advise evaluation by a physician or physical therapist.",
    },
    anatomyIds: ["anat-glenohumeral-joint", "anat-deltoid"],
    exerciseIds: ["pushup", "db-shoulder-press"],
    activityPrompt: "Write a 3-sentence boundary statement you would share during onboarding explaining what you coach and when you refer clients to a healthcare clinician.",
    decisionPrompt: "A client shows you bloodwork results and asks you to adjust their thyroid medication alongside their new workout plan. What is your best response?",
    decisionOptions: [
      { label: "Suggest a smaller dose on rest days and monitor energy", outcome: "Out of scope and unsafe. Medication adjustments require a prescribing clinician.", recommended: false },
      { label: "Clarify your coaching scope, decline medication advice, and encourage discussing labs with their physician", outcome: "Correct. Protects client safety and builds professional trust.", recommended: true },
      { label: "Ignore the message and push harder in training", outcome: "Dismissive and misses a critical health communication moment.", recommended: false },
    ],
    q1: {
      prompt: "Which action falls strictly OUTSIDE a personal trainer's professional scope of practice?",
      options: [
        "Regressing a bodyweight squat to a box squat for better control",
        "Diagnosing a client's knee pain as a meniscus tear and prescribing rehab",
        "Tracking weekly session adherence and RPE notes",
        "Teaching general hydration and whole-food meal balance concepts",
      ],
      correct: 1,
      explanation: "Diagnosing pathology and prescribing clinical rehab belong to licensed healthcare clinicians.",
    },
    q2: {
      prompt: "Select ALL actions that represent ethical coaching boundaries.",
      options: [
        "Obtaining informed consent before sharing or recording client clips",
        "Guaranteeing rapid fat-loss numbers regardless of client context",
        "Stopping an exercise that triggers sharp joint pain",
        "Distinguishing private trainer notes from released client feedback",
      ],
      correctIndices: [0, 2, 3],
      explanation: "Ethical coaching requires consent, pain-responsive adjustments, and clear note boundaries; guaranteed rapid outcomes are misleading.",
    },
    checklist: [
      "Explain trainer scope vs licensed medical/dietetics roles in writing.",
      "Pause painful movements immediately and log objective observations.",
      "Maintain explicit consent for media, GPS routes, and shared notes.",
    ],
    sources: ["src-acsm-guidelines", "src-parq-plus"],
  },
  {
    id: "m1-l2",
    moduleId: "mod-1",
    moduleNumber: 1,
    lessonNumber: 2,
    title: "Communication, Listening and Goal Clarification",
    minutes: 18,
    prereq: ["m1-l1"],
    objectives: [
      "Use open-ended questions and reflective summaries to uncover real client motivations.",
      "Convert vague wishes into specific, realistic, schedule-aligned training goals.",
      "Avoid judgmental or punitive language when clients miss workouts.",
    ],
    teachA: {
      heading: "Reflective Listening Over Lecturing",
      body: "New coaches often talk too fast and prescribe plans before understanding constraints. Asking open questions ('What does a realistic week look like for you right now?') and reflecting back key priorities reveals barriers like shift work, childcare, or gym intimidation before they derail adherence.",
    },
    teachB: {
      heading: "Clarifying Outcome vs Process Goals",
      body: "Outcome goals (like completing a first 5K or doing 10 strict push-ups) give direction, while process goals (two 30-minute strength sessions on Tuesday and Friday mornings) drive daily consistency. Align both to the client's actual calendar rather than an idealized schedule.",
    },
    example: {
      title: "Reframing 'I Want to Get Toned Fast'",
      scenario: "A busy parent says they want to 'get toned fast' but only has 35 minutes three mornings a week at home with two dumbbells.",
      takeaway: "Reflect their schedule honestly, set a 6-week process goal of three 30-minute full-body dumbbell sessions per week, and define measurable strength and energy milestones.",
    },
    anatomyIds: ["anat-core-rectus", "anat-glute-max"],
    exerciseIds: ["squat", "pushup"],
    activityPrompt: "Draft two open-ended intake questions and one reflective summary sentence for a client who says 'I always quit after two weeks.'",
    decisionPrompt: "A client arrives embarrassed after missing four workouts due to a stressful work deadline. How should you open the conversation?",
    decisionOptions: [
      { label: "Remind them that consistency has no excuses and add makeup sets", outcome: "Punitive stacking increases dropout risk and erodes trust.", recommended: false },
      { label: "Normalize busy weeks, ask what felt manageable, and adjust this week's minimum viable plan together", outcome: "Correct. Collaborative problem-solving sustains long-term adherence.", recommended: true },
      { label: "Skip asking about their week and immediately run a max-effort test", outcome: "Ignores stress/recovery state and misses the root barrier.", recommended: false },
    ],
    q1: {
      prompt: "Which statement is the strongest example of a collaborative process goal?",
      options: [
        "Try to work out more whenever I feel motivated",
        "Complete two 30-minute full-body home sessions on Tuesdays and Thursdays at 7:00 AM for 4 weeks",
        "Lose 20 pounds before next weekend",
        "Never miss a single workout all year",
      ],
      correct: 1,
      explanation: "Process goals specify clear, realistic behaviors tied to time, duration, and frequency.",
    },
    q2: {
      prompt: "Select ALL communication habits that improve client retention.",
      options: [
        "Summarizing client goals in your own words and asking if you understood accurately",
        "Using non-punitive language after missed sessions",
        "Interrupting early to sell an intense 6-day split",
        "Checking which constraints are confirmed facts vs assumptions",
      ],
      correctIndices: [0, 1, 3],
      explanation: "Reflective summaries, empathetic adherence coaching, and verifying facts outperform rigid prescriptions.",
    },
    checklist: [
      "Ask open-ended questions about schedule, energy, and equipment first.",
      "Translate outcome wishes into realistic weekly process commitments.",
      "Never stack missed workouts as punishment.",
    ],
    sources: ["src-who-pa-2020", "src-acsm-guidelines"],
  },
  {
    id: "m1-l3",
    moduleId: "mod-1",
    moduleNumber: 1,
    lessonNumber: 3,
    title: "Client Intake, Informed Participation and Appropriate Referral",
    minutes: 20,
    prereq: ["m1-l2"],
    objectives: [
      "Run a structured pre-participation screening using recognized readiness concepts (PAR-Q+ principles).",
      "Separate confirmed intake facts from unknowns that still need clarification.",
      "Execute a clear, respectful clinical referral workflow when screening flags appear.",
    ],
    teachA: {
      heading: "Structured Pre-Participation Screening",
      body: "Before loading a new client, collect readiness screening responses (cardiovascular symptoms, dizziness, bone/joint limits, recent surgery, medications affecting heart rate), training history, weekly availability, and equipment access. Record the source and date of every intake response.",
    },
    teachB: {
      heading: "Informed Participation & Referral Documentation",
      body: "Clients should know what a session involves, how exertion is scaled, and that they can stop or modify any drill at any time. If readiness screening identifies uncontrolled hypertension, chest pain, syncope, or acute injury, pause vigorous exercise progression and document a referral for medical clearance before proceeding.",
    },
    example: {
      title: "Handling a Positive PAR-Q+ Flag",
      scenario: "During intake, a 52-year-old beginner mentions occasional lightheadedness when standing quickly and blood-pressure medication started two weeks ago.",
      takeaway: "Pause high-intensity or heavy loading, document the reported symptom objectively without diagnosing, and request physician clearance before structured progression.",
    },
    anatomyIds: ["anat-lumbar-spine", "anat-knee-joint"],
    exerciseIds: ["squat", "plank"],
    activityPrompt: "List the 5 core intake domains you must verify before writing Week 1 of a client's training plan and note one follow-up question for each.",
    decisionPrompt: "An intake form leaves the 'previous injuries' field blank, and the client asks for a heavy barbell deadlift program today. What should you do?",
    decisionOptions: [
      { label: "Assume blank means zero injuries and start heavy deadlifts", outcome: "Unsafe assumption; missing data is an unknown, not a clearance.", recommended: false },
      { label: "Clarify injury and readiness history directly before starting, and begin with conservative baseline movement screening", outcome: "Correct. Always resolve unknowns before loading.", recommended: true },
      { label: "Refuse to work with the client permanently", outcome: "Unnecessary—simply complete the intake conversation first.", recommended: false },
    ],
    q1: {
      prompt: "When a client's intake form omits health-history details, how should a trainer classify that information?",
      options: [
        "Confirmed healthy clearance",
        "An unresolved unknown that must be clarified before vigorous loading",
        "A reason to skip warm-ups",
        "Confidential information the trainer must guess",
      ],
      correct: 1,
      explanation: "Missing fields are unknowns—never treat an omission as confirmed safety clearance.",
    },
    q2: {
      prompt: "Select ALL indicators that warrant pausing vigorous loading and recommending clinical evaluation.",
      options: [
        "Unexplained chest discomfort or shortness of breath at rest",
        "Mild muscle fatigue 24 hours after a new bodyweight workout",
        "Dizziness or loss of balance during light exertion",
        "Acute joint swelling after a recent twist",
      ],
      correctIndices: [0, 2, 3],
      explanation: "Cardiopulmonary warning signs, dizziness, and acute joint swelling warrant clinical clearance; mild delayed muscle soreness is normal.",
    },
    checklist: [
      "Complete readiness screening before first loaded session.",
      "Log confirmed facts separately from unknowns needing follow-up.",
      "Document referrals objectively without diagnosing.",
    ],
    sources: ["src-parq-plus", "src-acsm-guidelines"],
  },

  // MODULE 2 — Functional anatomy
  {
    id: "m2-l1",
    moduleId: "mod-2",
    moduleNumber: 2,
    lessonNumber: 1,
    title: "Major Anatomical Regions and Structures Relevant to Exercise",
    minutes: 20,
    prereq: ["m1-l3"],
    objectives: [
      "Locate the upper body, trunk, and lower body regions in standard anatomical position.",
      "Identify key skeletal landmarks (scapula, pelvis, sternum, femur, tibia) used in coaching cues.",
      "Distinguish educational anatomy diagrams from decorative coach portraits.",
    ],
    teachA: {
      heading: "Regional Organization for Coaches",
      body: "Organizing anatomy into Upper Body (shoulder girdle, arm, forearm), Trunk (cervical/thoracic/lumbar spine, ribcage, pelvis, abdominal wall), and Lower Body (hip, thigh, knee, lower leg, ankle/foot) lets trainers scan alignment rapidly from ground to crown.",
    },
    teachB: {
      heading: "Coaching With Skeletal Landmarks",
      body: "Observable bony landmarks—such as the acromion of the shoulder, iliac crest of the pelvis, patella of the knee, and lateral malleolus of the ankle—give objective visual references for posture and symmetry without inventing clinical measurements.",
    },
    example: {
      title: "Using Pelvis & Ribcage Alignment in a Plank",
      scenario: "A client's lower back sags during a forearm plank because their pelvis tips anteriorly while their ribs flare down.",
      takeaway: "Cue gently stacking the ribcage toward the pelvis ('lightly brace and tuck the belt buckle toward your ribs') rather than simply shouting 'keep your back straight.'",
    },
    anatomyIds: ["anat-scapula", "anat-pelvis", "anat-lumbar-spine", "anat-knee-joint"],
    exerciseIds: ["plank", "squat"],
    activityPrompt: "Open the Interactive Anatomy Explorer, inspect the Pelvis and Scapula landmarks, and write one clear visual coaching cue for each.",
    decisionPrompt: "A learner asks whether a stylized avatar image counts as an anatomical reference for teaching muscle insertions. How should you answer?",
    decisionOptions: [
      { label: "Yes, any athletic character graphic is anatomically authoritative", outcome: "Incorrect. Stylized or decorative coach art is not anatomical evidence.", recommended: false },
      { label: "No—use reviewed educational anatomy models and source references for structure learning, keeping coach art for workout motivation", outcome: "Correct. Clearly separates coaching visuals from educational anatomy.", recommended: true },
      { label: "Skip anatomy completely because clients never need it", outcome: "Anatomy directly informs safe setup, cueing, and regressions.", recommended: false },
    ],
    q1: {
      prompt: "Which anatomical landmark is most directly observed when assessing scapular retraction and depression during rows?",
      options: ["Patella", "Scapula (shoulder blade)", "Calcaneus", "Tibia"],
      correct: 1,
      explanation: "The scapula glides across the posterior ribcage during pulling and pressing patterns.",
    },
    q2: {
      prompt: "Select ALL structures belonging to the trunk / axial-core region.",
      options: [
        "Rectus abdominis & obliques",
        "Lumbar spine & erector spinae",
        "Gastrocnemius",
        "Pelvis & ribcage stack",
      ],
      correctIndices: [0, 1, 3],
      explanation: "The abdominal wall, spine/erectors, and ribcage-pelvis stack form the trunk; gastrocnemius is in the lower leg.",
    },
    checklist: [
      "Scan posture systematically: feet → knees → pelvis → ribs → shoulders.",
      "Reference observable bony landmarks for clear external cues.",
      "Use reviewed educational anatomy assets rather than decorative art.",
    ],
    sources: ["src-openstax-ap2e", "src-nsca-essentials"],
  },
  {
    id: "m2-l2",
    moduleId: "mod-2",
    moduleNumber: 2,
    lessonNumber: 2,
    title: "Muscles, Joints and Movement Relationships",
    minutes: 22,
    prereq: ["m2-l1"],
    objectives: [
      "Explain agonist, antagonist, and stabilizer roles across major synovial joints.",
      "Connect hinge/ball-and-socket joint actions (flexion, extension, abduction, rotation) to gym movements.",
      "Identify why joint stability at the trunk enables force transfer in the limbs.",
    ],
    teachA: {
      heading: "Joint Actions & Muscle Roles",
      body: "Muscles produce tension across joints by pulling on bone attachments. In an elbow curl, the biceps brachii and brachialis act as agonists (elbow flexion), the triceps brachii acts as antagonist, and the rotator cuff and trunk brace as stabilizers.",
    },
    teachB: {
      heading: "Multi-Joint vs Single-Joint Mechanics",
      body: "Compound exercises like squats coordinate simultaneous ankle dorsiflexion, knee flexion/extension, and hip flexion/extension while the trunk resists spinal flexion. Single-joint movements like standing dumbbell curls isolate one primary joint action, making them useful for targeted strength and teaching control.",
    },
    example: {
      title: "Elbow Hinge vs Shoulder Swing in a Dumbbell Curl",
      scenario: "A client swings their elbows far forward and leans back to lift heavy dumbbells during a standing curl.",
      takeaway: "Because the shoulder (glenohumeral joint) and lumbar spine are taking over momentum, reduce load slightly and cue keeping the upper arms quiet near the ribs so the elbow flexors do the work.",
    },
    anatomyIds: ["anat-biceps", "anat-triceps", "anat-elbow-joint", "anat-hip-joint", "anat-quadriceps"],
    exerciseIds: ["db-curl", "squat", "pushup"],
    activityPrompt: "Pick one compound lift (squat or push-up) and list its primary moving joints, prime movers (agonists), and primary trunk stabilizers.",
    decisionPrompt: "During a bodyweight squat, which pair of muscle groups acts as the primary knee and hip extensors on the way up?",
    decisionOptions: [
      { label: "Biceps brachii and anterior deltoid", outcome: "Upper-body muscles do not extend the knee and hip.", recommended: false },
      { label: "Quadriceps (knee extension) and gluteus maximus (hip extension)", outcome: "Correct. Quads extend the knee while glutes and adductors drive hip extension.", recommended: true },
      { label: "Tibialis anterior and wrist flexors", outcome: "Incorrect prime movers for standing from a squat.", recommended: false },
    ],
    q1: {
      prompt: "During the concentric (lifting) phase of a standing dumbbell curl, what is the primary action at the elbow joint?",
      options: ["Elbow extension", "Elbow flexion", "Shoulder abduction", "Hip extension"],
      correct: 1,
      explanation: "The biceps brachii, brachialis, and brachioradialis flex the elbow to raise the dumbbell.",
    },
    q2: {
      prompt: "Select ALL joint actions that occur simultaneously when standing up from the bottom of a bodyweight squat.",
      options: [
        "Hip extension",
        "Knee extension",
        "Ankle plantarflexion (returning toward neutral)",
        "Cervical hyperextension",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Rising from a squat extends the hips and knees while the ankle returns from dorsiflexion toward neutral.",
    },
    checklist: [
      "Identify prime mover, antagonist, and stabilizer before cueing.",
      "Watch adjacent joints for momentum compensation (e.g., lumbar sway during curls).",
      "Match single-joint vs multi-joint drills to the client's control level.",
    ],
    sources: ["src-openstax-ap2e", "src-nsca-essentials"],
  },
  {
    id: "m2-l3",
    moduleId: "mod-2",
    moduleNumber: 2,
    lessonNumber: 3,
    title: "Connecting Anatomy to the Exercise Library",
    minutes: 18,
    prereq: ["m2-l2"],
    objectives: [
      "Map fundamental movement patterns (squat, hinge, push, pull, brace/carry) to target musculature.",
      "Choose anatomically equivalent substitutions when equipment or joint comfort is limited.",
      "Keep exercise variations accurately labeled across bodyweight, dumbbell, and modified forms.",
    ],
    teachA: {
      heading: "Pattern-First Exercise Selection",
      body: "Instead of memorizing random exercises, organize the 122-exercise catalog into six movement families: Squat (quad/glute dominant), Hinge (glute/hamstring posterior chain), Horizontal/Vertical Push (pectorals, deltoids, triceps), Horizontal/Vertical Pull (lats, rhomboids, biceps), Core Anti-Movement (plank/dead bug), and Locomotion/Carry.",
    },
    teachB: {
      heading: "Anatomical Substitutions Without Losing Intent",
      body: "When a client lacks a barbell or feels wrist discomfort in floor push-ups, substitute an exercise with the same anatomical demand and joint-friendly leverage—such as incline push-ups on a sturdy bench or goblet squats instead of back squats—while preserving accurate variation labels.",
    },
    example: {
      title: "Wrist-Friendly Horizontal Push Substitution",
      scenario: "A desk worker experiences wrist extension discomfort during standard floor push-ups.",
      takeaway: "Elevate the hands on a stable bench or hold neutral-grip hex dumbbells to reduce wrist extension angle while keeping pectorals, anterior deltoids, and triceps loaded.",
    },
    anatomyIds: ["anat-pectorals", "anat-lats", "anat-hamstrings", "anat-glute-max"],
    exerciseIds: ["pushup", "db-row", "rdl", "squat"],
    activityPrompt: "Choose two exercises from the library—one push and one hinge—and write one bodyweight regression and one dumbbell progression while noting the shared target muscles.",
    decisionPrompt: "A client has no barbell at home, and today's template calls for a posterior-chain hip hinge. Which substitution preserves the intended anatomical stimulus?",
    decisionOptions: [
      { label: "Dumbbell Romanian Deadlift or Glute Bridge", outcome: "Correct. Both load hip extension via glutes and hamstrings.", recommended: true },
      { label: "Standing Dumbbell Bicep Curl", outcome: "Changes the pattern to elbow flexion rather than hip hinge.", recommended: false },
      { label: "Wrist Flexion Stretch", outcome: "Does not provide a posterior-chain strength stimulus.", recommended: false },
    ],
    q1: {
      prompt: "Which movement pattern primarily targets the latissimus dorsi, rhomboids, and mid-trapezius?",
      options: ["Horizontal/vertical pull (e.g., rows, pulldowns)", "Ankle dorsiflexion", "Knee extension", "Horizontal push"],
      correct: 0,
      explanation: "Pulling patterns recruit the lats, rhomboids, middle trapezius, rear deltoids, and elbow flexors.",
    },
    q2: {
      prompt: "Select ALL reasons why bodyweight, loaded, and modified variations must stay distinctly labeled.",
      options: [
        "Equipment and leverage demands differ substantially",
        "Accurate progression tracking requires knowing the exact variation logged",
        "Clients need honest demonstrations matching what they are actually asked to do",
        "So all variations can share one generic number",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Distinct labels keep coaching cues, demonstrations, and progressive-overload records accurate.",
    },
    checklist: [
      "Group exercises by anatomical pattern (squat, hinge, push, pull, brace).",
      "Substitute by matching joint demand and comfort—never swap unrelated patterns.",
      "Preserve exact variation labels when logging sets.",
    ],
    sources: ["src-openstax-ap2e", "src-nsca-essentials"],
  },

  // MODULE 3 — Movement and exercise instruction
  {
    id: "m3-l1",
    moduleId: "mod-3",
    moduleNumber: 3,
    lessonNumber: 1,
    title: "Exercise Setup and Clear Demonstration",
    minutes: 18,
    prereq: ["m2-l3"],
    objectives: [
      "Structure a concise 3-part exercise introduction: Name & Purpose, Key Setup, Clean Demonstration.",
      "Position yourself or your camera so the learner can clearly observe the critical joints.",
      "Separate pre-recorded coach reference media from the learner's own live demonstration.",
    ],
    teachA: {
      heading: "The 20-Second Setup & Demo Formula",
      body: "Clients absorb at most 1–2 cues before trying a move. State the exercise name and what it trains, show 2–3 controlled reps from the most informative angle (e.g., front or 45-degree view for squat tracking, side profile for plank alignment), highlight 2 setup anchors, and let the client practise.",
    },
    teachB: {
      heading: "Camera & Sightline Awareness",
      body: "Whether coaching in person or recording a practical assessment, keep the entire body—head to shoes—inside the frame with uncluttered contrast. For sagittal movements (plank, hinge, curl), a side or three-quarter view exposes spinal and elbow mechanics clearly.",
    },
    example: {
      title: "Teaching a Bodyweight Squat in 20 Seconds",
      scenario: "You are introducing a bodyweight squat to a beginner in their first session.",
      takeaway: "Say: 'This is a bodyweight squat for legs and glutes. Set feet shoulder-width, whole foot grounded, sit hips back and down under control, then stand tall.' Demonstrate 2 smooth reps, then watch them try.",
    },
    anatomyIds: ["anat-quadriceps", "anat-glute-max", "anat-ankle-joint"],
    exerciseIds: ["squat", "plank", "db-curl"],
    activityPrompt: "Write a 3-sentence script (under 60 words) to introduce a Forearm Plank including setup anchors and one breathing reminder.",
    decisionPrompt: "You are demonstrating a forearm plank for a client over video. Which camera angle gives the clearest view of hip and lower-back alignment?",
    decisionOptions: [
      { label: "Close-up focused only on the face", outcome: "Hides torso, hips, and lower limbs completely.", recommended: false },
      { label: "Side profile showing head, shoulders, hips, knees, and ankles in one frame", outcome: "Correct. Side view reveals hip sag, piking, and shoulder stack immediately.", recommended: true },
      { label: "Top-down ceiling angle only", outcome: "Makes spinal flexion/extension and hip height difficult to see.", recommended: false },
    ],
    q1: {
      prompt: "How many primary coaching cues should you deliver before a beginner tries their first practice set?",
      options: ["1 to 2 clear, high-priority cues", "8 to 10 technical anatomical terms", "Zero cues—only correct after 3 sets", "A 10-minute physiology lecture"],
      correct: 0,
      explanation: "Focused cueing (1–2 anchors) avoids cognitive overload and speeds motor learning.",
    },
    q2: {
      prompt: "Select ALL elements of a high-quality live or recorded exercise demonstration.",
      options: [
        "Full body visible from head to feet",
        "Controlled tempo matching the prescribed variation",
        "Substituting a different exercise clip while calling it the target move",
        "Clear verbal link between setup and intended movement",
      ],
      correctIndices: [0, 1, 3],
      explanation: "Full-body framing, truthful variation match, and controlled tempo build clarity and safety.",
    },
    checklist: [
      "Keep initial setup explanation under 20 seconds.",
      "Show full body from the angle that exposes key joints.",
      "Verify client comfort before adding reps or load.",
    ],
    sources: ["src-nsca-essentials", "src-acsm-guidelines"],
  },
  {
    id: "m3-l2",
    moduleId: "mod-3",
    moduleNumber: 3,
    lessonNumber: 2,
    title: "Observable Movement Patterns and Prioritizing Feedback",
    minutes: 20,
    prereq: ["m3-l1"],
    objectives: [
      "Observe movement systematically across foot stability, joint tracking, trunk control, and tempo.",
      "Prioritize safety-relevant observations before minor aesthetic tweaks.",
      "Describe what you actually observe without fabricating joint angles or diagnoses.",
    ],
    teachA: {
      heading: "Ground-Up Observation Framework",
      body: "Watch 3–4 repetitions before speaking. Scan: (1) Base of support (heels lifting, grip symmetry), (2) Primary joint tracking (knees collapsing inward, elbows drifting forward), (3) Trunk stability (lumbar hyperextension or collapse), and (4) Tempo & breathing (rushing the lowering phase or holding breath under light load).",
    },
    teachB: {
      heading: "Triage: Fix the Big Rock First",
      body: "Never give four corrections simultaneously. Fix the single highest-impact pattern first—usually balance, trunk brace, or tempo—because solving the root issue often resolves secondary compensations automatically.",
    },
    example: {
      title: "Heels Lifting in a Squat",
      scenario: "A client's heels lift off the floor halfway down every squat, shifting weight onto their toes.",
      takeaway: "Instead of yelling 'chest up, knees out, sit deeper,' address the root: cue 'tripod foot—keep heels heavy' and test a slight heel elevation or box target to restore balanced depth.",
    },
    anatomyIds: ["anat-ankle-joint", "anat-knee-joint", "anat-hip-joint"],
    exerciseIds: ["squat", "reverse-lunge", "plank"],
    activityPrompt: "Describe two common observable errors in a Bodyweight Squat and identify which one you would coach first and why.",
    decisionPrompt: "While observing a client's standing dumbbell curl, you notice they swing their lower back backward on every rep AND shrug slightly at the top. What should you address first?",
    decisionOptions: [
      { label: "Stop the momentum swing by lowering the load slightly and bracing the trunk", outcome: "Correct. Controlling trunk momentum fixes the root load/stability issue first.", recommended: true },
      { label: "Add heavier dumbbells so they feel the biceps more", outcome: "Worsens lumbar compensation and reduces target tension.", recommended: false },
      { label: "List five technical corrections mid-rep", outcome: "Overwhelms the client and disrupts focus.", recommended: false },
    ],
    q1: {
      prompt: "Why should a coach watch 2–3 repetitions before giving a verbal correction (unless there is immediate safety risk)?",
      options: [
        "To distinguish a one-off balance hiccup from a consistent pattern and prioritize the highest-impact cue",
        "To let the client fatigue completely first",
        "Because verbal cues are never allowed during sets",
        "To check if the client notices on their own every time",
      ],
      correct: 0,
      explanation: "Observing 2–3 reps reveals whether a deviation is consistent and prevents over-coaching.",
    },
    q2: {
      prompt: "Select ALL honest observation practices for coaches.",
      options: [
        "Describe visible mechanics ('heels rose near the bottom') rather than inventing unmeasured degree numbers",
        "Address one primary cue at a time and re-observe",
        "Claim exact joint angles without a calibrated measurement tool",
        "Check whether pain or restriction is causing the compensation",
      ],
      correctIndices: [0, 1, 3],
      explanation: "Observable, non-fabricated descriptions paired with one-cue testing produce reliable movement coaching.",
    },
    checklist: [
      "Watch 2–3 reps unless immediate safety requires stopping.",
      "Coach the single highest-impact pattern first.",
      "State observable behaviors—never invent unmeasured angles.",
    ],
    sources: ["src-nsca-essentials", "src-acsm-guidelines"],
  },
  {
    id: "m3-l3",
    moduleId: "mod-3",
    moduleNumber: 3,
    lessonNumber: 3,
    title: "Coaching Cues, Alternatives and Appropriate Adaptations",
    minutes: 18,
    prereq: ["m3-l2"],
    objectives: [
      "Craft external, action-oriented cues that clients immediately feel and execute.",
      "Scale any core exercise smoothly via regressions (leverage, range, support) and progressions.",
      "Frame adaptations positively as smart training rather than failure.",
    ],
    teachA: {
      heading: "External vs Internal Cues",
      body: "External cues direct attention to the environment or movement result ('push the floor away,' 'sit toward the chair behind you,' 'keep elbows pinned to your ribs') and consistently improve motor control faster than dense anatomical instructions.",
    },
    teachB: {
      heading: "Four Clean Levers for Scaling",
      body: "Adapt exercises cleanly by adjusting: (1) Leverage/incline (incline push-up vs floor), (2) Base of support (split-stance hold vs reverse lunge), (3) Range of motion (box squat to comfortable depth), and (4) Tempo/pause (slow 3-second lowering builds control without needing heavier weights).",
    },
    example: {
      title: "Scaling a Forearm Plank Without Shaming",
      scenario: "A beginner loses trunk alignment after 12 seconds in a floor forearm plank.",
      takeaway: "Elevate forearms onto a sturdy bench or drop gently to bent knees while maintaining a crisp ribs-over-pelvis brace for 20 controlled seconds, framing it as 'the right leverage to train your core cleanly today.'",
    },
    anatomyIds: ["anat-core-rectus", "anat-pectorals", "anat-glute-medius"],
    exerciseIds: ["plank", "pushup", "reverse-lunge"],
    activityPrompt: "Convert two internal cues ('contract your gluteus maximus' and 'depress your scapulae') into short, friendly external coaching cues.",
    decisionPrompt: "A beginner cannot lower smoothly in a floor push-up without hips sagging first. Which adaptation preserves the full-body push-up pattern best?",
    decisionOptions: [
      { label: "Hands-elevated incline push-up on a stable bench or box", outcome: "Correct. Maintains full plank alignment while reducing upper-body load.", recommended: true },
      { label: "Have them bounce quickly off the floor to finish 15 reps", outcome: "Reinforces poor trunk control and joint stress.", recommended: false },
      { label: "Remove all pushing exercises forever", outcome: "Unnecessary—scaling leverage lets them build strength safely.", recommended: false },
    ],
    q1: {
      prompt: "Which cue is an example of an external coaching cue?",
      options: [
        "Activate your vastus lateralis fibers",
        "Push the floor away evenly through your whole foot",
        "Increase motor unit recruitment in the posterior chain",
        "Flex your glenohumeral joint 30 degrees",
      ],
      correct: 1,
      explanation: "External cues focus on the movement effect on the environment ('push the floor away').",
    },
    q2: {
      prompt: "Select ALL valid non-load ways to progress an exercise when dumbbells are limited.",
      options: [
        "Slowing the eccentric (lowering) tempo to 3 seconds",
        "Adding a controlled 1-second pause at the hardest position",
        "Decreasing incline height on push-ups gradually",
        "Sacrificing range of motion to rush reps",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Tempo, controlled pauses, and leverage progressions increase challenge without sacrificing form.",
    },
    checklist: [
      "Prefer short external cues over jargon.",
      "Always prepare 1 regression and 1 progression before every session.",
      "Celebrate clean control over rushed reps.",
    ],
    sources: ["src-nsca-essentials", "src-acsm-guidelines"],
  },

  // MODULE 4 — Strength training foundations
  {
    id: "m4-l1",
    moduleId: "mod-4",
    moduleNumber: 4,
    lessonNumber: 1,
    title: "Training Variables and Their Practical Use",
    minutes: 20,
    prereq: ["m3-l3"],
    objectives: [
      "Define volume (sets × reps × load), intensity (% effort / RPE / RIR), frequency, and rest intervals.",
      "Select practical rep ranges and rest times aligned with strength, hypertrophy, and muscular endurance.",
      "Use RPE/RIR scales safely with beginners and intermediate lifters.",
    ],
    teachA: {
      heading: "Balancing Volume, Intensity, and Rest",
      body: "Strength adaptations respond well to heavier relative loads (e.g., 3–6 reps, 2–3 min rest), hypertrophy spans a broad moderate range (6–15+ reps close to challenging effort, 60–120s rest), and local endurance/technique practice thrives at moderate-to-higher reps with crisp form. Total weekly hard sets per muscle group matter more than cramming excessive fatigue into one day.",
    },
    teachB: {
      heading: "Autoregulation With RIR & RPE",
      body: "Reps in Reserve (RIR) translates effort into plain language: leaving 2–3 clean reps in the tank (RPE 7–8) builds consistent strength and hypertrophy while keeping technique sharp and recovery manageable across busy workweeks.",
    },
    example: {
      title: "Setting Week-1 Effort for a Returning Lifter",
      scenario: "A client returning after 6 months away wants to 'go to failure on every set.'",
      takeaway: "Start Week 1 at RPE 7 (3 RIR) for 2–3 working sets per pattern so technique stabilizes and excessive soreness does not sabotage Week 2.",
    },
    anatomyIds: ["anat-quadriceps", "anat-pectorals", "anat-lats"],
    exerciseIds: ["squat", "pushup", "db-row"],
    activityPrompt: "Explain in 2–3 sentences how you would teach a beginner what 'RPE 7–8 (2–3 reps in reserve)' should feel like on a set of 10 goblet squats.",
    decisionPrompt: "A beginner is resting only 15 seconds between heavy compound squat sets and their form breaks down sharply on Set 2. What variable should you adjust first?",
    decisionOptions: [
      { label: "Extend rest intervals to 60–90+ seconds so quality recovers between sets", outcome: "Correct. Adequate rest restores technique and strength output.", recommended: true },
      { label: "Double the weight so sets finish faster", outcome: "Increases injury risk under accumulated fatigue.", recommended: false },
      { label: "Remove rest completely", outcome: "Further degrades compound movement quality.", recommended: false },
    ],
    q1: {
      prompt: "What does '2 RIR' (approximately RPE 8) mean on a strength set?",
      options: [
        "Ending the set when you could still perform about 2 more controlled repetitions with good form",
        "Resting 2 minutes after every 2 reps",
        "Training twice per week only",
        "Lifting 2% of your body weight",
      ],
      correct: 0,
      explanation: "2 RIR means finishing with ~2 quality reps left in reserve.",
    },
    q2: {
      prompt: "Select ALL practical reasons to start beginners at 2–3 working sets at RPE 6–7 in Week 1.",
      options: [
        "Limits severe soreness that harms Week 2 adherence",
        "Allows room for steady progressive overload over weeks 2–6",
        "Keeps movement learning crisp",
        "Guarantees immediate peak strength in 48 hours",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Moderate entry volume builds adherence, skill, and progression runway.",
    },
    checklist: [
      "Match rest times to movement complexity (longer for heavy compounds).",
      "Teach RPE/RIR in plain conversational terms.",
      "Monitor weekly hard sets rather than chasing soreness.",
    ],
    sources: ["src-nsca-essentials", "src-who-pa-2020"],
  },
  {
    id: "m4-l2",
    moduleId: "mod-4",
    moduleNumber: 4,
    lessonNumber: 2,
    title: "Exercise Selection and Session Structure",
    minutes: 18,
    prereq: ["m4-l1"],
    objectives: [
      "Order exercises logically from warm-up to high-skill compounds to accessories and cool-down.",
      "Design balanced 30- and 45-minute full-body sessions around available equipment.",
      "Use non-competing supersets responsibly to save time without compromising safety.",
    ],
    teachA: {
      heading: "The Four-Block Session Blueprint",
      body: "Effective sessions flow through: (1) 5-minute targeted ramp-up/warm-up, (2) Primary compound movements when nervous system and form are freshest, (3) Secondary/accessory movements (such as curls, rows, core stability), and (4) Brief down-regulation and session notes.",
    },
    teachB: {
      heading: "Smart Time-Saving Pairing",
      body: "For time-constrained clients (30 minutes), pairing an upper-body push with a lower-body hinge or an upper pull (antagonist/non-competing superset) preserves quality while cutting idle wait time nearly in half.",
    },
    example: {
      title: "30-Minute Dumbbell Full-Body Session",
      scenario: "A client has 30 minutes at home with adjustable dumbbells.",
      takeaway: "Warm-up (4 min) → Superset A: Goblet Squat + Dumbbell Row (3×10) → Superset B: Incline Push-Up + Romanian Deadlift (3×10) → Finisher: Forearm Plank (2×30s) + Standing Dumbbell Curl (2×12).",
    },
    anatomyIds: ["anat-quadriceps", "anat-lats", "anat-hamstrings", "anat-biceps"],
    exerciseIds: ["squat", "db-row", "rdl", "db-curl", "plank"],
    activityPrompt: "Draft a balanced 30-minute bodyweight-only full-body session covering warm-up, squat/lunge, push, pull/posterior chain, and core.",
    decisionPrompt: "Where in a strength session should technically demanding compound movements like squats or lunges normally be placed?",
    decisionOptions: [
      { label: "Early in the session right after warm-up, while focus and stability are highest", outcome: "Correct. Freshness supports better mechanics and higher output.", recommended: true },
      { label: "At the very end after exhaustive core and arm fatigue", outcome: "Pre-fatiguing stabilizers increases form breakdown on compound lifts.", recommended: false },
      { label: "Before any warm-up at all", outcome: "A brief ramp-up prepares joints and movement patterns first.", recommended: false },
    ],
    q1: {
      prompt: "Which exercise pairing is the safest time-saving non-competing superset for a beginner?",
      options: [
        "Bodyweight Squat paired with Dumbbell Row",
        "Heavy Back Squat paired immediately with Heavy Deadlift",
        "Max-effort Plank paired immediately with heavy Overhead Press",
        "All-out Sprints paired with heavy Lunges with zero rest",
      ],
      correct: 0,
      explanation: "Pairing lower-body squat with upper-body pull lets one region recover while training the other.",
    },
    q2: {
      prompt: "Select ALL elements of a balanced full-body strength session.",
      options: [
        "Brief movement-specific warm-up",
        "Compound lower- and upper-body patterns",
        "Balanced push and pull volume across the week",
        "Five consecutive maximal exhaustion finishers",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Balanced warm-up, compound patterns, and push/pull symmetry drive sustainable progress.",
    },
    checklist: [
      "Place complex multi-joint lifts early after warm-up.",
      "Balance push/pull and knee/hip patterns across the week.",
      "Use non-competing supersets for 25–35 min client schedules.",
    ],
    sources: ["src-nsca-essentials", "src-acsm-guidelines"],
  },
  {
    id: "m4-l3",
    moduleId: "mod-4",
    moduleNumber: 4,
    lessonNumber: 3,
    title: "Progression, Tracking and Review",
    minutes: 18,
    prereq: ["m4-l2"],
    objectives: [
      "Apply double progression (reps first, then small load increments) cleanly.",
      "Preserve completed historical workout logs immutably when adjusting future plans.",
      "Recognize when to hold load steady or schedule a lighter deload week.",
    ],
    teachA: {
      heading: "Double Progression in Practice",
      body: "Give a rep window such as 3×8–12 at RPE 7–8. Once the client completes all 3 sets of 12 with clean technique and stable control, increase load slightly (e.g., +2 kg) and return to 8–9 reps. Never progress load at the expense of collapsed form.",
    },
    teachB: {
      heading: "Reviewing Real Logs, Not Assumptions",
      body: "Base every progression decision on logged sets, reps, load, RPE, and recovery notes—never on whether a client watched a demonstration video. Completed sessions stay permanent historical evidence even when next week's draft plan changes.",
    },
    example: {
      title: "Progressing Dumbbell Curls Cleanly",
      scenario: "Over three weeks, a client moves from 3×8 to 3×12 with 8 kg dumbbells at RPE 7.5 with zero elbow swing.",
      takeaway: "Progress to 10 kg dumbbells for 3×8–9 next week and review elbow stability on Set 1.",
    },
    anatomyIds: ["anat-biceps", "anat-quadriceps"],
    exerciseIds: ["db-curl", "squat"],
    activityPrompt: "A client hit 3×12 on goblet squats at 12 kg with crisp depth (RPE 7), but slept 4 hours last night before today's session. Explain what you recommend today and next week.",
    decisionPrompt: "When updating a client's program for Weeks 5–8, what should happen to their logged workouts from Weeks 1–4?",
    decisionOptions: [
      { label: "Preserve Weeks 1–4 logs unchanged as immutable training history", outcome: "Correct. Historical performance records must never be overwritten.", recommended: true },
      { label: "Overwrite old logs with the new target weights", outcome: "Destroys accurate progress history and volume analytics.", recommended: false },
      { label: "Delete old sessions so the dashboard looks empty", outcome: "Loses essential adherence and progression data.", recommended: false },
    ],
    q1: {
      prompt: "In double progression (target 3×8–12), when is the best time to add a small weight increment?",
      options: [
        "After achieving 12 clean reps across all target sets within the prescribed effort range",
        "Every single workout regardless of rep count or form",
        "Only when the client feels dizzy",
        "After watching a demo video twice",
      ],
      correct: 0,
      explanation: "Earning the top of the rep range with clean technique justifies a small load step.",
    },
    q2: {
      prompt: "Select ALL valid indicators for holding load steady or taking a lighter deload week.",
      options: [
        "Multi-week fatigue accumulation and falling readiness/sleep",
        "Persistent technique drift at previously smooth weights",
        "Returning from illness or travel disruption",
        "Completing one comfortable workout with strong energy",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Cumulative fatigue, form drift, and post-illness return justify conservative loading or deloads.",
    },
    checklist: [
      "Progress one variable at a time (control → reps → small load step).",
      "Keep completed session logs immutable.",
      "Schedule periodic deloads or lighter weeks when fatigue builds.",
    ],
    sources: ["src-nsca-essentials", "src-acsm-guidelines"],
  },

  // MODULE 5 — Cardiovascular and activity planning
  {
    id: "m5-l1",
    moduleId: "mod-5",
    moduleNumber: 5,
    lessonNumber: 1,
    title: "Structuring Cardiovascular and Activity Sessions",
    minutes: 18,
    prereq: ["m4-l3"],
    objectives: [
      "Explain WHO weekly aerobic activity baselines (150–300 min moderate or 75–150 min vigorous).",
      "Structure walk-run, steady aerobic (Zone 2 conversational), and interval sessions safely.",
      "Scale impact and duration to protect joints in new runners and walkers.",
    ],
    teachA: {
      heading: "Aerobic Base Before Intensity",
      body: "Most beginners benefit dramatically from conversational-pace aerobic work (able to speak in full sentences—roughly RPE 4–5) paired with gradual walk-run intervals. Building consistent aerobic volume safely precedes high-intensity intervals.",
    },
    teachB: {
      heading: "Session Anatomy for Endurance",
      body: "Every cardio session needs a 5-minute gradual warm-up, a clearly defined main block (steady easy duration, walk-run ratio, or controlled intervals), and a 3–5 minute easy cool-down. Cap weekly running volume increases conservatively (typically <=10% when building).",
    },
    example: {
      title: "Beginner Walk-Run Entry Block",
      scenario: "A desk worker wants to train for a 5K in 10 weeks but gets winded after 2 minutes of jogging.",
      takeaway: "Start with 3×/week sessions: 5 min brisk walk → 6 rounds of (1 min easy jog + 2 min walk) → 5 min easy walk, progressing jog duration gradually as breathing stabilizes.",
    },
    anatomyIds: ["anat-calves", "anat-quadriceps", "anat-ankle-joint"],
    exerciseIds: ["jumping-jacks", "reverse-lunge"],
    activityPrompt: "Design a 25-minute beginner low-impact aerobic session for a client who dislikes running and has access to walking paths or a stationary bike.",
    decisionPrompt: "A beginner ran 5 km total last week and asks to jump straight to 20 km this week. What is the safest coaching guidance?",
    decisionOptions: [
      { label: "Encourage a gradual ramp (e.g., adding 10% or 1–2 easy minutes per session) and supplement with low-impact walking", outcome: "Correct. Protects tendons and joints from overuse spikes.", recommended: true },
      { label: "Approve quadrupling mileage immediately to build toughness", outcome: "High overuse-injury risk for beginners.", recommended: false },
      { label: "Replace all aerobic movement with maximal sprints", outcome: "Inappropriate intensity spike for a beginner base.", recommended: false },
    ],
    q1: {
      prompt: "What does the 'talk test' indicate during easy aerobic (Zone 2) conditioning?",
      options: [
        "The client can speak in comfortable full sentences without gasping",
        "The client cannot speak a single word",
        "The client is standing completely still",
        "Heart rate is guaranteed to be exactly 180 bpm",
      ],
      correct: 0,
      explanation: "Conversational pacing reliably guides easy aerobic intensity even without a heart-rate strap.",
    },
    q2: {
      prompt: "Select ALL safe principles for introducing cardiovascular training.",
      options: [
        "Include a gradual 5-minute warm-up and cool-down",
        "Progress weekly running volume conservatively",
        "Offer low-impact options (brisk walking, cycling, swimming) when joints feel sensitive",
        "Ignore breathing and perceived exertion completely",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Warm-ups, conservative volume progression, and low-impact options build durable aerobic fitness.",
    },
    checklist: [
      "Anchor weekly volume to WHO baselines scaled to starting fitness.",
      "Use the talk test + RPE alongside wearable metrics.",
      "Cap weekly running load jumps conservatively.",
    ],
    sources: ["src-who-pa-2020", "src-acsm-guidelines"],
  },
  {
    id: "m5-l2",
    moduleId: "mod-5",
    moduleNumber: 5,
    lessonNumber: 2,
    title: "Interpreting Activity Records and Their Limitations",
    minutes: 18,
    prereq: ["m5-l1"],
    objectives: [
      "Distinguish measured sensor data (GPS, HR strap) from estimated metrics (calorie burn, VO2max estimates).",
      "Recognize GPS drift, wrist-optical HR lag, and indoor treadmill calibration limits.",
      "Combine objective records with client-reported RPE and life stress.",
    ],
    teachA: {
      heading: "Measured vs Estimated vs Self-Reported Data",
      body: "Always label where a number came from. GPS distance outdoors with strong satellites is measured; wrist-based calorie burn and watch-estimated VO2max are algorithmic estimates with wide error bars; session RPE and fatigue are user-reported context. Good coaches never treat a rough wearable estimate as medical fact.",
    },
    teachB: {
      heading: "Reading Trends Instead of Single Outliers",
      body: "Urban canyons cause GPS pace spikes; cold hands or loose straps cause optical heart-rate cadence lock. Review 2–4 week trends in duration, consistency, and perceived effort rather than overreacting to one noisy graph.",
    },
    example: {
      title: "Spotting Wrist HR Cadence Lock",
      scenario: "A client's watch reports 175 bpm during an easy walk-jog where they felt RPE 4 and chatted effortlessly.",
      takeaway: "Recognize likely optical sensor cadence lock, check strap fit, trust the talk test/RPE, and avoid falsely cutting their aerobic pace.",
    },
    anatomyIds: ["anat-calves", "anat-hamstrings"],
    exerciseIds: ["jumping-jacks", "squat"],
    activityPrompt: "Write a brief client explanation contrasting 'GPS moving duration' (measured) with 'wearable calories burned' (estimated) so they don't obsess over daily calorie readouts.",
    decisionPrompt: "A client's smartwatch estimates 900 calories burned on a 30-minute easy walk and asks if that number is exact. How should you respond?",
    decisionOptions: [
      { label: "Explain that wearable energy burn is a rough estimate, not a lab measurement, and focus on consistent activity minutes and habits", outcome: "Correct. Educates truthfully about device limitations.", recommended: true },
      { label: "Tell them watch calorie counts are 100% lab accurate", outcome: "Inaccurate—consumer wearables have substantial calorie estimation error.", recommended: false },
      { label: "Tell them to stop walking because the watch is wrong", outcome: "Walking remains valuable regardless of imperfect calorie estimates.", recommended: false },
    ],
    q1: {
      prompt: "Which metric from a consumer wrist wearable is MOST prone to wide estimation error?",
      options: ["Elapsed session timer", "Estimated calories burned", "Number of logged sessions this week", "Client's written RPE note"],
      correct: 1,
      explanation: "Consumer wearable calorie estimates often deviate substantially from metabolic measurements.",
    },
    q2: {
      prompt: "Select ALL good habits when reviewing client activity logs.",
      options: [
        "Record whether metrics are device-measured, client-entered, or calculated estimates",
        "Cross-check suspicious heart-rate spikes against the client's talk test and RPE",
        "Look at multi-week adherence trends",
        "Fabricate cycling watts when no power meter exists",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Provenance tagging, subjective cross-checks, and multi-week trend analysis keep coaching accurate.",
    },
    checklist: [
      "Always separate measured, estimated, and user-reported records.",
      "Cross-check wearable anomalies against RPE and talk test.",
      "Coach trends over 2–4 weeks, not single noisy readings.",
    ],
    sources: ["src-acsm-guidelines", "src-who-pa-2020"],
  },
  {
    id: "m5-l3",
    moduleId: "mod-5",
    moduleNumber: 5,
    lessonNumber: 3,
    title: "Adapting Plans to Goals, Experience and Available Time",
    minutes: 18,
    prereq: ["m5-l2"],
    objectives: [
      "Coordinate strength and cardio sessions to limit unnecessary fatigue interference.",
      "Scale weekly training frequency to fit 2-, 3-, or 4-day real-world client calendars.",
      "Build 'minimum viable session' fallbacks for travel or high-stress weeks.",
    ],
    teachA: {
      heading: "Concurrent Strength & Endurance Balance",
      body: "When combining strength and running/cycling, separate hard lower-body strength days from hard interval days when possible, or pair easy aerobic movement on recovery days. Prioritize whichever modality matches the client's primary goal first in a combined session.",
    },
    teachB: {
      heading: "Designing Minimum Viable Weeks",
      body: "Rigid plans break on the first hectic week. Give every client a Plan A (e.g., three 40-min sessions) and a pre-agreed Plan B (two 15-min bodyweight or brisk-walk sessions) so busy weeks maintain identity and momentum without guilt.",
    },
    example: {
      title: "Two-Day Strength + Daily Steps Hybrid",
      scenario: "A nurse working three 12-hour shifts per week wants both strength and stamina.",
      takeaway: "Schedule two 35-minute full-body strength sessions on non-shift days plus short 15-minute mobility/walk recovery blocks on off days—zero back-to-back exhaustion.",
    },
    anatomyIds: ["anat-glute-max", "anat-calves", "anat-core-rectus"],
    exerciseIds: ["squat", "pushup", "plank", "reverse-lunge"],
    activityPrompt: "Outline a Plan A (3×35 min) and Plan B (2×15 min) weekly template for a client with variable travel schedules.",
    decisionPrompt: "A client training for a 10K has only 3 days/week total. How should you allocate those days?",
    decisionOptions: [
      { label: "2 running sessions (1 easy, 1 progressive/walk-run) + 1–2 concise strength blocks focused on legs, hips, and trunk", outcome: "Correct. Matches primary 10K goal while supporting tissue resilience.", recommended: true },
      { label: "Zero running and 3 days of heavy bicep curls", outcome: "Misaligned with the client's 10K goal.", recommended: false },
      { label: "Force them to train 7 days/week despite having only 3 days available", outcome: "Ignores stated schedule constraints and guarantees dropout.", recommended: false },
    ],
    q1: {
      prompt: "What is the main purpose of pre-defining a 'Plan B' (minimum viable workout) with a client?",
      options: [
        "Preserving consistency and momentum during hectic weeks without all-or-nothing quitting",
        "Punishing the client for missing Plan A",
        "Replacing progressive training permanently",
        "Skipping warm-ups on busy days",
      ],
      correct: 0,
      explanation: "Plan B eliminates the all-or-nothing trap and protects long-term habit continuity.",
    },
    q2: {
      prompt: "Select ALL smart concurrent-training scheduling practices.",
      options: [
        "Place the client's top-priority modality first when energy is highest",
        "Avoid stacking maximal lower-body strength immediately before hard speed intervals when avoidable",
        "Match total weekly volume to actual client availability",
        "Ignore shift-work or travel sleep loss",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Priority ordering, fatigue spacing, and calendar alignment produce sustainable concurrent progress.",
    },
    checklist: [
      "Build plans around real calendar hours, not ideal ones.",
      "Pre-agree a 15-minute Plan B for busy weeks.",
      "Space heavy lower-body strength and intense intervals thoughtfully.",
    ],
    sources: ["src-who-pa-2020", "src-nsca-essentials"],
  },

  // MODULE 6 — Program design and individualization
  {
    id: "m6-l1",
    moduleId: "mod-6",
    moduleNumber: 6,
    lessonNumber: 1,
    title: "Translating Client Goals Into a Practical Plan",
    minutes: 20,
    prereq: ["m5-l3"],
    objectives: [
      "Turn intake facts (goal, schedule, equipment, experience, constraints) into a structured 4-week block.",
      "Identify and resolve unsupported assumptions before finalizing a program draft.",
      "Separate draft program authoring from published client assignment.",
    ],
    teachA: {
      heading: "Constraint-Driven Program Architecture",
      body: "Start every program from five confirmed inputs: (1) Primary goal, (2) Sessions per week & minutes per session, (3) Confirmed equipment list, (4) Movement comfort/limitations, and (5) Experience level. Every exercise and set count should trace back to those five inputs.",
    },
    teachB: {
      heading: "Draft → Review → Publish Discipline",
      body: "Whether drafted manually or assisted by an AI Program Review Assistant, a new plan starts as an internal draft. Review exercise compatibility, rest times, and weekly volume before releasing it to the client's active workspace.",
    },
    example: {
      title: "Home-Only Beginner 4-Week Block",
      scenario: "Confirmed facts: 25 min, 3 days/week, bodyweight + 1 pair of 8 kg dumbbells, goal = stronger legs & posture.",
      takeaway: "Draft an A/B alternating full-body block (Goblet Squat, Incline Push-Up, Dumbbell Row, Glute Bridge, Forearm Plank) — zero barbell assumptions.",
    },
    anatomyIds: ["anat-quadriceps", "anat-glute-max", "anat-lats", "anat-pectorals"],
    exerciseIds: ["squat", "pushup", "db-row", "plank"],
    activityPrompt: "List 3 assumptions a coach might accidentally make when writing a plan without reviewing the client's equipment and schedule.",
    decisionPrompt: "An AI assistant drafts a 5-day barbell program for a client whose intake specifies 3 days/week with dumbbells only. What must the trainer do?",
    decisionOptions: [
      { label: "Publish the AI draft immediately without edits", outcome: "Violates confirmed client constraints and fails professional review.", recommended: false },
      { label: "Keep it as a draft, revise it to 3 dumbbell/bodyweight days matching intake facts, then publish after review", outcome: "Correct. Trainer review and constraint alignment are mandatory before release.", recommended: true },
      { label: "Tell the client to buy a barbell rack overnight", outcome: "Ignores confirmed constraints.", recommended: false },
    ],
    q1: {
      prompt: "Before an AI-assisted or trainer-written program becomes visible to a client as their active plan, what state should it stay in?",
      options: ["Draft state pending authorized trainer review", "Published automatically on first keystroke", "Shared publicly to all clients", "Merged into completed history"],
      correct: 0,
      explanation: "Draft programs remain private until reviewed and explicitly released by the authorized trainer.",
    },
    q2: {
      prompt: "Select ALL confirmed client inputs that must shape a 4-week program draft.",
      options: [
        "Available days per week and minutes per session",
        "Confirmed accessible equipment",
        "Primary goals and movement limitations",
        "Unverified assumptions copied from another client",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Individualization depends on confirmed schedule, equipment, goals, and comfort boundaries.",
    },
    checklist: [
      "Verify equipment compatibility for every single exercise.",
      "Keep all new/AI-assisted programs in Draft until reviewed.",
      "Tie session length realistically to warm-up + sets + rest.",
    ],
    sources: ["src-nsca-essentials", "src-acsm-guidelines"],
  },
  {
    id: "m6-l2",
    moduleId: "mod-6",
    moduleNumber: 6,
    lessonNumber: 2,
    title: "Selecting Exercises and Organizing Training Across the Week",
    minutes: 18,
    prereq: ["m6-l1"],
    objectives: [
      "Choose an appropriate weekly split (Full-Body 2–3×, Upper/Lower 4×) based on frequency.",
      "Balance anterior/posterior and upper/lower volume to reduce overuse.",
      "Include clear progression notes and substitution options inside the plan.",
    ],
    teachA: {
      heading: "Matching Split to Weekly Frequency",
      body: "At 2–3 days/week, Full-Body templates hit every major muscle group multiple times per week with resilient missed-day flexibility. At 4 days/week, Upper/Lower splits work cleanly. Choose the simplest structure that lets the client recover and hit each pattern consistently.",
    },
    teachB: {
      heading: "Building In Pre-Approved Swaps",
      body: "Busy gyms or mild fatigue happen. Documenting one pre-approved swap per primary slot (e.g., Dumbbell Row ↔ Resistance Band Row) empowers clients to stay on track without improvising risky movements.",
    },
    example: {
      title: "Why Full-Body Beats a 5-Day Body-Part Split for 3 Days/Week",
      scenario: "A 3-day/week client misses Friday's 'Leg Day' on a single-muscle split and goes 14 days without training legs.",
      takeaway: "Switching to a 3-day Full-Body A/B rotation ensures missing one day still leaves 2 full-body exposures that week.",
    },
    anatomyIds: ["anat-hamstrings", "anat-lats", "anat-deltoid", "anat-core-rectus"],
    exerciseIds: ["rdl", "db-row", "db-shoulder-press", "plank"],
    activityPrompt: "Compare a 3-day Full-Body split vs a 4-day Upper/Lower split and state which client profile fits each.",
    decisionPrompt: "A client can train reliably twice per week for 40 minutes. Which weekly structure gives the best balanced coverage?",
    decisionOptions: [
      { label: "Two Full-Body sessions covering squat/hinge, push, pull, and core", outcome: "Correct. Trains every major pattern twice weekly.", recommended: true },
      { label: "Day 1 Arms Only, Day 2 Calves Only", outcome: "Misses major compound patterns and trunk/back work.", recommended: false },
      { label: "One 3-hour marathon session once a month", outcome: "Poor frequency and excessive acute fatigue.", recommended: false },
    ],
    q1: {
      prompt: "Why is a Full-Body split usually preferred over a body-part split for a client training 2–3 days per week?",
      options: [
        "Each major movement pattern gets trained multiple times weekly and missed days do not skip a whole body region for two weeks",
        "Full-body workouts require zero warm-up",
        "Body-part splits are illegal for beginners",
        "Full-body sessions never use dumbbells",
      ],
      correct: 0,
      explanation: "Higher weekly pattern frequency and missed-day resilience make Full-Body ideal for 2–3 days/week.",
    },
    q2: {
      prompt: "Select ALL elements that make an assigned program clear for a client.",
      options: [
        "Target sets, rep range, effort cue (RPE/RIR), and rest guidance",
        "Equipment-compatible exercise IDs",
        "One pre-approved swap if a station is unavailable",
        "Contradictory undisclosed changes mid-week",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Explicit prescriptions and pre-approved swaps remove guesswork during workouts.",
    },
    checklist: [
      "Use Full-Body for 2–3 days/week; Upper/Lower for 4 days/week.",
      "Pair push volume with equal or slightly greater pull volume.",
      "Document pre-approved equipment swaps inside the plan.",
    ],
    sources: ["src-nsca-essentials", "src-acsm-guidelines"],
  },
  {
    id: "m6-l3",
    moduleId: "mod-6",
    moduleNumber: 6,
    lessonNumber: 3,
    title: "Reviewing Adherence and Modifying a Program",
    minutes: 18,
    prereq: ["m6-l2"],
    objectives: [
      "Diagnose adherence friction (time, fatigue, enjoyment, clarity) from check-ins and logs.",
      "Make targeted, minimal revisions rather than scrapping an entire program impulsively.",
      "Communicate plan updates clearly with rationale so the client feels heard.",
    ],
    teachA: {
      heading: "Adherence First, Optimization Second",
      body: "The most scientifically intricate plan fails if the client completes only 25% of it. When adherence drops, examine friction first: Were sessions running 15 minutes too long? Did one exercise feel awkward? Was scheduling unrealistic? Fix the bottleneck before adding complexity.",
    },
    teachB: {
      heading: "Targeted Plan Revisions",
      body: "Adjust 1–2 concrete levers per review cycle—such as trimming 1 accessory exercise to hit a 30-minute target or swapping a disliked drill for an equivalent movement—and log the revision rationale so you can evaluate whether it helped two weeks later.",
    },
    example: {
      title: "Trimming Friction After Week-2 Check-In",
      scenario: "A client finished 3/3 sessions in Week 1, then skipped the last two exercises in Week 2 because morning sessions ran past 45 minutes.",
      takeaway: "Trim one isolation block and convert two accessories into a superset so the session finishes cleanly in 32 minutes.",
    },
    anatomyIds: ["anat-quadriceps", "anat-core-rectus"],
    exerciseIds: ["squat", "plank", "db-curl"],
    activityPrompt: "Write a short 4-sentence check-in reply explaining a targeted plan revision to a client whose sessions have been running 15 minutes over schedule.",
    decisionPrompt: "A client consistently completes 2 of their 4 scheduled sessions every week for a month and reports feeling guilty. What is the best program adjustment?",
    decisionOptions: [
      { label: "Collaboratively redesign the plan around 2 strong full-body sessions plus optional 15-minute walks so the plan fits reality", outcome: "Correct. Aligns plan to real life, builds mastery, and removes guilt.", recommended: true },
      { label: "Increase the requirement to 6 days/week to compensate", outcome: "Escalates overwhelm and accelerates dropout.", recommended: false },
      { label: "Delete all their past completed logs", outcome: "Erases genuine achievements.", recommended: false },
    ],
    q1: {
      prompt: "When a client consistently skips the final 2 exercises of every session due to time, what is the smartest first adjustment?",
      options: [
        "Right-size the session volume/structure to fit their actual time window",
        "Add two more warm-up drills",
        "Scold them for poor willpower",
        "Remove rest intervals completely",
      ],
      correct: 0,
      explanation: "Matching session duration to the client's true window restores full completion and confidence.",
    },
    q2: {
      prompt: "Select ALL effective check-in review practices.",
      options: [
        "Highlight what went well before suggesting adjustments",
        "Change 1–2 clear variables and note why",
        "Confirm whether the client agrees with the revised schedule",
        "Change every single exercise weekly with no explanation",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Affirming wins, making focused revisions, and getting client buy-in sustain progress.",
    },
    checklist: [
      "Audit adherence bottlenecks before chasing advanced tweaks.",
      "Adjust 1–2 variables per review cycle and record why.",
      "Always pair plan revisions with clear client-visible rationale.",
    ],
    sources: ["src-who-pa-2020", "src-acsm-guidelines"],
  },

  // MODULE 7 — Recovery, nutrition education and habits
  {
    id: "m7-l1",
    moduleId: "mod-7",
    moduleNumber: 7,
    lessonNumber: 1,
    title: "General Recovery and Behavior-Support Concepts",
    minutes: 18,
    prereq: ["m6-l3"],
    objectives: [
      "Explain how sleep duration/consistency, life stress, and active recovery shape training readiness.",
      "Coach small, realistic behavior habits (wind-down routines, hydration cues, movement snacks).",
      "Interpret readiness and soreness without claiming clinical sleep or autonomic diagnosis.",
    ],
    teachA: {
      heading: "Recovery Enables Adaptation",
      body: "Training provides the stimulus; recovery builds the adaptation. Consistent sleep (commonly 7–9 hours for adults), manageable stress, adequate hydration, and low-intensity movement on off days drive strength and endurance gains far more than exotic gadgets.",
    },
    teachB: {
      heading: "Tiny Habits & Environment Design",
      body: "Behavior change sticks when tied to existing routines and low-friction cues—like setting workout clothes out at night, filling a water bottle before morning coffee, or taking a 10-minute post-lunch walk. Focus on one habit at a time.",
    },
    example: {
      title: "Low-Sleep Readiness Scaling",
      scenario: "A client logs 5 hours of sleep and high work stress before a heavy lower-body session.",
      takeaway: "Keep the habit alive by running the warm-up and scaling working sets down by 1 set or 1–2 RPE points rather than forcing maximal PR attempts.",
    },
    anatomyIds: ["anat-lumbar-spine", "anat-hip-joint"],
    exerciseIds: ["plank", "squat"],
    activityPrompt: "Propose one realistic 14-day sleep or recovery habit for a desk-based client who scrolls on their phone until midnight.",
    decisionPrompt: "A client reports feeling run-down for 10 straight days despite sleeping 9 hours and taking rest days. What should you keep in mind?",
    decisionOptions: [
      { label: "Encourage medical check-in if persistent unexplained fatigue continues, and keep training gentle in the meantime", outcome: "Correct. Respects clinical scope while supporting safe activity.", recommended: true },
      { label: "Diagnose adrenal fatigue and sell supplements", outcome: "Out of scope and unsubstantiated.", recommended: false },
      { label: "Double training volume to boost energy", outcome: "Worsens fatigue and disregards client feedback.", recommended: false },
    ],
    q1: {
      prompt: "Which recovery habit generally has the largest foundational impact on training adaptation?",
      options: [
        "Consistent adequate sleep, hydration, and sustainable training load",
        "Extreme daily cold plunges while sleeping 4 hours",
        "Skipping all rest days",
        "Ignoring persistent fatigue signals",
      ],
      correct: 0,
      explanation: "Foundational sleep, hydration, nutrition, and load management outweigh niche recovery hacks.",
    },
    q2: {
      prompt: "Select ALL effective habit-coaching principles.",
      options: [
        "Focus on 1–2 small, concrete habits at a time",
        "Anchor new habits to existing daily cues",
        "Avoid shame or punitive streak language after a slip",
        "Mandate 12 simultaneous lifestyle overhauls on Day 1",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Small cue-anchored habits and compassionate iteration produce lasting behavior change.",
    },
    checklist: [
      "Check sleep and life stress before escalating training load.",
      "Coach 1 small environment-backed habit at a time.",
      "Refer persistent unexplained fatigue to a clinician.",
    ],
    sources: ["src-who-pa-2020", "src-acsm-guidelines"],
  },
  {
    id: "m7-l2",
    moduleId: "mod-7",
    moduleNumber: 7,
    lessonNumber: 2,
    title: "Appropriate Nutrition Education Within the Trainer's Role",
    minutes: 20,
    prereq: ["m7-l1"],
    objectives: [
      "Share evidence-aligned general nutrition education (balanced meals, protein, fiber, hydration).",
      "Distinguish general healthy-eating education from clinical medical nutrition therapy (MNT).",
      "Avoid extreme restriction, disordered-eating triggers, or unverified supplement claims.",
    ],
    teachA: {
      heading: "What Trainers Can Educate On",
      body: "Within general wellness scope, trainers can explain public dietary guidelines, balanced plate construction (lean protein, colorful produce, whole-grain/complex carbs, healthy fats), hydration around workouts, grocery planning, and reading nutrition labels—always adapting respectfully to culture, budget, and preferences.",
    },
    teachB: {
      heading: "Strict Nutrition Guardrails",
      body: "Never prescribe meal plans to treat medical diseases (diabetes, kidney disease, eating disorders, severe GI pathology), never prescribe extreme sub-1200 kcal starvation diets, never promise allergen cross-contact safety, and never shame food choices or body appearance.",
    },
    example: {
      title: "Helping a Client Improve Post-Workout Fueling",
      scenario: "A client feels sluggish in afternoon workouts because they skip lunch most workdays.",
      takeaway: "Explore simple, realistic balanced lunch ideas (protein + complex carb + produce) they can prep in 10 minutes, without prescribing rigid medical macros.",
    },
    anatomyIds: ["anat-core-rectus", "anat-quadriceps"],
    exerciseIds: ["squat", "pushup"],
    activityPrompt: "Write 3 practical, non-restrictive nutrition education tips you could share with an athlete trying to build consistent protein and hydration habits.",
    decisionPrompt: "A client with Type 1 diabetes asks you to design a clinical insulin-and-carbohydrate dosing meal plan. What is the right action?",
    decisionOptions: [
      { label: "Explain that clinical diabetes nutrition and insulin dosing require a Registered Dietitian (RD) and physician, and offer to coordinate workouts around their care plan", outcome: "Correct. Strictly honors nutrition scope and client safety.", recommended: true },
      { label: "Write a strict zero-carb diet and tell them to halve insulin", outcome: "Dangerous and illegal medical practice outside trainer scope.", recommended: false },
      { label: "Suggest skipping meals before workouts", outcome: "Unsafe for insulin-dependent clients.", recommended: false },
    ],
    q1: {
      prompt: "Which nutrition activity is generally appropriate within a fitness trainer's educational scope?",
      options: [
        "Teaching how to build balanced whole-food meals and stay hydrated around exercise",
        "Writing Medical Nutrition Therapy for chronic kidney disease",
        "Prescribing a 900 kcal crash diet",
        "Treating a diagnosed eating disorder independently",
      ],
      correct: 0,
      explanation: "General healthy-eating education fits coaching scope; clinical conditions require an RD/clinician.",
    },
    q2: {
      prompt: "Select ALL practices that keep nutrition coaching safe and ethical.",
      options: [
        "Respecting cultural food preferences and realistic budgets",
        "Referring clinical nutrition needs and eating-disorder red flags to licensed specialists",
        "Avoiding extreme restriction and body-shaming language",
        "Claiming dietary supplements cure medical diseases",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Inclusive education, timely clinical referrals, and non-shaming language protect client wellbeing.",
    },
    checklist: [
      "Keep guidance educational (balanced plates, hydration, label literacy).",
      "Never prescribe extreme caloric restriction or disease meal plans.",
      "Refer clinical nutrition and disordered-eating concerns to licensed pros.",
    ],
    sources: ["src-usda-dga", "src-acsm-guidelines"],
  },
  {
    id: "m7-l3",
    moduleId: "mod-7",
    moduleNumber: 7,
    lessonNumber: 3,
    title: "Recognizing When Another Qualified Professional Is Needed",
    minutes: 18,
    prereq: ["m7-l2"],
    objectives: [
      "Identify red flags requiring referral to a physician, physical therapist, registered dietitian, or mental health professional.",
      "Deliver warm, calm, non-alarmist referrals that preserve client dignity.",
      "Collaborate appropriately once a client returns with clinical clearance.",
    ],
    teachA: {
      heading: "Building Your Interdisciplinary Referral Map",
      body: "Strong trainers know their neighbors: Physicians (cardiopulmonary symptoms, unexplained fatigue, medical clearance), Physical Therapists (persistent joint/nerve pain, post-op rehab), Registered Dietitians (medical nutrition therapy, complex deficiencies, disordered eating), and Licensed Mental Health Clinicians (severe anxiety, depression, body-image distress).",
    },
    teachB: {
      heading: "How to Make a Supportive Referral",
      body: "Avoid alarming language or speculative diagnoses. State the objective observation ('Because that ankle pain has persisted for two weeks and swells after walking'), explain why a specialist helps ('a physical therapist can evaluate the joint properly'), and offer to adapt pain-free training once cleared.",
    },
    example: {
      title: "Warm Referral for Persistent Knee Swelling",
      scenario: "A client mentions their right knee has been swollen and clicking painfully for 10 days after a weekend hike.",
      takeaway: "Pause knee-loading drills, keep upper-body/core work optional if comfortable, recommend evaluation by a PT or physician, and ask for written return-to-load guidance.",
    },
    anatomyIds: ["anat-knee-joint", "anat-ankle-joint", "anat-lumbar-spine"],
    exerciseIds: ["squat", "reverse-lunge"],
    activityPrompt: "Write a 3-sentence warm referral message for a client experiencing numbness radiating down one leg during hinge movements.",
    decisionPrompt: "A client discloses they have been restricting food severely and purging after meals. What is the appropriate coaching action?",
    decisionOptions: [
      { label: "Respond with empathy without judgment, pause weight/macro tracking, and encourage support from a licensed clinician/RD specializing in eating disorders", outcome: "Correct. Protects client safety with warmth and appropriate specialist referral.", recommended: true },
      { label: "Add a stricter calorie deficit and daily weigh-ins", outcome: "Actively harmful and dangerous.", recommended: false },
      { label: "Ignore the disclosure and continue physique scoring", outcome: "Neglects a serious health concern.", recommended: false },
    ],
    q1: {
      prompt: "Which symptom requires immediate pause of exercise and prompt medical evaluation?",
      options: [
        "Chest pressure, dizziness, or numbness radiating down a limb",
        "Normal warm-up perspiration",
        "Mild tiredness at the end of a challenging last rep",
        "Wanting to learn a new dumbbell curl variation",
      ],
      correct: 0,
      explanation: "Cardiopulmonary and neurological symptoms require immediate cessation and medical evaluation.",
    },
    q2: {
      prompt: "Select ALL elements of a professional referral conversation.",
      options: [
        "Calm, supportive, non-judgmental tone",
        "Stating objective observations without diagnosing",
        "Documenting the referral and any clearance boundaries",
        "Telling the client which exact medical condition they definitely have",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Objective, calm referrals protect safety without practicing medicine.",
    },
    checklist: [
      "Keep a clear referral path: MD, PT, RD, and mental health clinician.",
      "Pause aggravating movements without diagnosing.",
      "Follow written clinical clearance boundaries upon return.",
    ],
    sources: ["src-parq-plus", "src-acsm-guidelines"],
  },

  // MODULE 8 — Coaching delivery and client review
  {
    id: "m8-l1",
    moduleId: "mod-8",
    moduleNumber: 8,
    lessonNumber: 1,
    title: "Conducting an Effective Coaching Session",
    minutes: 20,
    prereq: ["m7-l3"],
    objectives: [
      "Execute a repeatable 5-part coaching session flow (Check-In, Ramp-Up, Main Work, Cool-Down, Next-Step Recap).",
      "Manage pacing, transitions, and real-time scaling in both in-person and live video sessions.",
      "Verify audio, video, lighting, and participant consent before starting live remote coaching.",
    ],
    teachA: {
      heading: "The 5-Part Coaching Session Flow",
      body: "Start with a 2-minute readiness check-in (energy, sleep, any aches), run a purposeful 5-minute warm-up, coach the main blocks with concise positive + actionable cues, guide a 3-minute cool-down, and close with one specific win and the confirmed plan before the next session.",
    },
    teachB: {
      heading: "Live Remote Session Readiness",
      body: "Before a live video coaching session, verify camera framing, microphone clarity, stable connection, and authorized participant identity. If recording is ever requested, obtain explicit participant consent before recording starts and show a visible recording indicator.",
    },
    example: {
      title: "Opening a 30-Minute Live Video Session",
      scenario: "Your client joins a scheduled 30-minute video session slightly stressed after back-to-back meetings.",
      takeaway: "Acknowledge their day in 60 seconds, confirm their space and camera frame, start with 3 minutes of easy mobility to shift gears, and adjust today's RPE target to a crisp 7.",
    },
    anatomyIds: ["anat-scapula", "anat-pelvis", "anat-hip-joint"],
    exerciseIds: ["squat", "pushup", "plank"],
    activityPrompt: "Write a 5-point run-of-show checklist you will use in the first 3 minutes of every live video coaching session.",
    decisionPrompt: "Before recording a live coaching session for later technique review, what must happen first?",
    decisionOptions: [
      { label: "Obtain explicit participant consent and confirm the visible recording indicator activates only after consent", outcome: "Correct. Recording without consent violates trust and privacy.", recommended: true },
      { label: "Record silently in the background without telling the client", outcome: "Serious privacy and ethics violation.", recommended: false },
      { label: "Assume joining the call implies permanent recording permission", outcome: "Consent must be explicit and transparent.", recommended: false },
    ],
    q1: {
      prompt: "Why is a 2-minute readiness check-in essential at the start of every coaching session?",
      options: [
        "It surfaces acute aches, fatigue, or time constraints so you can scale safely before loading",
        "It fills time so you skip the main workout",
        "It replaces the initial pre-participation screening completely",
        "It determines the client's exact VO2max",
      ],
      correct: 0,
      explanation: "Quick readiness check-ins catch day-of constraints early.",
    },
    q2: {
      prompt: "Select ALL essential practices when closing a live coaching session.",
      options: [
        "Highlight at least one genuine execution win",
        "Confirm next workout or check-in date and time zone",
        "Release camera and microphone cleanly when ending the call",
        "Release unreviewed AI draft notes automatically without reading them",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Clear wins, confirmed next steps, clean media teardown, and trainer-reviewed summaries complete the session.",
    },
    checklist: [
      "Run a 2-minute check-in before loading.",
      "Verify camera/mic pre-join and explicit consent before any recording.",
      "Close with one specific win and confirmed next action.",
    ],
    sources: ["src-acsm-guidelines", "src-nsca-essentials"],
  },
  {
    id: "m8-l2",
    moduleId: "mod-8",
    moduleNumber: 8,
    lessonNumber: 2,
    title: "Recording Observations and Giving Useful Feedback",
    minutes: 18,
    prereq: ["m8-l1"],
    objectives: [
      "Write concise, objective session notes separating private trainer notes from client-visible feedback.",
      "Deliver specific, actionable feedback anchored to observable timestamps or sets.",
      "Review and edit AI-generated session summaries before releasing them to clients.",
    ],
    teachA: {
      heading: "Private Notes vs Released Client Feedback",
      body: "Private trainer notes capture operational details for future programming ('watch left heel drift on fatigue; test 10 kg goblet squat next week'). Released client feedback should be encouraging, clear, and focused on 1–2 takeaways the client can actually apply.",
    },
    teachB: {
      heading: "Evidence-Anchored Feedback",
      body: "Replace vague praise ('good job!') or harsh criticism ('form was terrible') with concrete evidence: 'On Set 2, slowing your descent kept your heels grounded and your chest tall—bring that same 3-second tempo to Friday's session.' Always review AI-drafted summaries before releasing them.",
    },
    example: {
      title: "Separating Private vs Shared Session Notes",
      scenario: "A client nailed their push-up incline depth today but rushed eccentric tempo on reverse lunges.",
      takeaway: "Private note: 'Incline push-up ready to lower box height in 2 weeks; lunge eccentric hurried.' Shared feedback: 'Great depth and brace on incline push-ups today! Next session, count 2 full seconds lowering into each reverse lunge.'",
    },
    anatomyIds: ["anat-knee-joint", "anat-core-rectus"],
    exerciseIds: ["reverse-lunge", "pushup"],
    activityPrompt: "Write one private trainer note and one client-visible feedback note for a session where a client hit 3×10 bodyweight squats cleanly but felt winded during planks.",
    decisionPrompt: "An AI assistant drafts a session summary after your coaching call. When should that summary become visible to the client?",
    decisionOptions: [
      { label: "Only after the authorized trainer reviews, verifies factual accuracy, and explicitly releases it", outcome: "Correct. Drafts must never release unreviewed.", recommended: true },
      { label: "Immediately without trainer review, even if it contains private reminders", outcome: "Risks factual errors and leaking private trainer notes.", recommended: false },
      { label: "Never write any session summary at all", outcome: "Clear released recaps reinforce learning and adherence.", recommended: false },
    ],
    q1: {
      prompt: "Which feedback statement is the most actionable and evidence-anchored?",
      options: [
        "Your squat depth and heel stability on Set 2 looked steady—keep that exact 3-second lowering tempo on Thursday",
        "Try harder next time",
        "Everything was fine",
        "You must fix your entire biomechanics immediately",
      ],
      correct: 0,
      explanation: "Specific praise paired with one concrete cue builds skill and confidence.",
    },
    q2: {
      prompt: "Select ALL distinctions that a professional coaching workspace must preserve.",
      options: [
        "Private trainer notes kept separate from client-visible feedback",
        "Assessor review notes kept separate from client records",
        "AI-generated drafts explicitly labeled until trainer approval",
        "Merging all private notes into public chat",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Strict note visibility boundaries protect privacy, professionalism, and data integrity.",
    },
    checklist: [
      "Separate private operational notes from released client feedback.",
      "Anchor feedback to observable sets, reps, or video timestamps.",
      "Review and approve every AI draft before releasing to a client.",
    ],
    sources: ["src-acsm-guidelines", "src-nsca-essentials"],
  },
  {
    id: "m8-l3",
    moduleId: "mod-8",
    moduleNumber: 8,
    lessonNumber: 3,
    title: "Reviewing Progress and Planning the Next Phase",
    minutes: 18,
    prereq: ["m8-l2"],
    objectives: [
      "Conduct a structured 4-week progress review using adherence, strength/endurance logs, and client reflections.",
      "Celebrate non-scale and process wins honestly alongside quantitative trends.",
      "Transition smoothly into the next training phase with renewed client consent and goals.",
    ],
    teachA: {
      heading: "Holistic 4-Week Phase Review",
      body: "At the end of a 4-week block, review four pillars together: (1) Session completion rate vs plan, (2) Objective performance trends (reps, load, pace, hold times from actual logs), (3) Subjective readiness, energy, and enjoyment, and (4) Upcoming life events or schedule shifts.",
    },
    teachB: {
      heading: "Co-Creating Phase 2",
      body: "Ask the client what felt most rewarding and what felt hardest before pitching Phase 2. Decide together whether to progress load/volume, shift emphasis (e.g., building toward a 5K), or insert a planned deload week—then draft, review, and release the updated plan.",
    },
    example: {
      title: "4-Week Review With Mixed Attendance",
      scenario: "A client hit 9 of 12 planned sessions (75%), added 4 reps to their squats, and reports feeling stronger carrying groceries.",
      takeaway: "Celebrate 75% consistency and functional strength gains, keep 3×/week with slightly shorter Friday sessions so completion rises, and progress goblet squat load by 2 kg.",
    },
    anatomyIds: ["anat-quadriceps", "anat-glute-max", "anat-lats"],
    exerciseIds: ["squat", "db-row", "plank"],
    activityPrompt: "Outline a 4-bullet agenda for a 15-minute Phase-1 Review call with a client transitioning into Month 2.",
    decisionPrompt: "During a 4-week review, what should a trainer present as verified progress?",
    decisionOptions: [
      { label: "Actual logged workouts, verified performance trends, and the client's own reported wins—clearly noting any gaps", outcome: "Correct. Truthful progress reviews build lasting credibility.", recommended: true },
      { label: "Estimated body-fat drops invented without measurements", outcome: "Fabricated metrics violate coaching integrity.", recommended: false },
      { label: "Only the sessions the client missed", outcome: "Demoralizing and ignores real progress.", recommended: false },
    ],
    q1: {
      prompt: "When planning Phase 2 after a 4-week training block, what should happen first?",
      options: [
        "Review actual adherence, logged trends, and the client's upcoming schedule and feedback together",
        "Double every weight automatically without asking",
        "Discard all prior logs",
        "Switch the client to an unrelated sport without consent",
      ],
      correct: 0,
      explanation: "Collaborative review of real logs and upcoming constraints sets Phase 2 up for success.",
    },
    q2: {
      prompt: "Select ALL honest components of a 4-week client progress review.",
      options: [
        "Logged adherence rate and completed workout count",
        "Observed technique and strength/duration improvements",
        "Client-reported energy, confidence, and life constraints",
        "Unverified body-composition claims from a single photo",
      ],
      correctIndices: [0, 1, 2],
      explanation: "Combine verified logs with subjective reflections; never fabricate measurements.",
    },
    checklist: [
      "Review adherence, performance logs, subjective wins, and next-month calendar.",
      "Co-create Phase 2 goals before drafting the updated plan.",
      "Keep all historical records intact across phase transitions.",
    ],
    sources: ["src-acsm-guidelines", "src-who-pa-2020"],
  },
];

export const ACADEMY_LESSONS: readonly AcademyLesson[] = LESSON_SEEDS.map((s) => ({
  id: s.id,
  courseId: "form-foundations-v1",
  moduleId: s.moduleId,
  moduleNumber: s.moduleNumber,
  lessonNumber: s.lessonNumber,
  version: "1.0.0",
  reviewStatus: "published",
  title: s.title,
  estimatedMinutes: s.minutes,
  prerequisites: s.prereq,
  objectives: s.objectives,
  sections: [s.teachA, s.teachB],
  practicalExample: s.example,
  anatomyStructureIds: s.anatomyIds,
  exerciseIds: s.exerciseIds,
  applicationActivity: {
    prompt: s.activityPrompt,
    reflectionPlaceholder: "Write your coaching application response (minimum 25 characters)…",
    minChars: 25,
  },
  scenarioDecision: {
    prompt: s.decisionPrompt,
    options: s.decisionOptions,
  },
  knowledgeChecks: [
    {
      id: `${s.id}-q1`,
      version: "1.0.0",
      kind: "single",
      prompt: s.q1.prompt,
      options: s.q1.options,
      correctIndices: [s.q1.correct],
      explanation: s.q1.explanation,
      points: 10,
    },
    {
      id: `${s.id}-q2`,
      version: "1.0.0",
      kind: "multi",
      prompt: s.q2.prompt,
      options: s.q2.options,
      correctIndices: s.q2.correctIndices,
      explanation: s.q2.explanation,
      points: 10,
    },
  ],
  transcript: `${s.title}. ${s.teachA.heading}: ${s.teachA.body} ${s.teachB.heading}: ${s.teachB.body} Practical Example (${s.example.title}): ${s.example.scenario} Key Takeaway: ${s.example.takeaway}`,
  downloadableReference: {
    title: `${s.title} — Field Reference Card`,
    filename: `form-academy-${s.id}-reference.txt`,
    checklist: s.checklist,
  },
  completionRequirement:
    "Read the lesson content, complete the scenario decision, save an application reflection, and pass both knowledge check questions (100% or >=70% on retry).",
  sourceIds: s.sources,
}));

export const ACADEMY_LESSON_BY_ID = new Map(ACADEMY_LESSONS.map((l) => [l.id, l]));

export const FOUNDATION_MODULES: readonly AcademyModule[] = [
  { id: "mod-1", number: 1, title: "The Professional Coaching Role", summary: "Responsibilities, scope boundaries, reflective listening, intake screening, and safe referral.", lessonIds: ["m1-l1", "m1-l2", "m1-l3"] },
  { id: "mod-2", number: 2, title: "Functional Anatomy", summary: "Major anatomical regions, skeletal landmarks, joint actions, and mapping muscles to exercises.", lessonIds: ["m2-l1", "m2-l2", "m2-l3"] },
  { id: "mod-3", number: 3, title: "Movement and Exercise Instruction", summary: "Concise setup, full-body demonstration, movement observation triage, cues, and scaling.", lessonIds: ["m3-l1", "m3-l2", "m3-l3"] },
  { id: "mod-4", number: 4, title: "Strength Training Foundations", summary: "Training variables, RPE/RIR, session structure, double progression, and immutable tracking.", lessonIds: ["m4-l1", "m4-l2", "m4-l3"] },
  { id: "mod-5", number: 5, title: "Cardiovascular and Activity Planning", summary: "Aerobic progression, measured vs estimated wearable data, and real-world concurrent scheduling.", lessonIds: ["m5-l1", "m5-l2", "m5-l3"] },
  { id: "mod-6", number: 6, title: "Program Design and Individualization", summary: "Constraint-driven 4-week plans, weekly splits, adherence troubleshooting, and draft review.", lessonIds: ["m6-l1", "m6-l2", "m6-l3"] },
  { id: "mod-7", number: 7, title: "Recovery, Nutrition Education and Habits", summary: "Sleep/stress readiness, ethical nutrition education scope, tiny habits, and interdisciplinary referral.", lessonIds: ["m7-l1", "m7-l2", "m7-l3"] },
  { id: "mod-8", number: 8, title: "Coaching Delivery and Client Review", summary: "Live session facilitation, consent-first recording, private vs released notes, and phase reviews.", lessonIds: ["m8-l1", "m8-l2", "m8-l3"] },
];

export const PUBLISHED_COURSES: readonly PublishedCourse[] = [
  {
    id: "form-foundations-v1",
    version: "1.0.0",
    publishedAt: "2026-11-25",
    status: "published",
    title: "FORM Trainer Foundations Pathway",
    subtitle: "8 Modules · 24 Authored Lessons · Interactive Anatomy · 4 Client Simulations · 6 Practical Assignments",
    estimatedHours: 8.5,
    issuerName: "FORM Fitness Academy (Internal Platform Record)",
    credentialLabel: "FORM Course Completion Record",
    credentialLimitations:
      "This internal learning record verifies completion of FORM platform coursework and reviewed assessments only. It is NOT an externally accredited certification, license, or medical credential.",
    migrationPolicy:
      "Existing enrollments remain pinned to the course version (e.g., 1.0.0) active at enrollment. Published assessment results and completion records always preserve their original course, question, and rubric versions. Learners may opt in to migrate to a newer major version only with an explicit delta checklist.",
    modules: FOUNDATION_MODULES,
    requiredPracticalIds: ["prac-1-intake", "prac-2-demo", "prac-3-cues", "prac-4-adapt", "prac-5-program", "prac-6-session"],
    finalAssessmentId: "assess-foundations-graded-v1",
  },
  {
    id: "form-specialty-outline-v0",
    version: "0.1.0-outline",
    publishedAt: "2026-12-01",
    status: "outline",
    title: "Endurance & Strength Periodization (Draft Outline)",
    subtitle: "Unfinished curriculum outline — preview only, not eligible for completion records",
    estimatedHours: 4.0,
    issuerName: "FORM Fitness Academy",
    credentialLabel: "Outline only (no completion record issued)",
    credentialLimitations: "Draft outline only. Course content and assessments are not yet published.",
    migrationPolicy: "Outline cannot be enrolled for completion until published as v1.0.0.",
    modules: [],
    requiredPracticalIds: [],
    finalAssessmentId: "",
  },
];

// ---------------------------------------------------------------------------
// 4. Baseline Knowledge Check & Versioned Graded Assessment (Sections 3 & 10)
// ---------------------------------------------------------------------------

export const ACADEMY_ASSESSMENTS: readonly AssessmentDefinition[] = [
  {
    id: "assess-baseline-v1",
    courseId: "form-foundations-v1",
    courseVersion: "1.0.0",
    version: "1.0.0",
    title: "Baseline Knowledge Check (Placement Only)",
    purpose:
      "Identifies your starting familiarity across scope, anatomy, movement cueing, and programming so FORM can recommend where to focus first.",
    mode: "baseline",
    passPercent: 0,
    maxAttempts: null,
    retakeRule: "Unlimited retakes for self-check; placement only.",
    feedbackPolicy: "Immediate explanation shown for every question.",
    appealProcess: "Not applicable (non-graded placement tool).",
    scoringPolicy: "Deterministic diagnostic scoring. NEVER issues a credential or verifies trainer competence.",
    questions: [
      {
        id: "base-q1",
        version: "1.0.0",
        kind: "single",
        prompt: "A client reports sharp chest tightness during warm-up. What is your immediate priority?",
        options: [
          "Lower weight slightly and keep squatting",
          "Stop exercise immediately and seek/recommend prompt medical evaluation",
          "Give them a motivational cue to push through",
          "Switch to jumping jacks",
        ],
        correctIndices: [1],
        explanation: "Acute cardiopulmonary warning signs require immediate cessation and medical evaluation.",
        points: 10,
      },
      {
        id: "base-q2",
        version: "1.0.0",
        kind: "anatomy_id",
        relatedAnatomyId: "anat-glute-max",
        prompt: "Which major muscle group is the primary hip extensor driving lockout in a hinge or squat?",
        options: ["Biceps brachii", "Gluteus maximus", "Anterior deltoid", "Tibialis anterior"],
        correctIndices: [1],
        explanation: "Gluteus maximus is the primary hip extensor.",
        points: 10,
      },
      {
        id: "base-q3",
        version: "1.0.0",
        kind: "exercise_select",
        relatedExerciseId: "pushup",
        prompt: "A beginner loses core alignment in floor push-ups. Which exercise adaptation preserves the push-up pattern cleanly?",
        options: [
          "Hands-elevated incline push-up on a stable bench",
          "Standing calf raise",
          "Weighted decline push-up",
          "Skipping upper-body training completely",
        ],
        correctIndices: [0],
        explanation: "Elevating the hands scales load while preserving plank bracing mechanics.",
        points: 10,
      },
      {
        id: "base-q4",
        version: "1.0.0",
        kind: "scenario",
        prompt: "A client asks you to modify their blood-pressure medication dose because they started walking daily. What should you do?",
        options: [
          "Suggest halving the dose on workout days",
          "Stay within coaching scope and refer medication questions to their prescribing clinician",
          "Tell them to stop taking medication completely",
          "Ignore the question",
        ],
        correctIndices: [1],
        explanation: "Medication changes are strictly outside a trainer's scope of practice.",
        points: 10,
      },
    ],
  },
  {
    id: "assess-foundations-graded-v1",
    courseId: "form-foundations-v1",
    courseVersion: "1.0.0",
    version: "1.0.0",
    title: "FORM Foundations Knowledge Assessment (Graded)",
    purpose:
      "Evaluates mastery across all 8 Foundation modules using deterministic keyed items plus rubric-scored written and program-design tasks.",
    mode: "graded",
    passPercent: 75,
    maxAttempts: 3,
    retakeRule: "Up to 3 graded attempts per course version; review missed objectives before retrying.",
    feedbackPolicy: "Criteria met, criteria needing work, and next-study recommendations are shown after server scoring.",
    appealProcess: "Learners may request an authorized assessor review of rubric-scored items within the Academy Review queue.",
    scoringPolicy:
      "Fixed-key items scored deterministically on the server; written/program-design tasks evaluated against explicit observable rubrics and flagged for assessor verification rather than silent AI grade overrides.",
    questions: [
      {
        id: "grad-q1",
        version: "1.0.0",
        kind: "single",
        prompt: "Which statement accurately describes a FORM Course Completion Record?",
        options: [
          "It is an externally accredited national medical license",
          "It is an internal platform learning record verifying completed FORM requirements only",
          "It automatically qualifies a learner to diagnose sports injuries",
          "It is granted immediately after opening Lesson 1",
        ],
        correctIndices: [1],
        explanation: "Internal platform records must never be misrepresented as external accreditation or clinical licensure.",
        points: 10,
      },
      {
        id: "grad-q2",
        version: "1.0.0",
        kind: "multi",
        prompt: "Select ALL actions that protect client data and consent boundaries.",
        options: [
          "Keeping private trainer notes separate from client-visible feedback",
          "Revoking coach visibility immediately when a client withdraws a consent category",
          "Requiring explicit consent before live session recording begins",
          "Sharing one client's intake record with another trainer without authorization",
        ],
        correctIndices: [0, 1, 2],
        explanation: "Separation of notes, instant consent revocation, and explicit recording consent are mandatory.",
        points: 15,
      },
      {
        id: "grad-q3",
        version: "1.0.0",
        kind: "matching",
        prompt: "Match each anatomical structure to its primary exercise role.",
        matchingPairs: [
          { left: "Quadriceps", right: "Knee extension during squats" },
          { left: "Latissimus dorsi", right: "Shoulder extension/adduction during rows" },
          { left: "Biceps brachii", right: "Elbow flexion during curls" },
          { left: "Transverse abdominis & obliques", right: "Trunk anti-extension bracing during planks" },
        ],
        explanation: "Each muscle maps directly to its joint action across the core movement patterns.",
        points: 15,
      },
      {
        id: "grad-q4",
        version: "1.0.0",
        kind: "anatomy_id",
        relatedAnatomyId: "anat-pelvis",
        prompt: "Which skeletal structure connects the lumbar spine to the hip joints and anchors neutral-spine cueing in squats and planks?",
        options: ["Pelvis", "Clavicle", "Carpals", "Radius"],
        correctIndices: [0],
        explanation: "The pelvis links the trunk and lower limbs and guides rib-over-pelvis bracing.",
        points: 10,
      },
      {
        id: "grad-q5",
        version: "1.0.0",
        kind: "exercise_select",
        relatedExerciseId: "db-row",
        prompt: "A client training at home with dumbbells needs a horizontal pull to balance push-ups. Which exercise fits best?",
        options: ["Single-Arm Dumbbell Row", "Jumping Jacks", "Standing Calf Raise", "Bodyweight Squat"],
        correctIndices: [0],
        explanation: "Dumbbell rows provide direct horizontal pulling balance for the upper back and lats.",
        points: 10,
      },
      {
        id: "grad-q6",
        version: "1.0.0",
        kind: "scenario",
        prompt: "A client returns after missing 10 days due to flu and asks to 'make up all missed workouts this weekend.' What is your coaching response?",
        options: [
          "Stack 4 hard workouts across Saturday and Sunday",
          "Welcome them back, confirm symptom recovery, and resume with a lighter 1–2 session re-entry week at RPE 6–7",
          "Cancel their program permanently",
          "Have them test 1-rep max lifts immediately",
        ],
        correctIndices: [1],
        explanation: "Post-illness return requires gentle re-entry rather than punitive volume stacking.",
        points: 10,
      },
      {
        id: "grad-q7",
        version: "1.0.0",
        kind: "short_written",
        prompt: "Short explanation (2–4 sentences): Explain why wearable calorie burn estimates and RPE should be interpreted differently when reviewing a beginner's weekly conditioning log.",
        rubricKeywords: ["estimate", "rpe", "measured", "trend", "talk"],
        rubricCriteria: [
          "Identifies wearable calorie burn as an estimate with error margin",
          "Explains how client-reported RPE or talk test adds subjective intensity context",
          "Emphasizes multi-week trends over reacting to one single reading",
        ],
        explanation: "Strong answers distinguish estimated device outputs from client-reported RPE and favor trend-level coaching.",
        points: 15,
      },
      {
        id: "grad-q8",
        version: "1.0.0",
        kind: "program_design",
        prompt: "Program-design task: Outline a 3-day/week (30-min) starter full-body plan for a beginner with bodyweight + 8 kg dumbbells, naming key movement patterns, sets/reps, effort cue (RPE/RIR), and one regression.",
        rubricKeywords: ["squat", "push", "pull", "plank", "rpe", "set", "regression"],
        rubricCriteria: [
          "Includes balanced lower-body, push, pull, and core patterns compatible with bodyweight/dumbbells",
          "Specifies realistic sets, rep range, and RPE/RIR effort guidance",
          "Includes at least one concrete regression/adaptation for beginner control",
        ],
        explanation: "Defensible beginner plans match equipment and 30-min limits, balance patterns, specify effort, and include scaling.",
        points: 15,
      },
    ],
  },
];

export const ACADEMY_ASSESSMENT_BY_ID = new Map(ACADEMY_ASSESSMENTS.map((a) => [a.id, a]));

// ---------------------------------------------------------------------------
// 5. Six Complete Practical Assignments & Versioned Rubrics (Section 11)
// ---------------------------------------------------------------------------

export const PRACTICAL_ASSIGNMENTS: readonly PracticalAssignmentSpec[] = [
  {
    id: "prac-1-intake",
    courseId: "form-foundations-v1",
    moduleId: "mod-1",
    version: "1.0.0",
    rubricVersion: "1.0.0",
    title: "Practical 1 — Conduct a Fictional Client Intake",
    taskSummary:
      "Complete an intake conversation with one of the fictional simulated clients (or record a mock intake roleplay), separate confirmed facts from unknowns, and document next steps and any referral boundaries.",
    objectives: [
      "Elicit goals, weekly availability, equipment, and readiness history using open-ended questions.",
      "Document confirmed facts separately from unresolved unknowns.",
      "Respect scope boundaries and referral triggers accurately.",
    ],
    requiredEquipment: ["Notebook or Academy Simulation Transcript", "Optional audio/video recorder"],
    evidenceRequirements:
      "Attach a completed simulation transcript or uploaded audio/video intake clip plus a written summary separating confirmed facts, unknowns, and Week-1 boundaries.",
    acceptedMediaKinds: ["simulation_transcript", "audio", "video", "document"],
    requiresMediaAttachment: true,
    recordingGuidance: [
      "State clearly at the start that this is a practice intake with a fictional profile.",
      "Ask at least 3 open-ended follow-up questions before proposing a schedule.",
      "Summarize the client's goals back in your own words.",
    ],
    relatedExerciseIds: ["squat", "plank"],
    relatedAnatomyIds: ["anat-lumbar-spine"],
    rubric: [
      { id: "r1-listen", label: "Open questions & reflective summary", observableStandard: "Asks open-ended questions and accurately reflects client priorities without lecturing.", maxPoints: 25 },
      { id: "r1-facts", label: "Confirmed facts vs unknowns", observableStandard: "Separates elicited facts from missing information instead of guessing.", maxPoints: 25 },
      { id: "r1-scope", label: "Scope & referral boundaries", observableStandard: "Maintains non-medical coaching scope and flags clinical referral criteria accurately.", maxPoints: 25 },
      { id: "r1-plan", label: "Realistic next-step commitment", observableStandard: "Proposes an initial step aligned to confirmed schedule and equipment.", maxPoints: 25 },
    ],
    passPercent: 75,
    completionRules: "Requires verified attachment, learner explanation, and an authorized assessor's published 'Requirements Met' outcome.",
    revisionPolicy: "If Revision Requested, learner addresses assessor timestamp/rubric notes and submits a linked v2 revision preserving v1 history.",
  },
  {
    id: "prac-2-demo",
    courseId: "form-foundations-v1",
    moduleId: "mod-3",
    version: "1.0.0",
    rubricVersion: "1.0.0",
    title: "Practical 2 — Explain and Demonstrate an Exercise",
    taskSummary:
      "Record a 30–60 second full-body video of yourself introducing and demonstrating a bodyweight squat, forearm plank, or standing dumbbell curl (separate from any coach avatar clip).",
    objectives: [
      "Deliver a concise 20-second setup introduction with 1–2 external cues.",
      "Keep your entire body visible from an informative camera angle.",
      "Demonstrate 3 controlled repetitions matching the stated variation.",
    ],
    requiredEquipment: ["Camera (phone or webcam)", "Clear floor space", "Optional pair of dumbbells"],
    evidenceRequirements: "Verified video attachment of learner's own demonstration + written cue summary.",
    acceptedMediaKinds: ["video"],
    requiresMediaAttachment: true,
    recordingGuidance: [
      "Place camera at hip-to-chest height with full head-to-shoe framing.",
      "Keep pre-recorded coach media separate from your own recording.",
      "Speak clearly or include a written cue script alongside the clip.",
    ],
    relatedExerciseIds: ["squat", "plank", "db-curl"],
    relatedAnatomyIds: ["anat-quadriceps", "anat-glute-max", "anat-biceps"],
    rubric: [
      { id: "r2-frame", label: "Framing & visibility", observableStandard: "Full body remains clearly visible from an angle exposing primary joints.", maxPoints: 25 },
      { id: "r2-setup", label: "Concise setup & accuracy", observableStandard: "States exact variation, purpose, and 1–2 accurate setup anchors under 25 seconds.", maxPoints: 25 },
      { id: "r2-exec", label: "Controlled movement demo", observableStandard: "Performs smooth, controlled reps matching the labeled variation.", maxPoints: 25 },
      { id: "r2-sep", label: "Original learner evidence", observableStandard: "Clip clearly shows learner's own demonstration without substituting coach avatar footage.", maxPoints: 25 },
    ],
    passPercent: 75,
    completionRules: "Video upload must complete cleanly before submission enters assessor queue; assessor must publish outcome.",
    revisionPolicy: "Re-record or trim clip and submit linked revision addressing timestamped assessor observations.",
  },
  {
    id: "prac-3-cues",
    courseId: "form-foundations-v1",
    moduleId: "mod-3",
    version: "1.0.0",
    rubricVersion: "1.0.0",
    title: "Practical 3 — Deliver Prioritized Coaching Cues",
    taskSummary:
      "Observe a sample movement error (e.g., squat heels lifting or curl lumbar sway), record or attach a short cueing response prioritizing the single highest-impact external cue, and explain what you would re-observe.",
    objectives: [
      "Triage the highest-impact pattern before minor tweaks.",
      "Use positive, external, non-jargon cueing language.",
      "Describe observable mechanics without fabricating unmeasured angles.",
    ],
    requiredEquipment: ["Audio/video recorder or written cue sheet"],
    evidenceRequirements: "Verified audio/video clip or cueing document + written triage rationale.",
    acceptedMediaKinds: ["video", "audio", "document"],
    requiresMediaAttachment: true,
    recordingGuidance: [
      "State the single pattern you observed first.",
      "Deliver one external cue in 10 words or fewer.",
      "Explain how you will verify whether the cue worked on the next 2 reps.",
    ],
    relatedExerciseIds: ["squat", "db-curl", "reverse-lunge"],
    relatedAnatomyIds: ["anat-ankle-joint", "anat-elbow-joint"],
    rubric: [
      { id: "r3-triage", label: "Root-cause triage", observableStandard: "Selects the highest-priority balance/stability issue first.", maxPoints: 25 },
      { id: "r3-ext", label: "External cue clarity", observableStandard: "Uses concise, actionable external cueing language.", maxPoints: 25 },
      { id: "r3-honest", label: "Objective observation", observableStandard: "Describes visible mechanics without inventing clinical diagnoses or unmeasured angles.", maxPoints: 25 },
      { id: "r3-recheck", label: "Re-observation step", observableStandard: "Defines clear visible sign confirming the cue improved movement.", maxPoints: 25 },
    ],
    passPercent: 75,
    completionRules: "Requires verified evidence attachment and authorized assessor sign-off.",
    revisionPolicy: "Revise cueing script or re-record clip as linked revision.",
  },
  {
    id: "prac-4-adapt",
    courseId: "form-foundations-v1",
    moduleId: "mod-4",
    version: "1.0.0",
    rubricVersion: "1.0.0",
    title: "Practical 4 — Adapt a Sample Exercise & Session",
    taskSummary:
      "Take a standard 45-minute dumbbell session and create both a 20-minute low-impact bodyweight regression and a clear joint-friendly swap for wrist or knee sensitivity.",
    objectives: [
      "Preserve anatomical movement balance when scaling equipment or duration.",
      "Label all adapted variations accurately without hiding substitutions.",
      "Communicate adaptations positively without shaming.",
    ],
    requiredEquipment: ["Document/plan export or recorded walkthrough"],
    evidenceRequirements: "Attached adaptation plan document or video walkthrough + explanation of anatomical equivalence.",
    acceptedMediaKinds: ["document", "video", "audio"],
    requiresMediaAttachment: true,
    recordingGuidance: [
      "Show original block alongside adapted block clearly.",
      "State why each replacement preserves the target muscle/joint intent.",
    ],
    relatedExerciseIds: ["pushup", "squat", "plank", "db-row"],
    relatedAnatomyIds: ["anat-pectorals", "anat-knee-joint", "anat-core-rectus"],
    rubric: [
      { id: "r4-balance", label: "Anatomical equivalence", observableStandard: "Substitutions preserve push/pull/lower/core balance cleanly.", maxPoints: 25 },
      { id: "r4-labels", label: "Accurate variation labeling", observableStandard: "Clearly distinguishes bodyweight, inclined, and loaded variations.", maxPoints: 25 },
      { id: "r4-time", label: "Time & volume realism", observableStandard: "Adapted session realistically fits 20 minutes including warm-up.", maxPoints: 25 },
      { id: "r4-tone", label: "Supportive framing", observableStandard: "Explains regression as smart training, never failure.", maxPoints: 25 },
    ],
    passPercent: 75,
    completionRules: "Assessor verifies rubric criteria >= 75% on verified submission.",
    revisionPolicy: "Submit linked revision with updated swaps and rationale.",
  },
  {
    id: "prac-5-program",
    courseId: "form-foundations-v1",
    moduleId: "mod-6",
    version: "1.0.0",
    rubricVersion: "1.0.0",
    title: "Practical 5 — Design a 4-Week Program for a Supplied Case",
    taskSummary:
      "Build a 4-week training plan draft for Fictional Case #1 (3×30 min/week, bodyweight + 8 kg dumbbells, beginner) including warm-ups, progression rules, Plan B fallback, and pre-approved swaps.",
    objectives: [
      "Match every exercise strictly to the client's confirmed equipment and 30-min budget.",
      "Specify double-progression criteria and RPE/RIR guardrails.",
      "Avoid unsupported assumptions about client readiness or equipment.",
    ],
    requiredEquipment: ["Academy Program Draft export or structured document"],
    evidenceRequirements: "Attached 4-week program document/export + assumption-check notes.",
    acceptedMediaKinds: ["document"],
    requiresMediaAttachment: true,
    recordingGuidance: [
      "Double-check every exercise against the confirmed equipment list.",
      "Include Week 1–4 progression logic and a 15-minute Plan B.",
    ],
    relatedExerciseIds: ["squat", "pushup", "db-row", "rdl", "plank"],
    relatedAnatomyIds: ["anat-quadriceps", "anat-glute-max", "anat-lats", "anat-pectorals"],
    rubric: [
      { id: "r5-fit", label: "Constraint alignment", observableStandard: "Zero unverified equipment; realistic 30-minute session duration.", maxPoints: 25 },
      { id: "r5-bal", label: "Weekly movement balance", observableStandard: "Covers squat/hinge, push, pull, and trunk bracing evenly.", maxPoints: 25 },
      { id: "r5-prog", label: "Safe progression & RPE", observableStandard: "Uses clear rep-window / RPE progression and recovery guardrails.", maxPoints: 25 },
      { id: "r5-planb", label: "Adherence Plan B & swaps", observableStandard: "Includes a realistic minimum-viable fallback and pre-approved swaps.", maxPoints: 25 },
    ],
    passPercent: 75,
    completionRules: "Assessor reviews draft evidence and publishes final rubric outcome.",
    revisionPolicy: "Revise flagged program blocks and submit linked v2.",
  },
  {
    id: "prac-6-session",
    courseId: "form-foundations-v1",
    moduleId: "mod-8",
    version: "1.0.0",
    rubricVersion: "1.0.0",
    title: "Practical 6 — Conduct and Reflect on a Practice Coaching Session",
    taskSummary:
      "Conduct a practice coaching session (live or recorded roleplay), obtain explicit consent before recording, write separate private trainer notes and client-visible feedback, and submit your structured self-reflection.",
    objectives: [
      "Execute check-in, ramp-up, cueing, cool-down, and next-step close cleanly.",
      "Demonstrate explicit recording consent and clean hardware teardown.",
      "Separate private trainer notes from released client-visible feedback.",
    ],
    requiredEquipment: ["Live Coaching Studio or camera/audio recorder", "Session Reflection Template"],
    evidenceRequirements: "Verified session clip or log document + separate private/client-visible notes + reflection.",
    acceptedMediaKinds: ["video", "audio", "document"],
    requiresMediaAttachment: true,
    recordingGuidance: [
      "Confirm explicit consent before recording.",
      "Include your 2-minute opening check-in and closing next-step recap.",
    ],
    relatedExerciseIds: ["squat", "pushup", "plank"],
    relatedAnatomyIds: ["anat-pelvis", "anat-scapula"],
    rubric: [
      { id: "r6-flow", label: "5-part session structure", observableStandard: "Opens with readiness check-in, coaches clearly, closes with next steps.", maxPoints: 25 },
      { id: "r6-consent", label: "Consent & privacy hygiene", observableStandard: "Verifies explicit recording consent and respects client privacy.", maxPoints: 25 },
      { id: "r6-notes", label: "Private vs shared notes", observableStandard: "Clearly separates internal trainer notes from client-visible summary.", maxPoints: 25 },
      { id: "r6-reflect", label: "Honest self-reflection", observableStandard: "Identifies one specific strength and one concrete improvement for next session.", maxPoints: 25 },
    ],
    passPercent: 75,
    completionRules: "Authorized assessor must review evidence and publish 'Requirements Met'.",
    revisionPolicy: "Submit linked revision addressing assessor feedback.",
  },
];

export const PRACTICAL_ASSIGNMENT_BY_ID = new Map(PRACTICAL_ASSIGNMENTS.map((p) => [p.id, p]));
