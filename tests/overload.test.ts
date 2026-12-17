import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTodayRecommendation,
  selectReferenceSessionForRecommendation,
  type ExerciseConfig,
  type LoggedSet,
} from '../src/lib/overload.ts';

const inclinePress: ExerciseConfig = {
  id: 'ex-1',
  name: 'Incline dumbbell chest press',
  tracking_type: 'weighted_reps',
  target_sets: 3,
  min_target_reps: 6,
  max_target_reps: 8,
  weight_increment_kg: 2.5,
};

const deadhangs: ExerciseConfig = {
  id: 'ex-2',
  name: 'Deadhangs',
  tracking_type: 'timed_seconds',
  target_sets: 3,
  min_target_reps: 30,
  max_target_reps: 60,
  weight_increment_kg: 0,
};

describe('calculateTodayRecommendation', () => {
  it('returns FIRST_SESSION baseline when no history exists', () => {
    const rec = calculateTodayRecommendation(inclinePress, []);
    assert.equal(rec.status, 'FIRST_SESSION');
    assert.equal(rec.recommendedWeightKg, 0);
    assert.deepEqual(rec.recommendedRepsPerSet, [6, 6, 6]);
    assert.match(rec.headline, /Baseline Session: Aim for 3 × 6–8 reps/);
  });

  it('adds +1 rep per set up to max_target_reps when ceiling not hit on all sets', () => {
    const lastSets: LoggedSet[] = [
      { logged_date: '2026-12-10', set_number: 1, weight_kg: 20, reps_or_secs: 7, rir: 2 },
      { logged_date: '2026-12-10', set_number: 2, weight_kg: 20, reps_or_secs: 7, rir: 1.5 },
      { logged_date: '2026-12-10', set_number: 3, weight_kg: 20, reps_or_secs: 6, rir: 1 },
    ];
    const rec = calculateTodayRecommendation(inclinePress, lastSets);
    assert.equal(rec.status, 'ADD_REPS');
    assert.equal(rec.recommendedWeightKg, 20);
    assert.deepEqual(rec.recommendedRepsPerSet, [8, 8, 7]);
    assert.match(rec.headline, /\[8, 8, 7\] reps @ 20 kg/);
  });

  it('caps individual sets at max_target_reps while other sets catch up', () => {
    const lastSets: LoggedSet[] = [
      { logged_date: '2026-12-10', set_number: 1, weight_kg: 20, reps_or_secs: 8, rir: 2 },
      { logged_date: '2026-12-10', set_number: 2, weight_kg: 20, reps_or_secs: 8, rir: 1 },
      { logged_date: '2026-12-10', set_number: 3, weight_kg: 20, reps_or_secs: 7, rir: 0.5 },
    ];
    const rec = calculateTodayRecommendation(inclinePress, lastSets);
    assert.equal(rec.status, 'ADD_REPS');
    assert.equal(rec.recommendedWeightKg, 20);
    assert.deepEqual(rec.recommendedRepsPerSet, [8, 8, 8]);
  });

  it('recommends INCREASE_WEIGHT when all 3 sets hit max_target_reps (3 x 8 @ 20kg -> 3 x 6 @ 22.5kg)', () => {
    const lastSets: LoggedSet[] = [
      { logged_date: '2026-12-12', set_number: 1, weight_kg: 20, reps_or_secs: 8, rir: 2 },
      { logged_date: '2026-12-12', set_number: 2, weight_kg: 20, reps_or_secs: 8, rir: 1.5 },
      { logged_date: '2026-12-12', set_number: 3, weight_kg: 20, reps_or_secs: 8, rir: 1 },
    ];
    const rec = calculateTodayRecommendation(inclinePress, lastSets);
    assert.equal(rec.status, 'INCREASE_WEIGHT');
    assert.equal(rec.recommendedWeightKg, 22.5);
    assert.deepEqual(rec.recommendedRepsPerSet, [6, 6, 6]);
    assert.match(rec.headline, /Level Up! 3 × 6 reps @ 22\.5 kg/);
  });

  it('adds +5 seconds per set for timed_seconds exercises like Deadhangs', () => {
    const lastSets: LoggedSet[] = [
      { logged_date: '2026-12-10', set_number: 1, weight_kg: 0, reps_or_secs: 40, rir: 2 },
      { logged_date: '2026-12-10', set_number: 2, weight_kg: 0, reps_or_secs: 35, rir: 1 },
      { logged_date: '2026-12-10', set_number: 3, weight_kg: 0, reps_or_secs: 30, rir: 1 },
    ];
    const rec = calculateTodayRecommendation(deadhangs, lastSets);
    assert.equal(rec.status, 'ADD_REPS');
    assert.equal(rec.unit, 'sec');
    assert.deepEqual(rec.recommendedRepsPerSet, [45, 40, 35]);
  });

  it('handles hitting ceiling on 0 kg increment exercises smoothly', () => {
    const lastSets: LoggedSet[] = [
      { logged_date: '2026-12-10', set_number: 1, weight_kg: 0, reps_or_secs: 60, rir: 2 },
      { logged_date: '2026-12-10', set_number: 2, weight_kg: 0, reps_or_secs: 60, rir: 1 },
      { logged_date: '2026-12-10', set_number: 3, weight_kg: 0, reps_or_secs: 60, rir: 0 },
    ];
    const rec = calculateTodayRecommendation(deadhangs, lastSets);
    assert.equal(rec.status, 'ADD_REPS');
    assert.deepEqual(rec.recommendedRepsPerSet, [65, 65, 65]);
    assert.match(rec.headline, /Ceiling Hit/);
  });
});

describe('selectReferenceSessionForRecommendation', () => {
  it('uses previous session while mid-workout today, then switches to today once target_sets are completed', () => {
    const prevSets: LoggedSet[] = [
      { logged_date: '2026-12-10', set_number: 1, weight_kg: 20, reps_or_secs: 7, rir: 2 },
      { logged_date: '2026-12-10', set_number: 2, weight_kg: 20, reps_or_secs: 7, rir: 2 },
      { logged_date: '2026-12-10', set_number: 3, weight_kg: 20, reps_or_secs: 6, rir: 1 },
    ];
    const partialToday: LoggedSet[] = [
      { logged_date: '2026-12-14', set_number: 1, weight_kg: 20, reps_or_secs: 8, rir: 2 },
    ];

    const midWorkout = selectReferenceSessionForRecommendation(
      inclinePress,
      [...prevSets, ...partialToday],
      '2026-12-14'
    );
    assert.equal(midWorkout.mode, 'TODAY_TARGET');
    assert.equal(midWorkout.referenceDate, '2026-12-10');

    const completedToday: LoggedSet[] = [
      ...partialToday,
      { logged_date: '2026-12-14', set_number: 2, weight_kg: 20, reps_or_secs: 8, rir: 1.5 },
      { logged_date: '2026-12-14', set_number: 3, weight_kg: 20, reps_or_secs: 8, rir: 1 },
    ];

    const afterWorkout = selectReferenceSessionForRecommendation(
      inclinePress,
      [...prevSets, ...completedToday],
      '2026-12-14'
    );
    assert.equal(afterWorkout.mode, 'NEXT_SESSION_PREVIEW');
    assert.equal(afterWorkout.referenceDate, '2026-12-14');

    const nextRec = calculateTodayRecommendation(
      inclinePress,
      afterWorkout.referenceSets
    );
    assert.equal(nextRec.status, 'INCREASE_WEIGHT');
    assert.equal(nextRec.recommendedWeightKg, 22.5);
  });
});
