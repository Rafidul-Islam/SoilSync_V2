// Representative field samples for the interactive demo.
//
// These are *pre-computed sample datasets*, not live observations. Seasonal
// baselines are anchored to:
//   • NASA POWER AG climatology 2001–2020 (rainfall/temperature) for the
//     Tanore, Godagari and Niamatpur 0.5° grid cells.
//   • Published dry-season SMAP / ECOSTRESS / Landsat ranges for Barind.
//   • SRDI Barind soil profiles and BMDA groundwater reporting.
//
// A deterministic generator adds year-to-year variability so the time scrubber
// and scenario lab behave like a real 2019–2025 record. Swap this module for
// `src/services/nasaClient.ts` when live Earthdata credentials are available.

import {
  IndicatorMeta,
  Localized,
  MapPoint,
  MonthlyObservation,
  SampleField,
  VulnerabilityZone,
} from '../types';

export const SAMPLE_YEARS = [2019, 2020, 2021, 2022, 2023, 2024, 2025] as const;

export const MONTH_LABELS: Localized[] = [
  { en: 'Jan', bn: 'জানু' },
  { en: 'Feb', bn: 'ফেব' },
  { en: 'Mar', bn: 'মার্চ' },
  { en: 'Apr', bn: 'এপ্রি' },
  { en: 'May', bn: 'মে' },
  { en: 'Jun', bn: 'জুন' },
  { en: 'Jul', bn: 'জুলা' },
  { en: 'Aug', bn: 'আগ' },
  { en: 'Sep', bn: 'সেপ' },
  { en: 'Oct', bn: 'অক্টো' },
  { en: 'Nov', bn: 'নভে' },
  { en: 'Dec', bn: 'ডিসে' },
];

const RAIN_FACTOR: Record<number, number> = {
  2019: 1.0,
  2020: 1.14,
  2021: 0.93,
  2022: 0.88,
  2023: 0.76,
  2024: 0.84,
  2025: 1.03,
};

const HEAT_ANOMALY: Record<number, number> = {
  2019: 0.1,
  2020: 0.3,
  2021: 0.2,
  2022: 0.5,
  2023: 0.72,
  2024: 0.95,
  2025: 0.45,
};

