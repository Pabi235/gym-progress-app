-- ============================================================================
-- Gym Overload Tracker — Phase 3.1: Database Schema & Single-User RLS
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
--
-- IMPORTANT: Replace 'YOUR_EMAIL@gmail.com' below with your actual Google
-- account email before running!
-- ============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Helper function to enforce SINGLE-USER security (Only YOUR Gmail can read/write)
create or replace function public.is_owner()
returns boolean
language sql
security definer
stable
as $$
  select (auth.jwt() ->> 'email') = 'YOUR_EMAIL@gmail.com';
$$;

-- 2. EXERCISES TABLE (Supports adding new machines/exercises from your phone)
create table if not exists public.exercises (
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
create table if not exists public.workout_sets (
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

create index if not exists idx_workout_sets_exercise_date
  on public.workout_sets(exercise_id, logged_date desc, set_number asc);

-- 4. MEALS & MACROS TABLE (Populated via Gemini AI structured parsing)
create table if not exists public.meals (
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

create index if not exists idx_meals_date
  on public.meals(logged_date desc);

-- 5. DAILY MACRO TARGETS TABLE
create table if not exists public.macro_targets (
  id int primary key default 1 check (id = 1),
  kcal_target int not null default 2200,
  protein_target_g int not null default 160,
  carbs_target_g int not null default 220,
  fats_target_g int not null default 65,
  fiber_target_g int not null default 35
);

insert into public.macro_targets (id) values (1) on conflict do nothing;

-- 6. BODY WEIGHT WEIGH-INS TABLE
create table if not exists public.weigh_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  logged_date date not null unique,
  weight_kg numeric(5,2) not null check (weight_kg > 0),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_weigh_ins_date
  on public.weigh_ins(logged_date asc);

-- 7. ENABLE ROW-LEVEL SECURITY (RLS) ON ALL TABLES
alter table public.exercises enable row level security;
alter table public.workout_sets enable row level security;
alter table public.meals enable row level security;
alter table public.macro_targets enable row level security;
alter table public.weigh_ins enable row level security;

drop policy if exists "Owner full access exercises" on public.exercises;
drop policy if exists "Owner full access workout_sets" on public.workout_sets;
drop policy if exists "Owner full access meals" on public.meals;
drop policy if exists "Owner full access macro_targets" on public.macro_targets;
drop policy if exists "Owner full access weigh_ins" on public.weigh_ins;

create policy "Owner full access exercises"
  on public.exercises for all
  using (public.is_owner())
  with check (public.is_owner());

create policy "Owner full access workout_sets"
  on public.workout_sets for all
  using (public.is_owner())
  with check (public.is_owner());

create policy "Owner full access meals"
  on public.meals for all
  using (public.is_owner())
  with check (public.is_owner());

create policy "Owner full access macro_targets"
  on public.macro_targets for all
  using (public.is_owner())
  with check (public.is_owner());

create policy "Owner full access weigh_ins"
  on public.weigh_ins for all
  using (public.is_owner())
  with check (public.is_owner());

-- 8. EXPLICIT ROLE GRANTS (Required on newer Supabase projects alongside RLS)
grant usage on schema public to anon, authenticated;
grant execute on function public.is_owner() to anon, authenticated;
grant select, insert, update, delete on public.exercises to authenticated;
grant select, insert, update, delete on public.workout_sets to authenticated;
grant select, insert, update, delete on public.meals to authenticated;
grant select, insert, update, delete on public.macro_targets to authenticated;
grant select, insert, update, delete on public.weigh_ins to authenticated;
-- Allow keep-alive cron ping (RLS still hides all rows from anon)
grant select on public.macro_targets to anon;
