import { useNavigate } from "@tanstack/react-router";
import { Mic, MicOff, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { dailyMacroTotals, getVitalsForDate } from "@/lib/analytics";
import { readiness, streakDays } from "@/lib/engine-loop";
import type { AreaPath } from "@/lib/nav";
import { useForge } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  VOICE_COMMAND_EXAMPLES,
  isSpeechRecognitionSupported,
  parseVoiceCommand,
  speakCoach,
  stopSpeaking,
} from "@/lib/voice-coach";

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceCoachControl() {
  const navigate = useNavigate();
  const state = useForge();
  const updateSettings = useForge((s) => s.updateSettings);
  const addWater = useForge((s) => s.addWater);
  const addSteps = useForge((s) => s.addSteps);

  const voiceEnabled = state.settings.voiceCoach !== false;
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [lastTranscript, setLastTranscript] = useState<string>("");
  const [lastReply, setLastReply] = useState<string>("");
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const executePhrase = useCallback(
    (phrase: string) => {
      setLastTranscript(phrase);
      const intent = parseVoiceCommand(phrase);
      const todayKey = new Date().toISOString().slice(0, 10);

      const say = (msg: string, forceSpeak = false) => {
        setLastReply(msg);
        if (forceSpeak || voiceEnabled) {
          speakCoach(msg, { enabled: true, persona: state.settings.coachPersona });
        }
      };

      switch (intent.type) {
        case "toggle_voice":
          updateSettings({ voiceCoach: intent.enabled });
          if (intent.enabled) {
            say("Voice coach enabled.", true);
          } else {
            stopSpeaking();
            setLastReply("Voice coach muted.");
          }
          toast.success(intent.enabled ? "Voice coach enabled." : "Voice coach muted.");
          return;

        case "start_run":
          void navigate({ to: "/run" as AreaPath, search: { tab: "gps" } });
          window.setTimeout(() => {
            window.dispatchEvent(new CustomEvent("forge-voice-command", { detail: { type: "start_run" } }));
          }, 250);
          say("Opening GPS map and starting your run.");
          setOpen(false);
          return;

        case "pause_session":
        case "resume_session":
        case "stop_session":
        case "start_rest":
          window.dispatchEvent(new CustomEvent("forge-voice-command", { detail: intent }));
          say(
            intent.type === "pause_session"
              ? "Pausing session."
              : intent.type === "resume_session"
                ? "Resuming session."
                : intent.type === "stop_session"
                  ? "Finishing session."
                  : `Starting ${intent.seconds ?? 45} second rest timer.`,
          );
          setOpen(false);
          return;

        case "log_water":
          addWater(intent.ml, todayKey);
          toast.success(`+${intent.ml} ml water logged via voice.`);
          say(`Logged ${intent.ml} milliliters of water.`);
          return;

        case "log_steps":
          addSteps(intent.steps, todayKey);
          toast.success(`+${intent.steps.toLocaleString()} steps added via voice.`);
          say(`Added ${intent.steps} steps to today's tracker.`);
          return;

        case "read_summary": {
          const streak = streakDays(state);
          const ready = readiness(state);
          const vitals = getVitalsForDate(state.vitalsByDate, todayKey);
          const fuel = dailyMacroTotals(state.foodLog ?? [], todayKey);
          const steps = vitals.steps ?? 0;
          const summary = `Readiness is ${ready} out of 100. Active streak is ${streak} days. Today you have ${steps} steps, ${vitals.waterMl} milliliters of water, and ${fuel.calories} calories logged.`;
          say(summary, true);
          return;
        }

        case "navigate":
          void navigate({
            to: intent.to as AreaPath,
            search: intent.tab ? { tab: intent.tab } : undefined,
          });
          say(`Opening ${intent.tab === "videos" ? "workout videos" : intent.tab === "gps" ? "GPS map" : intent.to.replace("/", "") || "home"}.`);
          setOpen(false);
          return;

        default:
          say(`Heard "${phrase}". Try "Start run", "Open videos", "Log 250 ml water", or "Read summary".`);
      }
    },
    [addSteps, addWater, navigate, state, updateSettings, voiceEnabled],
  );

  const toggleListening = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      toast.info("Live mic recognition is unavailable in this browser — tap any quick command below.");
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript ?? "";
      if (text) executePhrase(text);
    };
    rec.onerror = (ev) => {
      setListening(false);
      if (ev.error !== "aborted") {
        toast.info(`Mic unavailable (${ev.error}). Tap a quick voice command below.`);
      }
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  useEffect(() => () => recRef.current?.stop(), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open voice coach"
        title="Voice Coach"
        className={cn(
          "grid size-9 place-items-center rounded-md border transition-colors",
          voiceEnabled
            ? "border-primary/40 bg-primary/10 text-primary hover:border-primary"
            : "border-border bg-card text-muted-foreground hover:text-foreground",
        )}
      >
        <Mic className="size-4" />
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 p-0 backdrop-blur-xs sm:items-center sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-label="Voice Coach"
              onClick={() => setOpen(false)}
            >
              <div
                className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-lg border border-border bg-card p-5 shadow-2xl sm:rounded-md"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <div className="engine-kicker text-primary">Hands-free audio</div>
                    <h2 className="text-base font-semibold">Forge Voice Coach</h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !voiceEnabled;
                        updateSettings({ voiceCoach: next });
                        if (!next) stopSpeaking();
                      }}
                      aria-label={voiceEnabled ? "Mute voice audio" : "Enable voice audio"}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-sm border px-2.5 text-xs",
                        voiceEnabled
                          ? "border-primary/50 bg-primary/10 text-primary"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {voiceEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
                      {voiceEnabled ? "Audio on" : "Muted"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close voice coach"
                      className="grid size-9 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>

                {/* Live Mic Trigger */}
                <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-background/70 p-4 text-center">
                  <button
                    type="button"
                    onClick={toggleListening}
                    aria-label={listening ? "Stop listening" : "Tap to speak command"}
                    className={cn(
                      "grid size-16 place-items-center rounded-full border-2 transition-all",
                      listening
                        ? "animate-pulse border-ok bg-ok/20 text-ok"
                        : "border-primary bg-primary/15 text-primary hover:scale-105",
                    )}
                  >
                    {listening ? <MicOff className="size-6" /> : <Mic className="size-6" />}
                  </button>
                  <div className="text-xs font-medium text-foreground">
                    {listening ? "Listening… speak a command now" : "Tap mic to speak or tap a command below"}
                  </div>
                  {lastTranscript ? (
                    <div className="w-full rounded-sm border border-border bg-card px-3 py-2 text-left text-xs">
                      <div className="font-mono text-[0.625rem] uppercase text-muted-foreground">Command</div>
                      <div className="font-medium text-foreground">“{lastTranscript}”</div>
                      {lastReply ? <div className="mt-1 text-primary">{lastReply}</div> : null}
                    </div>
                  ) : null}
                </div>

                {/* Tap-to-trigger Voice Command Shortcuts */}
                <div className="mt-4">
                  <div className="engine-kicker mb-2">Quick voice commands</div>
                  <div className="grid grid-cols-2 gap-2">
                    {VOICE_COMMAND_EXAMPLES.map((cmd) => (
                      <button
                        key={cmd.phrase}
                        type="button"
                        onClick={() => executePhrase(cmd.phrase)}
                        className="rounded-md border border-border bg-background/60 p-2.5 text-left transition-colors hover:border-primary/50"
                      >
                        <div className="text-xs font-semibold text-foreground">“{cmd.phrase}”</div>
                        <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">{cmd.hint}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex justify-end">
                  <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
                    Done
                  </Button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
