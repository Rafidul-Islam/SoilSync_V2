import type { ActionId, FieldContext, FirewallResult, SaferDay, WeatherWindow } from '../types.js';
import { summariseWindow } from '../weather/window.js';
import { evaluateAction } from './engine.js';

/**
 * Finds the first later day in the forecast on which the same rules pass.
 *
 * It adds no agronomic rule of its own except two team cut-offs for a drained
 * field: the day itself is dry (< 2 mm) and the day before was not wet.
 *
 * `kind` says what the farmer should do on that day: 'do' the task, or 'check'
 * the soil first (irrigation depends on how much the rain delivered).
 */
const TIMING: Partial<Record<ActionId, { kind: SaferDay['kind']; maxPrevRainMm: number }>> = {
  'urea-topdress': { kind: 'do', maxPrevRainMm: 15 },
  'spray-pesticide': { kind: 'do', maxPrevRainMm: 30 },
  'irrigate-rabi': { kind: 'check', maxPrevRainMm: 2 },
};

/** Rules look three days ahead, so a day needs that much forecast behind it. */
const LOOKAHEAD_DAYS = 3;
const DRY_DAY_MM = 2;

export function findSaferDay(actionId: ActionId, ctx: FieldContext, w: WeatherWindow): SaferDay | null {
  const timing = TIMING[actionId];
  if (!timing || w.dataStatus === 'sample') return null;
  for (let i = 1; i + LOOKAHEAD_DAYS <= w.days.length; i++) {
    if (w.days[i].precipMm >= DRY_DAY_MM) continue;
    if (w.days[i - 1].precipMm >= timing.maxPrevRainMm) continue;
    const later = summariseWindow(w.days.slice(i), {
      lat: ctx.lat,
      lng: ctx.lng,
      source: w.source,
      dataStatus: w.dataStatus,
    });
    if (evaluateAction(actionId, ctx, later).verdict === 'pass') return { date: w.days[i].date, kind: timing.kind };
  }
  return null;
}

/** The Firewall verdict plus, when it warns, the first safer day. */
export function evaluateWithSaferDay(actionId: ActionId, ctx: FieldContext, w: WeatherWindow): FirewallResult {
  const result = evaluateAction(actionId, ctx, w);
  return { ...result, saferDay: result.verdict === 'warning' ? findSaferDay(actionId, ctx, w) : null };
}
