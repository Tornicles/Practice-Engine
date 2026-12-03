// StrideForge — Prompt 03 Computer Vision, Pose Estimation, Biomechanics,
// Barbell VBT, Running Gait/Jump Lab, AI Gym Equipment Scanner, Pro Video Analysis
// (Annotations, Side-by-Side Comparison, Comparability Guard), Trainer Submissions & ML Model Registry.

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Dumbbell,
  Eye,
  GitCompare,
  Pencil,
  Play,
  QrCode,
  Send,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  checkHistoricalComparability,
  createVideoAnnotation,
  type VideoAnnotationTool,
} from "@/lib/media-analysis-tools";
import { useForge } from "@/lib/store";
import { cn, uid } from "@/lib/utils";
import {
  analyzeBarbellTrajectory,
  analyzeJumpFlight,
  analyzePoseSequenceForExercise,
  analyzeRunningGait,
  buildReconstructedWorkoutProposal,
  EQUIPMENT_RECOGNITION_CATALOG,
  EXERCISE_VISION_REGISTRY,
  extractJointAngles2d,
  mapConfirmedEquipmentToFlags,
  ML_MODEL_REGISTRY,
  MOVEMENT_MEDICAL_SAFETY_NOTICE,
  parseEquipmentQrOrNfcPayload,
  recognizeExerciseFromPoseSequence,
  REFERENCE_POSE_FIXTURES,
  type PoseFrame,
  type PoseLandmarkName,
} from "@/lib/vision-biomechanics";

const SKELETON_EDGES: [PoseLandmarkName, PoseLandmarkName][] = [
  ["left_shoulder", "left_elbow"],
  ["left_elbow", "left_wrist"],
  ["left_shoulder", "left_hip"],
  ["left_hip", "left_knee"],
  ["left_knee", "left_ankle"],
  ["left_ankle", "left_foot_index"],
  ["right_shoulder", "right_elbow"],
  ["right_elbow", "right_wrist"],
  ["right_shoulder", "right_hip"],
  ["right_hip", "right_knee"],
  ["right_knee", "right_ankle"],
];

const SAMPLE_BARBELL_PATH = [
  { timestampMs: 0, xPx: 210, yPx: 390 },
  { timestampMs: 220, xPx: 215, yPx: 320 },
  { timestampMs: 440, xPx: 212, yPx: 245 },
  { timestampMs: 680, xPx: 214, yPx: 185 },
  { timestampMs: 960, xPx: 216, yPx: 150 },
];

