import { createFileRoute } from "@tanstack/react-router";
import { Download, Moon, Plus, RefreshCw, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AvatarFigure, AvatarStageBadge } from "@/components/avatar";
import { AvatarStudio } from "@/components/avatar-studio";
import { OnboardingCompanionModal, WorkoutCompanionPicker } from "@/components/companion-picker";
import { DevicesAndIntegrationsPanel, PlansAndPrivacyPanel } from "@/components/ecosystem-panels";
import { AreaLink, Field, PageHeader, Panel, Select, StatusBadge, TabBar } from "@/components/engine";
import { HumanCoachPicker } from "@/components/human-coach-studio";
import { PWAInstallCard } from "@/components/pwa-install";
import { Button } from "@/components/ui/button";
import { avatarDisplayLabel } from "@/lib/avatars";
import { BRAND_CONFIG } from "@/lib/brand-config";
import { getCompanionById } from "@/lib/companions";
import { downloadExport, downloadWorkoutsCsv } from "@/lib/export";
import { FEATURE_AVAILABILITY, type AccountModeRole } from "@/lib/foundation";
import {
  countReviewedAssetsForCoach,
  getHumanCoachById,
  normalizeHumanCoachId,
} from "@/lib/human-coaches";
import { SETTINGS_TABS, parseTabSearch } from "@/lib/nav";
import { useForge } from "@/lib/store";
import {
  EQUIPMENT_LABELS,
  FITNESS_LEVEL_LABELS,
  GOAL_LABELS,
  MEDICAL_DISCLAIMER,
  PERSONA_LABELS,
  SEX_LABELS,
  WORK_TYPE_LABELS,
} from "@/lib/types";
import type { EquipmentKey, FitnessGoal, FitnessLevel, Sex, WorkType } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/settings")({
  validateSearch: parseTabSearch,
  component: Settings,
});

function Settings() {
  const { tab: initialTab } = Route.useSearch();
  const [tab, setTab] = useState(initialTab ?? "profile");
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  return (
    <div>
      <PageHeader
        kicker="Profile & Workspace"
        title={BRAND_CONFIG.name}
        detail="Profile, workout companion, appearance, avatar, connected devices, plans & privacy, equipment, and portable local data."
      />
      <TabBar tabs={[...SETTINGS_TABS]} value={tab} onChange={setTab} />
      {tab === "profile" ? (
        <Profile
          onOpenAvatar={() => setTab("avatar")}
          onOpenCompanion={() => setTab("companion")}
          onOpenOnboarding={() => setOnboardingOpen(true)}
        />
      ) : tab === "companion" ? (
        <div className="space-y-4">
          <Panel
            title="FORM Human Coach (6 Approved Coaches)"
            action={
              <AreaLink to="/train" tab="coaches">
                <Button type="button" size="sm" variant="outline">
                  Open Coach Studio
                </Button>
              </AreaLink>
            }
          >
            <HumanCoachPicker />
          </Panel>
          <Panel title="Stylized Workout Companion (6-Style Picker)">
            <WorkoutCompanionPicker />
          </Panel>
        </div>
      ) : tab === "avatar" ? (
        <Panel title="Avatar studio">
          <AvatarStudio />
        </Panel>
      ) : tab === "devices" ? (
        <DevicesAndIntegrationsPanel />
      ) : tab === "plans" ? (
        <PlansAndPrivacyPanel />
      ) : tab === "occupation" ? (
        <Work />
      ) : tab === "equipment" ? (
        <Equipment />
      ) : (
        <Data />
      )}
      <OnboardingCompanionModal open={onboardingOpen} onClose={() => setOnboardingOpen(false)} />
      <p className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">{MEDICAL_DISCLAIMER}</p>
    </div>
  );
}

