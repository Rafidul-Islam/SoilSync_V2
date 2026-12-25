import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { calcFertilizer } from '../src/field/fertilizer.js';
import { planIrrigation } from '../src/field/irrigation.js';
import { buildImpact } from '../src/field/impact.js';
import { toHectares, addDays } from '../src/field/common.js';
import { summariseWindow } from '../src/weather/window.js';
import { getChunk } from '../src/knowledge/pack.js';
import type { DailyForecast } from '../src/types.js';

const TODAY = '2026-12-26';
const field = { lat: 24.6, lng: 88.58, waterSource: 'deep-tube' as const };

function win(rain: number[]) {
  const days: DailyForecast[] = Array.from({ length: 14 }, (_, i) => ({
    date: addDays(TODAY, i),
    precipMm: rain[i] ?? 0,
    tmaxC: 26,
    tminC: 13,
    windKmh: 8,
  }));
  return summariseWindow(days, { lat: field.lat, lng: field.lng, source: 'test', dataStatus: 'live' });
}
const DRY = win([]);
const WET = win([0, 42, 15]);

describe('land units', () => {
  it('converts to hectares', () => {
    expect(toHectares(1, 'acre')).toBeCloseTo(0.4047, 3);
    expect(toHectares(1, 'bigha')).toBeCloseTo(0.1335, 3);
    expect(toHectares(100, 'decimal')).toBeCloseTo(0.4047, 3);
  });
});

describe('fertilizer calculator', () => {
  it('scales the sourced wheat dose to the plot', () => {
    const r = calcFertilizer({ cropId: 'wheat', area: 1, unit: 'ha', today: TODAY });
    expect(r.available).toBe(true);
    expect(r.lines.find((l) => l.id === 'urea')?.kg).toBe(220);
    expect(r.lines.find((l) => l.id === 'tsp')?.kg).toBe(180);
    const acre = calcFertilizer({ cropId: 'wheat', area: 1, unit: 'acre', today: TODAY });
    expect(acre.lines.find((l) => l.id === 'urea')?.kg).toBe(89);
  });

  it('every dose links a real knowledge chunk', () => {
    for (const id of ['wheat', 'boro', 'aman-brri71', 'mustard', 'lentil']) {
      const r = calcFertilizer({ cropId: id, area: 1, unit: 'ha', today: TODAY });
      expect(r.evidence.length).toBeGreaterThan(0);
      for (const e of r.evidence) expect(getChunk(e.id)).toBeDefined();
    }
  });

  it('marks the wheat top-dress after the first irrigation as due on day 20', () => {
    const r = calcFertilizer({ cropId: 'wheat', area: 1.5, unit: 'acre', sownOn: addDays(TODAY, -20), today: TODAY });
    expect(r.splits[1].status).toBe('due');
    expect(r.nextTopdress?.ureaKg).toBeGreaterThan(40);
  });

  it('refuses to guess for a crop without a sourced dose', () => {
    const r = calcFertilizer({ cropId: 'potato', area: 1, unit: 'ha', today: TODAY });
    expect(r.available).toBe(false);
    expect(r.lines).toHaveLength(0);
  });

  it('does not invent a Boro urea split', () => {
    const r = calcFertilizer({ cropId: 'boro', area: 1, unit: 'ha', today: TODAY });
    expect(r.splits.some((s) => s.status === 'ask' && s.ureaKg === null)).toBe(true);
  });
});

describe('irrigation scheduler', () => {
  it('says irrigate when wheat is at crown root and the week is dry', () => {
    const r = planIrrigation({ cropId: 'wheat', sownOn: addDays(TODAY, -19), today: TODAY, window: DRY });
    expect(r.decision).toBe('irrigate');
    expect(r.events[0].status).toBe('due');
  });

  it('says skip when heavy rain is coming, with a day to check again', () => {
    const r = planIrrigation({ cropId: 'wheat', sownOn: addDays(TODAY, -19), today: TODAY, window: WET });
    expect(r.decision).toBe('skip');
    expect(r.nextDate).toBe(addDays(TODAY, 3));
  });

  it('waits between stages and names the next one', () => {
    const r = planIrrigation({ cropId: 'wheat', sownOn: addDays(TODAY, -35), today: TODAY, window: DRY });
    expect(r.decision).toBe('wait');
    expect(r.nextDate).toBe(addDays(TODAY, 15));
  });

  it('uses AWD for Boro and no schedule for unknown crops', () => {
    expect(planIrrigation({ cropId: 'boro', sownOn: addDays(TODAY, -40), today: TODAY, window: DRY }).decision).toBe('awd');
    expect(planIrrigation({ cropId: 'potato', sownOn: addDays(TODAY, -40), today: TODAY, window: DRY }).decision).toBe('none');
  });
});

describe('impact', () => {
  it('counts urea kept out of the rain only when urea is due and rain is coming', () => {
    const wet = buildImpact({ field, cropId: 'wheat', sownOn: addDays(TODAY, -20), area: 1.5, unit: 'acre', today: TODAY, window: WET });
    const dry = buildImpact({ field, cropId: 'wheat', sownOn: addDays(TODAY, -20), area: 1.5, unit: 'acre', today: TODAY, window: DRY });
    expect(wet.items.find((i) => i.id === 'urea-week')!.value).toBeGreaterThan(0);
    expect(dry.items.find((i) => i.id === 'urea-week')!.value).toBe(0);
    expect(wet.items.find((i) => i.id === 'water-year')!.value).toBeGreaterThanOrEqual(0);
  });
});

describe('field API', () => {
  const failingFetch = (async () => { throw new Error('offline'); }) as typeof fetch;
  it('POST /api/fertilizer validates the crop', async () => {
    const app = createApp();
    expect((await request(app).post('/api/fertilizer').send({ cropId: 'nope', sownOn: TODAY })).status).toBe(400);
    const ok = await request(app).post('/api/fertilizer').send({ cropId: 'wheat', sownOn: TODAY, area: 2, unit: 'bigha' });
    expect(ok.status).toBe(200);
    expect(ok.body.lines[0].kg).toBeGreaterThan(0);
  });

  it('POST /api/irrigation and /api/impact work offline on sample weather', async () => {
    const app = createApp({ fetchImpl: failingFetch });
    const body = { cropId: 'wheat', sownOn: addDays(TODAY, -20), today: TODAY, field };
    const irr = await request(app).post('/api/irrigation').send(body);
    expect(irr.status).toBe(200);
    expect(irr.body.window.dataStatus).toBe('sample');
    const imp = await request(app).post('/api/impact').send({ ...body, area: 1.5, unit: 'acre' });
    expect(imp.status).toBe(200);
    expect(imp.body.items).toHaveLength(4);
  });
});
