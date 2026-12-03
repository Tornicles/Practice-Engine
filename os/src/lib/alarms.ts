export type ReminderCategory = "workout" | "hydration" | "meal" | "recovery" | "appointment";

export interface FitnessReminder {
  id: string;
  title: string;
  category: ReminderCategory;
  timeHHMM: string; // "07:30"
  days: number[]; // 0 = Sun .. 6 = Sat
  enabled: boolean;
  muted?: boolean;
  snoozedUntilMs?: number;
  timezone: string;
  lastTriggeredKey?: string; // prevents double cues
  createdAt: string;
}

export interface QuietHoursConfig {
  enabled: boolean;
  startHHMM: string; // e.g. "22:00"
  endHHMM: string; // e.g. "06:30"
}

export interface MonotonicSessionClock {
  id: string;
  kind: "workout" | "gps" | "timer";
  title: string;
  routePath: "/train" | "/run";
  routeTab?: string;
  status: "active" | "paused";
  startedAtMs: number;
  pausedAccumulatedMs: number;
  pausedAtMs?: number;
  targetDurationSec?: number;
}

/** Reconstructs exact monotonic elapsed seconds after reload/relaunch without relying on a JS interval. */
export function reconstructElapsedSec(clock: MonotonicSessionClock, nowMs: number = Date.now()): number {
  const effectiveEnd = clock.status === "paused" && clock.pausedAtMs ? clock.pausedAtMs : nowMs;
  const elapsedMs = Math.max(0, effectiveEnd - clock.startedAtMs - clock.pausedAccumulatedMs);
  return Math.floor(elapsedMs / 1000);
}

/** Reconstructs remaining seconds for a countdown timer monotonically. */
export function reconstructCountdownRemainingSec(
  clock: MonotonicSessionClock,
  nowMs: number = Date.now(),
): number {
  const target = Math.max(0, clock.targetDurationSec ?? 0);
  return Math.max(0, target - reconstructElapsedSec(clock, nowMs));
}

function parseHHMMToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return ((h % 24) + 24) % 24 * 60 + Math.max(0, Math.min(59, m));
}

/** Checks if a local HH:MM time falls inside a quiet-hours window (supports overnight wrap e.g. 22:00–06:30). */
export function isInsideQuietHours(currentHHMM: string, quiet: QuietHoursConfig): boolean {
  if (!quiet.enabled) return false;
  const nowMin = parseHHMMToMinutes(currentHHMM);
  const startMin = parseHHMMToMinutes(quiet.startHHMM);
  const endMin = parseHHMMToMinutes(quiet.endHHMM);
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  // Overnight wrap
  return nowMin >= startMin || nowMin < endMin;
}

/** Deduplication guard so a reminder fires at most once per minute/date key after reconnect/relaunch. */
export function shouldFireReminder(
  reminder: FitnessReminder,
  now: Date,
  quiet: QuietHoursConfig,
): { fire: boolean; triggerKey: string; reason?: string } {
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const hhmm = `${hh}:${mm}`;
  const triggerKey = `${now.toISOString().slice(0, 10)}T${hhmm}`;

  if (!reminder.enabled || reminder.muted) return { fire: false, triggerKey, reason: "muted_or_disabled" };
  if (reminder.snoozedUntilMs && now.getTime() < reminder.snoozedUntilMs) {
    return { fire: false, triggerKey, reason: "snoozed" };
  }
  if (!reminder.days.includes(now.getDay())) return { fire: false, triggerKey, reason: "wrong_day" };
  if (reminder.timeHHMM !== hhmm) return { fire: false, triggerKey, reason: "wrong_time" };
  if (reminder.lastTriggeredKey === triggerKey) return { fire: false, triggerKey, reason: "already_fired" };
  if (isInsideQuietHours(hhmm, quiet)) return { fire: false, triggerKey, reason: "quiet_hours" };

  return { fire: true, triggerKey };
}

export interface AlarmCapabilityStatus {
  platform: "web-pwa";
  liveWorkoutTimers: "supported";
  webNotifications: "granted" | "default" | "denied" | "unsupported";
  systemWakeAlarm: "unavailable";
  disclosure: string;
}

/** Honestly reports actual scheduling capabilities on the current runtime. */
export function getAlarmCapabilityStatus(): AlarmCapabilityStatus {
  let webNotifications: AlarmCapabilityStatus["webNotifications"] = "unsupported";
  if (typeof window !== "undefined" && "Notification" in window) {
    webNotifications = Notification.permission as AlarmCapabilityStatus["webNotifications"];
  }
  return {
    platform: "web-pwa",
    liveWorkoutTimers: "supported",
    webNotifications,
    systemWakeAlarm: "unavailable",
    disclosure:
      "Web/PWA reminders use browser notifications while open and cannot wake a locked device, bypass Focus/DND, or guarantee exact wake-up delivery. Native Android AlarmManager / iOS AlarmKit require a native build with OS alarm entitlements.",
  };
}

export const REMINDER_CATEGORY_LABELS: Record<ReminderCategory, string> = {
  workout: "Workout",
  hydration: "Hydration",
  meal: "Meal",
  recovery: "Recovery",
  appointment: "Coach session",
};

export const DAY_SHORT_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
