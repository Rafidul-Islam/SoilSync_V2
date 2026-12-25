import React from 'react';
import { CornerBrackets } from './CornerBrackets';
import { ScanlineOverlay } from './ScanlineOverlay';

export const HudPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
  scan?: boolean;
}> = ({ children, className = '', padded = true, scan = true }) => (
  <div className={`relative overflow-hidden hud-glass ${className}`}>
    <CornerBrackets />
    {scan && <ScanlineOverlay />}
    <div className={`relative z-20 ${padded ? 'p-3 sm:p-4' : ''}`}>{children}</div>
  </div>
);
