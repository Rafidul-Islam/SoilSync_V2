import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DailyForecast, FieldContext, Lang, WaterSource } from './types.js';
import { ACTIONS, isActionId } from './firewall/actions.js';
import { ENGINE_VERSION } from './firewall/engine.js';
import { evaluateWithSaferDay } from './firewall/saferDay.js';
import { getWeatherWindow } from './weather/window.js';
import { defaultRetriever } from './knowledge/retrieval.js';
import { KNOWLEDGE_PACK, KNOWLEDGE_PACK_VERSION } from './knowledge/pack.js';
import { BRRI_CHUNKS, BRRI_INDEX_VERSION } from './knowledge/brriIndex.js';
import { ask } from './assistant/assistant.js';
import { llmFromEnv } from './assistant/llm.js';
import { buildAdvisories, type FieldCrop } from './advisory/engine.js';
import { planSeason, type Goal, type Irrigation } from './plan/seasonPlan.js';
import { CROPS, BORO_NET_IRRIGATION_MM, irrigationMm } from './crops/library.js';
import { calcFertilizer } from './field/fertilizer.js';
import { localToday } from './time.js';
import { planIrrigation } from './field/irrigation.js';
import { buildImpact } from './field/impact.js';
import { recommend } from './assistant/recommend.js';
import { defaultRag } from './knowledge/semantic.js';
import type { ChatMessage } from './assistant/llm.js';
import { AREA_UNITS, type AreaUnit } from './field/common.js';

class BadRequest extends Error {}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const GOALS: Goal[] = ['water', 'soil', 'risk', 'more-crops'];
const IRRIGATIONS: Irrigation[] = ['rainfed', 'limited', 'full'];

function parseFieldCrops(raw: unknown): FieldCrop[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new BadRequest('crops must be an array');
  if (raw.length > 6) throw new BadRequest('at most 6 crops per field');
  return raw.map((c, i) => {
    const r = (c ?? {}) as Record<string, unknown>;
    if (typeof r.cropId !== 'string' || !CROPS.some((x) => x.id === r.cropId)) throw new BadRequest(`crops[${i}].cropId is not a known crop`);
    if (typeof r.sownOn !== 'string' || !ISO_DATE.test(r.sownOn)) throw new BadRequest(`crops[${i}].sownOn must be YYYY-MM-DD`);
    return { cropId: r.cropId, sownOn: r.sownOn };
  });
}


const WATER_SOURCES: WaterSource[] = ['rainfed', 'pond', 'shallow-tube', 'deep-tube', 'canal'];

function num(v: unknown, name: string, min: number, max: number): number {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) {
    throw new BadRequest(`${name} must be a number between ${min} and ${max}`);
  }
  return n;
}

function lang(v: unknown): Lang {
  return v === 'en' ? 'en' : 'bn';
}

export function parseField(raw: unknown): FieldContext {
  if (!raw || typeof raw !== 'object') throw new BadRequest('field is required');
  const r = raw as Record<string, unknown>;
  const field: FieldContext = {
    lat: num(r.lat, 'field.lat', -90, 90),
    lng: num(r.lng, 'field.lng', -180, 180),
  };
  if (typeof r.fieldName === 'string') field.fieldName = r.fieldName.slice(0, 80);
  if (typeof r.waterSource === 'string' && WATER_SOURCES.includes(r.waterSource as WaterSource)) {
    field.waterSource = r.waterSource as WaterSource;
  }
  if (r.groundwaterTrendMPerYear !== undefined && r.groundwaterTrendMPerYear !== null) {
    field.groundwaterTrendMPerYear = num(r.groundwaterTrendMPerYear, 'field.groundwaterTrendMPerYear', -10, 10);
  }
  if (typeof r.plannedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.plannedDate)) {
    field.plannedDate = r.plannedDate;
  }
  return field;
}

function parseClientDays(raw: unknown): DailyForecast[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const days = raw.slice(0, 14).map((d) => {
    const r = d as Record<string, unknown>;
    return {
      date: String(r.date ?? '').slice(0, 10),
      precipMm: Number(r.precipMm),
      tmaxC: Number(r.tmaxC),
      tminC: Number(r.tminC),
      windKmh: Number(r.windKmh ?? 0),
      ...(r.sunshineH !== undefined && r.sunshineH !== null ? { sunshineH: Number(r.sunshineH) } : {}),
    };
  });
  const valid = days.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date) && [d.precipMm, d.tmaxC, d.tminC, d.windKmh].every(Number.isFinite));
  return valid && days.length >= 7 ? days : undefined;
}

