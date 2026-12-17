# Mobile Gym Progressive Overload, Macro & Bodyweight Tracker
## End-to-End Implementation Guide (Junior Engineer Edition)

---

## 1. Architecture FAQ: Accounts, Databases & Cloud Setup

Before installing anything, let's clarify what accounts and databases you need and why.

### Q1: Do we need a Database (DB)?
**Yes.** Unlike Google Sheets (where the spreadsheet *is* the database), a Vercel web application is **stateless**—every time your server functions finish running, their memory is wiped. You need a persistent relational database (PostgreSQL) to permanently store:
1. Your master list of 31+ exercises and any new machines you add at the gym.
2. Every individual workout set (date, weight in kg, reps/seconds, RIR, notes).
3. Your daily meals and parsed Gemini macro numbers (`kcal`, `protein`, `carbs`, `fats`, `fiber`).
4. Your body weight weigh-ins over time.

### Q2: Do I need a new cloud account if I already have a Google Cloud (GCP) account?
**You will keep and use your existing Google Cloud account**, and connect it to **three free developer platforms** (all of which allow you to sign up in one click using GitHub or Google):

| Platform | Do you already have it? | Why we use it (and why not raw GCP for everything) | Cost |
| :--- | :--- | :--- | :--- |
| **1. Google Cloud (GCP)** | **Yes (Existing)** | Used for **Google OAuth 2.0 Credentials** (so you can log in with your Google Account via SSO) and your **Gemini API Key** (via Google AI Studio, linked to your GCP project) for AI meal macro parsing. *(Note: Hosting a PostgreSQL DB directly on GCP Cloud SQL costs ~$10–$50+/mo minimum, which is why we use Supabase for the DB instead!)* | **$0 / mo** |
| **2. GitHub** | Likely / Free signup | Stores your Next.js source code repository and triggers automatic deployments whenever you push code. | **$0 / mo** |
| **3. Supabase** | New (Free signup) | Hosts your **PostgreSQL Database** + handles **Google SSO Authentication sessions** and **Row-Level Security (RLS)** so nobody else on the internet can read or modify your gym logs. | **$0 / mo** |
| **4. Vercel** | New (Free signup) | Hosts your **Next.js Frontend & API Routes** with automatic HTTPS, global CDN, and mobile PWA support. | **$0 / mo** |

---

## 2. System Architecture Overview

```text
+-----------------------------------------------------------------------+
|                        YOUR MOBILE PHONE (PWA)                        |
|  - Installed on iOS / Android Home Screen                             |
|  - Views: Today's Workout | Exercise Charts | AI Macros | Body Weight |
+-----------------------------------+-----------------------------------+
                                    | HTTPS
                                    v
+-----------------------------------------------------------------------+
|                     VERCEL (Next.js 15 App Router)                    |
|                                                                       |
|  - Frontend UI: React + Tailwind CSS + Recharts (Dual-Axis & Trends)  |
|  - Overload Engine: TypeScript service computing Today's Set Target   |
|  - Server Route (/api/parse-meal): Calls Gemini 2.5 Flash Structured  |
|  - Cron Route (/api/keep-alive): Pings Supabase every 5 days          |
+-----------------+-----------------------------------+-----------------+
                  |                                   |
     Supabase SDK | (Auth + SQL Queries)              | REST / SDK
                  v                                   v
+-----------------------------------+   +-------------------------------+
|      SUPABASE (Backend/DB)        |   |   GOOGLE CLOUD (Existing)     |
|                                   |   |                               |
|  - PostgreSQL Database            |   |  - Google OAuth 2.0 Client    |
|  - Google OAuth Session Manager   |<->|    (Verifies your Gmail SSO)  |
|  - Row-Level Security (RLS)       |   |  - Gemini API (Macro JSON)    |
+-----------------------------------+   +-------------------------------+
```

---

## 3. Phase 1: Local Machine Prerequisites & Installs

Follow these steps on your laptop/desktop to prepare your local development environment.

