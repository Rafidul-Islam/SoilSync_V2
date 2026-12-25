import type { FieldContext, KnowledgeChunk, Localized } from '../types.js';
import { BORO_NET_IRRIGATION_MM, CROPS, getCrop, irrigationMm, type CropProfile } from '../crops/library.js';
import { getChunks } from '../knowledge/pack.js';

/**
 * Season planner — builds every crop sequence for one crop year
 * (Aman → Rabi → Boro → Kharif-1), keeps the ones that fit the calendar,
 * and ranks them for the farmer's goal.
 *
 * Sourced: sowing windows, durations, irrigation ratios (Boro = 676 mm net,
 * ~2× wheat/maize/potato/tomato, ~3× pulses, 5–6× oilseeds), timing risks.
 * Team design (shown to users as such): the 0–100 scores and goal weights.
 */
export const PLANNER_VERSION = 'planner-1.0.0';

export type Goal = 'water' | 'soil' | 'risk' | 'more-crops';
export type Irrigation = 'rainfed' | 'limited' | 'full';

export interface PlannedCrop {
  cropId: string;
  name: Localized;
  variety: Localized;
  sowOn: string;
  harvestOn: string;
  late: boolean;
  irrigationMm: number;
  legume: boolean;
}

export interface PlanFlag {
  id: string;
  kind: 'risk' | 'water' | 'tip';
  text: Localized;
  evidence: KnowledgeChunk[];
}

export interface PlanOption {
  id: string;
  label: Localized;
  crops: PlannedCrop[];
  metrics: {
    irrigationMm: number;
    irrigationVsBaselinePct: number; // negative = saves water
    legumes: number;
    cropsPerYear: number;
    fallowDays: number;
    riskFlags: number;
  };
  scores: { water: number; soil: number; risk: number; intensity: number; total: number };
  badges: Localized[];
  flags: PlanFlag[];
  evidence: KnowledgeChunk[];
}

export interface SeasonPlanResult {
  version: string;
  cropYear: { start: string; end: string };
  goal: Goal;
  irrigation: Irrigation;
  baseline: PlanOption;
  options: PlanOption[];
  evaluated: number;
  feasible: number;
  method: Localized[];
  caveats: Localized[];
}

const L = (en: string, bn: string): Localized => ({ en, bn });
const bnNum = (n: number | string) => String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
const DAY = 86400000;
const TURNAROUND_DAYS = 7;

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function at(year: number, mmdd: string): Date {
  return new Date(`${year}-${mmdd}T00:00:00Z`);
}
function plus(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY);
}
function maxDate(a: Date, b: Date): Date {
  return a > b ? a : b;
}

function inBarind(f: FieldContext): boolean {
  return f.lat >= 24.3 && f.lat <= 25.4 && f.lng >= 88.0 && f.lng <= 89.0;
}

export function irrigationFromField(f: FieldContext): Irrigation {
  switch (f.waterSource) {
    case 'rainfed': return 'rainfed';
    case 'pond':
    case 'canal': return 'limited';
    case 'shallow-tube':
    case 'deep-tube': return 'full';
    default: return 'limited';
  }
}

/** Place a crop in its season after `earliest`. Returns null if it no longer fits. */
function place(crop: CropProfile, year: number, earliest: Date | null): PlannedCrop | null {
  const start = at(year, crop.window.start);
  const end = at(year, crop.window.end);
  const late = at(year, crop.lateLimit);
  const sow = earliest ? maxDate(start, earliest) : start;
  if (sow > late) return null;
  return {
    cropId: crop.id,
    name: crop.name,
    variety: crop.variety,
    sowOn: iso(sow),
    harvestOn: iso(plus(sow, crop.durationDays)),
    late: sow > end,
    irrigationMm: irrigationMm(crop),
    legume: crop.legume,
  };
}

const AMAN = ['aman-brri71', 'aman-swarna', null];
const RABI = [null, 'wheat', 'maize', 'lentil', 'chickpea', 'mustard', 'potato', 'tomato'];
const BORO = [null, 'boro'];
const KHARIF1 = [null, 'mungbean'];

