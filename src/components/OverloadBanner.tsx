'use client';

import { ArrowUpRight, Flame, Sparkles, CheckCircle2 } from 'lucide-react';
import type { OverloadRecommendation } from '@/lib/overload';
import { cn } from '@/lib/utils';

interface OverloadBannerProps {
  recommendation: OverloadRecommendation;
  mode: 'TODAY_TARGET' | 'NEXT_SESSION_PREVIEW';
  completedTodayCount: number;
  onApplyTarget?: () => void;
}

export function OverloadBanner({
  recommendation,
  mode,
  completedTodayCount,
  onApplyTarget,
}: OverloadBannerProps) {
  const styles = {
    INCREASE_WEIGHT: {
      container: 'border-emerald-500/40 bg-emerald-950/35',
      badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      icon: ArrowUpRight,
      label:
        mode === 'NEXT_SESSION_PREVIEW'
          ? 'Next Session: Weight Up!'
          : 'Level Up Today',
    },
    ADD_REPS: {
      container: 'border-brand-500/40 bg-brand-950/30',
      badge: 'bg-brand-500/20 text-brand-300 border-brand-500/30',
      icon: Flame,
      label:
        mode === 'NEXT_SESSION_PREVIEW'
          ? 'Next Session Target'
          : "Today's Overload Target",
    },
    FIRST_SESSION: {
      container: 'border-neutral-700/70 bg-neutral-900/60',
      badge: 'bg-neutral-800 text-neutral-300 border-neutral-700',
      icon: Sparkles,
      label: 'Baseline Session',
    },
  }[recommendation.status];

  const Icon = styles.icon;

  return (
    <div
      className={cn(
        'rounded-2xl border p-4 shadow-sm transition-colors',
        styles.container
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
            styles.badge
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          {styles.label}
        </span>

        {onApplyTarget && mode === 'TODAY_TARGET' && (
          <button
            type="button"
            onClick={onApplyTarget}
            className="rounded-lg border border-neutral-700 bg-neutral-900/80 px-2.5 py-1 text-xs font-medium text-neutral-200 transition hover:bg-neutral-800 active:scale-95"
          >
            Fill Set
          </button>
        )}
      </div>

      <h2 className="mt-2.5 font-display text-lg leading-snug text-neutral-50">
        {recommendation.headline}
      </h2>

      <p className="mt-1 text-xs leading-relaxed text-neutral-300">
        {recommendation.reasoning}
      </p>

      {/* Per-set target chips */}
      <div className="mt-3 flex flex-wrap gap-2">
        {recommendation.recommendedRepsPerSet.map((target, idx) => {
          const isDone =
            mode === 'TODAY_TARGET' && idx < completedTodayCount;
          const isCurrent =
            mode === 'TODAY_TARGET' && idx === completedTodayCount;

          return (
            <div
              key={idx}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold',
                isDone
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : isCurrent
                    ? 'border-brand-400/60 bg-brand-500/20 text-brand-100 ring-1 ring-brand-400/30'
                    : 'border-neutral-700/80 bg-neutral-900/70 text-neutral-300'
              )}
            >
              {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
              <span>
                S{idx + 1}: {target} {recommendation.unit}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
