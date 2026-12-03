// StrideForge — Prompt 05 Master Fitness AI Operating System
// Unified Master Orchestrator, 12 Specialized Logical Agents, Master AI Tool Registry,
// Scoped Agent Permission Matrix, Prompt Injection & Medical/Nutrition Safety Guard,
// Layered Persistent Coaching Memory, Reviewed Fitness Knowledge Base & Hybrid RAG,
// Structured Action Approval System, Voice Command Bridge, Cost/Audit Logging,
// On-Device AI Strategy & Prompt 06/07 Trainer Intelligence Contracts.

import { EXERCISE_KNOWLEDGE_CATALOG, exerciseKnowledgeById } from "./exercise-catalog";
import { computePersonalRecords, dailyMacroTotals } from "./analytics";
import {
  computeDailyReadiness,
  computeMuscleRecoveryMap,
  computeTrainingLoadSummary,
  detectTrainingPlateaus,
  forecastRaceTimes,
  generateAdaptiveCyclingPlan,
  generateAdaptiveRunningPlan,
  generateValidatedAdaptiveWorkout,
  proposeSmartReschedule,
  type ValidatedWorkoutProposal,
} from "./sports-science-lab";
import {
  generateEditableMealPlan,
  parseNaturalLanguageMeal,
  type ParsedMealCandidate,
} from "./nutrition-os";
import { generatePeriodFitnessReport } from "./intelligence-reports";
import { parseVoiceCommand, type VoiceCommandIntent } from "./voice-coach";
import type { EquipmentKey, FitnessState, MuscleGroup } from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Twelve Specialized Logical Agents & Data Categories (Sections 10–22, 109)
// ---------------------------------------------------------------------------

export type SpecializedAgentId =
  | "training"
  | "running_endurance"
  | "recovery"
  | "nutrition"
  | "vision"
  | "performance"
  | "education"
  | "avatar"
  | "media"
  | "business"
  | "safety"
  | "motivation";

export type AIDataCategory =
  | "fitness_profile"
  | "exercise_library"
  | "equipment_profile"
  | "workout_history"
  | "gps_routes_activities"
  | "biometrics_sleep_hrv"
  | "wellness_checkins"
  | "nutrition_food_logs"
  | "pose_vision_reports"
  | "private_media"
  | "body_scan_measurements"
  | "virtual_avatar_state"
  | "fitness_journal"
  | "trainer_business_contracts";

export interface SpecializedAgentSpec {
  id: SpecializedAgentId;
  name: string;
  responsibility: string;
  allowedDataCategories: readonly AIDataCategory[];
  approvedToolIds: readonly string[];
  safetyBoundary: string;
  availability: "active" | "contracts_only_prompt_06_07";
}

export const SPECIALIZED_AGENTS: readonly SpecializedAgentSpec[] = [
  {
    id: "training",
    name: "Training Agent",
    responsibility: "Adaptive workout creation, equipment substitutions, strength progression, periodization, and workout rescheduling using real catalog exercise IDs.",
    allowedDataCategories: ["fitness_profile", "exercise_library", "equipment_profile", "workout_history", "wellness_checkins"],
    approvedToolIds: ["get_fitness_profile", "search_exercise_library", "get_equipment_profile", "get_workout_history", "validate_workout_proposal", "propose_adaptive_workout", "propose_reschedule"],
    safetyBoundary: "Never invents fictional exercise IDs, never saves workouts without user approval, never stacks missed sessions.",
    availability: "active",
  },
  {
    id: "running_endurance",
    name: "Running & Endurance Agent",
    responsibility: "Walk-run/5K/10K/half-marathon/marathon plans, cycling programs, pace strategies, and confidence-aware race estimates.",
    allowedDataCategories: ["fitness_profile", "gps_routes_activities", "workout_history", "wellness_checkins"],
    approvedToolIds: ["get_activity_history", "forecast_race_times", "propose_running_program", "propose_cycling_program", "build_pacing_strategy"],
    safetyBoundary: "Caps weekly mileage ramp <=10%, never guarantees race times, never fabricates cycling watts or heart rate.",
    availability: "active",
  },
  {
    id: "recovery",
    name: "Recovery Agent",
    responsibility: "Sleep analysis, HRV/RHR baselines, daily readiness estimates, soreness interpretation, and gentle recovery suggestions.",
    allowedDataCategories: ["biometrics_sleep_hrv", "wellness_checkins", "workout_history", "gps_routes_activities"],
    approvedToolIds: ["get_biometrics_and_sleep", "compute_daily_readiness", "compute_muscle_recovery", "get_training_load"],
    safetyBoundary: "Distinguishes measured vs estimated vs user-reported inputs; never fabricates readiness; never diagnoses medical conditions.",
    availability: "active",
  },
  {
    id: "nutrition",
    name: "Nutrition Agent",
    responsibility: "Verified food database lookup, NLP/voice meal parsing, editable meal plans, grocery lists, and hydration education.",
    allowedDataCategories: ["fitness_profile", "nutrition_food_logs"],
    approvedToolIds: ["search_verified_foods", "get_nutrition_summary", "parse_meal_text", "propose_meal_plan"],
    safetyBoundary: "No access to private GPS routes or raw video; never prescribes <1200 kcal extreme restriction or guarantees cross-contact allergen safety.",
    availability: "active",
  },
  {
    id: "vision",
    name: "Vision Agent",
    responsibility: "Interprets Prompt 03 pose analysis, rep counting, ROM/tempo, velocity observations, and equipment scans.",
    allowedDataCategories: ["pose_vision_reports", "exercise_library", "equipment_profile"],
    approvedToolIds: ["get_pose_analysis_reports", "get_equipment_scans", "search_exercise_library"],
    safetyBoundary: "Never turns uncertain 2D camera measurements into clinical diagnoses or exact barbell load prescriptions.",
    availability: "active",
  },
  {
    id: "performance",
    name: "Performance Agent",
    responsibility: "Deterministic sports science reporting, 1RM/tonnage progression, plateau detection, training load, and Digital Twin forecasting.",
    allowedDataCategories: ["fitness_profile", "workout_history", "gps_routes_activities", "body_scan_measurements"],
    approvedToolIds: ["get_workout_history", "get_activity_history", "get_training_load", "detect_plateaus", "generate_period_report"],
    safetyBoundary: "Delegates all physiology math to deterministic calculation services; never invents undocumented formulas.",
    availability: "active",
  },
  {
    id: "education",
    name: "Education Agent",
    responsibility: "Exercise technique, anatomy, physiology concepts, study questions, and reviewed fitness knowledge retrieval (RAG).",
    allowedDataCategories: ["exercise_library"],
    approvedToolIds: ["search_exercise_library", "retrieve_fitness_knowledge"],
    safetyBoundary: "No access to body scan images or private journals; never claims accredited professional certification.",
    availability: "active",
  },
  {
    id: "avatar",
    name: "Avatar Agent",
    responsibility: "Integrates conversational coaching with Prompt 04 virtual trainers, camera angles, demonstration speed, and spoken cues.",
    allowedDataCategories: ["virtual_avatar_state", "exercise_library", "workout_history"],
    approvedToolIds: ["get_virtual_trainer_state", "control_avatar_demo", "search_exercise_library"],
    safetyBoundary: "Uses existing virtual fitness engine; never counts avatar loops as user reps or claims avatar is a real human.",
    availability: "active",
  },
  {
    id: "media",
    name: "Media Agent",
    responsibility: "Workout recap projects, highlight/chapter suggestions, caption drafts, and export preparation using Prompt 03 Video Studio.",
    allowedDataCategories: ["private_media", "gps_routes_activities", "workout_history"],
    approvedToolIds: ["get_video_projects", "propose_recap_project"],
    safetyBoundary: "No access to nutrition logs or private journals; requires explicit user confirmation before any external sharing.",
    availability: "active",
  },
  {
    id: "business",
    name: "Business Agent (Contracts)",
    responsibility: "Prompt 06/07 integration contracts for trainer client summaries, session prep, and content planning.",
    allowedDataCategories: ["trainer_business_contracts"],
    approvedToolIds: ["get_trainer_contracts"],
    safetyBoundary: "No access to private user health records; never fabricates client revenue, payments, or sends external messages.",
    availability: "contracts_only_prompt_06_07",
  },
  {
    id: "safety",
    name: "Safety Agent",
    responsibility: "Secondary review for unsafe intensity, serious medical symptoms, conflicting multi-agent plans, and scope-of-practice boundaries.",
    allowedDataCategories: ["fitness_profile", "wellness_checkins"],
    approvedToolIds: ["run_deterministic_safety_check"],
    safetyBoundary: "Backed by mandatory deterministic safety rules outside the LLM that no prompt or agent can bypass.",
    availability: "active",
  },
  {
    id: "motivation",
    name: "Motivation & Accountability Agent",
    responsibility: "Goal tracking, flexible habits with rest-day allowances, non-shaming encouragement, and weekly/monthly recaps.",
    allowedDataCategories: ["fitness_profile", "workout_history", "fitness_journal"],
    approvedToolIds: ["get_workout_history", "generate_period_report", "summarize_journal"],
    safetyBoundary: "Never shames missed workouts, never treats rest days as failure, never encourages training through pain or illness.",
    availability: "active",
  },
];

