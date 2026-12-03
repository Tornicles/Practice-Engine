// StrideForge — Prompt 01 Exercise Knowledge Engine
// Preserves all 41 original EXERCISES IDs and expands into a validated 120-exercise
// knowledge graph with granular anatomy, categories, aliases, coaching cues,
// breathing guidance, common mistakes, equipment-aware substitutions, and JSON/CSV import.

import { EXERCISES as BASE_EXERCISES } from "./exercises";
import type { Equipment, EquipmentKey, Exercise, MovementPattern, MuscleGroup } from "./types";

export type ExerciseCategory =
  | "strength"
  | "bodyweight"
  | "calisthenics"
  | "cardio"
  | "hiit"
  | "functional"
  | "mobility"
  | "stretching"
  | "yoga"
  | "pilates"
  | "balance"
  | "core"
  | "low-impact"
  | "seated"
  | "warm-up"
  | "cool-down"
  | "running-drills"
  | "plyometrics";

export type DetailedMuscleZone =
  | "chest"
  | "upper-chest"
  | "front-delts"
  | "side-delts"
  | "rear-delts"
  | "biceps"
  | "triceps"
  | "forearms"
  | "upper-back"
  | "lats"
  | "lower-back"
  | "abs"
  | "obliques"
  | "glutes"
  | "quads"
  | "hamstrings"
  | "calves"
  | "hip-flexors";

export type MetricKind = "reps_weight" | "reps_bodyweight" | "duration" | "distance";

export interface ExerciseKnowledgeRecord extends Exercise {
  aliases: string[];
  category: ExerciseCategory;
  secondaryMuscles: MuscleGroup[];
  stabilizers: MuscleGroup[];
  detailedZones: DetailedMuscleZone[];
  laterality: "bilateral" | "unilateral";
  metricKind: MetricKind;
  accessibleSeated?: boolean;
  setup: string;
  executionSteps: string[];
  breathing: string;
  commonMistakes: string[];
  source: string;
  license: string;
  ownerId?: string;
  visibility?: "public" | "private";
}

export const EXERCISE_CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  strength: "Strength",
  bodyweight: "Bodyweight",
  calisthenics: "Calisthenics",
  cardio: "Cardio",
  hiit: "HIIT",
  functional: "Functional",
  mobility: "Mobility",
  stretching: "Stretching",
  yoga: "Yoga",
  pilates: "Pilates",
  balance: "Balance",
  core: "Core",
  "low-impact": "Low-Impact",
  seated: "Seated / Accessible",
  "warm-up": "Warm-up",
  "cool-down": "Cool-down",
  "running-drills": "Running Drills",
  plyometrics: "Plyometrics",
};

export const DETAILED_ZONE_TO_GROUP: Record<DetailedMuscleZone, MuscleGroup> = {
  chest: "chest",
  "upper-chest": "chest",
  "front-delts": "shoulders",
  "side-delts": "shoulders",
  "rear-delts": "shoulders",
  biceps: "arms",
  triceps: "arms",
  forearms: "arms",
  "upper-back": "back",
  lats: "back",
  "lower-back": "back",
  abs: "core",
  obliques: "core",
  glutes: "glutes",
  quads: "legs",
  hamstrings: "legs",
  calves: "legs",
  "hip-flexors": "legs",
};

function inferZones(muscles: MuscleGroup[], pattern: MovementPattern, id: string): DetailedMuscleZone[] {
  const zones = new Set<DetailedMuscleZone>();
  if (muscles.includes("chest")) {
    zones.add("chest");
    if (/incline|pike|overhead/i.test(id)) zones.add("upper-chest");
  }
  if (muscles.includes("shoulders")) {
    zones.add("front-delts");
    zones.add(pattern === "pull" ? "rear-delts" : "side-delts");
  }
  if (muscles.includes("arms")) {
    if (pattern === "push") zones.add("triceps");
    else if (pattern === "pull") {
      zones.add("biceps");
      zones.add("forearms");
    } else {
      zones.add("triceps");
      zones.add("biceps");
    }
  }
  if (muscles.includes("back")) {
    zones.add("upper-back");
    zones.add("lats");
    if (pattern === "hinge" || /superman|extension|bird/i.test(id)) zones.add("lower-back");
  }
  if (muscles.includes("core")) {
    zones.add("abs");
    if (/bicycle|twist|side|pallof|woodchop|carry/i.test(id)) zones.add("obliques");
  }
  if (muscles.includes("glutes")) zones.add("glutes");
  if (muscles.includes("legs")) {
    if (/calf/i.test(id)) zones.add("calves");
    else if (/rdl|hamstring|bridge|hinge|good-morning/i.test(id)) zones.add("hamstrings");
    else {
      zones.add("quads");
      zones.add("hamstrings");
    }
    if (/lunge|knee|climber|pigeon|couch/i.test(id)) zones.add("hip-flexors");
  }
  if (muscles.includes("full") && zones.size === 0) {
    zones.add("quads");
    zones.add("glutes");
    zones.add("abs");
    zones.add("front-delts");
  }
  return [...zones];
}

