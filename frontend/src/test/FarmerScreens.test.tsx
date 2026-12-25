import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TodayScreen } from '../components/TodayScreen';
import { PlanScreen } from '../components/PlanScreen';
import { FarmScreen } from '../components/FarmScreen';
import { getSampleField, DEFAULT_FIELD_ID, SAMPLE_FIELDS } from '../data/sampleFields';
import { addDays, daysBetween, forDateOf, isFieldCropList, num, outcomeKey, summariseOutcomes } from '../lib/farm';
import type { AdvisoryResult, SeasonPlanResult } from '../api/types';

const field = getSampleField(DEFAULT_FIELD_ID);
const chunk = { id: 'potato-late-blight-fog', title: { en: 'Fog and no sun', bn: 'রোদ নেই' }, text: { en: 'Late blight risk.', bn: 'লেট ব্লাইট।' }, topics: [], source: { org: 'TBS', title: 't', url: 'https://example.org' }, review: 'team' as const };

const ADVICE: AdvisoryResult = {
  generatedAt: '2026-12-21T00:00:00Z',
  version: 'advisory-1.0.0',
  window: {
    start: '2026-12-21', end: '2027-01-03', source: 'open-meteo', dataStatus: 'live', rain3dMm: 0, rain2dMm: 0, maxDailyRain3dMm: 0,
    heavyRainDays: 0, longestDrySpell: 14, hotDays: 0, maxWind2dKmh: 8, totalRainMm: 0, baselineRainMm: 3, rainfallAnomalyPct: null,
    baselineSource: 'NASA POWER', days: [], maxTmaxC: 25, minTminC: 9, coldDays: 2, longestLowSunRun: 4,
  },
  signals: [
    { id: 'rain', level: 'normal', label: { en: 'Rain', bn: 'বৃষ্টি' }, value: { en: '0 mm in 14 days', bn: '১৪ দিনে ০ মিমি' } },
    { id: 'sun', level: 'alert', label: { en: 'Fog / no sun', bn: 'কুয়াশা / রোদ নেই' }, value: { en: '4 days', bn: '৪ দিন' } },
  ],
  advisories: [{
    id: 'blight-potato', severity: 'high', kind: 'protect', cropId: 'potato', crop: { en: 'Potato', bn: 'আলু' },
    title: { en: 'Fog and little sun — late-blight risk', bn: 'কুয়াশা ও রোদ কম — লেট ব্লাইটের ঝুঁকি' },
    action: { en: 'Walk the field every morning.', bn: 'প্রতিদিন সকালে জমি দেখুন।' },
    why: [{ en: '3+ low-sun days.', bn: '৩+ দিন রোদ কম।' }],
    when: { start: '2026-12-23', end: '2026-12-26' },
    outcome: { resilience: { en: 'Early detection.', bn: 'আগে ধরা।' } },
    firewallActionId: null,
    evidence: [chunk],
  }],
  crops: [{ cropId: 'potato', name: { en: 'Potato', bn: 'আলু' }, variety: { en: 'BARI Alu', bn: 'বারি আলু' }, planned: false, daysAfterSowing: 42, stage: { en: 'Canopy', bn: 'গাছ বাড়ন্ত' }, harvestOn: '2027-02-22' }],
  sowingNow: [{ cropId: 'chickpea', name: { en: 'Chickpea', bn: 'ছোলা' }, variety: { en: 'BARI Chola', bn: 'বারি ছোলা' }, status: 'late', windowEnd: '2026-12-10', lateLimit: '2026-12-20', evidence: [] }],
  counts: { high: 1, medium: 0, low: 0 },
  caveats: [{ en: 'Assistive advice, not a prescription.', bn: 'সহায়ক পরামর্শ।' }],
};

