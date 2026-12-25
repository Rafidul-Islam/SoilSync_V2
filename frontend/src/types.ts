// Shared domain types for the SoilSync frontend.
// API response shapes live in src/api/types.ts.

export type AppTab =
  // Farmer tabs
  | 'today'
  | 'advisor'
  | 'plan'
  | 'farm'
  // Expert hub and its screens
  | 'expert'
  | 'field'
  | 'explore'
  | 'rotations'
  | 'brief'
  | 'guide';

export type FieldStep = 1 | 2;

export type ViewMode = 'farmer' | 'expert';

export type Lang = 'bn' | 'en';

/** A point in the schematic field-map coordinate space (0–100). */
export interface MapPoint {
  x: number;
  y: number;
}

export type BoundarySource = 'sample' | 'drawn' | 'geojson' | 'pinned';

export type VulnerabilityType = 'erosion' | 'heat' | 'moisture' | 'frost';

/** A real-world coordinate pin placed by the farmer. */
export interface LocationPin {
  /** Latitude in decimal degrees */
  lat: number;
  /** Longitude in decimal degrees */
  lng: number;
  /** Schematic SVG position (0–100 space) */
  svgPoint: MapPoint;
}

export interface VulnerabilityZone {
  id: string;
  type: VulnerabilityType;
  label: Localized;
  points: MapPoint[];
  /** 0–1, higher is more severe. */
  severity: number;
  driver: Localized;
}

export interface Localized {
  en: string;
  bn: string;
}

export interface MonthlyObservation {
  /** YYYY-MM */
  key: string;
  year: number;
  /** 1–12 */
  month: number;
  ndvi: number;
  evi: number;
  /** SMAP surface soil moisture, m³/m³ */
  smapSurface: number;
  /** SMAP root-zone soil moisture, m³/m³ */
  smapRoot: number;
  /** GRACE-FO terrestrial water-storage anomaly, cm (regional) */
  graceTwsaCm: number;
  /** Regional GRACE-FO trend, cm/year */
  graceTrendCmYr: number;
  /** ECOSTRESS Evaporative Stress Index, 0–1 (lower = more stress) */
  esi: number;
  /** ECOSTRESS day-time land-surface temperature, °C */
  lstC: number;
  /** Actual evapotranspiration, mm/month */
  etMm: number;
  /** GPM / POWER precipitation, mm/month */
  precipMm: number;
  tmaxC: number;
  tminC: number;
  frostRiskDays: number;
  /** NASA POWER all-sky solar radiation, MJ/m²/day */
  solarMj: number;
  /** Fraction of the month with usable optical observations, 0–1 */
  opticalCoverage: number;
  /** SMAP retrieval quality flag, 0–1 */
  smapQuality: number;
}

export interface SampleField {
  id: string;
  name: Localized;
  district: Localized;
  lat: number;
  lng: number;
  acre: number;
  soil: Localized;
  soilClass: string;
  texture: Localized;
  pH: number;
  organicMatterPct: number;
  slopePct: number;
  annualRainfallMm: number;
  groundwaterTrendMPerYear: number;
  currentRotation: Localized;
  irrigation: 'full' | 'limited' | 'rainfed';
  boundary: MapPoint[];
  zones: VulnerabilityZone[];
  series: MonthlyObservation[];
  provenance: Localized;
}

export interface IndicatorMeta {
  id: string;
  label: string;
  labelBn: string;
  source: string;
  resolution: string;
  cadence: string;
  /** 0–1, expert-assessed confidence for field-level use. */
  confidence: number;
  role: Localized;
  caveat: Localized;
  unit: string;
  color: string;
}

export interface PriorityWeights {
  water: number;
  soil: number;
  erosion: number;
  nitrogen: number;
  forage: number;
  income: number;
}

export type IrrigationConstraint = 'full' | 'limited' | 'rainfed';

export interface FieldConstraints {
  irrigation: IrrigationConstraint;
  equipment: string[];
  marketAccess: 'local' | 'district' | 'contract';
}

export interface ClimateScenario {
  /** Percent change in rainfall; negative is drought. */
  rainfallDeltaPct: number;
  /** Absolute temperature change, °C. */
  tempDeltaC: number;
}

