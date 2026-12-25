// Live NASA POWER / Earthdata adapters.
// The HUD boots from fused mock telemetry. These functions are the swap-in
// surface for credentials later — they never block the demo.

export interface NasaPowerQuery {
  lat: number;
  lng: number;
  start: string;
  end: string;
  parameters?: string[];
}

export interface NasaAdapterStatus {
  id: string;
  label: string;
  live: boolean;
  note: string;
}

const POWER_PARAMS = [
  'T2M_MAX',
  'T2M_MIN',
  'PRECTOTCORR',
  'ALLSKY_SFC_SW_DWN',
];

export const ADAPTER_STATUS: NasaAdapterStatus[] = [
  {
    id: 'nasa-power',
    label: 'NASA POWER AG',
    live: false,
    note: 'Mock climatology loaded. Set VITE_NASA_POWER=1 to attempt the public POWER API.',
  },
  {
    id: 'earthdata',
    label: 'Earthdata / AppEEARS',
    live: false,
    note: 'Requires Earthdata login. SMAP / ECOSTRESS / Landsat remain sample-fused.',
  },
  {
    id: 'grace',
    label: 'GRACE-FO mascon',
    live: false,
    note: 'Regional trend is a published Barind-context sample, not a live mascon pull.',
  },
];

export async function fetchNasaPowerClimatology(query: NasaPowerQuery): Promise<unknown | null> {
  if (import.meta.env.VITE_NASA_POWER !== '1') return null;
  const params = (query.parameters ?? POWER_PARAMS).join(',');
  const url =
    `https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=${params}` +
    `&community=AG&longitude=${query.lng}&latitude=${query.lat}` +
    `&start=${query.start}&end=${query.end}&format=JSON`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function earthdataAppeearsPlaceholder(): never {
  throw new Error(
    'Earthdata AppEEARS requires an authenticated token. Use fused sample telemetry in src/data/sampleFields.ts until credentials are configured.',
  );
}
