import React, { useEffect, useState } from 'react';
import type { Lang, Localized, SampleField } from '../types';
import type { Goal, Irrigation, PlanOption, PlannedCrop, SeasonPlanResult, WaterSource } from '../api/types';
import { api, ApiError } from '../api/client';
import { Pill, tr } from './ui';
import { CitationList } from './AdvisorScreen';
import { daysBetween, monthLabel, num, shortDate } from '../lib/farm';
import type { PlanChoice } from './TodayScreen';

interface PlanScreenProps {
  lang: Lang;
  field: SampleField;
  waterSource: WaterSource | undefined;
  goal: Goal;
  onGoalChange: (g: Goal) => void;
  chosenPlanId: string | null;
  onChoosePlan: (id: string, choice: PlanChoice) => void;
}

const GOALS: { id: Goal; icon: string; label: Localized; sub: Localized }[] = [
  { id: 'water', icon: 'water_drop', label: { en: 'Save water', bn: 'পানি বাঁচানো' }, sub: { en: 'Less pumping', bn: 'কম সেচ' } },
  { id: 'soil', icon: 'grass', label: { en: 'Healthier soil', bn: 'মাটি ভালো রাখা' }, sub: { en: 'Pulses, less fallow', bn: 'ডাল, কম পতিত' } },
  { id: 'risk', icon: 'shield', label: { en: 'Lower climate risk', bn: 'ঝুঁকি কম' }, sub: { en: 'Right timing', bn: 'সঠিক সময়' } },
  { id: 'more-crops', icon: 'agriculture', label: { en: 'More crops', bn: 'বেশি ফসল' }, sub: { en: '3 crops a year', bn: 'বছরে ৩ ফসল' } },
];

const IRRIGATIONS: { id: Irrigation; label: Localized }[] = [
  { id: 'rainfed', label: { en: 'Rain only', bn: 'শুধু বৃষ্টি' } },
  { id: 'limited', label: { en: 'Limited irrigation', bn: 'সীমিত সেচ' } },
  { id: 'full', label: { en: 'Full irrigation', bn: 'পূর্ণ সেচ' } },
];

function irrigationFor(ws: WaterSource | undefined): Irrigation {
  if (ws === 'rainfed') return 'rainfed';
  if (ws === 'deep-tube' || ws === 'shallow-tube') return 'full';
  return 'limited';
}

const CROP_COLOR: Record<string, string> = {
  'aman-brri71': '#4c9a2a',
  'aman-swarna': '#7a8f3a',
  boro: '#2f6fb3',
  wheat: '#d4a017',
  maize: '#e8b400',
  lentil: '#b5651d',
  chickpea: '#c08040',
  mustard: '#f2c200',
  potato: '#8d6e63',
  tomato: '#d84315',
  mungbean: '#2e7d32',
};

