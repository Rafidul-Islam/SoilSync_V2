// Fused NASA Earth-observation telemetry for the holographic HUD.
// Mock JSON-shaped records so the command deck is interactive without API keys.
// Swap `src/services/nasaClient.ts` in when Earthdata / POWER credentials exist.

import {
  ClimateScenario,
  FieldAnalysis,
  FieldConstraints,
  Lang,
  Localized,
  MonthlyObservation,
  SampleField,
} from '../types';
import { INDICATORS, MONTH_LABELS, SAMPLE_FIELDS, latestObservation } from './sampleFields';
import { applyScenario } from '../lib/rotationEngine';

export type SpectralLayer = 'smap' | 'ecostress' | 'ndvi' | 'srtm';

export const NASA_GLOSSARY: Record<
  string,
  { term: string; plain: Localized; science: Localized }
> = {
  NDVI: {
    term: 'NDVI',
    plain: {
      en: 'How green the field looks from space. Low values mean bare soil or stressed plants.',
      bn: 'উপগ্রহ থেকে জমি কতটা সবুজ দেখায়। কম মান মানে খোলা মাটি বা চাপগ্রস্ত ফসল।',
    },
    science: {
      en: 'Normalized Difference Vegetation Index from Landsat/MODIS (30–250 m).',
      bn: 'ল্যান্ডস্যাট/মডিস থেকে Normalized Difference Vegetation Index (৩০–২৫০ মি)।',
    },
  },
  'Vegetation Index': {
    term: 'NDVI Vegetation Index',
    plain: {
      en: 'How green the field looks from space. Low values mean bare soil or stressed plants.',
      bn: 'উপগ্রহ থেকে জমি কতটা সবুজ দেখায়। কম মান মানে খোলা মাটি বা চাপগ্রস্ত ফসল।',
    },
    science: {
      en: 'Normalized Difference Vegetation Index from Landsat/MODIS (30–250 m).',
      bn: 'ল্যান্ডস্যাট/মডিস থেকে Normalized Difference Vegetation Index (৩০–২৫০ মি)।',
    },
  },
  SMAP: {
    term: 'SMAP soil moisture',
    plain: {
      en: 'How wet the soil is in the root zone — whether plants still have water to drink.',
      bn: 'শিকড়ের স্তরে মাটি কতটা ভেজা — ফসলের পানি আছে কি না।',
    },
    science: {
      en: 'SMAP L3/L4 surface and root-zone moisture (9 km, downscaled).',
      bn: 'SMAP L3/L4 উপরিভাগ ও রুট-জোন আর্দ্রতা (৯ কিমি, ডাউনস্কেল)।',
    },
  },
  'Soil Moisture Anomaly': {
    term: 'Soil Moisture Anomaly',
    plain: {
      en: 'Deviation of current soil moisture from historical baseline averages for this crop stage.',
      bn: 'ফসলের এই পর্যায়ে ঐতিহাসিক গড় আর্দ্রতা থেকে বর্তমান মাটির আর্দ্রতার বিচ্যুতি।',
    },
    science: {
      en: 'SMAP root-zone soil moisture anomaly against 2001–2020 climatology.',
      bn: '২০০১–২০২০ জলবায়ু উপাত্তের বিপরীতে SMAP রুট-জোন আর্দ্রতা বিচ্যুতি।',
    },
  },
  SMA: {
    term: 'Soil Moisture Anomaly',
    plain: {
      en: 'Deviation of current soil moisture from historical baseline averages for this crop stage.',
      bn: 'ফসলের এই পর্যায়ে ঐতিহাসিক গড় আর্দ্রতা থেকে বর্তমান মাটির আর্দ্রতার বিচ্যুতি।',
    },
    science: {
      en: 'SMAP root-zone soil moisture anomaly against 2001–2020 climatology.',
      bn: '২০০১–২০২০ জলবায়ু উপাত্তের বিপরীতে SMAP রুট-জোন আর্দ্রতা বিচ্যুতি।',
    },
  },
  ESI: {
    term: 'Evaporative Stress Index',
    plain: {
      en: 'Are plants thirsty? Low ESI means they are using less water than they should.',
      bn: 'গাছ কি তৃষ্ণার্ত? কম ESI মানে তারা প্রয়োজনের চেয়ে কম পানি ব্যবহার করছে।',
    },
    science: {
      en: 'ECOSTRESS ESI: actual / potential ET. Values near 0 = severe stress.',
      bn: 'ECOSTRESS ESI: প্রকৃত / সম্ভাব্য ET। ০-এর কাছাকাছি = তীব্র চাপ।',
    },
  },
  ET: {
    term: 'Evapotranspiration',
    plain: {
      en: 'Water leaving the field as evaporation from soil plus plant breathing.',
      bn: 'মাটি থেকে বাষ্প ও গাছের শ্বাসের মাধ্যমে জমি ছাড়ছে যে পানি।',
    },
    science: {
      en: 'ECOSTRESS / POWER actual ET in millimetres per month.',
      bn: 'ECOSTRESS / POWER প্রকৃত ET, মিলিমিটার/মাস।',
    },
  },
  Evapotranspiration: {
    term: 'Evapotranspiration (ET)',
    plain: {
      en: 'Total water evaporated from soil surface and transpired by crops during growth.',
      bn: 'মাটির উপরিভাগ থেকে বাষ্পীভবন এবং ফসল বৃদ্ধির সময় প্রশ্বেদন থেকে মোট পানি হ্রাস।',
    },
    science: {
      en: 'ECOSTRESS / NASA POWER total evapotranspiration flux (mm/month).',
      bn: 'ECOSTRESS / NASA POWER মোট বাষ্পীভবন ও প্রশ্বেদন প্রবাহ (মিলিমিটার/মাস)।',
    },
  },
  GRACE: {
    term: 'GRACE water storage',
    plain: {
      en: 'Is the wider region losing groundwater? This is a big-area signal, not your plot.',
      bn: 'আশপাশের অঞ্চল কি ভূগর্ভস্থ পানি হারাচ্ছে? এটি বড় এলাকার সংকেত, আপনার জমি নয়।',
    },
    science: {
      en: 'GRACE-FO terrestrial water-storage anomaly (~300 km mascon).',
      bn: 'GRACE-FO স্থলজ পানি-ভাণ্ডারের অসঙ্গতি (~৩০০ কিমি)।',
    },
  },
  'GRACE Water Storage': {
    term: 'GRACE Water Storage',
    plain: {
      en: 'Is the wider region losing groundwater? This is a big-area signal, not your plot.',
      bn: 'আশপাশের অঞ্চল কি ভূগর্ভস্থ পানি হারাচ্ছে? এটি বড় এলাকার সংকেত, আপনার জমি নয়।',
    },
    science: {
      en: 'GRACE-FO terrestrial water-storage anomaly (~300 km mascon).',
      bn: 'GRACE-FO স্থলজ পানি-ভাণ্ডারের অসঙ্গতি (~৩০০ কিমি)।',
    },
  },
  LST: {
    term: 'Land surface temperature',
    plain: {
      en: 'How hot the ground and canopy feel from orbit — heat-stress warning.',
      bn: 'কক্ষপথ থেকে মাটি ও ছাউনি কত গরম — তাপ-চাপের সতর্কতা।',
    },
    science: {
      en: 'ECOSTRESS daytime land-surface temperature (°C).',
      bn: 'ECOSTRESS দিনের স্থলপৃষ্ঠ তাপমাত্রা (°C)।',
    },
  },
  'Land Surface Temperature': {
    term: 'Land Surface Temperature (LST)',
    plain: {
      en: 'Radiative skin temperature of ground cover observed from thermal sensors.',
      bn: 'থার্মাল সেন্সর দ্বারা মূল্যায়িত মাটির উপরিভাগ ও ফসলের প্রকৃত তাপমাত্রা।',
    },
    science: {
      en: 'ECOSTRESS Thermal Infrared Radiometer daytime land skin temperature (°C).',
      bn: 'ECOSTRESS থার্মাল ইনফ্রারেড রেডিওমিটার পরিমাপকৃত দিনের তাপমাত্রা (°C)।',
    },
  },
  SRTM: {
    term: 'SRTM slope',
    plain: {
      en: 'How steep the field is. Steeper + bare soil = more rain-wash risk.',
      bn: 'জমি কত ঢালু। বেশি ঢাল + খোলা মাটি = বৃষ্টিতে ক্ষয় বেশি।',
    },
    science: {
      en: 'Shuttle Radar Topography Mission 30 m elevation-derived slope.',
      bn: 'Shuttle Radar Topography Mission ৩০ মি উচ্চতা থেকে ঢাল।',
    },
  },
  GPM: {
    term: 'GPM rainfall',
    plain: {
      en: 'How much rain NASA satellites measured over this grid cell.',
      bn: 'এই গ্রিড সেলে NASA উপগ্রহ কত বৃষ্টি মাপল।',
    },
    science: {
      en: 'GPM IMERG + NASA POWER precipitation (≈10 km / 0.5°).',
      bn: 'GPM IMERG + NASA POWER বৃষ্টিপাত (≈১০ কিমি / ০.৫°)।',
    },
  },
};

