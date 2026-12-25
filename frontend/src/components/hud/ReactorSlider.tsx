import React, { useEffect, useState } from 'react';

export const ReactorSlider: React.FC<{
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  format?: (v: number) => string;
  onChange: (v: number) => void;
  accent?: string;
}> = ({ label, hint, value, min, max, step = 1, unit, format, onChange, accent = '#00F0FF' }) => {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const delta = value - start;
    if (Math.abs(delta) < 0.01) {
      setDisplay(value);
      return;
    }
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 280);
      const eased = 1 - (1 - t) ** 3;
      setDisplay(start + delta * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- animate from previous displayed value
  }, [value]);

  const shown = format ? format(display) : `${Math.round(display)}${unit ?? ''}`;
  const pct = ((value - min) / (max - min)) * 100;

  return (
    <label className="block space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-plain text-xs font-medium text-slate-200">{label}</span>
        <span className="font-mono-hud text-sm text-cyan-300" style={{ color: accent }}>
          {shown}
        </span>
      </div>
      <input
        type="range"
        className="reactor-slider focus-hud"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(90deg, ${accent} ${pct}%, rgba(148,163,184,0.25) ${pct}%)`,
        }}
        aria-label={label}
      />
      {hint && <p className="font-plain text-[10px] leading-snug text-slate-400">{hint}</p>}
    </label>
  );
};
