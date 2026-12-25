import React, { useEffect, useRef, useState } from 'react';
import type { FieldRealityCheck, Lang, SampleField } from '../types';
import type { ActionDefinition, AskResult, FieldContextInput, FirewallResult, KnowledgeChunk, WaterSource } from '../api/types';
import { api, ApiError } from '../api/client';
import { Pill, SectionHeading, tr } from './ui';
import { SourceStatus } from './SourceStatus';

interface AdvisorScreenProps {
  lang: Lang;
  field: SampleField;
  realityChecks: FieldRealityCheck | null;
  waterSource?: WaterSource;
  initialActionId?: string | null;
  onGoToField: () => void;
  onGoToRotations: () => void;
}

/** Shown while /api/actions loads, and if it fails, so the screen never looks empty. */
const FALLBACK_ACTIONS: ActionDefinition[] = [
  { id: 'urea-topdress', icon: 'science', label: { en: 'Top-dress urea now', bn: 'এখন ইউরিয়া উপরি প্রয়োগ' }, short: { en: 'Urea', bn: 'ইউরিয়া' }, crop: { en: 'Rice / wheat / maize', bn: 'ধান / গম / ভুট্টা' } },
  { id: 'spray-pesticide', icon: 'sanitizer', label: { en: 'Spray pesticide now', bn: 'এখন কীটনাশক স্প্রে' }, short: { en: 'Spray', bn: 'স্প্রে' }, crop: { en: 'Any crop', bn: 'যেকোনো ফসল' } },
  { id: 'irrigate-rabi', icon: 'water_drop', label: { en: 'Irrigate my rabi crop now', bn: 'এখন রবি ফসলে সেচ' }, short: { en: 'Irrigate', bn: 'সেচ' }, crop: { en: 'Wheat / maize / vegetables', bn: 'গম / ভুট্টা / সবজি' } },
  { id: 'boro-continuous-flood', icon: 'waves', label: { en: 'Keep Boro field flooded all the time', bn: 'বোরো জমিতে সবসময় পানি ধরে রাখা' }, short: { en: 'Boro flooding', bn: 'বোরোতে পানি' }, crop: { en: 'Boro rice', bn: 'বোরো ধান' } },
  { id: 'plan-boro-season', icon: 'grass', label: { en: 'Grow Boro rice this dry season', bn: 'এই শুকনো মৌসুমে বোরো চাষ' }, short: { en: 'Plan Boro', bn: 'বোরো পরিকল্পনা' }, crop: { en: 'Boro rice', bn: 'বোরো ধান' } },
  { id: 'transplant-long-aman', icon: 'eco', label: { en: 'Transplant long-duration Aman (e.g. Swarna)', bn: 'দীর্ঘমেয়াদি আমন রোপণ (যেমন স্বর্ণা)' }, short: { en: 'Long Aman', bn: 'দীর্ঘ আমন' }, crop: { en: 'Aman rice', bn: 'আমন ধান' } },
  { id: 'sow-wheat', icon: 'agriculture', label: { en: 'Sow wheat now', bn: 'এখন গম বপন' }, short: { en: 'Sow wheat', bn: 'গম বপন' }, crop: { en: 'Wheat', bn: 'গম' } },
  { id: 'burn-residue', icon: 'local_fire_department', label: { en: 'Burn rice straw to clear the field', bn: 'জমি পরিষ্কারে খড় পোড়ানো' }, short: { en: 'Burn straw', bn: 'খড় পোড়ানো' }, crop: { en: 'After rice harvest', bn: 'ধান কাটার পর' } },
];

const SUGGESTIONS: Record<Lang, string[]> = {
  bn: ['কাল কি ইউরিয়া দেব?', 'বোরোতে সেচ কম লাগবে কিভাবে?', 'গম কবে বুনলে ভালো?', 'খড় পোড়ালে কী ক্ষতি?', 'খরায় কোন আমন জাত ভালো?'],
  en: ['Should I apply urea tomorrow?', 'How can Boro use less water?', 'When should I sow wheat?', 'What happens if I burn straw?', 'Which Aman variety handles drought?'],
};

/** Today's date on the farmer's own clock (not UTC). */
function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function bnDigits(s: string | number, lang: Lang): string {
  return lang === 'bn' ? String(s).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]) : String(s);
}

function errorText(e: unknown, lang: Lang): string {
  if (e instanceof ApiError && e.status === 0) {
    return lang === 'bn' ? 'সার্ভারে পৌঁছানো যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।' : 'Cannot reach the server. Check the connection and try again.';
  }
  if (e instanceof ApiError && e.status === 429) {
    return lang === 'bn' ? 'অনেক বেশি অনুরোধ। এক মিনিট পর আবার চেষ্টা করুন।' : 'Too many requests. Try again in a minute.';
  }
  return lang === 'bn' ? 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।' : 'Something went wrong. Please try again.';
}

