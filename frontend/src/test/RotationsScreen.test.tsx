/**
 * Tests for src/components/RotationsScreen.tsx
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RotationsScreen } from '../components/RotationsScreen';
import { runRotationEngine } from '../lib/rotationEngine';
import { getSampleField } from '../data/sampleFields';
import type { ClimateScenario, FieldConstraints, PriorityWeights } from '../types';

const field = getSampleField('tanore');
const priorities: PriorityWeights = { water: 85, soil: 75, erosion: 70, nitrogen: 65, forage: 35, income: 55 };
const constraints: FieldConstraints = { irrigation: 'limited', equipment: ['seed-drill', 'sprayer', 'thresher', 'shallow-pump'], marketAccess: 'district' };
const scenario: ClimateScenario = { rainfallDeltaPct: 0, tempDeltaC: 0 };
const analysis = runRotationEngine(field, priorities, constraints, scenario);

function renderRotations(overrides: Partial<Parameters<typeof RotationsScreen>[0]> = {}) {
  return render(
    <RotationsScreen
      lang="en"
      analysis={analysis}
      acre={field.acre}
      priorities={priorities}
      scenario={scenario}
      selectedStrategyId={analysis.recommendedId}
      onSelectStrategy={vi.fn()}
      onGoToBrief={vi.fn()}
      {...overrides}
    />,
  );
}

describe('RotationsScreen', () => {
  it('renders without crashing', () => {
    expect(() => renderRotations()).not.toThrow();
  });

  it('shows the section heading', () => {
    renderRotations();
    expect(screen.getByText(/Which rotation fits your field/i)).toBeInTheDocument();
  });

  it('shows the top recommendation banner', () => {
    renderRotations();
    expect(screen.getByText(/TOP RECOMMENDATION/i)).toBeInTheDocument();
  });

  it('renders all 5 strategy cards', () => {
    renderRotations();
    // Each strategy has a score circle with "score" label
    const scoreLabels = screen.getAllByText('score');
    expect(scoreLabels.length).toBe(5);
  });

  it('shows "Recommended" pill on the top strategy', () => {
    renderRotations();
    expect(screen.getAllByText('Recommended').length).toBeGreaterThanOrEqual(1);
  });

  it('shows "Benchmark" pill on the baseline', () => {
    renderRotations();
    expect(screen.getByText('Benchmark')).toBeInTheDocument();
  });

  it('shows the metric matrix table', () => {
    renderRotations();
    expect(screen.getByText(/Metric matrix/i)).toBeInTheDocument();
  });

  it('calls onSelectStrategy when a card is clicked', () => {
    const onSelectStrategy = vi.fn();
    renderRotations({ onSelectStrategy });
    // Click the first button (baseline card or first strategy)
    const buttons = screen.getAllByRole('button');
    const strategyBtn = buttons.find((b) => b.textContent?.includes('score'));
    if (strategyBtn) fireEvent.click(strategyBtn);
    expect(onSelectStrategy).toHaveBeenCalled();
  });

  it('calls onGoToBrief when the brief CTA is clicked', () => {
    const onGoToBrief = vi.fn();
    renderRotations({ onGoToBrief });
    const briefBtn = screen.getByRole('button', { name: /extension|brief/i });
    fireEvent.click(briefBtn);
    expect(onGoToBrief).toHaveBeenCalledTimes(1);
  });

  it('shows Bangla text in bn lang', () => {
    renderRotations({ lang: 'bn' });
    expect(screen.getByText(/কোন চক্র/)).toBeInTheDocument();
  });

  it('shows the acreage pill', () => {
    renderRotations();
    expect(screen.getAllByText(/1\.25.*acre/i).length).toBeGreaterThan(0);
  });

  it('shows priority weights in the recommendation banner', () => {
    renderRotations();
    expect(screen.getByText(/PRIORITY WEIGHTS/i)).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument(); // water priority
  });

  it('shows climate scenario pill', () => {
    renderRotations();
    // neutral scenario shows 0% rain and +0.0°C
    expect(screen.getAllByText(/0%.*rain/i).length).toBeGreaterThan(0);
  });

  it('shows uncertainty ranges in the detail section', () => {
    renderRotations();
    // "uncertainty" text appears in the explainability section
    expect(screen.getAllByText(/±/).length).toBeGreaterThan(0);
  });

  it('shows the first why explanation paragraph', () => {
    renderRotations();
    const recommended = analysis.strategies.find((s) => s.id === analysis.recommendedId)!;
    // The first "why" text should appear somewhere in the component
    const firstWhy = recommended.explain.why[0]?.en ?? '';
    if (firstWhy.length > 20) {
      // Test that at least a fragment appears (the banner shows why[0])
      expect(screen.getAllByText(new RegExp(firstWhy.slice(0, 30), 'i')).length).toBeGreaterThan(0);
    }
  });
});
