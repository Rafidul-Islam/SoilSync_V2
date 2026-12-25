import React from 'react';
import { Lang, STR } from '../i18n';
import { Logo } from './Logo';

interface LanguageGateProps {
  onPick: (l: Lang) => void;
}

export const LanguageGate: React.FC<LanguageGateProps> = ({ onPick }) => (
  <div className="relative min-h-screen overflow-hidden bg-[#f6faff] px-4 py-10 text-[#00172d]">
    <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#98f2f0]/50 blur-3xl" />
    <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-[#d8ebfa]/80 blur-3xl" />

    <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] max-w-4xl flex-col justify-center">
      <div className="grid overflow-hidden rounded-3xl border border-[#d8ebfa] bg-white shadow-xl lg:grid-cols-[1.05fr_0.95fr]">
        <div className="bg-[#00172d] p-6 text-white sm:p-8">
          <div className="flex items-center gap-3">
            <Logo size={52} />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#98f2f0]">
                {STR.bn.gateSub}
              </p>
              <p className="font-hud text-xl tracking-wide">SOILSYNC</p>
            </div>
          </div>
          <h1 className="mt-8 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            {STR.bn.gateTitle}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#acc9ee]">
            {STR.bn.gateHint}
          </p>
          <div className="mt-6 space-y-2">
            {[
              'NASA POWER · SoilGrids · Open-Meteo (live)',
              'Sentinel-2 · FAO WaPOR · CGIAR (planned)',
              'Sample 2019–2025 records, clearly labelled',
            ].map((item) => (
              <p key={item} className="flex items-center gap-2 text-[11px] font-semibold text-[#e5f2ff]">
                <span className="material-symbols-outlined text-[16px] text-[#98f2f0]">satellite_alt</span>
                {item}
              </p>
            ))}
          </div>
          <div className="mt-8 border-t border-white/10 pt-4">
            <p className="text-[10px] leading-relaxed text-[#acc9ee]">
              {STR.bn.farmSub}
              <br />
              AI Builders Congress 2026 · Arekta Team
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-center p-6 sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#006a69]">
            {STR.bn.gateHint}
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight">Choose your language</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#43474d]">
            Everything stays in your language. You can switch at any time.
          </p>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={() => onPick('bn')}
              className="group flex min-h-[74px] w-full items-center justify-between rounded-2xl border-2 border-[#006a69] bg-[#eaf5ff] px-4 text-left transition-all hover:bg-[#98f2f0]/40"
            >
              <span>
                <span className="block text-xl font-extrabold text-[#00172d]">বাংলা</span>
                <span className="mt-0.5 block text-[11px] font-semibold text-[#43474d]">
                  কৃষকের ভাষায় — প্রথমে বাংলা
                </span>
              </span>
              <span className="material-symbols-outlined text-[24px] text-[#006a69] transition-transform group-hover:translate-x-1">
                arrow_forward
              </span>
            </button>
            <button
              type="button"
              onClick={() => onPick('en')}
              className="group flex min-h-[74px] w-full items-center justify-between rounded-2xl border border-[#d8ebfa] bg-white px-4 text-left transition-all hover:border-[#006a69] hover:bg-[#f6faff]"
            >
              <span>
                <span className="block text-xl font-extrabold text-[#00172d]">English</span>
                <span className="mt-0.5 block text-[11px] font-semibold text-[#43474d]">
                  For judges, extension officers and researchers
                </span>
              </span>
              <span className="material-symbols-outlined text-[24px] text-[#006a69] transition-transform group-hover:translate-x-1">
                arrow_forward
              </span>
            </button>
          </div>

          <p className="mt-5 rounded-xl bg-[#fff7e6] p-3 text-[10px] leading-relaxed text-[#604100]">
            This tool is assistive. It tests a planned action against cited thresholds; it does not
            prescribe seed, fertiliser or irrigation. Sample values are labelled, and live sources
            are named with their timestamps.
          </p>
        </div>
      </div>
    </div>
  </div>
);
