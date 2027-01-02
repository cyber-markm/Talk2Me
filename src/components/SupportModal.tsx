"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Heart, Share2, X } from "lucide-react";
import { shareTalk2MeApp } from "@/lib/share-app";
import { SUPPORT_CONFIG } from "@/lib/support";

interface SupportModalProps {
  onClose: () => void;
}

export function SupportModal({ onClose }: SupportModalProps) {
  const [copied, setCopied] = useState(false);
  const [shareState, setShareState] = useState<null | "shared" | "copied">(null);

  const handleShareApp = async () => {
    const result = await shareTalk2MeApp();
    if (result === "shared" || result === "copied") {
      setShareState(result);
      window.setTimeout(() => setShareState(null), 2200);
    }
  };

  const handleCopyGcash = async () => {
    if (!SUPPORT_CONFIG.gcashNumber) return;
    try {
      await navigator.clipboard.writeText(SUPPORT_CONFIG.gcashNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const displayHost = (() => {
    try {
      return new URL(SUPPORT_CONFIG.creatorPortfolioUrl).host;
    } catch {
      return "markm-portfolio.vercel.app";
    }
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050914]/55 p-4 backdrop-blur-sm dark:bg-black/75">
      <div className="glass-card animate-modal-in w-full max-w-md space-y-5 rounded-3xl p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF6E8] px-3 py-1 text-xs font-bold text-[#7A5B1A] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/12 dark:text-[#E2CB92] dark:ring-[#C9A962]/25">
              <Heart className="h-3.5 w-3.5" />
              Support the Creator
            </div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              Meet the Creator Behind Talk2Me
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
            aria-label="Close support modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Talk2Me is a free, no-account English speaking app created by{" "}
          <strong className="text-[#0B162C] dark:text-[#D8BE82]">
            {SUPPORT_CONFIG.creatorName}
          </strong>
          . Want to learn more about me, explore my other projects, or reach out
          for work and collaborations? Visit my portfolio!
        </p>

        {/* Primary link to Creator's Portfolio */}
        <div className="space-y-1.5">
          <a
            href={SUPPORT_CONFIG.creatorPortfolioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="gold-shimmer inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B162C] px-5 py-3 text-sm font-extrabold text-[#F6F3EC] shadow-sm transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            <Heart className="h-4 w-4" />
            Visit Creator&apos;s Portfolio
            <ExternalLink className="h-3.5 w-3.5 opacity-85" />
          </a>
          <p className="text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {displayHost}
          </p>
          <button
            type="button"
            onClick={handleShareApp}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2DCD0] bg-white px-5 py-2.5 text-xs font-extrabold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60 sm:text-sm"
          >
            {shareState ? (
              <>
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {shareState === "shared" ? "Shared!" : "Link Copied!"}
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
                Share Talk2Me with a Friend
              </>
            )}
          </button>
        </div>

        {/* Optional GCash Card */}
        {SUPPORT_CONFIG.gcashNumber && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#DEC994] bg-[#FBF6E8] p-4 dark:border-[#C9A962]/30 dark:bg-[#101B33]">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                Or via GCash
              </p>
              {SUPPORT_CONFIG.gcashName && (
                <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {SUPPORT_CONFIG.gcashName}
                </p>
              )}
              <p className="font-mono text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                {SUPPORT_CONFIG.gcashNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyGcash}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#C9A962]/40 dark:bg-[#080F1E] dark:text-[#D8BE82]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        )}

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
          <Heart className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
          Thank you for practicing with Talk2Me — every visit and message means
          a lot.
        </p>
      </div>
    </div>
  );
}
