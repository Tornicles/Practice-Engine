import { exerciseById } from "./exercises";
import type { MuscleGroup } from "./types";

export interface VideoChapter {
  exerciseId: string;
  title: string;
  durationSec: number;
  repsLabel: string;
  tempo: string;
  voiceIntro: string;
  formCheckpoints: string[];
  muscles: MuscleGroup[];
}

export interface GuidedWorkoutVideo {
  id: string;
  title: string;
  category: "Strength" | "HIIT" | "Core" | "Mobility" | "Upper Body" | "Lower Body";
  level: "Beginner" | "Intermediate" | "All levels";
  totalMinutes: number;
  caloriesEst: number;
  equipmentLabel: string;
  summary: string;
  chapters: VideoChapter[];
}

function chapterFromExercise(
  exerciseId: string,
  durationSec: number,
  repsLabel: string,
  tempo: string,
  voiceIntro: string,
): VideoChapter {
  const ex = exerciseById.get(exerciseId);
  return {
    exerciseId,
    title: ex?.name ?? exerciseId,
    durationSec,
    repsLabel,
    tempo,
    voiceIntro,
    formCheckpoints: ex?.cues ?? ["Move with control", "Breathe steadily"],
    muscles: ex?.muscles ?? ["full"],
  };
}

export const GUIDED_WORKOUT_VIDEOS: readonly GuidedWorkoutVideo[] = [
  {
    id: "vid-companion-core-5",
    title: "Companion 5-Move Guided Session",
    category: "Strength",
    level: "All levels",
    totalMinutes: 14,
    caloriesEst: 165,
    equipmentLabel: "Bodyweight (+ optional row)",
    summary:
      "Core bodyweight session with squats, push-ups, reverse lunges, jumping jacks, and planks, plus a bent-over row finisher to test static companion fallback.",
    chapters: [
      chapterFromExercise(
        "squat",
        30,
        "3 × 15 reps",
        "3-1-1 tempo",
        "Plant your feet shoulder-width apart, sit your hips back and down, and drive up through both heels.",
      ),
      chapterFromExercise(
        "pushup",
        30,
        "3 × 12 reps",
        "2-1-1 tempo",
        "Brace your core in a straight line, lower your chest with elbows at forty-five degrees, and press up.",
      ),
      chapterFromExercise(
        "reverse-lunge",
        30,
        "3 × 10 / side",
        "2-1-1 tempo",
        "Step smoothly back into a balanced lunge, keep your torso tall, and drive through your front heel.",
      ),
      chapterFromExercise(
        "jumping-jack",
        28,
        "40s work · 20s rest",
        "Crisp rhythm",
        "Stay light on the balls of your feet and reach both arms cleanly overhead on every rep.",
      ),
      chapterFromExercise(
        "plank",
        30,
        "2 × 45 sec",
        "Isometric brace",
        "Pull your ribs down, squeeze your glutes, hold a straight line from shoulders to heels, and breathe.",
      ),
      chapterFromExercise(
        "db-row",
        28,
        "3 × 12 reps",
        "2-1-2 tempo",
        "Hinge at the hips with a flat back and pull smoothly toward your hip pockets.",
      ),
    ],
  },
  {
    id: "vid-full-body-forge",
    title: "Full-Body Forge Strength",
    category: "Strength",
    level: "All levels",
    totalMinutes: 18,
    caloriesEst: 210,
    equipmentLabel: "Bodyweight + Dumbbells",
    summary: "Complete head-to-toe strength demonstration with squat, press, hinge, row, and core lockout.",
    chapters: [
      chapterFromExercise(
        "goblet-squat",
        30,
        "3 × 12 reps",
        "3-1-1 tempo",
        "Hold the weight tight to your chest, sit your hips between your heels, and drive straight up.",
      ),
      chapterFromExercise(
        "db-press",
        30,
        "3 × 10 reps",
        "2-1-1 tempo",
        "Keep your upper back flat on the mat, lower elbows until they kiss the floor, and press smooth.",
      ),
      chapterFromExercise(
        "db-row",
        30,
        "3 × 12 reps",
        "2-1-2 tempo",
        "Hinge at the hips with a flat spine and pull the dumbbells straight toward your hip pockets.",
      ),
      chapterFromExercise(
        "rdl",
        30,
        "3 × 10 reps",
        "3-1-1 tempo",
        "Push your hips back while keeping weights close to your shins, then squeeze glutes to stand.",
      ),
      chapterFromExercise(
        "plank",
        30,
        "2 × 45 sec",
        "Isometric brace",
        "Stack shoulders over wrists, pull ribs down, squeeze your glutes, and breathe behind the brace.",
      ),
    ],
  },
  {
    id: "vid-hiit-burn",
    title: "12-Min HIIT Fat Burn Circuit",
    category: "HIIT",
    level: "Intermediate",
    totalMinutes: 12,
    caloriesEst: 185,
    equipmentLabel: "No equipment",
    summary: "High-output conditioning sequence with crisp jumping jacks, high knees, mountain climbers, and burpees.",
    chapters: [
      chapterFromExercise(
        "jumping-jack",
        25,
        "40s work · 20s rest",
        "Fast rhythm",
        "Stay light on the balls of your feet and reach hands all the way overhead.",
      ),
      chapterFromExercise(
        "high-knees",
        25,
        "40s work · 20s rest",
        "Quick cadence",
        "Drive knees up to hip height while pumping your arms cleanly in sync.",
      ),
      chapterFromExercise(
        "mountain-climber",
        25,
        "40s work · 20s rest",
        "Steady plank",
        "Keep your hips level and drive each knee sharply toward your chest.",
      ),
      chapterFromExercise(
        "burpee",
        25,
        "40s work · 20s rest",
        "Explosive flow",
        "Drop softly to plank, snap feet forward, and finish with a tall, controlled jump.",
      ),
    ],
  },
  {
    id: "vid-upper-power",
    title: "Dumbbell Upper Body Sculpt",
    category: "Upper Body",
    level: "All levels",
    totalMinutes: 16,
    caloriesEst: 165,
    equipmentLabel: "Dumbbells + Chair",
    summary: "Build chest, back, shoulders, and arms with clean joint-friendly tempo demonstrations.",
    chapters: [
      chapterFromExercise(
        "pushup",
        28,
        "3 × 12 reps",
        "2-1-1 tempo",
        "Keep one straight line from head to heels and lower your chest under control.",
      ),
      chapterFromExercise(
        "db-ohp",
        28,
        "3 × 10 reps",
        "2-0-1 tempo",
        "Brace your ribs down and press dumbbells straight overhead with biceps by your ears.",
      ),
      chapterFromExercise(
        "db-curl",
        28,
        "3 × 12 reps",
        "2-1-2 tempo",
        "Pin elbows by your ribs, curl with full squeeze at the top, and lower slowly.",
      ),
      chapterFromExercise(
        "chair-dip",
        28,
        "3 × 10 reps",
        "2-1-1 tempo",
        "Keep hips close to the bench edge, dip to ninety degrees, and press out strong.",
      ),
    ],
  },
  {
    id: "vid-lower-glute",
    title: "Lower Body & Glute Drive",
    category: "Lower Body",
    level: "Beginner",
    totalMinutes: 15,
    caloriesEst: 175,
    equipmentLabel: "Bodyweight",
    summary: "Knee-friendly lower body demo built for runners and strength builders.",
    chapters: [
      chapterFromExercise(
        "squat",
        28,
        "3 × 15 reps",
        "3-1-1 tempo",
        "Track knees over toes, drop hips with control, and drive evenly through the whole foot.",
      ),
      chapterFromExercise(
        "split-squat",
        28,
        "3 × 10 / side",
        "2-1-1 tempo",
        "Drop your back knee straight down with torso tall, then push up through the front heel.",
      ),
      chapterFromExercise(
        "glute-bridge",
        28,
        "3 × 15 reps",
        "2-2-1 tempo",
        "Drive through your heels, pause and squeeze glutes at the top without arching your lower back.",
      ),
      chapterFromExercise(
        "calf-raise",
        24,
        "3 × 20 reps",
        "2-1-2 tempo",
        "Rise tall onto the balls of your feet, pause at the top, and lower slowly.",
      ),
    ],
  },
  {
    id: "vid-core-posture",
    title: "Core Stability & Desk Reset",
    category: "Core",
    level: "Beginner",
    totalMinutes: 10,
    caloriesEst: 95,
    equipmentLabel: "Mat only",
    summary: "Low-impact core endurance and back extension video built to undo long hours at a desk.",
    chapters: [
      chapterFromExercise(
        "dead-bug",
        28,
        "3 × 10 / side",
        "3-1-3 tempo",
        "Press your lower back firmly into the floor as opposite arm and leg extend.",
      ),
      chapterFromExercise(
        "superman",
        28,
        "3 × 12 reps",
        "2-2-2 tempo",
        "Lift chest and thighs smoothly off the mat, squeeze upper back, and lower with control.",
      ),
      chapterFromExercise(
        "bicycle",
        28,
        "3 × 16 reps",
        "Controlled twist",
        "Rotate ribcage toward the opposite knee while keeping your lower back anchored.",
      ),
      chapterFromExercise(
        "plank",
        28,
        "2 × 45 sec",
        "Isometric hold",
        "Hold a rock-solid straight line from head to heels and keep your breathing calm.",
      ),
    ],
  },
] as const;