function Timeline({ crops, yearStart, lang }: { crops: PlannedCrop[]; yearStart: string; lang: Lang }) {
  const startMonth = new Date(`${yearStart}T00:00:00Z`).getUTCMonth();
  return (
    <div aria-hidden className="mt-3">
      <div className="relative h-8 overflow-hidden rounded-lg bg-[#eef4fa]">
        {crops.map((c) => {
          const a = Math.max(0, daysBetween(yearStart, c.sowOn));
          const b = Math.min(365, daysBetween(yearStart, c.harvestOn));
          if (b <= a) return null;
          return (
            <div
              key={c.cropId}
              className="absolute inset-y-0 flex items-center justify-center overflow-hidden text-[10px] font-bold text-white"
              style={{ left: `${(a / 365) * 100}%`, width: `${((b - a) / 365) * 100}%`, background: CROP_COLOR[c.cropId] ?? '#006a69' }}
            >
              <span className="truncate px-1">{tr(lang, c.name).replace(/ \(.+\)$/, '')}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-1 grid grid-cols-12 text-center text-[9px] text-[#73777e]">
        {Array.from({ length: 12 }, (_, i) => <span key={i}>{monthLabel(startMonth + i, lang)}</span>)}
      </div>
    </div>
  );
}

function ScoreBars({ o, lang }: { o: PlanOption; lang: Lang }) {
  const rows: { key: keyof PlanOption['scores']; label: Localized }[] = [
    { key: 'water', label: { en: 'Water', bn: 'পানি' } },
    { key: 'soil', label: { en: 'Soil', bn: 'মাটি' } },
    { key: 'risk', label: { en: 'Climate risk (higher = safer)', bn: 'জলবায়ু ঝুঁকি (বেশি = নিরাপদ)' } },
    { key: 'intensity', label: { en: 'Crops per year', bn: 'বছরে ফসল' } },
  ];
  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.key} className="text-xs">
          <div className="flex justify-between text-[#43474d]"><span>{tr(lang, r.label)}</span><span className="font-bold">{num(o.scores[r.key], lang)}</span></div>
          <div className="mt-0.5 h-1.5 rounded-full bg-[#eaf5ff]"><div className="h-1.5 rounded-full bg-[#006a69]" style={{ width: `${o.scores[r.key]}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

function PlanCard({
  o,
  rank,
  lang,
  yearStart,
  baseline,
  chosen,
  onChoose,
}: {
  o: PlanOption;
  rank: number | null;
  lang: Lang;
  yearStart: string;
  baseline?: boolean;
  chosen?: boolean;
  onChoose?: () => void;
}) {
  const bn = lang === 'bn';
  const [open, setOpen] = useState(false);
  const pct = o.metrics.irrigationVsBaselinePct;
  return (
    <article
      className={`rounded-2xl border-2 p-4 ${baseline ? 'border-dashed border-[#c3c7cd] bg-[#fafbfc]' : rank === 1 ? 'border-[#006a69] bg-white' : 'border-[#d8ebfa] bg-white'}`}
      data-testid={baseline ? 'plan-baseline' : 'plan-option'}
    >
      <div className="flex flex-wrap items-center gap-2">
        {baseline ? (
          <Pill tone="neutral">{bn ? 'এখনকার চক্র' : 'Current'}</Pill>
        ) : (
          <Pill tone={rank === 1 ? 'teal' : 'mint'}>{rank === 1 ? (bn ? 'সেরা মিল' : 'Best fit') : bn ? `বিকল্প ${num(rank ?? 0, lang)}` : `Option ${rank}`}</Pill>
        )}
        {!baseline && <span className="text-xs font-bold text-[#43474d]">{bn ? 'স্কোর' : 'Score'} {num(o.scores.total, lang)}/{num(100, lang)}</span>}
        {chosen && <Pill tone="teal">✓ {bn ? 'বেছে নেওয়া' : 'Chosen'}</Pill>}
      </div>
      <h3 className="mt-2 text-lg font-bold leading-snug text-[#00172d]">{tr(lang, o.label)}</h3>

      <Timeline crops={o.crops} yearStart={yearStart} lang={lang} />

      <ul className="mt-3 space-y-1.5">
        {o.crops.map((c) => (
          <li key={c.cropId} className="flex flex-wrap items-center gap-x-2 text-sm">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CROP_COLOR[c.cropId] ?? '#006a69' }} aria-hidden />
            <span className="font-bold text-[#00172d]">{tr(lang, c.name)}</span>
            <span className="text-xs text-[#43474d]">{tr(lang, c.variety)}</span>
            <span className="ml-auto text-xs text-[#43474d]">
              {shortDate(c.sowOn, lang)} → {shortDate(c.harvestOn, lang)}
            </span>
            {c.late && <Pill tone="amber">{bn ? 'দেরি' : 'late'}</Pill>}
          </li>
        ))}
      </ul>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl bg-[#f6faff] p-2.5">
          <p className="text-[11px] text-[#43474d]">{bn ? 'বছরে সেচ' : 'Irrigation / year'}</p>
          <p className="text-base font-extrabold text-[#00172d]">{num(o.metrics.irrigationMm, lang)} {bn ? 'মিমি' : 'mm'}</p>
          {!baseline && (
            <p className={`text-[11px] font-bold ${pct < 0 ? 'text-emerald-700' : 'text-red-700'}`}>
              {pct < 0 ? '↓' : '↑'} {num(Math.abs(pct), lang)}% {bn ? 'বনাম এখন' : 'vs now'}
            </p>
          )}
        </div>
        <div className="rounded-xl bg-[#f6faff] p-2.5">
          <p className="text-[11px] text-[#43474d]">{bn ? 'ডাল ফসল' : 'Pulse crops'}</p>
          <p className="text-base font-extrabold text-[#00172d]">{num(o.metrics.legumes, lang)}</p>
        </div>
        <div className="rounded-xl bg-[#f6faff] p-2.5">
          <p className="text-[11px] text-[#43474d]">{bn ? 'বছরে ফসল' : 'Crops / year'}</p>
          <p className="text-base font-extrabold text-[#00172d]">{num(o.metrics.cropsPerYear, lang)}</p>
        </div>
        <div className="rounded-xl bg-[#f6faff] p-2.5">
          <p className="text-[11px] text-[#43474d]">{bn ? 'জমি খালি' : 'Field bare'}</p>
          <p className="text-base font-extrabold text-[#00172d]">{num(o.metrics.fallowDays, lang)} {bn ? 'দিন' : 'days'}</p>
        </div>
      </div>

      {o.badges.length > 0 && !baseline && (
        <div className="mt-3 flex flex-wrap gap-1.5">{o.badges.map((b, i) => <Pill key={i} tone="mint">{tr(lang, b)}</Pill>)}</div>
      )}

      {o.flags.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {o.flags.map((f) => (
            <li key={f.id} className={`flex gap-2 rounded-xl p-2.5 text-sm ${f.kind === 'risk' ? 'bg-red-50 text-red-900' : f.kind === 'water' ? 'bg-amber-50 text-amber-900' : 'bg-[#eaf5ff] text-[#00172d]'}`}>
              <span className="material-symbols-outlined text-[18px]" aria-hidden>{f.kind === 'risk' ? 'warning' : f.kind === 'water' ? 'water_drop' : 'lightbulb'}</span>
              <span>{tr(lang, f.text)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {onChoose && (
          <button
            type="button"
            onClick={onChoose}
            disabled={chosen}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#006a69] px-4 text-sm font-bold text-white disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden>check</span>
            {chosen ? (bn ? 'এই পরিকল্পনা বেছে নেওয়া হয়েছে' : 'Plan chosen') : (bn ? 'এই পরিকল্পনা বেছে নিন' : 'Choose this plan')}
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-sm font-bold text-[#006a69] hover:bg-[#eaf5ff]"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden>{open ? 'expand_less' : 'expand_more'}</span>
          {bn ? 'কেন? স্কোর ও উৎস' : 'Why? Scores & sources'}
        </button>
      </div>
      {open && (
        <div className="mt-3 grid gap-4 rounded-xl bg-[#f6faff] p-3 md:grid-cols-[1fr_2fr]">
          <ScoreBars o={o} lang={lang} />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#006a69]">{bn ? 'উৎস' : 'Sources'}</p>
            <CitationList citations={[...new Map([...o.flags.flatMap((f) => f.evidence), ...o.evidence].map((c) => [c.id, c])).values()].slice(0, 6)} lang={lang} />
          </div>
        </div>
      )}
    </article>
  );
}

export const PlanScreen: React.FC<PlanScreenProps> = ({ lang, field, waterSource, goal, onGoalChange, chosenPlanId, onChoosePlan }) => {
  const bn = lang === 'bn';
  const [irrigation, setIrrigation] = useState<Irrigation>(irrigationFor(waterSource));
  const [data, setData] = useState<SeasonPlanResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setIrrigation(irrigationFor(waterSource)), [waterSource]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .seasonPlan({ lat: field.lat, lng: field.lng, waterSource, groundwaterTrendMPerYear: field.groundwaterTrendMPerYear }, goal, irrigation)
      .then((r) => { if (!cancelled) setData(r); })
      .catch((e) => {
        if (!cancelled) setError(e instanceof ApiError && e.status === 0
          ? (bn ? 'সার্ভারে পৌঁছানো যাচ্ছে না।' : 'Cannot reach the server.')
          : (bn ? 'পরিকল্পনা আনা যায়নি।' : 'Could not load the plan.'));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [field.lat, field.lng, field.groundwaterTrendMPerYear, waterSource, goal, irrigation, bn]);

  const yearStart = data?.cropYear.start ?? '';
  const yearLabel = data
    ? `${monthLabel(new Date(`${data.cropYear.start}T00:00:00Z`).getUTCMonth(), lang)} ${num(data.cropYear.start.slice(0, 4), lang)} – ${monthLabel(new Date(`${data.cropYear.end}T00:00:00Z`).getUTCMonth(), lang)} ${num(data.cropYear.end.slice(0, 4), lang)}`
    : '';

  return (
    <div className="space-y-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#006a69]">{bn ? 'মৌসুম পরিকল্পনা' : 'Season plan'}</p>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight text-[#00172d]">
          {bn ? 'আগামী বছরে কোন ফসল, কোন সময়ে?' : 'Which crops next year, and when?'}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-[#43474d]">
          {bn
            ? 'SoilSync সব সম্ভাব্য ফসল চক্র বপনের সময়, জীবনকাল ও পানির হিসাব দিয়ে যাচাই করে আপনার লক্ষ্যের জন্য সেরা ৩টি দেখায়।'
            : 'SoilSync checks every crop sequence against sowing windows, durations and water needs, and shows the best three for your goal.'}
          {yearLabel && <span className="font-bold"> ({yearLabel})</span>}
        </p>
      </section>

      <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4">
        <h2 className="text-base font-bold text-[#00172d]">{bn ? '১. আপনার কাছে কোনটা বেশি জরুরি?' : '1. What matters most to you?'}</h2>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={bn ? 'লক্ষ্য' : 'Goal'}>
          {GOALS.map((g) => {
            const active = g.id === goal;
            return (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onGoalChange(g.id)}
                className={`flex min-h-[72px] flex-col items-start gap-0.5 rounded-xl border p-3 text-left ${active ? 'border-[#006a69] bg-[#eaf5ff] ring-2 ring-[#006a69]/25' : 'border-[#d8ebfa]'}`}
              >
                <span className="material-symbols-outlined text-[22px] text-[#006a69]" aria-hidden>{g.icon}</span>
                <span className="text-sm font-bold text-[#00172d]">{tr(lang, g.label)}</span>
                <span className="text-[11px] text-[#73777e]">{tr(lang, g.sub)}</span>
              </button>
            );
          })}
        </div>
        <h2 className="mt-4 text-base font-bold text-[#00172d]">{bn ? '২. সেচের সুযোগ' : '2. Irrigation you have'}</h2>
        <div className="mt-2 inline-flex flex-wrap rounded-full border border-[#d8ebfa] bg-white p-1" role="radiogroup" aria-label={bn ? 'সেচ' : 'Irrigation'}>
          {IRRIGATIONS.map((i) => (
            <button
              key={i.id}
              type="button"
              role="radio"
              aria-checked={irrigation === i.id}
              onClick={() => setIrrigation(i.id)}
              className={`min-h-[40px] rounded-full px-4 text-sm font-bold ${irrigation === i.id ? 'bg-[#006a69] text-white' : 'text-[#43474d]'}`}
            >
              {tr(lang, i.label)}
            </button>
          ))}
        </div>
      </section>

      {loading && <div className="h-64 animate-pulse rounded-2xl bg-[#eaf5ff]" aria-label={bn ? 'লোড হচ্ছে' : 'Loading'} />}
      {error && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p>}

      {data && !loading && (
        <>
          <p className="text-sm text-[#43474d]">
            {bn
              ? `${num(data.evaluated, lang)}টি সমন্বয় যাচাই করা হয়েছে, ${num(data.feasible, lang)}টি ক্যালেন্ডারে মেলে। সেরা ৩টি:`
              : `${data.evaluated} combinations checked, ${data.feasible} fit the calendar. The best three:`}
          </p>
          <div className="space-y-3">
            {data.options.map((o, i) => (
              <PlanCard
                key={o.id}
                o={o}
                rank={i + 1}
                lang={lang}
                yearStart={yearStart}
                chosen={chosenPlanId === o.id}
                onChoose={() =>
                  onChoosePlan(o.id, {
                    label: o.label,
                    irrigationMm: o.metrics.irrigationMm,
                    vsBaselinePct: o.metrics.irrigationVsBaselinePct,
                    legumes: o.metrics.legumes,
                  })
                }
              />
            ))}
          </div>
          <h2 className="pt-2 text-sm font-bold uppercase tracking-wider text-[#73777e]">{bn ? 'তুলনার জন্য: এখনকার প্রচলিত চক্র' : 'For comparison: the usual rotation today'}</h2>
          <PlanCard o={data.baseline} rank={null} lang={lang} yearStart={yearStart} baseline />

          <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4 text-xs leading-relaxed text-[#43474d]">
            <p className="font-bold text-[#00172d]">{bn ? 'কীভাবে হিসাব হয়' : 'How this is worked out'}</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {data.method.map((m, i) => <li key={i}>{tr(lang, m)}</li>)}
              {data.caveats.map((c, i) => <li key={`c${i}`}>{tr(lang, c)}</li>)}
            </ul>
          </section>
        </>
      )}
    </div>
  );
};
