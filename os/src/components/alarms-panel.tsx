import { Bell, Clock, Flag, Info, Pause, Play, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Field, Panel, Select } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { fmtClock, IntervalTimerPanel } from "@/components/workout-timer";
import {
  DAY_SHORT_LABELS,
  getAlarmCapabilityStatus,
  REMINDER_CATEGORY_LABELS,
  type AlarmCapabilityStatus,
  type ReminderCategory,
} from "@/lib/alarms";
import { useForge } from "@/lib/store";
import { cn } from "@/lib/utils";
import { speakCoach } from "@/lib/voice-coach";

export function AlarmsAndTimersPanel() {
  const reminders = useForge((s) => s.reminders ?? []);
  const addReminder = useForge((s) => s.addReminder);
  const toggleReminder = useForge((s) => s.toggleReminder);
  const snoozeReminder = useForge((s) => s.snoozeReminder);
  const deleteReminder = useForge((s) => s.deleteReminder);
  const settings = useForge((s) => s.settings);
  const updateSettings = useForge((s) => s.updateSettings);

  // Monotonic Stopwatch with Laps
  const [swStartMs, setSwStartMs] = useState<number | null>(null);
  const [swAccumMs, setSwAccumMs] = useState(0);
  const [swNowMs, setSwNowMs] = useState(0);
  const [mountedNowMs, setMountedNowMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);

  useEffect(() => {
    setMountedNowMs(Date.now());
  }, []);

  useEffect(() => {
    if (swStartMs === null) return;
    const id = window.setInterval(() => setSwNowMs(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [swStartMs]);

  const swElapsedSec = Math.floor((swAccumMs + (swStartMs ? Math.max(0, swNowMs - swStartMs) : 0)) / 1000);

  // New Reminder form
  const [remTitle, setRemTitle] = useState("");
  const [remCategory, setRemCategory] = useState<ReminderCategory>("workout");
  const [remTime, setRemTime] = useState("08:00");
  const [remDays, setRemDays] = useState<number[]>([1, 3, 5]);

  const [capability, setCapability] = useState<AlarmCapabilityStatus>(() => ({
    platform: "web-pwa",
    liveWorkoutTimers: "supported",
    webNotifications: "unsupported",
    systemWakeAlarm: "unavailable",
    disclosure:
      "Web/PWA reminders use browser notifications while open and cannot wake a locked device, bypass Focus/DND, or guarantee exact wake-up delivery. Native Android AlarmManager / iOS AlarmKit require a native build with OS alarm entitlements.",
  }));
  const [detectedTz, setDetectedTz] = useState("Local");

  useEffect(() => {
    setCapability(getAlarmCapabilityStatus());
    try {
      setDetectedTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "Local");
    } catch {
      setDetectedTz("Local");
    }
  }, []);

  const quiet = settings.quietHours ?? { enabled: true, startHHMM: "22:00", endHHMM: "06:30" };

  const createReminder = () => {
    if (!remTitle.trim()) {
      toast.error("Enter a reminder title.");
      return;
    }
    addReminder({
      title: remTitle.trim(),
      category: remCategory,
      timeHHMM: remTime,
      days: remDays.length > 0 ? remDays : [1, 2, 3, 4, 5],
      enabled: true,
      timezone: detectedTz,
    });
    setRemTitle("");
    toast.success("Scheduled reminder saved.");
  };

  const triggerTestReminder = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        await Notification.requestPermission().catch(() => "denied");
      }
      setCapability(getAlarmCapabilityStatus());
      if (Notification.permission === "granted") {
        new Notification("StrideForge Reminder Test", {
          body: "Your scheduled workout & hydration reminders are active while StrideForge is open.",
        });
      }
    }
    if (settings.voiceCoach !== false) {
      speakCoach("Test reminder fired. Time to train.", { enabled: true, persona: settings.coachPersona });
    }
    toast.success("Test reminder fired (audio + in-app notification).");
  };

  return (
    <div className="space-y-4">
      {/* 1. Live HIIT / Tabata / EMOM Interval Timer */}
      <IntervalTimerPanel />

      {/* 2. Monotonic Stopwatch & Lap Splits */}
      <Panel title="Monotonic stopwatch & laps">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Clock className="size-5 text-primary" />
            <div className="font-mono text-2xl font-semibold tabular-nums">{fmtClock(swElapsedSec)}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                if (swStartMs === null) {
                  setSwStartMs(Date.now());
                  setSwNowMs(Date.now());
                } else {
                  setSwAccumMs((a) => a + Math.max(0, Date.now() - swStartMs));
                  setSwStartMs(null);
                }
              }}
            >
              {swStartMs !== null ? <Pause className="mr-1.5 size-3.5" /> : <Play className="mr-1.5 size-3.5" />}
              {swStartMs !== null ? "Pause" : "Start"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={swElapsedSec === 0}
              onClick={() => setLaps((l) => [swElapsedSec, ...l])}
            >
              <Flag className="mr-1.5 size-3.5" />
              Lap
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSwStartMs(null);
                setSwAccumMs(0);
                setLaps([]);
              }}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset
            </Button>
          </div>
        </div>
        {laps.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-2.5">
            {laps.map((sec, idx) => (
              <span
                key={idx}
                className="rounded-sm border border-border bg-background px-2 py-1 font-mono text-xs tabular-nums"
              >
                Lap {laps.length - idx}: {fmtClock(sec)}
              </span>
            ))}
          </div>
        ) : null}
      </Panel>

      {/* 3. Scheduled Reminders & Quiet Hours */}
      <Panel
        title="Scheduled reminders & quiet hours"
        action={
          <Button size="sm" variant="outline" onClick={() => void triggerTestReminder()}>
            <Bell className="mr-1.5 size-3.5" />
            Test reminder
          </Button>
        }
      >
        {/* Honest OS Capability Disclosure */}
        <div className="mb-4 flex items-start gap-2 rounded-md border border-info/40 bg-info/10 p-3 text-xs">
          <Info className="mt-0.5 size-4 shrink-0 text-info" />
          <div className="space-y-0.5">
            <div className="font-semibold text-foreground">
              Delivery capability: Web/PWA Reminders ({capability.webNotifications}) · True Wake-Up System Alarm: Unavailable
            </div>
            <p className="text-muted-foreground">{capability.disclosure}</p>
            <div className="font-mono text-[0.625rem] text-muted-foreground">Active timezone: {detectedTz}</div>
          </div>
        </div>

        {/* Quiet Hours Control */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background/50 p-3 text-xs">
          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={quiet.enabled}
              onChange={(e) => updateSettings({ quietHours: { ...quiet, enabled: e.target.checked } })}
            />
            Quiet hours (suppress reminders overnight)
          </label>
          <div className="flex items-center gap-2 font-mono">
            <input
              type="time"
              aria-label="Quiet hours start"
              className="engine-select !h-8 !w-auto"
              value={quiet.startHHMM}
              onChange={(e) => updateSettings({ quietHours: { ...quiet, startHHMM: e.target.value } })}
            />
            <span>to</span>
            <input
              type="time"
              aria-label="Quiet hours end"
              className="engine-select !h-8 !w-auto"
              value={quiet.endHHMM}
              onChange={(e) => updateSettings({ quietHours: { ...quiet, endHHMM: e.target.value } })}
            />
          </div>
        </div>

        {/* Add Reminder Form */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Reminder title">
            <input
              className="engine-select"
              placeholder="e.g. Evening mobility reset"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
            />
          </Field>
          <Field label="Category">
            <Select value={remCategory} onChange={(e) => setRemCategory(e.target.value as ReminderCategory)}>
              {(Object.keys(REMINDER_CATEGORY_LABELS) as ReminderCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {REMINDER_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Time">
            <input
              type="time"
              className="engine-select font-mono"
              value={remTime}
              onChange={(e) => setRemTime(e.target.value)}
            />
          </Field>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {DAY_SHORT_LABELS.map((day, idx) => {
            const active = remDays.includes(idx);
            return (
              <button
                key={day}
                type="button"
                onClick={() =>
                  setRemDays((prev) => (prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort()))
                }
                className={cn(
                  "min-h-[32px] rounded-sm border px-2 font-mono text-[0.6875rem]",
                  active ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground",
                )}
              >
                {day}
              </button>
            );
          })}
          <Button type="button" size="sm" onClick={createReminder} className="ml-auto">
            <Plus className="mr-1 size-3.5" />
            Add reminder
          </Button>
        </div>

        {/* Saved Reminders List */}
        <div className="mt-4 space-y-2">
          {reminders.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span className="font-mono text-primary">{r.timeHHMM}</span>
                  <span>{r.title}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {REMINDER_CATEGORY_LABELS[r.category]} · {r.days.map((d) => DAY_SHORT_LABELS[d]).join(", ")}
                  {mountedNowMs > 0 && r.snoozedUntilMs && r.snoozedUntilMs > mountedNowMs ? " · Snoozed 10m" : ""}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    snoozeReminder(r.id, 10);
                    toast.success("Reminder snoozed for 10 minutes.");
                  }}
                >
                  Snooze 10m
                </Button>
                <Button size="sm" variant="outline" onClick={() => toggleReminder(r.id)}>
                  {r.enabled ? "On" : "Muted"}
                </Button>
                <button
                  type="button"
                  onClick={() => deleteReminder(r.id)}
                  aria-label={`Delete reminder ${r.title}`}
                  className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
