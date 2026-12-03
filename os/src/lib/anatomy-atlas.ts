// FORM / StrideForge — Prompt 06 Interactive 2D Educational Anatomy Explorer
// Stable structure IDs connecting anatomical regions, major muscles, joints,
// skeletal landmarks, and movement patterns directly to the 122-exercise library
// and 24-lesson Foundation curriculum.
// Honest asset disclosure: Reviewed 2D educational vector model (Anterior + Posterior views)
// with interactive structure selection, layer filtering, isolation, and full keyboard/text navigation.
// Decorative human coach artwork is NEVER treated as authoritative anatomical evidence.

import { EXERCISE_KNOWLEDGE_CATALOG } from "./exercise-catalog";
import { ACADEMY_LESSONS } from "./academy-curriculum";

export type AnatomyRegion = "upper_body" | "trunk" | "lower_body";
export type AnatomyLayer = "muscles" | "joints" | "landmarks";
export type AnatomyView = "anterior" | "posterior";

export interface AnatomyHotspot {
  view: AnatomyView;
  x: number; // 0..220 SVG coordinate
  y: number; // 0..380 SVG coordinate
  rx?: number;
  ry?: number;
  shape: "ellipse" | "circle" | "pin";
  bilateralMirrorX?: number;
}

export interface AnatomyStructure {
  id: string;
  name: string;
  latinOrClinicalName: string;
  region: AnatomyRegion;
  layer: AnatomyLayer;
  summary: string;
  primaryActions: readonly string[];
  movementPatterns: readonly string[];
  coachingExplanation: string;
  commonObservation: string;
  relatedExerciseIds: readonly string[];
  relatedLessonIds: readonly string[];
  sourceId: string;
  hotspots: readonly AnatomyHotspot[];
}

export const ANATOMY_MODEL_METADATA = {
  modelId: "form-edu-anatomy-2d-v1",
  kind: "2d-interactive-educational-vector" as const,
  title: "FORM Educational Anatomy Explorer (2D Labeled Anterior/Posterior Model)",
  honestDisclosure:
    "This explorer uses a reviewed 2D interactive educational vector diagram with anterior/posterior views, layer filters (Muscles, Joints, Skeletal Landmarks), structure isolation, and full text-list navigation. It is NOT a medical diagnostic scan or 3D cadaver model, and stays strictly separate from human coach portraits.",
  sourceId: "src-openstax-ap2e",
  reviewedDate: "2026-11-20",
  license: "Original educational SVG diagrams referencing OpenStax Anatomy & Physiology 2e (CC BY 4.0)",
};