### Step 1.1: Install Core Developer Tools
1. **Code Editor:** Download and install [Visual Studio Code (VS Code)](https://code.visualstudio.com/).
2. **Node.js (v20 LTS or v22 LTS):**
   * **macOS / Linux:** Install via `nvm` or download from [nodejs.org](https://nodejs.org/).
   * **Windows:** Download the LTS `.msi` installer from [nodejs.org](https://nodejs.org/).
   * Verify in your terminal:
     ```bash
     node -v   # Should print v20.x.x or v22.x.x
     npm -v    # Should print 10.x.x or higher
     ```
3. **Git:**
   * Verify Git is installed:
     ```bash
     git --version
     ```
   * If missing, install via Xcode Command Line Tools (`xcode-select --install` on Mac) or [git-scm.com](https://git-scm.com/) on Windows.

### Step 1.2: Recommended VS Code Extensions
Open VS Code, go to the Extensions tab (`Cmd+Shift+X` / `Ctrl+Shift+X`), and install:
* **ESLint**
* **Prettier - Code formatter**
* **Tailwind CSS IntelliSense**

---

## 4. Phase 2: Cloud Accounts, Google SSO & Gemini API Setup

Follow this exact sequence because Supabase and Google Cloud need each other's callback URLs.

### Step 2.1: Create Your Supabase Project
1. Go to [supabase.com](https://supabase.com/) and sign in with GitHub.
2. Click **New Project**.
   * **Name:** `gym-overload-tracker`
   * **Database Password:** Generate a strong password and **save it in your password manager**.
   * **Region:** Pick the region geographically closest to you (e.g., West EU / London / Frankfurt).
   * **Pricing Plan:** Free ($0/month).
3. Wait ~90 seconds for the database to provision.
4. Go to **Project Settings (gear icon) -> Data API** and copy two values to a temporary scratchpad:
   * `Project URL` (looks like `https://abcdefghijklm.supabase.co`)
   * `anon` `public` API Key (long string starting with `eyJ...`)

### Step 2.2: Configure Google OAuth SSO in Your Existing Google Cloud Account
1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Select an existing project or click **New Project** -> name it `Gym Tracker App`.
3. **Configure OAuth Consent Screen:**
   * Navigate to **APIs & Services -> OAuth consent screen**.
   * Choose **External** user type -> Click **Create**.
   * Fill in **App name** (`Gym Overload Tracker`), **User support email** (your Gmail), and **Developer contact information** (your Gmail).
   * Click **Save and Continue** through Scopes.
   * Under **Test users**, add your personal Gmail address. *(Tip: Once working, you can click "Publish App" so your refresh tokens don't expire every 7 days, or keep it restricted to your email inside our database RLS policy!)*
4. **Create OAuth Client ID:**
   * Navigate to **APIs & Services -> Credentials**.
   * Click **+ Create Credentials -> OAuth client ID**.
   * **Application type:** `Web application`
   * **Name:** `Supabase Auth Callback`
   * **Authorized JavaScript origins:**
     * `http://localhost:3000` (for local testing)
   * **Authorized redirect URIs:**
     * Go to your Supabase Dashboard -> **Authentication -> Providers -> Google**. Copy the **Callback URL (for OAuth)** shown there. It looks like:
       `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback`
     * Paste that exact URL into Google Cloud's **Authorized redirect URIs**.
   * Click **Create**.
   * Copy the **Client ID** and **Client Secret**.

### Step 2.3: Link Google OAuth into Supabase
1. Return to your Supabase Dashboard -> **Authentication -> Providers -> Google**.
2. Toggle **Enable Sign in with Google** to **ON**.
3. Paste your **Client ID** and **Client Secret** from Google Cloud.
4. Click **Save**.

### Step 2.4: Get Your Gemini API Key (Linked to Your Google Cloud Project)
1. Go to [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Click **Create API key** and select your `Gym Tracker App` Google Cloud project.
3. Copy the key (starts with `AIza...`) to your scratchpad. **Never commit this key to GitHub.**

---

## 5. Phase 3: Database Schema, Security (RLS) & Seed Data

We will create 4 PostgreSQL tables, lock them down with **Row-Level Security (RLS)** so **only your Google Account** can access them, and pre-seed all **31 of your current exercises**.

### Step 3.1: Run the SQL Migration in Supabase
1. In your Supabase Dashboard, click **SQL Editor** in the left sidebar.
2. Click **+ New query**, paste the entire SQL script below, **replace `your.email@gmail.com` on line 18 with your actual Google login email**, and click **Run**:

```sql
-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Helper function to enforce SINGLE-USER security (Only YOUR Gmail can read/write)
-- IMPORTANT: Replace 'your.email@gmail.com' below with your actual Google account email!
create or replace function public.is_owner()
returns boolean
language sql
security definer
stable
as $$
  select (auth.jwt() ->> 'email') = 'your.email@gmail.com';
$$;

-- 2. EXERCISES TABLE (Supports adding new machines/exercises from your phone)
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null unique,
  category text not null default 'General',
  tracking_type text not null check (tracking_type in ('weighted_reps', 'bodyweight_reps', 'band_assisted', 'timed_seconds')),
  target_sets int not null default 3,
  min_target_reps int not null default 6,
  max_target_reps int not null default 8,
  weight_increment_kg numeric(5,2) not null default 2.50,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. WORKOUT SETS TABLE (Every set logged at the gym)
create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  logged_date date not null default current_date,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  set_number int not null check (set_number >= 1),
  weight_kg numeric(6,2) not null default 0,
  reps_or_secs int not null check (reps_or_secs >= 0),
  rir numeric(3,1) check (rir >= 0 and rir <= 10),
  notes text,
  created_at timestamptz not null default now()
);

create index idx_workout_sets_exercise_date on public.workout_sets(exercise_id, logged_date desc, set_number asc);

-- 4. MEALS & MACROS TABLE (Populated via Gemini AI structured parsing)
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  logged_date date not null default current_date,
  meal_type text not null check (meal_type in ('Breakfast', 'Lunch', 'Dinner', 'Pre-Workout', 'Post-Workout', 'Snack')),
  description text not null,
  kcal int not null default 0,
  protein_g numeric(5,1) not null default 0,
  carbs_g numeric(5,1) not null default 0,
  fats_g numeric(5,1) not null default 0,
  fiber_g numeric(5,1) not null default 0,
  created_at timestamptz not null default now()
);

create index idx_meals_date on public.meals(logged_date desc);

-- 5. DAILY MACRO TARGETS TABLE
create table public.macro_targets (
  id int primary key default 1 check (id = 1),
  kcal_target int not null default 2200,
  protein_target_g int not null default 160,
  carbs_target_g int not null default 220,
  fats_target_g int not null default 65,
  fiber_target_g int not null default 35
);

insert into public.macro_targets (id) values (1) on conflict do nothing;

-- 6. BODY WEIGHT WEIGH-INS TABLE
create table public.weigh_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  logged_date date not null unique,
  weight_kg numeric(5,2) not null check (weight_kg > 0),
  notes text,
  created_at timestamptz not null default now()
);

create index idx_weigh_ins_date on public.weigh_ins(logged_date asc);

-- 7. ENABLE ROW-LEVEL SECURITY (RLS) ON ALL TABLES
alter table public.exercises enable row level security;
alter table public.workout_sets enable row level security;
alter table public.meals enable row level security;
alter table public.macro_targets enable row level security;
alter table public.weigh_ins enable row level security;

create policy "Owner full access exercises" on public.exercises for all using (public.is_owner()) with check (public.is_owner());
create policy "Owner full access workout_sets" on public.workout_sets for all using (public.is_owner()) with check (public.is_owner());
create policy "Owner full access meals" on public.meals for all using (public.is_owner()) with check (public.is_owner());
create policy "Owner full access macro_targets" on public.macro_targets for all using (public.is_owner()) with check (public.is_owner());
create policy "Owner full access weigh_ins" on public.weigh_ins for all using (public.is_owner()) with check (public.is_owner());
```

### Step 3.2: Seed Your 31 Exercises
Still in the Supabase **SQL Editor**, run this second query to pre-load all 31 exercises from your Google Sheet with sensible progressive overload increments:

```sql
insert into public.exercises (name, category, tracking_type, target_sets, min_target_reps, max_target_reps, weight_increment_kg)
values
  ('Dips - full body weight', 'Push', 'bodyweight_reps', 3, 6, 8, 2.5),
  ('Dips - 35kg band', 'Push', 'band_assisted', 3, 6, 8, 0),
  ('Incline dumbbell chest press', 'Push', 'weighted_reps', 3, 6, 8, 2.0),
  ('Cable laterals', 'Push', 'weighted_reps', 3, 8, 12, 1.25),
  ('Reverse Wrist Curls', 'Forearms & Grip', 'weighted_reps', 3, 10, 15, 1.0),
  ('Finger wrist curls', 'Forearms & Grip', 'weighted_reps', 3, 10, 15, 2.5),
  ('Single arm reverse wrist curl', 'Forearms & Grip', 'weighted_reps', 3, 10, 15, 1.0),
  ('T bar row', 'Pull', 'weighted_reps', 3, 6, 8, 2.5),
  ('Lat pull down', 'Pull', 'weighted_reps', 3, 6, 8, 2.5),
  ('Wide grip row', 'Pull', 'weighted_reps', 3, 6, 8, 2.5),
  ('Single arm reverse fly', 'Pull', 'weighted_reps', 3, 8, 12, 1.25),
  ('Loaded lateral pull down machine', 'Pull', 'weighted_reps', 3, 6, 8, 2.5),
  ('Deadhangs', 'Forearms & Grip', 'timed_seconds', 3, 30, 60, 0),
  ('Pull ups', 'Pull', 'bodyweight_reps', 3, 6, 8, 2.5),
  ('Pull up negatives', 'Pull', 'bodyweight_reps', 3, 5, 8, 0),
  ('Pull up band assisted', 'Pull', 'band_assisted', 3, 6, 8, 0),
  ('Chest fly', 'Push', 'weighted_reps', 3, 8, 12, 2.5),
  ('Bulgarian split squats', 'Legs', 'weighted_reps', 3, 6, 8, 2.0),
  ('Leg press', 'Legs', 'weighted_reps', 3, 6, 8, 5.0),
  ('Calf raisers', 'Legs', 'weighted_reps', 3, 10, 15, 2.5),
  ('Leg extension', 'Legs', 'weighted_reps', 3, 8, 12, 2.5),
  ('Cable finger wrist curls', 'Forearms & Grip', 'weighted_reps', 3, 10, 15, 2.5),
  ('Single arm reverse cable wrist curls', 'Forearms & Grip', 'weighted_reps', 3, 10, 15, 1.25),
  ('Bench chest supported rows', 'Pull', 'weighted_reps', 3, 6, 8, 2.0),
  ('Pike push ups (body weight)', 'Push', 'bodyweight_reps', 3, 6, 8, 0),
  ('Incline push ups ( body weight)', 'Push', 'bodyweight_reps', 3, 8, 12, 0),
  ('Push ups (body weight)', 'Push', 'bodyweight_reps', 3, 8, 12, 0),
  ('Cable triceps pushdown', 'Push', 'weighted_reps', 3, 8, 12, 2.5),
  ('Single arm triceps pushdown', 'Push', 'weighted_reps', 3, 8, 12, 1.25),
  ('Dumbbell chest fly', 'Push', 'weighted_reps', 3, 8, 12, 2.0),
  ('Cable chest fly', 'Push', 'weighted_reps', 3, 8, 12, 1.25)
on conflict (name) do nothing;
```

---

## 6. Phase 4: Bootstrapping the Next.js Project Locally

Open your terminal, navigate to where you keep coding projects (e.g., `cd ~/Projects`), and run:

### Step 4.1: Initialize Next.js with TypeScript & Tailwind CSS
```bash
npx create-next-app@latest gym-overload-app \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*" \
  --use-npm

cd gym-overload-app
```

### Step 4.2: Install Required Packages
We need the Supabase SSR auth client, Google's official GenAI SDK, Recharts (for time-series & dual-axis charts), and Lucide icons:

```bash
npm install @supabase/supabase-js @supabase/ssr @google/genai recharts lucide-react clsx tailwind-merge
```

### Step 4.3: Create Your Local Environment Variables File
Create a file named `.env.local` in the root folder (`gym-overload-app/.env.local`). *(Next.js automatically ignores `.env.local` in `.gitignore` so your secrets stay safe.)*

```ini
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
GEMINI_API_KEY=AIzaSyYourGeminiApiKeyHere...
CRON_SECRET=pick_any_random_32_character_string_here
```

### Step 4.4: Target Folder Structure
Organize `src/` like this so every feature is clean and modular:

```text
src/
├── app/
│   ├── auth/
│   │   └── callback/route.ts       # Completes Google OAuth login handshake
│   ├── login/page.tsx              # "Sign in with Google" screen
│   ├── api/
│   │   ├── parse-meal/route.ts     # Server endpoint calling Gemini API for macros
│   │   └── keep-alive/route.ts     # Cron job preventing free Supabase DB pause
│   ├── exercises/page.tsx          # Per-exercise time-series charts + Add New Machine
│   ├── macros/page.tsx             # AI meal input + daily macro progress bars
│   ├── weight/page.tsx             # Weigh-in input + Dual-Axis annotated line chart
│   ├── manifest.ts                 # Makes app installable as mobile fullscreen PWA
│   ├── layout.tsx                  # Mobile bottom navigation bar
│   └── page.tsx                    # Home: Today's Workout logger + Overload Recs
├── components/
│   ├── BottomNav.tsx               # Thumb-friendly mobile tab bar
│   ├── OverloadBanner.tsx          # Shows "Today's Target: 3 x 8 @ 22.5 kg"
│   ├── ExerciseCharts.tsx          # Recharts time-series (Weight, Reps, Sets)
│   └── BodyWeightDualChart.tsx     # Dual Y-axis line chart with point labels
└── lib/
    ├── supabase/
    │   ├── client.ts               # Browser Supabase client
    │   ├── server.ts               # Server-side Supabase client
    │   └── middleware.ts           # Redirects unauthenticated visitors to /login
    └── overload.ts                 # Progressive Overload Recommendation Engine
```

---

## 7. Phase 5: Implementing Core Engineering Modules

Below is the exact production-ready logic for the four hardest parts of the system so a junior engineer doesn't get stuck on auth, overload math, AI parsing, or dual-axis Recharts.

### Module A: Supabase Google SSO Auth (`src/lib/supabase/client.ts` & `server.ts`)

Create `src/lib/supabase/client.ts`:
```typescript
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

Create `src/lib/supabase/server.ts`:
```typescript
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        },
      },
    }
  );
}
```

Create the OAuth callback handler at `src/app/auth/callback/route.ts`:
```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}
```

And trigger Google login from `src/app/login/page.tsx` using:
```typescript
const handleGoogleLogin = async () => {
  const supabase = createClient();
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });
};
```

---

### Module B: Progressive Overload Recommendation Engine (`src/lib/overload.ts`)

This implements your exact rule:
* **Rule:** Add `+1` to `+2` reps per session until you achieve **3 sets of 8 reps** (or the exercise's `target_sets × max_target_reps`), then automatically recommend bumping the weight by `weight_increment_kg` (e.g., `+2.5 kg`) and resetting target reps back to `min_target_reps` (e.g., `6 reps`).

Create `src/lib/overload.ts`:
```typescript
export interface ExerciseConfig {
  id: string;
  name: string;
  tracking_type: 'weighted_reps' | 'bodyweight_reps' | 'band_assisted' | 'timed_seconds';
  target_sets: number;          // Default: 3
  min_target_reps: number;      // Default: 6
  max_target_reps: number;      // Default: 8
  weight_increment_kg: number;  // Default: 2.5
}

