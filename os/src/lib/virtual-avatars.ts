// StrideForge — Prompt 04 Virtual Fitness OS: Avatar Library, Customization,
// Graphics Capability Profiles, Asset Validation & Offline Delivery Registry.

import { WORKOUT_COMPANIONS } from "./companions";
import type { AppSettings } from "./types";

// ---------------------------------------------------------------------------
// 1. Visual Styles, Personalities, Voices & Graphics Quality Profiles
// ---------------------------------------------------------------------------

export type AvatarVisualStyle =
  | "realistic_3d"
  | "stylized_3d"
  | "athletic_game_3d"
  | "cartoon_3d"
  | "simplified_3d"
  | "minimalist_2d"
  | "accessible_skeletal"
  | "anatomical_muscle";

export const AVATAR_VISUAL_STYLE_LABELS: Record<AvatarVisualStyle, string> = {
  realistic_3d: "Realistic 3D Shaded",
  stylized_3d: "Stylized 3D",
  athletic_game_3d: "Athletic Game 3D",
  cartoon_3d: "Cel / Cartoon 3D",
  simplified_3d: "Simplified Low-LOD",
  minimalist_2d: "Minimalist 2D",
  accessible_skeletal: "Accessible Skeletal",
  anatomical_muscle: "Anatomical Muscle Map",
};

export type AvatarCategory =
  | "personal_trainer"
  | "strength_specialist"
  | "running_coach"
  | "cycling_coach"
  | "yoga_instructor"
  | "pilates_instructor"
  | "mobility_coach"
  | "hiit_instructor"
  | "bodyweight_specialist"
  | "beginner_partner"
  | "athletic_partner"
  | "race_competitor";

export type CoachingPersonalityId =
  | "calm"
  | "energetic"
  | "strict"
  | "technical"
  | "encouraging"
  | "competitive"
  | "beginner_friendly"
  | "educational"
  | "minimal_speaking"
  | "motivational";

export interface CoachingPersonalitySpec {
  id: CoachingPersonalityId;
  label: string;
  description: string;
  cueFrequency: "low" | "moderate" | "high";
  legacyCoachPersona: AppSettings["coachPersona"];
  sampleGreeting: string;
  sampleEncouragement: string;
  sampleRestCue: string;
}

export const COACHING_PERSONALITIES: readonly CoachingPersonalitySpec[] = [
  {
    id: "calm",
    label: "Calm Instructor",
    description: "Steady cadence, breath-centered cues, and low-stress pacing.",
    cueFrequency: "moderate",
    legacyCoachPersona: "steady",
    sampleGreeting: "Welcome in. Move smoothly and stay connected to your breath.",
    sampleEncouragement: "Clean, controlled reps. Keep your shoulders relaxed.",
    sampleRestCue: "Take a full recovery breath and shake out tension before the next set.",
  },
  {
    id: "energetic",
    label: "Energetic Instructor",
    description: "Upbeat studio energy with clear rhythm transitions.",
    cueFrequency: "high",
    legacyCoachPersona: "cheer",
    sampleGreeting: "Great to see you here — let's build momentum one rep at a time!",
    sampleEncouragement: "Strong drive! Keep that crisp rhythm through the finish!",
    sampleRestCue: "Awesome block! Grab a sip of water and reset for the next round.",
  },
  {
    id: "strict",
    label: "Strict Coach",
    description: "Crisp form standards and disciplined timing without shaming.",
    cueFrequency: "moderate",
    legacyCoachPersona: "drill",
    sampleGreeting: "Session is live. Lock in your setup and own every repetition.",
    sampleEncouragement: "Solid mechanics. Maintain full range of motion on the final reps.",
    sampleRestCue: "Rest clock is running. Stay ready for the next set call.",
  },
  {
    id: "technical",
    label: "Technical Instructor",
    description: "Joint-alignment, tempo, and setup-focused coaching cues.",
    cueFrequency: "moderate",
    legacyCoachPersona: "steady",
    sampleGreeting: "Today we prioritize controlled tempo and balanced joint alignment.",
    sampleEncouragement: "Notice how a steady eccentric phase improves positional control.",
    sampleRestCue: "Use this recovery window to review your setup for the upcoming movement.",
  },
  {
    id: "encouraging",
    label: "Encouraging Coach",
    description: "Supportive, confidence-building guidance for steady consistency.",
    cueFrequency: "high",
    legacyCoachPersona: "cheer",
    sampleGreeting: "Showing up is the hardest part — let's make today feel sustainable.",
    sampleEncouragement: "You are holding great form. Every completed set builds progress.",
    sampleRestCue: "Well earned rest. Take the time you need and adjust weight if needed.",
  },
  {
    id: "competitive",
    label: "Competitive Partner",
    description: "Pacing-focused training partner for intervals and virtual races.",
    cueFrequency: "moderate",
    legacyCoachPersona: "drill",
    sampleGreeting: "Locked in beside you. Let's hold target splits together.",
    sampleEncouragement: "Right on pace — stay smooth through the midpoint.",
    sampleRestCue: "Quick reset. Keep legs loose so we hit the next split cleanly.",
  },
  {
    id: "beginner_friendly",
    label: "Beginner-Friendly Trainer",
    description: "Extra setup explanation, accessible scaling, and zero rush.",
    cueFrequency: "high",
    legacyCoachPersona: "steady",
    sampleGreeting: "We will take each move step by step. Pause or modify anytime.",
    sampleEncouragement: "Nice steady movement — comfort and control matter more than speed.",
    sampleRestCue: "Take your full rest and let your breathing settle comfortably.",
  },
  {
    id: "educational",
    label: "Educational Trainer",
    description: "Explains target muscles, movement patterns, and training purpose.",
    cueFrequency: "moderate",
    legacyCoachPersona: "steady",
    sampleGreeting: "Let's walk through the target muscles and movement phases for today.",
    sampleEncouragement: "Feel the primary working muscles control both lowering and lifting.",
    sampleRestCue: "During rest, notice how the previous block prepares your next pattern.",
  },
  {
    id: "minimal_speaking",
    label: "Minimal-Speaking Trainer",
    description: "Short start, halfway, and rest cues only so your music stays primary.",
    cueFrequency: "low",
    legacyCoachPersona: "steady",
    sampleGreeting: "Ready. First exercise starting.",
    sampleEncouragement: "Halfway. Keep form.",
    sampleRestCue: "Rest.",
  },
  {
    id: "motivational",
    label: "Motivational Instructor",
    description: "Goal-anchored reminders tied to your recorded training consistency.",
    cueFrequency: "high",
    legacyCoachPersona: "cheer",
    sampleGreeting: "Another brick in your consistency streak. Let's get to work.",
    sampleEncouragement: "Strong effort — finish this set with the same focus you started with.",
    sampleRestCue: "Breathe deep and reset your focus for the next block.",
  },
];

