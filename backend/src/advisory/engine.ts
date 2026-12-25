import type { ActionId, FieldContext, KnowledgeChunk, Localized, WeatherWindow } from '../types.js';
import { CROPS, getCrop, stageOn, type CropProfile, type Hazard } from '../crops/library.js';
import { getChunks } from '../knowledge/pack.js';

/**
 * Proactive advisory engine — "আজকের পরামর্শ".
 *
 * Given a field, the crops on it (with sowing/transplanting dates) and the
 * 14-day weather window, it checks every forecast day against the crop stage
 * on that day and the hazards that stage is sensitive to. It then adds
 * operation advice (urea, spraying, irrigation) and what can still be sown.
 *
 * Deterministic and cited, like the firewall: each advisory lists the
 * knowledge-pack chunks it rests on.
 */
export const ADVISORY_VERSION = 'advisory-1.0.0';

export interface FieldCrop {
  cropId: string;
  /** ISO date sown/transplanted. A future date means "planned". */
  sownOn: string;
}

export type Severity = 'high' | 'medium' | 'low';
export type AdvisoryKind = 'protect' | 'save' | 'timing' | 'plan';

export interface Advisory {
  id: string;
  severity: Severity;
  kind: AdvisoryKind;
  cropId: string | null;
  crop: Localized | null;
  title: Localized;
  action: Localized;
  why: Localized[];
  /** First and last forecast day this applies to. */
  when: { start: string; end: string } | null;
  outcome: { resilience?: Localized; sustainability?: Localized };
  /** Lets the UI open the matching firewall check. */
  firewallActionId: ActionId | null;
  evidence: KnowledgeChunk[];
}

export type SignalLevel = 'normal' | 'watch' | 'alert';

export interface ClimateSignal {
  id: 'rain' | 'heat' | 'cold' | 'dry' | 'sun' | 'wind';
  level: SignalLevel;
  label: Localized;
  value: Localized;
}

export interface CropStatus {
  cropId: string;
  name: Localized;
  variety: Localized;
  planned: boolean;
  daysAfterSowing: number;
  stage: Localized | null;
  harvestOn: string;
}

export interface SowingOption {
  cropId: string;
  name: Localized;
  variety: Localized;
  status: 'optimal' | 'late' | 'upcoming';
  windowEnd: string;
  lateLimit: string;
  evidence: KnowledgeChunk[];
}

export interface AdvisoryResult {
  generatedAt: string;
  version: string;
  window: WeatherWindow;
  signals: ClimateSignal[];
  advisories: Advisory[];
  crops: CropStatus[];
  sowingNow: SowingOption[];
  counts: Record<Severity, number>;
  caveats: Localized[];
}

