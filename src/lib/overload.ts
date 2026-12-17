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
  unit: 'reps' | 'sec';
}

export function calculateTodayRecommendation(
  exercise: ExerciseConfig,
  lastSessionSets: LoggedSet[]
): OverloadRecommendation {
  const unit: 'reps' | 'sec' =
    exercise.tracking_type === 'timed_seconds' ? 'sec' : 'reps';
  const targetSets = Math.max(1, Number(exercise.target_sets) || 3);
  const minReps = Math.max(1, Number(exercise.min_target_reps) || 6);
  const maxReps = Math.max(minReps, Number(exercise.max_target_reps) || 8);
  const weightIncrement = Math.max(0, Number(exercise.weight_increment_kg) || 0);

  // Case 1: No history yet for this exercise
  if (!lastSessionSets || lastSessionSets.length === 0) {
    return {
      status: 'FIRST_SESSION',
      recommendedWeightKg: 0,
      recommendedSets: targetSets,
      recommendedRepsPerSet: Array(targetSets).fill(minReps),
      headline: `Baseline Session: Aim for ${targetSets} × ${minReps}–${maxReps} ${unit}`,
      reasoning:
        'No previous history found. Pick a comfortable working weight leaving ~2 RIR.',
      unit,
    };
  }

  // Sort sets 1, 2, 3...
  const sorted = [...lastSessionSets].sort((a, b) => a.set_number - b.set_number);
  const workingWeight = Math.max(...sorted.map((s) => Number(s.weight_kg) || 0));

  // Check if user completed all target_sets AND hit max_target_reps on EVERY target set (e.g. 3 sets of >= 8 reps)
  const completedAllTargetSets = sorted.length >= targetSets;
  const hitCeilingOnAllSets =
    completedAllTargetSets &&
    sorted
      .slice(0, targetSets)
      .every((s) => Number(s.reps_or_secs) >= maxReps);

  // Case 2: Ready to move up in weight! (Hit target_sets x max_target_reps)
  if (hitCeilingOnAllSets && weightIncrement > 0) {
    const nextWeight = Number((workingWeight + weightIncrement).toFixed(2));
    return {
      status: 'INCREASE_WEIGHT',
      recommendedWeightKg: nextWeight,
      recommendedSets: targetSets,
      recommendedRepsPerSet: Array(targetSets).fill(minReps),
      headline: `Level Up! ${targetSets} × ${minReps} ${unit} @ ${nextWeight} kg`,
      reasoning: `You hit ${targetSets} × ${maxReps} ${unit} @ ${workingWeight} kg last session. Add +${weightIncrement} kg today and build back from ${minReps} ${unit}.`,
      unit,
    };
  }

  // Case 2b: Hit ceiling on bodyweight / band-assisted / timed exercise with 0 kg increment
  const repStep = exercise.tracking_type === 'timed_seconds' ? 5 : 1;
  if (hitCeilingOnAllSets && weightIncrement === 0) {
    const pushReps = sorted
      .slice(0, targetSets)
      .map((s) => Number(s.reps_or_secs) + repStep);
    const weightSuffix = workingWeight > 0 ? ` @ ${workingWeight} kg` : '';
    return {
      status: 'ADD_REPS',
      recommendedWeightKg: workingWeight,
      recommendedSets: targetSets,
      recommendedRepsPerSet: pushReps,
      headline: `Ceiling Hit! Push for [${pushReps.join(', ')}] ${unit}${weightSuffix}`,
      reasoning: `You locked in ${targetSets} × ${maxReps} ${unit}! Push past the ceiling (+${repStep} ${unit}) or progress to a harder variation / lighter band.`,
      unit,
    };
  }

  // Case 3: Keep same weight and add +1 rep (or +5s for Deadhangs) per set up to max_target_reps
  const nextRepsPerSet: number[] = [];

  for (let i = 0; i < targetSets; i++) {
    const prevReps = sorted[i] ? Number(sorted[i].reps_or_secs) : minReps;
    const targetForThisSet = Math.min(maxReps, prevReps + repStep);
    nextRepsPerSet.push(targetForThisSet);
  }

  const weightLabel =
    workingWeight > 0 || exercise.tracking_type === 'weighted_reps'
      ? ` @ ${workingWeight} kg`
      : '';

  return {
    status: 'ADD_REPS',
    recommendedWeightKg: workingWeight,
    recommendedSets: targetSets,
    recommendedRepsPerSet: nextRepsPerSet,
    headline: `Today's Target: [${nextRepsPerSet.join(', ')}] ${unit}${weightLabel}`,
    reasoning: `Last session you hit [${sorted.map((s) => s.reps_or_secs).join(', ')}] ${unit}${weightLabel}. Push for +${repStep} ${unit} per set until you lock in ${targetSets} × ${maxReps}.`,
    unit,
  };
}

/**
 * Selects which session sets to base the displayed recommendation on:
 * - While mid-workout today (< target_sets logged today) and a previous session exists:
 *   use the most recent PREVIOUS session so your targets stay steady during the workout.
 * - Once you finish all target_sets today (or if today is your first ever session and you've logged >= target_sets):
 *   use TODAY'S sets so you immediately see your updated Next Session Target!
 */
export function selectReferenceSessionForRecommendation(
  exercise: ExerciseConfig,
  allExerciseSets: LoggedSet[],
  activeDate: string
): {
  mode: 'TODAY_TARGET' | 'NEXT_SESSION_PREVIEW';
  referenceDate: string | null;
  referenceSets: LoggedSet[];
  previousSessionDate: string | null;
  previousSessionSets: LoggedSet[];
} {
  const todaySets = allExerciseSets
    .filter((s) => s.logged_date === activeDate)
    .sort((a, b) => a.set_number - b.set_number);

  const priorSets = allExerciseSets.filter((s) => s.logged_date < activeDate);
  let previousSessionDate: string | null = null;
  let previousSessionSets: LoggedSet[] = [];

  if (priorSets.length > 0) {
    previousSessionDate = priorSets.reduce(
      (latest, s) => (s.logged_date > latest ? s.logged_date : latest),
      priorSets[0].logged_date
    );
    previousSessionSets = priorSets
      .filter((s) => s.logged_date === previousSessionDate)
      .sort((a, b) => a.set_number - b.set_number);
  }

  const targetSets = Math.max(1, Number(exercise.target_sets) || 3);

  if (todaySets.length >= targetSets) {
    return {
      mode: 'NEXT_SESSION_PREVIEW',
      referenceDate: activeDate,
      referenceSets: todaySets,
      previousSessionDate,
      previousSessionSets,
    };
  }

  return {
    mode: 'TODAY_TARGET',
    referenceDate: previousSessionDate,
    referenceSets: previousSessionSets,
    previousSessionDate,
    previousSessionSets,
  };
}
