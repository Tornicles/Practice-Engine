# Prompt 05/08 — Artificial Intelligence Operating System, Specialized Fitness Agents, Sports Science, Adaptive Training, Recovery, Nutrition & Performance Intelligence

**Application**: StrideForge Fitness OS (TanStack Start + React 19 + TypeScript 5.9 + Zustand Offline-First Store)  
**Schema Version**: `v7` (non-destructive upgrade `v6 → v7`)  
**Date**: 2026-12-02  
**Status**: Implemented, Unit-Tested (140/140 passing), Build & Browser Verified

---

## 1. Existing System Audit (Pre-Prompt 05)

Before adding Prompt 05 intelligence capabilities, the existing codebase was audited to preserve every working system from Prompts 01–04 without duplicating stores or breaking existing routes:

- **Existing Exercise & Program Systems (`os/src/lib/exercise-catalog.ts`, `programs-and-sessions.ts`)**: 122 validated exercises, 30 starter programs, equipment profiles, and structured workout builder. *Action*: Reused 1:1 as the sole authoritative exercise catalog for AI adaptive workouts and muscle recovery mapping.
- **Existing Activity & GPS Systems (`os/src/lib/activity-engine.ts`, `sports-intelligence.ts`, `connected-devices.ts`)**: 36 sports, rolling PRs, privacy zones, BLE GATT parsers. *Action*: Reused directly as read-only inputs for training load, race forecasting, VO2 max field estimates, and cycling FTP checks.
- **Existing Camera, Video Studio & CV Systems (`os/src/lib/camera-os.ts`, `video-studio.ts`, `vision-biomechanics.ts`)**: 20-overlay video editor and 2D pose analysis reports. *Action*: Consumed by the Vision Agent and Media Agent via scoped tool boundaries.
- **Existing Virtual Fitness & Digital Twin Systems (`os/src/lib/virtual-avatars.ts`, `virtual-animation-engine.ts`, `virtual-camera-ar-twin.ts`)**: 20 animated 18-bone 3D avatars and training-data-only Digital Twin. *Action*: Synced with the Avatar Agent (angle/speed proposals) and extended with Goal Completion Forecasts, Clearly Labeled Scenario Simulations (`SIMULATION ONLY`), and Personal Fitness Experiments.
- **Existing AI Layer (`os/src/lib/ai.ts`)**: Previously used raw `fetch` to xAI only with a single un-scoped `Chat` UI in `/coach`. *Action*: Upgraded to `@google/genai` (`gemini-4-hydrogen` server-side proxy via `process.env.GEMINI_API_KEY`, `'User-Agent': 'aistudio-build'`, optional `XAI_API_KEY` fallback, and offline-first deterministic Master AI Orchestrator).

---

## 2. Competitive, Technology & Scientific Reference Matrix (40+ Sources)

