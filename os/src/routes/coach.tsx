import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AiCoachWorkspace } from "@/components/ai-coach-workspace";
import { AcademyWorkspace } from "@/components/academy-workspace";
import { BusinessMarketplaceWorkspace } from "@/components/business-marketplace-workspace";
import { CommunityHubWorkspace } from "@/components/community-hub-workspace";
import { AreaLink, EmptyState, PageHeader, Panel, TabBar } from "@/components/engine";
import { JournalReportsPanel } from "@/components/journal-reports-panel";
import { TrainerLiveWorkspace } from "@/components/trainer-live-workspace";
import { Button } from "@/components/ui/button";
import { adaptForOccupation, occupationAdaptation } from "@/lib/ai";
import { COACH_TABS, parseTabSearch } from "@/lib/nav";
import { useForge } from "@/lib/store";
import { MEDICAL_DISCLAIMER } from "@/lib/types";

export const Route = createFileRoute("/coach")({
  validateSearch: parseTabSearch,
  component: Coach,
});

function Coach() {
  const { tab: initialTab } = Route.useSearch();
  const [tab, setTab] = useState(initialTab ?? "chat");

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  return (
    <div>
      <PageHeader
        kicker="Coach & AI Operating System"
        title="AI Coach, Portal, Academy, Business & Community"
        detail="Unified multi-agent AI coach, weekly/monthly reports, Trainer Portal, Academy, Fitness Business & Marketplace, and Privacy-Hardened Community."
      />
      <TabBar tabs={[...COACH_TABS]} value={tab} onChange={setTab} />
      {tab === "chat" ? (
        <AiCoachWorkspace />
      ) : tab === "journal" ? (
        <JournalReportsPanel />
      ) : tab === "trainer" ? (
        <TrainerLiveWorkspace />
      ) : tab === "academy" ? (
        <AcademyWorkspace />
      ) : tab === "business" ? (
        <BusinessMarketplaceWorkspace />
      ) : tab === "community" ? (
        <CommunityHubWorkspace />
      ) : (
        <PlansHub />
      )}
      <p className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">{MEDICAL_DISCLAIMER}</p>
    </div>
  );
}

function PlansHub() {
  const state = useForge();
  const adaptPlanNote = useForge((s) => s.adaptPlanNote);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const plan = state.workoutPlans.find((p) => p.id === state.activePlanId);

  const adapt = async () => {
    setBusy(true);
    try {
      const fallback = occupationAdaptation(state.occupation);
      const res = await adaptForOccupation({
        data: {
          workType: state.occupation.workType,
          hoursPerDay: state.occupation.hoursPerDay,
          planTitle: plan?.title ?? "general training",
        },
      });
      const text = res.ok ? (res as { ok: true; text: string }).text : `${fallback}\n\n(Local heuristic applied.)`;
      setNote(text);
      if (plan) adaptPlanNote(plan.id, text.split("\n")[0]);
      toast.success("Work adaptation applied to your active plan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Panel title="Work-aware programming">
        <p className="text-sm text-muted-foreground">
          Your job shapes your training. {state.occupation.workType === "sedentary" ? "Desk work" : state.occupation.workType} · {state.occupation.hoursPerDay}h/day.
          Forge adapts session length, timing, and intensity around it.
        </p>
        <Button className="mt-3" size="sm" onClick={() => void adapt()} disabled={busy || !plan}>
          {busy ? "Adapting…" : "Adapt my active plan for my work"}
        </Button>
        {note ? <p className="mt-3 whitespace-pre-wrap text-sm">{note}</p> : null}
        {!plan ? <p className="mt-2 text-xs text-muted-foreground">Activate a workout plan first.</p> : null}
      </Panel>

      <Panel title="Generators">
        <div className="grid gap-3 sm:grid-cols-3">
          <AreaLink to="/train" tab="plans" className="engine-card block p-4 hover:border-primary/40">
            <div className="engine-kicker text-primary">Train</div>
            <div className="mt-1 text-sm font-semibold">Workout generator</div>
            <p className="mt-1 text-xs text-muted-foreground">AI or template sessions from your equipment.</p>
          </AreaLink>
          <AreaLink to="/fuel" tab="groceries" className="engine-card block p-4 hover:border-primary/40">
            <div className="engine-kicker text-primary">Fuel</div>
            <div className="mt-1 text-sm font-semibold">Meal generator</div>
            <p className="mt-1 text-xs text-muted-foreground">Meals from your grocery photos.</p>
          </AreaLink>
          <AreaLink to="/run" tab="plan" className="engine-card block p-4 hover:border-primary/40">
            <div className="engine-kicker text-primary">Run</div>
            <div className="mt-1 text-sm font-semibold">Run plan generator</div>
            <p className="mt-1 text-xs text-muted-foreground">Walk/run progressions to 5K and beyond.</p>
          </AreaLink>
        </div>
      </Panel>

      {state.workoutPlans.filter((p) => p.status === "draft").length === 0 &&
      state.runPlans.filter((p) => p.status === "draft").length === 0 ? (
        <EmptyState title="No pending drafts" detail="Every AI suggestion lands here first. Confirm one to make it active." />
      ) : (
        <Panel title="Drafts awaiting your decision">
          <ul className="space-y-2">
            {state.workoutPlans.filter((p) => p.status === "draft").map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{p.title} <span className="text-muted-foreground">· workout</span></span>
                <AreaLink to="/train" tab="plans" className="text-xs font-medium text-primary hover:underline">Review →</AreaLink>
              </li>
            ))}
            {state.runPlans.filter((p) => p.status === "draft").map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{p.title} <span className="text-muted-foreground">· run plan</span></span>
                <AreaLink to="/run" tab="plan" className="text-xs font-medium text-primary hover:underline">Review →</AreaLink>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
