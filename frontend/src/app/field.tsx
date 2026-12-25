import { createContext, useContext, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import type { FieldContextInput, PlotInput, WeatherWindow } from '../api/types';
import type { Lang } from '../types';
import { addDays, daysBetween } from '../lib/farm';
import { getPlace } from './places';
import type { Farm } from './store';
import raw from './demo.json';

/** Everything a page needs to know about the farm and the session. */
export interface FieldState {
  lang: Lang;
  bn: boolean;
  farm: Farm;
  demo: boolean;
  today: string;
  field: FieldContextInput;
  /** Demo only: the invented forecast, moved so it starts today. */
  forecast?: WeatherWindow['days'];
  plot: PlotInput;
  setDemo: (on: boolean) => void;
}

export const FieldCtx = createContext<FieldState | null>(null);

export function useField(): FieldState {
  const v = useContext(FieldCtx);
  if (!v) throw new Error('useField outside FieldCtx');
  return v;
}

export function demoForecast(today: string): WeatherWindow['days'] {
  const base = (raw.results as unknown as Record<string, { window: WeatherWindow }>)['urea-topdress'].window.days;
  const shift = daysBetween(raw.start, today);
  return base.map((d) => ({ ...d, date: addDays(d.date, shift) }));
}

export function buildField(lang: Lang, farm: Farm, demo: boolean, today: string, setDemo: (on: boolean) => void): FieldState {
  const place = getPlace(farm.placeId);
  const field: FieldContextInput = { lat: place.lat, lng: place.lng, waterSource: farm.waterSource, fieldName: place.name.en };
  const forecast = demo ? demoForecast(today) : undefined;
  return {
    lang,
    bn: lang === 'bn',
    farm,
    demo,
    today,
    field,
    forecast,
    plot: { cropId: farm.cropId, sownOn: farm.sownOn, area: farm.area, unit: farm.unit, today, field, forecast },
    setDemo,
  };
}

// ── Data loading with a small cache, so moving between pages is instant ─────

export type Load<T> = { status: 'loading' } | { status: 'error'; offline: boolean; retry: () => void } | { status: 'ready'; data: T };

const cache = new Map<string, unknown>();

export function useApi<T>(key: string, fn: () => Promise<T>): Load<T> {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Load<T>>(() => (cache.has(key) ? { status: 'ready', data: cache.get(key) as T } : { status: 'loading' }));
  useEffect(() => {
    if (cache.has(key)) {
      setState({ status: 'ready', data: cache.get(key) as T });
      return;
    }
    let stale = false;
    setState({ status: 'loading' });
    fn()
      .then((data) => {
        cache.set(key, data);
        if (!stale) setState({ status: 'ready', data });
      })
      .catch((e: unknown) => {
        if (!stale) setState({ status: 'error', offline: e instanceof ApiError && e.status === 0, retry: () => setAttempt((n) => n + 1) });
      });
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  return state;
}

/** Cache key for anything that depends on the farm and the weather. */
export function fieldKey(s: FieldState, ...extra: (string | number)[]): string {
  const f = s.farm;
  return [s.demo ? 'demo' : 'live', s.today, f.placeId, f.cropId, f.sownOn, f.waterSource, f.area, f.unit, ...extra].join('|');
}

export function clearApiCache(): void {
  cache.clear();
}
