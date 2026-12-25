// Explainable rotation engine.
//
// All scores are transparent weighted sums over NASA-derived indicators and
// farmer priorities. No black-box model is used for the demo. Every strategy
// carries its own evidence, uncertainty and local-validation checklist.

import {
  ClimateScenario,
  Diagnostics,
  Explainability,
  FieldConstraints,
  FieldAnalysis,
  Localized,
  MonthlyObservation,
  PriorityWeights,
  RotationStrategy,
  SampleField,
  StrategyMetrics,
  StrategyUncertainty,
} from '../types';
import { MONTH_LABELS, SAMPLE_YEARS } from '../data/sampleFields';

const MM_TO_L_PER_ACRE = 4046.856;

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function round(v: number, digits = 0) {
  const p = 10 ** digits;
  return Math.round(v * p) / p;
}

function mean(values: number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}

function L(en: string, bn: string): Localized {
  return { en, bn };
}

export function fmt(n: number, digits = 0): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function pct(n: number, digits = 0): string {
  return `${n.toFixed(digits)}%`;
}

function longestRun(months: number[]): number[] {
  const sorted = [...new Set(months)].sort((a, b) => a - b);
  let best: number[] = [];
  let current: number[] = [];

  for (const m of sorted) {
    if (current.length === 0 || m === current[current.length - 1] + 1) {
      current.push(m);
    } else {
      if (current.length > best.length) best = current;
      current = [m];
    }
  }
  if (current.length > best.length) best = current;
  return best;
}

export function monthRangeLabel(months: number[], lang: 'en' | 'bn'): string {
  if (!months.length) return lang === 'bn' ? 'কোনো স্পষ্ট খোলা সময় নেই' : 'No clear bare window';
  const labels = MONTH_LABELS.map((m) => m[lang]);
  if (months.length === 1) return labels[months[0]];
  return `${labels[months[0]]}–${labels[months[months.length - 1]]}`;
}

export function applyScenario(
  series: MonthlyObservation[],
  scenario: ClimateScenario,
): MonthlyObservation[] {
  const rainFactor = 1 + scenario.rainfallDeltaPct / 100;
  const heat = scenario.tempDeltaC;
  const etFactor =
    1 + Math.max(0, heat) * 0.05 + Math.max(0, -scenario.rainfallDeltaPct) / 100 * 0.08;
  const droughtPenalty = Math.max(0, -scenario.rainfallDeltaPct) / 100;

  return series.map((o) => {
    const precipMm = Math.max(0, o.precipMm * rainFactor);
    const tmaxC = o.tmaxC + heat;
    const tminC = o.tminC + heat * 0.7;
    const lstC = o.lstC + heat * 1.05;
    const smapShift = -(heat * 0.011 + droughtPenalty * 0.032);
    const smapSurface = clamp(o.smapSurface + smapShift, 0.045, 0.4);
    const smapRoot = clamp(o.smapRoot + smapShift * 0.85, 0.055, 0.41);
    const esi = clamp(o.esi - heat * 0.055 - droughtPenalty * 0.09, 0.06, 0.96);
    const ndvi = clamp(o.ndvi - heat * 0.012 - droughtPenalty * 0.035, 0.06, 0.92);
    const frostRiskDays =
      tminC < 6.5 ? Math.max(o.frostRiskDays, Math.round((6.5 - tminC) * 1.8)) : 0;

    return {
      ...o,
      precipMm: round(precipMm, 1),
      tmaxC: round(tmaxC, 1),
      tminC: round(tminC, 1),
      lstC: round(lstC, 1),
      etMm: round(o.etMm * etFactor, 1),
      smapSurface: round(smapSurface, 3),
      smapRoot: round(smapRoot, 3),
      esi: round(esi, 3),
      ndvi: round(ndvi, 3),
      frostRiskDays,
    };
  });
}

function latestYearOf(series: MonthlyObservation[]) {
  return series.length ? series[series.length - 1].year : SAMPLE_YEARS[SAMPLE_YEARS.length - 1];
}