| Domain | Reference / Standard / Platform | License / Access Model | Key Engineering Takeaway Applied |
|---|---|---|---|
| Strength & 1RM | Epley (1985), Brzycki (1993), Lombardi (1989) | Public scientific equations | Multi-formula 1RM calculator (`computeMultiFormula1RM`) capping Brzycki at `<=10` reps with explicit safety warning. |
| Resistance Progression | ACSM Position Stand: Progression Models in Resistance Training (2009) | Peer-reviewed guideline summary | Conservative double progression (`evaluateProgressiveOverload`) requiring `>=2` sessions; never auto-ramps after 1 session. |
| Periodization | NSCA Essentials of Strength Training & Conditioning (2016) | Concept summary | Linear, undulating, block, deload, and taper templates (`generateValidatedAdaptiveWorkout`). |
| Internal Workload | Foster et al. Session-RPE Method (2001) | Public scientific equation | `sRPE = durationMin × RPE` strictly separated from external lifted tonnage (`computeTrainingLoadSummary`). |
| Workload Ratios | Impellizzeri et al. ACWR Methodological Critiques (2020) | Peer-reviewed critique | Acute 7d vs Chronic 28d workload trend explicitly labeled descriptive only — NEVER presented as validated injury prediction. |
| Endurance Race Math | Riegel Endurance Equation (1981) | Public scientific equation | `T2 = T1 × (D2/D1)^1.06` with distance-gap uncertainty bands; withholds marathon forecasts from `<10 km` runs. |
| Running Progression | Sports Medicine 10% Weekly Ramp Consensus (2021) | Guideline summary | `generateAdaptiveRunningPlan` strictly enforces `<=10%` weekly ramp + 4th-week deload + final taper. |
| Cycling Power | Allen & Coggan Functional Threshold Power (95% 20-min) | Standard cycling formula | `generateAdaptiveCyclingPlan` strictly returns `estimatedFtpWatts: null` when no power meter exists (cadence/RPE fallback). |
| Aerobic Field Est. | Cooper 12-Minute Run Formula (1968) | Public scientific equation | `estimateVo2Max` requires qualified `>=3 km` / `>=12 min` steady run or wearable input; returns `null` otherwise. |
| Velocity-Based Training | Weakley et al. VBT Review (2021) | Peer-reviewed review | `analyzeVelocityMetrics` withholds absolute `m/s` and blocks exact load prescription on uncalibrated video. |
| Sleep & Recovery | American Academy of Sleep Medicine (AASM) Consensus (2020) | Clinical consensus summary | 7–9h adult guidance; consumer wearable stages explicitly labeled estimates, not clinical polysomnography. |
| HRV Methodology | Shaffer & Ginsberg HRV Metrics Overview (2017) | Open-access review | `computeBiometricBaselines` strictly filters to compatible `RMSSD` readings and never mixes `SDNN` into the same baseline. |
| Energy Expenditure | Mifflin-St Jeor Equation (1990) | Public scientific equation | `computeEnergyExpenditureBreakdown` labels BMR/REE/TDEE as estimates and deduplicates imported wearable active kcal. |
| Protein & Fueling | ISSN Position Stand: Protein & Exercise (2017) | Open-access position stand | Balanced fueling targets (`1.4–2.0 g/kg`); hard block on `<1,200 kcal` extreme diet recommendations. |
| Hydration | ACSM Exercise & Fluid Replacement Position Stand (2007) | Consensus summary | Individualized context-aware hydration (`daily`, `pre_workout`, `during_workout`, `post_workout`) rather than rigid universal targets. |
| Nutrition Data | USDA FoodData Central (SR Legacy & Foundation 2024) | Public Domain (CC0) | Authoritative baseline macros & explicit `null` for unmeasured micronutrients (`VERIFIED_FOOD_DATABASE`). |
| Packaged Foods | Open Food Facts (2025) | ODbL open database | Barcode UPC/EAN provenance & community-checked flags alongside custom label entry fallback. |
| Scope of Practice | ACE & NSCA Professional Scope of Practice (2022) | Industry standard | Deterministic safety guard blocks medical diagnoses, medication changes, and urgent cardiopulmonary symptoms. |
| AI SDK | Google GenAI TypeScript SDK (`@google/genai`) | Apache-2.0 | Server-side `gemini-4-hydrogen` proxy with `process.env.GEMINI_API_KEY` (zero browser key exposure). |
| On-Device Android AI | LiteRT / MediaPipe LLM Inference API | Apache-2.0 | Honestly registered in `ON_DEVICE_AI_MODELS` as `android_native_only` (`requires_hardware` on web). |
| Browser Voice & Barcode | Web Speech API (`SpeechRecognition`, `SpeechSynthesis`) & `BarcodeDetector` | W3C Web Standards | Graceful browser capability check with instant text/manual fallbacks and immediate TTS Stop/Mute control. |
| Competitive Benchmarks | Whoop, Oura, Garmin Connect, Strava, MacroFactor, Cronometer, MyFitnessPal, Fitbod, Hevy, Freeletics, Peloton, Zwift, Apple Fitness+, Nike Run Club, Runna, TrainerRoad, Cal AI, Lose It!, RP Hypertrophy, JuggernautAI | Public product reviews | Combined transparent readiness (avoiding black-box scores), zero-fabrication physiology, verified USDA/OFF provenance, human-in-the-loop proposals, and unified single-coach UX. |