export interface CharacterVoiceSpec {
  id: string;
  label: string;
  language: string;
  accentLabel: string;
  engine: "web_speech_tts" | "silent_captions";
  pitch: number;
  rate: number;
  isSynthetic: true;
  license: string;
}

export const CHARACTER_VOICES: readonly CharacterVoiceSpec[] = [
  {
    id: "voice-en-steady",
    label: "Steady Studio (Synthetic TTS)",
    language: "en-US",
    accentLabel: "English (US)",
    engine: "web_speech_tts",
    pitch: 1.0,
    rate: 1.0,
    isSynthetic: true,
    license: "OS / Web Speech API Local Synthesis",
  },
  {
    id: "voice-en-energetic",
    label: "Upbeat Tempo (Synthetic TTS)",
    language: "en-US",
    accentLabel: "English (US)",
    engine: "web_speech_tts",
    pitch: 1.12,
    rate: 1.08,
    isSynthetic: true,
    license: "OS / Web Speech API Local Synthesis",
  },
  {
    id: "voice-en-calm",
    label: "Calm Breath Guide (Synthetic TTS)",
    language: "en-GB",
    accentLabel: "English (UK)",
    engine: "web_speech_tts",
    pitch: 0.94,
    rate: 0.9,
    isSynthetic: true,
    license: "OS / Web Speech API Local Synthesis",
  },
  {
    id: "voice-es-coach",
    label: "Entrenador Activo (Synthetic TTS)",
    language: "es-ES",
    accentLabel: "Español",
    engine: "web_speech_tts",
    pitch: 1.0,
    rate: 1.0,
    isSynthetic: true,
    license: "OS / Web Speech API Local Synthesis",
  },
  {
    id: "voice-fr-coach",
    label: "Coach Studio (Synthetic TTS)",
    language: "fr-FR",
    accentLabel: "Français",
    engine: "web_speech_tts",
    pitch: 1.0,
    rate: 0.98,
    isSynthetic: true,
    license: "OS / Web Speech API Local Synthesis",
  },
  {
    id: "voice-captions-only",
    label: "Captions Only (Audio Muted)",
    language: "en-US",
    accentLabel: "Text Subtitles",
    engine: "silent_captions",
    pitch: 1.0,
    rate: 1.0,
    isSynthetic: true,
    license: "StrideForge Original",
  },
];

// ---------------------------------------------------------------------------
// 2. Modular Avatar Appearance, Customization & 20-Character Registry
// ---------------------------------------------------------------------------

export type AvatarHairStyle =
  | "short_fade"
  | "long_braid"
  | "spiky_anime"
  | "curly_bun"
  | "sports_hijab"
  | "short_beard"
  | "high_ponytail"
  | "buzz_cut"
  | "wavy_bob"
  | "locs"
  | "silver_crop";

export type AvatarBodyBuild = "athletic" | "lean" | "broad" | "balanced";
export type AvatarTopStyle = "tee" | "tank" | "long_sleeve" | "track_jacket" | "cycling_jersey";
export type AvatarBottomStyle = "joggers" | "shorts" | "leggings" | "cycling_bib";
export type AvatarAccessoryType = "none" | "headband" | "hand_wraps" | "watch" | "visor" | "cycling_helmet";

export interface AvatarAppearanceConfig {
  skinTone: string;
  hairStyle: AvatarHairStyle;
  hairColor: string;
  bodyBuild: AvatarBodyBuild;
  topStyle: AvatarTopStyle;
  topColor: string;
  topAccent: string;
  bottomStyle: AvatarBottomStyle;
  bottomColor: string;
  bottomStripe: string;
  shoeColor: string;
  shoeSole: string;
  accessory: AvatarAccessoryType;
  hijabColor?: string;
}

export interface VirtualAvatarAsset {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  category: AvatarCategory;
  presentation: "male_presenting" | "female_presenting" | "gender_neutral";
  ageAppearance: "young_adult" | "adult" | "mature_adult";
  defaultVisualStyle: AvatarVisualStyle;
  skeletonStandard: "strideforge-humanoid-18-v1";
  preservedCompanionId?: string;
  conceptArtPath?: string;
  supportedExercisesCount: number; // All 122 catalog exercises supported via shared 18-bone skeleton
  supportedLanguages: string[];
  defaultVoiceId: string;
  defaultPersonalityId: CoachingPersonalityId;
  appearance: AvatarAppearanceConfig;
  assetVersion: string;
  assetLicense: string;
  assetSizeKb: number;
  bundledOffline: boolean;
  isArtificialParticipant: true;
  unlockRequirement?: string;
  nativeGlbStatus: "procedural_3d_kinematic_active" | "requires_native_glb_pipeline";
}