const plannedCrop = (cropId: string, sowOn: string, harvestOn: string) => ({ cropId, name: { en: cropId, bn: cropId }, variety: { en: 'v', bn: 'v' }, sowOn, harvestOn, late: false, irrigationMm: 34, legume: cropId === 'chickpea' });
const option = (id: string, label: string, mm: number, pct: number) => ({
  id, label: { en: label, bn: label },
  crops: [plannedCrop('aman-brri71', '2027-07-15', '2027-11-07'), plannedCrop('chickpea', '2027-11-30', '2028-03-19')],
  metrics: { irrigationMm: mm, irrigationVsBaselinePct: pct, legumes: 1, cropsPerYear: 2, fallowDays: 140, riskFlags: 0 },
  scores: { water: 96, soil: 52, risk: 100, intensity: 67, total: 86 },
  badges: [{ en: '95% less irrigation', bn: '৯৫% কম সেচ' }],
  flags: [{ id: 'chickpea-priming', kind: 'tip' as const, text: { en: 'Soak chickpea seed overnight.', bn: 'বীজ ভিজিয়ে রাখুন।' }, evidence: [chunk] }],
  evidence: [chunk],
});
const PLAN: SeasonPlanResult = {
  version: 'planner-1.0.0', cropYear: { start: '2027-07-01', end: '2028-06-29' }, goal: 'water', irrigation: 'full',
  baseline: { ...option('baseline', 'Today: Aman (Swarna) → fallow → Boro', 744, 0), flags: [] },
  options: [option('a', 'T. Aman → Chickpea', 34, -95), option('b', 'T. Aman → Lentil', 257, -65), option('c', 'T. Aman → Mustard', 156, -79)],
  evaluated: 96, feasible: 24,
  method: [{ en: 'Checked 96 combinations.', bn: '৯৬টি সমন্বয় যাচাই।' }],
  caveats: [{ en: 'No income figures yet.', bn: 'আয়ের হিসাব নেই।' }],
};

function mockFetch(routes: Record<string, unknown>) {
  return vi.fn(async (url: string) => {
    const key = Object.keys(routes).find((k) => String(url).endsWith(k));
    return key ? new Response(JSON.stringify(routes[key]), { status: 200 }) : new Response('{}', { status: 404 });
  });
}

describe('farm helpers', () => {
  it('handles dates and Bangla digits', () => {
    expect(addDays('2026-12-21', 14)).toBe('2027-01-04');
    expect(daysBetween('2026-11-10', '2026-12-21')).toBe(41);
    expect(num(42, 'bn')).toBe('৪২');
    expect(num(42, 'en')).toBe('42');
  });

  it('validates stored crop lists', () => {
    expect(isFieldCropList([{ cropId: 'wheat', sownOn: '2026-11-20' }])).toBe(true);
    expect(isFieldCropList([{ cropId: 'wheat', sownOn: '20/11/2026' }])).toBe(false);
    expect(isFieldCropList('nope')).toBe(false);
  });

  it('counts outcomes by kind and keys them per period', () => {
    const s = summariseOutcomes([
      { advisoryId: 'awd-boro', kind: 'save', title: { en: '', bn: '' }, cropId: 'boro', doneOn: '2027-01-20', forDate: '2027-01' },
      { advisoryId: 'heat-boro', kind: 'protect', title: { en: '', bn: '' }, cropId: 'boro', doneOn: '2027-04-02', forDate: '2027-04-01' },
    ]);
    expect(s).toMatchObject({ total: 2, protected: 1, saved: 1, awd: true });
    expect(forDateOf({ when: null }, '2026-12-21')).toBe('2026-12');
    expect(outcomeKey('x', '2026-12')).toBe('x@2026-12');
  });
});

