import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Returns today's date in local timezone as YYYY-MM-DD.
 */
export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD date string by deltaDays (+1 for tomorrow, -1 for yesterday).
 */
export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getTodayDateString(dt);
}

/**
 * Formats YYYY-MM-DD into a compact mobile-friendly label like "14 Dec" or "Dec 14".
 */
export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatLongDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatNumber(value: number, maxDecimals = 2): string {
  return Number(value.toFixed(maxDecimals)).toString();
}

export function formatSignedDelta(delta: number | null, unit = 'kg'): string {
  if (delta === null || Number.isNaN(delta)) return '—';
  const rounded = Number(delta.toFixed(2));
  if (rounded > 0) return `+${rounded}${unit ? ` ${unit}` : ''}`;
  if (rounded < 0) return `${rounded}${unit ? ` ${unit}` : ''}`;
  return `0${unit ? ` ${unit}` : ''}`;
}

/**
 * Extracts a readable message from standard Error instances AND Supabase PostgREST error objects.
 */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof (err as { message?: unknown }).message === 'string'
  ) {
    const msg = (err as { message: string }).message;
    const code =
      'code' in err && typeof (err as { code?: unknown }).code === 'string'
        ? ` (${(err as { code: string }).code})`
        : '';
    return `${msg}${code}`;
  }
  return fallback;
}
