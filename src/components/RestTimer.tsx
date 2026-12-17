'use client';

import { useEffect, useState } from 'react';
import { Timer, RotateCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const PRESETS = [60, 90, 120, 180];

export function RestTimer() {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [totalSeconds, setTotalSeconds] = useState<number>(90);

  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null || prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft]);

  const startTimer = (secs: number) => {
    setTotalSeconds(secs);
    setSecondsLeft(secs);
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  };

  const progress =
    secondsLeft !== null && totalSeconds > 0
      ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100))
      : 0;

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-300">
          <Timer className="h-4 w-4 text-brand-400" />
          <span>Rest Timer</span>
        </div>

        {secondsLeft === null ? (
          <div className="flex items-center gap-1.5">
            {PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startTimer(sec)}
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-1 text-xs font-semibold text-neutral-200 transition hover:border-brand-500/60 hover:text-brand-300 active:scale-95"
              >
                {sec}s
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'font-mono text-base font-bold tabular-nums',
                secondsLeft === 0 ? 'text-emerald-400' : 'text-brand-300'
              )}
            >
              {secondsLeft === 0 ? 'GO!' : formatTime(secondsLeft)}
            </span>
            <button
              type="button"
              onClick={() => startTimer(totalSeconds)}
              aria-label="Restart timer"
              className="rounded-lg bg-neutral-800 p-1.5 text-neutral-300 hover:bg-neutral-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSecondsLeft(null)}
              aria-label="Dismiss timer"
              className="rounded-lg bg-neutral-800 p-1.5 text-neutral-300 hover:bg-neutral-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {secondsLeft !== null && (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500',
              secondsLeft === 0 ? 'bg-emerald-400' : 'bg-brand-400'
            )}
            style={{ width: `${secondsLeft === 0 ? 100 : progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