// ── Shared pieces ────────────────────────────────────────────────────────────

const VERDICT_STYLE: Record<FirewallResult['verdict'], { box: string; icon: string; label: { en: string; bn: string } }> = {
  pass: { box: 'border-emerald-300 bg-emerald-50', icon: 'check_circle', label: { en: 'PASS', bn: 'ঠিক আছে' } },
  warning: { box: 'border-red-300 bg-red-50', icon: 'gpp_maybe', label: { en: 'MALADAPTATION WARNING', bn: 'ভুল-অভিযোজন সতর্কতা' } },
  insufficient_evidence: { box: 'border-amber-300 bg-amber-50', icon: 'help', label: { en: 'INSUFFICIENT EVIDENCE', bn: 'যথেষ্ট তথ্য নেই' } },
};

export function CitationList({ citations, lang }: { citations: KnowledgeChunk[]; lang: Lang }) {
  if (citations.length === 0) return null;
  return (
    <ol className="mt-2 space-y-1.5">
      {citations.map((c, i) => (
        <li key={c.id} className="rounded-xl border border-[#d8ebfa] bg-white p-2.5 text-xs leading-relaxed">
          <p className="font-bold text-[#00172d]">
            [{bnDigits(i + 1, lang)}] {tr(lang, c.title)}
          </p>
          <p className="mt-0.5 text-[#43474d]">{tr(lang, c.text)}</p>
          <a href={c.source.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-semibold text-[#006a69] underline">
            <span className="material-symbols-outlined text-[14px]">open_in_new</span>
            {c.source.org}
            {c.source.year ? ` · ${bnDigits(c.source.year, lang)}` : ''}
          </a>
        </li>
      ))}
    </ol>
  );
}

export function VerdictCard({ result, lang, onGoToRotations }: { result: FirewallResult; lang: Lang; onGoToRotations?: () => void }) {
  const bn = lang === 'bn';
  const [showWhy, setShowWhy] = useState(false);
  const style = VERDICT_STYLE[result.verdict];
  const w = result.window;
  return (
    <article className={`rounded-2xl border-2 p-4 ${style.box}`} aria-live="polite" data-testid="verdict-card">
      <div className="flex flex-wrap items-center gap-2">
        <span className="material-symbols-outlined text-[26px]" aria-hidden>{style.icon}</span>
        <Pill tone={result.verdict === 'pass' ? 'teal' : result.verdict === 'warning' ? 'red' : 'amber'}>{tr(lang, style.label)}</Pill>
        {result.severity !== 'none' && (
          <Pill tone="neutral">{bn ? (result.severity === 'high' ? 'ঝুঁকি: বেশি' : 'ঝুঁকি: মাঝারি') : `Risk: ${result.severity}`}</Pill>
        )}
        <SourceStatus status={w.dataStatus} lang={lang} />
      </div>
      <h3 className="mt-2 text-lg font-bold leading-snug text-[#00172d]">{tr(lang, result.headline)}</h3>
      <ul className="mt-2 space-y-1 text-sm leading-relaxed text-[#00172d]">
        {result.reasons.map((r, i) => (
          <li key={i} className="flex gap-2"><span aria-hidden>•</span><span>{tr(lang, r)}</span></li>
        ))}
      </ul>

      {result.pivot && (
        <div className="mt-3 rounded-xl border border-[#006a69]/30 bg-white p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#006a69]">{bn ? 'নিরাপদ বিকল্প' : 'Safer pivot'}</p>
          <p className="mt-1 text-sm font-semibold leading-relaxed text-[#00172d]">{tr(lang, result.pivot)}</p>
          {result.pivotSteps.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs leading-relaxed text-[#43474d]">
              {result.pivotSteps.map((s, i) => (
                <li key={i} className="flex gap-2"><span aria-hidden>✓</span><span>{tr(lang, s)}</span></li>
              ))}
            </ul>
          )}
          {result.actionId === 'plan-boro-season' && onGoToRotations && (
            <button type="button" onClick={onGoToRotations} className="mt-2 text-xs font-bold text-[#006a69] underline">
              {bn ? 'ফসল চক্রের বিকল্প দেখুন →' : 'Compare rotation options →'}
            </button>
          )}
        </div>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-white/70 p-2.5">
          <p className="text-[11px] font-bold text-[#006a69]">{bn ? 'সহনশীলতা (Resilience)' : 'Resilience outcome'}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#00172d]">{tr(lang, result.outcomes.resilience)}</p>
        </div>
        <div className="rounded-xl bg-white/70 p-2.5">
          <p className="text-[11px] font-bold text-[#006a69]">{bn ? 'টেকসই (Sustainability)' : 'Sustainability outcome'}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#00172d]">{tr(lang, result.outcomes.sustainability)}</p>
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-white/70 p-2.5 text-xs text-[#43474d]">
        <p className="font-bold text-[#00172d]">
          {bn ? '১৪ দিনের আবহাওয়া জানালা' : '14-day weather window'} · {bnDigits(w.start, lang)} → {bnDigits(w.end, lang)}
        </p>
        <p className="mt-1">
          {bn
            ? `৩ দিনে বৃষ্টি ${bnDigits(w.rain3dMm, lang)} মিমি · ১৪ দিনে ${bnDigits(w.totalRainMm, lang)} মিমি · টানা শুকনো ${bnDigits(w.longestDrySpell, lang)} দিন · ৩৫°সে+ দিন ${bnDigits(w.hotDays, lang)}`
            : `Rain 3 d: ${w.rain3dMm} mm · 14 d: ${w.totalRainMm} mm · longest dry spell ${w.longestDrySpell} d · 35 °C+ days ${w.hotDays}`}
        </p>
        <p className="mt-0.5">
          {bn ? 'উৎস: ' : 'Source: '}{w.source}
          {w.baselineSource ? ` · ${bn ? 'তুলনা' : 'baseline'}: ${w.baselineSource}` : ''}
          {w.rainfallAnomalyPct !== null ? ` (${w.rainfallAnomalyPct > 0 ? '+' : ''}${bnDigits(w.rainfallAnomalyPct, lang)}%)` : ''}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setShowWhy((v) => !v)}
        aria-expanded={showWhy}
        className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#006a69]"
      >
        <span className="material-symbols-outlined text-[18px]">{showWhy ? 'expand_less' : 'expand_more'}</span>
        {bn ? 'কেন? নিয়ম ও উৎস দেখুন' : 'Why? Rules and sources'}
      </button>
      {showWhy && (
        <div className="mt-2">
          <div className="overflow-x-auto rounded-xl border border-[#d8ebfa] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#eaf5ff] text-[#00172d]">
                <tr>
                  <th className="p-2">{bn ? 'নিয়ম' : 'Rule'}</th>
                  <th className="p-2">{bn ? 'দেখা গেছে' : 'Observed'}</th>
                  <th className="p-2">{bn ? 'সীমা' : 'Threshold'}</th>
                  <th className="p-2">{bn ? 'ফল' : 'Fired'}</th>
                </tr>
              </thead>
              <tbody>
                {result.rules.map((r) => (
                  <tr key={r.id} className="border-t border-[#eaf5ff] align-top">
                    <td className="p-2 font-semibold">{tr(lang, r.label)}</td>
                    <td className="p-2">{r.observed}</td>
                    <td className="p-2">{r.threshold}</td>
                    <td className="p-2">{r.fired ? (bn ? 'হ্যাঁ' : 'yes') : (bn ? 'না' : 'no')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-[#006a69]">{bn ? 'উৎস (RAG)' : 'Sources (RAG)'}</p>
          <CitationList citations={result.citations} lang={lang} />
          <p className="mt-2 text-[10px] text-[#73777e]">{result.engineVersion}</p>
        </div>
      )}

      <ul className="mt-3 space-y-0.5 text-[11px] leading-relaxed text-[#73777e]">
        {result.caveats.map((c, i) => <li key={i}>{tr(lang, c)}</li>)}
      </ul>
    </article>
  );
}

// ── Action check ─────────────────────────────────────────────────────────────

function ActionCheck({ lang, fieldCtx, onGoToRotations, initialActionId }: { lang: Lang; fieldCtx: FieldContextInput; onGoToRotations: () => void; initialActionId?: string | null }) {
  const bn = lang === 'bn';
  const [actions, setActions] = useState<ActionDefinition[]>(FALLBACK_ACTIONS);
  const [selected, setSelected] = useState<string>(
    initialActionId && FALLBACK_ACTIONS.some((a) => a.id === initialActionId) ? initialActionId : 'urea-topdress',
  );
  const [date, setDate] = useState<string>(today());
  const [result, setResult] = useState<FirewallResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.actions()
      .then((list) => setActions(list.length > 0 ? list : FALLBACK_ACTIONS))
      .catch(() => setActions(FALLBACK_ACTIONS));
  }, []);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await api.evaluate(selected, { ...fieldCtx, plannedDate: date }));
    } catch (e) {
      setResult(null);
      setError(errorText(e, lang));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4">
      <h3 className="text-base font-bold text-[#00172d]">{bn ? '১. আপনি কী করতে চান?' : '1. What are you planning to do?'}</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={bn ? 'কাজ বাছাই' : 'Choose an action'}>
        {actions.map((a) => {
          const active = a.id === selected;
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => { setSelected(a.id); setResult(null); }}
              className={`flex min-h-[64px] flex-col items-start gap-0.5 rounded-xl border p-2.5 text-left transition-colors ${
                active ? 'border-[#006a69] bg-[#eaf5ff] ring-2 ring-[#006a69]/25' : 'border-[#d8ebfa] hover:border-[#006a69]/50'
              }`}
            >
              <span className="material-symbols-outlined text-[20px] text-[#006a69]" aria-hidden>{a.icon}</span>
              <span className="text-xs font-bold leading-tight text-[#00172d]">{tr(lang, a.label)}</span>
              <span className="text-[10px] text-[#73777e]">{tr(lang, a.crop)}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-xs font-bold text-[#00172d]">
          {bn ? '২. কবে করবেন?' : '2. When?'}
          <input
            type="date"
            value={date}
            onChange={(e) => { setDate(e.target.value); setResult(null); }}
            className="mt-1 block rounded-lg border border-[#d8ebfa] px-2 py-1.5 text-sm font-normal"
          />
        </label>
        <button
          type="button"
          onClick={run}
          disabled={loading}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#006a69] px-5 text-sm font-bold text-white disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden>{loading ? 'progress_activity' : 'shield'}</span>
          {loading ? (bn ? 'যাচাই হচ্ছে…' : 'Checking…') : (bn ? '৩. ঝুঁকি যাচাই করুন' : '3. Check the risk')}
        </button>
      </div>

      {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      {result && <div className="mt-4"><VerdictCard result={result} lang={lang} onGoToRotations={onGoToRotations} /></div>}
    </section>
  );
}

// ── Ask (chat) ───────────────────────────────────────────────────────────────

interface ChatTurn {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  result?: AskResult;
}

function AskPanel({ lang, fieldCtx }: { lang: Lang; fieldCtx: FieldContextInput }) {
  const bn = lang === 'bn';
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [turns.length]);

  const send = async (q: string) => {
    const question = q.trim();
    if (question.length < 2 || loading) return;
    setInput('');
    setTurns((t) => [...t, { id: nextId.current++, role: 'user', text: question }]);
    setLoading(true);
    try {
      const result = await api.ask(question, lang, fieldCtx);
      setTurns((t) => [...t, { id: nextId.current++, role: 'assistant', text: result.answer, result }]);
    } catch (e) {
      setTurns((t) => [...t, { id: nextId.current++, role: 'assistant', text: errorText(e, lang) }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4">
      <h3 className="text-base font-bold text-[#00172d]">{bn ? 'কৃষি সহায়ককে প্রশ্ন করুন' : 'Ask the farm assistant'}</h3>
      <p className="mt-1 text-xs leading-relaxed text-[#43474d]">
        {bn
          ? 'উত্তর আসে শুধু যাচাই করা উৎস (BRRI, BARI, IRRI, FAO…) ও আপনার জমির আবহাওয়া থেকে। তথ্য না থাকলে সহায়ক অনুমান করে না।'
          : 'Answers come only from vetted sources (BRRI, BARI, IRRI, FAO…) and your field’s weather. If there is no evidence, it does not guess.'}
      </p>

      <div className="mt-3 max-h-[480px] space-y-3 overflow-y-auto" aria-live="polite">
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS[lang].map((s) => (
              <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-[#d8ebfa] bg-[#f6faff] px-3 py-1.5 text-xs font-semibold text-[#00172d] hover:border-[#006a69]">
                {s}
              </button>
            ))}
          </div>
        )}
        {turns.map((t) =>
          t.role === 'user' ? (
            <div key={t.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#006a69] px-3 py-2 text-sm text-white">{t.text}</div>
          ) : (
            <div key={t.id} className="max-w-[95%] rounded-2xl rounded-bl-sm bg-[#f6faff] px-3 py-2 text-sm text-[#00172d]">
              <p className="whitespace-pre-line leading-relaxed">{t.text}</p>
              {t.result && t.result.mode !== 'no-evidence' && (
                <p className="mt-1">
                  <Pill tone="mint">{t.result.mode === 'ai-grounded' ? (bn ? 'উৎস-ভিত্তিক · AI ভাষা' : 'Grounded · AI wording') : (bn ? 'উৎস-ভিত্তিক উত্তর' : 'Grounded answer')}</Pill>
                </p>
              )}
              {t.result?.firewall && (
                <div className="mt-2"><VerdictCard result={t.result.firewall} lang={lang} /></div>
              )}
              {t.result && !t.result.firewall && t.result.citations.length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-bold text-[#006a69]">{bn ? 'উৎস দেখুন' : 'Show sources'}</summary>
                  <CitationList citations={t.result.citations} lang={lang} />
                </details>
              )}
            </div>
          ),
        )}
        {loading && <p className="text-xs text-[#73777e]">{bn ? 'উৎস খোঁজা হচ্ছে…' : 'Searching sources…'}</p>}
        <div ref={endRef} />
      </div>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => { e.preventDefault(); void send(input); }}
      >
        <label htmlFor="advisor-question" className="sr-only">{bn ? 'আপনার প্রশ্ন' : 'Your question'}</label>
        <input
          id="advisor-question"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={500}
          placeholder={bn ? 'যেমন: কাল কি স্প্রে করব?' : 'e.g. Should I spray tomorrow?'}
          className="min-h-[44px] flex-1 rounded-full border border-[#d8ebfa] px-4 text-sm"
        />
        <button type="submit" disabled={loading || input.trim().length < 2} className="min-h-[44px] rounded-full bg-[#006a69] px-4 text-sm font-bold text-white disabled:opacity-50">
          {bn ? 'পাঠান' : 'Send'}
        </button>
      </form>
    </section>
  );
}

// ── Screen ───────────────────────────────────────────────────────────────────

export const AdvisorScreen: React.FC<AdvisorScreenProps> = ({ lang, field, realityChecks, waterSource, initialActionId, onGoToField, onGoToRotations }) => {
  const bn = lang === 'bn';
  const [mode, setMode] = useState<'check' | 'ask'>('check');

  const fieldCtx: FieldContextInput = {
    lat: field.lat,
    lng: field.lng,
    fieldName: field.name.en,
    waterSource: waterSource ?? realityChecks?.waterSource,
    groundwaterTrendMPerYear: field.groundwaterTrendMPerYear,
  };

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow={bn ? 'জলবায়ু-স্মার্ট পরামর্শ' : 'Climate-smart advisor'}
        title={bn ? 'কাজ করার আগে ঝুঁকি যাচাই করুন' : 'Check the risk before you act'}
        sub={bn
          ? 'সামনের ১৪ দিনের লাইভ আবহাওয়া, NASA POWER-এর ২০ বছরের গড় এবং যাচাই করা কৃষি গবেষণা মিলিয়ে SoilSync বলে আপনার পরিকল্পিত কাজ নিরাপদ কিনা — আর না হলে নিরাপদ বিকল্প কী।'
          : 'SoilSync combines the live 14-day forecast, the 20-year NASA POWER normal and vetted agronomy research to tell you whether a planned action is safe — and the safer pivot if it is not.'}
      />

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#d8ebfa] bg-[#f6faff] p-3 text-xs text-[#43474d]">
        <span className="material-symbols-outlined text-[18px] text-[#006a69]" aria-hidden>location_on</span>
        <span className="font-bold text-[#00172d]">{tr(lang, field.name)}, {tr(lang, field.district)}</span>
        <span>· {bnDigits(field.lat.toFixed(2), lang)}, {bnDigits(field.lng.toFixed(2), lang)}</span>
        {waterSource || realityChecks ? (
          <Pill tone="mint">{bn ? 'সেচের উৎস দেওয়া আছে' : 'Water source set'}</Pill>
        ) : (
          <button type="button" onClick={onGoToField} className="font-bold text-[#006a69] underline">
            {bn ? 'সেচের উৎস দিলে ফল আরও ঠিক হবে →' : 'Add your water source for a sharper check →'}
          </button>
        )}
      </div>

      <div className="inline-flex rounded-full border border-[#d8ebfa] bg-white p-1" role="tablist">
        {(['check', 'ask'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${mode === m ? 'bg-[#006a69] text-white' : 'text-[#43474d]'}`}
          >
            {m === 'check' ? (bn ? 'কাজ যাচাই' : 'Action check') : (bn ? 'প্রশ্ন করুন' : 'Ask')}
          </button>
        ))}
      </div>

      {mode === 'check'
        ? <ActionCheck key={initialActionId ?? 'default'} lang={lang} fieldCtx={fieldCtx} onGoToRotations={onGoToRotations} initialActionId={initialActionId} />
        : <AskPanel lang={lang} fieldCtx={fieldCtx} />}
    </div>
  );
};
