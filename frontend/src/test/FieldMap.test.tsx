/**
 * Tests for src/components/FieldMap.tsx — the schematic SVG map.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FieldMap } from '../components/FieldMap';
import { getSampleField } from '../data/sampleFields';
import type { LocationPin } from '../types';

const field = getSampleField('tanore');
const allLayers = { erosion: true, heat: true, moisture: true, frost: true };
const noLayers = { erosion: false, heat: false, moisture: false, frost: false };

describe('FieldMap — rendering', () => {
  it('renders without crashing with default props', () => {
    const { container } = render(
      <FieldMap
        lang="en"
        field={field}
        boundary={field.boundary}
        showLayers={allLayers}
      />,
    );
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('shows the field name overlay', () => {
    render(
      <FieldMap lang="en" field={field} boundary={field.boundary} showLayers={allLayers} />,
    );
    expect(screen.getByText(/Tanore/i)).toBeInTheDocument();
  });

  it('shows Bangla field name in bn lang', () => {
    render(
      <FieldMap lang="bn" field={field} boundary={field.boundary} showLayers={allLayers} />,
    );
    expect(screen.getByText(/তানোর/)).toBeInTheDocument();
  });

  it('shows the "Sample map" label', () => {
    render(
      <FieldMap lang="en" field={field} boundary={field.boundary} showLayers={allLayers} />,
    );
    expect(screen.getByText(/sample map/i)).toBeInTheDocument();
  });

  it('shows the N compass arrow', () => {
    const { container } = render(
      <FieldMap lang="en" field={field} boundary={field.boundary} showLayers={allLayers} />,
    );
    const nText = container.querySelector('text');
    expect(nText?.textContent).toBe('N');
  });

  it('renders coordinates badge', () => {
    render(
      <FieldMap lang="en" field={field} boundary={field.boundary} showLayers={allLayers} />,
    );
    expect(screen.getByText(/24\.60°N/i)).toBeInTheDocument();
  });
});

describe('FieldMap — drawing mode', () => {
  it('shows crosshair cursor class when drawing', () => {
    const { container } = render(
      <FieldMap
        lang="en"
        field={field}
        boundary={[]}
        showLayers={allLayers}
        drawing={true}
        onAddPoint={vi.fn()}
      />,
    );
    const svg = container.querySelector('svg');
    // SVGAnimatedString — check the baseVal or the string representation
    const cls = typeof svg?.className === 'object'
      ? (svg.className as SVGAnimatedString).baseVal
      : svg?.className ?? '';
    expect(cls).toContain('cursor-crosshair');
  });

  it('calls onAddPoint when SVG is clicked in drawing mode', () => {
    const onAddPoint = vi.fn();
    const { container } = render(
      <FieldMap
        lang="en"
        field={field}
        boundary={[]}
        showLayers={allLayers}
        drawing={true}
        onAddPoint={onAddPoint}
      />,
    );
    const svg = container.querySelector('svg')!;
    // jsdom SVG getBoundingClientRect returns all zeros — click will produce ~(50, 50)
    fireEvent.click(svg, { clientX: 100, clientY: 100 });
    expect(onAddPoint).toHaveBeenCalledTimes(1);
    const point = onAddPoint.mock.calls[0][0];
    expect(typeof point.x).toBe('number');
    expect(typeof point.y).toBe('number');
  });

  it('does not call onAddPoint when not in drawing mode', () => {
    const onAddPoint = vi.fn();
    const { container } = render(
      <FieldMap
        lang="en"
        field={field}
        boundary={field.boundary}
        showLayers={allLayers}
        drawing={false}
        onAddPoint={onAddPoint}
      />,
    );
    const svg = container.querySelector('svg')!;
    fireEvent.click(svg, { clientX: 50, clientY: 50 });
    expect(onAddPoint).not.toHaveBeenCalled();
  });

  it('shows the drawing instruction banner when drawing', () => {
    render(
      <FieldMap
        lang="en"
        field={field}
        boundary={[]}
        showLayers={allLayers}
        drawing={true}
        onAddPoint={vi.fn()}
      />,
    );
    expect(screen.getByText(/Tap the map/i)).toBeInTheDocument();
  });

  it('renders numbered vertex markers for drawn points', () => {
    const { container } = render(
      <FieldMap
        lang="en"
        field={field}
        boundary={[{ x: 20, y: 30 }, { x: 50, y: 20 }, { x: 70, y: 60 }]}
        showLayers={allLayers}
        drawing={true}
        onAddPoint={vi.fn()}
      />,
    );
    // Three numbered circles should be present in the SVG
    const textNodes = Array.from(container.querySelectorAll('text')).filter(
      (t) => ['1', '2', '3'].includes(t.textContent ?? ''),
    );
    expect(textNodes).toHaveLength(3);
  });
});

describe('FieldMap — location pin', () => {
  const pin: LocationPin = {
    lat: 24.6052,
    lng: 88.5872,
    svgPoint: { x: 50, y: 50 },
  };

  it('renders a coordinate badge when locationPin is provided', () => {
    render(
      <FieldMap
        lang="en"
        field={field}
        boundary={field.boundary}
        showLayers={allLayers}
        locationPin={pin}
      />,
    );
    expect(screen.getAllByText(/24\.6052/).length).toBeGreaterThan(0);
  });

  it('does not render pin badge when locationPin is null', () => {
    render(
      <FieldMap
        lang="en"
        field={field}
        boundary={field.boundary}
        showLayers={allLayers}
        locationPin={null}
      />,
    );
    expect(screen.queryAllByText(/24\.6052/)).toHaveLength(0);
  });
});

describe('FieldMap — selectedMonth overlay', () => {
  const obs = getSampleField('tanore').series[4]; // May

  it('renders ESI and SMAP values from selectedMonth', () => {
    render(
      <FieldMap
        lang="en"
        field={field}
        boundary={field.boundary}
        showLayers={allLayers}
        selectedMonth={obs}
      />,
    );
    expect(screen.getByText(new RegExp(`ESI`))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`SMAP`))).toBeInTheDocument();
  });
});
