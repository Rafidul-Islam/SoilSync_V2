import type { FirewallResult } from '../api/types';
import { addDays, daysBetween } from '../lib/farm';
import raw from './demo.json';

/**
 * Offline demo. The weather is invented; the verdicts are the real engine's
 * output for it (see backend/scripts/make-demo.ts). Dates move so that the
 * scenario always starts today.
 */
export function demoResult(actionId: string, today: string): FirewallResult | null {
  const base = (raw.results as unknown as Record<string, FirewallResult>)[actionId];
  if (!base) return null;
  const shift = daysBetween(raw.start, today);
  const move = (d: string) => addDays(d, shift);
  return {
    ...base,
    saferDay: base.saferDay ? { ...base.saferDay, date: move(base.saferDay.date) } : null,
    window: {
      ...base.window,
      start: move(base.window.start),
      end: move(base.window.end),
      days: base.window.days.map((d) => ({ ...d, date: move(d.date) })),
    },
  };
}