export function deriveDiagnostics(field: SampleField, scenario: ClimateScenario): Diagnostics {
  const series = applyScenario(field.series, scenario);
  const latestYear = latestYearOf(series);
  const current = series.filter((o) => o.year === latestYear);
  const annualMeans = SAMPLE_YEARS.map((year) => {
    const rows = series.filter((o) => o.year === year);
    return { year, ndvi: mean(rows.map((o) => o.ndvi)), rain: sum(rows.map((o) => o.precipMm)) };
  });

  const bareAll = current.reduce<number[]>((acc, o, i) => {
    if (o.ndvi < 0.3) acc.push(i);
    return acc;
  }, []);
  const bareRun = longestRun(bareAll);

  const waterDeficitMm = sum(current.map((o) => Math.max(0, o.etMm - o.precipMm)));
  const heatStressMonths = current.reduce<number[]>((acc, o, i) => {
    if (o.esi < 0.42 && o.lstC > 33.5) acc.push(i);
    return acc;
  }, []);
  const moistureStressMonths = current.reduce<number[]>((acc, o, i) => {
    if (o.smapRoot < 0.18) acc.push(i);
    return acc;
  }, []);
  const annualRainMm = sum(current.map((o) => o.precipMm));
  const annualEtMm = sum(current.map((o) => o.etMm));
  const peakLstC = Math.max(...current.map((o) => o.lstC));
  const minSmapRoot = Math.min(...current.map((o) => o.smapRoot));
  const opticalCoverage = mean(current.map((o) => o.opticalCoverage));

  const dryness = clamp(1 - annualRainMm / 1600, 0, 1);
  const erosionRisk = clamp(
    14 + field.slopePct * 8 + bareAll.length * 5.5 + dryness * 16,
    0,
    100,
  );

  // Simple OLS slope of annual mean NDVI over the sample period.
  const n = annualMeans.length;
  const xs = annualMeans.map((_, i) => i);
  const xMean = mean(xs);
  const yMean = mean(annualMeans.map((a) => a.ndvi));
  const numerator = annualMeans.reduce(
    (acc, a, i) => acc + (i - xMean) * (a.ndvi - yMean),
    0,
  );
  const denominator = xs.reduce((acc, x) => acc + (x - xMean) ** 2, 0) || 1;
  const ndviTrendPerYear = numerator / denominator;

  const indicatorConfidences = [0.83, 0.58, 0.38, 0.78, 0.72, 0.8, 0.9, 0.52, 0.75];
  const meanConfidence = mean(indicatorConfidences);
  const confidencePct = round(
    clamp(meanConfidence * (0.84 + opticalCoverage * 0.16) - Math.abs(scenario.rainfallDeltaPct) * 0.0012, 0.3, 0.92) *
      100,
  );
  const confidenceLabel: Localized =
    confidencePct >= 72
      ? L('Moderate confidence', 'মাঝারি আস্থা')
      : confidencePct >= 58
        ? L('Moderate–low confidence', 'মাঝারি–কম আস্থা')
        : L('Low confidence', 'কম আস্থা');

  const bareWindow = bareRun.length
    ? L(
        `${monthRangeLabel(bareRun, 'en')} (${bareRun.length} month${bareRun.length > 1 ? 's' : ''})`,
        `${monthRangeLabel(bareRun, 'bn')} (${bareRun.length} মাস)`,
      )
    : L('No clear bare-soil window', 'স্পষ্ট খোলা-মাটি সময় নেই');

  return {
    meanNdvi: round(mean(current.map((o) => o.ndvi)), 2),
    bareMonths: bareAll,
    bareWindow,
    waterDeficitMm: round(waterDeficitMm),
    heatStressMonths,
    moistureStressMonths,
    frostRiskDays: sum(current.map((o) => o.frostRiskDays)),
    erosionRisk: round(erosionRisk),
    annualRainMm: round(annualRainMm),
    annualEtMm: round(annualEtMm),
    peakLstC: round(peakLstC, 1),
    minSmapRoot: Math.min(...current.map((o) => o.smapRoot)),
    graceTrendCmYr: field.series[field.series.length - 1]?.graceTrendCmYr ?? -2,
    ndviTrendPerYear: round(ndviTrendPerYear, 3),
    confidencePct,
    confidenceLabel,
    confidenceNote: L(
      `SMAP is 9 km downscaled and GRACE is ~300 km, so within-field certainty is limited. Optical coverage averaged ${Math.round(opticalCoverage * 100)}% this year.`,
      `SMAP ৯ কিমি ডাউনস্কেল এবং GRACE ~৩০০ কিমি, তাই মাঠের ভিতরের নিশ্চয়তা সীমিত। এ বছর অপটিক্যাল কভারেজ গড়ে ${Math.round(opticalCoverage * 100)}%।`,
    ),
    opticalCoveragePct: round(opticalCoverage * 100),
  };
}

interface StrategyTemplate {
  id: string;
  kind: 'baseline' | 'alternative';
  archetype: 'baseline' | 'water' | 'soil' | 'market' | 'forage';
  name: Localized;
  tagline: Localized;
  sequence: Localized;
  mechanisms: Localized[];
  waterMm: number;
  irrigation: number;
  cost: number;
  soil: number;
  erosion: number;
  nitrogen: number;
  pest: number;
  market: number;
  forage: number;
  resilience: number;
  margin: number;
  yieldStability: number;
  needsMarket: boolean;
  requiresEquipment?: string[];
  strategyGaps: Localized[];
  validation: Localized[];
}

