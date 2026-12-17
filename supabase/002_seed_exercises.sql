-- ============================================================================
-- Gym Overload Tracker — Phase 3.2: Seed Your 31 Exercises
-- Run this in Supabase Dashboard -> SQL Editor AFTER 001_schema_and_rls.sql
-- ============================================================================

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
  ('Cable chest fly', 'Push', 'weighted_reps', 3, 8, 12, 1.25),
  ('Australian pull ups', 'Pull', 'bodyweight_reps', 3, 8, 15, 0),
  ('Rows close grip', 'Pull', 'weighted_reps', 3, 8, 12, 2.5)
on conflict (name) do nothing;
