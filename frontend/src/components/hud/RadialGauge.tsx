import React from 'react';

export const RadialGauge: React.FC<{
  value: number;
  max?: number;
  label: string;
  color?: string;
  size?: number;
}> = ({ value, max = 100, label, color = '#00F0FF', size = 86 }) => {
  const r = 34;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" className="overflow-visible" role="img" aria-label={label}>
      <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(0,240,255,0.12)" strokeWidth="6" />
      <circle
        cx="44"
        cy="44"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${c * pct} ${c}`}
        transform="rotate(-90 44 44)"
        style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: 'stroke-dasharray 0.6s ease' }}
      />
      <text x="44" y="42" textAnchor="middle" fill={color} fontFamily="Share Tech Mono" fontSize="16">
        {Math.round(value)}
      </text>
      <text x="44" y="56" textAnchor="middle" fill="#94a3b8" fontFamily="Inter" fontSize="8">
        {label}
      </text>
    </svg>
  );
};
