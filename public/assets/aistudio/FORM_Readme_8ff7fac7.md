# FORM Fitness — complete mobile frontend

## Open the app

For the easiest file-based opening, use **FORM_Fitness_Open_First.zip**: extract the entire archive, then open **START_HERE.html** in Chrome or Edge. Keep the adjacent assets folder. This version loads the app first and requests the sample 3D assets only when that separate preview is selected.

Open **FORM_Fitness_Complete.html** in a current browser. The delivered HTML is self-contained: trainer portraits, the first Nova coach-motion video, four separate sample human models, their renderer, three real-person exercise videos, styles and application code are embedded. It does not need a CDN or an image service to show its coaches.

On an Android phone, download the file and open it in Chrome. If an attachment viewer displays only a preview or blocks interaction, use the browser to open the downloaded file. The source package also supports serving the app from a local development server or HTTPS host.

Choose **Build my experience** for onboarding, or **Explore the app → Human Avatar Studio → Nova → Squat → Play demonstration** to try the first coach-motion pilot. Nova has one reviewed, AI-generated squat movement preview based on her selected appearance. It also loads in the main bodyweight-squat workout when Nova is the selected coach.

The pilot is **8 seconds, 768 × 1344, H.264, with no audio**. It supports Play, Pause, Replay and seeking from a fixed front view. It includes a squat pulse and is deliberately **not looped**; it is a movement preview rather than an exact single-repetition instruction. Playback never records a completed workout set.

Other coaches and curl/plank clips are still pending. Their selected portraits remain visible, with playback unavailable until a matching clip is delivered. This first video does not provide matching animated 3D versions of all six coaches. The separate **App capabilities → Sample 3D model preview** remains available for reviewing the older 3D engine; those bodies are not substituted for the selected coaches. Current motion availability and provenance are recorded in [the motion manifest](assets/motion/manifest.json).

## What is delivered

- A mobile interface with onboarding, profile setup and persistent local preferences.
- Six original human coach portraits, used consistently in onboarding, profiles and training.
- One reviewed AI-generated Nova squat video pilot, with Play/Pause/Replay and seek controls; other coach/motion combinations remain pending.
- Four older rigged bodies in a separate sample model preview, clearly distinguished from the selected coaches.
- Sample-model motion, view controls and an automatic Canvas2D fallback when WebGL is unavailable.
- Workout builder, exercise library, programs, set logs, rest and interval timers, history and summaries.
- Device GPS or explicitly labeled activity simulation, laps, route sketches and GPX export.
- Browser camera/video capture, local media library, video playback, timestamp annotations and edit recipes.
- Three embedded short barbell movement videos with visible author and license attribution.
- Nutrition and hydration logs, measurements, goals, check-ins and progress charts.
- Trainer education, scored quizzes, scripted client scenarios, a portfolio and local client/appointment workflows.
- Example community, challenges, trainer discovery, gym management and a creator teleprompter.
- Local data exports, calendar files and caption exports.

The detailed feature guide is included in `docs/FORM_Feature_Guide.md` in the source ZIP.

## What this build represents

This is a functional **HTML frontend**, not an Android APK or a deployed multiuser service. Local workflows and calculations run in the file. Example clients, posts and gym records are labeled examples. The assistant uses local scripted guidance; it does not call a cloud AI model. Digital partners are local characters rather than remote participants.

Camera, microphone, speech, media recording, geolocation and persistent video storage depend on the browser, permissions and hosting context. For device features, run the app on HTTPS or a supported localhost origin. A file preview may restrict them. No device permission is requested simply by opening the app.

Strava OAuth/sync, embedded Google Maps/Places APIs, Health Connect, Wear OS, cloud accounts, payments, live calls, multiplayer and automatic pose assessment require their respective native or backend integrations. The connection screens explain that state; the file does not pretend those services are connected. Maps search links open Google Maps when selected.

The video editor exports the original clip and a JSON edit recipe. It does not claim to produce a newly encoded edited movie. The Nova pilot and separate sample-model motions are visual previews, not validated biomechanical assessments. Nova's pulse variation is disclosed in the player. The included videos are short movement previews and demonstrations, not a full follow-along class subscription.

## Rebuild from source

The build step needs Python 3 and no third-party Python packages:

```sh
python3 build.py
python3 build_portable.py
```

It writes:

- `dist/index.html`
- `deliverables/FORM_Fitness_Complete.html`

Serve the output for local development:

```sh
python3 -m http.server 8080 --directory dist
```

Then open `http://localhost:8080/` on the same computer. For another device, use an HTTPS development host if you need camera/GPS permissions. The phone's localhost refers to the phone itself.

The prebuilt avatar bundles are included, so the main HTML build does not need a package manager. `avatar-engine/engine.js` contains the editable renderer and motion controller. To rebuild that bundle from the included vendor files and optimized models, run:

```sh
python3 avatar-engine/bundle.py
python3 build.py
```

## Source map

| Location | Purpose |
|---|---|
| `src/shell.html` | App shell and desktop review frame |
| `src/core.js` | State, navigation, icons, shared controls and avatar mounting |
| `src/app.js` | Onboarding, dashboard, human coaches, studio and settings |
| `src/training.js` | Workouts, activity, GPS, camera and media |
| `src/ecosystem.js` | Progress, nutrition, academy, clients and community |
| `src/videos.js` | Embedded real-person exercise video catalogue and players |
| `src/coach-motion.js` and `src/coach-motion-ui.js` | Reviewed coach-video selection, playback and studio/workout integration |
| `assets/motion/` | The delivered Nova pilot, poster and manifest with identity, availability and provenance |
| `src/*.css` | Mobile layouts and visual design |
| `assets/` | Original portrait sheet, exercise videos and video attribution |
| `avatar-engine/` | Rigged humans, source renderer, vendor files and licenses |
| `qa/` | Executed checks and verification notes |

## Verification

Run the included logic checks with Node.js:

```sh
node qa/test-training.cjs
node qa/test-ecosystem.cjs
node qa/test-integrated.cjs
node qa/test-opening-fix.cjs
```

These checks use a stub DOM and are separate from the browser verification recorded in `qa/BROWSER_VERIFICATION.md`. They do not replace testing on physical Android devices, camera/microphone hardware or real GPS movement. No external account credentials are included.

## Data and privacy

Profile, preferences and logs are kept in this browser's local storage. Captured/imported videos are kept in its IndexedDB storage when available. There is no cloud backup or automatic upload. Export the data and download recordings you need before clearing browser storage. Closing a page stops active device access. Activity timers use elapsed time rather than animation frame counts; browser/OS background suspension can still affect live GPS and camera capture.

No private production records or accounts are bundled. Test records created during verification are not part of the delivered HTML.

## Licenses and asset fidelity

The original coach portraits were generated for this frontend. Microsoft Rocketbox / Avatar Studio human models and Three.js are included under their recorded MIT licenses. The three FitnessScape movement videos are CC BY 3.0 with full attribution. The separate Nova pilot is AI-generated through Canva; its source portrait, generation record, review outcome and delivery conversion are recorded in `assets/motion/manifest.json`. The FitnessScape license is not being assigned to the Nova pilot. Preserve the included notices and video credits when reusing or distributing the project.

See `avatar-engine/ASSET_LICENSES.md`, `avatar-engine/THIRD_PARTY_NOTICES.md`, and `assets/video/VIDEO_SOURCES_AND_LICENSES.md`. The interactive model faces have lower detail than the generated photographic portraits. They are rigged human characters, not photorealistic digital scans.
