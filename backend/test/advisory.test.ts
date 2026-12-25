import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildAdvisories, sowingOptions, climateSignals } from '../src/advisory/engine.js';
import { planSeason, buildSequence, nextCropYear } from '../src/plan/seasonPlan.js';
import { CROPS, irrigationMm, getCrop, BORO_NET_IRRIGATION_MM } from '../src/crops/library.js';
import { KNOWLEDGE_PACK } from '../src/knowledge/pack.js';
import { summariseWindow } from '../src/weather/window.js';
import { createApp } from '../src/app.js';
import type { DailyForecast, FieldContext } from '../src/types.js';

const TANORE: FieldContext = { lat: 24.6, lng: 88.58, waterSource: 'deep-tube', groundwaterTrendMPerYear: -1.2 };

function days(start: string, f: (i: number) => Partial<DailyForecast> = () => ({})): DailyForecast[] {
  const s = new Date(`${start}T00:00:00Z`);
  return Array.from({ length: 14 }, (_, i) => ({
    date: new Date(s.getTime() + i * 86400000).toISOString().slice(0, 10),
    precipMm: 0,
    tmaxC: 26,
    tminC: 14,
    windKmh: 8,
    sunshineH: 7,
    ...f(i),
  }));
}
const live = (d: DailyForecast[], field = TANORE) =>
  summariseWindow(d, { lat: field.lat, lng: field.lng, source: 'test', dataStatus: 'live' });

