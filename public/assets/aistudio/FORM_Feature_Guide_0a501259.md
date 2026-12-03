# FORM mobile app — feature guide

## What this delivery contains

FORM is a mobile-first, self-contained HTML application with connected screens, consistent human coach visuals, one delivered Nova coach-motion video, a separate sample 3D viewer and working local workflows. It is a frontend deliverable, not an Android APK or a deployed cloud service. The HTML is designed around a phone-sized layout and can also be explored in a desktop browser.

The app saves profile and activity data in the current browser. It contains no signed-in cloud account, live trainer network or connected Strava account. Example content is labeled in the interface. Camera, location, speech and local video storage depend on the browser and its permissions.

This guide describes the delivered source behavior. It does not claim completed physical-device testing or independently verified browser rendering.

## Start here

1. Open the delivered standalone HTML in a modern browser. Allow the embedded human assets to initialize. An HTML preview inside another application can restrict scripts, downloads, camera or location; opening the downloaded file directly in a browser can provide a fuller experience.
2. Choose **Build my experience** for the seven-step onboarding, or **Explore the app** to inspect the workspaces immediately.
3. During onboarding, choose a name and role, goals, experience, equipment, training days and duration, a digital coach and voice preference. These values are editable later.
4. Open **Human Avatar Studio → Nova → Squat → Play demonstration** from the dashboard. Nova's first AI-generated movement preview supports pause, replay and seeking. Selecting Nova for the bodyweight-squat workout loads the same clip. Other coaches and curl/plank clips are pending. The older engine samples remain separate in App capabilities → Sample 3D model preview.
5. Create a workout, log a completed set and finish the session. Then open History and Performance to see data produced by that action. For activity exploration without GPS, select the explicitly labeled simulation mode.
6. Use **More → All features** for a searchable directory. Use **Settings → Export my local data** for a JSON copy of saved app state. Download important recordings separately.

For camera and GPS, a compatible secure browser context and permission are required. A preview or local-file viewer may not expose these capabilities. The app offers clear unsupported or declined-permission states and permits importing an existing video.

## The human avatars

There are three intentionally distinct asset sets:

| Asset set | Included | Where it appears |
|---|---|---|
| Generated human trainer portraits | Six fictional personas: Nova, Atlas, Kai, Maya, Jade and Orion | Onboarding, coach selection, home, marketplace, academy and other cards |
| AI-generated coach motion | One reviewed Nova bodyweight-squat movement preview | Nova → Squat in the Human Avatar Studio and the matching main workout |
| Rigged 3D human bodies | Four selectable appearances: Aisha, Priya, Andre and Marcus | Separate Sample 3D model preview only |

**The first coach-motion pilot is delivered for Nova only.** It is an 8-second, 768 × 1344 H.264 video, with no audio, generated from Nova's portrait reference and reviewed as a human-style movement preview. It shows a bodyweight squat with a pulse variation. It is not an exact single-repetition instructional demonstration and does not count repetitions or assess the user's technique. The player provides Play, Pause, Replay and seeking. Its camera angle is fixed at the front, and automatic looping is disabled.

Other coaches and the curl/plank combinations remain pending. The studio checks the selected coach, exercise, variant and view against the reviewed asset manifest. Where no matching clip is available, the selected portrait remains visible and motion playback is unavailable. Availability and provenance are recorded in [the motion manifest](../assets/motion/manifest.json).

This is a video-avatar pilot, not a completed set of matching 3D coaches. The older Aisha, Priya, Andre and Marcus bodies remain in the separate **Sample 3D model preview** under App capabilities. They have different appearances and are not substituted for Nova or the other selected coaches in the main training flow.

The separate sample model viewer exposes squat, arm curl, lateral raise, walk, ready/idle and wave. It supports play/pause, viewpoint changes and character selection. The engine includes actual skin, mesh, rig and animation data. Squat, curl and lateral raise are authored visual motion demonstrations; they are not validated biomechanics, personalized form assessments or automatic repetition counters. The curl is an unloaded arm demonstration. Some exercises in the written exercise library use a general coach visual instead of a dedicated motion clip.

The sample engine uses WebGL when available and a Canvas2D software renderer otherwise. The main coach screens use the reviewed Nova clip when the exact combination is available and otherwise preserve the selected portrait; no sample body is substituted there. See `avatar-engine/ASSET_LICENSES.md` for the included model, conversion and Three.js notices.

## Feature groups and what you can do