export const ANATOMY_STRUCTURES: readonly AnatomyStructure[] = [
  // ======================== UPPER BODY — MUSCLES ========================
  {
    id: "anat-pectorals",
    name: "Pectoralis Major",
    latinOrClinicalName: "M. pectoralis major",
    region: "upper_body",
    layer: "muscles",
    summary: "Fan-shaped anterior chest muscle spanning sternum/clavicle to the proximal humerus.",
    primaryActions: ["Horizontal shoulder adduction", "Shoulder flexion (clavicular head)", "Internal shoulder rotation"],
    movementPatterns: ["Horizontal Push", "Pressing"],
    coachingExplanation: "Cue a 35–45° elbow path on push-ups and presses rather than flaring elbows straight out to 90°, keeping shoulder joints comfortable while loading the chest cleanly.",
    commonObservation: "Elbows flaring straight to ear level or shoulders shrugging during push-ups.",
    relatedExerciseIds: ["pushup", "db-bench", "incline-pushup"],
    relatedLessonIds: ["m2-l3", "m3-l3", "m4-l1"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "anterior", x: 88, y: 102, rx: 18, ry: 12, shape: "ellipse", bilateralMirrorX: 132 }],
  },
  {
    id: "anat-deltoid",
    name: "Deltoid (Anterior, Lateral, Posterior)",
    latinOrClinicalName: "M. deltoideus",
    region: "upper_body",
    layer: "muscles",
    summary: "Three-headed shoulder cap surrounding the glenohumeral joint across anterior, lateral, and posterior lines of pull.",
    primaryActions: ["Shoulder abduction", "Shoulder flexion (anterior)", "Shoulder horizontal abduction (posterior)"],
    movementPatterns: ["Vertical Push", "Lateral Raise", "Horizontal Pull"],
    coachingExplanation: "Keep ribs stacked over the pelvis during overhead pressing so shoulder flexion comes from the shoulder girdle rather than arching the lower back.",
    commonObservation: "Upper traps shrugging toward ears or lumbar spine hyperextending during overhead presses.",
    relatedExerciseIds: ["db-shoulder-press", "pushup", "db-lateral-raise"],
    relatedLessonIds: ["m1-l1", "m6-l2"],
    sourceId: "src-openstax-ap2e",
    hotspots: [
      { view: "anterior", x: 64, y: 98, rx: 11, ry: 12, shape: "ellipse", bilateralMirrorX: 156 },
      { view: "posterior", x: 64, y: 98, rx: 11, ry: 12, shape: "ellipse", bilateralMirrorX: 156 },
    ],
  },
  {
    id: "anat-biceps",
    name: "Biceps Brachii & Brachialis",
    latinOrClinicalName: "M. biceps brachii / M. brachialis",
    region: "upper_body",
    layer: "muscles",
    summary: "Anterior upper-arm elbow flexors; biceps brachii also supinates the forearm and assists shoulder flexion.",
    primaryActions: ["Elbow flexion", "Forearm supination", "Assists shoulder flexion"],
    movementPatterns: ["Elbow Flexion (Curl)", "Vertical & Horizontal Pull"],
    coachingExplanation: "Keep upper arms calm near the sides of the ribcage during curls and lower the weight smoothly for 2–3 seconds to keep tension on the elbow flexors instead of swinging the trunk.",
    commonObservation: "Elbows swinging far forward or lower back leaning backward to initiate heavy curls.",
    relatedExerciseIds: ["db-curl", "hammer-curl", "db-row"],
    relatedLessonIds: ["m2-l2", "m3-l1", "m4-l3"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "anterior", x: 54, y: 132, rx: 9, ry: 18, shape: "ellipse", bilateralMirrorX: 166 }],
  },
  {
    id: "anat-triceps",
    name: "Triceps Brachii",
    latinOrClinicalName: "M. triceps brachii",
    region: "upper_body",
    layer: "muscles",
    summary: "Three-headed posterior upper-arm muscle responsible for elbow extension during pressing and lockout.",
    primaryActions: ["Elbow extension", "Long head assists shoulder extension"],
    movementPatterns: ["Horizontal Push", "Vertical Push", "Elbow Extension"],
    coachingExplanation: "Cue smooth full lockout without snapping the elbow joint harshly at the top of push-ups or presses.",
    commonObservation: "Rushing the top half of push-ups or letting elbows flare wide on extensions.",
    relatedExerciseIds: ["pushup", "db-shoulder-press", "tricep-dip"],
    relatedLessonIds: ["m2-l2"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 54, y: 132, rx: 9, ry: 18, shape: "ellipse", bilateralMirrorX: 166 }],
  },
  {
    id: "anat-lats",
    name: "Latissimus Dorsi & Mid-Back (Rhomboids/Mid-Traps)",
    latinOrClinicalName: "M. latissimus dorsi / Mm. rhomboidei",
    region: "upper_body",
    layer: "muscles",
    summary: "Broad posterior torso and scapular retractors that pull the arms down and back toward the hips and spine.",
    primaryActions: ["Shoulder extension", "Shoulder adduction", "Scapular retraction & depression (rhomboids/mid-traps)"],
    movementPatterns: ["Horizontal Pull", "Vertical Pull", "Hinge Stabilization"],
    coachingExplanation: "Cue 'pull your elbow toward your hip pocket' on rows rather than pulling straight up toward your ear, engaging the lats and mid-back cleanly.",
    commonObservation: "Shoulders shrugging up toward ears or torso twisting excessively on rows.",
    relatedExerciseIds: ["db-row", "band-pull-apart", "rdl"],
    relatedLessonIds: ["m2-l3", "m4-l2", "m6-l1"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 84, y: 130, rx: 16, ry: 24, shape: "ellipse", bilateralMirrorX: 136 }],
  },

  // ======================== UPPER BODY — JOINTS & LANDMARKS ========================
  {
    id: "anat-glenohumeral-joint",
    name: "Shoulder (Glenohumeral) Joint",
    latinOrClinicalName: "Articulatio humeri",
    region: "upper_body",
    layer: "joints",
    summary: "Multi-axial ball-and-socket joint prioritizing wide mobility; relies on rotator cuff and scapular control for stability.",
    primaryActions: ["Flexion/Extension", "Abduction/Adduction", "Internal/External rotation"],
    movementPatterns: ["Pressing", "Pulling", "Overhead Stabilization"],
    coachingExplanation: "Never force overhead ranges if sharp pinching appears—switch to landmine/incline angles or neutral grips and refer persistent pain to a clinician.",
    commonObservation: "Anterior shoulder pinching when pressing with poor scapular control.",
    relatedExerciseIds: ["db-shoulder-press", "pushup", "db-row"],
    relatedLessonIds: ["m1-l1", "m2-l2"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "anterior", x: 66, y: 94, shape: "pin", bilateralMirrorX: 154 }],
  },
  {
    id: "anat-elbow-joint",
    name: "Elbow Joint",
    latinOrClinicalName: "Articulatio cubiti",
    region: "upper_body",
    layer: "joints",
    summary: "Hinge joint formed by humerus, ulna, and radius enabling controlled flexion, extension, and forearm rotation.",
    primaryActions: ["Flexion", "Extension", "Pronation/Supination (radioulnar)"],
    movementPatterns: ["Elbow Flexion (Curl)", "Pressing", "Rowing"],
    coachingExplanation: "Use the elbow as a clean visual hinge anchor during curls: if the elbow swings forward past the ribcage early, load is usually too heavy.",
    commonObservation: "Elbow drifting forward or wrists cocking back on curls.",
    relatedExerciseIds: ["db-curl", "pushup", "db-row"],
    relatedLessonIds: ["m2-l2", "m3-l2"],
    sourceId: "src-openstax-ap2e",
    hotspots: [
      { view: "anterior", x: 52, y: 152, shape: "pin", bilateralMirrorX: 168 },
      { view: "posterior", x: 52, y: 152, shape: "pin", bilateralMirrorX: 168 },
    ],
  },
  {
    id: "anat-scapula",
    name: "Scapula (Shoulder Blade Landmark)",
    latinOrClinicalName: "Scapula",
    region: "upper_body",
    layer: "landmarks",
    summary: "Triangular posterior shoulder-girdle bone gliding over the ribcage to position the shoulder socket safely.",
    primaryActions: ["Protraction/Retraction", "Elevation/Depression", "Upward/Downward rotation"],
    movementPatterns: ["Rowing", "Push-Up", "Overhead Press", "Plank"],
    coachingExplanation: "In forearm planks, gently press the forearms into the floor to avoid collapsing between the shoulder blades (winging/sagging).",
    commonObservation: "Shoulder blades collapsing together in planks or staying locked down during overhead reach.",
    relatedExerciseIds: ["plank", "db-row", "pushup"],
    relatedLessonIds: ["m2-l1", "m8-l1"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 86, y: 106, rx: 14, ry: 16, shape: "ellipse", bilateralMirrorX: 134 }],
  },

  // ======================== TRUNK — MUSCLES, JOINTS & LANDMARKS ========================
  {
    id: "anat-core-rectus",
    name: "Abdominal Wall (Rectus Abdominis, Obliques & TVA)",
    latinOrClinicalName: "M. rectus abdominis / Mm. obliqui / M. transversus abdominis",
    region: "trunk",
    layer: "muscles",
    summary: "Layered anterior and lateral trunk muscles that resist spinal extension, side-bending, and unwanted rotation under load.",
    primaryActions: ["Anti-extension bracing", "Anti-rotation stabilization", "Trunk flexion & rotation"],
    movementPatterns: ["Core Bracing (Plank)", "Loaded Squat/Press Stabilization"],
    coachingExplanation: "Cue steady breathing behind a light 360° brace ('exhale softly as if fogging a mirror while keeping ribs stacked over hips') rather than holding breath rigidly.",
    commonObservation: "Breath-holding or ribcage flaring upward in planks and overhead presses.",
    relatedExerciseIds: ["plank", "dead-bug", "pushup"],
    relatedLessonIds: ["m1-l2", "m2-l1", "m3-l3", "m8-l2"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "anterior", x: 110, y: 144, rx: 19, ry: 26, shape: "ellipse" }],
  },
  {
    id: "anat-erector-spinae",
    name: "Erector Spinae (Spinal Extensors)",
    latinOrClinicalName: "M. erector spinae",
    region: "trunk",
    layer: "muscles",
    summary: "Longitudinal posterior spinal muscles maintaining neutral spinal alignment during hinges, squats, and carries.",
    primaryActions: ["Spinal extension", "Anti-flexion stabilization during hinges"],
    movementPatterns: ["Hip Hinge", "Squat", "Carry"],
    coachingExplanation: "Maintain a long, neutral torso from head to tailbone during Romanian deadlifts so the erectors stabilize isometrically while the hips do the bending.",
    commonObservation: "Rounding the lower back early when reaching dumbbells too far past mid-shin.",
    relatedExerciseIds: ["rdl", "squat", "db-row"],
    relatedLessonIds: ["m2-l1", "m2-l3"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 110, y: 152, rx: 14, ry: 28, shape: "ellipse" }],
  },
  {
    id: "anat-lumbar-spine",
    name: "Lumbar Spine (Lower Back Region)",
    latinOrClinicalName: "Columna vertebralis — Pars lumbalis (L1–L5)",
    region: "trunk",
    layer: "joints",
    summary: "Five large load-bearing lower vertebrae built primarily for stability and force transfer between pelvis and ribcage.",
    primaryActions: ["Controlled flexion/extension", "Primary isometric load transfer"],
    movementPatterns: ["Plank", "Hip Hinge", "Squat", "Standing Press/Curl"],
    coachingExplanation: "Watch for excessive lumbar sagging in planks or hyperextension in standing curls; pause and refer any radiating leg numbness or sharp back pain immediately.",
    commonObservation: "Lower-back sag in tired planks or backward lean on heavy curls.",
    relatedExerciseIds: ["plank", "rdl", "squat"],
    relatedLessonIds: ["m1-l3", "m2-l1", "m7-l1", "m7-l3"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 110, y: 162, shape: "pin" }],
  },
  {
    id: "anat-pelvis",
    name: "Pelvis (Iliac Crest Landmark)",
    latinOrClinicalName: "Pelvis / Crista iliaca",
    region: "trunk",
    layer: "landmarks",
    summary: "Bony ring linking the spine to the femurs; key landmark for observing anterior/posterior tilt and level hips.",
    primaryActions: ["Anterior/Posterior pelvic tilt", "Lateral pelvic leveling in single-leg stance"],
    movementPatterns: ["Squat", "Hip Hinge", "Reverse Lunge", "Plank"],
    coachingExplanation: "Cue keeping the 'belt line level' during reverse lunges and gently stacked under the ribcage during planks.",
    commonObservation: "Pelvis tipping forward (hips sagging) in planks or dropping to one side in lunges.",
    relatedExerciseIds: ["plank", "reverse-lunge", "squat", "glute-bridge"],
    relatedLessonIds: ["m2-l1", "m8-l1"],
    sourceId: "src-openstax-ap2e",
    hotspots: [
      { view: "anterior", x: 110, y: 184, rx: 28, ry: 12, shape: "ellipse" },
      { view: "posterior", x: 110, y: 184, rx: 28, ry: 12, shape: "ellipse" },
    ],
  },

  // ======================== LOWER BODY — MUSCLES ========================
  {
    id: "anat-glute-max",
    name: "Gluteus Maximus",
    latinOrClinicalName: "M. gluteus maximus",
    region: "lower_body",
    layer: "muscles",
    summary: "Largest hip extensor powering standing up from squats, hip hinges, step-ups, and running propulsion.",
    primaryActions: ["Hip extension", "External hip rotation"],
    movementPatterns: ["Squat", "Hip Hinge", "Lunge", "Locomotion"],
    coachingExplanation: "Cue driving hips tall to stand up cleanly at the top of squats and hinges without over-arching the lower back past neutral.",
    commonObservation: "Hyperextending the lower back at lockout instead of finishing with glute-driven hip extension.",
    relatedExerciseIds: ["squat", "rdl", "glute-bridge", "reverse-lunge"],
    relatedLessonIds: ["m1-l2", "m2-l3", "m3-l1", "m5-l3"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 92, y: 198, rx: 16, ry: 16, shape: "ellipse", bilateralMirrorX: 128 }],
  },
  {
    id: "anat-glute-medius",
    name: "Gluteus Medius",
    latinOrClinicalName: "M. gluteus medius",
    region: "lower_body",
    layer: "muscles",
    summary: "Lateral hip stabilizer keeping the pelvis level and knee aligned during single-leg stances, lunges, and running.",
    primaryActions: ["Hip abduction", "Single-leg pelvic stabilization"],
    movementPatterns: ["Reverse Lunge", "Running", "Squat Knee Tracking"],
    coachingExplanation: "During reverse lunges and squats, cue 'track your knee in line with your middle toes' to recruit lateral hip control smoothly.",
    commonObservation: "Front knee caving inward (valgus drift) or opposite hip dropping in single-leg drills.",
    relatedExerciseIds: ["reverse-lunge", "squat", "glute-bridge"],
    relatedLessonIds: ["m3-l3"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 76, y: 186, rx: 9, ry: 11, shape: "ellipse", bilateralMirrorX: 144 }],
  },
  {
    id: "anat-quadriceps",
    name: "Quadriceps Femoris",
    latinOrClinicalName: "M. quadriceps femoris (Rectus femoris, Vasti)",
    region: "lower_body",
    layer: "muscles",
    summary: "Four anterior thigh muscles extending the knee during squats, lunges, stairs, and running stance absorption.",
    primaryActions: ["Knee extension", "Hip flexion (rectus femoris)"],
    movementPatterns: ["Squat", "Reverse Lunge", "Jumping / Locomotion"],
    coachingExplanation: "Control the lowering phase of squats and reverse lunges for 2–3 seconds to load the quads smoothly while keeping knee tracking comfortable.",
    commonObservation: "Dropping rapidly into the bottom of squats and bouncing out of the hole.",
    relatedExerciseIds: ["squat", "reverse-lunge", "jumping-jacks"],
    relatedLessonIds: ["m2-l2", "m3-l1", "m4-l1", "m6-l1"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "anterior", x: 92, y: 236, rx: 14, ry: 32, shape: "ellipse", bilateralMirrorX: 128 }],
  },
  {
    id: "anat-hamstrings",
    name: "Hamstrings",
    latinOrClinicalName: "M. biceps femoris / M. semitendinosus / M. semimembranosus",
    region: "lower_body",
    layer: "muscles",
    summary: "Posterior thigh group extending the hip and flexing the knee; key partners with glutes in hip hinges and running.",
    primaryActions: ["Hip extension", "Knee flexion", "Decelerates lower leg in running"],
    movementPatterns: ["Hip Hinge", "Running", "Glute Bridge"],
    coachingExplanation: "In a Romanian deadlift, maintain a soft unlocked knee and push the hips smoothly back until you feel a controlled hamstring stretch, then stand tall.",
    commonObservation: "Bending knees excessively (turning a hinge into a squat) or rounding the spine to reach deeper.",
    relatedExerciseIds: ["rdl", "glute-bridge", "reverse-lunge"],
    relatedLessonIds: ["m2-l3", "m4-l2", "m5-l2", "m6-l2"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 92, y: 238, rx: 13, ry: 30, shape: "ellipse", bilateralMirrorX: 128 }],
  },
  {
    id: "anat-calves",
    name: "Calves (Gastrocnemius & Soleus)",
    latinOrClinicalName: "M. gastrocnemius / M. soleus",
    region: "lower_body",
    layer: "muscles",
    summary: "Posterior lower-leg plantarflexors absorbing landing forces and propelling every walking, running, and jumping stride.",
    primaryActions: ["Ankle plantarflexion", "Gastrocnemius assists knee flexion"],
    movementPatterns: ["Running", "Jumping Jacks", "Ankle Stability"],
    coachingExplanation: "Progress jumping and running volume gradually so the calf–Achilles complex adapts safely without sudden spikes.",
    commonObservation: "Heavy flat-footed landings during jumping jacks or sudden mileage jumps causing calf tightness.",
    relatedExerciseIds: ["jumping-jacks", "calf-raise", "squat"],
    relatedLessonIds: ["m5-l1", "m5-l2", "m5-l3"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "posterior", x: 92, y: 312, rx: 10, ry: 24, shape: "ellipse", bilateralMirrorX: 128 }],
  },

  // ======================== LOWER BODY — JOINTS & LANDMARKS ========================
  {
    id: "anat-hip-joint",
    name: "Hip Joint",
    latinOrClinicalName: "Articulatio coxae",
    region: "lower_body",
    layer: "joints",
    summary: "Deep ball-and-socket joint bearing body weight and generating high force in hinges, squats, and stride extension.",
    primaryActions: ["Flexion/Extension", "Abduction/Adduction", "Internal/External rotation"],
    movementPatterns: ["Squat", "Hip Hinge", "Reverse Lunge"],
    coachingExplanation: "Individual hip anatomy varies—adjust squat stance width and slight toe-out angle so each client finds a comfortable, pinch-free depth.",
    commonObservation: "Forcing every client into one rigid narrow stance despite hip-shape differences.",
    relatedExerciseIds: ["squat", "rdl", "reverse-lunge"],
    relatedLessonIds: ["m2-l2", "m3-l2", "m7-l1", "m8-l1"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "anterior", x: 86, y: 194, shape: "pin", bilateralMirrorX: 134 }],
  },
  {
    id: "anat-knee-joint",
    name: "Knee Joint & Patella",
    latinOrClinicalName: "Articulatio genus / Patella",
    region: "lower_body",
    layer: "joints",
    summary: "Modified hinge joint linking femur and tibia; tracks smoothly when foot tripod and hip control stay aligned.",
    primaryActions: ["Flexion", "Extension"],
    movementPatterns: ["Squat", "Reverse Lunge", "Running"],
    coachingExplanation: "Forward knee travel over toes is normal in squats when heels stay down and the movement is pain-free; focus on steady tracking over the middle toes and pause/regress if sharp pain occurs.",
    commonObservation: "Knees caving inward under fatigue or abrupt pain-provoking depth drops.",
    relatedExerciseIds: ["squat", "reverse-lunge", "glute-bridge"],
    relatedLessonIds: ["m1-l3", "m2-l1", "m3-l2", "m7-l3"],
    sourceId: "src-openstax-ap2e",
    hotspots: [{ view: "anterior", x: 92, y: 280, shape: "pin", bilateralMirrorX: 128 }],
  },
  {
    id: "anat-ankle-joint",
    name: "Ankle Joint & Foot Tripod",
    latinOrClinicalName: "Articulatio talocruralis",
    region: "lower_body",
    layer: "joints",
    summary: "Dorsiflexion/plantarflexion hinge anchoring ground contact and determining how far the shin can travel in squats and lunges.",
    primaryActions: ["Dorsiflexion", "Plantarflexion"],
    movementPatterns: ["Squat", "Reverse Lunge", "Running", "Jumping Jacks"],
    coachingExplanation: "Limited ankle dorsiflexion commonly causes heels to lift in deep squats; cue balanced tripod pressure (heel, big toe base, little toe base) or use a slight heel lift while building mobility.",
    commonObservation: "Heels lifting off the floor or arches collapsing inward during squats.",
    relatedExerciseIds: ["squat", "reverse-lunge", "jumping-jacks"],
    relatedLessonIds: ["m3-l1", "m3-l2", "m5-l1", "m7-l3"],
    sourceId: "src-openstax-ap2e",
    hotspots: [
      { view: "anterior", x: 92, y: 348, shape: "pin", bilateralMirrorX: 128 },
      { view: "posterior", x: 92, y: 348, shape: "pin", bilateralMirrorX: 128 },
    ],
  },
];

