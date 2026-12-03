import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Apple,
  Dumbbell,
  Flame,
  Footprints,
  Home,
  Menu,
  Moon,
  Pause,
  Play,
  Radio,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { AvatarFigure } from "@/components/avatar";
import { PhoneStage } from "@/components/layout/PhoneStage";
import { OfflineIndicator, PWAInstallButton } from "@/components/pwa-install";
import { Button } from "@/components/ui/button";
import { VoiceCoachControl } from "@/components/voice-coach-bar";
import { reconstructElapsedSec } from "@/lib/alarms";
import { BRAND_CONFIG } from "@/lib/brand-config";
import { readiness, streakDays, todaysSchedule } from "@/lib/engine-loop";
import { formatDurationHms } from "@/lib/gps-tracker";
import type { AreaPath } from "@/lib/nav";
import {
  isPhoneFrameWindow,
  parseViewportMode,
  VIEWPORT_MODE_STORAGE_KEY,
  type ViewportMode,
} from "@/lib/phone-mode";
import { useForge } from "@/lib/store";
import { registerServiceWorker } from "@/lib/use-pwa-install";
import { cn } from "@/lib/utils";

const items: { name: string; href: AreaPath; icon: typeof Home }[] = [
  { name: "Today", href: "/", icon: Home },
  { name: "Train", href: "/train", icon: Dumbbell },
  { name: "Record", href: "/run", icon: Footprints },
  { name: "Fuel", href: "/fuel", icon: Apple },
  { name: "Progress", href: "/progress", icon: TrendingUp },
  { name: "Coach", href: "/coach", icon: Sparkles },
  { name: "Profile", href: "/settings", icon: User },
];

// StrideForge 5-tab mobile bottom bar: Today, Train, Record, Progress, Profile (Fuel & Coach 1 tap away in menu/cockpit)
const mobileTabs = [items[0], items[1], items[2], items[4], items[6]];

function areaTitle(pathname: string) {
  if (pathname.startsWith("/train")) return "Train";
  if (pathname.startsWith("/fuel")) return "Fuel";
  if (pathname.startsWith("/run")) return "Record";
  if (pathname.startsWith("/progress")) return "Progress";
  if (pathname.startsWith("/coach")) return "Coach";
  if (pathname.startsWith("/settings")) return "Profile";
  return BRAND_CONFIG.name;
}

function ActiveSessionBar() {
  const activeSession = useForge((s) => s.activeSession);
  const pauseActiveSession = useForge((s) => s.pauseActiveSession);
  const resumeActiveSession = useForge((s) => s.resumeActiveSession);
  const endActiveSession = useForge((s) => s.endActiveSession);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    if (!activeSession || activeSession.status !== "active") return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  if (!activeSession) return null;

  const elapsedSec = nowMs !== null ? reconstructElapsedSec(activeSession, nowMs) : 0;

  return (
    <div
      role="region"
      aria-label="Active session restoration bar"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/40 bg-primary/15 px-3.5 py-2 text-xs md:px-8"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Radio
          className={cn(
            "size-3.5 shrink-0",
            activeSession.status === "active" ? "animate-pulse text-ok" : "text-warn",
          )}
        />
        <span className="truncate font-semibold text-foreground">{activeSession.title}</span>
        <span className="font-mono text-xs font-semibold tabular-nums text-primary">
          {formatDurationHms(elapsedSec)}
        </span>
        {activeSession.status === "paused" ? (
          <span className="font-mono text-[0.625rem] uppercase tracking-wider text-warn">Paused</span>
        ) : null}
      </div>
      <div className="flex items-center gap-1.5">
        {activeSession.status === "active" ? (
          <button
            type="button"
            onClick={pauseActiveSession}
            aria-label="Pause active session"
            className="inline-flex h-7 items-center gap-1 rounded-sm border border-border bg-card px-2 text-[0.6875rem] font-medium text-foreground hover:border-primary/50"
          >
            <Pause className="size-3" />
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={resumeActiveSession}
            aria-label="Resume active session"
            className="inline-flex h-7 items-center gap-1 rounded-sm border border-primary/50 bg-primary/20 px-2 text-[0.6875rem] font-medium text-foreground"
          >
            <Play className="size-3" />
            Resume
          </button>
        )}
        <Link
          to={activeSession.routePath}
          search={activeSession.routeTab ? { tab: activeSession.routeTab } : undefined}
          className="inline-flex h-7 items-center rounded-sm border border-primary/50 bg-primary px-2.5 text-[0.6875rem] font-semibold text-primary-foreground"
        >
          Open
        </Link>
        <button
          type="button"
          onClick={endActiveSession}
          aria-label="End active session"
          className="inline-flex h-7 items-center gap-1 rounded-sm border border-destructive/40 bg-destructive/10 px-2 text-[0.6875rem] font-medium text-destructive hover:bg-destructive/20"
        >
          <Square className="size-2.5" />
          End
        </button>
      </div>
    </div>
  );
}

