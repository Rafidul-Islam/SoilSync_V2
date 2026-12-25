import type { Localized } from '../types.js';

/**
 * Barind crop library for the season planner and the advisory engine.
 *
 * Every parameter is either taken from a knowledge-pack chunk (listed in
 * `evidenceIds`) or named in `estimates` as a SoilSync working value that
 * still needs agronomist review. The UI shows both.
 */

export type CropGroup = 'rice' | 'cereal' | 'pulse' | 'oilseed' | 'vegetable';
export type CropSeason = 'aman' | 'rabi' | 'boro' | 'kharif1';
export type Hazard = 'heat' | 'cold' | 'heavyRain' | 'dryspell' | 'blight';

export interface CropStage {
  id: string;
  label: Localized;
  /** Days after sowing / transplanting. */
  from: number;
  to: number;
  /** Hazards this stage is especially sensitive to. */
  sensitive: Hazard[];
}

export interface CropProfile {
  id: string;
  name: Localized;
  variety: Localized;
  group: CropGroup;
  season: CropSeason;
  /** Recommended sowing/transplanting window as MM-DD. */
  window: { start: string; end: string };
  /** Latest date it can still go in (MM-DD), often with a yield penalty. */
  lateLimit: string;
  durationDays: number;
  /** Net irrigation need relative to Boro (Boro = 1). 0 = rainfed in a normal year. */
  irrigationIndex: number;
  legume: boolean;
  /** Heat threshold that matters for this crop (°C, daily max), if any. */
  heatMaxC?: number;
  /** Cold threshold (°C, daily min), if any. */
  coldMinC?: number;
  stages: CropStage[];
  /** Does this crop suit the drought-prone High Barind without full irrigation? */
  barindFit: 'good' | 'irrigated-only' | 'caution';
  evidenceIds: string[];
  /** Parameters that are SoilSync working values, not stated by a source. */
  estimates: string[];
}

/** Boro net irrigation requirement, mm (Irrigation Science, 1985–2010 average). */
export const BORO_NET_IRRIGATION_MM = 676;

const L = (en: string, bn: string): Localized => ({ en, bn });

