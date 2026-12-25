import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AdvisorScreen } from '../components/AdvisorScreen';
import { getSampleField, DEFAULT_FIELD_ID } from '../data/sampleFields';
import type { FirewallResult } from '../api/types';

const field = getSampleField(DEFAULT_FIELD_ID);

const RESULT: FirewallResult = {
  actionId: 'urea-topdress',
  action: { en: 'Top-dress urea now', bn: 'এখন ইউরিয়া উপরি প্রয়োগ' },
  verdict: 'warning',
  severity: 'high',
  headline: { en: 'Maladaptation warning: rain is likely to wash this urea away', bn: 'ভুল সময়ের সতর্কতা: বৃষ্টিতে এই ইউরিয়া ধুয়ে যাওয়ার সম্ভাবনা বেশি' },
  reasons: [{ en: 'Forecast: 50 mm of rain in the next 3 days.', bn: 'পূর্বাভাস: ৫০ মিমি' }],
  pivot: { en: 'Wait until the rain passes, then apply by deep placement.', bn: 'বৃষ্টি থামা পর্যন্ত অপেক্ষা করুন' },
  pivotSteps: [],
  rules: [{ id: 'urea-heavy-rain-3d', fired: true, label: { en: 'Heavy rain within 3 days', bn: '৩ দিনের মধ্যে ভারী বৃষ্টি' }, observed: '50 mm', threshold: '≥ 30 mm', evidenceIds: ['urea-losses-timing'] }],
  citations: [{ id: 'urea-losses-timing', title: { en: 'Urea is lost to runoff', bn: 'ইউরিয়া নষ্ট হয়' }, text: { en: 'Surface urea is lost.', bn: 'ছিটানো ইউরিয়া নষ্ট হয়।' }, topics: ['nitrogen'], source: { org: 'BJAR', title: 't', url: 'https://example.org' }, review: 'team' }],
  window: { start: '2026-12-20', end: '2027-01-02', source: 'open-meteo', dataStatus: 'live', rain3dMm: 50, rain2dMm: 45, maxDailyRain3dMm: 42, heavyRainDays: 1, longestDrySpell: 10, hotDays: 0, maxWind2dKmh: 9, totalRainMm: 50, baselineRainMm: 3, rainfallAnomalyPct: null, baselineSource: 'NASA POWER 2001–2020 climatology (tanore)', days: [] },
  outcomes: { resilience: { en: 'Protects input money.', bn: 'টাকা বাঁচে' }, sustainability: { en: 'Less runoff.', bn: 'কম দূষণ' } },
  caveats: [{ en: 'Assistive check, not a prescription.', bn: 'সহায়ক যাচাই' }],
  engineVersion: 'firewall-1.0.0',
};

function mockFetch(routes: Record<string, unknown>) {
  return vi.fn(async (url: string) => {
    const key = Object.keys(routes).find((k) => String(url).endsWith(k));
    if (!key) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify(routes[key]), { status: 200 });
  });
}

describe('AdvisorScreen', () => {
  const original = global.fetch;
  beforeEach(() => {
    global.fetch = mockFetch({
      '/api/actions': { actions: [] },
      '/api/firewall/evaluate': RESULT,
      '/api/assistant/ask': { answer: 'খড় না পুড়িয়ে জমিতে রাখুন।', mode: 'grounded-template', detectedAction: 'burn-residue', firewall: null, citations: RESULT.citations },
    }) as unknown as typeof fetch;
  });
  afterEach(() => { global.fetch = original; });

  it('runs an action check and shows the verdict, pivot and sources', async () => {
    render(<AdvisorScreen lang="en" field={field} realityChecks={null} onGoToField={() => {}} onGoToRotations={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /check the risk/i }));
    expect(await screen.findByTestId('verdict-card')).toBeInTheDocument();
    expect(screen.getByText(/MALADAPTATION WARNING/)).toBeInTheDocument();
    expect(screen.getByText(/deep placement/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /why\? rules and sources/i }));
    expect(screen.getByText(/Urea is lost to runoff/)).toBeInTheDocument();
    // empty /api/actions must not wipe the action buttons
    expect(screen.getAllByRole('radio').length).toBe(8);
  });

  it('sends the field location and planned date to the API', async () => {
    render(<AdvisorScreen lang="en" field={field} realityChecks={{ elevationPosition: 'high', moistureFeel: 'dry', waterSource: 'deep-tube' }} onGoToField={() => {}} onGoToRotations={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /check the risk/i }));
    await screen.findByTestId('verdict-card');
    const call = (global.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.find((c) => String(c[0]).endsWith('/api/firewall/evaluate'))!;
    const body = JSON.parse((call[1] as RequestInit).body as string);
    expect(body.field.lat).toBe(field.lat);
    expect(body.field.waterSource).toBe('deep-tube');
    expect(body.field.plannedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('answers a question in Bangla in the Ask tab', async () => {
    render(<AdvisorScreen lang="bn" field={field} realityChecks={null} onGoToField={() => {}} onGoToRotations={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'প্রশ্ন করুন' }));
    fireEvent.change(screen.getByLabelText('আপনার প্রশ্ন'), { target: { value: 'খড় পোড়ালে কি হয়' } });
    fireEvent.click(screen.getByRole('button', { name: 'পাঠান' }));
    expect(await screen.findByText('খড় না পুড়িয়ে জমিতে রাখুন।')).toBeInTheDocument();
    expect(screen.getByText('উৎস-ভিত্তিক উত্তর')).toBeInTheDocument();
  });

  it('shows a friendly error when the server is unreachable', async () => {
    global.fetch = vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    render(<AdvisorScreen lang="en" field={field} realityChecks={null} onGoToField={() => {}} onGoToRotations={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /check the risk/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/cannot reach the server/i));
  });
});
