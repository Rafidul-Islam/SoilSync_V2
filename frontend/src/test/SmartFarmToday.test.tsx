import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SmartFarmApp from '../app/SmartFarmApp';
import { MAIN_ACTIONS, MORE_ACTIONS } from '../app/actions';
import { demoResult } from '../app/demo';
import { PLACES } from '../app/places';
import { nextStep, verdictView } from '../app/verdict';
import { SAMPLE_FIELDS } from '../data/sampleFields';
import type { FirewallResult } from '../api/types';

const TODAY = '2026-12-26';
const urea = () => demoResult('urea-topdress', TODAY)!;
const reply = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T09:00:00`) });
  window.history.replaceState(null, '', '/#/check');
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('verdict wording', () => {
  const r = (verdict: FirewallResult['verdict'], severity: FirewallResult['severity'], actionId = 'urea-topdress') => verdictView({ verdict, severity, actionId });
  it('maps every engine verdict to its own word and icon', () => {
    expect(r('warning', 'high')).toMatchObject({ tone: 'stop', word: { bn: 'থামুন' } });
    expect(r('warning', 'medium')).toMatchObject({ tone: 'wait', word: { bn: 'অপেক্ষা' } });
    expect(r('pass', 'none')).toMatchObject({ tone: 'go', word: { bn: 'করুন' } });
    expect(r('insufficient_evidence', 'none')).toMatchObject({ tone: 'unknown', word: { bn: 'তথ্য নেই' } });
  });
  it('does not say "wait" for a task that waiting will not fix', () => {
    expect(r('warning', 'medium', 'burn-residue').word.en).toBe('CAUTION');
    expect(r('warning', 'high', 'sow-wheat')).toMatchObject({ tone: 'wait', word: { en: 'CAUTION' } });
  });
  it('has wording for every action offered', () => {
    for (const a of [...MAIN_ACTIONS, ...MORE_ACTIONS]) expect(r('warning', 'high', a.id).heading.bn).toBeTruthy();
  });
  it('names the safer day, and admits when there is none', () => {
    expect(nextStep(urea(), 'bn')).toBe('বুধবার করুন');
    expect(nextStep({ ...urea(), saferDay: null }, 'en')).toMatch(/No safe day/);
    expect(nextStep(demoResult('irrigate-rabi', TODAY)!, 'bn')).toBe('বুধবার মাটি দেখুন');
  });
});

describe('demo scenario', () => {
  it('always starts today and keeps the safer day in step', () => {
    const r = demoResult('urea-topdress', '2027-01-10')!;
    expect(r.window.days[0].date).toBe('2027-01-10');
    expect(r.saferDay?.date).toBe('2027-01-14');
  });
});

it('places match the coordinates of the known fields', () => {
  for (const p of PLACES) expect(SAMPLE_FIELDS.find((f) => f.id === p.id)).toMatchObject({ lat: p.lat, lng: p.lng });
});

describe('Today page', () => {
  it('asks the engine and shows its verdict in Bangla', async () => {
    const fetchMock = vi.fn(() => reply(urea()));
    vi.stubGlobal('fetch', fetchMock);
    render(<SmartFarmApp />);
    const card = screen.getByTestId('verdict');
    expect(await within(card).findByText('থামুন')).toBeInTheDocument();
    expect(within(card).getByText('বুধবার করুন')).toBeInTheDocument();
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ actionId: 'urea-topdress', field: { lat: 24.6, waterSource: 'deep-tube' } });
  });

  it('sends the new field when the farmer changes the place', async () => {
    const fetchMock = vi.fn(() => reply(urea()));
    vi.stubGlobal('fetch', fetchMock);
    render(<SmartFarmApp />);
    fireEvent.click(screen.getByRole('button', { name: /তানোর/ }));
    fireEvent.change(screen.getByLabelText('জমি কোথায়?'), { target: { value: 'nachole' } });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body).toContain('24.72');
    expect(localStorage.getItem('smartfarm-farm-v1')).toContain('nachole');
  });

  it('refuses to guess when only sample weather is available', async () => {
    const r = urea();
    vi.stubGlobal('fetch', vi.fn(() => reply({ ...r, verdict: 'insufficient_evidence', severity: 'none', saferDay: null, window: { ...r.window, dataStatus: 'sample' } })));
    render(<SmartFarmApp />);
    expect(await screen.findByText('তথ্য নেই')).toBeInTheDocument();
    expect(screen.getByText(/আন্দাজে কিছু দেখাচ্ছি না/)).toBeInTheDocument();
    expect(screen.queryByText(/৪২ মিমি/)).not.toBeInTheDocument();
  });

  it('offers a retry and the demo when there is no connection, and the demo needs no network', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new TypeError('offline')));
    vi.stubGlobal('fetch', fetchMock);
    render(<SmartFarmApp />);
    expect(await screen.findByText('ইন্টারনেট পাওয়া যাচ্ছে না')).toBeInTheDocument();
    const calls = fetchMock.mock.calls.length;
    fireEvent.click(within(screen.getByTestId('verdict')).getByRole('button', { name: 'ডেমো দেখুন' }));
    expect(await screen.findByText('থামুন')).toBeInTheDocument();
    expect(screen.getByText('ডেমো, বানানো আবহাওয়া')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'সেচ দেব' }));
    expect(await screen.findByText('অপেক্ষা')).toBeInTheDocument();
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it('switches the whole page to English and remembers it', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(urea())));
    render(<SmartFarmApp />);
    await screen.findByText('থামুন');
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByText('STOP')).toBeInTheDocument();
    expect(screen.getByText('Do it on Wednesday')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('cropwise-lang')).toBe('en');
  });

  it('links every source to its public page', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(urea())));
    const { container } = render(<SmartFarmApp />);
    await screen.findByText('থামুন');
    const links = [...container.querySelectorAll<HTMLAnchorElement>('.sf-sources a')];
    expect(links).toHaveLength(urea().citations.length);
    for (const a of links) expect(a.href).toMatch(/^https?:\/\//);
  });
});
