import test from "node:test";
import assert from "node:assert/strict";
import {
  applyColorAdjustments,
  buildCssFilterFromAdjustments,
  buildRedactedRouteOverlay,
  computeProjectDurationSec,
  createVideoProject,
  deleteTimelineClip,
  duplicateTimelineClip,
  generateActivityRecapProject,
  generateAutoVideoChapters,
  mergeAdjacentClips,
  OVERLAY_TEMPLATE_LIBRARY,
  parseSrtCaptions,
  redoProjectEdit,
  reorderTimelineClips,
  serializeSrtCaptions,
  serializeVttCaptions,
  setClipSpeed,
  splitTimelineClip,
  suggestVideoMetadataFromVerifiedData,
  trimTimelineClip,
  undoProjectEdit,
  validateVideoExportJob,
} from "./video-studio";
import type { RunSession } from "./types";

const SAMPLE_RUN: RunSession = {
  id: "rs-test-1",
  date: "2026-12-01T08:00:00.000Z",
  distanceKm: 5.2,
  durationMin: 27,
  elevationGainM: 48,
  avgHeartRateBpm: 152,
  activityType: "run",
  splits: [
    { km: 1, splitSec: 320, paceSecPerKm: 320, lat: 37.7694, lng: -122.4862 },
    { km: 2, splitSec: 300, paceSecPerKm: 300, lat: 37.772, lng: -122.482 },
  ],
  route: [
    { lat: 37.7694, lng: -122.4862, ts: 1000 }, // inside home zone
    { lat: 37.7700, lng: -122.4855, ts: 2000 }, // inside home zone
    { lat: 37.7740, lng: -122.4800, ts: 3000 },
    { lat: 37.7760, lng: -122.4760, ts: 4000 },
    { lat: 37.7780, lng: -122.4720, ts: 5000 },
  ],
};

test("Overlay template library provides at least 20 distinct fitness templates", () => {
  assert.ok(OVERLAY_TEMPLATE_LIBRARY.length >= 20);
  const uniqueIds = new Set(OVERLAY_TEMPLATE_LIBRARY.map((t) => t.id));
  assert.equal(uniqueIds.size, OVERLAY_TEMPLATE_LIBRARY.length);
});

test("Nondestructive timeline operations (trim, split, speed, reorder, duplicate, merge, delete, undo/redo) work cleanly", () => {
  let proj = createVideoProject({
    name: "Test Session",
    clips: [
      {
        id: "c1",
        sourceMediaId: "m1",
        label: "Clip 1",
        sourceDurationSec: 20,
        trimStartSec: 0,
        trimEndSec: 20,
        speed: 1,
        rotationDeg: 0,
        flipHorizontal: false,
        muted: false,
        volume: 1,
        fadeInSec: 0,
        fadeOutSec: 0,
        transitionAfter: "none",
      },
    ],
  });
  assert.equal(computeProjectDurationSec(proj), 20);

  proj = trimTimelineClip(proj, "c1", 2, 14);
  assert.equal(computeProjectDurationSec(proj), 12);

  proj = splitTimelineClip(proj, "c1", 8);
  assert.equal(proj.clips.length, 2);
  assert.equal(computeProjectDurationSec(proj), 12);

  proj = setClipSpeed(proj, proj.clips[0].id, 2);
  assert.equal(computeProjectDurationSec(proj), 9); // 6s @ 2x = 3s + 6s = 9s

  proj = reorderTimelineClips(proj, 0, 1);
  assert.ok(proj.clips[0].label.includes("(B)"));

  proj = duplicateTimelineClip(proj, proj.clips[0].id);
  assert.equal(proj.clips.length, 3);

  proj = mergeAdjacentClips(proj, 0);
  assert.equal(proj.clips.length, 2);

  proj = deleteTimelineClip(proj, proj.clips[1].id);
  assert.equal(proj.clips.length, 1);

  // Undo & redo restore exact states
  proj = undoProjectEdit(proj);
  assert.equal(proj.clips.length, 2);
  proj = redoProjectEdit(proj);
  assert.equal(proj.clips.length, 1);

  proj = applyColorAdjustments(proj, { brightness: 15, contrast: 20, grayscale: true });
  const cssFilter = buildCssFilterFromAdjustments(proj.colorAdjustments);
  assert.ok(cssFilter.includes("grayscale(1)"));
});

test("Original route overlay redacts privacy zones physically and excludes Google Maps tiles", () => {
  const geom = buildRedactedRouteOverlay({
    routePoints: SAMPLE_RUN.route!,
    privacyZones: [{ id: "pz-home", label: "Home", lat: 37.7694, lng: -122.4862, radiusM: 250 }],
    progressFraction: 0.5,
  });
  assert.equal(geom.usesOriginalCanvasVectorOnly, true);
  assert.equal(geom.removedByPrivacyZones, 2);
  assert.equal(geom.normalizedPoints.length, 3);
  assert.ok(geom.svgPathD.startsWith("M"));
  assert.ok(geom.currentMarker !== null);
});

test("Auto-recap, tutorial chapters, SRT/VTT round-trip, controlled AI metadata, and export validation work", () => {
  const recap = generateActivityRecapProject({ run: SAMPLE_RUN, durationPresetSec: 30 });
  assert.ok(recap.clips.length >= 2);
  assert.ok(recap.chapters.length >= 2);

  const tutorialChapters = generateAutoVideoChapters({ mode: "tutorial", totalDurationSec: 60 });
  assert.equal(tutorialChapters.length, 6);
  assert.equal(tutorialChapters[0].kind, "intro");
  assert.equal(tutorialChapters[3].kind, "mistakes");

  const cues = [
    { id: "1", startSec: 1.2, endSec: 4.5, text: "Keep knees tracking over toes", language: "en" },
    { id: "2", startSec: 5.0, endSec: 8.2, text: "Drive evenly through mid-foot", language: "en" },
  ];
  const srt = serializeSrtCaptions(cues);
  const vtt = serializeVttCaptions(cues);
  assert.ok(vtt.startsWith("WEBVTT"));
  const parsed = parseSrtCaptions(srt);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].text, "Keep knees tracking over toes");

  const suggestion = suggestVideoMetadataFromVerifiedData({ run: SAMPLE_RUN, durationSec: 30 });
  assert.equal(suggestion.requiresUserReview, true);
  assert.ok(suggestion.suggestedTitle.includes("5.2 km"));

  const report = validateVideoExportJob(recap, "ig_reels_916");
  assert.equal(report.valid, true);
  assert.equal(report.googleMapsTilesExcluded, true);
});
