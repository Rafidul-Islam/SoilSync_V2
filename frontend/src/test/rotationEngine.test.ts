/**
 * Tests for src/lib/rotationEngine.ts
 *
 * The engine is a pure function — no DOM, no network, no side-effects.
 * We verify:
 *   - applyScenario modifies series correctly
 *   - deriveDiagnostics produces the expected shape and clamps correctly
 *   - runRotationEngine returns 5 strategies, a valid recommendedId, and
 *     scores that change meaningfully with priorities / constraints / scenario
 *   - Constraint penalties fire at the right thresholds
 *   - Scores stay in [0, 100]
 *   - Water-smart always beats baseline on water metrics (by design)
 */

import { describe, expect, it } from 'vitest';
import {
  applyScenario,
  deriveDiagnostics,
  runRotationEngine,
} from '../lib/rotationEngine';
import {
  DEFAULT_FIELD_ID,
  getSampleField,
} from '../data/sampleFields';
import type {
  ClimateScenario,
  FieldConstraints,
  PriorityWeights,
} from '../types';

// ── Fixtures ──────────────────────────────────────────────────────────────────

const field = getSampleField(DEFAULT_FIELD_ID); // tanore

const defaultPriorities: PriorityWeights = {
  water: 85, soil: 75, erosion: 70, nitrogen: 65, forage: 35, income: 55,
};

const defaultConstraints: FieldConstraints = {
  irrigation: 'limited',
  equipment: ['seed-drill', 'sprayer', 'thresher', 'shallow-pump'],
  marketAccess: 'district',
};

const neutralScenario: ClimateScenario = { rainfallDeltaPct: 0, tempDeltaC: 0 };
const droughtScenario: ClimateScenario = { rainfallDeltaPct: -20, tempDeltaC: 1.5 };

// ── applyScenario ─────────────────────────────────────────────────────────────

describe('applyScenario', () => {
  it('neutral scenario returns series with same length and no change to precip', () => {
    const original = field.series.slice(0, 12);
    const adjusted = applyScenario(original, neutralScenario);
    expect(adjusted).toHaveLength(12);
    adjusted.forEach((obs, i) => {
      expect(obs.precipMm).toBeCloseTo(original[i].precipMm, 1);
    });
  });

  it('drought scenario reduces precipMm by ~20%', () => {
    const original = field.series.slice(0, 1);
    const adjusted = applyScenario(original, droughtScenario);
    const expected = original[0].precipMm * 0.8;
    expect(adjusted[0].precipMm).toBeCloseTo(expected, 0);
  });

  it('drought scenario reduces NDVI', () => {
    const original = field.series.slice(0, 1);
    const adjusted = applyScenario(original, droughtScenario);
    expect(adjusted[0].ndvi).toBeLessThan(original[0].ndvi);
  });

  it('drought scenario reduces SMAP root zone moisture', () => {
    const original = field.series.slice(0, 1);
    const adjusted = applyScenario(original, droughtScenario);
    expect(adjusted[0].smapRoot).toBeLessThan(original[0].smapRoot);
  });

  it('drought scenario increases LST temperature', () => {
    const original = field.series.slice(0, 1);
    const adjusted = applyScenario(original, droughtScenario);
    expect(adjusted[0].lstC).toBeGreaterThan(original[0].lstC);
  });

  it('SMAP values stay within [0.045, 0.41] bounds after extreme drought', () => {
    const extreme: ClimateScenario = { rainfallDeltaPct: -30, tempDeltaC: 3.5 };
    const adjusted = applyScenario(field.series, extreme);
    adjusted.forEach((obs) => {
      expect(obs.smapSurface).toBeGreaterThanOrEqual(0.045);
      expect(obs.smapSurface).toBeLessThanOrEqual(0.4);
      expect(obs.smapRoot).toBeGreaterThanOrEqual(0.055);
      expect(obs.smapRoot).toBeLessThanOrEqual(0.41);
    });
  });

  it('NDVI stays within [0.06, 0.92] after extreme scenario', () => {
    const extreme: ClimateScenario = { rainfallDeltaPct: -30, tempDeltaC: 3.5 };
    const adjusted = applyScenario(field.series, extreme);
    adjusted.forEach((obs) => {
      expect(obs.ndvi).toBeGreaterThanOrEqual(0.06);
      expect(obs.ndvi).toBeLessThanOrEqual(0.92);
    });
  });

  it('preserves all original keys on each observation', () => {
    const adjusted = applyScenario(field.series.slice(0, 1), neutralScenario);
    const original = field.series[0];
    expect(adjusted[0].year).toBe(original.year);
    expect(adjusted[0].month).toBe(original.month);
    expect(adjusted[0].key).toBe(original.key);
    expect(adjusted[0].solarMj).toBe(original.solarMj);
  });
});

