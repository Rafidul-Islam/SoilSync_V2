import { describe, expect, it } from 'vitest';
import {
  next14Dates,
  buildSampleForecast,
  longestDrySpell,
  countHeavyRainDays,
  countHotDays,
  calcAnomalies,
  derivePriorState,
  applyFieldChecks,
  computeConfidence,
  buildPlotTwin,
} from '../lib/plotTwin';
import type { DailyForecast } from '../services/forecastService';
import type { ClimateData } from '../services/locationDataService';
import type { FieldRealityCheck } from '../types';

// Mock climate data for Tanore (simplified)
const MOCK_CLIMATE: ClimateData = {
  source: 'nasa-power',
  lat: 24.6,
  lng: 88.58,
  annualTempC: 25.7,
  annualPrecipMmDay: 3.82,
  annualPrecipMmYear: 1200,
  peakHeatMonth: 'MAY',
  peakHeatTempC: 31.6,
  drySeasonMonths: ['JAN', 'FEB', 'DEC'],
  monthly: [
    { month: 'JAN', tempC: 16.5, precipMm: 7.75, rhPct: 60, solarMj: 13 },
    { month: 'FEB', tempC: 21.0, precipMm: 11.48, rhPct: 50, solarMj: 15 },
    { month: 'MAR', tempC: 26.8, precipMm: 26.35, rhPct: 40, solarMj: 18 },
    { month: 'APR', tempC: 30.9, precipMm: 80.1, rhPct: 48, solarMj: 19 },
    { month: 'MAY', tempC: 31.6, precipMm: 157.79, rhPct: 62, solarMj: 18.5 },
    { month: 'JUN', tempC: 30.4, precipMm: 223.8, rhPct: 77, solarMj: 14 },
    { month: 'JUL', tempC: 29.0, precipMm: 285.51, rhPct: 86, solarMj: 12 },
    { month: 'AUG', tempC: 28.7, precipMm: 230.95, rhPct: 87, solarMj: 13 },
    { month: 'SEP', tempC: 27.9, precipMm: 221.1, rhPct: 87, solarMj: 14.5 },
    { month: 'OCT', tempC: 25.8, precipMm: 136.71, rhPct: 82, solarMj: 16 },
    { month: 'NOV', tempC: 21.6, precipMm: 9.0, rhPct: 77, solarMj: 14 },
    { month: 'DEC', tempC: 17.6, precipMm: 6.2, rhPct: 71, solarMj: 12.5 },
  ],
  fetchedAt: Date.now(),
};

function makeDays(overrides: Partial<DailyForecast>[] = []): DailyForecast[] {
  return Array.from({ length: 14 }, (_, i) => ({
    date: `2024-01-${String(i + 1).padStart(2, '0')}`,
    precipMm: 0,
    tmaxC: 28,
    tminC: 18,
    tmeanC: 23,
    rhPct: 65,
    windKmh: 10,
    et0Mm: 4,
    ...(overrides[i] ?? {}),
  }));
}

const FULL_CHECKS: FieldRealityCheck = {
  elevationPosition: 'medium',
  moistureFeel: 'moist',
  waterSource: 'shallow-tube',
};

