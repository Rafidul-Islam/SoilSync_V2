import type { KnowledgeChunk, Localized } from '../types.js';
import { getChunks } from '../knowledge/pack.js';
import { getCrop } from '../crops/library.js';
import { L, addDays, daysBetween, kgRound, toHectares, type AreaUnit } from './common.js';

export const FERTILIZER_VERSION = 'fertilizer-1.0.0';

type Nutrient = 'urea' | 'tsp' | 'mop' | 'gypsum' | 'zinc';

const NAMES: Record<Nutrient, Localized> = {
  urea: L('Urea', 'ইউরিয়া'),
  tsp: L('TSP', 'টিএসপি'),
  mop: L('MoP', 'এমওপি'),
  gypsum: L('Gypsum', 'জিপসাম'),
  zinc: L('Zinc sulphate', 'জিংক সালফেট'),
};

interface Split {
  label: Localized;
  /** Share of the urea in this split (0–1). Null when the source gives no split. */
  ureaShare: number | null;
  /** Days after sowing; null = at final land preparation. */
  das: number | null;
}

interface Guide {
  perHa: Partial<Record<Nutrient, number>>;
  splits: Split[];
  chunkIds: string[];
}

/**
 * Doses exactly as the linked papers give them (kg per hectare). Crops without
 * a sourced dose return `available: false` rather than a guess.
 */
const GUIDES: Record<string, Guide> = {
  wheat: {
    perHa: { urea: 220, tsp: 180, mop: 50, gypsum: 120 },
    splits: [
      { label: L('At final land preparation, with all TSP, MoP and gypsum', 'শেষ চাষে, সব টিএসপি, এমওপি ও জিপসামের সাথে'), ureaShare: 1 / 3, das: null },
      { label: L('After the first irrigation', 'প্রথম সেচের পর'), ureaShare: 1 / 3, das: 21 },
      { label: L('After the second irrigation', 'দ্বিতীয় সেচের পর'), ureaShare: 1 / 3, das: 60 },
    ],
    chunkIds: ['fert-wheat-bari'],
  },
  boro: {
    perHa: { urea: 272, tsp: 90, mop: 106, gypsum: 76, zinc: 7.6 },
    splits: [
      { label: L('TSP, MoP, gypsum and zinc at final land preparation', 'টিএসপি, এমওপি, জিপসাম ও জিংক শেষ চাষে'), ureaShare: 0, das: null },
      { label: L('Urea in instalments; take the dates from your upazila agriculture office', 'ইউরিয়া কিস্তিতে; তারিখ উপজেলা কৃষি অফিস থেকে নিন'), ureaShare: null, das: null },
    ],
    chunkIds: ['fert-boro-brri', 'urea-losses-timing'],
  },
  'aman-brri71': {
    perHa: { urea: 160, tsp: 65, mop: 90, gypsum: 70, zinc: 10 },
    splits: [
      { label: L('Urea in instalments; take the dates from your upazila agriculture office', 'ইউরিয়া কিস্তিতে; তারিখ উপজেলা কৃষি অফিস থেকে নিন'), ureaShare: null, das: null },
    ],
    chunkIds: ['fert-aman-brri', 'urea-losses-timing'],
  },
  mustard: {
    perHa: { urea: 240, tsp: 160, mop: 80, gypsum: 140 },
    splits: [
      { label: L('Half the urea at land preparation, with the other fertilisers', 'অর্ধেক ইউরিয়া জমি তৈরির সময়, অন্য সারের সাথে'), ureaShare: 0.5, das: null },
      { label: L('Other half at flowering', 'বাকি অর্ধেক ফুল আসার সময়'), ureaShare: 0.5, das: 25 },
    ],
    chunkIds: ['fert-mustard-barc'],
  },
  lentil: {
    perHa: { urea: 45, tsp: 90, mop: 40, gypsum: 55 },
    splits: [{ label: L('Everything at final land preparation', 'সব সার শেষ চাষে'), ureaShare: 1, das: null }],
    chunkIds: ['fert-lentil-bari'],
  },
};
GUIDES['aman-swarna'] = GUIDES['aman-brri71'];