export interface TelemetryLog {
  id: string;
  tag: string;
  tone: 'arc' | 'bio' | 'flare' | 'alert';
  text: Localized;
}

export function buildTelemetryFeed(
  field: SampleField,
  analysis: FieldAnalysis,
  month: MonthlyObservation,
  layers: Record<SpectralLayer, boolean>,
): TelemetryLog[] {
  const d = analysis.diagnostics;
  const rain = analysis.scenario.rainfallDeltaPct;
  const temp = analysis.scenario.tempDeltaC;
  const rec = analysis.strategies.find((s) => s.id === analysis.recommendedId);

  return [
    {
      id: 'sync',
      tag: 'ORBITAL_SYNC',
      tone: 'arc',
      text: {
        en: `Harmonizing 30 m Landsat NDVI + 9 km SMAP root-zone + 70 m ECOSTRESS for ${field.name.en} (${field.lat.toFixed(2)}°N, ${field.lng.toFixed(2)}°E).`,
        bn: `${field.name.bn} (${field.lat.toFixed(2)}°N, ${field.lng.toFixed(2)}°E) এর জন্য ৩০ মি Landsat NDVI + ৯ কিমি SMAP + ৭০ মি ECOSTRESS মিলানো হচ্ছে।`,
      },
    },
    {
      id: 'month',
      tag: 'SCENE',
      tone: 'arc',
      text: {
        en: `${month.year}-${String(month.month).padStart(2, '0')} · NDVI ${month.ndvi.toFixed(2)} · SMAP root ${month.smapRoot.toFixed(2)} m³/m³ · ESI ${month.esi.toFixed(2)} · LST ${month.lstC.toFixed(1)}°C.`,
        bn: `${month.year}-${String(month.month).padStart(2, '0')} · NDVI ${month.ndvi.toFixed(2)} · SMAP রুট ${month.smapRoot.toFixed(2)} · ESI ${month.esi.toFixed(2)} · LST ${month.lstC.toFixed(1)}°C।`,
      },
    },
    {
      id: 'bare',
      tag: 'DIAGNOSTIC',
      tone: d.bareMonths.length >= 3 ? 'flare' : 'bio',
      text: {
        en: `Bare-field vulnerability ${d.bareWindow.en}. Erosion score ${d.erosionRisk}/100 on ${field.slopePct}% SRTM slope.`,
        bn: `খোলা-মাটি ঝুঁকি ${d.bareWindow.bn}। ${field.slopePct}% SRTM ঢালে ক্ষয় স্কোর ${d.erosionRisk}/১০০।`,
      },
    },
    {
      id: 'water',
      tag: 'HYDRO',
      tone: d.waterDeficitMm > 400 ? 'alert' : 'flare',
      text: {
        en: `Seasonal ET–rain deficit ${d.waterDeficitMm} mm. GRACE-FO regional storage ${d.graceTrendCmYr.toFixed(1)} cm/yr (not a field measurement).`,
        bn: `মৌসুমি ET–বৃষ্টি ঘাটতি ${d.waterDeficitMm} মিমি। GRACE-FO আঞ্চলিক ভাণ্ডার ${d.graceTrendCmYr.toFixed(1)} সেমি/বছর (মাঠের মাপ নয়)।`,
      },
    },
    {
      id: 'climate',
      tag: 'STRESS_TEST',
      tone: rain < -10 || temp >= 2 ? 'alert' : 'flare',
      text: {
        en: `Climate reactor: rainfall ${rain}% · temperature ${temp >= 0 ? '+' : ''}${temp.toFixed(1)}°C. This is a sensitivity drill, not a forecast.`,
        bn: `জলবায়ু রিঅ্যাক্টর: বৃষ্টি ${rain}% · তাপমাত্রা ${temp >= 0 ? '+' : ''}${temp.toFixed(1)}°C। এটি সংবেদনশীলতা পরীক্ষা, পূর্বাভাস নয়।`,
      },
    },
    {
      id: 'layers',
      tag: 'SPECTRAL',
      tone: 'arc',
      text: {
        en: `Active overlays: ${Object.entries(layers)
          .filter(([, on]) => on)
          .map(([k]) => k.toUpperCase())
          .join(' · ') || 'none'}.`,
        bn: `সক্রিয় স্তর: ${Object.entries(layers)
          .filter(([, on]) => on)
          .map(([k]) => k.toUpperCase())
          .join(' · ') || 'নেই'}।`,
      },
    },
    {
      id: 'rec',
      tag: 'COPILOT',
      tone: 'bio',
      text: {
        en: rec
          ? `Highest-fit assistive option: ${rec.name.en} (score ${rec.score}). Farmer and DAE judgment still required.`
          : 'No recommendation computed.',
        bn: rec
          ? `সর্বোচ্চ-মিল সহায়ক বিকল্প: ${rec.name.bn} (স্কোর ${rec.score})। কৃষক ও DAE-এর রায় এখনও দরকার।`
          : 'কোনো সুপারিশ গণনা হয়নি।',
      },
    },
    {
      id: 'gap',
      tag: 'CONFIDENCE',
      tone: 'flare',
      text: d.confidenceNote,
    },
  ];
}

