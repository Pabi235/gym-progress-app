'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Archive,
  Trophy,
  Repeat,
  Layers,
  Activity,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  aggregateExerciseSessions,
  computeExerciseSummary,
} from '@/lib/analytics';
import {
  TRACKING_TYPE_LABELS,
  type Exercise,
  type WorkoutSet,
} from '@/lib/types';
import { cn, formatLongDate, getErrorMessage } from '@/lib/utils';
import { ExerciseCharts } from '@/components/ExerciseCharts';
import { AddExerciseModal } from '@/components/AddExerciseModal';

export default function ExercisesPage() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingChart, setLoadingChart] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);

  const fetchExercises = useCallback(async () => {
    setLoading(true);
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
      setLoading(false);
    }
  }, []);

  const fetchSetsForExercise = useCallback(async (exerciseId: string) => {
    if (!exerciseId) {
      setSets([]);
      return;
    }
    setLoadingChart(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: dbErr } = await supabase
        .from('workout_sets')
        .select('*')
        .eq('exercise_id', exerciseId)
        .order('logged_date', { ascending: true })
        .order('set_number', { ascending: true });

      if (dbErr) throw dbErr;
      setSets((data as WorkoutSet[]) ?? []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load exercise charts.'));
    } finally {
      setLoadingChart(false);
    }
  }, []);

  useEffect(() => {
    fetchExercises();
  }, [fetchExercises]);

  useEffect(() => {
    if (selectedExerciseId) {
      fetchSetsForExercise(selectedExerciseId);
    }
  }, [selectedExerciseId, fetchSetsForExercise]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(exercises.map((e) => e.category)));
    return ['All', ...unique];
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    if (selectedCategory === 'All') return exercises;
    return exercises.filter((e) => e.category === selectedCategory);
  }, [exercises, selectedCategory]);

  const selectedExercise = useMemo(
    () => exercises.find((e) => e.id === selectedExerciseId) ?? null,
    [exercises, selectedExerciseId]
  );

  const sessionSeries = useMemo(() => aggregateExerciseSessions(sets), [sets]);
  const summary = useMemo(
    () => computeExerciseSummary(sessionSeries),
    [sessionSeries]
  );

  const handleArchiveExercise = async () => {
    if (!selectedExercise) return;
    const confirmed = window.confirm(
      `Archive "${selectedExercise.name}"? Past logged sets will remain preserved in the database.`
    );
    if (!confirmed) return;

    try {
      const supabase = createClient();
      const { error: dbErr } = await supabase
        .from('exercises')
        .update({ is_archived: true })
        .eq('id', selectedExercise.id);

      if (dbErr) throw dbErr;
      await fetchExercises();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not archive exercise.'));
    }
  };

  const isTimed = selectedExercise?.tracking_type === 'timed_seconds';

  return (
    <main className="space-y-4 px-4 pt-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <p className="eyebrow">Progress</p>
          <h1 className="mt-1 font-display text-[1.75rem] leading-none tracking-tight text-neutral-50">
            Exercises
          </h1>
          <p className="mt-1.5 text-xs text-neutral-400">
            Per-exercise overload trends &amp; PRs
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingExercise(null);
            setModalOpen(true);
          }}
          className="mt-0.5 inline-flex items-center gap-1 rounded-xl bg-brand-500 px-3 py-2 text-xs font-bold text-neutral-950 transition hover:bg-brand-400 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </header>

      {/* Category Filter */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setSelectedCategory(cat);
              const nextList =
                cat === 'All'
                  ? exercises
                  : exercises.filter((e) => e.category === cat);
              if (
                nextList.length > 0 &&
                !nextList.some((e) => e.id === selectedExerciseId)
              ) {
                setSelectedExerciseId(nextList[0].id);
              }
            }}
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

      {/* Exercise Selector + Config Actions */}
      <section className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3.5">
        {loading ? (
          <div className="h-11 animate-pulse rounded-xl bg-neutral-800" />
        ) : (
          <select
            aria-label="Choose exercise to inspect"
            value={selectedExerciseId}
            onChange={(e) => setSelectedExerciseId(e.target.value)}
            className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm font-semibold text-neutral-50 focus:border-brand-500 focus:outline-none"
          >
            {filteredExercises.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name} ({ex.category})
              </option>
            ))}
          </select>
        )}

        {selectedExercise && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
            <div>
              <span className="font-medium text-neutral-300">
                {TRACKING_TYPE_LABELS[selectedExercise.tracking_type]}
              </span>
              <span className="mx-1.5 text-neutral-600">·</span>
              <span>
                Target {selectedExercise.target_sets} ×{' '}
                {selectedExercise.min_target_reps}–
                {selectedExercise.max_target_reps}
                {Number(selectedExercise.weight_increment_kg) > 0
                  ? ` (+${Number(selectedExercise.weight_increment_kg)} kg)`
                  : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingExercise(selectedExercise);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-1 text-[11px] font-semibold text-neutral-300 hover:text-neutral-100"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={handleArchiveExercise}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1 text-[11px] font-semibold text-neutral-400 hover:border-rose-500/40 hover:text-rose-300"
              >
                <Archive className="h-3 w-3" />
                Archive
              </button>
            </div>
          </div>
        )}
      </section>

      {error && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      {/* Summary KPI Grid */}
      {selectedExercise && (
        <section className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span>PR Weight</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-neutral-50">
              {summary.prWeightKg > 0 ? `${summary.prWeightKg} kg` : 'BW'}
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
              <Repeat className="h-3.5 w-3.5 text-emerald-400" />
              <span>{isTimed ? 'Best Hold' : 'Best Set Reps'}</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-neutral-50">
              {summary.prReps > 0
                ? `${summary.prReps} ${isTimed ? 's' : 'reps'}`
                : '—'}
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
              <Activity className="h-3.5 w-3.5 text-violet-400" />
              <span>Est. Best 1RM</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-neutral-50">
              {summary.bestEstimated1RM > 0
                ? `${summary.bestEstimated1RM} kg`
                : '—'}
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
              <Layers className="h-3.5 w-3.5 text-brand-400" />
              <span>Sessions / Sets</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-neutral-50">
              {summary.totalSessions}{' '}
              <span className="text-xs font-medium text-neutral-400">
                ({summary.totalSets} sets)
              </span>
            </p>
          </div>
        </section>
      )}

      {/* Time-Series Charts */}
      {selectedExercise &&
        (loadingChart ? (
          <div className="h-72 animate-pulse rounded-2xl bg-neutral-900" />
        ) : (
          <ExerciseCharts
            data={sessionSeries}
            trackingType={selectedExercise.tracking_type}
          />
        ))}

      {/* Session-by-Session History */}
      {sessionSeries.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-neutral-400">
            Session History
          </h2>
          <div className="divide-y divide-neutral-800/80 rounded-2xl border border-neutral-800 bg-neutral-900/70">
            {[...sessionSeries].reverse().map((session) => (
              <div
                key={session.logged_date}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-neutral-200">
                    {formatLongDate(session.logged_date)}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-400">
                    {session.sets_summary}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-bold text-brand-400">
                    {session.max_weight_kg > 0
                      ? `${session.max_weight_kg} kg`
                      : `${session.best_set_reps} ${isTimed ? 's' : 'reps'}`}
                  </p>
                  <p className="text-[10px] text-neutral-500">
                    {session.total_sets} sets · {session.total_reps}{' '}
                    {isTimed ? 's' : 'reps'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <AddExerciseModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        existingExercise={editingExercise}
        onSaved={(saved) => {
          setExercises((prev) => {
            const exists = prev.some((e) => e.id === saved.id);
            const updated = exists
              ? prev.map((e) => (e.id === saved.id ? saved : e))
              : [...prev, saved];
            return updated.sort((a, b) => a.name.localeCompare(b.name));
          });
          setSelectedExerciseId(saved.id);
        }}
      />
    </main>
  );
}
