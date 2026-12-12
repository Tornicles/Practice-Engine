// FORM / StrideForge — Exact Human Coach Identity & Motion Asset Registry
// Strict truthfulness guarantees:
// 1. Six documented human coaches (Nova, Atlas, Kai, Maya, Jade, Orion) using their approved portraits.
// 2. Motion resolution requires an exact match of (coachId, identityVersion, exerciseId, variantId, viewId).
// 3. NEVER substitutes another coach, another exercise, another equipment variation, an older 3D model,
//    or a stretched/bouncing still portrait while claiming "animation playing".
// 4. Video playback NEVER creates, increments, or mutates user workout reps, sets, or history.

export type HumanCoachId = "nova" | "atlas" | "kai" | "maya" | "jade" | "orion";

export type CoreMotionExerciseId = "squat" | "curl" | "plank";

export type MotionViewId = "front" | "side" | "three_quarter";

export type CoverageStatus =
  | "implemented_verified"
  | "implemented_unverified"
  | "missing_media"
  | "missing_integration"
  | "blocked";

export interface HumanCoachIdentityReference {
  id: HumanCoachId;
  name: string;
  identityVersion: string;
  specialty: string;
  coachingStyle: string;
  accentColor: string;
  bio: string;
  sheetSlot: number;
  sheetPanel: string;
  portraitSrc: string;
  faceSrc: string;
  referenceSheetSrc: string;
  visualSpec: {
    faceAndSkin: string;
    hairstyle: string;
    proportions: string;
    clothing: string;
    accessories: string;
  };
}

export interface CoachMotionSource {
  src: string;
  type: "video/mp4" | "video/webm";
  bytes?: number;
}

export interface CoachMotionCapabilities {
  playPause: boolean;
  seek: boolean;
  freeOrbit: boolean;
  loop: boolean;
  availableViews: MotionViewId[];
}

export interface CoachMotionProvenance {
  reviewed: boolean;
  sourceKind: "generated-video" | "recorded-video" | "rigged-3d";
  sourcePortraitId: string;
  referenceFile: string;
  referencePanel: string;
  provider: string;
  generationId?: string;
  videoAssetId?: string;
  reviewOutcome: string;
  deliveryConversion: string;
  sha256: string;
}

export interface CoachMotionAsset {
  id: string;
  legacyId?: string;
  coachId: HumanCoachId;
  identityVersion: string;
  exerciseId: string;
  variantId: string;
  viewId: MotionViewId;
  kind: "video";
  ready: boolean;
  label: string;
  presentationNote: string;
  sources: readonly CoachMotionSource[];
  poster: string;
  durationSeconds: number;
  loopStartSeconds: number;
  loopEndSeconds: number | null;
  loopable: boolean;
  loop: boolean;
  width: number;
  height: number;
  frameRate: number;
  capabilities: CoachMotionCapabilities;
  provenance: CoachMotionProvenance;
}

export interface CoachMotionManifest {
  schemaVersion: 1;
  registryVersion: string;
  assets: readonly CoachMotionAsset[];
}

export interface CoachMotionTarget {
  coachId: HumanCoachId;
  identityVersion: string;
  exerciseId: string;
  variantId: string;
  viewId: MotionViewId;
}

export interface MotionResolutionResult {
  available: boolean;
  target: CoachMotionTarget;
  asset: CoachMotionAsset | null;
  alternateReviewedVariants: CoachMotionAsset[];
  reason: string | null;
}

export interface CoreExerciseDefinition {
  id: CoreMotionExerciseId;
  name: string;
  catalogExerciseIds: string[];
  standardVariantId: string;
  standardVariantLabel: string;
  muscle: string;
  equipment: string;
  cues: string[];
  isTimedHold?: boolean;
}

export interface CoverageMatrixEntry {
  coachId: HumanCoachId;
  coachName: string;
  identityVersion: string;
  exerciseId: CoreMotionExerciseId;
  exerciseName: string;
  variantId: string;
  variantLabel: string;
  viewId: MotionViewId;
  status: CoverageStatus;
  assetId: string | null;
  detail: string;
}

export interface RealPersonReferenceVideo {
  id: string;
  displayTitle: string;
  exerciseId: string;
  src: string;
  poster: string;
  durationSeconds: number;
  width: number;
  height: number;
  codec: string;
  bytes: number;
  author: string;
  license: string;
  licenseUrl: string;
  sha256: string;
  note: string;
}

