# Prompt 03 — Nondestructive Fitness Video Editor, 20 Overlay Templates & Creator Studio

## 1. Nondestructive Project & Multitrack Timeline (`os/src/lib/video-studio.ts`)
- Source media blobs in IndexedDB remain untouched; projects store immutable edit timelines with a 25-step Undo/Redo history (`trimTimelineClip`, `splitTimelineClip`, `reorderTimelineClips`, `duplicateTimelineClip`, `mergeAdjacentClips`, `deleteTimelineClip`, `setClipSpeed`, `applyColorAdjustments`).
- Color/look controls (presets, brightness, contrast, saturation, exposure, temperature, tint, vignette, monochrome) compose cleanly into preview rendering.

## 2. 20 Distinct Fitness Telemetry Overlay Templates
All 20 templates in `OVERLAY_TEMPLATE_LIBRARY` read verified Prompt 02 `RunSession` / `TelemetryTimeline` or Prompt 01 `WorkoutSession` metrics without fabricating missing sensors:
1. Minimal Stats
2. Sports Broadcast Lower-Third
3. Running Performance
4. Cycling Pro Telemetry
5. Strength & Set Counter
6. Trainer Education Frame
7. Social Vertical 9:16
8. Cinematic Letterbox
9. Route-Focused Canvas
10. Heart Rate Zone Ribbon
11. Race Split Telemetry
12. PR Milestone Banner
13. Cadence & Power Meter
14. Strength Tempo & ROM
15. Elevation Climber Profile
16. HIIT & Interval Timer
17. Trail Explorer Stamp
18. Indoor Erg & Treadmill
19. Technique Comparison Bar
20. Clean Branding Only

## 3. Original Privacy-Redacted Route Graphics (Zero Map Tiles in Exports)
- `buildRedactedRouteOverlay` invokes Prompt 02's `stripPrivacyZonesFromTrack` to physically remove coordinates inside configured Privacy Zones and optional start/end distance buffers before normalizing points for SVG/Canvas vector drawing.
- Restricted Google Maps Platform imagery/tiles are NEVER embedded in exported videos or thumbnails.

## 4. Creator Studio, Captions, Branding & Verified Export
- **Auto-Recaps & Chapters**: Generates editable `15s/30s/60s/90s/180s` recaps and workout/tutorial chapters.
- **Captions & Subtitles**: Editable cues with `.srt` and `.vtt` import/export.
- **Controlled AI Video Assistant**: Suggests titles, descriptions, templates, and chapters strictly grounded in verified recorded metrics, always requiring user review.
- **Teleprompter & Branding**: Preview-only scrolling scripts (never burned into raw footage), customizable trainer branding presets, manual bystander blur mask regions, PNG Thumbnail download, and real playable WebM export via Canvas + `MediaRecorder` saved directly to the private Media Library.
