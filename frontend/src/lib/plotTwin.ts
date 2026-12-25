import type { DailyForecast } from '../services/forecastService';
import type { ClimateData, SoilData } from '../services/locationDataService';
import type {
  AnomalyWindow,
  DataStatus,
  EvidenceRef,
  FieldRealityCheck,
  Localized,
  PeerCohort,
  PlotTwin,
  PlotTwinState,
} from '../types';
import { findPeerCohort } from '../data/peerPlots';

// Helper: days in month (non-leap year approximate is fine for this)
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export interface BuildPlotTwinInput {
  fieldId: string;
  lat: number;
  lng: number;
  pinSource: 'pinned' | 'sample';
  checks: FieldRealityCheck;
  forecast: { days: DailyForecast[]; fetchedAt: number; dataStatus: 'live' | 'cached' | 'sample' } | null;
  climate: ClimateData | null;
  soil: SoilData | null;
  soilClass?: string;
}

/** Generate the next 14 dates starting from today (UTC) */
export function next14Dates(today?: Date): string[] {
  const base = today ?? new Date();
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

/**
 * Build a sample 14-day window from climate monthly data.
 * precipMm is a monthly total → daily = precipMm / daysInMonth
 */
export function buildSampleForecast(dates: string[], climate: ClimateData): DailyForecast[] {
  return dates.map((date) => {
    const month = new Date(date).getUTCMonth(); // 0-indexed
    const monthly = climate.monthly[month];
    const daysInMonth = DAYS_IN_MONTH[month];
    return {
      date,
      precipMm: monthly.precipMm / daysInMonth,
      tmaxC: monthly.tempC + 4, // rough max/min around mean
      tminC: monthly.tempC - 4,
      tmeanC: monthly.tempC,
      rhPct: monthly.rhPct,
      windKmh: 10,
      et0Mm: 4,
    };
  });
}

/**
 * Compute longest consecutive run of days with precipMm < threshold.
 */
export function longestDrySpell(days: DailyForecast[], threshold = 2): number {
  let max = 0,
    current = 0;
  for (const d of days) {
    if (d.precipMm < threshold) {
      current++;
      max = Math.max(max, current);
    } else {
      current = 0;
    }
  }
  return max;
}

export function countHeavyRainDays(days: DailyForecast[], threshold = 30): number {
  return days.filter((d) => d.precipMm >= threshold).length;
}

export function countHotDays(days: DailyForecast[], threshold = 35): number {
  return days.filter((d) => d.tmaxC >= threshold).length;
}

export interface AnomalyCalcResult {
  baselineRainMm: number;
  windowRainMm: number;
  baselineMeanTempC: number;
  windowMeanTempC: number;
  rainfallAnomalyPct: number;
  heatAnomalyC: number;
  drySpellDays: number;
  heavyRainDays: number;
  hotDays: number;
}

export function calcAnomalies(
  dates: string[],
  days: DailyForecast[],
  climate: ClimateData,
): AnomalyCalcResult {
  let baselineRainMm = 0;
  let baselineMeanTempSum = 0;

  for (const date of dates) {
    const month = new Date(date).getUTCMonth();
    const daysInMonth = DAYS_IN_MONTH[month];
    const monthly = climate.monthly[month];
    baselineRainMm += monthly.precipMm / daysInMonth;
    baselineMeanTempSum += monthly.tempC;
  }
  const baselineMeanTempC = baselineMeanTempSum / dates.length;

  const windowRainMm = days.reduce((s, d) => s + d.precipMm, 0);
  const windowMeanTempC = days.reduce((s, d) => s + d.tmeanC, 0) / days.length;

  const rainfallAnomalyPct =
    baselineRainMm > 5
      ? ((windowRainMm - baselineRainMm) / baselineRainMm) * 100
      : 0;
  const heatAnomalyC = windowMeanTempC - baselineMeanTempC;
  const drySpellDays = longestDrySpell(days);
  const heavyRainDays = countHeavyRainDays(days);
  const hotDays = countHotDays(days);

  return {
    baselineRainMm,
    windowRainMm,
    baselineMeanTempC,
    windowMeanTempC,
    rainfallAnomalyPct,
    heatAnomalyC,
    drySpellDays,
    heavyRainDays,
    hotDays,
  };
}

export function derivePriorState(
  anomalies: AnomalyCalcResult,
  clayPct: number,
): PlotTwinState {
  const { rainfallAnomalyPct, drySpellDays, heavyRainDays, hotDays, heatAnomalyC } = anomalies;

  let moistureRegime: PlotTwinState['moistureRegime'];
  if (rainfallAnomalyPct <= -40 || drySpellDays >= 7) moistureRegime = 'deficit';
  else if (rainfallAnomalyPct >= 60 || heavyRainDays >= 2) moistureRegime = 'excess';
  else if (rainfallAnomalyPct <= -15 || drySpellDays >= 4) moistureRegime = 'watch';
  else moistureRegime = 'adequate';

  let heatExposure: PlotTwinState['heatExposure'];
  if (hotDays >= 5 || heatAnomalyC >= 2) heatExposure = 'high';
  else if (hotDays >= 2 || heatAnomalyC >= 1) heatExposure = 'moderate';
  else heatExposure = 'low';

  let drainageRisk: PlotTwinState['drainageRisk'];
  if (heavyRainDays >= 2 && clayPct >= 30) drainageRisk = 'high';
  else if (heavyRainDays >= 1 || clayPct >= 35) drainageRisk = 'moderate';
  else drainageRisk = 'low';

  // Irrigation dependence default for derivePrior — will be overridden by checks
  const irrigationDependence: PlotTwinState['irrigationDependence'] = 'moderate';

  return { moistureRegime, heatExposure, drainageRisk, irrigationDependence };
}

function stepMoisture(
  val: PlotTwinState['moistureRegime'],
  direction: 'drier' | 'wetter',
): PlotTwinState['moistureRegime'] {
  const scale: PlotTwinState['moistureRegime'][] = ['deficit', 'watch', 'adequate', 'excess'];
  const idx = scale.indexOf(val);
  if (direction === 'drier') return scale[Math.max(0, idx - 1)];
  return scale[Math.min(scale.length - 1, idx + 1)];
}

function stepDrainage(
  val: PlotTwinState['drainageRisk'],
  direction: 'higher' | 'lower',
): PlotTwinState['drainageRisk'] {
  const scale: PlotTwinState['drainageRisk'][] = ['low', 'moderate', 'high'];
  const idx = scale.indexOf(val);
  if (direction === 'higher') return scale[Math.min(scale.length - 1, idx + 1)];
  return scale[Math.max(0, idx - 1)];
}

export function applyFieldChecks(
  prior: PlotTwinState,
  checks: FieldRealityCheck,
): { state: PlotTwinState; adjustments: Localized[] } {
  let state = { ...prior };
  const adjustments: Localized[] = [];

  // ── Moisture feel ──────────────────────────────────────────────────────
  if (checks.moistureFeel === 'dry') {
    state.moistureRegime = stepMoisture(state.moistureRegime, 'drier');
    adjustments.push({
      en: 'Dry soil feel: moisture regime stepped one level drier.',
      bn: 'মাটি শুকনো অনুভব: আর্দ্রতার মাত্রা এক ধাপ কম করা হয়েছে।',
    });
    // dry + rainfed → heat one step higher
    if (checks.waterSource === 'rainfed') {
      if (state.heatExposure === 'low') state.heatExposure = 'moderate';
      else if (state.heatExposure === 'moderate') state.heatExposure = 'high';
      adjustments.push({
        en: 'Dry feel with rainfed source: heat exposure stepped one level higher.',
        bn: 'বৃষ্টিনির্ভর + শুকনো মাটি: তাপ এক্সপোজার এক ধাপ বাড়ানো হয়েছে।',
      });
    }
  } else if (checks.moistureFeel === 'wet') {
    state.moistureRegime = stepMoisture(state.moistureRegime, 'wetter');
    adjustments.push({
      en: 'Wet soil feel: moisture regime stepped one level wetter.',
      bn: 'মাটি ভেজা অনুভব: আর্দ্রতার মাত্রা এক ধাপ বাড়ানো হয়েছে।',
    });
  }

  // ── Elevation position ─────────────────────────────────────────────────
  if (checks.elevationPosition === 'low') {
    state.drainageRisk = stepDrainage(state.drainageRisk, 'higher');
    adjustments.push({
      en: 'Low elevation: drainage risk stepped one level higher.',
      bn: 'নিচু উচ্চতা: নিষ্কাশন ঝুঁকি এক ধাপ বাড়ানো হয়েছে।',
    });
  } else if (checks.elevationPosition === 'high') {
    state.drainageRisk = stepDrainage(state.drainageRisk, 'lower');
    adjustments.push({
      en: 'High elevation: drainage risk stepped one level lower.',
      bn: 'উঁচু উচ্চতা: নিষ্কাশন ঝুঁকি এক ধাপ কমানো হয়েছে।',
    });
  }

  // ── Water source ───────────────────────────────────────────────────────
  if (checks.waterSource === 'rainfed') {
    state.irrigationDependence = 'high';
    adjustments.push({
      en: 'Rainfed: irrigation dependence set to high — no supplemental water source.',
      bn: 'বৃষ্টিনির্ভর: সেচ নির্ভরতা উচ্চে সেট হয়েছে — সম্পূরক পানির উৎস নেই।',
    });
  } else if (checks.waterSource === 'shallow-tube') {
    state.irrigationDependence = state.moistureRegime === 'deficit' ? 'high' : 'moderate';
    adjustments.push({
      en: `Shallow tube: irrigation dependence set to ${state.irrigationDependence}.`,
      bn: `অগভীর নলকূপ: সেচ নির্ভরতা ${state.irrigationDependence === 'high' ? 'উচ্চ' : 'মধ্যম'} করা হয়েছে।`,
    });
  } else if (checks.waterSource === 'deep-tube') {
    state.irrigationDependence = 'low';
    adjustments.push({
      en: 'Deep tube: physical irrigation access is better, but aquifer pressure in the Barind remains a concern.',
      bn: 'গভীর নলকূপ: সেচ প্রবেশাধিকার ভালো, তবে বরেন্দ্রে ভূগর্ভস্থ পানির চাপ উদ্বেগজনক।',
    });
  } else if (checks.waterSource === 'pond' || checks.waterSource === 'canal') {
    state.irrigationDependence = 'moderate';
    state.drainageRisk = stepDrainage(state.drainageRisk, 'higher');
    adjustments.push({
      en: `${checks.waterSource === 'pond' ? 'Pond' : 'Canal'} source: drainage risk stepped one level higher (waterlogging context). Reliability varies by season.`,
      bn: `${checks.waterSource === 'pond' ? 'পুকুর' : 'খাল'} উৎস: নিষ্কাশন ঝুঁকি এক ধাপ বাড়ানো হয়েছে (জলাবদ্ধতার প্রেক্ষাপট)। নির্ভরযোগ্যতা মৌসুমভেদে ভিন্ন।`,
    });
  }

  return { state, adjustments };
}

export type SourceQualityKey = 'climate' | 'forecast' | 'soil';

export function computeConfidence(
  climateStatus: DataStatus,
  forecastStatus: DataStatus,
  soilStatus: DataStatus,
  peerCohort: PeerCohort,
  checksComplete: boolean,
  forecastFetchedAt: number | null,
): {
  confidence: number;
  sourceQuality: number;
  freshness: number;
  checkCompleteness: number;
  peerSupport: number;
} {
  const statusScore = (s: DataStatus): number => {
    if (s === 'live') return 1;
    if (s === 'cached') return 0.8;
    if (s === 'sample') return 0.4;
    return 0; // missing/planned
  };

  const sourceQuality =
    (statusScore(climateStatus) + statusScore(forecastStatus) + statusScore(soilStatus)) / 3;

  let freshness: number;
  if (forecastStatus === 'live' && forecastFetchedAt !== null) {
    const ageH = (Date.now() - forecastFetchedAt) / (1000 * 3600);
    freshness = ageH < 6 ? 1 : 0.6;
  } else if (forecastStatus === 'cached') {
    freshness = 0.6;
  } else {
    freshness = 0.3;
  }

  const checkCompleteness = checksComplete ? 1 : 0;
  const peerSupport = peerCohort.size >= 8 ? Math.min(1, peerCohort.size / 20) : 0.2;

  let confidence =
    0.35 * sourceQuality +
    0.25 * freshness +
    0.2 * checkCompleteness +
    0.2 * peerSupport;

  // Caps
  if (forecastStatus === 'sample' || forecastStatus === 'missing')
    confidence = Math.min(0.55, confidence);
  else if (
    climateStatus === 'sample' ||
    climateStatus === 'missing' ||
    soilStatus === 'sample' ||
    soilStatus === 'missing'
  )
    confidence = Math.min(0.7, confidence);

  return { confidence, sourceQuality, freshness, checkCompleteness, peerSupport };
}

/**
 * Build the full PlotTwin.
 * Returns null if checks are not provided (incomplete).
 */
export function buildPlotTwin(input: BuildPlotTwinInput): PlotTwin | null {
  const { fieldId, lat, lng, pinSource, checks, forecast, climate, soil, soilClass } = input;

  // Validate checks are complete (all three fields present)
  if (!checks.elevationPosition || !checks.moistureFeel || !checks.waterSource) return null;

  const dates = next14Dates();

  // Determine forecast days and status
  let forecastDays: DailyForecast[];
  let forecastStatus: DataStatus;
  let forecastFetchedAt: number | null = null;

  if (forecast && forecast.days.length >= 14) {
    forecastDays = forecast.days.slice(0, 14);
    forecastStatus = forecast.dataStatus as DataStatus;
    forecastFetchedAt = forecast.fetchedAt;
  } else if (climate) {
    forecastDays = buildSampleForecast(dates, climate);
    forecastStatus = 'sample';
  } else {
    // All missing
    forecastDays = dates.map((date) => ({
      date,
      precipMm: 0,
      tmaxC: 30,
      tminC: 20,
      tmeanC: 25,
      rhPct: 60,
      windKmh: 10,
      et0Mm: 4,
    }));
    forecastStatus = 'missing';
  }

  const climateStatus: DataStatus = climate ? 'live' : 'missing';
  const soilStatus: DataStatus = soil ? 'live' : 'missing';

  // Get clay % from SoilGrids (or fallback)
  const clayLayer = soil?.layers.find((l) => l.name === 'clay');
  const clayPct = clayLayer && !isNaN(clayLayer.value) ? clayLayer.value : 25;

  // Compute anomalies
  let anomalies: AnomalyCalcResult;
  if (climate) {
    anomalies = calcAnomalies(dates, forecastDays, climate);
  } else {
    // Fallback when no climate baseline
    const totalRain = forecastDays.reduce((s, d) => s + d.precipMm, 0);
    const meanTemp = forecastDays.reduce((s, d) => s + d.tmeanC, 0) / forecastDays.length;
    anomalies = {
      baselineRainMm: 0,
      windowRainMm: totalRain,
      baselineMeanTempC: 25,
      windowMeanTempC: meanTemp,
      rainfallAnomalyPct: 0,
      heatAnomalyC: meanTemp - 25,
      drySpellDays: longestDrySpell(forecastDays),
      heavyRainDays: countHeavyRainDays(forecastDays),
      hotDays: countHotDays(forecastDays),
    };
  }

  // Build anomaly window
  const anomalyWindowConfidence: AnomalyWindow['confidence'] =
    forecastStatus === 'live' ? 'high' : forecastStatus === 'cached' ? 'medium' : 'low';

  const anomalyWindowCaveat = anomalies.baselineRainMm <= 5 ? 'low-baseline' : undefined;

  const anomalyWindow: AnomalyWindow = {
    start: dates[0],
    end: dates[13],
    days: 14,
    forecastSource: forecast ? 'open-meteo:best_match' : 'sample-climatology',
    rainfallAnomalyPct: anomalies.rainfallAnomalyPct,
    heatAnomalyC: anomalies.heatAnomalyC,
    drySpellDays: anomalies.drySpellDays,
    heavyRainDays: anomalies.heavyRainDays,
    hotDays: anomalies.hotDays,
    confidence: anomalyWindowConfidence,
    dataStatus: forecastStatus,
  };

  // Derive prior
  const prior = derivePriorState(anomalies, clayPct);

  // Apply field checks
  const { state, adjustments } = applyFieldChecks(prior, checks);

  // Peer cohort
  const peerCohort = findPeerCohort(fieldId, checks.waterSource, checks.elevationPosition, soilClass);

  // Confidence
  const confFactors = computeConfidence(
    climateStatus,
    forecastStatus,
    soilStatus,
    peerCohort,
    true,
    forecastFetchedAt,
  );

  // Build evidence refs
  const evidence: EvidenceRef[] = [];

  if (climate) {
    evidence.push({
      id: 'ev-climate',
      kind: 'weather',
      title: { en: 'NASA POWER 2001–2020 Climatology', bn: 'NASA POWER ২০০১–২০২০ জলবায়ু গড়' },
      source: 'NASA POWER AG API',
      resolution: '0.5° × 0.625° grid',
      confidence: 0.8,
      caveat: {
        en: 'Coarse 0.5° grid. Within-field variation not captured.',
        bn: '০.৫° গ্রিড। জমির মধ্যে পার্থক্য ধরা যায় না।',
      },
      dataStatus: 'live',
    });
  }

  if (forecast) {
    evidence.push({
      id: 'ev-forecast',
      kind: 'weather',
      title: { en: '14-day Open-Meteo Forecast', bn: '১৪ দিনের Open-Meteo পূর্বাভাস' },
      source: 'Open-Meteo (open-meteo.com)',
      observedAt: new Date(forecast.fetchedAt).toISOString(),
      caveat: {
        en: 'Forecast certainty decreases beyond 7 days. Not a guarantee.',
        bn: '৭ দিনের পরে পূর্বাভাসের নিশ্চয়তা কমে। এটি গ্যারান্টি নয়।',
      },
      dataStatus: forecastStatus,
    });
  } else {
    evidence.push({
      id: 'ev-forecast-sample',
      kind: 'weather',
      title: {
        en: 'Sample 14-day window (climatology fallback)',
        bn: 'নমুনা ১৪ দিনের উইন্ডো (জলবায়ু ব্যাকআপ)',
      },
      source: 'NASA POWER climatology — derived sample',
      caveat: {
        en: 'Sample 14-day window — not a forecast. Live Open-Meteo data is unavailable.',
        bn: 'নমুনা ১৪ দিনের উইন্ডো — পূর্বাভাস নয়। লাইভ Open-Meteo ডেটা অনুপলব্ধ।',
      },
      dataStatus: 'sample',
    });
  }

  if (soil) {
    const clayLayer2 = soil.layers.find((l) => l.name === 'clay');
    evidence.push({
      id: 'ev-soil',
      kind: 'soil',
      title: {
        en: 'SoilGrids Soil Properties (0–30 cm)',
        bn: 'SoilGrids মাটির বৈশিষ্ট্য (০–৩০ সেমি)',
      },
      source: 'ISRIC SoilGrids REST v2',
      resolution: '250 m',
      value: clayLayer2 ? `${clayLayer2.value.toFixed(0)}% clay` : undefined,
      confidence: 0.7,
      caveat: {
        en: '250 m resolution prior. Not a local soil test.',
        bn: '২৫০ মিটার রেজোলিউশন পূর্বানুমান। স্থানীয় মাটি পরীক্ষার বিকল্প নয়।',
      },
      dataStatus: 'live',
      unit: clayLayer2 ? '%' : undefined,
    });
  }

  evidence.push({
    id: 'ev-checks',
    kind: 'field-check',
    title: {
      en: 'Field Reality Checks (farmer answers)',
      bn: 'মাঠ বাস্তবতা পরীক্ষা (কৃষকের উত্তর)',
    },
    source: 'Farmer-reported',
    observedAt: new Date().toISOString(),
    caveat: {
      en: 'Bounded adjustments to the coarse prior, not measurements.',
      bn: 'মোটা গ্রিড পূর্বানুমানের সীমাবদ্ধ সমন্বয়, পরিমাপ নয়।',
    },
    dataStatus: 'live',
  });

  evidence.push({
    id: 'ev-peer',
    kind: 'peer',
    title: { en: 'Peer Plot Cohort (sample)', bn: 'পিয়ার প্লট কোহর্ট (নমুনা)' },
    source: 'Barind sample aggregate',
    value: peerCohort.size > 0 ? `${peerCohort.size} plots` : 'No cohort',
    caveat: peerCohort.caveat,
    dataStatus: 'sample',
  });

  if (anomalyWindowCaveat === 'low-baseline') {
    evidence.push({
      id: 'ev-low-baseline',
      kind: 'weather',
      title: { en: 'Low Rainfall Baseline Note', bn: 'কম বৃষ্টির বেসলাইন নোট' },
      source: 'Algorithm',
      caveat: {
        en: 'Low rainfall baseline (≤5 mm over 14 days); percentage anomaly is not meaningful.',
        bn: 'কম বৃষ্টির বেসলাইন (১৪ দিনে ≤৫ মিমি); শতাংশ অসামঞ্জস্য অর্থপূর্ণ নয়।',
      },
      dataStatus: 'modeled',
    });
  }

  return {
    id: `pt-${fieldId}-${Date.now()}`,
    fieldId,
    pin: { lat, lng, source: pinSource },
    checkedAt: new Date().toISOString(),
    checks,
    state,
    prior,
    adjustments,
    anomalyWindow,
    peerCohort,
    evidence,
    confidence: confFactors.confidence,
    confidenceFactors: {
      sourceQuality: confFactors.sourceQuality,
      freshness: confFactors.freshness,
      checkCompleteness: confFactors.checkCompleteness,
      peerSupport: confFactors.peerSupport,
    },
    dataStatus: {
      climate: climateStatus,
      forecast: forecastStatus,
      soil: soilStatus,
      peer: 'sample',
      state: 'modeled',
      location: pinSource === 'pinned' ? 'live' : 'sample',
    },
  };
}