export interface Diagnostics {
  meanNdvi: number;
  bareMonths: number[];
  bareWindow: Localized;
  waterDeficitMm: number;
  heatStressMonths: number[];
  moistureStressMonths: number[];
  frostRiskDays: number;
  erosionRisk: number;
  annualRainMm: number;
  annualEtMm: number;
  peakLstC: number;
  minSmapRoot: number;
  graceTrendCmYr: number;
  ndviTrendPerYear: number;
  confidencePct: number;
  confidenceLabel: Localized;
  confidenceNote: Localized;
  opticalCoveragePct: number;
}

export interface StrategyMetrics {
  waterDemandMm: number;
  waterDemandLPerAcre: number;
  waterSavedPct: number;
  waterSavedLPerAcre: number;
  irrigationEvents: number;
  costPerAcreTk: number;
  costSavedTk: number;
  soilHealthScore: number;
  erosionRiskScore: number;
  erosionReductionPct: number;
  nitrogenCreditKgAcre: number;
  pestDisruptionScore: number;
  marketPotentialScore: number;
  forageValueScore: number;
  resilienceScore: number;
  expectedMarginTkAcre: number;
  yieldStabilityScore: number;
}

export interface StrategyUncertainty {
  waterPct: number;
  soilPoints: number;
  marginPct: number;
  erosionPoints: number;
}

export interface Explainability {
  why: Localized[];
  evidence: Localized[];
  benefits: Localized[];
  gaps: Localized[];
  validation: Localized[];
}

export interface RotationStrategy {
  id: string;
  kind: 'baseline' | 'alternative';
  archetype: 'baseline' | 'water' | 'soil' | 'market' | 'forage';
  name: Localized;
  tagline: Localized;
  sequence: Localized;
  mechanisms: Localized[];
  metrics: StrategyMetrics;
  uncertainty: StrategyUncertainty;
  score: number;
  feasibilityFlags: Localized[];
  explain: Explainability;
  confidencePct: number;
}

export interface FieldAnalysis {
  field: SampleField;
  diagnostics: Diagnostics;
  strategies: RotationStrategy[];
  recommendedId: string;
  scenario: ClimateScenario;
  priorities: PriorityWeights;
  constraints: FieldConstraints;
  confidencePct: number;
}

// ---------------------------------------------------------------------------
// Stage 1 — Plot Twin types
// ---------------------------------------------------------------------------

export type DataStatus =
  | 'live'
  | 'cached'
  | 'sample'
  | 'modeled'
  | 'missing'
  | 'planned';

export interface FieldRealityCheck {
  elevationPosition: 'low' | 'medium' | 'high';
  moistureFeel: 'dry' | 'moist' | 'wet';
  waterSource: 'rainfed' | 'pond' | 'shallow-tube' | 'deep-tube' | 'canal';
}

export interface AnomalyWindow {
  start: string;           // ISO date
  end: string;             // ISO date
  days: 14;
  forecastSource: string;  // e.g. 'open-meteo:best_match'
  rainfallAnomalyPct: number;
  heatAnomalyC: number;
  drySpellDays: number;
  heavyRainDays: number;
  hotDays: number;
  confidence: 'low' | 'medium' | 'high';
  dataStatus: DataStatus;
}

export interface PeerCohort {
  size: number;
  similarity: number;      // 0–1
  years: number[];
  outcomeSummary: Localized;
  caveat: Localized;
}

export interface EvidenceRef {
  id: string;
  kind: 'weather' | 'soil' | 'field-check' | 'peer';
  title: Localized;
  source: string;
  observedAt?: string;
  value?: number | string;
  unit?: string;
  resolution?: string;
  confidence?: number;
  caveat: Localized;
  dataStatus: DataStatus;
}

export interface PlotTwinState {
  moistureRegime: 'deficit' | 'watch' | 'adequate' | 'excess';
  heatExposure: 'low' | 'moderate' | 'high';
  drainageRisk: 'low' | 'moderate' | 'high';
  irrigationDependence: 'low' | 'moderate' | 'high';
}

export interface PlotTwin {
  id: string;
  fieldId: string;
  pin: { lat: number; lng: number; source: 'pinned' | 'sample' };
  checkedAt: string;
  checks: FieldRealityCheck;
  state: PlotTwinState;
  prior: PlotTwinState;
  adjustments: Localized[];
  anomalyWindow: AnomalyWindow;
  peerCohort: PeerCohort;
  evidence: EvidenceRef[];
  confidence: number;      // 0–1
  confidenceFactors: {
    sourceQuality: number;
    freshness: number;
    checkCompleteness: number;
    peerSupport: number;
  };
  dataStatus: Record<string, DataStatus>;
}
