import React, { useMemo, useState } from 'react';
import {
  ClimateScenario,
  FieldAnalysis,
  Lang,
  MapPoint,
  SampleField,
  VulnerabilityType,
} from '../types';
import {
  INDICATORS,
  MONTH_LABELS,
  SAMPLE_YEARS,
} from '../data/sampleFields';
import { applyScenario, deriveDiagnostics, formatVolume, scoreLabel } from '../lib/rotationEngine';
import { FieldMap, VULNERABILITY_STYLE } from './FieldMap';
import { AnnualTrendStrip, CHART_METRICS, ChartMetric, MetricTimeChart } from './MetricTimeChart';
import { InfoTip, MetricBar, Pill, RiskBadge, SectionHeading, StatCard } from './ui';

interface ExploreScreenProps {
  lang: Lang;
  field: SampleField;
  boundary: MapPoint[];
  analysis: FieldAnalysis;
  scenario: ClimateScenario;
  onScenarioChange: (scenario: ClimateScenario) => void;
  onGoToRotations: () => void;
}

const ALL_LAYERS: VulnerabilityType[] = ['moisture', 'heat', 'erosion', 'frost'];

export const ExploreScreen: React.FC<ExploreScreenProps> = ({
  lang,
  field,
  boundary,
  analysis,
  scenario,
  onScenarioChange,
  onGoToRotations,
}) => {
  const bn = lang === 'bn';
  const [year, setYear] = useState(SAMPLE_YEARS[SAMPLE_YEARS.length - 1]);
  const [month, setMonth] = useState(5);
  const [metric, setMetric] = useState<ChartMetric>('ndvi');
  const [layers, setLayers] = useState<Record<VulnerabilityType, boolean>>({
    moisture: true,
    heat: true,
    erosion: true,
    frost: true,
  });

  const annual = useMemo(() => field.series.filter((o) => o.year === year), [field.series, year]);
  const observedMonth =
    annual.find((o) => o.month === month) ?? annual[annual.length - 1];
  const observedDiagnostics = useMemo(
    () => deriveDiagnostics(field, { rainfallDeltaPct: 0, tempDeltaC: 0 }),
    [field],
  );
  const scenarioDiagnostics = analysis.diagnostics;

  const annualTrend = useMemo(() => {
    return SAMPLE_YEARS.map((y) => {
      const rows = field.series.filter((o) => o.year === y);
      const ndvi = rows.reduce((a, o) => a + o.ndvi, 0) / rows.length;
      const deficit = rows.reduce((a, o) => a + Math.max(0, o.etMm - o.precipMm), 0);
      const grace = rows[rows.length - 1]?.graceTwsaCm ?? 0;
      return { year: y, ndvi, deficit, grace };
    });
  }, [field.series]);

  const recommended = analysis.strategies.find((s) => s.id === analysis.recommendedId) ?? analysis.strategies[0];
  const stressMonth = observedMonth && observedMonth.esi < 0.42;

  const deficitNow = Math.max(0, scenarioDiagnostics.waterDeficitMm - observedDiagnostics.waterDeficitMm);
  const heatNow = scenarioDiagnostics.heatStressMonths.length - observedDiagnostics.heatStressMonths.length;

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={bn ? 'মানচিত্র ও সময়রেখা' : 'Map & timeline'}
        title={bn ? 'আপনার জমিতে কী ঘটছে?' : 'What is happening on your land?'}
        sub={
          bn
            ? 'ঝুঁকির স্থান, মৌসুমি সংকেত এবং ২০১৯–২০২৫ প্রবণতা দেখুন। তারপর বৃষ্টি/তাপের ঝুঁকি বাড়িয়ে দেখুন কোন চক্র টেকে।'
            : 'See where risk sits, how the season moves, and how 2019–2025 trends line up. Then stress-test rainfall and heat before choosing a rotation.'
        }
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill tone="mint">{field.name[lang]}</Pill>
            <Pill tone="neutral">{bn ? 'নমুনা ২০১৯–২০২৫' : 'Sample 2019–2025'}</Pill>
            <Pill tone="amber">{bn ? `আস্থা ${analysis.confidencePct}%` : `${analysis.confidencePct}% confidence`}</Pill>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.18fr_0.82fr]">
        {/* Map */}
        <section className="rounded-3xl border border-[#d8ebfa] bg-white p-3 shadow-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <p className="text-sm font-bold text-[#00172d]">
                {bn ? 'ঝুঁকির স্থানিক চিত্র' : 'Vulnerability map'}
              </p>
              <p className="text-[11px] text-[#43474d]">
                {bn ? 'নাসা সংকেত + SRTM ঢাল + স্থানীয় মাটি' : 'NASA indicators + SRTM slope + local soil'}
              </p>
            </div>
            <span className="rounded-full bg-[#eaf5ff] px-2 py-1 text-[10px] font-bold text-[#43474d]">
              {bn ? 'নমুনা মানচিত্র' : 'Sample map'}
            </span>
          </div>
          <FieldMap
            lang={lang}
            field={field}
            boundary={boundary}
            showLayers={layers}
            selectedMonth={observedMonth}
            className="h-[300px] sm:h-[360px]"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {ALL_LAYERS.map((type) => {
              const style = VULNERABILITY_STYLE[type];
              const active = layers[type];
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setLayers((l) => ({ ...l, [type]: !l[type] }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold transition-opacity ${
                    active
                      ? 'border-[#d8ebfa] bg-white text-[#00172d]'
                      : 'border-[#e5e7eb] bg-[#f6faff] text-[#a1a6ad] opacity-70'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: style.color }} />
                  {style.label[lang]}
                  <span className="text-[9px] text-[#73777e]">
                    {field.zones.find((z) => z.type === type)?.severity.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-start gap-2 rounded-xl bg-[#eaf5ff] p-2.5">
            <span className="material-symbols-outlined text-[18px] text-[#006a69]">info</span>
            <p className="text-[10px] leading-snug text-[#43474d]">
              {bn
                ? 'জোনগুলো মডেল-ভিত্তিক সম্ভাব্য এলাকা; মাঠের প্রতিটি কোণা সমান ঝুঁকিপূর্ণ নয়। ২৫–৩০ মিটার রেজোলিউশনের নিচে যাচাই করুন।'
                : 'Zones are model-estimated likelihoods, not uniform field truth. Validate below ~25–30 m with a field walk.'}
            </p>
          </div>
        </section>

        {/* Risk summary */}
        <section className="space-y-3">
          <div className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
                  {bn ? 'সর্বশেষ বছর' : 'LATEST YEAR'}
                </p>
                <h3 className="mt-1 text-base font-bold text-[#00172d]">
                  {bn ? 'মাঠের ঝুঁকির সারাংশ' : 'Field risk snapshot'}
                </h3>
              </div>
              <RiskBadge value={scenarioDiagnostics.erosionRisk} lang={lang} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <StatCard
                label={bn ? 'পানির ঘাটতি' : 'Water deficit'}
                value={`${Math.round(scenarioDiagnostics.waterDeficitMm)}`}
                unit="mm"
                hint={bn ? 'ET − বৃষ্টি, বছরে' : 'ET − rainfall, annual'}
                tone={scenarioDiagnostics.waterDeficitMm > 500 ? 'bad' : 'warn'}
              />
              <StatCard
                label={bn ? 'তাপ-চাপের মাস' : 'Heat-stress months'}
                value={`${scenarioDiagnostics.heatStressMonths.length}`}
                unit={bn ? 'মাস' : 'mo'}
                hint={bn ? 'ESI < ০.৪২ + LST > ৩৩.৫°C' : 'ESI < 0.42 + LST > 33.5°C'}
                tone={scenarioDiagnostics.heatStressMonths.length >= 3 ? 'bad' : 'warn'}
              />
              <StatCard
                label={bn ? 'ক্ষয় ঝুঁকি' : 'Erosion risk'}
                value={`${scenarioDiagnostics.erosionRisk}`}
                unit="/100"
                hint={`${field.slopePct}% ${bn ? 'ঢাল' : 'slope'}`}
                tone={scenarioDiagnostics.erosionRisk >= 60 ? 'bad' : 'warn'}
              />
              <StatCard
                label={bn ? 'হিম-ঝুঁকি' : 'Frost risk'}
                value={`${scenarioDiagnostics.frostRiskDays}`}
                unit={bn ? 'দিন' : 'days'}
                hint={bn ? 'POWER Tmin ঠান্ডা ঝাপটা' : 'POWER Tmin cold snaps'}
                tone={scenarioDiagnostics.frostRiskDays > 0 ? 'warn' : 'good'}
              />
            </div>
            <div className="mt-3 space-y-2">
              <MetricBar
                value={scenarioDiagnostics.erosionRisk}
                color="#b45309"
                label={bn ? 'ক্ষয় ঝুঁকি' : 'Erosion risk'}
                valueLabel={`${scenarioDiagnostics.erosionRisk}/100`}
              />
              <MetricBar
                value={scenarioDiagnostics.heatStressMonths.length * 25}
                color="#ba1a1a"
                label={bn ? 'তাপ চাপের ব্যাপ্তি' : 'Heat stress extent'}
                valueLabel={`${scenarioDiagnostics.heatStressMonths.length} ${bn ? 'মাস' : 'months'}`}
              />
              <MetricBar
                value={scenarioDiagnostics.confidencePct}
                color="#006a69"
                label={bn ? 'সমন্বিত ডেটা আস্থা' : 'Fused-data confidence'}
                valueLabel={`${scenarioDiagnostics.confidencePct}% · ${scenarioDiagnostics.confidenceLabel[lang]}`}
              />
            </div>
            <p className="mt-2 text-[10px] leading-snug text-[#73777e]">
              {scenarioDiagnostics.confidenceNote[lang]}
            </p>
          </div>

          <div className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'নির্বাচিত মাস' : 'SELECTED MONTH'}
            </p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <h3 className="text-base font-bold text-[#00172d]">
                {MONTH_LABELS[month - 1][lang]} {year}
              </h3>
              <Pill tone={stressMonth ? 'red' : 'mint'}>
                {stressMonth ? (bn ? 'উচ্চ চাপ' : 'High stress') : bn ? 'স্বাভাবিকের কাছাকাছি' : 'Near normal'}
              </Pill>
            </div>
            <div className="mt-2 space-y-2">
              {[
                {
                  label: 'NDVI',
                  value: observedMonth?.ndvi.toFixed(2) ?? '—',
                  bar: ((observedMonth?.ndvi ?? 0) / 0.9) * 100,
                  color: '#006a69',
                  tip: bn
                    ? 'সবুজ ক্যানোপি কম হলে মাটি খোলা ও ক্ষয়প্রবণ।'
                    : 'Low green canopy exposes soil to erosion.',
                },
                {
                  label: 'SMAP root',
                  value: `${observedMonth?.smapRoot.toFixed(2) ?? '—'} m³/m³`,
                  bar: ((observedMonth?.smapRoot ?? 0) / 0.4) * 100,
                  color: '#2f6f9f',
                  tip: bn
                    ? 'শিকড়ের আশপাশের আর্দ্রতা; ৯ কিমি থেকে ডাউনস্কেল।'
                    : 'Root-zone moisture; downscaled from 9 km.',
                },
                {
                  label: 'ESI',
                  value: observedMonth?.esi.toFixed(2) ?? '—',
                  bar: ((observedMonth?.esi ?? 0) / 1) * 100,
                  color: '#c28700',
                  tip: bn
                    ? 'কম ESI = বেশি তাপ/খরা চাপ।'
                    : 'Lower ESI means more heat/drought stress.',
                },
                {
                  label: 'LST',
                  value: `${observedMonth?.lstC.toFixed(1) ?? '—'}°C`,
                  bar: (((observedMonth?.lstC ?? 0) - 10) / 36) * 100,
                  color: '#ba1a1a',
                  tip: bn
                    ? 'উপরিভাগের তাপমাত্রা; বেশি গরমে ফুল/পরাগায়ন ক্ষতিগ্রস্ত হয়।'
                    : 'Surface temperature; extreme heat can hurt flowering.',
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex items-center font-bold text-[#00172d]">
                      {item.label}
                      <InfoTip label={item.label}>{item.tip}</InfoTip>
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#43474d]">{item.value}</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[#d8ebfa]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(0, Math.min(100, item.bar))}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Time series */}
      <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'সময়-স্ক্রাবার' : 'TIME SCRUBBER'}
            </p>
            <h3 className="mt-1 text-lg font-bold text-[#00172d]">
              {bn ? 'মৌসুমি সংকেত ও খোলা মাটির সময়' : 'Seasonal signals & bare-soil windows'}
            </h3>
            <p className="text-xs text-[#43474d]">
              {bn
                ? 'বছর বাছুন, তারপর মাস বা মেট্রিকে ট্যাপ করুন। লাল ব্যান্ড = NDVI ০.৩০-এর নিচে।'
                : 'Pick a year, then tap a month or metric. Red bands mark NDVI below 0.30.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_YEARS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
                  year === y ? 'bg-[#006a69] text-white' : 'bg-[#eaf5ff] text-[#43474d]'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(Object.keys(CHART_METRICS) as ChartMetric[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                metric === m
                  ? 'border-[#006a69] bg-[#eaf5ff] text-[#00504f]'
                  : 'border-[#d8ebfa] bg-white text-[#43474d] hover:border-[#006a69]/50'
              }`}
            >
              {CHART_METRICS[m].label[lang]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-[#d8ebfa] bg-white px-3 py-2.5">
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#006a69]">
            {bn ? 'মাস স্ক্রাবার' : 'MONTH SCRUBBER'}
          </span>
          <div className="flex min-w-[150px] flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => setMonth((m) => Math.max(1, m - 1))}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#eaf5ff] text-[#00172d]"
              aria-label={bn ? 'আগের মাস' : 'Previous month'}
            >
              <span className="material-symbols-outlined text-[16px]">chevron_left</span>
            </button>
            <input
              type="range"
              min="1"
              max="12"
              step="1"
              value={month}
              onChange={(e) => setMonth(parseInt(e.target.value, 10))}
              className="min-w-0 flex-1"
              aria-label={bn ? 'মাস নির্বাচন' : 'Select month'}
              aria-valuetext={`${MONTH_LABELS[month - 1][lang]} ${year}`}
            />
            <button
              type="button"
              onClick={() => setMonth((m) => Math.min(12, m + 1))}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#eaf5ff] text-[#00172d]"
              aria-label={bn ? 'পরের মাস' : 'Next month'}
            >
              <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            </button>
          </div>
          <span className="rounded-full bg-[#98f2f0]/40 px-2.5 py-1 text-[10px] font-extrabold text-[#00504f]">
            {MONTH_LABELS[month - 1][lang]} {year}
          </span>
        </div>

        <div className="mt-3 rounded-2xl border border-[#d8ebfa] bg-[#f6faff] p-3">
          <MetricTimeChart
            lang={lang}
            series={annual}
            metric={metric}
            selectedMonth={month}
            onSelectMonth={setMonth}
            bareMonths={annual.reduce<number[]>((acc, o, i) => {
              if (o.ndvi < 0.3) acc.push(i);
              return acc;
            }, [])}
          />
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-[#d8ebfa] bg-[#fffaf0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#8a5a00]">
              {bn ? 'খোলা মাটির সময়' : 'Bare-soil window'}
            </p>
            <p className="mt-1 text-sm font-bold text-[#00172d]">{scenarioDiagnostics.bareWindow[lang]}</p>
            <p className="text-[10px] leading-snug text-[#73777e]">
              {bn ? 'এই সময়ে বাতাস/বৃষ্টিতে ক্ষয় বেশি।' : 'Wind and storm erosion risk peaks here.'}
            </p>
          </div>
          <div className="rounded-xl border border-[#d8ebfa] bg-[#f6faff] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#006a69]">
              {bn ? 'বৃষ্টি ও ET' : 'Rainfall & ET'}
            </p>
            <p className="mt-1 text-sm font-bold text-[#00172d]">
              {Math.round(scenarioDiagnostics.annualRainMm)} / {Math.round(scenarioDiagnostics.annualEtMm)} mm
            </p>
            <p className="text-[10px] leading-snug text-[#73777e]">
              {bn ? 'বৃষ্টি / বাষ্পীভবন (বার্ষিক)' : 'rain / evapotranspiration (annual)'}
            </p>
          </div>
          <div className="rounded-xl border border-[#d8ebfa] bg-[#f6faff] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#006a69]">
              {bn ? 'সবুজ প্রবণতা' : 'Greenness trend'}
            </p>
            <p className="mt-1 text-sm font-bold text-[#00172d]">
              {scenarioDiagnostics.ndviTrendPerYear >= 0 ? '+' : ''}
              {scenarioDiagnostics.ndviTrendPerYear.toFixed(3)} / {bn ? 'বছর' : 'yr'}
            </p>
            <p className="text-[10px] leading-snug text-[#73777e]">
              {bn ? 'NDVI প্রবণতা, ২০১৯–২০২৫' : 'NDVI trend, 2019–2025'}
            </p>
          </div>
        </div>
      </section>

      {/* Annual trends + confidence */}
      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
                {bn ? 'বহুবছর প্রবণতা' : 'MULTI-YEAR TRENDS'}
              </p>
              <h3 className="mt-1 text-base font-bold text-[#00172d]">
                {bn ? '২০১৯–২০২৫' : '2019–2025'}
              </h3>
            </div>
            <Pill tone="neutral">{bn ? 'বার্ষিক গড়' : 'annual mean'}</Pill>
          </div>
          <div className="mt-3 space-y-2">
            <AnnualTrendStrip
              lang={lang}
              years={annualTrend.map((a) => a.year)}
              values={annualTrend.map((a) => a.ndvi)}
              color="#006a69"
              label={bn ? 'গড় NDVI' : 'Mean NDVI'}
              unit="index"
              higherIsBetter
            />
            <AnnualTrendStrip
              lang={lang}
              years={annualTrend.map((a) => a.year)}
              values={annualTrend.map((a) => a.deficit)}
              color="#b45309"
              label={bn ? 'বার্ষিক পানির ঘাটতি' : 'Annual water deficit'}
              unit="mm"
              higherIsBetter={false}
            />
            <AnnualTrendStrip
              lang={lang}
              years={annualTrend.map((a) => a.year)}
              values={annualTrend.map((a) => a.grace)}
              color="#566b7d"
              label={bn ? 'GRACE-FO পানি-ভাণ্ডার (আঞ্চলিক)' : 'GRACE-FO storage (regional)'}
              unit="cm"
              higherIsBetter
            />
          </div>
        </section>

        <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
                {bn ? 'আস্থা ও অনিশ্চয়তা' : 'CONFIDENCE & UNCERTAINTY'}
              </p>
              <h3 className="mt-1 text-base font-bold text-[#00172d]">
                {bn ? 'কোন ডেটা কতটা বিশ্বাসযোগ্য?' : 'How much should you trust each layer?'}
              </h3>
            </div>
            <Pill tone="amber">{analysis.confidencePct}%</Pill>
          </div>
          <div className="mt-3 space-y-2.5">
            {INDICATORS.map((indicator) => (
              <div key={indicator.id}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center text-[11px] font-bold text-[#00172d]">
                    {lang === 'bn' ? indicator.labelBn : indicator.label}
                    <InfoTip label={indicator.label}>
                      <strong>{indicator.source}</strong>
                      <br />
                      {indicator.resolution} · {indicator.cadence}
                      <br />
                      {indicator.caveat[lang]}
                    </InfoTip>
                  </span>
                  <span className="text-[10px] font-semibold text-[#43474d]">
                    {Math.round(indicator.confidence * 100)}%
                  </span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[#eaf5ff]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${indicator.confidence * 100}%`,
                      backgroundColor: indicator.color,
                    }}
                  />
                </div>
                <p className="mt-0.5 text-[9px] leading-snug text-[#73777e]">
                  {indicator.resolution} · {indicator.role[lang]}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 rounded-xl bg-[#eaf5ff] p-2.5 text-[10px] leading-snug text-[#43474d]">
            {scenarioDiagnostics.confidenceNote[lang]}
          </p>
        </section>
      </div>

      {/* Scenario lab */}
      <section className="rounded-3xl border border-[#d8ebfa] bg-[#00172d] p-4 text-white shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#98f2f0]">
              {bn ? 'ক্লাইমেট হোয়াট-ইফ ল্যাব' : 'CLIMATE WHAT-IF LAB'}
            </p>
            <h3 className="mt-1 text-xl font-bold tracking-tight">
              {bn ? 'খরা ও তাপ বাড়ালে কী হবে?' : 'What happens in a hotter, drier year?'}
            </h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#acc9ee]">
              {bn
                ? 'এটি আগামী মৌসুমের পূর্বাভাস নয় — একটি সংবেদনশীলতা পরীক্ষা। স্লাইডার নাড়িয়ে দেখুন পানি, তাপ ও সুপারিশ কীভাবে বদলায়।'
                : 'This is not a seasonal forecast — it is a sensitivity test. Move the sliders to see how water, heat and the recommendation respond.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onScenarioChange({ rainfallDeltaPct: 0, tempDeltaC: 0 })}
            className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-[#98f2f0] hover:bg-white/15"
          >
            {bn ? 'রিসেট' : 'Reset'}
          </button>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr_1.2fr]">
          <div className="rounded-2xl bg-white/5 p-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{bn ? 'বৃষ্টির পরিবর্তন' : 'Rainfall change'}</span>
              <span className="text-[#98f2f0]">
                {scenario.rainfallDeltaPct > 0 ? '+' : ''}
                {scenario.rainfallDeltaPct}%
              </span>
            </div>
            <input
              type="range"
              min="-30"
              max="10"
              step="5"
              value={scenario.rainfallDeltaPct}
              onChange={(e) =>
                onScenarioChange({ ...scenario, rainfallDeltaPct: parseInt(e.target.value, 10) })
              }
              className="mt-3 w-full accent-[#98f2f0]"
            />
            <div className="flex justify-between text-[10px] text-[#acc9ee]">
              <span>{bn ? '−৩০% খরা' : '−30% drought'}</span>
              <span>+10%</span>
            </div>
          </div>
          <div className="rounded-2xl bg-white/5 p-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{bn ? 'তাপমাত্রা' : 'Temperature'}</span>
              <span className="text-[#98f2f0]">
                {scenario.tempDeltaC >= 0 ? '+' : ''}
                {scenario.tempDeltaC.toFixed(1)}°C
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="3"
              step="0.5"
              value={scenario.tempDeltaC}
              onChange={(e) =>
                onScenarioChange({ ...scenario, tempDeltaC: parseFloat(e.target.value) })
              }
              className="mt-3 w-full accent-[#98f2f0]"
            />
            <div className="flex justify-between text-[10px] text-[#acc9ee]">
              <span>{bn ? 'স্বাভাবিক' : 'baseline'}</span>
              <span>+3°C</span>
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#98f2f0]">
              {bn ? 'এই পরিস্থিতিতে' : 'UNDER THIS SCENARIO'}
            </p>
            <p className="mt-1 text-lg font-extrabold leading-tight">{recommended.name[lang]}</p>
            <p className="text-[11px] text-[#acc9ee]">
              {scoreLabel(recommended.score, lang)} · {recommended.score.toFixed(1)}/100
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-[10px]">
              <div className="rounded-lg bg-black/15 p-2">
                <span className="block text-[#98f2f0]">{bn ? 'পানির ঘাটতি' : 'Water deficit'}</span>
                <strong className="text-sm">
                  +{deficitNow} mm
                </strong>
              </div>
              <div className="rounded-lg bg-black/15 p-2">
                <span className="block text-[#98f2f0]">{bn ? 'তাপ-চাপ' : 'Heat stress'}</span>
                <strong className="text-sm">
                  {heatNow >= 0 ? '+' : ''}
                  {heatNow} {bn ? 'মাস' : 'mo'}
                </strong>
              </div>
              <div className="rounded-lg bg-black/15 p-2">
                <span className="block text-[#98f2f0]">{bn ? 'সাশ্রয়' : 'Water saved'}</span>
                <strong className="text-sm">
                  {formatVolume(recommended.metrics.waterSavedLPerAcre, lang)}
                </strong>
              </div>
              <div className="rounded-lg bg-black/15 p-2">
                <span className="block text-[#98f2f0]">{bn ? 'আস্থা' : 'Confidence'}</span>
                <strong className="text-sm">{recommended.confidencePct}%</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToRotations}
              className="mt-3 flex w-full items-center justify-between rounded-xl bg-[#98f2f0] px-3 py-2 text-left text-xs font-extrabold text-[#002020]"
            >
              {bn ? 'তুলনা ম্যাট্রিক্স দেখুন' : 'Open comparison matrix'}
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
