import React, { useCallback, useEffect, useState } from 'react';
import type { Lang, Localized, SampleField } from '../types';
import type { Advisory, AdvisoryResult, ClimateSignal, FieldCrop, WaterSource } from '../api/types';
import { api, ApiError } from '../api/client';
import { Pill, tr } from './ui';
import { SourceStatus } from './SourceStatus';
import { CitationList } from './AdvisorScreen';
import {
  dateRange,
  forDateOf,
  localToday,
  num,
  outcomeKey,
  shortDate,
  summariseOutcomes,
  type OutcomeEntry,
} from '../lib/farm';

export interface PlanChoice {
  label: Localized;
  irrigationMm: number;
  vsBaselinePct: number;
  legumes: number;
}

interface TodayScreenProps {
  lang: Lang;
  field: SampleField;
  waterSource: WaterSource | undefined;
  fieldCrops: FieldCrop[];
  outcomes: OutcomeEntry[];
  planChoice: PlanChoice | null;
  onToggleOutcome: (a: Advisory) => void;
  onOpenCheck: (actionId: string) => void;
  onGoToFarm: () => void;
  onGoToPlan: () => void;
}

const SIGNAL_ICON: Record<ClimateSignal['id'], string> = {
  rain: 'rainy',
  heat: 'device_thermostat',
  cold: 'ac_unit',
  dry: 'wb_sunny',
  sun: 'foggy',
  wind: 'air',
};

const LEVEL_STYLE: Record<ClimateSignal['level'], { box: string; dot: string; text: Localized }> = {
  normal: { box: 'border-emerald-200 bg-emerald-50', dot: 'bg-emerald-500', text: { en: 'Normal', bn: 'স্বাভাবিক' } },
  watch: { box: 'border-amber-200 bg-amber-50', dot: 'bg-amber-500', text: { en: 'Watch', bn: 'নজর রাখুন' } },
  alert: { box: 'border-red-200 bg-red-50', dot: 'bg-red-500', text: { en: 'Alert', bn: 'সতর্কতা' } },
};

const SEVERITY_STYLE: Record<Advisory['severity'], { bar: string; label: Localized; tone: 'red' | 'amber' | 'neutral' }> = {
  high: { bar: 'bg-red-500', label: { en: 'Urgent', bn: 'জরুরি' }, tone: 'red' },
  medium: { bar: 'bg-amber-500', label: { en: 'Important', bn: 'গুরুত্বপূর্ণ' }, tone: 'amber' },
  low: { bar: 'bg-[#006a69]', label: { en: 'Plan ahead', bn: 'আগাম পরিকল্পনা' }, tone: 'neutral' },
};

const KIND_ICON: Record<Advisory['kind'], string> = {
  protect: 'shield',
  save: 'savings',
  timing: 'schedule',
  plan: 'event_note',
};

function errorText(e: unknown, lang: Lang): string {
  if (e instanceof ApiError && e.status === 0) {
    return lang === 'bn' ? 'সার্ভারে পৌঁছানো যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।' : 'Cannot reach the server. Check the connection and try again.';
  }
  return lang === 'bn' ? 'পরামর্শ আনা যায়নি। আবার চেষ্টা করুন।' : 'Could not load advice. Please try again.';
}

// ── Pieces ───────────────────────────────────────────────────────────────────

function SignalTile({ s, lang }: { s: ClimateSignal; lang: Lang }) {
  const style = LEVEL_STYLE[s.level];
  return (
    <div className={`rounded-2xl border p-3 ${style.box}`}>
      <div className="flex items-center gap-1.5">
        <span className="material-symbols-outlined text-[20px] text-[#00172d]" aria-hidden>{SIGNAL_ICON[s.id]}</span>
        <span className="text-sm font-bold text-[#00172d]">{tr(lang, s.label)}</span>
        <span className={`ml-auto h-2.5 w-2.5 rounded-full ${style.dot}`} aria-hidden />
      </div>
      <p className="mt-1 text-xs leading-snug text-[#43474d]">{tr(lang, s.value)}</p>
      <p className="sr-only">{tr(lang, style.text)}</p>
    </div>
  );
}