export function VisionBiomechanicsPanel({
  initialExerciseId,
}: {
  initialExerciseId?: string;
}) {
  const poseReports = useForge((s) => s.poseAnalysisReports) ?? [];
  const videoAnnotations = useForge((s) => s.videoAnnotations) ?? [];
  const trainerSubmissions = useForge((s) => s.trainerVideoSubmissions) ?? [];
  const addPoseAnalysisReport = useForge((s) => s.addPoseAnalysisReport);
  const correctPoseReportReps = useForge((s) => s.correctPoseReportReps);
  const addVideoAnnotation = useForge((s) => s.addVideoAnnotation);
  const deleteVideoAnnotation = useForge((s) => s.deleteVideoAnnotation);
  const submitTrainerVideo = useForge((s) => s.submitTrainerVideo);
  const addTrainerVideoFeedback = useForge((s) => s.addTrainerVideoFeedback);
  const saveEquipmentProfile = useForge((s) => s.saveEquipmentProfile);
  const setActiveEquipmentProfile = useForge((s) => s.setActiveEquipmentProfile);
  const recordEquipmentScan = useForge((s) => s.recordEquipmentScan);

  const [section, setSection] = useState<"pose" | "vbt" | "scanner" | "pro_trainer" | "models">("pose");
  const [selectedFixtureId, setSelectedFixtureId] = useState<string>(REFERENCE_POSE_FIXTURES[0].id);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    EXERCISE_VISION_REGISTRY.some((e) => e.exerciseId === initialExerciseId)
      ? initialExerciseId!
      : "squat",
  );
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [correctionRepsInput, setCorrectionRepsInput] = useState("");
  const [correctionNote, setCorrectionNote] = useState("");

  // Barbell VBT calibration state
  const [vbtCalibrated, setVbtCalibrated] = useState(false);
  const [plateDiameterMm, setPlateDiameterMm] = useState("450");
  const [plateDiameterPx, setPlateDiameterPx] = useState("180");

  // Running Gait & Jump state
  const [gaitAngle, setGaitAngle] = useState<PoseFrame["cameraAngle"]>("side");
  const [gaitFps, setGaitFps] = useState(60);

  // Equipment Scanner state
  const [qrInput, setQrInput] = useState("strideforge://equip/dumbbells+kettlebell+bench");
  const [confirmedEquipIds, setConfirmedEquipIds] = useState<string[]>([
    "eq-item-dumbbells",
    "eq-item-kettlebell",
    "eq-item-bench",
  ]);
  const [newProfileName, setNewProfileName] = useState("Scanned Gym Setup");

  // Pro Analysis Annotations & Trainer Submission state
  const [annTool, setAnnTool] = useState<VideoAnnotationTool>("angle");
  const [annLabel, setAnnLabel] = useState("Check knee alignment at bottom");
  const [compareRightAngle, setCompareRightAngle] = useState<PoseFrame["cameraAngle"]>("front");
  const [compareRightFps, setCompareRightFps] = useState(60);
  const [consentChecked, setConsentChecked] = useState(false);
  const [submissionNote, setSubmissionNote] = useState("Please review depth and tempo on final reps.");
  const [feedbackDraft, setFeedbackDraft] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeFixture =
    REFERENCE_POSE_FIXTURES.find((f) => f.id === selectedFixtureId) ?? REFERENCE_POSE_FIXTURES[0];
  const currentFrame = activeFixture.frames[Math.min(frameIdx, activeFixture.frames.length - 1)];
  const currentAngles = useMemo(() => extractJointAngles2d(currentFrame), [currentFrame]);
  const recognition = useMemo(
    () => recognizeExerciseFromPoseSequence(activeFixture.frames),
    [activeFixture],
  );
  const activeReport = poseReports[0];

  const vbtResult = useMemo(
    () =>
      analyzeBarbellTrajectory(SAMPLE_BARBELL_PATH, {
        calibrated: vbtCalibrated,
        knownObjectDiameterMm: Number(plateDiameterMm) || 450,
        measuredDiameterPx: Number(plateDiameterPx) || 180,
      }),
    [vbtCalibrated, plateDiameterMm, plateDiameterPx],
  );

  const gaitObservation = useMemo(
    () => analyzeRunningGait(activeFixture.frames, gaitFps, gaitAngle),
    [activeFixture, gaitFps, gaitAngle],
  );

  const jumpResult = useMemo(
    () => analyzeJumpFlight({ takeoffMs: 1000, landingMs: 1480, fps: gaitFps }),
    [gaitFps],
  );

  const comparability = useMemo(
    () =>
      checkHistoricalComparability(
        {
          mediaId: "clip-week-1",
          label: "Week 1 Squat",
          capturedAt: "2026-11-10",
          exerciseId: "squat",
          cameraAngle: "side",
          fps: 30,
          modelVersion: ML_MODEL_REGISTRY[0].version,
          calibrated: false,
        },
        {
          mediaId: "clip-week-4",
          label: "Week 4 Squat",
          capturedAt: "2026-12-01",
          exerciseId: "squat",
          cameraAngle: compareRightAngle,
          fps: compareRightFps,
          modelVersion: ML_MODEL_REGISTRY[0].version,
          calibrated: vbtCalibrated,
        },
      ),
    [compareRightAngle, compareRightFps, vbtCalibrated],
  );

  // Playback loop for skeleton canvas
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setFrameIdx((idx) => (idx + 1) % activeFixture.frames.length);
    }, 110);
    return () => window.clearInterval(id);
  }, [playing, activeFixture.frames.length]);

  // Draw Interactive 2D Pose Skeleton + Joint Angles + Hip Trajectory + Non-Destructive Annotations
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !currentFrame) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#0C0E13";
    ctx.fillRect(0, 0, w, h);

    // Subtle calibration grid
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 32; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 32; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Hip trajectory path across previous frames
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= Math.min(frameIdx, activeFixture.frames.length - 1); i++) {
      const hp = activeFixture.frames[i].landmarks.left_hip;
      if (!hp) continue;
      if (!started) {
        ctx.moveTo(hp.x * w, hp.y * h);
        started = true;
      } else {
        ctx.lineTo(hp.x * w, hp.y * h);
      }
    }
    ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Skeleton edges
    const lowConf = currentFrame.overallConfidence < 0.62;
    ctx.strokeStyle = lowConf ? "#EF4444" : "#38BDF8";
    ctx.lineWidth = 3;
    for (const [aName, bName] of SKELETON_EDGES) {
      const a = currentFrame.landmarks[aName];
      const b = currentFrame.landmarks[bName];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * w, a.y * h);
      ctx.lineTo(b.x * w, b.y * h);
      ctx.stroke();
    }

    // Joint dots
    for (const pt of Object.values(currentFrame.landmarks)) {
      if (!pt) continue;
      ctx.beginPath();
      ctx.arc(pt.x * w, pt.y * h, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = lowConf ? "#FCA5A5" : "#F59E0B";
      ctx.fill();
    }

    // Joint angle callouts on canvas
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillRect(10, 10, 195, 62);
    ctx.fillStyle = lowConf ? "#FCA5A5" : "#F8FAFC";
    ctx.font = "600 11px monospace";
    ctx.fillText(`2D PROJECTED · CONF ${Math.round(currentFrame.overallConfidence * 100)}%`, 18, 28);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "11px monospace";
    ctx.fillText(
      `KNEE ${currentAngles.leftKneeDeg ?? "—"}° · HIP ${currentAngles.leftHipDeg ?? "—"}°`,
      18,
      46,
    );
    ctx.fillText(
      `ELBOW ${currentAngles.leftElbowDeg ?? "—"}° · TORSO ${currentAngles.torsoInclinationFromVerticalDeg ?? "—"}°`,
      18,
      62,
    );

    // Draw saved non-destructive video annotations
    for (const ann of videoAnnotations.slice(0, 4)) {
      if (ann.points.length >= 2) {
        ctx.strokeStyle = ann.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ann.points.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x * w, p.y * h);
          else ctx.lineTo(p.x * w, p.y * h);
        });
        ctx.stroke();
      }
    }
  }, [section, currentFrame, currentAngles, frameIdx, activeFixture.frames, videoAnnotations]);

  const handleRunPoseAnalysis = () => {
    const report = analyzePoseSequenceForExercise({
      frames: activeFixture.frames,
      exerciseId: selectedExerciseId,
      isReferenceTestFixture: true,
    });
    addPoseAnalysisReport(report);
    if (report.suspended) {
      toast.error("Analysis safely suspended due to low confidence or poor framing.");
    } else {
      toast.success(
        `Analyzed ${report.exerciseName}: ${report.detectedRepCount} reps detected across ${report.detectedSets.length} set(s).`,
      );
    }
  };

  const handleSaveCorrection = () => {
    if (!activeReport) return;
    const val = Number(correctionRepsInput);
    if (!Number.isFinite(val) || val < 0) {
      toast.error("Enter a valid corrected rep count.");
      return;
    }
    correctPoseReportReps(activeReport.id, {
      correctedReps: val,
      note: correctionNote,
    });
    setCorrectionRepsInput("");
    setCorrectionNote("");
    toast.success("Saved non-destructive user correction (original AI detection preserved).");
  };

  const handleParseQrTag = () => {
    const res = parseEquipmentQrOrNfcPayload(qrInput);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    const ids = res.matchedItems.map((m) => m.id);
    setConfirmedEquipIds(ids);
    toast.success(`Recognized ${ids.length} equipment item(s). Confirm below before saving.`);
  };

  const handleSaveScannedEquipmentProfile = () => {
    const eqFlags = mapConfirmedEquipmentToFlags(confirmedEquipIds);
    const profId = saveEquipmentProfile({
      name: newProfileName.trim() || "Scanned Gym Setup",
      environment: "commercial_gym",
      equipment: eqFlags,
    });
    setActiveEquipmentProfile(profId);
    recordEquipmentScan({
      source: "qr_nfc_tag",
      detectedItemIds: confirmedEquipIds,
      confirmedItemIds: confirmedEquipIds,
      savedProfileId: profId,
      note: newProfileName,
    });
    toast.success(`Saved & activated "${newProfileName}" in StrideForge equipment profiles.`);
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="engine-card space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Cpu className="size-4 text-primary" />
              <span>Computer Vision, Pose Estimation & Biomechanics Lab</span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              25 validated exercises · 2D projected joint angles · Hysteresis rep/set counter · Safety quality gates · Zero fabricated metrics
            </p>
          </div>
          <span className="font-mono text-[0.6875rem] text-muted-foreground">
            On-device pipeline · Non-diagnostic
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "pose", label: "Pose, Reps & ROM", icon: Activity },
              { id: "vbt", label: "Barbell VBT & Gait", icon: Eye },
              { id: "scanner", label: "Equipment Scanner", icon: QrCode },
              { id: "pro_trainer", label: "Pro Compare & Trainer", icon: GitCompare },
              { id: "models", label: "ML Registry & Privacy", icon: ShieldCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={cn(
                  "inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors",
                  section === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary/50 text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: POSE ESTIMATION, 25-EXERCISE RECOGNITION, REP/SET COUNTING & CORRECTION */}
      {section === "pose" ? (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Skeleton & Joint-Angle Canvas */}
          <div className="engine-card space-y-3 p-4 lg:col-span-6">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
                <span>Reference Pose Sequence (Offline Test Fixture)</span>
                <select
                  aria-label="Select reference pose sequence"
                  className="engine-select w-full text-xs"
                  value={selectedFixtureId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedFixtureId(nextId);
                    setFrameIdx(0);
                    const fx = REFERENCE_POSE_FIXTURES.find((f) => f.id === nextId);
                    if (fx) setSelectedExerciseId(fx.exerciseId);
                  }}
                >
                  {REFERENCE_POSE_FIXTURES.map((fx) => (
                    <option key={fx.id} value={fx.id}>
                      {fx.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
                <span>Confirmed Exercise (25-Exercise Vision Registry)</span>
                <select
                  aria-label="Confirm exercise for pose analysis"
                  className="engine-select w-full text-xs"
                  value={selectedExerciseId}
                  onChange={(e) => setSelectedExerciseId(e.target.value)}
                >
                  {EXERCISE_VISION_REGISTRY.map((ex) => (
                    <option key={ex.exerciseId} value={ex.exerciseId}>
                      {ex.displayName} ({ex.recommendedAngle})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <canvas
              ref={canvasRef}
              width={440}
              height={320}
              data-testid="pose-skeleton-canvas"
              className="w-full rounded-lg border border-border bg-black"
            />

            {/* Frame Stepping & Run Analysis */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setPlaying((p) => !p)}>
                  <Play className="mr-1 size-3.5" /> {playing ? "Pause" : "Play Skeleton"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Previous pose frame"
                  onClick={() => {
                    setPlaying(false);
                    setFrameIdx((i) => Math.max(0, i - 1));
                  }}
                >
                  <ChevronLeft className="size-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Next pose frame"
                  onClick={() => {
                    setPlaying(false);
                    setFrameIdx((i) => Math.min(activeFixture.frames.length - 1, i + 1));
                  }}
                >
                  <ChevronRight className="size-3.5" />
                </Button>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  Frame {frameIdx + 1}/{activeFixture.frames.length}
                </span>
              </div>
              <Button size="sm" onClick={handleRunPoseAnalysis}>
                Run Biomechanics Analysis
              </Button>
            </div>

            {/* Automatic Exercise Recognition Proposal */}
            <div className="rounded-md border border-border bg-secondary/25 p-2.5 text-xs">
              <div className="font-medium text-foreground">
                Auto-Recognition Proposal:{" "}
                {recognition.topDisplayName
                  ? `${recognition.topDisplayName} (${Math.round(recognition.confidence * 100)}% confidence)`
                  : "Uncertain — manual selection required"}
              </div>
              <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">
                {recognition.alternatives.length > 0
                  ? `Candidates: ${recognition.alternatives.map((a) => `${a.displayName} ${Math.round(a.confidence * 100)}%`).join(" · ")}`
                  : recognition.limitations[0]}
              </div>
            </div>
          </div>

          {/* Analysis Report, User Correction & Reconstructed Workout */}
          <div className="engine-card space-y-3 p-4 lg:col-span-6">
            {activeReport ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      {activeReport.exerciseName} Analysis Report
                    </div>
                    <div className="text-xs text-muted-foreground">
                      2D projected · Usable frames {Math.round(activeReport.usableFrameRatio * 100)}% · Avg confidence{" "}
                      {Math.round(activeReport.avgConfidence * 100)}%
                      {activeReport.isReferenceTestFixture ? " · Reference test fixture" : ""}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "font-mono text-xs font-semibold",
                      activeReport.suspended ? "text-destructive" : "text-ok",
                    )}
                  >
                    {activeReport.suspended ? "SUSPENDED" : "VERIFIED"}
                  </span>
                </div>

                {activeReport.suspended ? (
                  <div className="space-y-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-destructive">
                      <AlertTriangle className="size-4" />
                      <span>Analysis Suspended — Zero Fabricated Metrics</span>
                    </div>
                    <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                      {activeReport.suspensionReasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                    <div className="pt-1 font-medium text-foreground">Camera Positioning Guidance:</div>
                    <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                      {activeReport.positioningGuidance.map((g, i) => (
                        <li key={i}>{g}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <>
                    {/* KPI Strip */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded-md border border-border bg-secondary/25 p-2.5">
                        <div className="text-[0.6875rem] text-muted-foreground">Reps Detected</div>
                        <div className="font-mono text-xl font-bold tabular-nums text-foreground">
                          {activeReport.userCorrection
                            ? activeReport.userCorrection.correctedReps
                            : activeReport.detectedRepCount}
                        </div>
                        {activeReport.userCorrection ? (
                          <div className="font-mono text-[0.625rem] text-primary">
                            Orig: {activeReport.userCorrection.originalDetectedReps} (edited)
                          </div>
                        ) : null}
                      </div>
                      <div className="rounded-md border border-border bg-secondary/25 p-2.5">
                        <div className="text-[0.6875rem] text-muted-foreground">Avg 2D ROM</div>
                        <div className="font-mono text-xl font-bold tabular-nums text-foreground">
                          {activeReport.avgRomDeg !== null ? `${activeReport.avgRomDeg}°` : "—"}
                        </div>
                        <div className="font-mono text-[0.625rem] text-muted-foreground">
                          Consist: {activeReport.romConsistencyPct ?? "—"}%
                        </div>
                      </div>
                      <div className="rounded-md border border-border bg-secondary/25 p-2.5">
                        <div className="text-[0.6875rem] text-muted-foreground">Tempo (Ecc/Con)</div>
                        <div className="font-mono text-base font-bold tabular-nums text-foreground">
                          {activeReport.avgEccentricSec ?? "—"}s / {activeReport.avgConcentricSec ?? "—"}s
                        </div>
                      </div>
                      <div className="rounded-md border border-border bg-secondary/25 p-2.5">
                        <div className="text-[0.6875rem] text-muted-foreground">Sets Detected</div>
                        <div className="font-mono text-xl font-bold tabular-nums text-foreground">
                          {activeReport.detectedSets.length}
                        </div>
                      </div>
                    </div>

                    {/* Coaching Feedback */}
                    <div className="space-y-1.5 rounded-md border border-border p-3 text-xs">
                      <div className="font-semibold text-foreground">Observable Movement Coaching Cues</div>
                      {activeReport.coachingFeedback.map((cue, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-muted-foreground">
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                          <span>{cue}</span>
                        </div>
                      ))}
                    </div>

                    {/* Non-Destructive User Correction Control */}
                    <div className="space-y-2 rounded-md border border-border bg-secondary/20 p-3 text-xs">
                      <div className="font-semibold text-foreground">
                        User Rep Correction (Preserves Original AI Count)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          min={0}
                          aria-label="Corrected repetition count"
                          value={correctionRepsInput}
                          onChange={(e) => setCorrectionRepsInput(e.target.value)}
                          placeholder={`Detected: ${activeReport.detectedRepCount}`}
                          className="engine-select w-28 text-xs"
                        />
                        <input
                          type="text"
                          aria-label="Correction note"
                          value={correctionNote}
                          onChange={(e) => setCorrectionNote(e.target.value)}
                          placeholder="Reason (optional)"
                          className="engine-select flex-1 text-xs"
                        />
                        <Button size="sm" variant="outline" onClick={handleSaveCorrection}>
                          Save Correction
                        </Button>
                      </div>
                      <div className="text-[0.6875rem] text-muted-foreground">
                        Reconstructed proposal:{" "}
                        {buildReconstructedWorkoutProposal(activeReport).sets
                          .map((s) => `Set ${s.setNumber}: ${s.reps} reps (weight: enter manually)`)
                          .join(" · ")}
                      </div>
                    </div>
                  </>
                )}

                <p className="text-[0.6875rem] text-muted-foreground">{MOVEMENT_MEDICAL_SAFETY_NOTICE}</p>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* SECTION 2: BARBELL VBT (CALIBRATED VS UNCALIBRATED), RUNNING GAIT & JUMP LAB */}
      {section === "vbt" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="engine-card space-y-3 p-4">
            <div className="text-sm font-semibold">Barbell Path & Velocity-Based Training (VBT)</div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={vbtCalibrated}
                onChange={(e) => setVbtCalibrated(e.target.checked)}
              />
              <span>Enable physical scale calibration (450 mm Olympic plate reference)</span>
            </label>

            {vbtCalibrated ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
                  <span>Known Plate Diameter (mm)</span>
                  <input
                    type="number"
                    className="engine-select w-full text-xs"
                    value={plateDiameterMm}
                    onChange={(e) => setPlateDiameterMm(e.target.value)}
                  />
                </label>
                <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
                  <span>Measured Pixel Diameter (px)</span>
                  <input
                    type="number"
                    className="engine-select w-full text-xs"
                    value={plateDiameterPx}
                    onChange={(e) => setPlateDiameterPx(e.target.value)}
                  />
                </label>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded border border-border p-2.5">
                <div className="text-muted-foreground">Vertical Travel / Drift</div>
                <div className="font-mono text-sm font-semibold tabular-nums">
                  {vbtResult.verticalDisplacementPx} px · drift {vbtResult.horizontalDriftPx} px
                </div>
              </div>
              <div className="rounded border border-border p-2.5">
                <div className="text-muted-foreground">Mean / Peak Velocity</div>
                <div className="font-mono text-sm font-semibold tabular-nums">
                  {vbtResult.calibrated && vbtResult.meanVelocityMs !== null
                    ? `${vbtResult.meanVelocityMs} / ${vbtResult.peakVelocityMs} m/s`
                    : `${vbtResult.relativePeakSpeedPxPerSec} px/s (uncalibrated)`}
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{vbtResult.honestCalibrationNote}</p>
          </div>

          <div className="engine-card space-y-3 p-4">
            <div className="text-sm font-semibold">Running Gait & Jump Flight Lab</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
                <span>Camera Perspective</span>
                <select
                  aria-label="Gait camera perspective"
                  className="engine-select w-full text-xs"
                  value={gaitAngle}
                  onChange={(e) => setGaitAngle(e.target.value as PoseFrame["cameraAngle"])}
                >
                  <option value="side">Stationary Side Profile</option>
                  <option value="handheld_selfie">Handheld Selfie (Unsupported)</option>
                  <option value="front">Front View (Unsupported)</option>
                </select>
              </label>
              <label className="space-y-1 text-[0.6875rem] text-muted-foreground">
                <span>Capture Frame Rate</span>
                <select
                  aria-label="Gait capture frame rate"
                  className="engine-select w-full text-xs"
                  value={String(gaitFps)}
                  onChange={(e) => setGaitFps(Number(e.target.value))}
                >
                  <option value="30">30 fps</option>
                  <option value="60">60 fps</option>
                </select>
              </label>
            </div>

            {!gaitObservation.supported ? (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                {gaitObservation.reasonIfUnsupported}
              </div>
            ) : (
              <div className="space-y-1.5 rounded-md border border-border p-3 text-xs">
                {gaitObservation.observations.map((o, i) => (
                  <div key={i}>{o}</div>
                ))}
                <div className="text-muted-foreground">{gaitObservation.limitations[0]}</div>
              </div>
            )}

            <div className="rounded-md border border-border bg-secondary/20 p-3 text-xs">
              <div className="font-medium text-foreground">
                Jump Flight-Time Estimator: {jumpResult.estimatedHeightCm !== null ? `${jumpResult.estimatedHeightCm} cm` : "Withheld"}
              </div>
              <div className="mt-0.5 text-muted-foreground">{jumpResult.note}</div>
            </div>
          </div>
        </div>
      ) : null}

      {/* SECTION 3: AI GYM & EQUIPMENT SCANNER LINKED TO PROMPT 01 PROFILES */}
      {section === "scanner" ? (
        <div className="engine-card space-y-4 p-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Dumbbell className="size-4 text-primary" />
              <span>AI Gym & Equipment Scanner + QR/NFC Tag Parser</span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Parse StrideForge equipment QR/NFC tags or confirm visible gym gear below to save an active equipment profile in Prompt 01.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              aria-label="Equipment QR or NFC tag payload"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              className="engine-select flex-1 text-xs"
              placeholder="strideforge://equip/dumbbells+kettlebell"
            />
            <Button size="sm" variant="outline" onClick={handleParseQrTag}>
              <QrCode className="mr-1.5 size-3.5" /> Parse Tag
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {EQUIPMENT_RECOGNITION_CATALOG.map((item) => {
              const checked = confirmedEquipIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-md border p-2.5 text-xs",
                    checked ? "border-primary bg-primary/10" : "border-border bg-secondary/20",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setConfirmedEquipIds((prev) =>
                        prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id],
                      )
                    }
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium text-foreground">{item.label}</div>
                    <div className="text-[0.6875rem] text-muted-foreground">{item.starterNote}</div>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <input
              type="text"
              aria-label="New equipment profile name"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              className="engine-select min-w-[200px] text-xs"
              placeholder="Profile name"
            />
            <Button onClick={handleSaveScannedEquipmentProfile}>
              Confirm & Activate Equipment Profile ({confirmedEquipIds.length} items)
            </Button>
          </div>
        </div>
      ) : null}

      {/* SECTION 4: PRO VIDEO ANALYSIS (ANNOTATIONS, COMPARISON GUARD) & TRAINER SUBMISSIONS */}
      {section === "pro_trainer" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Non-Destructive Annotations & Side-by-Side Comparability Guard */}
          <div className="engine-card space-y-3 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Pencil className="size-4 text-primary" />
              <span>Non-Destructive Video Annotations & Historical Comparison</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Annotation drawing tool"
                className="engine-select text-xs"
                value={annTool}
                onChange={(e) => setAnnTool(e.target.value as VideoAnnotationTool)}
              >
                <option value="angle">Angle Tool (3-pt)</option>
                <option value="line">Reference Line</option>
                <option value="arrow">Cue Arrow</option>
                <option value="circle">Joint Circle</option>
                <option value="text">Text Note</option>
              </select>
              <input
                type="text"
                aria-label="Annotation label"
                value={annLabel}
                onChange={(e) => setAnnLabel(e.target.value)}
                className="engine-select flex-1 text-xs"
              />
              <Button
                size="sm"
                onClick={() => {
                  const ann = createVideoAnnotation({
                    mediaId: activeReport?.id ?? "pose-seed-squat-5",
                    tool: annTool,
                    startSec: Math.round((frameIdx * 0.12) * 10) / 10,
                    points: [
                      { x: 0.38, y: 0.56 },
                      { x: 0.58, y: 0.69 },
                      { x: 0.49, y: 0.88 },
                    ],
                    label: annLabel,
                  });
                  addVideoAnnotation(ann);
                  toast.success("Annotation saved non-destructively (source video untouched).");
                }}
              >
                Add Annotation
              </Button>
            </div>

            <div className="space-y-1.5">
              {videoAnnotations.slice(0, 5).map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded border border-border px-2.5 py-1.5 text-xs">
                  <span>
                    <span className="font-mono text-primary">{a.tool}</span> · {a.startSec}s · {a.label}
                    {a.measuredAngleDeg ? ` (${a.measuredAngleDeg}°)` : ""}
                  </span>
                  <button
                    type="button"
                    className="text-[0.6875rem] text-destructive"
                    onClick={() => deleteVideoAnnotation(a.id)}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>

            {/* Historical Comparability Guard */}
            <div className="space-y-2 border-t border-border pt-3 text-xs">
              <div className="font-semibold">Side-by-Side Historical Comparability Guard</div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Comparison clip B angle"
                  className="engine-select text-xs"
                  value={compareRightAngle}
                  onChange={(e) => setCompareRightAngle(e.target.value as PoseFrame["cameraAngle"])}
                >
                  <option value="side">Clip B: Side View (Matches A)</option>
                  <option value="front">Clip B: Front View (Mismatch)</option>
                  <option value="diagonal_45">Clip B: 45° View (Mismatch)</option>
                </select>
                <select
                  aria-label="Comparison clip B fps"
                  className="engine-select text-xs"
                  value={String(compareRightFps)}
                  onChange={(e) => setCompareRightFps(Number(e.target.value))}
                >
                  <option value="30">Clip B: 30 fps (Matches A)</option>
                  <option value="60">Clip B: 60 fps (Differs)</option>
                </select>
              </div>
              <div
                className={cn(
                  "rounded-md border p-2.5",
                  comparability.strictlyComparable
                    ? "border-ok/40 bg-ok/10 text-ok"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-200",
                )}
              >
                <div className="font-medium">{comparability.summary}</div>
                {comparability.warnings.map((w, i) => (
                  <div key={i} className="mt-1 text-[0.6875rem]">• {w}</div>
                ))}
              </div>
            </div>
          </div>

          {/* Authorized Client-to-Trainer Submissions & Timestamped Feedback */}
          <div className="engine-card space-y-3 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <UserCheck className="size-4 text-primary" />
              <span>Authorized Trainer Video Submissions & Feedback</span>
            </div>

            <div className="space-y-2 rounded-md border border-border bg-secondary/20 p-3 text-xs">
              <input
                type="text"
                aria-label="Client submission notes"
                value={submissionNote}
                onChange={(e) => setSubmissionNote(e.target.value)}
                className="engine-select w-full text-xs"
              />
              <label className="flex items-start gap-2 text-[0.6875rem] text-muted-foreground">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I explicitly grant my trainer temporary, revocable view access to this private form clip.
                </span>
              </label>
              <Button
                size="sm"
                onClick={() => {
                  const res = submitTrainerVideo({
                    mediaId: activeReport?.id ?? uid("clip"),
                    exerciseId: selectedExerciseId,
                    exerciseName:
                      EXERCISE_VISION_REGISTRY.find((e) => e.exerciseId === selectedExerciseId)?.displayName ??
                      selectedExerciseId,
                    clientNotes: submissionNote,
                    explicitConsent: consentChecked,
                  });
                  if (!res.ok) {
                    toast.error(res.reason ?? "Consent required.");
                    return;
                  }
                  setConsentChecked(false);
                  toast.success("Submitted to trainer with revocable Media Access Grant.");
                }}
              >
                <Send className="mr-1.5 size-3.5" /> Submit Clip for Form Review
              </Button>
            </div>

            <div className="space-y-2">
              {trainerSubmissions.map((sub) => (
                <div key={sub.id} className="space-y-1.5 rounded-md border border-border p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">{sub.exerciseName}</span>
                    <span className="font-mono text-[0.6875rem] uppercase text-primary">{sub.status}</span>
                  </div>
                  <div className="text-muted-foreground">{sub.clientNotes}</div>
                  {sub.feedbackItems.map((fb) => (
                    <div key={fb.id} className="rounded bg-secondary/40 px-2.5 py-1.5 text-[0.6875rem]">
                      <span className="font-mono text-primary">@{fb.timestampSec}s</span> ({fb.authorRole}): {fb.message}
                    </div>
                  ))}
                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      aria-label={`Reply to ${sub.exerciseName}`}
                      value={feedbackDraft}
                      onChange={(e) => setFeedbackDraft(e.target.value)}
                      placeholder="Add timestamped coaching note or reply..."
                      className="engine-select flex-1 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (!feedbackDraft.trim()) return;
                        addTrainerVideoFeedback(sub.id, {
                          authorId: "coach-demo-1",
                          authorRole: "coach",
                          timestampSec: Math.round((frameIdx * 0.12) * 10) / 10,
                          message: feedbackDraft.trim(),
                        });
                        setFeedbackDraft("");
                        toast.success("Timestamped feedback added.");
                      }}
                    >
                      Add Note
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* SECTION 5: ML MODEL REGISTRY & AI DATA GOVERNANCE */}
      {section === "models" ? (
        <div className="engine-card space-y-3 p-4">
          <div className="text-sm font-semibold">ML Model Registry, Licensing & Privacy Governance</div>
          <div className="grid gap-3 md:grid-cols-2">
            {ML_MODEL_REGISTRY.map((m) => (
              <div key={m.modelId} className="space-y-1.5 rounded-md border border-border bg-secondary/20 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{m.name}</span>
                  <span className="font-mono text-[0.6875rem] text-primary">{m.license}</span>
                </div>
                <div className="font-mono text-[0.6875rem] text-muted-foreground">
                  v{m.version} · {m.approxSizeMb} MB · {m.validationStatus.replace(/_/g, " ")}
                </div>
                <ul className="list-disc space-y-0.5 pl-4 text-[0.6875rem] text-muted-foreground">
                  {m.knownLimitations.map((lim, i) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Privacy guarantee: Private workout videos, progress check-ins, and pose landmarks are NEVER used to train shared AI models without separate opt-in consent.
          </p>
        </div>
      ) : null}
    </div>
  );
}
