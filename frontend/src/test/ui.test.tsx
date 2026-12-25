/**
 * Tests for src/components/ui.tsx — shared primitive components.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InfoTip, MetricBar, Pill, RiskBadge, SectionHeading, StatCard } from '../components/ui';

describe('Pill', () => {
  it('renders children', () => {
    render(<Pill>Hello</Pill>);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('applies teal tone class', () => {
    const { container } = render(<Pill tone="teal">Teal</Pill>);
    expect(container.firstChild).toHaveClass('bg-[#006a69]');
  });

  it('applies amber tone class', () => {
    const { container } = render(<Pill tone="amber">Amber</Pill>);
    expect(container.firstChild).toHaveClass('bg-[#ffdead]');
  });

  it('applies red tone class', () => {
    const { container } = render(<Pill tone="red">Red</Pill>);
    expect(container.firstChild).toHaveClass('bg-[#ffdad6]');
  });

  it('defaults to neutral tone', () => {
    const { container } = render(<Pill>Default</Pill>);
    expect(container.firstChild).toHaveClass('bg-[#eaf5ff]');
  });
});

describe('SectionHeading', () => {
  it('renders title', () => {
    render(<SectionHeading title="My title" />);
    expect(screen.getByText('My title')).toBeInTheDocument();
  });

  it('renders eyebrow when provided', () => {
    render(<SectionHeading eyebrow="Step 1" title="Title" />);
    expect(screen.getByText('Step 1')).toBeInTheDocument();
  });

  it('renders sub text when provided', () => {
    render(<SectionHeading title="Title" sub="Sub description" />);
    expect(screen.getByText('Sub description')).toBeInTheDocument();
  });

  it('renders action node when provided', () => {
    render(<SectionHeading title="Title" action={<button>Act</button>} />);
    expect(screen.getByRole('button', { name: 'Act' })).toBeInTheDocument();
  });

  it('does not render eyebrow when omitted', () => {
    render(<SectionHeading title="Title" />);
    expect(screen.queryByText('Step 1')).not.toBeInTheDocument();
  });
});

describe('InfoTip', () => {
  it('renders without tooltip visible initially', () => {
    render(<InfoTip label="Water info">Water explanation</InfoTip>);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('shows tooltip on button click', () => {
    render(<InfoTip label="Water info">Water explanation</InfoTip>);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    expect(screen.getByText('Water explanation')).toBeInTheDocument();
  });

  it('hides tooltip on second click', () => {
    render(<InfoTip label="Water info">Water explanation</InfoTip>);
    const btn = screen.getByRole('button');
    fireEvent.click(btn);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.click(btn);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('button has aria-label matching label prop', () => {
    render(<InfoTip label="Soil info">content</InfoTip>);
    expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'Soil info');
  });
});

describe('MetricBar', () => {
  it('renders without label when not provided', () => {
    const { container } = render(<MetricBar value={50} />);
    expect(container.querySelector('.space-y-1')).toBeInTheDocument();
  });

  it('renders label and valueLabel when provided', () => {
    render(<MetricBar value={75} label="Water" valueLabel="75%" />);
    expect(screen.getByText('Water')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('bar width does not exceed 100%', () => {
    const { container } = render(<MetricBar value={120} />);
    const bar = container.querySelector('[style]') as HTMLElement;
    // style contains "100%" because value is clamped
    expect(bar?.style.width).toBe('100%');
  });

  it('bar width is 0% for value 0', () => {
    const { container } = render(<MetricBar value={0} />);
    const bar = container.querySelector('[style]') as HTMLElement;
    expect(bar?.style.width).toBe('0%');
  });
});

describe('RiskBadge', () => {
  it('shows "High risk" for value >= 70 in English', () => {
    render(<RiskBadge value={80} lang="en" />);
    expect(screen.getByText('High risk')).toBeInTheDocument();
  });

  it('shows "Moderate risk" for value 45-69 in English', () => {
    render(<RiskBadge value={55} lang="en" />);
    expect(screen.getByText('Moderate risk')).toBeInTheDocument();
  });

  it('shows "Lower risk" for value < 45 in English', () => {
    render(<RiskBadge value={30} lang="en" />);
    expect(screen.getByText('Lower risk')).toBeInTheDocument();
  });

  it('shows Bangla text for bn lang', () => {
    render(<RiskBadge value={80} lang="bn" />);
    expect(screen.getByText('উচ্চ ঝুঁকি')).toBeInTheDocument();
  });
});

describe('StatCard', () => {
  it('renders label and value', () => {
    render(<StatCard label="Water" value="75%" />);
    expect(screen.getByText('Water')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('renders unit when provided', () => {
    render(<StatCard label="Temp" value="31" unit="°C" />);
    expect(screen.getByText('°C')).toBeInTheDocument();
  });

  it('renders hint when provided', () => {
    render(<StatCard label="Temp" value="31" hint="Peak in May" />);
    expect(screen.getByText('Peak in May')).toBeInTheDocument();
  });
});
