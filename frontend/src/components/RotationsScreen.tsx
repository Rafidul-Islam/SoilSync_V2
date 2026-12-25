import React from 'react';
import {
  ClimateScenario,
  FieldAnalysis,
  Lang,
  PriorityWeights,
  RotationStrategy,
} from '../types';
import { fmt, formatTk, formatVolume, scoreLabel } from '../lib/rotationEngine';
import { InfoTip, MetricBar, Pill, SectionHeading } from './ui';

interface RotationsScreenProps {
  lang: Lang;
  analysis: FieldAnalysis;
  acre: number;
  priorities: PriorityWeights;
  scenario: ClimateScenario;
  selectedStrategyId: string;
  onSelectStrategy: (id: string) => void;
  onGoToBrief: () => void;
}

type Row = {
  id: string;
  label: { en: string; bn: string };
  value: (s: RotationStrategy) => string;
  raw: (s: RotationStrategy) => number;
  better: 'high' | 'low';
  hint: { en: string; bn: string };
};

function StrategyCard({
  lang,
  strategy,
  recommended,
  selected,
  onSelect,
}: {
  lang: Lang;
  strategy: RotationStrategy;
  recommended: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const bn = lang === 'bn';
  const m = strategy.metrics;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative flex h-full flex-col rounded-2xl border p-3.5 text-left transition-all ${
        selected
          ? 'border-[#006a69] bg-[#eaf5ff] ring-2 ring-[#006a69]/30'
          : strategy.kind === 'baseline'
            ? 'border-[#d8ebfa] bg-[#f6faff]'
            : 'border-[#d8ebfa] bg-white hover:border-[#006a69]/50'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-1">
            {recommended && <Pill tone="teal">{bn ? 'সুপারিশ' : 'Recommended'}</Pill>}
            {strategy.kind === 'baseline' && <Pill tone="neutral">{bn ? 'মানদণ্ড' : 'Benchmark'}</Pill>}
            <Pill tone="mint">{strategy.confidencePct}%</Pill>
          </div>
          <p className="mt-1.5 text-sm font-bold leading-tight text-[#00172d]">{strategy.name[lang]}</p>
          <p className="mt-0.5 text-[10px] leading-snug text-[#73777e]">{strategy.sequence[lang]}</p>
        </div>
        <div className="flex h-11 w-11 flex-shrink-0 flex-col items-center justify-center rounded-full bg-[#00172d] text-white">
          <span className="text-sm font-extrabold leading-none">{Math.round(strategy.score)}</span>
          <span className="text-[8px] font-bold uppercase">score</span>
        </div>
      </div>

      <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-[#43474d]">{strategy.tagline[lang]}</p>

      <div className="mt-3 grid grid-cols-2 gap-1.5 text-[10px]">
        <div className="rounded-lg bg-white/70 p-1.5">
          <span className="block text-[#73777e]">{bn ? 'সেচ' : 'Irrigation'}</span>
          <strong className="text-[#00172d]">
            {m.irrigationEvents} × · {m.waterDemandMm} mm
          </strong>
        </div>
        <div className="rounded-lg bg-white/70 p-1.5">
          <span className="block text-[#73777e]">{bn ? 'পানি সাশ্রয়' : 'Water saved'}</span>
          <strong className="text-[#006a69]">{m.waterSavedPct}%</strong>
        </div>
        <div className="rounded-lg bg-white/70 p-1.5">
          <span className="block text-[#73777e]">{bn ? 'মাটি' : 'Soil'}</span>
          <strong className="text-[#00172d]">{m.soilHealthScore}/100</strong>
        </div>
        <div className="rounded-lg bg-white/70 p-1.5">
          <span className="block text-[#73777e]">{bn ? 'মার্জিন' : 'Margin'}</span>
          <strong className="text-[#00172d]">{formatTk(m.expectedMarginTkAcre, lang)}</strong>
        </div>
      </div>

      <div className="mt-auto pt-2">
        <MetricBar value={strategy.score} color={strategy.kind === 'baseline' ? '#566b7d' : '#006a69'} />
        <p className="mt-1 text-[10px] font-semibold text-[#43474d]">{scoreLabel(strategy.score, lang)}</p>
      </div>
    </button>
  );
}

export const RotationsScreen: React.FC<RotationsScreenProps> = ({
  lang,
  analysis,
  acre,
  priorities,
  scenario,
  selectedStrategyId,
  onSelectStrategy,
  onGoToBrief,
}) => {
  const bn = lang === 'bn';
  const strategies = analysis.strategies;
  const baseline = strategies.find((s) => s.kind === 'baseline') ?? strategies[0];
  const recommended = strategies.find((s) => s.id === analysis.recommendedId) ?? strategies[1];
  const selected = strategies.find((s) => s.id === selectedStrategyId) ?? recommended;

  const rows: Row[] = [
    {
      id: 'score',
      label: { en: 'Priority-fit score', bn: 'অগ্রাধিকার মিল' },
      value: (s) => `${s.score.toFixed(1)}/100`,
      raw: (s) => s.score,
      better: 'high',
      hint: {
        en: 'Weighted match to your six priorities and constraints. A decision aid, not a yield forecast.',
        bn: 'আপনার ছয়টি অগ্রাধিকার ও সীমার সাথে ওজনযুক্ত মিল। সিদ্ধান্তের সহায়ক, ফলনের পূর্বাভাস নয়।',
      },
    },
    {
      id: 'water',
      label: { en: 'Irrigation demand', bn: 'সেচের চাহিদা' },
      value: (s) => `${s.metrics.waterDemandMm} mm`,
      raw: (s) => s.metrics.waterDemandMm,
      better: 'low',
      hint: {
        en: 'Simulated pumped water per acre for the season. Lower is better for the aquifer.',
        bn: 'মৌসুমে প্রতি একরে সিমুলেটেড পাম্প পানি। জলধারার জন্য কম ভালো।',
      },
    },
    {
      id: 'waterSaved',
      label: { en: 'Water saved vs current', bn: 'বর্তমানের তুলনায় পানি সাশ্রয়' },
      value: (s) => `${s.metrics.waterSavedPct}%`,
      raw: (s) => s.metrics.waterSavedPct,
      better: 'high',
      hint: {
        en: 'Percent of pumped water avoided compared with the current rotation.',
        bn: 'বর্তমান চক্রের তুলনায় কত শতাংশ পাম্প পানি বাঁচে।',
      },
    },
    {
      id: 'events',
      label: { en: 'Irrigation events', bn: 'সেচের সংখ্যা' },
      value: (s) => `${s.metrics.irrigationEvents}`,
      raw: (s) => s.metrics.irrigationEvents,
      better: 'low',
      hint: {
        en: 'Approximate number of pump events. Confirm with local irrigation practice.',
        bn: 'আনুমানিক পাম্প সেচের সংখ্যা। স্থানীয় সেচ পদ্ধতির সাথে যাচাই করুন।',
      },
    },
    {
      id: 'cost',
      label: { en: 'Pump cost / acre', bn: 'পাম্প খরচ / একর' },
      value: (s) => formatTk(s.metrics.costPerAcreTk, lang),
      raw: (s) => s.metrics.costPerAcreTk,
      better: 'low',
      hint: {
        en: 'Fuel/electricity, pump maintenance and labour for irrigation only. Not total crop cost.',
        bn: 'কেবল জ্বালানি/বিদ্যুৎ, পাম্প রক্ষণাবেক্ষণ ও সেচ শ্রম। সম্পূর্ণ ফসল খরচ নয়।',
      },
    },
    {
      id: 'costSaved',
      label: { en: 'Pump cost saved', bn: 'পাম্প খরচ সাশ্রয়' },
      value: (s) => formatTk(s.metrics.costSavedTk, lang),
      raw: (s) => s.metrics.costSavedTk,
      better: 'high',
      hint: {
        en: 'Difference from the current rotation. Check the actual BMDA/diesel tariff.',
        bn: 'বর্তমান চক্রের সাথে পার্থক্য। প্রকৃত BMDA/ডিজেল ট্যারিফ যাচাই করুন।',
      },
    },
    {
      id: 'soil',
      label: { en: 'Soil health score', bn: 'মাটির স্বাস্থ্য স্কোর' },
      value: (s) => `${s.metrics.soilHealthScore}/100`,
      raw: (s) => s.metrics.soilHealthScore,
      better: 'high',
      hint: {
        en: 'Composite of organic-matter direction, living cover and legume residue. A lab test is required.',
        bn: 'জৈব পদার্থের প্রবণতা, জীবন্ত আচ্ছাদন ও ডালের অবশিষ্টাংশের সমন্বয়। ল্যাব পরীক্ষা দরকার।',
      },
    },
    {
      id: 'erosion',
      label: { en: 'Erosion risk', bn: 'ক্ষয় ঝুঁকি' },
      value: (s) => `${s.metrics.erosionRiskScore}/100`,
      raw: (s) => s.metrics.erosionRiskScore,
      better: 'low',
      hint: {
        en: 'SRTM slope, bare-soil months and storm exposure. Lower is better.',
        bn: 'SRTM ঢাল, খোলা মাটির মাস ও ঝড়ের সংস্পর্শ। কম ভালো।',
      },
    },
    {
      id: 'nitrogen',
      label: { en: 'Nitrogen credit', bn: 'নাইট্রোজেন ক্রেডিট' },
      value: (s) => `${s.metrics.nitrogenCreditKgAcre} kg N/acre`,
      raw: (s) => s.metrics.nitrogenCreditKgAcre,
      better: 'high',
      hint: {
        en: 'Conservative legume-fixation credit. Not a fertiliser recommendation; confirm with a soil test.',
        bn: 'রক্ষণশীল ডাল-সংযোজন ক্রেডিট। সার-সুপারিশ নয়; মাটি পরীক্ষায় নিশ্চিত করুন।',
      },
    },
    {
      id: 'pest',
      label: { en: 'Pest-cycle disruption', bn: 'পোকা-চক্র ভাঙা' },
      value: (s) => `${s.metrics.pestDisruptionScore}/100`,
      raw: (s) => s.metrics.pestDisruptionScore,
      better: 'high',
      hint: {
        en: 'Higher means more crop diversity and a stronger break in host cycles. Local pest history still matters.',
        bn: 'বেশি মানে বেশি ফসল বৈচিত্র্য ও পোষক-চক্রে শক্তিশালী বিরতি। স্থানীয় পোকার ইতিহাস এখনও গুরুত্বপূর্ণ।',
      },
    },
    {
      id: 'forage',
      label: { en: 'Forage value', bn: 'গোখাদ্যের মূল্য' },
      value: (s) => `${s.metrics.forageValueScore}/100`,
      raw: (s) => s.metrics.forageValueScore,
      better: 'high',
      hint: {
        en: 'Feed quantity/quality potential. Requires animals, storage and a buyer.',
        bn: 'গোখাদ্যের পরিমাণ/মানের সম্ভাবনা। পশু, সংরক্ষণ ও ক্রেতা দরকার।',
      },
    },
    {
      id: 'market',
      label: { en: 'Market potential', bn: 'বাজারের সম্ভাবনা' },
      value: (s) => `${s.metrics.marketPotentialScore}/100`,
      raw: (s) => s.metrics.marketPotentialScore,
      better: 'high',
      hint: {
        en: 'Relative market fit given your access level. Prices are not guaranteed.',
        bn: 'আপনার বাজার-প্রবেশের ভিত্তিতে আপেক্ষিক সম্ভাবনা। দামের নিশ্চয়তা নেই।',
      },
    },
    {
      id: 'margin',
      label: { en: 'Expected margin / acre', bn: 'সম্ভাব্য মার্জিন / একর' },
      value: (s) => formatTk(s.metrics.expectedMarginTkAcre, lang),
      raw: (s) => s.metrics.expectedMarginTkAcre,
      better: 'high',
      hint: {
        en: 'Scenario-adjusted estimate with ± uncertainty. Not a bankable budget.',
        bn: 'সিমুলেটেড পরিস্থিতি-সমন্বিত অনুমান, ± অনিশ্চয়তাসহ। ব্যাংক-যোগ্য বাজেট নয়।',
      },
    },
    {
      id: 'resilience',
      label: { en: 'Climate resilience', bn: 'জলবায়ু সহনশীলতা' },
      value: (s) => `${s.metrics.resilienceScore}/100`,
      raw: (s) => s.metrics.resilienceScore,
      better: 'high',
      hint: {
        en: 'Performance under the current rainfall/heat stress test.',
        bn: 'বর্তমান বৃষ্টি/তাপ ঝুঁকি পরীক্ষায় কার্যক্ষমতা।',
      },
    },
    {
      id: 'confidence',
      label: { en: 'Data confidence', bn: 'ডেটা আস্থা' },
      value: (s) => `${s.confidencePct}%`,
      raw: (s) => s.confidencePct,
      better: 'high',
      hint: {
        en: 'Confidence after coarser satellite footprints and market-data gaps are considered.',
        bn: 'স্থূল স্যাটেলাইট রেজোলিউশন ও বাজার-তথ্যের ঘাটতি বিবেচনার পর আস্থা।',
      },
    },
  ];

  const sectionTone = [
    { bg: '#eaf5ff', color: '#00504f', icon: 'lightbulb' },
    { bg: '#e8f4e9', color: '#2f5f3f', icon: 'satellite_alt' },
    { bg: '#fff7e6', color: '#8a5a00', icon: 'trending_up' },
    { bg: '#f3f0ff', color: '#51418a', icon: 'help' },
    { bg: '#ffedec', color: '#93000a', icon: 'fact_check' },
  ];

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={bn ? 'তুলনা ম্যাট্রিক্স' : 'Comparison matrix'}
        title={bn ? 'কোন চক্র আপনার জমির জন্য?' : 'Which rotation fits your field?'}
        sub={
          bn
            ? 'প্রথমে বর্তমান চক্রকে মানদণ্ড ধরে নিন। তারপর পানি, মাটি, ক্ষয়, নাইট্রোজেন, গোখাদ্য ও আয়ের ট্রেড-অফ দেখুন।'
            : 'The current rotation is the benchmark. Then weigh the trade-offs across water, soil, erosion, nitrogen, forage and income.'
        }
        action={
          <div className="flex flex-wrap gap-1.5">
            <Pill tone={scenario.rainfallDeltaPct !== 0 || scenario.tempDeltaC !== 0 ? 'amber' : 'neutral'}>
              {scenario.rainfallDeltaPct > 0 ? '+' : ''}
              {scenario.rainfallDeltaPct}% {bn ? 'বৃষ্টি' : 'rain'} · +{scenario.tempDeltaC.toFixed(1)}°C
            </Pill>
            <Pill tone="mint">{acre.toFixed(2)} {bn ? 'একর' : 'acre'}</Pill>
          </div>
        }
      />

      {/* Recommendation banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#00172d] p-5 text-white shadow-sm">
        <div className="absolute -right-8 -top-12 h-40 w-40 rounded-full bg-[#006a69]/35 blur-2xl" />
        <div className="relative grid gap-4 lg:grid-cols-[1.4fr_0.6fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="mint">{bn ? 'প্রথম সুপারিশ' : 'TOP RECOMMENDATION'}</Pill>
              <Pill tone="amber">
                {bn ? 'সহায়ক, বাধ্যতামূলক নয়' : 'Assistive, not mandatory'}
              </Pill>
            </div>
            <h3 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">{recommended.name[lang]}</h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#acc9ee]">
              {recommended.explain.why[0]?.[lang]}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-semibold">
              <span className="rounded-full bg-white/10 px-2.5 py-1">
                {recommended.metrics.waterSavedPct}% {bn ? 'পানি সাশ্রয়' : 'water saved'}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1">
                {formatTk(recommended.metrics.costSavedTk, lang)} {bn ? 'খরচ সাশ্রয়/একর' : 'cost saved/acre'}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1">
                {recommended.metrics.nitrogenCreditKgAcre} kg N/acre
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1">
                {recommended.confidencePct}% {bn ? 'আস্থা' : 'confidence'}
              </span>
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#98f2f0]">
              {bn ? 'অগ্রাধিকার ওজন' : 'PRIORITY WEIGHTS'}
            </p>
            <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-[#e5f2ff]">
              {[
                ['water', bn ? 'পানি' : 'Water'],
                ['soil', bn ? 'মাটি' : 'Soil'],
                ['erosion', bn ? 'ক্ষয়' : 'Erosion'],
                ['nitrogen', bn ? 'নাইট্রোজেন' : 'N'],
                ['forage', bn ? 'গোখাদ্য' : 'Forage'],
                ['income', bn ? 'আয়' : 'Income'],
              ].map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-1">
                  <span>{label}</span>
                  <strong>{priorities[key as keyof PriorityWeights]}%</strong>
                </div>
              ))}
            </div>
            <p className="mt-2 border-t border-white/10 pt-2 text-[10px] leading-snug text-[#acc9ee]">
              {bn
                ? 'স্কোর = আপনার ওজন × প্রমাণভিত্তিক মেট্রিক, সীমা-জরিমানা বাদ দিয়ে।'
                : 'Score = your weights × evidence-based metrics, minus constraint penalties.'}
            </p>
          </div>
        </div>
      </section>

      {/* Strategy cards */}
      <section>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'সব চক্র' : 'ALL ROTATIONS'}
            </p>
            <h3 className="text-lg font-bold text-[#00172d]">
              {bn ? 'বর্তমান + চারটি বিকল্প' : 'Current + four alternatives'}
            </h3>
          </div>
          <p className="text-[10px] text-[#73777e]">
            {bn ? 'কার্ডে ট্যাপ করে বিস্তারিত দেখুন' : 'Tap a card to open the full rationale'}
          </p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
          {strategies.map((s) => (
            <StrategyCard
              key={s.id}
              lang={lang}
              strategy={s}
              recommended={s.id === recommended.id}
              selected={s.id === selected.id}
              onSelect={() => onSelectStrategy(s.id)}
            />
          ))}
        </div>
      </section>

      {/* Matrix */}
      <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'পাশাপাশি তুলনা' : 'SIDE-BY-SIDE'}
            </p>
            <h3 className="text-lg font-bold text-[#00172d]">
              {bn ? 'মেট্রিক ম্যাট্রিক্স' : 'Metric matrix'}
            </h3>
            <p className="text-xs text-[#43474d]">
              {bn
                ? 'সবুজ = ওই সারিতে সেরা; তীর/মাস/কেজি একক মিলিয়ে পড়ুন।'
                : 'Green = best in that row. Read the units carefully; lower is better for water, cost and erosion.'}
            </p>
          </div>
          <Pill tone="neutral">{bn ? 'মানদণ্ড = বর্তমান চক্র' : 'Benchmark = current rotation'}</Pill>
        </div>

        <div className="mt-3 overflow-x-auto rounded-2xl border border-[#d8ebfa]">
          <table className="w-full min-w-[760px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#00172d] text-white">
                <th className="sticky left-0 z-10 w-44 bg-[#00172d] px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wide">
                  {bn ? 'মেট্রিক' : 'Metric'}
                </th>
                {strategies.map((s) => (
                  <th key={s.id} className="px-2.5 py-2 text-center align-bottom">
                    <span className="block text-[10px] font-extrabold leading-tight">
                      {s.kind === 'baseline' ? (bn ? 'বর্তমান' : 'Current') : s.name[lang]}
                    </span>
                    <span className="mt-0.5 block text-[9px] font-medium text-[#acc9ee]">
                      {s.score.toFixed(1)}/100
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const bestRaw =
                  row.better === 'high'
                    ? Math.max(...strategies.map((s) => row.raw(s)))
                    : Math.min(...strategies.map((s) => row.raw(s)));
                return (
                  <tr key={row.id} className={rowIndex % 2 === 0 ? 'bg-white' : 'bg-[#f6faff]'}>
                    <td className="sticky left-0 z-10 bg-inherit px-3 py-2 font-semibold text-[#00172d]">
                      <span className="flex items-center">
                        {row.label[lang]}
                        <InfoTip label={row.label[lang]}>{row.hint[lang]}</InfoTip>
                      </span>
                    </td>
                    {strategies.map((s) => {
                      const best = row.raw(s) === bestRaw;
                      return (
                        <td
                          key={s.id}
                          className={`px-2.5 py-2 text-center font-bold ${
                            best ? 'bg-[#98f2f0]/35 text-[#00504f]' : 'text-[#43474d]'
                          }`}
                        >
                          {row.value(s)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr className="bg-[#eaf5ff]">
                <td className="sticky left-0 z-10 bg-[#eaf5ff] px-3 py-2 font-semibold text-[#00172d]">
                  {bn ? 'মূল্য' : 'Water value'}
                </td>
                {strategies.map((s) => (
                  <td key={s.id} className="px-2.5 py-2 text-center text-[10px] font-semibold text-[#43474d]">
                    {formatVolume(s.metrics.waterDemandLPerAcre, lang)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Explainability */}
      <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'ব্যাখ্যাযোগ্যতা' : 'EXPLAINABILITY'}
            </p>
            <h3 className="text-lg font-bold text-[#00172d]">
              {bn ? 'কেন এই সুপারিশ?' : 'Why this recommendation?'}
            </h3>
            <p className="max-w-2xl text-xs text-[#43474d]">
              {bn
                ? 'প্রতিটি চক্রের জন্য পাঁচটি বাধ্যতামূলক অংশ: কারণ, প্রমাণ, সম্ভাব্য লাভ, তথ্যের ঘাটতি এবং স্থানীয় যাচাই।'
                : 'Every rotation carries five mandatory sections: why, evidence, projected benefits, information gaps, and local validation.'}
            </p>
          </div>
          <Pill tone="mint">{bn ? 'কোনো কালো-বাক্স নেই' : 'No black box'}</Pill>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {strategies.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectStrategy(s.id)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                selected.id === s.id
                  ? 'border-[#006a69] bg-[#006a69] text-white'
                  : 'border-[#d8ebfa] bg-white text-[#43474d] hover:border-[#006a69]/60'
              }`}
            >
              {s.name[lang]}
            </button>
          ))}
        </div>

        <div className="mt-3 rounded-2xl border border-[#d8ebfa] bg-[#f6faff] p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#006a69]">
                {selected.kind === 'baseline' ? (bn ? 'মানদণ্ড' : 'BENCHMARK') : bn ? 'বিকল্প' : 'ALTERNATIVE'}
              </p>
              <h4 className="text-base font-bold text-[#00172d]">{selected.name[lang]}</h4>
              <p className="text-[11px] text-[#43474d]">{selected.sequence[lang]}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selected.mechanisms.map((m) => (
                <Pill key={m.en} tone="mint">
                  {m[lang]}
                </Pill>
              ))}
            </div>
          </div>

          {selected.feasibilityFlags.length > 0 && (
            <div className="mt-2 rounded-xl border border-[#ffba3b]/60 bg-[#fff7e6] p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#8a5a00]">
                {bn ? 'বাস্তবায়ন সতর্কতা' : 'Feasibility flags'}
              </p>
              <ul className="mt-1 space-y-1">
                {selected.feasibilityFlags.map((f, i) => (
                  <li key={i} className="flex gap-1.5 text-[11px] leading-snug text-[#604100]">
                    <span className="material-symbols-outlined text-[14px]">warning</span>
                    {f[lang]}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-3 grid gap-2 lg:grid-cols-2">
            {[
              {
                title: bn ? '১. কেন এটি প্রস্তাব করা হলো' : '1. Why it was suggested',
                items: selected.explain.why,
                ...sectionTone[0],
              },
              {
                title: bn ? '২. সমর্থনকারী প্রমাণ' : '2. Supporting evidence',
                items: selected.explain.evidence,
                ...sectionTone[1],
              },
              {
                title: bn ? '৩. সম্ভাব্য সুফল' : '3. Projected benefits',
                items: selected.explain.benefits,
                ...sectionTone[2],
              },
              {
                title: bn ? '৪. তথ্যের ঘাটতি ও অনিশ্চয়তা' : '4. Information gaps & uncertainty',
                items: selected.explain.gaps,
                ...sectionTone[3],
              },
              {
                title: bn ? '৫. স্থানীয় যাচাইয়ের তালিকা' : '5. Local validation checklist',
                items: selected.explain.validation,
                ...sectionTone[4],
              },
            ].map((block, i) => (
              <div
                key={block.title}
                className={`rounded-xl border border-transparent p-3 ${i === 4 ? 'lg:col-span-2' : ''}`}
                style={{ backgroundColor: block.bg }}
              >
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold" style={{ color: block.color }}>
                  <span className="material-symbols-outlined text-[17px]">{block.icon}</span>
                  {block.title}
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {block.items.map((item, idx) => (
                    <li key={idx} className="flex gap-1.5 text-[11px] leading-relaxed text-[#0c1d28]">
                      <span className="mt-1 h-1 w-1 flex-shrink-0 rounded-full" style={{ backgroundColor: block.color }} />
                      {item[lang]}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            {[
              {
                label: bn ? 'পানি অনিশ্চয়তা' : 'Water uncertainty',
                value: `±${selected.uncertainty.waterPct}%`,
              },
              {
                label: bn ? 'মাটি অনিশ্চয়তা' : 'Soil uncertainty',
                value: `±${selected.uncertainty.soilPoints} pts`,
              },
              {
                label: bn ? 'মার্জিন অনিশ্চয়তা' : 'Margin uncertainty',
                value: `±${selected.uncertainty.marginPct}%`,
              },
              {
                label: bn ? 'ক্ষয় অনিশ্চয়তা' : 'Erosion uncertainty',
                value: `±${selected.uncertainty.erosionPoints} pts`,
              },
            ].map((u) => (
              <div key={u.label} className="rounded-xl bg-white p-2.5">
                <p className="text-[9px] font-bold uppercase tracking-wide text-[#73777e]">{u.label}</p>
                <p className="text-sm font-extrabold text-[#00172d]">{u.value}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-snug text-[#73777e]">
            {bn
              ? `আস্থা ${selected.confidencePct}% · এই অনিশ্চয়তাগুলো স্যাটেলাইট রেজোলিউশন, মেঘের ফাঁক ও বাজার-তথ্যের ঘাটতি থেকে আসে।`
              : `Confidence ${selected.confidencePct}% · uncertainty comes from satellite resolution, cloud gaps and missing market data.`}
          </p>
        </div>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onGoToBrief}
          className="flex min-h-[54px] flex-1 items-center justify-between rounded-2xl bg-[#006a69] px-4 py-3 text-left text-white shadow-md hover:bg-[#00504f]"
        >
          <span>
            <span className="block text-base font-bold">
              {bn ? 'এক্সটেনশন রিভিউ ব্রিফ তৈরি করুন' : 'Build the extension review brief'}
            </span>
            <span className="text-[11px] text-[#98f2f0]">
              {bn ? 'প্রিন্ট, কপি বা কৃষি কর্মকর্তার সাথে নিন' : 'Print, copy or take it to your extension officer'}
            </span>
          </span>
          <span className="material-symbols-outlined">arrow_forward</span>
        </button>
        <div className="flex items-center gap-2 rounded-2xl border border-[#d8ebfa] bg-[#eaf5ff] px-3 py-2 text-[10px] leading-snug text-[#43474d] sm:max-w-[260px]">
          <span className="material-symbols-outlined text-[18px] text-[#006a69]">verified_user</span>
          {bn
            ? 'বীজ কেনার আগে স্থানীয় কৃষি কর্মকর্তার সাথে যাচাই করুন।'
            : 'Validate with a local extension officer before buying seed.'}
        </div>
      </div>
    </div>
  );
};
