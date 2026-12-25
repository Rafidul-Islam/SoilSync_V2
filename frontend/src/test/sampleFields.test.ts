/**
 * Tests for src/data/sampleFields.ts
 *
 * Verifies that sample data is deterministic, complete, and internally
 * consistent. These tests protect against accidental data corruption.
 */

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FIELD_ID,
  MONTH_LABELS,
  SAMPLE_FIELDS,
  SAMPLE_YEARS,
  getSampleField,
  latestObservation,
  seriesForYear,
} from '../data/sampleFields';

describe('SAMPLE_FIELDS', () => {
  it('contains exactly 4 fields', () => {
    expect(SAMPLE_FIELDS).toHaveLength(4);
  });

  it('contains the expected field IDs', () => {
    const ids = SAMPLE_FIELDS.map((f) => f.id);
    expect(ids).toContain('tanore');
    expect(ids).toContain('godagari');
    expect(ids).toContain('niamatpur');
    expect(ids).toContain('nachole');
  });

  it('every field has a bilingual name and district', () => {
    SAMPLE_FIELDS.forEach((f) => {
      expect(typeof f.name.en).toBe('string');
      expect(typeof f.name.bn).toBe('string');
      expect(typeof f.district.en).toBe('string');
      expect(typeof f.district.bn).toBe('string');
      expect(f.name.en.length).toBeGreaterThan(0);
    });
  });

  it('every field has a valid lat/lng in the Barind region', () => {
    SAMPLE_FIELDS.forEach((f) => {
      expect(f.lat).toBeGreaterThan(24);
      expect(f.lat).toBeLessThan(25);
      expect(f.lng).toBeGreaterThan(88);
      expect(f.lng).toBeLessThan(89);
    });
  });

  it('every field has 84 monthly observations (7 years × 12)', () => {
    SAMPLE_FIELDS.forEach((f) => {
      expect(f.series).toHaveLength(7 * 12);
    });
  });

  it('every field has a boundary with at least 3 points', () => {
    SAMPLE_FIELDS.forEach((f) => {
      expect(f.boundary.length).toBeGreaterThanOrEqual(3);
    });
  });

  it('boundary points stay within 0–100 SVG space', () => {
    SAMPLE_FIELDS.forEach((f) => {
      f.boundary.forEach((p) => {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(100);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(100);
      });
    });
  });

  it('every field has 4 vulnerability zones', () => {
    SAMPLE_FIELDS.forEach((f) => {
      expect(f.zones).toHaveLength(4);
      const types = f.zones.map((z) => z.type);
      expect(types).toContain('moisture');
      expect(types).toContain('heat');
      expect(types).toContain('erosion');
      expect(types).toContain('frost');
    });
  });

  it('zone severity values are within [0, 1]', () => {
    SAMPLE_FIELDS.forEach((f) => {
      f.zones.forEach((z) => {
        expect(z.severity).toBeGreaterThanOrEqual(0);
        expect(z.severity).toBeLessThanOrEqual(1);
      });
    });
  });

  it('pH is in plausible range for Barind soils (5.0–7.0)', () => {
    SAMPLE_FIELDS.forEach((f) => {
      expect(f.pH).toBeGreaterThanOrEqual(5.0);
      expect(f.pH).toBeLessThanOrEqual(7.0);
    });
  });

  it('organicMatterPct > 0', () => {
    SAMPLE_FIELDS.forEach((f) => {
      expect(f.organicMatterPct).toBeGreaterThan(0);
    });
  });

  it('groundwaterTrendMPerYear is negative (declining)', () => {
    SAMPLE_FIELDS.forEach((f) => {
      expect(f.groundwaterTrendMPerYear).toBeLessThan(0);
    });
  });
});

describe('getSampleField', () => {
  it('returns the correct field for a known ID', () => {
    const f = getSampleField('tanore');
    expect(f.id).toBe('tanore');
  });

  it('defaults to tanore for an unknown ID', () => {
    const f = getSampleField('unknown-field');
    expect(f.id).toBe(DEFAULT_FIELD_ID);
  });

  it('is deterministic — two calls return identical series', () => {
    const a = getSampleField('tanore');
    const b = getSampleField('tanore');
    expect(a.series[0].ndvi).toBe(b.series[0].ndvi);
    expect(a.series[83].precipMm).toBe(b.series[83].precipMm);
  });
});

