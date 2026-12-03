import { Pause, Play, RotateCcw, SkipForward, Timer, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ExerciseAvatarDemo } from "@/components/exercise-avatar-demo";
import { RadialRing } from "@/components/macro-ring";
import { Button } from "@/components/ui/button";
import type { AnimationArchetype } from "@/lib/exercise-animation";
import { useForge } from "@/lib/store";
import { cn } from "@/lib/utils";
import { speakCoach } from "@/lib/voice-coach";

function playBeep(freq = 880, durationMs = 140) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    setTimeout(() => void ctx.close(), durationMs + 100);
  } catch {
    // Audio playback blocked by browser autoplay policy — fail silently.
  }
}

export function fmtClock(sec: number) {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function RestTimerBar({
  seconds,
  totalSeconds,
  running,
  onToggleRun,
  onAdjust,
  onDismiss,
}: {
  seconds: number;
  totalSeconds: number;
  running: boolean;
  onToggleRun: () => void;
  onAdjust: (deltaSec: number) => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/50 bg-accent px-4 py-3"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3">
        <RadialRing
          value={seconds}
          max={Math.max(1, totalSeconds)}
          size={44}
          strokeWidth={4}
          color="#F7B32B"
          label={String(seconds)}
        />
        <div>
          <div className="engine-kicker text-primary">Rest timer</div>
          <div className="font-mono text-lg font-semibold tabular-nums text-foreground">
            {fmtClock(seconds)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" size="sm" variant="outline" onClick={() => onAdjust(-15)}>
          -15s
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => onAdjust(15)}>
          +15s
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onToggleRun} aria-label={running ? "Pause rest timer" : "Resume rest timer"}>
          {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDismiss}>
          <SkipForward className="mr-1 size-3.5" />
          Skip
        </Button>
      </div>
    </div>
  );
}

type TimerPhase = "idle" | "prep" | "work" | "rest" | "done";

const PRESETS = [
  { name: "Tabata", workSec: 20, restSec: 10, rounds: 8, desc: "Classic 4-min high-intensity sprint" },
  { name: "HIIT 40/20", workSec: 40, restSec: 20, rounds: 6, desc: "6-min conditioning circuit" },
  { name: "EMOM 50/10", workSec: 50, restSec: 10, rounds: 10, desc: "10-min work density block" },
  { name: "Strength Rest", workSec: 45, restSec: 60, rounds: 4, desc: "4 heavy sets with 60s recovery" },
] as const;

const HIIT_CIRCUIT: { archetype: AnimationArchetype; label: string }[] = [
  { archetype: "jumpingJack", label: "Jumping jacks" },
  { archetype: "highKnees", label: "High knees" },
  { archetype: "mountainClimber", label: "Mountain climbers" },
  { archetype: "burpee", label: "Burpee flow" },
];

