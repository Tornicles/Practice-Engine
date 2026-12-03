import { Battery, Flame, Monitor, Signal, Smartphone, Wifi } from "lucide-react";
import { useEffect, useState } from "react";
import { PWAInstallButton } from "@/components/pwa-install";
import { buildPhoneIframeSrc, PHONE_FRAME_NAME, type ViewportMode } from "@/lib/phone-mode";
import { cn } from "@/lib/utils";

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: false });
}

export function PhoneStage({
  initialPath,
  initialSearch,
  onSwitchMode,
}: {
  initialPath: string;
  initialSearch: string;
  onSwitchMode: (mode: ViewportMode, syncedPath?: string) => void;
}) {
  const [clock, setClock] = useState(() => formatClock(new Date()));
  const [syncedHref, setSyncedHref] = useState(initialPath);
  const [iframeSrc] = useState(() => buildPhoneIframeSrc(initialPath, initialSearch));

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClock(new Date())), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const data = ev.data as { type?: string; href?: string } | null;
      if (data?.type === "forge-route" && typeof data.href === "string") {
        setSyncedHref(data.href);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#06080b] px-4 py-3 text-foreground">
      {/* Subtle studio ambient glow behind device */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(247,179,43,0.08),transparent_58%)]"
      />

      {/* Minimal top studio toolbar */}
      <div className="relative z-10 mb-3 flex w-full max-w-[424px] items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-sm bg-primary text-primary-foreground">
            <Flame className="size-3.5" strokeWidth={2.3} />
          </span>
          <span className="font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-foreground">
            Forge <span className="text-primary">Android</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <div
            role="group"
            aria-label="Viewport view mode"
            className="inline-flex items-center rounded-md border border-border bg-card p-0.5"
          >
            <button
              type="button"
              aria-pressed="true"
              onClick={() => onSwitchMode("phone")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-[4px] bg-primary px-2.5 text-[0.6875rem] font-medium text-primary-foreground",
              )}
            >
              <Smartphone className="size-3.5" />
              Phone
            </button>
            <button
              type="button"
              aria-pressed="false"
              onClick={() => onSwitchMode("desktop", syncedHref)}
              className="inline-flex h-7 items-center gap-1.5 rounded-[4px] px-2.5 text-[0.6875rem] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Monitor className="size-3.5" />
              Desktop
            </button>
          </div>
        </div>
      </div>

      {/* Pixel-style Android Phone Hardware Frame */}
      <div className="relative z-10">
        {/* Hardware side buttons (right edge) */}
        <div
          aria-hidden="true"
          className="absolute -right-[4px] top-[148px] h-11 w-[4px] rounded-r-sm bg-[#2b3440]"
        />
        <div
          aria-hidden="true"
          className="absolute -right-[4px] top-[210px] h-16 w-[4px] rounded-r-sm bg-[#2b3440]"
        />

        <div className="rounded-[46px] border-[3px] border-[#2e3742] bg-[#0e1217] p-[10px] shadow-[0_28px_80px_rgba(0,0,0,0.85),0_0_0_1px_rgba(255,255,255,0.04)_inset]">
          <div
            className="flex w-[398px] flex-col overflow-hidden rounded-[36px] border border-[#1d242d] bg-background"
            style={{ height: "min(804px, calc(100dvh - 82px))" }}
          >
            {/* Android System Status Bar with punch-hole camera */}
            <div
              aria-hidden="true"
              className="relative flex h-8 shrink-0 items-center justify-between bg-background px-6 text-[11px] font-medium text-foreground/90 select-none"
            >
              <span className="font-mono text-[11px] tabular-nums">{clock}</span>
              <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#050608] ring-1 ring-[#1f2630]" />
              <div className="flex items-center gap-1.5 text-foreground/85">
                <span className="font-mono text-[10px] tracking-tight">5G</span>
                <Signal className="size-3" strokeWidth={2.2} />
                <Wifi className="size-3" strokeWidth={2.2} />
                <Battery className="size-3.5" strokeWidth={2.2} />
              </div>
            </div>

            {/* Real 398px Mobile App Screen */}
            <iframe
              name={PHONE_FRAME_NAME}
              src={iframeSrc}
              title="Forge Android Phone App"
              className="w-full flex-1 border-0 bg-background"
            />

            {/* Android Navigation Gesture Bar */}
            <div
              aria-hidden="true"
              className="flex h-5 shrink-0 items-center justify-center bg-background"
            >
              <div className="h-1 w-28 rounded-full bg-foreground/25" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