/** Small deterministic PRNG so every reload shows the same sample record. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function round(v: number, digits = 3) {
  const p = 10 ** digits;
  return Math.round(v * p) / p;
}

function circDistance(a: number, b: number) {
  const d = Math.abs(a - b);
  return Math.min(d, 12 - d);
}

interface CropPeak {
  month: number;
  amplitude: number;
  width: number;
}

interface FieldRecipe {
  id: string;
  seed: number;
  name: Localized;
  district: Localized;
  lat: number;
  lng: number;
  acre: number;
  soil: Localized;
  soilClass: string;
  texture: Localized;
  pH: number;
  organicMatterPct: number;
  slopePct: number;
  annualRainfallMm: number;
  groundwaterTrendMPerYear: number;
  graceTrendCmYr: number;
  currentRotation: Localized;
  irrigation: 'full' | 'limited' | 'rainfed';
  boundary: MapPoint[];
  zones: VulnerabilityZone[];
  precipDaily: number[];
  tmax: number[];
  tmin: number[];
  etBase: number[];
  ndviBase: number;
  peaks: CropPeak[];
  tempOffset?: number;
  coldSnap?: boolean;
}

const PRECIP_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const DAMPER: Localized = {
  en: 'Low-lying frost pocket · POWER Tmin cold snaps',
  bn: 'নিচু হিম-পকেট · POWER সর্বনিম্ন তাপমাত্রার ঠান্ডা ঝাপটা',
};

const EROSION_DRIVER: Localized = {
  en: 'Bare-soil window · SRTM slope · intense GPM storms',
  bn: 'খোলা মাটির সময় · SRTM ঢাল · তীব্র GPM বৃষ্টি',
};

function zonesFor(prefix: string, values: {
  moisture: number;
  heat: number;
  erosion: number;
  frost: number;
}): VulnerabilityZone[] {
  return [
    {
      id: `${prefix}-moisture`,
      type: 'moisture',
      label: { en: 'Root-zone moisture deficit', bn: 'রুট-জোন আর্দ্রতার ঘাটতি' },
      points: [
        { x: 30, y: 37 },
        { x: 54, y: 32 },
        { x: 63, y: 48 },
        { x: 54, y: 63 },
        { x: 34, y: 61 },
        { x: 25, y: 48 },
      ],
      severity: values.moisture,
      driver: {
        en: 'Low SMAP root-zone moisture + high pre-monsoon ET',
        bn: 'কম SMAP রুট-জোন আর্দ্রতা + প্রাক-বর্ষায় উচ্চ বাষ্পীভবন',
      },
    },
    {
      id: `${prefix}-heat`,
      type: 'heat',
      label: { en: 'Heat / ET stress hotspot', bn: 'তাপ ও বাষ্পীভবন চাপ' },
      points: [
        { x: 55, y: 24 },
        { x: 77, y: 28 },
        { x: 81, y: 45 },
        { x: 61, y: 44 },
        { x: 53, y: 34 },
      ],
      severity: values.heat,
      driver: {
        en: 'ECOSTRESS LST + ESI stress in the pre-monsoon window',
        bn: 'প্রাক-বর্ষায় ECOSTRESS LST + ESI চাপ',
      },
    },
    {
      id: `${prefix}-erosion`,
      type: 'erosion',
      label: { en: 'Erosion / runoff risk', bn: 'ক্ষয় ও পানি-প্রবাহ ঝুঁকি' },
      points: [
        { x: 15, y: 52 },
        { x: 30, y: 51 },
        { x: 35, y: 71 },
        { x: 23, y: 81 },
        { x: 12, y: 66 },
      ],
      severity: values.erosion,
      driver: EROSION_DRIVER,
    },
    {
      id: `${prefix}-frost`,
      type: 'frost',
      label: { en: 'Frost pocket', bn: 'হিম-পকেট' },
      points: [
        { x: 54, y: 66 },
        { x: 66, y: 64 },
        { x: 71, y: 76 },
        { x: 60, y: 82 },
        { x: 52, y: 76 },
      ],
      severity: values.frost,
      driver: DAMPER,
    },
  ];
}

const RECIPES: FieldRecipe[] = [
  {
    id: 'tanore',
    seed: 20260101,
    name: { en: 'Tanore field', bn: 'তানোর জমি' },
    district: { en: 'Rajshahi', bn: 'রাজশাহী' },
    lat: 24.6,
    lng: 88.58,
    acre: 1.25,
    soil: { en: 'Hard red clay (Grey Terrace)', bn: 'শক্ত লাল কাদা (ধূসর সোপান)' },
    soilClass: 'BARC AEZ-25 · Grey terrace',
    texture: { en: 'Clay loam', bn: 'কাদা-দোআঁশ' },
    pH: 5.8,
    organicMatterPct: 0.9,
    slopePct: 3.5,
    annualRainfallMm: 1394,
    groundwaterTrendMPerYear: -1.2,
    graceTrendCmYr: -2.2,
    currentRotation: { en: 'Aman–fallow–Boro', bn: 'আমন–পতিত–বোরো' },
    irrigation: 'limited',
    boundary: [
      { x: 16, y: 28 },
      { x: 67, y: 18 },
      { x: 84, y: 50 },
      { x: 72, y: 81 },
      { x: 28, y: 86 },
      { x: 11, y: 60 },
    ],
    zones: zonesFor('tanore', { moisture: 0.82, heat: 0.74, erosion: 0.66, frost: 0.12 }),
    precipDaily: [0.25, 0.41, 0.85, 2.67, 5.09, 7.46, 9.21, 7.45, 7.37, 4.41, 0.3, 0.2],
    tmax: [25.5, 29.5, 34.5, 38.0, 36.5, 34.0, 32.0, 31.8, 32.5, 31.5, 29.0, 26.0],
    tmin: [11.2, 14.0, 19.0, 23.6, 25.0, 26.0, 26.1, 26.0, 25.5, 22.8, 17.2, 12.8],
    etBase: [58, 72, 108, 142, 158, 132, 124, 118, 108, 92, 68, 55],
    ndviBase: 0.12,
    peaks: [
      { month: 2.5, amplitude: 0.46, width: 1.3 },
      { month: 9.3, amplitude: 0.55, width: 1.6 },
    ],
  },
  {
    id: 'godagari',
    seed: 20260202,
    name: { en: 'Godagari field', bn: 'গোদাগাড়ী জমি' },
    district: { en: 'Rajshahi', bn: 'রাজশাহী' },
    lat: 24.46,
    lng: 88.33,
    acre: 2.0,
    soil: { en: 'Red-grey clay loam', bn: 'লাল-ধূসর কাদা-দোআঁশ' },
    soilClass: 'BARC AEZ-25 · Grey terrace',
    texture: { en: 'Sandy clay loam', bn: 'বালি-কাদা-দোআঁশ' },
    pH: 6.0,
    organicMatterPct: 1.1,
    slopePct: 5.8,
    annualRainfallMm: 1270,
    groundwaterTrendMPerYear: -1.4,
    graceTrendCmYr: -2.6,
    currentRotation: { en: 'Aman–lentil–fallow', bn: 'আমন–মসুর–পতিত' },
    irrigation: 'limited',
    boundary: [
      { x: 14, y: 32 },
      { x: 58, y: 20 },
      { x: 87, y: 42 },
      { x: 80, y: 76 },
      { x: 42, y: 88 },
      { x: 12, y: 68 },
    ],
    zones: zonesFor('godagari', { moisture: 0.64, heat: 0.69, erosion: 0.84, frost: 0.22 }),
    precipDaily: [0.24, 0.38, 0.71, 2.15, 4.35, 6.6, 8.6, 7.1, 7.18, 3.8, 0.25, 0.16],
    tmax: [25.8, 29.8, 35.0, 38.6, 37.0, 34.3, 32.2, 32.0, 32.8, 31.8, 29.4, 26.3],
    tmin: [10.8, 13.7, 18.9, 23.5, 25.1, 26.1, 26.2, 26.0, 25.4, 22.6, 16.9, 12.4],
    etBase: [61, 76, 112, 148, 162, 136, 127, 120, 111, 95, 71, 58],
    ndviBase: 0.12,
    peaks: [
      { month: 1.8, amplitude: 0.25, width: 1.25 },
      { month: 9.0, amplitude: 0.52, width: 1.8 },
    ],
  },
  {
    id: 'niamatpur',
    seed: 20260303,
    name: { en: 'Niamatpur field', bn: 'নিয়ামতপুর জমি' },
    district: { en: 'Naogaon', bn: 'নওগাঁ' },
    lat: 24.85,
    lng: 88.54,
    acre: 0.8,
    soil: { en: 'Hard terrace clay', bn: 'শক্ত সোপান কাদা' },
    soilClass: 'BARC AEZ-25 · Grey terrace',
    texture: { en: 'Silty clay', bn: 'পলি-কাদা' },
    pH: 5.6,
    organicMatterPct: 0.8,
    slopePct: 2.2,
    annualRainfallMm: 1456,
    groundwaterTrendMPerYear: -1.0,
    graceTrendCmYr: -1.9,
    currentRotation: { en: 'Aman–fallow–Boro', bn: 'আমন–পতিত–বোরো' },
    irrigation: 'limited',
    boundary: [
      { x: 18, y: 26 },
      { x: 62, y: 22 },
      { x: 86, y: 46 },
      { x: 74, y: 79 },
      { x: 34, y: 86 },
      { x: 12, y: 58 },
    ],
    zones: zonesFor('niamatpur', { moisture: 0.86, heat: 0.7, erosion: 0.56, frost: 0.1 }),
    precipDaily: [0.23, 0.38, 0.76, 2.72, 5.35, 7.95, 9.66, 7.98, 7.92, 4.36, 0.22, 0.13],
    tmax: [25.1, 29.1, 34.0, 37.5, 36.1, 33.6, 31.8, 31.5, 32.1, 31.2, 28.6, 25.6],
    tmin: [10.9, 13.5, 18.5, 23.1, 24.7, 25.7, 25.9, 25.7, 25.1, 22.3, 16.8, 12.3],
    etBase: [56, 70, 105, 140, 156, 130, 122, 116, 106, 90, 66, 53],
    ndviBase: 0.12,
    peaks: [
      { month: 2.3, amplitude: 0.43, width: 1.35 },
      { month: 9.1, amplitude: 0.53, width: 1.6 },
    ],
  },
  {
    id: 'nachole',
    seed: 20260404,
    name: { en: 'Nachole field', bn: 'নাচোল জমি' },
    district: { en: 'Chapainawabganj', bn: 'চাঁপাইনবাবগঞ্জ' },
    lat: 24.72,
    lng: 88.42,
    acre: 1.0,
    soil: { en: 'Highland Barind clay', bn: 'উঁচু বরেন্দ্র কাদা' },
    soilClass: 'BARC AEZ-25 · Grey terrace',
    texture: { en: 'Clay', bn: 'কাদা' },
    pH: 5.7,
    organicMatterPct: 0.85,
    slopePct: 4.4,
    annualRainfallMm: 1270,
    groundwaterTrendMPerYear: -1.35,
    graceTrendCmYr: -2.5,
    currentRotation: { en: 'Aman–fallow–Boro', bn: 'আমন–পতিত–বোরো' },
    irrigation: 'limited',
    boundary: [
      { x: 14, y: 30 },
      { x: 60, y: 20 },
      { x: 85, y: 44 },
      { x: 78, y: 78 },
      { x: 38, y: 87 },
      { x: 11, y: 64 },
    ],
    zones: zonesFor('nachole', { moisture: 0.8, heat: 0.76, erosion: 0.7, frost: 0.18 }),
    precipDaily: [0.24, 0.38, 0.71, 2.15, 4.35, 6.6, 8.6, 7.1, 7.18, 3.8, 0.25, 0.16],
    tmax: [25.7, 29.9, 35.0, 38.4, 36.8, 34.1, 32.1, 31.9, 32.6, 31.7, 29.2, 26.2],
    tmin: [11.2, 14.0, 19.0, 23.6, 25.0, 26.0, 26.1, 26.0, 25.5, 22.8, 17.2, 12.8],
    etBase: [60, 74, 110, 146, 160, 134, 126, 119, 109, 94, 70, 57],
    ndviBase: 0.12,
    peaks: [
      { month: 2.4, amplitude: 0.45, width: 1.35 },
      { month: 9.2, amplitude: 0.54, width: 1.6 },
    ],
    coldSnap: true,
  },
];

function buildSeries(recipe: FieldRecipe): MonthlyObservation[] {
  const rng = mulberry32(recipe.seed);
  const observations: MonthlyObservation[] = [];

  for (let yi = 0; yi < SAMPLE_YEARS.length; yi++) {
    const year = SAMPLE_YEARS[yi];
    const rainFactor = RAIN_FACTOR[year] ?? 1;
    const heat = HEAT_ANOMALY[year] ?? 0.3;

    let previousSurface: number | null = null;
    let previousRoot: number | null = null;

    for (let month = 1; month <= 12; month++) {
      const days = PRECIP_DAYS[month - 1];
      const rainBase = recipe.precipDaily[month - 1] * days;
      const rainNoise = 1 + (rng() - 0.5) * 0.16;
      const precipMm = Math.max(0, rainBase * rainFactor * rainNoise);

      const cold = recipe.coldSnap && year === 2023 && month === 1 ? -2.6 : 0;
      const tmaxC = recipe.tmax[month - 1] + heat + (rng() - 0.5) * 1.4;
      const tminC = recipe.tmin[month - 1] + heat * 0.55 + cold + (rng() - 0.5) * 1.1;

      const etNoise = 1 + (rng() - 0.5) * 0.07;
      const etMm = Math.max(
        35,
        recipe.etBase[month - 1] * (1 + (1 - rainFactor) * 0.045) * etNoise,
      );

      const wetness = clamp(precipMm / 235, 0, 1);
      const surfaceRaw =
        0.095 +
        0.205 * wetness -
        heat * 0.012 +
        (rng() - 0.5) * 0.018;
      const smapSurface = clamp(surfaceRaw, 0.065, 0.38);

      const rootRaw =
        previousRoot === null
          ? smapSurface + 0.025
          : 0.58 * (previousRoot + smapSurface) / 2 + 0.42 * smapSurface + 0.02;
      const smapRoot = clamp(rootRaw, 0.075, 0.39);
      previousSurface = smapSurface;
      previousRoot = smapRoot;

      const esi = clamp(
        0.27 +
          0.54 * wetness -
          heat * 0.052 +
          (smapRoot - 0.18) * 0.42 +
          (rng() - 0.5) * 0.07,
        0.1,
        0.94,
      );

      const lstC = clamp(
        tmaxC + 3.8 + heat * 0.65 + (1 - wetness) * 2.2 + (rng() - 0.5) * 1.1,
        15,
        46,
      );

      let ndvi = recipe.ndviBase;
      for (const peak of recipe.peaks) {
        const d = circDistance(month, peak.month);
        ndvi += peak.amplitude * Math.exp(-0.5 * (d / peak.width) ** 2);
      }
      ndvi *= 0.84 + 0.2 * clamp(wetness + 0.18, 0, 1);
      ndvi = clamp(ndvi - Math.max(0, heat - 0.45) * 0.035 + (rng() - 0.5) * 0.028, 0.08, 0.9);
      const evi = clamp(ndvi * 0.82 + (rng() - 0.5) * 0.025, 0.05, 0.82);

      const frostRiskDays =
        tminC < 6.5 ? Math.max(0, Math.round((6.5 - tminC) * 1.8)) : 0;

      const opticalCoverage = clamp(0.96 - 0.42 * wetness + (rng() - 0.5) * 0.04, 0.46, 0.99);
      const smapQuality = clamp(0.94 - 0.12 * wetness - (rng() - 0.5) * 0.04, 0.7, 0.98);

      const yearOffset = yi + (month - 1) / 12;
      const graceTwsaCm = round(
        -38 - yearOffset * Math.abs(recipe.graceTrendCmYr) + 3.1 * Math.cos((2 * Math.PI * (month - 8)) / 12),
        2,
      );

      observations.push({
        key: `${year}-${String(month).padStart(2, '0')}`,
        year,
        month,
        ndvi: round(ndvi),
        evi: round(evi),
        smapSurface: round(smapSurface),
        smapRoot: round(smapRoot),
        graceTwsaCm,
        graceTrendCmYr: recipe.graceTrendCmYr,
        esi: round(esi),
        lstC: round(lstC, 1),
        etMm: round(etMm, 1),
        precipMm: round(precipMm, 1),
        tmaxC: round(tmaxC, 1),
        tminC: round(tminC, 1),
        frostRiskDays,
        solarMj: round(14 + 7 * Math.sin((2 * Math.PI * (month - 3.5)) / 12) + (rng() - 0.5), 2),
        opticalCoverage: round(opticalCoverage),
        smapQuality: round(smapQuality),
      });
    }
  }

  return observations;
}

const FACTORY_PROVENANCE: Localized = {
  en: 'Representative sample · anchored to NASA POWER 2001–2020 climatology and published SMAP / ECOSTRESS / Landsat ranges. Not a live field observation.',
  bn: 'প্রতিনিধিত্বমূলক নমুনা · NASA POWER ২০০১–২০২০ জলবায়ু এবং প্রকাশিত SMAP / ECOSTRESS / ল্যান্ডস্যাট সীমার ভিত্তিতে। লাইভ মাঠ পর্যবেক্ষণ নয়।',
};

export const SAMPLE_FIELDS: SampleField[] = RECIPES.map((recipe) => ({
  id: recipe.id,
  name: recipe.name,
  district: recipe.district,
  lat: recipe.lat,
  lng: recipe.lng,
  acre: recipe.acre,
  soil: recipe.soil,
  soilClass: recipe.soilClass,
  texture: recipe.texture,
  pH: recipe.pH,
  organicMatterPct: recipe.organicMatterPct,
  slopePct: recipe.slopePct,
  annualRainfallMm: recipe.annualRainfallMm,
  groundwaterTrendMPerYear: recipe.groundwaterTrendMPerYear,
  currentRotation: recipe.currentRotation,
  irrigation: recipe.irrigation,
  boundary: recipe.boundary,
  zones: recipe.zones,
  series: buildSeries(recipe),
  provenance: FACTORY_PROVENANCE,
}));

export const DEFAULT_FIELD_ID = SAMPLE_FIELDS[0].id;

export function getSampleField(id: string): SampleField {
  return SAMPLE_FIELDS.find((f) => f.id === id) ?? SAMPLE_FIELDS[0];
}

export function seriesForYear(field: SampleField, year: number): MonthlyObservation[] {
  return field.series.filter((o) => o.year === year);
}

export function latestObservation(field: SampleField): MonthlyObservation {
  return field.series[field.series.length - 1];
}

// ---------------------------------------------------------------------------
// Indicator catalogue used by the confidence strip, glossary and source table.
// ---------------------------------------------------------------------------

export const INDICATORS: IndicatorMeta[] = [
  {
    id: 'ndvi',
    label: 'NDVI',
    labelBn: 'এনডিভিআই',
    source: 'Landsat 8/9 OLI · MODIS',
    resolution: '30 m Landsat · 250 m MODIS',
    cadence: '8–16 day composite',
    confidence: 0.83,
    unit: 'index 0–1',
    color: '#006a69',
    role: {
      en: 'Crop canopy greenness, emergence and bare-field windows.',
      bn: 'ফসলের সবুজতা, অঙ্কুরোদগম এবং খোলা মাটির সময়।',
    },
    caveat: {
      en: 'Monsoon cloud gaps can hide short fallow windows. We interpolate up to 16 days and flag optical coverage.',
      bn: 'বর্ষার মেঘের ফাঁকে короткие পতিত সময় লুকাতে পারে। ১৬ দিন পর্যন্ত ইন্টারপোলেট করা হয় এবং অপটিক্যাল কভারেজ দেখানো হয়।',
    },
  },
  {
    id: 'smap',
    label: 'SMAP soil moisture',
    labelBn: 'SMAP মাটির আর্দ্রতা',
    source: 'SMAP L3/L4 passive + root-zone product',
    resolution: '9 km native · downscaled to 1 km',
    cadence: '2–3 days',
    confidence: 0.58,
    unit: 'm³/m³',
    color: '#2f6f9f',
    role: {
      en: 'Surface and root-zone moisture availability for crop stress.',
      bn: 'ফসলের চাপের জন্য উপরিভাগ ও রুট-জোনের আর্দ্রতা।',
    },
    caveat: {
      en: 'Coarse footprint; downscaling uses terrain, NDVI and soil covariates. Within-field differences of ±0.04 m³/m³ remain plausible.',
      bn: 'স্থূল রেজোলিউশন; ডাউনস্কেলিংয়ে ভূ-প্রকৃতি, NDVI ও মাটি ব্যবহার হয়। মাঠের ভিতরে ±০.০৪ m³/m³ পার্থক্য থাকতে পারে।',
    },
  },
  {
    id: 'grace',
    label: 'GRACE-FO water storage',
    labelBn: 'GRACE-FO পানি ভাণ্ডার',
    source: 'GRACE / GRACE-FO mascon solution',
    resolution: '~300 km',
    cadence: 'monthly',
    confidence: 0.38,
    unit: 'cm anomaly; cm/year',
    color: '#566b7d',
    role: {
      en: 'Regional groundwater and total water-storage trend — context, not a field measurement.',
      bn: 'আঞ্চলিক ভূগর্ভস্থ ও মোট পানি-ভাণ্ডারের প্রবণতা — প্রেক্ষাপট, মাঠের পরিমাপ নয়।',
    },
    caveat: {
      en: 'Cannot resolve one field. Use only to describe the surrounding aquifer trend.',
      bn: 'একটি মাঠ আলাদা করে মাপা যায় না। শুধু আশপাশের জলধারার প্রবণতা বোঝাতে ব্যবহার্য।',
    },
  },
  {
    id: 'ecostress',
    label: 'ECOSTRESS ESI / LST',
    labelBn: 'ECOSTRESS ESI / LST',
    source: 'ECOSTRESS L2/L3 on ISS',
    resolution: '70 m',
    cadence: 'irregular overpass · 4-day repeat target',
    confidence: 0.78,
    unit: 'ESI 0–1 · LST °C',
    color: '#c28700',
    role: {
      en: 'Canopy heat and evaporative stress hotspots.',
      bn: 'ক্যানোপির তাপ ও বাষ্পীভবন চাপের হটস্পট।',
    },
    caveat: {
      en: 'Sparse overpasses and cloud screening reduce usable dates; ESI is composited over 4–8 weeks.',
      bn: 'বিরল ওভারপাস ও মেঘ-স্ক্রিনিং ব্যবহারযোগ্য তারিখ কমায়; ESI ৪–৮ সপ্তাহে কম্পোজিট করা হয়।',
    },
  },
  {
    id: 'gpm',
    label: 'GPM IMERG rainfall',
    labelBn: 'GPM IMERG বৃষ্টি',
    source: 'GPM IMERG Final Run · NASA POWER',
    resolution: '0.1° (~10 km)',
    cadence: '30 min → monthly',
    confidence: 0.72,
    unit: 'mm/month',
    color: '#0e7490',
    role: {
      en: 'Rainfall totals, dry spells and intense-storm exposure.',
      bn: 'বৃষ্টির মোট পরিমাণ, খরা এবং তীব্র ঝড়ের ঝুঁকি।',
    },
    caveat: {
      en: 'Satellite rainfall is less certain in convective storms and near the coast; local gauges can differ by 10–20%.',
      bn: 'সংবহনশীল ঝড়ে স্যাটেলাইট বৃষ্টি অনিশ্চিত; স্থানীয় গেজ ১০–২০% আলাদা হতে পারে।',
    },
  },
  {
    id: 'power',
    label: 'NASA POWER agro-climate',
    labelBn: 'NASA POWER কৃষি-জলবায়ু',
    source: 'NASA POWER AG API (MERRA-2)',
    resolution: '0.5° × 0.625°',
    cadence: 'daily → monthly',
    confidence: 0.8,
    unit: '°C · mm/day · MJ/m²',
    color: '#b45309',
    role: {
      en: 'Temperature extremes, rainfall climatology, solar radiation and frost-risk context.',
      bn: 'তাপমাত্রার চরম, বৃষ্টির জলবায়ু, সৌর বিকিরণ ও হিম-ঝুঁকির প্রেক্ষাপট।',
    },
    caveat: {
      en: 'Regional climatology, not a field sensor. Frost pockets can be colder than the grid mean.',
      bn: 'আঞ্চলিক জলবায়ু, মাঠের সেন্সর নয়। হিম-পকেট গ্রিড গড়ের চেয়ে ঠান্ডা হতে পারে।',
    },
  },
  {
    id: 'srtm',
    label: 'SRTM elevation & slope',
    labelBn: 'SRTM উচ্চতা ও ঢাল',
    source: 'SRTM 1-arc-second',
    resolution: '30 m',
    cadence: 'static',
    confidence: 0.9,
    unit: 'm · % slope',
    color: '#7c5c3b',
    role: {
      en: 'Slope, aspect and runoff/erosion potential.',
      bn: 'ঢাল, দিক এবং পানি-প্রবাহ/ক্ষয় সম্ভাবনা।',
    },
    caveat: {
      en: 'Bare-earth terrain only; field bunds and micro-relief are not resolved.',
      bn: 'শুধু মাটির ভূ-প্রকৃতি; আইল ও ক্ষুদ্র উচ্চতা ধরা পড়ে না।',
    },
  },
  {
    id: 'gedi',
    label: 'GEDI canopy structure',
    labelBn: 'GEDI ক্যানোপি গঠন',
    source: 'GEDI L2A/L2B on ISS',
    resolution: '25 m footprints, sparse tracks',
    cadence: 'sample footprints, 2019–2023',
    confidence: 0.52,
    unit: 'canopy height · biomass',
    color: '#3f6f4f',
    role: {
      en: 'Vertical canopy and woody-biomass structure for cover and forage context.',
      bn: 'কভার ও গোখাদ্যের প্রেক্ষাপটে উল্লম্ব ক্যানোপি ও কাঠজাতীয় বায়োমাস গঠন।',
    },
    caveat: {
      en: 'Sparse sampling tracks and no recent wall-to-wall coverage. In this demo it is a contextual layer, not a field measurement.',
      bn: 'বিরল স্যাম্পলিং ট্র্যাক ও সম্প্রতি পূর্ণ-কভারেজ নেই। এই ডেমোতে এটি প্রেক্ষাপট স্তর, মাঠের পরিমাপ নয়।',
    },
  },
  {
    id: 'soil',
    label: 'Local soil profile',
    labelBn: 'স্থানীয় মাটির প্রোফাইল',
    source: 'SRDI Fertility Atlas 2020 · field sample',
    resolution: 'field / union-level',
    cadence: 'static + farmer sample',
    confidence: 0.75,
    unit: 'pH · % OM · texture',
    color: '#8a5a44',
    role: {
      en: 'pH, organic matter and texture constraints for rotation choice.',
      bn: 'ফসল চক্র নির্বাচনে pH, জৈব পদার্থ ও টেক্সচারের সীমা।',
    },
    caveat: {
      en: 'Demo values are representative. A lab test is required before lime or fertiliser decisions.',
      bn: 'ডেমো মান প্রতিনিধিত্বমূলক। চুন বা সার সিদ্ধান্তের আগে ল্যাব পরীক্ষা দরকার।',
    },
  },
];

export const SOURCE_LINKS = [
  { label: 'NASA POWER', url: 'https://power.larc.nasa.gov/' },
  { label: 'NASA SMAP', url: 'https://smap.jpl.nasa.gov/' },
  { label: 'NASA GRACE-FO', url: 'https://gracefo.jpl.nasa.gov/' },
  { label: 'NASA ECOSTRESS', url: 'https://ecostress.jpl.nasa.gov/' },
  { label: 'NASA GPM IMERG', url: 'https://gpm.nasa.gov/' },
  { label: 'NASA Landsat', url: 'https://landsat.gsfc.nasa.gov/' },
  { label: 'NASA SRTM', url: 'https://www2.jpl.nasa.gov/srtm/' },
  { label: 'NASA GEDI', url: 'https://gedi.umd.edu/' },
  { label: 'Earthdata / AppEEARS', url: 'https://appeears.earthdatacloud.nasa.gov/' },
];
