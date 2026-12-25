/**
 * locationDataService.ts
 *
 * Fetches real soil + climate data for any lat/lng the farmer pins on the map.
 * All APIs used here are:
 *   • NASA POWER AG  — public, no auth, no key (climatology endpoint)
 *   • SoilGrids ISRIC — public, no auth, no key (REST v2)
 *   • Open-Meteo     — public, no auth, no key (current + historical)
 *
 * Runs in-browser. Results are cached in memory per coordinate (rounded to
 * 0.01°) so switching tabs doesn't re-fetch.
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export interface MonthlyClimate {
  month: string;   // 'JAN'...'DEC'
  tempC: number;   // mean T2M
  precipMm: number; // mm/day → we convert to mm/month
  rhPct: number;   // relative humidity %
  solarMj: number; // all-sky solar MJ/m²/day
}

export interface ClimateData {
  source: 'nasa-power';
  lat: number;
  lng: number;
  annualTempC: number;
  annualPrecipMmDay: number;
  annualPrecipMmYear: number;
  peakHeatMonth: string;
  peakHeatTempC: number;
  drySeasonMonths: string[];   // months below 1 mm/day
  monthly: MonthlyClimate[];
  fetchedAt: number;
}

export interface SoilLayer {
  name: string;         // e.g. 'phh2o'
  label: string;        // human-readable
  unit: string;
  value: number;        // mean for 0–30 cm
  valueDisplay: string; // formatted with unit
  confidence: 'high' | 'medium' | 'low';
  note: string;
}

export interface SoilData {
  source: 'soilgrids';
  lat: number;
  lng: number;
  layers: SoilLayer[];
  fetchedAt: number;
}

export interface CurrentWeather {
  source: 'open-meteo';
  lat: number;
  lng: number;
  tempC: number;
  relativeHumidity: number;
  precipMm: number;
  windSpeedKmh: number;
  weatherCode: number;
  weatherLabel: string;
  fetchedAt: number;
}

export interface LocationDataResult {
  climate: ClimateData | null;
  soil: SoilData | null;
  weather: CurrentWeather | null;
  errors: string[];
}

// ── Cache ─────────────────────────────────────────────────────────────────────

const cache = new Map<string, LocationDataResult>();

function cacheKey(lat: number, lng: number) {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

// ── WMO weather code → readable label ─────────────────────────────────────────

function wmoLabel(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 9) return 'Fog / depositing rime';
  if (code <= 19) return 'Drizzle';
  if (code <= 29) return 'Rain';
  if (code <= 39) return 'Snow';
  if (code <= 49) return 'Fog';
  if (code <= 59) return 'Drizzle';
  if (code <= 69) return 'Rain';
  if (code <= 79) return 'Snow grains';
  if (code <= 84) return 'Rain showers';
  if (code <= 94) return 'Snow showers';
  return 'Thunderstorm';
}

// ── NASA POWER climatology (2001–2020 baseline, monthly means) ───────────────

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_KEYS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'] as const;

async function fetchPowerClimatology(lat: number, lng: number): Promise<ClimateData | null> {
  try {
    const params = 'T2M,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN';
    const url =
      `https://power.larc.nasa.gov/api/temporal/climatology/point` +
      `?parameters=${params}&community=AG&longitude=${lng.toFixed(4)}&latitude=${lat.toFixed(4)}` +
      `&start=2001&end=2020&format=JSON`;

    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`POWER HTTP ${res.status}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await res.json() as any;
    const p = json?.properties?.parameter;
    if (!p) throw new Error('Unexpected POWER response shape');

    const monthly: MonthlyClimate[] = MONTH_KEYS.map((m, i) => ({
      month: m,
      tempC: p.T2M?.[m] ?? 0,
      precipMm: (p.PRECTOTCORR?.[m] ?? 0) * MONTH_DAYS[i],
      rhPct: p.RH2M?.[m] ?? 0,
      solarMj: p.ALLSKY_SFC_SW_DWN?.[m] ?? 0,
    }));

    const annualPrecipMmDay: number = p.PRECTOTCORR?.ANN ?? 0;
    const annualTempC: number = p.T2M?.ANN ?? 0;
    const annualPrecipMmYear = monthly.reduce((s, m) => s + m.precipMm, 0);

    const peakHeatIdx = monthly.reduce((best, m, i) => m.tempC > monthly[best].tempC ? i : best, 0);
    const drySeasonMonths = MONTH_KEYS.filter((m) => (p.PRECTOTCORR?.[m] ?? 0) < 1.0);

    return {
      source: 'nasa-power',
      lat, lng,
      annualTempC,
      annualPrecipMmDay,
      annualPrecipMmYear: Math.round(annualPrecipMmYear),
      peakHeatMonth: MONTH_KEYS[peakHeatIdx],
      peakHeatTempC: monthly[peakHeatIdx].tempC,
      drySeasonMonths,
      monthly,
      fetchedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

// ── SoilGrids ISRIC (REST v2, 0–30 cm weighted mean) ─────────────────────────

const SOIL_PROPS: { id: string; label: string; unit: string; divisor: number; note: string; confidence: 'high' | 'medium' | 'low' }[] = [
  { id: 'phh2o',         label: 'Soil pH (H₂O)',         unit: '',          divisor: 10,   confidence: 'high',   note: 'pH × 10 → divide by 10. 250 m resolution.' },
  { id: 'soc',           label: 'Organic carbon',         unit: 'g/kg',      divisor: 10,   confidence: 'medium', note: 'SOC g/kg dg/kg → divide by 10. 250 m.' },
  { id: 'clay',          label: 'Clay content',           unit: '%',         divisor: 10,   confidence: 'high',   note: 'g/100g × 10 → divide by 10. 250 m.' },
  { id: 'sand',          label: 'Sand content',           unit: '%',         divisor: 10,   confidence: 'high',   note: 'g/100g × 10 → divide by 10. 250 m.' },
  { id: 'bdod',          label: 'Bulk density',           unit: 'g/cm³',     divisor: 100,  confidence: 'medium', note: 'cg/cm³ → divide by 100. 250 m.' },
  { id: 'nitrogen',      label: 'Total nitrogen',         unit: 'g/kg',      divisor: 100,  confidence: 'medium', note: 'cg/kg → divide by 100. 250 m.' },
  { id: 'cec',           label: 'Cation exchange cap.',   unit: 'mmol/kg',   divisor: 10,   confidence: 'low',    note: 'mmol(c)/kg × 10 → divide by 10. 250 m.' },
];

async function fetchSoilGrids(lat: number, lng: number): Promise<SoilData | null> {
  try {
    const propList = SOIL_PROPS.map((p) => p.id).join(',');
    const url =
      `https://rest.isric.org/soilgrids/v2.0/properties/query` +
      `?lon=${lng.toFixed(4)}&lat=${lat.toFixed(4)}` +
      `&property=${propList}&depth=0-30cm&value=mean`;

    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`SoilGrids HTTP ${res.status}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await res.json() as any;
    const props = json?.properties?.layers as { name: string; depths: { values: { mean: number | null } }[] }[] | undefined;
    if (!props) throw new Error('Unexpected SoilGrids response shape');

    const layers: SoilLayer[] = SOIL_PROPS.map((def) => {
      const layer = props.find((l) => l.name === def.id);
      const rawValue = layer?.depths?.[0]?.values?.mean ?? null;
      const value = rawValue !== null ? rawValue / def.divisor : NaN;
      return {
        name: def.id,
        label: def.label,
        unit: def.unit,
        value,
        valueDisplay: isNaN(value) ? 'N/A' : `${value.toFixed(def.id === 'phh2o' ? 1 : 2)}${def.unit ? ' ' + def.unit : ''}`,
        confidence: def.confidence,
        note: def.note,
      };
    });

    return { source: 'soilgrids', lat, lng, layers, fetchedAt: Date.now() };
  } catch {
    return null;
  }
}

// ── Open-Meteo current weather (no key) ───────────────────────────────────────

async function fetchCurrentWeather(lat: number, lng: number): Promise<CurrentWeather | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code` +
      `&wind_speed_unit=kmh&timezone=auto`;

    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await res.json() as any;
    const c = json?.current;
    if (!c) throw new Error('Unexpected Open-Meteo shape');

    return {
      source: 'open-meteo',
      lat, lng,
      tempC: c.temperature_2m,
      relativeHumidity: c.relative_humidity_2m,
      precipMm: c.precipitation,
      windSpeedKmh: c.wind_speed_10m,
      weatherCode: c.weather_code,
      weatherLabel: wmoLabel(c.weather_code),
      fetchedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

// ── Main exported function ────────────────────────────────────────────────────

/**
 * Fetch climate, soil and current weather for a lat/lng.
 * Results are cached in memory (rounded to 0.01°) for the session lifetime.
 * All three requests run in parallel. Individual failures are silently
 * stored in `errors` so the UI can show partial data.
 */
export async function fetchLocationData(lat: number, lng: number): Promise<LocationDataResult> {
  const key = cacheKey(lat, lng);
  const cached = cache.get(key);
  if (cached) return cached;

  const errors: string[] = [];

  const [climate, soil, weather] = await Promise.all([
    fetchPowerClimatology(lat, lng).catch((e) => { errors.push(`NASA POWER: ${e}`); return null; }),
    fetchSoilGrids(lat, lng).catch((e) => { errors.push(`SoilGrids: ${e}`); return null; }),
    fetchCurrentWeather(lat, lng).catch((e) => { errors.push(`Open-Meteo: ${e}`); return null; }),
  ]);

  const result: LocationDataResult = { climate, soil, weather, errors };
  cache.set(key, result);
  return result;
}

/** Clear the in-memory cache (e.g. when forcing a refresh). */
export function clearLocationDataCache() {
  cache.clear();
}