/** Tiny in-memory limiter so a public deployment can't be hammered. */
function rateLimit(maxPerMinute: number) {
  const hits = new Map<string, { n: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'anon';
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    }
    const h = hits.get(key);
    if (!h || h.reset < now) {
      hits.set(key, { n: 1, reset: now + 60_000 });
      return next();
    }
    if (++h.n > maxPerMinute) return res.status(429).json({ error: 'Too many requests, try again in a minute.' });
    next();
  };
}

/** One crop on the field, for the field tools (irrigation, fertilizer, impact). */
function parseCropPlot(body: Record<string, unknown> | undefined) {
  const b = body ?? {};
  if (typeof b.cropId !== 'string' || !CROPS.some((c) => c.id === b.cropId)) throw new BadRequest('cropId is not a known crop');
  if (typeof b.sownOn !== 'string' || !ISO_DATE.test(b.sownOn)) throw new BadRequest('sownOn must be YYYY-MM-DD');
  const unit: AreaUnit = AREA_UNITS.includes(b.unit as AreaUnit) ? (b.unit as AreaUnit) : 'acre';
  const area = b.area === undefined ? 1 : num(b.area, 'area', 0.01, 10000);
  const today = typeof b.today === 'string' && ISO_DATE.test(b.today) ? b.today : localToday();
  return { cropId: b.cropId, sownOn: b.sownOn, unit, area, today };
}

export interface AppOptions {
  staticDir?: string;
  fetchImpl?: typeof fetch;
}

