import React, { useState } from 'react';
import { Lang, Localized } from '../types';

export function tr(lang: Lang, value: Localized): string {
  return value[lang];
}

export const InfoTip: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex align-middle">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#c3c6ce] bg-white text-[11px] font-bold text-[#43474d] hover:border-[#006a69] hover:text-[#006a69]"
      >
        i
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute left-0 top-7 z-30 w-64 rounded-xl border border-[#d8ebfa] bg-white p-3 text-left text-xs font-medium leading-relaxed text-[#43474d] shadow-xl"
        >
          {children}
        </span>
      )}
    </span>
  );
};

export const Pill: React.FC<{
  children: React.ReactNode;
  tone?: 'teal' | 'mint' | 'amber' | 'red' | 'navy' | 'neutral';
  className?: string;
}> = ({ children, tone = 'neutral', className = '' }) => {
  const tones = {
    teal: 'bg-[#006a69] text-white',
    mint: 'bg-[#98f2f0]/50 text-[#00504f]',
    amber: 'bg-[#ffdead] text-[#3c2700]',
    red: 'bg-[#ffdad6] text-[#93000a]',
    navy: 'bg-[#0b2c4a] text-white',
    neutral: 'bg-[#eaf5ff] text-[#43474d]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold leading-tight ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const SectionHeading: React.FC<{
  eyebrow?: string;
  title: string;
  sub?: string;
  action?: React.ReactNode;
}> = ({ eyebrow, title, sub, action }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0">
      {eyebrow && (
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#006a69]">
          {eyebrow}
        </p>
      )}
      <h2 className="mt-1 text-xl font-bold leading-tight tracking-tight text-[#00172d] sm:text-2xl">
        {title}
      </h2>
      {sub && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#43474d]">{sub}</p>}
    </div>
    {action}
  </div>
);

export const MetricBar: React.FC<{
  value: number;
  max?: number;
  color?: string;
  inverse?: boolean;
  label?: string;
  valueLabel?: string;
}> = ({ value, max = 100, color = '#006a69', inverse = false, label, valueLabel }) => {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="space-y-1">
      {(label || valueLabel) && (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          {label && <span className="font-semibold text-[#43474d]">{label}</span>}
          {valueLabel && <span className="font-bold text-[#00172d]">{valueLabel}</span>}
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full bg-[#d8ebfa]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${inverse ? 100 - pct : pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
};

export const RiskBadge: React.FC<{ value: number; lang: Lang }> = ({ value, lang }) => {
  const high = value >= 70;
  const medium = value >= 45;
  return (
    <Pill tone={high ? 'red' : medium ? 'amber' : 'mint'}>
      {high
        ? lang === 'bn'
          ? 'উচ্চ ঝুঁকি'
          : 'High risk'
        : medium
          ? lang === 'bn'
            ? 'মাঝারি ঝুঁকি'
            : 'Moderate risk'
          : lang === 'bn'
            ? 'কম ঝুঁকি'
            : 'Lower risk'}
    </Pill>
  );
};

export const EmptyHint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-xl border border-dashed border-[#c3c6ce] bg-[#f6faff] p-3 text-xs text-[#43474d]">
    {children}
  </p>
);

export const StatCard: React.FC<{
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  tone?: 'normal' | 'good' | 'warn' | 'bad';
}> = ({ label, value, unit, hint, tone = 'normal' }) => {
  const color =
    tone === 'good'
      ? 'text-[#006a69]'
      : tone === 'warn'
        ? 'text-[#8a5a00]'
        : tone === 'bad'
          ? 'text-[#ba1a1a]'
          : 'text-[#00172d]';
  return (
    <div className="rounded-xl border border-[#d8ebfa] bg-white p-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#43474d]">{label}</p>
      <p className={`mt-1 text-lg font-extrabold leading-none ${color}`}>
        {value}
        {unit && <span className="ml-0.5 text-[11px] font-semibold text-[#43474d]">{unit}</span>}
      </p>
      {hint && <p className="mt-1 text-[10px] leading-snug text-[#73777e]">{hint}</p>}
    </div>
  );
};
