import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  ARCHETYPE_MOTIONS,
  resolveAnimationArchetype,
} from "./exercise-animation";
import {
  CORE_MOTION_EXERCISES,
  HUMAN_COACHES,
  REAL_PERSON_REFERENCE_VIDEOS,
  REVIEWED_COACH_MOTION_MANIFEST,
  buildCoachCoverageMatrix,
  compileCoachMotionManifest,
  createInitialCoachWorkoutPlaybackState,
  getCoachRigPalette,
  getRequiredOfflineUrlsForCoach,
  reduceCoachWorkoutPlayback,
  resolveCoachMotionAsset,
} from "./human-coaches";

describe("FORM Human Coach Identity & Motion Registry", () => {
  it("preserves all 6 distinct human coach identities with unique portraits and verified local files on disk", () => {
    assert.equal(HUMAN_COACHES.length, 6);
    const ids = new Set(HUMAN_COACHES.map((c) => c.id));
    assert.deepEqual(ids, new Set(["nova", "atlas", "kai", "maya", "jade", "orion"]));

    const portraits = new Set<string>();
    const publicDir = path.resolve(import.meta.dirname, "../../public");

    for (const coach of HUMAN_COACHES) {
      assert.ok(!portraits.has(coach.portraitSrc), `Duplicate portrait for ${coach.id}`);
      portraits.add(coach.portraitSrc);
      assert.ok(coach.visualSpec.faceAndSkin.length > 10);
      assert.ok(coach.visualSpec.clothing.length > 10);

      const portraitFile = path.join(publicDir, coach.portraitSrc.replace(/^\//, ""));
      const faceFile = path.join(publicDir, coach.faceSrc.replace(/^\//, ""));
      assert.ok(fs.existsSync(portraitFile), `Missing portrait file: ${portraitFile}`);
      assert.ok(fs.statSync(portraitFile).size > 5_000, `Portrait too small: ${portraitFile}`);
      assert.ok(fs.existsSync(faceFile), `Missing face file: ${faceFile}`);
    }

    for (const asset of REVIEWED_COACH_MOTION_MANIFEST.assets) {
      for (const s of asset.sources) {
        const videoFile = path.join(publicDir, s.src.replace(/^\//, ""));
        assert.ok(fs.existsSync(videoFile), `Missing motion video file: ${videoFile}`);
        assert.ok(fs.statSync(videoFile).size > 100_000, `Motion video too small: ${videoFile}`);
      }
      const posterFile = path.join(publicDir, asset.poster.replace(/^\//, ""));
      assert.ok(fs.existsSync(posterFile), `Missing poster file: ${posterFile}`);
    }

    for (const ref of REAL_PERSON_REFERENCE_VIDEOS) {
      const refFile = path.join(publicDir, ref.src.replace(/^\//, ""));
      assert.ok(fs.existsSync(refFile), `Missing CC BY reference clip: ${refFile}`);
    }
  });

  it("resolves Nova squat pulse clip strictly under bodyweight-pulse without silently redefining standard squat", () => {
    const pulse = resolveCoachMotionAsset({
      coachId: "nova",
      exerciseId: "squat",
      variantId: "bodyweight-pulse",
      viewId: "front",
    });
    assert.equal(pulse.available, true);
    assert.equal(pulse.asset?.id, "nova-bodyweight-squat-pulse-front-v1");
    assert.equal(pulse.asset?.durationSeconds, 8);
    assert.equal(pulse.asset?.loopable, false);
    assert.equal(pulse.asset?.loop, false);
    assert.equal(pulse.asset?.capabilities.freeOrbit, false);
    assert.equal(pulse.asset?.capabilities.playPause, true);
    assert.equal(pulse.asset?.capabilities.seek, true);

    const standard = resolveCoachMotionAsset({
      coachId: "nova",
      exerciseId: "squat",
      variantId: "bodyweight-standard",
      viewId: "front",
    });
    assert.equal(standard.available, false);
    assert.equal(standard.asset, null);
    assert.equal(standard.alternateReviewedVariants.length, 1);
    assert.equal(standard.alternateReviewedVariants[0].variantId, "bodyweight-pulse");
  });

  it("never substitutes another coach, another exercise, or a squat clip for running", () => {
    for (const coachId of ["atlas", "kai", "maya", "jade", "orion"] as const) {
      for (const ex of CORE_MOTION_EXERCISES) {
        const res = resolveCoachMotionAsset({ coachId, exerciseId: ex.id, viewId: "front" });
        assert.equal(res.available, false, `${coachId} ${ex.id} must not borrow Nova's clip`);
        assert.equal(res.asset, null);
        assert.equal(res.alternateReviewedVariants.length, 0);
      }
    }

    // Nova curl, plank, side view, and running must NEVER fall back to her squat pulse clip
    assert.equal(resolveCoachMotionAsset({ coachId: "nova", exerciseId: "curl" }).available, false);
    assert.equal(resolveCoachMotionAsset({ coachId: "nova", exerciseId: "plank" }).available, false);
    assert.equal(
      resolveCoachMotionAsset({ coachId: "nova", exerciseId: "squat", variantId: "bodyweight-pulse", viewId: "side" })
        .available,
      false,
    );
    assert.equal(resolveCoachMotionAsset({ coachId: "nova", exerciseId: "running" }).available, false);
  });

  it("compiles manifests strictly: skips unreviewed entries and rejects malformed sources or duplicate keys", () => {
    const unreviewed = compileCoachMotionManifest({
      schemaVersion: 1,
      registryVersion: "test",
      assets: [
        {
          ...REVIEWED_COACH_MOTION_MANIFEST.assets[0],
          id: "unreviewed-draft",
          ready: true,
          provenance: { ...REVIEWED_COACH_MOTION_MANIFEST.assets[0].provenance, reviewed: false },
        },
      ],
    });
    assert.equal(unreviewed.assets.length, 0);

    assert.throws(() => {
      compileCoachMotionManifest({
        schemaVersion: 1,
        registryVersion: "test",
        assets: [
          {
            ...REVIEWED_COACH_MOTION_MANIFEST.assets[0],
            id: "bad-url",
            sources: [{ src: "javascript:alert(1)", type: "video/mp4" }],
          },
        ],
      });
    }, /Invalid media source/);
  });

  it("reports an honest 18-cell core coverage matrix plus explicit reviewed variants", () => {
    const matrix = buildCoachCoverageMatrix();
    assert.equal(matrix.summary.totalCoreStandard, 18);
    assert.equal(matrix.summary.verifiedCoreStandard, 0);
    assert.equal(matrix.summary.missingOrBlocked, 18);
    assert.equal(matrix.summary.verifiedExplicitVariants, 1);
    assert.equal(matrix.reviewedVariantEntries[0].coachId, "nova");
    assert.equal(matrix.reviewedVariantEntries[0].variantId, "bodyweight-pulse");
  });

  it("coordinates workout playback, honors reduced motion, preserves user demo pause on set log, invalidates stale switches, and never logs workout records from video", () => {
    let s = createInitialCoachWorkoutPlaybackState("nova", "squat", "bodyweight-pulse");

    // 1. Reduced motion suppresses autoplay
    s = reduceCoachWorkoutPlayback(s, {
      type: "start_workout",
      exerciseId: "squat",
      variantId: "bodyweight-pulse",
      reducedMotion: true,
    });
    assert.equal(s.workoutStatus, "active");
    assert.equal(s.shouldAutoPlay, false);
    assert.equal(s.workoutRecordsCreatedByVideo, 0);

    // 2. Explicit play enables playback
    s = reduceCoachWorkoutPlayback(s, { type: "user_play_demo" });
    assert.equal(s.shouldAutoPlay, true);
    assert.equal(s.demoPausedByUser, false);

    // 3. Explicit demo-only pause is preserved across set logging
    s = reduceCoachWorkoutPlayback(s, { type: "user_pause_demo", currentTimeSec: 3.4 });
    assert.equal(s.demoPausedByUser, true);
    assert.equal(s.playbackPositionSec, 3.4);
    s = reduceCoachWorkoutPlayback(s, { type: "log_set", currentTimeSec: 3.4 });
    assert.equal(s.demoPausedByUser, true);
    assert.equal(s.shouldAutoPlay, false);
    assert.equal(s.playbackPositionSec, 3.4);

    // 4. Pausing and resuming workout preserves demo pause if user explicitly paused demo
    s = reduceCoachWorkoutPlayback(s, { type: "pause_workout", currentTimeSec: 3.4 });
    assert.equal(s.workoutStatus, "paused");
    s = reduceCoachWorkoutPlayback(s, { type: "resume_workout", reducedMotion: false });
    assert.equal(s.workoutStatus, "active");
    assert.equal(s.shouldAutoPlay, false);

    // 5. Resuming demo then pausing/resuming workout resumes demo cleanly
    s = reduceCoachWorkoutPlayback(s, { type: "user_play_demo" });
    s = reduceCoachWorkoutPlayback(s, { type: "pause_workout", currentTimeSec: 5.1 });
    assert.equal(s.playbackPositionSec, 5.1);
    s = reduceCoachWorkoutPlayback(s, { type: "resume_workout", reducedMotion: false });
    assert.equal(s.shouldAutoPlay, true);
    assert.equal(s.playbackPositionSec, 5.1);

    // 6. Changing exercise resets playback position to 0 and increments requestToken
    const tokenBeforeEx = s.requestToken;
    s = reduceCoachWorkoutPlayback(s, { type: "change_exercise", exerciseId: "curl", reducedMotion: false });
    assert.equal(s.playbackPositionSec, 0);
    assert.ok(s.requestToken > tokenBeforeEx);

    // 7. Changing coach increments requestToken so late loads from previous coach are discarded
    const tokenBeforeCoach = s.requestToken;
    s = reduceCoachWorkoutPlayback(s, { type: "change_coach", coachId: "atlas", reducedMotion: false });
    assert.equal(s.coachId, "atlas");
    assert.ok(s.requestToken > tokenBeforeCoach);

    // 8. Video ended never creates workout records; finishing workout stops playback
    s = reduceCoachWorkoutPlayback(s, { type: "video_ended" });
    assert.equal(s.workoutRecordsCreatedByVideo, 0);
    s = reduceCoachWorkoutPlayback(s, { type: "finish_workout" });
    assert.equal(s.workoutStatus, "completed");
    assert.equal(s.shouldAutoPlay, false);
    assert.equal(s.workoutRecordsCreatedByVideo, 0);
  });

  it("computes accurate required offline asset URLs per coach", () => {
    const novaPack = getRequiredOfflineUrlsForCoach("nova");
    assert.ok(novaPack.urls.includes("/human-coaches/portraits/nova-portrait.png"));
    assert.ok(novaPack.urls.includes("/human-coaches/motion/nova/squat-front-v1.mp4"));

    const atlasPack = getRequiredOfflineUrlsForCoach("atlas");
    assert.ok(atlasPack.urls.includes("/human-coaches/portraits/atlas-portrait.png"));
    assert.ok(!atlasPack.urls.some((u) => u.includes("nova")));
  });

  it("gives every coach an animated-rig palette and face so the demo always moves", () => {
    const hex = /^#[0-9a-f]{6}$/i;
    for (const coach of HUMAN_COACHES) {
      const palette = getCoachRigPalette(coach.id);
      for (const key of ["skin", "kit", "shorts", "hair"] as const) {
        assert.match(palette[key], hex, `${coach.id} palette.${key} must be a hex color`);
      }
      assert.ok(coach.faceSrc.endsWith("-face.png"), `${coach.id} needs a face image for the rig head`);
    }
    // Unknown ids fall back to Nova's palette instead of crashing the stage.
    assert.deepEqual(getCoachRigPalette("nobody"), getCoachRigPalette("nova"));
  });

  it("resolves movement patterns by name for ids outside the knowledge catalog", () => {
    assert.equal(resolveAnimationArchetype("deadlift"), "hinge");
    assert.equal(resolveAnimationArchetype("custom-kettlebell-swing"), "hinge");
    assert.equal(resolveAnimationArchetype("wall-sit"), "squat");
  });

  it("resolves an animated movement pattern for every core motion exercise", () => {
    for (const def of CORE_MOTION_EXERCISES) {
      for (const catalogId of def.catalogExerciseIds) {
        const archetype = resolveAnimationArchetype(catalogId);
        const motion = ARCHETYPE_MOTIONS[archetype];
        assert.ok(motion, `No animated motion for ${catalogId}`);
        assert.ok(motion.frames.length >= 2, `Motion for ${catalogId} needs keyframes`);
        assert.ok(motion.durationMs > 0, `Motion for ${catalogId} needs a duration`);
      }
    }
  });
});
