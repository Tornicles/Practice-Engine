# StrideForge — GPS Activity Engine & Sports Intelligence Specification

## 1. Sport Taxonomy (36 Sports Across 7 Categories)
Defined in `os/src/lib/activity-engine.ts` (`SPORT_TAXONOMY`):
- **Running (8)**: Outdoor Run, Trail Run, Track Run, Treadmill Run, Tempo Run, Interval Run, Race Run, Recovery Jog.
- **Walking (6)**: Outdoor Walk, Brisk Walk, Power Walk, Treadmill Walk, Nordic Walk, Recovery Walk.
- **Cycling (7)**: Road Cycling, Mountain Biking, Gravel Cycling, Commute Cycling, E-Bike Ride (`isMotorAssisted: true`), Indoor Cycling, Spin Class.
- **Outdoor & Trail (5)**: Hiking, Rucking, Stair Climbing, Backpacking, Trail Trekking.
- **Multisport (4)**: Triathlon, Duathlon, Brick Workout, Custom Multisport.
- **Indoor & Smart Equipment (6)**: Elliptical, Rowing Machine, Stair Stepper, Ski Erg, Jump Rope, Indoor HIIT.
- **Swimming (2)**: Pool Swim (GPS disabled), Open Water Swim (surface GPS with gap preservation).

Indoor sports (`gpsEnabled: false`) disable GPS cleanly and disclose sensor/manual measurement honesty without inventing coordinates.

## 2. 15-State Lifecycle, Cold-Start Recovery & Auto-Pause
- **States**: `created`, `configuring`, `awaiting_permission`, `acquiring_gps`, `ready`, `countdown`, `recording`, `manually_paused`, `automatically_paused`, `sensor_interrupted`, `recovering`, `finishing`, `completed`, `abandoned`, `failed`.
- **Recovery**: Active recording sessions persist incrementally into `inProgressActivity`. On reload or cold start, active/paused sessions automatically transition into `recovering` with Resume, Finish & Save, or Abandon actions.
- **Timing Integrity**: `computeActivityTiming` tracks `elapsedSec`, `movingSec`, `manualPausedSec`, and `autoPausedSec` independently using monotonic timestamps.
- **Hysteresis Auto-Pause**: Requires sustained speed below `autoPauseStopSpeedMs` for ≥5s to auto-pause and above `autoPauseResumeSpeedMs` for ≥3s to auto-resume. **Manual pause always takes precedence over auto-resume.**

## 3. Raw-vs-Processed GPS Quality Pipeline & Metrics
`runGpsQualityPipeline` preserves immutable raw samples while producing a versioned (`calculationVersion: 2`) processed track:
- **Validation & Filtering**: Rejects `NaN`/out-of-range/`(0,0)` Null Island fixes, poor accuracy (`> maxAccuracyM`), duplicate/non-monotonic timestamps, sport-specific impossible speeds, impossible accelerations, and stationary drift (`< minDisplacementM`).
- **Signal Gaps**: Intervals exceeding `gapThresholdSec` (default 15s) emit an explicit `GpsGapMarker` (`signal_loss`) and mark the resumed sample `afterGap: true`. **No coordinates are ever fabricated across tunnels or signal outages**, and straight-line tunnel jumps are excluded from verified distance.
- **Geometry & Splits**: WGS-84 Haversine distance (`R = 6,371,008.8m`), moving-window elevation smoothing + deadband (`2.5m`), rolling pace/speed, linear boundary interpolation for 1km/1mi splits, and explicit partial final splits (`>= 100m`).
- **Battery Modes & HUD Layouts**: 4 configurable battery profiles (`max_accuracy`, `balanced`, `extended`, `low_battery`) with automatic low-battery recommendations, 10 customizable HUD layout presets (`map_focus`, `stats_focus`, `large_number`, `running`, `cycling`, `hiking`, `interval`, `heart_rate`, `power`, `battery_saver`), screen-lock guard, manual laps, and SVG elevation/speed completion charts.

## 4. Sports Intelligence Hub (`os/src/lib/sports-intelligence.ts`)
- **Rolling-Window Activity PRs**: Two-pointer sliding window with linear interpolation across 1K, 1 Mile, 2K, 5K, 10K, 15K, Half Marathon, and Marathon (skipping any window overlapping a GPS gap), plus longest run/walk/ride, max validated cycling speed, highest elevation gain, longest duration, and weekly/monthly distance totals. **E-Bike rides are strictly isolated from unassisted cycling PRs and human-powered totals.**
- **Independent Segment Engine**: Creates reusable segments from recorded tracks; matches activities via bounding-box prefilter, forward start/end gate detection, midpoint direction check, and **≥75% route overlap** within tolerance so parallel streets and reverse passes never falsely trigger.
- **Private Geographical Heatmap**: Grid-aggregated personal activity coverage, private by default, with sport/date filtering and Privacy Zone coordinate redaction.
- **Performance Tools**: Ghost Competitor, Virtual Pacemaker (`constant`, `negative_split`, `positive_split`, `custom`), Structured Running/Cycling Interval Workouts, Track Mode (`200m`/`400m` lanes 1–8 stagger), Multisport Templates (`triathlon`, `duathlon`, `brick`), Race Prep Goals (labeled Riegel estimate), Running Shoe & Bike Component Maintenance Trackers (auto-incrementing on logged runs/rides), HR Zones (custom or labeled Tanaka `208 − 0.7×age`), honest BLE-only Power/Cadence (`null` when no sensor connected), and Side-by-Side Activity Comparison.
