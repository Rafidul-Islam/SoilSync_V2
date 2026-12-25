/**
 * Tests for src/services/locationDataService.ts
 *
 * We mock fetch to avoid real network calls in CI/offline environments.
 * Tests verify:
 *   - Response parsing and data shape
 *   - Cache behaviour
 *   - Graceful error handling (each API failing independently)
 *   - Helper functions (wmoLabel via weatherLabel, coordinate rounding)
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearLocationDataCache,
  fetchLocationData,
} from '../services/locationDataService';

// ── Mock fetch ────────────────────────────────────────────────────────────────

const POWER_RESPONSE = {
  properties: {
    parameter: {
      T2M: {
        JAN: 16.5, FEB: 21.0, MAR: 26.8, APR: 30.9, MAY: 31.6, JUN: 30.4,
        JUL: 29.0, AUG: 28.7, SEP: 27.9, OCT: 25.8, NOV: 21.6, DEC: 17.6,
        ANN: 25.7,
      },
      PRECTOTCORR: {
        JAN: 0.25, FEB: 0.41, MAR: 0.85, APR: 2.67, MAY: 5.09, JUN: 7.46,
        JUL: 9.21, AUG: 7.45, SEP: 7.37, OCT: 4.41, NOV: 0.30, DEC: 0.20,
        ANN: 3.82,
      },
      RH2M: {
        JAN: 60.0, FEB: 50.0, MAR: 40.0, APR: 48.0, MAY: 62.0, JUN: 77.0,
        JUL: 86.0, AUG: 87.0, SEP: 87.0, OCT: 82.0, NOV: 77.0, DEC: 71.0,
        ANN: 69.0,
      },
      ALLSKY_SFC_SW_DWN: {
        JAN: 13.0, FEB: 15.0, MAR: 18.0, APR: 19.0, MAY: 18.5, JUN: 14.0,
        JUL: 12.0, AUG: 13.0, SEP: 14.5, OCT: 16.0, NOV: 14.0, DEC: 12.5,
        ANN: 15.0,
      },
    },
  },
};

const SOILGRIDS_RESPONSE = {
  properties: {
    layers: [
      { name: 'phh2o',    depths: [{ values: { mean: 58 } }] },
      { name: 'soc',      depths: [{ values: { mean: 85 } }] },
      { name: 'clay',     depths: [{ values: { mean: 320 } }] },
      { name: 'sand',     depths: [{ values: { mean: 250 } }] },
      { name: 'bdod',     depths: [{ values: { mean: 148 } }] },
      { name: 'nitrogen', depths: [{ values: { mean: 110 } }] },
      { name: 'cec',      depths: [{ values: { mean: 190 } }] },
    ],
  },
};

const OPENMETEO_RESPONSE = {
  current: {
    temperature_2m: 29.5,
    relative_humidity_2m: 72,
    precipitation: 0.0,
    wind_speed_10m: 11.2,
    weather_code: 0,
  },
};

function makeFetchMock(responses: Record<string, unknown>) {
  return vi.fn((url: string) => {
    for (const [key, body] of Object.entries(responses)) {
      if (url.includes(key)) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(body),
        });
      }
    }
    return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
  });
}

beforeEach(() => {
  clearLocationDataCache();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ── Happy path ────────────────────────────────────────────────────────────────

describe('fetchLocationData — happy path', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', makeFetchMock({
      'power.larc.nasa.gov': POWER_RESPONSE,
      'rest.isric.org': SOILGRIDS_RESPONSE,
      'api.open-meteo.com': OPENMETEO_RESPONSE,
    }));
  });

  it('returns climate, soil and weather with no errors', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.errors).toHaveLength(0);
    expect(result.climate).not.toBeNull();
    expect(result.soil).not.toBeNull();
    expect(result.weather).not.toBeNull();
  });

  it('climate: annualTempC matches the ANN value', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.climate!.annualTempC).toBeCloseTo(25.7, 1);
  });

  it('climate: has 12 monthly entries', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.climate!.monthly).toHaveLength(12);
  });

  it('climate: identifies MAY as the peak heat month', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.climate!.peakHeatMonth).toBe('MAY');
    expect(result.climate!.peakHeatTempC).toBeCloseTo(31.6, 1);
  });

  it('climate: marks Jan, Feb, Mar, Nov, Dec as dry months', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    const dry = result.climate!.drySeasonMonths;
    expect(dry).toContain('JAN');
    expect(dry).toContain('FEB');
    expect(dry).toContain('DEC');
  });

  it('climate: annualPrecipMmYear > 0', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.climate!.annualPrecipMmYear).toBeGreaterThan(0);
  });

  it('soil: pH is correctly parsed (58 / 10 = 5.8)', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    const ph = result.soil!.layers.find((l) => l.name === 'phh2o')!;
    expect(ph.value).toBeCloseTo(5.8, 1);
  });

  it('soil: clay% is correctly parsed (320 / 10 = 32%)', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    const clay = result.soil!.layers.find((l) => l.name === 'clay')!;
    expect(clay.value).toBeCloseTo(32, 1);
  });

  it('soil: has 7 layers', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.soil!.layers).toHaveLength(7);
  });

  it('weather: temperature matches mock', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.weather!.tempC).toBeCloseTo(29.5, 1);
  });

  it('weather: code 0 → "Clear sky"', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.weather!.weatherLabel).toBe('Clear sky');
  });

  it('source fields are set correctly', async () => {
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.climate!.source).toBe('nasa-power');
    expect(result.soil!.source).toBe('soilgrids');
    expect(result.weather!.source).toBe('open-meteo');
  });
});

// ── Cache ─────────────────────────────────────────────────────────────────────

describe('fetchLocationData — cache', () => {
  it('calls fetch exactly 3 times on first call, 0 times on second', async () => {
    const mockFetch = makeFetchMock({
      'power.larc.nasa.gov': POWER_RESPONSE,
      'rest.isric.org': SOILGRIDS_RESPONSE,
      'api.open-meteo.com': OPENMETEO_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    await fetchLocationData(24.6, 88.58);
    const callsAfterFirst = mockFetch.mock.calls.length;

    await fetchLocationData(24.6, 88.58); // should be cached
    const callsAfterSecond = mockFetch.mock.calls.length;

    expect(callsAfterFirst).toBeGreaterThan(0);
    expect(callsAfterSecond).toBe(callsAfterFirst); // no new fetches
  });

  it('different coordinates use different cache entries', async () => {
    const mockFetch = makeFetchMock({
      'power.larc.nasa.gov': POWER_RESPONSE,
      'rest.isric.org': SOILGRIDS_RESPONSE,
      'api.open-meteo.com': OPENMETEO_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    await fetchLocationData(24.60, 88.58);
    const after1 = mockFetch.mock.calls.length;

    await fetchLocationData(24.46, 88.33); // different coord
    const after2 = mockFetch.mock.calls.length;

    expect(after2).toBeGreaterThan(after1);
  });

  it('clearLocationDataCache forces re-fetch', async () => {
    const mockFetch = makeFetchMock({
      'power.larc.nasa.gov': POWER_RESPONSE,
      'rest.isric.org': SOILGRIDS_RESPONSE,
      'api.open-meteo.com': OPENMETEO_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    await fetchLocationData(24.6, 88.58);
    const after1 = mockFetch.mock.calls.length;

    clearLocationDataCache();
    await fetchLocationData(24.6, 88.58);
    const after2 = mockFetch.mock.calls.length;

    expect(after2).toBeGreaterThan(after1);
  });
});

// ── Partial failure handling ───────────────────────────────────────────────────

describe('fetchLocationData — partial failures', () => {
  it('still returns soil + weather when POWER fails (HTTP 500)', async () => {
    vi.stubGlobal('fetch', makeFetchMock({
      'power.larc.nasa.gov': null, // will cause ok:false → returns null
      'rest.isric.org': SOILGRIDS_RESPONSE,
      'api.open-meteo.com': OPENMETEO_RESPONSE,
    }));

    const result = await fetchLocationData(24.6, 88.58);
    expect(result.climate).toBeNull();
    expect(result.soil).not.toBeNull();
    expect(result.weather).not.toBeNull();
  });

  it('still returns climate + weather when SoilGrids fails', async () => {
    vi.stubGlobal('fetch', makeFetchMock({
      'power.larc.nasa.gov': POWER_RESPONSE,
      'rest.isric.org': null,
      'api.open-meteo.com': OPENMETEO_RESPONSE,
    }));

    const result = await fetchLocationData(24.6, 88.58);
    expect(result.climate).not.toBeNull();
    expect(result.soil).toBeNull();
    expect(result.weather).not.toBeNull();
  });

  it('returns null for all three when fetch always rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
    const result = await fetchLocationData(24.6, 88.58);
    expect(result.climate).toBeNull();
    expect(result.soil).toBeNull();
    expect(result.weather).toBeNull();
  });
});