export const HUMAN_COACHES: readonly HumanCoachIdentityReference[] = Object.freeze([
  {
    id: "nova",
    name: "Nova",
    identityVersion: "nova-v1",
    specialty: "Strength & confidence",
    coachingStyle: "Encouraging",
    accentColor: "#ccff5f",
    bio: "A calm, focused training partner for building a consistent strength routine.",
    sheetSlot: 0,
    sheetPanel: "upper-left",
    portraitSrc: "/human-coaches/portraits/nova-portrait.png",
    faceSrc: "/human-coaches/portraits/nova-face.png",
    referenceSheetSrc: "/human-coaches/portraits/trainers-sheet.webp",
    visualSpec: {
      faceAndSkin: "Warm brown skin, bright confident expression, small gold hoop earrings",
      hairstyle: "High curly dark puff / textured updo",
      proportions: "Athletic medium-tall build, balanced lower-body strength",
      clothing: "Fitted black short-sleeve athletic tee with subtle lime shoulder and side piping, charcoal full-length leggings, black trainers with lime accents and white soles",
      accessories: "Dark square fitness watch on left wrist",
    },
  },
  {
    id: "atlas",
    name: "Atlas",
    identityVersion: "atlas-v1",
    specialty: "Strength & power",
    coachingStyle: "Technical",
    accentColor: "#cfb0f7",
    bio: "Clear pacing, structured sets and a little extra focus on every movement.",
    sheetSlot: 1,
    sheetPanel: "upper-middle",
    portraitSrc: "/human-coaches/portraits/atlas-portrait.png",
    faceSrc: "/human-coaches/portraits/atlas-face.png",
    referenceSheetSrc: "/human-coaches/portraits/trainers-sheet.webp",
    visualSpec: {
      faceAndSkin: "Deep brown skin, warm smile, short neat beard and mustache",
      hairstyle: "Short tightly curled hair, tapered sides",
      proportions: "Muscular athletic build with broad shoulders",
      clothing: "Charcoal sleeveless performance tank, black above-knee training shorts, black trainers with white midsoles",
      accessories: "Dark fitness watch on left wrist",
    },
  },
  {
    id: "kai",
    name: "Kai",
    identityVersion: "kai-v1",
    specialty: "Endurance & energy",
    coachingStyle: "Energetic",
    accentColor: "#94ddf1",
    bio: "Your steady training partner for cardio sessions and running goals.",
    sheetSlot: 2,
    sheetPanel: "upper-right",
    portraitSrc: "/human-coaches/portraits/kai-portrait.png",
    faceSrc: "/human-coaches/portraits/kai-face.png",
    referenceSheetSrc: "/human-coaches/portraits/trainers-sheet.webp",
    visualSpec: {
      faceAndSkin: "Light-medium East Asian complexion, calm confident smile, clean-shaven",
      hairstyle: "Medium-short dark wavy hair with parted crown",
      proportions: "Lean athletic runner build",
      clothing: "Black short-sleeve athletic tee with subtle lime shoulder tab, black tapered athletic joggers with lime pocket trim, black trainers with lime accent and white soles",
      accessories: "Minimalist no-jewelry athletic styling",
    },
  },
  {
    id: "maya",
    name: "Maya",
    identityVersion: "maya-v1",
    specialty: "Mobility & balance",
    coachingStyle: "Calm",
    accentColor: "#f3cfa9",
    bio: "Make space for controlled movement, mobility and recovery routines.",
    sheetSlot: 3,
    sheetPanel: "lower-left",
    portraitSrc: "/human-coaches/portraits/maya-portrait.png",
    faceSrc: "/human-coaches/portraits/maya-face.png",
    referenceSheetSrc: "/human-coaches/portraits/trainers-sheet.webp",
    visualSpec: {
      faceAndSkin: "Warm olive-brown South Asian complexion, composed smile",
      hairstyle: "Dark hair tied back cleanly with soft face-framing strands",
      proportions: "Slender agile mobility build",
      clothing: "Fitted black long-sleeve quarter-zip training top with subtle grey side seams, dark charcoal leggings, black trainers with white soles",
      accessories: "Minimalist athletic styling",
    },
  },
  {
    id: "jade",
    name: "Jade",
    identityVersion: "jade-v1",
    specialty: "Movement & recovery",
    coachingStyle: "Supportive",
    accentColor: "#a8dbc2",
    bio: "Approachable movement sessions that fit around your everyday life.",
    sheetSlot: 4,
    sheetPanel: "lower-middle",
    portraitSrc: "/human-coaches/portraits/jade-portrait.png",
    faceSrc: "/human-coaches/portraits/jade-face.png",
    referenceSheetSrc: "/human-coaches/portraits/trainers-sheet.webp",
    visualSpec: {
      faceAndSkin: "Fair complexion, warm approachable expression",
      hairstyle: "Long wavy reddish-auburn hair gathered in a high ponytail",
      proportions: "Strong athletic functional-fitness build",
      clothing: "Deep forest-green athletic racerback tank, charcoal full-length leggings, muted sage-olive running shoes with white soles",
      accessories: "Dark sports watch on left wrist",
    },
  },
  {
    id: "orion",
    name: "Orion",
    identityVersion: "orion-v1",
    specialty: "Athletic performance",
    coachingStyle: "Focused",
    accentColor: "#b7c6ff",
    bio: "Keep your training purposeful with clear goals and measurable progress.",
    sheetSlot: 5,
    sheetPanel: "lower-right",
    portraitSrc: "/human-coaches/portraits/orion-portrait.png",
    faceSrc: "/human-coaches/portraits/orion-face.png",
    referenceSheetSrc: "/human-coaches/portraits/trainers-sheet.webp",
    visualSpec: {
      faceAndSkin: "Medium-tan complexion, steady seasoned smile, salt-and-pepper trimmed beard",
      hairstyle: "Short textured salt-and-pepper hair",
      proportions: "Sturdy athletic performance build",
      clothing: "Deep navy short-sleeve athletic tee, matching navy tapered athletic pants, navy trainers with white midsoles",
      accessories: "Dark fitness watch on left wrist",
    },
  },
]);

