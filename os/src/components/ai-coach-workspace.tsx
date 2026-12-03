import {
  Bot,
  Brain,
  Check,
  Cpu,
  Eye,
  Lock,
  Mic,
  MicOff,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AvatarFigure, CoachAvatar } from "@/components/avatar";
import { EmptyState, Field, Kpi, Panel, Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { Virtual3DViewport } from "@/components/virtual-3d-viewport";
import { coachChat, getCloudAiProviderStatus } from "@/lib/ai";
import {
  AI_PROVIDER_CATALOG,
  AI_TOOL_REGISTRY,
  DEFAULT_AI_CONSENT,
  getAgentById,
  ON_DEVICE_AI_MODELS,
  orchestrateFitnessRequest,
  parseExtendedCoachVoiceCommand,
  PROMPT_06_07_HANDOVER_CONTRACTS,
  SPECIALIZED_AGENTS,
  type AIConsentConfig,
  type AIMemoryRecord,
} from "@/lib/ai-orchestrator";
import { useForge } from "@/lib/store";
import { PERSONA_LABELS } from "@/lib/types";
import { cn, fmtDate, uid } from "@/lib/utils";

type CoachSubView = "chat" | "memory" | "privacy" | "governance";

const QUICK_COACH_PROMPTS = [
  "My legs are sore, I slept badly, and I only have 30 minutes",
  "Build a 30-min workout with my equipment",
  "I want to train for a half marathon while keeping 2 strength days",
  "I had two eggs, two slices of toast and a cup of coffee",
  "Show my weekly performance report",
  "Explain bodyweight squat mechanics",
  "Show avatar side angle and slow down",
] as const;

interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function AiCoachWorkspace() {
  const state = useForge();
  const appendAiConversationTurns = useForge((s) => s.appendAiConversationTurns);
  const clearAiConversation = useForge((s) => s.clearAiConversation);
  const addAiProposal = useForge((s) => s.addAiProposal);
  const decideAiProposal = useForge((s) => s.decideAiProposal);
  const recordAiAuditAndUsage = useForge((s) => s.recordAiAuditAndUsage);
  const updateAiConsent = useForge((s) => s.updateAiConsent);
  const addAiMemory = useForge((s) => s.addAiMemory);
  const updateAiMemory = useForge((s) => s.updateAiMemory);
  const deleteAiMemory = useForge((s) => s.deleteAiMemory);
  const clearAiMemories = useForge((s) => s.clearAiMemories);

  const [subView, setSubView] = useState<CoachSubView>("chat");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [providerStatus, setProviderStatus] = useState<{
    configuredProvider: string;
    model: string;
    cloudAvailable: boolean;
  }>({
    configuredProvider: "deterministic_local",
    model: "strideforge-rules-v5",
    cloudAvailable: false,
  });

  // Optional synced virtual trainer preview (controlled by Avatar Agent proposals)
  const [showTrainerPreview, setShowTrainerPreview] = useState(false);
  const [avatarSpeed, setAvatarSpeed] = useState(1);
  const [avatarAngleNote, setAvatarAngleNote] = useState("Front");

  // Voice input & TTS playback
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Memory composer
  const [memContent, setMemContent] = useState("");
  const [memCategory, setMemCategory] = useState<AIMemoryRecord["category"]>("goal");
  const [memLayer, setMemLayer] = useState<AIMemoryRecord["layer"]>("long_term");

  const consent: AIConsentConfig = state.aiConsent ?? DEFAULT_AI_CONSENT;
  const conversation = state.aiConversation ?? [];
  const proposals = state.aiProposals ?? [];
  const pendingProposals = useMemo(() => proposals.filter((p) => p.status === "pending"), [proposals]);
  const memories = state.aiMemories ?? [];
  const auditTrail = state.aiAuditTrail ?? [];
  const usageRecords = state.aiUsageRecords ?? [];

  useEffect(() => {
    let active = true;
    getCloudAiProviderStatus()
      .then((res) => {
        if (active && res) setProviderStatus(res);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, []);

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const speakText = (text: string) => {
    if (!ttsEnabled || !consent.voiceProcessing) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 320));
    utter.rate = 1.02;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    if (!consent.voiceProcessing) {
      toast.error("Voice processing is disabled in AI Privacy Controls.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) {
      toast.info("Browser speech recognition is unavailable here — type your message or food log directly.");
      return;
    }
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? "";
      if (!transcript) return;
      const intent = parseExtendedCoachVoiceCommand(transcript);
      if (intent.type === "ambiguous_destructive") {
        toast.error(intent.warning);
        return;
      }
      setInput(transcript);
      toast.success(`Heard: "${transcript}" — review or tap Send.`);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const sendPrompt = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || busy) return;
    if (!overrideText) setInput("");
    setBusy(true);

    const nowIso = new Date().toISOString();
    const todayKey = state.todayStamp || nowIso.slice(0, 10);

    try {
      // 1. Always run deterministic Master Fitness AI Orchestrator locally first
      //    (guarantees offline reliability, safety guards, permissions, RAG citations & structured proposals)
      const orch = orchestrateFitnessRequest({
        message: text,
        state,
        todayKey,
      });

      let finalReply = orch.replyText;
      let providerLabel = "On-Device Deterministic AI OS";
      let usage = orch.usageRecord;
      let audit = orch.auditEntry;

      // 2. Optionally enrich general/multi-domain prose with server-side Gemini when consented & safe
      if (
        orch.safety.safe &&
        consent.externalCloudProcessing &&
        providerStatus.cloudAvailable &&
        !orch.proposal &&
        (orch.route.category === "general_coaching" || orch.route.category === "exercise_explanation")
      ) {
        try {
          const cloudRes = await coachChat({
            data: {
              message: text,
              context: `${orch.cloudContextSummary}\nDeterministic Summary: ${orch.replyText}`,
              persona: state.settings.coachPersona,
              agents: orch.route.selectedAgents.map((a) => getAgentById(a).name),
            },
          });
          if (cloudRes.ok) {
            finalReply = cloudRes.text;
            providerLabel =
              cloudRes.provider === "google_gemini_server"
                ? `Google Gemini (${cloudRes.model})`
                : `xAI (${cloudRes.model})`;
            usage = {
              ...usage,
              providerId: cloudRes.provider,
              modelId: cloudRes.model,
              outputTokensEst: Math.ceil(finalReply.length / 4),
              estimatedCostUsd: Math.round(((usage.inputTokensEst + Math.ceil(finalReply.length / 4)) / 1000) * 0.0005 * 100000) / 100000,
            };
            audit = {
              ...audit,
              providerUsed: cloudRes.provider,
              modelId: cloudRes.model,
            };
          }
        } catch {
          // Graceful deterministic fallback already prepared
        }
      }

      if (orch.proposal) {
        addAiProposal(orch.proposal);
        if (orch.proposal.kind === "avatar_control") {
          setShowTrainerPreview(true);
        }
      }

      recordAiAuditAndUsage(audit, usage);

      appendAiConversationTurns([
        { id: uid("turn"), role: "user", text, at: nowIso },
        {
          id: uid("turn"),
          role: "assistant",
          text: finalReply,
          at: new Date().toISOString(),
          agentsUsed: orch.route.selectedAgents,
          providerLabel,
          citations: orch.citations,
          proposalId: orch.proposal?.id,
          safetyFlag: orch.safety.severity !== "none" ? orch.safety.severity : undefined,
        },
      ]);

      speakText(finalReply);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = (proposalId: string, decision: "approved" | "rejected") => {
    const target = proposals.find((p) => p.id === proposalId);
    const res = decideAiProposal(proposalId, decision);
    if (!res.ok) {
      toast.error(res.message);
      return;
    }
    if (decision === "approved" && target?.kind === "avatar_control" && target.avatarCommandPayload) {
      setShowTrainerPreview(true);
      if (target.avatarCommandPayload.speed) setAvatarSpeed(target.avatarCommandPayload.speed);
      if (target.avatarCommandPayload.cameraPreset) {
        setAvatarAngleNote(target.avatarCommandPayload.cameraPreset.replace("_", " "));
      }
    }
    toast.success(res.message);
  };

  const handleSaveMemory = () => {
    const clean = memContent.trim();
    if (!clean) {
      toast.error("Enter a coaching preference or goal to remember.");
      return;
    }
    addAiMemory({
      layer: memLayer,
      category: memCategory,
      content: clean,
      provenance: "user_stated",
      confidence: 1,
      userConfirmed: true,
    });
    setMemContent("");
    toast.success("Saved to editable AI coaching memory.");
  };

  const totalEstTokens = usageRecords.reduce((s, u) => s + u.inputTokensEst + u.outputTokensEst, 0);
  const totalEstCost = usageRecords.reduce((s, u) => s + u.estimatedCostUsd, 0);

  return (
    <div className="space-y-4">
      {/* Unified Coach Header Bar + Sub-view Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Cpu className="size-3.5 text-primary" />
            {providerStatus.cloudAvailable && consent.externalCloudProcessing
              ? `Hybrid AI OS · Server ${providerStatus.model} + Offline Sports Engine`
              : "Offline-First Deterministic AI OS (Zero cloud dependency)"}
          </span>
          <StatusBadge
            status={consent.aiPersonalization ? "Personalized" : "Private Mode"}
            tone={consent.aiPersonalization ? "ok" : "warn"}
          />
          {pendingProposals.length > 0 ? (
            <StatusBadge status={`${pendingProposals.length} Pending Approval`} tone="gold" />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="AI Coach views">
          {(
            [
              { id: "chat", label: "Coach Chat", icon: Bot },
              { id: "memory", label: `Memory (${memories.length})`, icon: Brain },
              { id: "privacy", label: "AI Privacy", icon: Lock },
              { id: "governance", label: "Agents & Audit", icon: ShieldCheck },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubView(item.id)}
                className={cn(
                  "inline-flex min-h-[34px] items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-primary/60 bg-primary/15 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-VIEW 1: UNIFIED AI COACH CHAT + STRUCTURED PROPOSALS */}
      {subView === "chat" ? (
        <div className="grid gap-4 lg:grid-cols-[1.35fr_0.85fr]">
          <div className="space-y-3">
            {/* Optional Synced Virtual Trainer Preview */}
            {showTrainerPreview ? (
              <Panel
                title={`Synced Virtual Trainer · ${avatarAngleNote} view · ${avatarSpeed}× speed`}
                action={
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setAvatarSpeed((s) => (s === 0.5 ? 1 : 0.5))}
                    >
                      {avatarSpeed === 0.5 ? "1.0× Normal" : "0.5× Slow"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowTrainerPreview(false)}
                    >
                      Hide
                    </Button>
                  </div>
                }
              >
                <Virtual3DViewport
                  avatarId={state.virtualFitness?.selectedTrainerAvatarId ?? "vav-01-strength"}
                  exerciseId="squat"
                  environmentId={state.virtualFitness?.selectedEnvironmentId ?? "env-minimalist-studio"}
                  speedMultiplier={avatarSpeed}
                  reducedMotion={state.settings.reducedMotion}
                  compact
                />
                <p className="mt-2 text-[0.6875rem] text-muted-foreground">
                  AI virtual character demonstration only — never counts avatar loops as your completed reps.
                </p>
              </Panel>
            ) : null}

            <Panel
              title={`StrideForge AI Coach · ${PERSONA_LABELS[state.settings.coachPersona]} style`}
              action={
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowTrainerPreview((v) => !v)}
                  >
                    <Eye className="mr-1 size-3.5" />
                    {showTrainerPreview ? "Hide Avatar" : "Show Avatar"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={ttsEnabled ? "default" : "outline"}
                    aria-label={ttsEnabled ? "Mute spoken replies" : "Enable spoken replies"}
                    onClick={() => {
                      if (speaking) stopSpeaking();
                      setTtsEnabled((v) => !v);
                    }}
                  >
                    {ttsEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
                  </Button>
                  {speaking ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="border-destructive/60 text-destructive"
                      onClick={stopSpeaking}
                    >
                      Stop
                    </Button>
                  ) : null}
                  {conversation.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        clearAiConversation();
                        toast.success("Conversation cleared.");
                      }}
                    >
                      Clear
                    </Button>
                  ) : null}
                  <CoachAvatar size={26} />
                </div>
              }
            >
              <div className="mb-3 max-h-[46vh] space-y-3 overflow-y-auto pr-1">
                {conversation.length === 0 ? (
                  <div className="flex items-start gap-2.5">
                    <CoachAvatar size={32} className="mt-0.5" />
                    <div className="rounded-md border border-border bg-background/70 p-3 text-sm">
                      <div className="engine-kicker mb-1">Unified Fitness AI OS</div>
                      <p className="text-muted-foreground">
                        Ask one coach across training, running, cycling, recovery, verified nutrition, and performance
                        reports. I coordinate 12 specialized agents under strict permissions and always ask your
                        approval before changing workouts or logging food.
                      </p>
                    </div>
                  </div>
                ) : (
                  conversation.map((turn) => (
                    <div
                      key={turn.id}
                      className={cn(
                        "flex items-start gap-2.5",
                        turn.role === "user" ? "flex-row-reverse" : "flex-row",
                      )}
                    >
                      {turn.role === "user" ? (
                        <AvatarFigure
                          spec={state.profile.avatar}
                          stage={state.avatar.stage}
                          size={30}
                          className="mt-0.5 shrink-0"
                        />
                      ) : (
                        <CoachAvatar size={30} className="mt-0.5 shrink-0" />
                      )}
                      <div
                        className={cn(
                          "max-w-[85%] rounded-md p-3 text-sm",
                          turn.role === "user"
                            ? "bg-secondary text-foreground"
                            : turn.safetyFlag && turn.safetyFlag !== "caution"
                              ? "border border-destructive/60 bg-destructive/10"
                              : "border border-border bg-background/70",
                        )}
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span className="engine-kicker">
                            {turn.role === "user" ? state.profile.name.split(" ")[0] : "AI Coach"}
                          </span>
                          {turn.providerLabel ? (
                            <span className="font-mono text-[0.625rem] text-muted-foreground">
                              {turn.providerLabel}
                            </span>
                          ) : null}
                          {turn.safetyFlag ? (
                            <StatusBadge
                              status={turn.safetyFlag.replace(/_/g, " ")}
                              tone={turn.safetyFlag === "caution" ? "warn" : "danger"}
                            />
                          ) : null}
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{turn.text}</p>
                        {turn.agentsUsed && turn.agentsUsed.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1 border-t border-border/60 pt-1.5">
                            {turn.agentsUsed.map((ag) => (
                              <span
                                key={ag}
                                className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-[0.625rem] text-muted-foreground"
                              >
                                {getAgentById(ag).name}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        {turn.citations && turn.citations.length > 0 ? (
                          <div className="mt-1.5 space-y-0.5 text-[0.6875rem] text-muted-foreground">
                            {turn.citations.map((c, idx) => (
                              <div key={idx}>
                                Source: <span className="text-foreground/85">{c.title}</span> — {c.source}
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
                <div ref={bottomRef} />
              </div>

              {/* Quick Realistic Scenario Prompts */}
              <div className="mb-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                {QUICK_COACH_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendPrompt(q)}
                    className="min-h-[32px] rounded-sm border border-border bg-background px-2.5 py-1 text-left text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Input Bar with Voice Capture */}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn("h-10 shrink-0 px-3", listening && "border-destructive/60 text-destructive")}
                  aria-label={listening ? "Stop voice input" : "Start voice input"}
                  onClick={toggleVoiceInput}
                >
                  {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                </Button>
                <input
                  aria-label="Ask your AI Fitness Coach"
                  className="engine-select !h-10 flex-1 !w-auto"
                  placeholder="Ask about workouts, soreness, meals, races, or form…"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void sendPrompt();
                    }
                  }}
                />
                <Button type="button" className="h-10 shrink-0" onClick={() => void sendPrompt()} disabled={busy}>
                  <Send className="mr-1.5 size-3.5" />
                  {busy ? "Thinking…" : "Send"}
                </Button>
              </div>
            </Panel>
          </div>

          {/* RIGHT COLUMN: STRUCTURED PROPOSALS QUEUE (Human-in-the-Loop) */}
          <div className="space-y-3">
            <Panel
              title={`Action Proposals (${pendingProposals.length} pending)`}
              subtitle="AI suggests, you decide. Workouts, meal logs, and trainer adjustments never apply silently."
            >
              {proposals.length === 0 ? (
                <EmptyState
                  title="No proposals yet"
                  detail="Ask the coach to build a workout, adapt around soreness, or parse a meal — every structured draft lands here for your approval."
                />
              ) : (
                <div className="space-y-3">
                  {proposals.slice(0, 6).map((prop) => (
                    <div
                      key={prop.id}
                      className={cn(
                        "rounded-md border p-3 text-xs",
                        prop.status === "pending"
                          ? "border-primary/50 bg-primary/5"
                          : "border-border bg-background/60 opacity-85",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-[0.625rem] uppercase tracking-wider text-primary">
                            {prop.kind.replace(/_/g, " ")}
                          </div>
                          <div className="mt-0.5 text-sm font-semibold text-foreground">{prop.title}</div>
                        </div>
                        <StatusBadge
                          status={prop.status}
                          tone={prop.status === "approved" ? "ok" : prop.status === "rejected" ? "muted" : "gold"}
                        />
                      </div>

                      <p className="mt-1.5 text-muted-foreground">{prop.reason}</p>

                      <ul className="mt-2 space-y-1 border-t border-border/60 pt-2">
                        {prop.changesSummary.slice(0, 5).map((line, i) => (
                          <li key={i} className="text-foreground/90">
                            • {line}
                          </li>
                        ))}
                      </ul>

                      <div className="mt-2 text-[0.6875rem] text-muted-foreground">
                        <span className="font-medium text-foreground/80">Data used:</span> {prop.dataSources.join(", ")}
                      </div>
                      {prop.limitations.length > 0 ? (
                        <div className="mt-1 text-[0.6875rem] text-muted-foreground">
                          <span className="font-medium text-foreground/80">Limitations:</span> {prop.limitations[0]}
                        </div>
                      ) : null}

                      {prop.status === "pending" ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleDecision(prop.id, "approved")}
                          >
                            <Check className="mr-1 size-3.5" />
                            Confirm & Apply
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleDecision(prop.id, "rejected")}
                          >
                            <X className="mr-1 size-3.5" />
                            Reject
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        </div>
      ) : null}

      {/* SUB-VIEW 2: EDITABLE LAYERED AI COACHING MEMORY */}
      {subView === "memory" ? (
        <div className="space-y-4">
          <Panel
            title="Add Persistent Coaching Memory"
            subtitle="Inspectable, editable preferences the AI Coach respects across sessions when memory consent is enabled."
          >
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Field label="Preference, goal, or limitation">
                  <input
                    className="engine-select"
                    placeholder="e.g. Prefer 30-min morning workouts; avoid overhead barbell press"
                    value={memContent}
                    onChange={(e) => setMemContent(e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Category">
                <Select value={memCategory} onChange={(e) => setMemCategory(e.target.value as AIMemoryRecord["category"])}>
                  <option value="goal">Goal</option>
                  <option value="equipment">Equipment</option>
                  <option value="schedule">Schedule</option>
                  <option value="coaching_style">Coaching Style</option>
                  <option value="exercise_preference">Exercise Preference</option>
                  <option value="limitation">Limitation / Comfort</option>
                </Select>
              </Field>
              <Field label="Memory Layer">
                <Select value={memLayer} onChange={(e) => setMemLayer(e.target.value as AIMemoryRecord["layer"])}>
                  <option value="long_term">Long-Term</option>
                  <option value="short_term">Short-Term (Session)</option>
                </Select>
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <Button type="button" size="sm" onClick={handleSaveMemory}>
                <Plus className="mr-1.5 size-3.5" />
                Save Memory
              </Button>
              {memories.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    clearAiMemories();
                    toast.success("All AI coaching memories cleared.");
                  }}
                >
                  Clear All Memories
                </Button>
              ) : null}
            </div>
          </Panel>

          <Panel title={`Stored Coaching Memories (${memories.length})`}>
            {memories.length === 0 ? (
              <EmptyState title="No saved coaching memories" detail="Add preferences above so the AI Coach adapts workouts and cues." />
            ) : (
              <div className="space-y-2">
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/60 p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={m.category.replace(/_/g, " ")} tone="gold" />
                        <StatusBadge status={m.layer.replace(/_/g, " ")} tone="muted" />
                        <StatusBadge status={m.provenance.replace(/_/g, " ")} tone="ok" />
                        <span className="font-mono text-[0.625rem] text-muted-foreground">
                          {m.userConfirmed ? "Confirmed" : "Unconfirmed"} · {fmtDate(m.updatedAt)}
                        </span>
                      </div>
                      <div className="text-sm text-foreground">{m.content}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => updateAiMemory(m.id, { userConfirmed: !m.userConfirmed })}
                      >
                        {m.userConfirmed ? "Unconfirm" : "Confirm"}
                      </Button>
                      <button
                        type="button"
                        aria-label={`Delete memory ${m.content}`}
                        onClick={() => {
                          deleteAiMemory(m.id);
                          toast.success("Memory removed.");
                        }}
                        className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      ) : null}

      {/* SUB-VIEW 3: GRANULAR AI PRIVACY & CONSENT CONTROLS */}
      {subView === "privacy" ? (
        <Panel
          title="Granular AI Privacy & Consent Controls"
          subtitle="Every AI tool boundary enforces these toggles immediately. Turning off a category blocks agent tool access to that data."
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-ok/40 bg-ok/10 px-3 py-2 text-xs">
            <span className="font-medium text-foreground">
              External AI Model Training Opt-In: <span className="font-mono uppercase text-ok">Permanently Disabled (false)</span>
            </span>
            <span className="text-muted-foreground">Private fitness data is never used to train external foundation models.</span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {(
              [
                ["aiPersonalization", "AI Personalization", "Allow the AI Coach to read your fitness profile and goals."],
                ["conversationalMemory", "Conversational Memory", "Allow reading confirmed long-term preferences across sessions."],
                ["healthDataAnalysis", "Biometric & Recovery Analysis", "Allow Recovery Agent to inspect sleep, HRV, RHR, and wellness check-ins."],
                ["nutritionAnalysis", "Nutrition & Food Log Analysis", "Allow Nutrition Agent to parse meals and inspect daily macros."],
                ["imageAnalysis", "Meal & Grocery Photo Recognition", "Allow analyzing food photos to propose editable ingredients."],
                ["videoAnalysis", "CV Pose & Video Analysis", "Allow Vision Agent to summarize recorded movement reports."],
                ["externalCloudProcessing", "Optional Cloud AI Enrichment", "Use server-side Gemini/xAI when configured (offline rules always work when off)."],
                ["voiceProcessing", "Voice Coaching & Speech Input", "Enable browser speech input and optional spoken coach replies."],
                ["trainerDataSharing", "Trainer AI Dashboard Sharing", "Allow authorized trainers to inspect AI summaries (Prompt 06 contract)."],
                ["externalMediaSharing", "External Media Recap Sharing", "Require explicit opt-in before exporting or sharing recap clips."],
              ] as const
            ).map(([key, title, desc]) => (
              <label
                key={key}
                className="flex cursor-pointer items-start justify-between gap-3 rounded-md border border-border bg-background/60 p-3 text-xs"
              >
                <div>
                  <div className="font-medium text-foreground">{title}</div>
                  <div className="mt-0.5 text-muted-foreground">{desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(consent[key])}
                  onChange={(e) => {
                    updateAiConsent({ [key]: e.target.checked });
                    toast.success(`${title} ${e.target.checked ? "enabled" : "disabled"}.`);
                  }}
                  className="mt-1 size-4 shrink-0 accent-primary"
                />
              </label>
            ))}
          </div>
        </Panel>
      ) : null}

      {/* SUB-VIEW 4: 12 SPECIALIZED AGENTS, ON-DEVICE MODELS, USAGE & AUDIT TRAIL */}
      {subView === "governance" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Specialized Agents" value={SPECIALIZED_AGENTS.length} hint="Unified under 1 AI Coach" />
            <Kpi label="Approved Tools" value={AI_TOOL_REGISTRY.length} hint="Permission-scoped registry" />
            <Kpi label="Audit Events" value={auditTrail.length} hint="Every agent & tool logged" />
            <Kpi
              label="Est. AI Usage"
              value={`${totalEstTokens.toLocaleString("en-US")} tok`}
              hint={`Est. $${totalEstCost.toFixed(4)}`}
            />
          </div>

          <Panel
            title="12 Specialized Fitness Agents & Permission Boundaries"
            subtitle="Each agent can only access explicitly authorized data categories and approved tools."
          >
            <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {SPECIALIZED_AGENTS.map((ag) => (
                <div key={ag.id} className="rounded-md border border-border bg-background/60 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{ag.name}</span>
                    <StatusBadge
                      status={ag.availability === "active" ? "Active" : "P06/07 Contract"}
                      tone={ag.availability === "active" ? "ok" : "muted"}
                    />
                  </div>
                  <p className="mt-1 text-muted-foreground">{ag.responsibility}</p>
                  <div className="mt-2 border-t border-border/60 pt-1.5 font-mono text-[0.625rem] text-muted-foreground">
                    Tools ({ag.approvedToolIds.length}) · Boundary: {ag.safetyBoundary}
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="AI Providers & On-Device Runtime Honesty">
              <div className="space-y-2 text-xs">
                {AI_PROVIDER_CATALOG.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background/60 px-3 py-2">
                    <div>
                      <div className="font-medium text-foreground">{p.name}</div>
                      <div className="font-mono text-[0.625rem] text-muted-foreground">
                        Model: {p.modelId} · Key: {p.keyLocation}
                      </div>
                    </div>
                    <StatusBadge status={p.runsOffline ? "Offline Ready" : "Server Proxy"} tone={p.runsOffline ? "ok" : "gold"} />
                  </div>
                ))}
                <div className="mt-3 pt-2 border-t border-border">
                  <div className="engine-kicker mb-1.5">On-Device AI Runtimes</div>
                  {ON_DEVICE_AI_MODELS.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 py-1">
                      <span className="text-foreground/90">{m.name}</span>
                      <StatusBadge
                        status={m.status.replace(/_/g, " ")}
                        tone={m.status === "bundled_active" ? "ok" : m.status === "browser_conditional" ? "warn" : "muted"}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </Panel>

            <Panel title={`Recent AI Audit Trail (${auditTrail.length})`}>
              {auditTrail.length === 0 ? (
                <EmptyState title="No AI requests recorded yet" detail="Send a prompt in Coach Chat to inspect live routing, tool checks, and safety statuses." />
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
                  {auditTrail.slice(0, 12).map((entry) => (
                    <div key={entry.id} className="rounded-sm border border-border bg-background/60 p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-mono text-[0.6875rem] font-medium text-foreground">
                          {entry.agentsInvoked.join(" + ")}
                        </span>
                        <StatusBadge
                          status={entry.safetyStatus === "none" ? "safe" : entry.safetyStatus.replace(/_/g, " ")}
                          tone={entry.safetyStatus === "none" ? "ok" : entry.safetyStatus === "caution" ? "warn" : "danger"}
                        />
                      </div>
                      <div className="mt-1 font-mono text-[0.625rem] text-muted-foreground">
                        {entry.modelId} · {entry.latencyMs}ms · Tools: {entry.toolsInvoked.map((t) => `${t.toolId}(${t.status})`).join(", ")}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3 rounded-sm border border-border bg-background/40 p-2.5 text-[0.6875rem] text-muted-foreground">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <Sparkles className="size-3.5 text-primary" />
                  Prompt 06/07 Trainer Contracts Ready
                </div>
                <div className="mt-1">
                  Simulated practice client: {PROMPT_06_07_HANDOVER_CONTRACTS.simulatedClientSample.personaName} (explicitly fictional, non-accredited). Trainer business drafts: {PROMPT_06_07_HANDOVER_CONTRACTS.trainerBusinessContract.supportedDraftKinds.join(", ")}.
                </div>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}
    </div>
  );
}
