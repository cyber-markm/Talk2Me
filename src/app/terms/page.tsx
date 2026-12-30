import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";

export const metadata = {
  title: "Terms of Use & Disclaimers — Talk2Me",
  description:
    "Important disclaimers, acceptable use, and terms of use for Talk2Me.",
};

export default function TermsPage() {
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
            href="/privacy"
            className="text-xs font-semibold text-[#8C6B23] hover:underline dark:text-[#D8BE82]"
          >
            Privacy Policy
          </Link>
        </div>

        <article className="glass-card space-y-6 rounded-3xl p-6 sm:p-8">
          <header className="space-y-2 border-b border-[#E6E0D3] pb-5 dark:border-[#1A2640]">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FBF6E8] px-3 py-1 text-xs font-bold text-[#7A5B1A] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/12 dark:text-[#E2CB92] dark:ring-[#C9A962]/25">
              <ShieldAlert className="h-3.5 w-3.5" />
              Important Notice
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              Terms of Use &amp; Disclaimers
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Last updated: December 30, 2026
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              1. Educational Practice Only
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Talk2Me is an English speaking practice tool powered by artificial
              intelligence. All conversation partners, mock interviewers,
              teleprompter scores, and feedback tips are simulated for learning
              purposes only. Talk2Me does <strong>not</strong> provide real HR
              recruiting, hiring decisions, employment guarantees, visa or
              immigration approval, medical diagnosis, legal advice, or
              financial advice.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              2. AI Accuracy Notice
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              AI-generated replies, translations, scripts, and speaking scores
              may occasionally be inaccurate, incomplete, or unnatural. Scores
              are rough practice indicators to help build confidence—never
              official language certifications. Always verify important
              real-world information with a qualified person or official source.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              3. Do Not Share Sensitive Personal Information
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Never type or speak real passwords, PINs, bank or credit card
              numbers, government ID numbers, confidential company information,
              or private medical details during practice—even inside bank,
              clinic, or job interview roleplays. Always use fictional examples.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              4. Acceptable Use &amp; Age Requirement
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Talk2Me is intended for users aged 13 and older (or with
              parent/guardian permission where required by local law). You agree
              not to misuse the service for unlawful, abusive, harassing, or
              automated/spam activity, or attempt to bypass rate limits or
              security protections.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              5. &ldquo;As-Is&rdquo; Service &amp; Limitation of Liability
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Talk2Me is provided &ldquo;as is&rdquo; and &ldquo;as
              available&rdquo; without warranties of any kind, including
              uninterrupted uptime or specific learning or job outcomes. To the
              maximum extent permitted by applicable law, Talk2Me and its
              creators are not liable for any indirect, incidental, or
              consequential damages arising from your use of the app, including
              job application outcomes or decisions made based on AI feedback.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              6. Changes to These Terms
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              We may update these terms as Talk2Me grows. Continued use of the
              app after updates means you accept the revised terms.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