export const CORE_MOTION_EXERCISES: readonly CoreExerciseDefinition[] = Object.freeze([
  {
    id: "squat",
    name: "Bodyweight squat",
    catalogExerciseIds: ["squat", "bodyweight-squat", "goblet-squat", "air-squat"],
    standardVariantId: "bodyweight-standard",
    standardVariantLabel: "Standard single-rep",
    muscle: "Legs",
    equipment: "Bodyweight",
    cues: [
      "Keep your whole foot grounded with knees tracking naturally over toes.",
      "Lower smoothly under control to a comfortable depth, then drive tall.",
    ],
  },
  {
    id: "curl",
    name: "Dumbbell curl",
    catalogExerciseIds: ["curl", "db-curl", "bicep-curl", "dumbbell-curl", "hammer-curl"],
    standardVariantId: "dumbbell-standard",
    standardVariantLabel: "Standard standing curl",
    muscle: "Arms",
    equipment: "Dumbbells",
    cues: [
      "Keep elbows quietly anchored near your ribs without swinging your torso.",
      "Curl smoothly and lower over 2–3 seconds under full control.",
    ],
  },
  {
    id: "plank",
    name: "Forearm plank",
    catalogExerciseIds: ["plank", "forearm-plank", "side-plank"],
    standardVariantId: "forearm-hold",
    standardVariantLabel: "Forearm isometric hold",
    muscle: "Core",
    equipment: "Mat",
    isTimedHold: true,
    cues: [
      "Stack elbows directly beneath shoulders and brace ribs toward pelvis.",
      "Breathe steadily through the nose; hold only as long as alignment stays clean.",
    ],
  },
]);

export const REVIEWED_COACH_MOTION_MANIFEST: CoachMotionManifest = Object.freeze({
  schemaVersion: 1,
  registryVersion: "2026-12-02.1",
  assets: Object.freeze([
    Object.freeze({
      id: "nova-bodyweight-squat-pulse-front-v1",
      legacyId: "nova-squat-front-v1",
      coachId: "nova" as const,
      identityVersion: "nova-v1",
      exerciseId: "squat",
      variantId: "bodyweight-pulse",
      viewId: "front" as const,
      kind: "video" as const,
      ready: true,
      label: "Nova · Bodyweight squat (pulse preview)",
      presentationNote:
        "AI-generated movement preview · includes a partial rise and second dip (squat pulse). Not a standard single-repetition squat. Log only the repetitions you complete.",
      sources: Object.freeze([
        Object.freeze({
          src: "/human-coaches/motion/nova/squat-front-v1.mp4",
          type: "video/mp4" as const,
          bytes: 1648084,
        }),
      ]),
      poster: "/human-coaches/motion/nova/squat-front-v1-poster.jpg",
      durationSeconds: 8,
      loopStartSeconds: 0,
      loopEndSeconds: 8,
      loopable: false,
      loop: false,
      width: 768,
      height: 1344,
      frameRate: 24,
      capabilities: Object.freeze({
        playPause: true,
        seek: true,
        freeOrbit: false,
        loop: false,
        availableViews: ["front" as const],
      }),
      provenance: Object.freeze({
        reviewed: true,
        sourceKind: "generated-video" as const,
        sourcePortraitId: "nova-v1",
        referenceFile: "/human-coaches/portraits/trainers-sheet.webp",
        referencePanel: "upper-left",
        provider: "Canva",
        generationId: "7d6fb678-c6da-4af2-add1-8968458664e8",
        videoAssetId: "VAHcnCNL_GM",
        reviewOutcome:
          "Accepted as human-style squat pulse movement preview (verified at 0.5s, 3.5s, 7.0s for face/hair/outfit/watch continuity); NOT accepted as a standard single-repetition bodyweight squat.",
        deliveryConversion:
          "Original video re-encoded to H.264 (768x1344, 24fps, 192 frames) with audio removed and faststart metadata.",
        sha256: "fe209f6d9704881def775bad7a7d1d4785140e2a30b894145bc8037d3f2cd8f2",
      }),
    }),
  ]),
});

export const REAL_PERSON_REFERENCE_VIDEOS: readonly RealPersonReferenceVideo[] = Object.freeze([
  {
    id: "barbell-squat",
    displayTitle: "Barbell back squat",
    exerciseId: "squat",
    src: "/human-coaches/videos/barbell-squat.webm",
    poster: "/human-coaches/videos/barbell-squat-poster.jpg",
    durationSeconds: 7.1,
    width: 1280,
    height: 720,
    codec: "vp9",
    bytes: 564942,
    author: "FitnessScape",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
    sha256: "2440985661c3533a4ce78472b0f4577dbdf023aff3f8f9a225bbb5ff8071b1e9",
    note: "Separate real-person barbell clip (not one of the six human coaches).",
  },
  {
    id: "bent-over-row",
    displayTitle: "Bent-over barbell row",
    exerciseId: "db-row",
    src: "/human-coaches/videos/bent-over-row.webm",
    poster: "/human-coaches/videos/bent-over-row-poster.jpg",
    durationSeconds: 5.166,
    width: 1280,
    height: 720,
    codec: "vp9",
    bytes: 376097,
    author: "FitnessScape",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
    sha256: "f6b90f2f72e9020dcc261fadb09725913fa31719a8614de26fab372826987f62",
    note: "Separate real-person barbell clip (not one of the six human coaches).",
  },
  {
    id: "shoulder-press",
    displayTitle: "Standing barbell shoulder press",
    exerciseId: "overhead-press",
    src: "/human-coaches/videos/shoulder-press.webm",
    poster: "/human-coaches/videos/shoulder-press-poster.jpg",
    durationSeconds: 6.9,
    width: 1280,
    height: 720,
    codec: "vp9",
    bytes: 463728,
    author: "FitnessScape",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
    sha256: "c0ffde36fca4e9702460ffe35ce2dea50f4c0a5ad9ef426d134466a45d0e3b7a",
    note: "Separate real-person barbell clip (not one of the six human coaches).",
  },
]);