| Workspace | Included actions and behavior |
|---|---|
| Onboarding and profile | Seven onboarding steps; role and goal choices; coach selection; editable name, role and preferences; optional voice cues; reduced-motion preference; repeat onboarding without clearing history. Most current numerical workout controls use metric labels. |
| Home and navigation | Personalized welcome, selected coach, quick workout, saved-session totals, five main navigation areas, back navigation and searchable feature directory. |
| Coaches and avatar studio | Six persona profiles, selected-coach persistence and one delivered Nova squat video pilot with Play/Pause/Replay and seek. Other coaches and curl/plank clips remain pending. The Nova pilot has a fixed front view and no automatic loop. A separate optional viewer contains four older sample bodies; matching 3D coaches are not included. |
| Virtual class and environments | Local digital-partner presentation with availability checked for each coach, a workout entry point, and studio/coast/mountain preference cards. Only the Nova squat motion is delivered; other partners keep their portraits. These are not live multiplayer sessions or immersive map worlds. |
| Exercise library | Sixteen movements with written instructions, equipment and difficulty information, search, muscle filters, saved exercises and links into the builder or recording workspace. |
| Workout builder | Editable name; add, reorder and remove exercises; set targets, loads and rest duration; save a draft and start it. |
| Programs | Four editable starter-plan templates with enrollment state, session details and a first-session launch. Week labels describe the starter template; the frontend does not generate a complete adaptive multiweek coaching service. |
| Active workout | Running elapsed timer, pause/resume, movement navigation, manual set logging, rest timer and finish summary. Timed holds and walking/running targets use time units rather than inflating repetition totals. The Nova squat clip loads for the matching coach/exercise combination. Video playback never counts as the user's exercise. |
| Calendar and interval timer | Local workout scheduling, removal and `.ics` calendar export; configurable work/rest/round timer with start, pause and reset. Calendar export is how a user can create a device-calendar event; the HTML does not run a native reminder service. |
| Outdoor activity | Run, walk, cycle or hike; choose actual device GPS or labeled simulation; elapsed time, distance, pace, pause/resume, lap markers, saved summaries and JSON export. Recorded GPS paths can also be exported as GPX. |
| Routes and places | Three illustrative routes, personal distance targets and favorites. Recorded GPS points render as a path without a geographic basemap. Place search opens Google Maps externally when requested; Google Maps and Google Places APIs are not integrated. |
| Included exercise videos | Three actual short, silent barbell demonstrations: back squat (7.1 seconds), bent-over row (5.2 seconds) and standing shoulder press (6.9 seconds). Browse poster cards; play, pause, seek, loop, change playback speed and restart. All files are embedded for offline use, with visible source and CC BY 3.0 credit. |
| Camera studio | Request front/rear camera and optional microphone, record and stop clips, show active activity telemetry and turn the camera off. Camera and activity have separate controls. Leaving the camera screen stops the camera. |
| Media library | Import a device video, review recordings, download originals and delete clips. Blob storage uses IndexedDB where available; the interface identifies clips that are available only in the current tab. |
| Video workspace | Local playback, editable in/out points, title/caption overlays, canvas ratio, playback-range preview and JSON edit-recipe export. Downloading an original preserves the original video. The app does not re-encode or burn edits into a finished video file. |
| Movement review | Review imported footage, save a manual rep count and add observations at timestamps. Pose detection, automatic joint angles and AI form scores are not connected. |
| Equipment and devices | Manual equipment selection; capability explanations for Health Connect, Wear OS, Strava, Bluetooth, camera and GPS. There are no pretend connection switches. |
| History and records | Saved workout/activity summaries and exports, source labels, strength benchmarks from entered sets and longest measured GPS activity. Simulated activity does not establish measured GPS records. |
| Performance | Last-seven-day summaries and daily bars derived from saved history. Saved-session counts and time include simulations and say so; the distance metric uses device GPS only. JSON progress-report export preserves source labels. |
| Recovery and journal | User-entered sleep hours, energy, soreness, optional notes, daily check-in updates, mood/reflection entries, removal and journal export. No invented readiness score, sleep measurement or wearable data. |
| Nutrition and hydration | Twelve example foods plus custom food entry, editable nutritional values and portions, calculated macros, meal grouping, date navigation, editing and deletion; water logging and undo; editable example nutrition targets. |
| Meal planning | Three example recipes, planning selections, aggregated ingredient checklist, grocery text export and recipe logging with editable ingredient quantities. |
| Goals and digital profile | Three-session goal based on non-simulated logs, custom measurable goals with manual updates, selected-coach visual, saved learning/activity totals and manual measurements. The visual is not a body scan or a predictive physiological twin. |
| Offline coach | Transparent keyword-based responses, navigation to relevant workspaces and summaries of local profile/history. Conversation entries can be cleared. This is not a connected language-model service. |
| Trainer academy | Four courses containing twelve original lessons, completion tracking, scored three-question quizzes, answer explanations and best scores. Educational progress does not grant professional certification. |
| Coaching simulation | Two fictional, scripted client cases with three decisions each, stored answers and explanation-based scoring. No AI-generated client behavior or real client assessment is implied. |
| Portfolio | Editable headline and bio, actual local learning evidence, recording link and JSON portfolio export. No verified credentials or public publishing. |
| Trainer workspace | Three clearly fictional sample clients, plan assignments, coaching notes and local appointments. Assignments remain on the current device and are not sent to clients. |
| Booking | Name, date, time, type and duration; exact date/time collision check; saved local appointments and cancellation. No live availability lookup, email invitation or payment. |
| Community and challenges | Fictional example feed with local likes, personal challenge joining and progress from logs/lessons. Consistency excludes simulations; monthly distance uses device GPS from the current month and year. No public leaderboard or online social network. |
| Marketplace | Fictional digital trainer discovery, saved profiles, profile details and local consultation planning. No credential verification, subscriptions or checkout. |
| Smart gym | Four example equipment stations with editable local status and member check-in records. No physical gym hardware control or live facility occupancy feed. |
| Creator studio | Editable script, scrolling teleprompter, play/pause/reset, speed and font controls, branding preferences, caption text export in VTT format and links to camera/media editing. Caption timings are estimated from the script rather than transcribed from audio. |
| Settings and data | Profile editing, voice/reduced-motion preferences, local data export, conversation clearing, repeat onboarding, confirmed reset of local app state and capability manifest export. |