describe('SAMPLE_YEARS', () => {
  it('contains 7 years from 2019 to 2025', () => {
    expect(SAMPLE_YEARS).toHaveLength(7);
    expect(SAMPLE_YEARS[0]).toBe(2019);
    expect(SAMPLE_YEARS[SAMPLE_YEARS.length - 1]).toBe(2025);
  });
});

describe('MONTH_LABELS', () => {
  it('has 12 entries', () => {
    expect(MONTH_LABELS).toHaveLength(12);
  });

  it('every label has en and bn', () => {
    MONTH_LABELS.forEach((m) => {
      expect(typeof m.en).toBe('string');
      expect(typeof m.bn).toBe('string');
    });
  });
});

describe('seriesForYear', () => {
  it('returns 12 observations for a valid year', () => {
    const field = getSampleField('tanore');
    const series = seriesForYear(field, 2023);
    expect(series).toHaveLength(12);
  });

  it('every observation has the correct year', () => {
    const field = getSampleField('tanore');
    const series = seriesForYear(field, 2022);
    series.forEach((o) => expect(o.year).toBe(2022));
  });

  it('returns months 1–12 in order', () => {
    const field = getSampleField('tanore');
    const series = seriesForYear(field, 2021);
    series.forEach((o, i) => expect(o.month).toBe(i + 1));
  });

  it('every observation has all required numeric fields', () => {
    const field = getSampleField('tanore');
    const obs = seriesForYear(field, 2025)[0];
    const numericFields = [
      'ndvi', 'evi', 'smapSurface', 'smapRoot', 'graceTwsaCm', 'graceTrendCmYr',
      'esi', 'lstC', 'etMm', 'precipMm', 'tmaxC', 'tminC', 'frostRiskDays',
      'solarMj', 'opticalCoverage', 'smapQuality',
    ] as const;
    numericFields.forEach((k) => {
      expect(typeof obs[k]).toBe('number');
      expect(isNaN(obs[k])).toBe(false);
    });
  });
});

describe('latestObservation', () => {
  it('returns the December 2025 observation for tanore', () => {
    const field = getSampleField('tanore');
    const obs = latestObservation(field);
    expect(obs.year).toBe(2025);
    expect(obs.month).toBe(12);
  });
});

describe('MonthlyObservation data quality', () => {
  const field = getSampleField('tanore');

  it('NDVI stays in [0, 1]', () => {
    field.series.forEach((o) => {
      expect(o.ndvi).toBeGreaterThanOrEqual(0);
      expect(o.ndvi).toBeLessThanOrEqual(1);
    });
  });

  it('ESI stays in [0, 1]', () => {
    field.series.forEach((o) => {
      expect(o.esi).toBeGreaterThanOrEqual(0);
      expect(o.esi).toBeLessThanOrEqual(1);
    });
  });

  it('smapRoot stays in [0, 0.5]', () => {
    field.series.forEach((o) => {
      expect(o.smapRoot).toBeGreaterThanOrEqual(0);
      expect(o.smapRoot).toBeLessThanOrEqual(0.5);
    });
  });

  it('precipMm >= 0', () => {
    field.series.forEach((o) => {
      expect(o.precipMm).toBeGreaterThanOrEqual(0);
    });
  });

  it('tmax > tmin for every month', () => {
    field.series.forEach((o) => {
      expect(o.tmaxC).toBeGreaterThan(o.tminC);
    });
  });

  it('key follows YYYY-MM format', () => {
    field.series.forEach((o) => {
      expect(o.key).toMatch(/^\d{4}-\d{2}$/);
    });
  });

  it('2023 is a noticeably drier year than 2020 (annual precip)', () => {
    const precip2023 = seriesForYear(field, 2023).reduce((s, o) => s + o.precipMm, 0);
    const precip2020 = seriesForYear(field, 2020).reduce((s, o) => s + o.precipMm, 0);
    expect(precip2023).toBeLessThan(precip2020);
  });
});
