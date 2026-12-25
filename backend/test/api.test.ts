import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearWeatherCache } from '../src/weather/window.js';
import { ask } from '../src/assistant/assistant.js';
import { numbersAreGrounded } from '../src/assistant/llm.js';
import { tokenize, Bm25Retriever } from '../src/knowledge/retrieval.js';
import { KNOWLEDGE_PACK } from '../src/knowledge/pack.js';

/** Fake Open-Meteo: heavy rain on day 2. */
function fakeFetch(precip = [0, 45, 5]): typeof fetch {
  return (async () => {
    const time = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10));
    return new Response(JSON.stringify({
      daily: {
        time,
        precipitation_sum: time.map((_, i) => precip[i] ?? 0),
        temperature_2m_max: time.map(() => 27),
        temperature_2m_min: time.map(() => 14),
        wind_speed_10m_max: time.map(() => 9),
      },
    }), { status: 200 });
  }) as typeof fetch;
}

const failingFetch = (async () => { throw new Error('offline'); }) as typeof fetch;
const field = { lat: 24.6, lng: 88.58, waterSource: 'deep-tube', groundwaterTrendMPerYear: -0.4 };

describe('API', () => {
  it('GET /api/health', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.chunks).toBeGreaterThan(10);
  });

  it('GET /api/actions hides intent keywords', async () => {
    const res = await request(createApp()).get('/api/actions');
    expect(res.body.actions).toHaveLength(8);
    expect(res.body.actions[0].intents).toBeUndefined();
  });

  it('GET /api/knowledge/search returns ranked chunks', async () => {
    const res = await request(createApp()).get('/api/knowledge/search').query({ q: 'AWD বোরো সেচ' });
    expect(res.body.results[0].chunk.id).toBe('awd-brri-15cm');
  });

  it('POST /api/firewall/evaluate with live forecast → warning', async () => {
    clearWeatherCache();
    const res = await request(createApp({ fetchImpl: fakeFetch() }))
      .post('/api/firewall/evaluate')
      .send({ actionId: 'urea-topdress', field });
    expect(res.status).toBe(200);
    expect(res.body.verdict).toBe('warning');
    expect(res.body.window.dataStatus).toBe('live');
    expect(res.body.citations.length).toBeGreaterThan(0);
  });

  it('POST /api/firewall/evaluate falls back to a labelled sample when offline', async () => {
    clearWeatherCache();
    const res = await request(createApp({ fetchImpl: failingFetch }))
      .post('/api/firewall/evaluate')
      .send({ actionId: 'spray-pesticide', field });
    expect(res.body.window.dataStatus).toBe('sample');
    expect(res.body.verdict).toBe('insufficient_evidence');
  });

  it('accepts a client-supplied forecast', async () => {
    const forecast = Array.from({ length: 14 }, (_, i) => ({ date: `2026-12-${String(20 + i).padStart(2, '0')}`, precipMm: 0, tmaxC: 26, tminC: 12, windKmh: 6 }));
    const res = await request(createApp({ fetchImpl: failingFetch }))
      .post('/api/firewall/evaluate')
      .send({ actionId: 'spray-pesticide', field, forecast });
    expect(res.body.verdict).toBe('pass');
    expect(res.body.window.source).toBe('client:open-meteo');
  });

  it('rejects bad input with 400', async () => {
    const app = createApp();
    expect((await request(app).post('/api/firewall/evaluate').send({ actionId: 'nope', field })).status).toBe(400);
    expect((await request(app).post('/api/firewall/evaluate').send({ actionId: 'sow-wheat', field: { lat: 999, lng: 0 } })).status).toBe(400);
    expect((await request(app).post('/api/assistant/ask').send({ question: '' })).status).toBe(400);
    expect((await request(app).post('/api/assistant/ask').set('content-type', 'application/json').send('{bad')).status).toBe(400);
  });

  it('POST /api/assistant/ask answers in Bangla with citations', async () => {
    clearWeatherCache();
    const res = await request(createApp({ fetchImpl: fakeFetch() }))
      .post('/api/assistant/ask')
      .send({ question: 'কাল ইউরিয়া দেব?', lang: 'bn', field });
    expect(res.status).toBe(200);
    expect(res.body.detectedAction).toBe('urea-topdress');
    expect(res.body.firewall.verdict).toBe('warning');
    expect(res.body.answer).toMatch(/ইউরিয়া/);
    expect(res.body.citations.length).toBeGreaterThan(0);
    expect(res.body.mode).toBe('grounded-template');
  });

  it('unknown API route → JSON 404', async () => {
    const res = await request(createApp()).get('/api/nothing');
    expect(res.status).toBe(404);
  });
});

describe('assistant', () => {
  it('says it has no evidence instead of guessing', async () => {
    const r = await ask({ question: 'how do I grow mango trees', lang: 'en' }, { llm: null });
    expect(r.mode).toBe('no-evidence');
    expect(r.citations).toHaveLength(0);
  });

  it('answers a knowledge question without a field', async () => {
    const r = await ask({ question: 'গরমে ধান চিটা হয় কেন', lang: 'bn' }, { llm: null });
    expect(r.firewall).toBeNull();
    expect(r.citations[0].id).toBe('rice-heat-flowering-35c');
  });

  it('rejects LLM output that invents numbers', () => {
    expect(numbersAreGrounded('ফলন ৩% বাড়ে', 'yield up 3%')).toBe(true);
    expect(numbersAreGrounded('ফলন ৪০% বাড়ে', 'yield up 3%')).toBe(false);
  });
});

describe('retrieval', () => {
  it('tokenizes Bangla digits and strips light inflection', () => {
    expect(tokenize('৩০ নভেম্বরের')).toEqual(['30', 'নভেম্বর']);
  });

  it('matches across languages through synonyms', () => {
    const r = new Bm25Retriever(KNOWLEDGE_PACK).search('gom bonar shomoy', { topK: 2 });
    expect(r[0].chunk.topics).toContain('wheat');
  });
});