/** Build one sequence starting with Aman in `year`. */
export function buildSequence(ids: (string | null)[], year: number): PlannedCrop[] | null {
  const [aman, rabi, boro, kharif] = ids;
  const out: PlannedCrop[] = [];
  let free: Date | null = null;
  const step = (id: string | null, y: number) => {
    if (!id) return true;
    const crop = getCrop(id)!;
    const p = place(crop, y, free);
    if (!p) return false;
    out.push(p);
    free = plus(new Date(`${p.harvestOn}T00:00:00Z`), TURNAROUND_DAYS);
    return true;
  };
  if (!step(aman, year)) return null;
  // Rabi crops sown Oct–Dec belong to the same calendar year as Aman.
  if (!step(rabi, year)) return null;
  if (!step(boro, year + 1)) return null;
  if (!step(kharif, year + 1)) return null;
  return out;
}

function fallowDays(crops: PlannedCrop[], yearStart: Date): number {
  // Days in the 365-day crop year with nothing on the field.
  let covered = 0;
  const end = plus(yearStart, 365);
  for (const c of crops) {
    const a = maxDate(new Date(`${c.sowOn}T00:00:00Z`), yearStart);
    const b = new Date(Math.min(new Date(`${c.harvestOn}T00:00:00Z`).getTime(), end.getTime()));
    if (b > a) covered += (b.getTime() - a.getTime()) / DAY;
  }
  return Math.max(0, Math.round(365 - covered));
}

