import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FieldRealityChecks } from '../components/FieldRealityChecks';

describe('FieldRealityChecks', () => {
  it('renders all elevation options', () => {
    render(<FieldRealityChecks lang="en" value={{}} onChange={() => {}} />);
    expect(screen.getByLabelText(/Low — often collects water/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Medium — slopes away gently/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/High — water drains quickly/i)).toBeInTheDocument();
  });

  it('renders Bangla labels when lang=bn', () => {
    render(<FieldRealityChecks lang="bn" value={{}} onChange={() => {}} />);
    expect(screen.getByLabelText(/নিচু/)).toBeInTheDocument();
    expect(screen.getByLabelText(/মাঝারি/)).toBeInTheDocument();
    expect(screen.getByLabelText(/উঁচু/)).toBeInTheDocument();
  });

  it('calls onChange with elevationPosition when radio selected', () => {
    const onChange = vi.fn();
    render(<FieldRealityChecks lang="en" value={{}} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText(/Low — often collects water/i));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ elevationPosition: 'low' }),
    );
  });

  it('renders moisture options', () => {
    render(<FieldRealityChecks lang="en" value={{}} onChange={() => {}} />);
    expect(screen.getByLabelText(/Dry — cracked or dusty/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Moist — damp but firm/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Wet — muddy or waterlogged/i)).toBeInTheDocument();
  });

  it('renders all 5 water source options', () => {
    render(<FieldRealityChecks lang="en" value={{}} onChange={() => {}} />);
    expect(screen.getByLabelText(/Rainfed only/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Pond/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Shallow tube well/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Deep tube well/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Canal \/ river/i)).toBeInTheDocument();
  });

  it('shows selected state correctly', () => {
    render(
      <FieldRealityChecks lang="en" value={{ elevationPosition: 'low' }} onChange={() => {}} />,
    );
    const radio = screen.getByLabelText(/Low — often collects water/i) as HTMLInputElement;
    expect(radio.checked).toBe(true);
  });

  it('shows "What this does not tell you" caveat', () => {
    render(<FieldRealityChecks lang="en" value={{}} onChange={() => {}} />);
    expect(screen.getByText(/What this does not tell you/i)).toBeInTheDocument();
  });
});