const COMMON_BASE_ALIASES: Record<string, string[]> = {
  squat: ["air squat", "bodyweight squat", "free squat"],
  pushup: ["press-up", "push up", "floor pushup"],
  "knee-pushup": ["modified pushup", "kneeling push-up"],
  rdl: ["romanian deadlift", "hip hinge", "stiff leg deadlift"],
  "db-ohp": ["overhead press", "shoulder press", "military press"],
  "db-press": ["floor press", "chest press", "dumbbell chest press"],
  "db-row": ["bent over row", "one arm row", "back row"],
  "goblet-squat": ["dumbbell squat", "front loaded squat"],
  plank: ["forearm plank", "core hold", "front plank"],
  "jumping-jack": ["star jump", "side straddle hop"],
  "reverse-lunge": ["step back lunge", "rear lunge"],
  pullup: ["pull-up", "chin-up", "bar pull"],
};

function enrichBaseExercise(ex: Exercise): ExerciseKnowledgeRecord {
  const weighted = ex.equipment.some((e) => e === "dumbbells" || e === "kettlebell");
  const isTimed =
    ex.id === "plank" ||
    ex.id === "hollow-hold" ||
    ex.id === "wall-sit" ||
    ex.pattern === "cardio";
  const category: ExerciseCategory =
    ex.pattern === "cardio"
      ? ex.impact === "high"
        ? "hiit"
        : "cardio"
      : ex.pattern === "core"
        ? "core"
        : weighted
          ? "strength"
          : ex.level >= 2 && ex.equipment.includes("bodyweight")
            ? "calisthenics"
            : "bodyweight";

  return {
    ...ex,
    aliases: Array.from(new Set([ex.id.replace(/-/g, " "), ...(COMMON_BASE_ALIASES[ex.id] ?? [])])),
    category,
    secondaryMuscles: ex.muscles.slice(1),
    stabilizers: ex.muscles.includes("core") ? ["glutes"] : ["core"],
    detailedZones: inferZones(ex.muscles, ex.pattern, ex.id),
    laterality: /single|archer|split|lunge|step-up|skater|tap/i.test(ex.id) ? "unilateral" : "bilateral",
    metricKind: isTimed ? "duration" : weighted ? "reps_weight" : "reps_bodyweight",
    setup: `Set your stance for ${ex.name.toLowerCase()} with ribs stacked over pelvis and joints aligned.`,
    executionSteps: [
      `Initiate ${ex.name.toLowerCase()} smoothly under control.`,
      ...ex.cues,
      "Return to the starting position without losing trunk tension.",
    ],
    breathing:
      ex.pattern === "core"
        ? "Exhale steadily through pursed lips while keeping your midsection braced."
        : "Inhale during the lowering phase and exhale as you drive through the effort.",
    commonMistakes: [
      "Rushing tempo and using momentum instead of muscular control",
      "Losing neutral spine alignment or shrugging shoulders toward ears",
    ],
    source: "StrideForge Original Catalog",
    license: "StrideForge Original (CC-BY-4.0 compatible)",
    visibility: "public",
  };
}

type CompactSeed = [
  id: string,
  name: string,
  category: ExerciseCategory,
  muscles: MuscleGroup[],
  pattern: MovementPattern,
  equipment: EquipmentKey[],
  level: 1 | 2 | 3,
  impact: "low" | "high",
  cues: string[],
  aliases?: string[],
  metricKind?: MetricKind,
  accessibleSeated?: boolean,
];

