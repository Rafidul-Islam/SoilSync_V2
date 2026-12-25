import React, { useState } from 'react';
import { Lang } from '../../types';
import { NASA_GLOSSARY } from '../../data/nasaFusedTelemetry';

export const DecoderTooltip: React.FC<{
  term: keyof typeof NASA_GLOSSARY | string;
  lang: Lang;
  children?: React.ReactNode;
}> = ({ term, lang, children }) => {
  const [open, setOpen] = useState(false);
  const matchedKey =
    Object.keys(NASA_GLOSSARY).find(
      (k) => k.toLowerCase() === String(term).toLowerCase(),
    ) ?? 'NDVI';
  const entry = NASA_GLOSSARY[term] ?? NASA_GLOSSARY[matchedKey] ?? NASA_GLOSSARY.NDVI;
  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        className="focus-hud inline-flex items-center gap-1 rounded-sm border border-cyan-400/40 bg-cyan-400/10 px-1.5 py-0.5 font-mono-hud text-[10px] uppercase tracking-wider text-cyan-300 hover:bg-cyan-400/20"
        aria-expanded={open}
        aria-label={lang === 'bn' ? `${entry.term} সরল বাংলা` : `Plain English: ${entry.term}`}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
      >
        {children ?? entry.term}
        <span className="text-[9px] text-emerald-400">i</span>
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute left-0 top-7 z-40 w-64 border border-cyan-400/40 bg-slate-950/95 p-3 text-left shadow-[0_0_24px_rgba(0,240,255,0.18)]"
        >
          <p className="font-hud text-[10px] tracking-[0.18em] text-cyan-300">{entry.term}</p>
          <p className="mt-1 font-plain text-xs leading-relaxed text-slate-100">{entry.plain[lang]}</p>
          <p className="mt-2 font-mono-hud text-[10px] leading-relaxed text-slate-400">{entry.science[lang]}</p>
        </span>
      )}
    </span>
  );
};