---

## 3. Master Fitness AI Operating System Architecture

1. **Single Unified User Experience (`/coach?tab=chat`)**: Users interact with ONE cohesive **AI Coach** (`AiCoachWorkspace`), backed by 12 logical specialized agents coordinated by `orchestrateFitnessRequest` in `/os/src/lib/ai-orchestrator.ts`. Internal sub-views expose **Coach Chat**, **Memory**, **AI Privacy**, and **Agents & Audit**.
2. **12 Specialized Agents & 32-Tool Permission Matrix**:
   - `training`, `running_endurance`, `recovery`, `nutrition`, `vision`, `performance`, `education`, `avatar`, `media`, `business` (Prompt 06/07 contracts only), `safety`, `motivation`.
   - Every tool call passes through `authorizeAgentToolCall`, enforcing (a) strict `requestOwnerId === targetOwnerId` isolation, (b) agent-to-tool allowlist, (c) agent-to-data-category allowlist, and (d) live `AIConsentConfig` flags.
3. **Non-Bypassable Deterministic Safety Guard (`evaluatePromptAndRequestSafety`)**:
   - Blocks prompt injection, instruction overrides, credential exfiltration, cross-user access attempts, urgent medical symptoms (chest pain, fainting, severe dyspnea), extreme starvation diets (`<1,200 kcal`), and training through sharp pain — outside any LLM prompt.
4. **Human-in-the-Loop Action Approval (`AIActionProposal`)**:
   - Adaptive workouts, smart reschedules (which never double-stack missed workouts), parsed NLP meal batches, and avatar camera/speed adjustments are staged in `state.aiProposals` with **Reason**, **Proposed Changes**, **Data Sources**, and **Limitations**. Nothing mutates workouts or food logs until the user clicks **Confirm & Apply** (`decideAiProposal`).
5. **Hybrid Offline-First Provider Strategy**:
   - All sports science math, workout validation, RAG retrieval (`FITNESS_KNOWLEDGE_BASE`), safety checks, and NLP meal parsing run 100% deterministically offline.
   - When `GEMINI_API_KEY` (or optional `XAI_API_KEY`) is configured server-side AND the user consents to `externalCloudProcessing`, general conversational coaching and meal photo recognition enrich responses via TanStack Start `createServerFn` proxies in `/os/src/lib/ai.ts`.

---

## 4. Schema Migration, Persistence & Handover Contracts

- **Schema `v6 → v7` (`os/src/lib/foundation.ts`)**: Non-destructively initializes `aiConsent` (`modelTrainingOptIn: false`), `aiMemories`, `aiConversation`, `aiProposals`, `aiAuditTrail`, `aiUsageRecords`, `biometricReadings`, `wellnessCheckIns`, `customFoods`, `recipes`, `pantryItems`, `groceryList`, `hydrationLog`, `fitnessExperiments`, `fitnessJournal`, and `fitnessHabits`.
- **Feature Registry Updates**: `AI-003` (Unified Multi-Agent AI OS), `SCI-001` (Sports Science & Recovery Lab), and `NUT-001` (Unified Nutrition OS) are `available`; `AI-004` (Cloud Gemini/xAI Enrichment) is `requires_credentials`; `NUT-002` (Native Android MLKit Barcode/Depth & LiteRT LLM) is `requires_hardware`.
- **Prompt 06 & 07 Handover Contracts (`PROMPT_06_07_HANDOVER_CONTRACTS`)**: Typed `TrainerAIDashboardContract` (requires explicit client grants), `SimulatedClientContract` (`isFictionalSimulatedClient: true`, `isAccreditedCertification: false`), and `TrainerBusinessAIContract` (`allowsAutonomousPaymentOrMessaging: false`).
