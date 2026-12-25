import React from 'react';
import type { DataStatus, Lang } from '../types';
import { tr } from './ui';

const STATUS_CONFIG: Record<
  DataStatus,
  {
    label: { en: string; bn: string };
    bg: string;
    text: string;
    dot: string;
  }
> = {
  live: {
    label: { en: 'LIVE', bn: 'লাইভ' },
    bg: 'bg-emerald-100',
    text: 'text-emerald-800',
    dot: 'bg-emerald-500',
  },
  cached: {
    label: { en: 'CACHED', bn: 'ক্যাশে' },
    bg: 'bg-blue-100',
    text: 'text-blue-800',
    dot: 'bg-blue-500',
  },
  sample: {
    label: { en: 'SAMPLE', bn: 'নমুনা' },
    bg: 'bg-amber-100',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  modeled: {
    label: { en: 'MODELED', bn: 'মডেলকৃত' },
    bg: 'bg-purple-100',
    text: 'text-purple-800',
    dot: 'bg-purple-500',
  },
  missing: {
    label: { en: 'MISSING', bn: 'অনুপস্থিত' },
    bg: 'bg-red-100',
    text: 'text-red-800',
    dot: 'bg-red-500',
  },
  planned: {
    label: { en: 'PLANNED', bn: 'পরিকল্পিত' },
    bg: 'bg-gray-100',
    text: 'text-gray-600',
    dot: 'bg-gray-400',
  },
};

interface SourceStatusProps {
  status: DataStatus;
  lang: Lang;
  className?: string;
}

export const SourceStatus: React.FC<SourceStatusProps> = ({ status, lang, className = '' }) => {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG['missing'];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold leading-tight ${cfg.bg} ${cfg.text} ${className}`}
    >
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {tr(lang, cfg.label)}
    </span>
  );
};
