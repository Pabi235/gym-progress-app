export type TrackingType =
  | 'weighted_reps'
  | 'bodyweight_reps'
  | 'band_assisted'
  | 'timed_seconds';

export type MealType =
  | 'Breakfast'
  | 'Lunch'
  | 'Dinner'
  | 'Pre-Workout'
  | 'Post-Workout'
  | 'Snack';

export const MEAL_TYPES: MealType[] = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Pre-Workout',
  'Post-Workout',
  'Snack',
];

export const EXERCISE_CATEGORIES = [
  'Push',
  'Pull',
  'Legs',
  'Forearms & Grip',
  'Core',
  'General',
] as const;

export const TRACKING_TYPE_LABELS: Record<TrackingType, string> = {
  weighted_reps: 'Weighted (kg × reps)',
  bodyweight_reps: 'Bodyweight (+ optional kg)',
  band_assisted: 'Band Assisted',
  timed_seconds: 'Timed Hold (seconds)',
};

export interface Exercise {
  id: string;
  user_id?: string | null;
  name: string;
  category: string;
  tracking_type: TrackingType;
  target_sets: number;
  min_target_reps: number;
  max_target_reps: number;
  weight_increment_kg: number;
  is_archived: boolean;
  created_at?: string;
}

export interface WorkoutSet {
  id: string;
  user_id?: string | null;
  logged_date: string; // YYYY-MM-DD
  exercise_id: string;
  set_number: number;
  weight_kg: number;
  reps_or_secs: number;
  rir: number | null;
  notes: string | null;
  created_at?: string;
  exercises?: {
    name: string;
    category: string;
    tracking_type: TrackingType;
  } | null;
}

export interface Meal {
  id: string;
  user_id?: string | null;
  logged_date: string; // YYYY-MM-DD
  meal_type: MealType;
  description: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fiber_g: number;
  created_at?: string;
}

export interface MacroTargets {
  id: number;
  kcal_target: number;
  protein_target_g: number;
  carbs_target_g: number;
  fats_target_g: number;
  fiber_target_g: number;
}

export interface WeighIn {
  id: string;
  user_id?: string | null;
  logged_date: string; // YYYY-MM-DD
  weight_kg: number;
  notes: string | null;
  created_at?: string;
}

export interface WeighInPoint {
  id?: string;
  logged_date: string;
  label: string;
  weight_kg: number;
  delta_kg: number | null;
  notes?: string | null;
}