export interface LoggedSet {
  logged_date: string;
  set_number: number;
  weight_kg: number;
  reps_or_secs: number;
  rir: number | null;
}

export interface OverloadRecommendation {
  status: 'FIRST_SESSION' | 'INCREASE_WEIGHT' | 'ADD_REPS';
  recommendedWeightKg: number;
  recommendedSets: number;
  recommendedRepsPerSet: number[];
  headline: string;
  reasoning: string;
}

export function calculateTodayRecommendation(
  exercise: ExerciseConfig,
  lastSessionSets: LoggedSet[]
): OverloadRecommendation {
  const unit = exercise.tracking_type === 'timed_seconds' ? 'sec' : 'reps';

  // Case 1: No history yet for this exercise
  if (!lastSessionSets || lastSessionSets.length === 0) {
    return {
      status: 'FIRST_SESSION',
      recommendedWeightKg: 0,
      recommendedSets: exercise.target_sets,
      recommendedRepsPerSet: Array(exercise.target_sets).fill(exercise.min_target_reps),
      headline: `Baseline Session: Aim for ${exercise.target_sets} × ${exercise.min_target_reps}–${exercise.max_target_reps} ${unit}`,
      reasoning: 'No previous history found. Pick a comfortable working weight leaving 2 RIR.',
    };
  }

  // Sort sets 1, 2, 3...
  const sorted = [...lastSessionSets].sort((a, b) => a.set_number - b.set_number);
  const workingWeight = Math.max(...sorted.map((s) => Number(s.weight_kg)));

  // Check if user completed all target_sets AND hit max_target_reps on EVERY set (e.g. 3 sets of >= 8 reps)
  const completedAllTargetSets = sorted.length >= exercise.target_sets;
  const hitCeilingOnAllSets =
    completedAllTargetSets &&
    sorted
      .slice(0, exercise.target_sets)
      .every((s) => s.reps_or_secs >= exercise.max_target_reps);

  // Case 2: Ready to move up in weight! (Hit 3 x 8)
  if (hitCeilingOnAllSets && exercise.weight_increment_kg > 0) {
    const nextWeight = Number((workingWeight + Number(exercise.weight_increment_kg)).toFixed(2));
    return {
      status: 'INCREASE_WEIGHT',
      recommendedWeightKg: nextWeight,
      recommendedSets: exercise.target_sets,
      recommendedRepsPerSet: Array(exercise.target_sets).fill(exercise.min_target_reps),
      headline: `Level Up! ${exercise.target_sets} × ${exercise.min_target_reps} ${unit} @ ${nextWeight} kg`,
      reasoning: `You hit ${exercise.target_sets} × ${exercise.max_target_reps} ${unit} @ ${workingWeight} kg last session. Add +${exercise.weight_increment_kg} kg today and build back from ${exercise.min_target_reps} ${unit}.`,
    };
  }

  // Case 3: Keep same weight and add +1 rep (or +5s for Deadhangs) per set up to max_target_reps
  const repStep = exercise.tracking_type === 'timed_seconds' ? 5 : 1;
  const nextRepsPerSet: number[] = [];

  for (let i = 0; i < exercise.target_sets; i++) {
    const prevReps = sorted[i]?.reps_or_secs ?? exercise.min_target_reps;
    const targetForThisSet = Math.min(exercise.max_target_reps, prevReps + repStep);
    nextRepsPerSet.push(targetForThisSet);
  }

  return {
    status: 'ADD_REPS',
    recommendedWeightKg: workingWeight,
    recommendedSets: exercise.target_sets,
    recommendedRepsPerSet: nextRepsPerSet,
    headline: `Today's Target: [${nextRepsPerSet.join(', ')}] ${unit} @ ${workingWeight} kg`,
    reasoning: `Last session you hit [${sorted.map((s) => s.reps_or_secs).join(', ')}] ${unit} @ ${workingWeight} kg. Push for +${repStep} ${unit} per set until you lock in ${exercise.target_sets} × ${exercise.max_target_reps}.`,
  };
}
```

---

### Module C: Gemini AI Meal Macro Parser (`src/app/api/parse-meal/route.ts`)

Unlike Google Sheets' `=AI()` formula (which sometimes adds text units or breaks comma splitting), we use **Gemini Structured Outputs (`responseSchema`)** so Gemini is **guaranteed** to return clean numeric JSON every single time.

Create `src/app/api/parse-meal/route.ts`:
```typescript
import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { createClient } from '@/lib/supabase/server';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function POST(request: Request) {
  // 1. Verify Google SSO user session first so random internet bots cannot use your API key
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { description, meal_type, logged_date } = await request.json();
  if (!description || typeof description !== 'string') {
    return NextResponse.json({ error: 'Meal description is required' }, { status: 400 });
  }

  // 2. Call Gemini 2.5 Flash with strict JSON schema
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `Estimate the nutritional macros accurately for this meal: "${description}"`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          kcal: { type: Type.INTEGER, description: 'Total calories in kcal' },
          protein_g: { type: Type.NUMBER, description: 'Protein in grams' },
          carbs_g: { type: Type.NUMBER, description: 'Total carbohydrates in grams' },
          fats_g: { type: Type.NUMBER, description: 'Total fat in grams' },
          fiber_g: { type: Type.NUMBER, description: 'Dietary fiber in grams' },
        },
        required: ['kcal', 'protein_g', 'carbs_g', 'fats_g', 'fiber_g'],
      },
    },
  });

  const macros = JSON.parse(response.text!);

  // 3. Save straight into Supabase PostgreSQL
  const { data, error } = await supabase
    .from('meals')
    .insert({
      logged_date,
      meal_type,
      description,
      kcal: macros.kcal,
      protein_g: macros.protein_g,
      carbs_g: macros.carbs_g,
      fats_g: macros.fats_g,
      fiber_g: macros.fiber_g,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ meal: data });
}
```

---

### Module D: Dual-Axis Annotated Body Weight Chart (`src/components/BodyWeightDualChart.tsx`)

This replicates your exact Google Sheet chart:
* **Two Line Series:** Overall Body Weight (`kg`) and Change vs. Previous (`kg`).
* **Dual Independent Y-Axes:** Left axis scaled tightly to your overall body weight; Right axis scaled independently to `+ / -` deltas.
* **Point Annotations:** `LabelList` draws compact numeric annotations directly above/below every data point.

Create `src/components/BodyWeightDualChart.tsx`:
```tsx
'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LabelList,
  ReferenceLine,
} from 'recharts';

