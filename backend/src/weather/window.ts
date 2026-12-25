import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { DailyForecast, DataStatus, WeatherWindow } from '../types.js';

// ── NASA POWER climatology baseline (2001–2020) ──────────────────────────────

interface PowerPoint {
  id: string;
  lat: number;
  lng: number;
  /** mm/day by month index 0–11 */
  precip: number[];
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function loadClimatology(): PowerPoint[] {
  const here = dirname(fileURLToPath(import.meta.url));
  // Works from src/ (tsx) and dist/ (compiled, data copied alongside).
  const candidates = [join(here, '../data/nasa_power_climatology_2001_2020.json')];
  for (const p of candidates) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = JSON.parse(readFileSync(p, 'utf8')) as Record<string, any>;
      return Object.entries(raw).map(([id, f]) => ({
        id,
        lng: f.geometry.coordinates[0],
        lat: f.geometry.coordinates[1],
        precip: MONTHS.map((m) => Number(f.properties.parameter.PRECTOTCORR[m])),
      }));
    } catch {
      // try next
    }
  }
  return [];
}

const CLIMATOLOGY = loadClimatology();

/** Nearest NASA POWER point, only if it is within ~1° (Barind coverage today). */
function nearestPowerPoint(lat: number, lng: number): PowerPoint | null {
  let best: PowerPoint | null = null;
  let bestD = Infinity;
  for (const p of CLIMATOLOGY) {
    const d = Math.hypot(p.lat - lat, p.lng - lng);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best && bestD <= 1 ? best : null;
}

// ── Forecast fetch (Open-Meteo, key-free) ────────────────────────────────────

const TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { days: DailyForecast[]; at: number }>();

export function clearWeatherCache(): void {
  cache.clear();
}

export async function fetchOpenMeteo(
  lat: number,
  lng: number,
  fetchImpl: typeof fetch = fetch,
): Promise<{ days: DailyForecast[]; status: DataStatus } | null> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return { days: hit.days, status: 'cached' };
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
      '&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,sunshine_duration' +
      '&forecast_days=14&timezone=auto';
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = ((await res.json()) as any)?.daily;
    if (!d || !Array.isArray(d.time) || d.time.length < 7) return null;
    const days: DailyForecast[] = d.time.slice(0, 14).map((date: string, i: number) => ({
      date,
      precipMm: Number(d.precipitation_sum[i] ?? 0),
      tmaxC: Number(d.temperature_2m_max[i]),
      tminC: Number(d.temperature_2m_min[i]),
      windKmh: Number(d.wind_speed_10m_max[i] ?? 0),
      ...(Array.isArray(d.sunshine_duration) && d.sunshine_duration[i] != null
        ? { sunshineH: Number((Number(d.sunshine_duration[i]) / 3600).toFixed(1)) }
        : {}),
    }));
    if (days.some((x) => !Number.isFinite(x.tmaxC) || !Number.isFinite(x.precipMm))) return null;
    cache.set(key, { days, at: Date.now() });
    return { days, status: 'live' };
  } catch {
    return null;
  }
}

/**
 * Deterministic sample window built from the NASA POWER monthly climatology.
 * Used only when the live forecast is unavailable, and always labelled 'sample'.
 */
export function buildSampleDays(lat: number, lng: number, start: Date): DailyForecast[] {
  const point = nearestPowerPoint(lat, lng) ?? CLIMATOLOGY[0];
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(start.getTime() + i * 86400000);
    const m = d.getUTCMonth();
    const mean = point ? point.precip[m] : 3;
    // Rain on roughly every third day at 3× the daily mean keeps the monthly total.
    const precip = i % 3 === 1 ? Number((mean * 3).toFixed(1)) : 0;
    const tmax = [25, 28, 33, 36, 35, 33, 32, 32, 32, 31, 29, 26][m];
    return {
      date: d.toISOString().slice(0, 10),
      precipMm: precip,
      tmaxC: tmax,
      tminC: tmax - 10,
      windKmh: 10,
    };
  });
}

// ── Window statistics ─────────────────────────────────────────────────────────

const HEAVY_RAIN_MM = 30;
const DRY_DAY_MM = 2;
const HOT_DAY_C = 35;

function sum(xs: number[]): number {
  return Number(xs.reduce((s, x) => s + x, 0).toFixed(1));
}

export function longestDrySpell(days: DailyForecast[]): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = d.precipMm < DRY_DAY_MM ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** Longest run of days with < 2 h sunshine; null when no day reports sunshine. */
export function longestLowSunRun(days: DailyForecast[]): number | null {
  if (!days.some((d) => typeof d.sunshineH === 'number')) return null;
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = typeof d.sunshineH === 'number' && d.sunshineH < 2 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function summariseWindow(
  days: DailyForecast[],
  meta: { lat: number; lng: number; source: string; dataStatus: DataStatus },
): WeatherWindow {
  const next3 = days.slice(0, 3);
  const next2 = days.slice(0, 2);
  const totalRainMm = sum(days.map((d) => d.precipMm));

  const point = nearestPowerPoint(meta.lat, meta.lng);
  let baselineRainMm: number | null = null;
  if (point) {
    baselineRainMm = sum(days.map((d) => point.precip[new Date(`${d.date}T00:00:00Z`).getUTCMonth()]));
  }
  // Anomaly is meaningless when the normal is near zero (dry season).
  const rainfallAnomalyPct =
    baselineRainMm !== null && baselineRainMm >= 10
      ? Math.round(((totalRainMm - baselineRainMm) / baselineRainMm) * 100)
      : null;

  return {
    start: days[0]?.date ?? '',
    end: days[days.length - 1]?.date ?? '',
    days,
    source: meta.source,
    dataStatus: meta.dataStatus,
    rain3dMm: sum(next3.map((d) => d.precipMm)),
    rain2dMm: sum(next2.map((d) => d.precipMm)),
    maxDailyRain3dMm: Math.max(0, ...next3.map((d) => d.precipMm)),
    heavyRainDays: days.filter((d) => d.precipMm >= HEAVY_RAIN_MM).length,
    longestDrySpell: longestDrySpell(days),
    hotDays: days.filter((d) => d.tmaxC >= HOT_DAY_C).length,
    maxTmaxC: Math.max(...days.map((d) => d.tmaxC)),
    minTminC: Math.min(...days.map((d) => d.tminC)),
    coldDays: days.filter((d) => d.tminC < 10).length,
    longestLowSunRun: longestLowSunRun(days),
    maxWind2dKmh: Math.max(0, ...next2.map((d) => d.windKmh)),
    totalRainMm,
    baselineRainMm,
    rainfallAnomalyPct,
    baselineSource: point ? `NASA POWER 2001–2020 climatology (${point.id})` : null,
  };
}

/** Live forecast → cached → sample. Never throws. */
export async function getWeatherWindow(
  lat: number,
  lng: number,
  opts: { clientDays?: DailyForecast[]; fetchImpl?: typeof fetch; today?: Date } = {},
): Promise<WeatherWindow> {
  if (opts.clientDays && opts.clientDays.length >= 7) {
    return summariseWindow(opts.clientDays.slice(0, 14), { lat, lng, source: 'client:open-meteo', dataStatus: 'live' });
  }
  const live = await fetchOpenMeteo(lat, lng, opts.fetchImpl);
  if (live) return summariseWindow(live.days, { lat, lng, source: 'open-meteo', dataStatus: live.status });
  const days = buildSampleDays(lat, lng, opts.today ?? new Date());
  return summariseWindow(days, { lat, lng, source: 'sample:nasa-power-climatology', dataStatus: 'sample' });
}