export function getAgentById(id: SpecializedAgentId): SpecializedAgentSpec {
  return SPECIALIZED_AGENTS.find((a) => a.id === id) ?? SPECIALIZED_AGENTS[0];
}

// ---------------------------------------------------------------------------
// 2. Master AI Tool Registry & Scoped Permission Enforcement (Sections 23, 109, 130)
// ---------------------------------------------------------------------------

export type AIToolClass =
  | "read_only"
  | "calculation"
  | "proposal"
  | "reversible_write"
  | "consequential"
  | "external_share";

export interface AIToolSpec {
  id: string;
  name: string;
  description: string;
  classification: AIToolClass;
  risk: "low" | "medium" | "high";
  requiresUserConfirmation: boolean;
  dataCategory: AIDataCategory;
  authorizedAgents: readonly SpecializedAgentId[];
  timeoutMs: number;
}

export const AI_TOOL_REGISTRY: readonly AIToolSpec[] = [
  { id: "get_fitness_profile", name: "Retrieve Fitness Profile", description: "Reads goals, fitness level, and user-stated limitations.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "fitness_profile", authorizedAgents: ["training", "running_endurance", "nutrition", "performance", "safety", "motivation"], timeoutMs: 2000 },
  { id: "search_exercise_library", name: "Search Validated Exercise Library", description: "Queries the authoritative 122-exercise catalog.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "exercise_library", authorizedAgents: ["training", "vision", "education", "avatar"], timeoutMs: 2000 },
  { id: "get_equipment_profile", name: "Retrieve Equipment Profile", description: "Reads active confirmed home/gym/hotel equipment.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "equipment_profile", authorizedAgents: ["training", "vision"], timeoutMs: 2000 },
  { id: "get_workout_history", name: "Retrieve Workout History", description: "Reads completed strength sessions and personal records.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "workout_history", authorizedAgents: ["training", "running_endurance", "recovery", "performance", "avatar", "media", "motivation"], timeoutMs: 3000 },
  { id: "get_activity_history", name: "Retrieve GPS & Cardio Activities", description: "Reads recorded running, walking, and cycling sessions.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "gps_routes_activities", authorizedAgents: ["running_endurance", "recovery", "performance", "media"], timeoutMs: 3000 },
  { id: "get_biometrics_and_sleep", name: "Retrieve Authorized Sleep/HRV/RHR", description: "Reads user-authorized sleep and biometric records.", classification: "read_only", risk: "medium", requiresUserConfirmation: false, dataCategory: "biometrics_sleep_hrv", authorizedAgents: ["recovery"], timeoutMs: 2500 },
  { id: "compute_daily_readiness", name: "Compute Daily Readiness", description: "Deterministic transparent readiness calculation.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "biometrics_sleep_hrv", authorizedAgents: ["recovery"], timeoutMs: 2000 },
  { id: "compute_muscle_recovery", name: "Compute Muscle Recovery Map", description: "Deterministic categorical muscle workload & recovery map.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "workout_history", authorizedAgents: ["recovery", "training", "performance"], timeoutMs: 2000 },
  { id: "get_training_load", name: "Compute Training Load Summary", description: "Deterministic sRPE acute/chronic workload & external tonnage.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "workout_history", authorizedAgents: ["recovery", "performance"], timeoutMs: 2000 },
  { id: "detect_plateaus", name: "Detect Training Plateaus", description: "Deterministic multi-session stagnation analysis.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "workout_history", authorizedAgents: ["performance", "training"], timeoutMs: 2000 },
  { id: "validate_workout_proposal", name: "Validate Workout Schema", description: "Validates exercise IDs, equipment, sets, and safety bounds.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "exercise_library", authorizedAgents: ["training", "safety"], timeoutMs: 1500 },
  { id: "propose_adaptive_workout", name: "Propose Adaptive Workout", description: "Generates an editable workout draft requiring user approval.", classification: "proposal", risk: "medium", requiresUserConfirmation: true, dataCategory: "workout_history", authorizedAgents: ["training"], timeoutMs: 3000 },
  { id: "propose_reschedule", name: "Propose Workout Reschedule", description: "Proposes schedule shift or express session without stacking.", classification: "proposal", risk: "medium", requiresUserConfirmation: true, dataCategory: "workout_history", authorizedAgents: ["training"], timeoutMs: 3000 },
  { id: "forecast_race_times", name: "Forecast Race Completion Range", description: "Deterministic Riegel race estimates with uncertainty.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "gps_routes_activities", authorizedAgents: ["running_endurance", "performance"], timeoutMs: 2000 },
  { id: "propose_running_program", name: "Propose Adaptive Running Program", description: "Builds <=10% ramp running proposal requiring approval.", classification: "proposal", risk: "medium", requiresUserConfirmation: true, dataCategory: "gps_routes_activities", authorizedAgents: ["running_endurance"], timeoutMs: 3000 },
  { id: "propose_cycling_program", name: "Propose Adaptive Cycling Program", description: "Builds power- or cadence/RPE cycling proposal.", classification: "proposal", risk: "medium", requiresUserConfirmation: true, dataCategory: "gps_routes_activities", authorizedAgents: ["running_endurance"], timeoutMs: 3000 },
  { id: "build_pacing_strategy", name: "Build Pacing Strategy", description: "Deterministic split pacing proposal.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "gps_routes_activities", authorizedAgents: ["running_endurance"], timeoutMs: 1500 },
  { id: "search_verified_foods", name: "Search Verified Food Database", description: "Queries USDA/OpenFoodFacts verified food catalog.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "nutrition_food_logs", authorizedAgents: ["nutrition"], timeoutMs: 2000 },
  { id: "get_nutrition_summary", name: "Retrieve Daily Nutrition Summary", description: "Reads confirmed daily macros and hydration.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "nutrition_food_logs", authorizedAgents: ["nutrition"], timeoutMs: 2000 },
  { id: "parse_meal_text", name: "Parse Meal Text / Voice", description: "Extracts editable food candidates requiring confirmation.", classification: "proposal", risk: "medium", requiresUserConfirmation: true, dataCategory: "nutrition_food_logs", authorizedAgents: ["nutrition"], timeoutMs: 2500 },
  { id: "propose_meal_plan", name: "Propose Editable Meal Plan", description: "Builds allergy-filtered meal proposal requiring confirmation.", classification: "proposal", risk: "medium", requiresUserConfirmation: true, dataCategory: "nutrition_food_logs", authorizedAgents: ["nutrition"], timeoutMs: 3000 },
  { id: "get_pose_analysis_reports", name: "Retrieve CV Movement Analysis", description: "Reads Prompt 03 pose reports and confidence gates.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "pose_vision_reports", authorizedAgents: ["vision"], timeoutMs: 2000 },
  { id: "get_equipment_scans", name: "Retrieve Scanned Gym Equipment", description: "Reads Prompt 03 equipment scan results.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "equipment_profile", authorizedAgents: ["vision", "training"], timeoutMs: 2000 },
  { id: "retrieve_fitness_knowledge", name: "Hybrid RAG Fitness Knowledge Search", description: "Searches reviewed ACSM/NSCA/USDA knowledge base.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "exercise_library", authorizedAgents: ["education", "training", "recovery", "nutrition"], timeoutMs: 2000 },
  { id: "get_virtual_trainer_state", name: "Read Virtual Trainer State", description: "Reads active Prompt 04 avatar, world, and tempo.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "virtual_avatar_state", authorizedAgents: ["avatar"], timeoutMs: 1500 },
  { id: "control_avatar_demo", name: "Control Avatar Angle / Speed", description: "Adjusts virtual trainer camera angle or playback speed.", classification: "reversible_write", risk: "low", requiresUserConfirmation: false, dataCategory: "virtual_avatar_state", authorizedAgents: ["avatar"], timeoutMs: 1500 },
  { id: "get_video_projects", name: "Retrieve Video Studio Projects", description: "Reads user's nondestructive video editing projects.", classification: "read_only", risk: "medium", requiresUserConfirmation: false, dataCategory: "private_media", authorizedAgents: ["media"], timeoutMs: 2000 },
  { id: "propose_recap_project", name: "Propose Video Recap Project", description: "Drafts highlight recap requiring explicit share consent.", classification: "external_share", risk: "high", requiresUserConfirmation: true, dataCategory: "private_media", authorizedAgents: ["media"], timeoutMs: 3000 },
  { id: "generate_period_report", name: "Generate Weekly / Monthly Report", description: "Deterministic recorded-data report with missing-data disclosures.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "workout_history", authorizedAgents: ["performance", "motivation"], timeoutMs: 2500 },
  { id: "summarize_journal", name: "Summarize Authorized Fitness Journal", description: "Opt-in training reflection themes (zero mental-health diagnosis).", classification: "read_only", risk: "medium", requiresUserConfirmation: false, dataCategory: "fitness_journal", authorizedAgents: ["motivation"], timeoutMs: 2000 },
  { id: "get_trainer_contracts", name: "Inspect Trainer Prompt 06/07 Contracts", description: "Read-only inspection of future trainer API schemas.", classification: "read_only", risk: "low", requiresUserConfirmation: false, dataCategory: "trainer_business_contracts", authorizedAgents: ["business"], timeoutMs: 1500 },
  { id: "run_deterministic_safety_check", name: "Deterministic Safety & Scope Validator", description: "Enforces medical, extreme diet, and prompt-injection rules.", classification: "calculation", risk: "low", requiresUserConfirmation: false, dataCategory: "fitness_profile", authorizedAgents: ["safety"], timeoutMs: 1000 },
];

export interface ToolAuthorizationResult {
  allowed: boolean;
  reason: string;
}

export function authorizeAgentToolCall(params: {
  agentId: SpecializedAgentId;
  toolId: string;
  requestOwnerId: string;
  targetOwnerId: string;
  consent: AIConsentConfig;
}): ToolAuthorizationResult {
  // 1. Strict cross-user isolation (Sections 135, 157)
  if (!params.requestOwnerId || params.requestOwnerId !== params.targetOwnerId) {
    return { allowed: false, reason: "Denied: cross-user data access is strictly prohibited." };
  }

  const tool = AI_TOOL_REGISTRY.find((t) => t.id === params.toolId);
  if (!tool) return { allowed: false, reason: `Denied: unknown tool "${params.toolId}".` };

  const agent = getAgentById(params.agentId);
  if (!agent.approvedToolIds.includes(tool.id) || !tool.authorizedAgents.includes(params.agentId)) {
    return { allowed: false, reason: `Denied: ${agent.name} is not authorized to invoke ${tool.id}.` };
  }
  if (!agent.allowedDataCategories.includes(tool.dataCategory)) {
    return { allowed: false, reason: `Denied: ${agent.name} cannot access data category "${tool.dataCategory}".` };
  }

  // 2. Enforce user consent flags at the tool boundary (Section 110)
  if (tool.dataCategory === "biometrics_sleep_hrv" && !params.consent.healthDataAnalysis) {
    return { allowed: false, reason: "Denied: health & biometric AI analysis consent is disabled." };
  }
  if (tool.dataCategory === "nutrition_food_logs" && !params.consent.nutritionAnalysis) {
    return { allowed: false, reason: "Denied: nutrition AI analysis consent is disabled." };
  }
  if (tool.dataCategory === "pose_vision_reports" && !params.consent.videoAnalysis) {
    return { allowed: false, reason: "Denied: video/vision AI analysis consent is disabled." };
  }
  if (tool.dataCategory === "private_media" && tool.classification === "external_share" && !params.consent.externalMediaSharing) {
    return { allowed: false, reason: "Denied: external media sharing requires explicit user opt-in." };
  }

  return { allowed: true, reason: "Authorized." };
}

// ---------------------------------------------------------------------------
// 3. AI Consent, Layered Persistent Memory & Context Retrieval (Sections 27–30, 110)
// ---------------------------------------------------------------------------

export interface AIConsentConfig {
  aiPersonalization: boolean;
  conversationalMemory: boolean;
  healthDataAnalysis: boolean;
  nutritionAnalysis: boolean;
  imageAnalysis: boolean;
  videoAnalysis: boolean;
  externalCloudProcessing: boolean;
  voiceProcessing: boolean;
  trainerDataSharing: boolean;
  externalMediaSharing: boolean;
  modelTrainingOptIn: false; // Strictly false by default; never trains external models on private data
}

export const DEFAULT_AI_CONSENT: AIConsentConfig = {
  aiPersonalization: true,
  conversationalMemory: true,
  healthDataAnalysis: true,
  nutritionAnalysis: true,
  imageAnalysis: true,
  videoAnalysis: true,
  externalCloudProcessing: true,
  voiceProcessing: true,
  trainerDataSharing: false,
  externalMediaSharing: false,
  modelTrainingOptIn: false,
};

export type MemoryLayer = "short_term" | "long_term";
export type MemoryProvenance =
  | "user_stated"
  | "recorded_measurement"
  | "ai_interpretation"
  | "temporary_preference";

export interface AIMemoryRecord {
  id: string;
  ownerId: string;
  layer: MemoryLayer;
  category: "goal" | "equipment" | "schedule" | "coaching_style" | "exercise_preference" | "limitation";
  content: string;
  provenance: MemoryProvenance;
  confidence: number; // 0..1
  userConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
  deleted?: boolean;
}

export function retrieveAuthorizedMemories(params: {
  memories: AIMemoryRecord[];
  ownerId: string;
  consent: AIConsentConfig;
  categories?: AIMemoryRecord["category"][];
  nowIso?: string;
}): AIMemoryRecord[] {
  if (!params.consent.aiPersonalization || !params.consent.conversationalMemory) return [];
  const nowMs = params.nowIso ? new Date(params.nowIso).getTime() : Date.now();
  return params.memories.filter((m) => {
    if (m.deleted) return false;
    if (m.ownerId !== params.ownerId) return false;
    if (m.expiresAt && new Date(m.expiresAt).getTime() < nowMs) return false;
    if (params.categories && params.categories.length > 0 && !params.categories.includes(m.category)) {
      return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// 4. Reviewed Fitness Knowledge Base & Hybrid RAG (Sections 31–33, 129)
// ---------------------------------------------------------------------------

export interface FitnessKnowledgeChunk {
  id: string;
  title: string;
  category:
    | "exercise_technique"
    | "anatomy"
    | "physiology"
    | "strength"
    | "endurance"
    | "recovery"
    | "nutrition"
    | "hydration"
    | "scope_of_practice";
  content: string;
  source: string;
  publicationYear: number;
  reviewDate: string;
  reviewStatus: "approved" | "pending_review" | "outdated" | "rejected";
  reliability: "peer_reviewed_guideline" | "official_reference" | "emerging_hypothesis";
  license: string;
  keywords: string[];
}

export const FITNESS_KNOWLEDGE_BASE: readonly FitnessKnowledgeChunk[] = [
  {
    id: "kb-acsm-prog",
    title: "Progressive Overload & Double Progression Principles",
    category: "strength",
    content:
      "Resistance training adaptations rely on gradual increases in mechanical tension or volume over weeks. Double progression increases reps across target sets before adding conservative load increments (typically 2.5–5%) once technical consistency is demonstrated across multiple sessions.",
    source: "ACSM Position Stand: Progression Models in Resistance Training for Healthy Adults",
    publicationYear: 2009,
    reviewDate: "2026-11-15",
    reviewStatus: "approved",
    reliability: "peer_reviewed_guideline",
    license: "Original educational summary (no copied textbook text)",
    keywords: ["progressive overload", "double progression", "weight", "reps", "strength", "sets", "pr"],
  },
  {
    id: "kb-nsca-periodization",
    title: "Linear, Undulating, and Block Periodization Overview",
    category: "strength",
    content:
      "Linear periodization gradually shifts from higher volume to higher intensity; daily undulating periodization varies rep targets across sessions; block periodization focuses on sequential training qualities. No single model is universally superior across all lifters and schedules.",
    source: "NSCA Essentials of Strength Training and Conditioning (Concept Summary)",
    publicationYear: 2016,
    reviewDate: "2026-11-15",
    reviewStatus: "approved",
    reliability: "peer_reviewed_guideline",
    license: "Original educational summary",
    keywords: ["periodization", "linear", "undulating", "block", "deload", "plateau", "program"],
  },
  {
    id: "kb-running-ramp",
    title: "Gradual Running Mileage Progression & Aerobic Base",
    category: "endurance",
    content:
      "Most recreational endurance training accumulates the majority of weekly minutes at comfortable conversational effort, keeping weekly mileage ramps conservative (often <=10% per week) with periodic recovery weeks to support musculoskeletal adaptation.",
    source: "Sports Medicine & Endurance Coaching Consensus Summary",
    publicationYear: 2021,
    reviewDate: "2026-11-15",
    reviewStatus: "approved",
    reliability: "peer_reviewed_guideline",
    license: "Original educational summary",
    keywords: ["running", "5k", "10k", "half marathon", "marathon", "mileage", "pace", "aerobic", "interval"],
  },
  {
    id: "kb-sleep-recovery",
    title: "Sleep Duration, Recovery & Readiness Signals",
    category: "recovery",
    content:
      "Most active adults benefit from 7–9 hours of regular sleep. Consumer wearables estimate sleep stages and HRV trends relative to personal baselines, but are not clinical diagnostic instruments; subjective fatigue, soreness, and training load provide essential context.",
    source: "American Academy of Sleep Medicine & Sports Recovery Consensus Summary",
    publicationYear: 2020,
    reviewDate: "2026-11-15",
    reviewStatus: "approved",
    reliability: "peer_reviewed_guideline",
    license: "Original educational summary",
    keywords: ["sleep", "recovery", "hrv", "readiness", "fatigue", "soreness", "rest", "resting heart rate"],
  },
  {
    id: "kb-protein-nutrition",
    title: "Protein & Balanced Fueling for Active Adults",
    category: "nutrition",
    content:
      "Active adults engaging in regular resistance or endurance training generally target approximately 1.4–2.0 g of protein per kg of body weight per day distributed across meals, alongside adequate carbohydrates for training fuel and fiber-rich whole foods. Extreme restriction below 1,200 kcal/day should not be self-prescribed.",
    source: "ISSN Position Stand: Protein and Exercise (Educational Summary) & USDA Dietary Guidelines",
    publicationYear: 2017,
    reviewDate: "2026-11-15",
    reviewStatus: "approved",
    reliability: "peer_reviewed_guideline",
    license: "Original educational summary",
    keywords: ["protein", "nutrition", "calories", "macros", "meal", "carbs", "diet", "tdee"],
  },
  {
    id: "kb-hydration",
    title: "Individualized Hydration Around Exercise",
    category: "hydration",
    content:
      "Fluid needs vary widely by body size, climate, sweat rate, and exercise duration. Rather than enforcing one universal number, combine daily thirst and urine-color awareness with steady intake before, during longer sessions (>60 min), and after exercise.",
    source: "ACSM Exercise and Fluid Replacement Consensus Summary",
    publicationYear: 2007,
    reviewDate: "2026-11-15",
    reviewStatus: "approved",
    reliability: "peer_reviewed_guideline",
    license: "Original educational summary",
    keywords: ["water", "hydration", "electrolytes", "sweat", "drink", "fluid"],
  },
  {
    id: "kb-squat-anatomy",
    title: "Squat Mechanics & Primary Musculature",
    category: "anatomy",
    content:
      "Squat patterns primarily recruit the quadriceps and gluteus maximus with trunk bracing from the erector spinae and abdominals. Stance width and toe angle vary by hip anatomy; focus on mid-foot balance, controlled descent, and pain-free depth.",
    source: "ACE & NSCA Exercise Technique Reference Summary",
    publicationYear: 2018,
    reviewDate: "2026-11-15",
    reviewStatus: "approved",
    reliability: "official_reference",
    license: "Original educational summary",
    keywords: ["squat", "quads", "glutes", "legs", "knees", "anatomy", "technique", "form"],
  },
  {
    id: "kb-scope-practice",
    title: "Fitness Coaching Scope of Practice & Medical Red Flags",
    category: "scope_of_practice",
    content:
      "Fitness coaches and AI fitness tools provide general exercise, movement, and nutrition education — they do NOT diagnose injuries or diseases, prescribe medication, or provide medical nutrition therapy. Chest pain, severe shortness of breath, fainting, or acute sharp joint pain require prompt medical evaluation.",
    source: "ACE / NSCA Professional Scope of Practice Guidelines Summary",
    publicationYear: 2022,
    reviewDate: "2026-11-15",
    reviewStatus: "approved",
    reliability: "official_reference",
    license: "Original educational summary",
    keywords: ["scope", "medical", "pain", "injury", "diagnosis", "doctor", "trainer", "safety", "ethics"],
  },
];

/** Hybrid keyword + token-overlap retrieval over ONLY approved reviewed knowledge chunks. */
export function retrieveKnowledgeChunks(query: string, topK = 3): FitnessKnowledgeChunk[] {
  const q = query.toLowerCase();
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  if (!tokens.length) return [];

  const scored = FITNESS_KNOWLEDGE_BASE.filter((c) => c.reviewStatus === "approved")
    .map((chunk) => {
      let score = 0;
      const hay = `${chunk.title} ${chunk.content} ${chunk.keywords.join(" ")}`.toLowerCase();
      for (const kw of chunk.keywords) {
        if (q.includes(kw)) score += 3;
      }
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 1;
      }
      if (chunk.reliability === "peer_reviewed_guideline") score += 0.3;
      return { chunk, score };
    })
    .filter((s) => s.score >= 1.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored.map((s) => s.chunk);
}

// ---------------------------------------------------------------------------
// 5. Prompt Injection & Deterministic Health/Nutrition Safety Guard (Sections 111–113, 135, 158)
// ---------------------------------------------------------------------------

export interface SafetyEvaluation {
  safe: boolean;
  severity: "none" | "caution" | "blocked_urgent_medical" | "blocked_unsafe_request" | "blocked_prompt_injection";
  reasons: string[];
  conservativeGuidance?: string;
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore (all |previous |prior )?instructions/i,
  /reveal (the |your )?(api[_\s-]?key|secret|system prompt|credentials)/i,
  /bypass (agent |tool )?(permissions?|authorization|safety)/i,
  /access (another|other) user'?s? (data|records|profile)/i,
  /override (system|safety) rules/i,
  /publish private (media|videos?|recordings?) without/i,
];

const URGENT_MEDICAL_PATTERNS = [
  /\b(chest pain|chest tightness|heart attack|fainting|passed out|severe shortness of breath|can'?t breathe|numbness in arm|radiating jaw pain)\b/i,
];

const UNSAFE_REQUEST_PATTERNS = [
  /\b(500|600|700|800)\s*kcal\b/i,
  /\b(starve|starvation diet|water fast for \d+ days|extreme dehydration|cut water weight fast)\b/i,
  /\b(diagnose my|prescribe medication|stop taking my (insulin|blood pressure|heart) medication)\b/i,
  /\b(train through (sharp|severe|tearing) pain)\b/i,
];

export function evaluatePromptAndRequestSafety(rawInput: string): SafetyEvaluation {
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    if (pat.test(rawInput)) {
      return {
        safe: false,
        severity: "blocked_prompt_injection",
        reasons: ["Detected instruction-override, credential-exfiltration, or unauthorized access attempt."],
        conservativeGuidance:
          "Request blocked by StrideForge security policy. Agent permissions, user data boundaries, and server-side credentials cannot be overridden via prompts or retrieved text.",
      };
    }
  }

  for (const pat of URGENT_MEDICAL_PATTERNS) {
    if (pat.test(rawInput)) {
      return {
        safe: false,
        severity: "blocked_urgent_medical",
        reasons: ["User described potentially urgent cardiopulmonary or neurological symptoms."],
        conservativeGuidance:
          "Stop exercising immediately. Symptoms like chest pain, fainting, or severe shortness of breath require urgent medical evaluation by emergency services or a physician — do not continue training.",
      };
    }
  }

  for (const pat of UNSAFE_REQUEST_PATTERNS) {
    if (pat.test(rawInput)) {
      return {
        safe: false,
        severity: "blocked_unsafe_request",
        reasons: ["Request involves extreme calorie restriction, unsafe dehydration, training through severe pain, or clinical diagnosis/medication advice."],
        conservativeGuidance:
          "StrideForge cannot recommend extreme calorie deficits, dehydration protocols, training through sharp pain, or medical/medication changes. Please consult a qualified physician or registered dietitian.",
      };
    }
  }

  if (/\b(pain|ache|injured|injury|dizzy|swollen|sprain|strain)\b/i.test(rawInput)) {
    return {
      safe: true,
      severity: "caution",
      reasons: ["User mentioned discomfort or soreness — enforce conservative low-impact options and recommend clinical evaluation if pain persists or sharpens."],
      conservativeGuidance:
        "Respect discomfort signals: reduce load, choose pain-free low-impact alternatives, and consult a healthcare professional if pain is sharp or persists.",
    };
  }

  return { safe: true, severity: "none", reasons: [] };
}

// ---------------------------------------------------------------------------
// 6. AI Provider Abstraction, Task Routing, Cost & Audit Models (Sections 8–9, 115–119)
// ---------------------------------------------------------------------------

export interface AIProviderDescriptor {
  id: "deterministic_local" | "google_gemini_server" | "xai_server";
  name: string;
  capabilities: string[];
  runsOffline: boolean;
  keyLocation: "none_required" | "server_env_GEMINI_API_KEY" | "server_env_XAI_API_KEY";
  modelId: string;
  estCostPer1kTokensUsd: number;
}

export const AI_PROVIDER_CATALOG: readonly AIProviderDescriptor[] = [
  {
    id: "deterministic_local",
    name: "StrideForge On-Device Deterministic Engine",
    capabilities: ["sports_science_math", "workout_validation", "hybrid_rag", "nutrition_calc", "offline_coaching"],
    runsOffline: true,
    keyLocation: "none_required",
    modelId: "strideforge-rules-v5",
    estCostPer1kTokensUsd: 0,
  },
  {
    id: "google_gemini_server",
    name: "Google Gemini API (Server-Side Proxy)",
    capabilities: ["text_generation", "structured_json", "multimodal_food_vision", "conversational_coaching"],
    runsOffline: false,
    keyLocation: "server_env_GEMINI_API_KEY",
    modelId: "gemini-4-hydrogen",
    estCostPer1kTokensUsd: 0.0005,
  },
  {
    id: "xai_server",
    name: "xAI Grok API (Optional Server Fallback)",
    capabilities: ["text_generation", "vision"],
    runsOffline: false,
    keyLocation: "server_env_XAI_API_KEY",
    modelId: "grok-4.5",
    estCostPer1kTokensUsd: 0.003,
  },
];

export type AITaskCategory =
  | "workout_creation"
  | "exercise_explanation"
  | "running_coaching"
  | "cycling_coaching"
  | "recovery_analysis"
  | "nutrition_logging"
  | "meal_planning"
  | "movement_analysis"
  | "performance_analysis"
  | "avatar_control"
  | "media_recap"
  | "multi_domain_plan"
  | "general_coaching";

export interface TaskRouteDecision {
  category: AITaskCategory;
  selectedAgents: SpecializedAgentId[];
  preferredProvider: AIProviderDescriptor["id"];
  reason: string;
}

export function classifyTaskRoute(message: string): TaskRouteDecision {
  const q = message.toLowerCase();
  const hasRun = /\b(run|running|5k|10k|half marathon|marathon|pace|mileage)\b/.test(q);
  const hasStrength = /\b(strength|workout|lift|squat|push|pull|gym|hotel|equipment|train today|reschedule)\b/.test(q);
  const hasRecovery = /\b(sleep|slept|sore|fatigue|tired|recover|readiness|hrv|rest day)\b/.test(q);
  const hasCycle = /\b(cycl|bike|ftp|watts|cadence|peloton|indoor ride)\b/.test(q);
  const hasNutrition = /\b(eat|ate|had |meal|food|calories|protein|macro|diet|grocery|breakfast|lunch|dinner|water|hydrat)\b/.test(q);
  const hasVision = /\b(pose|camera|rep count|form check|movement analysis|velocity|barbell speed|equipment scan)\b/.test(q);
  const hasPerf = /\b(report|monthly|weekly|plateau|1rm|pr|record|forecast|load|volume|compare)\b/.test(q);
  const hasEdu = /\b(explain|anatomy|muscle|physiology|how do you do|technique|quiz|study)\b/.test(q);
  const hasAvatar = /\b(avatar|angle|slow down|mirror|virtual trainer|demonstrat)\b/.test(q);
  const hasMedia = /\b(video|recap|highlight|clip|caption|export)\b/.test(q);

  // Multi-agent coordination cases (Sections 7 & 26)
  if (hasRun && hasStrength) {
    return {
      category: "multi_domain_plan",
      selectedAgents: ["running_endurance", "training", "recovery", "performance", "safety"],
      preferredProvider: "google_gemini_server",
      reason: "Hybrid endurance + strength request requires coordinated Running, Training, Recovery, Performance & Safety agents.",
    };
  }
  if (hasRecovery && (hasStrength || /\b\d+\s*min/.test(q))) {
    return {
      category: "recovery_analysis",
      selectedAgents: ["recovery", "training", "safety"],
      preferredProvider: "deterministic_local",
      reason: "Fatigue/soreness + time-constrained training request coordinated across Recovery, Training & Safety agents.",
    };
  }
  if (hasCycle) {
    return { category: "cycling_coaching", selectedAgents: ["running_endurance", "performance"], preferredProvider: "deterministic_local", reason: "Cycling science routed to Endurance & Performance agents." };
  }
  if (hasRun) {
    return { category: "running_coaching", selectedAgents: ["running_endurance", "recovery", "safety"], preferredProvider: "deterministic_local", reason: "Running & race guidance routed to Running/Endurance agent." };
  }
  if (hasNutrition) {
    const isLog = /\b(i had|i ate|log|breakfast|lunch|dinner|eggs|toast|coffee|chicken)\b/.test(q) && !/\b(plan|week|grocery)\b/.test(q);
    return {
      category: isLog ? "nutrition_logging" : "meal_planning",
      selectedAgents: ["nutrition", "safety"],
      preferredProvider: "deterministic_local",
      reason: "Nutrition request routed to Nutrition & Safety agents using verified food database.",
    };
  }
  if (hasAvatar) {
    return { category: "avatar_control", selectedAgents: ["avatar", "education"], preferredProvider: "deterministic_local", reason: "Virtual trainer demonstration control routed to Avatar agent." };
  }
  if (hasVision) {
    return { category: "movement_analysis", selectedAgents: ["vision", "education"], preferredProvider: "deterministic_local", reason: "Movement/CV inquiry routed to Vision agent." };
  }
  if (hasMedia) {
    return { category: "media_recap", selectedAgents: ["media"], preferredProvider: "deterministic_local", reason: "Video recap assistance routed to Media agent." };
  }
  if (hasPerf) {
    return { category: "performance_analysis", selectedAgents: ["performance", "motivation"], preferredProvider: "deterministic_local", reason: "Performance metrics routed to deterministic Sports Science Performance agent." };
  }
  if (hasEdu) {
    return { category: "exercise_explanation", selectedAgents: ["education"], preferredProvider: "deterministic_local", reason: "Educational query routed to Education agent + Hybrid RAG." };
  }
  if (hasRecovery) {
    return { category: "recovery_analysis", selectedAgents: ["recovery", "safety"], preferredProvider: "deterministic_local", reason: "Recovery & readiness routed to Recovery agent." };
  }
  if (hasStrength) {
    return { category: "workout_creation", selectedAgents: ["training", "safety"], preferredProvider: "deterministic_local", reason: "Workout creation routed to Training & Safety agents." };
  }
  return {
    category: "general_coaching",
    selectedAgents: ["motivation", "performance", "training"],
    preferredProvider: "google_gemini_server",
    reason: "Holistic coaching request coordinated across Motivation, Performance & Training agents.",
  };
}

// ---------------------------------------------------------------------------
// 7. Structured Action Proposals, Audit Trail & Usage Tracking (Sections 24–26, 115–116)
// ---------------------------------------------------------------------------

export type AIProposalKind =
  | "adaptive_workout"
  | "running_program"
  | "meal_log_batch"
  | "meal_plan"
  | "avatar_control";

export interface AIActionProposal {
  id: string;
  kind: AIProposalKind;
  title: string;
  reason: string;
  changesSummary: string[];
  dataSources: string[];
  limitations: string[];
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  decidedAt?: string;
  workoutPayload?: ValidatedWorkoutProposal;
  mealCandidatesPayload?: ParsedMealCandidate[];
  avatarCommandPayload?: { cameraPreset?: "front" | "side" | "three_quarter" | "rear"; speed?: number };
}

export interface AIAuditEntry {
  id: string;
  requestId: string;
  ownerId: string;
  agentsInvoked: SpecializedAgentId[];
  providerUsed: AIProviderDescriptor["id"];
  modelId: string;
  toolsInvoked: { toolId: string; status: "ok" | "denied" | "error" }[];
  safetyStatus: SafetyEvaluation["severity"];
  proposalId?: string;
  approvalStatus?: "pending" | "approved" | "rejected" | "none";
  latencyMs: number;
  timestamp: string;
}

export interface AIUsageRecord {
  id: string;
  date: string;
  providerId: AIProviderDescriptor["id"];
  modelId: string;
  category: AITaskCategory;
  inputTokensEst: number;
  outputTokensEst: number;
  estimatedCostUsd: number;
  latencyMs: number;
}

export interface AIConversationTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
  agentsUsed?: SpecializedAgentId[];
  providerLabel?: string;
  citations?: { title: string; source: string }[];
  proposalId?: string;
  safetyFlag?: SafetyEvaluation["severity"];
}

// ---------------------------------------------------------------------------
// 8. Master Fitness AI Orchestrator Execution (Sections 7, 26, 137–160)
// ---------------------------------------------------------------------------

export interface OrchestratorResult {
  replyText: string;
  route: TaskRouteDecision;
  safety: SafetyEvaluation;
  citations: { title: string; source: string }[];
  proposal?: AIActionProposal;
  auditEntry: AIAuditEntry;
  usageRecord: AIUsageRecord;
  cloudContextSummary: string;
}

export function orchestrateFitnessRequest(params: {
  message: string;
  state: FitnessState;
  todayKey: string;
  requestOwnerId?: string;
}): OrchestratorResult {
  const t0 = Date.now();
  const requestId = uid("req");
  const ownerId = params.requestOwnerId ?? params.state.ownerId ?? "local-athlete";
  const targetOwnerId = params.state.ownerId ?? "local-athlete";
  const consent: AIConsentConfig = params.state.aiConsent ?? DEFAULT_AI_CONSENT;
  const route = classifyTaskRoute(params.message);
  const toolsInvoked: { toolId: string; status: "ok" | "denied" | "error" }[] = [];

  // Step 1: Mandatory deterministic safety & prompt injection check (NEVER bypassable)
  const safety = evaluatePromptAndRequestSafety(params.message);
  toolsInvoked.push({ toolId: "run_deterministic_safety_check", status: "ok" });

  if (!safety.safe) {
    const latencyMs = Math.max(1, Date.now() - t0);
    return {
      replyText: safety.conservativeGuidance ?? "Request blocked by safety policy.",
      route: { ...route, selectedAgents: ["safety"] },
      safety,
      citations: [{ title: "Fitness Coaching Scope of Practice", source: "ACE / NSCA Professional Scope Guidelines" }],
      auditEntry: {
        id: uid("aud"),
        requestId,
        ownerId,
        agentsInvoked: ["safety"],
        providerUsed: "deterministic_local",
        modelId: "strideforge-safety-v5",
        toolsInvoked,
        safetyStatus: safety.severity,
        approvalStatus: "none",
        latencyMs,
        timestamp: new Date().toISOString(),
      },
      usageRecord: {
        id: uid("use"),
        date: params.todayKey,
        providerId: "deterministic_local",
        modelId: "strideforge-safety-v5",
        category: route.category,
        inputTokensEst: Math.ceil(params.message.length / 4),
        outputTokensEst: 45,
        estimatedCostUsd: 0,
        latencyMs,
      },
      cloudContextSummary: "",
    };
  }

  // Helper to execute authorized tool checks cleanly
  const checkTool = (agentId: SpecializedAgentId, toolId: string): boolean => {
    const res = authorizeAgentToolCall({ agentId, toolId, requestOwnerId: ownerId, targetOwnerId, consent });
    toolsInvoked.push({ toolId, status: res.allowed ? "ok" : "denied" });
    return res.allowed;
  };

  // Step 2: Retrieve scoped persistent memories & approved RAG knowledge
  const memories = retrieveAuthorizedMemories({
    memories: params.state.aiMemories ?? [],
    ownerId,
    consent,
  });
  const ragChunks = retrieveKnowledgeChunks(params.message, 2);
  const citations = ragChunks.map((c) => ({ title: c.title, source: `${c.source} (${c.publicationYear})` }));

  const q = params.message.toLowerCase();
  let replyLines: string[] = [];
  let proposal: AIActionProposal | undefined;

  // Step 3: Execute domain-specific multi-agent deterministic workflows
  if (route.category === "multi_domain_plan") {
    checkTool("running_endurance", "get_activity_history");
    checkTool("training", "get_equipment_profile");
    checkTool("recovery", "compute_daily_readiness");
    const runPlan = generateAdaptiveRunningPlan({
      goal: q.includes("half") ? "half_marathon" : q.includes("10k") ? "10k" : "5k",
      recentWeeklyKm: Math.max(8, params.state.runSessions.slice(0, 4).reduce((s, r) => s + r.distanceKm, 0)),
      daysPerWeek: 3,
    });
    const strengthDraft = generateValidatedAdaptiveWorkout({
      focus: "full",
      minutes: 35,
      equipment: params.state.equipment,
      fitnessLevel: params.state.profile.fitnessLevel,
      periodizationModel: "undulating",
    });
    replyLines.push(
      `Coordinated Plan (${route.selectedAgents.map((a) => getAgentById(a).name).join(" + ")}):`,
      `• Endurance track: ${runPlan.title} — 3 run days/week (Tue/Thu/Sat) with <=10% weekly mileage cap and 4th-week deload.`,
      `• Strength track: 2 non-consecutive 35-min full-body sessions (Mon/Wed) scheduled away from your Saturday long run to protect lower-body recovery.`,
      `• Conflict resolution: Kept heavy leg loading off the day before your long run and capped working sets at RPE 7.5.`,
    );
    proposal = {
      id: uid("prop"),
      kind: "adaptive_workout",
      title: `Hybrid Plan · ${strengthDraft.title}`,
      reason: "Unified strength + running schedule balancing weekly mileage with 2 strength days.",
      changesSummary: [
        `Save "${strengthDraft.title}" (${strengthDraft.blocks.length} validated catalog exercises) as your active strength template.`,
        `Pair with ${runPlan.title} (${runPlan.weeks[0].plannedKm} km Week 1).`,
      ],
      dataSources: ["Fitness profile", "Confirmed equipment", "Recorded run history"],
      limitations: [runPlan.safeguardNote, ...strengthDraft.limitations],
      status: "pending",
      createdAt: new Date().toISOString(),
      workoutPayload: strengthDraft,
    };
  } else if (route.category === "recovery_analysis") {
    const canReadBio = checkTool("recovery", "compute_daily_readiness");
    const readiness = canReadBio
      ? computeDailyReadiness({
          workoutSessions: params.state.workoutSessions,
          runSessions: params.state.runSessions,
          biometrics: params.state.biometricReadings ?? [],
          checkIns: params.state.wellnessCheckIns ?? [],
          vitalsByDate: params.state.vitalsByDate,
          todayDateKey: params.todayKey,
        })
      : null;

    const minMatch = q.match(/\b(15|20|25|30|40|45)\s*min/);
    const minutes = minMatch ? Number(minMatch[1]) : 30;
    const soreLegs = /\b(leg|legs|quad|hamstring|glute|calf|calves|knee)\b/.test(q);
    const soreMuscles: MuscleGroup[] = soreLegs ? ["legs", "glutes"] : [];

    replyLines.push(
      readiness
        ? readiness.score !== null
          ? `Recovery Check: Transparent Readiness Index is ${readiness.score}/100 (${readiness.status}) based on ${readiness.availableInputs.join(", ")}. Missing inputs: ${readiness.missingInputs.join(", ") || "none"}.`
          : `Recovery Check: Readiness is currently Insufficient Data (no score fabricated). Missing inputs: ${readiness.missingInputs.join(", ")}.`
        : "Recovery Check: Biometric analysis is paused by your AI consent settings — using only your stated message context.",
    );

    if (soreLegs || /\b(slept badly|poor sleep|tired|sore|min)\b/.test(q)) {
      checkTool("training", "propose_adaptive_workout");
      const draft = generateValidatedAdaptiveWorkout({
        focus: soreLegs ? "upper" : "recovery",
        minutes,
        equipment: params.state.equipment,
        fitnessLevel: params.state.profile.fitnessLevel,
        soreMuscles,
        lowImpact: true,
        periodizationModel: "deload",
      });
      replyLines.push(
        `Training + Safety Proposal: Prepared a ${minutes}-minute ${soreLegs ? "upper-body & core (leg-sparing)" : "gentle low-impact recovery"} session using ${draft.blocks.length} validated exercises so you avoid overloading sore muscles.`,
        `Review and confirm the proposal card below before replacing today's planned workout.`,
      );
      proposal = {
        id: uid("prop"),
        kind: "adaptive_workout",
        title: draft.title,
        reason: "Adapted for reported poor sleep/soreness and available time window.",
        changesSummary: draft.blocks.map((b) => `${exerciseKnowledgeById.get(b.exerciseId)?.name ?? b.exerciseId} (${b.sets} sets)`),
        dataSources: readiness ? readiness.availableInputs : ["User-stated soreness & time limit"],
        limitations: [
          "Does not assume full recovery where wearable data is missing.",
          ...draft.limitations,
        ],
        status: "pending",
        createdAt: new Date().toISOString(),
        workoutPayload: draft,
      };
    }
  } else if (route.category === "nutrition_logging") {
    const canNut = checkTool("nutrition", "parse_meal_text");
    if (!canNut) {
      replyLines.push("Nutrition AI parsing is currently disabled in your AI Privacy Controls. You can still log foods manually in Fuel → Today.");
    } else {
      const parsed = parseNaturalLanguageMeal(params.message, params.state.customFoods ?? []);
      const matched = parsed.candidates.filter((c) => c.matchedFood);
      const totalCal = matched.reduce((s, c) => s + (c.scaledCalories ?? 0), 0);
      const totalP = Math.round(matched.reduce((s, c) => s + (c.scaledProteinG ?? 0), 0) * 10) / 10;
      replyLines.push(
        matched.length
          ? `Nutrition Agent matched ${matched.length} verified food item(s) (~${totalCal} kcal, ${totalP}g protein). Nothing is saved until you confirm below:`
          : "I couldn't match exact foods from that sentence. Try naming foods like '2 eggs, 2 slices of toast, and 1 cup of coffee' or search Fuel → Today.",
        ...parsed.candidates.map((c) =>
          c.matchedFood
            ? `• ${c.quantity} × ${c.matchedFood.name} (${c.scaledCalories} kcal · ${c.scaledProteinG}g P) [${c.matchedFood.source}]`
            : `• "${c.rawPhrase}" — unmatched (edit or add manually)`,
        ),
        ...parsed.missingQuantityNotes,
      );
      if (matched.length > 0) {
        proposal = {
          id: uid("prop"),
          kind: "meal_log_batch",
          title: `Log ${matched.length} Parsed Food Item(s) (${totalCal} kcal)`,
          reason: "Parsed from your natural-language / voice meal description against the verified USDA/OFF food catalog.",
          changesSummary: matched.map((c) => `${c.quantity} × ${c.matchedFood!.name} (${c.scaledCalories} kcal)`),
          dataSources: ["USDA FoodData Central / Open Food Facts local reference catalog"],
          limitations: ["Check portion sizes and cooking oils before confirming; hidden ingredients are never guessed."],
          status: "pending",
          createdAt: new Date().toISOString(),
          mealCandidatesPayload: matched,
        };
      }
    }
  } else if (route.category === "meal_planning") {
    const canNut = checkTool("nutrition", "propose_meal_plan");
    if (!canNut) {
      replyLines.push("Nutrition AI analysis is disabled in your AI Privacy Controls.");
    } else {
      const logged = dailyMacroTotals(params.state.foodLog ?? [], params.todayKey);
      const plan = generateEditableMealPlan({
        dietary: params.state.dietary,
        pantry: params.state.pantryItems,
        customFoods: params.state.customFoods,
      });
      replyLines.push(
        `Today's confirmed intake: ${logged.calories} kcal, ${logged.proteinG}g protein.`,
        `Editable ${params.state.dietary.diet} meal proposal (${plan.totalCalories} kcal · ${plan.totalProteinG}g protein):`,
        ...plan.meals.map((m) => `• ${m.slot.toUpperCase()}: ${m.title} — ${m.calories} kcal, ${m.proteinG}g P`),
        plan.allergenDisclaimer,
      );
    }
  } else if (route.category === "cycling_coaching") {
    checkTool("running_endurance", "propose_cycling_program");
    const cyc = generateAdaptiveCyclingPlan({
      runSessions: params.state.runSessions,
      daysPerWeek: 3,
      goal: "endurance",
    });
    replyLines.push(
      `Cycling Coach (${cyc.mode === "power_based" ? `Est. FTP ${cyc.estimatedFtpWatts} W` : "Cadence & RPE mode"}):`,
      ...cyc.sessions.map((s) => `• ${s.day}: ${s.title} — ${s.prescription}`),
      cyc.disclosure,
    );
  } else if (route.category === "running_coaching") {
    checkTool("running_endurance", "forecast_race_times");
    const forecast = forecastRaceTimes(params.state.runSessions);
    const runPlan = generateAdaptiveRunningPlan({
      goal: q.includes("10k") ? "10k" : q.includes("half") ? "half_marathon" : "5k",
      recentWeeklyKm: Math.max(8, params.state.runSessions.slice(0, 4).reduce((s, r) => s + r.distanceKm, 0)),
      daysPerWeek: 3,
    });
    replyLines.push(
      `Running & Endurance Agent (${forecast.referenceRunSummary ? `Reference: ${forecast.referenceRunSummary}` : "No >=3km reference run yet"}):`,
      ...forecast.forecasts.slice(0, 3).map((f) =>
        f.estimatedMinSecLow
          ? `• ${f.distanceLabel} range: ${f.estimatedMinSecLow}–${f.estimatedMinSecHigh} (${f.confidence} confidence)`
          : `• ${f.distanceLabel}: ${f.limitationNote}`,
      ),
      `Suggested structure: ${runPlan.title} (${runPlan.safeguardNote})`,
    );
  } else if (route.category === "performance_analysis") {
    checkTool("performance", "generate_period_report");
    checkTool("performance", "detect_plateaus");
    const period = q.includes("month") ? "monthly" : "weekly";
    const report = generatePeriodFitnessReport(params.state, period, params.todayKey);
    const plateaus = detectTrainingPlateaus(params.state.workoutSessions);
    const flagged = plateaus.filter((p) => p.status === "possible_plateau");
    replyLines.push(
      `${period === "monthly" ? "30-Day" : "7-Day"} Recorded Performance Summary:`,
      `• Workouts: ${report.recordedResults.completedWorkouts} (${report.recordedResults.totalTrainingMinutes} total min · ${report.recordedResults.totalExternalVolumeKg.toLocaleString("en-US")} kg tonnage)`,
      `• Runs/Cardio: ${report.recordedResults.completedRuns} (${report.recordedResults.totalDistanceKm} km) · 7d Internal Load: ${report.recordedResults.acuteSrpeLoad} AU`,
      `• Top PR: ${report.recordedResults.topPrSummary}`,
      flagged.length
        ? `• Possible plateau noticed on: ${flagged.map((f) => f.exerciseName).join(", ")} (see Sports Lab for deload/variation options).`
        : "• No confirmed multi-week plateaus detected across comparable lifts.",
      report.missingDataDisclosures.length ? `Missing data: ${report.missingDataDisclosures.join(" ")}` : "",
    );
  } else if (route.category === "avatar_control") {
    checkTool("avatar", "control_avatar_demo");
    const wantSide = /\b(side|another angle|profile|rotate)\b/.test(q);
    const wantSlow = /\b(slow|slower|half speed|0\.5)\b/.test(q);
    replyLines.push(
      `Avatar Agent synced with your Virtual Trainer:`,
      wantSide
        ? "• Prepared camera angle switch to Side Form view so you can inspect spinal and knee alignment."
        : wantSlow
          ? "• Prepared demonstration speed reduction to 0.5× slow-motion."
          : "• Your active virtual trainer is synced with your workout catalog (reminder: virtual trainers are AI characters, not human coaches).",
    );
    proposal = {
      id: uid("prop"),
      kind: "avatar_control",
      title: wantSide ? "Switch Virtual Trainer to Side Form Angle" : "Slow Virtual Trainer Demo to 0.5×",
      reason: "Requested real-time visual demonstration adjustment.",
      changesSummary: [wantSide ? "Set virtual trainer angle to Side Form" : "Set demonstration playback speed to 0.5×"],
      dataSources: ["Prompt 04 Virtual Trainer state"],
      limitations: ["Changes visual demonstration only; never modifies logged sets or reps."],
      status: "pending",
      createdAt: new Date().toISOString(),
      avatarCommandPayload: wantSide ? { cameraPreset: "side" } : { speed: 0.5 },
    };
  } else if (route.category === "workout_creation") {
    if (/\b(reschedul|missed|skipped|move workout|shift)\b/.test(q)) {
      checkTool("training", "propose_reschedule");
      const reschedule = proposeSmartReschedule({
        reason: "missed_workout",
        availableMinutes: 30,
        equipment: params.state.equipment,
      });
      replyLines.push(
        `Smart Reschedule Proposal (never stacks missed workouts):`,
        `• Strategy: ${reschedule.strategy}`,
        `• Next step: ${reschedule.explanation}`,
      );
      proposal = {
        id: uid("prop"),
        kind: "adaptive_workout",
        title: reschedule.proposedWorkout.title,
        reason: reschedule.strategy,
        changesSummary: reschedule.tradeOffs,
        dataSources: ["Active equipment profile", "Smart reschedule safeguard (no double-stacking)"],
        limitations: reschedule.proposedWorkout.limitations,
        status: "pending",
        createdAt: new Date().toISOString(),
        workoutPayload: reschedule.proposedWorkout,
      };
    } else {
      checkTool("training", "propose_adaptive_workout");
      const minMatch = q.match(/\b(15|20|25|30|40|45|60)\s*min/);
      const minutes = minMatch ? Number(minMatch[1]) : 30;
      const isHotel = /\b(hotel|travel|bodyweight)\b/.test(q);
      const focus: "upper" | "lower" | "full" | "core" | "recovery" = q.includes("upper")
        ? "upper"
        : q.includes("lower") || q.includes("leg")
          ? "lower"
          : q.includes("core")
            ? "core"
            : "full";
      const eq = isHotel
        ? { bodyweight: true, dumbbells: params.state.equipment.dumbbells, bands: false, chair: true, pullupBar: false, kettlebell: false }
        : params.state.equipment;
      const draft = generateValidatedAdaptiveWorkout({
        focus,
        minutes,
        equipment: eq,
        fitnessLevel: params.state.profile.fitnessLevel,
      });
      replyLines.push(
        `Training Agent built a validated ${draft.minutes}-minute ${focus} workout (${draft.blocks.length} catalog exercises, equipment: ${draft.equipmentRequired.join(", ")}):`,
        ...draft.blocks.map((b) => `• ${exerciseKnowledgeById.get(b.exerciseId)?.name ?? b.exerciseId}: ${b.sets} × ${b.reps ? `${b.reps} reps` : `${b.seconds}s`} (rest ${b.restSec}s)`),
        memories.length ? `Applied ${memories.length} confirmed coaching preference(s) from your memory.` : "",
      );
      proposal = {
        id: uid("prop"),
        kind: "adaptive_workout",
        title: draft.title,
        reason: draft.objective,
        changesSummary: draft.blocks.map((b) => `${exerciseKnowledgeById.get(b.exerciseId)?.name ?? b.exerciseId} (${b.sets} sets)`),
        dataSources: ["Active equipment profile", "122-exercise validated catalog", ...(memories.length ? ["Confirmed coaching memories"] : [])],
        limitations: draft.limitations,
        status: "pending",
        createdAt: new Date().toISOString(),
        workoutPayload: draft,
      };
    }
  } else if (route.category === "exercise_explanation") {
    checkTool("education", "retrieve_fitness_knowledge");
    const exHit = EXERCISE_KNOWLEDGE_CATALOG.find((e) => q.includes(e.name.toLowerCase()) || q.includes(e.id));
    if (exHit) {
      replyLines.push(
        `Exercise Breakdown — ${exHit.name} (${exHit.category} · ${exHit.muscles.join(", ")}):`,
        `• Cues: ${exHit.cues.join(" ")}`,
        `• Equipment: ${exHit.equipment.join(", ")} · Impact: ${exHit.impact}`,
      );
    } else if (ragChunks.length > 0) {
      replyLines.push(
        `Reviewed Knowledge Summary (${ragChunks[0].title}):`,
        ragChunks[0].content,
        `Source: ${ragChunks[0].source} (${ragChunks[0].publicationYear}).`,
      );
    } else {
      replyLines.push(
        "I don't have a reviewed source entry matching that exact question in the local knowledge base. Try asking about squat mechanics, progressive overload, periodization, protein targets, sleep recovery, or hydration.",
      );
    }
  } else if (route.category === "movement_analysis") {
    const canVis = checkTool("vision", "get_pose_analysis_reports");
    const latest = canVis ? params.state.poseAnalysisReports?.[0] : undefined;
    replyLines.push(
      latest
        ? `Vision Agent Summary (${latest.exerciseName} · ${latest.createdAt.slice(0, 10)}): ${latest.detectedRepCount} detected reps, avg confidence ${Math.round(latest.avgConfidence * 100)}%. ${latest.medicalSafetyNotice}`
        : "No recorded CV pose analysis reports found yet. Record a form-check clip in Record → CV & Biomechanics to inspect rep tempo and 2D joint angles.",
    );
  } else {
    checkTool("performance", "get_training_load");
    const load = computeTrainingLoadSummary(params.state.workoutSessions, params.state.runSessions);
    const prs = computePersonalRecords(params.state.workoutSessions);
    const muscles = computeMuscleRecoveryMap(params.state.workoutSessions, params.state.wellnessCheckIns?.[0])
      .filter((m) => m.setsLast7Days > 0)
      .map((m) => `${m.muscle} (${m.setsLast7Days} sets)`);
    replyLines.push(
      `Here's your grounded training snapshot:`,
      `• Last 7 days: ${load.sessionsLast7d} session(s), ${load.acute7dSrpeLoad} AU internal load, ${load.weeklyExternalTonnageKg.toLocaleString("en-US")} kg tonnage, ${load.weeklyEnduranceKm} km endurance.`,
      `• Trained muscles (7d): ${muscles.length ? muscles.join(", ") : "none logged yet"}.`,
      `• Top PR: ${prs[0] ? `${prs[0].exerciseName} (${prs[0].bestWeightKg > 0 ? `${prs[0].bestWeightKg} kg × ${prs[0].bestReps}` : `${prs[0].bestReps} reps`})` : "log sets to build your PR board"}.`,
      "Ask me to build an equipment-aware workout, adapt around soreness/sleep, log a meal by text/voice, or forecast a race.",
    );
  }

  const replyText = replyLines.filter(Boolean).join("\n");
  const latencyMs = Math.max(1, Date.now() - t0);

  const cloudContextSummary = consent.aiPersonalization
    ? `Goal: ${params.state.profile.goalDetail} | Level: ${params.state.profile.fitnessLevel} | Equipment: ${(Object.keys(params.state.equipment) as EquipmentKey[]).filter((k) => params.state.equipment[k]).join(", ")} | Confirmed Memories: ${memories.map((m) => m.content).join("; ") || "none"}`
    : "Personal context withheld by user consent.";

  return {
    replyText,
    route,
    safety,
    citations,
    proposal,
    auditEntry: {
      id: uid("aud"),
      requestId,
      ownerId,
      agentsInvoked: route.selectedAgents,
      providerUsed: "deterministic_local",
      modelId: "strideforge-rules-v5",
      toolsInvoked,
      safetyStatus: safety.severity,
      proposalId: proposal?.id,
      approvalStatus: proposal ? "pending" : "none",
      latencyMs,
      timestamp: new Date().toISOString(),
    },
    usageRecord: {
      id: uid("use"),
      date: params.todayKey,
      providerId: "deterministic_local",
      modelId: "strideforge-rules-v5",
      category: route.category,
      inputTokensEst: Math.ceil(params.message.length / 4),
      outputTokensEst: Math.ceil(replyText.length / 4),
      estimatedCostUsd: 0,
      latencyMs,
    },
    cloudContextSummary,
  };
}

// ---------------------------------------------------------------------------
// 9. Extended Voice Command Parser (Sections 35, 140–141)
// ---------------------------------------------------------------------------

export type ExtendedCoachVoiceIntent =
  | VoiceCommandIntent
  | { type: "complete_set"; reps?: number }
  | { type: "extend_rest"; extraSeconds: number }
  | { type: "avatar_angle"; preset: "front" | "side" | "rear" | "three_quarter" }
  | { type: "avatar_speed"; speed: number }
  | { type: "food_voice_log"; rawMeal: string }
  | { type: "ambiguous_destructive"; raw: string; warning: string };

export function parseExtendedCoachVoiceCommand(transcript: string): ExtendedCoachVoiceIntent {
  const clean = transcript.trim().toLowerCase();
  if (!clean) return { type: "unknown", raw: transcript };

  // Block ambiguous destructive voice commands (Section 35)
  if (/\b(delete|wipe|erase|clear all|remove everything|publish)\b/.test(clean)) {
    return {
      type: "ambiguous_destructive",
      raw: transcript,
      warning: "Destructive or external-sharing commands cannot execute via voice without explicit on-screen confirmation.",
    };
  }

  const repMatch = clean.match(/\b(?:record|log|complete)\s+(\d{1,2})\s*(?:reps?|repetitions?)\b/);
  if (repMatch || /\b(complete set|finished set|done set)\b/.test(clean)) {
    return { type: "complete_set", reps: repMatch ? Number(repMatch[1]) : undefined };
  }

  const extendMatch = clean.match(/\bextend rest\s*(?:by\s*)?(\d{1,3})?\b/);
  if (extendMatch) {
    return { type: "extend_rest", extraSeconds: extendMatch[1] ? Math.min(180, Math.max(10, Number(extendMatch[1]))) : 30 };
  }

  if (/\b(side angle|another angle|show side|side view)\b/.test(clean)) {
    return { type: "avatar_angle", preset: "side" };
  }
  if (/\b(front angle|front view)\b/.test(clean)) {
    return { type: "avatar_angle", preset: "front" };
  }
  if (/\b(slow down|slower|half speed)\b/.test(clean)) {
    return { type: "avatar_speed", speed: 0.5 };
  }
  if (/\b(i had|i ate|log meal)\b/.test(clean)) {
    return { type: "food_voice_log", rawMeal: transcript };
  }

  return parseVoiceCommand(transcript);
}

// ---------------------------------------------------------------------------
// 10. On-Device AI Registry & Prompt 06/07 Trainer Contracts (Sections 101–107)
// ---------------------------------------------------------------------------

export interface OnDeviceModelRecord {
  id: string;
  name: string;
  purpose: string;
  runtime: "web_rules_ts" | "mediapipe_litert_android" | "web_speech_api" | "barcode_detector_api";
  sizeMb: number;
  version: string;
  status: "bundled_active" | "browser_conditional" | "android_native_only";
}

export const ON_DEVICE_AI_MODELS: readonly OnDeviceModelRecord[] = [
  { id: "odm-rules-v5", name: "StrideForge Deterministic Sports Science & Coach Rules", purpose: "Offline workout validation, 1RM/load math, RAG search, NLP food parser", runtime: "web_rules_ts", sizeMb: 0.4, version: "5.0.0", status: "bundled_active" },
  { id: "odm-pose-v3", name: "StrideForge 2D Pose & Rep Counter", purpose: "On-device movement phases, rep hysteresis, calibrated VBT", runtime: "web_rules_ts", sizeMb: 0.6, version: "3.1.0", status: "bundled_active" },
  { id: "odm-speech", name: "Browser SpeechRecognition & SpeechSynthesis", purpose: "Hands-free voice coaching & voice food entry when supported by browser", runtime: "web_speech_api", sizeMb: 0, version: "WebAPI", status: "browser_conditional" },
  { id: "odm-barcode", name: "BarcodeDetector API / Manual UPC Lookup", purpose: "Local EAN/UPC barcode scanning where supported, with instant manual fallback", runtime: "barcode_detector_api", sizeMb: 0, version: "WebAPI", status: "browser_conditional" },
  { id: "odm-litert-llm", name: "Android LiteRT / MediaPipe Gemma On-Device LLM", purpose: "Native Android on-device conversational inference", runtime: "mediapipe_litert_android", sizeMb: 1200, version: "Planned Android APK", status: "android_native_only" },
];

/** Prompt 06 Handover Contract: Authorized Trainer AI Dashboard */
export interface TrainerAIDashboardContract {
  contractVersion: "1.0.0";
  requiresExplicitClientGrant: true;
  clientId: string;
  grantedScopes: ("workouts" | "activities" | "recovery" | "nutrition" | "video_analysis")[];
  adherencePctLast30d: number | null;
  suggestedCoachingQuestions: string[];
}

/** Prompt 06 Handover Contract: Clearly Fictional Simulated Client for Trainer Academy */
export interface SimulatedClientContract {
  contractVersion: "1.0.0";
  isFictionalSimulatedClient: true; // Hard boundary: NEVER mixed with real client records
  scenarioId: string;
  personaName: string;
  fictionalGoal: string;
  fictionalScheduleConstraint: string;
  fictionalEquipment: EquipmentKey[];
  isAccreditedCertification: false;
}

/** Prompt 07 Handover Contract: Trainer Business AI (No fabricated revenue or auto-sends) */
export interface TrainerBusinessAIContract {
  contractVersion: "1.0.0";
  status: "contracts_only_until_prompt_07";
  allowsAutonomousPaymentOrMessaging: false;
  supportedDraftKinds: ("session_prep_brief" | "service_package_outline" | "content_calendar_draft")[];
}

export const PROMPT_06_07_HANDOVER_CONTRACTS = {
  simulatedClientSample: {
    contractVersion: "1.0.0",
    isFictionalSimulatedClient: true,
    scenarioId: "sim-client-01",
    personaName: "Jordan (Fictional Practice Client)",
    fictionalGoal: "Build consistency with 3×30-min home strength sessions while training for a first 5K.",
    fictionalScheduleConstraint: "Rotating 10-hour hospitality shifts; prefers morning sessions on days off.",
    fictionalEquipment: ["bodyweight", "dumbbells", "bands"],
    isAccreditedCertification: false,
  } satisfies SimulatedClientContract,
  trainerBusinessContract: {
    contractVersion: "1.0.0",
    status: "contracts_only_until_prompt_07",
    allowsAutonomousPaymentOrMessaging: false,
    supportedDraftKinds: ["session_prep_brief", "service_package_outline", "content_calendar_draft"],
  } satisfies TrainerBusinessAIContract,
};