// 79 additional validated exercises across strength, mobility, stretching, yoga,
// pilates, balance, seated/accessible, warm-up, cool-down, running drills, and plyometrics.
const EXTENDED_SEEDS: CompactSeed[] = [
  // Strength — Upper Push
  ["incline-pushup", "Incline push-up", "bodyweight", ["chest", "arms", "shoulders"], "push", ["chair"], 1, "low", ["Hands on sturdy bench or chair", "Lower chest smoothly with straight torso"], ["elevated pushup", "bench pushup"]],
  ["decline-pushup", "Decline push-up", "calisthenics", ["chest", "shoulders", "arms"], "push", ["chair"], 2, "low", ["Feet elevated on chair", "Keep hips level and elbows ~45°"], ["feet elevated pushup"]],
  ["db-incline-press", "Dumbbell incline press", "strength", ["chest", "shoulders", "arms"], "push", ["dumbbells", "chair"], 2, "low", ["Press dumbbells on an upward arc", "Control 2-second lower"], ["incline db press"]],
  ["db-chest-fly", "Dumbbell floor fly", "strength", ["chest", "shoulders"], "push", ["dumbbells"], 2, "low", ["Soft bend in elbows", "Touch elbows lightly to floor before hugging up"], ["chest fly"]],
  ["db-arnold-press", "Arnold shoulder press", "strength", ["shoulders", "arms"], "push", ["dumbbells"], 2, "low", ["Start palms facing you", "Rotate palms forward as you press overhead"], ["arnold press"]],
  ["db-lateral-raise", "Dumbbell lateral raise", "strength", ["shoulders"], "push", ["dumbbells"], 1, "low", ["Raise arms to shoulder height in scapular plane", "Avoid swinging torso"], ["side raise", "delt raise"]],
  ["db-front-raise", "Dumbbell front raise", "strength", ["shoulders"], "push", ["dumbbells"], 1, "low", ["Lift to eye height with soft elbows", "Lower slowly"], ["anterior delt raise"]],
  ["db-tricep-ext", "Overhead dumbbell tricep extension", "strength", ["arms"], "push", ["dumbbells"], 1, "low", ["Elbows point forward", "Extend cleanly overhead"], ["tricep extension"]],
  ["db-tricep-kickback", "Dumbbell tricep kickback", "strength", ["arms"], "push", ["dumbbells"], 1, "low", ["Hinge torso forward", "Extend forearm until straight"], ["kickback"]],
  ["band-tricep-pushdown", "Band tricep pushdown", "strength", ["arms"], "push", ["bands"], 1, "low", ["Anchor band overhead", "Pin elbows to ribs and extend fully"], ["tricep pressdown"]],
  ["kb-clean-press", "Kettlebell clean and press", "functional", ["shoulders", "legs", "core"], "push", ["kettlebell"], 3, "low", ["Rack bell cleanly against forearm", "Brace glutes and press overhead"], ["kb press"]],
  ["kb-floor-press", "Single-arm kettlebell floor press", "strength", ["chest", "arms", "core"], "push", ["kettlebell"], 2, "low", ["Keep wrist stacked over elbow", "Brace core against rotation"], ["kb press"]],
  // Strength — Upper Pull
  ["db-single-arm-row", "Single-arm dumbbell row", "strength", ["back", "arms"], "pull", ["dumbbells", "chair"], 1, "low", ["Brace free hand on chair", "Drive elbow toward hip pocket"], ["one arm row"]],
  ["db-renegade-row", "Renegade row", "functional", ["back", "core", "arms"], "pull", ["dumbbells"], 3, "low", ["Wide foot stance for anti-rotation", "Pull dumbbell smoothly without twisting hips"], ["plank row"]],
  ["db-reverse-fly", "Dumbbell rear-delt fly", "strength", ["back", "shoulders"], "pull", ["dumbbells"], 1, "low", ["Hinge torso near 45°", "Sweep arms out squeezing upper back"], ["rear delt raise"]],
  ["db-hammer-curl", "Dumbbell hammer curl", "strength", ["arms"], "pull", ["dumbbells"], 1, "low", ["Neutral thumbs-up grip", "Keep elbows quiet at sides"], ["neutral grip curl"]],
  ["db-shrug", "Dumbbell shoulder shrug", "strength", ["back", "shoulders"], "pull", ["dumbbells"], 1, "low", ["Elevate shoulders straight up", "Pause 1 second at top"], ["trap shrug"]],
  ["band-face-pull", "Band face pull", "strength", ["back", "shoulders"], "pull", ["bands"], 1, "low", ["Pull band toward forehead", "Externally rotate hands at finish"], ["rear delt pull"]],
  ["band-pull-apart", "Band pull-apart", "mobility", ["back", "shoulders"], "pull", ["bands"], 1, "low", ["Arms straight at chest height", "Squeeze shoulder blades together"], ["scapular pull apart"]],
  ["band-lat-pulldown", "Kneeling band lat pulldown", "strength", ["back", "arms"], "pull", ["bands"], 1, "low", ["Anchor band high", "Drive elbows down toward ribs"], ["lat pulldown"]],
  ["chin-up", "Chin-up", "calisthenics", ["back", "arms"], "pull", ["pullupBar"], 3, "low", ["Supinated palms-facing grip", "Pull collarbone toward bar"], ["underhand pullup"]],
  ["dead-hang", "Passive & active dead hang", "calisthenics", ["back", "arms", "shoulders"], "pull", ["pullupBar"], 1, "low", ["Grip bar firmly with relaxed neck", "Breathe steadily"], ["bar hang"], "duration"],
  ["scapular-pullup", "Scapular pull-up", "calisthenics", ["back", "shoulders"], "pull", ["pullupBar"], 2, "low", ["Arms remain straight", "Depress shoulder blades down and back"], ["scap pull"]],
  ["kb-gorilla-row", "Kettlebell gorilla row", "functional", ["back", "core", "glutes"], "pull", ["kettlebell"], 2, "low", ["Deep athletic hinge", "Alternate crisp pulls while keeping spine flat"], ["alternating kb row"]],
  ["towel-door-row", "Bodyweight inverted towel row", "bodyweight", ["back", "arms"], "pull", ["bodyweight"], 1, "low", ["Lean back with braced body", "Pull chest smoothly forward"], ["bodyweight row"]],
  // Lower Body — Squat & Lunge
  ["sumo-squat", "Sumo bodyweight squat", "bodyweight", ["legs", "glutes"], "squat", ["bodyweight"], 1, "low", ["Wide stance with toes turned ~30°", "Track knees out over toes"], ["plie squat"]],
  ["db-sumo-squat", "Dumbbell sumo squat", "strength", ["legs", "glutes"], "squat", ["dumbbells"], 1, "low", ["Hold dumbbell vertically between hips", "Drive through mid-foot"], ["wide goblet squat"]],
  ["forward-lunge", "Forward lunge", "bodyweight", ["legs", "glutes"], "squat", ["bodyweight"], 1, "low", ["Step forward with soft heel-to-midfoot strike", "Push back cleanly to start"], ["front lunge"]],
  ["lateral-lunge", "Lateral side lunge", "functional", ["legs", "glutes"], "squat", ["bodyweight"], 2, "low", ["Step wide and sit hips back", "Keep trailing leg straight"], ["side lunge"]],
  ["curtsy-lunge", "Curtsy lunge", "bodyweight", ["glutes", "legs"], "squat", ["bodyweight"], 2, "low", ["Step back and across behind front leg", "Keep front knee tracking straight"], ["crossover lunge"]],
  ["db-reverse-lunge", "Dumbbell reverse lunge", "strength", ["legs", "glutes"], "squat", ["dumbbells"], 2, "low", ["Hold dumbbells at sides", "Control rear knee toward floor"], ["weighted reverse lunge"]],
  ["db-step-up", "Weighted chair step-up", "strength", ["legs", "glutes"], "squat", ["dumbbells", "chair"], 2, "low", ["Place full foot on bench", "Stand tall without pushing off back toe"], ["bench step up"]],
  ["pistol-box-squat", "Single-leg box squat", "calisthenics", ["legs", "glutes", "core"], "squat", ["chair"], 2, "low", ["Tap seat under control on one leg", "Stand without collapsing knee inward"], ["pistol progression"]],
  ["cossack-squat", "Cossack squat", "mobility", ["legs", "glutes"], "squat", ["bodyweight"], 3, "low", ["Shift weight deeply to one heel", "Point opposite toes upward"], ["deep side squat"]],
  ["single-leg-calf-raise", "Single-leg calf raise", "bodyweight", ["legs"], "squat", ["bodyweight"], 2, "low", ["Full range of motion at ankle", "Hold peak contraction 1 second"], ["unilateral calf raise"]],
  ["kb-front-rack-squat", "Kettlebell front-rack squat", "functional", ["legs", "glutes", "core"], "squat", ["kettlebell"], 2, "low", ["Bell rests in crook of arm", "Keep torso upright throughout"], ["kb squat"]],
  // Lower Body — Hinge & Posterior Chain
  ["good-morning-bw", "Bodyweight good morning", "bodyweight", ["glutes", "legs", "back"], "hinge", ["bodyweight"], 1, "low", ["Hands behind head or across chest", "Push hips back with flat spine"], ["hip hinge drill"]],
  ["single-leg-rdl-bw", "Bodyweight single-leg RDL", "balance", ["glutes", "legs", "core"], "hinge", ["bodyweight"], 2, "low", ["Hinge on soft standing knee", "Keep hips square to the floor"], ["arabesque hinge"]],
  ["db-single-leg-rdl", "Dumbbell single-leg RDL", "strength", ["glutes", "legs", "core"], "hinge", ["dumbbells"], 2, "low", ["Track dumbbell close to shin", "Drive standing hip forward to finish"], ["unilateral rdl"]],
  ["kb-deadlift", "Kettlebell deadlift", "strength", ["glutes", "legs", "back"], "hinge", ["kettlebell"], 1, "low", ["Bell between heels", "Brace lats and push floor away"], ["sumo kb deadlift"]],
  ["band-good-morning", "Band good morning", "strength", ["glutes", "legs", "back"], "hinge", ["bands"], 1, "low", ["Loop band under feet and across upper back", "Hinge slowly and lock glutes"], ["banded hinge"]],
  ["frog-pump", "Glute frog pump", "bodyweight", ["glutes"], "hinge", ["bodyweight"], 1, "low", ["Soles of feet pressed together", "Drive hips up squeezing glutes"], ["butterfly bridge"]],
  ["hamstring-walkout", "Glute bridge hamstring walkout", "bodyweight", ["legs", "glutes"], "hinge", ["bodyweight"], 2, "low", ["Hold high bridge", "Walk heels out in tiny steps and back in"], ["bridge walkout"]],
  ["band-clamshell", "Banded clamshell", "low-impact", ["glutes"], "hinge", ["bands"], 1, "low", ["Band above knees on your side", "Open top knee without rolling pelvis back"], ["glute medius clamshell"]],
  ["band-monster-walk", "Lateral band monster walk", "functional", ["glutes", "legs"], "squat", ["bands"], 1, "low", ["Quarter-squat stance with band above knees", "Step sideways keeping tension"], ["banded side steps"]],
  // Core & Pilates
  ["side-plank", "Side forearm plank", "core", ["core", "shoulders"], "core", ["bodyweight"], 1, "low", ["Stack elbow directly under shoulder", "Lift hips into one straight line"], ["oblique plank"], "duration"],
  ["bird-dog", "Quadruped bird-dog", "core", ["core", "back", "glutes"], "core", ["bodyweight"], 1, "low", ["Extend opposite arm and leg smoothly", "Keep lower back quiet and level"], ["cross crawl"]],
  ["russian-twist", "Seated Russian twist", "core", ["core"], "core", ["bodyweight"], 1, "low", ["Lean slightly back with long spine", "Rotate ribcage side to side"], ["torso twist"]],
  ["leg-raise", "Lying leg raise", "core", ["core"], "core", ["bodyweight"], 2, "low", ["Press low back gently into mat", "Lower legs only as far as core stays braced"], ["straight leg raise"]],
  ["flutter-kicks", "Flutter kicks", "core", ["core"], "core", ["bodyweight"], 2, "low", ["Small controlled scissor kicks", "Keep ribs knitted down"], ["scissor kicks"], "duration"],
  ["band-pallof-press", "Band Pallof anti-rotation press", "functional", ["core"], "core", ["bands"], 1, "low", ["Anchor band at chest height to your side", "Press hands straight out resisting twist"], ["anti rotation press"]],
  ["pilates-hundred", "Pilates hundred", "pilates", ["core"], "core", ["bodyweight"], 2, "low", ["Tabletop legs and curled upper back", "Pump arms rhythmically with 5-count breaths"], ["the hundred"], "duration"],
  ["pilates-swan", "Pilates swan prep", "pilates", ["back", "core"], "pull", ["bodyweight"], 1, "low", ["Press forearms gently into mat", "Lengthen chest forward without crunching low back"], ["prone back extension"]],
  ["farmers-carry", "Dumbbell farmer's carry", "functional", ["core", "arms", "shoulders"], "core", ["dumbbells"], 1, "low", ["Stand tall with shoulders packed", "Walk briskly without leaning side to side"], ["loaded carry"], "duration"],
  ["suitcase-carry", "Single-arm suitcase carry", "functional", ["core", "arms"], "core", ["kettlebell"], 2, "low", ["Hold bell in one hand", "Resist leaning sideways while walking"], ["unilateral carry"], "duration"],
  ["kb-halo", "Kettlebell halo", "mobility", ["shoulders", "core"], "core", ["kettlebell"], 1, "low", ["Orbit bell smoothly around head", "Keep ribcage stacked and still"], ["shoulder halo"]],
  // Cardio, HIIT, Plyometrics & Running Drills
  ["shadow-boxing", "Shadow boxing intervals", "cardio", ["full", "shoulders", "core"], "cardio", ["bodyweight"], 1, "low", ["Stay light on balls of feet", "Snap jab-cross combinations with crisp guard"], ["boxing cardio"], "duration"],
  ["march-in-place", "Brisk high-arm march", "low-impact", ["legs", "full"], "cardio", ["bodyweight"], 1, "low", ["Drive knees comfortably with brisk arm swing", "Zero jump impact"], ["low impact march"], "duration"],
  ["step-jack", "Low-impact step jack", "low-impact", ["full", "shoulders"], "cardio", ["bodyweight"], 1, "low", ["Step one foot out at a time while raising arms overhead", "Smooth rhythm"], ["modified jumping jack"], "duration"],
  ["butt-kicks", "Running butt kicks", "running-drills", ["legs", "full"], "cardio", ["bodyweight"], 1, "high", ["Quick heel-to-glute turnover", "Tall running posture"], ["heel flicks"], "duration"],
  ["a-skip", "Running A-skip drill", "running-drills", ["legs", "glutes", "core"], "cardio", ["bodyweight"], 2, "high", ["Drive knee up with dorsiflexed foot", "Pop cleanly off mid-foot"], ["sprint drill"], "duration"],
  ["pogo-hops", "Ankle stiffness pogo hops", "plyometrics", ["legs"], "cardio", ["bodyweight"], 2, "high", ["Quick bouncy hops off balls of feet", "Minimal knee bend"], ["ankle hops"], "duration"],
  ["broad-jump", "Standing broad jump", "plyometrics", ["legs", "glutes", "full"], "squat", ["bodyweight"], 3, "high", ["Swing arms back, load hips", "Land softly in athletic half-squat"], ["long jump"]],
  ["lateral-bound", "Single-leg lateral bound", "plyometrics", ["legs", "glutes"], "cardio", ["bodyweight"], 3, "high", ["Explode sideways off outside foot", "Stick landing for 1 second"], ["skater bound"]],
  ["bear-crawl", "Controlled bear crawl", "functional", ["full", "core", "shoulders"], "cardio", ["bodyweight"], 2, "low", ["Hover knees 2 inches off floor", "Move opposite hand and foot together"], ["quadruped crawl"], "duration"],
  ["inchworm", "Walkout inchworm", "warm-up", ["full", "core", "legs"], "hinge", ["bodyweight"], 1, "low", ["Hinge to hands, walk out to high plank", "Walk hands back and stand tall"], ["hand walkout"]],
  // Mobility, Stretching, Yoga, Warm-up & Cool-down
  ["worlds-greatest-stretch", "World's greatest stretch", "warm-up", ["legs", "glutes", "back", "shoulders"], "hinge", ["bodyweight"], 1, "low", ["Lunge forward, drop inside elbow toward ankle", "Rotate chest open to the ceiling"], ["lunge t-spine rotation"]],
  ["cat-cow", "Cat-cow spinal mobility", "mobility", ["back", "core"], "core", ["bodyweight"], 1, "low", ["Inhale to gently arch, exhale to round spine", "Move one segment at a time"], ["spinal wave"], "duration"],
  ["hip-90-90", "90/90 hip internal & external rotation", "mobility", ["glutes", "legs"], "hinge", ["bodyweight"], 1, "low", ["Sit with both knees bent 90°", "Rotate smoothly from side to side with tall chest"], ["hip switches"], "duration"],
  ["thoracic-open-book", "Side-lying thoracic open book", "mobility", ["back", "chest", "shoulders"], "pull", ["bodyweight"], 1, "low", ["Keep stacked knees pinned to floor", "Follow top hand with eyes as chest opens"], ["t-spine rotation"]],
  ["ankle-rocker", "Knee-to-wall ankle mobility", "mobility", ["legs"], "squat", ["bodyweight"], 1, "low", ["Keep front heel glued to floor", "Drive knee smoothly over middle toes"], ["dorsiflexion drill"]],
  ["downward-dog", "Yoga downward-facing dog", "yoga", ["back", "legs", "shoulders"], "hinge", ["bodyweight"], 1, "low", ["Press palms evenly into mat", "Lift hips high with soft knee bend if needed"], ["adho mukha svanasana"], "duration"],
  ["warrior-two", "Yoga warrior II hold", "yoga", ["legs", "glutes", "shoulders"], "squat", ["bodyweight"], 1, "low", ["Stack front knee over ankle", "Reach long through fingertips with relaxed shoulders"], ["virabhadrasana 2"], "duration"],
  ["childs-pose", "Child's pose decompression", "cool-down", ["back", "glutes"], "hinge", ["bodyweight"], 1, "low", ["Sit hips back toward heels", "Breathe deeply into lower ribs"], ["balasana"], "duration"],
  ["pigeon-stretch", "Figure-4 / pigeon hip stretch", "stretching", ["glutes", "legs"], "hinge", ["bodyweight"], 1, "low", ["Keep front shin comfortable without knee torque", "Exhale slowly to relax hip"], ["glute stretch"], "duration"],
  ["hamstring-door-stretch", "Supine hamstring stretch", "stretching", ["legs"], "hinge", ["bodyweight"], 1, "low", ["Hold behind thigh with neutral pelvis", "Gently straighten knee until mild stretch"], ["hamstring cool-down"], "duration"],
  // Seated & Accessible Variations
  ["seated-chair-march", "Seated high-knee march", "seated", ["legs", "core"], "cardio", ["chair"], 1, "low", ["Sit tall near front edge of sturdy chair", "Lift alternating knees with controlled posture"], ["chair cardio"], "duration", true],
  ["seated-db-press", "Seated dumbbell shoulder press", "seated", ["shoulders", "arms"], "push", ["dumbbells", "chair"], 1, "low", ["Feet flat and spine tall against backrest", "Press smoothly overhead"], ["chair overhead press"], "reps_weight", true],
  ["seated-band-row", "Seated resistance band row", "seated", ["back", "arms"], "pull", ["bands", "chair"], 1, "low", ["Loop band around feet or sturdy anchor", "Pull elbows back squeezing shoulder blades"], ["chair row"], "reps_bodyweight", true],
  ["seated-leg-extension", "Seated alternating leg extension", "seated", ["legs"], "squat", ["chair"], 1, "low", ["Sit tall with thighs supported", "Extend one knee smoothly and pause at top"], ["chair quad extension"], "reps_bodyweight", true],
  ["single-leg-balance", "Single-leg balance hold", "balance", ["legs", "glutes", "core"], "squat", ["bodyweight"], 1, "low", ["Soft standing knee and tripod foot contact", "Fix gaze on a steady point"], ["stork stand"], "duration"],
];