const TEMPLATES: StrategyTemplate[] = [
  {
    id: 'baseline',
    kind: 'baseline',
    archetype: 'baseline',
    name: { en: 'Current rotation (benchmark)', bn: 'বর্তমান ফসল চক্র (মানদণ্ড)' },
    tagline: {
      en: 'Aman–fallow–Boro, the comparison baseline',
      bn: 'আমন–পতিত–বোরো, তুলনার ভিত্তি',
    },
    sequence: { en: 'T.Aman → fallow → Boro rice', bn: 'রোপা আমন → পতিত → বোরো ধান' },
    mechanisms: [
      { en: 'Flooded Boro rice', bn: 'ডুবন্ত বোরো ধান' },
      { en: '28 pump irrigations', bn: '২৮ বার পাম্প সেচ' },
      { en: 'Long fallow window', bn: 'দীর্ঘ পতিত সময়' },
    ],
    waterMm: 395,
    irrigation: 28,
    cost: 18500,
    soil: 36,
    erosion: 74,
    nitrogen: 0,
    pest: 18,
    market: 46,
    forage: 18,
    resilience: 32,
    margin: 24000,
    yieldStability: 48,
    needsMarket: false,
    requiresEquipment: ['shallow-pump'],
    strategyGaps: [
      {
        en: 'Assumes the full 28 irrigations are available; BMDA / diesel supply may be lower.',
        bn: 'পূর্ণ ২৮ সেচ পাওয়া যাচ্ছে ধরা হয়েছে; BMDA / ডিজেল সরবরাহ কম হতে পারে।',
      },
      {
        en: 'Actual Boro yield and price are not observed by the tool.',
        bn: 'প্রকৃত বোরো ফলন বা দাম এই টুল পর্যবেক্ষণ করে না।',
      },
    ],
    validation: [
      {
        en: 'Record the actual Boro yield, irrigation dates and fuel cost this season.',
        bn: 'এ মৌসুমে প্রকৃত বোরো ফলন, সেচের তারিখ ও জ্বালানি খরচ লিখে রাখুন।',
      },
      {
        en: 'Confirm BMDA pump-hour quota before planning the next dry season.',
        bn: 'পরের শুষ্ক মৌসুমের পরিকল্পনার আগে BMDA পাম্প-ঘণ্টার কোটা নিশ্চিত করুন।',
      },
    ],
  },
  {
    id: 'water-smart',
    kind: 'alternative',
    archetype: 'water',
    name: { en: 'Water-smart mustard–mung–Aman', bn: 'পানি-সাশ্রয়ী সরিষা–মুগ–আমন' },
    tagline: {
      en: 'Drought-resilient rotation with two irrigations',
      bn: 'মাত্র দুই সেচে খরা-সহনশীল ফসল চক্র',
    },
    sequence: { en: 'Mustard → mungbean → T.Aman rice', bn: 'সরিষা → মুগডাল → রোপা আমন' },
    mechanisms: [
      { en: '2 irrigations instead of 28', bn: '২৮ বারের বদলে ২ বার সেচ' },
      { en: 'Legume nitrogen fixation', bn: 'ডালজাতীয় নাইট্রোজেন সংযোজন' },
      { en: 'Residual-moisture establishment', bn: 'অবশিষ্ট আর্দ্রতায় চাষ' },
    ],
    waterMm: 99,
    irrigation: 2,
    cost: 4200,
    soil: 62,
    erosion: 46,
    nitrogen: 22,
    pest: 66,
    market: 63,
    forage: 38,
    resilience: 72,
    margin: 36000,
    yieldStability: 64,
    needsMarket: false,
    requiresEquipment: ['seed-drill'],
    strategyGaps: [
      {
        en: 'Mustard and mung establishment depend on stored soil moisture; one failed germination can erase the water saving.',
        bn: 'সরিষা ও মুগের অঙ্কুরোদগম মাটির সঞ্চিত আর্দ্রতার উপর নির্ভরশীল; একবার ব্যর্থ হলে পানি সাশ্রয় নষ্ট হতে পারে।',
      },
      {
        en: 'The demo does not model herbicide carry-over or local pest pressure.',
        bn: 'ডেমোতে হার্বিসাইডের অবশিষ্ট প্রভাব বা স্থানীয় পোকামাকড়ের চাপ মডেল করা হয়নি।',
      },
    ],
    validation: [
      {
        en: 'Confirm BARI Sarisha-14/15 and BARI Mung-6 seed availability and price.',
        bn: 'বারি সরিষা-১৪/১৫ ও বারি মুগ-৬ বীজের প্রাপ্যতা ও দাম নিশ্চিত করুন।',
      },
      {
        en: 'Check residual soil moisture at mustard sowing with your extension officer.',
        bn: 'সরিষা বপনের সময় মাটির অবশিষ্ট আর্দ্রতা কৃষি সম্প্রসারণ কর্মকর্তার সাথে যাচাই করুন।',
      },
      {
        en: 'Review herbicide history before planting mungbean.',
        bn: 'মুগডাল বপনের আগে হার্বিসাইডের ইতিহাস পর্যালোচনা করুন।',
      },
    ],
  },
  {
    id: 'soil-builder',
    kind: 'alternative',
    archetype: 'soil',
    name: { en: 'Soil-rebuilding legume + cover rotation', bn: 'মাটি পুনর্গঠনকারী ডাল + কভার চক্র' },
    tagline: {
      en: 'Mustard–mung–Aman with a sesbania cover',
      bn: 'সেসবানিয়া কভারসহ সরিষা–মুগ–আমন',
    },
    sequence: {
      en: 'Sesbania cover → mustard → mungbean → T.Aman',
      bn: 'সেসবানিয়া কভার → সরিষা → মুগডাল → রোপা আমন',
    },
    mechanisms: [
      { en: 'Sesbania green manure', bn: 'সেসবানিয়া সবুজ সার' },
      { en: 'Legume N fixation (≈38 kg N/acre)', bn: 'ডালজাতীয় N সংযোজন (≈৩৮ কেজি N/একর)' },
      { en: 'Living cover cuts erosion', bn: 'জীবন্ত কভার ক্ষয় কমায়' },
      { en: 'Organic-matter build-up', bn: 'জৈব পদার্থ বৃদ্ধি' },
    ],
    waterMm: 122,
    irrigation: 3,
    cost: 5100,
    soil: 84,
    erosion: 26,
    nitrogen: 38,
    pest: 78,
    market: 58,
    forage: 52,
    resilience: 82,
    margin: 39000,
    yieldStability: 70,
    needsMarket: false,
    requiresEquipment: ['seed-drill'],
    strategyGaps: [
      {
        en: 'Cover-crop seed supply, termination timing and drill compatibility are not validated for your plot.',
        bn: 'কভার-ফসলের বীজ সরবরাহ, কর্তনের সময় ও ড্রিলের উপযোগিতা আপনার জমির জন্য যাচাই হয়নি।',
      },
      {
        en: 'Organic-matter gains are slow; expect several seasons before measurable change.',
        bn: 'জৈব পদার্থের উন্নতি ধীর; পরিমাপযোগ্য পরিবর্তনে কয়েক মৌসুম লাগবে।',
      },
    ],
    validation: [
      {
        en: 'Ask DAE about sesbania seed and the safe termination window before Aman transplanting.',
        bn: 'আমন রোপণের আগে সেসবানিয়া বীজ ও নিরাপদ কর্তনের সময় সম্পর্কে DAE-কে জিজ্ঞাসা করুন।',
      },
      {
        en: 'Confirm your seed drill can handle residue, or plan a broadcast/incorporation method.',
        bn: 'আপনার সিড ড্রিল অবশিষ্টাংশ সামলাতে পারে কি না দেখুন, নয়তো ছিটিয়ে মেশানোর পদ্ধতি ঠিক করুন।',
      },
      {
        en: 'Take a soil test for pH and organic matter before buying lime or extra fertiliser.',
        bn: 'চুন বা অতিরিক্ত সার কেনার আগে pH ও জৈব পদার্থের মাটি পরীক্ষা করান।',
      },
    ],
  },
  {
    id: 'forage',
    kind: 'alternative',
    archetype: 'forage',
    name: { en: 'Forage + dairy rotation', bn: 'গোখাদ্য + দুগ্ধ খামার চক্র' },
    tagline: {
      en: 'Maize–cowpea–berseem for feed and soil',
      bn: 'গোখাদ্য ও মাটির জন্য ভুট্টা–বরবটি–বারসিম',
    },
    sequence: { en: 'Maize → cowpea fodder → berseem', bn: 'ভুট্টা → বরবটি গোখাদ্য → বারসিম' },
    mechanisms: [
      { en: 'Cowpea fixes nitrogen', bn: 'বরবটি নাইট্রোজেন সংযোজন করে' },
      { en: 'Berseem deep-rooting forage', bn: 'বারসিম গভীর শিকড়ের গোখাদ্য' },
      { en: 'Cut-and-carry feed', bn: 'কেটে-বহনযোগ্য গোখাদ্য' },
      { en: 'Pest-cycle interruption', bn: 'পোকা-চক্র ভাঙে' },
    ],
    waterMm: 205,
    irrigation: 9,
    cost: 9800,
    soil: 68,
    erosion: 36,
    nitrogen: 32,
    pest: 62,
    market: 54,
    forage: 94,
    resilience: 58,
    margin: 41000,
    yieldStability: 55,
    needsMarket: false,
    requiresEquipment: ['seed-drill'],
    strategyGaps: [
      {
        en: 'Forage value assumes a nearby dairy or livestock buyer; no feed-price data is in the demo.',
        bn: 'গোখাদ্যের মূল্য ধরে নেওয়া হয়েছে কাছাকাছি দুগ্ধ বা পশু ক্রেতা আছে; ডেমোতে গোখাদ্যের দাম নেই।',
      },
      {
        en: 'Berseem needs reliable winter irrigation and harvest labour.',
        bn: 'বারসিমের জন্য নির্ভরযোগ্য শীতকালীন সেচ ও ফসল কাটার শ্রম দরকার।',
      },
    ],
    validation: [
      {
        en: 'Confirm a dairy/feed buyer, storage and a realistic price before planting.',
        bn: 'বপনের আগে দুগ্ধ/গোখাদ্য ক্রেতা, সংরক্ষণ ও বাস্তব দাম নিশ্চিত করুন।',
      },
      {
        en: 'Check berseem seed availability and winter irrigation capacity.',
        bn: 'বারসিম বীজের প্রাপ্যতা ও শীতকালীন সেচের সক্ষমতা যাচাই করুন।',
      },
      {
        en: 'Plan harvest and chopping labour for the forage peak.',
        bn: 'গোখাদ্যের পিক সময়ে কর্তন ও কাটার শ্রমের পরিকল্পনা করুন।',
      },
    ],
  },
  {
    id: 'high-value',
    kind: 'alternative',
    archetype: 'market',
    name: { en: 'High-value vegetable rotation', bn: 'উচ্চ-মূল্যের সবজি চক্র' },
    tagline: {
      en: 'Mustard–mung–vegetables for cash income',
      bn: 'নগদ আয়ের জন্য সরিষা–মুগ–সবজি',
    },
    sequence: { en: 'Mustard → mungbean → winter vegetables', bn: 'সরিষা → মুগডাল → শীতকালীন সবজি' },
    mechanisms: [
      { en: 'Legume break crop', bn: 'ডালজাতীয় বিরতি ফসল' },
      { en: 'High-value market crop', bn: 'উচ্চ-মূল্যের বাজার ফসল' },
      { en: 'More labour, more risk', bn: 'বেশি শ্রম, বেশি ঝুঁকি' },
    ],
    waterMm: 245,
    irrigation: 14,
    cost: 12800,
    soil: 58,
    erosion: 42,
    nitrogen: 20,
    pest: 72,
    market: 88,
    forage: 30,
    resilience: 50,
    margin: 54000,
    yieldStability: 44,
    needsMarket: true,
    requiresEquipment: ['sprayer'],
    strategyGaps: [
      {
        en: 'Vegetable prices, buyer demand and cold-chain access are not validated by this tool.',
        bn: 'সবজির দাম, ক্রেতার চাহিদা ও কোল্ড-চেইন সুবিধা এই টুল যাচাই করে না।',
      },
      {
        en: 'Higher water demand may conflict with BMDA limits in a dry year.',
        bn: 'শুষ্ক বছরে বেশি পানির চাহিদা BMDA সীমার সাথে সংঘর্ষে যেতে পারে।',
      },
    ],
    validation: [
      {
        en: 'Secure a buyer and price range before planting vegetables.',
        bn: 'সবজি বপনের আগে ক্রেতা ও দামের পরিসর নিশ্চিত করুন।',
      },
      {
        en: 'Check labour, sprayer and irrigation availability for the vegetable peak.',
        bn: 'সবজির পিক সময়ে শ্রম, স্প্রেয়ার ও সেচের প্রাপ্যতা দেখুন।',
      },
      {
        en: 'Compare the extra water need against your BMDA quota and dry-year plan.',
        bn: 'অতিরিক্ত পানির চাহিদা আপনার BMDA কোটা ও খরা-বছরের পরিকল্পনার সাথে মিলিয়ে দেখুন।',
      },
    ],
  },
];

