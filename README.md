# Talk2Me — AI English Speaking Coach, Teleprompter & Sound Drills

Practice speaking English out loud with confidence — zero account required, works online and offline, designed for aspiring English speakers (with dedicated **Bisaya** & **Tagalog** tips).

Built with **Next.js 16**, **TypeScript**, **Tailwind CSS v4**, and the **Google Gemini API** (`gemini-live-1` over WebRTC, `gemini-3.8-flash-lite-tts` for natural accent audio, and `gemini-helium` for structured scorecards and script generation).

## Features

- **Live Native-Accent Conversations:** Choose **American**, **British**, **Australian**, **Canadian**, or **International Business English** with **1-Tap Accent Previews** (`gemini-3.8-flash-lite-tts`), 30 real-world scenarios across 6 categories, plus custom situations.
- **Job Interview Coach:** Practice 5 interview tracks (Customer Service/BPO, Virtual Assistant, Tech Remote, Sales, General HR) with selectable interviewer styles, optional Job Description & background tailoring, plus a **100% Offline Self-Practice** mode (record & replay).
- **Teleprompter Studio:** Read scrolling scripts like a **TV Reporter**, **Pilot / Flight Crew**, **TV Show Host**, **Keynote Speaker**, or **Fast & Clear Drill** with live speed/size controls, eye-line focus band, local-only Camera Mirror preview, AI script generator, and multimodal audio scoring.
- **Bisaya & Tagalog Sound Drills:** Short "Repeat After Me" drills for **P/F**, **B/V**, **TH**, **Short vs Long Vowels**, and **Crisp Word Endings** powered by natural Gemini 3.8 TTS audio (with automatic offline device fallback), Normal/Slow speed, and record-and-compare replay.
- **Shareable Scorecards & Offline Progress:** Download or share a **1080×1350 Midnight Navy & Champagne Gold** scorecard PNG, track your **Daily Streak**, save tricky words in **My Phrasebook**, and review **Practice History** offline via `localStorage`.
- **Installable Mobile PWA:** Full-screen installable web app (`manifest.json`, PNG icons, service worker caching), **Screen Wake Lock** during calls & teleprompter reads, and safe-area polish for notched phones.
- **User Feedback Section:** Zero-database feedback card with 1–5 star rating, categories, offline draft persistence, structured server logging, and optional Discord/Slack/Formspree webhook notifications.

## Security & Privacy

- **Server-Side API Keys:** `GEMINI_API_KEY` stays strictly on the server — never exposed in client bundles or APKs.
- **Rate Limiting:** Burst + daily limits per hashed IP via [rate-limit.ts](src/lib/rate-limit.ts) (in-memory locally, optional **Upstash Redis** REST for persistent serverless limits).
- **Zero Accounts / Zero Database:** Progress, phrasebook, history, and theme stay in the user's browser; API calls request `store: false`.
- **Legal Pages:** Includes `/terms` (Terms of Use & Disclaimers), `/privacy` (Privacy Policy including local-only camera notice), and a one-time AI Safety Notice modal.

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Open `.env.local` and set `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey).

3. **Run the dev server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Deploy to Vercel

1. Push this repository to GitHub (`.env.local` is already git-ignored).
2. Go to [vercel.com/new](https://vercel.com/new) and import `cyber-markm/Talk2Me`.
3. Add Environment Variables:
   - `GEMINI_API_KEY` *(required)*
   - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` *(optional — persistent rate limits)*
   - `FEEDBACK_WEBHOOK_URL` *(optional — HTTPS Discord/Slack/Formspree webhook for user feedback)*
   - `NEXT_PUBLIC_CREATOR_URL`, `NEXT_PUBLIC_CREATOR_NAME`, `NEXT_PUBLIC_GCASH_NAME`, `NEXT_PUBLIC_GCASH_NUMBER` *(optional)*
4. Click **Deploy**. HTTPS is enabled automatically so microphone & camera work on Android and iPhone.

## Android APK Packaging

Once deployed to HTTPS on Vercel, never embed API keys inside an APK. Package the live HTTPS URL as an Android `.apk` using either **PWABuilder** (TWA) or **Capacitor** (via GitHub Actions cloud build).
