// Mirrors backend/src/types.ts (response shapes the frontend reads).
import type { Localized } from '../types';

export type ApiDataStatus = 'live' | 'cached' | 'sample';
export type WaterSource = 'rainfed' | 'pond' | 'shallow-tube' | 'deep-tube' | 'canal';

export interface KnowledgeChunk {
  id: string;
  title: Localized;
  text: Localized;
  topics: string[];
  source: { org: string; title: string; url: string; year?: number };
  review: 'team' | 'agronomist';
  /** Where in a printed source the text comes from (BRRI index chunks). */
  locator?: ChunkLocator;
}

export interface ChunkLocator {
  pdfPage: number;
  /** Page number printed on the page, when the extractor found one. */
  printedPage: string | null;
  /** Set when the chunk comes from a verified table. */
  tableId?: string;
}

export interface ActionDefinition {
  id: string;
  label: Localized;
  short: Localized;
  crop: Localized;
  icon: string;
}

export interface WeatherWindow {
  start: string;
  end: string;
  source: string;
  dataStatus: ApiDataStatus;
  rain3dMm: number;
  rain2dMm: number;
  maxDailyRain3dMm: number;
  heavyRainDays: number;
  longestDrySpell: number;
  hotDays: number;
  maxWind2dKmh: number;
  totalRainMm: number;
  baselineRainMm: number | null;
  rainfallAnomalyPct: number | null;
  baselineSource: string | null;
  days: { date: string; precipMm: number; tmaxC: number; tminC: number; windKmh: number; sunshineH?: number }[];
}

export interface RuleResult {
  id: string;
  fired: boolean;
  label: Localized;
  observed: string;
  threshold: string;
  evidenceIds: string[];
}

export type Verdict = 'pass' | 'warning' | 'insufficient_evidence';

/** First later day in the forecast on which the same rules pass. */
export interface SaferDay {
  date: string;
  kind: 'do' | 'check';
}

export interface FirewallResult {
  actionId: string;
  action: Localized;
  verdict: Verdict;
  severity: 'none' | 'medium' | 'high';
  headline: Localized;
  reasons: Localized[];
  pivot: Localized | null;
  pivotSteps: Localized[];
  rules: RuleResult[];
  citations: KnowledgeChunk[];
  window: WeatherWindow;
  outcomes: { resilience: Localized; sustainability: Localized };
  caveats: Localized[];
  /** Only for timing actions that got a warning. */
  saferDay?: SaferDay | null;
  engineVersion: string;
}

export type AnswerMode = 'ai-grounded' | 'ai-general' | 'grounded-template' | 'no-evidence';

