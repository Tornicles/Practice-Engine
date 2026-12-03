import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  COMPANION_ANIMATION_MATRIX,
  COMPANION_CORE_EXERCISES,
  DEFAULT_WORKOUT_COMPANION,
  WORKOUT_COMPANIONS,
  getCompanionById,
  normalizeCompanionSelection,
  resolveCompanionArchetype,
  resolveCompanionExerciseKey,
  resolveCompanionPlaybackMode,
} from "./companions";

// Resolve from this file's location (os/src/lib) so the suite passes from any cwd.
const OS_PUBLIC = path.resolve(import.meta.dirname, "../../public");
const REPO_ROOT = path.resolve(import.meta.dirname, "../../..");

test("all 6 separated companion assets exist, are valid lightweight PNGs, and source sheet is intact", () => {
  assert.equal(WORKOUT_COMPANIONS.length, 6);

  const ids = new Set<string>();
  for (const c of WORKOUT_COMPANIONS) {
    assert.ok(!ids.has(c.id), `duplicate companion id ${c.id}`);
    ids.add(c.id);
    assert.ok(c.altText.length > 20, `accessible altText required for ${c.id}`);

    const absPath = path.join(OS_PUBLIC, c.assetPath.replace(/^\//, ""));
    assert.ok(fs.existsSync(absPath), `missing asset file ${absPath}`);

    const buf = fs.readFileSync(absPath);
    assert.ok(buf.length > 10_000, `asset ${c.assetPath} unexpectedly small (${buf.length} bytes)`);
    assert.ok(buf.length < 300_000, `asset ${c.assetPath} too heavy (${buf.length} bytes)`);
    // Valid PNG magic header: 89 50 4E 47 0D 0A 1A 0A
    assert.equal(buf[0], 0x89);
    assert.equal(buf[1], 0x50);
    assert.equal(buf[2], 0x4e);
    assert.equal(buf[3], 0x47);
  }

  const sheetPath = path.join(REPO_ROOT, "public", "assets", "aistudio", "Gym-Avatars-Six-Styles_0a027674.png");
  assert.ok(fs.existsSync(sheetPath), "original reference sheet must remain untouched");
});

test("companion selection normalization handles all 6 IDs, none, and corrupt values offline", () => {
  for (const c of WORKOUT_COMPANIONS) {
    assert.equal(normalizeCompanionSelection(c.id), c.id);
    assert.equal(getCompanionById(c.id)?.id, c.id);
  }
  assert.equal(normalizeCompanionSelection("none"), "none");
  assert.equal(getCompanionById("none"), null);
  assert.equal(normalizeCompanionSelection("unknown_id"), DEFAULT_WORKOUT_COMPANION);
  assert.equal(normalizeCompanionSelection(undefined), DEFAULT_WORKOUT_COMPANION);
});

test("core 5 exercises map accurately and unsupported exercises resolve to null", () => {
  assert.equal(resolveCompanionExerciseKey("squat"), "squat");
  assert.equal(resolveCompanionExerciseKey("pushup"), "pushup");
  assert.equal(resolveCompanionExerciseKey("reverse-lunge"), "reverse-lunge");
  assert.equal(resolveCompanionExerciseKey("split-squat"), "reverse-lunge");
  assert.equal(resolveCompanionExerciseKey("jumping-jack"), "jumping-jack");
  assert.equal(resolveCompanionExerciseKey("plank"), "plank");
  assert.equal(resolveCompanionExerciseKey("db-row"), null);
  assert.equal(resolveCompanionExerciseKey("pullup"), null);
  assert.equal(resolveCompanionExerciseKey("kb-swing"), null);
});

test("truthful animation matrix: 03/04/05 animate 5 core moves via 2D rig, 01/02/06 stay honestly static", () => {
  const animatedIds = ["companion_03_hiit", "companion_04_boxing", "companion_05_functional"] as const;
  const static3dIds = ["companion_01_strength", "companion_02_mobility", "companion_06_kettlebell"] as const;

  for (const id of animatedIds) {
    for (const ex of COMPANION_CORE_EXERCISES) {
      const playing = resolveCompanionPlaybackMode({
        selection: id,
        exerciseId: ex.key,
        playerState: "playing",
        reducedMotion: false,
      });
      assert.equal(playing.mode, "animated-2d", `${id} should animate ${ex.key}`);
      assert.equal(playing.isAnimated, true);

      const paused = resolveCompanionPlaybackMode({
        selection: id,
        exerciseId: ex.key,
        playerState: "paused",
        reducedMotion: false,
      });
      assert.equal(paused.mode, "animated-2d");
      assert.equal(paused.isAnimated, false);

      const resting = resolveCompanionPlaybackMode({
        selection: id,
        exerciseId: ex.key,
        playerState: "rest",
        reducedMotion: false,
      });
      assert.equal(resting.mode, "animated-2d");
      assert.equal(resolveCompanionArchetype(ex.key, "rest"), "rest");
    }

    // Unsupported exercise falls back honestly to static image
    const unsupported = resolveCompanionPlaybackMode({
      selection: id,
      exerciseId: "db-row",
      playerState: "playing",
      reducedMotion: false,
    });
    assert.equal(unsupported.mode, "static-unsupported");
    assert.equal(unsupported.isAnimated, false);
  }

  for (const id of static3dIds) {
    for (const ex of COMPANION_CORE_EXERCISES) {
      const res = resolveCompanionPlaybackMode({
        selection: id,
        exerciseId: ex.key,
        playerState: "playing",
        reducedMotion: false,
      });
      assert.equal(res.mode, "static-concept", `${id} must stay static-concept on ${ex.key}`);
      assert.equal(res.isAnimated, false);
    }
  }

  assert.equal(COMPANION_ANIMATION_MATRIX.length, 6);
});

test("reduced motion, No companion, and missing asset errors degrade cleanly without throwing", () => {
  const reduced = resolveCompanionPlaybackMode({
    selection: "companion_03_hiit",
    exerciseId: "squat",
    playerState: "playing",
    reducedMotion: true,
  });
  assert.equal(reduced.mode, "static-reduced-motion");
  assert.equal(reduced.isAnimated, false);

  const hidden = resolveCompanionPlaybackMode({
    selection: "none",
    exerciseId: "squat",
    playerState: "playing",
    reducedMotion: false,
  });
  assert.equal(hidden.mode, "hidden");
  assert.equal(hidden.companion, null);

  const err3d = resolveCompanionPlaybackMode({
    selection: "companion_01_strength",
    exerciseId: "squat",
    playerState: "playing",
    reducedMotion: false,
    assetError: true,
  });
  assert.equal(err3d.mode, "static-fallback");
  assert.equal(err3d.isAnimated, false);
});