export const FERTILIZER_CROPS = Object.keys(GUIDES);

export interface FertilizerLine {
  id: Nutrient;
  name: Localized;
  kgPerHa: number;
  kg: number;
}

export interface FertilizerSplit {
  label: Localized;
  ureaKg: number | null;
  date: string | null;
  status: 'done' | 'due' | 'upcoming' | 'basal' | 'ask';
}

export interface FertilizerResult {
  version: string;
  cropId: string;
  crop: Localized | null;
  available: boolean;
  area: number;
  unit: AreaUnit;
  areaHa: number;
  lines: FertilizerLine[];
  splits: FertilizerSplit[];
  /** Next urea top-dress within the coming 7 days, if any. */
  nextTopdress: { date: string; ureaKg: number } | null;
  evidence: KnowledgeChunk[];
  caveats: Localized[];
}

const CAVEATS: Localized[] = [
  L('Blanket guide dose. A soil test from SRDI gives a dose for your own soil and replaces this.', 'এটি সাধারণ নির্দেশিকার মাত্রা। SRDI-র মাটি পরীক্ষা আপনার মাটির জন্য সঠিক মাত্রা দেবে।'),
  L('Confirm with your upazila agriculture officer before buying.', 'কেনার আগে উপজেলা কৃষি কর্মকর্তার সাথে মিলিয়ে নিন।'),
];

export function calcFertilizer(opts: { cropId: string; area: number; unit: AreaUnit; sownOn?: string; today: string }): FertilizerResult {
  const { cropId, area, unit, sownOn, today } = opts;
  const guide = GUIDES[cropId];
  const crop = getCrop(cropId);
  const areaHa = toHectares(area, unit);
  const base = { version: FERTILIZER_VERSION, cropId, crop: crop?.name ?? null, area, unit, areaHa: Math.round(areaHa * 10000) / 10000 };
  if (!guide) {
    return {
      ...base,
      available: false,
      lines: [],
      splits: [],
      nextTopdress: null,
      evidence: [],
      caveats: [L('No sourced guide dose for this crop yet. Ask your upazila agriculture officer.', 'এই ফসলের জন্য উৎসসহ নির্দেশিকার মাত্রা এখনও যোগ হয়নি। উপজেলা কৃষি কর্মকর্তাকে জিজ্ঞেস করুন।')],
    };
  }

  const lines = (Object.entries(guide.perHa) as [Nutrient, number][]).map(([id, kgPerHa]) => ({
    id,
    name: NAMES[id],
    kgPerHa,
    kg: kgRound(kgPerHa * areaHa),
  }));
  const ureaTotal = (guide.perHa.urea ?? 0) * areaHa;
  const das = sownOn ? daysBetween(sownOn, today) : null;

  const splits: FertilizerSplit[] = guide.splits.map((s) => {
    const ureaKg = s.ureaShare === null ? null : kgRound(ureaTotal * s.ureaShare);
    if (s.ureaShare === null) return { label: s.label, ureaKg, date: null, status: 'ask' };
    if (s.das === null) return { label: s.label, ureaKg, date: sownOn ?? null, status: 'basal' };
    const date = sownOn ? addDays(sownOn, s.das) : null;
    let status: FertilizerSplit['status'] = 'upcoming';
    if (das !== null) {
      if (das > s.das + 7) status = 'done';
      else if (das >= s.das - 7) status = 'due';
    }
    return { label: s.label, ureaKg, date, status };
  });

  const due = splits.find((s) => s.status === 'due' && s.date && s.ureaKg);
  return {
    ...base,
    available: true,
    lines,
    splits,
    nextTopdress: due ? { date: due.date!, ureaKg: due.ureaKg! } : null,
    evidence: getChunks(guide.chunkIds),
    caveats: CAVEATS,
  };
}
