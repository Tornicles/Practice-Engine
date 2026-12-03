# StrideForge — Connected Devices, Portability, Privacy, Safety & Prompt 03 Handover

## 1. Connected Devices & External Ecosystem (`os/src/lib/connected-devices.ts`)
- **Bluetooth LE GATT Binary Parsers (Real Web Bluetooth in Chromium)**:
  - Heart Rate Measurement (`0x2A37`): 8-bit/16-bit BPM, sensor contact flags, energy expended, RR intervals (`1/1024s`).
  - Cycling Speed & Cadence (`0x2A5B`): cumulative wheel/crank revolutions with 16-bit & 32-bit rollover handling.
  - Cycling Power (`0x2A63`): signed instant watts and optional pedal balance.
  - Running Speed & Cadence (`0x2A53`): `1/256 m/s` speed, cadence, running flag, stride length.
  - FTMS Indoor Bike (`0x2AD2`): instantaneous speed, cadence, and power.
  - Strict honesty: never fabricates HR, power, or cadence readings when no sensor is connected.
- **Health Connect Permission Center & Reconciliation**: Granular per-data-type Read/Write toggle model (9 types, all opt-in false by default) plus `checkDuplicateExternalActivity` preventing `com.strideforge.android` write→read feedback loops, exact `externalRefId` duplicates, and fuzzy (±3 min / ±8% distance) duplicates.
- **Wear OS Coordination**: Explicit `standalone_phone`, `coordinated_phone_watch`, and `standalone_watch` ownership policies (`resolveWearOsCoordination`) preventing duplicate dual-device recordings.
- **Truthful 13-Provider Registry (`EXTERNAL_PROVIDER_REGISTRY`)**: Live web APIs (`google_maps_platform`, `web_bluetooth_ble`) are distinguished from native-only (`health_connect`, `wear_os`, `samsung_health`, `apple_healthkit`), credentials-gated (`strava`, `fitbit`, `polar_flow`, `wahoo`, `whoop_oura`), and partner-approval-gated (`garmin_connect`, `coros_suunto`) adapters.

## 2. Activity Portability, Multi-Zone Privacy & Live Safety (`os/src/lib/activity-portability.ts`)
- **Multi-Zone Location Privacy**: `stripPrivacyZonesFromTrack` physically deletes coordinates inside named circular Privacy Zones (Home, Work, Custom) AND optional start/end radius trims from exported GPX, TCX, CSV, and JSON files—never merely hiding them visually.
- **GPX 1.1 / TCX / FIT**:
  - `parseGpxDocument` differentiates `<rte>` or untimestamped tracks (`planned_route`) from timestamped completed activities (`completed_activity`).
  - `serializeTcx` & `parseTcxXml` provide offline TCX XML import/export including altitude and heart rate.
  - `inspectFitBinary` validates 12/14-byte `.FIT` headers and `.FIT` magic signatures safely, rejecting corrupt binaries and truthfully disclosing native FIT profile-table limits.
  - `exportActivitiesToCsv` neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`).
- **Live Activity Sharing & Safety**: Trusted Contacts + revocable, time-expiring live share tokens (`createLiveShareSession`, `revokeLiveShareSession`, `evaluateLiveShareStatus`) tracking `active`, `connection_lost`, `check_in_overdue`, `manual_sos_alert`, `expired`, and `revoked` states with explicit disclosure that StrideForge does **not** contact 911/EMS directly.

## 3. Prompt 03–07 Contracts & Handover Notes
- **Synchronized `TelemetryTimeline` (`activity-engine.ts`)**: `buildTelemetryTimeline` and `queryTelemetryRange(timeline, startMonotonicMs, endMonotonicMs)` expose monotonic + wall-clock timestamps, cumulative distance, speed, pace, smoothed altitude, gradient, HR, cadence, power, coordinates, and `hasGapOverlap` so Prompt 03 video recording & telemetry overlays align deterministically without fabricating data across GPS gaps.
- **`CameraGpsSessionContract` & `evaluateResourceLoad`**: Decouples camera clip lifecycles from GPS tracking (`gpsTrackingUnaffectedByCameraError: true`) and surfaces low-battery simultaneous-load advisories.
- **Application Events (`foundation.ts`)**: Emits PII-scrubbed Prompt 02 lifecycle events (`activity_started`, `activity_paused`, `activity_resumed`, `activity_completed`, `activity_recovered`, `segment_matched`, `route_saved`, `gear_mileage_updated`, `live_share_started`, `live_share_revoked`).

## 4. Known Limitations & Native Blockers (Honest Report)
1. **No Android/Wear OS Toolchain in Container**: Native Kotlin/Jetpack Compose `FOREGROUND_SERVICE_LOCATION`, Android Health Connect runtime SDK, Wear OS Health Services APK, and Play Store verification cannot run inside this Linux web container.
2. **Physical Hardware Not Attached**: Real-world GPS tunnel/urban-canyon field testing, screen-off Android Doze/battery drain benchmarking, and physical BLE chest-strap/power-meter pairing require physical devices.
3. **External OAuth/Partner Keys**: Strava, Fitbit, Polar AccessLink, Wahoo Cloud, WHOOP/Oura, Garmin Connect, COROS, and Suunto cloud sync require registered OAuth/partner credentials; local GPX/TCX import and Web Bluetooth BLE work offline today.
