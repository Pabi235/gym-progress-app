'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Minus,
  Check,
  Trash2,
  LogOut,
  Search,
  History,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateTodayRecommendation,
  selectReferenceSessionForRecommendation,
} from '@/lib/overload';
import type { Exercise, WorkoutSet } from '@/lib/types';
import {
  cn,
  formatLongDate,
  formatShortDate,
  getErrorMessage,
  getTodayDateString,
  shiftDateString,
} from '@/lib/utils';
import { OverloadBanner } from '@/components/OverloadBanner';
import { AddExerciseModal } from '@/components/AddExerciseModal';
import { RestTimer } from '@/components/RestTimer';

const RIR_OPTIONS = [0, 0.5, 1, 1.5, 2, 3, 4];

export default function WorkoutPage() {
  const router = useRouter();
  const [activeDate, setActiveDate] = useState<string>(() =>
    getTodayDateString()
  );
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');

  const [exerciseHistorySets, setExerciseHistorySets] = useState<WorkoutSet[]>(
    []
  );
  const [allTodaySets, setAllTodaySets] = useState<WorkoutSet[]>([]);

  // Logger form state
  const [weightInput, setWeightInput] = useState<string>('0');
  const [repsInput, setRepsInput] = useState<string>('6');
  const [rirInput, setRirInput] = useState<number | null>(2);
  const [notesInput, setNotesInput] = useState<string>('');

  const [loadingExercises, setLoadingExercises] = useState(true);
  const [loadingSets, setLoadingSets] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Fetch active exercises
  const fetchExercises = useCallback(async () => {
    setLoadingExercises(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: dbErr } = await supabase
        .from('exercises')
        .select('*')
        .eq('is_archived', false)
        .order('category', { ascending: true })
        .order('name', { ascending: true });

      if (dbErr) throw dbErr;
      const list = (data as Exercise[]) ?? [];
      setExercises(list);
      setSelectedExerciseId((prev) => {
        if (prev && list.some((ex) => ex.id === prev)) return prev;
        return list[0]?.id ?? '';
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load exercises.'));
    } finally {
      setLoadingExercises(false);
    }
  }, []);

  // Fetch all sets logged on activeDate (for full-workout summary)
  const fetchAllTodaySets = useCallback(async (dateStr: string) => {
    try {
      const supabase = createClient();
      const { data, error: dbErr } = await supabase
        .from('workout_sets')
        .select('*, exercises(name, category, tracking_type)')
        .eq('logged_date', dateStr)
        .order('created_at', { ascending: false });

      if (dbErr) throw dbErr;
      setAllTodaySets((data as WorkoutSet[]) ?? []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load workout sets.'));
    }
  }, []);

  // Fetch recent sets for the selected exercise (up to activeDate)
  const fetchExerciseSets = useCallback(
    async (exerciseId: string, dateStr: string) => {
      if (!exerciseId) {
        setExerciseHistorySets([]);
        return;
      }
      setLoadingSets(true);
      try {
        const supabase = createClient();
        const { data, error: dbErr } = await supabase
          .from('workout_sets')
          .select('*')
          .eq('exercise_id', exerciseId)
          .lte('logged_date', dateStr)
          .order('logged_date', { ascending: false })
          .order('set_number', { ascending: true })
          .limit(40);

        if (dbErr) throw dbErr;
        setExerciseHistorySets((data as WorkoutSet[]) ?? []);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load exercise history.'));
      } finally {
        setLoadingSets(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchExercises();
  }, [fetchExercises]);

  useEffect(() => {
    fetchAllTodaySets(activeDate);
  }, [activeDate, fetchAllTodaySets]);

  useEffect(() => {
    if (selectedExerciseId) {
      fetchExerciseSets(selectedExerciseId, activeDate);
    }
  }, [selectedExerciseId, activeDate, fetchExerciseSets]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(exercises.map((e) => e.category)));
    return ['All', ...unique];
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      const matchesCat =
        selectedCategory === 'All' || ex.category === selectedCategory;
      const matchesQuery =
        !searchQuery.trim() ||
        ex.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [exercises, selectedCategory, searchQuery]);

  // Keep selected exercise in sync when filtering by category or search query
  useEffect(() => {
    if (
      filteredExercises.length > 0 &&
      !filteredExercises.some((ex) => ex.id === selectedExerciseId)
    ) {
      setSelectedExerciseId(filteredExercises[0].id);
    }
  }, [filteredExercises, selectedExerciseId]);

  const selectedExercise = useMemo(
    () => exercises.find((e) => e.id === selectedExerciseId) ?? null,
    [exercises, selectedExerciseId]
  );

  const todaySetsForExercise = useMemo(
    () =>
      exerciseHistorySets
        .filter((s) => s.logged_date === activeDate)
        .sort((a, b) => a.set_number - b.set_number),
    [exerciseHistorySets, activeDate]
  );

  const sessionContext = useMemo(() => {
    if (!selectedExercise) return null;
    return selectReferenceSessionForRecommendation(
      selectedExercise,
      exerciseHistorySets,
      activeDate
    );
  }, [selectedExercise, exerciseHistorySets, activeDate]);

  const recommendation = useMemo(() => {
    if (!selectedExercise || !sessionContext) return null;
    return calculateTodayRecommendation(
      selectedExercise,
      sessionContext.referenceSets
    );
  }, [selectedExercise, sessionContext]);

  const nextSetNumber = todaySetsForExercise.length + 1;

  // Auto-prefill weight & reps whenever exercise, history, or logged set count changes
  const applyRecommendedValues = useCallback(() => {
    if (!selectedExercise || !recommendation) return;

    const lastLoggedToday =
      todaySetsForExercise[todaySetsForExercise.length - 1];

    if (lastLoggedToday) {
      setWeightInput(String(Number(lastLoggedToday.weight_kg)));
    } else {
      setWeightInput(String(recommendation.recommendedWeightKg));
    }

    const nextIdx = Math.min(
      todaySetsForExercise.length,
      recommendation.recommendedRepsPerSet.length - 1
    );
    const targetReps =
      recommendation.recommendedRepsPerSet[nextIdx] ??
      selectedExercise.min_target_reps;
    setRepsInput(String(targetReps));
  }, [selectedExercise, recommendation, todaySetsForExercise]);

  useEffect(() => {
    applyRecommendedValues();
  }, [applyRecommendedValues]);

  const handleStepWeight = (direction: 1 | -1) => {
    const step =
      selectedExercise && Number(selectedExercise.weight_increment_kg) > 0
        ? Number(selectedExercise.weight_increment_kg)
        : 2.5;
    const current = parseFloat(weightInput) || 0;
    const next = Math.max(0, Number((current + direction * step).toFixed(2)));
    setWeightInput(String(next));
  };

  const handleStepReps = (direction: 1 | -1) => {
    const step =
      selectedExercise?.tracking_type === 'timed_seconds' ? 5 : 1;
    const current = parseInt(repsInput, 10) || 0;
    const next = Math.max(0, current + direction * step);
    setRepsInput(String(next));
  };

  const handleLogSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExercise) return;

    const parsedWeight = Math.max(0, parseFloat(weightInput) || 0);
    const parsedReps = Math.max(0, parseInt(repsInput, 10) || 0);

    if (parsedReps <= 0) {
      setError(
        `Enter ${selectedExercise.tracking_type === 'timed_seconds' ? 'seconds' : 'reps'} greater than 0.`
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const supabase = createClient();
      const { error: dbErr } = await supabase.from('workout_sets').insert({
        logged_date: activeDate,
        exercise_id: selectedExercise.id,
        set_number: nextSetNumber,
        weight_kg: parsedWeight,
        reps_or_secs: parsedReps,
        rir: rirInput,
        notes: notesInput.trim() || null,
      });

      if (dbErr) throw dbErr;

      setNotesInput('');
      setFeedback(`Logged Set ${nextSetNumber}!`);
      window.setTimeout(() => setFeedback(null), 2200);

      await Promise.all([
        fetchExerciseSets(selectedExercise.id, activeDate),
        fetchAllTodaySets(activeDate),
      ]);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not log set.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSet = async (setId: string) => {
    setError(null);
    try {
      const supabase = createClient();
      const { error: dbErr } = await supabase
        .from('workout_sets')
        .delete()
        .eq('id', setId);

      if (dbErr) throw dbErr;

      await Promise.all([
        selectedExerciseId
          ? fetchExerciseSets(selectedExerciseId, activeDate)
          : Promise.resolve(),
        fetchAllTodaySets(activeDate),
      ]);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete set.'));
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const isTimed = selectedExercise?.tracking_type === 'timed_seconds';
  const unitShort = isTimed ? 'sec' : 'reps';
  const weightStepLabel =
    selectedExercise && Number(selectedExercise.weight_increment_kg) > 0
      ? Number(selectedExercise.weight_increment_kg)
      : 2.5;

  return (
    <main className="space-y-4 px-4 pt-4">
      {/* Top Header */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <p className="eyebrow">Today&apos;s Workout</p>
          <div className="mt-1 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveDate((d) => shiftDateString(d, -1))}
              aria-label="Previous day"
              className="rounded-md p-1 -ml-1 text-neutral-600 transition hover:text-neutral-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h1 className="font-display text-[1.75rem] leading-none tracking-tight text-neutral-50">
              {formatLongDate(activeDate)}
            </h1>
            <button
              type="button"
              onClick={() => setActiveDate((d) => shiftDateString(d, 1))}
              aria-label="Next day"
              className="rounded-md p-1 text-neutral-600 transition hover:text-neutral-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 py-2 text-xs font-bold text-brand-400 transition hover:bg-brand-500/20 active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Machine
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-neutral-400 transition hover:text-neutral-100"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Category Filter Pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition',
              selectedCategory === cat
                ? 'border-brand-400 bg-brand-500 text-neutral-950'
                : 'border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700'
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Exercise Search + Dropdown Selector */}
      <section className="space-y-2 rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Quick filter 31+ exercises..."
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 py-2 pl-9 pr-3 text-xs text-neutral-100 placeholder-neutral-500 focus:border-brand-500 focus:outline-none"
          />
        </div>

        {loadingExercises ? (
          <div className="h-11 animate-pulse rounded-xl bg-neutral-800" />
        ) : (
          <select
            aria-label="Select exercise"
            value={selectedExerciseId}
            onChange={(e) => setSelectedExerciseId(e.target.value)}
            className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm font-semibold text-neutral-50 focus:border-brand-500 focus:outline-none"
          >
            {filteredExercises.length === 0 ? (
              <option value="">No matching exercises</option>
            ) : (
              filteredExercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.category})
                </option>
              ))
            )}
          </select>
        )}
      </section>

      {/* Error banner (shown even before an exercise is selected) */}
      {error && !selectedExercise && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
          {error}
        </p>
      )}

      {/* Progressive Overload Recommendation Banner */}
      {selectedExercise && recommendation && sessionContext && (
        <OverloadBanner
          recommendation={recommendation}
          mode={sessionContext.mode}
          completedTodayCount={todaySetsForExercise.length}
          onApplyTarget={applyRecommendedValues}
        />
      )}

      {/* Last Session Reference Pill */}
      {sessionContext?.previousSessionDate &&
        sessionContext.previousSessionSets.length > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-800/80 bg-neutral-900/50 px-3.5 py-2 text-xs">
            <div className="flex items-center gap-1.5 text-neutral-400">
              <History className="h-3.5 w-3.5 text-neutral-500" />
              <span>
                Last ({formatShortDate(sessionContext.previousSessionDate)}):
              </span>
            </div>
            <span className="font-mono font-semibold text-neutral-200">
              {sessionContext.previousSessionSets
                .map((s) =>
                  Number(s.weight_kg) > 0
                    ? `${Number(s.weight_kg)}kg×${s.reps_or_secs}`
                    : `${s.reps_or_secs}${unitShort}`
                )
                .join(' · ')}
            </span>
          </div>
        )}

      {/* Fast Set Logger Form */}
      {selectedExercise && (
        <form
          onSubmit={handleLogSet}
          className="space-y-4 rounded-2xl border border-neutral-800 bg-neutral-900 p-4 shadow-lg"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-400">
              Set {nextSetNumber} of {selectedExercise.target_sets}
            </span>
            <span className="text-[11px] text-neutral-400">
              Goal: {selectedExercise.target_sets} ×{' '}
              {selectedExercise.min_target_reps}–
              {selectedExercise.max_target_reps} {unitShort}
            </span>
          </div>

          {/* Weight & Reps Big Thumb Steppers */}
          <div className="grid grid-cols-2 gap-3">
            {/* Weight Control */}
            <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-3">
              <label className="block text-center text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                Weight (kg)
              </label>
              <div className="mt-2 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleStepWeight(-1)}
                  aria-label={`Decrease weight by ${weightStepLabel} kg`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-800 text-neutral-200 active:scale-95"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.25"
                  min="0"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="w-full bg-transparent text-center text-xl font-extrabold text-neutral-50 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleStepWeight(1)}
                  aria-label={`Increase weight by ${weightStepLabel} kg`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-800 text-neutral-200 active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-center text-[10px] text-neutral-500">
                ±{weightStepLabel} kg
              </p>
            </div>

            {/* Reps / Seconds Control */}
            <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-3">
              <label className="block text-center text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                {isTimed ? 'Seconds' : 'Reps'}
              </label>
              <div className="mt-2 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleStepReps(-1)}
                  aria-label="Decrease reps"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-800 text-neutral-200 active:scale-95"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={repsInput}
                  onChange={(e) => setRepsInput(e.target.value)}
                  className="w-full bg-transparent text-center text-xl font-extrabold text-neutral-50 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleStepReps(1)}
                  aria-label="Increase reps"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-800 text-neutral-200 active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-center text-[10px] text-neutral-500">
                ±{isTimed ? '5 sec' : '1 rep'}
              </p>
            </div>
          </div>

          {/* RIR Quick Chips */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wide text-neutral-400">
                RIR (Reps in Reserve)
              </span>
              <button
                type="button"
                onClick={() => setRirInput(null)}
                className="text-neutral-500 hover:text-neutral-300"
              >
                {rirInput !== null ? 'Clear' : 'Optional'}
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {RIR_OPTIONS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRirInput(val)}
                  className={cn(
                    'rounded-xl border py-2 text-xs font-bold transition active:scale-95',
                    rirInput === val
                      ? 'border-brand-400 bg-brand-500/20 text-brand-300'
                      : 'border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-neutral-200'
                  )}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Note */}
          <input
            type="text"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="Optional note (e.g. clean form, pause at bottom)..."
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3.5 py-2.5 text-xs text-neutral-100 placeholder-neutral-500 focus:border-brand-500 focus:outline-none"
          />

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 py-3.5 text-sm font-extrabold text-neutral-950 shadow-lg shadow-brand-500/20 transition hover:bg-brand-400 active:scale-[0.98] disabled:opacity-50"
          >
            <Check className="h-5 w-5 stroke-[2.5]" />
            {submitting
              ? 'Saving...'
              : feedback ?? `Log Set ${nextSetNumber}`}
          </button>
        </form>
      )}

      {/* Rest Timer */}
      <RestTimer />

      {/* Today's Logged Sets for This Exercise */}
      {selectedExercise && (
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              {selectedExercise.name} — Logged ({todaySetsForExercise.length})
            </h3>
            {loadingSets && (
              <span className="text-[11px] text-neutral-500">Syncing...</span>
            )}
          </div>

          {todaySetsForExercise.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-800 py-5 text-center text-xs text-neutral-500">
              No sets logged for this exercise on {formatShortDate(activeDate)}.
            </p>
          ) : (
            <ul className="space-y-2">
              {todaySetsForExercise.map((set) => (
                <li
                  key={set.id}
                  className="flex items-center justify-between rounded-2xl border border-neutral-800 bg-neutral-900/80 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/15 text-xs font-bold text-brand-300">
                      {set.set_number}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-neutral-100">
                        {Number(set.weight_kg) > 0
                          ? `${Number(set.weight_kg)} kg × ${set.reps_or_secs} ${unitShort}`
                          : `${set.reps_or_secs} ${unitShort}`}
                      </p>
                      <p className="text-[11px] text-neutral-400">
                        {set.rir !== null ? `RIR ${set.rir}` : 'No RIR'}
                        {set.notes ? ` · ${set.notes}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSet(set.id)}
                    aria-label={`Delete set ${set.set_number}`}
                    className="rounded-lg p-2 text-neutral-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Full Day Workout Log Summary */}
      {allTodaySets.length > 0 && (
        <section className="space-y-2 pt-2">
          <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-neutral-400">
            Full Session Log ({allTodaySets.length} sets total)
          </h3>
          <div className="divide-y divide-neutral-800/80 rounded-2xl border border-neutral-800 bg-neutral-900/50">
            {allTodaySets.map((set) => {
              const exName = set.exercises?.name ?? 'Exercise';
              const unit =
                set.exercises?.tracking_type === 'timed_seconds'
                  ? 'sec'
                  : 'reps';
              return (
                <div
                  key={set.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedExerciseId(set.exercise_id)}
                    className="truncate text-left font-medium text-neutral-200 hover:text-brand-300"
                  >
                    {exName}{' '}
                    <span className="text-neutral-500">· S{set.set_number}</span>
                  </button>
                  <span className="shrink-0 font-mono font-semibold text-neutral-300">
                    {Number(set.weight_kg) > 0
                      ? `${Number(set.weight_kg)}kg × `
                      : ''}
                    {set.reps_or_secs} {unit}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <AddExerciseModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSaved={(newEx) => {
          setExercises((prev) =>
            [...prev, newEx].sort((a, b) => a.name.localeCompare(b.name))
          );
          setSelectedCategory('All');
          setSearchQuery('');
          setSelectedExerciseId(newEx.id);
        }}
      />
    </main>
  );
}
