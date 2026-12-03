// StrideForge — Prompt 03 Pro Video Analysis Tools, Persistent Non-Destructive Annotations,
// Side-by-Side Comparison, Historical Comparability Guard, Private Progress Journal,
// Trainer Video Submissions & Timestamped Feedback, Practical Assessment Contracts & Media RBAC.

import type { AccountModeRole } from "./foundation";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Persistent Non-Destructive Video Annotations (Section 106)
// ---------------------------------------------------------------------------

export type VideoAnnotationTool =
  | "line"
  | "arrow"
  | "circle"
  | "rect"
  | "angle"
  | "freehand"
  | "text"
  | "path";

export interface VideoAnnotationPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface VideoAnnotation {
  id: string;
  mediaId: string;
  authorId: string;
  tool: VideoAnnotationTool;
  startSec: number;
  endSec: number;
  color: string;
  strokeWidth: number;
  points: VideoAnnotationPoint[];
  label?: string;
  measuredAngleDeg?: number;
  createdAt: string;
}

export function createVideoAnnotation(input: {
  mediaId: string;
  authorId?: string;
  tool: VideoAnnotationTool;
  startSec: number;
  endSec?: number;
  color?: string;
  points: VideoAnnotationPoint[];
  label?: string;
}): VideoAnnotation {
  let measuredAngleDeg: number | undefined;
  if (input.tool === "angle" && input.points.length >= 3) {
    const [a, b, c] = input.points;
    const v1x = a.x - b.x;
    const v1y = a.y - b.y;
    const v2x = c.x - b.x;
    const v2y = c.y - b.y;
    const mag1 = Math.hypot(v1x, v1y);
    const mag2 = Math.hypot(v2x, v2y);
    if (mag1 > 1e-4 && mag2 > 1e-4) {
      const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
      measuredAngleDeg = Math.round(((Math.acos(cos) * 180) / Math.PI) * 10) / 10;
    }
  }

  return {
    id: uid("ann"),
    mediaId: input.mediaId,
    authorId: input.authorId ?? "local-athlete",
    tool: input.tool,
    startSec: Math.max(0, Math.round(input.startSec * 100) / 100),
    endSec: Math.max(input.startSec + 0.5, Math.round((input.endSec ?? input.startSec + 3) * 100) / 100),
    color: input.color ?? "#F59E0B",
    strokeWidth: 2,
    points: input.points,
    label: input.label?.trim() || undefined,
    measuredAngleDeg,
    createdAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 2. Side-by-Side Comparison & Historical Comparability Guard (Sections 107–109)
// ---------------------------------------------------------------------------

export interface VideoComparisonMetadata {
  mediaId: string;
  label: string;
  capturedAt: string;
  exerciseId?: string;
  cameraAngle: "side" | "front" | "diagonal_45" | "handheld_selfie";
  fps: number;
  modelVersion?: string;
  calibrated?: boolean;
  avgRomDeg?: number;
  repCount?: number;
}

export interface VideoComparisonSession {
  id: string;
  title: string;
  left: VideoComparisonMetadata;
  right: VideoComparisonMetadata;
  syncMode: "synchronized" | "independent";
  rightOffsetMs: number;
  layout: "side_by_side" | "stacked" | "opacity_overlay";
  notes: string;
  createdAt: string;
}

export interface HistoricalComparabilityCheck {
  strictlyComparable: boolean;
  warnings: string[];
  summary: string;
}

export function checkHistoricalComparability(
  a: VideoComparisonMetadata,
  b: VideoComparisonMetadata,
): HistoricalComparabilityCheck {
  const warnings: string[] = [];

  if (a.exerciseId && b.exerciseId && a.exerciseId !== b.exerciseId) {
    warnings.push(`Different exercises compared (${a.exerciseId} vs ${b.exerciseId}).`);
  }
  if (a.cameraAngle !== b.cameraAngle) {
    warnings.push(
      `Camera angle differs (${a.cameraAngle} vs ${b.cameraAngle}) — 2D joint angle deltas may reflect perspective change rather than form change.`,
    );
  }
  if (Math.abs(a.fps - b.fps) >= 15) {
    warnings.push(`Frame rate differs significantly (${a.fps} fps vs ${b.fps} fps).`);
  }
  if (a.modelVersion && b.modelVersion && a.modelVersion !== b.modelVersion) {
    warnings.push(`Pose model versions differ (${a.modelVersion} vs ${b.modelVersion}).`);
  }
  if (Boolean(a.calibrated) !== Boolean(b.calibrated)) {
    warnings.push("Only one clip is calibrated — do not compare physical velocity across uncalibrated footage.");
  }

  return {
    strictlyComparable: warnings.length === 0,
    warnings,
    summary:
      warnings.length === 0
        ? "Clips match camera angle, frame rate, and model version for clean side-by-side trend review."
        : `${warnings.length} comparability caution(s) detected — interpret visual deltas carefully.`,
  };
}

// ---------------------------------------------------------------------------
// 3. Private Progress Photography & Video Journal (Section 110 — Zero Appearance Scoring)
// ---------------------------------------------------------------------------

export interface ProgressMediaEntry {
  id: string;
  mediaId?: string;
  kind: "photo" | "video";
  capturedAt: string;
  poseNote: string;
  linkedWeightKg?: number;
  linkedWorkoutSessionId?: string;
  privateOnly: true;
  appearanceScoringDisabled: true;
}

// ---------------------------------------------------------------------------
// 4. Trainer Video Submissions, Timestamped Feedback & Practical Assessment Contracts (Sections 111–116)
// ---------------------------------------------------------------------------

export interface TrainerVideoFeedbackItem {
  id: string;
  authorId: string;
  authorRole: "coach" | "athlete";
  timestampSec: number;
  message: string;
  annotationIds?: string[];
  correctionDemoMediaId?: string;
  createdAt: string;
}

export interface TrainerVideoSubmission {
  id: string;
  clientId: string;
  trainerId: string;
  mediaId: string;
  exerciseId: string;
  exerciseName: string;
  explicitClientConsentGranted: boolean;
  consentGrantId: string;
  status: "submitted" | "reviewed" | "needs_revision" | "revoked";
  clientNotes: string;
  feedbackItems: TrainerVideoFeedbackItem[];
  submittedAt: string;
}

export interface PracticalAssessmentVideoContract {
  assessmentId: string;
  candidateUserId: string;
  moduleRef: string;
  requiredExerciseIds: string[];
  submittedMediaIds: string[];
  reviewerUserId?: string;
  rubricStatus: "draft" | "submitted_for_review" | "reviewed";
  certificationDisclaimer: "Video submission supports trainer skill review and does not grant accredited certification.";
}

// ---------------------------------------------------------------------------
// 5. Media Access Authorization & Privacy Governance (Sections 28, 120–125)
// ---------------------------------------------------------------------------

export interface MediaAccessGrant {
  id: string;
  mediaId: string;
  ownerId: string;
  granteeId: string;
  granteeRole: "coach" | "reviewer" | "shared_link";
  purpose: "form_review" | "practical_assessment" | "private_share";
  expiresAtIso?: string;
  revokedAtIso?: string;
  createdAtIso: string;
}

export function canAccessMediaAsset(params: {
  assetOwnerId: string;
  mediaId: string;
  requesterId: string;
  requesterRole: AccountModeRole;
  grants: MediaAccessGrant[];
  nowMs?: number;
}): { allowed: boolean; reason: string } {
  const now = params.nowMs ?? Date.now();
  if (!params.requesterId.trim()) {
    return { allowed: false, reason: "Unauthenticated caller cannot access private media." };
  }
  if (params.requesterId === params.assetOwnerId) {
    return { allowed: true, reason: "Owner access granted." };
  }
  if (params.requesterRole === "support") {
    return { allowed: false, reason: "Support accounts have no default access to private user media." };
  }

  const matching = params.grants.find(
    (g) => g.mediaId === params.mediaId && g.ownerId === params.assetOwnerId && g.granteeId === params.requesterId,
  );
  if (!matching) {
    return { allowed: false, reason: "No explicit media consent grant found for requester." };
  }
  if (matching.revokedAtIso) {
    return { allowed: false, reason: "Media consent grant has been revoked by owner." };
  }
  if (matching.expiresAtIso && Date.parse(matching.expiresAtIso) <= now) {
    return { allowed: false, reason: "Media consent grant has expired." };
  }
  return { allowed: true, reason: `Explicit media consent verified (${matching.purpose}).` };
}

export function createMediaAccessGrant(input: {
  mediaId: string;
  ownerId: string;
  granteeId: string;
  granteeRole: MediaAccessGrant["granteeRole"];
  purpose: MediaAccessGrant["purpose"];
  ttlHours?: number;
}): MediaAccessGrant {
  const now = Date.now();
  return {
    id: uid("mgrant"),
    mediaId: input.mediaId,
    ownerId: input.ownerId,
    granteeId: input.granteeId,
    granteeRole: input.granteeRole,
    purpose: input.purpose,
    expiresAtIso:
      input.ttlHours && input.ttlHours > 0
        ? new Date(now + input.ttlHours * 3_600_000).toISOString()
        : undefined,
    createdAtIso: new Date(now).toISOString(),
  };
}