function flagsFor(crops: PlannedCrop[], field: FieldContext, irrigation: Irrigation): { flags: PlanFlag[]; infeasible: boolean } {
  const flags: PlanFlag[] = [];
  let infeasible = false;
  const has = (id: string) => crops.some((c) => c.cropId === id);
  const barind = inBarind(field);

  for (const c of crops) {
    const crop = getCrop(c.cropId)!;
    if (irrigation === 'rainfed' && crop.barindFit === 'irrigated-only') infeasible = true;
    if (irrigation === 'rainfed' && c.irrigationMm > 100) {
      flags.push({
        id: `rainfed-${c.cropId}`,
        kind: 'water',
        text: L(`${crop.name.en} normally gets about ${c.irrigationMm} mm of irrigation; on rainfed land it relies on leftover moisture and yields less.`,
                `${crop.name.bn}-তে সাধারণত প্রায় ${bnNum(c.irrigationMm)} মিমি সেচ লাগে; বৃষ্টিনির্ভর জমিতে অবশিষ্ট রসের উপর নির্ভর করে, ফলন কম হয়।`),
        evidence: getChunks(['irrigation-need-by-crop']),
      });
    }
    if (c.late) {
      const lateText: Record<string, Localized> = {
        wheat: L('Wheat goes in after 30 November — about 1.3% yield lost per day late.', 'গম ৩০ নভেম্বরের পরে বোনা হচ্ছে — প্রতিদিন দেরিতে প্রায় ১.৩% ফলন কমে।'),
        lentil: L('Lentil sown after mid-November yields less; BARI Masur-8 tolerates sowing up to early December.', 'নভেম্বরের মাঝামাঝির পর মসুরে ফলন কমে; বারি মসুর-৮ ডিসেম্বরের শুরু পর্যন্ত বোনা যায়।'),
        chickpea: L('Chickpea after 10 December faces more terminal heat and drought.', '১০ ডিসেম্বরের পর ছোলায় শেষ মৌসুমের গরম ও খরার ঝুঁকি বাড়ে।'),
        tomato: L('Late tomato flowers into the heat; fruit set drops above 32 °C.', 'দেরির টমেটো গরমে ফুল দেয়; ৩২°সে-এর বেশি হলে ফল কম ধরে।'),
        boro: L('Boro transplanted late flowers in hotter weather.', 'দেরিতে রোপণ করা বোরো বেশি গরমে ফুল দেয়।'),
      };
      flags.push({
        id: `late-${c.cropId}`,
        kind: 'risk',
        text: lateText[c.cropId] ?? L(`${crop.name.en} is sown after its best window.`, `${crop.name.bn} সেরা সময়ের পরে বোনা হচ্ছে।`),
        evidence: getChunks(crop.evidenceIds.slice(0, 2)),
      });
    }
  }
  if (has('aman-swarna') && barind) {
    flags.push({
      id: 'swarna-drought',
      kind: 'risk',
      text: L('Long-duration Swarna risks end-of-season drought in Barind and delays the rabi crop.', 'দীর্ঘমেয়াদি স্বর্ণায় বরেন্দ্রে মৌসুম শেষের খরার ঝুঁকি, আর রবি ফসল দেরি হয়।'),
      evidence: getChunks(['aman-replace-swarna', 'aman-drought-brri56-57']),
    });
  }
  if (has('boro')) {
    const pumped = barind || field.waterSource === 'deep-tube' || field.waterSource === 'shallow-tube';
    flags.push({
      id: 'boro-water',
      kind: 'water',
      text: pumped
        ? L('Boro draws ~676 mm of irrigation from a falling water table; 25 Barind upazilas are declared water-crisis prone. Use AWD if you keep it.',
            'বোরোতে প্রায় ৬৭৬ মিমি সেচ লাগে, নামতে থাকা পানির স্তর থেকে; বরেন্দ্রের ২৫টি উপজেলা পানি-সংকটপ্রবণ ঘোষিত। রাখলে AWD করুন।')
        : L('Boro needs ~676 mm of irrigation; use AWD.', 'বোরোতে প্রায় ৬৭৬ মিমি সেচ লাগে; AWD করুন।'),
      evidence: getChunks(['irrigation-need-by-crop', 'barind-groundwater-crisis-2025', 'awd-brri-15cm']),
    });
    flags.push({
      id: 'boro-heat',
      kind: 'risk',
      text: L('Boro flowers in April–May, when days above 35 °C cause empty grains.', 'বোরো এপ্রিল–মে মাসে ফুল দেয়, তখন ৩৫°সে-এর বেশি গরমে ধান চিটা হয়।'),
      evidence: getChunks(['rice-heat-flowering-35c']),
    });
    if (irrigation === 'limited') {
      flags.push({
        id: 'boro-limited',
        kind: 'water',
        text: L('Your water source is limited; Boro may not get enough irrigation.', 'আপনার সেচের উৎস সীমিত; বোরোতে যথেষ্ট সেচ নাও হতে পারে।'),
        evidence: getChunks(['irrigation-need-by-crop']),
      });
    }
  }
  if (has('potato') || has('tomato')) {
    flags.push({
      id: 'blight',
      kind: 'tip',
      text: L('December–January fog brings late-blight risk; SoilSync will alert you when 3+ low-sun days are forecast.', 'ডিসেম্বর–জানুয়ারির কুয়াশায় লেট ব্লাইটের ঝুঁকি; টানা ৩+ দিন রোদ কম থাকার পূর্বাভাস হলে SoilSync সতর্ক করবে।'),
      evidence: getChunks(['potato-late-blight-fog']),
    });
  }
  if (has('chickpea')) {
    flags.push({
      id: 'chickpea-priming',
      kind: 'tip',
      text: L('Soak chickpea seed overnight before sowing — +47% yield in Barind trials.', 'বোনার আগে ছোলার বীজ সারারাত ভিজিয়ে রাখুন — বরেন্দ্রের পরীক্ষায় ফলন ৪৭% বেড়েছে।'),
      evidence: getChunks(['chickpea-barind-residual']),
    });
  }
  return { flags, infeasible };
}

function label(crops: PlannedCrop[], fallowLabel = true): Localized {
  const en = crops.map((c) => c.name.en.replace(/ \(.+\)$/, '')).join(' → ');
  const bn = crops.map((c) => c.name.bn.replace(/ \(.+\)$/, '')).join(' → ');
  return fallowLabel && crops.length === 1 ? L(`${en} → fallow`, `${bn} → পতিত`) : L(en, bn);
}

