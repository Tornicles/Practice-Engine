import {
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Coffee,
  FileBarChart2,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, Field, Kpi, Panel, Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { DEFAULT_AI_CONSENT } from "@/lib/ai-orchestrator";
import {
  computeFlexibleHabitStreak,
  generateContextualNotifications,
  generatePeriodFitnessReport,
  summarizeFitnessJournal,
  type FitnessHabit,
} from "@/lib/intelligence-reports";
import { useForge } from "@/lib/store";
import { cn, fmtDate } from "@/lib/utils";

export function JournalReportsPanel() {
  const state = useForge();
  const addFitnessJournalEntry = useForge((s) => s.addFitnessJournalEntry);
  const deleteFitnessJournalEntry = useForge((s) => s.deleteFitnessJournalEntry);
  const addFitnessHabit = useForge((s) => s.addFitnessHabit);
  const toggleHabitDate = useForge((s) => s.toggleHabitDate);
  const toggleHabitPlannedRest = useForge((s) => s.toggleHabitPlannedRest);

  const todayKey = state.todayStamp || new Date().toISOString().slice(0, 10);
  const [reportPeriod, setReportPeriod] = useState<"weekly" | "monthly">("weekly");

  // Private Journal Composer State
  const [jTitle, setJTitle] = useState("");
  const [jBody, setJBody] = useState("");
  const [jTags, setJTags] = useState("strength, recovery");
  const [jEnergy, setJEnergy] = useState<1 | 2 | 3 | 4 | 5>(4);

  // Flexible Habit Form State
  const [hName, setHName] = useState("");
  const [hCategory, setHCategory] = useState<FitnessHabit["category"]>("mobility");
  const [hTarget, setHTarget] = useState(4);

  const report = useMemo(
    () => generatePeriodFitnessReport(state, reportPeriod, todayKey),
    [state, reportPeriod, todayKey],
  );

  const journalEntries = state.fitnessJournal ?? [];
  const journalSummary = useMemo(
    () => summarizeFitnessJournal(journalEntries, (state.aiConsent ?? DEFAULT_AI_CONSENT).aiPersonalization),
    [journalEntries, state.aiConsent],
  );

  const habits = state.fitnessHabits ?? [];
  const notifications = useMemo(
    () => generateContextualNotifications({ state, todayKey, currentHour24: 15 }),
    [state, todayKey],
  );

  const handleSaveJournal = () => {
    const cleanTitle = jTitle.trim();
    const cleanBody = jBody.trim();
    if (!cleanTitle || !cleanBody) {
      toast.error("Enter a reflection title and note.");
      return;
    }
    addFitnessJournalEntry({
      date: todayKey,
      title: cleanTitle,
      body: cleanBody,
      inputMode: "text",
      energy: jEnergy,
      tags: jTags
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      isPrivate: true,
    });
    setJTitle("");
    setJBody("");
    toast.success("Private journal reflection saved locally.");
  };

  const handleAddHabit = () => {
    const clean = hName.trim();
    if (!clean) {
      toast.error("Enter a habit name.");
      return;
    }
    addFitnessHabit({
      name: clean,
      category: hCategory,
      targetPerWeek: Math.max(1, Math.min(7, hTarget)),
      allowRestDays: true,
    });
    setHName("");
    toast.success(`Added flexible habit "${clean}".`);
  };

  return (
    <div className="space-y-4">
      {/* SECTION 1: WEEKLY & MONTHLY AI FITNESS REPORTS */}
      <Panel
        title={reportPeriod === "weekly" ? "Weekly Fitness Report (7 Days)" : "Monthly Fitness Review (30 Days)"}
        subtitle="Separates recorded results from missing-data disclosures and optional next priorities."
        action={
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={reportPeriod === "weekly" ? "default" : "outline"}
              onClick={() => setReportPeriod("weekly")}
            >
              Weekly (7d)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={reportPeriod === "monthly" ? "default" : "outline"}
              onClick={() => setReportPeriod("monthly")}
            >
              Monthly (30d)
            </Button>
          </div>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            label="Workouts Completed"
            value={report.recordedResults.completedWorkouts}
            hint={`${report.recordedResults.totalTrainingMinutes} total min`}
          />
          <Kpi
            label="External Tonnage"
            value={`${report.recordedResults.totalExternalVolumeKg.toLocaleString("en-US")} kg`}
            hint={`7d load ${report.recordedResults.acuteSrpeLoad} AU`}
          />
          <Kpi
            label="Endurance Distance"
            value={`${report.recordedResults.totalDistanceKm} km`}
            hint={`${report.recordedResults.completedRuns} run(s)`}
          />
          <Kpi
            label="Readiness Status"
            value={report.recordedResults.readinessStatus}
            hint={
              report.recordedResults.avgDailyCalories !== null
                ? `Avg ${report.recordedResults.avgDailyCalories} kcal (${report.recordedResults.nutritionDaysLogged}d)`
                : "Nutrition unlogged"
            }
          />
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3 text-xs">
          <div className="rounded-md border border-border bg-background/60 p-3">
            <div className="engine-kicker text-ok">Recorded Results</div>
            <ul className="mt-2 space-y-1 text-foreground/90">
              <li>• Top PR: {report.recordedResults.topPrSummary}</li>
              <li>
                • Trained muscles:{" "}
                {report.recordedResults.trainedMuscleGroups.length
                  ? report.recordedResults.trainedMuscleGroups.join(", ")
                  : "none recorded"}
              </li>
              <li>• Nutrition days logged: {report.recordedResults.nutritionDaysLogged}</li>
            </ul>
          </div>

          <div className="rounded-md border border-border bg-background/60 p-3">
            <div className="engine-kicker text-warn">Missing Data Disclosures</div>
            {report.missingDataDisclosures.length > 0 ? (
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {report.missingDataDisclosures.map((m, i) => (
                  <li key={i}>• {m}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-ok">All core training, recovery, and nutrition categories logged.</p>
            )}
          </div>

          <div className="rounded-md border border-border bg-background/60 p-3">
            <div className="engine-kicker text-primary">Suggested Next Priorities</div>
            <ul className="mt-2 space-y-1 text-foreground/90">
              {report.suggestedNextPriorities.map((p, i) => (
                <li key={i}>→ {p}</li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-3 text-[0.6875rem] text-muted-foreground">
          <FileBarChart2 className="mr-1 inline size-3.5 text-primary" />
          {report.disclaimer}
        </p>
      </Panel>

      {/* SECTION 2: FLEXIBLE HABIT TRACKER (WITH PLANNED REST DAYS) & CONTEXTUAL NOTIFICATIONS */}
      <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <Panel
          title={`Flexible Habit & Accountability Tracker (${habits.length})`}
          subtitle="Planned Rest Days protect your streak so recovery is never treated as failure."
        >
          <div className="mb-3 flex flex-wrap gap-2">
            <input
              aria-label="New habit name"
              className="engine-select !h-9 min-w-[160px] flex-1 !w-auto text-xs"
              placeholder="e.g. 10-min morning mobility"
              value={hName}
              onChange={(e) => setHName(e.target.value)}
            />
            <Select
              className="!h-9 !w-auto text-xs"
              value={hCategory}
              onChange={(e) => setHCategory(e.target.value as FitnessHabit["category"])}
            >
              <option value="workout">Workout</option>
              <option value="walking">Walking</option>
              <option value="mobility">Mobility</option>
              <option value="hydration">Hydration</option>
              <option value="sleep">Sleep</option>
              <option value="education">Education</option>
            </Select>
            <input
              type="number"
              min={1}
              max={7}
              aria-label="Weekly target days"
              className="engine-select !h-9 !w-16 font-mono text-xs"
              value={hTarget}
              onChange={(e) => setHTarget(Math.max(1, Math.min(7, Number(e.target.value) || 3)))}
            />
            <Button type="button" size="sm" onClick={handleAddHabit}>
              <Plus className="mr-1 size-3.5" />
              Add Habit
            </Button>
          </div>

          <div className="space-y-2">
            {habits.length === 0 ? (
              <EmptyState title="No habits tracked yet" detail="Add a flexible weekly habit above." />
            ) : (
              habits.map((h) => {
                const stats = computeFlexibleHabitStreak(h, todayKey);
                const doneToday = h.completedDates.includes(todayKey);
                const restToday = h.plannedRestDates.includes(todayKey);
                return (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/60 p-3 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">{h.name}</span>
                        <StatusBadge
                          status={`${stats.currentStreakDays}d streak`}
                          tone={stats.currentStreakDays > 0 ? "ok" : "muted"}
                        />
                        {restToday ? <StatusBadge status="Planned Rest" tone="gold" /> : null}
                      </div>
                      <div className="mt-0.5 font-mono text-[0.6875rem] text-muted-foreground">
                        Last 7d: {stats.completionsLast7Days}/{h.targetPerWeek} target · {h.category}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={doneToday ? "default" : "outline"}
                        onClick={() => {
                          toggleHabitDate(h.id, todayKey);
                          toast.success(doneToday ? "Unchecked today." : `Completed "${h.name}" today!`);
                        }}
                      >
                        <CheckCircle2 className="mr-1 size-3.5" />
                        {doneToday ? "Done Today" : "Complete"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={restToday ? "secondary" : "outline"}
                        onClick={() => {
                          toggleHabitPlannedRest(h.id, todayKey);
                          toast.success(restToday ? "Removed planned rest." : "Marked Planned Rest Day (streak preserved).");
                        }}
                      >
                        <Coffee className="mr-1 size-3.5" />
                        Planned Rest
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Panel>

        <Panel
          title="Contextual Notifications Preview"
          subtitle={`Quiet hours: ${
            state.settings.quietHours?.enabled
              ? `${state.settings.quietHours.startHHMM}–${state.settings.quietHours.endHHMM}`
              : "Off"
          }`}
        >
          {notifications.length === 0 ? (
            <EmptyState title="All quiet" detail="No pending reminders right now." />
          ) : (
            <div className="space-y-2 text-xs">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    "rounded-sm border border-border bg-background/60 p-2.5",
                    n.suppressedByQuietHours && "opacity-60",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                      <Bell className="size-3.5 text-primary" />
                      {n.title}
                    </span>
                    {n.suppressedByQuietHours ? <StatusBadge status="Quiet Hours" tone="muted" /> : null}
                  </div>
                  <p className="mt-1 text-muted-foreground">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* SECTION 3: PRIVATE AI FITNESS JOURNAL */}
      <Panel
        title="Private Fitness Journal"
        subtitle="Stored strictly locally. Optional training-theme summaries obey AI Privacy Controls and never diagnose mental health."
        action={
          <span className="inline-flex items-center gap-1 font-mono text-[0.6875rem] text-muted-foreground">
            <Lock className="size-3 text-ok" /> Local & Private
          </span>
        }
      >
        <div className="mb-3 rounded-md border border-border bg-background/60 p-3 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <BookOpen className="size-3.5 text-primary" />
            Opt-In Training Reflection Summary
          </div>
          <p className="mt-1 text-muted-foreground">{journalSummary.summary}</p>
          <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">{journalSummary.disclaimer}</p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2.5">
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Reflection Title">
                <input
                  className="engine-select text-xs"
                  placeholder="e.g. Felt steady on tempo squats"
                  value={jTitle}
                  onChange={(e) => setJTitle(e.target.value)}
                />
              </Field>
              <Field label="Self-Reported Energy">
                <Select value={String(jEnergy)} onChange={(e) => setJEnergy(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Training Notes">
              <textarea
                rows={3}
                className="w-full rounded-sm border border-border bg-background p-2.5 text-xs text-foreground"
                placeholder="Write how your session, sleep, pacing, or recovery felt…"
                value={jBody}
                onChange={(e) => setJBody(e.target.value)}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label="Journal tags"
                className="engine-select !h-9 flex-1 !w-auto text-xs"
                placeholder="Tags: strength, sleep, running"
                value={jTags}
                onChange={(e) => setJTags(e.target.value)}
              />
              <Button type="button" size="sm" onClick={handleSaveJournal}>
                <CalendarCheck className="mr-1.5 size-3.5" />
                Save Entry
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {journalEntries.length === 0 ? (
              <EmptyState title="No journal entries yet" detail="Add your first private reflection on the left." />
            ) : (
              journalEntries.slice(0, 5).map((entry) => (
                <div key={entry.id} className="rounded-sm border border-border bg-background/60 p-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-foreground">{entry.title}</div>
                      <div className="font-mono text-[0.625rem] text-muted-foreground">
                        {fmtDate(entry.date)} {entry.energy ? `· Energy ${entry.energy}/5` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete journal ${entry.title}`}
                      onClick={() => deleteFitnessJournalEntry(entry.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-foreground/90">{entry.body}</p>
                  {entry.tags.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {entry.tags.map((t) => (
                        <span key={t} className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-[0.625rem] text-muted-foreground">
                          #{t}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
