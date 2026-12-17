'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Trash2,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Plus,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { computeDailyMacroTotals } from '@/lib/analytics';
import {
  MEAL_TYPES,
  type MacroTargets,
  type Meal,
  type MealType,
} from '@/lib/types';
import {
  cn,
  formatLongDate,
  getErrorMessage,
  getTodayDateString,
  shiftDateString,
} from '@/lib/utils';

const DEFAULT_TARGETS: MacroTargets = {
  id: 1,
  kcal_target: 2200,
  protein_target_g: 160,
  carbs_target_g: 220,
  fats_target_g: 65,
  fiber_target_g: 35,
};

export default function MacrosPage() {
  const [activeDate, setActiveDate] = useState<string>(() =>
    getTodayDateString()
  );
  const [meals, setMeals] = useState<Meal[]>([]);
  const [targets, setTargets] = useState<MacroTargets>(DEFAULT_TARGETS);
  const [loading, setLoading] = useState(true);

  // Meal form state
  const [entryMode, setEntryMode] = useState<'ai' | 'manual'>('ai');
  const [mealType, setMealType] = useState<MealType>('Lunch');
  const [description, setDescription] = useState('');
  const [manualKcal, setManualKcal] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFats, setManualFats] = useState('');
  const [manualFiber, setManualFiber] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Target editor modal state
  const [editingTargets, setEditingTargets] = useState(false);
  const [targetDraft, setTargetDraft] = useState<MacroTargets>(DEFAULT_TARGETS);
  const [savingTargets, setSavingTargets] = useState(false);

  const fetchData = useCallback(async (dateStr: string) => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [mealsRes, targetRes] = await Promise.all([
        supabase
          .from('meals')
          .select('*')
          .eq('logged_date', dateStr)
          .order('created_at', { ascending: false }),
        supabase.from('macro_targets').select('*').eq('id', 1).maybeSingle(),
      ]);

      if (mealsRes.error) throw mealsRes.error;
      setMeals((mealsRes.data as Meal[]) ?? []);

      if (!targetRes.error && targetRes.data) {
        setTargets(targetRes.data as MacroTargets);
        setTargetDraft(targetRes.data as MacroTargets);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load macro data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(activeDate);
  }, [activeDate, fetchData]);

  const totals = useMemo(() => computeDailyMacroTotals(meals), [meals]);

  const handleSubmitMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = description.trim();
    if (!trimmed) {
      setError('Describe what you ate first.');
      return;
    }

    setSubmitting(true);
    try {
      if (entryMode === 'ai') {
        const res = await fetch('/api/parse-meal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: trimmed,
            meal_type: mealType,
            logged_date: activeDate,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload.error || 'Failed to parse meal with Gemini.');
        }
        setMeals((prev) => [payload.meal as Meal, ...prev]);
        setDescription('');
      } else {
        const supabase = createClient();
        const { data, error: dbErr } = await supabase
          .from('meals')
          .insert({
            logged_date: activeDate,
            meal_type: mealType,
            description: trimmed,
            kcal: Math.max(0, Math.round(Number(manualKcal) || 0)),
            protein_g: Math.max(0, Number(manualProtein) || 0),
            carbs_g: Math.max(0, Number(manualCarbs) || 0),
            fats_g: Math.max(0, Number(manualFats) || 0),
            fiber_g: Math.max(0, Number(manualFiber) || 0),
          })
          .select()
          .single();

        if (dbErr) throw dbErr;
        setMeals((prev) => [data as Meal, ...prev]);
        setDescription('');
        setManualKcal('');
        setManualProtein('');
        setManualCarbs('');
        setManualFats('');
        setManualFiber('');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not log meal.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMeal = async (id: string) => {
    setError(null);
    try {
      const supabase = createClient();
      const { error: dbErr } = await supabase
        .from('meals')
        .delete()
        .eq('id', id);

      if (dbErr) throw dbErr;
      setMeals((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete meal.'));
    }
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTargets(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: dbErr } = await supabase
        .from('macro_targets')
        .upsert({
          id: 1,
          kcal_target: Math.max(500, Number(targetDraft.kcal_target) || 2200),
          protein_target_g: Math.max(
            0,
            Number(targetDraft.protein_target_g) || 160
          ),
          carbs_target_g: Math.max(0, Number(targetDraft.carbs_target_g) || 220),
          fats_target_g: Math.max(0, Number(targetDraft.fats_target_g) || 65),
          fiber_target_g: Math.max(0, Number(targetDraft.fiber_target_g) || 35),
        })
        .select()
        .single();

      if (dbErr) throw dbErr;
      setTargets(data as MacroTargets);
      setEditingTargets(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save macro targets.'));
    } finally {
      setSavingTargets(false);
    }
  };

  const macroRows = [
    {
      label: 'Calories',
      value: totals.kcal,
      target: targets.kcal_target,
      unit: 'kcal',
      barColor: 'bg-brand-400',
    },
    {
      label: 'Protein',
      value: totals.protein_g,
      target: targets.protein_target_g,
      unit: 'g',
      barColor: 'bg-emerald-400',
    },
    {
      label: 'Carbs',
      value: totals.carbs_g,
      target: targets.carbs_target_g,
      unit: 'g',
      barColor: 'bg-amber-400',
    },
    {
      label: 'Fats',
      value: totals.fats_g,
      target: targets.fats_target_g,
      unit: 'g',
      barColor: 'bg-rose-400',
    },
    {
      label: 'Fiber',
      value: totals.fiber_g,
      target: targets.fiber_target_g,
      unit: 'g',
      barColor: 'bg-violet-400',
    },
  ];

  return (
    <main className="space-y-4 px-4 pt-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <p className="eyebrow">AI Macros</p>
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

        <button
          type="button"
          onClick={() => {
            setTargetDraft(targets);
            setEditingTargets(true);
          }}
          className="mt-0.5 inline-flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs font-semibold text-neutral-300 transition hover:text-neutral-100"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Targets
        </button>
      </header>

      {/* Daily Progress Bars */}
      <section className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
        {macroRows.map((row) => {
          const pct =
            row.target > 0
              ? Math.min(100, Math.round((row.value / row.target) * 100))
              : 0;
          const remaining = Math.round((row.target - row.value) * 10) / 10;
          return (
            <div key={row.label} className="space-y-1">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-neutral-200">
                  {row.label}
                </span>
                <span className="font-mono text-neutral-300">
                  <strong className="text-neutral-50">{row.value}</strong> /{' '}
                  {row.target} {row.unit}{' '}
                  <span className="text-[10px] text-neutral-500">
                    (
                    {remaining >= 0
                      ? `${remaining} left`
                      : `+${Math.abs(remaining)} over`}
                    )
                  </span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-800">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    row.barColor
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* Meal Logger Form */}
      <form
        onSubmit={handleSubmitMeal}
        className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
            Log a Meal
          </span>
          <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-950 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setEntryMode('ai')}
              className={cn(
                'rounded-md px-2.5 py-1 transition',
                entryMode === 'ai'
                  ? 'bg-brand-500 text-neutral-950'
                  : 'text-neutral-400'
              )}
            >
              Gemini AI
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('manual')}
              className={cn(
                'rounded-md px-2.5 py-1 transition',
                entryMode === 'manual'
                  ? 'bg-brand-500 text-neutral-950'
                  : 'text-neutral-400'
              )}
            >
              Manual
            </button>
          </div>
        </div>

        {/* Meal Type Chips */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {MEAL_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setMealType(type)}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition',
                mealType === type
                  ? 'border-brand-400 bg-brand-500/20 text-brand-300'
                  : 'border-neutral-800 bg-neutral-950 text-neutral-400'
              )}
            >
              {type}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. 200g grilled chicken breast, 150g cooked rice, 1 tbsp olive oil, broccoli"
          className="w-full resize-none rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-sm text-neutral-100 placeholder-neutral-500 focus:border-brand-500 focus:outline-none"
        />

        {entryMode === 'manual' && (
          <div className="grid grid-cols-5 gap-2">
            {[
              { label: 'kcal', value: manualKcal, set: setManualKcal },
              { label: 'Pro (g)', value: manualProtein, set: setManualProtein },
              { label: 'Carb (g)', value: manualCarbs, set: setManualCarbs },
              { label: 'Fat (g)', value: manualFats, set: setManualFats },
              { label: 'Fib (g)', value: manualFiber, set: setManualFiber },
            ].map((field) => (
              <div key={field.label}>
                <label className="mb-1 block text-center text-[10px] font-medium text-neutral-400">
                  {field.label}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={field.value}
                  onChange={(e) => field.set(e.target.value)}
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-1.5 py-2 text-center text-xs font-semibold text-neutral-100 focus:border-brand-500 focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}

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
          {entryMode === 'ai' ? (
            <>
              <Sparkles className="h-4 w-4" />
              {submitting ? 'Estimating with Gemini...' : 'Parse & Log Meal'}
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              {submitting ? 'Saving...' : 'Save Manual Meal'}
            </>
          )}
        </button>
      </form>

      {/* Logged Meals List */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-neutral-400">
          Meals Logged ({meals.length})
        </h2>

        {loading ? (
          <div className="h-24 animate-pulse rounded-2xl bg-neutral-900" />
        ) : meals.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-neutral-800 py-6 text-center text-xs text-neutral-500">
            No meals logged for {formatLongDate(activeDate)}.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {meals.map((meal) => (
              <li
                key={meal.id}
                className="rounded-2xl border border-neutral-800 bg-neutral-900/80 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-md bg-brand-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-300">
                      {meal.meal_type}
                    </span>
                    <p className="mt-1.5 text-sm font-medium leading-snug text-neutral-100">
                      {meal.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeal(meal.id)}
                    aria-label="Delete meal"
                    className="rounded-lg p-1.5 text-neutral-500 hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[11px]">
                  <span className="rounded-lg bg-neutral-950 px-2 py-1 font-bold text-brand-300">
                    {meal.kcal} kcal
                  </span>
                  <span className="rounded-lg bg-neutral-950 px-2 py-1 text-emerald-300">
                    P {Number(meal.protein_g)}g
                  </span>
                  <span className="rounded-lg bg-neutral-950 px-2 py-1 text-amber-300">
                    C {Number(meal.carbs_g)}g
                  </span>
                  <span className="rounded-lg bg-neutral-950 px-2 py-1 text-rose-300">
                    F {Number(meal.fats_g)}g
                  </span>
                  <span className="rounded-lg bg-neutral-950 px-2 py-1 text-violet-300">
                    Fib {Number(meal.fiber_g)}g
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Edit Macro Targets Modal */}
      {editingTargets && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/80 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-t-3xl border border-neutral-800 bg-neutral-900 p-5 sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg text-neutral-50">
                Daily Macro Targets
              </h2>
              <button
                type="button"
                onClick={() => setEditingTargets(false)}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTargets} className="mt-4 space-y-3">
              {(
                [
                  ['kcal_target', 'Calories (kcal)'],
                  ['protein_target_g', 'Protein (g)'],
                  ['carbs_target_g', 'Carbs (g)'],
                  ['fats_target_g', 'Fats (g)'],
                  ['fiber_target_g', 'Fiber (g)'],
                ] as const
              ).map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-4"
                >
                  <label className="text-xs font-medium text-neutral-300">
                    {label}
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={targetDraft[key]}
                    onChange={(e) =>
                      setTargetDraft((prev) => ({
                        ...prev,
                        [key]: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-28 rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 text-right text-sm font-bold text-neutral-100 focus:border-brand-500 focus:outline-none"
                  />
                </div>
              ))}

              <button
                type="submit"
                disabled={savingTargets}
                className="mt-2 w-full rounded-2xl bg-brand-500 py-3 text-sm font-bold text-neutral-950 hover:bg-brand-400 disabled:opacity-50"
              >
                {savingTargets ? 'Saving...' : 'Save Targets'}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