const GOAL_WEIGHTS: Record<Goal, { water: number; soil: number; risk: number; intensity: number }> = {
  water: { water: 0.5, soil: 0.15, risk: 0.2, intensity: 0.15 },
  soil: { water: 0.15, soil: 0.5, risk: 0.2, intensity: 0.15 },
  risk: { water: 0.2, soil: 0.15, risk: 0.5, intensity: 0.15 },
  'more-crops': { water: 0.15, soil: 0.15, risk: 0.2, intensity: 0.5 },
};

function evaluate(id: string, crops: PlannedCrop[], field: FieldContext, irrigation: Irrigation, yearStart: Date, baselineMm: number, goal: Goal): PlanOption & { infeasible: boolean } {
  const { flags, infeasible } = flagsFor(crops, field, irrigation);
  const irrigationMm = crops.reduce((s, c) => s + c.irrigationMm, 0);
  const legumes = crops.filter((c) => c.legume).length;
  const fallow = fallowDays(crops, yearStart);
  const riskFlags = flags.filter((f) => f.kind === 'risk').length;

  const water = Math.round(Math.max(0, Math.min(100, 100 * (1 - irrigationMm / Math.max(1, baselineMm * 1.2)))));
  const soil = Math.round(Math.min(100, legumes * 30 + Math.max(0, 1 - fallow / 200) * 40 + (crops.some((c) => c.cropId === 'boro') ? 0 : 10)));
  // On rainfed land, a crop that needs irrigation is itself a climate risk.
  const waterFlags = flags.filter((f) => f.kind === 'water').length;
  const risk = Math.max(0, 100 - riskFlags * 25 - (irrigation === 'rainfed' ? waterFlags * 15 : 0));
  const intensity = Math.round(Math.min(100, (crops.length / 3) * 100));
  const w = GOAL_WEIGHTS[goal];
  const total = Math.round(water * w.water + soil * w.soil + risk * w.risk + intensity * w.intensity);

  const badges: Localized[] = [];
  const pct = Math.round(((irrigationMm - baselineMm) / baselineMm) * 100);
  if (pct <= -50) badges.push(L(`${Math.abs(pct)}% less irrigation`, `${bnNum(Math.abs(pct))}% কম সেচ`));
  if (legumes > 0) badges.push(L(`${legumes} pulse crop${legumes > 1 ? 's' : ''} (adds nitrogen)`, `${bnNum(legumes)}টি ডাল ফসল (নাইট্রোজেন যোগ করে)`));
  if (crops.length >= 3) badges.push(L(`${crops.length} crops a year`, `বছরে ${bnNum(crops.length)}টি ফসল`));
  if (riskFlags === 0) badges.push(L('No timing risk', 'সময়ের ঝুঁকি নেই'));

  const evidence = getChunks([...new Set(crops.flatMap((c) => getCrop(c.cropId)!.evidenceIds))].slice(0, 6));

  return {
    id,
    label: label(crops),
    crops,
    metrics: { irrigationMm, irrigationVsBaselinePct: pct, legumes, cropsPerYear: crops.length, fallowDays: fallow, riskFlags },
    scores: { water, soil, risk, intensity, total },
    badges,
    flags,
    evidence,
    infeasible,
  };
}

/** Crop year starting with the next Aman season on or after `today`. */
export function nextCropYear(today: string): number {
  const d = new Date(`${today}T00:00:00Z`);
  const y = d.getUTCFullYear();
  return d > at(y, '07-01') ? y + 1 : y;
}

