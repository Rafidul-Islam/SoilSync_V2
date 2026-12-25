import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SourceStatus } from '../components/SourceStatus';

describe('SourceStatus', () => {
  it('renders LIVE chip', () => {
    render(<SourceStatus status="live" lang="en" />);
    expect(screen.getByText('LIVE')).toBeInTheDocument();
  });

  it('renders লাইভ for bn lang', () => {
    render(<SourceStatus status="live" lang="bn" />);
    expect(screen.getByText('লাইভ')).toBeInTheDocument();
  });

  it.each([
    ['live', 'LIVE'],
    ['cached', 'CACHED'],
    ['sample', 'SAMPLE'],
    ['modeled', 'MODELED'],
    ['missing', 'MISSING'],
    ['planned', 'PLANNED'],
  ] as const)('renders %s status', (status, expected) => {
    render(<SourceStatus status={status} lang="en" />);
    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});
