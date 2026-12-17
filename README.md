# Gym Overload Tracker

Fast, mobile-first Progressive Web App (PWA) for tracking **progressive overload workouts**, **AI-parsed meal macros (Gemini 2.5 Flash)**, and **dual-axis body weight trends**, backed by **Supabase (PostgreSQL + Google SSO + RLS)** and hosted on **Vercel**.

---

## Quick Start (When You're Back)

### 1. Install Dependencies
```bash
cd /Users/paballomoeletsi/Projects/gym-progress-app
npm install
```

### 2. Run Database Schema & Seed Data in Supabase
1. Open your Supabase project -> **SQL Editor** -> **New Query**.
2. Open [`supabase/001_schema_and_rls.sql`](supabase/001_schema_and_rls.sql), replace `'YOUR_EMAIL@gmail.com'` inside `public.is_owner()` with your real Google account email, and run it.
3. Open [`supabase/002_seed_exercises.sql`](supabase/002_seed_exercises.sql) and run it to pre-load all 31 exercises.

### 3. Add Your Real Credentials to `.env.local`
Replace the placeholder values in `.env.local`:
```ini
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
CRON_SECRET=REPLACE_WITH_RANDOM_32_CHAR_SECRET
```
*(Configure Google OAuth in Google Cloud Console & Supabase -> Authentication -> Providers -> Google as outlined in the implementation guide.)*

### 4. Verify & Run Locally
```bash
npm test          # Runs progressive overload & analytics unit tests
npm run typecheck # TypeScript verification
npm run build     # Production build check
npm run dev       # Starts local server at http://localhost:3000
```

---

## Project Structure

- `supabase/001_schema_and_rls.sql` — Tables (`exercises`, `workout_sets`, `meals`, `macro_targets`, `weigh_ins`), indexes, and single-user RLS policies
- `supabase/002_seed_exercises.sql` — 31 pre-configured exercises
- `src/app/page.tsx` — **Workout** tab: fast mobile set logger, progressive overload targets, RIR chips, rest timer, add machine modal
- `src/app/exercises/page.tsx` — **Charts** tab: per-exercise weight / reps / volume time-series charts, PR stats, edit & archive exercises
- `src/app/macros/page.tsx` — **Macros** tab: Gemini 2.5 Flash structured meal macro parser, manual entry fallback, daily progress bars, editable targets
- `src/app/weight/page.tsx` — **Weight** tab: quick weigh-in upsert, dual-axis annotated weight & delta chart
- `src/app/login/page.tsx` & `src/app/auth/callback/route.ts` — Google SSO via Supabase SSR
- `src/app/api/parse-meal/route.ts` — Authenticated Gemini 2.5 Flash structured JSON macro parser
- `src/app/api/keep-alive/route.ts` & `vercel.json` — Bi-weekly cron keeping free-tier Supabase active
- `src/app/manifest.ts` & `public/icon-*.png` — Standalone fullscreen mobile PWA support
- `src/lib/overload.ts` & `src/lib/analytics.ts` — Progressive overload recommendation engine & chart analytics
- `tests/` — Automated unit tests (`npm test`)
