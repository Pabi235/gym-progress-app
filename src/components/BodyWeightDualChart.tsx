'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LabelList,
  ReferenceLine,
} from 'recharts';
import type { WeighInPoint } from '@/lib/types';

export type { WeighInPoint };

export function BodyWeightDualChart({ data }: { data: WeighInPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 text-center">
        <p className="text-sm font-medium text-slate-300">
          No weigh-ins logged yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Log 2 or more weigh-ins to see your dual-axis trend and change per weigh-in.
        </p>
      </div>
    );
  }

  const chartData = data.map((point) => ({
    ...point,
    delta_label:
      point.delta_kg === null
        ? ''
        : point.delta_kg > 0
          ? `+${point.delta_kg}`
          : `${point.delta_kg}`,
  }));

  return (
    <div className="h-80 w-full rounded-2xl border border-slate-800 bg-slate-900 p-3 pt-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{ top: 22, right: 16, left: -8, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#94a3b8' }}
          />

          {/* LEFT Y-AXIS: Absolute Body Weight (kg) */}
          <YAxis
            yAxisId="left"
            domain={['dataMin - 1', 'dataMax + 1']}
            tick={{ fontSize: 11, fill: '#38bdf8' }}
            unit="kg"
          />

          {/* RIGHT Y-AXIS: Change vs Previous (kg) on independent scale */}
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={['auto', 'auto']}
            tick={{ fontSize: 11, fill: '#34d399' }}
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
          <ReferenceLine
            yAxisId="right"
            y={0}
            stroke="#475569"
            strokeDasharray="3 3"
          />

          {/* Line 1: Overall Weight */}
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="weight_kg"
            name="Body Weight (kg)"
            stroke="#38bdf8"
            strokeWidth={2.5}
            dot={{ r: 4, fill: '#38bdf8' }}
            activeDot={{ r: 6 }}
          >
            <LabelList
              dataKey="weight_kg"
              position="top"
              fontSize={10}
              fill="#e0f2fe"
              offset={8}
            />
          </Line>

          {/* Line 2: Change vs Previous */}
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="delta_kg"
            name="Change vs Prev (kg)"
            stroke="#34d399"
            strokeWidth={2}
            connectNulls={false}
            dot={{ r: 4, fill: '#34d399' }}
            activeDot={{ r: 6 }}
          >
            <LabelList
              dataKey="delta_label"
              position="bottom"
              fontSize={10}
              fill="#d1fae5"
              offset={8}
            />
          </Line>
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