function normalizeWeights(p: PriorityWeights) {
  const values = {
    water: Math.max(0, p.water),
    soil: Math.max(0, p.soil),
    erosion: Math.max(0, p.erosion),
    nitrogen: Math.max(0, p.nitrogen),
    forage: Math.max(0, p.forage),
    income: Math.max(0, p.income),
  };
  const total = Object.values(values).reduce((a, b) => a + b, 0) || 1;
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, v / total]),
  ) as Record<keyof PriorityWeights, number>;
}

function constraintPenalty(
  template: StrategyTemplate,
  constraints: FieldConstraints,
  waterMm: number,
  field: SampleField,
): { penalty: number; flags: Localized[] } {
  const flags: Localized[] = [];
  let penalty = 0;

  if (constraints.irrigation === 'rainfed' && waterMm > 145) {
    penalty += 18;
    flags.push({
      en: 'Irrigation constraint: this rotation needs more water than rainfed management can reliably supply.',
      bn: 'সেচ সীমা: এই চক্রটি বৃষ্টি-নির্ভর ব্যবস্থাপনায় নির্ভরযোগ্যভাবে দেওয়া সম্ভব নয়।',
    });
  } else if (constraints.irrigation === 'limited' && waterMm > 280) {
    penalty += 10;
    flags.push({
      en: 'Limited irrigation: verify the pump-hour quota before committing to this rotation.',
      bn: 'সীমিত সেচ: এই চক্রে যাওয়ার আগে পাম্প-ঘণ্টার কোটা যাচাই করুন।',
    });
  }

  if (template.needsMarket) {
    if (constraints.marketAccess === 'local') {
      penalty += 18;
      flags.push({
        en: 'Local market only: high-value vegetables need a buyer and price agreement before planting.',
        bn: 'শুধু স্থানীয় বাজার: সবজি বপনের আগে ক্রেতা ও দামের চুক্তি দরকার।',
      });
    } else if (constraints.marketAccess === 'district') {
      penalty += 6;
      flags.push({
        en: 'District market access adds transport and price risk.',
        bn: 'জেলা বাজারে পরিবহন ও দামের ঝুঁকি বাড়ে।',
      });
    }
  }

  if (template.requiresEquipment?.length) {
    const labels: Record<string, Localized> = {
      'seed-drill': { en: 'seed drill', bn: 'সিড ড্রিল' },
      'no-till-drill': { en: 'no-till drill', bn: 'নো-টিল ড্রিল' },
      sprayer: { en: 'sprayer', bn: 'স্প্রেয়ার' },
      thresher: { en: 'thresher', bn: 'মাড়াই যন্ত্র' },
      'shallow-pump': { en: 'shallow pump', bn: 'অগভীর পাম্প' },
    };
    const missing = template.requiresEquipment.filter(
      (equipment) => !constraints.equipment.includes(equipment),
    );
    if (missing.length) {
      penalty += missing.length * 4;
      flags.push({
        en: `Equipment gap: ${missing.map((id) => labels[id]?.en ?? id).join(', ')} not confirmed.`,
        bn: `যন্ত্রপাতির ঘাটতি: ${missing.map((id) => labels[id]?.bn ?? id).join(', ')} নিশ্চিত নয়।`,
      });
    }
  }

  if (template.archetype === 'soil' && !constraints.equipment.includes('no-till-drill')) {
    flags.push({
      en: 'No-till / happy seeder not selected: plan how residue will be managed or incorporated.',
      bn: 'নো-টিল / হ্যাপি সিডার নির্বাচন করা হয়নি: অবশিষ্টাংশ কীভাবে ব্যবস্থাপনা বা মেশানো হবে তা ঠিক করুন।',
    });
  }

  if (field.acre < 1 && template.archetype === 'market') {
    penalty += 5;
    flags.push({
      en: 'Small plot: some vegetable buyers require a minimum volume.',
      bn: 'ছোট জমি: কিছু সবজি ক্রেতা ন্যূনতম পরিমাণ চান।',
    });
  }

  if (field.pH < 5.8) {
    flags.push({
      en: 'Acidic soil: confirm lime need before mustard or legume investment.',
      bn: 'অম্লীয় মাটি: সরিষা বা ডালে বিনিয়োগের আগে চুনের প্রয়োজন যাচাই করুন।',
    });
  }

  return { penalty, flags };
}

