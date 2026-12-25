/**
 * Tests for src/components/RealMap.tsx
 *
 * Leaflet requires a DOM with real dimensions and uses dynamic import.
 * We stub the leaflet module so tests run in jsdom without tile fetches
 * or canvas errors.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { RealMap } from '../components/RealMap';
import { getSampleField } from '../data/sampleFields';

const field = getSampleField('tanore');

// ── Stub Leaflet (dynamic import) ─────────────────────────────────────────────
// RealMap does `import('leaflet')` lazily. We stub it so the component
// sets `loaded=true` synchronously in tests without a real map.

const mockMap = {
  setView: vi.fn().mockReturnThis(),
  on: vi.fn(),
  off: vi.fn(),
  remove: vi.fn(),
};

const mockPolygon = {
  bindTooltip: vi.fn().mockReturnThis(),
  addTo: vi.fn().mockReturnThis(),
  remove: vi.fn(),
};

const mockMarker = {
  on: vi.fn().mockReturnThis(),
  addTo: vi.fn().mockReturnThis(),
  remove: vi.fn(),
  getLatLng: vi.fn().mockReturnValue({ lat: 24.6, lng: 88.58 }),
  bindPopup: vi.fn().mockReturnThis(),
};

const mockTileLayer = {
  addTo: vi.fn().mockReturnThis(),
};

const mockDivIcon = vi.fn().mockReturnValue({});

vi.mock('leaflet', () => ({
  default: {
    map: vi.fn().mockReturnValue(mockMap),
    tileLayer: vi.fn().mockReturnValue(mockTileLayer),
    polygon: vi.fn().mockReturnValue(mockPolygon),
    marker: vi.fn().mockReturnValue(mockMarker),
    divIcon: mockDivIcon,
    Icon: {
      Default: {
        prototype: { _getIconUrl: vi.fn() },
        mergeOptions: vi.fn(),
      },
    },
  },
}));

// Also stub the CSS import
vi.mock('leaflet/dist/leaflet.css', () => ({}));

// Force 'loaded' state by overriding the useEffect that sets it.
// We achieve this by making the dynamic import resolve immediately.
vi.mock('../components/RealMap', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../components/RealMap')>();
  return mod;
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('RealMap', () => {
  it('renders without crashing', () => {
    expect(() =>
      render(
        <RealMap
          lang="en"
          field={field}
          drawnPoints={[]}
          onDrawnPointsChange={vi.fn()}
          locationPin={null}
          onLocationPinChange={vi.fn()}
          onBoundaryReady={vi.fn()}
        />,
      ),
    ).not.toThrow();
  });

  it('shows the toolbar', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    expect(screen.getByText(/Draw polygon/i)).toBeInTheDocument();
    expect(screen.getByText(/Drop pin/i)).toBeInTheDocument();
    expect(screen.getByText(/GPS/i)).toBeInTheDocument();
    expect(screen.getByText(/Coordinates/i)).toBeInTheDocument();
  });

  it('shows the status bar', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    expect(screen.getByText(/Click on the map to start/i)).toBeInTheDocument();
  });

  it('shows drawn points count in the status bar', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[{ lat: 24.6, lng: 88.58 }, { lat: 24.61, lng: 88.59 }]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    expect(screen.getByText(/2.*points drawn/i)).toBeInTheDocument();
  });

  it('shows pinned location coordinates in the status bar', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={{ lat: 24.6052, lng: 88.5872 }}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    expect(screen.getByText(/24\.60520/)).toBeInTheDocument();
  });

  it('shows the Clear button when points exist', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[{ lat: 24.6, lng: 88.58 }]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: /clear/i })).toBeInTheDocument();
  });

  it('calls onDrawnPointsChange([]) and onLocationPinChange(null) when Clear is clicked', () => {
    const onDrawnPointsChange = vi.fn();
    const onLocationPinChange = vi.fn();
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[{ lat: 24.6, lng: 88.58 }]}
        onDrawnPointsChange={onDrawnPointsChange}
        locationPin={{ lat: 24.6, lng: 88.58 }}
        onLocationPinChange={onLocationPinChange}
        onBoundaryReady={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(onDrawnPointsChange).toHaveBeenCalledWith([]);
    expect(onLocationPinChange).toHaveBeenCalledWith(null);
  });

  it('shows the coordinate panel when Coordinates button is clicked', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /coordinates/i }));
    expect(screen.getByPlaceholderText('24.6052')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('88.5872')).toBeInTheDocument();
  });

  it('shows the draw mode instruction banner when Draw polygon is activated', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /draw polygon/i }));
    expect(screen.getByText(/Click the map to add corners/i)).toBeInTheDocument();
  });

  it('shows the pin mode instruction when Drop pin is activated', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /drop pin/i }));
    expect(screen.getByText(/Click anywhere on the map/i)).toBeInTheDocument();
  });

  it('shows Finish button when >=3 drawn points and in draw mode', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[
          { lat: 24.60, lng: 88.58 },
          { lat: 24.61, lng: 88.59 },
          { lat: 24.60, lng: 88.60 },
        ]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    // Activate draw mode first
    fireEvent.click(screen.getByRole('button', { name: /draw polygon/i }));
    expect(screen.getByRole('button', { name: /finish/i })).toBeInTheDocument();
  });

  it('shows Bangla toolbar labels in bn lang', () => {
    render(
      <RealMap
        lang="bn"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    expect(screen.getByText(/পলিগন আঁকুন/)).toBeInTheDocument();
    expect(screen.getByText(/পিন ড্রপ/)).toBeInTheDocument();
    expect(screen.getByText(/জিপিএস/)).toBeInTheDocument();
  });

  it('shows OpenStreetMap attribution', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    expect(screen.getByText(/OpenStreetMap contributors/)).toBeInTheDocument();
  });

  it('shows GPS error message when geolocation fails', async () => {
    // Stub geolocation to fail
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (_: unknown, error: (e: { message: string }) => void) => {
          error({ message: 'Permission denied' });
        },
      },
    });

    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /gps/i }));
    // After failure the error should appear
    const error = await screen.findByText(/Location error/i);
    expect(error).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('shows invalid lat error when bad coordinates are submitted', () => {
    render(
      <RealMap
        lang="en"
        field={field}
        drawnPoints={[]}
        onDrawnPointsChange={vi.fn()}
        locationPin={null}
        onLocationPinChange={vi.fn()}
        onBoundaryReady={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /coordinates/i }));
    const latInput = screen.getByPlaceholderText('24.6052');
    const lngInput = screen.getByPlaceholderText('88.5872');
    fireEvent.change(latInput, { target: { value: '999' } }); // invalid
    fireEvent.change(lngInput, { target: { value: '88.58' } });
    fireEvent.click(screen.getByRole('button', { name: /^pin$/i }));
    expect(screen.getByText(/Invalid latitude/i)).toBeInTheDocument();
  });
});
