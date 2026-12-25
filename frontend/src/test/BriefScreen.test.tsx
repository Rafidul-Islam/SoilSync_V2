/**
 * Tests for src/components/BriefScreen.tsx
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BriefScreen } from '../components/BriefScreen';
import { runRotationEngine } from '../lib/rotationEngine';
import { getSampleField } from '../data/sampleFields';
import type { ClimateScenario, FieldConstraints, PriorityWeights } from '../types';

const field = getSampleField('tanore');
const priorities: PriorityWeights = { water: 85, soil: 75, erosion: 70, nitrogen: 65, forage: 35, income: 55 };
const constraints: FieldConstraints = { irrigation: 'limited', equipment: ['seed-drill'], marketAccess: 'district' };
const scenario: ClimateScenario = { rainfallDeltaPct: 0, tempDeltaC: 0 };
const analysis = runRotationEngine(field, priorities, constraints, scenario);

function renderBrief(overrides: Record<string, unknown> = {}) {
  return render(
    <BriefScreen
      lang="en"
      field={field}
      acre={1.25}
      farmerName="Test Farmer"
      farmerPhone="01700000000"
      analysis={analysis}
      selectedStrategyId={analysis.recommendedId}
      onSelectStrategy={vi.fn()}
      checks={{}}
      onCheckChange={vi.fn()}
      onBackToRotations={vi.fn()}
      {...overrides}
    />,
  );
}

describe('BriefScreen', () => {
  it('renders without crashing', () => {
    expect(() => renderBrief()).not.toThrow();
  });

  it('shows the main heading', () => {
    renderBrief();
    expect(screen.getAllByRole('heading', { name: /extension agent/i }).length).toBeGreaterThan(0);
  });

  it('shows the human-in-the-loop disclaimer', () => {
    renderBrief();
    expect(screen.getByText(/decision remains yours/i)).toBeInTheDocument();
  });

  it('shows the farmer name in the brief', () => {
    renderBrief();
    expect(screen.getByText(/Test Farmer/)).toBeInTheDocument();
  });

  it('shows all 6 verification checklist items', () => {
    renderBrief();
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(6);
  });

  it('shows the verified count (0/6 initially)', () => {
    renderBrief();
    expect(screen.getByText(/Verified.*0\/6/i)).toBeInTheDocument();
  });

  it('calls onCheckChange when a checkbox is clicked', () => {
    const onCheckChange = vi.fn();
    renderBrief({ onCheckChange });
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(onCheckChange).toHaveBeenCalledTimes(1);
  });

  it('shows pre-checked items in verified count', () => {
    renderBrief({ checks: { pest: true, seed: true } });
    expect(screen.getByText(/Verified.*2\/6/i)).toBeInTheDocument();
  });

  it('shows the Copy brief button', () => {
    renderBrief();
    expect(screen.getByRole('button', { name: /copy brief/i })).toBeInTheDocument();
  });

  it('shows the Download button', () => {
    renderBrief();
    expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
  });

  it('shows the Print / PDF button', () => {
    renderBrief();
    expect(screen.getByRole('button', { name: /print/i })).toBeInTheDocument();
  });

  it('calls onBackToRotations when back button is clicked', () => {
    const onBackToRotations = vi.fn();
    renderBrief({ onBackToRotations });
    fireEvent.click(screen.getByRole('button', { name: /back to comparison/i }));
    expect(onBackToRotations).toHaveBeenCalledTimes(1);
  });

  it('shows the top recommendation name', () => {
    renderBrief();
    const rec = analysis.strategies.find((s) => s.id === analysis.recommendedId)!;
    expect(screen.getAllByText(rec.name.en).length).toBeGreaterThan(0);
  });

  it('shows all 5 strategy options in the picker', () => {
    renderBrief();
    // All strategy names visible in the rotation picker
    analysis.strategies.forEach((s) => {
      const matches = screen.queryAllByText(s.name.en);
      expect(matches.length).toBeGreaterThan(0);
    });
  });

  it('shows Bangla text in bn lang', () => {
    renderBrief({ lang: 'bn' });
    expect(screen.getByText(/আপনার সিদ্ধান্তই চূড়ান্ত/)).toBeInTheDocument();
  });

  it('shows the sources & limits section', () => {
    renderBrief();
    expect(screen.getAllByText(/NASA POWER/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/SMAP/).length).toBeGreaterThan(0);
  });

  it('shows copy notice after clicking copy', async () => {
    renderBrief();
    fireEvent.click(screen.getByRole('button', { name: /copy brief/i }));
    await waitFor(() => {
      expect(screen.getByText(/Brief copied/i)).toBeInTheDocument();
    });
  });
});
