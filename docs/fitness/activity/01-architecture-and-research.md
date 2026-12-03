# StrideForge — Prompt 02 Architecture, Competitive Synthesis & Google Maps Platform Governance

## 1. Existing Repository Audit & Integration Rules
StrideForge was inspected before Prompt 02 expansion. All pre-existing features remain intact and strictly backwards-compatible:
- **Preserved Prompt 01 & Prior Features**: Offline-first Zustand store (`os/src/lib/store.ts`), 5-tab mobile architecture (`Today`, `Train`, `Record`, `Progress`, `Profile`), 122-exercise catalog (`exercise-catalog.ts`), 30 starter training programs & local-date fitness calendar (`programs-and-sessions.ts`), unified workout execution state machine & recovery, 6 selectable workout companions + Maverick portrait, Food Camera, Voice Coach, Monotonic Timers & Reminders, Camera Workout Recorder & IndexedDB Media Vault, Trainer Portal & Academy, and Community.
- **Schema Evolution (`v3 → v4`)**: `CURRENT_SCHEMA_VERSION` bumped to `4` in `os/src/lib/foundation.ts`. `migratePersistedFitnessState` non-destructively migrates `v1`, `v2`, and `v3` persisted stores to `v4`, preserving all historical `workoutSessions`, `runSessions`, `customExercises`, and preferences while backfilling Prompt 02 collections (`savedRoutes`, `fitnessLocations`, `activitySegments`, `privacyZones`, `raceGoals`, `runningShoes`, `bicycles`, `trustedContacts`, `liveTrackingShares`, `healthConnectPermissions`, `connectedBleDevices`, `hrZoneConfig`, and `inProgressActivity`).

## 2. Independent Architecture & Competitive Synthesis (30+ Activity Apps)
Drawing from patterns across outdoor running, cycling, trail, hiking, swimming, multisport, and connected-device platforms (e.g., Strava, Garmin Connect, Wahoo, Polar Flow, COROS, Suunto, Komoot, AllTrails, MapMyRun, Runna, Zwift, Nike Run Club, Runkeeper, RWGPS, Gaia GPS):
- **Zero Strava Dependency**: GPS recording, route planning, elevation profiling, rolling-window PRs, independent segment matching, private personal heatmaps, gear mileage, GPX/TCX import/export, and live safety tokens run 100% independently in StrideForge.
- **Strict Pure-Domain Separation**:
  - `os/src/lib/activity-engine.ts`: 36-sport taxonomy, 15-state session machine, battery modes, raw-vs-processed GPS quality pipeline, WGS-84 geometry, hysteresis auto-pause, interpolated splits, audio cues, 10 HUD layouts, and Prompt 03–07 `TelemetryTimeline` contracts.
  - `os/src/lib/sports-intelligence.ts`: Rolling-window PRs (e-bike isolated), independent segment engine (>=75% overlap + direction validation), private heatmap with privacy-zone redaction, Ghost Competitor, Virtual Pacemaker, structured workouts, Track Mode, Multisport engine, Race Prep goals, shoe/bike maintenance, HR zones, honest BLE power/cadence, and activity comparison.
  - `os/src/lib/connected-devices.ts`: Standard Bluetooth SIG GATT binary parsers (HR `0x2A37`, CSC `0x2A5B`, Power `0x2A63`, RSC `0x2A53`, FTMS `0x2AD2`), Health Connect Permission Center & duplicate/feedback-loop guard, Wear OS coordination model, and truthful 13-provider adapter registry.
  - `os/src/lib/activity-portability.ts`: Physical multi-zone privacy coordinate stripping, GPX 1.1 planned-route vs completed-activity parser, TCX import/export, FIT binary header validator, formula-safe CSV & redacted JSON export, and revocable Live Activity Sharing + Check-In state machine.

## 3. Google Maps Platform API, Security & Compliance Inventory
- **Provisioning State**: Active in user's selected GCP project (`gen-lang-client-0940424794`) via `@vis.gl/react-google-maps`.
- **Modern APIs Used (Zero Legacy APIs)**:
  1. **Maps JavaScript API**: `<APIProvider>`, `<Map as GoogleMap mapId="DEMO_MAP_ID" internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}>`, `<AdvancedMarker>`, `<Pin>`, `useMapsLibrary("maps")` for pace/elevation color-coded polylines and privacy-redacted heatmap overlays.
  2. **Places API (New)**: `useMapsLibrary("places")` → `Place.searchByText` with minimal field masks (`displayName`, `formattedAddress`, `location`, `id`) for discovering gyms, parks, running tracks, trails, and pools.
  3. **Routes API**: `useMapsLibrary("routes")` → `Route.computeRoutes` for walking/running/cycling route planning between user-selected points, plus Google Maps external handoff URLs (`https://www.google.com/maps/dir/...`).
- **Compliance & Cost Safeguards**:
  - Never uses deprecated `google.maps.Marker`, `PlacesService`, `DirectionsService`, `DistanceMatrixService`, or `HeatmapLayer`.
  - Never caches or resells restricted Google Places content beyond permitted Place IDs and user-owned private location notes.
  - Never fabricates places, ratings, or route polylines when offline or when a request fails.
  - Usage attribution ID `gmp_mcp_codeassist_v1_aistudio` is attached on all map instances.
