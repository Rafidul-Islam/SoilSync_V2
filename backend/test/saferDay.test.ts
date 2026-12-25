import { describe, expect, it } from 'vitest';
import { evaluateWithSaferDay, findSaferDay } from '../src/firewall/saferDay.js';
import { buildSampleDays, summariseWindow } from '../src/weather/window.js';
import type { DailyForecast, DataStatus, FieldContext } from '../src/types.js';

const TANORE: FieldContext = { lat: 24.6, lng: 88.58, waterSource: 'deep-tube' };

function win(precip: number[], opts: { wind?: number[]; status?: DataStatus } = {}) {
  const days: DailyForecast[] = Array.from({ length: 14 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10),
    precipMm: precip[i] ?? 0,
    tmaxC: 24,
    tminC: 12,
    windKmh: opts.wind?.[i] ?? 8,
  }));
  return summariseWindow(days, { lat: TANORE.lat, lng: TANORE.lng, source: 'test', dataStatus: opts.status ?? 'live' });
}

describe('findSaferDay', () => {
  it('urea: skips the wet days and the day right after 15 mm', () => {
    expect(findSaferDay('urea-topdress', TANORE, win([0, 42, 15]))).toEqual({ date: '2026-12-24', kind: 'do' });
  });
  it('urea: 14.9 mm the day before is allowed (boundary)', () => {
    expect(findSaferDay('urea-topdress', TANORE, win([0, 42, 14.9]))).toEqual({ date: '2026-12-23', kind: 'do' });
  });
  it('irrigation: asks to check the soil, after one dry day', () => {
    expect(findSaferDay('irrigate-rabi', TANORE, win([0, 42, 15]))).toEqual({ date: '2026-12-24', kind: 'check' });
  });
  it('spray: waits for the wind as well as the rain', () => {
    expect(findSaferDay('spray-pesticide', TANORE, win([], { wind: [30, 30, 30] }))?.date).toBe('2026-12-23');
  });
  it('never proposes a day that itself rains', () => {
    expect(findSaferDay('urea-topdress', TANORE, win([0, 42, 0, 5, 0]))?.date).toBe('2026-12-24');
  });
  it('returns null when no day in the forecast is safe', () => {
    expect(findSaferDay('urea-topdress', TANORE, win(Array(14).fill(35)))).toBeNull();
  });
  it('returns null for a sample window and for actions that are not about timing', () => {
    const sample = summariseWindow(buildSampleDays(24.6, 88.58, new Date('2026-07-01')), { lat: 24.6, lng: 88.58, source: 'sample', dataStatus: 'sample' });
    expect(findSaferDay('urea-topdress', TANORE, sample)).toBeNull();
    expect(findSaferDay('burn-residue', TANORE, win([]))).toBeNull();
  });
});

describe('evaluateWithSaferDay', () => {
  it('adds a day only to warnings and never changes the verdict', () => {
    const warn = evaluateWithSaferDay('urea-topdress', TANORE, win([0, 42, 15]));
    expect(warn.verdict).toBe('warning');
    expect(warn.saferDay?.date).toBe('2026-12-24');
    const pass = evaluateWithSaferDay('urea-topdress', TANORE, win([]));
    expect(pass.verdict).toBe('pass');
    expect(pass.saferDay).toBeNull();
  });
});