export interface WeighInPoint {
  logged_date: string;
  weight_kg: number;
  delta_kg: number | null;
}

export function BodyWeightDualChart({ data }: { data: WeighInPoint[] }) {
  return (
    <div className="h-80 w-full rounded-2xl bg-slate-900 p-4 border border-slate-800">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 20, right: 20, left: 0, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey="logged_date" tick={{ fontSize: 11, fill: '#94a3b8' }} />

          {/* LEFT Y-AXIS: Absolute Body Weight (kg) */}
          <YAxis
            yAxisId="left"
            domain={['dataMin - 1', 'dataMax + 1']}
            tick={{ fontSize: 11, fill: '#38bdf8' }}
            unit="kg"
          />

          {/* RIGHT Y-AXIS: Change vs Previous (kg) on independent scale */}
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={['auto', 'auto']}
            tick={{ fontSize: 11, fill: '#34d399' }}
            unit="kg"
          />

          <Tooltip
            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
          />
          <Legend />
          <ReferenceLine yAxisId="right" y={0} stroke="#475569" strokeDasharray="3 3" />

          {/* Line 1: Overall Weight */}
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="weight_kg"
            name="Body Weight (kg)"
            stroke="#38bdf8"
            strokeWidth={2.5}
            dot={{ r: 4, fill: '#38bdf8' }}
          >
            <LabelList dataKey="weight_kg" position="top" fontSize={10} fill="#e0f2fe" />
          </Line>

          {/* Line 2: Change vs Previous */}
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="delta_kg"
            name="Change vs Prev (kg)"
            stroke="#34d399"
            strokeWidth={2}
            dot={{ r: 4, fill: '#34d399' }}
          >
            <LabelList dataKey="delta_kg" position="bottom" fontSize={10} fill="#d1fae5" />
          </Line>
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
```

---

### Module E: Add New Exercises / Machines Modal & Per-Exercise Time-Series

1. **Adding New Workouts & Machines:**
   * On the Workout or Exercises page, include an **"+ Add Exercise / Machine"** button that submits a simple form (`name`, `category`, `tracking_type`, `target_sets`, `min_target_reps`, `max_target_reps`, `weight_increment_kg`) to `supabase.from('exercises').insert(...)`. Because the dropdown fetches dynamically from `public.exercises`, any new machine appears immediately on your phone.
2. **Per-Exercise Time-Series Graphs:**
   * Query `workout_sets` filtered by `exercise_id`, grouped by `logged_date`:
     * `max_weight_kg`: `MAX(weight_kg)` on that date
     * `total_reps`: `SUM(reps_or_secs)` (or best-set reps) on that date
     * `total_sets`: `COUNT(*)` on that date
   * Render three clean `<LineChart>` components (or tab toggles) for **Weight (kg)**, **Reps**, and **Sets / Volume** over time.

---

### Module F: Mobile Fullscreen PWA (`src/app/manifest.ts`)

Adding this 18-line file makes iOS Safari and Android Chrome treat your Vercel website like a native fullscreen gym app without browser address bars:

```typescript
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gym Overload Tracker',
    short_name: 'Overload',
    description: 'Progressive overload, AI macros, and body weight tracker',
    start_url: '/',
    display: 'standalone',
    background_color: '#020617',
    theme_color: '#020617',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
```

---

### Module G: Free-Tier Supabase Keep-Alive Cron (`src/app/api/keep-alive/route.ts` & `vercel.json`)

Supabase's free tier pauses databases after 7 consecutive days of zero queries (e.g., if you take a 10-day vacation). A free Vercel Cron prevents this automatically.

Create `src/app/api/keep-alive/route.ts`:
```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { count } = await supabase.from('macro_targets').select('*', { count: 'exact', head: true });
  return NextResponse.json({ ok: true, pingedAt: new Date().toISOString(), count });
}
```

Create `vercel.json` in the project root (runs every Monday and Thursday at 08:00 UTC):
```json
{
  "crons": [
    {
      "path": "/api/keep-alive",
      "schedule": "0 8 * * 1,4"
    }
  ]
}
```

---

## 8. Phase 6: Local Testing Checklist

Before deploying to the cloud, test locally:

1. Start the local dev server:
   ```bash
   npm run dev
   ```
2. Open `http://localhost:3000` in Chrome.
3. Press `Cmd+Option+I` (Mac) or `F12` (Windows) and toggle the **Device Toolbar** (phone icon) to preview on an iPhone / Pixel screen dimension.
4. Verify:
   * Visiting `/` while logged out redirects to `/login`.
   * Clicking **Sign in with Google** logs you in via your Gmail and redirects back to `/`.
   * Selecting an exercise shows **Baseline Session** first, then after logging 3 sets of `7, 7, 6 @ 20 kg`, immediately updates the recommendation to `[8, 8, 7] @ 20 kg` (and once `8, 8, 8` is logged, recommends `3 × 6 @ 22.5 kg`).
   * Submitting a meal description calls `/api/parse-meal` and saves numeric `kcal`, `protein_g`, `carbs_g`, `fats_g`, `fiber_g`.
   * Logging 2+ weigh-ins plots two lines on independent Left/Right Y-axes with point labels.

---

## 9. Phase 7: Cloud Deployment to GitHub & Vercel

### Step 7.1: Push Code to GitHub
1. Go to [github.com/new](https://github.com/new) and create a **Private** repository named `gym-overload-app`.
2. In your terminal inside `gym-overload-app/`:
   ```bash
   git add .
   git commit -m "Initial build: Gym progressive overload PWA"
   git branch -M main
   git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/gym-overload-app.git
   git push -u origin main
   ```

### Step 7.2: Deploy on Vercel
1. Go to [vercel.com](https://vercel.com/) and sign up / log in using **Continue with GitHub**.
2. Click **Add New... -> Project** and **Import** your `gym-overload-app` repository.
3. Expand **Environment Variables** and add all 4 keys from your `.env.local`:
   * `NEXT_PUBLIC_SUPABASE_URL`
   * `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   * `GEMINI_API_KEY`
   * `CRON_SECRET`
4. Click **Deploy**. Wait ~60 seconds until you get your live URL (e.g., `https://gym-overload-app.vercel.app`).

### Step 7.3: Update Production OAuth Redirect URLs (Critical!)
Now that you have your real `.vercel.app` domain, tell Supabase and Google Cloud that it is trusted:
1. **In Supabase Dashboard:**
   * Go to **Authentication -> URL Configuration**.
   * Set **Site URL** to `https://gym-overload-app.vercel.app`.
   * Under **Redirect URLs**, add `https://gym-overload-app.vercel.app/**`.
   * Click **Save**.
2. **In Google Cloud Console:**
   * Go to **APIs & Services -> Credentials -> Your OAuth 2.0 Client ID**.
   * Under **Authorized JavaScript origins**, add `https://gym-overload-app.vercel.app`.
   * Click **Save**.

### Step 7.4: Install on Your Phone
1. **iPhone (Safari):** Open `https://gym-overload-app.vercel.app` -> Tap the **Share** icon -> Scroll down and tap **Add to Home Screen**.
2. **Android (Chrome):** Open `https://gym-overload-app.vercel.app` -> Tap the **3-dot menu** -> Tap **Install app** / **Add to Home screen**.

---

## 10. Phase 8: Migrating Your Existing Google Sheet Data (Optional)

Once you have logged a few weeks in your Google Sheet and are ready to cut over to the mobile app:
1. In Google Sheets, download each tab via **File -> Download -> Comma Separated Values (.csv)**.
2. In your Supabase Dashboard, open **Table Editor**, select `weigh_ins` or `meals` (or write a 20-line Node import script mapping `Exercise Name` -> `exercise_id` for `workout_sets`), and click **Insert -> Import data from CSV**.

---

## 11. Ongoing Maintenance & Cost Summary

| Component | Monthly Cost | Ongoing Maintenance Required |
| :--- | :--- | :--- |
| **Google Cloud (OAuth + Gemini 2.5 Flash API)** | **$0.00 / mo** | None. Free tier easily covers 5–10 meal parses/day. |
| **Supabase (PostgreSQL + Auth + RLS)** | **$0.00 / mo** | None. Automated Vercel cron keeps the free DB awake during vacations. |
| **Vercel (Next.js Hosting + Cron + SSL)** | **$0.00 / mo** | Automatic deployments whenever you `git push` updates to `main`. |
| **GitHub (Private Code Repo)** | **$0.00 / mo** | Occasional `npm update` every 6 months. |
| **TOTAL** | **$0.00 / mo** | **Near-zero maintenance** |