import type { AppSettings } from "./types";

export type VoiceCommandIntent =
  | { type: "navigate"; to: "/" | "/train" | "/run" | "/fuel" | "/progress" | "/coach"; tab?: string }
  | { type: "start_run" }
  | { type: "pause_session" }
  | { type: "resume_session" }
  | { type: "stop_session" }
  | { type: "start_rest"; seconds?: number }
  | { type: "log_water"; ml: number }
  | { type: "log_steps"; steps: number }
  | { type: "read_summary" }
  | { type: "toggle_voice"; enabled: boolean }
  | { type: "unknown"; raw: string };

/** Pure natural-language parser for hands-free fitness voice commands. */
export function parseVoiceCommand(transcript: string): VoiceCommandIntent {
  const clean = transcript.trim().toLowerCase().replace(/[.,!?]+/g, " ").replace(/\s+/g, " ");
  if (!clean) return { type: "unknown", raw: transcript };

  if (/\b(mute|silence|voice off|stop talking|quiet)\b/.test(clean)) {
    return { type: "toggle_voice", enabled: false };
  }
  if (/\b(unmute|voice on|speak|enable voice)\b/.test(clean)) {
    return { type: "toggle_voice", enabled: true };
  }
  if (/\b(start run|begin run|track run|start gps|track gps)\b/.test(clean)) {
    return { type: "start_run" };
  }
  if (/\b(pause|hold on|wait)\b/.test(clean)) {
    return { type: "pause_session" };
  }
  if (/\b(resume|continue|keep going)\b/.test(clean)) {
    return { type: "resume_session" };
  }
  if (/\b(stop run|finish run|end run|stop workout|finish workout)\b/.test(clean)) {
    return { type: "stop_session" };
  }

  const restMatch = clean.match(/\b(?:rest|timer)\s*(?:for\s*)?(\d{1,3})?\s*(?:sec|seconds|s)?\b/);
  if (restMatch && /\b(start|begin|set|rest)\b/.test(clean)) {
    const sec = restMatch[1] ? Math.max(10, Math.min(300, Number(restMatch[1]))) : 45;
    return { type: "start_rest", seconds: sec };
  }

  if (/\b(water|drink|hydrate|hydration)\b/.test(clean)) {
    const mlMatch = clean.match(/\b(\d{2,4})\s*(?:ml|milliliters?)?\b/);
    const ml = mlMatch ? Math.max(100, Math.min(1500, Number(mlMatch[1]))) : 250;
    return { type: "log_water", ml };
  }

  if (/\b(steps?|walked)\b/.test(clean) && /\b(add|log|record|\d+)\b/.test(clean)) {
    const stepMatch = clean.match(/\b(\d{2,5})\b/);
    const steps = stepMatch ? Math.max(100, Math.min(20000, Number(stepMatch[1]))) : 1000;
    return { type: "log_steps", steps };
  }

  if (/\b(video|videos|watch workout|show workout|demo|demonstration)\b/.test(clean)) {
    return { type: "navigate", to: "/train", tab: "videos" };
  }
  if (/\b(map|gps|tracker|outdoor|run)\b/.test(clean)) {
    return { type: "navigate", to: "/run", tab: "gps" };
  }
  if (/\b(train|workout|lift|strength|exercises?)\b/.test(clean)) {
    return { type: "navigate", to: "/train", tab: "today" };
  }
  if (/\b(fuel|food|meal|calories|macros|eat)\b/.test(clean)) {
    return { type: "navigate", to: "/fuel", tab: "today" };
  }
  if (/\b(progress|pr|records|weight|stats|summary|status|readiness)\b/.test(clean)) {
    if (/\b(read|tell|how am i|summary|status|pace)\b/.test(clean)) {
      return { type: "read_summary" };
    }
    return { type: "navigate", to: "/progress" };
  }
  if (/\b(coach|ask)\b/.test(clean)) {
    return { type: "navigate", to: "/coach" };
  }
  if (/\b(home|dashboard|cockpit)\b/.test(clean)) {
    return { type: "navigate", to: "/" };
  }

  return { type: "unknown", raw: transcript };
}

/** Formats coaching callouts in the user's selected coach persona tone. */
export function formatCoachLine(
  message: string,
  persona: AppSettings["coachPersona"] = "steady",
): string {
  const trimmed = message.trim();
  if (!trimmed) return "";
  if (persona === "drill") return `${trimmed} Stay locked in!`;
  if (persona === "cheer") return `${trimmed} You've got this!`;
  return trimmed;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/** Speaks a coaching cue via browser Web Speech API (safe no-op when muted or unsupported). */
export function speakCoach(
  text: string,
  options?: {
    enabled?: boolean;
    persona?: AppSettings["coachPersona"];
    rate?: number;
    interrupt?: boolean;
  },
): boolean {
  if (options?.enabled === false) return false;
  if (!isSpeechSynthesisSupported()) return false;
  const line = formatCoachLine(text, options?.persona);
  if (!line) return false;

  try {
    if (options?.interrupt !== false) {
      window.speechSynthesis.cancel();
    }
    const utter = new SpeechSynthesisUtterance(line);
    utter.rate = Math.max(0.75, Math.min(1.4, options?.rate ?? 1.02));
    utter.pitch = options?.persona === "drill" ? 0.92 : options?.persona === "cheer" ? 1.08 : 1.0;
    utter.volume = 1;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export const VOICE_COMMAND_EXAMPLES: readonly { phrase: string; hint: string }[] = [
  { phrase: "Start run", hint: "Opens GPS map & starts tracking" },
  { phrase: "Open videos", hint: "Opens guided workout videos" },
  { phrase: "Start rest 45 seconds", hint: "Starts countdown timer" },
  { phrase: "Log 250 ml water", hint: "Adds hydration right away" },
  { phrase: "Add 1000 steps", hint: "Syncs daily step counter" },
  { phrase: "Read summary", hint: "Speaks readiness, streak & fuel" },
] as const;
