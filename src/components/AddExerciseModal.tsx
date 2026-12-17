'use client';

import { useState, useEffect } from 'react';
import { X, Plus, Save } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getErrorMessage } from '@/lib/utils';
import {
  EXERCISE_CATEGORIES,
  TRACKING_TYPE_LABELS,
  type Exercise,
  type TrackingType,
} from '@/lib/types';

interface AddExerciseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (exercise: Exercise) => void;
  existingExercise?: Exercise | null;
}

export function AddExerciseModal({
  isOpen,
  onClose,
  onSaved,
  existingExercise = null,
}: AddExerciseModalProps) {
  const isEditing = Boolean(existingExercise);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Push');
  const [trackingType, setTrackingType] =
    useState<TrackingType>('weighted_reps');
  const [targetSets, setTargetSets] = useState('3');
  const [minReps, setMinReps] = useState('6');
  const [maxReps, setMaxReps] = useState('8');
  const [incrementKg, setIncrementKg] = useState('2.5');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (existingExercise) {
      setName(existingExercise.name);
      setCategory(existingExercise.category);
      setTrackingType(existingExercise.tracking_type);
      setTargetSets(String(existingExercise.target_sets));
      setMinReps(String(existingExercise.min_target_reps));
      setMaxReps(String(existingExercise.max_target_reps));
      setIncrementKg(String(existingExercise.weight_increment_kg));
    } else {
      setName('');
      setCategory('Push');
      setTrackingType('weighted_reps');
      setTargetSets('3');
      setMinReps('6');
      setMaxReps('8');
      setIncrementKg('2.5');
    }
  }, [isOpen, existingExercise]);

  if (!isOpen) return null;

  const handleTrackingChange = (nextType: TrackingType) => {
    setTrackingType(nextType);
    if (!isEditing) {
      if (nextType === 'timed_seconds') {
        setMinReps('30');
        setMaxReps('60');
        setIncrementKg('0');
      } else if (nextType === 'band_assisted') {
        setMinReps('6');
        setMaxReps('8');
        setIncrementKg('0');
      } else {
        setMinReps('6');
        setMaxReps('8');
        setIncrementKg('2.5');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter an exercise or machine name.');
      return;
    }

    const parsedSets = Math.max(1, parseInt(targetSets, 10) || 3);
    const parsedMin = Math.max(1, parseInt(minReps, 10) || 6);
    const parsedMax = Math.max(parsedMin, parseInt(maxReps, 10) || 8);
    const parsedInc = Math.max(0, parseFloat(incrementKg) || 0);

    setSaving(true);
    try {
      const supabase = createClient();

      if (isEditing && existingExercise) {
        const { data, error: dbErr } = await supabase
          .from('exercises')
          .update({
            name: trimmedName,
            category,
            tracking_type: trackingType,
            target_sets: parsedSets,
            min_target_reps: parsedMin,
            max_target_reps: parsedMax,
            weight_increment_kg: parsedInc,
          })
          .eq('id', existingExercise.id)
          .select()
          .single();

        if (dbErr) throw dbErr;
        onSaved(data as Exercise);
      } else {
        const { data, error: dbErr } = await supabase
          .from('exercises')
          .insert({
            name: trimmedName,
            category,
            tracking_type: trackingType,
            target_sets: parsedSets,
            min_target_reps: parsedMin,
            max_target_reps: parsedMax,
            weight_increment_kg: parsedInc,
          })
          .select()
          .single();

        if (dbErr) throw dbErr;
        onSaved(data as Exercise);
      }

      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save exercise.'));
    } finally {
      setSaving(false);
    }
  };

  const unitLabel = trackingType === 'timed_seconds' ? 'Seconds' : 'Reps';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/80 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-neutral-800 bg-neutral-900 p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl text-neutral-50">
            {isEditing ? 'Edit Exercise' : 'Add Exercise / Machine'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-neutral-300">
              Exercise / Machine Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Hammer Strength Chest Press"
              className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3.5 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 focus:border-brand-500 focus:outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-sm text-neutral-100 focus:border-brand-500 focus:outline-none"
              >
                {EXERCISE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-300">
                Tracking Type
              </label>
              <select
                value={trackingType}
                onChange={(e) =>
                  handleTrackingChange(e.target.value as TrackingType)
                }
                className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-sm text-neutral-100 focus:border-brand-500 focus:outline-none"
              >
                {(
                  Object.entries(TRACKING_TYPE_LABELS) as [
                    TrackingType,
                    string,
                  ][]
                ).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-300">
                Target Sets
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={10}
                value={targetSets}
                onChange={(e) => setTargetSets(e.target.value)}
                className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-center text-sm font-semibold text-neutral-100 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-300">
                Min {unitLabel}
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={minReps}
                onChange={(e) => setMinReps(e.target.value)}
                className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-center text-sm font-semibold text-neutral-100 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-300">
                Max {unitLabel}
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={maxReps}
                onChange={(e) => setMaxReps(e.target.value)}
                className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-center text-sm font-semibold text-neutral-100 focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-neutral-300">
              Weight Increment (kg) when you hit {targetSets || 3} ×{' '}
              {maxReps || 8}
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.25"
              min="0"
              value={incrementKg}
              onChange={(e) => setIncrementKg(e.target.value)}
              className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3.5 py-2.5 text-sm font-semibold text-neutral-100 focus:border-brand-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-neutral-400">
              Set to 0 for pure bodyweight / band-assisted / timed holds.
            </p>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 py-3 text-sm font-bold text-neutral-950 transition hover:bg-brand-400 active:scale-[0.99] disabled:opacity-50"
          >
            {isEditing ? (
              <>
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Changes'}
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                {saving ? 'Adding...' : 'Add Exercise'}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