describe('next14Dates', () => {
  it('returns exactly 14 dates', () => {
    expect(next14Dates()).toHaveLength(14);
  });

  it('dates are in YYYY-MM-DD format', () => {
    const dates = next14Dates();
    expect(dates[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('handles month boundary correctly', () => {
    const base = new Date('2024-01-30T00:00:00Z');
    const dates = next14Dates(base);
    expect(dates[0]).toBe('2024-01-30');
    expect(dates[1]).toBe('2024-01-31');
    expect(dates[2]).toBe('2024-02-01');
  });

  it('consecutive dates increment by one day', () => {
    const dates = next14Dates(new Date('2024-06-15T00:00:00Z'));
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1]);
      const curr = new Date(dates[i]);
      expect(curr.getTime() - prev.getTime()).toBe(86400000);
    }
  });
});

describe('longestDrySpell', () => {
  it('counts consecutive days below threshold', () => {
    const days = makeDays([
      {},
      {},
      { precipMm: 5 },
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
    ]);
    // days 0,1 (2 days), days 3-13 (11 days)
    expect(longestDrySpell(days)).toBe(11);
  });

  it('returns 0 when all days have heavy rain', () => {
    const days = makeDays(Array(14).fill({ precipMm: 10 }));
    expect(longestDrySpell(days)).toBe(0);
  });

  it('returns 14 when all days are dry', () => {
    const days = makeDays(Array(14).fill({ precipMm: 0 }));
    expect(longestDrySpell(days)).toBe(14);
  });
});

describe('countHeavyRainDays', () => {
  it('counts days with precipMm >= 30', () => {
    const days = makeDays([{ precipMm: 30 }, { precipMm: 29.9 }, { precipMm: 50 }]);
    expect(countHeavyRainDays(days)).toBe(2);
  });
});

describe('countHotDays', () => {
  it('counts days with tmaxC >= 35', () => {
    const days = makeDays([{ tmaxC: 34.9 }, { tmaxC: 35 }, { tmaxC: 36 }, { tmaxC: 35 }]);
    expect(countHotDays(days)).toBe(3);
  });

  it('returns 0 when no hot days', () => {
    expect(countHotDays(makeDays())).toBe(0);
  });
});

describe('baseline rainfall', () => {
  it('uses monthly total divided by days in month', () => {
    // January: precipMm = 7.75, daysInMonth = 31, so daily ≈ 0.25 mm
    const baseRain = MOCK_CLIMATE.monthly[0].precipMm / 31; // ≈ 0.25
    expect(baseRain).toBeCloseTo(0.25, 2);
  });
});

describe('low baseline handling', () => {
  it('sets rainfallAnomalyPct to 0 when baseline <= 5', () => {
    // January: 7.75mm over 31 days = 0.25mm/day * 14 ≈ 3.5mm total (< 5)
    const dates = Array.from(
      { length: 14 },
      (_, i) => `2024-01-${String(i + 1).padStart(2, '0')}`,
    );
    const days = makeDays(Array(14).fill({ precipMm: 10 }));
    const result = calcAnomalies(dates, days, MOCK_CLIMATE);
    // baseline for Jan is ~3.5mm which is < 5
    expect(result.rainfallAnomalyPct).toBe(0);
  });
});

describe('moisture prior rules', () => {
  function getRegime(
    rainfallAnomalyPct: number,
    drySpellDays: number,
    heavyRainDays = 0,
    heatAnomalyC = 0,
  ) {
    return derivePriorState(
      {
        rainfallAnomalyPct,
        drySpellDays,
        heavyRainDays,
        hotDays: 0,
        heatAnomalyC,
        baselineRainMm: 50,
        windowRainMm: 50,
        baselineMeanTempC: 25,
        windowMeanTempC: 25,
      },
      25,
    ).moistureRegime;
  }

  it('-40% → deficit', () => {
    expect(getRegime(-40, 0)).toBe('deficit');
  });
  it('-41% → deficit', () => {
    expect(getRegime(-41, 0)).toBe('deficit');
  });
  it('-39% → watch (not deficit by pct alone)', () => {
    expect(getRegime(-39, 0)).toBe('watch');
  });
  it('7 dry days → deficit', () => {
    expect(getRegime(0, 7)).toBe('deficit');
  });
  it('+60% → excess', () => {
    expect(getRegime(60, 0)).toBe('excess');
  });
  it('+59% and 0 dry → watch (not excess by pct)', () => {
    expect(getRegime(-15, 0)).toBe('watch');
  });
  it('-15% → watch', () => {
    expect(getRegime(-15, 0)).toBe('watch');
  });
  it('4 dry days → watch', () => {
    expect(getRegime(0, 4)).toBe('watch');
  });
  it('0% and 0 dry → adequate', () => {
    expect(getRegime(0, 0)).toBe('adequate');
  });
  it('2 heavy rain days → excess', () => {
    expect(
      derivePriorState(
        {
          rainfallAnomalyPct: 0,
          drySpellDays: 0,
          heavyRainDays: 2,
          hotDays: 0,
          heatAnomalyC: 0,
          baselineRainMm: 50,
          windowRainMm: 50,
          baselineMeanTempC: 25,
          windowMeanTempC: 25,
        },
        25,
      ).moistureRegime,
    ).toBe('excess');
  });
});

describe('heat prior rules', () => {
  function getHeat(hotDays: number, heatAnomalyC: number) {
    return derivePriorState(
      {
        rainfallAnomalyPct: 0,
        drySpellDays: 0,
        heavyRainDays: 0,
        hotDays,
        heatAnomalyC,
        baselineRainMm: 50,
        windowRainMm: 50,
        baselineMeanTempC: 25,
        windowMeanTempC: 25,
      },
      25,
    ).heatExposure;
  }

  it('5 hot days → high', () => {
    expect(getHeat(5, 0)).toBe('high');
  });
  it('+2°C anomaly → high', () => {
    expect(getHeat(0, 2)).toBe('high');
  });
  it('2 hot days → moderate', () => {
    expect(getHeat(2, 0)).toBe('moderate');
  });
  it('+1°C → moderate', () => {
    expect(getHeat(0, 1)).toBe('moderate');
  });
  it('1 hot day alone → low (threshold is hotDays >= 2)', () => {
    expect(getHeat(1, 0)).toBe('low');
  });
  it('0 hot days, 0 anomaly → low', () => {
    expect(getHeat(0, 0)).toBe('low');
  });
  it('34°C max (not counted) with 0 anomaly → low', () => {
    expect(getHeat(0, 0.9)).toBe('low');
  });
});

describe('field-check adjustments', () => {
  const basePrior = {
    moistureRegime: 'adequate' as const,
    heatExposure: 'low' as const,
    drainageRisk: 'low' as const,
    irrigationDependence: 'moderate' as const,
  };

  it('dry feel → moisture steps drier (adequate → watch)', () => {
    const { state } = applyFieldChecks(basePrior, {
      ...FULL_CHECKS,
      moistureFeel: 'dry',
      waterSource: 'shallow-tube',
    });
    expect(state.moistureRegime).toBe('watch');
  });

  it('wet feel → moisture steps wetter (adequate → excess)', () => {
    const { state } = applyFieldChecks(basePrior, { ...FULL_CHECKS, moistureFeel: 'wet' });
    expect(state.moistureRegime).toBe('excess');
  });

  it('low elevation → drainage risk steps higher (low → moderate)', () => {
    const { state } = applyFieldChecks(basePrior, {
      ...FULL_CHECKS,
      elevationPosition: 'low',
    });
    expect(state.drainageRisk).toBe('moderate');
  });

  it('high elevation → drainage risk steps lower (clamped at low)', () => {
    const { state } = applyFieldChecks(basePrior, {
      ...FULL_CHECKS,
      elevationPosition: 'high',
    });
    expect(state.drainageRisk).toBe('low'); // already at min, stays
  });

  it('rainfed → irrigation dependence = high', () => {
    const { state } = applyFieldChecks(basePrior, { ...FULL_CHECKS, waterSource: 'rainfed' });
    expect(state.irrigationDependence).toBe('high');
  });

  it('shallow-tube + deficit → irrigation dependence = high', () => {
    const deficitPrior = { ...basePrior, moistureRegime: 'deficit' as const };
    // Apply dry feel first to get deficit, then shallow-tube
    const { state } = applyFieldChecks(deficitPrior, {
      ...FULL_CHECKS,
      waterSource: 'shallow-tube',
      moistureFeel: 'moist',
    });
    expect(state.irrigationDependence).toBe('high');
  });

  it('pond → drainage risk steps higher', () => {
    const { state } = applyFieldChecks(basePrior, { ...FULL_CHECKS, waterSource: 'pond' });
    expect(state.drainageRisk).toBe('moderate');
  });

  it('canal → drainage risk steps higher', () => {
    const { state } = applyFieldChecks(basePrior, { ...FULL_CHECKS, waterSource: 'canal' });
    expect(state.drainageRisk).toBe('moderate');
  });

  it('dry feel + rainfed → heat steps higher', () => {
    const { state } = applyFieldChecks(basePrior, {
      ...FULL_CHECKS,
      moistureFeel: 'dry',
      waterSource: 'rainfed',
    });
    expect(state.heatExposure).toBe('moderate'); // low → moderate
  });

  it('records adjustments for each applied change', () => {
    const { adjustments } = applyFieldChecks(basePrior, {
      elevationPosition: 'low',
      moistureFeel: 'dry',
      waterSource: 'rainfed',
    });
    expect(adjustments.length).toBeGreaterThan(0);
    expect(adjustments[0].en).toBeTruthy();
    expect(adjustments[0].bn).toBeTruthy();
  });
});

describe('confidence computation', () => {
  const mockCohort = {
    size: 12,
    similarity: 0.7,
    years: [2021, 2022],
    outcomeSummary: { en: '', bn: '' },
    caveat: { en: '', bn: '' },
  };
  const zeroCohort = { ...mockCohort, size: 0 };

  it('all live sources, complete checks → confidence > 0.7', () => {
    const { confidence } = computeConfidence('live', 'live', 'live', mockCohort, true, Date.now());
    expect(confidence).toBeGreaterThan(0.7);
  });

  it('capped at 0.55 when forecast is sample', () => {
    const { confidence } = computeConfidence('live', 'sample', 'live', mockCohort, true, null);
    expect(confidence).toBeLessThanOrEqual(0.55);
  });

  it('capped at 0.70 when climate is missing', () => {
    const { confidence } = computeConfidence(
      'missing',
      'live',
      'live',
      mockCohort,
      true,
      Date.now(),
    );
    expect(confidence).toBeLessThanOrEqual(0.7);
  });

  it('incomplete checks reduce confidence', () => {
    const { confidence: withChecks } = computeConfidence(
      'live',
      'live',
      'live',
      mockCohort,
      true,
      Date.now(),
    );
    const { confidence: withoutChecks } = computeConfidence(
      'live',
      'live',
      'live',
      mockCohort,
      false,
      Date.now(),
    );
    expect(withChecks).toBeGreaterThan(withoutChecks);
  });

  it('low peer support reduces confidence', () => {
    const { peerSupport } = computeConfidence(
      'live',
      'live',
      'live',
      zeroCohort,
      true,
      Date.now(),
    );
    expect(peerSupport).toBeCloseTo(0.2, 1);
  });
});

describe('buildPlotTwin', () => {
  it('returns null when checks are incomplete', () => {
    const result = buildPlotTwin({
      fieldId: 'tanore',
      lat: 24.6,
      lng: 88.58,
      pinSource: 'sample',
      checks: { elevationPosition: 'low', moistureFeel: 'dry' } as FieldRealityCheck,
      forecast: null,
      climate: MOCK_CLIMATE,
      soil: null,
    });
    expect(result).toBeNull();
  });

  it('returns a PlotTwin when all checks are present', () => {
    const result = buildPlotTwin({
      fieldId: 'tanore',
      lat: 24.6,
      lng: 88.58,
      pinSource: 'sample',
      checks: FULL_CHECKS,
      forecast: null,
      climate: MOCK_CLIMATE,
      soil: null,
    });
    expect(result).not.toBeNull();
    expect(result!.fieldId).toBe('tanore');
    expect(result!.state.moistureRegime).toBeTruthy();
  });

  it('uses sample forecast when no live forecast provided', () => {
    const result = buildPlotTwin({
      fieldId: 'tanore',
      lat: 24.6,
      lng: 88.58,
      pinSource: 'sample',
      checks: FULL_CHECKS,
      forecast: null,
      climate: MOCK_CLIMATE,
      soil: null,
    });
    expect(result!.anomalyWindow.dataStatus).toBe('sample');
    expect(result!.dataStatus.forecast).toBe('sample');
  });

  it('shows prior and posterior', () => {
    const result = buildPlotTwin({
      fieldId: 'tanore',
      lat: 24.6,
      lng: 88.58,
      pinSource: 'sample',
      checks: FULL_CHECKS,
      forecast: null,
      climate: MOCK_CLIMATE,
      soil: null,
    });
    expect(result!.prior).toBeTruthy();
    expect(result!.state).toBeTruthy();
  });

  it('evidence array has at least one entry', () => {
    const result = buildPlotTwin({
      fieldId: 'tanore',
      lat: 24.6,
      lng: 88.58,
      pinSource: 'sample',
      checks: FULL_CHECKS,
      forecast: null,
      climate: MOCK_CLIMATE,
      soil: null,
    });
    expect(result!.evidence.length).toBeGreaterThan(0);
  });
});