const L = (en: string, bn: string): Localized => ({ en, bn });

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
function bn(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

export function dayLabel(iso: string): Localized {
  const d = new Date(`${iso}T00:00:00Z`);
  return L(`${d.getUTCDate()} ${MONTHS_EN[d.getUTCMonth()]}`, `${bn(d.getUTCDate())} ${MONTHS_BN[d.getUTCMonth()]}`);
}

function toDate(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`);
}

function addDays(iso: string, n: number): string {
  return new Date(toDate(iso).getTime() + n * 86400000).toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);
}

function inBarind(f: FieldContext): boolean {
  return f.lat >= 24.3 && f.lat <= 25.4 && f.lng >= 88.0 && f.lng <= 89.0;
}

/** Map an MM-DD to the ISO date of its next occurrence on/after `from` (or within the current season). */
function seasonDate(mmdd: string, from: string, lookbackDays = 120): string {
  const year = toDate(from).getUTCFullYear();
  for (const y of [year - 1, year, year + 1]) {
    const iso = `${y}-${mmdd}`;
    const diff = daysBetween(from, iso);
    if (diff >= -lookbackDays && diff <= 365 - lookbackDays) return iso;
  }
  return `${year}-${mmdd}`;
}

function range(dates: string[]): { start: string; end: string } | null {
  if (dates.length === 0) return null;
  return { start: dates[0], end: dates[dates.length - 1] };
}

function rangeText(r: { start: string; end: string }): Localized {
  const a = dayLabel(r.start);
  const b = dayLabel(r.end);
  return r.start === r.end ? a : L(`${a.en}–${b.en}`, `${a.bn}–${b.bn}`);
}

// ── Climate signals (for the "weather at a glance" strip) ────────────────────

export function climateSignals(w: WeatherWindow): ClimateSignal[] {
  const heavy = w.maxDailyRain3dMm >= 30 || w.heavyRainDays > 0;
  const signals: ClimateSignal[] = [
    {
      id: 'rain',
      level: w.maxDailyRain3dMm >= 30 ? 'alert' : heavy || w.rain3dMm >= 15 ? 'watch' : 'normal',
      label: L('Rain', 'বৃষ্টি'),
      value:
        w.rainfallAnomalyPct !== null
          ? L(`${w.totalRainMm} mm in 14 days (${w.rainfallAnomalyPct > 0 ? '+' : ''}${w.rainfallAnomalyPct}% vs NASA normal)`,
              `১৪ দিনে ${bn(w.totalRainMm)} মিমি (NASA গড়ের চেয়ে ${w.rainfallAnomalyPct > 0 ? '+' : ''}${bn(w.rainfallAnomalyPct)}%)`)
          : L(`${w.totalRainMm} mm in 14 days`, `১৪ দিনে ${bn(w.totalRainMm)} মিমি`),
    },
    {
      id: 'heat',
      level: w.maxTmaxC >= 35 ? 'alert' : w.maxTmaxC >= 32 ? 'watch' : 'normal',
      label: L('Heat', 'গরম'),
      value: L(`Highest ${Math.round(w.maxTmaxC)} °C`, `সর্বোচ্চ ${bn(Math.round(w.maxTmaxC))}°সে`),
    },
    {
      id: 'cold',
      level: w.minTminC < 10 ? 'alert' : w.minTminC < 13 ? 'watch' : 'normal',
      label: L('Cold', 'ঠান্ডা'),
      value: L(`Lowest ${Math.round(w.minTminC)} °C`, `সর্বনিম্ন ${bn(Math.round(w.minTminC))}°সে`),
    },
    {
      id: 'dry',
      level: w.longestDrySpell >= 10 ? 'watch' : 'normal',
      label: L('Dry spell', 'খরা'),
      value: L(`${w.longestDrySpell} dry days in a row`, `টানা ${bn(w.longestDrySpell)} দিন শুকনো`),
    },
  ];
  if (w.longestLowSunRun !== null) {
    signals.push({
      id: 'sun',
      level: w.longestLowSunRun >= 3 ? 'alert' : w.longestLowSunRun >= 2 ? 'watch' : 'normal',
      label: L('Fog / no sun', 'কুয়াশা / রোদ নেই'),
      value: L(`${w.longestLowSunRun} day(s) in a row with < 2 h sun`, `টানা ${bn(w.longestLowSunRun)} দিন ২ ঘণ্টার কম রোদ`),
    });
  }
  return signals;
}

// ── Crop-stage hazard checks ─────────────────────────────────────────────────

interface StageHit {
  date: string;
  stage: Localized;
}

function hazardDays(crop: CropProfile, sownOn: string, w: WeatherWindow, hazard: Hazard, test: (i: number) => boolean): StageHit[] {
  const hits: StageHit[] = [];
  w.days.forEach((d, i) => {
    const das = daysBetween(sownOn, d.date);
    if (das < 0) return;
    const stage = stageOn(crop, das);
    if (stage && stage.sensitive.includes(hazard) && test(i)) hits.push({ date: d.date, stage: stage.label });
  });
  return hits;
}

function lowSunDays(w: WeatherWindow): Set<number> {
  const out = new Set<number>();
  let run: number[] = [];
  w.days.forEach((d, i) => {
    if (typeof d.sunshineH === 'number' && d.sunshineH < 2) {
      run.push(i);
      if (run.length >= 3) run.forEach((x) => out.add(x));
    } else {
      run = [];
    }
  });
  return out;
}

function cropAdvisories(fc: FieldCrop, crop: CropProfile, w: WeatherWindow): Advisory[] {
  const out: Advisory[] = [];
  const base = { cropId: crop.id, crop: crop.name, firewallActionId: null as ActionId | null };

  // Heat at a heat-sensitive stage.
  if (crop.heatMaxC !== undefined) {
    const hits = hazardDays(crop, fc.sownOn, w, 'heat', (i) => w.days[i].tmaxC >= crop.heatMaxC!);
    if (hits.length) {
      const r = range(hits.map((h) => h.date))!;
      const isRice = crop.group === 'rice';
      out.push({
        ...base,
        id: `heat-${crop.id}`,
        severity: 'high',
        kind: 'protect',
        title: L(`Heat ≥ ${crop.heatMaxC} °C during ${hits[0].stage.en.toLowerCase()}`, `${hits[0].stage.bn}র সময় ${bn(crop.heatMaxC)}°সে-এর বেশি গরম`),
        action: isRice
          ? L('Keep about 5 cm of water standing in the field on these days; do not dry the field for AWD now.',
              'এই দিনগুলোতে জমিতে প্রায় ৫ সেমি পানি ধরে রাখুন; এখন AWD-র জন্য জমি শুকাবেন না।')
          : crop.id === 'tomato'
            ? L('Expect flower and fruit drop; ask your Upazila Agriculture Officer about shading or heat-tolerant varieties next season.',
                'ফুল ও ফল ঝরতে পারে; ছায়া দেওয়া বা পরের মৌসুমে তাপ সহনশীল জাত নিয়ে উপজেলা কৃষি কর্মকর্তার পরামর্শ নিন।')
            : L('Heat at this stage cuts yield. Next season, sow inside the recommended window so this stage finishes before the heat.',
                'এই সময়ে গরমে ফলন কমে। পরের মৌসুমে সুপারিশকৃত সময়ের মধ্যে বুনুন, যাতে এই ধাপ গরমের আগে শেষ হয়।'),
        why: [L(`Forecast: up to ${Math.round(Math.max(...hits.map((h) => w.days.find((d) => d.date === h.date)!.tmaxC)))} °C on ${rangeText(r).en}.`,
                `পূর্বাভাস: ${rangeText(r).bn} সর্বোচ্চ ${bn(Math.round(Math.max(...hits.map((h) => w.days.find((d) => d.date === h.date)!.tmaxC))))}°সে।`)],
        when: r,
        outcome: { resilience: L('Protects grain set at the most heat-sensitive stage.', 'সবচেয়ে তাপ-সংবেদনশীল ধাপে দানা/ফল রক্ষা হয়।') },
        evidence: getChunks(isRice ? ['rice-heat-flowering-35c', 'awd-flowering-exception'] : crop.id === 'tomato' ? ['tomato-planting-heat'] : crop.id === 'wheat' ? ['wheat-sow-by-nov30', 'wheat-bari-gom33'] : crop.evidenceIds.slice(0, 2)),
      });
    }
  }

  // Cold at a cold-sensitive stage (Boro seedbed/establishment, tomato fruit set).
  if (crop.coldMinC !== undefined && crop.id !== 'potato') {
    const hits = hazardDays(crop, fc.sownOn, w, 'cold', (i) => w.days[i].tminC < crop.coldMinC!);
    if (crop.id === 'boro') {
      // The seedbed stands for ~45 days before transplanting.
      w.days.forEach((d) => {
        const das = daysBetween(fc.sownOn, d.date);
        if (das >= -45 && das < 0 && d.tminC < crop.coldMinC!) hits.push({ date: d.date, stage: L('Seedbed', 'বীজতলা') });
      });
      hits.sort((a, b) => a.date.localeCompare(b.date));
    }
    if (hits.length) {
      const r = range(hits.map((h) => h.date))!;
      const boro = crop.id === 'boro';
      out.push({
        ...base,
        id: `cold-${crop.id}`,
        severity: 'high',
        kind: 'protect',
        title: L(`Cold below ${crop.coldMinC} °C`, `${bn(crop.coldMinC)}°সে-এর নিচে ঠান্ডা`),
        action: boro
          ? L('Cover seedlings with transparent polythene from evening to morning, keep 3–5 cm water and change it each morning, shake off dew.',
              'সন্ধ্যা থেকে সকাল চারা স্বচ্ছ পলিথিনে ঢাকুন, ৩–৫ সেমি পানি রাখুন ও প্রতি সকালে বদলান, শিশির ঝেড়ে দিন।')
          : L('Cold nights cut fruit set; watch the crop and ask your Upazila office about protection.',
              'ঠান্ডা রাতে ফল কম ধরে; ফসলে নজর রাখুন ও সুরক্ষার বিষয়ে উপজেলা অফিসের পরামর্শ নিন।'),
        why: (() => {
          const low = Math.round(Math.min(...hits.map((h) => w.days.find((d) => d.date === h.date)!.tminC)));
          return [L(`Forecast: lows down to ${low} °C on ${rangeText(r).en} (${hits[0].stage.en.toLowerCase()}).`,
                    `পূর্বাভাস: ${rangeText(r).bn} সর্বনিম্ন ${bn(low)}°সে (${hits[0].stage.bn})।`)];
        })(),
        when: r,
        outcome: { resilience: L('Fewer dead or yellow seedlings, no re-sowing cost.', 'চারা কম মরে বা হলুদ হয়, আবার বীজতলা করার খরচ বাঁচে।') },
        evidence: getChunks(boro ? ['boro-seedbed-cold'] : ['tomato-cold-northwest']),
      });
    }
  }

  // Late blight: ≥ 3 days in a row with little sun at a blight-sensitive stage.
  if (crop.stages.some((s) => s.sensitive.includes('blight'))) {
    const low = lowSunDays(w);
    const hits = hazardDays(crop, fc.sownOn, w, 'blight', (i) => low.has(i));
    if (hits.length) {
      const r = range(hits.map((h) => h.date))!;
      out.push({
        ...base,
        id: `blight-${crop.id}`,
        severity: crop.id === 'potato' || crop.id === 'tomato' ? 'high' : 'medium',
        kind: 'protect',
        title: L('Fog and little sun — late-blight risk', 'কুয়াশা ও রোদ কম — লেট ব্লাইটের ঝুঁকি'),
        action: L('Walk the field every morning for dark, water-soaked leaf spots. Ask your Upazila Agriculture Officer before spraying, and follow the label.',
                  'প্রতিদিন সকালে পাতায় কালচে, পানিভেজা দাগ খুঁজুন। স্প্রের আগে উপজেলা কৃষি কর্মকর্তার পরামর্শ নিন ও লেবেল মেনে চলুন।'),
        why: [L(`Forecast: 3+ days in a row with under 2 hours of sun (${rangeText(r).en}).`, `পূর্বাভাস: টানা ৩+ দিন ২ ঘণ্টার কম রোদ (${rangeText(r).bn})।`)],
        when: r,
        outcome: {
          resilience: L('Early detection limits crop loss.', 'আগে ধরা পড়লে ক্ষতি কম হয়।'),
          sustainability: L('Spray only when needed instead of on a calendar.', 'নিয়ম করে নয়, দরকার হলেই স্প্রে।'),
        },
        evidence: getChunks(['potato-late-blight-fog']),
      });
    }
  }

  // Dry spell at a drought-sensitive stage of rainfed crops.
  const dryHits = hazardDays(crop, fc.sownOn, w, 'dryspell', () => w.longestDrySpell >= 7);
  if (dryHits.length && crop.irrigationIndex <= 0.1) {
    const r = range(dryHits.map((h) => h.date))!;
    out.push({
      ...base,
      id: `dry-${crop.id}`,
      severity: 'medium',
      kind: 'protect',
      title: L(`${w.longestDrySpell} dry days during ${dryHits[0].stage.en.toLowerCase()}`, `${dryHits[0].stage.bn}র সময় টানা ${bn(w.longestDrySpell)} দিন শুকনো`),
      action: crop.group === 'rice'
        ? L('If you have a pond or pump, give one supplemental irrigation at flowering; plan a short-duration variety next season.',
            'পুকুর বা পাম্প থাকলে ফুল ফোটার সময় একটি সম্পূরক সেচ দিন; পরের মৌসুমে স্বল্পমেয়াদি জাত পরিকল্পনা করুন।')
        : L('Keep soil cover (mulch) to hold moisture.', 'আর্দ্রতা ধরে রাখতে মাটি ঢেকে রাখুন (মালচ)।'),
      why: [L(`Forecast: longest dry spell ${w.longestDrySpell} days.`, `পূর্বাভাস: টানা ${bn(w.longestDrySpell)} দিন শুকনো।`)],
      when: r,
      outcome: { resilience: L('Avoids grain loss from end-of-season drought.', 'মৌসুম শেষের খরায় দানা নষ্ট এড়ানো যায়।') },
      evidence: getChunks(crop.group === 'rice' ? ['aman-drought-brri56-57', 'brri71-short-drought'] : ['residue-retention-yield']),
    });
  }

  // Boro: AWD every time it is on the field.
  if (crop.id === 'boro') {
    out.push({
      ...base,
      id: 'awd-boro',
      severity: 'medium',
      kind: 'save',
      title: L('Use AWD on this Boro field', 'এই বোরো জমিতে AWD করুন'),
      action: L('Install a perforated pipe; irrigate only when water falls 15 cm below the soil — except at flowering.',
                'ছিদ্রযুক্ত পাইপ বসান; পানি মাটির ১৫ সেমি নিচে নামলে তবেই সেচ দিন — ফুল ফোটার সময় ছাড়া।'),
      why: [L('Farmers’ continuous flooding used 1,334 mm in one trial; AWD saved about 30%.', 'এক পরীক্ষায় সবসময় পানি রাখায় ১,৩৩৪ মিমি লেগেছে; AWD-তে প্রায় ৩০% বেঁচেছে।')],
      when: null,
      outcome: {
        resilience: L('Fewer pump hours if irrigation is rationed.', 'সেচ রেশনিং হলেও কম পাম্প চালিয়ে চলে।'),
        sustainability: L('25–30% less groundwater pumped.', '২৫–৩০% কম ভূগর্ভস্থ পানি তোলা।'),
      },
      firewallActionId: 'boro-continuous-flood',
      evidence: getChunks(['awd-brri-15cm', 'boro-farmer-practice-water', 'awd-flowering-exception']),
    });
  }

  return out;
}

// ── Operation advice from the forecast (urea, spray, irrigation) ─────────────

function operationAdvisories(w: WeatherWindow, crops: { fc: FieldCrop; crop: CropProfile }[], today: string): Advisory[] {
  const growing = crops.filter(({ fc, crop }) => {
    const das = daysBetween(fc.sownOn, today);
    return das >= 0 && das <= crop.durationDays;
  });
  if (growing.length === 0) return [];
  const out: Advisory[] = [];
  const next3 = w.days.slice(0, 3).map((d) => d.date);

  if (w.maxDailyRain3dMm >= 30 || w.rain3dMm >= 40) {
    out.push({
      id: 'hold-urea',
      severity: 'high',
      kind: 'save',
      cropId: null,
      crop: null,
      title: L('Heavy rain coming — hold urea', 'ভারী বৃষ্টি আসছে — ইউরিয়া দেবেন না'),
      action: L('Wait until the rain passes, then apply in a split dose, ideally by deep placement.', 'বৃষ্টি থামা পর্যন্ত অপেক্ষা করুন, তারপর কিস্তিতে দিন, সম্ভব হলে মাটির গভীরে।'),
      why: [L(`${w.rain3dMm} mm in the next 3 days (max ${w.maxDailyRain3dMm} mm in a day).`, `সামনের ৩ দিনে ${bn(w.rain3dMm)} মিমি (এক দিনে সর্বোচ্চ ${bn(w.maxDailyRain3dMm)} মিমি)।`)],
      when: range(next3),
      outcome: {
        resilience: L('Fertiliser money is not washed away.', 'সারের টাকা ধুয়ে যায় না।'),
        sustainability: L('Less nitrogen runoff and nitrous oxide.', 'কম নাইট্রোজেন ধুয়ে যায়, নাইট্রাস অক্সাইড কম।'),
      },
      firewallActionId: 'urea-topdress',
      evidence: getChunks(['urea-losses-timing', 'urea-deep-placement-usg']),
    });
  }

  if (w.rain2dMm >= 2) {
    out.push({
      id: 'hold-spray',
      severity: 'medium',
      kind: 'save',
      cropId: null,
      crop: null,
      title: L('Rain within 48 hours — do not spray', '৪৮ ঘণ্টার মধ্যে বৃষ্টি — স্প্রে করবেন না'),
      action: L('Spray on the first dry, calm morning after the rain.', 'বৃষ্টির পর প্রথম শুকনো, শান্ত সকালে স্প্রে করুন।'),
      why: [L(`${w.rain2dMm} mm forecast in the next 48 hours.`, `সামনের ৪৮ ঘণ্টায় ${bn(w.rain2dMm)} মিমি বৃষ্টির পূর্বাভাস।`)],
      when: range(w.days.slice(0, 2).map((d) => d.date)),
      outcome: {
        resilience: L('Pesticide stays on the crop and works.', 'ওষুধ ফসলে থাকে ও কাজ করে।'),
        sustainability: L('Less pesticide reaches ponds.', 'পুকুরে কম কীটনাশক যায়।'),
      },
      firewallActionId: 'spray-pesticide',
      evidence: getChunks(['spray-rain-48h']),
    });
  }

  const irrigated = growing.some(({ crop }) => crop.irrigationIndex >= 0.3);
  if (irrigated && w.rain3dMm >= 20) {
    out.push({
      id: 'skip-irrigation',
      severity: 'medium',
      kind: 'save',
      cropId: null,
      crop: null,
      title: L('Rain is coming — skip the next irrigation', 'বৃষ্টি আসছে — পরের সেচ বাদ দিন'),
      action: L('Let the rain do it; check soil moisture two days after the rain.', 'বৃষ্টিই কাজটা করবে; বৃষ্টির দুই দিন পর মাটির রস দেখুন।'),
      why: [L(`${w.rain3dMm} mm forecast in the next 3 days.`, `সামনের ৩ দিনে ${bn(w.rain3dMm)} মিমি বৃষ্টির পূর্বাভাস।`)],
      when: range(next3),
      outcome: { sustainability: L('One pump run less from a falling water table.', 'নামতে থাকা পানির স্তর থেকে একবার কম পানি তোলা।') },
      firewallActionId: 'irrigate-rabi',
      evidence: getChunks(['barind-groundwater-tanore-rate']),
    });
  }

  return out;
}

// ── What can still be sown ───────────────────────────────────────────────────

export function sowingOptions(today: string, field: FieldContext): SowingOption[] {
  const out: SowingOption[] = [];
  for (const crop of CROPS) {
    if (inBarind(field) && crop.id === 'aman-swarna') continue; // never suggest the long Aman in Barind
    const start = seasonDate(crop.window.start, today);
    const end = seasonDate(crop.window.end, start, 0);
    const late = seasonDate(crop.lateLimit, start, 0);
    const toStart = daysBetween(today, start);
    let status: SowingOption['status'] | null = null;
    if (today >= start && today <= end) status = 'optimal';
    else if (today > end && today <= late) status = 'late';
    else if (toStart > 0 && toStart <= 30) status = 'upcoming';
    if (status) {
      out.push({
        cropId: crop.id,
        name: crop.name,
        variety: crop.variety,
        status,
        windowEnd: end,
        lateLimit: late,
        evidence: getChunks(crop.evidenceIds.slice(0, 2)),
      });
    }
  }
  const order = { optimal: 0, late: 1, upcoming: 2 } as const;
  return out.sort((a, b) => order[a.status] - order[b.status]);
}

function sowingAdvisories(options: SowingOption[], fieldCrops: FieldCrop[], field: FieldContext): Advisory[] {
  const out: Advisory[] = [];
  const hasCrop = (id: string) => fieldCrops.some((c) => c.cropId === id);
  for (const o of options) {
    if (o.status !== 'late' || hasCrop(o.cropId)) continue;
    if (o.cropId === 'wheat') {
      out.push({
        id: 'late-wheat',
        severity: 'low',
        kind: 'timing',
        cropId: 'wheat',
        crop: o.name,
        title: L('Wheat sowing is late now', 'গম বোনার সময় পেরিয়ে যাচ্ছে'),
        action: L('If you still sow wheat, use a heat-tolerant variety such as BARI Gom 33; otherwise consider chickpea or lentil.',
                  'এখনো গম বুনলে তাপ সহনশীল জাত (যেমন বারি গম ৩৩) নিন; নইলে ছোলা বা মসুর ভাবুন।'),
        why: [L('Yield falls about 1.3% for each day sown after 30 November.', '৩০ নভেম্বরের পর প্রতিদিন দেরিতে ফলন প্রায় ১.৩% কমে।')],
        when: null,
        outcome: { resilience: L('Avoids terminal heat at grain filling.', 'দানা পুষ্টের সময় গরম এড়ানো যায়।') },
        firewallActionId: 'sow-wheat',
        evidence: getChunks(['wheat-sow-by-nov30', 'wheat-bari-gom33']),
      });
    }
  }
  if (inBarind(field) && (field.waterSource === 'deep-tube' || field.waterSource === 'shallow-tube') && !hasCrop('boro')) {
    const boro = options.find((o) => o.cropId === 'boro');
    if (boro) {
      out.push({
        id: 'plan-boro',
        severity: 'low',
        kind: 'plan',
        cropId: 'boro',
        crop: boro.name,
        title: L('Boro season is near — check the water first', 'বোরো মৌসুম আসছে — আগে পানির হিসাব করুন'),
        action: L('25 Barind upazilas are water-crisis prone. Compare a low-water rabi crop in the Season plan; if you grow Boro, use AWD.',
                  'বরেন্দ্রের ২৫টি উপজেলা পানি-সংকটপ্রবণ। "মৌসুম পরিকল্পনা"-য় কম পানির রবি ফসল তুলনা করুন; বোরো করলে AWD করুন।'),
        why: [L('Boro needs about twice the irrigation of wheat or maize.', 'গম বা ভুট্টার চেয়ে বোরোতে প্রায় দ্বিগুণ সেচ লাগে।')],
        when: null,
        outcome: { sustainability: L('Keeps groundwater for the next season.', 'পরের মৌসুমের জন্য ভূগর্ভস্থ পানি থাকে।') },
        firewallActionId: 'plan-boro-season',
        evidence: getChunks(['barind-groundwater-crisis-2025', 'irrigation-need-by-crop']),
      });
    }
  }
  return out;
}

// ── Entry point ──────────────────────────────────────────────────────────────

const SEVERITY_ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

export function buildAdvisories(
  field: FieldContext,
  fieldCrops: FieldCrop[],
  w: WeatherWindow,
  today: string = w.start,
): AdvisoryResult {
  const crops = fieldCrops
    .map((fc) => ({ fc, crop: getCrop(fc.cropId) }))
    .filter((x): x is { fc: FieldCrop; crop: CropProfile } => Boolean(x.crop));

  const status: CropStatus[] = crops.map(({ fc, crop }) => {
    const das = daysBetween(fc.sownOn, today);
    return {
      cropId: crop.id,
      name: crop.name,
      variety: crop.variety,
      planned: das < 0,
      daysAfterSowing: das,
      stage: das >= 0 ? stageOn(crop, das)?.label ?? null : null,
      harvestOn: addDays(fc.sownOn, crop.durationDays),
    };
  });

  const weatherOk = w.dataStatus !== 'sample';
  const advisories: Advisory[] = [];
  if (weatherOk) {
    for (const { fc, crop } of crops) advisories.push(...cropAdvisories(fc, crop, w));
    advisories.push(...operationAdvisories(w, crops, today));
  } else {
    // Structural advice still holds without a live forecast.
    for (const { fc, crop } of crops) advisories.push(...cropAdvisories(fc, crop, w).filter((a) => a.kind === 'save' && !a.when));
  }
  const sowingNow = sowingOptions(today, field);
  advisories.push(...sowingAdvisories(sowingNow, fieldCrops, field));

  // De-duplicate by id, then sort by severity and date.
  const unique = [...new Map(advisories.map((a) => [a.id, a])).values()].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || (a.when?.start ?? '9').localeCompare(b.when?.start ?? '9'),
  );

  const caveats: Localized[] = [];
  if (!weatherOk) {
    caveats.push(L('Live forecast unavailable — weather alerts are paused; only season-long advice is shown.',
                   'লাইভ পূর্বাভাস পাওয়া যায়নি — আবহাওয়ার সতর্কতা আপাতত বন্ধ; শুধু মৌসুমভিত্তিক পরামর্শ দেখানো হচ্ছে।'));
  }
  caveats.push(L('Assistive advice, not a prescription. Confirm with your Upazila Agriculture Officer and the product label.',
                 'এটি সহায়ক পরামর্শ, প্রেসক্রিপশন নয়। উপজেলা কৃষি কর্মকর্তা ও পণ্যের লেবেলের সাথে মিলিয়ে নিন।'));

  return {
    generatedAt: new Date().toISOString(),
    version: ADVISORY_VERSION,
    window: w,
    signals: climateSignals(w),
    advisories: unique,
    crops: status,
    sowingNow,
    counts: {
      high: unique.filter((a) => a.severity === 'high').length,
      medium: unique.filter((a) => a.severity === 'medium').length,
      low: unique.filter((a) => a.severity === 'low').length,
    },
    caveats,
  };
}

export { seasonDate, daysBetween, addDays };