export function isHumanCoachId(value: unknown): value is HumanCoachId {
  return (
    value === "nova" ||
    value === "atlas" ||
    value === "kai" ||
    value === "maya" ||
    value === "jade" ||
    value === "orion"
  );
}

export function normalizeHumanCoachId(value: unknown): HumanCoachId {
  return isHumanCoachId(value) ? value : "nova";
}

export function getHumanCoachById(id: unknown): HumanCoachIdentityReference {
  const safeId = normalizeHumanCoachId(id);
  return HUMAN_COACHES.find((c) => c.id === safeId) ?? HUMAN_COACHES[0];
}

export interface CoachRigPalette {
  skin: string;
  kit: string;
  shorts: string;
  hair: string;
}

/**
 * Animated-rig palettes derived from each coach's approved visualSpec
 * (skin tone, kit colors, hair) so the animated demo body matches the
 * coach's portrait identity. The coach's own face image rides on the rig head.
 */
export const COACH_RIG_PALETTES: Record<HumanCoachId, CoachRigPalette> = {
  // Warm brown skin; black tee with lime piping; charcoal leggings; dark curly puff.
  nova: { skin: "#8a5a3b", kit: "#171a1f", shorts: "#23272e", hair: "#14100d" },
  // Deep brown skin; charcoal tank; black shorts; short tight curls.
  atlas: { skin: "#5d3a24", kit: "#2b2f36", shorts: "#14161a", hair: "#100d0b" },
  // Light-medium East Asian complexion; black tee with lime tab; black joggers.
  kai: { skin: "#e8b98f", kit: "#171a1f", shorts: "#171a1f", hair: "#1c1a18" },
  // Warm olive-brown South Asian complexion; black quarter-zip; charcoal leggings.
  maya: { skin: "#a06a42", kit: "#171a1f", shorts: "#23272e", hair: "#171310" },
  // Fair complexion; forest-green racerback; charcoal leggings; auburn ponytail.
  jade: { skin: "#f1c7a6", kit: "#1f4d2e", shorts: "#23272e", hair: "#8a3b1e" },
  // Medium-tan; deep navy tee and pants; salt-and-pepper hair.
  orion: { skin: "#c98d64", kit: "#1b2a4a", shorts: "#1b2a4a", hair: "#6b7480" },
};

export function getCoachRigPalette(id: unknown): CoachRigPalette {
  return COACH_RIG_PALETTES[normalizeHumanCoachId(id)] ?? COACH_RIG_PALETTES.nova;
}

export function mapExerciseIdToCoreMotionExercise(exerciseId: string): CoreMotionExerciseId | null {
  const normalized = exerciseId.trim().toLowerCase();
  for (const def of CORE_MOTION_EXERCISES) {
    if (def.id === normalized || def.catalogExerciseIds.includes(normalized)) {
      return def.id;
    }
  }
  return null;
}

export function getStandardVariantForExercise(exerciseId: string): string {
  const core = mapExerciseIdToCoreMotionExercise(exerciseId);
  if (core) {
    return CORE_MOTION_EXERCISES.find((e) => e.id === core)!.standardVariantId;
  }
  return "standard";
}

function isSafeMediaUrl(src: string): boolean {
  if (typeof src !== "string" || src.length === 0) return false;
  if (/^\s/.test(src) || /[\u0000-\u001f]/.test(src)) return false;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(src)) {
    return src.startsWith("/") || !src.includes("..");
  }
  return /^(?:https?:|blob:|data:video\/(?:mp4|webm)(?:[;,]))/i.test(src);
}

export function targetKeyOf(target: CoachMotionTarget): string {
  return JSON.stringify([
    target.coachId,
    target.identityVersion,
    target.exerciseId,
    target.variantId,
    target.viewId,
  ]);
}

export interface CompiledMotionRegistry {
  assets: readonly CoachMotionAsset[];
  byExactKey: ReadonlyMap<string, CoachMotionAsset>;
  errors: string[];
}

/**
 * Validates and compiles a coach motion manifest.
 * Strictly ignores any asset that is not both ready: true and provenance.reviewed: true,
 * and rejects duplicate keys, invalid media sources, or invalid time ranges.
 */