export function planSeason(field: FieldContext, goal: Goal, today: string, irrigationOverride?: Irrigation): SeasonPlanResult {
  const irrigation = irrigationOverride ?? irrigationFromField(field);
  const year = nextCropYear(today);
  const yearStart = at(year, '07-01');
  const barind = inBarind(field);

  const baselineSeq = buildSequence([barind ? 'aman-swarna' : 'aman-swarna', null, 'boro', null], year)!;
  const baselineMm = baselineSeq.reduce((s, c) => s + c.irrigationMm, 0);
  const baseline = evaluate('baseline', baselineSeq, field, irrigation, yearStart, baselineMm, goal);

  let evaluated = 0;
  const options: (PlanOption & { infeasible: boolean })[] = [];
  for (const a of AMAN) for (const r of RABI) for (const b of BORO) for (const k of KHARIF1) {
    evaluated++;
    const ids = [a, r, b, k];
    if (ids.every((x) => x === null)) continue;
    const seq = buildSequence(ids, year);
    if (!seq) continue;
    const opt = evaluate(ids.map((x) => x ?? '_').join('|'), seq, field, irrigation, yearStart, baselineMm, goal);
    if (opt.infeasible) continue;
    if (seq.length < 2) continue; // leaving the field fallow is not an adaptation option
    if (barind && a === 'aman-swarna') continue; // shown only as the baseline
    options.push(opt);
  }

  const ranked = options.sort((x, y) => y.scores.total - x.scores.total);
  // Keep the top 3 distinct rabi choices so options differ meaningfully.
  const top: PlanOption[] = [];
  const seenRabi = new Set<string>();
  for (const o of ranked) {
    const rabi = o.crops.find((c) => getCrop(c.cropId)!.season === 'rabi')?.cropId ?? 'none';
    if (seenRabi.has(rabi)) continue;
    seenRabi.add(rabi);
    const { infeasible: _x, ...clean } = o;
    top.push(clean);
    if (top.length === 3) break;
  }
  const { infeasible: _b, ...baselineClean } = baseline;

  return {
    version: PLANNER_VERSION,
    cropYear: { start: iso(yearStart), end: iso(plus(yearStart, 364)) },
    goal,
    irrigation,
    baseline: { ...baselineClean, label: L('Today: Aman (Swarna) → fallow → Boro', 'এখন: আমন (স্বর্ণা) → পতিত → বোরো') },
    options: top,
    evaluated,
    feasible: options.length,
    method: [
      L(`Checked ${evaluated} combinations of Aman, rabi, Boro and summer crops against each crop's sowing window, duration and a ${TURNAROUND_DAYS}-day turnaround.`,
        `আমন, রবি, বোরো ও গ্রীষ্মের ফসলের ${bnNum(evaluated)}টি সমন্বয় প্রতিটি ফসলের বপনের সময়, জীবনকাল ও ${bnNum(TURNAROUND_DAYS)} দিনের জমি তৈরির সময় দিয়ে যাচাই করা হয়েছে।`),
      L(`Irrigation uses the sourced Boro baseline of ${BORO_NET_IRRIGATION_MM} mm and each crop's ratio to Boro.`,
        `সেচের হিসাব উৎসভিত্তিক বোরোর ${bnNum(BORO_NET_IRRIGATION_MM)} মিমি ও প্রতিটি ফসলের বোরোর তুলনায় অনুপাত দিয়ে।`),
      L('Scores (0–100) and goal weights are SoilSync design choices, shown so you can see how the ranking works.',
        'স্কোর (০–১০০) ও লক্ষ্যের গুরুত্ব SoilSync-এর নকশা; র‍্যাঙ্কিং কীভাবে হয় তা দেখাতে প্রকাশ করা হয়েছে।'),
    ],
    caveats: [
      L('Durations and windows marked as estimates in the crop library still need agronomist review.', 'ফসল তালিকায় "আনুমানিক" চিহ্নিত জীবনকাল ও সময় এখনো কৃষিবিদের যাচাই বাকি।'),
      L('No income figures yet: market prices change; check current prices with DAM before deciding.', 'এখনো আয়ের হিসাব নেই: বাজারদর বদলায়; সিদ্ধান্তের আগে কৃষি বিপণন অধিদপ্তরের বর্তমান দর দেখুন।'),
    ],
  };
}

export { CROPS };