export interface AskResult {
  answer: string;
  mode: AnswerMode;
  detectedAction: string | null;
  firewall: FirewallResult | null;
  /** Numbered list: [S1] in the answer is citations[0]. */
  citations: KnowledgeChunk[];
  facts: Localized[];
  followUps: string[];
  retrieval: { method: 'lexical' | 'hybrid'; hits: { id: string; score: number; similarity?: number }[] };
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface Recommendation {
  id: string;
  horizon: 'today' | 'week' | 'plan';
  priority: number;
  kind: 'protect' | 'save' | 'timing' | 'plan';
  title: Localized;
  detail: Localized;
  link: string;
  evidence: KnowledgeChunk[];
}

export interface RecommendResult {
  version: string;
  items: Recommendation[];
  brief: { text: string; mode: 'ai' | 'template' };
  window: WeatherWindow;
}

export interface FieldContextInput {
  lat: number;
  lng: number;
  fieldName?: string;
  waterSource?: WaterSource;
  groundwaterTrendMPerYear?: number;
  plannedDate?: string;
}

// ── Advisories (/api/advisories) ─────────────────────────────────────────────

export interface FieldCrop {
  cropId: string;
  sownOn: string;
}

export type Severity = 'high' | 'medium' | 'low';
export type AdvisoryKind = 'protect' | 'save' | 'timing' | 'plan';

export interface Advisory {
  id: string;
  severity: Severity;
  kind: AdvisoryKind;
  cropId: string | null;
  crop: Localized | null;
  title: Localized;
  action: Localized;
  why: Localized[];
  when: { start: string; end: string } | null;
  outcome: { resilience?: Localized; sustainability?: Localized };
  firewallActionId: string | null;
  evidence: KnowledgeChunk[];
}

export interface ClimateSignal {
  id: 'rain' | 'heat' | 'cold' | 'dry' | 'sun' | 'wind';
  level: 'normal' | 'watch' | 'alert';
  label: Localized;
  value: Localized;
}

export interface CropStatus {
  cropId: string;
  name: Localized;
  variety: Localized;
  planned: boolean;
  daysAfterSowing: number;
  stage: Localized | null;
  harvestOn: string;
}

export interface SowingOption {
  cropId: string;
  name: Localized;
  variety: Localized;
  status: 'optimal' | 'late' | 'upcoming';
  windowEnd: string;
  lateLimit: string;
  evidence: KnowledgeChunk[];
}

export interface AdvisoryResult {
  generatedAt: string;
  version: string;
  window: WeatherWindow & { maxTmaxC: number; minTminC: number; coldDays: number; longestLowSunRun: number | null };
  signals: ClimateSignal[];
  advisories: Advisory[];
  crops: CropStatus[];
  sowingNow: SowingOption[];
  counts: Record<Severity, number>;
  caveats: Localized[];
}

// ── Crops (/api/crops) ───────────────────────────────────────────────────────

export interface CropProfile {
  id: string;
  name: Localized;
  variety: Localized;
  group: 'rice' | 'cereal' | 'pulse' | 'oilseed' | 'vegetable';
  season: 'aman' | 'rabi' | 'boro' | 'kharif1';
  window: { start: string; end: string };
  lateLimit: string;
  durationDays: number;
  irrigationMm: number;
  legume: boolean;
  barindFit: 'good' | 'irrigated-only' | 'caution';
  evidenceIds: string[];
  estimates: string[];
}

// ── Season plan (/api/season-plan) ───────────────────────────────────────────

export type Goal = 'water' | 'soil' | 'risk' | 'more-crops';
export type Irrigation = 'rainfed' | 'limited' | 'full';

export interface PlannedCrop {
  cropId: string;
  name: Localized;
  variety: Localized;
  sowOn: string;
  harvestOn: string;
  late: boolean;
  irrigationMm: number;
  legume: boolean;
}

export interface PlanFlag {
  id: string;
  kind: 'risk' | 'water' | 'tip';
  text: Localized;
  evidence: KnowledgeChunk[];
}

export interface PlanOption {
  id: string;
  label: Localized;
  crops: PlannedCrop[];
  metrics: {
    irrigationMm: number;
    irrigationVsBaselinePct: number;
    legumes: number;
    cropsPerYear: number;
    fallowDays: number;
    riskFlags: number;
  };
  scores: { water: number; soil: number; risk: number; intensity: number; total: number };
  badges: Localized[];
  flags: PlanFlag[];
  evidence: KnowledgeChunk[];
}

export interface SeasonPlanResult {
  version: string;
  cropYear: { start: string; end: string };
  goal: Goal;
  irrigation: Irrigation;
  baseline: PlanOption;
  options: PlanOption[];
  evaluated: number;
  feasible: number;
  method: Localized[];
  caveats: Localized[];
}

// ── Field tools (/api/fertilizer, /api/irrigation, /api/impact) ─────────────

export type AreaUnit = 'ha' | 'acre' | 'bigha' | 'decimal';

export interface FertilizerResult {
  version: string;
  cropId: string;
  crop: Localized | null;
  available: boolean;
  area: number;
  unit: AreaUnit;
  areaHa: number;
  lines: { id: string; name: Localized; kgPerHa: number; kg: number }[];
  splits: { label: Localized; ureaKg: number | null; date: string | null; status: 'done' | 'due' | 'upcoming' | 'basal' | 'ask' }[];
  nextTopdress: { date: string; ureaKg: number } | null;
  evidence: KnowledgeChunk[];
  caveats: Localized[];
}

export type IrrigationDecision = 'irrigate' | 'skip' | 'wait' | 'keep-water' | 'awd' | 'rainfed' | 'none';

export interface IrrigationResult {
  version: string;
  cropId: string;
  crop: Localized | null;
  mode: 'schedule' | 'awd' | 'rainfed' | 'none';
  daysAfterSowing: number;
  stage: Localized | null;
  events: { id: string; label: Localized; from: string; to: string; estimate: boolean; status: 'done' | 'due' | 'upcoming' }[];
  decision: IrrigationDecision;
  headline: Localized;
  reason: Localized;
  nextDate: string | null;
  rain3dMm: number;
  evidence: KnowledgeChunk[];
  caveats: Localized[];
  window: WeatherWindow;
}

export interface ImpactItem {
  id: 'water-year' | 'urea-week' | 'pump-week' | 'risks-week';
  kind: 'water' | 'fertilizer' | 'pump' | 'risk';
  value: number;
  unit: Localized;
  label: Localized;
  detail: Localized;
  evidence: KnowledgeChunk[];
}

export interface ImpactResult {
  version: string;
  areaHa: number;
  items: ImpactItem[];
  plan: { baseline: Localized; suggested: Localized; savedMm: number } | null;
  caveats: Localized[];
}

/** Body shared by the field tools. */
export interface PlotInput {
  cropId: string;
  sownOn: string;
  area: number;
  unit: AreaUnit;
  today?: string;
  field: FieldContextInput;
  forecast?: WeatherWindow['days'];
}
