import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateExerciseSessions,
  computeDailyMacroTotals,
  computeExerciseSummary,
  computeSevenDayAverage,
  computeWeighInSeries,
} from '../src/lib/analytics.ts';

describe('aggregateExerciseSessions & computeExerciseSummary', () => {
  it('groups sets by date ascending and computes max weight, total reps, sets, volume, and Epley 1RM', () => {
    const sessions = aggregateExerciseSessions([
      { logged_date: '2026-12-14', set_number: 1, weight_kg: 22.5, reps_or_secs: 6 },
      { logged_date: '2026-12-10', set_number: 2, weight_kg: 20, reps_or_secs: 8 },
      { logged_date: '2026-12-10', set_number: 1, weight_kg: 20, reps_or_secs: 8 },
      { logged_date: '2026-12-14', set_number: 2, weight_kg: 22.5, reps_or_secs: 6 },
    ]);

    assert.equal(sessions.length, 2);
    assert.equal(sessions[0].logged_date, '2026-12-10');
    assert.equal(sessions[0].max_weight_kg, 20);
    assert.equal(sessions[0].total_reps, 16);
    assert.equal(sessions[0].total_sets, 2);
    assert.equal(sessions[0].total_volume, 320);

    assert.equal(sessions[1].logged_date, '2026-12-14');
    assert.equal(sessions[1].max_weight_kg, 22.5);
    assert.equal(sessions[1].total_reps, 12);
    assert.equal(sessions[1].estimated_1rm, 27); // 22.5 * (1 + 6/30) = 27.0

    const summary = computeExerciseSummary(sessions);
    assert.equal(summary.totalSessions, 2);
    assert.equal(summary.totalSets, 4);
    assert.equal(summary.prWeightKg, 22.5);
    assert.equal(summary.prReps, 8);
    assert.equal(summary.bestEstimated1RM, 27);
  });
});

describe('computeWeighInSeries & computeSevenDayAverage', () => {
  it('computes accurate delta_kg vs previous entry and 7-day average', () => {
    const series = computeWeighInSeries([
      { id: '2', logged_date: '2026-12-12', weight_kg: 79.4, notes: null },
      { id: '1', logged_date: '2026-12-10', weight_kg: 80.0, notes: 'start' },
      { id: '3', logged_date: '2026-12-14', weight_kg: 79.7, notes: null },
    ]);

    assert.equal(series[0].logged_date, '2026-12-10');
    assert.equal(series[0].delta_kg, null);
    assert.equal(series[1].delta_kg, -0.6);
    assert.equal(series[2].delta_kg, 0.3);

    const avg = computeSevenDayAverage(series);
    assert.equal(avg, 79.7);
  });
});

describe('computeDailyMacroTotals', () => {
  it('sums kcal, protein, carbs, fats, and fiber cleanly', () => {
    const totals = computeDailyMacroTotals([
      { kcal: 540, protein_g: 48.5, carbs_g: 55.2, fats_g: 12.1, fiber_g: 6.5 },
      { kcal: 410, protein_g: 32.0, carbs_g: 40.3, fats_g: 10.4, fiber_g: 4.5 },
    ]);

    assert.deepEqual(totals, {
      kcal: 950,
      protein_g: 80.5,
      carbs_g: 95.5,
      fats_g: 22.5,
      fiber_g: 11,
    });
  });
});