export const ANATOMY_STRUCTURE_BY_ID = new Map(ANATOMY_STRUCTURES.map((s) => [s.id, s]));

export function searchAnatomyStructures(opts: {
  query?: string;
  region?: AnatomyRegion | "all";
  layer?: AnatomyLayer | "all";
}): AnatomyStructure[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  return ANATOMY_STRUCTURES.filter((s) => {
    if (opts.region && opts.region !== "all" && s.region !== opts.region) return false;
    if (opts.layer && opts.layer !== "all" && s.layer !== opts.layer) return false;
    if (!q) return true;
    const hay = [
      s.id,
      s.name,
      s.latinOrClinicalName,
      s.summary,
      ...s.primaryActions,
      ...s.movementPatterns,
      ...s.relatedExerciseIds,
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export function getRelatedExercisesForStructure(structureId: string) {
  const struct = ANATOMY_STRUCTURE_BY_ID.get(structureId);
  if (!struct) return [];
  const catalogMap = new Map(EXERCISE_KNOWLEDGE_CATALOG.map((e) => [e.id, e]));
  return struct.relatedExerciseIds
    .map((id) => catalogMap.get(id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));
}

export function getRelatedLessonsForStructure(structureId: string) {
  const struct = ANATOMY_STRUCTURE_BY_ID.get(structureId);
  if (!struct) return [];
  const lessonMap = new Map(ACADEMY_LESSONS.map((l) => [l.id, l]));
  return struct.relatedLessonIds
    .map((id) => lessonMap.get(id))
    .filter((l): l is NonNullable<typeof l> => Boolean(l));
}

export function getAnatomyStructuresForExercise(exerciseId: string): AnatomyStructure[] {
  return ANATOMY_STRUCTURES.filter((s) => s.relatedExerciseIds.includes(exerciseId));
}
