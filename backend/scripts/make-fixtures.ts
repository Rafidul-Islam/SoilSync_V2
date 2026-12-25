/** Writes real engine output for the frontend page tests (npm run fixtures -w backend). */
import { writeFileSync } from 'node:fs';
import { calcFertilizer } from '../src/field/fertilizer.js';
import { planIrrigation } from '../src/field/irrigation.js';
import { buildImpact } from '../src/field/impact.js';
import { buildAdvisories } from '../src/advisory/engine.js';
import { evaluateWithSaferDay } from '../src/firewall/saferDay.js';
import { planSeason } from '../src/plan/seasonPlan.js';
import { ask } from '../src/assistant/assistant.js';
import { recommend } from '../src/assistant/recommend.js';
import { summariseWindow } from '../src/weather/window.js';

const TODAY = '2026-12-26';
const sownOn = '2026-12-06';
const field = { lat: 24.6, lng: 88.58, waterSource: 'deep-tube' as const };
const days = Array.from({ length: 14 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10),
  precipMm: [0, 42, 15][i] ?? 0, tmaxC: 26, tminC: 13, windKmh: 8,
}));
const window = summariseWindow(days, { lat: field.lat, lng: field.lng, source: 'test', dataStatus: 'live' });
const plot = { cropId: 'wheat', sownOn, area: 1.5, unit: 'acre' as const, today: TODAY };

const out = {
  fertilizer: calcFertilizer(plot),
  fertilizerPotato: calcFertilizer({ ...plot, cropId: 'potato' }),
  irrigation: { ...planIrrigation({ ...plot, window }), window },
  impact: buildImpact({ ...plot, field, window }),
  advisories: buildAdvisories(field, [{ cropId: 'wheat', sownOn }], window, TODAY),
  urea: evaluateWithSaferDay('urea-topdress', field, window),
  plan: planSeason(field, 'water', TODAY),
  ask: await ask({ question: 'Should I apply urea tomorrow?', lang: 'en', field: { ...field, fieldName: 'Tanore' }, crop: { cropId: 'wheat', sownOn }, forecast: days, today: TODAY }, { llm: null }),
  recommendations: { ...(await recommend({ field, crop: { cropId: 'wheat', sownOn }, window, today: TODAY, lang: 'en' }, { llm: null })), window },
};
writeFileSync(new URL('../../frontend/src/test/fixtures/field.json', import.meta.url), JSON.stringify(out));
console.log('fixtures written');