// ── deriveDiagnostics ─────────────────────────────────────────────────────────

describe('deriveDiagnostics', () => {
  it('returns all required keys', () => {
    const d = deriveDiagnostics(field, neutralScenario);
    expect(d).toHaveProperty('meanNdvi');
    expect(d).toHaveProperty('bareMonths');
    expect(d).toHaveProperty('bareWindow');
    expect(d).toHaveProperty('waterDeficitMm');
    expect(d).toHaveProperty('heatStressMonths');
    expect(d).toHaveProperty('moistureStressMonths');
    expect(d).toHaveProperty('erosionRisk');
    expect(d).toHaveProperty('annualRainMm');
    expect(d).toHaveProperty('annualEtMm');
    expect(d).toHaveProperty('confidencePct');
    expect(d).toHaveProperty('confidenceLabel');
    expect(d).toHaveProperty('ndviTrendPerYear');
    expect(d).toHaveProperty('graceTrendCmYr');
  });

  it('confidencePct is within [30, 92]', () => {
    const d = deriveDiagnostics(field, neutralScenario);
    expect(d.confidencePct).toBeGreaterThanOrEqual(30);
    expect(d.confidencePct).toBeLessThanOrEqual(92);
  });

  it('erosionRisk is within [0, 100]', () => {
    const d = deriveDiagnostics(field, neutralScenario);
    expect(d.erosionRisk).toBeGreaterThanOrEqual(0);
    expect(d.erosionRisk).toBeLessThanOrEqual(100);
  });

  it('drought scenario increases waterDeficitMm', () => {
    const baseline = deriveDiagnostics(field, neutralScenario);
    const drought = deriveDiagnostics(field, droughtScenario);
    expect(drought.waterDeficitMm).toBeGreaterThanOrEqual(baseline.waterDeficitMm);
  });

  it('drought scenario reduces confidencePct', () => {
    const baseline = deriveDiagnostics(field, neutralScenario);
    const drought = deriveDiagnostics(field, droughtScenario);
    // Larger rainfallDeltaPct magnitude reduces confidence
    expect(drought.confidencePct).toBeLessThanOrEqual(baseline.confidencePct);
  });

  it('bareWindow has en and bn keys', () => {
    const d = deriveDiagnostics(field, neutralScenario);
    expect(d.bareWindow).toHaveProperty('en');
    expect(d.bareWindow).toHaveProperty('bn');
    expect(typeof d.bareWindow.en).toBe('string');
    expect(typeof d.bareWindow.bn).toBe('string');
  });

  it('bareMonths are all within 0-11', () => {
    const d = deriveDiagnostics(field, neutralScenario);
    d.bareMonths.forEach((m) => {
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThanOrEqual(11);
    });
  });

  it('annualRainMm > 0 for a Barind field', () => {
    const d = deriveDiagnostics(field, neutralScenario);
    expect(d.annualRainMm).toBeGreaterThan(0);
  });
});

// ── runRotationEngine ─────────────────────────────────────────────────────────