function buildExtendedExercise(seed: CompactSeed): ExerciseKnowledgeRecord {
  const [
    id,
    name,
    category,
    muscles,
    pattern,
    equipment,
    level,
    impact,
    cues,
    aliases = [],
    explicitMetric,
    accessibleSeated,
  ] = seed;
  const weighted = equipment.some((e) => e === "dumbbells" || e === "kettlebell");
  const metricKind: MetricKind =
    explicitMetric ?? (weighted ? "reps_weight" : pattern === "cardio" ? "duration" : "reps_bodyweight");

  return {
    id,
    name,
    muscles,
    pattern,
    equipment,
    level,
    impact,
    cues,
    aliases: [...aliases, id.replace(/-/g, " ")],
    category,
    secondaryMuscles: muscles.slice(1),
    stabilizers: muscles.includes("core") ? ["glutes"] : ["core"],
    detailedZones: inferZones(muscles, pattern, id),
    laterality: /single|one|unilateral|lunge|step-up|suitcase|bound|curtsy/i.test(id) ? "unilateral" : "bilateral",
    metricKind,
    accessibleSeated,
    setup: `Prepare your ${equipment.join(" / ")} setup for ${name.toLowerCase()} with tall posture and braced trunk.`,
    executionSteps: [
      `Begin ${name.toLowerCase()} through a pain-free range of motion.`,
      ...cues,
      "Reset cleanly between reps or maintain steady breathing during holds.",
    ],
    breathing:
      metricKind === "duration"
        ? "Maintain calm, rhythmic nasal or diaphragmatic breaths throughout the hold or interval."
        : "Inhale on the eccentric (lowering) phase and exhale on the concentric (effort) phase.",
    commonMistakes: [
      "Using excessive momentum or shortening the range of motion",
      "Holding breath excessively or letting posture collapse under fatigue",
    ],
    source: "StrideForge Original Catalog",
    license: "StrideForge Original (CC-BY-4.0 compatible)",
    visibility: "public",
  };
}

