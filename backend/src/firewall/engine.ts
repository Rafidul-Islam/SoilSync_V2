import type {
  ActionId,
  FieldContext,
  FirewallResult,
  Localized,
  RuleResult,
  Verdict,
  WeatherWindow,
} from '../types.js';
import { getChunks } from '../knowledge/pack.js';
import { getAction } from './actions.js';

/**
 * Maladaptation Firewall.
 *
 * Deterministic rules decide the verdict. Every rule names the knowledge-pack
 * chunks it rests on, and those chunks are returned as citations. A language
 * model (if configured) may later rephrase the result, but never changes it.
 *
 * Threshold provenance:
 *  - "source" thresholds are stated in the cited chunk (e.g. 48 h rain for
 *    spraying, 30 November for wheat, 35 °C at rice flowering).
 *  - "team" thresholds are SoilSync working cut-offs (e.g. 30 mm/day = heavy
 *    rain) and are flagged for agronomist review in the threshold text.
 */
export const ENGINE_VERSION = 'firewall-1.0.0';

const L = (en: string, bn: string): Localized => ({ en, bn });

function bnNum(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
}

interface Draft {
  verdict: Verdict;
  severity: FirewallResult['severity'];
  headline: Localized;
  reasons: Localized[];
  pivot: Localized | null;
  pivotSteps: Localized[];
  rules: RuleResult[];
  outcomes: FirewallResult['outcomes'];
  caveats: Localized[];
}

function rule(
  id: string,
  fired: boolean,
  label: Localized,
  observed: string,
  threshold: string,
  evidenceIds: string[],
): RuleResult {
  return { id, fired, label, observed, threshold, evidenceIds };
}

function inBarind(ctx: FieldContext): boolean {
  // High Barind core: Rajshahi, Chapainawabganj, Naogaon (approximate bounding box).
  return ctx.lat >= 24.3 && ctx.lat <= 25.4 && ctx.lng >= 88.0 && ctx.lng <= 89.0;
}

function usesGroundwater(ctx: FieldContext): boolean {
  return ctx.waterSource === 'deep-tube' || ctx.waterSource === 'shallow-tube';
}