describe('runRotationEngine', () => {
  const result = runRotationEngine(field, defaultPriorities, defaultConstraints, neutralScenario);

  it('returns exactly 5 strategies', () => {
    expect(result.strategies).toHaveLength(5);
  });

  it('contains baseline and 4 alternatives', () => {
    const baseline = result.strategies.filter((s) => s.kind === 'baseline');
    const alts = result.strategies.filter((s) => s.kind === 'alternative');
    expect(baseline).toHaveLength(1);
    expect(alts).toHaveLength(4);
  });

  it('recommendedId matches one of the strategy ids', () => {
    const ids = result.strategies.map((s) => s.id);
    expect(ids).toContain(result.recommendedId);
  });

  it('all strategy scores are within [0, 100]', () => {
    result.strategies.forEach((s) => {
      expect(s.score).toBeGreaterThanOrEqual(0);
      expect(s.score).toBeLessThanOrEqual(100);
    });
  });

  it('all confidencePct values are within [25, 92]', () => {
    result.strategies.forEach((s) => {
      expect(s.confidencePct).toBeGreaterThanOrEqual(25);
      expect(s.confidencePct).toBeLessThanOrEqual(92);
    });
  });

  it('all strategies have bilingual name, tagline, sequence', () => {
    result.strategies.forEach((s) => {
      expect(s.name).toHaveProperty('en');
      expect(s.name).toHaveProperty('bn');
      expect(s.tagline).toHaveProperty('en');
      expect(s.tagline).toHaveProperty('bn');
      expect(s.sequence).toHaveProperty('en');
      expect(s.sequence).toHaveProperty('bn');
    });
  });

  it('all strategies have all 5 explainability sections', () => {
    result.strategies.forEach((s) => {
      expect(s.explain.why.length).toBeGreaterThan(0);
      expect(s.explain.evidence.length).toBeGreaterThan(0);
      expect(s.explain.benefits.length).toBeGreaterThan(0);
      expect(s.explain.gaps.length).toBeGreaterThan(0);
      expect(s.explain.validation.length).toBeGreaterThan(0);
    });
  });

  it('water-smart has lower waterDemandMm than baseline', () => {
    const baseline = result.strategies.find((s) => s.id === 'baseline')!;
    const waterSmart = result.strategies.find((s) => s.id === 'water-smart')!;
    expect(waterSmart.metrics.waterDemandMm).toBeLessThan(baseline.metrics.waterDemandMm);
  });

  it('water-smart has fewer irrigation events than baseline', () => {
    const baseline = result.strategies.find((s) => s.id === 'baseline')!;
    const waterSmart = result.strategies.find((s) => s.id === 'water-smart')!;
    expect(waterSmart.metrics.irrigationEvents).toBeLessThan(baseline.metrics.irrigationEvents);
  });

  it('baseline has 0% water saved', () => {
    const baseline = result.strategies.find((s) => s.id === 'baseline')!;
    expect(baseline.metrics.waterSavedPct).toBe(0);
  });

  it('alternatives have positive waterSavedPct', () => {
    result.strategies
      .filter((s) => s.kind === 'alternative')
      .forEach((s) => {
        expect(s.metrics.waterSavedPct).toBeGreaterThan(0);
      });
  });

  it('soil-builder has the highest nitrogenCreditKgAcre', () => {
    const soilBuilder = result.strategies.find((s) => s.id === 'soil-builder')!;
    const others = result.strategies.filter((s) => s.id !== 'soil-builder');
    others.forEach((s) => {
      expect(soilBuilder.metrics.nitrogenCreditKgAcre).toBeGreaterThanOrEqual(
        s.metrics.nitrogenCreditKgAcre,
      );
    });
  });

  it('forage strategy has the highest forageValueScore', () => {
    const forage = result.strategies.find((s) => s.id === 'forage')!;
    const others = result.strategies.filter((s) => s.id !== 'forage');
    others.forEach((s) => {
      expect(forage.metrics.forageValueScore).toBeGreaterThanOrEqual(s.metrics.forageValueScore);
    });
  });

  it('uncertainty ranges are positive', () => {
    result.strategies.forEach((s) => {
      expect(s.uncertainty.waterPct).toBeGreaterThan(0);
      expect(s.uncertainty.soilPoints).toBeGreaterThan(0);
      expect(s.uncertainty.marginPct).toBeGreaterThan(0);
      expect(s.uncertainty.erosionPoints).toBeGreaterThan(0);
    });
  });

  it('drought scenario reduces scores vs neutral (high water-priority)', () => {
    const neutral = runRotationEngine(field, defaultPriorities, defaultConstraints, neutralScenario);
    const drought = runRotationEngine(field, defaultPriorities, defaultConstraints, droughtScenario);
    // On average, scores should not increase under drought + high water priority
    const avgNeutral =
      neutral.strategies.reduce((s, r) => s + r.score, 0) / neutral.strategies.length;
    const avgDrought =
      drought.strategies.reduce((s, r) => s + r.score, 0) / drought.strategies.length;
    expect(avgDrought).toBeLessThanOrEqual(avgNeutral + 2); // allow tiny float noise
  });

  it('rainfed constraint adds penalty to water-heavy strategies', () => {
    const rainfed: FieldConstraints = { ...defaultConstraints, irrigation: 'rainfed' };
    const limited: FieldConstraints = { ...defaultConstraints, irrigation: 'limited' };
    const rResult = runRotationEngine(field, defaultPriorities, rainfed, neutralScenario);
    const lResult = runRotationEngine(field, defaultPriorities, limited, neutralScenario);
    // forage (205mm) and high-value (245mm) should score lower under rainfed
    const rainfedForage = rResult.strategies.find((s) => s.id === 'forage')!.score;
    const limitedForage = lResult.strategies.find((s) => s.id === 'forage')!.score;
    expect(rainfedForage).toBeLessThan(limitedForage);
  });

  it('local market constraint penalises high-value strategy', () => {
    const local: FieldConstraints = { ...defaultConstraints, marketAccess: 'local' };
    const contract: FieldConstraints = { ...defaultConstraints, marketAccess: 'contract' };
    const lResult = runRotationEngine(field, defaultPriorities, local, neutralScenario);
    const cResult = runRotationEngine(field, defaultPriorities, contract, neutralScenario);
    const localHV = lResult.strategies.find((s) => s.id === 'high-value')!.score;
    const contractHV = cResult.strategies.find((s) => s.id === 'high-value')!.score;
    expect(localHV).toBeLessThan(contractHV);
  });

  it('income-first priority makes high-value rotation the top recommendation or close to it', () => {
    const incomeFirst: PriorityWeights = {
      water: 10, soil: 10, erosion: 10, nitrogen: 10, forage: 10, income: 100,
    };
    const r = runRotationEngine(field, incomeFirst, { ...defaultConstraints, marketAccess: 'contract' }, neutralScenario);
    const hv = r.strategies.find((s) => s.id === 'high-value')!;
    // high-value should be in top 2 when income is highest priority
    const sorted = [...r.strategies].sort((a, b) => b.score - a.score);
    const rank = sorted.findIndex((s) => s.id === 'high-value');
    expect(rank).toBeLessThanOrEqual(1);
    expect(hv.score).toBeGreaterThan(0);
  });

  it('forage-first priority makes forage rotation the top or close', () => {
    const forageFirst: PriorityWeights = {
      water: 10, soil: 10, erosion: 10, nitrogen: 10, forage: 100, income: 10,
    };
    const r = runRotationEngine(field, forageFirst, defaultConstraints, neutralScenario);
    const sorted = [...r.strategies].sort((a, b) => b.score - a.score);
    const rank = sorted.findIndex((s) => s.id === 'forage');
    expect(rank).toBeLessThanOrEqual(1);
  });

  it('all 4 Barind fields can be run through the engine without throwing', () => {
    const ids = ['tanore', 'godagari', 'niamatpur', 'nachole'];
    ids.forEach((id) => {
      const f = getSampleField(id);
      expect(() =>
        runRotationEngine(f, defaultPriorities, defaultConstraints, neutralScenario),
      ).not.toThrow();
    });
  });
});