export function AdvisoryCard({
  a,
  lang,
  done,
  onToggleDone,
  onOpenCheck,
}: {
  a: Advisory;
  lang: Lang;
  done: boolean;
  onToggleDone: () => void;
  onOpenCheck?: (actionId: string) => void;
}) {
  const bn = lang === 'bn';
  const [open, setOpen] = useState(false);
  const sev = SEVERITY_STYLE[a.severity];
  const when = dateRange(a.when, lang);
  return (
    <article className={`relative overflow-hidden rounded-2xl border border-[#d8ebfa] bg-white ${done ? 'opacity-70' : ''}`} data-testid="advisory-card">
      <span className={`absolute inset-y-0 left-0 w-1.5 ${sev.bar}`} aria-hidden />
      <div className="p-4 pl-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill tone={sev.tone}>{tr(lang, sev.label)}</Pill>
          {a.crop && <Pill tone="mint">{tr(lang, a.crop)}</Pill>}
          {when && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#43474d]">
              <span className="material-symbols-outlined text-[14px]" aria-hidden>calendar_today</span>
              {when}
            </span>
          )}
        </div>
        <h3 className="mt-2 flex items-start gap-2 text-base font-bold leading-snug text-[#00172d]">
          <span className="material-symbols-outlined mt-0.5 text-[20px] text-[#006a69]" aria-hidden>{KIND_ICON[a.kind]}</span>
          <span>{tr(lang, a.title)}</span>
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#00172d]">
          <span className="font-bold text-[#006a69]">{bn ? 'কী করবেন: ' : 'What to do: '}</span>
          {tr(lang, a.action)}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onToggleDone}
            aria-pressed={done}
            className={`inline-flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-sm font-bold ${
              done ? 'bg-emerald-600 text-white' : 'border border-[#006a69] text-[#006a69]'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden>{done ? 'check_circle' : 'radio_button_unchecked'}</span>
            {done ? (bn ? 'করেছি' : 'Done') : (bn ? 'করেছি চিহ্ন দিন' : 'Mark as done')}
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 text-sm font-bold text-[#43474d] hover:bg-[#eaf5ff]"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden>{open ? 'expand_less' : 'help'}</span>
            {bn ? 'কেন?' : 'Why?'}
          </button>
          {a.firewallActionId && onOpenCheck && (
            <button
              type="button"
              onClick={() => onOpenCheck(a.firewallActionId!)}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 text-sm font-bold text-[#43474d] hover:bg-[#eaf5ff]"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden>shield</span>
              {bn ? 'বিস্তারিত যাচাই' : 'Full check'}
            </button>
          )}
        </div>

        {open && (
          <div className="mt-3 space-y-2 rounded-xl bg-[#f6faff] p-3">
            <ul className="space-y-1 text-sm text-[#00172d]">
              {a.why.map((w, i) => (
                <li key={i} className="flex gap-2"><span aria-hidden>•</span><span>{tr(lang, w)}</span></li>
              ))}
            </ul>
            {(a.outcome.resilience || a.outcome.sustainability) && (
              <div className="grid gap-2 sm:grid-cols-2">
                {a.outcome.resilience && (
                  <p className="rounded-lg bg-white p-2 text-xs text-[#00172d]">
                    <span className="block font-bold text-[#006a69]">{bn ? 'সহনশীলতা' : 'Resilience'}</span>
                    {tr(lang, a.outcome.resilience)}
                  </p>
                )}
                {a.outcome.sustainability && (
                  <p className="rounded-lg bg-white p-2 text-xs text-[#00172d]">
                    <span className="block font-bold text-[#006a69]">{bn ? 'টেকসই' : 'Sustainability'}</span>
                    {tr(lang, a.outcome.sustainability)}
                  </p>
                )}
              </div>
            )}
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#006a69]">{bn ? 'উৎস' : 'Sources'}</p>
            <CitationList citations={a.evidence} lang={lang} />
          </div>
        )}
      </div>
    </article>
  );
}

function OutcomesCard({ lang, outcomes, planChoice, onGoToPlan }: { lang: Lang; outcomes: OutcomeEntry[]; planChoice: PlanChoice | null; onGoToPlan: () => void }) {
  const bn = lang === 'bn';
  const s = summariseOutcomes(outcomes);
  const tiles = [
    { icon: 'shield', value: s.protected, label: { en: 'Crop protected from a climate risk', bn: 'জলবায়ু ঝুঁকি থেকে ফসল রক্ষা' } },
    { icon: 'savings', value: s.saved, label: { en: 'Water, fertiliser or spray saved', bn: 'পানি, সার বা স্প্রে সাশ্রয়' } },
    { icon: 'event_available', value: s.planned, label: { en: 'Timing & plan decisions', bn: 'সময় ও পরিকল্পনার সিদ্ধান্ত' } },
  ];
  return (
    <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4" aria-labelledby="outcomes-title">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[22px] text-[#006a69]" aria-hidden>insights</span>
        <h2 id="outcomes-title" className="text-lg font-bold text-[#00172d]">{bn ? 'আমার ফলাফল' : 'My outcomes'}</h2>
      </div>
      <p className="mt-1 text-xs text-[#43474d]">
        {bn ? 'যে পরামর্শ মেনেছেন তার হিসাব — সহনশীলতা ও টেকসই ফলাফল।' : 'What you acted on — your resilience and sustainability outcomes.'}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.icon} className="rounded-xl bg-[#f6faff] p-3 text-center">
            <span className="material-symbols-outlined text-[20px] text-[#006a69]" aria-hidden>{t.icon}</span>
            <p className="text-2xl font-extrabold text-[#00172d]">{num(t.value, lang)}</p>
            <p className="text-[11px] leading-tight text-[#43474d]">{tr(lang, t.label)}</p>
          </div>
        ))}
      </div>
      {s.awd && (
        <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          {bn ? 'AWD করছেন: গবেষণা অনুযায়ী বোরোতে ২৫–৩০% সেচের পানি বাঁচে।' : 'Using AWD: research shows 25–30% less irrigation water for Boro.'}
        </p>
      )}
      {planChoice ? (
        <p className="mt-3 rounded-xl bg-[#eaf5ff] p-3 text-sm text-[#00172d]">
          <span className="font-bold">{bn ? 'আগামী বছরের পরিকল্পনা: ' : 'Next year’s plan: '}</span>
          {tr(lang, planChoice.label)} ·{' '}
          {bn
            ? `${num(planChoice.irrigationMm, lang)} মিমি সেচ (${num(planChoice.vsBaselinePct, lang)}% বনাম আমন–পতিত–বোরো)`
            : `${planChoice.irrigationMm} mm irrigation (${planChoice.vsBaselinePct}% vs Aman–fallow–Boro)`}
          {planChoice.legumes > 0 && (bn ? ` · ${num(planChoice.legumes, lang)}টি ডাল ফসল` : ` · ${planChoice.legumes} pulse crop(s)`)}
        </p>
      ) : (
        <button type="button" onClick={onGoToPlan} className="mt-3 text-sm font-bold text-[#006a69] underline">
          {bn ? 'আগামী বছরের ফসল পরিকল্পনা করুন →' : 'Plan next year’s crops →'}
        </button>
      )}
    </section>
  );
}

// ── Screen ───────────────────────────────────────────────────────────────────

export const TodayScreen: React.FC<TodayScreenProps> = ({
  lang,
  field,
  waterSource,
  fieldCrops,
  outcomes,
  planChoice,
  onToggleOutcome,
  onOpenCheck,
  onGoToFarm,
  onGoToPlan,
}) => {
  const bn = lang === 'bn';
  const today = localToday();
  const [data, setData] = useState<AdvisoryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cropsKey = JSON.stringify(fieldCrops);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await api.advisories(
          { lat: field.lat, lng: field.lng, waterSource, groundwaterTrendMPerYear: field.groundwaterTrendMPerYear },
          fieldCrops,
          today,
        ),
      );
    } catch (e) {
      setError(errorText(e, lang));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field.lat, field.lng, field.groundwaterTrendMPerYear, waterSource, cropsKey, today]);

  useEffect(() => {
    void load();
  }, [load]);

  const doneKeys = new Set(outcomes.map((o) => outcomeKey(o.advisoryId, o.forDate)));

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-[#00172d] p-5 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#98f2f0]">
          {shortDate(today, lang)} · {tr(lang, field.name)}, {tr(lang, field.district)}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">
          {bn ? 'আজকের পরামর্শ' : "Today's advice"}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-[#cfe6ff]">
          {bn
            ? 'আপনার জমির ফসল, সামনের ১৪ দিনের আবহাওয়া ও NASA-র ২০ বছরের গড় মিলিয়ে — প্রতিটি পরামর্শের সাথে উৎস।'
            : 'Built from your crops, the next 14 days of weather and the 20-year NASA normal — every tip with its source.'}
        </p>
        {data && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <SourceStatus status={data.window.dataStatus} lang={lang} />
            {data.counts.high > 0 && <Pill tone="red">{bn ? `${num(data.counts.high, lang)}টি জরুরি` : `${data.counts.high} urgent`}</Pill>}
          </div>
        )}
      </section>

      {/* Crops on the field */}
      <section className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#d8ebfa] bg-white p-3">
        <span className="text-sm font-bold text-[#00172d]">{bn ? 'জমিতে এখন:' : 'On the field:'}</span>
        {data?.crops.length
          ? data.crops.map((c) => (
              <span key={c.cropId} className="inline-flex items-center gap-1 rounded-full bg-[#eaf5ff] px-3 py-1 text-xs font-semibold text-[#00172d]">
                {tr(lang, c.name)}
                <span className="text-[#43474d]">
                  {c.planned
                    ? (bn ? `· ${num(-c.daysAfterSowing, lang)} দিন পরে রোপণ` : `· planted in ${-c.daysAfterSowing} d`)
                    : (bn ? `· ${num(c.daysAfterSowing, lang)} দিন` : `· day ${c.daysAfterSowing}`)}
                  {c.stage ? ` · ${tr(lang, c.stage)}` : ''}
                </span>
              </span>
            ))
          : !loading && <span className="text-sm text-[#43474d]">{bn ? 'কোনো ফসল যোগ করা হয়নি' : 'No crops added yet'}</span>}
        <button type="button" onClick={onGoToFarm} className="ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#d8ebfa] px-3 text-xs font-bold text-[#006a69]">
          <span className="material-symbols-outlined text-[16px]" aria-hidden>edit</span>
          {bn ? 'বদলান' : 'Edit'}
        </button>
      </section>

      {loading && (
        <div className="space-y-3" aria-live="polite">
          <p className="text-sm text-[#43474d]">{bn ? 'আবহাওয়া ও উৎস মিলিয়ে পরামর্শ তৈরি হচ্ছে…' : 'Matching weather and sources…'}</p>
          {[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#eaf5ff]" />)}
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-800" role="alert">
          {error}
          <button type="button" onClick={() => void load()} className="ml-2 font-bold underline">{bn ? 'আবার চেষ্টা' : 'Retry'}</button>
        </div>
      )}

      {data && !loading && (
        <>
          <section aria-labelledby="signals-title">
            <h2 id="signals-title" className="mb-2 text-sm font-bold uppercase tracking-wider text-[#006a69]">
              {bn ? 'সামনের ১৪ দিন' : 'Next 14 days'}
            </h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {data.signals.map((s) => <SignalTile key={s.id} s={s} lang={lang} />)}
            </div>
          </section>

          <section aria-labelledby="advice-title" className="space-y-3">
            <h2 id="advice-title" className="text-sm font-bold uppercase tracking-wider text-[#006a69]">
              {bn ? 'কী করবেন' : 'What to do'}
            </h2>
            {data.advisories.length === 0 ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <span className="material-symbols-outlined mr-1 align-middle text-[20px]" aria-hidden>check_circle</span>
                {bn ? 'সামনের ১৪ দিনে আপনার ফসলের জন্য কোনো জরুরি জলবায়ু ঝুঁকি নেই।' : 'No urgent climate risk for your crops in the next 14 days.'}
              </div>
            ) : (
              data.advisories.map((a) => (
                <AdvisoryCard
                  key={a.id}
                  a={a}
                  lang={lang}
                  done={doneKeys.has(outcomeKey(a.id, forDateOf(a, today)))}
                  onToggleDone={() => onToggleOutcome(a)}
                  onOpenCheck={onOpenCheck}
                />
              ))
            )}
          </section>

          {data.sowingNow.length > 0 && (
            <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4" aria-labelledby="sow-title">
              <h2 id="sow-title" className="text-base font-bold text-[#00172d]">{bn ? 'এখন কী বোনা যায়' : 'What can be sown now'}</h2>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {data.sowingNow.map((o) => (
                  <li key={o.cropId} className="flex items-center gap-2 rounded-xl bg-[#f6faff] p-2.5 text-sm">
                    <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${o.status === 'optimal' ? 'bg-emerald-500' : o.status === 'late' ? 'bg-amber-500' : 'bg-[#acc9ee]'}`} aria-hidden />
                    <span className="font-bold text-[#00172d]">{tr(lang, o.name)}</span>
                    <span className="text-xs text-[#43474d]">{tr(lang, o.variety)}</span>
                    <span className="ml-auto text-right text-[11px] font-semibold text-[#43474d]">
                      {o.status === 'optimal'
                        ? (bn ? `সেরা সময়, ${shortDate(o.windowEnd, lang)} পর্যন্ত` : `best until ${shortDate(o.windowEnd, lang)}`)
                        : o.status === 'late'
                          ? (bn ? `দেরি, শেষ ${shortDate(o.lateLimit, lang)}` : `late, last ${shortDate(o.lateLimit, lang)}`)
                          : (bn ? 'শীঘ্রই' : 'coming up')}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <OutcomesCard lang={lang} outcomes={outcomes} planChoice={planChoice} onGoToPlan={onGoToPlan} />

          <ul className="space-y-0.5 text-[11px] leading-relaxed text-[#73777e]">
            {data.caveats.map((c, i) => <li key={i}>{tr(lang, c)}</li>)}
          </ul>
        </>
      )}
    </div>
  );
};