export function IntervalTimerPanel() {
  const avatarSpec = useForge((s) => s.profile.avatar);
  const avatarStage = useForge((s) => s.avatar.stage);
  const voiceCoachEnabled = useForge((s) => s.settings.voiceCoach !== false);
  const coachPersona = useForge((s) => s.settings.coachPersona);
  const [workSec, setWorkSec] = useState(40);
  const [restSec, setRestSec] = useState(20);
  const [rounds, setRounds] = useState(6);
  const [sound, setSound] = useState(true);

  const [phase, setPhase] = useState<TimerPhase>("idle");
  const [round, setRound] = useState(1);
  const [remaining, setRemaining] = useState(40);
  const [running, setRunning] = useState(false);

  const soundRef = useRef(sound);
  soundRef.current = sound;
  const voiceRef = useRef(voiceCoachEnabled);
  voiceRef.current = voiceCoachEnabled;
  const personaRef = useRef(coachPersona);
  personaRef.current = coachPersona;

  useEffect(() => {
    if (!running || phase === "idle" || phase === "done") return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev > 1) {
          if (prev <= 4 && soundRef.current) {
            playBeep(520, 70);
            if (voiceRef.current) {
              speakCoach(String(prev - 1), { enabled: true, persona: personaRef.current, rate: 1.15 });
            }
          }
          return prev - 1;
        }
        // Transition to next phase
        if (phase === "prep") {
          if (soundRef.current) playBeep(880, 180);
          const move = HIIT_CIRCUIT[(round - 1) % HIIT_CIRCUIT.length].label;
          if (soundRef.current && voiceRef.current) {
            speakCoach(`Work! ${move} for ${workSec} seconds.`, { enabled: true, persona: personaRef.current });
          }
          setPhase("work");
          return workSec;
        }
        if (phase === "work") {
          if (round >= rounds) {
            if (soundRef.current) playBeep(1046, 260);
            if (soundRef.current && voiceRef.current) {
              speakCoach("Interval session complete. Awesome effort!", { enabled: true, persona: personaRef.current });
            }
            setPhase("done");
            setRunning(false);
            return 0;
          }
          if (soundRef.current) playBeep(620, 160);
          if (soundRef.current && voiceRef.current) {
            speakCoach(`Rest for ${restSec} seconds.`, { enabled: true, persona: personaRef.current });
          }
          setPhase("rest");
          return restSec;
        }
        if (phase === "rest") {
          if (soundRef.current) playBeep(880, 180);
          const nextRound = round + 1;
          const nextMove = HIIT_CIRCUIT[(nextRound - 1) % HIIT_CIRCUIT.length].label;
          if (soundRef.current && voiceRef.current) {
            speakCoach(`Round ${nextRound}. Go! ${nextMove}.`, { enabled: true, persona: personaRef.current });
          }
          setRound(nextRound);
          setPhase("work");
          return workSec;
        }
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase, round, rounds, workSec, restSec]);

  useEffect(() => {
    const onVoice = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type: string }>).detail;
      if (!detail) return;
      if (detail.type === "pause_session") setRunning(false);
      else if (detail.type === "resume_session" && phase !== "idle" && phase !== "done") setRunning(true);
      else if (detail.type === "stop_session") {
        setRunning(false);
        setPhase("idle");
      }
    };
    window.addEventListener("forge-voice-command", onVoice);
    return () => window.removeEventListener("forge-voice-command", onVoice);
  }, [phase]);

  const start = () => {
    if (phase === "idle" || phase === "done") {
      setRound(1);
      setPhase("prep");
      setRemaining(5);
      setRunning(true);
      if (sound) {
        playBeep(660, 100);
        if (voiceCoachEnabled) {
          speakCoach(`Get ready. First move: ${HIIT_CIRCUIT[0].label}.`, { enabled: true, persona: coachPersona });
        }
      }
    } else {
      setRunning((r) => !r);
    }
  };

  const reset = () => {
    setRunning(false);
    setPhase("idle");
    setRound(1);
    setRemaining(workSec);
  };

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setRunning(false);
    setPhase("idle");
    setRound(1);
    setWorkSec(p.workSec);
    setRestSec(p.restSec);
    setRounds(p.rounds);
    setRemaining(p.workSec);
  };

  const phaseMax = phase === "prep" ? 5 : phase === "rest" ? restSec : workSec;
  const phaseColor =
    phase === "work" ? "#F7B32B" : phase === "rest" ? "#4fd18b" : phase === "prep" ? "#5b9bd5" : "#8a93a0";
  const phaseLabel =
    phase === "idle"
      ? "Ready"
      : phase === "prep"
        ? "Get ready"
        : phase === "work"
          ? "Work"
          : phase === "rest"
            ? "Rest"
            : "Complete";

  const totalMin = Math.round(((workSec + restSec) * rounds) / 60 * 10) / 10;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Live countdown readout */}
      <div className="engine-card flex flex-col items-center justify-between gap-5 p-6 text-center">
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
            <Timer className="size-4 text-primary" />
            <span>
              Round {Math.min(round, rounds)} / {rounds}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSound((s) => !s)}
            aria-label={sound ? "Mute timer chime" : "Enable timer chime"}
            className="grid size-10 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground"
          >
            {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
        </div>

        <div className="flex w-full flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <RadialRing
            value={phase === "idle" ? workSec : remaining}
            max={Math.max(1, phaseMax)}
            size={168}
            strokeWidth={9}
            color={phaseColor}
            label={fmtClock(phase === "idle" ? workSec : remaining)}
            sublabel={phaseLabel.toUpperCase()}
          />
          <div className="w-full max-w-[200px] space-y-1.5">
            <ExerciseAvatarDemo
              archetype={
                phase === "rest" || phase === "done"
                  ? "rest"
                  : HIIT_CIRCUIT[(round - 1) % HIIT_CIRCUIT.length].archetype
              }
              spec={avatarSpec}
              stage={avatarStage}
              size="md"
              showControls={false}
            />
            <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
              {phase === "rest"
                ? "Active recovery"
                : phase === "done"
                  ? "Session complete"
                  : `Move: ${HIIT_CIRCUIT[(round - 1) % HIIT_CIRCUIT.length].label}`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" onClick={start} className="min-w-[130px]">
            {running ? (
              <>
                <Pause className="mr-1.5 size-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="mr-1.5 size-4" />
                {phase === "idle" || phase === "done" ? "Start timer" : "Resume"}
              </>
            )}
          </Button>
          <Button type="button" variant="outline" onClick={reset}>
            <RotateCcw className="mr-1.5 size-4" />
            Reset
          </Button>
        </div>
      </div>

      {/* Presets & custom interval sliders */}
      <div className="space-y-4">
        <div className="engine-card p-4">
          <div className="engine-kicker mb-3">Quick presets</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {PRESETS.map((p) => {
              const active = workSec === p.workSec && restSec === p.restSec && rounds === p.rounds;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={cn(
                    "min-h-[44px] rounded-md border p-3 text-left transition-colors",
                    active ? "border-primary bg-primary/10" : "border-border hover:border-primary/40",
                  )}
                >
                  <div className="text-sm font-semibold">{p.name}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{p.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="engine-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="engine-kicker">Custom intervals</span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">~{totalMin} min total</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs text-muted-foreground">Work (sec)</span>
              <input
                type="number"
                min={5}
                max={300}
                step={5}
                className="engine-select font-mono tabular-nums"
                value={workSec}
                onChange={(e) => {
                  const v = Math.max(5, Number(e.target.value) || 20);
                  setWorkSec(v);
                  if (phase === "idle") setRemaining(v);
                }}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-muted-foreground">Rest (sec)</span>
              <input
                type="number"
                min={5}
                max={180}
                step={5}
                className="engine-select font-mono tabular-nums"
                value={restSec}
                onChange={(e) => setRestSec(Math.max(5, Number(e.target.value) || 10))}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-muted-foreground">Rounds</span>
              <input
                type="number"
                min={1}
                max={30}
                className="engine-select font-mono tabular-nums"
                value={rounds}
                onChange={(e) => setRounds(Math.max(1, Math.min(30, Number(e.target.value) || 6)))}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
