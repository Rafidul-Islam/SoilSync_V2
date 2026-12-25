import React, { useMemo, useState } from 'react';
import {
  FieldAnalysis,
  Lang,
  RotationStrategy,
  SampleField,
} from '../types';
import { formatTk, formatVolume } from '../lib/rotationEngine';
import { Pill, SectionHeading } from './ui';

interface BriefScreenProps {
  lang: Lang;
  field: SampleField;
  acre: number;
  farmerName: string;
  farmerPhone: string;
  analysis: FieldAnalysis;
  selectedStrategyId: string;
  onSelectStrategy: (id: string) => void;
  checks: Record<string, boolean>;
  onCheckChange: (id: string, value: boolean) => void;
  onBackToRotations: () => void;
}

interface CheckItem {
  id: string;
  label: { en: string; bn: string };
  detail: { en: string; bn: string };
}

const CHECKS: CheckItem[] = [
  {
    id: 'pest',
    label: { en: 'Pest & disease history reviewed', bn: 'পোকা ও রোগের ইতিহাস পর্যালোচনা' },
    detail: {
      en: 'Walk the field and ask the extension officer about carry-over pests from the current rotation.',
      bn: 'জমি ঘুরে দেখুন এবং বর্তমান চক্র থেকে পোকা-রোগ ছড়ানোর ঝুঁকি সম্পর্কে কৃষি কর্মকর্তাকে জিজ্ঞাসা করুন।',
    },
  },
  {
    id: 'seed',
    label: { en: 'Seed variety and price confirmed', bn: 'বীজের জাত ও দাম নিশ্চিত' },
    detail: {
      en: 'Confirm locally adapted varieties, seed quantity, germination rate and price with a trusted dealer.',
      bn: 'স্থানীয়ভাবে উপযোগী জাত, বীজের পরিমাণ, অঙ্কুরোদগম হার ও দাম বিশ্বস্ত ডিলারের সাথে নিশ্চিত করুন।',
    },
  },
  {
    id: 'irrigation',
    label: { en: 'Irrigation / BMDA quota checked', bn: 'সেচ / BMDA কোটা যাচাই' },
    detail: {
      en: 'Check pump-hour availability, diesel/electricity cost and the plan for a dry year.',
      bn: 'পাম্প-ঘণ্টার প্রাপ্যতা, ডিজেল/বিদ্যুৎ খরচ এবং খরা বছরের পরিকল্পনা যাচাই করুন।',
    },
  },
  {
    id: 'equipment',
    label: { en: 'Equipment and labour plan confirmed', bn: 'যন্ত্রপাতি ও শ্রম পরিকল্পনা নিশ্চিত' },
    detail: {
      en: 'Check seed drill, sprayer, thresher and harvest labour for the new peak seasons.',
      bn: 'নতুন পিক মৌসুমে সিড ড্রিল, স্প্রেয়ার, মাড়াই যন্ত্র ও ফসল কাটার শ্রম যাচাই করুন।',
    },
  },
  {
    id: 'market',
    label: { en: 'Buyer, price or household use confirmed', bn: 'ক্রেতা, দাম বা পারিবারিক ব্যবহার নিশ্চিত' },
    detail: {
      en: 'For vegetables or forage, secure a buyer and a realistic price range before planting.',
      bn: 'সবজি বা গোখাদ্যের ক্ষেত্রে বপনের আগে ক্রেতা ও বাস্তব দামের পরিসর নিশ্চিত করুন।',
    },
  },
  {
    id: 'soil',
    label: { en: 'Soil test planned for pH and organic matter', bn: 'pH ও জৈব পদার্থের মাটি পরীক্ষা পরিকল্পিত' },
    detail: {
      en: 'A lab test is required before lime, gypsum or major fertiliser changes.',
      bn: 'চুন, জিপসাম বা বড় সার পরিবর্তনের আগে ল্যাব পরীক্ষা দরকার।',
    },
  },
];

