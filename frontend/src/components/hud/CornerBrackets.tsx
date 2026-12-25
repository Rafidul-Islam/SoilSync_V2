import React from 'react';

export const CornerBrackets: React.FC<{ className?: string; color?: string }> = ({
  className = '',
  color = 'rgba(0,240,255,0.85)',
}) => (
  <svg
    className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    viewBox="0 0 100 100"
    preserveAspectRatio="none"
    aria-hidden
  >
    <path d="M8 18 V8 H18" fill="none" stroke={color} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
    <path d="M82 8 H92 V18" fill="none" stroke={color} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
    <path d="M8 82 V92 H18" fill="none" stroke={color} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
    <path d="M82 92 H92 V82" fill="none" stroke={color} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
  </svg>
);
