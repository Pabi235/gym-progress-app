import type { Meal, WeighIn, WeighInPoint, WorkoutSet } from './types';

export interface ExerciseSessionPoint {
  logged_date: string;
  label: string;
  max_weight_kg: number;
  total_reps: number;
  best_set_reps: number;
  total_sets: number;
  total_volume: number;
  estimated_1rm: number;
  sets_summary: string;
}

export interface ExerciseSummaryStats {
  totalSessions: number;
  totalSets: number;
  prWeightKg: number;
  prReps: number;
  bestVolume: number;
  bestEstimated1RM: number;
}

function formatCompactDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${months[m - 1]} ${d}`;
}

/**
 * Groups an exercise's workout sets by logged_date ascending for Recharts time-series.
 */
export function aggregateExerciseSessions(
  sets: Pick<WorkoutSet, 'logged_date' | 'set_number' | 'weight_kg' | 'reps_or_secs'>[]
): ExerciseSessionPoint[] {
  const byDate = new Map<
    string,
    Pick<WorkoutSet, 'logged_date' | 'set_number' | 'weight_kg' | 'reps_or_secs'>[]
  >();

  for (const s of sets) {
    const existing = byDate.get(s.logged_date);
    if (existing) {
      existing.push(s);
    } else {
      byDate.set(s.logged_date, [s]);
    }
  }

  const dates = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));

  return dates.map((date) => {
    const daySets = byDate
      .get(date)!
      .sort((a, b) => a.set_number - b.set_number);

    let maxWeight = 0;
    let totalReps = 0;
    let bestSetReps = 0;
    let totalVolume = 0;
    let best1RM = 0;

    for (const s of daySets) {
      const w = Number(s.weight_kg) || 0;
      const r = Number(s.reps_or_secs) || 0;
      if (w > maxWeight) maxWeight = w;
      if (r > bestSetReps) bestSetReps = r;
      totalReps += r;
      totalVolume += w * r;
      // Epley formula for estimated 1RM when weight > 0 and reps > 0
      if (w > 0 && r > 0) {
        const est = r === 1 ? w : w * (1 + r / 30);
        if (est > best1RM) best1RM = est;
      }
    }

    const setsSummary = daySets
      .map((s) =>
        Number(s.weight_kg) > 0
          ? `${Number(s.weight_kg)}kg×${s.reps_or_secs}`
          : `${s.reps_or_secs}`
      )
      .join(', ');

    return {
      logged_date: date,
      label: formatCompactDate(date),
      max_weight_kg: Number(maxWeight.toFixed(2)),
      total_reps: totalReps,
      best_set_reps: bestSetReps,
      total_sets: daySets.length,
      total_volume: Number(totalVolume.toFixed(1)),
      estimated_1rm: Number(best1RM.toFixed(1)),
      sets_summary: setsSummary,
    };
  });
}

export function computeExerciseSummary(
  sessions: ExerciseSessionPoint[]
): ExerciseSummaryStats {
  if (sessions.length === 0) {
    return {
      totalSessions: 0,
      totalSets: 0,
      prWeightKg: 0,
      prReps: 0,
      bestVolume: 0,
      bestEstimated1RM: 0,
    };
  }

  return {
    totalSessions: sessions.length,
    totalSets: sessions.reduce((acc, s) => acc + s.total_sets, 0),
    prWeightKg: Math.max(...sessions.map((s) => s.max_weight_kg)),
    prReps: Math.max(...sessions.map((s) => s.best_set_reps)),
    bestVolume: Math.max(...sessions.map((s) => s.total_volume)),
    bestEstimated1RM: Math.max(...sessions.map((s) => s.estimated_1rm)),
  };
}

/**
 * Sorts weigh-ins ascending by date and calculates delta_kg vs the previous weigh-in.
 */
export function computeWeighInSeries(
  weighIns: Pick<WeighIn, 'id' | 'logged_date' | 'weight_kg' | 'notes'>[]
): WeighInPoint[] {
  const sorted = [...weighIns].sort((a, b) =>
    a.logged_date.localeCompare(b.logged_date)
  );

  return sorted.map((entry, idx) => {
    const weight = Number(entry.weight_kg);
    const prevWeight = idx > 0 ? Number(sorted[idx - 1].weight_kg) : null;
    const delta =
      prevWeight !== null ? Number((weight - prevWeight).toFixed(2)) : null;

    return {
      id: entry.id,
      logged_date: entry.logged_date,
      label: formatCompactDate(entry.logged_date),
      weight_kg: Number(weight.toFixed(2)),
      delta_kg: delta,
      notes: entry.notes,
    };
  });
}

export function computeSevenDayAverage(points: WeighInPoint[]): number | null {
  if (points.length === 0) return null;
  const recent = points.slice(-7);
  const sum = recent.reduce((acc, p) => acc + p.weight_kg, 0);
  return Number((sum / recent.length).toFixed(2));
}

export interface DailyMacroTotals {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fiber_g: number;
}

export function computeDailyMacroTotals(
  meals: Pick<Meal, 'kcal' | 'protein_g' | 'carbs_g' | 'fats_g' | 'fiber_g'>[]
): DailyMacroTotals {
  const totals = meals.reduce(
    (acc, m) => ({
      kcal: acc.kcal + (Number(m.kcal) || 0),
      protein_g: acc.protein_g + (Number(m.protein_g) || 0),
      carbs_g: acc.carbs_g + (Number(m.carbs_g) || 0),
      fats_g: acc.fats_g + (Number(m.fats_g) || 0),
      fiber_g: acc.fiber_g + (Number(m.fiber_g) || 0),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fats_g: 0, fiber_g: 0 }
  );

  return {
    kcal: Math.round(totals.kcal),
    protein_g: Number(totals.protein_g.toFixed(1)),
    carbs_g: Number(totals.carbs_g.toFixed(1)),
    fats_g: Number(totals.fats_g.toFixed(1)),
    fiber_g: Number(totals.fiber_g.toFixed(1)),
  };
}
