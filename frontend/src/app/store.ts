import { addDays, localToday } from '../lib/farm';
import type { AreaUnit, WaterSource } from '../api/types';
import { PLACES } from './places';

/** What the app knows about the farm. Stays in this browser only. */
export interface Farm {
  placeId: string;
  cropId: string;
  sownOn: string;
  waterSource: WaterSource;
  area: number;
  unit: AreaUnit;
}

const KEY = 'smartfarm-farm-v1';
const UNITS: AreaUnit[] = ['ha', 'acre', 'bigha', 'decimal'];
const WATER: WaterSource[] = ['rainfed', 'pond', 'shallow-tube', 'deep-tube', 'canal'];

export const defaultFarm = (today = localToday()): Farm => ({
  placeId: PLACES[0].id,
  cropId: 'wheat',
  sownOn: addDays(today, -20),
  waterSource: 'deep-tube',
  area: 1.5,
  unit: 'acre',
});

export function loadFarm(): Farm {
  const base = defaultFarm();
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Farm> | null;
    if (!r) return base;
    return {
      placeId: PLACES.some((p) => p.id === r.placeId) ? r.placeId! : base.placeId,
      cropId: typeof r.cropId === 'string' ? r.cropId : base.cropId,
      sownOn: typeof r.sownOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.sownOn) ? r.sownOn : base.sownOn,
      waterSource: WATER.includes(r.waterSource as WaterSource) ? r.waterSource! : base.waterSource,
      area: typeof r.area === 'number' && r.area > 0 && r.area <= 10000 ? r.area : base.area,
      unit: UNITS.includes(r.unit as AreaUnit) ? r.unit! : base.unit,
    };
  } catch {
    return base;
  }
}

export function saveFarm(f: Farm): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(f));
  } catch {
    // Private browsing: keep it in memory only.
  }
}
