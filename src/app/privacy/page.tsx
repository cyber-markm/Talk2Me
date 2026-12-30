import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — Talk2Me",
  description:
    "How Talk2Me handles microphone audio, transcripts, and local device storage.",
};

export default function PrivacyPage() {
  return (
    <div className="relative min-h-screen px-4 py-10 text-[#0B1324] dark:text-[#F4F2EC] sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-24 -top-32 h-[24rem] w-[30rem] rounded-full bg-[#0B162C]/5 blur-3xl dark:bg-[#162B54]/30" />
        <div className="absolute right-0 -top-28 h-[24rem] w-[32rem] rounded-full bg-[#C9A962]/8 blur-3xl dark:bg-[#C9A962]/7" />
      </div>

      <main className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-[#0B1324] dark:text-slate-300 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Talk2Me
          </Link>
          <Link
            href="/terms"
            className="text-xs font-semibold text-[#8C6B23] hover:underline dark:text-[#D8BE82]"
          >
            Terms of Use
          </Link>
        </div>

        <article className="glass-card space-y-6 rounded-3xl p-6 sm:p-8">
          <header className="space-y-2 border-b border-[#E6E0D3] pb-5 dark:border-[#1A2640]">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FBF6E8] px-3 py-1 text-xs font-bold text-[#7A5B1A] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/12 dark:text-[#E2CB92] dark:ring-[#C9A962]/25">
              <Lock className="h-3.5 w-3.5" />
              Your Privacy Matters
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Last updated: December 30, 2026
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              1. Microphone Audio &amp; Transcript Processing
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Talk2Me only accesses your microphone when you explicitly start a
              live voice call or turn on voice recording inside Teleprompter.
              Your audio and/or session transcript is transmitted securely to
              Google&apos;s Gemini API solely to generate real-time replies,
              fresh scripts, and speaking feedback. Talk2Me requests{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                store: false
              </code>{" "}
              on API interactions and does not operate a server database storing
              your voice recordings. If you turn on the optional Teleprompter
              Camera Preview, the video stays strictly on your device inside
              your browser and is never recorded to a server or uploaded
              anywhere.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              2. Data Stored Locally on Your Device
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Your Practice History (text summaries and feedback scores),
              Light/Dark theme choice, and one-time safety acknowledgment are
              saved strictly inside your browser&apos;s local storage on this
              device. You can delete all saved history in one click anytime from{" "}
              <strong>History → Clear Saved History</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              3. Third-Party Services &amp; Logs
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Real-time voice and text features are powered by Google&apos;s
              Gemini API and are subject to Google&apos;s applicable API terms
              and privacy policies. Basic temporary request rate-limiting may
              process your IP address in memory strictly to prevent spam and
              protect service availability.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              4. No Sale of Personal Data &amp; Your Choices
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Talk2Me does not sell, rent, or trade your personal information to
              advertisers or third parties. In line with global privacy
              standards—including the Philippine Data Privacy Act (RA 10173)—you
              remain in control of your data: you may decline microphone access
              at any time, use Teleprompter in <strong>Read Only</strong> mode,
              clear your local browser history anytime, and avoid sharing
              sensitive personal details during practice.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