export function observationAt(
  field: SampleField,
  year: number,
  month: number,
  scenario: ClimateScenario,
): MonthlyObservation {
  const series = applyScenario(field.series, scenario);
  return (
    series.find((o) => o.year === year && o.month === month) ??
    series[series.length - 1] ??
    latestObservation(field)
  );
}

export function layerIntensity(
  layer: SpectralLayer,
  month: MonthlyObservation,
  field: SampleField,
  stressBoost = 1,
): number {
  if (layer === 'smap') return Math.min(1, (0.28 - month.smapRoot) / 0.18 * stressBoost);
  if (layer === 'ecostress') return Math.min(1, ((1 - month.esi) * 0.7 + (month.lstC - 32) / 14) * stressBoost);
  if (layer === 'ndvi') return Math.min(1, month.ndvi);
  return Math.min(1, field.slopePct / 8 + (month.ndvi < 0.3 ? 0.35 : 0));
}

export function zoneCallout(
  type: SampleField['zones'][number]['type'],
  month: MonthlyObservation,
  field: SampleField,
  lang: Lang,
): string {
  const sci =
    type === 'moisture'
      ? `ESI: ${month.esi.toFixed(2)} | SMAP root: ${month.smapRoot.toFixed(2)}`
      : type === 'heat'
        ? `LST: ${month.lstC.toFixed(1)}°C | ET: ${month.etMm.toFixed(0)} mm`
        : type === 'erosion'
          ? `Slope: ${field.slopePct}% | NDVI: ${month.ndvi.toFixed(2)}`
          : `Tmin: ${month.tminC.toFixed(1)}°C | frost days: ${month.frostRiskDays}`;

  const plain =
    type === 'moisture'
      ? lang === 'bn'
        ? 'খরা চাপ — শিকড়ে পানি কম'
        : 'High evaporation / dry roots'
      : type === 'heat'
        ? lang === 'bn'
          ? 'তাপ চাপ — ছাউনি গরম'
          : 'Heat stress — canopy running hot'
        : type === 'erosion'
          ? lang === 'bn'
            ? 'খোলা মাটি + ঢাল — ক্ষয় ঝুঁকি'
            : 'Bare soil + slope — wash-off risk'
          : lang === 'bn'
            ? 'ঠান্ডা পকেট'
            : 'Frost pocket';

  return `${plain} | ${sci}`;
}

export const DEFAULT_PRIORITIES = {
  water: 88,
  soil: 72,
  erosion: 64,
  nitrogen: 48,
  forage: 22,
  income: 55,
};

export const DEFAULT_CONSTRAINTS: FieldConstraints = {
  irrigation: 'limited',
  equipment: [],
  marketAccess: 'local',
};

export const DEFAULT_SCENARIO: ClimateScenario = {
  rainfallDeltaPct: 0,
  tempDeltaC: 0,
};

export { INDICATORS, MONTH_LABELS, SAMPLE_FIELDS };

export function fusedCatalog() {
  return {
    fields: SAMPLE_FIELDS.map((f) => ({
      id: f.id,
      name: f.name,
      lat: f.lat,
      lng: f.lng,
      sensors: ['SMAP', 'ECOSTRESS', 'GPM', 'POWER', 'MODIS', 'GRACE', 'SRTM'],
      provenance: f.provenance,
    })),
    indicators: INDICATORS,
    adapters: ['nasa-power', 'earthdata-appeears', 'grace-mascon'],
  };
}
