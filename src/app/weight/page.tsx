'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Scale, Trash2, Check } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  computeSevenDayAverage,
  computeWeighInSeries,
} from '@/lib/analytics';
import type { WeighIn } from '@/lib/types';
import {
  cn,
  formatLongDate,
  formatSignedDelta,
  getErrorMessage,
  getTodayDateString,
  shiftDateString,
} from '@/lib/utils';
import { BodyWeightDualChart } from '@/components/BodyWeightDualChart';

type RangeKey = '30d' | '90d' | 'all';

export default function WeightPage() {
  const [weighIns, setWeighIns] = useState<WeighIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<RangeKey>('90d');

  // Form state
  const [loggedDate, setLoggedDate] = useState<string>(() =>
    getTodayDateString()
  );
  const [weightKg, setWeightKg] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchWeighIns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: dbErr } = await supabase
        .from('weigh_ins')
        .select('*')
        .order('logged_date', { ascending: true });

      if (dbErr) throw dbErr;
      const list = (data as WeighIn[]) ?? [];
      setWeighIns(list);
      if (list.length > 0) {
        const latest = list[list.length - 1];
        setWeightKg((prev) => prev || String(Number(latest.weight_kg)));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load weigh-ins.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeighIns();
  }, [fetchWeighIns]);

  const fullSeries = useMemo(
    () => computeWeighInSeries(weighIns),
    [weighIns]
  );

  const visibleSeries = useMemo(() => {
    if (range === 'all') return fullSeries;
    const days = range === '30d' ? 30 : 90;
    const cutoff = shiftDateString(getTodayDateString(), -days);
    return fullSeries.filter((p) => p.logged_date >= cutoff);
  }, [fullSeries, range]);

  const latestPoint = fullSeries[fullSeries.length - 1] ?? null;
  const firstPoint = fullSeries[0] ?? null;
  const sevenDayAvg = useMemo(
    () => computeSevenDayAverage(fullSeries),
    [fullSeries]
  );
  const totalChange =
    latestPoint && firstPoint && fullSeries.length > 1
      ? Number((latestPoint.weight_kg - firstPoint.weight_kg).toFixed(2))
      : null;

  const handleSaveWeighIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedWeight = parseFloat(weightKg);
    if (!parsedWeight || parsedWeight <= 0) {
      setError('Enter a valid body weight in kg.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: dbErr } = await supabase.from('weigh_ins').upsert(
        {
          logged_date: loggedDate,
          weight_kg: Number(parsedWeight.toFixed(2)),
          notes: notes.trim() || null,
        },
        { onConflict: 'logged_date' }
      );

      if (dbErr) throw dbErr;

      setNotes('');
      setSavedNotice('Weigh-in saved!');
      window.setTimeout(() => setSavedNotice(null), 2200);
      await fetchWeighIns();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save weigh-in.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      const supabase = createClient();
      const { error: dbErr } = await supabase
        .from('weigh_ins')
        .delete()
        .eq('id', id);

      if (dbErr) throw dbErr;
      setWeighIns((prev) => prev.filter((w) => w.id !== id));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete weigh-in.'));
    }
  };

  return (
    <main className="space-y-4 px-4 pt-4">
      <header className="pt-1">
        <p className="eyebrow">Body</p>
        <h1 className="mt-1 font-display text-[1.75rem] leading-none tracking-tight text-neutral-50">
          Weight
        </h1>
        <p className="mt-1.5 text-xs text-neutral-400">
          Dual-axis trend &amp; change vs previous weigh-in
        </p>
      </header>

      {/* Summary Stats */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400">
            Latest
          </p>
          <p className="mt-1 text-lg font-extrabold text-brand-400">
            {latestPoint ? `${latestPoint.weight_kg} kg` : '—'}
          </p>
          <p className="mt-0.5 text-[10px] text-neutral-400">
            {latestPoint
              ? `Δ ${formatSignedDelta(latestPoint.delta_kg)}`
              : 'No data'}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400">
            Recent Avg
          </p>
          <p className="mt-1 text-lg font-extrabold text-neutral-50">
            {sevenDayAvg !== null ? `${sevenDayAvg} kg` : '—'}
          </p>
          <p className="mt-0.5 text-[10px] text-neutral-500">Last 7 entries</p>
        </div>

        <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400">
            Total Δ
          </p>
          <p
            className={cn(
              'mt-1 text-lg font-extrabold',
              totalChange === null
                ? 'text-neutral-400'
                : totalChange <= 0
                  ? 'text-emerald-400'
                  : 'text-amber-300'
            )}
          >
            {formatSignedDelta(totalChange)}
          </p>
          <p className="mt-0.5 text-[10px] text-neutral-500">Since start</p>
        </div>
      </section>

      {/* Dual-Axis Chart + Range Toggle */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-neutral-400">
            Weight &amp; Delta Chart
          </h2>
          <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-900 p-0.5 text-[11px] font-semibold">
            {(
              [
                ['30d', '30D'],
                ['90d', '90D'],
                ['all', 'All'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={cn(
                  'rounded-md px-2.5 py-1 transition',
                  range === key
                    ? 'bg-brand-500 text-neutral-950'
                    : 'text-neutral-400 hover:text-neutral-200'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-80 animate-pulse rounded-2xl bg-neutral-900" />
        ) : (
          <BodyWeightDualChart data={visibleSeries} />
        )}
      </section>

      {/* Log Weigh-In Form */}
      <form
        onSubmit={handleSaveWeighIn}
        className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4"
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-300">
          <Scale className="h-4 w-4 text-brand-400" />
          <span>Log Weigh-In</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-400">
              Date
            </label>
            <input
              type="date"
              value={loggedDate}
              onChange={(e) => setLoggedDate(e.target.value)}
              className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-neutral-100 focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-400">
              Weight (kg)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="20"
              max="300"
              placeholder="e.g. 78.4"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm font-bold text-neutral-50 placeholder-neutral-500 focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional note (e.g. morning fasted)"
          className="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3.5 py-2.5 text-xs text-neutral-100 placeholder-neutral-500 focus:border-brand-500 focus:outline-none"
        />

        {error && (
          <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 py-3.5 text-sm font-extrabold text-neutral-950 shadow-lg shadow-brand-500/20 transition hover:bg-brand-400 active:scale-[0.98] disabled:opacity-50"
        >
          <Check className="h-4 w-4 stroke-[2.5]" />
          {saving ? 'Saving...' : savedNotice ?? 'Save Weigh-In'}
        </button>
      </form>

      {/* Weigh-In History */}
      {fullSeries.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-neutral-400">
            History ({fullSeries.length})
          </h2>
          <div className="divide-y divide-neutral-800/80 rounded-2xl border border-neutral-800 bg-neutral-900/70">
            {[...fullSeries].reverse().map((entry) => (
              <div
                key={entry.id ?? entry.logged_date}
                className="flex items-center justify-between gap-2 px-4 py-3"
              >
                <div>
                  <p className="text-xs font-bold text-neutral-200">
                    {formatLongDate(entry.logged_date)}
                  </p>
                  {entry.notes && (
                    <p className="mt-0.5 text-[11px] text-neutral-400">
                      {entry.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-extrabold text-neutral-50">
                      {entry.weight_kg} kg
                    </p>
                    <p
                      className={cn(
                        'font-mono text-[11px] font-semibold',
                        entry.delta_kg === null
                          ? 'text-neutral-500'
                          : entry.delta_kg > 0
                            ? 'text-amber-300'
                            : entry.delta_kg < 0
                              ? 'text-emerald-400'
                              : 'text-neutral-400'
                      )}
                    >
                      {formatSignedDelta(entry.delta_kg)}
                    </p>
                  </div>
                  {entry.id && (
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id!)}
                      aria-label={`Delete weigh-in on ${entry.logged_date}`}
                      className="rounded-lg p-1.5 text-neutral-500 hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
