import React, { useEffect, useMemo, useState } from 'react';
import { Lang } from '../../types';
import { TelemetryLog } from '../../data/nasaFusedTelemetry';
import { HudPanel } from './HudPanel';

const TONES: Record<TelemetryLog['tone'], string> = {
  arc: 'text-cyan-300',
  bio: 'text-emerald-400',
  flare: 'text-amber-400',
  alert: 'text-red-400',
};

export const TelemetryTerminal: React.FC<{
  lang: Lang;
  logs: TelemetryLog[];
  collapsed: boolean;
  onToggle: () => void;
}> = ({ lang, logs, collapsed, onToggle }) => {
  const [shown, setShown] = useState(0);
  const signature = useMemo(() => logs.map((l) => l.id + l.text.en).join('|'), [logs]);

  useEffect(() => {
    setShown(0);
    const id = window.setInterval(() => {
      setShown((n) => {
        if (n >= logs.length) {
          window.clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, 220);
    return () => window.clearInterval(id);
  }, [signature, logs.length]);

  return (
    <HudPanel className="w-full" padded={false}>
      <button
        type="button"
        onClick={onToggle}
        className="focus-hud flex w-full items-center justify-between border-b border-cyan-500/60 px-3 py-2 text-left"
      >
        <span className="font-hud text-[10px] tracking-[0.28em] text-cyan-300">
          JARVIS // DATA FUSION TERMINAL
        </span>
        <span className="font-mono-hud text-[10px] text-slate-300">
          {collapsed
            ? lang === 'bn'
              ? 'খুলুন'
              : 'EXPAND'
            : lang === 'bn'
              ? 'গোপন'
              : 'STOW'}
        </span>
      </button>
      {!collapsed && (
        <div className="hud-scrollbar max-h-44 space-y-1.5 overflow-y-auto px-3 py-2 font-mono-hud text-[11px] leading-relaxed sm:max-h-52">
          {logs.slice(0, shown).map((log) => (
            <p key={log.id} className="text-slate-300">
              <span className={`${TONES[log.tone]} tracking-wide`}>[{log.tag}]</span>{' '}
              {log.text[lang]}
              <span className="ml-0.5 inline-block w-1.5 animate-pulse bg-cyan-400 align-middle" style={{ height: '0.85em' }} />
            </p>
          ))}
        </div>
      )}
    </HudPanel>
  );
};