export const VIRTUAL_AVATAR_LIBRARY: readonly VirtualAvatarAsset[] = [
  // --- 1–6: Preserving ALL 6 Prompt 01 Workout Companions with exact colors/outfits/identities ---
  {
    id: "vav-01-strength",
    name: "Marcus · Strength Coach",
    shortLabel: "01 · Strength",
    description: "Realistic 3D-shaded strength specialist preserving Companion 01's charcoal and lime performance kit.",
    category: "strength_specialist",
    presentation: "male_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "realistic_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    preservedCompanionId: WORKOUT_COMPANIONS[0].id,
    conceptArtPath: WORKOUT_COMPANIONS[0].assetPath,
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "es-ES"],
    defaultVoiceId: "voice-en-steady",
    defaultPersonalityId: "technical",
    appearance: {
      skinTone: "#6b4228",
      hairStyle: "short_fade",
      hairColor: "#141619",
      bodyBuild: "broad",
      topStyle: "tee",
      topColor: "#30353b",
      topAccent: "#a3e635",
      bottomStyle: "joggers",
      bottomColor: "#23272c",
      bottomStripe: "#a3e635",
      shoeColor: "#24282e",
      shoeSole: "#a3e635",
      accessory: "watch",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig + Companion 01 Sheet Reference",
    assetSizeKb: 42,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-02-mobility",
    name: "Priya · Mobility Guide",
    shortLabel: "02 · Mobility",
    description: "Stylized 3D mobility coach preserving Companion 02's purple tracksuit and long dark braid.",
    category: "mobility_coach",
    presentation: "female_presenting",
    ageAppearance: "young_adult",
    defaultVisualStyle: "stylized_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    preservedCompanionId: WORKOUT_COMPANIONS[1].id,
    conceptArtPath: WORKOUT_COMPANIONS[1].assetPath,
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "en-GB"],
    defaultVoiceId: "voice-en-calm",
    defaultPersonalityId: "calm",
    appearance: {
      skinTone: "#c68960",
      hairStyle: "long_braid",
      hairColor: "#1c1718",
      bodyBuild: "lean",
      topStyle: "track_jacket",
      topColor: "#8b5cf6",
      topAccent: "#ddd6fe",
      bottomStyle: "leggings",
      bottomColor: "#3b3449",
      bottomStripe: "#a78bfa",
      shoeColor: "#a78bfa",
      shoeSole: "#f5f3ff",
      accessory: "watch",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig + Companion 02 Sheet Reference",
    assetSizeKb: 42,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-03-hiit",
    name: "Kenji · HIIT Instructor",
    shortLabel: "03 · HIIT",
    description: "Cel-shaded sports-anime HIIT specialist preserving Companion 03's red tee and navy joggers.",
    category: "hiit_instructor",
    presentation: "male_presenting",
    ageAppearance: "young_adult",
    defaultVisualStyle: "cartoon_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    preservedCompanionId: WORKOUT_COMPANIONS[2].id,
    conceptArtPath: WORKOUT_COMPANIONS[2].assetPath,
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "es-ES"],
    defaultVoiceId: "voice-en-energetic",
    defaultPersonalityId: "energetic",
    appearance: {
      skinTone: "#efb786",
      hairStyle: "spiky_anime",
      hairColor: "#271b18",
      bodyBuild: "athletic",
      topStyle: "tee",
      topColor: "#c73135",
      topAccent: "#f1f5f9",
      bottomStyle: "joggers",
      bottomColor: "#252e4f",
      bottomStripe: "#e2e8f0",
      shoeColor: "#c73135",
      shoeSole: "#f8fafc",
      accessory: "none",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig + Companion 03 Sheet Reference",
    assetSizeKb: 40,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-04-boxing",
    name: "Maya · Boxing Coach",
    shortLabel: "04 · Boxing",
    description: "Comic/cel-shaded conditioning coach preserving Companion 04's blue tee, curly bun, and black hand wraps.",
    category: "personal_trainer",
    presentation: "female_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "cartoon_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    preservedCompanionId: WORKOUT_COMPANIONS[3].id,
    conceptArtPath: WORKOUT_COMPANIONS[3].assetPath,
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "es-ES"],
    defaultVoiceId: "voice-en-energetic",
    defaultPersonalityId: "strict",
    appearance: {
      skinTone: "#dc9a63",
      hairStyle: "curly_bun",
      hairColor: "#3c2319",
      bodyBuild: "athletic",
      topStyle: "tee",
      topColor: "#2554c7",
      topAccent: "#60a5fa",
      bottomStyle: "joggers",
      bottomColor: "#2e2c2e",
      bottomStripe: "#d4cec3",
      shoeColor: "#eef2f6",
      shoeSole: "#2554c7",
      accessory: "hand_wraps",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig + Companion 04 Sheet Reference",
    assetSizeKb: 40,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-05-functional",
    name: "Amina · Functional Coach",
    shortLabel: "05 · Functional",
    description: "Clean illustrated functional coach preserving Companion 05's teal sports hijab and modest athletic kit.",
    category: "bodyweight_specialist",
    presentation: "female_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "minimalist_2d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    preservedCompanionId: WORKOUT_COMPANIONS[4].id,
    conceptArtPath: WORKOUT_COMPANIONS[4].assetPath,
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "fr-FR"],
    defaultVoiceId: "voice-en-steady",
    defaultPersonalityId: "encouraging",
    appearance: {
      skinTone: "#e39c67",
      hairStyle: "sports_hijab",
      hairColor: "#12262b",
      bodyBuild: "balanced",
      topStyle: "long_sleeve",
      topColor: "#1b3a40",
      topAccent: "#38b2ac",
      bottomStyle: "joggers",
      bottomColor: "#19353b",
      bottomStripe: "#2dd4bf",
      shoeColor: "#17343a",
      shoeSole: "#7ee8db",
      accessory: "none",
      hijabColor: "#137a78",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig + Companion 05 Sheet Reference",
    assetSizeKb: 40,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-06-kettlebell",
    name: "Bjorn · Kettlebell Coach",
    shortLabel: "06 · Kettlebell",
    description: "Low-poly 3D-shaded hinge & kettlebell coach preserving Companion 06's orange shirt and beard.",
    category: "strength_specialist",
    presentation: "male_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "athletic_game_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    preservedCompanionId: WORKOUT_COMPANIONS[5].id,
    conceptArtPath: WORKOUT_COMPANIONS[5].assetPath,
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "en-GB"],
    defaultVoiceId: "voice-en-steady",
    defaultPersonalityId: "motivational",
    appearance: {
      skinTone: "#e0ad89",
      hairStyle: "short_beard",
      hairColor: "#63422b",
      bodyBuild: "broad",
      topStyle: "tee",
      topColor: "#ea580c",
      topAccent: "#fdba74",
      bottomStyle: "joggers",
      bottomColor: "#2e2d2d",
      bottomStripe: "#f97316",
      shoeColor: "#262626",
      shoeSole: "#f97316",
      accessory: "none",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig + Companion 06 Sheet Reference",
    assetSizeKb: 42,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },

  // --- 7–20: Expanded Original Diverse Virtual Trainers, Partners & Competitors ---
  {
    id: "vav-07-running",
    name: "Elena · Marathon Coach",
    shortLabel: "07 · Running",
    description: "Endurance & cadence pacing coach built for outdoor and virtual track intervals.",
    category: "running_coach",
    presentation: "female_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "realistic_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "es-ES"],
    defaultVoiceId: "voice-es-coach",
    defaultPersonalityId: "competitive",
    appearance: {
      skinTone: "#d89c74",
      hairStyle: "high_ponytail",
      hairColor: "#2a1d15",
      bodyBuild: "lean",
      topStyle: "tank",
      topColor: "#0284c7",
      topAccent: "#7dd3fc",
      bottomStyle: "shorts",
      bottomColor: "#0f172a",
      bottomStripe: "#38bdf8",
      shoeColor: "#f59e0b",
      shoeSole: "#ffffff",
      accessory: "visor",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-08-cycling",
    name: "Lucas · Cycling Director",
    shortLabel: "08 · Cycling",
    description: "Power-zone and cadence cycling coach for indoor trainers and mountain climbs.",
    category: "cycling_coach",
    presentation: "male_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "athletic_game_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "fr-FR"],
    defaultVoiceId: "voice-fr-coach",
    defaultPersonalityId: "technical",
    appearance: {
      skinTone: "#eac0a0",
      hairStyle: "short_fade",
      hairColor: "#4b382a",
      bodyBuild: "lean",
      topStyle: "cycling_jersey",
      topColor: "#eab308",
      topAccent: "#18181b",
      bottomStyle: "cycling_bib",
      bottomColor: "#18181b",
      bottomStripe: "#facc15",
      shoeColor: "#f8fafc",
      shoeSole: "#0f172a",
      accessory: "cycling_helmet",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-09-yoga",
    name: "Sora · Yoga Instructor",
    shortLabel: "09 · Yoga",
    description: "Gender-neutral breathwork and mobility flow instructor with gentle pacing.",
    category: "yoga_instructor",
    presentation: "gender_neutral",
    ageAppearance: "young_adult",
    defaultVisualStyle: "stylized_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "en-GB"],
    defaultVoiceId: "voice-en-calm",
    defaultPersonalityId: "calm",
    appearance: {
      skinTone: "#f0c8a8",
      hairStyle: "wavy_bob",
      hairColor: "#1e1b24",
      bodyBuild: "balanced",
      topStyle: "long_sleeve",
      topColor: "#334155",
      topAccent: "#94a3b8",
      bottomStyle: "leggings",
      bottomColor: "#1e293b",
      bottomStripe: "#64748b",
      shoeColor: "#475569",
      shoeSole: "#cbd5e1",
      accessory: "none",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-10-pilates",
    name: "Claire · Pilates Coach",
    shortLabel: "10 · Pilates",
    description: "Core stability and postural alignment specialist with controlled tempo demonstrations.",
    category: "pilates_instructor",
    presentation: "female_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "stylized_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "fr-FR"],
    defaultVoiceId: "voice-en-calm",
    defaultPersonalityId: "educational",
    appearance: {
      skinTone: "#f2ccb0",
      hairStyle: "high_ponytail",
      hairColor: "#7c5838",
      bodyBuild: "lean",
      topStyle: "tank",
      topColor: "#be185d",
      topAccent: "#fbcfe8",
      bottomStyle: "leggings",
      bottomColor: "#312e45",
      bottomStripe: "#f472b6",
      shoeColor: "#e2e8f0",
      shoeSole: "#be185d",
      accessory: "headband",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: false,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-11-beginner",
    name: "Devon · Beginner Partner",
    shortLabel: "11 · Beginner",
    description: "Approachable, zero-intimidation training partner designed for first-time and comeback sessions.",
    category: "beginner_partner",
    presentation: "gender_neutral",
    ageAppearance: "adult",
    defaultVisualStyle: "stylized_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US"],
    defaultVoiceId: "voice-en-steady",
    defaultPersonalityId: "beginner_friendly",
    appearance: {
      skinTone: "#b0734c",
      hairStyle: "locs",
      hairColor: "#1b1411",
      bodyBuild: "balanced",
      topStyle: "tee",
      topColor: "#059669",
      topAccent: "#a7f3d0",
      bottomStyle: "shorts",
      bottomColor: "#1f2937",
      bottomStripe: "#34d399",
      shoeColor: "#111827",
      shoeSole: "#34d399",
      accessory: "watch",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-12-mentor",
    name: "Arthur · Active Longevity",
    shortLabel: "12 · Longevity",
    description: "Mature adult mobility, balance, and joint-friendly strength instructor.",
    category: "personal_trainer",
    presentation: "male_presenting",
    ageAppearance: "mature_adult",
    defaultVisualStyle: "realistic_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "en-GB"],
    defaultVoiceId: "voice-en-calm",
    defaultPersonalityId: "educational",
    appearance: {
      skinTone: "#d4a17e",
      hairStyle: "silver_crop",
      hairColor: "#cbd5e1",
      bodyBuild: "balanced",
      topStyle: "track_jacket",
      topColor: "#1e3a5f",
      topAccent: "#fbbf24",
      bottomStyle: "joggers",
      bottomColor: "#1f2937",
      bottomStripe: "#fbbf24",
      shoeColor: "#374151",
      shoeSole: "#e5e7eb",
      accessory: "watch",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: false,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-13-anatomy",
    name: "Atlas · Anatomical Guide",
    shortLabel: "13 · Anatomy",
    description: "Educational muscle-highlight demonstration figure showing primary and secondary muscle regions.",
    category: "personal_trainer",
    presentation: "gender_neutral",
    ageAppearance: "adult",
    defaultVisualStyle: "anatomical_muscle",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US"],
    defaultVoiceId: "voice-en-steady",
    defaultPersonalityId: "educational",
    appearance: {
      skinTone: "#64748b",
      hairStyle: "buzz_cut",
      hairColor: "#334155",
      bodyBuild: "athletic",
      topStyle: "tank",
      topColor: "#334155",
      topAccent: "#ef4444",
      bottomStyle: "shorts",
      bottomColor: "#1e293b",
      bottomStripe: "#f59e0b",
      shoeColor: "#0f172a",
      shoeSole: "#38bdf8",
      accessory: "none",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 34,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-14-skeletal",
    name: "Vector · Accessible Rig",
    shortLabel: "14 · Skeletal",
    description: "High-contrast simplified skeletal demonstration optimized for accessibility and low-power devices.",
    category: "bodyweight_specialist",
    presentation: "gender_neutral",
    ageAppearance: "adult",
    defaultVisualStyle: "accessible_skeletal",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US"],
    defaultVoiceId: "voice-captions-only",
    defaultPersonalityId: "minimal_speaking",
    appearance: {
      skinTone: "#e2e8f0",
      hairStyle: "buzz_cut",
      hairColor: "#94a3b8",
      bodyBuild: "balanced",
      topStyle: "tee",
      topColor: "#0ea5e9",
      topAccent: "#facc15",
      bottomStyle: "joggers",
      bottomColor: "#0284c7",
      bottomStripe: "#f8fafc",
      shoeColor: "#f8fafc",
      shoeSole: "#0ea5e9",
      accessory: "none",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 24,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-15-sprinter",
    name: "Tunde · Track Pacer",
    shortLabel: "15 · Track Pacer",
    description: "AI track competitor and interval pacer for tempo and speed workouts.",
    category: "race_competitor",
    presentation: "male_presenting",
    ageAppearance: "young_adult",
    defaultVisualStyle: "athletic_game_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US"],
    defaultVoiceId: "voice-en-energetic",
    defaultPersonalityId: "competitive",
    appearance: {
      skinTone: "#593520",
      hairStyle: "short_fade",
      hairColor: "#0f1114",
      bodyBuild: "athletic",
      topStyle: "tank",
      topColor: "#f59e0b",
      topAccent: "#18181b",
      bottomStyle: "shorts",
      bottomColor: "#18181b",
      bottomStripe: "#fbbf24",
      shoeColor: "#f59e0b",
      shoeSole: "#ffffff",
      accessory: "headband",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: false,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-16-climber",
    name: "Hana · Mountain Climber",
    shortLabel: "16 · Trail",
    description: "Trail running and cycling climb specialist for mountain virtual worlds.",
    category: "running_coach",
    presentation: "female_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "realistic_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "en-GB"],
    defaultVoiceId: "voice-en-steady",
    defaultPersonalityId: "motivational",
    appearance: {
      skinTone: "#ebc3a4",
      hairStyle: "wavy_bob",
      hairColor: "#231a16",
      bodyBuild: "lean",
      topStyle: "long_sleeve",
      topColor: "#0f766e",
      topAccent: "#5eead4",
      bottomStyle: "shorts",
      bottomColor: "#1e293b",
      bottomStripe: "#2dd4bf",
      shoeColor: "#14b8a6",
      shoeSole: "#0f172a",
      accessory: "visor",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: false,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-17-partner-a",
    name: "Mateo · Group Partner",
    shortLabel: "17 · Partner A",
    description: "Energetic virtual training partner for synchronized group strength and HIIT classes.",
    category: "athletic_partner",
    presentation: "male_presenting",
    ageAppearance: "young_adult",
    defaultVisualStyle: "stylized_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "es-ES"],
    defaultVoiceId: "voice-es-coach",
    defaultPersonalityId: "encouraging",
    appearance: {
      skinTone: "#cb8f63",
      hairStyle: "short_fade",
      hairColor: "#211814",
      bodyBuild: "athletic",
      topStyle: "tee",
      topColor: "#0891b2",
      topAccent: "#cffafe",
      bottomStyle: "shorts",
      bottomColor: "#1e293b",
      bottomStripe: "#22d3ee",
      shoeColor: "#0e7490",
      shoeSole: "#f8fafc",
      accessory: "watch",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 36,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-18-partner-b",
    name: "Zoe · Group Partner",
    shortLabel: "18 · Partner B",
    description: "Steady-tempo group workout partner with high-contrast studio athletic kit.",
    category: "athletic_partner",
    presentation: "female_presenting",
    ageAppearance: "young_adult",
    defaultVisualStyle: "stylized_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US"],
    defaultVoiceId: "voice-en-energetic",
    defaultPersonalityId: "energetic",
    appearance: {
      skinTone: "#8f5938",
      hairStyle: "curly_bun",
      hairColor: "#140f0d",
      bodyBuild: "athletic",
      topStyle: "tank",
      topColor: "#e11d48",
      topAccent: "#fecdd3",
      bottomStyle: "leggings",
      bottomColor: "#18181b",
      bottomStripe: "#fb7185",
      shoeColor: "#f43f5e",
      shoeSole: "#ffffff",
      accessory: "headband",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 36,
    bundledOffline: true,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-19-peloton-rival",
    name: "Camille · Peloton Rival",
    shortLabel: "19 · Cycling AI",
    description: "AI-controlled endurance cycling competitor for virtual climbs and velodrome races.",
    category: "race_competitor",
    presentation: "female_presenting",
    ageAppearance: "adult",
    defaultVisualStyle: "athletic_game_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US", "fr-FR"],
    defaultVoiceId: "voice-fr-coach",
    defaultPersonalityId: "competitive",
    appearance: {
      skinTone: "#e5b896",
      hairStyle: "high_ponytail",
      hairColor: "#3e271c",
      bodyBuild: "lean",
      topStyle: "cycling_jersey",
      topColor: "#4f46e5",
      topAccent: "#c7d2fe",
      bottomStyle: "cycling_bib",
      bottomColor: "#0f172a",
      bottomStripe: "#818cf8",
      shoeColor: "#eef2ff",
      shoeSole: "#4f46e5",
      accessory: "cycling_helmet",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 38,
    bundledOffline: false,
    isArtificialParticipant: true,
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
  {
    id: "vav-20-calisthenics",
    name: "Jordan · Calisthenics Pro",
    shortLabel: "20 · Calisthenics",
    description: "Bodyweight skill & bar-work specialist focused on clean tempo and strict lockout.",
    category: "bodyweight_specialist",
    presentation: "gender_neutral",
    ageAppearance: "adult",
    defaultVisualStyle: "simplified_3d",
    skeletonStandard: "strideforge-humanoid-18-v1",
    supportedExercisesCount: 122,
    supportedLanguages: ["en-US"],
    defaultVoiceId: "voice-en-steady",
    defaultPersonalityId: "strict",
    appearance: {
      skinTone: "#a46a45",
      hairStyle: "buzz_cut",
      hairColor: "#181513",
      bodyBuild: "athletic",
      topStyle: "tank",
      topColor: "#18181b",
      topAccent: "#f59e0b",
      bottomStyle: "joggers",
      bottomColor: "#27272a",
      bottomStripe: "#f59e0b",
      shoeColor: "#18181b",
      shoeSole: "#f59e0b",
      accessory: "hand_wraps",
    },
    assetVersion: "1.0.0",
    assetLicense: "StrideForge Original Procedural Rig",
    assetSizeKb: 36,
    bundledOffline: false,
    isArtificialParticipant: true,
    unlockRequirement: "Complete 1 virtual workout or unlock in Studio",
    nativeGlbStatus: "procedural_3d_kinematic_active",
  },
];

export interface PersonalAvatarProfile {
  id: string;
  displayName: string;
  baseAvatarId: string;
  visualStyle: AvatarVisualStyle;
  appearance: AvatarAppearanceConfig;
  voiceId: string;
  personalityId: CoachingPersonalityId;
  creationMethod: "manual_customization" | "stylized_personal" | "calibrated_manual_measurements";
  photoReferenceNote?: string;
  updatedAtIso: string;
}

export function createDefaultPersonalAvatar(
  baseId = "vav-03-hiit",
  nowIso = "2026-12-01T08:00:00.000Z",
): PersonalAvatarProfile {
  const base = VIRTUAL_AVATAR_LIBRARY.find((a) => a.id === baseId) ?? VIRTUAL_AVATAR_LIBRARY[0];
  return {
    id: "personal-avatar-primary",
    displayName: "My Athlete Avatar",
    baseAvatarId: base.id,
    visualStyle: base.defaultVisualStyle,
    appearance: { ...base.appearance },
    voiceId: base.defaultVoiceId,
    personalityId: base.defaultPersonalityId,
    creationMethod: "manual_customization",
    updatedAtIso: nowIso,
  };
}

export function getVirtualAvatarById(id: string): VirtualAvatarAsset {
  return VIRTUAL_AVATAR_LIBRARY.find((a) => a.id === id) ?? VIRTUAL_AVATAR_LIBRARY[0];
}

// ---------------------------------------------------------------------------
// 3. Device Graphics Capabilities & Adaptive Quality Profiles (Sections 8, 19, 119–123)
// ---------------------------------------------------------------------------

export type GraphicsQualityProfileId =
  | "low"
  | "medium"
  | "high"
  | "ultra"
  | "battery_saver"
  | "accessible_simplified";

export interface GraphicsQualityConfig {
  profile: GraphicsQualityProfileId;
  label: string;
  targetFps: 24 | 30 | 60;
  lodLevel: "high" | "medium" | "low" | "skeletal_2d";
  maxVisibleGroupAvatars: number;
  enableShadows: boolean;
  enableEnvironmentEffects: boolean;
  pixelRatioCap: number;
  reducedMotionSafe: boolean;
  description: string;
}

export const GRAPHICS_QUALITY_PROFILES: Record<GraphicsQualityProfileId, GraphicsQualityConfig> = {
  low: {
    profile: "low",
    label: "Low (Compatibility)",
    targetFps: 30,
    lodLevel: "low",
    maxVisibleGroupAvatars: 2,
    enableShadows: false,
    enableEnvironmentEffects: false,
    pixelRatioCap: 1,
    reducedMotionSafe: false,
    description: "Minimal fill rate for entry-level Android phones; preserves workout timers.",
  },
  medium: {
    profile: "medium",
    label: "Medium (Balanced)",
    targetFps: 30,
    lodLevel: "medium",
    maxVisibleGroupAvatars: 4,
    enableShadows: true,
    enableEnvironmentEffects: true,
    pixelRatioCap: 1.5,
    reducedMotionSafe: false,
    description: "Balanced 3D-projected shading, ground shadows, and up to 4 group participants.",
  },
  high: {
    profile: "high",
    label: "High (Studio Crisp)",
    targetFps: 60,
    lodLevel: "high",
    maxVisibleGroupAvatars: 6,
    enableShadows: true,
    enableEnvironmentEffects: true,
    pixelRatioCap: 2,
    reducedMotionSafe: false,
    description: "Full limb shading, dynamic floor lighting, and up to 6 synchronized avatars.",
  },
  ultra: {
    profile: "ultra",
    label: "Ultra (High Refresh)",
    targetFps: 60,
    lodLevel: "high",
    maxVisibleGroupAvatars: 8,
    enableShadows: true,
    enableEnvironmentEffects: true,
    pixelRatioCap: 2,
    reducedMotionSafe: false,
    description: "Maximum detail for modern hardware GPUs with crisp retina canvas scaling.",
  },
  battery_saver: {
    profile: "battery_saver",
    label: "Battery Saver",
    targetFps: 24,
    lodLevel: "low",
    maxVisibleGroupAvatars: 1,
    enableShadows: false,
    enableEnvironmentEffects: false,
    pixelRatioCap: 1,
    reducedMotionSafe: false,
    description: "Caps frame pacing at 24fps and disables extra effects for long sessions.",
  },
  accessible_simplified: {
    profile: "accessible_simplified",
    label: "Accessible Simplified",
    targetFps: 24,
    lodLevel: "skeletal_2d",
    maxVisibleGroupAvatars: 1,
    enableShadows: false,
    enableEnvironmentEffects: false,
    pixelRatioCap: 1.5,
    reducedMotionSafe: true,
    description: "High-contrast skeletal display with reduced motion support and zero distracting effects.",
  },
};

export interface DeviceRenderingCapability {
  hardwareConcurrency: number;
  deviceMemoryGb: number | null;
  devicePixelRatio: number;
  hasCanvas2d: boolean;
  hasWebGl2: boolean;
  gpuRenderer: string;
  isSoftwareRenderer: boolean;
  prefersReducedMotion: boolean;
  hasWebXrAr: boolean;
  recommendedProfile: GraphicsQualityProfileId;
  nativeAndroidNote: string;
}

export function detectDeviceRenderingCapabilities(): DeviceRenderingCapability {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      hardwareConcurrency: 4,
      deviceMemoryGb: null,
      devicePixelRatio: 1,
      hasCanvas2d: true,
      hasWebGl2: false,
      gpuRenderer: "SSR / Node Runtime",
      isSoftwareRenderer: true,
      prefersReducedMotion: false,
      hasWebXrAr: false,
      recommendedProfile: "medium",
      nativeAndroidNote: "Native Android Filament/SceneView + ARCore require physical Android hardware.",
    };
  }

  const nav = navigator as Navigator & { deviceMemory?: number; xr?: unknown };
  const cores = navigator.hardwareConcurrency || 4;
  const mem = typeof nav.deviceMemory === "number" ? nav.deviceMemory : null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  let hasWebGl2 = false;
  let gpuRenderer = "Unavailable";
  let isSoftware = true;

  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2");
    if (gl) {
      hasWebGl2 = true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      gpuRenderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuRenderer);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    hasWebGl2 = false;
  }

  let recommendedProfile: GraphicsQualityProfileId = "medium";
  if (reduced) {
    recommendedProfile = "accessible_simplified";
  } else if (isSoftware || (mem !== null && mem <= 2) || cores <= 2) {
    recommendedProfile = "low";
  } else if (cores >= 8 && (mem === null || mem >= 8)) {
    recommendedProfile = "high";
  }

  return {
    hardwareConcurrency: cores,
    deviceMemoryGb: mem,
    devicePixelRatio: dpr,
    hasCanvas2d: true,
    hasWebGl2,
    gpuRenderer,
    isSoftwareRenderer: isSoftware,
    prefersReducedMotion: reduced,
    hasWebXrAr: Boolean(nav.xr),
    recommendedProfile,
    nativeAndroidNote:
      "Procedural 3D-projected Canvas2D rig runs smoothly without GPU lockups; native Android Filament/SceneView .glb & ARCore depth require physical Android hardware.",
  };
}

export function adaptGraphicsForThermalAndBattery(params: {
  requested: GraphicsQualityProfileId;
  batteryPct: number;
  thermalLevel: "nominal" | "moderate" | "severe";
  cameraAndCvActive: boolean;
}): { effective: GraphicsQualityProfileId; warning: string | null } {
  if (params.requested === "accessible_simplified") {
    return { effective: "accessible_simplified", warning: null };
  }
  if (params.thermalLevel === "severe" || params.batteryPct <= 15) {
    return {
      effective: "battery_saver",
      warning:
        "Thermal or low-battery protection active: stepped graphics down to Battery Saver (24fps) to protect your workout session.",
    };
  }
  if (params.thermalLevel === "moderate" || (params.cameraAndCvActive && params.requested === "ultra")) {
    return {
      effective: "medium",
      warning:
        "Combined camera/CV or moderate thermal load detected: capped rendering to Medium so tracking stays responsive.",
    };
  }
  return { effective: params.requested, warning: null };
}

// ---------------------------------------------------------------------------
// 4. Asset Validation & Security Pipeline (Sections 20, 21, 112)
// ---------------------------------------------------------------------------

export interface AvatarAssetValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  integrityHash: string;
}

const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function validateAvatarAsset(asset: Partial<VirtualAvatarAsset>): AvatarAssetValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!asset.id || !/^[a-z0-9_-]{3,48}$/i.test(asset.id)) {
    errors.push("Invalid or missing asset identifier.");
  }
  if (!asset.name || asset.name.trim().length < 2) {
    errors.push("Asset name is required.");
  }
  if (asset.skeletonStandard !== "strideforge-humanoid-18-v1") {
    errors.push("Unsupported skeleton standard; must conform to strideforge-humanoid-18-v1.");
  }
  if (!asset.assetLicense || asset.assetLicense.trim().length < 5) {
    errors.push("Missing license metadata; unlicensed assets are rejected.");
  }
  if (asset.conceptArtPath && /javascript:|data:text\/html|<script/i.test(asset.conceptArtPath)) {
    errors.push("Unsafe script reference rejected in asset path.");
  }
  if (asset.appearance) {
    const hexFields: [string, string][] = [
      ["skinTone", asset.appearance.skinTone],
      ["topColor", asset.appearance.topColor],
      ["bottomColor", asset.appearance.bottomColor],
      ["shoeColor", asset.appearance.shoeColor],
    ];
    for (const [k, v] of hexFields) {
      if (!SAFE_HEX_RE.test(v)) errors.push(`Invalid color hex for ${k}.`);
    }
  } else {
    errors.push("Missing modular appearance specification.");
  }

  if (asset.assetSizeKb && asset.assetSizeKb > 15_000) {
    warnings.push("Asset exceeds 15 MB mobile download budget.");
  }

  // Deterministic lightweight checksum for local integrity verification
  const payload = `${asset.id ?? ""}|${asset.assetVersion ?? ""}|${asset.skeletonStandard ?? ""}|${asset.assetLicense ?? ""}`;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const integrityHash = `fnv1a-${(hash >>> 0).toString(16).padStart(8, "0")}`;

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    integrityHash,
  };
}