function plannedDate(ctx: FieldContext, w: WeatherWindow): Date {
  const iso = ctx.plannedDate ?? w.start ?? new Date().toISOString().slice(0, 10);
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

const SAMPLE_CAVEAT = L(
  'Live forecast unavailable: this check used a sample window from NASA POWER climatology, so it cannot judge the next few days.',
  'লাইভ পূর্বাভাস পাওয়া যায়নি: NASA POWER জলবায়ু গড় থেকে বানানো নমুনা দিয়ে যাচাই হয়েছে, তাই সামনের কয়েক দিনের বিচার করা যাচ্ছে না।',
);

const COMMON_CAVEAT = L(
  'Assistive check, not a prescription. Confirm with your Upazila Agriculture Officer and the product label.',
  'এটি সহায়ক যাচাই, প্রেসক্রিপশন নয়। উপজেলা কৃষি কর্মকর্তা ও পণ্যের লেবেলের সাথে মিলিয়ে নিন।',
);

// ── Rules per action ─────────────────────────────────────────────────────────

function ureaTopdress(w: WeatherWindow): Draft {
  const heavy = w.maxDailyRain3dMm >= 30 || w.rain3dMm >= 40;
  const moderate = !heavy && w.rain2dMm >= 15;
  const rules = [
    rule('urea-heavy-rain-3d', heavy, L('Heavy rain within 3 days', '৩ দিনের মধ্যে ভারী বৃষ্টি'),
      `max ${w.maxDailyRain3dMm} mm/day, ${w.rain3dMm} mm total in 3 days`,
      '≥ 30 mm in a day or ≥ 40 mm in 3 days (team cut-off, pending agronomist review)',
      ['urea-losses-timing', 'urea-climate-cost']),
    rule('urea-moderate-rain-2d', moderate, L('Moderate rain within 2 days', '২ দিনের মধ্যে মাঝারি বৃষ্টি'),
      `${w.rain2dMm} mm in 2 days`, '≥ 15 mm in 2 days (team cut-off)', ['urea-losses-timing']),
  ];
  const fired = heavy || moderate;
  return {
    verdict: fired ? 'warning' : 'pass',
    severity: heavy ? 'high' : moderate ? 'medium' : 'none',
    headline: fired
      ? L('Maladaptation warning: rain is likely to wash this urea away',
          'ভুল সময়ের সতর্কতা: বৃষ্টিতে এই ইউরিয়া ধুয়ে যাওয়ার সম্ভাবনা বেশি')
      : L('Pass: the next 3 days look dry enough for urea',
          'ঠিক আছে: সামনের ৩ দিন ইউরিয়া দেওয়ার মতো শুকনো দেখাচ্ছে'),
    reasons: fired
      ? [L(`Forecast: ${w.rain3dMm} mm of rain in the next 3 days (max ${w.maxDailyRain3dMm} mm in one day).`,
           `পূর্বাভাস: সামনের ৩ দিনে ${bnNum(w.rain3dMm)} মিমি বৃষ্টি (এক দিনে সর্বোচ্চ ${bnNum(w.maxDailyRain3dMm)} মিমি)।`),
         L('Surface urea is lost through runoff, leaching and volatilisation, and wasted urea also releases nitrous oxide.',
           'ছিটানো ইউরিয়া ধুয়ে, চুইয়ে ও বাতাসে উড়ে নষ্ট হয়, আর নষ্ট ইউরিয়া থেকে নাইট্রাস অক্সাইডও বের হয়।')]
      : [L(`Forecast: only ${w.rain3dMm} mm of rain in the next 3 days.`,
           `পূর্বাভাস: সামনের ৩ দিনে মাত্র ${bnNum(w.rain3dMm)} মিমি বৃষ্টি।`)],
    pivot: fired
      ? L('Wait until the rain passes, then apply in a split dose — ideally by deep placement (USG or the BRRI urea applicator).',
          'বৃষ্টি থামা পর্যন্ত অপেক্ষা করুন, তারপর কিস্তিতে দিন — সম্ভব হলে মাটির গভীরে (গুটি ইউরিয়া বা BRRI অ্যাপ্লিকেটর দিয়ে)।')
      : L('Apply now; deep placement still cuts losses further than broadcasting.',
          'এখন দিতে পারেন; ছিটানোর চেয়ে গভীরে দিলে অপচয় আরও কমে।'),
    pivotSteps: [
      L('Check the forecast again the day before applying.', 'দেওয়ার আগের দিন আবার পূর্বাভাস দেখুন।'),
      L('Split the dose instead of applying it all at once.', 'পুরো মাত্রা একবারে না দিয়ে কিস্তিতে দিন।'),
      L('Use urea super granules or the BRRI prilled urea applicator for deep placement.', 'গভীরে দিতে গুটি ইউরিয়া বা BRRI প্রিলড ইউরিয়া অ্যাপ্লিকেটর ব্যবহার করুন।'),
    ],
    rules: [...rules, rule('urea-deep-placement', true, L('Deep placement improves N efficiency', 'গভীরে দিলে নাইট্রোজেন বেশি কাজে লাগে'), 'always applies', 'source finding', ['urea-deep-placement-usg'])],
    outcomes: {
      resilience: L('Protects the input money from a rain shock.', 'বৃষ্টির ধাক্কা থেকে সারের টাকা বাঁচায়।'),
      sustainability: L('Less nitrogen runoff into ponds and canals, less nitrous oxide.', 'পুকুর-খালে কম নাইট্রোজেন যায়, নাইট্রাস অক্সাইড কম হয়।'),
    },
    caveats: [],
  };
}

function sprayPesticide(w: WeatherWindow): Draft {
  const rain = w.rain2dMm >= 2;
  const windy = w.maxWind2dKmh >= 25;
  const fired = rain || windy;
  return {
    verdict: fired ? 'warning' : 'pass',
    severity: rain ? 'high' : windy ? 'medium' : 'none',
    headline: fired
      ? L('Maladaptation warning: spray likely to wash off or drift', 'ভুল সময়ের সতর্কতা: স্প্রে ধুয়ে বা উড়ে যাওয়ার সম্ভাবনা')
      : L('Pass: dry and calm enough to spray in the next 48 hours', 'ঠিক আছে: সামনের ৪৮ ঘণ্টা স্প্রের মতো শুকনো ও শান্ত'),
    reasons: [
      L(`Rain in the next 48 hours: ${w.rain2dMm} mm.`, `সামনের ৪৮ ঘণ্টায় বৃষ্টি: ${bnNum(w.rain2dMm)} মিমি।`),
      L(`Highest forecast wind (10 m height): ${w.maxWind2dKmh} km/h — roughly half of that at nozzle height.`,
        `পূর্বাভাসের সর্বোচ্চ বাতাস (১০ মিটার উচ্চতায়): ঘণ্টায় ${bnNum(w.maxWind2dKmh)} কিমি — নজলের উচ্চতায় মোটামুটি তার অর্ধেক।`),
    ],
    pivot: fired
      ? L('Hold the spray. Use the first dry, calm morning or evening after the rain, and follow the label dose.',
          'স্প্রে আপাতত বন্ধ রাখুন। বৃষ্টির পর প্রথম শুকনো, শান্ত সকাল বা বিকেলে লেবেলের মাত্রায় দিন।')
      : null,
    pivotSteps: [
      L('Spray only when it is calm but not completely still.', 'বাতাস শান্ত কিন্তু একদম স্থির নয়, এমন সময়ে স্প্রে করুন।'),
      L('Keep away from ponds, homes and beehives.', 'পুকুর, বাড়ি ও মৌচাক থেকে দূরে রাখুন।'),
    ],
    rules: [
      rule('spray-rain-48h', rain, L('Rain within 48 hours', '৪৮ ঘণ্টার মধ্যে বৃষ্টি'), `${w.rain2dMm} mm`, '≥ 2 mm in 48 h (source: no spraying if rain forecast within 48 h)', ['spray-rain-48h']),
      rule('spray-wind', windy, L('Wind too strong for spraying', 'স্প্রের জন্য বাতাস বেশি'), `${w.maxWind2dKmh} km/h at 10 m`, '≥ 25 km/h at 10 m ≈ 12+ km/h at boom height, inside the 9.6–16 km/h high-wind band (source)', ['spray-wind-drift']),
    ],
    outcomes: {
      resilience: L('Pest control that actually stays on the crop.', 'ওষুধ ফসলেই থাকে, তাই পোকা দমন কাজ করে।'),
      sustainability: L('Less pesticide reaching water and neighbours.', 'পানি ও প্রতিবেশীর কাছে কম কীটনাশক যায়।'),
    },
    caveats: [],
  };
}

function irrigateRabi(w: WeatherWindow, ctx: FieldContext): Draft {
  const rainSoon = w.rain3dMm >= 20;
  const gwStress = usesGroundwater(ctx) && ((ctx.groundwaterTrendMPerYear ?? 0) < 0 || inBarind(ctx));
  return {
    verdict: rainSoon ? 'warning' : 'pass',
    severity: rainSoon ? 'medium' : 'none',
    headline: rainSoon
      ? L('Maladaptation warning: rain is coming — this irrigation would be wasted', 'ভুল সময়ের সতর্কতা: বৃষ্টি আসছে — এই সেচের পানি নষ্ট হবে')
      : L('Pass: no meaningful rain in the next 3 days', 'ঠিক আছে: সামনের ৩ দিনে উল্লেখযোগ্য বৃষ্টি নেই'),
    reasons: [
      L(`Forecast rain in the next 3 days: ${w.rain3dMm} mm.`, `সামনের ৩ দিনে বৃষ্টির পূর্বাভাস: ${bnNum(w.rain3dMm)} মিমি।`),
      ...(gwStress
        ? [L('Your pump draws groundwater in an area where the water table keeps falling; every skipped irrigation helps.',
             'আপনার পাম্প এমন এলাকায় ভূগর্ভস্থ পানি তোলে যেখানে পানির স্তর নামছে; প্রতিটি অপ্রয়োজনীয় সেচ বাদ দিলে উপকার হয়।')]
        : []),
    ],
    pivot: rainSoon
      ? L('Skip this irrigation and let the rain do it. Re-check soil moisture 2 days after the rain.',
          'এই সেচ বাদ দিন, বৃষ্টিই কাজটা করবে। বৃষ্টির ২ দিন পর মাটির আর্দ্রতা আবার দেখুন।')
      : L('Irrigate a measured amount in the evening to cut evaporation.', 'বাষ্পীভবন কমাতে বিকেলে মেপে সেচ দিন।'),
    pivotSteps: [
      L('Squeeze a handful of soil from 10 cm depth: if it holds together, wait.', '১০ সেমি গভীরের এক মুঠো মাটি চাপ দিন: দলা বাঁধলে অপেক্ষা করুন।'),
    ],
    rules: [
      rule('irrigate-rain-3d', rainSoon, L('Rain within 3 days', '৩ দিনের মধ্যে বৃষ্টি'), `${w.rain3dMm} mm`, '≥ 20 mm in 3 days (team cut-off)', ['barind-groundwater-tanore-rate']),
      rule('irrigate-groundwater', gwStress, L('Groundwater under stress', 'ভূগর্ভস্থ পানি চাপে'), ctx.waterSource ?? 'unknown source', 'tube well in Barind or falling water table', ['barind-groundwater-crisis-2025', 'barind-groundwater-tanore-rate']),
    ],
    outcomes: {
      resilience: L('Saves pump hours and diesel/electricity money.', 'পাম্পের সময় ও ডিজেল/বিদ্যুতের টাকা বাঁচে।'),
      sustainability: L('Less groundwater pumped from a falling aquifer.', 'নামতে থাকা পানির স্তর থেকে কম পানি তোলা হয়।'),
    },
    caveats: [],
  };
}

function boroContinuousFlood(w: WeatherWindow, ctx: FieldContext): Draft {
  const pumped = usesGroundwater(ctx) || inBarind(ctx);
  const month = plannedDate(ctx, w).getUTCMonth();
  const floweringSeason = month >= 2 && month <= 4; // Mar–May Boro flowering
  const heatDuringFlowering = floweringSeason && w.hotDays > 0;
  const rainSoon = w.rain3dMm >= 20;
  return {
    verdict: pumped ? 'warning' : 'pass',
    severity: pumped ? 'medium' : 'none',
    headline: pumped
      ? L('Maladaptation warning: continuous flooding wastes scarce groundwater — switch to AWD',
          'ভুল অভ্যাসের সতর্কতা: সবসময় পানি ধরে রাখলে দুষ্প্রাপ্য ভূগর্ভস্থ পানি নষ্ট হয় — AWD করুন')
      : L('Pass, with a water-saving option: AWD', 'ঠিক আছে, তবে পানি বাঁচানোর উপায় আছে: AWD'),
    reasons: [
      L('BRRI found re-irrigating when water falls 15 cm below the soil was the most profitable, saving 25–30% of irrigation water.',
        'BRRI দেখেছে, পানি মাটির ১৫ সেমি নিচে নামলে সেচ দেওয়াই সবচেয়ে লাভজনক, এতে ২৫–৩০% সেচের পানি বাঁচে।'),
      ...(heatDuringFlowering
        ? [L(`${w.hotDays} day(s) of 35 °C+ are forecast during the flowering season: keep water standing on those days.`,
             `ফুল ফোটার মৌসুমে ${bnNum(w.hotDays)} দিন ৩৫°সে-এর বেশি তাপের পূর্বাভাস: ওই দিনগুলোতে জমিতে পানি ধরে রাখুন।`)]
        : []),
      ...(rainSoon
        ? [L(`${w.rain3dMm} mm of rain is forecast in 3 days — skip the next irrigation.`, `৩ দিনে ${bnNum(w.rain3dMm)} মিমি বৃষ্টির পূর্বাভাস — পরের সেচ বাদ দিন।`)]
        : []),
    ],
    pivot: L('Use AWD: install a perforated pipe and irrigate only when water drops 15 cm below the soil — except during flowering, when water must stand.',
      'AWD করুন: ছিদ্রযুক্ত পাইপ বসান, পানি মাটির ১৫ সেমি নিচে নামলে তবেই সেচ দিন — শুধু ফুল ফোটার সময় জমিতে পানি রাখুন।'),
    pivotSteps: [
      L('Pipe: about 30 cm long, 20 cm in the soil with holes, 10 cm above.', 'পাইপ: প্রায় ৩০ সেমি লম্বা, ছিদ্রসহ ২০ সেমি মাটিতে, ১০ সেমি উপরে।'),
      L('Keep the field flooded in the first weeks (weeds) and at flowering.', 'প্রথম কয়েক সপ্তাহ (আগাছা) ও ফুল ফোটার সময় জমিতে পানি রাখুন।'),
      L('Ask your Upazila office: AWD is part of the national DAE programme.', 'উপজেলা অফিসে জিজ্ঞেস করুন: AWD জাতীয় DAE কর্মসূচির অংশ।'),
    ],
    rules: [
      rule('boro-groundwater', pumped, L('Field is irrigated from groundwater / in Barind', 'জমিতে ভূগর্ভস্থ পানির সেচ / বরেন্দ্রে'), ctx.waterSource ?? (inBarind(ctx) ? 'Barind location' : 'unknown'), 'tube well or Barind location', ['awd-brri-15cm', 'awd-national-programme', 'barind-groundwater-crisis-2025']),
      rule('boro-heat-flowering', heatDuringFlowering, L('Heat during flowering season', 'ফুল ফোটার মৌসুমে তাপ'), `${w.hotDays} day(s) ≥ 35 °C`, '> 35 °C at anthesis (source)', ['rice-heat-flowering-35c', 'awd-flowering-exception']),
      rule('boro-rain-3d', rainSoon, L('Rain within 3 days', '৩ দিনের মধ্যে বৃষ্টি'), `${w.rain3dMm} mm`, '≥ 20 mm in 3 days (team cut-off)', ['awd-brri-15cm']),
    ],
    outcomes: {
      resilience: L('Same yield with fewer pump hours, so less exposure to diesel prices and irrigation rationing.', 'কম পাম্প চালিয়ে একই ফলন, তাই ডিজেলের দাম ও সেচ রেশনিংয়ের ঝুঁকি কম।'),
      sustainability: L('25–30% less groundwater; drying periods also reduce methane from paddy.', '২৫–৩০% কম ভূগর্ভস্থ পানি; মাঝে মাঝে শুকানোয় ধানক্ষেতের মিথেনও কমে।'),
    },
    caveats: [],
  };
}

function planBoroSeason(w: WeatherWindow, ctx: FieldContext): Draft {
  const barind = inBarind(ctx);
  const falling = (ctx.groundwaterTrendMPerYear ?? 0) < 0;
  const gw = usesGroundwater(ctx);
  if (!barind && !falling && !ctx.waterSource) {
    return {
      verdict: 'insufficient_evidence',
      severity: 'none',
      headline: L('Insufficient evidence: tell us your water source', 'যথেষ্ট তথ্য নেই: আপনার সেচের উৎস জানান'),
      reasons: [L('This field is outside the Barind area SoilSync covers today and no water source was given.', 'এই জমি SoilSync-এর বর্তমান বরেন্দ্র এলাকার বাইরে, আর সেচের উৎস দেওয়া হয়নি।')],
      pivot: null,
      pivotSteps: [],
      rules: [],
      outcomes: { resilience: L('—', '—'), sustainability: L('—', '—') },
      caveats: [],
    };
  }
  const fired = barind && (gw || falling || !ctx.waterSource);
  return {
    verdict: fired ? 'warning' : 'pass',
    severity: fired ? (falling ? 'high' : 'medium') : 'none',
    headline: fired
      ? L('Maladaptation warning: Boro here depends on a falling water table', 'ভুল পরিকল্পনার সতর্কতা: এখানে বোরো নামতে থাকা পানির স্তরের উপর নির্ভরশীল')
      : L('Pass: if you grow Boro, use AWD', 'ঠিক আছে: বোরো করলে AWD ব্যবহার করুন'),
    reasons: [
      L('In December 2025 the government declared 25 Barind upazilas water-crisis prone and asked farmers to cut irrigation-heavy Boro.',
        'ডিসেম্বর ২০২৫-এ সরকার বরেন্দ্রের ২৫টি উপজেলাকে পানি-সংকটপ্রবণ ঘোষণা করে এবং বেশি সেচের বোরো কমাতে বলে।'),
      ...(falling && ctx.groundwaterTrendMPerYear !== undefined
        ? [L(`This field's water table trend: ${ctx.groundwaterTrendMPerYear} m per year.`, `এই জমির পানির স্তরের প্রবণতা: বছরে ${bnNum(ctx.groundwaterTrendMPerYear)} মিটার।`)]
        : []),
      L('BMDA urges cereals and pulses that need less irrigation; wheat, maize, chickpea and black gram are expanding in Barind.',
        'BMDA কম সেচের দানাশস্য ও ডালে জোর দিতে বলছে; বরেন্দ্রে গম, ভুট্টা, ছোলা ও মাষকলাইয়ের আবাদ বাড়ছে।'),
    ],
    pivot: fired
      ? L('Shift this plot to a low-water rabi crop (wheat sown by 30 November, lentil, chickpea or maize). If you must grow Boro, use AWD.',
          'এই জমিতে কম পানির রবি ফসল করুন (৩০ নভেম্বরের মধ্যে গম, মসুর, ছোলা বা ভুট্টা)। বোরো করতেই হলে AWD করুন।')
      : L('Use AWD to save 25–30% of irrigation water.', 'AWD করে ২৫–৩০% সেচের পানি বাঁচান।'),
    pivotSteps: [
      L('Compare options on the Rotations tab — it scores water use, soil health and income.', '"ফসল চক্র" ট্যাবে বিকল্পগুলো তুলনা করুন — সেখানে পানি, মাটির স্বাস্থ্য ও আয়ের স্কোর আছে।'),
      L('Check this season’s BMDA irrigation schedule for your deep tube well.', 'আপনার গভীর নলকূপের এই মৌসুমের BMDA সেচ সূচি জেনে নিন।'),
    ],
    rules: [
      rule('boro-plan-barind', barind, L('Field is in the High Barind', 'জমি উঁচু বরেন্দ্রে'), `${ctx.lat.toFixed(2)}, ${ctx.lng.toFixed(2)}`, 'Rajshahi / Chapainawabganj / Naogaon', ['barind-groundwater-crisis-2025']),
      rule('boro-plan-falling-gw', falling, L('Water table is falling', 'পানির স্তর নামছে'), ctx.groundwaterTrendMPerYear !== undefined ? `${ctx.groundwaterTrendMPerYear} m/yr` : 'unknown', '< 0 m/yr', ['barind-groundwater-tanore-rate']),
      rule('boro-plan-alternatives', fired, L('Lower-water crops exist', 'কম পানির বিকল্প ফসল আছে'), 'wheat, maize, chickpea, black gram', 'source', ['barind-low-water-crops', 'awd-brri-15cm']),
    ],
    outcomes: {
      resilience: L('Less exposure to irrigation rationing and pump failure.', 'সেচ রেশনিং ও পাম্প নষ্টের ঝুঁকি কম।'),
      sustainability: L('Keeps the aquifer for the next season and the next generation.', 'পরের মৌসুম ও পরের প্রজন্মের জন্য পানি থাকে।'),
    },
    caveats: [],
  };
}

function transplantLongAman(w: WeatherWindow, ctx: FieldContext): Draft {
  const barind = inBarind(ctx);
  const dryNow = w.longestDrySpell >= 7 || (w.rainfallAnomalyPct !== null && w.rainfallAnomalyPct <= -40);
  const fired = barind || dryNow;
  return {
    verdict: fired ? 'warning' : 'pass',
    severity: dryNow ? 'high' : fired ? 'medium' : 'none',
    headline: fired
      ? L('Maladaptation warning: a long-duration Aman risks end-of-season drought', 'ভুল জাতের সতর্কতা: দীর্ঘমেয়াদি আমনে মৌসুম শেষের খরার ঝুঁকি')
      : L('Pass: no drought signal now — a short-duration variety still frees the field earlier', 'ঠিক আছে: এখন খরার লক্ষণ নেই — তবু স্বল্পমেয়াদি জাত জমি আগে খালি করে'),
    reasons: [
      L(`Longest dry spell in the next 14 days: ${w.longestDrySpell} days.`, `সামনের ১৪ দিনে টানা শুকনো দিন: সর্বোচ্চ ${bnNum(w.longestDrySpell)} দিন।`),
      ...(w.rainfallAnomalyPct !== null
        ? [L(`Rain vs NASA POWER 2001–2020 normal: ${w.rainfallAnomalyPct > 0 ? '+' : ''}${w.rainfallAnomalyPct}%.`, `NASA POWER ২০০১–২০২০ গড়ের তুলনায় বৃষ্টি: ${w.rainfallAnomalyPct > 0 ? '+' : ''}${bnNum(w.rainfallAnomalyPct)}%।`)]
        : []),
      L('BRRI dhan56/57 were selected in the rainfed High Barind because they mature early and escape late-season drought.',
        'বৃষ্টিনির্ভর উঁচু বরেন্দ্রে ব্রি ধান৫৬/৫৭ বাছাই হয়েছে কারণ এগুলো আগে পাকে এবং মৌসুম শেষের খরা এড়ায়।'),
    ],
    pivot: L('Transplant a short-duration, drought-tolerant variety (BRRI dhan56, 57 or 71) instead of Swarna — it also leaves time for a rabi crop.',
      'স্বর্ণার বদলে স্বল্পমেয়াদি, খরা সহনশীল জাত (ব্রি ধান৫৬, ৫৭ বা ৭১) রোপণ করুন — এতে রবি ফসলের সময়ও থাকে।'),
    pivotSteps: [
      L('Ask the Upazila office or BADC dealer for certified seed.', 'উপজেলা অফিস বা BADC ডিলারের কাছে প্রত্যয়িত বীজ চান।'),
      L('Plan the following rabi crop now (lentil, chickpea or wheat).', 'পরের রবি ফসল এখনই ঠিক করুন (মসুর, ছোলা বা গম)।'),
    ],
    rules: [
      rule('aman-barind', barind, L('Drought-prone High Barind', 'খরাপ্রবণ উঁচু বরেন্দ্র'), `${ctx.lat.toFixed(2)}, ${ctx.lng.toFixed(2)}`, 'Barind location (source: DAE drought-variety push)', ['aman-replace-swarna']),
      rule('aman-dry-window', dryNow, L('Dry signal in the forecast', 'পূর্বাভাসে শুকনো লক্ষণ'), `${w.longestDrySpell} dry days; anomaly ${w.rainfallAnomalyPct ?? 'n/a'}%`, '≥ 7 dry days or ≤ −40% vs normal (team cut-off)', ['aman-drought-brri56-57']),
    ],
    outcomes: {
      resilience: L('Harvest before late-season drought hits.', 'মৌসুম শেষের খরার আগেই ফসল ঘরে।'),
      sustainability: L('Earlier harvest frees the field for a low-water rabi crop.', 'আগে কাটায় কম পানির রবি ফসলের জন্য জমি খালি হয়।'),
    },
    caveats: [],
  };
}

function sowWheat(w: WeatherWindow, ctx: FieldContext): Draft {
  const date = plannedDate(ctx, w);
  const m = date.getUTCMonth();
  const inSeason = m === 9 || m === 10 || m === 11 || m === 0; // Oct–Jan
  if (!inSeason) {
    return {
      verdict: 'insufficient_evidence',
      severity: 'none',
      headline: L('Insufficient evidence: this is not the wheat sowing season', 'যথেষ্ট তথ্য নেই: এটি গম বোনার মৌসুম নয়'),
      reasons: [L('Wheat in Bangladesh is sown from mid-November to early December.', 'বাংলাদেশে গম বোনা হয় নভেম্বরের মাঝামাঝি থেকে ডিসেম্বরের শুরুতে।')],
      pivot: null,
      pivotSteps: [],
      rules: [],
      outcomes: { resilience: L('—', '—'), sustainability: L('—', '—') },
      caveats: [],
    };
  }
  const seasonYear = m === 0 ? date.getUTCFullYear() - 1 : date.getUTCFullYear();
  const cutoff = Date.UTC(seasonYear, 10, 30); // 30 November
  const daysLate = Math.max(0, Math.round((date.getTime() - cutoff) / 86400000));
  const late = daysLate > 0;
  const estLossPct = Math.min(60, Math.round(daysLate * 1.3));
  const rainSoon = w.maxDailyRain3dMm >= 30;
  const fired = late || rainSoon;
  return {
    verdict: fired ? 'warning' : 'pass',
    severity: daysLate > 15 ? 'high' : fired ? 'medium' : 'none',
    headline: late
      ? L(`Maladaptation warning: ${daysLate} days past 30 November — terminal heat risk`, `ভুল সময়ের সতর্কতা: ৩০ নভেম্বরের ${bnNum(daysLate)} দিন পর — শেষ মৌসুমের গরমের ঝুঁকি`)
      : rainSoon
        ? L('Maladaptation warning: heavy rain right after sowing', 'ভুল সময়ের সতর্কতা: বোনার পরপরই ভারী বৃষ্টি')
        : L('Pass: inside the best wheat sowing window', 'ঠিক আছে: গম বোনার সেরা সময়ের মধ্যে'),
    reasons: [
      ...(late
        ? [L(`Research found wheat yield falls about 1.3% per day sown after 30 November: roughly ${estLossPct}% here, if nothing else changes.`,
             `গবেষণায় ৩০ নভেম্বরের পর প্রতিদিন দেরিতে বুনলে গমের ফলন প্রায় ১.৩% কমেছে: এখানে মোটামুটি ${bnNum(estLossPct)}%, অন্য কিছু না বদলালে।`)]
        : []),
      ...(rainSoon
        ? [L(`Up to ${w.maxDailyRain3dMm} mm of rain in a day is forecast in the next 3 days.`, `সামনের ৩ দিনে এক দিনে ${bnNum(w.maxDailyRain3dMm)} মিমি পর্যন্ত বৃষ্টির পূর্বাভাস।`)]
        : []),
      L('Best window: mid-November to the first week of December.', 'সেরা সময়: নভেম্বরের মাঝামাঝি থেকে ডিসেম্বরের প্রথম সপ্তাহ।'),
    ],
    pivot: late
      ? L('Sow immediately with a heat-tolerant variety such as BARI Gom 33 — or, if very late, consider lentil or chickpea instead.',
          'এখনই তাপ সহনশীল জাত (যেমন বারি গম ৩৩) বুনুন — খুব দেরি হলে গমের বদলে মসুর বা ছোলা ভাবুন।')
      : rainSoon
        ? L('Wait for the rain to pass and the soil to reach workable moisture, then sow.', 'বৃষ্টি থেমে মাটি চাষযোগ্য হলে তারপর বুনুন।')
        : null,
    pivotSteps: [
      L('Next season: plan the Aman harvest so wheat goes in by 30 November.', 'পরের মৌসুমে: আমন এমনভাবে কাটুন যেন ৩০ নভেম্বরের মধ্যে গম বোনা যায়।'),
    ],
    rules: [
      rule('wheat-after-nov30', late, L('Sown after 30 November', '৩০ নভেম্বরের পর বপন'), `${daysLate} days late`, '> 30 November (source: −1.3% yield per day)', ['wheat-sow-by-nov30', 'wheat-bari-gom33']),
      rule('wheat-heavy-rain', rainSoon, L('Heavy rain right after sowing', 'বোনার পরপরই ভারী বৃষ্টি'), `${w.maxDailyRain3dMm} mm/day`, '≥ 30 mm in a day within 3 days (team cut-off)', ['wheat-sow-by-nov30']),
    ],
    outcomes: {
      resilience: L('Grain filling finishes before the March heat.', 'মার্চের গরমের আগেই দানা পুষ্ট হয়।'),
      sustainability: L('Wheat needs far less irrigation than Boro.', 'বোরোর চেয়ে গমে অনেক কম সেচ লাগে।'),
    },
    caveats: [],
  };
}

function burnResidue(): Draft {
  return {
    verdict: 'warning',
    severity: 'medium',
    headline: L('Maladaptation warning: burning straw removes soil health you paid for', 'ভুল অভ্যাসের সতর্কতা: খড় পোড়ালে মাটির স্বাস্থ্য নষ্ট হয়'),
    reasons: [
      L('Bangladesh on-farm trials: keeping 50% residue raised rice yield about 3% and benefit-cost ratio about 10%.',
        'বাংলাদেশের মাঠ পরীক্ষা: ৫০% খড় রেখে দিলে ধানের ফলন প্রায় ৩% আর লাভ-খরচ অনুপাত প্রায় ১০% বেড়েছে।'),
      L('In Northwest Bangladesh, residue with strip tillage made soil less compacted and more porous.',
        'উত্তর-পশ্চিম বাংলাদেশে স্ট্রিপ চাষের সাথে খড় রাখায় মাটি কম শক্ত ও বেশি ফাঁপা হয়েছে।'),
    ],
    pivot: L('Leave at least half the straw on the field as mulch, or cut it for fodder, and sow the next crop with strip tillage if a planter is available.',
      'অন্তত অর্ধেক খড় জমিতে মালচ হিসেবে রাখুন, বা গোখাদ্য হিসেবে কাটুন; প্ল্যান্টার পেলে স্ট্রিপ চাষে পরের ফসল বুনুন।'),
    pivotSteps: [
      L('Mulch keeps moisture for lentil or wheat after rice.', 'মালচ ধানের পর মসুর বা গমের জন্য আর্দ্রতা ধরে রাখে।'),
    ],
    rules: [
      rule('residue-always', true, L('Burning residue', 'খড় পোড়ানো'), 'planned', 'always flagged (source)', ['residue-retention-yield', 'residue-soil-structure']),
    ],
    outcomes: {
      resilience: L('Mulched soil holds water longer in a dry spell.', 'মালচ করা মাটি খরায় বেশি দিন পানি ধরে রাখে।'),
      sustainability: L('Organic matter returns to the soil; no smoke.', 'জৈব পদার্থ মাটিতে ফেরে; ধোঁয়া হয় না।'),
    },
    caveats: [],
  };
}

const WEATHER_DEPENDENT: ActionId[] = ['urea-topdress', 'spray-pesticide', 'irrigate-rabi'];

export function evaluateAction(actionId: ActionId, ctx: FieldContext, w: WeatherWindow): FirewallResult {
  const action = getAction(actionId);
  if (!action) throw new Error(`Unknown action ${actionId}`);

  let draft: Draft;
  switch (actionId) {
    case 'urea-topdress': draft = ureaTopdress(w); break;
    case 'spray-pesticide': draft = sprayPesticide(w); break;
    case 'irrigate-rabi': draft = irrigateRabi(w, ctx); break;
    case 'boro-continuous-flood': draft = boroContinuousFlood(w, ctx); break;
    case 'plan-boro-season': draft = planBoroSeason(w, ctx); break;
    case 'transplant-long-aman': draft = transplantLongAman(w, ctx); break;
    case 'sow-wheat': draft = sowWheat(w, ctx); break;
    case 'burn-residue': draft = burnResidue(); break;
  }

  // Never give a weather verdict from a sample window.
  if (w.dataStatus === 'sample' && WEATHER_DEPENDENT.includes(actionId)) {
    draft = {
      ...draft,
      verdict: 'insufficient_evidence',
      severity: 'none',
      headline: L('Insufficient evidence: live forecast unavailable', 'যথেষ্ট তথ্য নেই: লাইভ পূর্বাভাস পাওয়া যায়নি'),
    };
  }

  const evidenceIds = [...new Set(draft.rules.flatMap((r) => r.evidenceIds))];
  const caveats = [...draft.caveats];
  if (w.dataStatus === 'sample') caveats.push(SAMPLE_CAVEAT);
  caveats.push(COMMON_CAVEAT);

  return {
    actionId,
    action: action.label,
    verdict: draft.verdict,
    severity: draft.severity,
    headline: draft.headline,
    reasons: draft.reasons,
    pivot: draft.pivot,
    pivotSteps: draft.pivotSteps,
    rules: draft.rules,
    citations: getChunks(evidenceIds),
    window: w,
    outcomes: draft.outcomes,
    caveats,
    engineVersion: ENGINE_VERSION,
  };
}