## Capability boundaries

| Status | What belongs here |
|---|---|
| Works locally | Screen navigation, embedded portraits, Nova's reviewed squat video playback, saved preferences, workout and food logs, manual records, timers, course content, scoring, scripted cases, sample client workflows, teleprompter and text/JSON exports. The separate sample bodies use WebGL or a Canvas2D fallback. |
| Requires browser support or permission | Camera, microphone, MediaRecorder, GPS, speech synthesis, persistent video blobs, file downloads and opening external map searches. These should be checked in the intended Android browser or WebView. |
| Requires additional implementation and service setup | Native Android packaging, background location service, Health Connect, Wear OS companion, real Bluetooth telemetry, Strava OAuth/sync, Google Maps/Places SDKs, cloud accounts, backend storage, cloud AI, pose analysis, live trainer calls, multiplayer, payments and push notifications. |
| Presented as future-facing navigation, not a delivered engine | Calibrated body scanning, augmented reality, real ghost-runner comparison, a geographic route-planning engine, automatic equipment recognition and finished-video rendering. |

The frontend includes three licensed short exercise clips by FitnessScape, sourced from Wikimedia Commons under CC BY 3.0. These are real-person video files separate from the AI-generated Nova pilot, the optional older 3D sample demonstrations and playback/import of the user's own video. They are not full-length follow-along classes or a streaming workout catalog. Video source pages, attribution, exact duration and file metadata are recorded in `assets/video/manifest.json` and `assets/video/VIDEO_SOURCES_AND_LICENSES.md`.

## Data and backup behavior

Text and structured state are saved under the browser's FORM storage key. Video metadata is separate from the video blobs in IndexedDB. The JSON data export is not a package of recorded videos; download originals from the media library. An exported JSON file is a useful portable record, but this version does not provide a general restore/import wizard for app state.

Data is tied to the browser and origin used to open the app. Clearing browser storage, switching origins or removing the application can remove access to saved records. External map searches send the query to Google only when the user chooses the external handoff. Nothing here creates a real client message, booking confirmation, purchase or public social post.

## Source layout

- `src/core.js` and `src/styles.css`: shared state, helpers, navigation, avatar integration and base styling.
- `src/app.js`: onboarding, home, personas, studio, offline coach, directory and settings.
- `src/training.js` and `src/training.css`: workouts, activity, local media and device-capability flows.
- `src/ecosystem.js` and `src/ecosystem.css`: nutrition, learning, clients, community, progress and creator tools.
- `src/videos.js` and `src/videos.css`: offline clip browser/player, playback controls, attribution and navigation entries.
- `assets/video/`: original licensed real-person clips, poster frames and attribution manifest.
- `src/coach-motion.js`, `src/coach-motion-ui.js` and `src/coach-motion.css`: reviewed coach-video adapter, studio/workout integration and controls.
- `assets/motion/`: the first Nova clip, poster and reviewed availability/provenance manifest.
- `avatar-engine/`: human models, embedded runtime, editable renderer, source/provenance notes and licenses.
- `qa/`: source-level checks and their stated scope. These do not substitute for physical-device camera/GPS or visual acceptance testing.
