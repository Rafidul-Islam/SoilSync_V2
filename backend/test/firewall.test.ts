import { describe, expect, it } from 'vitest';
import { evaluateAction } from '../src/firewall/engine.js';
import { detectAction, ACTIONS } from '../src/firewall/actions.js';
import { summariseWindow, buildSampleDays, longestDrySpell } from '../src/weather/window.js';
import { KNOWLEDGE_PACK } from '../src/knowledge/pack.js';
import type { DailyForecast, FieldContext } from '../src/types.js';

const TANORE: FieldContext = { lat: 24.6, lng: 88.58, waterSource: 'deep-tube', groundwaterTrendMPerYear: -0.4 };
const DHAKA: FieldContext = { lat: 23.81, lng: 90.41, waterSource: 'canal' };

function days(precip: number[], opts: { tmax?: number; wind?: number; start?: string } = {}): DailyForecast[] {
  const start = new Date(`${opts.start ?? '2026-12-20'}T00:00:00Z`);
  return Array.from({ length: 14 }, (_, i) => ({
    date: new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10),
    precipMm: precip[i] ?? 0,
    tmaxC: opts.tmax ?? 27,
    tminC: (opts.tmax ?? 27) - 10,
    windKmh: opts.wind ?? 8,
  }));
}

const live = (d: DailyForecast[], ctx = TANORE) =>
  summariseWindow(d, { lat: ctx.lat, lng: ctx.lng, source: 'test', dataStatus: 'live' });

describe('weather window', () => {
  it('computes 3-day rain, heavy days, dry spell and hot days', () => {
    const w = live(days([5, 35, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], { tmax: 36 }));
    expect(w.rain3dMm).toBe(50);
    expect(w.maxDailyRain3dMm).toBe(35);
    expect(w.heavyRainDays).toBe(1);
    expect(w.longestDrySpell).toBe(11);
    expect(w.hotDays).toBe(14);
  });

  it('uses the NASA POWER baseline inside Barind and skips anomaly in the dry season', () => {
    const w = live(days(Array(14).fill(0)));
    expect(w.baselineSource).toMatch(/NASA POWER/);
    expect(w.rainfallAnomalyPct).toBeNull(); // December normal is ~0.2 mm/day
  });

  it('has no baseline far from the covered points', () => {
    const w = live(days(Array(14).fill(0)), DHAKA);
    expect(w.baselineRainMm).toBeNull();
  });

  it('counts the longest dry spell', () => {
    expect(longestDrySpell(days([0, 0, 5, 0, 0, 0, 1, 10]).slice(0, 8))).toBe(4);
  });

  it('builds a 14-day sample window', () => {
    expect(buildSampleDays(24.6, 88.58, new Date('2026-07-01T00:00:00Z'))).toHaveLength(14);
  });
});