export function compileCoachMotionManifest(manifest: CoachMotionManifest): CompiledMotionRegistry {
  if (!manifest || manifest.schemaVersion !== 1 || !Array.isArray(manifest.assets)) {
    throw new Error("Coach motion manifest requires schemaVersion 1 and an assets array.");
  }

  const byExactKey = new Map<string, CoachMotionAsset>();
  const seenIds = new Set<string>();
  const validAssets: CoachMotionAsset[] = [];
  const errors: string[] = [];

  for (const raw of manifest.assets) {
    if (!raw || raw.ready !== true || raw.provenance?.reviewed !== true) {
      continue;
    }
    if (!raw.id?.trim() || !isHumanCoachId(raw.coachId) || raw.kind !== "video") {
      throw new Error(`Invalid reviewed motion asset metadata: ${String(raw?.id ?? "unknown")}`);
    }
    const coach = getHumanCoachById(raw.coachId);
    if (raw.identityVersion !== coach.identityVersion) {
      throw new Error(
        `Identity version mismatch for ${raw.id}: expected ${coach.identityVersion}, got ${raw.identityVersion}`,
      );
    }
    const key = targetKeyOf({
      coachId: raw.coachId,
      identityVersion: raw.identityVersion,
      exerciseId: raw.exerciseId,
      variantId: raw.variantId,
      viewId: raw.viewId,
    });
    if (seenIds.has(raw.id) || byExactKey.has(key)) {
      throw new Error(`Duplicate motion asset ID or exact target key: ${raw.id}`);
    }
    if (!Array.isArray(raw.sources) || raw.sources.length === 0) {
      throw new Error(`Reviewed motion asset ${raw.id} must declare at least one media source.`);
    }
    for (const src of raw.sources) {
      if (!isSafeMediaUrl(src.src) || !/^video\/(?:mp4|webm)$/i.test(src.type)) {
        throw new Error(`Invalid media source on asset ${raw.id}: ${src.src}`);
      }
    }
    if (
      !Number.isFinite(raw.durationSeconds) ||
      raw.durationSeconds <= 0 ||
      !Number.isFinite(raw.loopStartSeconds) ||
      raw.loopStartSeconds < 0 ||
      (raw.loopEndSeconds !== null &&
        (!Number.isFinite(raw.loopEndSeconds) || raw.loopEndSeconds <= raw.loopStartSeconds))
    ) {
      throw new Error(`Invalid playback range on asset ${raw.id}.`);
    }

    const normalizedAsset: CoachMotionAsset = Object.freeze({
      ...raw,
      // Never enable automatic looping unless the seam was explicitly reviewed as loopable
      loop: raw.loop === true && raw.loopable === true,
      capabilities: Object.freeze({
        ...raw.capabilities,
        freeOrbit: false, // Video assets must NEVER expose free 3D orbit
        loop: raw.loopable === true && raw.capabilities.loop === true,
      }),
    });

    seenIds.add(normalizedAsset.id);
    byExactKey.set(key, normalizedAsset);
    validAssets.push(normalizedAsset);
  }

  return {
    assets: Object.freeze(validAssets),
    byExactKey,
    errors,
  };
}

const DEFAULT_COMPILED_REGISTRY = compileCoachMotionManifest(REVIEWED_COACH_MOTION_MANIFEST);

/**
 * Resolves a motion asset strictly by exact (coachId + identityVersion + exerciseId + variantId + viewId).
 * NEVER substitutes a different coach, different exercise, different equipment variant, or generic 3D body.
 * Also lists explicitly labeled alternate reviewed variants for the SAME coach + SAME exercise
 * (e.g. Nova's reviewed "bodyweight-pulse" preview when viewing Squat) so the UI can offer it transparently.
 */
export function resolveCoachMotionAsset(
  params: {
    coachId: HumanCoachId;
    exerciseId: string;
    variantId?: string;
    viewId?: MotionViewId;
  },
  registry: CompiledMotionRegistry = DEFAULT_COMPILED_REGISTRY,
): MotionResolutionResult {
  const coach = getHumanCoachById(params.coachId);
  const normalizedExerciseId = mapExerciseIdToCoreMotionExercise(params.exerciseId) ?? params.exerciseId.trim().toLowerCase();
  const variantId = params.variantId?.trim() || getStandardVariantForExercise(normalizedExerciseId);
  const viewId: MotionViewId = params.viewId ?? "front";

  const target: CoachMotionTarget = {
    coachId: coach.id,
    identityVersion: coach.identityVersion,
    exerciseId: normalizedExerciseId,
    variantId,
    viewId,
  };

  const exact = registry.byExactKey.get(targetKeyOf(target)) ?? null;

  const alternateReviewedVariants = registry.assets.filter(
    (a) =>
      a.coachId === coach.id &&
      a.identityVersion === coach.identityVersion &&
      a.exerciseId === normalizedExerciseId &&
      a.viewId === viewId &&
      a.variantId !== variantId,
  );

  if (exact) {
    return {
      available: true,
      target,
      asset: exact,
      alternateReviewedVariants,
      reason: null,
    };
  }

  const alternateHint =
    alternateReviewedVariants.length > 0
      ? ` An explicitly labeled reviewed preview (${alternateReviewedVariants.map((a) => a.variantId).join(", ")}) is available for ${coach.name}.`
      : "";

  return {
    available: false,
    target,
    asset: null,
    alternateReviewedVariants,
    reason: `No reviewed motion clip is available for ${coach.name} (${coach.identityVersion}) · ${normalizedExerciseId} · ${variantId} (${viewId} view).${alternateHint}`,
  };
}