export function createApp(opts: AppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const api = express.Router();

  api.get('/health', (_req, res) => {
    res.json({
      ok: true,
      engine: ENGINE_VERSION,
      knowledgePack: KNOWLEDGE_PACK_VERSION,
      chunks: KNOWLEDGE_PACK.length,
      // The assistant answers only from this index.
      assistantIndex: { version: BRRI_INDEX_VERSION, chunks: BRRI_CHUNKS.length },
      llm: llmFromEnv() ? `${llmFromEnv()!.provider}:${llmFromEnv()!.model}` : 'off',
      retrieval: defaultRag.semanticEnabled ? 'hybrid' : 'lexical',
    });
  });

  api.get('/actions', (_req, res) => {
    res.json({ actions: ACTIONS.map(({ intents: _i, ...a }) => a) });
  });

  api.get('/crops', (_req, res) => {
    res.json({
      boroNetIrrigationMm: BORO_NET_IRRIGATION_MM,
      crops: CROPS.map((c) => ({ ...c, irrigationMm: irrigationMm(c) })),
    });
  });

  api.post('/advisories', async (req, res, next) => {
    try {
      const field = parseField(req.body?.field);
      const crops = parseFieldCrops(req.body?.crops);
      const today = typeof req.body?.today === 'string' && ISO_DATE.test(req.body.today) ? req.body.today : localToday();
      const window = await getWeatherWindow(field.lat, field.lng, {
        clientDays: parseClientDays(req.body?.forecast),
        fetchImpl: opts.fetchImpl,
      });
      res.json(buildAdvisories(field, crops, window, today));
    } catch (e) {
      next(e);
    }
  });

  api.post('/season-plan', (req, res, next) => {
    try {
      const field = parseField(req.body?.field);
      const goal: Goal = GOALS.includes(req.body?.goal) ? req.body.goal : 'water';
      const irrigation: Irrigation | undefined = IRRIGATIONS.includes(req.body?.irrigation) ? req.body.irrigation : undefined;
      const today = typeof req.body?.today === 'string' && ISO_DATE.test(req.body.today) ? req.body.today : localToday();
      res.json(planSeason(field, goal, today, irrigation));
    } catch (e) {
      next(e);
    }
  });

  api.get('/knowledge', (_req, res) => {
    res.json({ version: KNOWLEDGE_PACK_VERSION, chunks: KNOWLEDGE_PACK });
  });

  api.get('/knowledge/search', (req, res) => {
    const q = String(req.query.q ?? '').slice(0, 300);
    const topK = Math.min(10, Math.max(1, Number(req.query.k ?? 4) || 4));
    res.json({ query: q, results: defaultRetriever.search(q, { topK }) });
  });

  api.post('/weather/window', async (req, res, next) => {
    try {
      const field = parseField(req.body?.field);
      res.json(await getWeatherWindow(field.lat, field.lng, { fetchImpl: opts.fetchImpl }));
    } catch (e) {
      next(e);
    }
  });

  api.post('/firewall/evaluate', async (req, res, next) => {
    try {
      const { actionId } = req.body ?? {};
      if (!isActionId(actionId)) throw new BadRequest('actionId is not a known action');
      const field = parseField(req.body.field);
      const window = await getWeatherWindow(field.lat, field.lng, {
        clientDays: parseClientDays(req.body.forecast),
        fetchImpl: opts.fetchImpl,
      });
      res.json(evaluateWithSaferDay(actionId, field, window));
    } catch (e) {
      next(e);
    }
  });

  api.post('/fertilizer', (req, res, next) => {
    try {
      res.json(calcFertilizer(parseCropPlot(req.body)));
    } catch (e) {
      next(e);
    }
  });

  api.post('/irrigation', async (req, res, next) => {
    try {
      const plot = parseCropPlot(req.body);
      const field = parseField(req.body?.field);
      const window = await getWeatherWindow(field.lat, field.lng, { clientDays: parseClientDays(req.body?.forecast), fetchImpl: opts.fetchImpl });
      res.json({ ...planIrrigation({ ...plot, window }), window });
    } catch (e) {
      next(e);
    }
  });

  api.post('/impact', async (req, res, next) => {
    try {
      const plot = parseCropPlot(req.body);
      const field = parseField(req.body?.field);
      const window = await getWeatherWindow(field.lat, field.lng, { clientDays: parseClientDays(req.body?.forecast), fetchImpl: opts.fetchImpl });
      res.json(buildImpact({ ...plot, field, window }));
    } catch (e) {
      next(e);
    }
  });

  api.post('/recommendations', rateLimit(30), async (req, res, next) => {
    try {
      const plot = parseCropPlot(req.body);
      const field = parseField(req.body?.field);
      const window = await getWeatherWindow(field.lat, field.lng, { clientDays: parseClientDays(req.body?.forecast), fetchImpl: opts.fetchImpl });
      res.json({ ...(await recommend({ field, crop: { cropId: plot.cropId, sownOn: plot.sownOn }, window, today: plot.today, lang: lang(req.body?.lang) })), window });
    } catch (e) {
      next(e);
    }
  });

  api.post('/assistant/ask', rateLimit(30), async (req, res, next) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 500) : '';
      if (question.length < 2) throw new BadRequest('question is required');
      const field = req.body.field ? parseField(req.body.field) : undefined;
      const b = req.body as Record<string, unknown>;
      const crop = typeof b.cropId === 'string' && CROPS.some((c) => c.id === b.cropId) && typeof b.sownOn === 'string' && ISO_DATE.test(b.sownOn)
        ? { cropId: b.cropId, sownOn: b.sownOn } : undefined;
      const history: ChatMessage[] = Array.isArray(b.history)
        ? (b.history as unknown[]).filter((m): m is ChatMessage => !!m && typeof m === 'object' && ((m as ChatMessage).role === 'user' || (m as ChatMessage).role === 'assistant') && typeof (m as ChatMessage).content === 'string').slice(-6)
        : [];
      const today = typeof b.today === 'string' && ISO_DATE.test(b.today) ? b.today : undefined;
      res.json(await ask({ question, lang: lang(b.lang), field, crop, history, today, forecast: parseClientDays(b.forecast) }, { fetchImpl: opts.fetchImpl }));
    } catch (e) {
      next(e);
    }
  });

  api.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  app.use('/api', api);

  // Serve the built frontend (single-service deployment).
  const staticDir = opts.staticDir;
  if (staticDir && existsSync(join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir, { maxAge: '1h', index: false }));
    app.get('*', (_req, res) => res.sendFile(join(staticDir, 'index.html')));
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof BadRequest) return res.status(400).json({ error: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ error: 'Invalid JSON body' });
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  });

  return app;
}