export function runRotationEngine(
  field: SampleField,
  priorities: PriorityWeights,
  constraints: FieldConstraints,
  scenario: ClimateScenario,
): FieldAnalysis {
  const diagnostics = deriveDiagnostics(field, scenario);
  const weights = normalizeWeights(priorities);

  const waterMultiplier =
    1 +
    Math.max(0, -scenario.rainfallDeltaPct) / 100 * 0.55 +
    Math.max(0, scenario.tempDeltaC) * 0.07;
  const stressPenalty =
    Math.max(0, -scenario.rainfallDeltaPct) * 0.22 + Math.max(0, scenario.tempDeltaC) * 2.4;

  const baselineTemplate = TEMPLATES.find((t) => t.id === 'baseline')!;
  const baselineWater = baselineTemplate.waterMm * waterMultiplier;
  const baselineCost = baselineTemplate.cost * (0.9 + 0.1 * waterMultiplier);
  const baselineErosion = clamp(
    baselineTemplate.erosion + (field.slopePct - 4) * 2.8 +
      Math.max(0, -scenario.rainfallDeltaPct) * 0.1,
    0,
    100,
  );

  const built = TEMPLATES.map((template) => {
    const isBaseline = template.kind === 'baseline';
    const waterMm = template.waterMm * waterMultiplier;
    const irrigation = Math.max(
      1,
      Math.round(template.irrigation * (0.9 + 0.1 * waterMultiplier) + (isBaseline ? scenario.tempDeltaC * 0.6 : 0)),
    );
    const costPerAcreTk = Math.round(
      template.cost * (0.9 + 0.1 * waterMultiplier) * (field.annualRainfallMm < 1300 ? 1.03 : 1),
    );
    const soilHealthScore = clamp(
      template.soil + (field.organicMatterPct - 0.9) * 18 + (field.pH < 5.8 ? -3 : 0),
      0,
      100,
    );
    const erosionRiskScore = clamp(
      template.erosion + (field.slopePct - 4) * 3 +
        Math.max(0, -scenario.rainfallDeltaPct) * 0.12 -
        (template.archetype === 'soil' ? 3 : 0),
      0,
      100,
    );
    const marketPenalty =
      constraints.marketAccess === 'local' ? -14 : constraints.marketAccess === 'district' ? -4 : 4;
    const marketPotentialScore = clamp(
      template.market + (template.needsMarket ? marketPenalty : 0),
      0,
      100,
    );
    const resilienceScore = clamp(template.resilience - stressPenalty, 0, 100);
    const yieldStabilityScore = clamp(template.yieldStability - stressPenalty * 0.45, 0, 100);
    const expectedMarginTkAcre = Math.round(
      template.margin * (1 - Math.max(0, -scenario.rainfallDeltaPct) * 0.0022 - Math.max(0, scenario.tempDeltaC) * 0.013),
    );

    const waterSavedPct = isBaseline ? 0 : clamp((1 - waterMm / baselineWater) * 100, 0, 100);
    const waterSavedLPerAcre = Math.max(0, (baselineWater - waterMm) * MM_TO_L_PER_ACRE);
    const costSavedTk = Math.max(0, Math.round(baselineCost - costPerAcreTk));
    const erosionReductionPct = isBaseline
      ? 0
      : clamp((1 - erosionRiskScore / baselineErosion) * 100, 0, 100);

    const waterScore = clamp(100 * (1 - waterMm / baselineWater), 0, 100);
    const erosionScore = 100 - erosionRiskScore;
    const nitrogenScore = clamp((template.nitrogen / 40) * 100, 0, 100);
    const incomeScore =
      marketPotentialScore * 0.55 +
      clamp((expectedMarginTkAcre / 55000) * 100, 0, 100) * 0.45;

    let score =
      waterScore * weights.water +
      soilHealthScore * weights.soil +
      erosionScore * weights.erosion +
      nitrogenScore * weights.nitrogen +
      template.forage * weights.forage +
      incomeScore * weights.income;

    const { penalty, flags } = constraintPenalty(template, constraints, waterMm, field);
    score = clamp(score - penalty, 0, 100);

    const confidencePenalty =
      (template.archetype === 'market' ? 9 : 0) +
      (template.archetype === 'forage' ? 6 : 0) +
      Math.abs(scenario.rainfallDeltaPct) * 0.12;
    const confidencePct = clamp(diagnostics.confidencePct - confidencePenalty, 25, 92);

    const metrics: StrategyMetrics = {
      waterDemandMm: round(waterMm),
      waterDemandLPerAcre: Math.round(waterMm * MM_TO_L_PER_ACRE),
      waterSavedPct: round(waterSavedPct, 1),
      waterSavedLPerAcre: Math.round(waterSavedLPerAcre),
      irrigationEvents: irrigation,
      costPerAcreTk,
      costSavedTk,
      soilHealthScore: round(soilHealthScore),
      erosionRiskScore: round(erosionRiskScore),
      erosionReductionPct: round(erosionReductionPct, 1),
      nitrogenCreditKgAcre: template.nitrogen,
      pestDisruptionScore: template.pest,
      marketPotentialScore: round(marketPotentialScore),
      forageValueScore: template.forage,
      resilienceScore: round(resilienceScore),
      expectedMarginTkAcre,
      yieldStabilityScore: round(yieldStabilityScore),
    };

    const uncertainty: StrategyUncertainty = {
      waterPct: round(12 + (1 - diagnostics.confidencePct / 100) * 28),
      soilPoints: round(6 + (1 - diagnostics.confidencePct / 100) * 18),
      marginPct: round(18 + (1 - diagnostics.confidencePct / 100) * 30),
      erosionPoints: round(8 + (1 - diagnostics.confidencePct / 100) * 22),
    };

    return {
      template,
      metrics,
      uncertainty,
      score: round(score, 1),
      flags,
      confidencePct: round(confidencePct),
      waterMm,
      erosionRiskScore,
      baselineWater,
      baselineErosion,
    };
  });

  const baselineBuilt = built.find((s) => s.template.id === 'baseline')!;
  const baselineMetrics = baselineBuilt.metrics;

  const strategies: RotationStrategy[] = built.map((s) => {
    const { template, metrics, uncertainty, score, flags, confidencePct } = s;
    const isBaseline = template.kind === 'baseline';

    const why: Localized[] = isBaseline
      ? [
          L(
            `This is your current ${field.currentRotation.en} rotation. It is the benchmark every alternative is measured against — not a recommendation to keep it.`,
            `এটি আপনার বর্তমান ${field.currentRotation.bn} চক্র। প্রতিটি বিকল্পের তুলনা এই মানদণ্ডের সাথে হয় — এটি ধরে রাখার সুপারিশ নয়।`,
          ),
          L(
            `The field has ${diagnostics.bareMonths.length} bare/low-cover months, a ${diagnostics.waterDeficitMm} mm seasonal water deficit, and ${diagnostics.heatStressMonths.length} heat-stress months in the latest year.`,
            `জমিতে ${diagnostics.bareMonths.length} মাস কম-আচ্ছাদিত/খোলা, ${diagnostics.waterDeficitMm} মিমি মৌসুমি পানির ঘাটতি এবং সর্বশেষ বছরে ${diagnostics.heatStressMonths.length} মাস তাপ-চাপ আছে।`,
          ),
        ]
      : template.archetype === 'water'
        ? [
            L(
              `Your priorities put ${priorities.water}% weight on water. This rotation removes the dry-season Boro pump and cuts irrigation from about ${baselineMetrics.irrigationEvents} to ${metrics.irrigationEvents} events.`,
              `আপনার অগ্রাধিকারে পানির ওজন ${priorities.water}%। এই চক্র শুষ্ক মৌসুমের বোরো পাম্প বাদ দিয়ে সেচ ${baselineMetrics.irrigationEvents} থেকে ${metrics.irrigationEvents} বারে নামায়।`,
            ),
            L(
              `The latest year shows a ${diagnostics.waterDeficitMm} mm ET–rainfall deficit${scenario.rainfallDeltaPct !== 0 ? ` under a ${scenario.rainfallDeltaPct}% rainfall stress test` : ''}. Mustard and mung use residual moisture plus ${metrics.irrigationEvents} targeted waterings.`,
              `সর্বশেষ বছরে ET–বৃষ্টির ঘাটতি ${diagnostics.waterDeficitMm} মিমি${scenario.rainfallDeltaPct !== 0 ? ` (${scenario.rainfallDeltaPct}% বৃষ্টি-ঝুঁকি পরীক্ষায়)` : ''}। সরিষা ও মুগ অবশিষ্ট আর্দ্রতা এবং ${metrics.irrigationEvents} বার লক্ষ্যযুক্ত সেচে চলে।`,
            ),
          ]
        : template.archetype === 'soil'
          ? [
              L(
                `NDVI fell below 0.30 for ${diagnostics.bareMonths.length} months (${diagnostics.bareWindow.en}) with ${field.organicMatterPct}% organic matter and pH ${field.pH}. The sequence keeps living roots and adds a legume plus a sesbania cover.`,
                `NDVI ${diagnostics.bareMonths.length} মাস ০.৩০-এর নিচে ছিল (${diagnostics.bareWindow.bn}), জৈব পদার্থ ${field.organicMatterPct}% ও pH ${field.pH}। এই ধারায় সারা বছর শিকড় থাকে এবং ডাল + সেসবানিয়া কভার যোগ হয়।`,
              ),
              L(
                `Your soil priority is ${priorities.soil}% and erosion priority is ${priorities.erosion}%. This is the only option that directly targets both organic matter and the ${field.slopePct}% slope erosion risk.`,
                `আপনার মাটি অগ্রাধিকার ${priorities.soil}% এবং ক্ষয় অগ্রাধিকার ${priorities.erosion}%। ${field.slopePct}% ঢালের ক্ষয় ও জৈব পদার্থ—দুটোই সরাসরি লক্ষ্য করে এমন একমাত্র বিকল্প এটি।`,
              ),
            ]
          : template.archetype === 'market'
            ? [
                L(
                  `Your income priority is ${priorities.income}%, and market access is set to ${constraints.marketAccess}. A mustard–mung–vegetable sequence targets a higher cash margin than the rice baseline.`,
                  `আপনার আয়ের অগ্রাধিকার ${priorities.income}%, বাজারে প্রবেশ ${constraints.marketAccess}। সরিষা–মুগ–সবজি ধারা ধানের তুলনায় বেশি নগদ মার্জিন লক্ষ্য করে।`,
                ),
                L(
                  `The trade-off is real: water demand rises to ${metrics.waterDemandMm} mm and the vegetable crop needs a confirmed buyer before planting.`,
                  `ঝুঁকি বাস্তব: পানির চাহিদা ${metrics.waterDemandMm} মিমি-তে ওঠে এবং সবজির জন্য বপনের আগে নিশ্চিত ক্রেতা দরকার।`,
                ),
              ]
            : [
                L(
                  `Your forage priority is ${priorities.forage}%. Dairy and livestock households can capture value from a maize–cowpea–berseem sequence while still adding legume nitrogen.`,
                  `আপনার গোখাদ্য অগ্রাধিকার ${priorities.forage}%। দুধ ও পশুপালনকারী পরিবার ভুট্টা–বরবটি–বারসিম ধারায় মূল্য পেতে পারে, সাথে ডালের নাইট্রোজেনও যোগ হয়।`,
                ),
                L(
                  `This option is only practical with a nearby feed buyer, storage and reliable winter irrigation; the tool flags those checks below.`,
                  `কাছাকাছি গোখাদ্য ক্রেতা, সংরক্ষণ ও নির্ভরযোগ্য শীতকালীন সেচ থাকলেই এই বিকল্প বাস্তবসম্মত; নিচে সেই যাচাইগুলো দেখানো হয়েছে।`,
                ),
              ];

    const evidence: Localized[] = [
      L(
        `Landsat/MODIS NDVI averaged ${diagnostics.meanNdvi.toFixed(2)} and stayed below 0.30 in ${diagnostics.bareMonths.length} months (${diagnostics.bareWindow.en}). Optical coverage: ${diagnostics.opticalCoveragePct}%.`,
        `ল্যান্ডস্যাট/মডিস NDVI গড় ${diagnostics.meanNdvi.toFixed(2)} এবং ${diagnostics.bareMonths.length} মাস ০.৩০-এর নিচে (${diagnostics.bareWindow.bn})। অপটিক্যাল কভারেজ: ${diagnostics.opticalCoveragePct}%।`,
      ),
      L(
        `SMAP root-zone moisture bottomed at ${diagnostics.minSmapRoot.toFixed(2)} m³/m³; ${diagnostics.moistureStressMonths.length} months were below 0.18 (9 km downscaled, moderate confidence).`,
        `SMAP রুট-জোন আর্দ্রতা সর্বনিম্ন ${diagnostics.minSmapRoot.toFixed(2)} m³/m³; ${diagnostics.moistureStressMonths.length} মাস ০.১৮-এর নিচে (৯ কিমি ডাউনস্কেল, মাঝারি আস্থা)।`,
      ),
      L(
        `ECOSTRESS ESI fell below 0.42 in ${diagnostics.heatStressMonths.length} heat-stress months; peak LST reached ${diagnostics.peakLstC.toFixed(1)}°C.`,
        `ECOSTRESS ESI ${diagnostics.heatStressMonths.length} মাসে ০.৪২-এর নিচে; সর্বোচ্চ LST ${diagnostics.peakLstC.toFixed(1)}°C।`,
      ),
      L(
        `GRACE-FO shows a regional water-storage trend of ${diagnostics.graceTrendCmYr.toFixed(1)} cm/year. This is aquifer context at ~300 km, not a field measurement.`,
        `GRACE-FO আঞ্চলিক পানি-ভাণ্ডারের প্রবণতা ${diagnostics.graceTrendCmYr.toFixed(1)} সেমি/বছর। এটি ~৩০০ কিমি রেজোলিউশনের জলধারা প্রেক্ষাপট, মাঠের পরিমাপ নয়।`,
      ),
      L(
        `GPM/POWER rainfall was ${fmt(diagnostics.annualRainMm)} mm this year; the ET–rainfall deficit reached ${fmt(diagnostics.waterDeficitMm)} mm.`,
        `GPM/POWER বৃষ্টি এ বছর ${fmt(diagnostics.annualRainMm)} মিমি; ET–বৃষ্টির ঘাটতি ${fmt(diagnostics.waterDeficitMm)} মিমি।`,
      ),
      L(
        `SRTM slope is ${field.slopePct}% and the bare/low-cover window is ${diagnostics.bareWindow.en}; the field erosion score is ${diagnostics.erosionRisk}/100.`,
        `SRTM ঢাল ${field.slopePct}% এবং খোলা/কম-আচ্ছাদনের সময় ${diagnostics.bareWindow.bn}; মাঠের ক্ষয় স্কোর ${diagnostics.erosionRisk}/১০০।`,
      ),
    ];

    const benefits: Localized[] = isBaseline
      ? [
          L(
            'No rotation change or new seed purchase is required; existing equipment and market relationships stay familiar.',
            'ফসল চক্র বদলাতে বা নতুন বীজ কিনতে হয় না; বিদ্যমান যন্ত্রপাতি ও বাজারের সম্পর্ক অপরিবর্তিত থাকে।',
          ),
          L(
            'Predictable household rice supply if water and yield hold — but the simulated water and erosion burden is the highest of all options.',
            'পানি ও ফলন ঠিক থাকলে পরিবারের ধান সরবরাহ অনুমানযোগ্য — তবে পানি ও ক্ষয়ের চাপ সব বিকল্পের মধ্যে সর্বোচ্চ।',
          ),
        ]
      : [
          L(
            `Saves about ${fmt(metrics.waterSavedLPerAcre / 100000, 1)} lakh litres per acre (${metrics.waterSavedPct}% less pumped water).`,
            `প্রতি একরে প্রায় ${fmt(metrics.waterSavedLPerAcre / 100000, 1)} লাখ লিটার পানি বাঁচে (${metrics.waterSavedPct}% কম পাম্প পানি)।`,
          ),
          L(
            `Cuts estimated pump cost by Tk ${fmt(metrics.costSavedTk)} per acre.`,
            `প্রতি একরে আনুমানিক পাম্প খরচ Tk ${fmt(metrics.costSavedTk)} কমে।`,
          ),
          L(
            metrics.nitrogenCreditKgAcre > 0
              ? `Adds a nitrogen credit of about ${metrics.nitrogenCreditKgAcre} kg N/acre, reducing next-season urea need.`
              : 'No simulated nitrogen credit; this is a benchmark rice rotation.',
            metrics.nitrogenCreditKgAcre > 0
              ? `প্রতি একরে প্রায় ${metrics.nitrogenCreditKgAcre} কেজি N যোগ হয়, পরের মৌসুমে ইউরিয়ার চাহিদা কমে।`
              : 'সিমুলেটেড নাইট্রোজেন ক্রেডিট নেই; এটি মানদণ্ড ধান চক্র।',
          ),
          L(
            `Lowers simulated erosion risk by ${metrics.erosionReductionPct}% and raises expected margin to Tk ${fmt(metrics.expectedMarginTkAcre)}/acre (±${uncertainty.marginPct}%).`,
            `সিমুলেটেড ক্ষয় ঝুঁকি ${metrics.erosionReductionPct}% কমে এবং সম্ভাব্য মার্জিন Tk ${fmt(metrics.expectedMarginTkAcre)}/একর হয় (±${uncertainty.marginPct}%)।`,
          ),
          L(
            `Resilience score ${metrics.resilienceScore}/100 and yield-stability score ${metrics.yieldStabilityScore}/100 under the current stress test.`,
            `বর্তমান ঝুঁকি পরীক্ষায় সহনশীলতা ${metrics.resilienceScore}/১০০ এবং ফলন-স্থিতিশীলতা ${metrics.yieldStabilityScore}/১০০।`,
          ),
        ];

    const gaps: Localized[] = [
      L(
        `SMAP is 9 km and downscaled; within-field moisture can differ by ±0.04 m³/m³. Water savings are therefore expressed as ±${uncertainty.waterPct}%.`,
        `SMAP ৯ কিমি ও ডাউনস্কেল; মাঠের ভিতরে আর্দ্রতা ±০.০৪ m³/m³ আলাদা হতে পারে। তাই পানি সাশ্রয় ±${uncertainty.waterPct}% হিসেবে দেখানো হয়েছে।`,
      ),
      L(
        `GRACE-FO is ~300 km and cannot resolve your field; use the trend only as regional aquifer context.`,
        `GRACE-FO ~৩০০ কিমি এবং আপনার মাঠ আলাদা করতে পারে না; প্রবণতাটি শুধু আঞ্চলিক জলধারার প্রেক্ষাপট হিসেবে ব্যবহার করুন।`,
      ),
      L(
        'No subsurface salinity, nematode, soil-microbiome or actual farm-gate price data is included in this demo.',
        'এই ডেমোতে ভূগর্ভস্থ লবণাক্ততা, নেমাটোড, মাটির অণুজীব বা প্রকৃত ফার্ম-গেট দামের তথ্য নেই।',
      ),
      ...template.strategyGaps,
      L(
        `The climate stress test (${scenario.rainfallDeltaPct}% rain, ${scenario.tempDeltaC >= 0 ? '+' : ''}${scenario.tempDeltaC}°C) is a sensitivity exercise, not a seasonal forecast.`,
        `জলবায়ু ঝুঁকি পরীক্ষা (${scenario.rainfallDeltaPct}% বৃষ্টি, ${scenario.tempDeltaC >= 0 ? '+' : ''}${scenario.tempDeltaC}°C) একটি সংবেদনশীলতা বিশ্লেষণ, মৌসুমি পূর্বাভাস নয়।`,
      ),
    ];

    const validation: Localized[] = [
      ...template.validation,
      L(
        'Walk the field with the local extension officer (DAE / BMDA) before buying seed or changing the rotation.',
        'বীজ কেনা বা চক্র বদলানোর আগে স্থানীয় কৃষি সম্প্রসারণ কর্মকর্তা (DAE / BMDA)-এর সাথে জমি ঘুরে দেখুন।',
      ),
      L(
        `Confirm the ${field.acre.toFixed(2)}-acre plot’s irrigation and equipment plan with the farmer or sharecropper.`,
        `${field.acre.toFixed(2)} একর জমির সেচ ও যন্ত্রপাতির পরিকল্পনা কৃষক বা বর্গাচাষির সাথে নিশ্চিত করুন।`,
      ),
    ];

    const explain: Explainability = { why, evidence, benefits, gaps, validation };

    return {
      id: template.id,
      kind: template.kind,
      archetype: template.archetype,
      name: template.name,
      tagline: template.tagline,
      sequence: template.sequence,
      mechanisms: template.mechanisms,
      metrics,
      uncertainty,
      score,
      feasibilityFlags: flags,
      explain,
      confidencePct,
    };
  });

  const baseline = strategies.find((s) => s.kind === 'baseline')!;
  const alternatives = strategies
    .filter((s) => s.kind === 'alternative')
    .sort((a, b) => b.score - a.score);
  const recommendedId = alternatives[0]?.id ?? baseline.id;

  return {
    field,
    diagnostics,
    strategies: [baseline, ...alternatives],
    recommendedId,
    scenario,
    priorities,
    constraints,
    confidencePct: diagnostics.confidencePct,
  };
}

