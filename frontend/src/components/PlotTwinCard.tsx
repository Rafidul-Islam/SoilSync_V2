import React, { useState } from 'react';
import type { DataStatus, Lang, PlotTwin } from '../types';
import { MetricBar, Pill, tr } from './ui';
import { SourceStatus } from './SourceStatus';

// ── State label helpers ──────────────────────────────────────────────────────

const MOISTURE_LABELS: Record<
  PlotTwin['state']['moistureRegime'],
  { en: string; bn: string; tone: 'mint' | 'amber' | 'neutral' | 'red' }
> = {
  deficit: { en: 'Deficit', bn: 'ঘাটতি', tone: 'red' },
  watch: { en: 'Watch', bn: 'সতর্কতা', tone: 'amber' },
  adequate: { en: 'Adequate', bn: 'পর্যাপ্ত', tone: 'mint' },
  excess: { en: 'Excess', bn: 'বাড়তি', tone: 'amber' },
};

const HEAT_LABELS: Record<
  PlotTwin['state']['heatExposure'],
  { en: string; bn: string; tone: 'mint' | 'amber' | 'red' }
> = {
  low: { en: 'Low', bn: 'কম', tone: 'mint' },
  moderate: { en: 'Moderate', bn: 'মধ্যম', tone: 'amber' },
  high: { en: 'High', bn: 'উচ্চ', tone: 'red' },
};

const DRAINAGE_LABELS: Record<
  PlotTwin['state']['drainageRisk'],
  { en: string; bn: string; tone: 'mint' | 'amber' | 'red' }
> = {
  low: { en: 'Low', bn: 'কম', tone: 'mint' },
  moderate: { en: 'Moderate', bn: 'মধ্যম', tone: 'amber' },
  high: { en: 'High', bn: 'উচ্চ', tone: 'red' },
};

const IRRIGATION_LABELS: Record<
  PlotTwin['state']['irrigationDependence'],
  { en: string; bn: string; tone: 'mint' | 'amber' | 'red' }
> = {
  low: { en: 'Low', bn: 'কম', tone: 'mint' },
  moderate: { en: 'Moderate', bn: 'মধ্যম', tone: 'amber' },
  high: { en: 'High', bn: 'উচ্চ', tone: 'red' },
};

// ── State tile ───────────────────────────────────────────────────────────────