/**
 * Computes the honest 18-combination core coverage matrix (6 coaches × 3 core movements)
 * plus explicit tracking of Nova's reviewed squat pulse preview.
 */
export function buildCoachCoverageMatrix(
  registry: CompiledMotionRegistry = DEFAULT_COMPILED_REGISTRY,
): {
  coreStandardEntries: CoverageMatrixEntry[];
  reviewedVariantEntries: CoverageMatrixEntry[];
  summary: {
    totalCoreStandard: number;
    verifiedCoreStandard: number;
    verifiedExplicitVariants: number;
    missingOrBlocked: number;
  };
} {
  const coreStandardEntries: CoverageMatrixEntry[] = [];
  const reviewedVariantEntries: CoverageMatrixEntry[] = [];

  for (const coach of HUMAN_COACHES) {
    for (const ex of CORE_MOTION_EXERCISES) {
      const exact = resolveCoachMotionAsset(
        {
          coachId: coach.id,
          exerciseId: ex.id,
          variantId: ex.standardVariantId,
          viewId: "front",
        },
        registry,
      );

      if (exact.available && exact.asset) {
        coreStandardEntries.push({
          coachId: coach.id,
          coachName: coach.name,
          identityVersion: coach.identityVersion,
          exerciseId: ex.id,
          exerciseName: ex.name,
          variantId: ex.standardVariantId,
          variantLabel: ex.standardVariantLabel,
          viewId: "front",
          status: "implemented_verified",
          assetId: exact.asset.id,
          detail: `${exact.asset.durationSeconds}s H.264 front view · reviewed & verified.`,
        });
      } else {
        const alt = exact.alternateReviewedVariants[0];
        coreStandardEntries.push({
          coachId: coach.id,
          coachName: coach.name,
          identityVersion: coach.identityVersion,
          exerciseId: ex.id,
          exerciseName: ex.name,
          variantId: ex.standardVariantId,
          variantLabel: ex.standardVariantLabel,
          viewId: "front",
          status: "blocked",
          assetId: null,
          detail: alt
            ? `Standard single-rep clip missing (blocked: no video-generation provider credentials in environment). Explicit reviewed pulse preview (${alt.id}) available separately.`
            : "Missing reviewed video clip (blocked: no video-generation provider credentials in environment; approved portrait preserved).",
        });
      }

      for (const altAsset of exact.alternateReviewedVariants) {
        reviewedVariantEntries.push({
          coachId: coach.id,
          coachName: coach.name,
          identityVersion: coach.identityVersion,
          exerciseId: ex.id,
          exerciseName: ex.name,
          variantId: altAsset.variantId,
          variantLabel: "Bodyweight squat — pulse preview (explicit variant)",
          viewId: altAsset.viewId,
          status: "implemented_verified",
          assetId: altAsset.id,
          detail: `${altAsset.durationSeconds}s H.264 (${altAsset.width}×${altAsset.height}, 24fps, silent, non-looping). Reviewed for identity continuity at 0.5s/3.5s/7.0s.`,
        });
      }
    }
  }

  const verifiedCoreStandard = coreStandardEntries.filter((e) => e.status === "implemented_verified").length;
  return {
    coreStandardEntries,
    reviewedVariantEntries,
    summary: {
      totalCoreStandard: coreStandardEntries.length,
      verifiedCoreStandard,
      verifiedExplicitVariants: reviewedVariantEntries.length,
      missingOrBlocked: coreStandardEntries.length - verifiedCoreStandard,
    },
  };
}

export function countReviewedAssetsForCoach(
  coachId: HumanCoachId,
  registry: CompiledMotionRegistry = DEFAULT_COMPILED_REGISTRY,
): number {
  return registry.assets.filter((a) => a.coachId === coachId).length;
}

// ---------------------------------------------------------------------------
// Workout-Session <-> Coach-Motion Coordination State Machine (Pure Logic)
// ---------------------------------------------------------------------------

export interface CoachWorkoutPlaybackState {
  coachId: HumanCoachId;
  exerciseId: string;
  variantId: string;
  viewId: MotionViewId;
  workoutStatus: "idle" | "active" | "paused" | "completed";
  /** True when the user explicitly tapped Pause on the demonstration itself */
  demoPausedByUser: boolean;
  /** Last known playback time in seconds for the active asset */
  playbackPositionSec: number;
  /** Monotonic request token to discard stale async loads after rapid switches */
  requestToken: number;
  /** Whether runtime autoplay is allowed given reduced motion & session state */
  shouldAutoPlay: boolean;
  /** Number of times playback events mutated workout history (MUST ALWAYS BE 0) */
  workoutRecordsCreatedByVideo: 0;
}

export type CoachWorkoutPlaybackAction =
  | { type: "start_workout"; exerciseId: string; variantId?: string; reducedMotion: boolean }
  | { type: "pause_workout"; currentTimeSec: number }
  | { type: "resume_workout"; reducedMotion: boolean }
  | { type: "user_pause_demo"; currentTimeSec: number }
  | { type: "user_play_demo" }
  | { type: "log_set"; currentTimeSec: number }
  | { type: "change_exercise"; exerciseId: string; variantId?: string; reducedMotion: boolean }
  | { type: "change_coach"; coachId: HumanCoachId; reducedMotion: boolean }
  | { type: "video_ended" }
  | { type: "finish_workout" };

