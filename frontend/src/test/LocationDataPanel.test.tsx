/**
 * Tests for src/components/LocationDataPanel.tsx
 *
 * We mock fetchLocationData so we don't make real network calls.
 */

import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { LocationDataPanel } from '../components/LocationDataPanel';

// Mock the service module
vi.mock('../services/locationDataService', () => ({
  fetchLocationData: vi.fn(),
  clearLocationDataCache: vi.fn(),
}));

import { fetchLocationData, clearLocationDataCache } from '../services/locationDataService';

const mockFetch = fetchLocationData as ReturnType<typeof vi.fn>;

const MOCK_CLIMATE = {
  source: 'nasa-power' as const,
  lat: 24.6, lng: 88.58,
  annualTempC: 25.7,
  annualPrecipMmDay: 3.82,
  annualPrecipMmYear: 1395,
  peakHeatMonth: 'MAY',
  peakHeatTempC: 31.6,
  drySeasonMonths: ['JAN', 'FEB', 'DEC'],
  monthly: Array.from({ length: 12 }, (_, i) => ({
    month: ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][i],
    tempC: 20 + i,
    precipMm: i < 3 ? 10 : 100,
    rhPct: 65,
    solarMj: 14,
  })),
  fetchedAt: Date.now(),
};

const MOCK_SOIL = {
  source: 'soilgrids' as const,
  lat: 24.6, lng: 88.58,
  layers: [
    { name: 'phh2o', label: 'Soil pH (H₂O)', unit: '', value: 5.8, valueDisplay: '5.8', confidence: 'high' as const, note: '' },
    { name: 'soc', label: 'Organic carbon', unit: 'g/kg', value: 8.5, valueDisplay: '8.50 g/kg', confidence: 'medium' as const, note: '' },
    { name: 'clay', label: 'Clay content', unit: '%', value: 32.0, valueDisplay: '32.00 %', confidence: 'high' as const, note: '' },
    { name: 'sand', label: 'Sand content', unit: '%', value: 25.0, valueDisplay: '25.00 %', confidence: 'high' as const, note: '' },
    { name: 'bdod', label: 'Bulk density', unit: 'g/cm³', value: 1.48, valueDisplay: '1.48 g/cm³', confidence: 'medium' as const, note: '' },
    { name: 'nitrogen', label: 'Total nitrogen', unit: 'g/kg', value: 1.1, valueDisplay: '1.10 g/kg', confidence: 'medium' as const, note: '' },
    { name: 'cec', label: 'Cation exchange cap.', unit: 'mmol/kg', value: 19.0, valueDisplay: '19.00 mmol/kg', confidence: 'low' as const, note: '' },
  ],
  fetchedAt: Date.now(),
};

const MOCK_WEATHER = {
  source: 'open-meteo' as const,
  lat: 24.6, lng: 88.58,
  tempC: 29.5,
  relativeHumidity: 72,
  precipMm: 0.0,
  windSpeedKmh: 11.2,
  weatherCode: 0,
  weatherLabel: 'Clear sky',
  fetchedAt: Date.now(),
};

beforeEach(() => {
  mockFetch.mockResolvedValue({
    climate: MOCK_CLIMATE,
    soil: MOCK_SOIL,
    weather: MOCK_WEATHER,
    errors: [],
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('LocationDataPanel', () => {
  it('renders without crashing', async () => {
    expect(() =>
      render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />),
    ).not.toThrow();
  });

  it('shows the coordinate heading', () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    expect(screen.getByText(/24\.60000°N/)).toBeInTheDocument();
  });

  it('shows three API badge labels', () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    expect(screen.getByText(/NASA POWER AG/)).toBeInTheDocument();
    expect(screen.getByText(/SoilGrids ISRIC/)).toBeInTheDocument();
    expect(screen.getByText(/Open-Meteo/)).toBeInTheDocument();
  });

  it('shows weather data after loading', async () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => {
      expect(screen.getByText('Clear sky')).toBeInTheDocument();
    });
  });

  it('shows NASA POWER annual temperature', async () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => {
      expect(screen.getByText(/25\.7.*°C/)).toBeInTheDocument();
    });
  });

  it('shows the annual rainfall', async () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => {
      expect(screen.getByText(/1395 mm/)).toBeInTheDocument();
    });
  });

  it('shows the soil pH', async () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => {
      expect(screen.getAllByText('5.8').length).toBeGreaterThan(0);
    });
  });

  it('shows the pH interpretation label', async () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => {
      expect(screen.getByText(/Slightly acidic/i)).toBeInTheDocument();
    });
  });

  it('shows low SOC warning when soc < 10', async () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => {
      expect(screen.getByText(/Low organic carbon/i)).toBeInTheDocument();
    });
  });

  it('shows the disclaimer text', async () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => {
      expect(screen.getByText(/NASA POWER is on a 0\.5°/i)).toBeInTheDocument();
    });
  });

  it('calls fetchLocationData with the correct lat/lng', () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    expect(mockFetch).toHaveBeenCalledWith(24.6, 88.58);
  });

  it('calls clearLocationDataCache and re-fetches on Refresh', async () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => screen.getByText('Clear sky'));

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    expect(clearLocationDataCache).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('re-fetches when lat/lng changes', async () => {
    const { rerender } = render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => screen.getByText('Clear sky'));

    rerender(<LocationDataPanel lat={24.46} lng={88.33} lang="en" />);
    expect(mockFetch).toHaveBeenCalledWith(24.46, 88.33);
  });

  it('shows Bangla section header in bn lang', () => {
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="bn" />);
    expect(screen.getByText(/পিন করা অবস্থানের ডেটা/)).toBeInTheDocument();
  });

  it('shows partial data when weather fails', async () => {
    mockFetch.mockResolvedValue({
      climate: MOCK_CLIMATE,
      soil: MOCK_SOIL,
      weather: null,
      errors: ['Open-Meteo: timeout'],
    });
    render(<LocationDataPanel lat={24.6} lng={88.58} lang="en" />);
    await waitFor(() => {
      // Climate should still show
      expect(screen.getByText(/25\.7.*°C/)).toBeInTheDocument();
      // Weather card should show error state
      expect(screen.getByText(/Could not reach/i)).toBeInTheDocument();
    });
  });
});
