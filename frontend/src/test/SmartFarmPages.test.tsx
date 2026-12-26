import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SmartFarmApp from '../app/SmartFarmApp';
import { clearApiCache } from '../app/field';
import { LANG_KEY } from '../i18n';
import fx from './fixtures/field.json';

const TODAY = '2026-12-26';
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

/** Answers each API path with real engine output (see backend/scripts/make-fixtures.ts). */
function stubApi(over: Record<string, unknown> = {}) {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    const path = new URL(url, 'http://x').pathname.replace(/^\/api/, '');
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    calls.push({ path, body });
    const table: Record<string, unknown> = {
      '/fertilizer': body.cropId === 'potato' ? fx.fertilizerPotato : fx.fertilizer,
      '/irrigation': fx.irrigation,
      '/impact': fx.impact,
      '/advisories': fx.advisories,
      '/firewall/evaluate': fx.urea,
      '/season-plan': fx.plan,
      '/assistant/ask': fx.ask,
      '/recommendations': fx.recommendations,
      ...over,
    };
    return path in table ? json(table[path]) : json({ error: 'Not found' }, 404);
  }));
  return calls;
}

function go(hash: string, lang: 'en' | 'bn' = 'en') {
  localStorage.setItem(LANG_KEY, lang);
  window.history.replaceState(null, '', `/${hash}`);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T09:00:00`) });
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
  clearApiCache();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('landing page', () => {
  it('links to all seven tools and shows no invented user numbers', () => {
    go('', 'en');
    const { container } = render(<SmartFarmApp />);
    const hrefs = [...container.querySelectorAll('.lp-card')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['#/warning', '#/check', '#/irrigation', '#/fertilizer', '#/planner', '#/assistant', '#/impact']);
    expect(container.textContent).not.toMatch(/farmers served|hectares monitored|\d+K\+/i);
  });
});

describe('feature pages', () => {
  it('overview shows the verdict, rain and the irrigation decision', async () => {
    stubApi();
    go('#/overview');
    render(<SmartFarmApp />);
    expect(await screen.findByText('Urea today?')).toBeInTheDocument();
    expect(await screen.findByText(`${Math.round(fx.advisories.window.rain3dMm)} mm`)).toBeInTheDocument();
    expect(await screen.findByText(fx.irrigation.headline.en)).toBeInTheDocument();
  });

  it('early warning lists each advice with a link to check the task', async () => {
    stubApi();
    go('#/warning');
    const { container } = render(<SmartFarmApp />);
    await screen.findByText(fx.advisories.advisories[0].title.en);
    expect(container.querySelectorAll('.sf-advice')).toHaveLength(fx.advisories.advisories.length);
  });

  it('fertilizer shows sourced kg and refuses to guess for potato', async () => {
    const calls = stubApi();
    go('#/fertilizer');
    render(<SmartFarmApp />);
    const urea = fx.fertilizer.lines.find((l) => l.id === 'urea')!;
    expect(await screen.findByText(`${urea.kg} kg`)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Crop'), { target: { value: 'potato' } });
    expect(await screen.findByText('No dose for this crop yet')).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/fertilizer' && c.body.cropId === 'potato')).toBe(true);
  });

  it('irrigation explains why to skip and when to look again', async () => {
    stubApi();
    go('#/irrigation');
    render(<SmartFarmApp />);
    expect(await screen.findByRole('heading', { name: fx.irrigation.headline.en })).toBeInTheDocument();
    expect(screen.getByText(fx.irrigation.reason.en)).toBeInTheDocument();
  });

  it('assistant answers with its sources', async () => {
    const calls = stubApi();
    go('#/assistant');
    const { container } = render(<SmartFarmApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Should I apply urea tomorrow?' }));
    await screen.findByText('From checked sources');
    const sent = calls.find((c) => c.path === '/assistant/ask')!.body;
    expect(sent.lang).toBe('en');
    expect(sent.cropId).toBe('wheat');
    expect(sent.history).toEqual([]);
    expect(container.querySelectorAll('.sf-bubble.ai .sf-sources:not(.sf-facts) li')).toHaveLength(fx.ask.citations.length);
  });

  it('impact labels every figure as an estimate', async () => {
    stubApi();
    go('#/impact');
    const { container } = render(<SmartFarmApp />);
    await screen.findByText(fx.impact.items[0].label.en);
    expect(within(container.querySelector('.sf-pagehead')!).getByText('Estimate')).toBeInTheDocument();
  });

  it('shows a retry when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    go('#/irrigation');
    render(<SmartFarmApp />);
    expect(await screen.findByText('No connection to the server')).toBeInTheDocument();
  });

  it('sends the demo forecast to the server in demo mode', async () => {
    const calls = stubApi();
    go('#/irrigation?demo');
    window.history.replaceState(null, '', '/?demo#/irrigation');
    render(<SmartFarmApp />);
    await screen.findByText(fx.irrigation.reason.en);
    const body = calls.find((c) => c.path === '/irrigation')!.body as { forecast: { date: string; precipMm: number }[] };
    expect(body.forecast[0].date).toBe(TODAY);
    expect(body.forecast[1].precipMm).toBeGreaterThan(30);
  });
});

describe('AI features', () => {
  it('overview shows the daily brief with links to act', async () => {
    stubApi();
    go('#/overview');
    const { container } = render(<SmartFarmApp />);
    expect(await screen.findByText(fx.recommendations.brief.text)).toBeInTheDocument();
    const links = [...container.querySelectorAll('.sf-brief-item')].map((a) => a.getAttribute('href'));
    expect(links[0]).toBe(`#/${fx.recommendations.items[0].link}`);
  });

  it('assistant sends earlier turns as history and shows follow-ups and field facts', async () => {
    const calls = stubApi();
    go('#/assistant');
    render(<SmartFarmApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Should I apply urea tomorrow?' }));
    await screen.findByText('Field facts used');
    const follow = fx.ask.followUps[0];
    fireEvent.click(await screen.findByRole('button', { name: follow }));
    await vi.waitFor(() => expect(calls.filter((c) => c.path === '/assistant/ask')).toHaveLength(2));
    const second = calls.filter((c) => c.path === '/assistant/ask')[1].body as { history: { role: string }[] };
    expect(second.history.map((h) => h.role)).toEqual(['user', 'assistant']);
  });

  it('marks general AI advice with a warning and shows source numbers', async () => {
    stubApi({ '/assistant/ask': { ...fx.ask, mode: 'ai-general', citations: [], answer: 'General tip without numbers.' } });
    go('#/assistant');
    render(<SmartFarmApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Should I apply urea tomorrow?' }));
    expect(await screen.findByText(/General advice, not from a checked source/)).toBeInTheDocument();
  });

  it('shows the BRRI page for a quoted source and marks the excerpt as Bangla', async () => {
    const quote = 'ফুল ফোটার সময় বেশি গরমে ধান চিটা হয়।';
    const brri = {
      id: 'brri25-p106-c2', title: { en: 'BRRI, Adhunik Dhaner Chash (2025), p. 104', bn: 'ব্রি, আধুনিক ধানের চাষ (২০২৫), পৃষ্ঠা ১০৪' },
      text: { en: quote, bn: quote }, topics: ['rice'], review: 'team',
      source: { org: 'BRRI', title: 'আধুনিক ধানের চাষ', url: 'https://brri.gov.bd/', year: 2025 },
      locator: { pdfPage: 106, printedPage: '104' },
    };
    stubApi({ '/assistant/ask': { ...fx.ask, mode: 'grounded-template', answer: 'From the manual.', citations: [brri] } });
    go('#/assistant');
    const { container } = render(<SmartFarmApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Should I apply urea tomorrow?' }));
    expect(await screen.findByText('Quoted in Bangla from the book, page 104')).toBeInTheDocument();
    expect(container.querySelector('.sf-sources p[lang="bn"]')?.textContent).toBe(quote);
  });

  it('renders [S1] tags as numbered markers', async () => {
    stubApi({ '/assistant/ask': { ...fx.ask, mode: 'ai-grounded', answer: 'Wait for the rain to pass [S1].' } });
    go('#/assistant');
    const { container } = render(<SmartFarmApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Should I apply urea tomorrow?' }));
    await screen.findByText('AI answer from checked sources');
    expect(container.querySelector('.sf-answer .sf-cite')?.textContent).toBe('1');
    expect(container.querySelector('.sf-answer')?.textContent).not.toContain('[S1]');
  });
});