export const CROPS: CropProfile[] = [
  {
    id: 'aman-brri71',
    name: L('T. Aman (short)', 'রোপা আমন (স্বল্পমেয়াদি)'),
    variety: L('BRRI dhan71 / 56 / 57', 'ব্রি ধান৭১ / ৫৬ / ৫৭'),
    group: 'rice',
    season: 'aman',
    window: { start: '07-15', end: '08-10' },
    lateLimit: '08-15',
    durationDays: 115,
    irrigationIndex: 0.05,
    legume: false,
    heatMaxC: 35,
    stages: [
      { id: 'veg', label: L('Vegetative', 'কুশি গজানো'), from: 0, to: 60, sensitive: ['dryspell'] },
      { id: 'flower', label: L('Flowering', 'ফুল ফোটা'), from: 75, to: 95, sensitive: ['dryspell', 'heat'] },
      { id: 'ripen', label: L('Ripening', 'পাকা'), from: 95, to: 115, sensitive: ['heavyRain'] },
    ],
    barindFit: 'good',
    evidenceIds: ['brri71-short-drought', 'aman-drought-brri56-57', 'aman-replace-swarna'],
    estimates: ['transplanting window 15 Jul – 10 Aug (source tested 25 Jul – 14 Aug)', 'stage days', 'supplemental irrigation index'],
  },
  {
    id: 'aman-swarna',
    name: L('T. Aman (long)', 'রোপা আমন (দীর্ঘমেয়াদি)'),
    variety: L('Swarna', 'স্বর্ণা'),
    group: 'rice',
    season: 'aman',
    window: { start: '07-10', end: '08-05' },
    lateLimit: '08-15',
    durationDays: 140,
    irrigationIndex: 0.1,
    legume: false,
    heatMaxC: 35,
    stages: [
      { id: 'veg', label: L('Vegetative', 'কুশি গজানো'), from: 0, to: 80, sensitive: ['dryspell'] },
      { id: 'flower', label: L('Flowering', 'ফুল ফোটা'), from: 95, to: 115, sensitive: ['dryspell', 'heat'] },
      { id: 'ripen', label: L('Ripening', 'পাকা'), from: 115, to: 140, sensitive: ['dryspell', 'heavyRain'] },
    ],
    barindFit: 'caution',
    evidenceIds: ['aman-replace-swarna', 'aman-drought-brri56-57'],
    estimates: ['140-day duration', 'transplanting window', 'stage days', 'supplemental irrigation index'],
  },
  {
    id: 'boro',
    name: L('Boro rice', 'বোরো ধান'),
    variety: L('BRRI dhan28 / 29 / 92', 'ব্রি ধান২৮ / ২৯ / ৯২'),
    group: 'rice',
    season: 'boro',
    window: { start: '01-01', end: '01-31' },
    lateLimit: '02-10',
    durationDays: 140,
    irrigationIndex: 1,
    legume: false,
    heatMaxC: 35,
    coldMinC: 13,
    stages: [
      { id: 'establish', label: L('Establishment', 'চারা লাগানো'), from: 0, to: 30, sensitive: ['cold'] },
      { id: 'veg', label: L('Vegetative', 'কুশি গজানো'), from: 30, to: 75, sensitive: [] },
      { id: 'flower', label: L('Flowering', 'ফুল ফোটা'), from: 85, to: 105, sensitive: ['heat', 'cold'] },
      { id: 'ripen', label: L('Ripening', 'পাকা'), from: 105, to: 140, sensitive: ['heavyRain'] },
    ],
    barindFit: 'irrigated-only',
    evidenceIds: ['irrigation-need-by-crop', 'awd-brri-15cm', 'boro-seedbed-cold', 'rice-heat-flowering-35c', 'barind-groundwater-crisis-2025'],
    estimates: ['transplanting window January', '140-day field duration', 'stage days'],
  },
  {
    id: 'wheat',
    name: L('Wheat', 'গম'),
    variety: L('BARI Gom 33', 'বারি গম ৩৩'),
    group: 'cereal',
    season: 'rabi',
    window: { start: '11-15', end: '11-30' },
    lateLimit: '12-15',
    durationDays: 105,
    irrigationIndex: 0.5,
    legume: false,
    heatMaxC: 30,
    stages: [
      { id: 'veg', label: L('Vegetative', 'বাড়ন্ত'), from: 0, to: 55, sensitive: [] },
      { id: 'grain', label: L('Grain filling', 'দানা পুষ্ট'), from: 70, to: 100, sensitive: ['heat'] },
    ],
    barindFit: 'good',
    evidenceIds: ['wheat-sow-by-nov30', 'wheat-bari-gom33', 'irrigation-need-by-crop'],
    estimates: ['105-day duration', 'grain-filling heat threshold 30 °C', 'stage days'],
  },
  {
    id: 'maize',
    name: L('Maize (rabi)', 'ভুট্টা (রবি)'),
    variety: L('Hybrid (BARI Hybrid Maize-9 etc.)', 'হাইব্রিড (বারি হাইব্রিড ভুট্টা-৯ ইত্যাদি)'),
    group: 'cereal',
    season: 'rabi',
    window: { start: '11-05', end: '11-25' },
    lateLimit: '12-05',
    durationDays: 112,
    irrigationIndex: 0.5,
    legume: false,
    stages: [
      { id: 'veg', label: L('Vegetative', 'বাড়ন্ত'), from: 0, to: 60, sensitive: [] },
      { id: 'silk', label: L('Tasselling–silking', 'মোচা বের হওয়া'), from: 65, to: 85, sensitive: ['heat', 'dryspell'] },
    ],
    barindFit: 'good',
    evidenceIds: ['maize-sowing-window', 'maize-three-irrigations', 'irrigation-need-by-crop', 'barind-low-water-crops'],
    estimates: ['stage days'],
  },
  {
    id: 'lentil',
    name: L('Lentil', 'মসুর'),
    variety: L('BARI Masur-8', 'বারি মসুর-৮'),
    group: 'pulse',
    season: 'rabi',
    window: { start: '10-25', end: '11-15' },
    lateLimit: '12-07',
    durationDays: 115,
    irrigationIndex: 0.33,
    legume: true,
    stages: [
      { id: 'veg', label: L('Vegetative', 'বাড়ন্ত'), from: 0, to: 55, sensitive: [] },
      { id: 'pod', label: L('Flowering–pod', 'ফুল ও ফল'), from: 60, to: 95, sensitive: ['heat', 'blight'] },
    ],
    barindFit: 'good',
    evidenceIds: ['lentil-sowing-window', 'lentil-early-sowing-yield', 'irrigation-need-by-crop'],
    estimates: ['stage days', 'pod-stage sensitivity'],
  },
  {
    id: 'chickpea',
    name: L('Chickpea', 'ছোলা'),
    variety: L('BARI Chola (primed seed)', 'বারি ছোলা (ভেজানো বীজ)'),
    group: 'pulse',
    season: 'rabi',
    window: { start: '11-30', end: '12-10' },
    lateLimit: '12-20',
    durationDays: 110,
    irrigationIndex: 0,
    legume: true,
    stages: [
      { id: 'veg', label: L('Vegetative', 'বাড়ন্ত'), from: 0, to: 55, sensitive: [] },
      { id: 'pod', label: L('Pod filling', 'ফল পুষ্ট'), from: 65, to: 100, sensitive: ['heat', 'dryspell'] },
    ],
    barindFit: 'good',
    evidenceIds: ['chickpea-sowing-window', 'chickpea-barind-residual'],
    estimates: ['110-day duration', 'stage days'],
  },
  {
    id: 'mustard',
    name: L('Mustard', 'সরিষা'),
    variety: L('BARI Sarisha-14', 'বারি সরিষা-১৪'),
    group: 'oilseed',
    season: 'rabi',
    window: { start: '10-25', end: '11-15' },
    lateLimit: '11-30',
    durationDays: 78,
    irrigationIndex: 0.18,
    legume: false,
    stages: [
      { id: 'veg', label: L('Vegetative', 'বাড়ন্ত'), from: 0, to: 35, sensitive: [] },
      { id: 'flower', label: L('Flowering–pod', 'ফুল ও ফল'), from: 35, to: 65, sensitive: ['blight', 'heavyRain'] },
    ],
    barindFit: 'good',
    evidenceIds: ['mustard-sarisha14', 'aman-mustard-boro-pattern', 'irrigation-need-by-crop'],
    estimates: ['sowing window 25 Oct – 15 Nov', 'stage days'],
  },
  {
    id: 'potato',
    name: L('Potato', 'আলু'),
    variety: L('BARI Alu (Diamant etc.)', 'বারি আলু (ডায়মন্ট ইত্যাদি)'),
    group: 'vegetable',
    season: 'rabi',
    window: { start: '10-25', end: '11-15' },
    lateLimit: '11-30',
    durationDays: 105,
    irrigationIndex: 0.5,
    legume: false,
    coldMinC: 10,
    stages: [
      { id: 'canopy', label: L('Canopy', 'গাছ বাড়ন্ত'), from: 15, to: 60, sensitive: ['blight'] },
      { id: 'tuber', label: L('Tuber bulking', 'কন্দ বড় হওয়া'), from: 60, to: 95, sensitive: ['blight'] },
    ],
    barindFit: 'irrigated-only',
    evidenceIds: ['potato-planting-window', 'potato-late-blight-fog', 'irrigation-need-by-crop'],
    estimates: ['stage days', 'cold threshold 10 °C'],
  },
  {
    id: 'tomato',
    name: L('Tomato (winter)', 'টমেটো (শীতকালীন)'),
    variety: L('BARI Tomato-14 / 15', 'বারি টমেটো-১৪ / ১৫'),
    group: 'vegetable',
    season: 'rabi',
    window: { start: '10-20', end: '11-10' },
    lateLimit: '11-30',
    durationDays: 140,
    irrigationIndex: 0.5,
    legume: false,
    heatMaxC: 32,
    coldMinC: 6,
    stages: [
      { id: 'veg', label: L('Vegetative', 'বাড়ন্ত'), from: 0, to: 45, sensitive: ['blight'] },
      { id: 'fruit', label: L('Flowering–fruit set', 'ফুল ও ফল ধরা'), from: 45, to: 110, sensitive: ['heat', 'cold', 'blight'] },
    ],
    barindFit: 'irrigated-only',
    evidenceIds: ['tomato-planting-heat', 'tomato-cold-northwest', 'potato-late-blight-fog', 'irrigation-need-by-crop'],
    estimates: ['planting window 20 Oct – 10 Nov', 'stage days'],
  },
  {
    id: 'mungbean',
    name: L('Mungbean (summer)', 'মুগ (গ্রীষ্মকালীন)'),
    variety: L('BARI Mung-6', 'বারি মুগ-৬'),
    group: 'pulse',
    season: 'kharif1',
    window: { start: '03-01', end: '03-25' },
    lateLimit: '04-05',
    durationDays: 60,
    irrigationIndex: 0.33,
    legume: true,
    stages: [
      { id: 'veg', label: L('Vegetative', 'বাড়ন্ত'), from: 0, to: 30, sensitive: [] },
      { id: 'pod', label: L('Flowering–pod', 'ফুল ও ফল'), from: 30, to: 60, sensitive: ['heavyRain'] },
    ],
    barindFit: 'good',
    evidenceIds: ['mungbean-summer', 'irrigation-need-by-crop'],
    estimates: ['stage days'],
  },
];

export function getCrop(id: string): CropProfile | undefined {
  return CROPS.find((c) => c.id === id);
}

/** Irrigation need in mm, derived from the sourced Boro baseline and ratio. */
export function irrigationMm(crop: CropProfile): number {
  return Math.round(crop.irrigationIndex * BORO_NET_IRRIGATION_MM);
}

/** Stage on a given day after sowing, if any. */
export function stageOn(crop: CropProfile, das: number): CropStage | undefined {
  return crop.stages.find((s) => das >= s.from && das <= s.to);
}
