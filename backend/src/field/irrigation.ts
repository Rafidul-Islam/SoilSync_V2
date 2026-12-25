import type { KnowledgeChunk, Localized, WeatherWindow } from '../types.js';
import { getChunks } from '../knowledge/pack.js';
import { getCrop, stageOn } from '../crops/library.js';
import { L, addDays, bnNum, daysBetween } from './common.js';

export const IRRIGATION_VERSION = 'irrigation-1.0.0';

/**
 * Rain in the next 3 days that counts as "the rain will water the field".
 * SoilSync working value, not from a source; shown in the caveats.
 */
export const SKIP_RAIN_MM = 10;
const DRY_DAY_MM = 2;

interface Stage {
  id: string;
  label: Localized;
  from: number;
  to: number;
  /** True when the day range is a team working value, not the source's. */
  estimate: boolean;
}

type Mode = 'schedule' | 'awd' | 'rainfed' | 'none';

const SCHEDULES: Record<string, { mode: Mode; stages: Stage[]; chunkIds: string[] }> = {
  wheat: {
    mode: 'schedule',
    stages: [
      { id: 'cri', label: L('Crown root (1st irrigation)', 'মুকুট শিকড় (১ম সেচ)'), from: 17, to: 21, estimate: false },
      { id: 'booting', label: L('Booting (2nd irrigation)', 'থোড় (২য় সেচ)'), from: 50, to: 55, estimate: true },
      { id: 'grain', label: L('Grain filling (3rd irrigation)', 'দানা পুষ্টি (৩য় সেচ)'), from: 75, to: 80, estimate: true },
    ],
    chunkIds: ['irr-wheat-cri', 'irr-wheat-three-stages'],
  },
  maize: {
    mode: 'schedule',
    stages: [
      { id: 'd25', label: L('1st irrigation', '১ম সেচ'), from: 23, to: 27, estimate: false },
      { id: 'd50', label: L('2nd irrigation', '২য় সেচ'), from: 48, to: 52, estimate: false },
      { id: 'd75', label: L('3rd irrigation', '৩য় সেচ'), from: 73, to: 77, estimate: false },
    ],
    chunkIds: ['maize-three-irrigations'],
  },
  mustard: {
    mode: 'schedule',
    stages: [
      { id: 'preflower', label: L('Before flowering', 'ফুল আসার আগে'), from: 20, to: 25, estimate: true },
      { id: 'pod', label: L('Pod formation', 'শুঁটি ধরা'), from: 45, to: 50, estimate: true },
    ],
    chunkIds: ['irr-mustard-stages'],
  },
  boro: { mode: 'awd', stages: [], chunkIds: ['awd-brri-15cm', 'awd-flowering-exception', 'boro-farmer-practice-water'] },
  'aman-brri71': { mode: 'rainfed', stages: [], chunkIds: ['brri71-short-drought'] },
  'aman-swarna': { mode: 'rainfed', stages: [], chunkIds: ['aman-replace-swarna'] },
  lentil: { mode: 'rainfed', stages: [], chunkIds: ['irrigation-need-by-crop'] },
  chickpea: { mode: 'rainfed', stages: [], chunkIds: ['chickpea-barind-residual'] },
  mungbean: { mode: 'rainfed', stages: [], chunkIds: ['irrigation-need-by-crop'] },
};

export interface IrrigationEvent {
  id: string;
  label: Localized;
  from: string;
  to: string;
  estimate: boolean;
  status: 'done' | 'due' | 'upcoming';
}

export type IrrigationDecision = 'irrigate' | 'skip' | 'wait' | 'keep-water' | 'awd' | 'rainfed' | 'none';

export interface IrrigationResult {
  version: string;
  cropId: string;
  crop: Localized | null;
  mode: Mode;
  daysAfterSowing: number;
  stage: Localized | null;
  events: IrrigationEvent[];
  decision: IrrigationDecision;
  headline: Localized;
  reason: Localized;
  /** When to look again (first dry day after rain, or the next stage). */
  nextDate: string | null;
  rain3dMm: number;
  evidence: KnowledgeChunk[];
  caveats: Localized[];
}

function firstDryDayAfterRain(w: WeatherWindow): string | null {
  let sawRain = false;
  for (const d of w.days.slice(1)) {
    if (d.precipMm >= DRY_DAY_MM) sawRain = true;
    else if (sawRain) return d.date;
  }
  return null;
}