describe('TodayScreen', () => {
  const original = global.fetch;
  beforeEach(() => { global.fetch = mockFetch({ '/api/advisories': ADVICE }) as unknown as typeof fetch; });
  afterEach(() => { global.fetch = original; });

  it('shows signals, the advisory with its action, and lets the farmer mark it done', async () => {
    const onToggle = vi.fn();
    render(
      <TodayScreen lang="bn" field={field} waterSource="deep-tube" fieldCrops={[{ cropId: 'potato', sownOn: '2026-11-10' }]}
        outcomes={[]} planChoice={null} onToggleOutcome={onToggle} onOpenCheck={() => {}} onGoToFarm={() => {}} onGoToPlan={() => {}} />,
    );
    expect(await screen.findByText('কুয়াশা ও রোদ কম — লেট ব্লাইটের ঝুঁকি')).toBeInTheDocument();
    expect(screen.getByText('কুয়াশা / রোদ নেই')).toBeInTheDocument();
    expect(screen.getByText('প্রতিদিন সকালে জমি দেখুন।')).toBeInTheDocument();
    expect(screen.getByText('আমার ফলাফল')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /করেছি চিহ্ন দিন/ }));
    expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ id: 'blight-potato' }));
    fireEvent.click(screen.getByRole('button', { name: /কেন\?/ }));
    expect(screen.getByText(/রোদ নেই/, { selector: 'p' })).toBeInTheDocument();
  });

  it('sends crops and water source to the API', async () => {
    render(
      <TodayScreen lang="en" field={field} waterSource="rainfed" fieldCrops={[{ cropId: 'wheat', sownOn: '2026-11-20' }]}
        outcomes={[]} planChoice={null} onToggleOutcome={() => {}} onOpenCheck={() => {}} onGoToFarm={() => {}} onGoToPlan={() => {}} />,
    );
    await screen.findAllByTestId('advisory-card');
    const call = (global.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    const body = JSON.parse((call[1] as RequestInit).body as string);
    expect(body.crops).toEqual([{ cropId: 'wheat', sownOn: '2026-11-20' }]);
    expect(body.field.waterSource).toBe('rainfed');
  });

  it('shows a retry when the server is unreachable', async () => {
    global.fetch = vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    render(
      <TodayScreen lang="en" field={field} waterSource="deep-tube" fieldCrops={[]}
        outcomes={[]} planChoice={null} onToggleOutcome={() => {}} onOpenCheck={() => {}} onGoToFarm={() => {}} onGoToPlan={() => {}} />,
    );
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/cannot reach the server/i));
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('PlanScreen', () => {
  const original = global.fetch;
  beforeEach(() => { global.fetch = mockFetch({ '/api/season-plan': PLAN }) as unknown as typeof fetch; });
  afterEach(() => { global.fetch = original; });

  it('shows three options, the baseline, and lets the farmer choose one', async () => {
    const onChoose = vi.fn();
    render(<PlanScreen lang="en" field={field} waterSource="deep-tube" goal="water" onGoalChange={() => {}} chosenPlanId={null} onChoosePlan={onChoose} />);
    expect(await screen.findAllByTestId('plan-option')).toHaveLength(3);
    expect(screen.getByTestId('plan-baseline')).toBeInTheDocument();
    expect(screen.getByText('Best fit')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Choose this plan/ })[0]);
    expect(onChoose).toHaveBeenCalledWith('a', expect.objectContaining({ irrigationMm: 34, vsBaselinePct: -95 }));
  });

  it('changes goal through the radio group', async () => {
    const onGoal = vi.fn();
    render(<PlanScreen lang="bn" field={field} waterSource="rainfed" goal="water" onGoalChange={onGoal} chosenPlanId={null} onChoosePlan={() => {}} />);
    await screen.findAllByTestId('plan-option');
    fireEvent.click(screen.getByRole('radio', { name: /ঝুঁকি কম/ }));
    expect(onGoal).toHaveBeenCalledWith('risk');
    expect(screen.getByRole('radio', { name: 'শুধু বৃষ্টি' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('FarmScreen', () => {
  const original = global.fetch;
  beforeEach(() => { global.fetch = vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch; });
  afterEach(() => { global.fetch = original; });

  it('sets water source and adds a crop even when the crop list API is offline', () => {
    const onWater = vi.fn();
    const onCrops = vi.fn();
    render(
      <FarmScreen lang="en" fields={SAMPLE_FIELDS} field={field} onSelectField={() => {}} waterSource="deep-tube"
        onWaterSourceChange={onWater} fieldCrops={[]} onFieldCropsChange={onCrops} onOpenExpertField={() => {}} onDone={() => {}} />,
    );
    fireEvent.click(screen.getByRole('radio', { name: /Rain only/ }));
    expect(onWater).toHaveBeenCalledWith('rainfed');
    fireEvent.change(screen.getByLabelText('Crop'), { target: { value: 'chickpea' } });
    fireEvent.change(screen.getByLabelText('Sowing / planting date'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));
    expect(onCrops).toHaveBeenCalledWith([{ cropId: 'chickpea', sownOn: '2026-12-01' }]);
  });
});
