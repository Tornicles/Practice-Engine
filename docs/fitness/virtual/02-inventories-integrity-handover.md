# Prompt 04 — Avatar, Animation, Environment, Multiplayer, AR & Digital Twin Inventories

## 1. 20-Character Animated Avatar Library (`os/src/lib/virtual-avatars.ts`)
- **01–06 (Preserved Prompt 01 Companions)**: `vav-01-strength` (Marcus, charcoal/lime), `vav-02-mobility` (Priya, purple tracksuit/braid), `vav-03-hiit` (Kenji, red/navy cel-shaded), `vav-04-boxing` (Maya, blue/curly bun/hand wraps), `vav-05-functional` (Amina, teal sports hijab), `vav-06-kettlebell` (Bjorn, orange/beard).
- **07–20 (Expanded Diverse Cast)**: `vav-07-running` (Elena), `vav-08-cycling` (Lucas), `vav-09-yoga` (Sora, gender-neutral), `vav-10-pilates` (Claire), `vav-11-beginner` (Devon, gender-neutral), `vav-12-mentor` (Arthur, mature longevity), `vav-13-anatomy` (Atlas, anatomical muscle map), `vav-14-skeletal` (Vector, high-contrast accessible skeletal), `vav-15-sprinter` (Tunde), `vav-16-climber` (Hana), `vav-17-partner-a` (Mateo), `vav-18-partner-b` (Zoe), `vav-19-peloton-rival` (Camille), `vav-20-calisthenics` (Jordan).
- **All 20 avatars** conform to `strideforge-humanoid-18-v1`, pass `validateAvatarAsset()` security/checksum checks, and animate all **122 exercises**.

## 2. 122-Exercise Animation Engine & Trainer Invariant (`os/src/lib/virtual-animation-engine.ts`)
- Maps every exercise in `EXERCISE_KNOWLEDGE_CATALOG` with custom tempo (eccentric/bottom/concentric/top), movement phases, primary/secondary muscle highlights, equipment attachments (`dumbbell`, `kettlebell`, `barbell`, `band`, `bike`), and 6 camera presets + 360° drag orbit.
- **Section 65 Non-Negotiable Invariant**: `reduceVirtualTrainerBehavior` strictly separates `avatarAnimationLoopsCompleted` from `authoritativeUserRepsLogged`. Avatar demonstration cycles NEVER increment user reps or complete user exercises.

## 3. 12 Virtual Environments, 12 Virtual Classes & Sports Worlds (`os/src/lib/virtual-worlds-sports.ts`)
- **12 Environments**: Modern Strength Gym, Minimalist Home Studio, Calm Yoga Sanctuary, 400m Athletics Track, Mountain Ridge Trail, Coastal Boardwalk Run, City Skyline Rooftop, Indoor Cycling Velodrome, Alpine Pass Climb, High-Contrast Clean Studio, Sunlit Park Lawn, Championship Training Arena — each with Morning/Day/Sunset/Night lighting.
- **12 Virtual Fitness Classes**: Led by 1 Virtual Instructor + 1–5 AI Training Partners (explicitly labeled Artificial).
- **Virtual Running & Cycling Integrity**:
  - Manual simulations NEVER earn verified PRs or ranked leaderboard positions (`eligibleForVerifiedPr: false`, `provenance: "simulated_demo"`).
  - Cadence-only cycling sensors intentionally output `powerWatts: null` (never fabricated).
  - Smart trainers default to **read-only safety mode** (`ergControlOptIn: false`) with capped watts/grade and immediate Emergency Stop.
- **Multiplayer (`BroadcastChannel` + WSS Contract)**: Private 6-char invite codes, idempotent event deduplication, 12-event/5s rate limiting, host-only Kick/Block moderation, zero precise GPS coordinate broadcast, and guaranteed local workout continuity on disconnect.

## 4. Camera Retargeting, AR Fallback, Digital Twin & Optional Body Scan (`os/src/lib/virtual-camera-ar-twin.ts`)
- **Motion Retargeting**: Holds neutral/last safe pose whenever landmark confidence `< 0.60` or body is occluded — never invents limb positions.
- **AR Fitness**: Real capability check (`detectArCapabilities()`), 3-item spatial safety checklist, camera conflict guard, and full non-AR 3D Studio fallback.
- **Digital Fitness Twin**: Aggregates ONLY recorded workouts, runs, weigh-ins, goals, and pose reports; `bodyFatPct` and `recoveryScore` remain `null` (never fabricated).
- **Optional Body Scan**: Requires all 4 explicit consent confirmations, known height calibration, honest `±2.5–4.0 cm` uncertainty disclosure, immediate raw photo disposal, and a direct Manual Tape Entry (`±0.5 cm`) alternative.

## 5. Prompt 05 & Prompt 06 Handover Contracts
- `Prompt05AvatarAgentContract`: Ready for conversational AI trainer & Digital Twin coaching with mandatory user approval for plan edits and zero medical diagnosis.
- `Prompt06VirtualClassroomContract`: Ready for Trainer Academy virtual classroom & explicitly labeled simulated clients with non-certification disclaimers.
