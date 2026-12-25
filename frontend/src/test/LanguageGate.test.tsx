/**
 * Tests for src/components/LanguageGate.tsx
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LanguageGate } from '../components/LanguageGate';

describe('LanguageGate', () => {
  it('renders Bangla and English option buttons', () => {
    render(<LanguageGate onPick={vi.fn()} />);
    // Should show both language options — use getAllByText since multiple matches are fine
    expect(screen.getAllByText(/বাংলা/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/English/i).length).toBeGreaterThan(0);
  });

  it('calls onPick("bn") when Bangla is selected', () => {
    const onPick = vi.fn();
    render(<LanguageGate onPick={onPick} />);
    // Click the first button that contains বাংলা
    fireEvent.click(screen.getAllByText(/বাংলা/i)[0]);
    expect(onPick).toHaveBeenCalledWith('bn');
  });

  it('calls onPick("en") when English is selected', () => {
    const onPick = vi.fn();
    render(<LanguageGate onPick={onPick} />);
    fireEvent.click(screen.getAllByText(/English/i)[0]);
    expect(onPick).toHaveBeenCalledWith('en');
  });

  it('calls onPick exactly once per click', () => {
    const onPick = vi.fn();
    render(<LanguageGate onPick={onPick} />);
    fireEvent.click(screen.getAllByText(/বাংলা/i)[0]);
    expect(onPick).toHaveBeenCalledTimes(1);
  });
});
