import React, { useState } from 'react';
import { Lang, RotationStrategy } from '../../types';
import { formatTk, formatVolume, scoreLabel } from '../../lib/rotationEngine';
import { DecoderTooltip } from './DecoderTooltip';
import { RadialGauge } from './RadialGauge';
import { CornerBrackets } from './CornerBrackets';
import { ScanlineOverlay } from './ScanlineOverlay';

const ARCHETYPE_COLOR: Record<RotationStrategy['archetype'], string> = {
  baseline: '#94a3b8',
  water: '#00F0FF',
  soil: '#10B981',
  market: '#F59E0B',
  forage: '#34d399',
};

function exportBriefing(strategy: RotationStrategy, lang: Lang) {
  const lines = [
    `SOILSYNC AGRONOMIST BRIEFING`,
    `${strategy.name.en} / ${strategy.name.bn}`,
    `Sequence: ${strategy.sequence[lang]}`,
    `Fit score: ${strategy.score} (${scoreLabel(strategy.score, lang)})`,
    '',
    'WHY SUGGESTED',
    ...strategy.explain.why.map((x) => `- ${x[lang]}`),
    '',
    'ORBITAL EVIDENCE',
    ...strategy.explain.evidence.map((x) => `- ${x[lang]}`),
    '',
    'AGRONOMIC & FINANCIAL',
    ...strategy.explain.benefits.map((x) => `- ${x[lang]}`),
    '',
    'DATA GAPS',
    ...strategy.explain.gaps.map((x) => `- ${x[lang]}`),
    '',
    'LOCAL VALIDATION CHECKLIST',
    ...strategy.explain.validation.map((x) => `- [ ] ${x[lang]}`),
    '',
    'This briefing assists — it does not replace — farmer judgment or local extension advice.',
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `soilsync-${strategy.id}-briefing.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export const HoloCard: React.FC<{
  lang: Lang;
  strategy: RotationStrategy;
  recommended: boolean;
  index: number;
}> = ({ lang, strategy, recommended, index }) => {
  const [open, setOpen] = useState(false);
  const color = ARCHETYPE_COLOR[strategy.archetype];
  const m = strategy.metrics;

  return (
    <article
      className="relative min-w-[280px] flex-1"
      style={{
        transform: open ? 'none' : `perspective(1400px) rotateY(${index === 0 ? 6 : index === 2 ? -6 : 0}deg) rotateX(4deg)`,
        transformStyle: 'preserve-3d',
        transition: 'transform 400ms ease',
      }}
    >
      <div
        className="relative overflow-hidden hud-glass h-full"
        style={{ boxShadow: `0 0 24px ${color}55, inset 0 0 30px ${color}18`, borderColor: `${color}` }}
      >
        <CornerBrackets color={color} />
        <ScanlineOverlay />
        <div className="relative z-20 flex h-full flex-col p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-hud text-[10px] tracking-[0.28em]" style={{ color }}>
                STRATEGY {String(index + 1).padStart(2, '0')}
                {recommended ? (lang === 'bn' ? ' · সহায়ক মিল' : ' · ASSISTIVE FIT') : ''}
              </p>
              <h3 className="mt-1 font-hud text-sm leading-snug text-slate-100">{strategy.name[lang]}</h3>
              <p className="mt-1 font-plain text-xs text-slate-300">{strategy.tagline[lang]}</p>
            </div>
            <RadialGauge
              value={strategy.score}
              label={lang === 'bn' ? 'মিল' : 'FIT'}
              color={color}
            />
          </div>

          <p className="mt-3 border-t border-cyan-500/60 pt-3 font-mono-hud text-[11px] text-cyan-200">
            {strategy.sequence[lang]}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Metric
              label={lang === 'bn' ? 'পানি' : 'Water'}
              value={
                strategy.kind === 'baseline'
                  ? `${m.irrigationEvents} ${lang === 'bn' ? 'সেচ' : 'irrig.'}`
                  : `${m.waterSavedPct}%`
              }
              hint={formatVolume(m.waterSavedLPerAcre || m.waterDemandLPerAcre, lang)}
            />
            <Metric
              label={lang === 'bn' ? 'মাটি' : 'Soil'}
              value={`${m.soilHealthScore}`}
              hint={lang === 'bn' ? `N +${m.nitrogenCreditKgAcre} কেজি` : `N +${m.nitrogenCreditKgAcre} kg`}
            />
            <Metric
              label={lang === 'bn' ? 'ক্ষয়' : 'Erosion'}
              value={`${m.erosionRiskScore}`}
              hint={strategy.kind === 'baseline' ? '—' : `−${m.erosionReductionPct}%`}
            />
            <Metric
              label={lang === 'bn' ? 'মার্জিন' : 'Margin'}
              value={formatTk(m.expectedMarginTkAcre, lang)}
              hint={`±${strategy.uncertainty.marginPct}%`}
            />
          </div>

          <ul className="mt-3 space-y-1 font-plain text-[11px] text-slate-300">
            {strategy.mechanisms.slice(0, 3).map((mech) => (
              <li key={mech.en} className="flex gap-2">
                <span style={{ color }}>▹</span>
                {mech[lang]}
              </li>
            ))}
          </ul>

          <button
            type="button"
            className="focus-hud mt-4 w-full border border-cyan-400/80 bg-cyan-400/15 py-2 font-hud text-[10px] tracking-[0.2em] text-cyan-100 hover:bg-cyan-400/25"
            onClick={() => setOpen((v) => !v)}
          >
            {open
              ? lang === 'bn'
                ? 'ডসিয়ার বন্ধ'
                : 'CLOSE DOSSIER'
              : lang === 'bn'
                ? 'ডায়াগনস্টিক পরিদর্শন'
                : 'INSPECT DIAGNOSTICS'}
          </button>

          {open && (
            <div className="mt-3 space-y-3 border-t border-cyan-500/60 pt-3 font-plain text-xs leading-relaxed text-slate-200">
              <Section title={lang === 'bn' ? 'কেন প্রস্তাব' : 'Why suggested'} items={strategy.explain.why} lang={lang} />
              <div>
                <p className="font-hud text-[10px] tracking-[0.2em] text-cyan-300">
                  {lang === 'bn' ? 'কক্ষপথের প্রমাণ' : 'Orbital evidence'}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <DecoderTooltip term="NDVI" lang={lang} />
                  <DecoderTooltip term="SMAP" lang={lang} />
                  <DecoderTooltip term="ESI" lang={lang} />
                  <DecoderTooltip term="GRACE" lang={lang} />
                  <DecoderTooltip term="GPM" lang={lang} />
                  <DecoderTooltip term="SRTM" lang={lang} />
                </div>
                <ul className="mt-2 space-y-1 text-slate-300">
                  {strategy.explain.evidence.map((item) => (
                    <li key={item.en}>• {item[lang]}</li>
                  ))}
                </ul>
              </div>
              <Section
                title={lang === 'bn' ? 'কৃষি ও আর্থিক সুবিধা' : 'Agronomic & financial benefits'}
                items={strategy.explain.benefits}
                lang={lang}
              />
              <Section
                title={lang === 'bn' ? 'আস্থা ও তথ্য ফাঁক' : 'Confidence & information gaps'}
                items={strategy.explain.gaps}
                lang={lang}
              />
              <Section
                title={lang === 'bn' ? 'স্থানীয় যাচাই তালিকা' : 'Human-in-the-loop checklist'}
                items={strategy.explain.validation}
                lang={lang}
              />
              <button
                type="button"
                className="focus-hud w-full border border-emerald-400/70 bg-emerald-400/15 py-2 font-hud text-[10px] tracking-[0.16em] text-emerald-200 hover:bg-emerald-400/25"
                onClick={() => exportBriefing(strategy, lang)}
              >
                {lang === 'bn' ? 'কৃষিবিদ ব্রিফিং রপ্তানি' : 'EXPORT AGRONOMIST BRIEFING'}
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

const Metric: React.FC<{ label: string; value: string; hint: string }> = ({ label, value, hint }) => (
  <div className="border border-cyan-400/50 bg-slate-900/80 px-2 py-1.5">
    <p className="font-hud text-[9px] tracking-widest text-cyan-400">{label}</p>
    <p className="font-mono-hud text-sm text-white">{value}</p>
    <p className="font-plain text-[10px] text-slate-300">{hint}</p>
  </div>
);

const Section: React.FC<{ title: string; items: { en: string; bn: string }[]; lang: Lang }> = ({
  title,
  items,
  lang,
}) => (
  <div>
    <p className="font-hud text-[10px] tracking-[0.2em] text-cyan-300">{title}</p>
    <ul className="mt-1 space-y-1 text-slate-300">
      {items.map((item) => (
        <li key={item.en}>• {item[lang]}</li>
      ))}
    </ul>
  </div>
);