export function formatVolume(liters: number, lang: 'en' | 'bn'): string {
  const digits = lang === 'bn' ? ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] : null;
  const convert = (s: string) =>
    digits ? s.replace(/[0-9]/g, (d) => digits[Number(d)] ?? d) : s;

  if (liters >= 100000) {
    const lakh = liters / 100000;
    return `${convert(lakh % 1 === 0 ? String(lakh) : lakh.toFixed(1))} ${lang === 'bn' ? 'লাখ লিটার' : 'lakh L'}`;
  }
  return `${convert(fmt(Math.round(liters)))} ${lang === 'bn' ? 'লিটার' : 'L'}`;
}

export function formatTk(amount: number, lang: 'en' | 'bn'): string {
  const digits = lang === 'bn' ? ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] : null;
  const s = fmt(Math.round(amount)).replace(/[0-9]/g, (d) =>
    digits ? digits[Number(d)] ?? d : d,
  );
  return `Tk ${s}`;
}

export function scoreLabel(score: number, lang: 'en' | 'bn'): string {
  if (score >= 75) return lang === 'bn' ? 'শক্তিশালী মিল' : 'Strong fit';
  if (score >= 60) return lang === 'bn' ? 'ভালো মিল' : 'Good fit';
  if (score >= 45) return lang === 'bn' ? 'মাঝারি মিল' : 'Moderate fit';
  return lang === 'bn' ? 'কম মিল' : 'Weak fit';
}