function buildBriefText({
  lang,
  field,
  acre,
  farmerName,
  farmerPhone,
  analysis,
  strategy,
  checks,
}: {
  lang: Lang;
  field: SampleField;
  acre: number;
  farmerName: string;
  farmerPhone: string;
  analysis: FieldAnalysis;
  strategy: RotationStrategy;
  checks: Record<string, boolean>;
}) {
  const bn = lang === 'bn';
  const d = analysis.diagnostics;
  const date = new Date().toLocaleDateString(bn ? 'bn-BD' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const confirmed = CHECKS.filter((c) => checks[c.id]);
  const missing = CHECKS.filter((c) => !checks[c.id]);
  const bullets = (items: { en: string; bn: string }[]) =>
    items.map((item) => `  • ${item[lang]}`).join('\n');

  return [
    bn ? 'সয়েলসিংক — কৃষি সম্প্রসারণ পর্যালোচনা ব্রিফ' : 'SoilSync — Extension Agent Review Brief',
    bn ? 'সহায়ক সিদ্ধান্ত সহায়তা; কোনো প্রেসক্রিপশন বা নিশ্চয়তা নয়।' : 'Assistive decision support; not a prescription or guarantee.',
    '',
    `${bn ? 'প্রস্তুতির তারিখ' : 'Prepared'}: ${date}`,
    `${bn ? 'কৃষক' : 'Farmer'}: ${farmerName || (bn ? 'নাম দেওয়া হয়নি' : 'not provided')}${farmerPhone ? ` · ${farmerPhone}` : ''}`,
    `${bn ? 'জমি' : 'Field'}: ${field.name[lang]}, ${field.district[lang]} (${field.lat.toFixed(2)}°N, ${field.lng.toFixed(2)}°E)`,
    `${bn ? 'আয়তন' : 'Area'}: ${acre.toFixed(2)} ${bn ? 'একর' : 'acre'}`,
    `${bn ? 'মাটি' : 'Soil'}: ${field.texture[lang]}, pH ${field.pH}, OM ${field.organicMatterPct}%, ${field.slopePct}% ${bn ? 'ঢাল' : 'slope'}`,
    `${bn ? 'বর্তমান চক্র' : 'Current rotation'}: ${field.currentRotation[lang]}`,
    `${bn ? 'জলবায়ু পরীক্ষা' : 'Climate stress test'}: ${analysis.scenario.rainfallDeltaPct}% ${bn ? 'বৃষ্টি' : 'rain'}, ${analysis.scenario.tempDeltaC >= 0 ? '+' : ''}${analysis.scenario.tempDeltaC.toFixed(1)}°C`,
    '',
    bn ? '১. সুপারিশ' : '1. Recommendation',
    `  ${strategy.name[lang]} — ${strategy.sequence[lang]}`,
    `  ${bn ? 'অগ্রাধিকার-মিল স্কোর' : 'Priority-fit score'}: ${strategy.score.toFixed(1)}/100 · ${bn ? 'আস্থা' : 'confidence'} ${strategy.confidencePct}%`,
    '',
    bn ? '২. কেন এটি প্রস্তাব করা হলো' : '2. Why it was suggested',
    bullets(strategy.explain.why),
    '',
    bn ? '৩. সমর্থনকারী প্রমাণ' : '3. Supporting evidence',
    bullets(strategy.explain.evidence),
    '',
    bn ? '৪. সম্ভাব্য সুফল' : '4. Projected benefits',
    bullets(strategy.explain.benefits),
    `  ${bn ? 'পানি' : 'Water'}: ${formatVolume(strategy.metrics.waterDemandLPerAcre, lang)} / ${bn ? 'একর' : 'acre'}; ${bn ? 'সাশ্রয়' : 'saved'} ${strategy.metrics.waterSavedPct}%`,
    `  ${bn ? 'পাম্প খরচ' : 'Pump cost'}: ${formatTk(strategy.metrics.costPerAcreTk, lang)} / ${bn ? 'একর' : 'acre'}; ${bn ? 'সাশ্রয়' : 'saved'} ${formatTk(strategy.metrics.costSavedTk, lang)}`,
    `  ${bn ? 'সম্ভাব্য মার্জিন' : 'Expected margin'}: ${formatTk(strategy.metrics.expectedMarginTkAcre, lang)} / ${bn ? 'একর' : 'acre'} ±${strategy.uncertainty.marginPct}%`,
    '',
    bn ? '৫. তথ্যের ঘাটতি ও অনিশ্চয়তা' : '5. Information gaps & uncertainty',
    bullets(strategy.explain.gaps),
    `  ${bn ? 'সংখ্যাসূচক অনিশ্চয়তা' : 'Quantified uncertainty'}: ${bn ? 'পানি' : 'water'} ±${strategy.uncertainty.waterPct}%, ${bn ? 'মাটি' : 'soil'} ±${strategy.uncertainty.soilPoints} pts, ${bn ? 'ক্ষয়' : 'erosion'} ±${strategy.uncertainty.erosionPoints} pts.`,
    '',
    bn ? '৬. স্থানীয় যাচাইয়ের তালিকা' : '6. Local validation checklist',
    bullets(strategy.explain.validation),
    '',
    bn ? '৭. কৃষকের যাচাইয়ের অবস্থা' : '7. Farmer verification status',
    confirmed.length
      ? `${bn ? 'নিশ্চিত' : 'Confirmed'} (${confirmed.length}/${CHECKS.length}): ${confirmed.map((c) => c.label[lang]).join('; ')}`
      : bn
        ? 'এখনও কোনো বিষয় নিশ্চিত করা হয়নি।'
        : 'Nothing confirmed yet.',
    missing.length
      ? `${bn ? 'বাকি' : 'Still open'} (${missing.length}): ${missing.map((c) => c.label[lang]).join('; ')}`
      : bn
        ? 'সব বিষয় নিশ্চিত করা হয়েছে।'
        : 'All items confirmed.',
    '',
    bn ? '৮. সম্প্রসারণ কর্মকর্তার জন্য প্রশ্ন' : '8. Questions for the extension officer',
    bn
      ? [
          '  • এই মাটি ও মৌসুমে প্রস্তাবিত চক্র কি কৃষিতাত্ত্বিকভাবে উপযুক্ত?',
          '  • স্থানীয়ভাবে কোন বীজের জাত পাওয়া যায়, দাম কত এবং অঙ্কুরোদগম হার কেমন?',
          '  • বর্তমান চক্র থেকে পোকা/রোগের কোনো অবশিষ্ট ঝুঁকি আছে কি?',
          '  • খরা বছরে সেচ বা BMDA কোটা কি এই পরিকল্পনা বহন করতে পারবে?',
          '  • বপনের আগে কোন ক্রেতা, দাম বা চুক্তি নিশ্চিত করা উচিত?',
          '  • সার/চুনের সিদ্ধান্তের আগে কোন মাটি পরীক্ষা করানো উচিত?',
        ].join('\n')
      : [
          '  • Is the proposed rotation agronomically suitable for this soil and season?',
          '  • Which seed varieties are available locally, at what price, and with what germination rate?',
          '  • Are there pest or disease carry-over risks from the current rotation?',
          '  • Can irrigation / BMDA quota support this plan in a dry year?',
          '  • Which buyer, price or contract should be secured before planting?',
          '  • Which soil test should be done before fertiliser or lime decisions?',
        ].join('\n'),
    '',
    bn ? '৯. তথ্যসূত্র ও সীমা' : '9. Sources & limits',
    '  NASA POWER, SMAP, GRACE-FO, ECOSTRESS, GPM IMERG, Landsat/MODIS, SRTM; local SRDI soil profile.',
    `  ${bn ? 'নমুনা ডেটা' : 'Sample data'}: ${field.provenance[lang]}`,
    bn
      ? '  SMAP ৯ কিমি থেকে ডাউনস্কেল এবং GRACE ~৩০০ কিমি—মাঠের ভিতরের সূক্ষ্ম পার্থক্য অনিশ্চিত। কোনো ফলন, দাম বা সার প্রয়োগের নিশ্চয়তা দেওয়া হয় না।'
      : '  SMAP is downscaled from 9 km and GRACE is ~300 km; within-field differences remain uncertain. No yield, price or fertiliser application is guaranteed.',
    '',
    bn
      ? 'কৃষক ও স্থানীয় কৃষি সম্প্রসারণ/BMDA কর্মকর্তার যাচাই ছাড়া বীজ, সার বা সেচে বিনিয়োগ করবেন না।'
      : 'Do not invest in seed, fertiliser or irrigation without farmer and local extension / BMDA review.',
  ].join('\n');
}

export const BriefScreen: React.FC<BriefScreenProps> = ({
  lang,
  field,
  acre,
  farmerName,
  farmerPhone,
  analysis,
  selectedStrategyId,
  onSelectStrategy,
  checks,
  onCheckChange,
  onBackToRotations,
}) => {
  const bn = lang === 'bn';
  const [notice, setNotice] = useState<string | null>(null);
  const selected =
    analysis.strategies.find((s) => s.id === selectedStrategyId) ??
    analysis.strategies.find((s) => s.id === analysis.recommendedId) ??
    analysis.strategies[0];
  const alternatives = analysis.strategies.filter((s) => s.kind === 'alternative');
  const runnerUp = alternatives.find((s) => s.id !== selected.id);
  const confirmedCount = CHECKS.filter((c) => checks[c.id]).length;
  const d = analysis.diagnostics;

  const briefText = useMemo(
    () =>
      buildBriefText({
        lang,
        field,
        acre,
        farmerName,
        farmerPhone,
        analysis,
        strategy: selected,
        checks,
      }),
    [lang, field, acre, farmerName, farmerPhone, analysis, selected, checks],
  );

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const copyBrief = async () => {
    try {
      await navigator.clipboard.writeText(briefText);
      showNotice(bn ? 'ব্রিফ কপি হয়েছে।' : 'Brief copied.');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = briefText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showNotice(bn ? 'ব্রিফ কপি হয়েছে।' : 'Brief copied.');
    }
  };

  const downloadBrief = () => {
    const blob = new Blob([briefText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `soilsync-review-brief-${field.id}-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    showNotice(bn ? 'ব্রিফ ডাউনলোড হয়েছে।' : 'Brief downloaded.');
  };

  const printBrief = () => window.print();

  return (
    <div className="space-y-6">
      <div className="no-print">
        <SectionHeading
          eyebrow={bn ? 'মানব-যাচাই ও ব্রিফ' : 'Human review & brief'}
        title={bn ? 'কৃষি কর্মকর্তার সাথে আলোচনার ব্রিফ' : 'A brief for your extension agent'}
        sub={
          bn
            ? 'প্রস্তাবিত চক্র, প্রমাণ, অনিশ্চয়তা ও আপনার যাচাইয়ের অবস্থা একসাথে নিন। এটি কোনো বীজ কেনার নির্দেশ নয়।'
            : 'Take the proposed rotation, evidence, uncertainty and your verification status into one conversation. It is not an order to buy seed.'
        }
          action={<Pill tone="amber">{bn ? 'মানুষ-কেন্দ্রিক' : 'Human-in-the-loop'}</Pill>}
        />
      </div>

      <section className="no-print rounded-3xl border border-[#ffba3b]/70 bg-[#fff7e6] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#8a5a00] text-white">
            <span className="material-symbols-outlined text-[22px]">verified_user</span>
          </div>
          <div>
            <p className="text-sm font-extrabold text-[#3c2700]">
              {bn ? 'আপনার সিদ্ধান্তই চূড়ান্ত' : 'The decision remains yours'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#604100]">
              {bn
                ? 'এই টুল স্যাটেলাইট ডেটা থেকে সম্ভাব্য ঝুঁকি ও বিকল্প দেখায়। এটি স্থানীয় কৃষিতত্ত্ব, বাজার বা মাটির গভীরতার সবকিছু জানে না। বীজ কেনা বা চক্র বদলানোর আগে নিচের বিষয়গুলো মানবিকভাবে যাচাই করুন।'
                : 'This tool surfaces likely risks and options from satellite data. It does not know all local agronomy, market conditions or subsoil constraints. Verify the items below with people before buying seed or changing your rotation.'}
            </p>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {CHECKS.map((check) => (
            <label
              key={check.id}
              className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 transition-colors ${
                checks[check.id]
                  ? 'border-[#006a69] bg-white'
                  : 'border-[#e7c78b] bg-[#fffaf0] hover:border-[#8a5a00]'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(checks[check.id])}
                onChange={(e) => onCheckChange(check.id, e.target.checked)}
                className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-[#c3c6ce] accent-[#006a69]"
              />
              <span>
                <span className="block text-[11px] font-bold leading-snug text-[#3c2700]">
                  {check.label[lang]}
                </span>
                <span className="mt-0.5 block text-[10px] leading-snug text-[#7a5b20]">
                  {check.detail[lang]}
                </span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#604100]">
            {bn ? 'যাচাই সম্পন্ন' : 'Verified'}: {confirmedCount}/{CHECKS.length}
          </span>
          <span className="rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-semibold text-[#7a5b20]">
            {bn
              ? 'সব ঘর পূরণ না হলেও ব্রিফ প্রিন্ট করা যাবে — তবে খোলা বিষয়গুলো দেখা যাবে।'
              : 'You can still export with open items — they will be listed in the brief.'}
          </span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[0.7fr_1.3fr]">
        <div className="space-y-3 no-print">
          <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'ব্রিফে কোন চক্র?' : 'WHICH ROTATION?'}
            </p>
            <div className="mt-2 space-y-2">
              {analysis.strategies.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStrategy(s.id)}
                  className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                    selected.id === s.id
                      ? 'border-[#006a69] bg-[#eaf5ff] ring-1 ring-[#006a69]'
                      : 'border-[#d8ebfa] bg-[#f6faff] hover:border-[#006a69]/50'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#00172d]">{s.name[lang]}</span>
                    {s.id === analysis.recommendedId && <Pill tone="teal">{bn ? 'শীর্ষ' : 'Top'}</Pill>}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-[#73777e]">
                    {s.score.toFixed(1)}/100 · {bc(s.confidencePct, lang)}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'এই ব্রিফে যা আছে' : 'WHAT IS INSIDE'}
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-snug text-[#43474d]">
              {[
                bn ? 'জমির ঝুঁকি, প্রমাণ ও সুপারিশের কারণ' : 'Field risks, evidence and the rationale',
                bn ? 'পাঁচ-অংশের ব্যাখ্যা ও অনিশ্চয়তা' : 'Five-part rationale and uncertainty',
                bn ? 'স্থানীয় যাচাইয়ের তালিকা' : 'Local validation checklist',
                bn ? 'সম্প্রসারণ কর্মকর্তার জন্য প্রশ্ন' : 'Questions for the extension officer',
                bn ? 'নমুনা বনাম লাইভ ডেটার সীমা' : 'Sample-vs-live data limits',
              ].map((item) => (
                <li key={item} className="flex gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-[#006a69]">check</span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-[#d8ebfa] bg-[#00172d] p-4 text-white shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#98f2f0]">
              {bn ? 'রানার-আপ' : 'RUNNER-UP'}
            </p>
            {runnerUp ? (
              <>
                <p className="mt-1 text-sm font-bold">{runnerUp.name[lang]}</p>
                <p className="text-[11px] leading-snug text-[#acc9ee]">{runnerUp.tagline[lang]}</p>
                <p className="mt-2 text-[10px] text-[#98f2f0]">
                  {bn ? 'স্কোর' : 'score'} {runnerUp.score.toFixed(1)} · {bn ? 'আস্থা' : 'confidence'}{' '}
                  {runnerUp.confidencePct}%
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs text-[#acc9ee]">{bn ? 'কোনো বিকল্প নেই।' : 'No alternative computed.'}</p>
            )}
          </section>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={copyBrief}
              className="min-h-[48px] rounded-2xl bg-[#006a69] px-4 text-sm font-bold text-white hover:bg-[#00504f]"
            >
              {bn ? 'ব্রিফ কপি করুন' : 'Copy brief'}
            </button>
            <button
              type="button"
              onClick={downloadBrief}
              className="min-h-[48px] rounded-2xl border border-[#006a69] bg-white px-4 text-sm font-bold text-[#006a69] hover:bg-[#eaf5ff]"
            >
              {bn ? '.txt ডাউনলোড' : 'Download .txt'}
            </button>
            <button
              type="button"
              onClick={printBrief}
              className="min-h-[48px] rounded-2xl bg-[#00172d] px-4 text-sm font-bold text-white hover:bg-[#0b2c4a]"
            >
              {bn ? 'প্রিন্ট / PDF' : 'Print / PDF'}
            </button>
            <button
              type="button"
              onClick={onBackToRotations}
              className="min-h-[44px] rounded-2xl px-4 text-xs font-semibold text-[#43474d] hover:text-[#006a69]"
            >
              {bn ? '← তুলনায় ফিরুন' : '← Back to comparison'}
            </button>
          </div>
          {notice && (
            <p className="rounded-xl bg-[#98f2f0]/50 px-3 py-2 text-center text-xs font-bold text-[#00504f]">
              {notice}
            </p>
          )}
        </div>

        <article className="print-brief rounded-3xl border border-[#c3c6ce] bg-white p-5 shadow-sm sm:p-7">
          <header className="border-b border-[#d8ebfa] pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#006a69]">
                  {bn ? 'সয়েলসিংক · রিভিউ ব্রিফ' : 'SOILSYNC · REVIEW BRIEF'}
                </p>
                <h2 className="mt-1 text-xl font-extrabold leading-tight text-[#00172d] sm:text-2xl">
                  {bn ? 'কৃষি সম্প্রসারণ পর্যালোচনা' : 'Extension agent review'}
                </h2>
              </div>
              <Pill tone="neutral">
                {new Date().toLocaleDateString(bn ? 'bn-BD' : 'en-GB', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </Pill>
            </div>
            <div className="mt-3 grid gap-1 text-[11px] leading-relaxed text-[#43474d] sm:grid-cols-2">
              <p><strong>{bn ? 'কৃষক' : 'Farmer'}:</strong> {farmerName || (bn ? 'নাম দেওয়া হয়নি' : 'not provided')}</p>
              <p><strong>{bn ? 'মোবাইল' : 'Phone'}:</strong> {farmerPhone || '—'}</p>
              <p><strong>{bn ? 'জমি' : 'Field'}:</strong> {field.name[lang]}, {field.district[lang]}</p>
              <p><strong>{bn ? 'আয়তন' : 'Area'}:</strong> {acre.toFixed(2)} {bn ? 'একর' : 'acre'}</p>
              <p><strong>{bn ? 'মাটি' : 'Soil'}:</strong> {field.texture[lang]}, pH {field.pH}, OM {field.organicMatterPct}%</p>
              <p><strong>{bn ? 'ঢাল' : 'Slope'}:</strong> {field.slopePct}% SRTM</p>
            </div>
          </header>

          <div className="mt-4 rounded-2xl bg-[#eaf5ff] p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#006a69]">
              {bn ? 'প্রস্তাবিত চক্র' : 'PROPOSED ROTATION'}
            </p>
            <h3 className="mt-1 text-lg font-extrabold text-[#00172d]">{selected.name[lang]}</h3>
            <p className="text-xs font-semibold text-[#43474d]">{selected.sequence[lang]}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Pill tone="teal">{selected.score.toFixed(1)}/100</Pill>
              <Pill tone="mint">{selected.confidencePct}% {bn ? 'আস্থা' : 'confidence'}</Pill>
              {selected.kind === 'baseline' && <Pill tone="neutral">{bn ? 'মানদণ্ড' : 'benchmark'}</Pill>}
            </div>
          </div>

          <section className="mt-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#006a69]">
              {bn ? 'জমির ঝুঁকির সারাংশ' : 'FIELD RISK SUMMARY'}
            </h4>
            <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
              {[
                [bn ? 'পানির ঘাটতি' : 'Water deficit', `${d.waterDeficitMm} mm`],
                [bn ? 'তাপ-চাপ' : 'Heat stress', `${d.heatStressMonths.length} ${bn ? 'মাস' : 'mo'}`],
                [bn ? 'ক্ষয় ঝুঁকি' : 'Erosion risk', `${d.erosionRisk}/100`],
                [bn ? 'খোলা মাটি' : 'Bare window', d.bareWindow[lang]],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-[#d8ebfa] p-2">
                  <p className="text-[9px] font-bold uppercase text-[#73777e]">{label}</p>
                  <p className="font-bold text-[#00172d]">{value}</p>
                </div>
              ))}
            </div>
          </section>

          {[
            { title: bn ? '১. কেন এটি প্রস্তাব করা হলো' : '1. Why it was suggested', items: selected.explain.why },
            { title: bn ? '২. সমর্থনকারী প্রমাণ' : '2. Supporting evidence', items: selected.explain.evidence },
            { title: bn ? '৩. সম্ভাব্য সুফল' : '3. Projected benefits', items: selected.explain.benefits },
            { title: bn ? '৪. তথ্যের ঘাটতি ও অনিশ্চয়তা' : '4. Information gaps & uncertainty', items: selected.explain.gaps },
            { title: bn ? '৫. স্থানীয় যাচাইয়ের তালিকা' : '5. Local validation checklist', items: selected.explain.validation },
          ].map((block, index) => (
            <section key={block.title} className="mt-4 break-inside-avoid">
              <h4 className={`text-xs font-extrabold ${index === 4 ? 'text-[#93000a]' : 'text-[#006a69]'}`}>
                {block.title}
              </h4>
              <ul className="mt-1.5 space-y-1">
                {block.items.map((item, i) => (
                  <li key={i} className="flex gap-1.5 text-[11px] leading-relaxed text-[#0c1d28]">
                    <span className={`mt-1 h-1 w-1 flex-shrink-0 rounded-full ${index === 4 ? 'bg-[#93000a]' : 'bg-[#006a69]'}`} />
                    {item[lang]}
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <section className="mt-4 rounded-xl bg-[#f6faff] p-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#006a69]">
              {bn ? 'কৃষকের যাচাইয়ের অবস্থা' : 'FARMER VERIFICATION STATUS'}
            </h4>
            <div className="mt-1.5 grid gap-1 sm:grid-cols-2">
              {CHECKS.map((check) => (
                <div key={check.id} className="flex items-start gap-1.5 text-[10px] leading-snug">
                  <span className={checks[check.id] ? 'text-[#006a69]' : 'text-[#8a5a00]'}>
                    {checks[check.id] ? '✓' : '○'}
                  </span>
                  <span className={checks[check.id] ? 'text-[#43474d]' : 'font-semibold text-[#604100]'}>
                    {check.label[lang]}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-4 rounded-xl border border-[#ffba3b] bg-[#fff7e6] p-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#8a5a00]">
              {bn ? 'কৃষি কর্মকর্তার জন্য প্রশ্ন' : 'QUESTIONS FOR THE EXTENSION OFFICER'}
            </h4>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[10px] leading-relaxed text-[#604100]">
              {[
                bn ? 'এই মাটি ও মৌসুমে প্রস্তাবিত চক্র কি উপযুক্ত?' : 'Is this rotation suitable for this soil and season?',
                bn ? 'কোন বীজের জাত, দাম ও অঙ্কুরোদগম হার পাওয়া যায়?' : 'Which seed variety, price and germination rate are available?',
                bn ? 'পোকা/রোগের অবশিষ্ট ঝুঁকি কী?' : 'What pest or disease carry-over risk remains?',
                bn ? 'খরা বছরে সেচ বা BMDA কোটা যথেষ্ট হবে?' : 'Will irrigation / BMDA quota suffice in a dry year?',
                bn ? 'বপনের আগে কোন ক্রেতা/দাম নিশ্চিত করব?' : 'Which buyer or price should be secured before planting?',
                bn ? 'কোন মাটি পরীক্ষা আগে করাব?' : 'Which soil test should be done first?',
              ].map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </section>

          <footer className="mt-4 border-t border-[#d8ebfa] pt-3 text-[9px] leading-relaxed text-[#73777e]">
            <p>
              <strong>{bn ? 'তথ্যসূত্র' : 'Sources'}:</strong> NASA POWER · SMAP · GRACE-FO · ECOSTRESS · GPM IMERG · Landsat/MODIS · SRTM; local SRDI soil profile.
            </p>
            <p className="mt-1">{field.provenance[lang]}</p>
            <p className="mt-1">
              {bn
                ? 'সহায়ক সিদ্ধান্ত সহায়তা — ফলন, দাম বা সার প্রয়োগের কোনো নিশ্চয়তা নয়। কৃষক ও স্থানীয় কর্মকর্তার যাচাই ছাড়া বিনিয়োগ করবেন না।'
                : 'Assistive decision support — no guarantee of yield, price or fertiliser response. Do not invest without farmer and local extension review.'}
            </p>
          </footer>
        </article>
      </div>
    </div>
  );
};

function bc(value: number, lang: Lang) {
  const digits = lang === 'bn' ? ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] : null;
  const s = String(value);
  return digits ? s.replace(/[0-9]/g, (d) => digits[Number(d)] ?? d) : s;
}