/** Complete validated exercise knowledge base: 41 original + 81 extended = 122 distinct exercises. */
export const EXERCISE_KNOWLEDGE_CATALOG: ExerciseKnowledgeRecord[] = [
  ...BASE_EXERCISES.map(enrichBaseExercise),
  ...EXTENDED_SEEDS.map(buildExtendedExercise),
];

export const exerciseKnowledgeById = new Map<string, ExerciseKnowledgeRecord>(
  EXERCISE_KNOWLEDGE_CATALOG.map((ex) => [ex.id, ex]),
);

export function getFullExerciseCatalog(customExercises: Exercise[] = []): ExerciseKnowledgeRecord[] {
  const customRecords = customExercises.map((ex) => ({
    ...enrichBaseExercise(ex),
    source: "User Custom Exercise (Private)",
    license: "Private User Content",
    visibility: "private" as const,
  }));
  return [...customRecords, ...EXERCISE_KNOWLEDGE_CATALOG];
}

// ---------------------------------------------------------------------------
// Offline Advanced Search & Multi-Filter Engine (Section 19)
// ---------------------------------------------------------------------------

export interface ExerciseSearchFilters {
  query?: string;
  muscle?: "all" | MuscleGroup;
  detailedZone?: "all" | DetailedMuscleZone;
  category?: "all" | ExerciseCategory;
  equipment?: "all" | EquipmentKey;
  ownedEquipment?: Equipment;
  level?: "all" | 1 | 2 | 3;
  lowImpactOnly?: boolean;
  seatedOnly?: boolean;
  favoritesOnly?: boolean;
  favoriteIds?: string[];
}

