import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ClipboardList,
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/engine";
import { Button } from "@/components/ui/button";
import {
  ACADEMY_TEST_ACCOUNTS,
  createInitialAcademyState,
  projectRelationshipForActor,
  transitionLiveSessionState,
  type CoachClientRelationship,
  type DataSourceKind,
  type LiveCoachingSession,
  type OfflineSyncOperation,
} from "@/lib/academy-engine";
import {
  authorizeLiveJoinServer,
  exchangeLiveSignalServer,
  reconcileSyncQueueServer,
  verifyClientAccessServer,
  verifyRecordingConsentServer,
} from "@/lib/academy-server";
import { useForge } from "@/lib/store";
import { uid } from "@/lib/utils";

type PortalSubTab = "clients" | "live" | "rbac_sync";

const SOURCE_BADGE: Record<DataSourceKind, string> = {
  client_entered: "Client entered",
  trainer_entered: "Trainer entered",
  device_measured: "Device measured",
  calculated_estimate: "Calculated estimate",
  ai_generated_draft: "AI draft (review required)",
};

export function TrainerLiveWorkspace() {
  const workoutPlans = useForge((s) => s.workoutPlans);
  const rawAcademy = useForge((s) => s.academy);
  const updateAcademy = useForge((s) => s.updateAcademy);
  const appendAcademyAudit = useForge((s) => s.appendAcademyAudit);
  const academy = rawAcademy ?? createInitialAcademyState();

  const activeActor =
    ACADEMY_TEST_ACCOUNTS.find((a) => a.userId === academy.activeActorId) ?? ACADEMY_TEST_ACCOUNTS[3];

  const [subTab, setSubTab] = useState<PortalSubTab>("clients");
  const [selectedRelId, setSelectedRelId] = useState<string>(academy.relationships[0]?.id ?? "rel-sample-sam");

  // Invite new client form
  const [inviteName, setInviteName] = useState("");
  const [inviteGoal, setInviteGoal] = useState("");

  // Client workspace inputs
  const [assignPlanId, setAssignPlanId] = useState<string>(workoutPlans[0]?.id ?? "wp-active");
  const [privateNoteInput, setPrivateNoteInput] = useState("");
  const [clientFeedbackInput, setClientFeedbackInput] = useState("");
  const [measLabel, setMeasLabel] = useState("");
  const [measValue, setMeasValue] = useState("");
  const [measSource, setMeasSource] = useState<DataSourceKind>("trainer_entered");

  // Server RBAC probe result
  const [rbacProbe, setRbacProbe] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  // Live Coaching state & real WebRTC media refs
  const [selectedLiveId, setSelectedLiveId] = useState<string>(academy.liveSessions[0]?.id ?? "live-sess-sam-1");
  const [newLiveTitle, setNewLiveTitle] = useState("");
  const [newLiveTz, setNewLiveTz] = useState("America/Los_Angeles");
  const [newLiveDuration, setNewLiveDuration] = useState(30);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [roomToken, setRoomToken] = useState<string | null>(null);
  const [turnConfigured, setTurnConfigured] = useState(false);
  const [connectedPeers, setConnectedPeers] = useState<string[]>([]);
  const [localMediaStatus, setLocalMediaStatus] = useState<
    "idle" | "checking" | "ready" | "denied_or_unavailable"
  >("idle");
  const [localMediaNote, setLocalMediaNote] = useState<string>("Camera and microphone are released (off).");
  const [micMuted, setMicMuted] = useState(false);
  const [camMuted, setCamMuted] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnRef = useRef<RTCPeerConnection | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const lastSignalMsRef = useRef<number>(0);

  const releaseAllHardwareAndRtc = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (peerConnRef.current) {
      try {
        peerConnRef.current.close();
      } catch {
        // ignore close errors
      }
      peerConnRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setLocalMediaStatus("idle");
    setLocalMediaNote("Camera and microphone hardware cleanly released.");
  };

  useEffect(() => {
    return () => {
      releaseAllHardwareAndRtc();
    };
  }, []);

  const rawSelectedRel = academy.relationships.find((r) => r.id === selectedRelId) ?? academy.relationships[0];
  const projectedRel = useMemo(() => {
    if (!rawSelectedRel) return null;
    return projectRelationshipForActor(activeActor, rawSelectedRel);
  }, [activeActor, rawSelectedRel]);

  const activeLiveSession =
    academy.liveSessions.find((s) => s.id === selectedLiveId) ?? academy.liveSessions[0];

  const updateRelationship = (relId: string, fn: (r: CoachClientRelationship) => CoachClientRelationship) => {
    updateAcademy((prev) => ({
      ...prev,
      relationships: prev.relationships.map((r) => (r.id === relId ? fn(r) : r)),
    }));
  };

  const updateLiveSession = (sessId: string, fn: (s: LiveCoachingSession) => LiveCoachingSession) => {
    updateAcademy((prev) => ({
      ...prev,
      liveSessions: prev.liveSessions.map((s) => (s.id === sessId ? fn(s) : s)),
    }));
  };

  const handleInviteClient = () => {
    if (!inviteName.trim()) {
      toast.error("Enter a client display name to send an invitation.");
      return;
    }
    const newRel: CoachClientRelationship = {
      id: uid("rel"),
      trainerId: activeActor.role === "trainer" ? activeActor.userId : "acct-trainer-alex",
      clientId: uid("acct-client"),
      clientName: `${inviteName.trim()} (Invited Client)`,
      isSampleRecord: false,
      status: "invited",
      invitedAt: new Date().toISOString(),
      consents: { workouts: true, routes: false, nutrition: false, clips: false },
      intakeSummary: {
        completed: false,
        primaryGoal: inviteGoal.trim() || "Pending client intake completion",
        availability: "Pending intake",
        equipment: "Pending intake",
        readinessFlags: "Pending PAR-Q / readiness confirmation",
        source: "trainer_entered",
      },
      goals: inviteGoal.trim() ? [inviteGoal.trim()] : [],
      programAssignments: [],
      measurements: [],
      checkIns: [],
      notes: [],
      followUpTasks: [],
    };
    updateAcademy((prev) => ({ ...prev, relationships: [newRel, ...prev.relationships] }));
    appendAcademyAudit({
      actorId: activeActor.userId,
      actorRole: activeActor.role,
      action: "CLIENT_INVITED",
      targetId: newRel.id,
      detail: `Invited client ${newRel.clientName}.`,
    });
    setSelectedRelId(newRel.id);
    setInviteName("");
    setInviteGoal("");
    toast.success("Client invitation created (awaiting explicit client acceptance).");
  };

  const handleAssignDraftProgram = () => {
    if (!rawSelectedRel) return;
    const plan = workoutPlans.find((p) => p.id === assignPlanId) ?? workoutPlans[0];
    if (!plan) return;
    updateRelationship(rawSelectedRel.id, (r) => ({
      ...r,
      programAssignments: [
        {
          id: uid("pa"),
          planId: plan.id,
          planTitle: plan.title,
          status: "draft",
          source: "trainer_entered",
          createdAt: new Date().toISOString(),
        },
        ...r.programAssignments,
      ],
    }));
    toast.success("Program assigned as trainer draft (hidden from client until published).");
  };

  const handlePublishProgram = (assignmentId: string) => {
    if (!rawSelectedRel) return;
    updateRelationship(rawSelectedRel.id, (r) => ({
      ...r,
      programAssignments: r.programAssignments.map((p) =>
        p.id === assignmentId
          ? { ...p, status: "published", publishedAt: new Date().toISOString() }
          : p,
      ),
    }));
    appendAcademyAudit({
      actorId: activeActor.userId,
      actorRole: activeActor.role,
      action: "PROGRAM_RELEASED",
      targetId: rawSelectedRel.id,
      detail: `Published program assignment ${assignmentId} to ${rawSelectedRel.clientName}.`,
    });
    toast.success("Program published to client view.");
  };

  const handleAddNote = (visibility: "private_trainer" | "client_visible_feedback") => {
    if (!rawSelectedRel) return;
    const text = (visibility === "private_trainer" ? privateNoteInput : clientFeedbackInput).trim();
    if (!text) return;
    updateRelationship(rawSelectedRel.id, (r) => ({
      ...r,
      notes: [
        {
          id: uid("note"),
          visibility,
          source: "trainer_entered",
          authorId: activeActor.userId,
          body: text,
          released: visibility === "client_visible_feedback",
          at: new Date().toISOString(),
        },
        ...r.notes,
      ],
    }));
    if (visibility === "client_visible_feedback") {
      setClientFeedbackInput("");
      appendAcademyAudit({
        actorId: activeActor.userId,
        actorRole: activeActor.role,
        action: "FEEDBACK_RELEASED",
        targetId: rawSelectedRel.id,
        detail: "Released client-visible coaching feedback.",
      });
      toast.success("Client-visible feedback released.");
    } else {
      setPrivateNoteInput("");
      toast.success("Private trainer note saved (hidden from client view).");
    }
  };

  const handleAddMeasurement = () => {
    if (!rawSelectedRel || !measLabel.trim() || !measValue.trim()) return;
    updateRelationship(rawSelectedRel.id, (r) => ({
      ...r,
      measurements: [
        {
          id: uid("meas"),
          label: measLabel.trim(),
          value: measValue.trim(),
          source: measSource,
          recordedAt: new Date().toISOString(),
        },
        ...r.measurements,
      ],
    }));
    setMeasLabel("");
    setMeasValue("");
    toast.success("Source-tagged measurement logged.");
  };

  const runServerRbacProbe = async (
    targetRel: CoachClientRelationship,
    intent: "read" | "write_trainer" | "read_private_notes",
  ) => {
    const res = await verifyClientAccessServer({
      data: {
        actorId: activeActor.userId,
        relationship: targetRel,
        intent,
      },
    });
    if (res.ok) {
      setRbacProbe(`ALLOWED (${intent}) — ${activeActor.displayName} → ${targetRel.clientName}`);
      toast.success("Server RBAC: Access allowed.");
    } else {
      setRbacProbe(`DENIED [${res.code}] — ${res.reason}`);
      appendAcademyAudit({
        actorId: activeActor.userId,
        actorRole: activeActor.role,
        action: "ACCESS_DENIED",
        targetId: targetRel.id,
        detail: `Server RBAC denied ${intent}: ${res.code}`,
      });
      toast.error(`Server RBAC Denied: ${res.code}`);
    }
  };

  const queueOfflineEdit = () => {
    if (!rawSelectedRel) return;
    const op: OfflineSyncOperation = {
      opId: uid("op"),
      recordType: "client_plan_draft",
      recordId: rawSelectedRel.id,
      baseRevision: 1,
      actorId: activeActor.userId,
      actorRole: activeActor.role,
      createdAt: new Date().toISOString(),
      status: "awaiting_sync",
      payloadSummary: `Offline draft note for ${rawSelectedRel.clientName}`,
    };
    updateAcademy((prev) => ({ ...prev, syncQueue: [op, ...prev.syncQueue] }));
    toast.message("Queued offline change (status: Awaiting synchronization).");
  };

  const reconcileQueue = async () => {
    setSyncBusy(true);
    try {
      const res = await reconcileSyncQueueServer({
        data: {
          actorId: activeActor.userId,
          operations: academy.syncQueue,
          relationships: academy.relationships,
        },
      });
      updateAcademy((prev) => ({ ...prev, syncQueue: res.operations }));
      appendAcademyAudit({
        actorId: activeActor.userId,
        actorRole: activeActor.role,
        action: "SYNC_APPLIED",
        targetId: "sync-queue",
        detail: `Reconciled ${res.operations.length} offline operations against server RBAC.`,
      });
      toast.success("Offline sync queue reconciled with server policy.");
    } finally {
      setSyncBusy(false);
    }
  };

  // ======================== LIVE COACHING HANDLERS ========================

  const handleScheduleLiveSession = () => {
    const title = newLiveTitle.trim() || "Live Movement Check-In & Progression Review";
    const startIso = new Date(Date.now() + 3600_000).toISOString();
    const newSess: LiveCoachingSession = {
      id: uid("live"),
      relationshipId: "rel-sample-sam",
      title,
      scheduledStartIso: startIso,
      timeZone: newLiveTz,
      durationMin: newLiveDuration,
      sessionState: "scheduled",
      recordingState: "off",
      participants: [
        {
          userId: "acct-trainer-alex",
          displayName: "Coach Alex (Authorized Trainer)",
          role: "host_trainer",
          connectionState: "not_joined",
          audioMuted: false,
          videoMuted: false,
          recordingConsentGranted: false,
        },
        {
          userId: "acct-client-sam",
          displayName: "Sam Patel (Authorized Test Client)",
          role: "client",
          connectionState: "not_joined",
          audioMuted: false,
          videoMuted: false,
          recordingConsentGranted: false,
        },
      ],
      createdAt: new Date().toISOString(),
    };
    updateAcademy((prev) => ({ ...prev, liveSessions: [newSess, ...prev.liveSessions] }));
    appendAcademyAudit({
      actorId: activeActor.userId,
      actorRole: activeActor.role,
      action: "LIVE_SESSION_CREATED",
      targetId: newSess.id,
      detail: `Scheduled "${title}" (${newLiveTz}).`,
    });
    setSelectedLiveId(newSess.id);
    setNewLiveTitle("");
    toast.success("Live coaching session scheduled.");
  };

  const runPreJoinMediaCheck = async () => {
    setLocalMediaStatus("checking");
    setLocalMediaNote("Requesting local camera and microphone permission…");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setLocalMediaStatus("denied_or_unavailable");
      setLocalMediaNote("Browser mediaDevices API unavailable in this environment (audio/video preview disabled).");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setLocalMediaStatus("ready");
      setLocalMediaNote("Local camera & microphone ready (preview ONLY — not yet joined to live session).");
    } catch (err) {
      setLocalMediaStatus("denied_or_unavailable");
      setLocalMediaNote(
        `Camera/microphone permission denied or no physical camera found (${err instanceof Error ? err.message : "unavailable"}). You can still test server room authorization and session controls.`,
      );
    }
  };

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
  };

  const toggleCam = () => {
    const next = !camMuted;
    setCamMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
  };

  const handleJoinLiveRoom = async () => {
    if (!activeLiveSession) return;
    setLiveError(null);
    const res = await authorizeLiveJoinServer({
      data: {
        actorId: activeActor.userId,
        session: activeLiveSession,
      },
    });
    if (!res.ok) {
      setLiveError(`[${res.code}] ${res.reason}`);
      appendAcademyAudit({
        actorId: activeActor.userId,
        actorRole: activeActor.role,
        action: "ACCESS_DENIED",
        targetId: activeLiveSession.id,
        detail: `Live room join denied: ${res.code} — ${res.reason}`,
      });
      toast.error(res.reason);
      return;
    }

    setRoomToken(res.roomToken);
    setTurnConfigured(res.turnConfigured);
    setConnectedPeers(res.connectedPeerIds);

    // Move session to live (or waiting if alone) and update participant connection state
    const nextState = activeLiveSession.sessionState === "scheduled" ? "live" : activeLiveSession.sessionState;
    const tr = transitionLiveSessionState(activeLiveSession, nextState);
    if (tr.ok) {
      updateLiveSession(activeLiveSession.id, () => ({
        ...tr.session,
        participants: tr.session.participants.map((p) =>
          p.userId === activeActor.userId
            ? { ...p, connectionState: "connected", lastSeenAt: new Date().toISOString() }
            : p,
        ),
      }));
    }

    appendAcademyAudit({
      actorId: activeActor.userId,
      actorRole: activeActor.role,
      action: "LIVE_SESSION_JOINED",
      targetId: activeLiveSession.id,
      detail: `Authorized room token issued via ${res.signalingMode}.`,
    });

    // Initialize real same-origin WebRTC RTCPeerConnection + server signaling poll
    if (typeof window !== "undefined" && typeof RTCPeerConnection !== "undefined") {
      try {
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        });
        peerConnRef.current = pc;
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((track) => {
            pc.addTrack(track, localStreamRef.current!);
          });
        }
        pc.ontrack = (ev) => {
          if (remoteVideoRef.current && ev.streams[0]) {
            remoteVideoRef.current.srcObject = ev.streams[0];
          }
        };
        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            void exchangeLiveSignalServer({
              data: {
                actorId: activeActor.userId,
                sessionId: activeLiveSession.id,
                roomToken: res.roomToken,
                sinceMs: lastSignalMsRef.current,
                outbound: { kind: "ice", payload: JSON.stringify(ev.candidate.toJSON()) },
              },
            });
          }
        };

        // Start signaling relay poll (2.5s interval, cleaned up on Leave/End/Unmount)
        if (pollTimerRef.current !== null) window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = window.setInterval(() => {
          void exchangeLiveSignalServer({
            data: {
              actorId: activeActor.userId,
              sessionId: activeLiveSession.id,
              roomToken: res.roomToken,
              sinceMs: lastSignalMsRef.current,
            },
          }).then(async (sigRes) => {
            if (!sigRes.ok) return;
            lastSignalMsRef.current = sigRes.serverNowMs;
            setConnectedPeers(sigRes.connectedPeerIds);
            for (const env of sigRes.signals) {
              try {
                const parsed = JSON.parse(env.payload) as Record<string, unknown>;
                if (env.kind === "offer" && peerConnRef.current) {
                  await peerConnRef.current.setRemoteDescription(parsed as unknown as RTCSessionDescriptionInit);
                  const ans = await peerConnRef.current.createAnswer();
                  await peerConnRef.current.setLocalDescription(ans);
                  void exchangeLiveSignalServer({
                    data: {
                      actorId: activeActor.userId,
                      sessionId: activeLiveSession.id,
                      roomToken: res.roomToken,
                      sinceMs: lastSignalMsRef.current,
                      outbound: { toUserId: env.fromUserId, kind: "answer", payload: JSON.stringify(ans) },
                    },
                  });
                } else if (env.kind === "answer" && peerConnRef.current) {
                  await peerConnRef.current.setRemoteDescription(parsed as unknown as RTCSessionDescriptionInit);
                } else if (env.kind === "ice" && peerConnRef.current) {
                  await peerConnRef.current.addIceCandidate(parsed as unknown as RTCIceCandidateInit);
                }
              } catch {
                // ignore malformed or benign early candidate races
              }
            }
          });
        }, 2500);
      } catch {
        // Fallback safely if RTCPeerConnection fails in restricted headless environments
      }
    }

    toast.success("Server-authorized room token granted; signaling active.");
  };

  const handleRequestRecording = async () => {
    if (!activeLiveSession) return;
    setLiveError(null);
    const res = await verifyRecordingConsentServer({
      data: {
        actorId: activeActor.userId,
        session: activeLiveSession,
      },
    });
    if (!res.ok) {
      updateLiveSession(activeLiveSession.id, (s) => ({ ...s, recordingState: "consent_pending" }));
      setLiveError(`Recording blocked: ${res.reason}`);
      toast.error(res.reason);
      return;
    }
    updateLiveSession(activeLiveSession.id, (s) => ({ ...s, recordingState: "recording" }));
    appendAcademyAudit({
      actorId: activeActor.userId,
      actorRole: activeActor.role,
      action: "LIVE_RECORDING_CONSENT",
      targetId: activeLiveSession.id,
      detail: "All participants granted explicit recording consent; recording state active.",
    });
    toast.success("All participants consented — recording indicator active.");
  };

  const handleEndLiveSession = async () => {
    if (!activeLiveSession) return;
    if (roomToken) {
      await exchangeLiveSignalServer({
        data: {
          actorId: activeActor.userId,
          sessionId: activeLiveSession.id,
          roomToken,
          closeSession: true,
        },
      });
    }
    releaseAllHardwareAndRtc();
    setRoomToken(null);
    setConnectedPeers([]);

    const ended = transitionLiveSessionState(activeLiveSession, "ended");
    if (ended.ok) {
      updateLiveSession(activeLiveSession.id, () => ({
        ...ended.session,
        participants: ended.session.participants.map((p) => ({
          ...p,
          connectionState: p.connectionState === "connected" ? "left" : p.connectionState,
        })),
        aiSummaryDraft:
          "AI DRAFT SUMMARY (Trainer review required before client release): Reviewed movement cues, confirmed pain-free incline push-up progression, and queued next week's 3×30-min check-in.",
      }));
    }
    toast.success("Live session ended cleanly. Camera & mic hardware released.");
  };

  return (
    <div className="space-y-4">
      {/* Shared Role & Test Account Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card/80 px-3 py-2.5">
        <div className="flex items-center gap-2 text-xs">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span className="font-semibold text-foreground">Active Portal Identity:</span>
          <span className="text-muted-foreground">{activeActor.displayName}</span>
          <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase">
            {activeActor.role}
          </span>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">Switch test account:</span>
          <select
            aria-label="Switch Portal test account"
            value={activeActor.userId}
            onChange={(e) => updateAcademy((prev) => ({ ...prev, activeActorId: e.target.value }))}
            className="min-h-9 rounded-md border border-border bg-background px-2 text-xs text-foreground"
          >
            {ACADEMY_TEST_ACCOUNTS.map((acct) => (
              <option key={acct.userId} value={acct.userId}>
                {acct.displayName} [{acct.role}]
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {(
          [
            { id: "clients", label: "Client Roster & Workspace" },
            { id: "live", label: "Live Coaching Studio" },
            { id: "rbac_sync", label: "RBAC Security, Offline Sync & Audit Log" },
          ] as const
        ).map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={subTab === t.id ? "default" : "outline"}
            onClick={() => setSubTab(t.id)}
            className="min-h-10 text-xs"
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* ======================== TAB 1: CLIENT ROSTER & WORKSPACE ======================== */}
      {subTab === "clients" ? (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left: Roster & Invitation */}
          <div className="space-y-4 lg:col-span-4">
            <Panel title="Client Relationships">
              <div className="space-y-2">
                {academy.relationships.map((rel) => {
                  const active = rel.id === rawSelectedRel?.id;
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => setSelectedRelId(rel.id)}
                      className={`w-full rounded-md border p-2.5 text-left text-xs transition ${
                        active
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border bg-background/60 text-muted-foreground hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{rel.clientName}</span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                            rel.status === "active"
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                              : rel.status === "revoked"
                                ? "border-red-500/40 bg-red-500/10 text-red-300"
                                : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                          }`}
                        >
                          {rel.status}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        Trainer: {rel.trainerId} · {rel.isSampleRecord ? "Sample record" : "User-created"}
                      </div>
                    </button>
                  );
                })}
              </div>
            </Panel>

            <Panel title="Invite New Client">
              <div className="space-y-2 text-xs">
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Client display name (e.g. Jordan Patel)"
                  className="min-h-9 w-full rounded border border-border bg-background px-2.5 text-xs"
                />
                <input
                  type="text"
                  value={inviteGoal}
                  onChange={(e) => setInviteGoal(e.target.value)}
                  placeholder="Initial goal summary (optional)"
                  className="min-h-9 w-full rounded border border-border bg-background px-2.5 text-xs"
                />
                <Button size="sm" onClick={handleInviteClient} className="min-h-10 w-full gap-1.5">
                  <UserPlus className="h-4 w-4" />
                  Send Client Invitation
                </Button>
              </div>
            </Panel>
          </div>

          {/* Right: RBAC-Protected Client Workspace */}
          <div className="space-y-4 lg:col-span-8">
            {rawSelectedRel && projectedRel && !projectedRel.ok ? (
              <Panel title="Access Blocked by Role & Relationship Policy">
                <div className="flex items-start gap-2.5 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">[{projectedRel.code}] Access Denied</div>
                    <p className="mt-1">{projectedRel.reason}</p>
                    <p className="mt-1.5 text-[11px] text-red-100/80">
                      Switch the active identity above to <strong>Coach Alex</strong> (for Sam Patel) or{" "}
                      <strong>Sam Patel</strong> (client read-only released view) to inspect authorized data.
                    </p>
                  </div>
                </div>
              </Panel>
            ) : rawSelectedRel && projectedRel && projectedRel.ok ? (
              <>
                <Panel
                  title={projectedRel.view.clientName}
                  action={
                    activeActor.role === "trainer" || activeActor.role === "admin" ? (
                      <div className="flex flex-wrap gap-1.5">
                        {rawSelectedRel.status === "invited" ? (
                          <Button
                            size="sm"
                            onClick={() => {
                              updateRelationship(rawSelectedRel.id, (r) => ({
                                ...r,
                                status: "active",
                                acceptedAt: new Date().toISOString(),
                              }));
                              appendAcademyAudit({
                                actorId: activeActor.userId,
                                actorRole: activeActor.role,
                                action: "CLIENT_ACCEPTED",
                                targetId: rawSelectedRel.id,
                                detail: `Relationship activated for ${rawSelectedRel.clientName}.`,
                              });
                              toast.success("Client invitation accepted — relationship active.");
                            }}
                            className="min-h-9 text-xs"
                          >
                            Accept Invite
                          </Button>
                        ) : null}
                        {rawSelectedRel.status !== "revoked" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              updateRelationship(rawSelectedRel.id, (r) => ({
                                ...r,
                                status: "revoked",
                                revokedAt: new Date().toISOString(),
                              }));
                              appendAcademyAudit({
                                actorId: activeActor.userId,
                                actorRole: activeActor.role,
                                action: "CLIENT_REVOKED",
                                targetId: rawSelectedRel.id,
                                detail: `Revoked relationship ${rawSelectedRel.id}.`,
                              });
                              toast.message("Relationship revoked — trainer access immediately blocked.");
                            }}
                            className="min-h-9 text-xs"
                          >
                            Revoke Access
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              updateRelationship(rawSelectedRel.id, (r) => ({
                                ...r,
                                status: "active",
                                revokedAt: undefined,
                              }));
                              toast.success("Relationship re-authorized.");
                            }}
                            className="min-h-9 text-xs"
                          >
                            Re-authorize
                          </Button>
                        )}
                      </div>
                    ) : (
                      <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                        Client Released View Only (Private notes hidden)
                      </span>
                    )
                  }
                >
                  <div className="grid gap-3 text-xs sm:grid-cols-2">
                    <div className="rounded border border-border bg-background/60 p-2.5">
                      <div className="font-semibold text-foreground">Intake & Readiness Summary</div>
                      <p className="mt-1 text-muted-foreground">
                        Goal: <strong className="text-foreground">{projectedRel.view.intakeSummary.primaryGoal}</strong>
                      </p>
                      <p className="text-muted-foreground">
                        Schedule: {projectedRel.view.intakeSummary.availability} · Equipment:{" "}
                        {projectedRel.view.intakeSummary.equipment}
                      </p>
                      <p className="mt-1 text-amber-200/90">
                        Readiness: {projectedRel.view.intakeSummary.readinessFlags}
                      </p>
                    </div>

                    <div className="rounded border border-border bg-background/60 p-2.5">
                      <div className="font-semibold text-foreground">
                        Source-Tagged Measurements ({projectedRel.view.measurements.length})
                      </div>
                      <ul className="mt-1 space-y-1">
                        {projectedRel.view.measurements.map((m) => (
                          <li key={m.id} className="flex items-center justify-between gap-2 text-[11px]">
                            <span>
                              <strong className="text-foreground">{m.label}:</strong> {m.value}
                            </span>
                            <span className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              {SOURCE_BADGE[m.source]}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {activeActor.role === "trainer" || activeActor.role === "admin" ? (
                        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border pt-2">
                          <input
                            type="text"
                            value={measLabel}
                            onChange={(e) => setMeasLabel(e.target.value)}
                            placeholder="Metric"
                            className="h-8 w-24 rounded border border-border bg-background px-2 text-[11px]"
                          />
                          <input
                            type="text"
                            value={measValue}
                            onChange={(e) => setMeasValue(e.target.value)}
                            placeholder="Value"
                            className="h-8 w-20 rounded border border-border bg-background px-2 text-[11px]"
                          />
                          <select
                            aria-label="Measurement data source"
                            value={measSource}
                            onChange={(e) => setMeasSource(e.target.value as DataSourceKind)}
                            className="h-8 rounded border border-border bg-background px-1.5 text-[11px]"
                          >
                            <option value="trainer_entered">Trainer entered</option>
                            <option value="client_entered">Client entered</option>
                            <option value="device_measured">Device measured</option>
                            <option value="calculated_estimate">Calculated estimate</option>
                          </select>
                          <Button size="sm" variant="outline" onClick={handleAddMeasurement} className="h-8 text-[11px]">
                            Log
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </Panel>

                {/* Program Assignments (Draft vs Published) */}
                <Panel title="Program Assignments (Draft vs Published)">
                  <div className="space-y-2.5 text-xs">
                    {activeActor.role === "trainer" || activeActor.role === "admin" ? (
                      <div className="flex flex-wrap gap-2">
                        <select
                          aria-label="Choose workout plan to assign"
                          value={assignPlanId}
                          onChange={(e) => setAssignPlanId(e.target.value)}
                          className="min-h-9 flex-1 rounded border border-border bg-background px-2 text-xs"
                        >
                          {workoutPlans.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title} ({p.minutes} min)
                            </option>
                          ))}
                        </select>
                        <Button size="sm" onClick={handleAssignDraftProgram} className="min-h-9 text-xs">
                          Assign as Draft
                        </Button>
                      </div>
                    ) : null}

                    {projectedRel.view.programAssignments.map((pa) => (
                      <div
                        key={pa.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-background/60 p-2.5"
                      >
                        <div>
                          <div className="font-semibold text-foreground">{pa.planTitle}</div>
                          <div className="text-[11px] text-muted-foreground">
                            Status: <strong>{pa.status}</strong> · Source: {SOURCE_BADGE[pa.source]}
                          </div>
                        </div>
                        {pa.status === "draft" && (activeActor.role === "trainer" || activeActor.role === "admin") ? (
                          <Button size="sm" onClick={() => handlePublishProgram(pa.id)} className="h-8 text-xs">
                            Publish to Client
                          </Button>
                        ) : (
                          <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                            Published
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </Panel>

                {/* Strictly Separated Private Trainer Notes vs Client-Visible Feedback */}
                <div className="grid gap-4 sm:grid-cols-2">
                  {activeActor.role !== "client" ? (
                    <Panel title="Private Trainer Notes (NEVER visible to client)">
                      <div className="space-y-2 text-xs">
                        {projectedRel.view.notes
                          .filter((n) => n.visibility === "private_trainer")
                          .map((n) => (
                            <div
                              key={n.id}
                              className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-amber-100"
                            >
                              <div className="font-mono text-[10px] uppercase text-amber-300">Private Trainer Only</div>
                              <p className="mt-0.5">{n.body}</p>
                            </div>
                          ))}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={privateNoteInput}
                            onChange={(e) => setPrivateNoteInput(e.target.value)}
                            placeholder="Add private operational note…"
                            className="min-h-9 flex-1 rounded border border-border bg-background px-2 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAddNote("private_trainer")}
                            className="min-h-9 text-xs"
                          >
                            Save
                          </Button>
                        </div>
                      </div>
                    </Panel>
                  ) : null}

                  <Panel title="Client-Visible Released Feedback">
                    <div className="space-y-2 text-xs">
                      {projectedRel.view.notes
                        .filter((n) => n.visibility !== "private_trainer" && n.released)
                        .map((n) => (
                          <div key={n.id} className="rounded border border-border bg-background/60 p-2">
                            <div className="font-mono text-[10px] uppercase text-emerald-400">Released to Client</div>
                            <p className="mt-0.5 text-foreground">{n.body}</p>
                          </div>
                        ))}
                      {activeActor.role === "trainer" || activeActor.role === "admin" ? (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={clientFeedbackInput}
                            onChange={(e) => setClientFeedbackInput(e.target.value)}
                            placeholder="Write encouraging feedback to release…"
                            className="min-h-9 flex-1 rounded border border-border bg-background px-2 text-xs"
                          />
                          <Button
                            size="sm"
                            onClick={() => handleAddNote("client_visible_feedback")}
                            className="min-h-9 text-xs"
                          >
                            Release
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </Panel>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ======================== TAB 2: LIVE COACHING STUDIO ======================== */}
      {subTab === "live" ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <Panel title="Scheduled Live Sessions">
              <div className="space-y-2">
                {academy.liveSessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedLiveId(s.id);
                      setLiveError(null);
                    }}
                    className={`w-full rounded-md border p-2.5 text-left text-xs transition ${
                      s.id === activeLiveSession?.id
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border bg-background/60 text-muted-foreground"
                    }`}
                  >
                    <div className="font-semibold text-foreground">{s.title}</div>
                    <div className="mt-0.5 text-[11px]">
                      TZ: {s.timeZone} · {s.durationMin} min
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-[10px]">
                      <span>Session: {s.sessionState}</span>
                      <span>·</span>
                      <span>Rec: {s.recordingState}</span>
                    </div>
                  </button>
                ))}
              </div>
            </Panel>

            <Panel title="Schedule Time-Zone-Aware Session">
              <div className="space-y-2 text-xs">
                <input
                  type="text"
                  value={newLiveTitle}
                  onChange={(e) => setNewLiveTitle(e.target.value)}
                  placeholder="Session title (e.g. Form Check & Plan Review)"
                  className="min-h-9 w-full rounded border border-border bg-background px-2.5 text-xs"
                />
                <div className="flex gap-2">
                  <select
                    aria-label="Session time zone"
                    value={newLiveTz}
                    onChange={(e) => setNewLiveTz(e.target.value)}
                    className="min-h-9 flex-1 rounded border border-border bg-background px-2 text-xs"
                  >
                    <option value="America/Los_Angeles">America/Los_Angeles</option>
                    <option value="America/New_York">America/New_York</option>
                    <option value="Europe/London">Europe/London</option>
                    <option value="UTC">UTC</option>
                  </select>
                  <input
                    type="number"
                    min={15}
                    max={90}
                    value={newLiveDuration}
                    onChange={(e) => setNewLiveDuration(Number(e.target.value))}
                    className="min-h-9 w-20 rounded border border-border bg-background px-2 text-xs"
                    aria-label="Session duration minutes"
                  />
                </div>
                <Button size="sm" onClick={handleScheduleLiveSession} className="min-h-10 w-full">
                  Schedule Session
                </Button>
              </div>
            </Panel>
          </div>

          <div className="space-y-4 lg:col-span-8">
            {activeLiveSession ? (
              <Panel
                title={`Live Coaching Room · ${activeLiveSession.title}`}
                action={
                  <span className="font-mono text-[11px] text-muted-foreground">
                    ID: {activeLiveSession.id}
                  </span>
                }
              >
                <div className="space-y-4 text-xs">
                  {/* 3 Separate Explicit State Machines */}
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded border border-border bg-background/60 p-2.5">
                      <div className="text-[10px] uppercase text-muted-foreground">1. Session State</div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {activeLiveSession.sessionState}
                      </div>
                    </div>
                    <div className="rounded border border-border bg-background/60 p-2.5">
                      <div className="text-[10px] uppercase text-muted-foreground">2. Participant Connection</div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {activeLiveSession.participants.find((p) => p.userId === activeActor.userId)
                          ?.connectionState ?? "unauthorized"}
                      </div>
                    </div>
                    <div className="rounded border border-border bg-background/60 p-2.5">
                      <div className="text-[10px] uppercase text-muted-foreground">3. Recording State</div>
                      <div
                        className={`mt-0.5 text-sm font-semibold ${
                          activeLiveSession.recordingState === "recording" ? "text-red-400" : "text-foreground"
                        }`}
                      >
                        {activeLiveSession.recordingState}
                      </div>
                    </div>
                  </div>

                  {/* Honest Transport Disclosure */}
                  <div className="rounded border border-border bg-background/70 p-2.5 text-[11px] text-muted-foreground">
                    <strong className="text-foreground">Transport status:</strong> Server-authorized HMAC room tokens &
                    same-origin WebRTC SDP/ICE signaling relay are active ({connectedPeers.length} authorized
                    participant(s) currently in server room).{" "}
                    {turnConfigured
                      ? "External TURN/SFU credentials detected."
                      : "Cross-network production internet calls require configured TURN/SFU credentials (LIVEKIT_URL or TURN_SERVER_URL); local camera preview alone is never marked as a remote peer connection."}
                  </div>

                  {/* Local & Remote Media Stage */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-md border border-border bg-black/50 p-2">
                      <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Local Camera Preview ({localMediaStatus})</span>
                        <span>{camMuted ? "Cam off" : "Cam on"}</span>
                      </div>
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className="aspect-video w-full rounded bg-background/30 object-cover"
                      />
                      <p className="mt-1 text-[11px] text-muted-foreground">{localMediaNote}</p>
                    </div>
                    <div className="rounded-md border border-border bg-black/50 p-2">
                      <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Remote Peer Video</span>
                        <span>
                          {connectedPeers.filter((id) => id !== activeActor.userId).length > 0
                            ? "Peer in room"
                            : "Waiting for remote peer"}
                        </span>
                      </div>
                      <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        className="aspect-video w-full rounded bg-background/30 object-cover"
                      />
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Open a second browser tab signed in as the other authorized participant to negotiate WebRTC.
                      </p>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void runPreJoinMediaCheck()}
                      className="min-h-10 gap-1.5 text-xs"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Pre-Join Camera/Mic Check
                    </Button>
                    <Button size="sm" onClick={() => void handleJoinLiveRoom()} className="min-h-10 gap-1.5 text-xs">
                      <Video className="h-3.5 w-3.5" />
                      Authorize & Join Room
                    </Button>
                    <Button size="sm" variant="outline" onClick={toggleMic} className="min-h-10 gap-1 text-xs">
                      {micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      {micMuted ? "Unmute" : "Mute"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={toggleCam} className="min-h-10 gap-1 text-xs">
                      {camMuted ? <VideoOff className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
                      {camMuted ? "Camera On" : "Camera Off"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleRequestRecording()}
                      className="min-h-10 gap-1.5 text-xs"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      Start Recording (Consent Gate)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleEndLiveSession()}
                      className="min-h-10 gap-1.5 border-red-500/40 text-xs text-red-300 hover:bg-red-500/10"
                    >
                      <PhoneOff className="h-3.5 w-3.5" />
                      End Session & Release Hardware
                    </Button>
                  </div>

                  {liveError ? (
                    <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 p-2.5 text-red-200">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{liveError}</span>
                    </div>
                  ) : null}

                  {/* Explicit Participant Recording Consent Matrix */}
                  <div className="rounded-md border border-border bg-background/60 p-3">
                    <div className="font-semibold text-foreground">
                      Authorized Participants & Explicit Recording Consent
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {activeLiveSession.participants.map((p) => (
                        <div key={p.userId} className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            <strong className="text-foreground">{p.displayName}</strong> ({p.role}) ·{" "}
                            <span className="font-mono text-[11px]">{p.connectionState}</span>
                          </span>
                          <label className="flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={p.recordingConsentGranted}
                              onChange={(e) =>
                                updateLiveSession(activeLiveSession.id, (s) => ({
                                  ...s,
                                  participants: s.participants.map((part) =>
                                    part.userId === p.userId
                                      ? { ...part, recordingConsentGranted: e.target.checked }
                                      : part,
                                  ),
                                }))
                              }
                            />
                            <span>Explicit recording consent granted</span>
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Post-Session AI Draft Summary (Requires Trainer Review) */}
                  {activeLiveSession.aiSummaryDraft ? (
                    <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-amber-100">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">Post-Session AI Summary Draft</span>
                        {!activeLiveSession.releasedSummary ? (
                          <Button
                            size="sm"
                            onClick={() => {
                              updateLiveSession(activeLiveSession.id, (s) => ({
                                ...s,
                                releasedSummary: s.aiSummaryDraft?.replace(
                                  "AI DRAFT SUMMARY (Trainer review required before client release):",
                                  "TRAINER-REVIEWED SESSION SUMMARY:",
                                ),
                              }));
                              toast.success("Trainer reviewed and released session summary to client.");
                            }}
                            className="h-8 text-xs"
                          >
                            Review & Release to Client
                          </Button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Released to client
                          </span>
                        )}
                      </div>
                      <p className="mt-1">
                        {activeLiveSession.releasedSummary ?? activeLiveSession.aiSummaryDraft}
                      </p>
                    </div>
                  ) : null}
                </div>
              </Panel>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ======================== TAB 3: SERVER RBAC, OFFLINE SYNC & AUDIT LOG ======================== */}
      {subTab === "rbac_sync" ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Live Server RBAC Access Verification">
              <div className="space-y-2.5 text-xs">
                <p className="text-muted-foreground">
                  Run real server-side authorization checks as{" "}
                  <strong className="text-foreground">{activeActor.displayName}</strong> against both sample client
                  records:
                </p>
                {academy.relationships.slice(0, 2).map((rel) => (
                  <div key={rel.id} className="rounded border border-border bg-background/60 p-2.5">
                    <div className="font-semibold text-foreground">
                      {rel.clientName} ({rel.status})
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void runServerRbacProbe(rel, "read")}
                        className="h-8 text-[11px]"
                      >
                        Test Read
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void runServerRbacProbe(rel, "write_trainer")}
                        className="h-8 text-[11px]"
                      >
                        Test Trainer Write
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void runServerRbacProbe(rel, "read_private_notes")}
                        className="h-8 text-[11px]"
                      >
                        Test Private Notes
                      </Button>
                    </div>
                  </div>
                ))}
                {rbacProbe ? (
                  <div className="rounded border border-primary/40 bg-primary/10 p-2.5 font-mono text-[11px] text-foreground">
                    {rbacProbe}
                  </div>
                ) : null}
              </div>
            </Panel>

            <Panel
              title="Offline Sync Queue & Permission Recheck"
              action={
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={queueOfflineEdit} className="h-8 text-xs">
                    Queue Offline Draft
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void reconcileQueue()}
                    disabled={syncBusy || academy.syncQueue.length === 0}
                    className="h-8 gap-1 text-xs"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Reconcile
                  </Button>
                </div>
              }
            >
              <div className="space-y-2 text-xs">
                {academy.syncQueue.length === 0 ? (
                  <p className="text-muted-foreground">
                    No queued offline coaching operations. Queue a draft above, optionally revoke access or switch roles,
                    then click Reconcile to verify server permission re-checks.
                  </p>
                ) : (
                  academy.syncQueue.map((op) => (
                    <div key={op.opId} className="rounded border border-border bg-background/60 p-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">{op.payloadSummary}</span>
                        <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px]">
                          {op.status}
                        </span>
                      </div>
                      {op.errorReason ? <p className="mt-1 text-[11px] text-red-300">{op.errorReason}</p> : null}
                    </div>
                  ))
                )}
              </div>
            </Panel>
          </div>

          <Panel
            title={`Security & Coaching Audit Log (${academy.auditEvents.length})`}
            action={
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <ClipboardList className="h-3.5 w-3.5" />
                Immutable event feed
              </span>
            }
          >
            <div className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
              {academy.auditEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/70 bg-background/50 px-2.5 py-1.5"
                >
                  <div>
                    <span className="font-mono text-[10px] font-semibold text-primary">{ev.action}</span>{" "}
                    <span className="text-foreground">{ev.detail}</span>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {ev.actorRole}:{ev.actorId}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