describe('firewall rules', () => {
  it('warns against urea before heavy rain and pivots to deep placement', () => {
    const r = evaluateAction('urea-topdress', TANORE, live(days([0, 42, 8])));
    expect(r.verdict).toBe('warning');
    expect(r.severity).toBe('high');
    expect(r.pivot?.en).toMatch(/deep placement/);
    expect(r.citations.map((c) => c.id)).toContain('urea-losses-timing');
  });

  it('passes urea in a dry window', () => {
    expect(evaluateAction('urea-topdress', TANORE, live(days([0, 0, 1]))).verdict).toBe('pass');
  });

  it('urea boundary: 29.9 mm/day is not heavy, 30 is', () => {
    expect(evaluateAction('urea-topdress', TANORE, live(days([0, 0, 29.9]))).severity).not.toBe('high');
    expect(evaluateAction('urea-topdress', TANORE, live(days([0, 0, 30]))).severity).toBe('high');
  });

  it('blocks spraying when rain falls within 48 h, or wind is strong', () => {
    expect(evaluateAction('spray-pesticide', TANORE, live(days([0, 3]))).verdict).toBe('warning');
    expect(evaluateAction('spray-pesticide', TANORE, live(days([0, 0], { wind: 30 }))).verdict).toBe('warning');
    expect(evaluateAction('spray-pesticide', TANORE, live(days([0, 0, 50], { wind: 10 }))).verdict).toBe('pass');
  });

  it('skips rabi irrigation before rain', () => {
    expect(evaluateAction('irrigate-rabi', TANORE, live(days([0, 25]))).verdict).toBe('warning');
    expect(evaluateAction('irrigate-rabi', TANORE, live(days([0, 0]))).verdict).toBe('pass');
  });

  it('pushes AWD for groundwater Boro, and keeps water at flowering heat', () => {
    const r = evaluateAction(
      'boro-continuous-flood',
      { ...TANORE, plannedDate: '2027-04-10' },
      live(days(Array(14).fill(0), { tmax: 37, start: '2027-04-10' })),
    );
    expect(r.verdict).toBe('warning');
    expect(r.rules.find((x) => x.id === 'boro-heat-flowering')?.fired).toBe(true);
    expect(r.citations.map((c) => c.id)).toEqual(expect.arrayContaining(['awd-brri-15cm', 'rice-heat-flowering-35c']));
  });

  it('flags Boro planning in Barind with a falling water table as high severity', () => {
    const r = evaluateAction('plan-boro-season', TANORE, live(days([])));
    expect(r.verdict).toBe('warning');
    expect(r.severity).toBe('high');
    expect(r.pivot?.en).toMatch(/wheat|lentil|chickpea/);
  });

  it('returns insufficient evidence for Boro planning with no location context', () => {
    const r = evaluateAction('plan-boro-season', { lat: 22.5, lng: 91.8 }, live(days([]), { lat: 22.5, lng: 91.8 }));
    expect(r.verdict).toBe('insufficient_evidence');
  });

  it('warns on long Aman in Barind and suggests BRRI dhan56/57/71', () => {
    const r = evaluateAction('transplant-long-aman', TANORE, live(days([0, 0, 0, 0, 0, 0, 0, 0, 5], { start: '2026-07-15' })));
    expect(r.verdict).toBe('warning');
    expect(r.severity).toBe('high');
    expect(r.pivot?.en).toMatch(/BRRI dhan56/);
  });

  it('wheat: passes before 30 Nov, warns after with an estimated loss', () => {
    const before = evaluateAction('sow-wheat', { ...TANORE, plannedDate: '2026-11-20' }, live(days([], { start: '2026-11-20' })));
    expect(before.verdict).toBe('pass');
    const after = evaluateAction('sow-wheat', { ...TANORE, plannedDate: '2026-12-20' }, live(days([], { start: '2026-12-20' })));
    expect(after.verdict).toBe('warning');
    expect(after.severity).toBe('high');
    expect(after.reasons[0].en).toMatch(/26%/); // 20 days × 1.3
  });

  it('wheat: January counts as last season (late), July is out of season', () => {
    const jan = evaluateAction('sow-wheat', { ...TANORE, plannedDate: '2027-01-05' }, live(days([], { start: '2027-01-05' })));
    expect(jan.headline.en).toMatch(/36 days past/);
    const jul = evaluateAction('sow-wheat', { ...TANORE, plannedDate: '2026-07-05' }, live(days([])));
    expect(jul.verdict).toBe('insufficient_evidence');
  });

  it('always warns against burning straw', () => {
    expect(evaluateAction('burn-residue', DHAKA, live(days([]), DHAKA)).verdict).toBe('warning');
  });

  it('refuses a weather verdict from a sample window', () => {
    const w = summariseWindow(days([0, 50]), { lat: 24.6, lng: 88.58, source: 'sample', dataStatus: 'sample' });
    const r = evaluateAction('urea-topdress', TANORE, w);
    expect(r.verdict).toBe('insufficient_evidence');
    expect(r.caveats.some((c) => c.en.includes('Live forecast unavailable'))).toBe(true);
  });

  it('every fired rule cites chunks that exist in the knowledge pack', () => {
    const ids = new Set(KNOWLEDGE_PACK.map((c) => c.id));
    for (const a of ACTIONS) {
      const r = evaluateAction(a.id, { ...TANORE, plannedDate: '2026-12-01' }, live(days([0, 40], { tmax: 36, wind: 30 })));
      for (const rule of r.rules) for (const id of rule.evidenceIds) expect(ids.has(id)).toBe(true);
      expect(r.headline.bn.length).toBeGreaterThan(5);
    }
  });
});

describe('intent detection', () => {
  it.each([
    ['বৃষ্টির আগে ইউরিয়া দেব?', 'urea-topdress'],
    ['কাল কি স্প্রে করব', 'spray-pesticide'],
    ['বোরোতে সেচ কম লাগবে কিভাবে', 'boro-continuous-flood'],
    ['গম কবে বুনব', 'sow-wheat'],
    ['খড় পোড়ালে কি হয়', 'burn-residue'],
    ['should I transplant swarna', 'transplant-long-aman'],
    ['how to grow mango', null],
  ])('%s → %s', (q, expected) => {
    expect(detectAction(q)).toBe(expected);
  });
});
