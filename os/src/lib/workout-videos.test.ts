import assert from "node:assert/strict";
import test from "node:test";
import { exerciseById } from "./exercises";
import {
  GUIDED_WORKOUT_VIDEOS,
  buildSingleExerciseVideo,
  resolveChapterAtTime,
  totalVideoDurationSec,
} from "./workout-videos";

test("every guided workout video references valid exercises and computes timeline chapters", () => {
  assert.ok(GUIDED_WORKOUT_VIDEOS.length >= 5);
  for (const vid of GUIDED_WORKOUT_VIDEOS) {
    assert.ok(vid.chapters.length >= 3, `Video ${vid.id} must have >= 3 chapters`);
    const total = totalVideoDurationSec(vid);
    assert.ok(total >= 60);
    for (const ch of vid.chapters) {
      assert.ok(exerciseById.has(ch.exerciseId), `Unknown exerciseId in video ${vid.id}: ${ch.exerciseId}`);
      assert.ok(ch.formCheckpoints.length > 0);
    }
    const start = resolveChapterAtTime(vid, 0);
    assert.equal(start.chapterIndex, 0);
    const end = resolveChapterAtTime(vid, total - 1);
    assert.equal(end.chapterIndex, vid.chapters.length - 1);
  }
});

test("buildSingleExerciseVideo builds a playable single-chapter demo for any exercise", () => {
  const demo = buildSingleExerciseVideo("goblet-squat");
  assert.equal(demo.chapters.length, 1);
  assert.equal(demo.chapters[0].exerciseId, "goblet-squat");
  assert.ok(demo.title.includes("Goblet squat"));
});