export function createInitialCoachWorkoutPlaybackState(
  coachId: HumanCoachId,
  exerciseId: string,
  variantId?: string,
): CoachWorkoutPlaybackState {
  return {
    coachId: normalizeHumanCoachId(coachId),
    exerciseId,
    variantId: variantId ?? getStandardVariantForExercise(exerciseId),
    viewId: "front",
    workoutStatus: "idle",
    demoPausedByUser: false,
    playbackPositionSec: 0,
    requestToken: 1,
    shouldAutoPlay: false,
    workoutRecordsCreatedByVideo: 0,
  };
}

export function reduceCoachWorkoutPlayback(
  state: CoachWorkoutPlaybackState,
  action: CoachWorkoutPlaybackAction,
): CoachWorkoutPlaybackState {
  switch (action.type) {
    case "start_workout": {
      const nextVariant = action.variantId ?? getStandardVariantForExercise(action.exerciseId);
      const sameExercise = state.exerciseId === action.exerciseId && state.variantId === nextVariant;
      return {
        ...state,
        exerciseId: action.exerciseId,
        variantId: nextVariant,
        workoutStatus: "active",
        demoPausedByUser: false,
        playbackPositionSec: sameExercise ? state.playbackPositionSec : 0,
        requestToken: sameExercise ? state.requestToken : state.requestToken + 1,
        shouldAutoPlay: !action.reducedMotion,
        workoutRecordsCreatedByVideo: 0,
      };
    }

    case "pause_workout":
      return {
        ...state,
        workoutStatus: "paused",
        playbackPositionSec: Math.max(0, action.currentTimeSec),
        shouldAutoPlay: false,
        workoutRecordsCreatedByVideo: 0,
      };

    case "resume_workout":
      return {
        ...state,
        workoutStatus: "active",
        // Honor explicit demo-only pause if the user had paused the demo separately
        shouldAutoPlay: !state.demoPausedByUser && !action.reducedMotion,
        workoutRecordsCreatedByVideo: 0,
      };

    case "user_pause_demo":
      return {
        ...state,
        demoPausedByUser: true,
        playbackPositionSec: Math.max(0, action.currentTimeSec),
        shouldAutoPlay: false,
        workoutRecordsCreatedByVideo: 0,
      };

    case "user_play_demo":
      return {
        ...state,
        demoPausedByUser: false,
        shouldAutoPlay: true,
        workoutRecordsCreatedByVideo: 0,
      };

    case "log_set":
      // Logging a set MUST preserve current playback position and MUST NOT restart a deliberately paused demo
      return {
        ...state,
        playbackPositionSec: Math.max(0, action.currentTimeSec),
        shouldAutoPlay: state.workoutStatus === "active" && !state.demoPausedByUser && state.shouldAutoPlay,
        workoutRecordsCreatedByVideo: 0,
      };

    case "change_exercise": {
      const nextVariant = action.variantId ?? getStandardVariantForExercise(action.exerciseId);
      return {
        ...state,
        exerciseId: action.exerciseId,
        variantId: nextVariant,
        playbackPositionSec: 0, // Always reset newly selected exercise to beginning
        requestToken: state.requestToken + 1,
        shouldAutoPlay: state.workoutStatus === "active" && !state.demoPausedByUser && !action.reducedMotion,
        workoutRecordsCreatedByVideo: 0,
      };
    }

    case "change_coach":
      return {
        ...state,
        coachId: normalizeHumanCoachId(action.coachId),
        playbackPositionSec: 0,
        requestToken: state.requestToken + 1,
        shouldAutoPlay: state.workoutStatus === "active" && !state.demoPausedByUser && !action.reducedMotion,
        workoutRecordsCreatedByVideo: 0,
      };

    case "video_ended":
      // Video completion NEVER increments reps, sets, or history
      return {
        ...state,
        shouldAutoPlay: false,
        workoutRecordsCreatedByVideo: 0,
      };

    case "finish_workout":
      return {
        ...state,
        workoutStatus: "completed",
        shouldAutoPlay: false,
        playbackPositionSec: 0,
        requestToken: state.requestToken + 1,
        workoutRecordsCreatedByVideo: 0,
      };
  }
}

// ---------------------------------------------------------------------------
// Offline / Local Media Pack Cache Helpers (Cache API — Truthful Availability)
// ---------------------------------------------------------------------------

export const COACH_MEDIA_CACHE_NAME = "form-human-coach-media-v1";

export interface OfflinePackStatus {
  coachId: HumanCoachId;
  cacheVersion: string;
  requiredUrls: string[];
  cachedUrls: string[];
  missingUrls: string[];
  availableOffline: boolean;
  totalEstimatedBytes: number;
  state: "not_cached" | "downloading" | "cached" | "error";
  errorMessage?: string;
}

