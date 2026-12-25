import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearForecastCache, fetchForecast } from '../services/forecastService';

function makeOpenMeteoResponse(overrides: Partial<Record<string, unknown>> = {}) {
  const base = {
    daily: {
      time: Array.from(
        { length: 14 },
        (_, i) => `2024-06-${String(i + 1).padStart(2, '0')}`,
      ),
      precipitation_sum: Array(14).fill(5.0),
      temperature_2m_max: Array(14).fill(32.0),
      temperature_2m_min: Array(14).fill(22.0),
      temperature_2m_mean: Array(14).fill(27.0),
      relative_humidity_2m_mean: Array(14).fill(70.0),
      wind_speed_10m_max: Array(14).fill(15.0),
      et0_fao_evapotranspiration: Array(14).fill(5.0),
    },
  };
  return { ...base, ...overrides };
}

beforeEach(() => {
  clearForecastCache();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fetchForecast — happy path', () => {
  it('returns 14 parsed days on a valid response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(makeOpenMeteoResponse()),
    }));

    const result = await fetchForecast(24.6, 88.58);
    expect(result).not.toBeNull();
    expect(result!.days).toHaveLength(14);
    expect(result!.dataStatus).toBe('live');
    expect(result!.source).toBe('open-meteo');
  });

  it('maps fields correctly', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(makeOpenMeteoResponse()),
    }));

    const result = await fetchForecast(24.6, 88.58);
    expect(result!.days[0].precipMm).toBe(5.0);
    expect(result!.days[0].tmaxC).toBe(32.0);
    expect(result!.days[0].tminC).toBe(22.0);
    expect(result!.days[0].tmeanC).toBe(27.0);
  });
});

describe('fetchForecast — error handling', () => {
  it('returns null on non-OK response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    const result = await fetchForecast(24.6, 88.58);
    expect(result).toBeNull();
  });

  it('returns null on malformed response (missing daily)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ notDaily: {} }),
    }));
    const result = await fetchForecast(24.6, 88.58);
    expect(result).toBeNull();
  });

  it('returns null when arrays have fewer than 14 entries', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve(
          makeOpenMeteoResponse({
            daily: { ...makeOpenMeteoResponse().daily, time: ['2024-06-01'] },
          }),
        ),
    }));
    const result = await fetchForecast(24.6, 88.58);
    expect(result).toBeNull();
  });

  it('returns null when a numeric array contains null', async () => {
    const badResponse = makeOpenMeteoResponse();
    (badResponse.daily.precipitation_sum as (number | null)[])[3] = null;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(badResponse),
    }));
    const result = await fetchForecast(24.6, 88.58);
    expect(result).toBeNull();
  });

  it('returns null on network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
    const result = await fetchForecast(24.6, 88.58);
    expect(result).toBeNull();
  });
});

describe('fetchForecast — cache', () => {
  it('returns cached result with dataStatus "cached"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(makeOpenMeteoResponse()),
    }));

    const first = await fetchForecast(24.6, 88.58);
    expect(first!.dataStatus).toBe('live');

    const second = await fetchForecast(24.6, 88.58);
    expect(second!.dataStatus).toBe('cached');
  });

  it('clearForecastCache forces a new fetch', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(makeOpenMeteoResponse()),
    });
    vi.stubGlobal('fetch', mockFetch);

    await fetchForecast(24.6, 88.58);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    clearForecastCache();
    await fetchForecast(24.6, 88.58);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('different coordinates use different cache entries', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(makeOpenMeteoResponse()),
    });
    vi.stubGlobal('fetch', mockFetch);

    await fetchForecast(24.6, 88.58);
    await fetchForecast(24.46, 88.33);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
