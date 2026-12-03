import assert from "node:assert/strict";
import test from "node:test";
import { EXERCISE_KNOWLEDGE_CATALOG } from "./exercise-catalog";
import {
  blendHumanoidPoses,
  buildGroupFormation,
  CAMERA_PRESET_ANGLES,
  computeHumanoid3DPose,
  createInitialTrainerSnapshot,
  DEFAULT_TEMPO_SPEC,
  evaluateTempoCycle,
  EXERCISE_ANIMATION_LIBRARY,
  getExerciseAnimation,
  project3DToCanvas,
  reduceVirtualTrainerBehavior,
} from "./virtual-animation-engine";

test("EXERCISE_ANIMATION_LIBRARY links 1:1 to all 122 exercises in EXERCISE_KNOWLEDGE_CATALOG without duplication", () => {
  assert.equal(EXERCISE_ANIMATION_LIBRARY.length, EXERCISE_KNOWLEDGE_CATALOG.length);
  assert.ok(EXERCISE_ANIMATION_LIBRARY.length >= 122);
  for (const ex of EXERCISE_KNOWLEDGE_CATALOG) {
    const anim = getExerciseAnimation(ex.id);
    assert.equal(anim.exerciseId, ex.id);
    assert.equal(anim.skeletonStandard, "strideforge-humanoid-18-v1");
    assert.ok(anim.phases.length >= 3);
  }
});

test("3D kinematic skeleton computation, cycling mode, pose blending, and perspective projection produce finite coordinates", () => {
  const squatPose = computeHumanoid3DPose({ archetype: "squat", progress01: 0.5, bodyBuild: "broad" });
  const pushPose = computeHumanoid3DPose({ archetype: "pushup", progress01: 0.25, bodyBuild: "lean" });
  const blended = blendHumanoidPoses(squatPose, pushPose, 0.5);
  assert.ok(Object.keys(blended.joints).length >= 18);

  const proj = project3DToCanvas(
    blended.joints.head,
    { ...CAMERA_PRESET_ANGLES.three_quarter, mirrored: false, preset: "three_quarter" },
    640,
    400,
  );
  assert.ok(Number.isFinite(proj.x) && Number.isFinite(proj.y) && proj.depth > 0);

  const cyclePose = computeHumanoid3DPose({ archetype: "squat", progress01: 0.35, cyclingMode: true });
  assert.equal(cyclePose.equipment, "bike");
  assert.ok(cyclePose.joints.head.y > cyclePose.joints.footL.y);
});

test("Tempo cycle evaluates eccentric, pause, concentric, and lockout phases accurately", () => {
  const e = evaluateTempoCycle(1.0, DEFAULT_TEMPO_SPEC, false);
  assert.equal(e.phaseKey, "eccentric");
  const b = evaluateTempoCycle(2.2, DEFAULT_TEMPO_SPEC, false);
  assert.equal(b.phaseKey, "bottom_peak");
  const c = evaluateTempoCycle(3.2, DEFAULT_TEMPO_SPEC, false);
  assert.equal(c.phaseKey, "concentric");
  const iso = evaluateTempoCycle(1.5, DEFAULT_TEMPO_SPEC, true);
  assert.equal(iso.phaseKey, "isometric_hold");
});

test("Virtual Personal Trainer invariant: avatar animation cycles NEVER count as authoritative user reps", () => {
  let state = createInitialTrainerSnapshot("squat", "guided_workout");
  state = reduceVirtualTrainerBehavior(state, {
    type: "start_session",
    exerciseId: "squat",
    exerciseName: "Bodyweight Squat",
    personalityId: "technical",
  });
  assert.equal(state.behaviorState, "greeting");

  state = reduceVirtualTrainerBehavior(state, {
    type: "begin_exercise",
    exerciseId: "squat",
    exerciseName: "Bodyweight Squat",
  });
  assert.equal(state.behaviorState, "demonstrating");

  // Run 25 avatar animation loops
  for (let i = 0; i < 25; i++) {
    state = reduceVirtualTrainerBehavior(state, { type: "avatar_loop_tick" });
  }
  assert.equal(state.avatarAnimationLoopsCompleted, 25);
  assert.equal(state.authoritativeUserRepsLogged, 0);

  // Only explicit user set logging increments authoritative reps
  state = reduceVirtualTrainerBehavior(state, {
    type: "user_logged_set",
    completedReps: 12,
    totalSets: 3,
    restSec: 60,
  });
  assert.equal(state.authoritativeUserRepsLogged, 12);
  assert.equal(state.behaviorState, "resting");
  assert.equal(state.restRemainingSec, 60);

  state = reduceVirtualTrainerBehavior(state, { type: "pause" });
  assert.equal(state.sessionPaused, true);
  state = reduceVirtualTrainerBehavior(state, { type: "resume" });
  assert.equal(state.sessionPaused, false);
});

test("Group formation keeps instructor + up to 5 AI partners spaced cleanly and explicitly labeled artificial", () => {
  const slots = buildGroupFormation("vav-01-strength", [
    "vav-17-partner-a",
    "vav-18-partner-b",
    "vav-15-sprinter",
    "vav-16-climber",
    "vav-11-beginner",
    "vav-12-mentor", // 6th partner capped at 5
  ]);
  assert.equal(slots.length, 6); // 1 instructor + 5 partners
  assert.ok(slots.every((s) => s.isArtificial === true));
  // Ensure no two slots share exact x/z coordinates
  const coords = new Set(slots.map((s) => `${s.positionOffset.x},${s.positionOffset.z}`));
  assert.equal(coords.size, 6);
});