function Profile({
  onOpenAvatar,
  onOpenCompanion,
  onOpenOnboarding,
}: {
  onOpenAvatar: () => void;
  onOpenCompanion: () => void;
  onOpenOnboarding: () => void;
}) {
  const profile = useForge((s) => s.profile);
  const updateProfile = useForge((s) => s.updateProfile);
  const updateSettings = useForge((s) => s.updateSettings);
  const setAccountMode = useForge((s) => s.setAccountMode);
  const settings = useForge((s) => s.settings);
  const avatarState = useForge((s) => s.avatar);
  const theme = settings.theme ?? "dark";
  const companion = getCompanionById(settings.workoutCompanionId);
  const humanCoach = getHumanCoachById(normalizeHumanCoachId(settings.humanCoachId));
  const humanCoachCounts = countReviewedAssetsForCoach(humanCoach.id);
  const currentMode = settings.accountMode ?? (settings.role === "admin" ? "athlete" : settings.role ?? "athlete");

  return (
    <div className="space-y-4">
      <Panel title="Appearance, accessibility & account mode">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Theme">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={theme === "dark" ? "default" : "outline"}
                onClick={() => updateSettings({ theme: "dark" })}
              >
                <Moon className="mr-1.5 size-3.5" />
                Dark
              </Button>
              <Button
                type="button"
                size="sm"
                variant={theme === "light" ? "default" : "outline"}
                onClick={() => updateSettings({ theme: "light" })}
              >
                <Sun className="mr-1.5 size-3.5" />
                Light
              </Button>
            </div>
          </Field>
          <Field label="Units">
            <Select
              value={settings.units}
              onChange={(e) => updateSettings({ units: e.target.value as "metric" | "imperial" })}
            >
              <option value="metric">Metric (kg · km · cm)</option>
              <option value="imperial">Imperial (lb · mi · ft)</option>
            </Select>
          </Field>
          <Field label="Account mode (RBAC guarded)">
            <Select
              value={currentMode}
              onChange={(e) => {
                const res = setAccountMode(e.target.value as AccountModeRole);
                if (!res.ok) {
                  toast.error(res.reason ?? "Role assignment denied.");
                } else {
                  toast.success(`Switched account mode to ${e.target.value.replace("_", " ")}.`);
                }
              }}
            >
              <option value="athlete">Athlete (Personal)</option>
              <option value="aspiring_trainer">Aspiring Trainer (Academy Track)</option>
              <option value="coach">Coach / Personal Trainer</option>
            </Select>
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <label className="flex items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={Boolean(settings.reducedMotion)}
              onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
            />
            Reduced motion (disable transitions &amp; animations)
          </label>
          <span className="inline-flex items-center gap-1 font-mono text-[0.625rem] text-muted-foreground">
            <ShieldCheck className="size-3 text-ok" />
            Admin/Support cannot be self-assigned · TZ: {settings.timezone ?? "Local"}
          </span>
        </div>
      </Panel>

      <Panel title="About you">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <input className="engine-select" value={profile.name} onChange={(e) => updateProfile({ name: e.target.value })} />
          </Field>
          <Field label="Goal">
            <Select value={profile.goal} onChange={(e) => updateProfile({ goal: e.target.value as FitnessGoal })}>
              {(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((g) => (
                <option key={g} value={g}>{GOAL_LABELS[g]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Goal in your words">
            <input className="engine-select" value={profile.goalDetail} onChange={(e) => updateProfile({ goalDetail: e.target.value })} />
          </Field>
          <Field label="Fitness level">
            <Select value={profile.fitnessLevel} onChange={(e) => updateProfile({ fitnessLevel: e.target.value as FitnessLevel })}>
              {(Object.keys(FITNESS_LEVEL_LABELS) as FitnessLevel[]).map((l) => (
                <option key={l} value={l}>{FITNESS_LEVEL_LABELS[l]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Age">
            <input type="number" className="engine-select" value={profile.age ?? ""} onChange={(e) => updateProfile({ age: e.target.value ? Number(e.target.value) : undefined })} />
          </Field>
          <Field label="Sex">
            <Select value={profile.sex ?? ""} onChange={(e) => updateProfile({ sex: (e.target.value || undefined) as Sex | undefined })}>
              <option value="">Prefer not to say</option>
              {(Object.keys(SEX_LABELS) as Sex[]).map((s) => (
                <option key={s} value={s}>{SEX_LABELS[s]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Height (cm)">
            <input type="number" className="engine-select" value={profile.heightCm ?? ""} onChange={(e) => updateProfile({ heightCm: e.target.value ? Number(e.target.value) : undefined })} />
          </Field>
          <Field label="Weight (kg)">
            <input type="number" step={0.5} className="engine-select" value={profile.weightKg ?? ""} onChange={(e) => updateProfile({ weightKg: e.target.value ? Number(e.target.value) : undefined })} />
          </Field>
        </div>
        <Field label="Injuries or limitations (so StrideForge works around them)" className="mt-4">
          <input
            className="engine-select"
            value={profile.injuries}
            onChange={(e) => updateProfile({ injuries: e.target.value })}
            placeholder="e.g. sore left knee — keep sessions low impact"
          />
        </Field>
      </Panel>

      <Panel
        title="FORM Human Coach"
        action={
          <div className="flex flex-wrap gap-2">
            <AreaLink to="/train" tab="coaches">
              <Button type="button" size="sm" variant="outline">
                Coach Studio
              </Button>
            </AreaLink>
            <Button type="button" size="sm" onClick={onOpenCompanion}>
              Switch coach
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-24 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-[#0b0e13]">
            <img
              src={humanCoach.portraitSrc}
              alt={`${humanCoach.name} — ${humanCoach.specialty}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain p-1"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-sm font-semibold text-foreground">
              {humanCoach.name} · {humanCoach.specialty}
            </div>
            <div className="text-xs text-muted-foreground">
              Identity {humanCoach.identityVersion} · {humanCoach.visualSpec.clothing}
            </div>
            <p className="text-xs text-muted-foreground">
              {humanCoachCounts > 0
                ? `${humanCoachCounts} reviewed motion preview (Nova squat pulse variation). Standard single-rep clips pending generation.`
                : "Approved portrait active across onboarding, dashboard, workouts, and camera studio. Motion clips pending generation."}
            </p>
          </div>
        </div>
      </Panel>

      <Panel
        title="Workout Companion"
        action={
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={onOpenOnboarding}>
              Onboarding
            </Button>
            <Button type="button" size="sm" onClick={onOpenCompanion}>
              Choose companion
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-[#0b0e13]">
            {companion ? (
              <img
                src={companion.assetPath}
                alt={companion.altText}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <span className="text-[0.625rem] text-muted-foreground">None</span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-sm font-semibold text-foreground">
              {companion ? companion.name : "No companion selected"}
            </div>
            <div className="text-xs text-muted-foreground">
              {companion
                ? `${companion.styleLabel} · ${companion.outfitSummary}`
                : "Guided workouts will display instructions and timers without a companion character."}
            </div>
            <p className="text-xs text-muted-foreground">
              {companion
                ? companion.animationSupport === "rig-2d"
                  ? "Animated 2D rig for squats, push-ups, reverse lunges, jumping jacks, and planks."
                  : "Static full-body companion alongside the approved exercise reference demo."
                : "Works 100% offline and persists across app restarts."}
            </p>
          </div>
        </div>
      </Panel>

      <Panel
        title="Your avatar"
        action={
          <Button type="button" size="sm" variant="outline" onClick={onOpenAvatar}>
            Customize avatar
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-4">
          <AvatarFigure spec={profile.avatar} stage={avatarState.stage} size={72} />
          <div className="space-y-1">
            <div className="text-sm font-semibold">{avatarDisplayLabel(profile.avatar)}</div>
            <AvatarStageBadge stage={avatarState.stage} xp={avatarState.xp} />
            <p className="text-xs text-muted-foreground">
              Pick an athlete portrait, build a custom Forge vector, or upload your own photo.
            </p>
          </div>
        </div>
      </Panel>

      <Panel title="Coach personality">
        <Field label="Tone">
          <Select value={settings.coachPersona} onChange={(e) => updateSettings({ coachPersona: e.target.value as typeof settings.coachPersona })}>
            {(Object.keys(PERSONA_LABELS) as (keyof typeof PERSONA_LABELS)[]).map((p) => (
              <option key={p} value={p}>{PERSONA_LABELS[p]}</option>
            ))}
          </Select>
        </Field>
      </Panel>
    </div>
  );
}

function Work() {
  const occupation = useForge((s) => s.occupation);
  const updateOccupation = useForge((s) => s.updateOccupation);
  return (
    <Panel title="Work & schedule">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Work type">
          <Select value={occupation.workType} onChange={(e) => updateOccupation({ workType: e.target.value as WorkType })}>
            {(Object.keys(WORK_TYPE_LABELS) as WorkType[]).map((w) => (
              <option key={w} value={w}>{WORK_TYPE_LABELS[w]}</option>
            ))}
          </Select>
        </Field>
        <Field label="Hours per day">
          <input type="number" min={1} max={18} className="engine-select" value={occupation.hoursPerDay} onChange={(e) => updateOccupation({ hoursPerDay: Number(e.target.value) || 8 })} />
        </Field>
        <Field label="What you do">
          <input className="engine-select" value={occupation.label} onChange={(e) => updateOccupation({ label: e.target.value })} />
        </Field>
        <Field label="Preferred training time">
          <Select value={occupation.preferredTrainingTime} onChange={(e) => updateOccupation({ preferredTrainingTime: e.target.value as "morning" | "lunch" | "evening" })}>
            <option value="morning">Morning</option>
            <option value="lunch">Lunch</option>
            <option value="evening">Evening</option>
          </Select>
        </Field>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={occupation.shiftWork} onChange={(e) => updateOccupation({ shiftWork: e.target.checked })} />
        Shift work (irregular hours)
      </label>
      <p className="mt-3 text-xs text-muted-foreground">
        Forge adapts session length, timing, and intensity around your workday — short sessions for long desk days, recovery after physical shifts.
      </p>
    </Panel>
  );
}

function Equipment() {
  const equipment = useForge((s) => s.equipment);
  const equipmentProfiles = useForge((s) => s.equipmentProfiles ?? []);
  const activeProfileId = useForge((s) => s.activeEquipmentProfileId);
  const updateEquipment = useForge((s) => s.updateEquipment);
  const setActiveEquipmentProfile = useForge((s) => s.setActiveEquipmentProfile);
  const saveEquipmentProfile = useForge((s) => s.saveEquipmentProfile);

  const [newProfileName, setNewProfileName] = useState("");

  const handleSaveCustomProfile = () => {
    const clean = newProfileName.trim();
    if (!clean) {
      toast.error("Enter a profile name (e.g. Garage Gym).");
      return;
    }
    saveEquipmentProfile({
      name: clean,
      environment: "studio",
      equipment: { ...equipment },
    });
    setNewProfileName("");
    toast.success(`Saved equipment profile "${clean}".`);
  };

  return (
    <div className="space-y-4">
      <Panel title="Equipment profiles (instant environment switching)">
        <p className="mb-3 text-xs text-muted-foreground">
          Switch between Home, Commercial Gym, Hotel, Outdoor, or Bodyweight-only setups. The exercise library and workout substitution engine adapt immediately.
        </p>
        <div className="flex flex-wrap gap-2">
          {equipmentProfiles.map((prof) => {
            const active = prof.id === activeProfileId;
            return (
              <button
                key={prof.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveEquipmentProfile(prof.id);
                  toast.success(`Switched equipment profile to "${prof.name}".`);
                }}
                className={cn(
                  "min-h-[38px] rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                {prof.name}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <input
            className="engine-select max-w-xs text-xs"
            placeholder="Save current gear as new profile…"
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
          />
          <Button type="button" size="sm" variant="outline" onClick={handleSaveCustomProfile}>
            <Plus className="mr-1 size-3.5" />
            Save profile
          </Button>
        </div>
      </Panel>

      <Panel title="Available gear for active profile">
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(EQUIPMENT_LABELS) as EquipmentKey[]).map((k) => (
            <label key={k} className="flex items-center gap-3 rounded-md border border-border p-3 text-sm hover:border-primary/40">
              <input
                type="checkbox"
                checked={equipment[k]}
                onChange={() => updateEquipment({ [k]: !equipment[k] } as Partial<typeof equipment>)}
              />
              {EQUIPMENT_LABELS[k]}
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Incompatible workout exercises automatically surface movement-preserving substitutions in Builder and Today Session.
        </p>
      </Panel>
    </div>
  );
}

function Data() {
  const resetDemo = useForge((s) => s.resetDemo);
  const offlineDownloads = useForge((s) => s.offlineDownloads ?? []);
  const syncQueue = useForge((s) => s.syncQueue ?? []);
  const settings = useForge((s) => s.settings);
  const updateSettings = useForge((s) => s.updateSettings);
  const flushOfflineSyncQueue = useForge((s) => s.flushOfflineSyncQueue);
  const toggleOfflineDownload = useForge((s) => s.toggleOfflineDownload);

  const pendingSync = syncQueue.filter((r) => r.status !== "synced").length;
  const totalDownloadKb = offlineDownloads.reduce((sum, d) => sum + d.sizeKb, 0);

  return (
    <div className="space-y-4">
      <PWAInstallCard />

      <Panel title="Data portability & exports (JSON / CSV)">
        <p className="text-sm text-muted-foreground">
          Export your complete StrideForge profile, workouts, programs, calendar, goals, runs, and nutrition as JSON, or download a formula-safe CSV of all logged sets.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { downloadExport(); toast.success("Full JSON export downloaded."); }}>
            <Download className="mr-1.5 size-3.5" />
            Export all data (JSON)
          </Button>
          <Button variant="outline" onClick={() => { downloadWorkoutsCsv(); toast.success("Workout history CSV downloaded."); }}>
            <Download className="mr-1.5 size-3.5" />
            Export workouts (CSV)
          </Button>
          <Button
            variant="ghost"
            className="text-destructive"
            onClick={() => {
              if (window.confirm("Reset all demo data back to Alex Rivera's starting point?")) {
                resetDemo();
                toast.success("Demo data reset.");
              }
            }}
          >
            Reset demo data
          </Button>
        </div>
      </Panel>

      <Panel
        title={`Offline downloads (${offlineDownloads.length} · ${totalDownloadKb} KB) & sync queue`}
        action={
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pendingSync === 0}
            onClick={() => {
              const count = flushOfflineSyncQueue();
              toast.success(`Synchronized ${count} queued local change${count === 1 ? "" : "s"} (deduplicated).`);
            }}
          >
            <RefreshCw className="mr-1.5 size-3.5" />
            Sync queue ({pendingSync} pending)
          </Button>
        }
      >
        <label className="mb-3 flex items-center gap-2 text-xs text-foreground">
          <input
            type="checkbox"
            checked={settings.wifiOnlyDownloads !== false}
            onChange={(e) => updateSettings({ wifiOnlyDownloads: e.target.checked })}
          />
          Wi-Fi only for offline exercise packs (never download unauthorized external streams)
        </label>
        {offlineDownloads.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No individual exercise packs pinned yet. Core 122-exercise text &amp; animated vector demos are already bundled locally offline; open any exercise in Library to pin an offline pack.
          </p>
        ) : (
          <div className="space-y-1.5">
            {offlineDownloads.map((dl) => (
              <div
                key={dl.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-background/50 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-medium text-foreground">{dl.title}</span>
                  <span className="ml-2 font-mono text-[0.625rem] text-muted-foreground">
                    {dl.sizeKb} KB · {dl.licenseNote}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    toggleOfflineDownload({
                      kind: dl.kind,
                      refId: dl.refId,
                      title: dl.title,
                      sizeKb: dl.sizeKb,
                      licenseNote: dl.licenseNote,
                    });
                    toast.success(`Removed "${dl.title}" from offline storage.`);
                  }}
                  className="text-xs text-destructive hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="System & feature availability matrix (Prompt 01–07 roadmap transparency)">
        <p className="mb-3 text-xs text-muted-foreground">
          Every module reports its real availability state honestly — unbuilt or native-hardware-blocked systems are never faked.
        </p>
        <div className="space-y-2">
          {FEATURE_AVAILABILITY.map((item) => (
            <div
              key={item.featureId}
              className="flex flex-wrap items-start justify-between gap-2 rounded-sm border border-border bg-background/50 p-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[0.625rem] text-primary">{item.featureId}</span>
                  <span className="font-medium text-foreground">{item.label}</span>
                </div>
                <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">{item.reason}</p>
              </div>
              <StatusBadge
                status={item.state.replace(/_/g, " ")}
                tone={item.state === "available" ? "ok" : item.state === "under_development" ? "muted" : "warn"}
              />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
