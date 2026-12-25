import type { FieldContext, KnowledgeChunk, Localized, WeatherWindow } from '../types.js';
import { planSeason } from '../plan/seasonPlan.js';
import { buildAdvisories } from '../advisory/engine.js';
import { evaluateWithSaferDay } from '../firewall/saferDay.js';
import { getChunks } from '../knowledge/pack.js';
import { calcFertilizer } from './fertilizer.js';
import { planIrrigation } from './irrigation.js';
import { L, bnNum, toHectares, type AreaUnit } from './common.js';

export const IMPACT_VERSION = 'impact-1.0.0';

export interface ImpactItem {
  id: 'water-year' | 'urea-week' | 'pump-week' | 'risks-week';
  kind: 'water' | 'fertilizer' | 'pump' | 'risk';
  value: number;
  unit: Localized;
  label: Localized;
  detail: Localized;
  evidence: KnowledgeChunk[];
}

export interface ImpactResult {
  version: string;
  areaHa: number;
  items: ImpactItem[];
  /** Plan used for the water figure. */
  plan: { baseline: Localized; suggested: Localized; savedMm: number } | null;
  caveats: Localized[];
}

const n = (x: number) => x.toLocaleString('en-US');

export function buildImpact(opts: {
  field: FieldContext;
  cropId: string;
  sownOn: string;
  area: number;
  unit: AreaUnit;
  today: string;
  window: WeatherWindow;
}): ImpactResult {
  const { field, cropId, sownOn, area, unit, today, window: w } = opts;
  const areaHa = toHectares(area, unit);
  const items: ImpactItem[] = [];

  // 1. Water a year from a less thirsty crop cycle (season planner, goal = water).
  const season = planSeason(field, 'water', today);
  const best = season.options[0];
  let plan: ImpactResult['plan'] = null;
  if (best) {
    const savedMm = Math.max(0, season.baseline.metrics.irrigationMm - best.metrics.irrigationMm);
    const m3 = Math.round(savedMm * areaHa * 10);
    plan = { baseline: season.baseline.label, suggested: best.label, savedMm };
    items.push({
      id: 'water-year',
      kind: 'water',
      value: m3,
      unit: L('m³ a year', 'ঘনমিটার/বছর'),
      label: L('Irrigation water saved', 'সেচের পানি বাঁচবে'),
      detail: L(
        `Growing "${best.label.en}" instead of "${season.baseline.label.en}" needs about ${savedMm} mm less irrigation on your ${areaHa.toFixed(2)} ha.`,
        `"${season.baseline.label.bn}"-এর বদলে "${best.label.bn}" করলে আপনার ${bnNum(areaHa.toFixed(2))} হেক্টরে প্রায় ${bnNum(savedMm)} মিমি কম সেচ লাগবে।`,
      ),
      evidence: best.evidence.slice(0, 2),
    });
  }

  // 2. Urea kept out of the rain this week.
  const urea = evaluateWithSaferDay('urea-topdress', field, w);
  const fert = calcFertilizer({ cropId, area, unit, sownOn, today });
  const atRisk = urea.verdict === 'warning' && fert.nextTopdress ? fert.nextTopdress.ureaKg : 0;
  items.push({
    id: 'urea-week',
    kind: 'fertilizer',
    value: atRisk,
    unit: L('kg urea', 'কেজি ইউরিয়া'),
    label: L('Urea kept out of the rain', 'বৃষ্টি থেকে বাঁচানো ইউরিয়া'),
    detail: atRisk
      ? L(`Your next top-dress of ${n(atRisk)} kg falls before heavy rain. Waiting keeps it from washing off.`, `আপনার পরের ${bnNum(atRisk)} কেজি উপরি সার ভারী বৃষ্টির আগে পড়ছে। অপেক্ষা করলে ধুয়ে যাবে না।`)
      : L('No urea is at risk from rain this week.', 'এই সপ্তাহে বৃষ্টিতে ইউরিয়া নষ্ট হওয়ার ঝুঁকি নেই।'),
    evidence: getChunks(['urea-losses-timing', 'urea-climate-cost']),
  });

  // 3. Pump runs avoided this week.
  const irr = planIrrigation({ cropId, sownOn, today, window: w });
  items.push({
    id: 'pump-week',
    kind: 'pump',
    value: irr.decision === 'skip' ? 1 : 0,
    unit: L('pump run', 'বার পাম্প'),
    label: L('Irrigation skipped because rain is coming', 'বৃষ্টি আসছে বলে সেচ বাদ'),
    detail: irr.decision === 'skip' ? irr.reason : L('No irrigation needs skipping this week.', 'এই সপ্তাহে কোনো সেচ বাদ দিতে হচ্ছে না।'),
    evidence: irr.evidence.slice(0, 1),
  });

  // 4. Climate risks flagged early.
  const adv = buildAdvisories(field, [{ cropId, sownOn }], w, today);
  const risks = adv.counts.high + adv.counts.medium;
  items.push({
    id: 'risks-week',
    kind: 'risk',
    value: risks,
    unit: L('warnings', 'সতর্কতা'),
    label: L('Climate risks flagged early', 'আগেভাগে ধরা জলবায়ু ঝুঁকি'),
    detail: L('High and medium warnings for your crop in the next 14 days.', 'আগামী ১৪ দিনে আপনার ফসলের উচ্চ ও মাঝারি সতর্কতা।'),
    evidence: [],
  });

  return {
    version: IMPACT_VERSION,
    areaHa: Math.round(areaHa * 10000) / 10000,
    items,
    plan,
    caveats: [
      L('Estimates from the forecast and published guides, not measured on your field.', 'পূর্বাভাস ও প্রকাশিত নির্দেশিকা থেকে অনুমান, আপনার জমিতে মাপা নয়।'),
      L('Water figure: 1 mm over 1 hectare is 10 m³.', 'পানির হিসাব: ১ হেক্টরে ১ মিমি = ১০ ঘনমিটার।'),
    ],
  };
}