export function getRequiredOfflineUrlsForCoach(
  coachId: HumanCoachId,
  registry: CompiledMotionRegistry = DEFAULT_COMPILED_REGISTRY,
): { urls: string[]; estimatedBytes: number } {
  const coach = getHumanCoachById(coachId);
  const urls = [coach.portraitSrc, coach.faceSrc];
  let estimatedBytes = 120_000;

  for (const asset of registry.assets) {
    if (asset.coachId !== coach.id) continue;
    if (asset.poster) {
      urls.push(asset.poster);
      estimatedBytes += 45_000;
    }
    for (const s of asset.sources) {
      urls.push(s.src);
      estimatedBytes += s.bytes ?? 1_500_000;
    }
  }

  return { urls, estimatedBytes };
}

export async function inspectCoachOfflinePack(
  coachId: HumanCoachId,
  registry: CompiledMotionRegistry = DEFAULT_COMPILED_REGISTRY,
): Promise<OfflinePackStatus> {
  const { urls, estimatedBytes } = getRequiredOfflineUrlsForCoach(coachId, registry);
  if (typeof window === "undefined" || !("caches" in window)) {
    return {
      coachId,
      cacheVersion: COACH_MEDIA_CACHE_NAME,
      requiredUrls: urls,
      cachedUrls: [],
      missingUrls: urls,
      availableOffline: false,
      totalEstimatedBytes: estimatedBytes,
      state: "not_cached",
      errorMessage: "Browser Cache Storage API is unavailable in this context.",
    };
  }

  try {
    const cache = await window.caches.open(COACH_MEDIA_CACHE_NAME);
    const cachedUrls: string[] = [];
    const missingUrls: string[] = [];
    for (const url of urls) {
      const match = await cache.match(url);
      if (match && match.ok) {
        cachedUrls.push(url);
      } else {
        missingUrls.push(url);
      }
    }
    const availableOffline = urls.length > 0 && missingUrls.length === 0;
    return {
      coachId,
      cacheVersion: COACH_MEDIA_CACHE_NAME,
      requiredUrls: urls,
      cachedUrls,
      missingUrls,
      availableOffline,
      totalEstimatedBytes: estimatedBytes,
      state: availableOffline ? "cached" : "not_cached",
    };
  } catch (err) {
    return {
      coachId,
      cacheVersion: COACH_MEDIA_CACHE_NAME,
      requiredUrls: urls,
      cachedUrls: [],
      missingUrls: urls,
      availableOffline: false,
      totalEstimatedBytes: estimatedBytes,
      state: "error",
      errorMessage: err instanceof Error ? err.message : "Could not inspect offline cache.",
    };
  }
}

export async function downloadCoachOfflinePack(
  coachId: HumanCoachId,
  registry: CompiledMotionRegistry = DEFAULT_COMPILED_REGISTRY,
): Promise<OfflinePackStatus> {
  const { urls, estimatedBytes } = getRequiredOfflineUrlsForCoach(coachId, registry);
  if (typeof window === "undefined" || !("caches" in window)) {
    return {
      coachId,
      cacheVersion: COACH_MEDIA_CACHE_NAME,
      requiredUrls: urls,
      cachedUrls: [],
      missingUrls: urls,
      availableOffline: false,
      totalEstimatedBytes: estimatedBytes,
      state: "error",
      errorMessage: "Cache Storage API is not supported in this browser.",
    };
  }

  try {
    const cache = await window.caches.open(COACH_MEDIA_CACHE_NAME);
    const cachedUrls: string[] = [];
    const missingUrls: string[] = [];

    for (const url of urls) {
      const response = await fetch(url, { cache: "no-cache" });
      if (!response.ok) {
        missingUrls.push(url);
        continue;
      }
      await cache.put(url, response.clone());
      cachedUrls.push(url);
    }

    const availableOffline = urls.length > 0 && missingUrls.length === 0;
    return {
      coachId,
      cacheVersion: COACH_MEDIA_CACHE_NAME,
      requiredUrls: urls,
      cachedUrls,
      missingUrls,
      availableOffline,
      totalEstimatedBytes: estimatedBytes,
      state: availableOffline ? "cached" : "error",
      errorMessage: availableOffline ? undefined : `Failed to download ${missingUrls.length} required file(s). Retry when online.`,
    };
  } catch (err) {
    return {
      coachId,
      cacheVersion: COACH_MEDIA_CACHE_NAME,
      requiredUrls: urls,
      cachedUrls: [],
      missingUrls: urls,
      availableOffline: false,
      totalEstimatedBytes: estimatedBytes,
      state: "error",
      errorMessage: err instanceof Error ? err.message : "Download interrupted. Retry when connected.",
    };
  }
}

export async function removeCoachOfflinePack(
  coachId: HumanCoachId,
  registry: CompiledMotionRegistry = DEFAULT_COMPILED_REGISTRY,
): Promise<OfflinePackStatus> {
  const { urls, estimatedBytes } = getRequiredOfflineUrlsForCoach(coachId, registry);
  if (typeof window !== "undefined" && "caches" in window) {
    try {
      const cache = await window.caches.open(COACH_MEDIA_CACHE_NAME);
      for (const url of urls) {
        await cache.delete(url);
      }
    } catch {
      // Ignore deletion errors
    }
  }
  return {
    coachId,
    cacheVersion: COACH_MEDIA_CACHE_NAME,
    requiredUrls: urls,
    cachedUrls: [],
    missingUrls: urls,
    availableOffline: false,
    totalEstimatedBytes: estimatedBytes,
    state: "not_cached",
  };
}