describe('crop library', () => {
  it('every crop cites chunks that exist', () => {
    const ids = new Set(KNOWLEDGE_PACK.map((c) => c.id));
    for (const c of CROPS) {
      expect(c.evidenceIds.length).toBeGreaterThan(0);
      for (const id of c.evidenceIds) expect(ids.has(id), `${c.id} → ${id}`).toBe(true);
      expect(c.name.bn.length).toBeGreaterThan(1);
    }
  });

  it('derives irrigation from the sourced Boro baseline and ratios', () => {
    expect(BORO_NET_IRRIGATION_MM).toBe(676);
    expect(irrigationMm(getCrop('boro')!)).toBe(676);
    expect(irrigationMm(getCrop('wheat')!)).toBe(338); // ~half of Boro
    expect(irrigationMm(getCrop('lentil')!)).toBeLessThan(irrigationMm(getCrop('wheat')!));
    expect(irrigationMm(getCrop('mustard')!)).toBeLessThan(irrigationMm(getCrop('lentil')!));
  });

  it('has 35+ knowledge chunks with unique ids', () => {
    const ids = KNOWLEDGE_PACK.map((c) => c.id);
    expect(ids.length).toBeGreaterThanOrEqual(35);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('advisory engine', () => {
  it('warns about heat at Boro flowering and says to keep water standing', () => {
    // Transplanted 1 Jan → day 90 ≈ 1 April (flowering).
    const w = live(days('2027-04-01', () => ({ tmaxC: 37 })));
    const r = buildAdvisories(TANORE, [{ cropId: 'boro', sownOn: '2027-01-01' }], w, '2027-04-01');
    const heat = r.advisories.find((a) => a.id === 'heat-boro');
    expect(heat?.severity).toBe('high');
    expect(heat?.action.en).toMatch(/5 cm of water/);
    expect(heat?.evidence.map((e) => e.id)).toContain('rice-heat-flowering-35c');
  });

  it('protects the Boro seedbed from cold before transplanting', () => {
    const w = live(days('2026-12-21', (i) => ({ tminC: i < 4 ? 9 : 15 })));
    const r = buildAdvisories(TANORE, [{ cropId: 'boro', sownOn: '2027-01-15' }], w, '2026-12-21');
    const cold = r.advisories.find((a) => a.id === 'cold-boro');
    expect(cold?.action.en).toMatch(/polythene/);
    expect(cold?.why[0].en).toMatch(/seedbed/);
    expect(r.crops[0].planned).toBe(true);
  });

  it('flags late blight after 3 low-sun days on potato', () => {
    const w = live(days('2026-12-21', (i) => ({ sunshineH: i >= 2 && i <= 5 ? 0.5 : 6 })));
    const r = buildAdvisories(TANORE, [{ cropId: 'potato', sownOn: '2026-11-10' }], w, '2026-12-21');
    expect(r.advisories.find((a) => a.id === 'blight-potato')?.severity).toBe('high');
    // two low-sun days are not enough
    const w2 = live(days('2026-12-21', (i) => ({ sunshineH: i === 2 || i === 3 ? 0.5 : 6 })));
    expect(buildAdvisories(TANORE, [{ cropId: 'potato', sownOn: '2026-11-10' }], w2, '2026-12-21').advisories.some((a) => a.id === 'blight-potato')).toBe(false);
  });

  it('holds urea and spraying before heavy rain when a crop is growing', () => {
    const w = live(days('2026-12-21', (i) => ({ precipMm: i === 1 ? 45 : 0 })));
    const r = buildAdvisories(TANORE, [{ cropId: 'wheat', sownOn: '2026-11-20' }], w, '2026-12-21');
    expect(r.advisories.map((a) => a.id)).toEqual(expect.arrayContaining(['hold-urea', 'hold-spray', 'skip-irrigation']));
    expect(r.advisories[0].severity).toBe('high');
  });

  it('gives no weather alerts from a sample window, but keeps season advice', () => {
    const w = summariseWindow(days('2027-04-01', () => ({ tmaxC: 38, precipMm: 50 })), { lat: 24.6, lng: 88.58, source: 'sample', dataStatus: 'sample' });
    const r = buildAdvisories(TANORE, [{ cropId: 'boro', sownOn: '2027-01-01' }], w, '2027-04-01');
    expect(r.advisories.some((a) => a.id === 'heat-boro' || a.id === 'hold-urea')).toBe(false);
    expect(r.advisories.some((a) => a.id === 'awd-boro')).toBe(true);
    expect(r.caveats[0].en).toMatch(/Live forecast unavailable/);
  });

  it('lists what can still be sown, never long Aman in Barind', () => {
    const opts = sowingOptions('2026-12-05', TANORE);
    const byId = Object.fromEntries(opts.map((o) => [o.cropId, o.status]));
    expect(byId.chickpea).toBe('optimal');
    expect(byId.wheat).toBe('late');
    expect(byId.lentil).toBe('late');
    expect(byId['aman-swarna']).toBeUndefined();
    expect(sowingOptions('2026-07-20', TANORE).find((o) => o.cropId === 'aman-brri71')?.status).toBe('optimal');
  });

  it('summarises climate signals with levels', () => {
    const s = climateSignals(live(days('2026-12-21', (i) => ({ tminC: i === 3 ? 8 : 14, sunshineH: i < 3 ? 1 : 7 }))));
    expect(s.find((x) => x.id === 'cold')?.level).toBe('alert');
    expect(s.find((x) => x.id === 'sun')?.level).toBe('alert');
  });
});

describe('season planner', () => {
  it('fits Aman (BRRI dhan71) → mustard → Boro, the sourced north-west pattern', () => {
    const seq = buildSequence(['aman-brri71', 'mustard', 'boro', null], 2027);
    expect(seq).not.toBeNull();
    expect(seq!.map((c) => c.cropId)).toEqual(['aman-brri71', 'mustard', 'boro']);
  });

  it('rejects mustard after long Swarna (no time before its late limit)', () => {
    expect(buildSequence(['aman-swarna', 'mustard', null, null], 2027)).toBeNull();
  });

  it('marks wheat after Swarna as late', () => {
    const seq = buildSequence(['aman-swarna', 'wheat', null, null], 2027)!;
    expect(seq[1].late).toBe(true);
  });

  it('plans the next crop year starting in July', () => {
    expect(nextCropYear('2026-12-21')).toBe(2027);
    expect(nextCropYear('2027-05-01')).toBe(2027);
  });

  it('for rainfed Barind, puts chickpea after short Aman near the top', () => {
    const r = planSeason({ ...TANORE, waterSource: 'rainfed' }, 'risk', '2026-12-21');
    expect(r.options[0].label.en).toMatch(/Chickpea/);
    expect(r.options.every((o) => !o.crops.some((c) => c.cropId === 'boro' || c.cropId === 'potato'))).toBe(true);
    expect(r.options.every((o) => o.crops.length >= 2)).toBe(true);
  });

  it('every option saves water vs the Swarna–fallow–Boro baseline when the goal is water', () => {
    const r = planSeason(TANORE, 'water', '2026-12-21');
    expect(r.baseline.metrics.irrigationMm).toBeGreaterThan(700);
    for (const o of r.options) expect(o.metrics.irrigationVsBaselinePct).toBeLessThan(-50);
    expect(r.options).toHaveLength(3);
    expect(r.evaluated).toBe(96);
  });

  it('flags Boro with groundwater and heat risk, with citations', () => {
    const r = planSeason(TANORE, 'more-crops', '2026-12-21');
    const ids = r.baseline.flags.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['boro-water', 'boro-heat', 'swarna-drought']));
    expect(r.baseline.flags.every((f) => f.evidence.length > 0)).toBe(true);
  });
});

describe('API', () => {
  const offline = (async () => { throw new Error('offline'); }) as typeof fetch;

  it('GET /api/crops', async () => {
    const res = await request(createApp()).get('/api/crops');
    expect(res.body.crops.length).toBe(CROPS.length);
    expect(res.body.boroNetIrrigationMm).toBe(676);
  });

  it('POST /api/advisories with a client forecast', async () => {
    const forecast = days('2026-12-21', (i) => ({ precipMm: i === 1 ? 45 : 0 }));
    const res = await request(createApp({ fetchImpl: offline }))
      .post('/api/advisories')
      .send({ field: TANORE, crops: [{ cropId: 'wheat', sownOn: '2026-11-20' }], forecast, today: '2026-12-21' });
    expect(res.status).toBe(200);
    expect(res.body.advisories[0].id).toBe('hold-urea');
    expect(res.body.counts.high).toBeGreaterThan(0);
  });

  it('POST /api/advisories validates crops', async () => {
    const app = createApp({ fetchImpl: offline });
    expect((await request(app).post('/api/advisories').send({ field: TANORE, crops: [{ cropId: 'banana', sownOn: '2026-11-20' }] })).status).toBe(400);
    expect((await request(app).post('/api/advisories').send({ field: TANORE, crops: [{ cropId: 'wheat', sownOn: '20-11-2026' }] })).status).toBe(400);
  });

  it('POST /api/season-plan', async () => {
    const res = await request(createApp()).post('/api/season-plan').send({ field: TANORE, goal: 'soil', today: '2026-12-21' });
    expect(res.status).toBe(200);
    expect(res.body.options).toHaveLength(3);
    expect(res.body.goal).toBe('soil');
  });
});
