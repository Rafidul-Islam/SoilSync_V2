import React from 'react';

export const ScanlineOverlay: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`scanlines absolute inset-0 z-10 opacity-40 ${className}`} aria-hidden />
);
