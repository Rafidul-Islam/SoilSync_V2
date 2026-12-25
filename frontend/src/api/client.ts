import type {
  ActionDefinition,
  AdvisoryResult,
  AskResult,
  CropProfile,
  FieldContextInput,
  FieldCrop,
  FirewallResult,
  FertilizerResult,
  ImpactResult,
  IrrigationResult,
  PlotInput,
  ChatTurn,
  RecommendResult,
  WeatherWindow,
  Goal,
  Irrigation,
  SeasonPlanResult,
} from './types';
import type { Lang } from '../types';

/**
 * SoilSync API client. In production the backend serves the frontend, so the
 * API is same-origin. In development Vite proxies /api to the backend.
 * Set VITE_API_BASE to point at a separately hosted API.
 */
const BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
      signal: init?.signal ?? AbortSignal.timeout(20000),
    });
  } catch {
    throw new ApiError('network', 0);
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(body.error ?? `HTTP ${res.status}`, res.status);
  return body as T;
}

export const api = {
  actions: () => request<{ actions: ActionDefinition[] }>('/actions').then((r) => r.actions),
  evaluate: (actionId: string, field: FieldContextInput, forecast?: WeatherWindow['days']) =>
    request<FirewallResult>('/firewall/evaluate', {
      method: 'POST',
      body: JSON.stringify({ actionId, field, forecast }),
    }),
  crops: () => request<{ crops: CropProfile[]; boroNetIrrigationMm: number }>('/crops').then((r) => r.crops),
  advisories: (field: FieldContextInput, crops: FieldCrop[], today?: string, forecast?: WeatherWindow['days']) =>
    request<AdvisoryResult>('/advisories', {
      method: 'POST',
      body: JSON.stringify({ field, crops, today, forecast }),
    }),
  fertilizer: (body: PlotInput) => request<FertilizerResult>('/fertilizer', { method: 'POST', body: JSON.stringify(body) }),
  irrigation: (body: PlotInput) => request<IrrigationResult>('/irrigation', { method: 'POST', body: JSON.stringify(body) }),
  impact: (body: PlotInput) => request<ImpactResult>('/impact', { method: 'POST', body: JSON.stringify(body) }),
  seasonPlan: (field: FieldContextInput, goal: Goal, irrigation?: Irrigation) =>
    request<SeasonPlanResult>('/season-plan', {
      method: 'POST',
      body: JSON.stringify({ field, goal, irrigation }),
    }),
  ask: (
    question: string,
    lang: Lang,
    field?: FieldContextInput,
    opts: { forecast?: WeatherWindow['days']; cropId?: string; sownOn?: string; today?: string; history?: ChatTurn[] } = {},
  ) =>
    request<AskResult>('/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question, lang, field, ...opts }),
    }),
  recommendations: (body: PlotInput & { lang: Lang }) =>
    request<RecommendResult>('/recommendations', { method: 'POST', body: JSON.stringify(body) }),
};