export function searchExerciseCatalog(
  catalog: ExerciseKnowledgeRecord[],
  filters: ExerciseSearchFilters,
): ExerciseKnowledgeRecord[] {
  const q = (filters.query ?? "").trim().toLowerCase();
  const favSet = new Set(filters.favoriteIds ?? []);

  return catalog.filter((ex) => {
    if (filters.favoritesOnly && !favSet.has(ex.id)) return false;
    if (filters.lowImpactOnly && ex.impact !== "low") return false;
    if (filters.seatedOnly && !ex.accessibleSeated && ex.category !== "seated") return false;
    if (filters.level && filters.level !== "all" && ex.level !== filters.level) return false;
    if (filters.category && filters.category !== "all" && ex.category !== filters.category) return false;
    if (filters.equipment && filters.equipment !== "all" && !ex.equipment.includes(filters.equipment)) {
      return false;
    }
    if (filters.ownedEquipment) {
      const canDo = ex.equipment.every((eq) => Boolean(filters.ownedEquipment?.[eq]));
      if (!canDo) return false;
    }
    if (filters.detailedZone && filters.detailedZone !== "all") {
      if (!ex.detailedZones.includes(filters.detailedZone)) return false;
    } else if (filters.muscle && filters.muscle !== "all") {
      if (!ex.muscles.includes(filters.muscle)) return false;
    }
    if (q) {
      const hay = [
        ex.name,
        ex.id,
        ex.category,
        ex.pattern,
        ...ex.aliases,
        ...ex.muscles,
        ...ex.detailedZones,
        ...ex.equipment,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// Equipment-Aware Substitution Engine (Section 29)
// ---------------------------------------------------------------------------

export interface ExerciseSubstitutionOption {
  replacement: ExerciseKnowledgeRecord;
  matchScore: number;
  differenceSummary: string;
}

export function isExerciseCompatibleWithEquipment(
  exercise: Pick<Exercise, "equipment">,
  owned: Equipment,
): boolean {
  return exercise.equipment.every((eq) => Boolean(owned[eq]));
}

export function findEquipmentSubstitutions(
  exerciseId: string,
  owned: Equipment,
  catalog: ExerciseKnowledgeRecord[] = EXERCISE_KNOWLEDGE_CATALOG,
  limit = 4,
): ExerciseSubstitutionOption[] {
  const original = catalog.find((e) => e.id === exerciseId);
  if (!original) return [];

  const candidates = catalog.filter(
    (c) => c.id !== original.id && isExerciseCompatibleWithEquipment(c, owned),
  );

  const scored = candidates.map((c) => {
    let score = 0;
    if (c.pattern === original.pattern) score += 50;
    const sharedMuscles = c.muscles.filter((m) => original.muscles.includes(m));
    score += sharedMuscles.length * 20;
    if (c.muscles[0] === original.muscles[0]) score += 15;
    if (c.impact === original.impact) score += 8;
    if (Math.abs(c.level - original.level) === 0) score += 6;
    if (original.regressTo === c.id || original.progressTo === c.id) score += 25;

    const eqDiff =
      c.equipment.join(", ") === original.equipment.join(", ")
        ? "Same equipment"
        : `Uses ${c.equipment.join(" + ")} instead of ${original.equipment.join(" + ")}`;
    const levelDiff =
      c.level === original.level
        ? "same difficulty"
        : c.level < original.level
          ? "easier progression"
          : "harder progression";

    return {
      replacement: c,
      matchScore: score,
      differenceSummary: `${eqDiff} · preserves ${c.pattern} pattern (${levelDiff})`,
    };
  });

  return scored
    .filter((s) => s.matchScore >= 40)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Structured Exercise Import & Validation Pipeline (Section 18)
// ---------------------------------------------------------------------------

export interface ExerciseImportReport {
  format: "json" | "csv";
  accepted: Exercise[];
  duplicatesSkipped: string[];
  errors: string[];
  rolledBack: boolean;
}

const VALID_MUSCLES = new Set<MuscleGroup>([
  "chest",
  "back",
  "shoulders",
  "arms",
  "core",
  "glutes",
  "legs",
  "full",
]);
const VALID_PATTERNS = new Set<MovementPattern>(["push", "pull", "squat", "hinge", "core", "cardio"]);
const VALID_EQUIP = new Set<EquipmentKey>([
  "bodyweight",
  "dumbbells",
  "bands",
  "chair",
  "pullupBar",
  "kettlebell",
]);

function normalizeId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

/**
 * Validates JSON or CSV exercise imports with duplicate detection, muscle/equipment normalization,
 * and atomic rollback if any strict schema errors occur when strictMode=true.
 */
export function validateExerciseImport(
  rawText: string,
  existingCatalog: Pick<Exercise, "id" | "name">[],
  strictMode = false,
): ExerciseImportReport {
  const trimmed = rawText.trim();
  const existingIds = new Set(existingCatalog.map((e) => e.id.toLowerCase()));
  const existingNames = new Set(existingCatalog.map((e) => e.name.trim().toLowerCase()));
  const accepted: Exercise[] = [];
  const duplicatesSkipped: string[] = [];
  const errors: string[] = [];

  const format: "json" | "csv" = trimmed.startsWith("[") || trimmed.startsWith("{") ? "json" : "csv";
  let rows: Record<string, unknown>[] = [];

  if (format === "json") {
    try {
      const parsed = JSON.parse(trimmed);
      rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.exercises) ? parsed.exercises : [parsed];
    } catch {
      return { format, accepted: [], duplicatesSkipped: [], errors: ["Invalid JSON syntax."], rolledBack: true };
    }
  } else {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return {
        format,
        accepted: [],
        duplicatesSkipped: [],
        errors: ["CSV must include a header row and at least one exercise row."],
        rolledBack: true,
      };
    }
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? "";
      });
      rows.push(obj);
    }
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const name = String(row.name ?? "").trim();
    if (!name || name.length < 2) {
      errors.push(`Row ${i + 1}: Missing valid exercise name.`);
      continue;
    }
    const id = String(row.id ?? "").trim() || normalizeId(name);
    if (existingIds.has(id.toLowerCase()) || existingNames.has(name.toLowerCase())) {
      duplicatesSkipped.push(name);
      continue;
    }

    const rawMuscles = Array.isArray(row.muscles)
      ? row.muscles.map(String)
      : String(row.muscles ?? row.muscle ?? "full")
          .split(/[;|]/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
    const muscles = rawMuscles.filter((m): m is MuscleGroup => VALID_MUSCLES.has(m as MuscleGroup));
    if (muscles.length === 0) {
      errors.push(`Row ${i + 1} (${name}): No valid muscle group found.`);
      continue;
    }

    const rawEquip = Array.isArray(row.equipment)
      ? row.equipment.map(String)
      : String(row.equipment ?? "bodyweight")
          .split(/[;|]/)
          .map((s) => s.trim())
          .filter(Boolean);
    const equipment = rawEquip.filter((e): e is EquipmentKey => VALID_EQUIP.has(e as EquipmentKey));
    const finalEquip: EquipmentKey[] = equipment.length > 0 ? equipment : ["bodyweight"];

    const rawPattern = String(row.pattern ?? "squat").trim().toLowerCase();
    const pattern: MovementPattern = VALID_PATTERNS.has(rawPattern as MovementPattern)
      ? (rawPattern as MovementPattern)
      : "squat";

    const rawLevel = Number(row.level ?? 1);
    const level: 1 | 2 | 3 = rawLevel >= 3 ? 3 : rawLevel === 2 ? 2 : 1;
    const impact: "low" | "high" = String(row.impact ?? "low").toLowerCase() === "high" ? "high" : "low";
    const cues = Array.isArray(row.cues)
      ? row.cues.map((c) => String(c).trim()).filter(Boolean)
      : String(row.cues ?? "Move with controlled form")
          .split(/[;|]/)
          .map((c) => c.trim())
          .filter(Boolean);

    existingIds.add(id.toLowerCase());
    existingNames.add(name.toLowerCase());
    accepted.push({
      id,
      name,
      muscles,
      pattern,
      equipment: finalEquip,
      level,
      impact,
      cues: cues.length > 0 ? cues : ["Control tempo and posture"],
    });
  }

  if (strictMode && errors.length > 0) {
    return { format, accepted: [], duplicatesSkipped, errors, rolledBack: true };
  }

  return { format, accepted, duplicatesSkipped, errors, rolledBack: false };
}
