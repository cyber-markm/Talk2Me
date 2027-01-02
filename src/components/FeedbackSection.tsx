"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  Send,
  Star,
  WifiOff,
} from "lucide-react";
import { SUPPORT_CONFIG } from "@/lib/support";

type FeedbackCategory = "feature" | "voice" | "bug" | "general";

const DRAFT_KEY = "talk2me_feedback_draft_v1";

const CATEGORIES: Array<{ id: FeedbackCategory; label: string }> = [
  { id: "feature", label: "Feature Idea" },
  { id: "voice", label: "Voice & Accents" },
  { id: "bug", label: "Bug Report" },
  { id: "general", label: "General" },
];

const RATING_LABELS: Record<number, string> = {
  1: "Needs work",
  2: "Fair",
  3: "It's okay",
  4: "Really good",
  5: "Loving it!",
};

interface FeedbackSectionProps {
  isOnline: boolean;
}

export function FeedbackSection({ isOnline }: FeedbackSectionProps) {
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState<FeedbackCategory>("feature");
  const [message, setMessage] = useState("");
  const [senderName, setSenderName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Restore draft message so offline users never lose what they typed
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) setMessage(saved.slice(0, 800));
    } catch {
      // ignore
    }
  }, []);

  const handleMessageChange = (value: string) => {
    setMessage(value);
    setError(null);
    try {
      if (value) localStorage.setItem(DRAFT_KEY, value.slice(0, 800));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setError("Please write a short note (at least 5 characters).");
      return;
    }
    if (!isOnline) {
      setError(
        "You're offline right now — your note is saved safely here until you reconnect."
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const isMobilePwa =
        typeof window !== "undefined" &&
        (window.matchMedia?.("(display-mode: standalone)").matches ||
          (navigator as Navigator & { standalone?: boolean }).standalone ===
            true);

      const res = await fetch("/api/user-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          category,
          message: trimmed,
          senderName: senderName.trim() || undefined,
          isMobilePwa,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not send feedback right now.");
      }

      setSubmitted(true);
      setMessage("");
      setSenderName("");
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send feedback right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="feedback-section"
      className="glass-card scroll-mt-20 space-y-5 rounded-3xl p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF6E8] text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/12 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
          <MessageSquarePlus className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
            Share Your Feedback
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
            Spotted a bug, want a new accent or topic, or have an idea? Tell the
            creator directly.
          </p>
        </div>
      </div>

      {submitted ? (
        <div className="space-y-4 rounded-2xl border border-[#DEC994] bg-[#FBF6E8] p-5 text-center dark:border-[#C9A962]/30 dark:bg-[#101B33]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              Salamat! Your feedback was received.
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
              Every suggestion helps make Talk2Me better for learners
              everywhere.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setRating(5);
                setCategory("feature");
              }}
              className="rounded-xl border border-[#E2DCD0] bg-white px-4 py-2 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC]"
            >
              Send another note
            </button>
            <a
              href={SUPPORT_CONFIG.creatorPortfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B162C] px-4 py-2 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              Visit Creator&apos;s Portfolio
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {/* Star Rating */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] px-4 py-3 dark:border-[#1A2640] dark:bg-[#080F1E]">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= rating;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="rounded-lg p-1 transition hover:scale-110 active:scale-95"
                  >
                    <Star
                      className={`h-6 w-6 transition ${
                        filled
                          ? "fill-[#C9A962] text-[#C29F52] dark:fill-[#D8BE82] dark:text-[#D8BE82]"
                          : "text-slate-300 dark:text-slate-600"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-bold text-[#8C6B23] dark:text-[#D8BE82]">
              {RATING_LABELS[rating]}
            </span>
          </div>

          {/* Category pills */}
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((item) => {
              const active = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                      : "border-[#E2DCD0] bg-white text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300 dark:hover:border-[#C9A962]/45"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Message textarea */}
          <div className="space-y-1.5">
            <textarea
              rows={3}
              maxLength={800}
              value={message}
              onChange={(e) => handleMessageChange(e.target.value)}
              placeholder="What do you like, what should we improve, or what scenario/sound drill should we add next?"
              className="w-full resize-none rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none transition focus:border-[#C29F52] focus:bg-white focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>No sensitive personal info needed.</span>
              <span className="tabular-nums">{message.length}/800</span>
            </div>
          </div>

          {/* Optional name + Submit */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              enterKeyHint="send"
              maxLength={80}
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Your name or contact (optional)"
              className="flex-1 rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none transition focus:border-[#C29F52] focus:bg-white focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
            />
            <button
              type="submit"
              disabled={submitting || !isOnline}
              className="gold-shimmer inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0B162C] px-6 py-2.5 text-sm font-extrabold text-[#F6F3EC] shadow-xs transition hover:bg-[#132242] disabled:opacity-55 dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B] sm:w-auto"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {submitting ? "Sending..." : "Send Feedback"}
            </button>
          </div>

          {!isOnline && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-[#8C6B23] dark:text-[#D8BE82]">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              Offline right now — your note stays saved until you&apos;re back
              online.
            </p>
          )}

          {error && (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-900 [overflow-wrap:anywhere] dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-100">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