export function Shell() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const navigate = useNavigate();
  const profile = useForge((s) => s.profile);
  const updateSettings = useForge((s) => s.updateSettings);
  const state = useForge();
  const [open, setOpen] = useState(false);

  const theme = state.settings.theme ?? "dark";
  const reducedMotion = Boolean(state.settings.reducedMotion);

  // Viewport stage state: default to Android Phone App on desktop viewports (>= 768px)
  const [clientReady, setClientReady] = useState(false);
  const [isInsidePhone, setIsInsidePhone] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState(false);
  const [viewMode, setViewMode] = useState<ViewportMode>("phone");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.reducedMotion = String(reducedMotion);
  }, [theme, reducedMotion]);

  useEffect(() => {
    let cancelled = false;
    registerServiceWorker();
    void Promise.resolve(useForge.persist.rehydrate()).then(() => {
      if (!cancelled) useForge.getState().hydrate();
    });

    const inside = isPhoneFrameWindow(window.name, window.location.search);
    setIsInsidePhone(inside);
    setIsDesktopViewport(window.innerWidth >= 768);
    try {
      setViewMode(parseViewportMode(window.localStorage.getItem(VIEWPORT_MODE_STORAGE_KEY)));
    } catch {
      setViewMode("phone");
    }
    setClientReady(true);

    const onResize = () => setIsDesktopViewport(window.innerWidth >= 768);
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // Sync current route out to parent PhoneStage when running inside the phone frame
  useEffect(() => {
    if (!isInsidePhone || typeof window === "undefined") return;
    try {
      const href = searchStr
        ? `${pathname}${searchStr.startsWith("?") ? searchStr : `?${searchStr}`}`
        : pathname;
      window.parent?.postMessage({ type: "forge-route", href }, window.location.origin);
    } catch {
      // Ignore cross-origin parent frames
    }
  }, [isInsidePhone, pathname, searchStr]);

  const switchViewMode = (mode: ViewportMode, syncedPath?: string) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEWPORT_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures
    }
    if (mode === "desktop" && syncedPath) {
      const [targetPath, targetQuery] = syncedPath.split("?", 2);
      if (targetPath !== pathname || targetQuery) {
        void navigate({
          to: targetPath as AreaPath,
          search: targetQuery
            ? (Object.fromEntries(new URLSearchParams(targetQuery)) as never)
            : undefined,
        });
      }
    }
  };

  if (clientReady && !isInsidePhone && isDesktopViewport && viewMode === "phone") {
    return (
      <PhoneStage
        initialPath={pathname}
        initialSearch={searchStr}
        onSwitchMode={switchViewMode}
      />
    );
  }

  const streak = streakDays(state);
  const ready = readiness(state);
  const sched = todaysSchedule(state);
  const nextHref: AreaPath = sched.strengthDue ? "/train" : sched.runDue ? "/run" : "/train";
  const title = areaTitle(pathname);
  const liveNudges = state.nudges.filter((n) => !n.dismissed);

  const toggleTheme = () => updateSettings({ theme: theme === "dark" ? "light" : "dark" });

  return (
    <div className="flex min-h-[100dvh] bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="flex h-[62px] items-center gap-2.5 border-b border-sidebar-border px-4">
          <span className="grid size-7 place-items-center rounded-sm bg-primary font-mono text-xs font-bold text-primary-foreground">
            <Flame className="size-4" strokeWidth={2.2} />
          </span>
          <span className="truncate text-xs font-semibold uppercase tracking-[0.16em]">
            {BRAND_CONFIG.name}
          </span>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-0.5">
            {items.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-2.5 py-2.5 text-sm transition-colors",
                    active
                      ? "bg-secondary font-medium text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                  )}
                >
                  <Icon className="size-4 shrink-0" strokeWidth={1.7} />
                  <span className="flex-1">{item.name}</span>
                  {item.href === "/" && liveNudges.length > 0 ? (
                    <span className="font-mono text-[0.625rem] text-primary">{liveNudges.length}</span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <Link
            to="/settings"
            search={{ tab: "avatar" }}
            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-secondary/60"
          >
            <AvatarFigure spec={profile.avatar} stage={state.avatar.stage} size={36} />
            <div className="min-w-0">
              <div className="truncate text-xs font-medium">{profile.name}</div>
              <div className="truncate font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                {state.avatar.stage} · {state.avatar.xp} XP
              </div>
            </div>
          </Link>
        </div>
      </aside>

      {/* Mobile slide-out navigation drawer */}
      {open ? (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-[2px] md:hidden" onClick={() => setOpen(false)}>
          <div
            className="absolute inset-y-0 left-0 flex w-64 flex-col overflow-y-auto border-r border-border bg-sidebar p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-sm bg-primary text-primary-foreground">
                  <Flame className="size-3.5" strokeWidth={2.2} />
                </span>
                <span className="text-xs font-semibold uppercase tracking-[0.16em]">{BRAND_CONFIG.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="grid size-10 place-items-center rounded-md text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>
            <Link
              to="/settings"
              search={{ tab: "avatar" }}
              onClick={() => setOpen(false)}
              className="mb-4 flex items-center gap-3 rounded-lg border border-border bg-card p-3"
            >
              <AvatarFigure spec={profile.avatar} stage={state.avatar.stage} size={42} />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{profile.name}</div>
                <div className="truncate font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">
                  {state.avatar.stage} · {state.avatar.xp} XP
                </div>
              </div>
            </Link>
            <nav className="space-y-1">
              {items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex min-h-[44px] items-center gap-3 rounded-md px-3 text-sm transition-colors",
                      active
                        ? "bg-secondary font-medium text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto border-t border-border pt-3">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex min-h-[42px] w-full items-center gap-2.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground"
              >
                {theme === "dark" ? <Sun className="size-4 text-primary" /> : <Moon className="size-4 text-primary" />}
                Switch to {theme === "dark" ? "light" : "dark"} mode
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col md:ml-56">
        <header className="sticky top-0 z-20 flex h-[54px] items-center justify-between border-b border-border bg-background/95 px-3 backdrop-blur-md md:h-[62px] md:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="grid size-11 place-items-center rounded-md text-foreground md:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="size-5" />
            </button>
            <span className="truncate text-sm font-semibold tracking-tight text-foreground md:text-xs md:font-normal md:uppercase md:tracking-[0.13em] md:text-muted-foreground">
              {title}
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span
              className={cn(
                "hidden items-center gap-1 border border-border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-wider sm:inline-flex",
                streak > 0 ? "text-primary" : "text-muted-foreground",
              )}
              title="Day streak"
            >
              <Flame className="size-3" />
              {streak} day{streak === 1 ? "" : "s"}
            </span>
            <span
              className="hidden border border-border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground sm:inline-flex"
              title="Readiness score"
            >
              Ready <strong className="ml-1 text-primary">{ready}</strong>
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="grid size-8 place-items-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
            >
              {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            </button>
            {!isInsidePhone && isDesktopViewport ? (
              <button
                type="button"
                onClick={() => switchViewMode("phone")}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
              >
                <Smartphone className="size-3.5 text-primary" />
                Phone view
              </button>
            ) : null}
            {!isInsidePhone ? <PWAInstallButton /> : null}
            <VoiceCoachControl />
            <Link
              to="/settings"
              search={{ tab: "avatar" }}
              aria-label="Open avatar studio"
              className="grid size-9 place-items-center rounded-full md:hidden"
            >
              <AvatarFigure spec={profile.avatar} stage={state.avatar.stage} size={30} />
            </Link>
            <Link to={nextHref}>
              <Button size="sm">{sched.strengthDue ? "Start" : sched.runDue ? "Record" : "Train"}</Button>
            </Link>
          </div>
        </header>

        <ActiveSessionBar />

        <main className="flex-1 px-3.5 py-4 pb-24 md:px-8 md:py-6 md:pb-8">
          <Outlet />
        </main>

        {/* Material 3-inspired 5-Tab Bottom Navigation Bar: Today, Train, Record, Progress, Profile */}
        <nav
          aria-label="Primary mobile navigation"
          className="fixed inset-x-0 bottom-0 z-20 flex h-16 border-t border-border bg-background/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          {mobileTabs.map((tab) => {
            const active =
              tab.href === "/"
                ? pathname === "/"
                : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                to={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.625rem] font-medium tracking-wide transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-12 place-items-center rounded-full transition-colors",
                    active ? "bg-primary/15 text-primary" : "bg-transparent",
                  )}
                >
                  <Icon className="size-[18px]" strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span>{tab.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>
      <OfflineIndicator />
      <Toaster theme={theme === "light" ? "light" : "dark"} position="top-center" />
    </div>
  );
}
