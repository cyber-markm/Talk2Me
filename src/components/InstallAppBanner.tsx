"use client";

import { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { SUPPORT_CONFIG } from "@/lib/support";

const DISMISS_STORAGE_KEY = "talk2me_install_dismissed_v1";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isCapacitor = Boolean(
      (window as Window & { Capacitor?: unknown }).Capacitor
    );
    const isStandalone =
      isCapacitor ||
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    try {
      if (localStorage.getItem(DISMISS_STORAGE_KEY) === "1") return;
    } catch {
      // ignore storage errors
    }

    setDismissed(false);

    const ua = navigator.userAgent || "";
    const iosDevice = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    if (iosDevice && isSafari) {
      setShowIosHint(true);
    } else if (/android/i.test(ua)) {
      setIsAndroid(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowIosHint(false);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setIsAndroid(false);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    setShowIosHint(false);
    setIsAndroid(false);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDismissed(true);
      }
    } catch {
      // ignore
    } finally {
      setDeferredPrompt(null);
      setInstalling(false);
    }
  };

  if (dismissed || (!deferredPrompt && !showIosHint && !isAndroid)) {
    return null;
  }

  return (
    <div className="glass-card flex flex-col gap-3 rounded-2xl !border-[#DEC994] p-3.5 dark:!border-[#C9A962]/30 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex items-start gap-3 sm:items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF6E8] text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/12 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
            {showIosHint
              ? "Add Talk2Me to Home Screen"
              : "Install Talk2Me on Your Phone"}
          </p>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {showIosHint ? (
              <>
                Tap the{" "}
                <Share className="mx-0.5 inline h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />{" "}
                Share button in Safari, then choose{" "}
                <strong>Add to Home Screen</strong>.
              </>
            ) : (
              "Install the full-screen app or grab the Android APK for quick practice anytime."
            )}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        {deferredPrompt && (
          <button
            type="button"
            disabled={installing}
            onClick={() => void handleInstall()}
            className="gold-shimmer inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B162C] px-4 py-2 text-xs font-extrabold text-[#F6F3EC] shadow-xs transition hover:bg-[#132242] disabled:opacity-60 dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            <Download className="h-3.5 w-3.5" />
            Install Web App
          </button>
        )}
        {isAndroid && (
          <a
            href={SUPPORT_CONFIG.androidApkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold shadow-xs transition ${
              deferredPrompt
                ? "border border-[#DEC994] bg-[#FBF6E8] text-[#7A5B1A] hover:bg-[#F5EBD0] dark:border-[#C9A962]/40 dark:bg-[#101B33] dark:text-[#E2CB92] dark:hover:bg-[#162544]"
                : "gold-shimmer bg-[#0B162C] text-[#F6F3EC] hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Download APK
          </a>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
          className="rounded-xl p-2 text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
