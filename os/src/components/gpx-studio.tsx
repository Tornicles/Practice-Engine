import {
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  MapPin,
  Plus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field, Panel, Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import {
  evaluateLiveShareStatus,
  exportActivitiesToCsv,
  exportRedactedActivityJson,
  inspectFitBinary,
  parseGpxDocument,
  parseTcxXml,
  serializeTcx,
  stripPrivacyZonesFromTrack,
  type FitInspectionReport,
} from "@/lib/activity-portability";
import { computeTrackStats } from "@/lib/gps-tracker";
import { serializeGpx } from "@/lib/gpx";
import { useForge } from "@/lib/store";
import type { RunSession } from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";

const PRIVACY_RADII = [0, 150, 250, 500] as const;

export function GpxPrivacyStudio({ onViewRoute }: { onViewRoute: (session: RunSession) => void }) {
  const state = useForge();
  const updateSettings = useForge((s) => s.updateSettings);
  const logRun = useForge((s) => s.logRun);
  const saveRoute = useForge((s) => s.saveRoute);
  const addPrivacyZone = useForge((s) => s.addPrivacyZone);
  const deletePrivacyZone = useForge((s) => s.deletePrivacyZone);
  const addTrustedContact = useForge((s) => s.addTrustedContact);
  const deleteTrustedContact = useForge((s) => s.deleteTrustedContact);
  const startLiveTrackingShare = useForge((s) => s.startLiveTrackingShare);
  const revokeLiveTrackingShare = useForge((s) => s.revokeLiveTrackingShare);
  const triggerLiveShareCheckIn = useForge((s) => s.triggerLiveShareCheckIn);

  const trimMeters = state.settings.privacyZoneMeters ?? 250;
  const privacyZones = state.privacyZones ?? [];
  const trustedContacts = state.trustedContacts ?? [];
  const liveShares = state.liveTrackingShares ?? [];

  const [importError, setImportError] = useState<string | null>(null);
  const [fitReport, setFitReport] = useState<FitInspectionReport | null>(null);

  // New Privacy Zone form
  const [pzLabel, setPzLabel] = useState("");
  const [pzLat, setPzLat] = useState("37.7694");
  const [pzLng, setPzLng] = useState("-122.4862");
  const [pzRadius, setPzRadius] = useState("300");

  // Trusted Contact & Live Share form
  const [tcName, setTcName] = useState("");
  const [tcChannel, setTcChannel] = useState("");
  const [checkInMin, setCheckInMin] = useState("30");

  const gpsSessions = state.runSessions.filter((r) => r.route && r.route.length >= 2);

  const downloadBlob = (content: string, mime: string, filename: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportSessionGpx = (session: RunSession) => {
    if (!session.route || session.route.length < 2) return;
    const redacted = stripPrivacyZonesFromTrack(session.route, {
      privacyZones,
      startEndTrimMeters: trimMeters,
    });
    if (redacted.points.length < 2) {
      toast.error("Entire route falls inside your configured privacy zones/radius.");
      return;
    }
    const { xml, pointCount } = serializeGpx({
      name: `${session.sportType ?? session.activityType ?? "run"}-${session.date.slice(0, 10)}`,
      activityType: session.activityType,
      points: redacted.points,
      privacyTrimMeters: 0, // Already stripped accurately by stripPrivacyZonesFromTrack
    });
    downloadBlob(xml, "application/gpx+xml", `strideforge-${session.id}-redacted.gpx`);
    toast.success(
      `Exported GPX (${pointCount} pts · ${redacted.removedByZonesCount + redacted.removedByStartEndTrimCount} private pts physically stripped).`,
    );
  };

  const exportSessionTcx = (session: RunSession) => {
    if (!session.route || session.route.length < 2) return;
    const redacted = stripPrivacyZonesFromTrack(session.route, {
      privacyZones,
      startEndTrimMeters: trimMeters,
    });
    if (redacted.points.length < 2) {
      toast.error("Entire route falls inside your privacy zones.");
      return;
    }
    const xml = serializeTcx({ session, points: redacted.points });
    downloadBlob(xml, "application/vnd.garmin.tcx+xml", `strideforge-${session.id}-redacted.tcx`);
    toast.success(`Exported redacted TCX (${redacted.points.length} trackpoints).`);
  };

  const exportSessionJson = (session: RunSession) => {
    const json = exportRedactedActivityJson(session, privacyZones, trimMeters);
    downloadBlob(json, "application/json", `strideforge-${session.id}-redacted.json`);
    toast.success("Exported privacy-redacted activity JSON.");
  };

  const exportAllCsv = () => {
    const csv = exportActivitiesToCsv(state.runSessions, privacyZones, trimMeters);
    downloadBlob(csv, "text/csv;charset=utf-8", "strideforge-activities-redacted.csv");
    toast.success(`Exported ${state.runSessions.length} activities to formula-safe CSV.`);
  };

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    setImportError(null);
    setFitReport(null);
    const lower = file.name.toLowerCase();

    if (lower.endsWith(".fit")) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const report = inspectFitBinary(buf);
      setFitReport(report);
      if (report.validFitHeader) {
        toast.success(`Valid .FIT v${report.protocolVersion} binary verified.`);
      } else {
        setImportError(report.errors.join(" "));
        toast.error("Invalid or truncated .FIT file rejected.");
      }
      return;
    }

    const text = await file.text();
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) {
      const msg = "Blocked XML with unsafe DTD/ENTITY declarations.";
      setImportError(msg);
      toast.error(msg);
      return;
    }

    if (lower.endsWith(".tcx") || /<TrainingCenterDatabase\b/i.test(text)) {
      const tcx = parseTcxXml(text);
      if (!tcx) {
        setImportError("Could not parse TCX file — no valid GPS trackpoints found.");
        toast.error("Invalid TCX XML.");
        return;
      }
      logRun({
        date: tcx.startedAtIso,
        distanceKm: tcx.distanceKm,
        durationMin: tcx.durationMin,
        effort: 3,
        activityType: tcx.sport === "Biking" ? "cycle" : "run",
        sportType: tcx.sportType,
        elevationGainM: tcx.elevationGainM,
        avgHeartRateBpm: tcx.avgHeartRateBpm,
        route: tcx.points,
        provenance: "tcx_import",
        notes: `TCX Import (${tcx.sport} · ${tcx.points.length} pts)`,
      });
      toast.success(`Imported TCX activity (${tcx.distanceKm} km · ${tcx.points.length} pts).`);
      return;
    }

    const parsed = parseGpxDocument(text);
    if (!parsed) {
      const msg = "Could not parse GPX file — expected at least 2 valid <trkpt> or <rtept> coordinates.";
      setImportError(msg);
      toast.error(msg);
      return;
    }

    if (parsed.kind === "planned_route") {
      saveRoute({
        name: parsed.name,
        sportType: "outdoor_run",
        collection: "imported",
        distanceKm: parsed.distanceKm,
        elevationGainM: parsed.elevationGainM,
        points: parsed.points.map(({ lat, lng, alt }) => ({ lat, lng, alt })),
        source: "gpx_import",
        favorite: false,
        notes: "Imported as Planned Route (no activity timestamps).",
      });
      toast.success(`Imported "${parsed.name}" as Planned Route (${parsed.distanceKm} km).`);
      return;
    }

    const spanSec = Math.max(60, Math.round(parsed.durationMin * 60));
    const stats = computeTrackStats(parsed.points, spanSec, state.profile.weightKg, "run");
    logRun({
      date: new Date(parsed.points[0].ts).toISOString(),
      distanceKm: parsed.distanceKm,
      durationMin: parsed.durationMin,
      effort: 3,
      activityType: "run",
      sportType: "outdoor_run",
      elevationGainM: parsed.elevationGainM,
      calories: stats.calories,
      route: parsed.points,
      splits: stats.splits,
      provenance: "gpx_import",
      notes: `GPX Activity Import: ${parsed.name}`,
    });
    toast.success(`Imported completed GPX activity "${parsed.name}" (${parsed.points.length} pts).`);
  };

  return (
    <div className="space-y-4">
      {/* Multi-Zone Location Privacy */}
      <Panel title="Multi-Zone Location Privacy (Actual Export Coordinate Stripping)">
        <p className="text-xs text-muted-foreground">
          All routes stay private on your device. Both start/end trim radius AND named circular Privacy Zones (Home, Work, etc.) physically remove coordinates from exported GPX, TCX, CSV, and JSON files — not just visually hidden.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {PRIVACY_RADII.map((radius) => (
            <button
              key={radius}
              type="button"
              onClick={() => {
                updateSettings({ privacyZoneMeters: radius });
                toast.success(radius === 0 ? "Start/end trim disabled." : `Start/end trim set to ${radius} m.`);
              }}
              className={cn(
                "min-h-[34px] rounded-sm border px-3 font-mono text-xs transition-colors",
                trimMeters === radius
                  ? "border-ok bg-ok/15 text-ok"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {radius === 0 ? "Trim Off" : `Start/End Trim ${radius}m`}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-5">
          <Field label="Zone label">
            <input
              className="engine-select"
              placeholder="e.g. Work Office"
              value={pzLabel}
              onChange={(e) => setPzLabel(e.target.value)}
            />
          </Field>
          <Field label="Latitude">
            <input className="engine-select" value={pzLat} onChange={(e) => setPzLat(e.target.value)} />
          </Field>
          <Field label="Longitude">
            <input className="engine-select" value={pzLng} onChange={(e) => setPzLng(e.target.value)} />
          </Field>
          <Field label="Radius (m)">
            <input
              type="number"
              min={50}
              max={2000}
              className="engine-select"
              value={pzRadius}
              onChange={(e) => setPzRadius(e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button
              size="sm"
              onClick={() => {
                const lat = Number(pzLat);
                const lng = Number(pzLng);
                if (!pzLabel.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) {
                  toast.error("Enter a valid zone name and coordinates.");
                  return;
                }
                addPrivacyZone({
                  label: pzLabel.trim(),
                  lat,
                  lng,
                  radiusM: Math.max(50, Number(pzRadius) || 250),
                });
                setPzLabel("");
                toast.success("Privacy zone added.");
              }}
            >
              <Plus className="mr-1 size-3.5" />
              Add Zone
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {privacyZones.map((z) => (
            <div
              key={z.id}
              className="inline-flex items-center gap-2 rounded-md border border-ok/40 bg-ok/10 px-2.5 py-1.5 font-mono text-[0.6875rem] text-ok"
            >
              <ShieldCheck className="size-3.5" />
              <span>
                {z.label} ({z.radiusM}m)
              </span>
              <button
                type="button"
                aria-label={`Remove ${z.label}`}
                onClick={() => deletePrivacyZone(z.id)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          ))}
        </div>
      </Panel>

      {/* Import GPX 1.1 / TCX / FIT Inspector */}
      <Panel
        title="Import GPX 1.1, TCX & FIT Inspector"
        action={
          <Button size="sm" variant="outline" onClick={exportAllCsv}>
            <FileSpreadsheet className="mr-1.5 size-3.5" />
            Export All CSV
          </Button>
        }
      >
        <p className="text-xs text-muted-foreground">
          Automatically distinguishes GPX Planned Routes (`&lt;rte&gt;` / untimestamped tracks) from Completed Activities, imports Garmin/Polar TCX files, validates `.FIT` binary containers, and blocks unsafe XML entities.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-primary/50 bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/20">
            <Upload className="size-3.5" />
            Choose .gpx, .tcx, or .fit file
            <input
              type="file"
              accept=".gpx,.tcx,.fit,application/gpx+xml,text/xml,application/octet-stream"
              className="hidden"
              onChange={(e) => void handleImportFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        {importError ? <p className="mt-2 text-xs text-destructive">{importError}</p> : null}
        {fitReport ? (
          <div className="mt-3 rounded-md border border-border bg-background/60 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold">FIT Container Validation</span>
              <StatusBadge
                status={fitReport.validFitHeader ? "Valid FIT Header" : "Rejected"}
                tone={fitReport.validFitHeader ? "ok" : "muted"}
              />
            </div>
            <div className="mt-1 font-mono text-[0.6875rem] text-muted-foreground">
              Signature: {fitReport.signature || "none"} · Protocol v{fitReport.protocolVersion} · Profile v
              {fitReport.profileVersion} · Data {fitReport.dataSizeBytes} bytes
            </div>
            <p className="mt-1 text-muted-foreground">{fitReport.compatibilityNote}</p>
          </div>
        ) : null}
      </Panel>

      {/* Live Activity Sharing & Safety Tracking */}
      <Panel title="Live Activity Sharing & Safety Check-In (Private by Default)">
        <p className="text-xs text-muted-foreground">
          Generate temporary, expiring, revocable sharing tokens exclusively for trusted contacts. StrideForge distinguishes connection loss from manual SOS and does NOT automatically contact 911/EMS.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Field label="Trusted contact name">
            <input
              className="engine-select"
              placeholder="e.g. Jordan"
              value={tcName}
              onChange={(e) => setTcName(e.target.value)}
            />
          </Field>
          <Field label="Email or SMS note">
            <input
              className="engine-select"
              placeholder="e.g. jordan@example.com"
              value={tcChannel}
              onChange={(e) => setTcChannel(e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (!tcName.trim() || !tcChannel.trim()) {
                  toast.error("Enter contact name and channel.");
                  return;
                }
                addTrustedContact({ name: tcName.trim(), channel: tcChannel.trim(), approved: true });
                setTcName("");
                setTcChannel("");
                toast.success("Trusted contact added.");
              }}
            >
              <UserPlus className="mr-1.5 size-3.5" />
              Add Contact
            </Button>
          </div>
        </div>

        {trustedContacts.length > 0 ? (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {trustedContacts.map((tc) => (
                <span
                  key={tc.id}
                  className="inline-flex items-center gap-1.5 rounded border border-border bg-background/60 px-2.5 py-1 text-xs"
                >
                  {tc.name} ({tc.channel})
                  <button type="button" onClick={() => deleteTrustedContact(tc.id)} aria-label={`Remove ${tc.name}`}>
                    <Trash2 className="size-3 text-muted-foreground hover:text-destructive" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Safety check-in timer"
                value={checkInMin}
                onChange={(e) => setCheckInMin(e.target.value)}
                className="!h-8 !w-auto text-xs"
              >
                <option value="15">Check-in every 15m</option>
                <option value="30">Check-in every 30m</option>
                <option value="60">Check-in every 60m</option>
              </Select>
              <Button
                size="sm"
                onClick={() => {
                  const share = startLiveTrackingShare({
                    activitySessionId: state.inProgressActivity?.id ?? "standalone-live",
                    trustedContactIds: trustedContacts.map((c) => c.id),
                    durationMinutes: 120,
                    checkInIntervalMin: Number(checkInMin) || 30,
                  });
                  toast.success(`Live share token created: ${share.token} (expires in 2h).`);
                }}
              >
                <Radio className="mr-1.5 size-3.5" />
                Start Temporary Live Share
              </Button>
            </div>
          </div>
        ) : null}

        {liveShares.length > 0 ? (
          <div className="mt-3 space-y-2">
            {liveShares.slice(0, 3).map((sh) => {
              const evalStatus = evaluateLiveShareStatus(sh);
              return (
                <div key={sh.id} className="rounded-md border border-border bg-background/60 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-primary">{sh.token}</span>
                      <div className="text-muted-foreground">{evalStatus.note}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge
                        status={evalStatus.state.replace(/_/g, " ")}
                        tone={evalStatus.active ? "ok" : "muted"}
                      />
                      {evalStatus.active ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              triggerLiveShareCheckIn(sh.id);
                              toast.success("Safety check-in recorded.");
                            }}
                          >
                            <CheckCircle2 className="mr-1 size-3" />
                            Check In
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              revokeLiveTrackingShare(sh.id);
                              toast.success("Live tracking access revoked immediately.");
                            }}
                          >
                            Revoke
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
        <p className="mt-2 flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
          <ShieldAlert className="size-3.5 text-warn" />
          Safety disclaimer: Live sharing relies on device signal/network and is NOT an emergency dispatch service.
        </p>
      </Panel>

      {/* Tracked GPS Routes Export List */}
      <Panel title={`Tracked GPS Activities (${gpsSessions.length})`}>
        {gpsSessions.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Record an outdoor session (or Demo GPS Route) in GPS + Camera, or import a `.gpx` / `.tcx` file above.
          </p>
        ) : (
          <div className="space-y-2.5">
            {gpsSessions.map((r) => {
              const preview = stripPrivacyZonesFromTrack(r.route ?? [], {
                privacyZones,
                startEndTrimMeters: trimMeters,
              });
              const strippedTotal = preview.removedByZonesCount + preview.removedByStartEndTrimCount;
              return (
                <div key={r.id} className="rounded-md border border-border bg-background/60 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold">
                        {r.distanceKm} km · {r.durationMin} min
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {fmtDate(r.date)} · {r.route?.length ?? 0} raw pts → {preview.points.length} exportable pts
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[0.625rem] text-ok">
                      <ShieldCheck className="size-3.5" />
                      {strippedTotal} private pts stripped
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => exportSessionGpx(r)}>
                      <Download className="mr-1.5 size-3.5" />
                      GPX
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => exportSessionTcx(r)}>
                      <FileCode2 className="mr-1.5 size-3.5" />
                      TCX
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => exportSessionJson(r)}>
                      <Download className="mr-1.5 size-3.5" />
                      JSON
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => onViewRoute(r)}>
                      <MapPin className="mr-1.5 size-3.5" />
                      Replay on Map
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