export interface VirtualAssetDownloadRecord {
  assetId: string;
  kind: "avatar" | "environment" | "animation_pack";
  name: string;
  version: string;
  sizeKb: number;
  status: "bundled" | "downloaded" | "downloading" | "cancelled" | "failed";
  progressPct: number;
  integrityHash: string;
  updatedAtIso: string;
}

export const ASSET_LICENSE_INVENTORY: readonly {
  assetGroup: string;
  license: string;
  commercialUse: string;
  modificationRights: string;
  redistributionNotes: string;
}[] = [
  {
    assetGroup: "StrideForge 20-Character Procedural 18-Bone Avatar Rigs",
    license: "StrideForge Original (Proprietary First-Party)",
    commercialUse: "Permitted within StrideForge",
    modificationRights: "Full internal rights",
    redistributionNotes: "Zero third-party copyrighted meshes or scraped textures.",
  },
  {
    assetGroup: "Prompt 01 Six-Style Companion Concept Sheet & Cutouts",
    license: "User-Provided Project Concept Art",
    commercialUse: "Project-authorized",
    modificationRights: "Preserved intact without distortion",
    redistributionNotes: "Used faithfully as character design reference for avatars 01–06.",
  },
  {
    assetGroup: "122-Exercise Kinematic Motion & Phase Definitions",
    license: "StrideForge Original (CC-BY-4.0 Compatible Schema)",
    commercialUse: "Permitted",
    modificationRights: "Full",
    redistributionNotes: "Mathematically synthesized forward-kinematic keyframes.",
  },
  {
    assetGroup: "12 Virtual Fitness Environments (Procedural Perspective Scenes)",
    license: "StrideForge Original",
    commercialUse: "Permitted",
    modificationRights: "Full",
    redistributionNotes: "100% procedural Canvas2D geometry & lighting; zero copied game worlds.",
  },
  {
    assetGroup: "Synthetic Coaching Voices",
    license: "OS / Browser Web Speech API Local Synthesis",
    commercialUse: "Permitted per OS terms",
    modificationRights: "Pitch/rate only",
    redistributionNotes: "Zero unauthorized cloned human voices.",
  },
];
