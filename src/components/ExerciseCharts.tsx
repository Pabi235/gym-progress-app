'use client';

import { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { ExerciseSessionPoint } from '@/lib/analytics';
import type { TrackingType } from '@/lib/types';
import { cn } from '@/lib/utils';

type ChartMetric = 'weight' | 'reps' | 'volume';

interface ExerciseChartsProps {
  data: ExerciseSessionPoint[];
  trackingType: TrackingType;
}

export function ExerciseCharts({ data, trackingType }: ExerciseChartsProps) {
  const isTimed = trackingType === 'timed_seconds';
  const [activeTab, setActiveTab] = useState<ChartMetric>(
    isTimed ? 'reps' : 'weight'
  );

  if (data.length === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 text-center">
        <p className="text-sm font-medium text-slate-300">
          No sessions logged yet for this exercise
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Log sets on the Workout tab to unlock your progression charts.
        </p>
      </div>
    );
  }

  const tabs: { key: ChartMetric; label: string }[] = [
    { key: 'weight', label: 'Weight (kg)' },
    { key: 'reps', label: isTimed ? 'Seconds' : 'Reps' },
    { key: 'volume', label: 'Sets & Volume' },
  ];

  return (
    <div className="space-y-3">
      {/* Metric toggle tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-900 p-1 border border-slate-800">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'rounded-lg py-2 text-xs font-semibold transition-colors',
              activeTab === tab.key
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Chart Container */}
      <div className="h-72 w-full rounded-2xl border border-slate-800 bg-slate-900 p-3 pt-4">
        <ResponsiveContainer width="100%" height="100%">
          {activeTab === 'weight' ? (
            <LineChart
              data={data}
              margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
              />
              <YAxis
                domain={['dataMin - 2', 'dataMax + 2']}
                tick={{ fontSize: 11, fill: '#38bdf8' }}
                unit="kg"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="max_weight_kg"
                name="Top Weight (kg)"
                stroke="#38bdf8"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#38bdf8' }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="estimated_1rm"
                name="Est. 1RM (kg)"
                stroke="#a78bfa"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3, fill: '#a78bfa' }}
              />
            </LineChart>
          ) : activeTab === 'reps' ? (
            <LineChart
              data={data}
              margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
              />
              <YAxis tick={{ fontSize: 11, fill: '#34d399' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="total_reps"
                name={isTimed ? 'Total Seconds' : 'Total Reps'}
                stroke="#34d399"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#34d399' }}
              />
              <Line
                type="monotone"
                dataKey="best_set_reps"
                name={isTimed ? 'Best Hold (s)' : 'Best Set Reps'}
                stroke="#fbbf24"
                strokeWidth={2}
                dot={{ r: 3, fill: '#fbbf24' }}
              />
            </LineChart>
          ) : (
            <LineChart
              data={data}
              margin={{ top: 10, right: 8, left: -12, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: '#f472b6' }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#38bdf8' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="total_volume"
                name="Volume (kg·reps)"
                stroke="#f472b6"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#f472b6' }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="total_sets"
                name="Sets Completed"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={{ r: 4, fill: '#38bdf8' }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
