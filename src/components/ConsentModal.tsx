"use client";

import Link from "next/link";
import { Lock, ShieldCheck, Sparkles, UserCheck } from "lucide-react";

interface ConsentModalProps {
  onAccept: () => void;
  onCancel: () => void;
}

export function ConsentModal({ onAccept, onCancel }: ConsentModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050914]/55 p-4 backdrop-blur-sm dark:bg-black/75">
      <div className="glass-card animate-modal-in w-full max-w-md space-y-5 rounded-3xl p-6 sm:p-7">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF6E8] px-3 py-1 text-xs font-bold text-[#7A5B1A] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/12 dark:text-[#E2CB92] dark:ring-[#C9A962]/25">
            <ShieldCheck className="h-3.5 w-3.5" />
            Quick Safety Notice
          </div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
            Before You Start Practicing
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            A quick heads-up so your practice stays safe, private, and clear.
          </p>
        </div>

        <ul className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <li className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
            <span>
              <strong className="text-[#0B1324] dark:text-[#F4F2EC]">
                AI Practice Only:
              </strong>{" "}
              You&apos;re speaking with an AI coach—not a real recruiter,
              doctor, bank officer, or legal advisor.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
            <span>
              <strong className="text-[#0B1324] dark:text-[#F4F2EC]">
                Keep Personal Info Private:
              </strong>{" "}
              Never share real passwords, card numbers, government IDs, or
              confidential work secrets.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
            <span>
              <strong className="text-[#0B1324] dark:text-[#F4F2EC]">
                No Guaranteed Outcomes:
              </strong>{" "}
              Scores and feedback are just for building speaking confidence—not
              a guarantee of job offers or visas.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              <strong className="text-[#0B1324] dark:text-[#F4F2EC]">
                Microphone &amp; Privacy:
              </strong>{" "}
              Audio is processed by Google Gemini AI to reply and give feedback,
              and isn&apos;t saved on Talk2Me servers.
            </span>
          </li>
        </ul>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          By continuing, you agree to our{" "}
          <Link
            href="/terms"
            className="font-semibold text-[#8C6B23] underline underline-offset-2 dark:text-[#D8BE82]"
          >
            Terms of Use
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            className="font-semibold text-[#8C6B23] underline underline-offset-2 dark:text-[#D8BE82]"
          >
            Privacy Policy
          </Link>
          .
        </p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#E2DCD0] bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1324] transition hover:bg-[#F2EFE7] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200 dark:hover:bg-[#121D35]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="gold-shimmer rounded-xl bg-[#0B162C] px-5 py-2.5 text-xs font-extrabold text-[#F6F3EC] shadow-xs transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            I Agree — Start Practicing
          </button>
        </div>
      </div>
    </div>
  );
}
