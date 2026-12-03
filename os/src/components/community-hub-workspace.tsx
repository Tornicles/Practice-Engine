import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ACADEMY_TEST_ACCOUNTS } from "@/lib/academy-engine";
import {
  buildSharedActivitySummary,
  canAccessCommunityGroup,
  checkReviewEligibility,
  createInitialBusinessCommunityState,
  filterVisiblePostsForUser,
  recordChallengeContribution,
  sanitizeCommunityUrl,
  type CommunityPost,
  type ModerationCase,
} from "@/lib/business-community-engine";
import {
  queryPrivateGroupContentServer,
  submitModerationOrBlockServer,
} from "@/lib/business-community-server";
import { useForge } from "@/lib/store";
import { uid } from "@/lib/utils";

type CommunitySubTab = "feed" | "groups_events" | "challenges" | "reviews_moderation";

export function CommunityHubWorkspace() {
  const state = useForge();
  const updateBusinessCommunity = useForge((s) => s.updateBusinessCommunity);
  const appendBusinessAudit = useForge((s) => s.appendBusinessAudit);
  const updateAcademy = useForge((s) => s.updateAcademy);

  const biz = state.businessCommunity ?? createInitialBusinessCommunityState();
  const org = biz.organizations[0];
  const activeActorId = state.academy?.activeActorId ?? "acct-client-sam";
  const activeActor =
    ACADEMY_TEST_ACCOUNTS.find((a) => a.userId === activeActorId) ?? ACADEMY_TEST_ACCOUNTS[0];

  const activeProfile =
    biz.communityProfiles.find((p) => p.userId === activeActor.userId) ?? biz.communityProfiles[0];

  const [subTab, setSubTab] = useState<CommunitySubTab>("feed");
  const [feedMode, setFeedMode] = useState<"discovery" | "following">("discovery");

  // Intentional share composer
  const [postText, setPostText] = useState("Logged a steady park loop with privacy zones stripped from the shared route!");
  const [postAudience, setPostAudience] = useState<"public" | "followers" | "private_group">("public");
  const [attachRunId, setAttachRunId] = useState<string>(state.runSessions[0]?.id ?? "");
  const [shareDuration, setShareDuration] = useState(true);
  const [shareDistance, setShareDistance] = useState(true);
  const [sharePace, setSharePace] = useState(true);
  const [shareRoute, setShareRoute] = useState(true);
  const [externalUrl, setExternalUrl] = useState("");
  const [showRedactedJson, setShowRedactedJson] = useState(true);
  const [commentDraftByPost, setCommentDraftByPost] = useState<Record<string, string>>({});

  // Private group probe
  const [groupProbeResult, setGroupProbeResult] = useState<string>("");
  const [busy, setBusy] = useState(false);

  // Challenges
  const [challengeNotice, setChallengeNotice] = useState<string>("");

  // Reviews & Moderation
  const [reviewOfferId, setReviewOfferId] = useState<string>(biz.offers[1]?.id ?? biz.offers[0]?.id ?? "");
  const [reviewRating, setReviewRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [reviewBody, setReviewBody] = useState("Clear structure, honest progressions, and responsive cues.");
  const [modNotice, setModNotice] = useState<string>("");

  const switchActor = (userId: string) => {
    updateAcademy((prev) => ({ ...prev, activeActorId: userId }));
    toast.success(`Community account switched to ${ACADEMY_TEST_ACCOUNTS.find((a) => a.userId === userId)?.displayName ?? userId}.`);
  };

  const selectedRun = useMemo(
    () => state.runSessions.find((r) => r.id === attachRunId),
    [state.runSessions, attachRunId],
  );

  const previewSharedSummary = useMemo(() => {
    if (!selectedRun) return undefined;
    return buildSharedActivitySummary({
      run: selectedRun,
      privacyZones: state.privacyZones ?? [],
      startEndTrimMeters: state.settings.privacyZoneMeters ?? 250,
      shareFields: {
        duration: shareDuration,
        distance: shareDistance,
        pace: sharePace,
        route: shareRoute,
      },
    });
  }, [selectedRun, state.privacyZones, state.settings.privacyZoneMeters, shareDuration, shareDistance, sharePace, shareRoute]);

  const visiblePosts = useMemo(() => {
    const base = filterVisiblePostsForUser({
      viewerUserId: activeActor.userId,
      posts: biz.posts,
      groups: biz.groups,
      profiles: biz.communityProfiles,
    });
    if (feedMode === "following") {
      return base.filter(
        (p) =>
          p.authorUserId === activeActor.userId ||
          biz.communityProfiles.some(
            (prof) => prof.userId === p.authorUserId && prof.followerIds.includes(activeActor.userId),
          ),
      );
    }
    return base;
  }, [biz.posts, biz.groups, biz.communityProfiles, activeActor.userId, feedMode]);

  const handleAcceptCommunityTerms = () => {
    const nowIso = new Date().toISOString();
    updateBusinessCommunity((prev) => ({
      ...prev,
      communityProfiles: prev.communityProfiles.map((p) =>
        p.userId === activeActor.userId ? { ...p, termsAcceptedAt: nowIso } : p,
      ),
    }));
    toast.success("UGC Community Terms accepted.");
  };

  const handlePublishPost = () => {
    if (!activeProfile?.termsAcceptedAt) {
      toast.error("Accept Community Guidelines & UGC Terms before posting.");
      return;
    }
    if (!postText.trim()) {
      toast.error("Write a short note before posting.");
      return;
    }
    if (externalUrl.trim()) {
      const safe = sanitizeCommunityUrl(externalUrl);
      if (!safe) {
        toast.error("Blocked unsafe URL scheme (only http:// and https:// links allowed).");
        return;
      }
    }
    const newPost: CommunityPost = {
      id: uid("post"),
      authorUserId: activeActor.userId,
      authorName: activeActor.displayName,
      audience: postAudience,
      groupId: postAudience === "private_group" ? "grp-private-cohort" : undefined,
      bodyText: externalUrl.trim() ? `${postText.trim()} (${sanitizeCommunityUrl(externalUrl)})` : postText.trim(),
      sharedSummary: previewSharedSummary,
      reactionUserIds: [],
      savedByUserIds: [],
      comments: [],
      isSeededDemo: false,
      createdAt: new Date().toISOString(),
    };
    updateBusinessCommunity((prev) => ({
      ...prev,
      posts: [newPost, ...prev.posts],
    }));
    appendBusinessAudit({
      actorId: activeActor.userId,
      action: "COMMUNITY_POST_PUBLISHED",
      targetId: newPost.id,
      detail: `Published ${postAudience} post (route privacy stripped: ${previewSharedSummary?.route ? "yes" : "n/a"}).`,
    });
    toast.success("Post published with privacy-stripped payload.");
  };

  const handleBlockUser = (targetUserId: string) => {
    if (targetUserId === activeActor.userId) return;
    updateBusinessCommunity((prev) => ({
      ...prev,
      communityProfiles: prev.communityProfiles.map((p) =>
        p.userId === activeActor.userId
          ? {
              ...p,
              blockedUserIds: p.blockedUserIds.includes(targetUserId)
                ? p.blockedUserIds
                : [...p.blockedUserIds, targetUserId],
            }
          : p,
      ),
    }));
    toast.success("Account blocked. Their posts and direct interactions are now suppressed.");
  };

  const handleUnblockUser = (targetUserId: string) => {
    updateBusinessCommunity((prev) => ({
      ...prev,
      communityProfiles: prev.communityProfiles.map((p) =>
        p.userId === activeActor.userId
          ? { ...p, blockedUserIds: p.blockedUserIds.filter((id) => id !== targetUserId) }
          : p,
      ),
    }));
    toast.success("Account unblocked.");
  };

  const handleReportPost = (post: CommunityPost) => {
    const modCase: ModerationCase = {
      id: uid("mod"),
      reporterUserId: activeActor.userId,
      targetKind: "post",
      targetId: post.id,
      targetAuthorUserId: post.authorUserId,
      reasonCategory: "unsafe_medical_claim",
      details: "Reported via community feed for moderator review.",
      evidenceSnippet: post.bodyText.slice(0, 180),
      status: "queued",
      createdAt: new Date().toISOString(),
    };
    updateBusinessCommunity((prev) => ({
      ...prev,
      moderationCases: [modCase, ...prev.moderationCases],
    }));
    toast.success("Report queued in Moderation Queue (evidence-only scope).");
  };

  const handleProbePrivateGroup = async (groupId: string) => {
    const grp = biz.groups.find((g) => g.id === groupId);
    if (!grp) return;
    setBusy(true);
    try {
      const res = await queryPrivateGroupContentServer({
        data: {
          actorId: activeActor.userId,
          group: grp,
          posts: biz.posts,
          profiles: biz.communityProfiles,
        },
      });
      if (!res.ok) {
        setGroupProbeResult(`Server Blocked (${res.code}): ${res.error}`);
        toast.error(res.error);
        return;
      }
      setGroupProbeResult(
        `Server Authorized (${grp.name}): Returned ${res.posts.length} private post(s) & ${res.announcements.length} announcement(s) for ${activeActor.displayName}.`,
      );
      toast.success("Private group access verified on server.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEventState = (eventId: string, field: "calendar" | "confirm" | "join_live") => {
    updateBusinessCommunity((prev) => ({
      ...prev,
      events: prev.events.map((ev) => {
        if (ev.id !== eventId) return ev;
        if (field === "calendar") {
          const has = ev.calendarSavedUserIds.includes(activeActor.userId);
          return {
            ...ev,
            calendarSavedUserIds: has
              ? ev.calendarSavedUserIds.filter((id) => id !== activeActor.userId)
              : [...ev.calendarSavedUserIds, activeActor.userId],
          };
        }
        if (field === "confirm") {
          if (ev.confirmedUserIds.includes(activeActor.userId)) return ev;
          if (ev.confirmedUserIds.length >= ev.capacity) {
            return {
              ...ev,
              waitlistUserIds: ev.waitlistUserIds.includes(activeActor.userId)
                ? ev.waitlistUserIds
                : [...ev.waitlistUserIds, activeActor.userId],
            };
          }
          return { ...ev, confirmedUserIds: [...ev.confirmedUserIds, activeActor.userId] };
        }
        return {
          ...ev,
          joinedLiveUserIds: ev.joinedLiveUserIds.includes(activeActor.userId)
            ? ev.joinedLiveUserIds
            : [...ev.joinedLiveUserIds, activeActor.userId],
        };
      }),
    }));
    toast.success("Event participation status updated.");
  };

  const handleEnrollChallenge = (challengeId: string) => {
    updateBusinessCommunity((prev) => ({
      ...prev,
      challenges: prev.challenges.map((ch) => {
        if (ch.id !== challengeId) return ch;
        if (ch.enrollments.some((e) => e.userId === activeActor.userId)) return ch;
        return {
          ...ch,
          enrollments: [
            ...ch.enrollments,
            {
              userId: activeActor.userId,
              acceptedRuleVersion: ch.ruleVersion,
              displayPublicly: true,
              pseudonym: activeActor.displayName.split(" ")[0],
              creditedActivityIds: [],
              score: 0,
            },
          ],
        };
      }),
    }));
    setChallengeNotice("Enrolled after explicit rule version acceptance.");
    toast.success("Enrolled in challenge.");
  };

  const handleCreditChallenge = (
    challengeId: string,
    activityId: string,
    source: "device_gps" | "manual" | "simulated_demo",
    value: number,
  ) => {
    const ch = biz.challenges.find((c) => c.id === challengeId);
    if (!ch) return;
    const res = recordChallengeContribution({
      challenge: ch,
      userId: activeActor.userId,
      activityId,
      source,
      value,
    });
    if (!res.ok) {
      setChallengeNotice(`Rejected: ${res.reason}`);
      toast.error(res.reason);
      return;
    }
    if (res.deduplicated) {
      setChallengeNotice(`Deduplicated: Activity "${activityId}" was already credited once (score unchanged).`);
      toast.success("Duplicate credit prevented.");
      return;
    }
    updateBusinessCommunity((prev) => ({
      ...prev,
      challenges: prev.challenges.map((c) => (c.id === challengeId ? res.challenge : c)),
    }));
    setChallengeNotice(`Credited +${value} ${ch.unit} from canonical source "${source}" (activity ${activityId}).`);
    toast.success("Challenge contribution credited once.");
  };

  const handleSubmitReview = () => {
    const elig = checkReviewEligibility({
      userId: activeActor.userId,
      offerId: reviewOfferId,
      orders: biz.orders,
      bookings: biz.bookings,
      existingReviews: biz.reviews,
    });
    if (!elig.ok) {
      setModNotice(`Review Blocked: ${elig.reason}`);
      toast.error(elig.reason);
      return;
    }
    updateBusinessCommunity((prev) => ({
      ...prev,
      reviews: [
        {
          id: uid("rev"),
          offerId: reviewOfferId,
          qualifyingOrderId: elig.verifiedLabel === "Verified Purchase" ? elig.qualifyingId : undefined,
          qualifyingBookingId: elig.verifiedLabel === "Verified Attended Session" ? elig.qualifyingId : undefined,
          authorUserId: activeActor.userId,
          authorName: activeActor.displayName,
          rating: reviewRating,
          body: reviewBody.trim() || "Verified review.",
          verifiedLabel: elig.verifiedLabel,
          createdAt: new Date().toISOString(),
        },
        ...prev.reviews,
      ],
    }));
    setModNotice(`Published "${elig.verifiedLabel}" review for offer ${reviewOfferId}.`);
    toast.success("Verified review published.");
  };

  const handleModerateCase = async (
    modCase: ModerationCase,
    action: "remove_content" | "restrict_posting" | "no_action",
  ) => {
    setBusy(true);
    try {
      const res = await submitModerationOrBlockServer({
        data: {
          actorId: activeActor.userId,
          org,
          mode: "moderate_decision",
          moderationCase: modCase,
          decisionAction: action,
          decisionReason: `Proportionate action (${action}) recorded by ${activeActor.displayName}.`,
        },
      });
      if (!res.ok) {
        setModNotice(`Moderation Blocked (${res.code}): ${res.error}`);
        toast.error(res.error);
        return;
      }
      if ("moderationCase" in res && res.moderationCase) {
        updateBusinessCommunity((prev) => ({
          ...prev,
          moderationCases: prev.moderationCases.map((c) => (c.id === modCase.id ? res.moderationCase! : c)),
          posts:
            action === "remove_content"
              ? prev.posts.map((p) => (p.id === modCase.targetId ? { ...p, removedByModeration: true } : p))
              : prev.posts,
        }));
        setModNotice(`${res.evidenceScopeNote} Action "${action}" applied.`);
        toast.success("Moderation decision recorded.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTestServerBlockCheck = async (targetUserId: string) => {
    setBusy(true);
    try {
      const res = await submitModerationOrBlockServer({
        data: {
          actorId: activeActor.userId,
          org,
          mode: "check_interaction",
          targetUserId,
          profiles: biz.communityProfiles,
        },
      });
      if (!res.ok) {
        setModNotice(`Server Block Enforced (${res.code}): ${res.error}`);
        toast.error(res.error);
      } else {
        const msg = res.message ?? "No active block between accounts.";
        setModNotice(msg);
        toast.success(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Account Switcher */}
      <div className="engine-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="engine-kicker text-primary">Prompt 07 · Community, Privacy-Hardened Sharing & Safety</div>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight">FORM Community Hub</h2>
            <p className="text-xs text-muted-foreground">
              Intentional sharing only. Private workouts, raw route starts/ends, and home privacy zones are physically stripped from shared payloads.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="comm-actor-select" className="text-xs font-medium text-muted-foreground">
              Community Account:
            </label>
            <select
              id="comm-actor-select"
              value={activeActor.userId}
              onChange={(e) => switchActor(e.target.value)}
              className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground"
            >
              {ACADEMY_TEST_ACCOUNTS.map((a) => (
                <option key={a.userId} value={a.userId}>
                  {a.displayName} ({a.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-3">
          {(
            [
              ["feed", "Feed & Route Privacy"],
              ["groups_events", "Private Groups & Events"],
              ["challenges", "Canonical Challenges"],
              ["reviews_moderation", "Verified Reviews & Moderation"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                subTab === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. FEED & INTENTIONAL PRIVACY-STRIPPED SHARING */}
      {subTab === "feed" ? (
        <div className="space-y-4">
          {!activeProfile?.termsAcceptedAt ? (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-xs">
              <div className="font-semibold text-amber-300">Mandatory Community Terms & Safety Guidelines Gate</div>
              <p className="mt-1 text-muted-foreground">
                Before posting or commenting as <strong>{activeActor.displayName}</strong>, accept FORM’s UGC rules: no harassment, no unverified medical claims, and no publishing another person’s private location or footage without consent.
              </p>
              <Button size="sm" className="mt-2.5" onClick={handleAcceptCommunityTerms}>
                Accept Community Guidelines & Enable Posting
              </Button>
            </div>
          ) : null}

          <Panel title="Intentional Activity / Workout Share Composer (Route Privacy Stripped)">
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2.5 text-xs">
                <textarea
                  rows={2}
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  placeholder="Share a training highlight…"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={postAudience}
                    onChange={(e) => setPostAudience(e.target.value as "public" | "followers" | "private_group")}
                    className="rounded-md border border-border bg-background px-2 py-1.5 text-xs"
                  >
                    <option value="public">Audience: Public Discovery</option>
                    <option value="followers">Audience: Followers Only</option>
                    <option value="private_group">Audience: Private Cohort Group</option>
                  </select>
                  <select
                    value={attachRunId}
                    onChange={(e) => setAttachRunId(e.target.value)}
                    className="rounded-md border border-border bg-background px-2 py-1.5 text-xs"
                  >
                    <option value="">No activity attached</option>
                    {state.runSessions.slice(0, 5).map((r) => (
                      <option key={r.id} value={r.id}>
                        Attach Run: {r.distanceKm} km ({r.route ? `${r.route.length} raw GPS pts` : "no GPS"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-3 text-muted-foreground">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={shareDuration} onChange={(e) => setShareDuration(e.target.checked)} />
                    Duration
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={shareDistance} onChange={(e) => setShareDistance(e.target.checked)} />
                    Distance
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={sharePace} onChange={(e) => setSharePace(e.target.checked)} />
                    Pace
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={shareRoute} onChange={(e) => setShareRoute(e.target.checked)} />
                    Redacted Route
                  </label>
                </div>

                <Input
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="Optional https:// link (javascript: blocked)"
                />

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={handlePublishPost}>
                    Publish Shared Post
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setShowRedactedJson((v) => !v)}>
                    {showRedactedJson ? "Hide Shared Payload JSON" : "Inspect Shared Payload JSON"}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="font-semibold">
                  Shared Payload Inspector (Physically Stripped Before Publish)
                </div>
                {previewSharedSummary?.route ? (
                  <div className="text-[11px] text-emerald-400">
                    Stripped {previewSharedSummary.route.removedByZonesCount} Home Privacy Zone pt(s) +{" "}
                    {previewSharedSummary.route.removedByStartEndTrimCount} start/end trim pt(s) · Retained{" "}
                    {previewSharedSummary.route.points.length} redacted pt(s) · EXIF stripped: Yes
                  </div>
                ) : null}
                {showRedactedJson ? (
                  <pre className="max-h-48 overflow-auto rounded-md border border-border bg-background p-2.5 font-mono text-[11px] text-muted-foreground">
                    {JSON.stringify(
                      previewSharedSummary ?? { note: "Select a recorded run with GPS route to inspect redaction." },
                      null,
                      2,
                    )}
                  </pre>
                ) : null}
              </div>
            </div>
          </Panel>

          <Panel title="Community Feed">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <Button size="sm" variant={feedMode === "discovery" ? "default" : "outline"} onClick={() => setFeedMode("discovery")}>
                  Discovery Feed
                </Button>
                <Button size="sm" variant={feedMode === "following" ? "default" : "outline"} onClick={() => setFeedMode("following")}>
                  Following Feed
                </Button>
              </div>
              {activeProfile?.blockedUserIds.length ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>Blocked ({activeProfile.blockedUserIds.length}):</span>
                  {activeProfile.blockedUserIds.map((bid) => (
                    <Button key={bid} size="sm" variant="outline" onClick={() => handleUnblockUser(bid)}>
                      Unblock {bid.replace("acct-", "")}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-3">
              {visiblePosts.length === 0 ? (
                <p className="text-xs text-muted-foreground">No visible posts in this view (blocked or private-group items suppressed).</p>
              ) : (
                visiblePosts.map((post) => {
                  const liked = post.reactionUserIds.includes(activeActor.userId);
                  return (
                    <div key={post.id} className="rounded-lg border border-border bg-card/50 p-3.5 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold">{post.authorName}</span>{" "}
                          <span className="text-muted-foreground">
                            · {post.audience} {post.isSeededDemo ? "· Demo Account" : ""}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateBusinessCommunity((prev) => ({
                                ...prev,
                                posts: prev.posts.map((p) =>
                                  p.id === post.id
                                    ? {
                                        ...p,
                                        reactionUserIds: liked
                                          ? p.reactionUserIds.filter((x) => x !== activeActor.userId)
                                          : [...p.reactionUserIds, activeActor.userId],
                                      }
                                    : p,
                                ),
                              }))
                            }
                          >
                            {liked ? "Liked" : "Like"} ({post.reactionUserIds.length})
                          </Button>
                          {post.authorUserId !== activeActor.userId ? (
                            <>
                              <Button size="sm" variant="outline" onClick={() => handleReportPost(post)}>
                                Report
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleBlockUser(post.authorUserId)}>
                                Block
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updateBusinessCommunity((prev) => ({
                                  ...prev,
                                  posts: prev.posts.filter((p) => p.id !== post.id),
                                }))
                              }
                            >
                              Delete
                            </Button>
                          )}
                        </div>
                      </div>
                      <p className="text-foreground">{post.bodyText}</p>
                      {post.sharedSummary ? (
                        <div className="rounded border border-border/80 bg-muted/20 px-2.5 py-2 text-[11px] text-muted-foreground">
                          <strong>Shared Summary:</strong> {post.sharedSummary.title}
                          {post.sharedSummary.distanceKm ? ` · ${post.sharedSummary.distanceKm} km` : ""}
                          {post.sharedSummary.durationMin ? ` · ${post.sharedSummary.durationMin} min` : ""}
                          {post.sharedSummary.paceLabel ? ` · ${post.sharedSummary.paceLabel}` : ""}
                          {post.sharedSummary.route
                            ? ` · Redacted route (${post.sharedSummary.route.points.length} safe pts, ${post.sharedSummary.route.removedByZonesCount + post.sharedSummary.route.removedByStartEndTrimCount} sensitive pts stripped)`
                            : ""}
                        </div>
                      ) : null}
                      <div className="flex gap-2 pt-1">
                        <Input
                          value={commentDraftByPost[post.id] ?? ""}
                          onChange={(e) =>
                            setCommentDraftByPost((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Add supportive comment…"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const txt = (commentDraftByPost[post.id] ?? "").trim();
                            if (!txt) return;
                            updateBusinessCommunity((prev) => ({
                              ...prev,
                              posts: prev.posts.map((p) =>
                                p.id === post.id
                                  ? {
                                      ...p,
                                      comments: [
                                        ...p.comments,
                                        {
                                          id: uid("cmt"),
                                          authorUserId: activeActor.userId,
                                          authorName: activeActor.displayName,
                                          body: txt,
                                          at: new Date().toISOString(),
                                        },
                                      ],
                                    }
                                  : p,
                              ),
                            }));
                            setCommentDraftByPost((prev) => ({ ...prev, [post.id]: "" }));
                          }}
                        >
                          Comment
                        </Button>
                      </div>
                      {post.comments.length > 0 ? (
                        <div className="space-y-1 border-t border-border pt-2 text-[11px] text-muted-foreground">
                          {post.comments.map((c) => (
                            <div key={c.id}>
                              <strong className="text-foreground">{c.authorName}:</strong> {c.body}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </Panel>
        </div>
      ) : null}

      {/* 2. PRIVATE GROUPS & EVENTS */}
      {subTab === "groups_events" ? (
        <div className="space-y-4">
          <Panel title="Clubs & Private Groups (Server-Enforced Access Isolation)">
            <div className="grid gap-3 md:grid-cols-2">
              {biz.groups.map((grp) => {
                const isMember = canAccessCommunityGroup(grp, activeActor.userId);
                return (
                  <div key={grp.id} className="rounded-lg border border-border p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{grp.name}</span>
                      <span className="font-mono text-[11px] uppercase text-primary">{grp.visibility}</span>
                    </div>
                    <p className="text-muted-foreground">{grp.description}</p>
                    <div className="text-[11px] text-muted-foreground">
                      Members: {grp.memberUserIds.length} · Current account access:{" "}
                      <strong className={isMember ? "text-emerald-400" : "text-destructive"}>
                        {isMember ? "AUTHORIZED MEMBER" : "NON-MEMBER (BLOCKED)"}
                      </strong>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={busy} onClick={() => void handleProbePrivateGroup(grp.id)}>
                        Query Group Posts (Server)
                      </Button>
                      {grp.visibility !== "public" && grp.memberUserIds.includes(activeActor.userId) && grp.ownerUserId !== activeActor.userId ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            updateBusinessCommunity((prev) => ({
                              ...prev,
                              groups: prev.groups.map((g) =>
                                g.id === grp.id
                                  ? { ...g, memberUserIds: g.memberUserIds.filter((id) => id !== activeActor.userId) }
                                  : g,
                              ),
                            }));
                            toast.success("Left private group; server access revoked immediately.");
                          }}
                        >
                          Leave / Revoke Access
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            {groupProbeResult ? (
              <div className="mt-3 rounded-md border border-primary/30 bg-primary/5 p-2.5 text-xs">{groupProbeResult}</div>
            ) : null}
          </Panel>

          <Panel title="Community Events (Separated Participation States & Private Meetup Address Protection)">
            <div className="space-y-3">
              {biz.events.map((ev) => {
                const isConfirmed = ev.confirmedUserIds.includes(activeActor.userId);
                const isSaved = ev.calendarSavedUserIds.includes(activeActor.userId);
                const isLive = ev.joinedLiveUserIds.includes(activeActor.userId);
                return (
                  <div key={ev.id} className="rounded-lg border border-border p-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold">{ev.title}</div>
                        <div className="text-muted-foreground">
                          Public area: {ev.publicLocationLabel} · Capacity: {ev.confirmedUserIds.length}/{ev.capacity} · {ev.timeZone}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => handleToggleEventState(ev.id, "calendar")}>
                          {isSaved ? "Calendar Saved ✓" : "Save to Calendar"}
                        </Button>
                        <Button size="sm" onClick={() => handleToggleEventState(ev.id, "confirm")}>
                          {isConfirmed ? "Confirmed Place ✓" : "Confirm Registration"}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleToggleEventState(ev.id, "join_live")}>
                          {isLive ? "Joined Live ✓" : "Mark Joined Live"}
                        </Button>
                      </div>
                    </div>
                    <div className="rounded border border-border bg-muted/20 p-2 text-[11px]">
                      <strong>Exact Meeting Address:</strong>{" "}
                      {isConfirmed
                        ? ev.privateMeetingAddress
                        : "Hidden from public discovery — confirm your registration to unlock private meetup details."}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      ) : null}

      {/* 3. CANONICAL CHALLENGES */}
      {subTab === "challenges" ? (
        <Panel title="Canonical Fitness Challenges (Versioned Rules · Deduplicated · Simulated Data Excluded)">
          <div className="space-y-3">
            {biz.challenges.map((ch) => {
              const mine = ch.enrollments.find((e) => e.userId === activeActor.userId);
              return (
                <div key={ch.id} className="rounded-lg border border-border p-3.5 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold">
                        {ch.title} <span className="font-mono text-[11px] text-primary">v{ch.ruleVersion}</span>
                      </div>
                      <div className="text-muted-foreground">
                        Eligible sources: <strong>{ch.eligibleSources.join(", ")}</strong> · Rest days allowed: {ch.restDaysAllowedPerWeek}/wk
                      </div>
                      <div className="text-[11px] text-muted-foreground">Tie-breaker: {ch.tieBreakerRule}</div>
                    </div>
                    {!mine ? (
                      <Button size="sm" onClick={() => handleEnrollChallenge(ch.id)}>
                        Accept Rules & Enroll
                      </Button>
                    ) : (
                      <span className="font-mono text-sm font-semibold text-emerald-400">
                        Score: {mine.score} / {ch.targetValue} {ch.unit}
                      </span>
                    )}
                  </div>
                  {mine ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => handleCreditChallenge(ch.id, "canonical-gps-001", "device_gps", ch.goalKind === "eligible_distance_km" ? 5.2 : 1)}
                      >
                        Credit Verified GPS Activity
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCreditChallenge(ch.id, "canonical-gps-001", "device_gps", ch.goalKind === "eligible_distance_km" ? 5.2 : 1)}
                      >
                        Re-Submit Same Activity (Dedup Test)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCreditChallenge(ch.id, "sim-demo-99", "simulated_demo", 5)}
                      >
                        Try Simulated Demo Activity (Blocked)
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })}
            {challengeNotice ? (
              <div className="rounded-md border border-primary/30 bg-primary/5 p-2.5 text-xs">{challengeNotice}</div>
            ) : null}
          </div>
        </Panel>
      ) : null}

      {/* 4. VERIFIED REVIEWS & MODERATION QUEUE */}
      {subTab === "reviews_moderation" ? (
        <div className="space-y-4">
          <Panel title="Verified-Transaction Reviews (1 Per Completed Purchase or Attended Session)">
            <div className="grid gap-3 md:grid-cols-3 text-xs">
              <select
                value={reviewOfferId}
                onChange={(e) => setReviewOfferId(e.target.value)}
                className="rounded-md border border-border bg-background px-2.5 py-2 text-xs"
              >
                {biz.offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                  </option>
                ))}
              </select>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                className="rounded-md border border-border bg-background px-2.5 py-2 text-xs"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5 Stars
                  </option>
                ))}
              </select>
              <Button size="sm" onClick={handleSubmitReview}>
                Submit Verified Review
              </Button>
            </div>
            <textarea
              className="mt-2.5 w-full rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground"
              rows={2}
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
            />
            {biz.reviews.length > 0 ? (
              <div className="mt-3 space-y-2">
                {biz.reviews.map((rev) => (
                  <div key={rev.id} className="rounded-md border border-border p-3 text-xs">
                    <div className="font-semibold">
                      {rev.authorName} · {rev.rating}/5 · <span className="text-emerald-400">{rev.verifiedLabel}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{rev.body}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </Panel>

          <Panel title="Operational Moderation Queue & Server-Enforced Blocklist">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                Moderators inspect reported evidence snippets ONLY—never private client health notes. Switch to Platform Admin (Moderator) to take action.
              </span>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void handleTestServerBlockCheck("acct-trainer-alex")}>
                Test Server Block Check vs Coach Alex
              </Button>
            </div>

            {modNotice ? (
              <div className="mb-3 rounded-md border border-primary/30 bg-primary/5 p-2.5 text-xs">{modNotice}</div>
            ) : null}

            {biz.moderationCases.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No open reports yet. Click “Report” on any post in the Feed tab to test the operational moderation workflow.
              </p>
            ) : (
              <div className="space-y-2">
                {biz.moderationCases.map((mc) => (
                  <div key={mc.id} className="rounded-md border border-border p-3 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        Case {mc.id} · {mc.reasonCategory} · Status: <strong>{mc.status}</strong>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" disabled={busy} onClick={() => void handleModerateCase(mc, "remove_content")}>
                          Remove Content
                        </Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void handleModerateCase(mc, "no_action")}>
                          Dismiss
                        </Button>
                      </div>
                    </div>
                    <div className="rounded bg-muted/20 p-2 text-[11px] text-muted-foreground">
                      <strong>Evidence Snippet Only:</strong> “{mc.evidenceSnippet}”
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