export function planIrrigation(opts: { cropId: string; sownOn: string; today: string; window: WeatherWindow }): IrrigationResult {
  const { cropId, sownOn, today, window: w } = opts;
  const crop = getCrop(cropId);
  const das = daysBetween(sownOn, today);
  const sched = SCHEDULES[cropId] ?? { mode: 'none' as Mode, stages: [], chunkIds: [] };
  const stage = crop ? stageOn(crop, das)?.label ?? null : null;
  const rain = Math.round(w.rain3dMm);
  const rainWillWater = w.rain3dMm >= SKIP_RAIN_MM;
  const afterRain = firstDryDayAfterRain(w);
  const caveats: Localized[] = [
    L(`"Skip" means at least ${SKIP_RAIN_MM} mm of rain is forecast in 3 days. This cut-off is a SoilSync working value. Check the soil before you irrigate.`, `"বাদ দিন" মানে ৩ দিনে অন্তত ${bnNum(SKIP_RAIN_MM)} মিমি বৃষ্টির পূর্বাভাস। এই সীমা SoilSync-এর কাজের মান। সেচের আগে মাটি দেখে নিন।`),
  ];

  const events: IrrigationEvent[] = sched.stages.map((s) => ({
    id: s.id,
    label: s.label,
    from: addDays(sownOn, s.from),
    to: addDays(sownOn, s.to),
    estimate: s.estimate,
    status: das > s.to + 5 ? 'done' : das >= s.from - 2 ? 'due' : 'upcoming',
  }));
  if (sched.stages.some((s) => s.estimate)) {
    caveats.push(L('Day ranges marked "estimate" are SoilSync working values for the stage the source names.', '"আনুমানিক" দিনগুলো উৎসে বলা পর্যায়ের জন্য SoilSync-এর কাজের মান।'));
  }

  let decision: IrrigationDecision;
  let headline: Localized;
  let reason: Localized;
  let nextDate: string | null = null;

  if (sched.mode === 'schedule') {
    const due = events.find((e) => e.status === 'due');
    const next = events.find((e) => e.status === 'upcoming');
    if (due && rainWillWater) {
      decision = 'skip';
      nextDate = afterRain;
      headline = L('Skip irrigation for now', 'এখন সেচ দেবেন না');
      reason = L(`${due.label.en} is due, but about ${rain} mm of rain is forecast in 3 days. Check the soil once it drains.`, `${due.label.bn} দেওয়ার সময়, কিন্তু ৩ দিনে প্রায় ${bnNum(rain)} মিমি বৃষ্টির পূর্বাভাস। পানি নেমে গেলে মাটি দেখুন।`);
    } else if (due) {
      decision = 'irrigate';
      nextDate = today;
      headline = L(`Irrigate now: ${due.label.en}`, `এখন সেচ দিন: ${due.label.bn}`);
      reason = L(`Day ${das} after sowing falls in this stage and little rain is forecast (${rain} mm in 3 days).`, `বোনার ${bnNum(das)} দিন চলছে, এই পর্যায়ে সেচ লাগে, আর বৃষ্টি কম (৩ দিনে ${bnNum(rain)} মিমি)।`);
    } else if (next) {
      decision = 'wait';
      nextDate = next.from;
      headline = L('No irrigation needed today', 'আজ সেচ লাগবে না');
      reason = L(`Next: ${next.label.en}, from day ${daysBetween(sownOn, next.from)} after sowing.`, `পরের সেচ: ${next.label.bn}, বোনার ${bnNum(daysBetween(sownOn, next.from))} দিন থেকে।`);
    } else {
      decision = 'wait';
      headline = L('All scheduled irrigations are past', 'সূচির সব সেচ শেষ');
      reason = L('The crop is near harvest. Irrigate only if the soil cracks badly.', 'ফসল কাটার কাছাকাছি। মাটি খুব ফেটে গেলে তবেই সেচ দিন।');
    }
  } else if (sched.mode === 'awd') {
    const flowering = crop ? stageOn(crop, das)?.id === 'flower' : false;
    if (rainWillWater) {
      decision = 'skip';
      nextDate = afterRain;
      headline = L('Skip pumping: rain is coming', 'পাম্প চালাবেন না: বৃষ্টি আসছে');
      reason = L(`About ${rain} mm of rain is forecast in 3 days.`, `৩ দিনে প্রায় ${bnNum(rain)} মিমি বৃষ্টির পূর্বাভাস।`);
    } else if (flowering) {
      decision = 'keep-water';
      headline = L('Keep water standing: the crop is flowering', 'পানি ধরে রাখুন: ফুল ফোটার সময়');
      reason = L('Even under AWD, keep a few cm of water during flowering.', 'AWD-তেও ফুল ফোটার সময় কয়েক সেমি পানি রাখুন।');
    } else {
      decision = 'awd';
      headline = L('Use AWD: irrigate when the water is 15 cm down', 'AWD: পাইপে পানি ১৫ সেমি নামলে সেচ দিন');
      reason = L('Look into the perforated pipe. Re-irrigate only when the water has dropped 15 cm below the soil.', 'ছিদ্রযুক্ত পাইপে দেখুন। পানি মাটির ১৫ সেমি নিচে নামলে তবেই আবার সেচ দিন।');
    }
  } else if (sched.mode === 'rainfed') {
    decision = 'rainfed';
    headline = L('Normally grown without irrigation', 'সাধারণত সেচ ছাড়াই হয়');
    reason = w.longestDrySpell >= 10
      ? L(`A ${w.longestDrySpell}-day dry spell is forecast. One supplemental irrigation may help if the soil dries out.`, `${bnNum(w.longestDrySpell)} দিনের খরার পূর্বাভাস। মাটি শুকিয়ে গেলে একটি সম্পূরক সেচ কাজে দিতে পারে।`)
      : L('Rain and soil moisture should carry it. Watch for long dry spells.', 'বৃষ্টি ও মাটির রসেই চলবে। লম্বা খরা হলে খেয়াল রাখুন।');
  } else {
    decision = 'none';
    headline = L('No irrigation schedule for this crop yet', 'এই ফসলের সেচ সূচি এখনও যোগ হয়নি');
    reason = L('Ask your upazila agriculture officer. You can still check a single irrigation in Action Check.', 'উপজেলা কৃষি কর্মকর্তাকে জিজ্ঞেস করুন। একটি সেচের দিন Action Check-এ যাচাই করতে পারেন।');
  }

  return {
    version: IRRIGATION_VERSION,
    cropId,
    crop: crop?.name ?? null,
    mode: sched.mode,
    daysAfterSowing: das,
    stage,
    events,
    decision,
    headline,
    reason,
    nextDate,
    rain3dMm: rain,
    evidence: getChunks(sched.chunkIds),
    caveats,
  };
}
