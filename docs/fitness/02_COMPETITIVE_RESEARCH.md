# Competitive Intelligence & Android Platform Verification

**Research Date:** 2026-12-01 (Verified via live web search)

## 1. Official Android Platform Standards Verified
- **Android Health Connect:** `androidx.health.connect:connect-client` — stable `1.1.0` (with `1.2.0-alpha02` adding expanded workout/route APIs). Replaces deprecated Google Fit Android APIs. Source: [Android Developers — Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect)
- **Jetpack Media3 ExoPlayer:** `androidx.media3:media3-exoplayer` (`1.11.x` current series) — official replacement for deprecated `com.google.android.exoplayer2`. Supports offline caching (`SimpleCache`) for authorized media only. Source: [Android Developers — Media3](https://developer.android.com/media/media3)

## 2. Competitive Product Intelligence
| Competitor | Primary Strengths | Verified Weaknesses / User Pain Points | StrideForge Prompt 01+ Counter-Design |
|---|---|---|---|
| **Hevy** ([hevyapp.com](https://www.hevyapp.com)) | Fast strength set logging, previous performance display, clean PR detection, routine folders | Limited guided bodyweight/mobility/cardio programs; minimal equipment-aware auto-swap | Full previous performance ("Copy previous" with `done=false`), multi-category PRs, plus 18-category 122-exercise catalog & equipment substitution |
| **Strong** ([strong.app](https://www.strong.app)) | Reliable offline workout logger, rest timers, plate/1RM tracking | Slow feature cadence, weak multi-week periodization & calendar rescheduling | Active 30-program engine, periodization phases, timezone-safe `YYYY-MM-DD` calendar, interruption recovery |
| **Fitbod** ([fitbod.me](https://fitbod.me)) | Dynamic muscle-recovery heatmaps & equipment-profile workout adaptation | Subscription-gated core features; opaque AI changes without clear rationale | Transparent equipment profiles, user-approved substitutions, explicit progression rationale & history |
| **MuscleWiki** ([musclewiki.com](https://musclewiki.com)) | Iconic front/back interactive SVG muscle selector & clear movement cues | Lacks structured workout logging, program calendars, and longitudinal analytics | Interactive front/back MuscleMap integrated directly into searchable 122-exercise library, workout builder & 14-day load heatmap |
| **Strava** ([strava.com](https://www.strava.com)) | Outdoor GPS routes, splits, privacy zones, community challenges | Minimal strength/gym set tracking & no exercise coaching library | Unified core + GPS run tracking with privacy-zone coordinate stripping & GPX portability |
| **Garmin Connect** ([connect.garmin.com](https://connect.garmin.com)) | Deep multi-sport telemetry, training load, wearable integration | Dense legacy UX; hardware lock-in | Clean mobile-first UI usable 100% offline without wearable hardware; Health Connect contract ready for Prompt 02 |
| **WHOOP** ([whoop.com](https://www.whoop.com)) | Recovery/strain framing & sleep readiness | Expensive subscription + mandatory band | Honest manual/device vitals with zero fabricated biometric claims |
| **MacroFactor** ([macrofactorapp.com](https://macrofactorapp.com)) | Non-punitive nutrition & moving-average weight trend smoothing | Nutrition-only; no training engine | Integrated 5-day moving average weight diary + Food Camera alongside Strength & Running |
| **ABC Trainerize** ([trainerize.com](https://www.trainerize.com)) | Coach-client program assignment & habit tracking | Coach-centric; coarse client privacy controls | Granular per-category client consent (`workouts`, `routes`, `nutrition`, `clips`) with instant revocation & audit logging |
