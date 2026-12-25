import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlotTwinCard } from '../components/PlotTwinCard';
import type { PlotTwin } from '../types';

const MOCK_TWIN: PlotTwin = {
  id: 'pt-tanore-123',
  fieldId: 'tanore',
  pin: { lat: 24.6, lng: 88.58, source: 'sample' },
  checkedAt: '2024-06-01T10:00:00Z',
  checks: { elevationPosition: 'low', moistureFeel: 'dry', waterSource: 'shallow-tube' },
  state: {
    moistureRegime: 'deficit',
    heatExposure: 'moderate',
    drainageRisk: 'high',
    irrigationDependence: 'high',
  },
  prior: {
    moistureRegime: 'watch',
    heatExposure: 'low',
    drainageRisk: 'moderate',
    irrigationDependence: 'moderate',
  },
  adjustments: [
    {
      en: 'Dry soil feel: moisture regime stepped one level drier.',
      bn: 'মাটি শুকনো: এক ধাপ কম।',
    },
    {
      en: 'Low elevation: drainage risk stepped one level higher.',
      bn: 'নিচু উচ্চতা: নিষ্কাশন বাড়ল।',
    },
  ],
  anomalyWindow: {
    start: '2024-06-01',
    end: '2024-06-14',
    days: 14,
    forecastSource: 'open-meteo:best_match',
    rainfallAnomalyPct: -25,
    heatAnomalyC: 1.2,
    drySpellDays: 5,
    heavyRainDays: 0,
    hotDays: 2,
    confidence: 'medium',
    dataStatus: 'live',
  },
  peerCohort: {
    size: 14,
    similarity: 0.82,
    years: [2019, 2020, 2021],
    outcomeSummary: { en: 'Sample outcome', bn: 'নমুনা ফলাফল' },
    caveat: { en: 'Sample data only.', bn: 'শুধু নমুনা।' },
  },
  evidence: [
    {
      id: 'ev-climate',
      kind: 'weather',
      title: { en: 'NASA POWER', bn: 'NASA POWER' },
      source: 'NASA',
      caveat: { en: 'Grid data', bn: 'গ্রিড ডেটা' },
      dataStatus: 'live',
    },
    {
      id: 'ev-checks',
      kind: 'field-check',
      title: { en: 'Field Checks', bn: 'মাঠ পরীক্ষা' },
      source: 'Farmer',
      caveat: { en: 'Bounded adjustment', bn: 'সীমিত সমন্বয়' },
      dataStatus: 'live',
    },
  ],
  confidence: 0.68,
  confidenceFactors: {
    sourceQuality: 0.9,
    freshness: 0.8,
    checkCompleteness: 1.0,
    peerSupport: 0.7,
  },
  dataStatus: {
    climate: 'live' as const,
    forecast: 'live' as const,
    soil: 'live' as const,
    peer: 'sample' as const,
    state: 'modeled' as const,
    location: 'live' as const,
  },
};

const SAMPLE_TWIN: PlotTwin = {
  ...MOCK_TWIN,
  dataStatus: { ...MOCK_TWIN.dataStatus, forecast: 'sample' },
  anomalyWindow: {
    ...MOCK_TWIN.anomalyWindow,
    dataStatus: 'sample',
    forecastSource: 'sample-climatology',
  },
};

describe('PlotTwinCard', () => {
  it('renders four state tiles', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    expect(screen.getAllByText(/Moisture Regime/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Heat Exposure/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Drainage Risk/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Irrigation Dependence/i).length).toBeGreaterThan(0);
  });

  it('renders state values', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    // "Deficit" for moisture, "High" for drainage appear as Pill labels
    expect(screen.getAllByText(/Deficit/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/High/i).length).toBeGreaterThan(0);
  });

  it('renders anomaly window section', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    expect(screen.getByText(/14-DAY ANOMALY WINDOW/i)).toBeInTheDocument();
    expect(screen.getByText(/Rainfall anomaly/i)).toBeInTheDocument();
    expect(screen.getByText(/Dry-spell days/i)).toBeInTheDocument();
  });

  it('renders peer cohort section', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    expect(screen.getByText(/PEER PLOT COHORT/i)).toBeInTheDocument();
    expect(screen.getByText(/14 plots/i)).toBeInTheDocument();
  });

  it('renders confidence bar', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    expect(screen.getByText(/CONFIDENCE FACTORS/i)).toBeInTheDocument();
    expect(screen.getByText(/Source quality/i)).toBeInTheDocument();
  });

  it('renders "Why this?" drawer toggle', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    expect(screen.getByText(/Why this\?/i)).toBeInTheDocument();
  });

  it('opens drawer and shows prior/adjustments/posterior', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    fireEvent.click(screen.getByText(/Why this\?/i));
    expect(screen.getByText(/Prior.*coarse/i)).toBeInTheDocument();
    expect(screen.getByText(/Dry soil feel/i)).toBeInTheDocument();
    expect(screen.getByText(/Low elevation/i)).toBeInTheDocument();
    expect(screen.getByText(/Posterior.*Plot Twin/i)).toBeInTheDocument();
  });

  it('shows evidence cards when drawer is open', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    fireEvent.click(screen.getByText(/Why this\?/i));
    expect(screen.getByText(/NASA POWER/)).toBeInTheDocument();
    expect(screen.getByText(/Field Checks/)).toBeInTheDocument();
  });

  it('shows sample warning for sample forecast', () => {
    render(<PlotTwinCard twin={SAMPLE_TWIN} lang="en" />);
    expect(screen.getByText(/Sample 14-day window/i)).toBeInTheDocument();
  });

  it('renders Bangla labels when lang=bn', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="bn" />);
    expect(screen.getAllByText(/ঘাটতি|মধ্যম|উচ্চ/).length).toBeGreaterThan(0);
  });

  it('shows source status chips', () => {
    render(<PlotTwinCard twin={MOCK_TWIN} lang="en" />);
    expect(screen.getAllByText(/LIVE|CACHED|SAMPLE|MODELED/).length).toBeGreaterThan(0);
  });
});
