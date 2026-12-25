import React from 'react';
import type { AppTab, Lang, Localized } from '../types';
import { EXPERT_TABS } from '../navigation';
import { Pill, tr } from './ui';

interface ExpertHubProps {
  lang: Lang;
  onOpen: (tab: AppTab) => void;
  onOpenHud: () => void;
}

const DATA_ROWS: { source: string; what: Localized; status: 'live' | 'sample' | 'curated'; usedIn: Localized }[] = [
  { source: 'Open-Meteo', what: { en: '14-day forecast: rain, temperature, wind, sunshine', bn: '১৪ দিনের পূর্বাভাস: বৃষ্টি, তাপ, বাতাস, রোদ' }, status: 'live', usedIn: { en: 'Today, Check', bn: 'আজ, যাচাই' } },
  { source: 'NASA POWER 2001–2020', what: { en: 'Climate normal for rainfall anomaly', bn: 'বৃষ্টির অস্বাভাবিকতা মাপার জলবায়ু গড়' }, status: 'live', usedIn: { en: 'Today, Check, Plot twin', bn: 'আজ, যাচাই, প্লট টুইন' } },
  { source: 'ISRIC SoilGrids', what: { en: 'Soil texture, organic carbon, pH', bn: 'মাটির গঠন, জৈব কার্বন, pH' }, status: 'live', usedIn: { en: 'Plot twin', bn: 'প্লট টুইন' } },
  { source: 'Knowledge pack (RAG)', what: { en: '35 cited chunks: BRRI, BARI, BINA, IRRI, ICRISAT, FAO, DAE', bn: '৩৫টি উৎসসহ তথ্য: BRRI, BARI, BINA, IRRI, ICRISAT, FAO, DAE' }, status: 'curated', usedIn: { en: 'Every recommendation', bn: 'প্রতিটি পরামর্শ' } },
  { source: 'SMAP · ECOSTRESS · Landsat · GPM · SRTM', what: { en: 'Representative 2019–2025 field series for 4 Barind plots', bn: '৪টি বরেন্দ্র জমির ২০১৯–২০২৫ প্রতিনিধিত্বমূলক নমুনা' }, status: 'sample', usedIn: { en: 'Map, Rotation analysis', bn: 'মানচিত্র, চক্র বিশ্লেষণ' } },
];

const STATUS_PILL: Record<'live' | 'sample' | 'curated', { tone: 'teal' | 'amber' | 'mint'; label: Localized }> = {
  live: { tone: 'teal', label: { en: 'Live', bn: 'লাইভ' } },
  sample: { tone: 'amber', label: { en: 'Sample', bn: 'নমুনা' } },
  curated: { tone: 'mint', label: { en: 'Cited', bn: 'উৎসসহ' } },
};

export const ExpertHub: React.FC<ExpertHubProps> = ({ lang, onOpen, onOpenHud }) => {
  const bn = lang === 'bn';
  return (
    <div className="space-y-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#006a69]">{bn ? 'বিশেষজ্ঞ' : 'Expert view'}</p>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight text-[#00172d]">
          {bn ? 'কৃষি কর্মকর্তা, গবেষক ও বিচারকদের জন্য' : 'For extension officers, researchers and judges'}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-[#43474d]">
          {bn
            ? 'কৃষকের স্ক্রিনে শুধু পরামর্শ থাকে। এখানে তার পেছনের সব ডেটা, মডেল ও পদ্ধতি।'
            : 'The farmer screens show only the advice. Here is all the data, models and method behind it.'}
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        {EXPERT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onOpen(t.id)}
            className="flex min-h-[88px] items-start gap-3 rounded-2xl border border-[#d8ebfa] bg-white p-4 text-left hover:border-[#006a69]"
          >
            <span className="material-symbols-outlined text-[26px] text-[#006a69]" aria-hidden>{t.icon}</span>
            <span>
              <span className="block text-base font-bold text-[#00172d]">{tr(lang, t.label)}</span>
              {t.description && <span className="mt-0.5 block text-xs leading-relaxed text-[#43474d]">{tr(lang, t.description)}</span>}
            </span>
          </button>
        ))}
        <button
          type="button"
          onClick={onOpenHud}
          className="flex min-h-[88px] items-start gap-3 rounded-2xl border border-[#00172d] bg-[#00172d] p-4 text-left text-white"
        >
          <span className="material-symbols-outlined text-[26px] text-[#98f2f0]" aria-hidden>satellite_alt</span>
          <span>
            <span className="block text-base font-bold">{bn ? 'NASA ডেটা কমান্ড সেন্টার' : 'NASA data command center'}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-[#cfe6ff]">
              {bn ? 'স্পেকট্রাল স্তর, টেলিমেট্রি ও ভয়েস সহকারী (নমুনা ডেটা)।' : 'Spectral layers, telemetry and voice assistant (sample data).'}
            </span>
          </span>
        </button>
      </div>

      <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4" aria-labelledby="data-title">
        <h2 id="data-title" className="text-base font-bold text-[#00172d]">{bn ? 'কোন ডেটা লাইভ, কোনটা নমুনা' : 'Which data is live, which is sample'}</h2>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="bg-[#eaf5ff] text-[#00172d]">
              <tr>
                <th className="p-2">{bn ? 'উৎস' : 'Source'}</th>
                <th className="p-2">{bn ? 'কী দেয়' : 'Provides'}</th>
                <th className="p-2">{bn ? 'অবস্থা' : 'Status'}</th>
                <th className="p-2">{bn ? 'কোথায়' : 'Used in'}</th>
              </tr>
            </thead>
            <tbody>
              {DATA_ROWS.map((r) => (
                <tr key={r.source} className="border-t border-[#eaf5ff] align-top">
                  <td className="p-2 font-bold text-[#00172d]">{r.source}</td>
                  <td className="p-2 text-[#43474d]">{tr(lang, r.what)}</td>
                  <td className="p-2"><Pill tone={STATUS_PILL[r.status].tone}>{tr(lang, STATUS_PILL[r.status].label)}</Pill></td>
                  <td className="p-2 text-[#43474d]">{tr(lang, r.usedIn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-[#73777e]">
          {bn
            ? 'নিয়ম সিদ্ধান্ত নেয়, ভাষা মডেল শুধু ব্যাখ্যা করে। প্রতিটি সীমা জ্ঞানভান্ডারের উৎসে বাঁধা; দলের নিজস্ব সীমা "team cut-off" হিসেবে চিহ্নিত।'
            : 'Rules decide, language models only explain. Every threshold is tied to a cited source; team-set cut-offs are labelled "team cut-off".'}
        </p>
      </section>
    </div>
  );
};
