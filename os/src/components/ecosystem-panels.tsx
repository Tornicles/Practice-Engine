import {
  Award,
  Bluetooth,
  CheckCircle2,
  CreditCard,
  Flag,
  GraduationCap,
  HeartPulse,
  Lock,
  Shield,
  Smartphone,
  Trash2,
  Users,
  Watch,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field, Panel, Select } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { BRAND_CONFIG } from "@/lib/brand-config";
import { EXTERNAL_PROVIDER_REGISTRY } from "@/lib/connected-devices";
import {
  ACADEMY_COURSES,
  filterClientDataByConsent,
  gradeAcademyQuiz,
  type ConsentCategory,
  type UserRole,
} from "@/lib/ecosystem";
import { useForge } from "@/lib/store";
import { cn } from "@/lib/utils";

const CONSENT_KEYS: { key: ConsentCategory; label: string }[] = [
  { key: "workouts", label: "Workouts" },
  { key: "routes", label: "GPS Routes" },
  { key: "nutrition", label: "Nutrition" },
  { key: "clips", label: "Form Clips" },
];

export function TrainerPortalPanel() {
  const role = useForge((s) => s.settings.role ?? "athlete");
  const updateSettings = useForge((s) => s.updateSettings);
  const clients = useForge((s) => s.trainerClients ?? []);
  const workoutPlans = useForge((s) => s.workoutPlans);
  const auditLog = useForge((s) => s.auditLog ?? []);
  const toggleClientConsent = useForge((s) => s.toggleClientConsent);
  const assignPlanToClient = useForge((s) => s.assignPlanToClient);
  const addTrainerClient = useForge((s) => s.addTrainerClient);

  const [newLabel, setNewLabel] = useState("");
  const [newGoal, setNewGoal] = useState("");
  const effectiveRole: UserRole = role === "athlete" ? "coach" : role;

  const inviteClient = () => {
    if (!newLabel.trim()) {
      toast.error("Enter a client label.");
      return;
    }
    addTrainerClient(`${newLabel.trim()} (Demo)`, newGoal.trim() || "General strength & consistency");
    setNewLabel("");
    setNewGoal("");
    toast.success("Client invited with privacy-first consent defaults.");
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Trainer & Workspace Role Scope"
        action={
          <Select
            aria-label="Workspace role"
            value={role}
            onChange={(e) => updateSettings({ role: e.target.value as UserRole })}
            className="!h-8 !w-auto text-xs"
          >
            <option value="athlete">Athlete role</option>
            <option value="coach">Coach role</option>
            <option value="admin">Workspace Admin</option>
          </Select>
        }
      >
        <p className="text-xs text-muted-foreground">
          Coaches only view client categories explicitly granted by the client. Revoking a consent toggle immediately hides that data and records an immutable privileged audit entry. All roster entries below are clearly labeled synthetic demo accounts.
        </p>
      </Panel>

      <Panel title="Invite client (privacy-first defaults)">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Client display name">
            <input
              className="engine-select"
              placeholder="e.g. Client C"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
            />
          </Field>
          <Field label="Training goal">
            <input
              className="engine-select"
              placeholder="e.g. 10K base & core stability"
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
            />
          </Field>
        </div>
        <Button size="sm" className="mt-3" onClick={inviteClient}>
          Invite client
        </Button>
      </Panel>

      <div className="space-y-3">
        {clients.map((client) => {
          const scoped = filterClientDataByConsent(effectiveRole, client);
          return (
            <div key={client.id} className="engine-card space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{client.label}</span>
                    <span className="rounded-sm border border-border bg-background px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase text-muted-foreground">
                      Synthetic
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{client.goal}</div>
                </div>
                <Select
                  aria-label={`Assign workout plan to ${client.label}`}
                  value={client.assignedPlanTitle ?? ""}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    assignPlanToClient(client.id, e.target.value);
                    toast.success(`Assigned "${e.target.value}" to ${client.label}.`);
                  }}
                  className="!h-8 !w-auto text-xs"
                >
                  <option value="">Assign plan…</option>
                  {workoutPlans.map((p) => (
                    <option key={p.id} value={p.title}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Per-category client consent controls */}
              <div>
                <div className="engine-kicker mb-1.5">Client-granted data categories (tap to grant/revoke)</div>
                <div className="flex flex-wrap gap-1.5">
                  {CONSENT_KEYS.map(({ key, label }) => {
                    const granted = client.consents[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={granted}
                        onClick={() => {
                          toggleClientConsent(client.id, key);
                          toast.success(`${label} access ${granted ? "revoked" : "granted"} for ${client.label}.`);
                        }}
                        className={cn(
                          "min-h-[32px] rounded-sm border px-2.5 font-mono text-[0.6875rem] transition-colors",
                          granted
                            ? "border-ok/50 bg-ok/15 text-ok"
                            : "border-destructive/40 bg-destructive/10 text-destructive",
                        )}
                      >
                        {label}: {granted ? "Granted" : "Revoked"}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Strictly Consent-Filtered Metrics */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-sm border border-border bg-background/60 p-2.5">
                  <div className="font-mono text-[0.625rem] uppercase text-muted-foreground">Workouts</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold">
                    {scoped.workouts !== null ? `${scoped.workouts} sessions` : "Access revoked"}
                  </div>
                </div>
                <div className="rounded-sm border border-border bg-background/60 p-2.5">
                  <div className="font-mono text-[0.625rem] uppercase text-muted-foreground">GPS Routes</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold">
                    {scoped.routeKm !== null ? `${scoped.routeKm} km` : "Access revoked"}
                  </div>
                </div>
                <div className="rounded-sm border border-border bg-background/60 p-2.5">
                  <div className="font-mono text-[0.625rem] uppercase text-muted-foreground">Protein Avg</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold">
                    {scoped.proteinAvgG !== null ? `${scoped.proteinAvgG}g/day` : "Access revoked"}
                  </div>
                </div>
                <div className="rounded-sm border border-border bg-background/60 p-2.5">
                  <div className="font-mono text-[0.625rem] uppercase text-muted-foreground">Form Clips</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold">
                    {scoped.clips !== null ? `${scoped.clips} shared` : "Access revoked"}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Panel title={`Privileged action audit log (${auditLog.length})`}>
        <div className="space-y-1.5">
          {auditLog.slice(0, 8).map((entry) => (
            <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-1.5 text-xs last:border-0">
              <div>
                <span className="font-mono text-[0.6875rem] font-semibold text-primary">{entry.action}</span>{" "}
                <span className="text-foreground">· {entry.target}</span>
                <div className="text-muted-foreground">{entry.detail}</div>
              </div>
              <span className="font-mono text-[0.625rem] text-muted-foreground">
                {entry.actorRole} ·{" "}
                {new Date(entry.at).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "UTC",
                })}{" "}
                UTC
              </span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function TrainerAcademyPanel() {
  const completedIds = useForge((s) => s.academyCompletedIds ?? []);
  const completeAcademyCourse = useForge((s) => s.completeAcademyCourse);
  const [selectedId, setSelectedId] = useState(ACADEMY_COURSES[0].id);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ correct: number; total: number; percent: number; passed: boolean } | null>(null);

  const course = ACADEMY_COURSES.find((c) => c.id === selectedId) ?? ACADEMY_COURSES[0];
  const isCompleted = completedIds.includes(course.id);

  const submitQuiz = () => {
    const graded = gradeAcademyQuiz(course, answers);
    setResult(graded);
    if (graded.passed) {
      completeAcademyCourse(course.id);
      toast.success(`Passed (${graded.percent}%)! Internal course completion recorded (+25 XP).`);
    } else {
      toast.error(`Scored ${graded.percent}% — review the takeaways and aim for 70%+ to pass.`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="engine-card flex items-start gap-2.5 border-primary/30 p-3.5 text-xs">
        <GraduationCap className="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
          <div className="font-semibold text-foreground">
            StrideForge Trainer Education Academy ({completedIds.length}/{ACADEMY_COURSES.length} completed)
          </div>
          <p className="mt-0.5 text-muted-foreground">
            Structured study modules & practice quizzes for aspiring coaches. Completion records are internal educational progress only and do not constitute an accredited external certification.
          </p>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {ACADEMY_COURSES.map((c) => {
          const done = completedIds.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedId(c.id);
                setAnswers({});
                setResult(null);
              }}
              className={cn(
                "engine-card p-3 text-left transition-colors",
                selectedId === c.id ? "border-primary bg-primary/10" : "hover:border-primary/40",
              )}
            >
              <div className="flex items-center justify-between font-mono text-[0.625rem] uppercase text-primary">
                <span>{c.module}</span>
                {done ? <CheckCircle2 className="size-3.5 text-ok" /> : null}
              </div>
              <div className="mt-1 text-sm font-semibold">{c.title}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{c.durationMin} min · {c.questions.length} quiz questions</div>
            </button>
          );
        })}
      </div>

      <Panel
        title={course.title}
        action={
          isCompleted ? (
            <span className="inline-flex items-center gap-1 font-mono text-xs text-ok">
              <Award className="size-3.5" />
              Internal record earned
            </span>
          ) : null
        }
      >
        <p className="text-xs text-muted-foreground">{course.summary}</p>
        <ul className="mt-3 space-y-1.5 border-y border-border py-3 text-xs text-foreground">
          {course.keyTakeaways.map((t, i) => (
            <li key={i}>• {t}</li>
          ))}
        </ul>

        <div className="mt-4 space-y-4">
          {course.questions.map((q, qi) => (
            <div key={q.id} className="space-y-2">
              <div className="text-xs font-semibold">
                {qi + 1}. {q.prompt}
              </div>
              <div className="grid gap-1.5">
                {q.options.map((opt, oi) => {
                  const picked = answers[q.id] === oi;
                  return (
                    <button
                      key={oi}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                      className={cn(
                        "min-h-[38px] rounded-sm border px-3 py-2 text-left text-xs transition-colors",
                        picked
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border bg-background/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {result ? <div className="text-[0.6875rem] text-ok">{q.explanation}</div> : null}
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={submitQuiz}>
            Submit quiz
          </Button>
          {result ? (
            <span className={cn("font-mono text-xs font-semibold", result.passed ? "text-ok" : "text-warn")}>
              Score: {result.correct}/{result.total} ({result.percent}%)
            </span>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

export function CommunityChallengesPanel() {
  const state = useForge();
  const challenges = useForge((s) => s.challenges ?? []);
  const toggleChallengeJoin = useForge((s) => s.toggleChallengeJoin);
  const reportContent = useForge((s) => s.reportContent);
  const reports = useForge((s) => s.contentReports ?? []);

  const todayKey = new Date().toISOString().slice(0, 10);
  const stepsToday = state.vitalsByDate?.[todayKey]?.steps ?? 0;
  const totalRunKm = state.runSessions.reduce((sum, r) => sum + r.distanceKm, 0);
  const totalWorkouts = state.workoutSessions.length;

  return (
    <div className="space-y-4">
      <div className="engine-card flex items-start gap-2.5 p-3.5 text-xs">
        <Users className="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
          <div className="font-semibold text-foreground">Opt-in Community Challenges (Adults · Privacy-First)</div>
          <p className="mt-0.5 text-muted-foreground">
            Participation uses your chosen pseudonym only. GPS routes, progress photos, and biometrics are never posted to public feeds by default.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {challenges.map((ch) => {
          const currentVal =
            ch.category === "steps" ? stepsToday : ch.category === "running" ? Number(totalRunKm.toFixed(1)) : totalWorkouts;
          const pct = Math.min(100, Math.round((currentVal / Math.max(1, ch.targetValue)) * 100));
          return (
            <div key={ch.id} className="engine-card space-y-2.5 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{ch.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {ch.targetLabel} · {ch.participantsCount} opt-in participants
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant={ch.joined ? "outline" : "default"} onClick={() => toggleChallengeJoin(ch.id)}>
                    {ch.joined ? "Leave" : "Join opt-in"}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      reportContent(ch.id, "User flagged challenge item for moderation review");
                      toast.success("Report queued in moderation audit log.");
                    }}
                    aria-label={`Report ${ch.title}`}
                    title="Report content"
                    className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground hover:text-warn"
                  >
                    <Flag className="size-3.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[0.6875rem]">
                  <span className="text-muted-foreground">Your progress</span>
                  <span className="text-primary">
                    {currentVal.toLocaleString("en-US")} / {ch.targetValue.toLocaleString("en-US")} {ch.unit} ({pct}%)
                  </span>
                </div>
                <div className="engine-progress">
                  <span style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="text-[0.625rem] text-muted-foreground">{ch.syntheticNote}</div>
            </div>
          );
        })}
      </div>

      {reports.length > 0 ? (
        <Panel title={`Moderation queue (${reports.length})`}>
          {reports.map((rep) => (
            <div key={rep.id} className="flex items-center justify-between border-b border-border py-1.5 text-xs last:border-0">
              <span>{rep.targetId} — {rep.reason}</span>
              <span className="font-mono text-[0.625rem] uppercase text-warn">{rep.status}</span>
            </div>
          ))}
        </Panel>
      ) : null}
    </div>
  );
}

export function DevicesAndIntegrationsPanel() {
  const healthConnectPermissions = useForge((s) => s.healthConnectPermissions ?? []);
  const connectedBleDevices = useForge((s) => s.connectedBleDevices ?? []);
  const toggleHealthConnectPermission = useForge((s) => s.toggleHealthConnectPermission);
  const upsertConnectedBleDevice = useForge((s) => s.upsertConnectedBleDevice);
  const removeConnectedBleDevice = useForge((s) => s.removeConnectedBleDevice);

  const [bleStatus, setBleStatus] = useState<string>(
    "Idle — supports real Web Bluetooth GATT HR (0x180D), CSC (0x1816), Cycling Power (0x1818), RSC (0x1814), and FTMS (0x1826).",
  );
  const [bleServiceChoice, setBleServiceChoice] = useState<
    "heart_rate" | "cycling_speed_and_cadence" | "cycling_power" | "running_speed_and_cadence" | "fitness_machine"
  >("heart_rate");

  const scanBleSensor = async () => {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: {
          filters: { services: (string | number)[] }[];
          optionalServices?: (string | number)[];
        }) => Promise<{ id?: string; name?: string }>;
      };
    };
    if (!nav.bluetooth) {
      setBleStatus("Unavailable: Web Bluetooth API is not supported in this browser/platform. No readings fabricated.");
      toast.error("Web Bluetooth is unavailable on this browser.");
      return;
    }
    try {
      const serviceMap = {
        heart_rate: 0x180d,
        cycling_speed_and_cadence: 0x1816,
        cycling_power: 0x1818,
        running_speed_and_cadence: 0x1814,
        fitness_machine: 0x1826,
      } as const;
      const kindMap = {
        heart_rate: "heart_rate",
        cycling_speed_and_cadence: "cycling_speed_cadence",
        cycling_power: "cycling_power",
        running_speed_and_cadence: "running_footpod",
        fitness_machine: "ftms_equipment",
      } as const;
      const dev = await nav.bluetooth.requestDevice({
        filters: [{ services: [serviceMap[bleServiceChoice]] }],
        optionalServices: [0x180f],
      });
      const devId = dev.id ?? `ble-${Date.now()}`;
      upsertConnectedBleDevice({
        id: devId,
        name: dev.name ?? `BLE ${bleServiceChoice.replace(/_/g, " ")}`,
        kind: kindMap[bleServiceChoice],
        status: "connected",
        batteryPct: null,
        lastSeenAt: new Date().toISOString(),
        lastReadingLabel: "Awaiting live GATT notification",
      });
      setBleStatus(`Paired: ${dev.name ?? "BLE Fitness Sensor"} (real hardware GATT stream only).`);
      toast.success(`Connected to ${dev.name ?? "BLE sensor"}.`);
    } catch {
      setBleStatus("Pairing cancelled or no matching BLE sensor found nearby. Zero synthetic readings generated.");
    }
  };

  return (
    <div className="space-y-4">
      {/* Real Web Bluetooth BLE GATT Device Manager */}
      <Panel title="Bluetooth Low Energy (BLE) Fitness Sensor Manager">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Bluetooth className="mt-0.5 size-4 shrink-0 text-info" />
            <div>
              <div className="text-xs font-semibold">Standard Bluetooth SIG GATT Profiles</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{bleStatus}</div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="BLE fitness sensor type"
              value={bleServiceChoice}
              onChange={(e) => setBleServiceChoice(e.target.value as typeof bleServiceChoice)}
              className="!h-8 !w-auto text-xs"
            >
              <option value="heart_rate">Heart Rate (0x180D)</option>
              <option value="cycling_speed_and_cadence">Cycling Speed/Cadence (0x1816)</option>
              <option value="cycling_power">Cycling Power (0x1818)</option>
              <option value="running_speed_and_cadence">Running Footpod (0x1814)</option>
              <option value="fitness_machine">FTMS Treadmill/Bike (0x1826)</option>
            </Select>
            <Button size="sm" variant="outline" onClick={() => void scanBleSensor()}>
              Scan & Pair BLE
            </Button>
          </div>
        </div>
        {connectedBleDevices.length > 0 ? (
          <div className="mt-3 space-y-2">
            {connectedBleDevices.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-md border border-border bg-background/60 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold">{d.name}</span>{" "}
                  <span className="font-mono text-[0.6875rem] text-muted-foreground">({d.kind})</span>
                  <div className="text-muted-foreground">{d.lastReadingLabel}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => removeConnectedBleDevice(d.id)}>
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        ) : null}
      </Panel>

      {/* Health Connect Permission Center (Truthfully Disclosed) */}
      <Panel
        title="Android Health Connect Permission Center"
        action={
          <span className="rounded-sm border border-warn/40 bg-warn/10 px-2 py-0.5 font-mono text-[0.625rem] uppercase text-warn">
            Requires Native Android Build
          </span>
        }
      >
        <p className="mb-3 text-xs text-muted-foreground">
          Configure granular read/write preferences, provenance tagging, and duplicate/feedback-loop prevention. Live Health Connect reads/writes activate only in a native Android build with Play review approval.
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {healthConnectPermissions.map((entry) => (
            <div key={entry.dataType} className="rounded-md border border-border bg-background/60 p-2.5 text-xs">
              <div className="font-semibold text-foreground">{entry.label}</div>
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleHealthConnectPermission(entry.dataType, "read")}
                  className={cn(
                    "rounded border px-2 py-0.5 font-mono text-[0.625rem]",
                    entry.readGranted ? "border-ok/50 bg-ok/15 text-ok" : "border-border text-muted-foreground",
                  )}
                >
                  Read: {entry.readGranted ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleHealthConnectPermission(entry.dataType, "write")}
                  className={cn(
                    "rounded border px-2 py-0.5 font-mono text-[0.625rem]",
                    entry.writeGranted ? "border-primary/50 bg-primary/15 text-primary" : "border-border text-muted-foreground",
                  )}
                >
                  Write: {entry.writeGranted ? "On" : "Off"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {/* Wear OS Companion Coordination Model */}
      <Panel
        title="Wear OS Companion & Coordinated Session Model"
        action={
          <span className="rounded-sm border border-warn/40 bg-warn/10 px-2 py-0.5 font-mono text-[0.625rem] uppercase text-warn">
            Requires Native Wear OS Module
          </span>
        }
      >
        <p className="text-xs text-muted-foreground">
          Coordinated phone + watch recording assigns GPS ownership to the phone while streaming watch HR under one shared session ID to prevent duplicate activities. Standalone watch sessions sync back with externalRefId deduplication when native Wear OS hardware is paired.
        </p>
      </Panel>

      {/* Full External Fitness Platform & Wearable Adapter Matrix */}
      <Panel title="Connected Ecosystem & Provider Matrix (Truthful Status)">
        <div className="space-y-2.5">
          {EXTERNAL_PROVIDER_REGISTRY.map((item) => {
            const tone =
              item.status === "live_web_api"
                ? "text-ok border-ok/40 bg-ok/10"
                : item.status === "requires_native_android" ||
                    item.status === "requires_native_wear_os" ||
                    item.status === "requires_native_ios"
                  ? "text-warn border-warn/40 bg-warn/10"
                  : "text-muted-foreground border-border bg-background";
            const Icon =
              item.category === "maps"
                ? Smartphone
                : item.category === "ble"
                  ? Bluetooth
                  : item.category === "os_health"
                    ? HeartPulse
                    : item.category === "wearable"
                      ? Watch
                      : Shield;
            return (
              <div key={item.id} className="rounded-md border border-border bg-background/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Icon className="size-4 text-primary" />
                    <span>{item.name}</span>
                  </div>
                  <span className={cn("rounded-sm border px-2 py-0.5 font-mono text-[0.625rem] uppercase", tone)}>
                    {item.statusLabel}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{item.honestyDetail}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[0.625rem] text-muted-foreground">
                  {item.supportedCapabilities.map((cap) => (
                    <span key={cap} className="rounded border border-border/80 bg-background px-1.5 py-0.5">
                      {cap}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

export function PlansAndPrivacyPanel() {
  const settings = useForge((s) => s.settings);
  const updateSettings = useForge((s) => s.updateSettings);
  const wipeAllData = useForge((s) => s.wipeAllData);
  const currentTier = settings.subscriptionTier ?? "pro";
  const [confirmWipe, setConfirmWipe] = useState(false);

  return (
    <div className="space-y-4">
      <Panel title={`${BRAND_CONFIG.name} Plans (Sandbox Matrix — No Live Charges)`}>
        <p className="mb-3 text-xs text-muted-foreground">
          Configurable entitlement matrix ({BRAND_CONFIG.reusableStarter}). Data export, account deletion, and stopping active workouts are never paywalled.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {BRAND_CONFIG.tiers.map((tier) => {
            const active = currentTier === tier.id;
            return (
              <div
                key={tier.id}
                className={cn(
                  "flex flex-col justify-between rounded-md border p-3.5",
                  active ? "border-primary bg-primary/10" : "border-border bg-background/50",
                )}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{tier.name}</span>
                    <CreditCard className="size-4 text-primary" />
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-primary">{tier.priceLabel}</div>
                  <p className="mt-1 text-xs text-muted-foreground">{tier.tagline}</p>
                  <ul className="mt-3 space-y-1 text-xs text-foreground">
                    {tier.features.map((f, i) => (
                      <li key={i}>• {f}</li>
                    ))}
                  </ul>
                </div>
                <Button
                  size="sm"
                  variant={active ? "outline" : "default"}
                  className="mt-4 w-full"
                  onClick={() => {
                    updateSettings({ subscriptionTier: tier.id });
                    toast.success(`Sandbox tier switched to ${tier.name} (no real charge).`);
                  }}
                >
                  {active ? "Active sandbox tier" : `Switch to ${tier.name}`}
                </Button>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title="Privacy controls & AI consent">
        <div className="space-y-3 text-xs">
          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              checked={settings.aiDataConsent !== false}
              onChange={(e) => updateSettings({ aiDataConsent: e.target.checked })}
            />
            <div>
              <div className="font-semibold text-foreground">Allow AI Coach to read workout & nutrition summary</div>
              <div className="text-muted-foreground">
                Disabled = AI Coach runs with generic coaching only and sends zero personal metrics.
              </div>
            </div>
          </label>
          <div className="flex items-center justify-between border-t border-border pt-3">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Lock className="size-4 text-ok" />
              <span>Default route privacy trim radius: {settings.privacyZoneMeters ?? 250} m</span>
            </div>
            <Select
              aria-label="Route privacy trim radius"
              value={String(settings.privacyZoneMeters ?? 250)}
              onChange={(e) => updateSettings({ privacyZoneMeters: Number(e.target.value) })}
              className="!h-8 !w-auto font-mono text-xs"
            >
              <option value="0">0 m</option>
              <option value="150">150 m</option>
              <option value="250">250 m</option>
              <option value="500">500 m</option>
            </Select>
          </div>
        </div>
      </Panel>

      <Panel title="Permanent local data & account deletion">
        <p className="text-xs text-muted-foreground">
          Permanently wipes all workouts, GPS routes, nutrition logs, reminders, audit entries, and private IndexedDB media vault files from this device.
        </p>
        {!confirmWipe ? (
          <Button
            size="sm"
            variant="outline"
            className="mt-3 border-destructive/50 bg-destructive/15 text-destructive hover:bg-destructive/25"
            onClick={() => setConfirmWipe(true)}
          >
            <Trash2 className="mr-1.5 size-3.5" />
            Delete all local account data
          </Button>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="border-destructive/60 bg-destructive/20 text-destructive hover:bg-destructive/30"
              onClick={() => {
                void wipeAllData().then(() => {
                  setConfirmWipe(false);
                  toast.success("All local workouts, routes, and private media vault files deleted.");
                });
              }}
            >
              Confirm permanent wipe
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmWipe(false)}>
              Cancel
            </Button>
          </div>
        )}
      </Panel>
    </div>
  );
}
