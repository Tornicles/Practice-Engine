import test from "node:test";
import assert from "node:assert/strict";
import {
  alignVideoTimeToTelemetry,
  CAMERA_RECORDING_MODE_LIST,
  CAMERA_RECORDING_MODES,
  createDefaultCameraConfig,
  createRecordingLifecycle,
  detectBrowserCameraCapabilities,
  estimateRecordingStorageMbPerMin,
  evaluateCameraResources,
  LIVE_CAMERA_HUD_LAYOUTS,
  transitionRecordingState,
} from "./camera-os";
import type { TelemetryTimeline } from "./activity-engine";

test("Camera OS defines all 15 required fitness recording modes and 7 live HUD layouts", () => {
  assert.equal(CAMERA_RECORDING_MODE_LIST.length, 15);
  assert.equal(Object.keys(LIVE_CAMERA_HUD_LAYOUTS).length, 7);
  assert.equal(CAMERA_RECORDING_MODES.running.couplesWithGps, true);
  assert.equal(CAMERA_RECORDING_MODES.form_analysis.couplesWithExercise, true);
  assert.equal(createDefaultCameraConfig("workout").includeAudio, false);
});

test("14-state recording lifecycle machine enforces transitions, blocks duplicate starts, and preserves saved clips", () => {
  let lc = createRecordingLifecycle("rec-1", "running");
  assert.equal(lc.state, "idle");

  // Cannot jump directly from idle to recording without initializing/preview
  const invalid = transitionRecordingState(lc, "recording");
  assert.equal(invalid.ok, false);

  lc = transitionRecordingState(lc, "initializing").snapshot;
  lc = transitionRecordingState(lc, "preview_ready").snapshot;
  lc = transitionRecordingState(lc, "countdown").snapshot;
  lc = transitionRecordingState(lc, "recording", { nowMs: 1000 }).snapshot;
  assert.equal(lc.state, "recording");
  assert.equal(lc.clipIndex, 1);

  // Duplicate start guard
  const dup = transitionRecordingState(lc, "recording", { nowMs: 1500 });
  assert.equal(dup.ok, false);
  assert.equal(dup.snapshot.duplicateStartBlockedCount, 1);
  lc = dup.snapshot;

  // Pause -> resume -> finalize -> save
  lc = transitionRecordingState(lc, "paused").snapshot;
  lc = transitionRecordingState(lc, "recording").snapshot;
  assert.equal(lc.clipIndex, 1); // Resuming same clip must not increment clip index
  lc = transitionRecordingState(lc, "finalizing").snapshot;
  lc = transitionRecordingState(lc, "saved", { savedClipId: "clip-a" }).snapshot;
  assert.deepEqual(lc.savedClipIds, ["clip-a"]);

  // Subsequent interruption/failure on clip 2 must NEVER lose previously saved clip-a
  lc = transitionRecordingState(lc, "recording", { nowMs: 9000 }).snapshot;
  assert.equal(lc.clipIndex, 2);
  lc = transitionRecordingState(lc, "interrupted", { interruptionReason: "Incoming call" }).snapshot;
  lc = transitionRecordingState(lc, "failed", { error: "Encoder closed" }).snapshot;
  assert.deepEqual(lc.savedClipIds, ["clip-a"]);
});

test("Resource monitoring degrades resolution & CV frame rate gracefully under low storage or elevated thermal load", () => {
  assert.ok(estimateRecordingStorageMbPerMin("1080p", 60) > estimateRecordingStorageMbPerMin("720p", 30));

  const criticalStorage = evaluateCameraResources({
    storageFreeMb: 80,
    batteryPct: 50,
    thermalLevel: "nominal",
    requestedResolution: "1080p",
    requestedFps: 30,
    gpsActive: true,
    cvActive: true,
  });
  assert.equal(criticalStorage.canStartRecording, false);

  const elevatedThermal = evaluateCameraResources({
    storageFreeMb: 2000,
    batteryPct: 40,
    thermalLevel: "elevated",
    requestedResolution: "1080p",
    requestedFps: 60,
    gpsActive: true,
    cvActive: true,
  });
  assert.equal(elevatedThermal.canStartRecording, true);
  assert.equal(elevatedThermal.recommendedResolution, "720p");
  assert.equal(elevatedThermal.recommendedCvFps, 8);
  assert.equal(elevatedThermal.disablePreviewEffects, true);
});

test("Simultaneous GPS + multi-clip telemetry sync handles offsets, trim/speed, and GPS gaps without fabricating data", () => {
  const timeline: TelemetryTimeline = {
    activitySessionId: "act-1",
    sportType: "outdoor_run",
    startedWallClockMs: 1_700_000_000_000,
    startedMonotonicMs: 10_000,
    calculationVersion: 2,
    points: [
      { monotonicMs: 10_000, wallClockMs: 1_700_000_000_000, cumulativeDistanceM: 0, speedMs: 3.0, paceSecPerKm: 333, lat: 37.77, lng: -122.48, isAfterGap: false },
      { monotonicMs: 20_000, wallClockMs: 1_700_000_010_000, cumulativeDistanceM: 30, speedMs: 3.1, paceSecPerKm: 322, lat: 37.7702, lng: -122.48, isAfterGap: false },
      { monotonicMs: 60_000, wallClockMs: 1_700_000_050_000, cumulativeDistanceM: 120, speedMs: 3.2, paceSecPerKm: 312, lat: 37.7709, lng: -122.48, isAfterGap: true },
    ],
    gaps: [
      {
        indexBefore: 1,
        startedAtMs: 1_700_000_020_000,
        endedAtMs: 1_700_000_045_000,
        durationSec: 25,
        straightLineMeters: 90,
        reason: "signal_loss",
      },
    ],
  };

  const link = {
    clipId: "clip-2",
    recordingSessionId: "rec-1",
    userId: "local-athlete",
    activitySessionId: "act-1",
    clipIndexInSession: 2,
    activityRelativeStartMs: 10_000, // Clip started 10s into run
    activityRelativeEndMs: 55_000,
    videoDurationMs: 45_000,
    syncOffsetMs: 500,
    playbackSpeedFactor: 1,
    activityWasPausedDuringClip: false,
    capturedAtIso: "2026-12-01T08:00:10.000Z",
  };

  const alignedStart = alignVideoTimeToTelemetry({ videoTimeMs: 0, link, timeline });
  assert.equal(alignedStart.inGpsGap, false);
  assert.equal(alignedStart.matchedPoint?.cumulativeDistanceM, 30);

  // Inside GPS gap (videoTimeMs = 20s -> activityRelative = 30.5s -> wall = +30.5s inside [20s, 45s] gap)
  const insideGap = alignVideoTimeToTelemetry({ videoTimeMs: 20_000, link, timeline });
  assert.equal(insideGap.inGpsGap, true);
  assert.equal(insideGap.matchedPoint, null);

  // Capability profile in Node environment reports browser media unavailable honestly
  const caps = detectBrowserCameraCapabilities();
  assert.equal(caps.hasMediaDevices, false);
  assert.equal(caps.supportsConcurrentMultiCamera, false);
});
