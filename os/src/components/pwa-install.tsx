import { Download, Smartphone, WifiOff, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useOnlineStatus, usePWAInstall } from "@/lib/use-pwa-install";

function InstallGuideModal({
  open,
  onClose,
  isIOS,
  isInstallable,
  onInstall,
}: {
  open: boolean;
  onClose: () => void;
  isIOS: boolean;
  isInstallable: boolean;
  onInstall: () => Promise<boolean>;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-app-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-border bg-card p-5 text-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="engine-kicker text-primary">Mobile App</div>
            <h2 id="install-app-title" className="mt-1 text-base font-semibold">
              {isIOS ? "Install Forge on iPhone / iPad" : "Install Forge on Android"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {isInstallable ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              Install Forge directly to your Android home screen for full-screen standalone launch, offline workouts, and instant access.
            </p>
            <Button
              className="w-full"
              onClick={async () => {
                const ok = await onInstall();
                if (ok) {
                  toast.success("Forge installed to your home screen.");
                  onClose();
                }
              }}
            >
              <Download className="size-4" />
              Install Android App
            </Button>
          </div>
        ) : isIOS ? (
          <ol className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">1.</strong> Tap the{" "}
              <strong className="text-foreground">Share</strong> button in Safari.
            </li>
            <li>
              <strong className="text-foreground">2.</strong> Scroll down and tap{" "}
              <strong className="text-foreground">Add to Home Screen</strong>.
            </li>
            <li>
              <strong className="text-foreground">3.</strong> Tap{" "}
              <strong className="text-foreground">Add</strong> to launch Forge full-screen.
            </li>
          </ol>
        ) : (
          <div className="mt-4 space-y-3 text-sm text-muted-foreground">
            <p>
              Open this app URL in <strong className="text-foreground">Chrome on Android</strong> to install Forge as a standalone app with offline support:
            </p>
            <ol className="space-y-2">
              <li>
                <strong className="text-foreground">1.</strong> Tap the{" "}
                <strong className="text-foreground">⋮ menu</strong> in the top-right corner of Chrome.
              </li>
              <li>
                <strong className="text-foreground">2.</strong> Tap{" "}
                <strong className="text-foreground">Add to Home screen</strong> or{" "}
                <strong className="text-foreground">Install app</strong>.
              </li>
              <li>
                <strong className="text-foreground">3.</strong> Confirm{" "}
                <strong className="text-foreground">Install</strong> — Forge will appear in your Android app drawer with full-screen launch and offline caching.
              </li>
            </ol>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        toast.success("Forge installed to your home screen.");
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => void handleClick()}
        aria-label="Install Android App"
      >
        <Smartphone className="size-3.5" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </Button>
      <InstallGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        isIOS={isIOS}
        isInstallable={isInstallable}
        onInstall={install}
      />
    </>
  );
}

export function PWAInstallCard() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div className="engine-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Android &amp; Mobile App</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isInstalled
              ? "Forge is installed and running in standalone app mode with offline workout caching."
              : "Install Forge on Android from Chrome for a full-screen standalone app with adaptive icon, home-screen shortcuts, and offline workout access."}
          </p>
        </div>
        {!isInstalled ? (
          <Button
            size="sm"
            onClick={async () => {
              if (isInstallable) {
                const ok = await install();
                if (ok) toast.success("Forge installed to your home screen.");
              } else {
                setShowGuide(true);
              }
            }}
          >
            <Download className="size-3.5" />
            {isInstallable ? "Install Android App" : "How to install on Android"}
          </Button>
        ) : (
          <span className="font-mono text-[0.625rem] uppercase tracking-wider text-ok">
            Installed
          </span>
        )}
      </div>
      <InstallGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        isIOS={isIOS}
        isInstallable={isInstallable}
        onInstall={install}
      />
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 left-4 z-50 flex items-center gap-2 rounded-md border border-warn/40 bg-card px-3 py-1.5 text-xs font-medium text-warn md:bottom-4"
    >
      <WifiOff className="size-3.5 shrink-0" aria-hidden="true" />
      <span>Offline mode — cached workouts &amp; local data active</span>
    </div>
  );
}