function StateTile({
  icon,
  titleEn,
  titleBn,
  label,
  tone,
  lang,
}: {
  icon: string;
  titleEn: string;
  titleBn: string;
  label: { en: string; bn: string; tone: 'mint' | 'amber' | 'neutral' | 'red' };
  tone: 'mint' | 'amber' | 'neutral' | 'red';
  lang: Lang;
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-[#d8ebfa] bg-white p-3">
      <div className="flex items-center gap-1.5">
        <span className="material-symbols-outlined text-[16px] text-[#006a69]">{icon}</span>
        <p className="text-[10px] font-bold uppercase tracking-wide text-[#73777e]">
          {lang === 'bn' ? titleBn : titleEn}
        </p>
      </div>
      <Pill tone={tone}>{tr(lang, label)}</Pill>
    </div>
  );
}

// ── Evidence drawer item ────────────────────────────────────────────────────

function EvidenceItem({ ev, lang }: { ev: PlotTwin['evidence'][0]; lang: Lang }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-[#d8ebfa] bg-[#f6faff] px-3 py-2.5">
      <span className="material-symbols-outlined mt-0.5 flex-shrink-0 text-[15px] text-[#006a69]">
        {ev.kind === 'weather'
          ? 'cloud'
          : ev.kind === 'soil'
            ? 'yard'
            : ev.kind === 'field-check'
              ? 'checklist'
              : 'group'}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-[11px] font-bold text-[#00172d]">{tr(lang, ev.title)}</p>
          <SourceStatus status={ev.dataStatus} lang={lang} />
        </div>
        <p className="mt-0.5 text-[10px] text-[#43474d]">{ev.source}</p>
        {ev.resolution && <p className="text-[10px] text-[#73777e]">{ev.resolution}</p>}
        {ev.value !== undefined && (
          <p className="mt-0.5 text-[10px] font-semibold text-[#00172d]">{String(ev.value)}</p>
        )}
        <p className="mt-1 text-[10px] italic leading-snug text-[#73777e]">
          {tr(lang, ev.caveat)}
        </p>
      </div>
    </div>
  );
}

// ── Main PlotTwinCard ────────────────────────────────────────────────────────

interface PlotTwinCardProps {
  twin: PlotTwin;
  lang: Lang;
}

export const PlotTwinCard: React.FC<PlotTwinCardProps> = ({ twin, lang }) => {
  const bn = lang === 'bn';
  const [drawerOpen, setDrawerOpen] = useState(false);

  const {
    state,
    prior,
    adjustments,
    anomalyWindow,
    peerCohort,
    evidence,
    confidence,
    confidenceFactors,
    dataStatus,
  } = twin;

  const moistureLabel = MOISTURE_LABELS[state.moistureRegime];
  const heatLabel = HEAT_LABELS[state.heatExposure];
  const drainageLabel = DRAINAGE_LABELS[state.drainageRisk];
  const irrigLabel = IRRIGATION_LABELS[state.irrigationDependence];

  const priorMoistureLabel = MOISTURE_LABELS[prior.moistureRegime];
  const priorHeatLabel = HEAT_LABELS[prior.heatExposure];
  const priorDrainageLabel = DRAINAGE_LABELS[prior.drainageRisk];
  const priorIrrigLabel = IRRIGATION_LABELS[prior.irrigationDependence];

  return (
    <div className="overflow-hidden rounded-3xl border border-[#d8ebfa] bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 bg-[#00172d] px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#88c8e8]">
              {bn ? 'প্লট টুইন · মডেলকৃত অবস্থা' : 'PLOT TWIN · MODELED STATE'}
            </p>
            <SourceStatus status={dataStatus.state as DataStatus} lang={lang} />
          </div>
          <p className="mt-0.5 text-sm font-bold text-white">
            {bn
              ? 'পরবর্তী ১৪ দিনের জন্য জমির অনুমানিত অবস্থা'
              : 'Estimated field state for the next 14 days'}
          </p>
        </div>
        <div className="flex-shrink-0 text-right">
          <p className="text-[10px] font-semibold text-[#88c8e8]">
            {bn ? 'আস্থা' : 'Confidence'}
          </p>
          <p className="text-xl font-extrabold leading-none text-white">
            {Math.round(confidence * 100)}%
          </p>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {/* Source status row */}
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(dataStatus).map(([key, status]) => (
            <div key={key} className="flex items-center gap-1">
              <span className="text-[9px] font-semibold uppercase text-[#73777e]">{key}:</span>
              <SourceStatus status={status as DataStatus} lang={lang} />
            </div>
          ))}
        </div>

        {/* Sample fallback warning */}
        {dataStatus.forecast === 'sample' && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
            <span className="material-symbols-outlined mt-0.5 text-[16px] text-amber-600">
              warning
            </span>
            <p className="text-[11px] font-semibold text-amber-800">
              {bn
                ? 'নমুনা ১৪ দিনের উইন্ডো — পূর্বাভাস নয়। লাইভ Open-Meteo ডেটা অনুপলব্ধ।'
                : 'Sample 14-day window — not a forecast. Live Open-Meteo data is unavailable.'}
            </p>
          </div>
        )}

        {/* Four state tiles */}
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
            {bn ? 'প্লট অবস্থা (পোস্টেরিয়র)' : 'PLOT STATE (POSTERIOR)'}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StateTile
              icon="water_drop"
              titleEn="Moisture Regime"
              titleBn="আর্দ্রতার মাত্রা"
              label={moistureLabel}
              tone={moistureLabel.tone}
              lang={lang}
            />
            <StateTile
              icon="thermostat"
              titleEn="Heat Exposure"
              titleBn="তাপ এক্সপোজার"
              label={heatLabel}
              tone={heatLabel.tone}
              lang={lang}
            />
            <StateTile
              icon="water"
              titleEn="Drainage Risk"
              titleBn="নিষ্কাশন ঝুঁকি"
              label={drainageLabel}
              tone={drainageLabel.tone}
              lang={lang}
            />
            <StateTile
              icon="agriculture"
              titleEn="Irrigation Dependence"
              titleBn="সেচ নির্ভরতা"
              label={irrigLabel}
              tone={irrigLabel.tone}
              lang={lang}
            />
          </div>
        </div>

        {/* 14-day anomaly window strip */}
        <div className="space-y-2 rounded-2xl border border-[#d8ebfa] bg-[#f6faff] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? '১৪-দিনের অস্বাভাবিকতা উইন্ডো' : '14-DAY ANOMALY WINDOW'}
            </p>
            <SourceStatus status={anomalyWindow.dataStatus} lang={lang} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              {
                label: { en: 'Rainfall anomaly', bn: 'বৃষ্টির অস্বাভাবিকতা' },
                value:
                  anomalyWindow.rainfallAnomalyPct === 0
                    ? '—'
                    : `${anomalyWindow.rainfallAnomalyPct > 0 ? '+' : ''}${anomalyWindow.rainfallAnomalyPct.toFixed(0)}%`,
              },
              {
                label: { en: 'Heat anomaly', bn: 'তাপ অস্বাভাবিকতা' },
                value: `${anomalyWindow.heatAnomalyC > 0 ? '+' : ''}${anomalyWindow.heatAnomalyC.toFixed(1)} °C`,
              },
              {
                label: { en: 'Dry-spell days', bn: 'খরার দিন' },
                value: String(anomalyWindow.drySpellDays),
              },
              {
                label: { en: 'Heavy-rain days', bn: 'ভারী বৃষ্টির দিন' },
                value: String(anomalyWindow.heavyRainDays),
              },
              {
                label: { en: 'Hot days (≥35 °C)', bn: 'গরম দিন (≥৩৫ °C)' },
                value: String(anomalyWindow.hotDays),
              },
              {
                label: { en: 'Window confidence', bn: 'উইন্ডো আস্থা' },
                value: bn
                  ? anomalyWindow.confidence === 'high'
                    ? 'উচ্চ'
                    : anomalyWindow.confidence === 'medium'
                      ? 'মধ্যম'
                      : 'কম'
                  : anomalyWindow.confidence === 'high'
                    ? 'High'
                    : anomalyWindow.confidence === 'medium'
                      ? 'Medium'
                      : 'Low',
              },
            ].map((item) => (
              <div
                key={item.label.en}
                className="rounded-xl border border-[#d8ebfa] bg-white px-2.5 py-2"
              >
                <p className="text-[9px] font-semibold uppercase tracking-wide text-[#73777e]">
                  {tr(lang, item.label)}
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#00172d]">{item.value}</p>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-[#73777e]">
            {bn
              ? `উৎস: ${anomalyWindow.forecastSource} · ${anomalyWindow.start} – ${anomalyWindow.end}`
              : `Source: ${anomalyWindow.forecastSource} · ${anomalyWindow.start} – ${anomalyWindow.end}`}
          </p>
        </div>

        {/* Peer cohort */}
        <div className="space-y-1.5 rounded-2xl border border-[#d8ebfa] bg-[#f6faff] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
            {bn ? 'পিয়ার প্লট কোহর্ট' : 'PEER PLOT COHORT'}
          </p>
          {peerCohort.size > 0 ? (
            <>
              <div className="flex flex-wrap gap-2">
                <Pill tone="neutral">
                  {peerCohort.size} {bn ? 'প্লট' : 'plots'}
                </Pill>
                <Pill tone="neutral">
                  {Math.round(peerCohort.similarity * 100)}% {bn ? 'মিল' : 'similarity'}
                </Pill>
                <Pill tone="neutral">{peerCohort.years.join(', ')}</Pill>
              </div>
              <p className="text-[11px] leading-snug text-[#43474d]">
                {tr(lang, peerCohort.outcomeSummary)}
              </p>
              <p className="text-[10px] italic text-[#73777e]">{tr(lang, peerCohort.caveat)}</p>
            </>
          ) : (
            <p className="text-[11px] text-[#73777e]">
              {bn ? 'এখনো যথেষ্ট অনুরূপ জমি নেই।' : 'Not enough similar plots yet.'}
            </p>
          )}
        </div>

        {/* Confidence bar */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
            {bn ? 'আস্থার কারণ' : 'CONFIDENCE FACTORS'}
          </p>
          {[
            { label: { en: 'Source quality', bn: 'উৎসের মান' }, value: confidenceFactors.sourceQuality },
            { label: { en: 'Freshness', bn: 'তথ্যের সতেজতা' }, value: confidenceFactors.freshness },
            {
              label: { en: 'Check completeness', bn: 'পরীক্ষার সম্পূর্ণতা' },
              value: confidenceFactors.checkCompleteness,
            },
            { label: { en: 'Peer support', bn: 'পিয়ার সমর্থন' }, value: confidenceFactors.peerSupport },
          ].map((f) => (
            <MetricBar
              key={f.label.en}
              value={Math.round(f.value * 100)}
              label={tr(lang, f.label)}
              valueLabel={`${Math.round(f.value * 100)}%`}
            />
          ))}
        </div>

        {/* "Why this?" details drawer */}
        <details
          open={drawerOpen}
          onToggle={(e) => setDrawerOpen((e.target as HTMLDetailsElement).open)}
          className="rounded-2xl border border-[#d8ebfa]"
        >
          <summary className="flex cursor-pointer select-none items-center gap-2 px-4 py-3">
            <span className="material-symbols-outlined text-[18px] text-[#006a69]">
              help_outline
            </span>
            <span className="text-sm font-bold text-[#00172d]">
              {bn ? 'এটি কেন? (প্রমাণ ও সমন্বয়)' : 'Why this? (Evidence & adjustments)'}
            </span>
            <span className="material-symbols-outlined ml-auto text-[16px] text-[#73777e]">
              {drawerOpen ? 'expand_less' : 'expand_more'}
            </span>
          </summary>

          <div className="space-y-4 border-t border-[#d8ebfa] px-4 pb-4 pt-3">
            {/* Prior → adjustments → posterior */}
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[#43474d]">
                {bn
                  ? 'পূর্বানুমান → সমন্বয় → পোস্টেরিয়র'
                  : 'Prior → Adjustments → Posterior'}
              </p>
              <div className="space-y-2 rounded-xl border border-[#d8ebfa] bg-[#f6faff] p-3 text-[11px]">
                <div>
                  <p className="mb-1 font-bold text-[#43474d]">
                    {bn ? 'পূর্বানুমান (মোটা গ্রিড):' : 'Prior (coarse grid):'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Pill tone={priorMoistureLabel.tone}>
                      {tr(lang, {
                        en: `Moisture: ${prior.moistureRegime}`,
                        bn: `আর্দ্রতা: ${tr(lang, MOISTURE_LABELS[prior.moistureRegime])}`,
                      })}
                    </Pill>
                    <Pill tone={priorHeatLabel.tone}>
                      {tr(lang, {
                        en: `Heat: ${prior.heatExposure}`,
                        bn: `তাপ: ${tr(lang, HEAT_LABELS[prior.heatExposure])}`,
                      })}
                    </Pill>
                    <Pill tone={priorDrainageLabel.tone}>
                      {tr(lang, {
                        en: `Drainage: ${prior.drainageRisk}`,
                        bn: `নিষ্কাশন: ${tr(lang, DRAINAGE_LABELS[prior.drainageRisk])}`,
                      })}
                    </Pill>
                    <Pill tone={priorIrrigLabel.tone}>
                      {tr(lang, {
                        en: `Irrigation: ${prior.irrigationDependence}`,
                        bn: `সেচ: ${tr(lang, IRRIGATION_LABELS[prior.irrigationDependence])}`,
                      })}
                    </Pill>
                  </div>
                </div>
                {adjustments.length > 0 && (
                  <div>
                    <p className="mb-1 font-bold text-[#43474d]">
                      {bn ? 'মাঠ সমন্বয়:' : 'Field adjustments:'}
                    </p>
                    <ul className="space-y-1">
                      {adjustments.map((adj, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-[#43474d]">
                          <span className="mt-0.5 text-[#006a69]">→</span>
                          {tr(lang, adj)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="mb-1 font-bold text-[#43474d]">
                    {bn ? 'পোস্টেরিয়র (প্লট টুইন):' : 'Posterior (Plot Twin):'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Pill tone={moistureLabel.tone}>
                      {tr(lang, {
                        en: `Moisture: ${state.moistureRegime}`,
                        bn: `আর্দ্রতা: ${tr(lang, MOISTURE_LABELS[state.moistureRegime])}`,
                      })}
                    </Pill>
                    <Pill tone={heatLabel.tone}>
                      {tr(lang, {
                        en: `Heat: ${state.heatExposure}`,
                        bn: `তাপ: ${tr(lang, HEAT_LABELS[state.heatExposure])}`,
                      })}
                    </Pill>
                    <Pill tone={drainageLabel.tone}>
                      {tr(lang, {
                        en: `Drainage: ${state.drainageRisk}`,
                        bn: `নিষ্কাশন: ${tr(lang, DRAINAGE_LABELS[state.drainageRisk])}`,
                      })}
                    </Pill>
                    <Pill tone={irrigLabel.tone}>
                      {tr(lang, {
                        en: `Irrigation: ${state.irrigationDependence}`,
                        bn: `সেচ: ${tr(lang, IRRIGATION_LABELS[state.irrigationDependence])}`,
                      })}
                    </Pill>
                  </div>
                </div>
              </div>
            </div>

            {/* Evidence cards */}
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[#43474d]">
                {bn ? 'প্রমাণ' : 'Evidence'}
              </p>
              <div className="space-y-2">
                {evidence.map((ev) => (
                  <EvidenceItem key={ev.id} ev={ev} lang={lang} />
                ))}
              </div>
            </div>

            {/* Caveat */}
            <div className="rounded-xl border border-[#d8ebfa] bg-[#f6faff] px-3 py-2.5">
              <p className="text-[11px] leading-relaxed text-[#73777e]">
                {bn
                  ? 'এই প্লট টুইন একটি মডেলকৃত অবস্থা — মাটি পরীক্ষা নয়, আইনি সীমানা নয়, গ্যারান্টি নয়। বীজ, সার বা সেচের সিদ্ধান্তের আগে সম্প্রসারণ কর্মকর্তার সাথে যাচাই করুন।'
                  : 'This Plot Twin is a modeled state — not a soil probe, not a legal boundary, not a guarantee. Validate with an extension officer before seed, fertiliser or irrigation decisions.'}
              </p>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
};
