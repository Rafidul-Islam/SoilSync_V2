// Shared backend domain types. The frontend mirrors these in
// frontend/src/api/types.ts — keep the two in sync.

export type Lang = 'bn' | 'en';

export interface Localized {
  en: string;
  bn: string;
}

export type DataStatus = 'live' | 'cached' | 'sample';

// ── Knowledge pack ────────────────────────────────────────────────────────────

export interface KnowledgeSource {
  org: string;          // e.g. 'BRRI', 'IRRI', 'BARI', 'FAO'
  title: string;        // document or article title
  url: string;
  year?: number;
}

export interface KnowledgeChunk {
  id: string;
  title: Localized;
  text: Localized;
  /** Extra search terms in both languages (synonyms, local names). */
  keywords: string[];
  topics: string[];     // e.g. ['irrigation', 'boro', 'groundwater']
  source: KnowledgeSource;
  /** Who reviewed the paraphrase. 'team' until an agronomist signs off. */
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

export interface RetrievedChunk {
  chunk: KnowledgeChunk;
  score: number;
}

// ── Weather window ────────────────────────────────────────────────────────────

export interface DailyForecast {
  date: string;     // YYYY-MM-DD
  precipMm: number;
  tmaxC: number;
  tminC: number;
  windKmh: number;  // daily max wind at 10 m
  sunshineH?: number; // hours of sunshine, when the source provides it
}

export interface WeatherWindow {
  start: string;
  end: string;
  days: DailyForecast[];
  source: string;               // 'open-meteo' | 'client' | 'sample'
  dataStatus: DataStatus;
  rain3dMm: number;             // next 3 days total
  rain2dMm: number;             // next 2 days total
  maxDailyRain3dMm: number;
  heavyRainDays: number;        // days ≥ 30 mm in the window
  longestDrySpell: number;      // consecutive days < 2 mm
  hotDays: number;              // days with tmax ≥ 35 °C
  maxTmaxC: number;
  minTminC: number;
  coldDays: number;             // days with tmin < 10 °C
  longestLowSunRun: number | null; // consecutive days with < 2 h sunshine (null if unknown)
  maxWind2dKmh: number;
  totalRainMm: number;
  baselineRainMm: number | null; // NASA POWER 2001–2020 climatology for the same days
  rainfallAnomalyPct: number | null;
  baselineSource: string | null;
}

// ── Firewall ──────────────────────────────────────────────────────────────────

export type ActionId =
  | 'urea-topdress'
  | 'spray-pesticide'
  | 'irrigate-rabi'
  | 'boro-continuous-flood'
  | 'plan-boro-season'
  | 'transplant-long-aman'
  | 'sow-wheat'
  | 'burn-residue';

export type WaterSource = 'rainfed' | 'pond' | 'shallow-tube' | 'deep-tube' | 'canal';

export interface FieldContext {
  lat: number;
  lng: number;
  fieldName?: string;
  waterSource?: WaterSource;
  /** Negative = falling water table, metres per year. */
  groundwaterTrendMPerYear?: number;
  /** ISO date the action is planned for. Defaults to today. */
  plannedDate?: string;
}

export type Verdict = 'pass' | 'warning' | 'insufficient_evidence';

export interface RuleResult {
  id: string;
  fired: boolean;
  label: Localized;
  observed: string;     // e.g. '42 mm in next 3 days'
  threshold: string;    // e.g. '≥ 30 mm in 3 days'
  evidenceIds: string[];
}

/** First later day in the forecast on which the same rules pass. */
export interface SaferDay {
  date: string;
  kind: 'do' | 'check';
}

export interface FirewallResult {
  actionId: ActionId;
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
  outcomes: {
    resilience: Localized;
    sustainability: Localized;
  };
  caveats: Localized[];
  /** Only for timing actions that got a warning. */
  saferDay?: SaferDay | null;
  engineVersion: string;
}

export interface ActionDefinition {
  id: ActionId;
  label: Localized;
  short: Localized;
  crop: Localized;
  icon: string;          // material symbol name
  /** Words that map a free-text question to this action. */
  intents: string[];
}
