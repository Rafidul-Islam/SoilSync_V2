/**
 * Writes the offline demo scenario used by the web app.
 * The weather is invented and always labelled as a demo; the verdicts are the
 * real engine's output for that weather. Run: npm run demo:build -w backend
 */
import { writeFileSync } from 'node:fs';
import { evaluateWithSaferDay } from '../src/firewall/saferDay.js';
import { summariseWindow } from '../src/weather/window.js';
import type { ActionId, DailyForecast, FieldContext } from '../src/types.js';

const START = Date.UTC(2026, 11, 26);
const RAIN = [0, 42, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const TMAX = [24, 21, 20, 22, 24, 24, 25, 25, 24, 24, 25, 25, 24, 24];
const SUN = [7, 1, 1.5, 4, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8];

const field: FieldContext = { lat: 24.6, lng: 88.58, fieldName: 'Demo field, Tanore', waterSource: 'deep-tube' };
const days: DailyForecast[] = RAIN.map((precipMm, i) => ({
  date: new Date(START + i * 86400000).toISOString().slice(0, 10),
  precipMm,
  tmaxC: TMAX[i],
  tminC: TMAX[i] - 11,
  windKmh: 9,
  sunshineH: SUN[i],
}));
const window = summariseWindow(days, { lat: field.lat, lng: field.lng, source: 'demo-scenario', dataStatus: 'live' });
const ids: ActionId[] = ['urea-topdress', 'irrigate-rabi', 'spray-pesticide'];
const results = Object.fromEntries(ids.map((id) => [id, evaluateWithSaferDay(id, field, window)]));

writeFileSync(new URL('../../frontend/src/app/demo.json', import.meta.url), `${JSON.stringify({ start: days[0].date, results }, null, 1)}\n`);
console.log('demo.json written');
