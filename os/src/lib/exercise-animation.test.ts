import assert from "node:assert/strict";
import test from "node:test";
import { EXERCISES } from "./exercises";
import {
  ARCHETYPE_MOTIONS,
  computeSkeleton,
  interpolatePose,
  resolveAnimationArchetype,
  resolveAvatarAppearance,
  resolveExerciseProp,
} from "./exercise-animation";

test("every exercise in EXERCISES maps to a valid animation archetype with in-bounds joints", () => {
  assert.ok(EXERCISES.length >= 40);
  for (const ex of EXERCISES) {
    const archetype = resolveAnimationArchetype(ex.id);
    assert.ok(ARCHETYPE_MOTIONS[archetype], `Missing archetype motion for ${ex.id}`);

    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const pose = interpolatePose(archetype, t);
      const skel = computeSkeleton(pose);
      for (const pt of [skel.hip, skel.shoulder, skel.head, skel.kneeL, skel.ankleL, skel.handL]) {
        assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `Non-finite joint for ${ex.id}`);
        assert.ok(pt.x >= 5 && pt.x <= 175, `X out of canvas for ${ex.id}: ${pt.x}`);
        assert.ok(pt.y >= 5 && pt.y <= 128, `Y out of canvas for ${ex.id}: ${pt.y}`);
      }
    }
  }
});

test("resolveExerciseProp returns appropriate equipment for weighted and apparatus exercises", () => {
  assert.equal(resolveExerciseProp("db-press"), "dumbbells");
  assert.equal(resolveExerciseProp("kb-swing"), "kettlebell");
  assert.equal(resolveExerciseProp("band-row"), "band");
  assert.equal(resolveExerciseProp("chair-dip"), "chair");
  assert.equal(resolveExerciseProp("pullup"), "pullupBar");
  assert.equal(resolveExerciseProp("pushup"), "none");
});

test("resolveAvatarAppearance adapts to both preset and custom avatar specs", () => {
  const striker = resolveAvatarAppearance({
    mode: "preset",
    presetId: "striker",
    skin: "#f1c7a6",
    color: "#5b9bd5",
    style: "bolt",
    accessory: "headband",
  });
  assert.equal(striker.kit, "#F7B32B");

  const custom = resolveAvatarAppearance({
    mode: "custom",
    skin: "#7d4c31",
    color: "#4fd18b",
    style: "wave",
    accessory: "visor",
  });
  assert.equal(custom.skin, "#7d4c31");
  assert.equal(custom.kit, "#4fd18b");
  assert.equal(custom.accessory, "visor");
});