export function totalVideoDurationSec(video: GuidedWorkoutVideo): number {
  return video.chapters.reduce((sum, ch) => sum + ch.durationSec, 0);
}

export function buildSingleExerciseVideo(exerciseId: string): GuidedWorkoutVideo {
  const ex = exerciseById.get(exerciseId);
  const name = ex?.name ?? exerciseId;
  const cues = ex?.cues ?? ["Control the tempo", "Keep core braced"];
  return {
    id: `single-${exerciseId}`,
    title: `${name} — Form Demo`,
    category: "Strength",
    level: ex?.level === 1 ? "Beginner" : ex?.level === 2 ? "Intermediate" : "All levels",
    totalMinutes: 2,
    caloriesEst: 25,
    equipmentLabel: ex?.equipment.join(", ") || "Bodyweight",
    summary: `Step-by-step HD form walkthrough for ${name}.`,
    chapters: [
      {
        exerciseId,
        title: name,
        durationSec: 24,
        repsLabel: "Demo loop · 3 × 10–12",
        tempo: "2-1-2 controlled",
        voiceIntro: `${name}. ${cues.join(". ")}.`,
        formCheckpoints: cues,
        muscles: ex?.muscles ?? ["full"],
      },
    ],
  };
}

export function resolveChapterAtTime(
  video: GuidedWorkoutVideo,
  timeSec: number,
): { chapter: VideoChapter; chapterIndex: number; chapterElapsedSec: number; chapterProgress: number } {
  const safeTime = Math.max(0, timeSec);
  let cursor = 0;
  for (let i = 0; i < video.chapters.length; i++) {
    const ch = video.chapters[i];
    if (safeTime < cursor + ch.durationSec || i === video.chapters.length - 1) {
      const elapsed = Math.min(ch.durationSec, Math.max(0, safeTime - cursor));
      return {
        chapter: ch,
        chapterIndex: i,
        chapterElapsedSec: elapsed,
        chapterProgress: ch.durationSec > 0 ? elapsed / ch.durationSec : 0,
      };
    }
    cursor += ch.durationSec;
  }
  const fallback = video.chapters[0];
  return { chapter: fallback, chapterIndex: 0, chapterElapsedSec: 0, chapterProgress: 0 };
}
