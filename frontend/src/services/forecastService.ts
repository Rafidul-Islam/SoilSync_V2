/**
 * forecastService.ts
 *
 * Fetches a 14-day daily forecast from Open-Meteo (no API key required).
 * Results are cached by coordinate (rounded to 0.01°) with a 30-minute TTL.
 *
 * Returns null on network failure, timeout, or malformed data — never throws
 * into the UI. The caller should check for null and fall back to sample data.
 */

export interface DailyForecast {
  date: string;    // YYYY-MM-DD
  precipMm: number;
  tmaxC: number;
  tminC: number;
  tmeanC: number;
  rhPct: number;
  windKmh: number;
  et0Mm: number;
}

export interface ForecastResult {
  source: 'open-meteo';
  lat: number;
  lng: number;
  days: DailyForecast[];
  fetchedAt: number;
  /** 'live' on a fresh fetch, 'cached' on a cache hit, 'sample' on fallback. */
  dataStatus: 'live' | 'cached' | 'sample';
}

// ── Cache ─────────────────────────────────────────────────────────────────────

interface CacheEntry {
  result: ForecastResult;
  expiresAt: number;
}

const FORECAST_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const cache = new Map<string, CacheEntry>();

function cacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

export function clearForecastCache(): void {
  cache.clear();
}

// ── Validation ────────────────────────────────────────────────────────────────

function allFinite(arr: (number | null | undefined)[]): arr is number[] {
  return arr.every((v) => typeof v === 'number' && Number.isFinite(v));
}

// ── Fetch ─────────────────────────────────────────────────────────────────────

/**
 * Fetch a 14-day daily forecast from Open-Meteo.
 * - Returns a ForecastResult with dataStatus 'live' on success.
 * - Returns a ForecastResult with dataStatus 'cached' on cache hit.
 * - Returns null on any failure (network, timeout, malformed response).
 */
export async function fetchForecast(lat: number, lng: number): Promise<ForecastResult | null> {
  const key = cacheKey(lat, lng);
  const now = Date.now();

  const cached = cache.get(key);
  if (cached && cached.expiresAt > now) {
    return { ...cached.result, dataStatus: 'cached' };
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
      `&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,temperature_2m_mean,` +
      `relative_humidity_2m_mean,wind_speed_10m_max,et0_fao_evapotranspiration` +
      `&forecast_days=14&timezone=auto`;

    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await res.json() as any;
    const d = json?.daily;
    if (!d) return null;

    const {
      time,
      precipitation_sum: precip,
      temperature_2m_max: tmax,
      temperature_2m_min: tmin,
      temperature_2m_mean: tmean,
      relative_humidity_2m_mean: rh,
      wind_speed_10m_max: wind,
      et0_fao_evapotranspiration: et0,
    } = d as { time: string[]; precipitation_sum: (number | null)[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; temperature_2m_mean: (number | null)[]; relative_humidity_2m_mean: (number | null)[]; wind_speed_10m_max: (number | null)[]; et0_fao_evapotranspiration: (number | null)[] };

    // Validate: arrays must exist, have length 14, and contain finite numbers.
    if (
      !Array.isArray(time) || time.length < 14 ||
      !Array.isArray(precip) || !Array.isArray(tmax) || !Array.isArray(tmin) ||
      !Array.isArray(tmean) || !Array.isArray(rh) || !Array.isArray(wind) ||
      !Array.isArray(et0) ||
      !allFinite(precip.slice(0, 14)) ||
      !allFinite(tmax.slice(0, 14)) ||
      !allFinite(tmin.slice(0, 14)) ||
      !allFinite(tmean.slice(0, 14)) ||
      !allFinite(rh.slice(0, 14)) ||
      !allFinite(wind.slice(0, 14)) ||
      !allFinite(et0.slice(0, 14))
    ) {
      return null;
    }

    const days: DailyForecast[] = (time as string[]).slice(0, 14).map((date, i) => ({
      date,
      precipMm: precip[i] as number,
      tmaxC: tmax[i] as number,
      tminC: tmin[i] as number,
      tmeanC: tmean[i] as number,
      rhPct: rh[i] as number,
      windKmh: wind[i] as number,
      et0Mm: et0[i] as number,
    }));

    const result: ForecastResult = {
      source: 'open-meteo',
      lat,
      lng,
      days,
      fetchedAt: now,
      dataStatus: 'live',
    };

    cache.set(key, { result, expiresAt: now + FORECAST_CACHE_TTL_MS });
    return result;
  } catch {
    return null;
  }
}
