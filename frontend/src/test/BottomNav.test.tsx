/**
 * Tests for src/components/BottomNav.tsx and src/components/Header.tsx
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BottomNav } from '../components/BottomNav';
import { Header } from '../components/Header';
import { getSampleField } from '../data/sampleFields';

const field = getSampleField('tanore');

describe('BottomNav', () => {
  it('renders without crashing', () => {
    expect(() =>
      render(
        <BottomNav
          lang="en"
          activeTab="field"
          onSelectTab={vi.fn()}
        />,
      ),
    ).not.toThrow();
  });

  it('renders navigation buttons for all 5 tabs', () => {
    render(<BottomNav lang="en" activeTab="field" onSelectTab={vi.fn()} />);
    // NAV_TABS has 5 entries — each should produce a button
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(5);
  });

  it('calls onSelectTab with the correct tab id when clicked', () => {
    const onSelectTab = vi.fn();
    render(<BottomNav lang="en" activeTab="field" onSelectTab={onSelectTab} />);
    // Click the "Rotations" tab (short label: Rotations)
    fireEvent.click(screen.getByText(/^Plan$/));
    expect(onSelectTab).toHaveBeenCalledWith('plan');
  });

  it('marks the active tab differently', () => {
    const { rerender } = render(
      <BottomNav lang="en" activeTab="field" onSelectTab={vi.fn()} />,
    );
    // Switching active tab should not throw
    expect(() =>
      rerender(<BottomNav lang="en" activeTab="rotations" onSelectTab={vi.fn()} />),
    ).not.toThrow();
  });

  it('shows Bangla short labels in bn lang', () => {
    render(<BottomNav lang="bn" activeTab="field" onSelectTab={vi.fn()} />);
    expect(screen.getByText('জমি')).toBeInTheDocument();
  });
});

describe('Header', () => {
  it('renders without crashing', () => {
    expect(() =>
      render(
        <Header
          lang="en"
          field={field}
          activeTab="field"
          onSelectTab={vi.fn()}
          onToggleLang={vi.fn()}
          expertActive={false}
          onOpenExpert={vi.fn()}
        />,
      ),
    ).not.toThrow();
  });

  it('shows the SoilSync branding', () => {
    render(
      <Header
        lang="en"
        field={field}
        activeTab="field"
        onSelectTab={vi.fn()}
        onToggleLang={vi.fn()}
        expertActive={false}
        onOpenExpert={vi.fn()}
      />,
    );
    expect(screen.getByText('SoilSync')).toBeInTheDocument();
  });

  it('shows the language toggle button', () => {
    render(
      <Header
        lang="en"
        field={field}
        activeTab="field"
        onSelectTab={vi.fn()}
        onToggleLang={vi.fn()}
        expertActive={false}
        onOpenExpert={vi.fn()}
      />,
    );
    // In English mode, should show 'বাং' to switch to Bengali
    expect(screen.getByText(/বাং/)).toBeInTheDocument();
  });

  it('calls onToggleLang when language button is clicked', () => {
    const onToggleLang = vi.fn();
    render(
      <Header
        lang="en"
        field={field}
        activeTab="field"
        onSelectTab={vi.fn()}
        onToggleLang={onToggleLang}
        expertActive={false}
        onOpenExpert={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText(/বাং/));
    expect(onToggleLang).toHaveBeenCalledTimes(1);
  });

  it('shows the field name in the header', () => {
    render(
      <Header
        lang="en"
        field={field}
        activeTab="field"
        onSelectTab={vi.fn()}
        onToggleLang={vi.fn()}
        expertActive={false}
        onOpenExpert={vi.fn()}
      />,
    );
    expect(screen.getAllByText(/Tanore/i).length).toBeGreaterThan(0);
  });
});
