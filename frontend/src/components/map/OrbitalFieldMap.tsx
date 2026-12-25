/**
 * OrbitalFieldMap — Cinematic JARVIS Tactical Field HUD
 *
 * Pure SVG + CSS — zero new npm dependencies.
 * Features:
 *  • CSS perspective 3D tilt (pitch ≈ 52°) with 2D/3D camera toggle
 *  • Animated radar sweep, concentric range rings (500m / 1km / 2km)
 *  • Sector polygons with glowing neon-cyan borders + filled vulnerability zones
 *  • 3D-extruded hexagonal telemetry columns (CSS clip-path, animated height)
 *  • Reactive layer palettes: SMAP / ECOSTRESS / NDVI / SRTM
 *  • Climate-slider reactive: temperature raises thermal column heights + shifts to amber/crimson
 *  • Live LAT / LON / metric readout corner overlays
 *  • Hover-locked sector reticle with glassmorphic callout + diagonal SVG leader line
 *  • ORBITAL LOCK pulsing status badge
 *  • Bottom timeline scrubber (JAN→DEC) with bare-field window highlight + PLAY button
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Lang, MapPoint, MonthlyObservation, SampleField, VulnerabilityType } from '../../types';
import { layerIntensity, SpectralLayer, zoneCallout } from '../../data/nasaFusedTelemetry';
import { MONTH_LABELS } from '../../data/sampleFields';
import { CornerBrackets } from '../hud/CornerBrackets';
import { ScanlineOverlay } from '../hud/ScanlineOverlay';

// ─── Types ──────────────────────────────────────────────────────────────────

interface Props {
  lang: Lang;
  field: SampleField;
  month: MonthlyObservation;
  layers: Record<SpectralLayer, boolean>;
  stressBoost?: number;
  /** Full year series so the timelapse scrubber can walk months */
  yearSeries?: MonthlyObservation[];
  /** Called when user scrubs/plays to a different month */
  onMonthChange?: (month: number) => void;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ZONE_COLOR: Record<VulnerabilityType, string> = {
  moisture: '#00F0FF',
  heat:     '#F59E0B',
  erosion:  '#EF4444',
  frost:    '#38bdf8',
};

/** Sub-sectors that ring the main field boundary (descriptive tactical labels) */
const SECTOR_LABELS: { id: string; label: { en: string; bn: string } }[] = [
  { id: 'north-ridge', label: { en: 'North Ridge',   bn: 'উত্তর রিজ'      } },
  { id: 'creek-bottom',label: { en: 'Creek Bottom',  bn: 'ক্রিক তলদেশ'   } },
  { id: 'west-loam',   label: { en: 'West Loam',     bn: 'পশ্চিম দোআঁশ'  } },
  { id: 'south-terr',  label: { en: 'South Terrace', bn: 'দক্ষিণ সোপান'  } },
];

/** Pre-computed hex grid seed positions (column of hexes overlaid on the field) */
const HEX_GRID = Array.from({ length: 24 }, (_, i) => ({
  cx: 20 + (i % 6) * 11,
  cy: 22 + Math.floor(i / 6) * 14 + ((i % 2) * 7),
  r: 5,
}));

const MONTHS = MONTH_LABELS;

// ─── Pure helpers ─────────────────────────────────────────────────────────────

function poly(points: MapPoint[]) {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function centroid(points: MapPoint[]): MapPoint {
  const n = points.length || 1;
  return {
    x: points.reduce((s, p) => s + p.x, 0) / n,
    y: points.reduce((s, p) => s + p.y, 0) / n,
  };
}

function hexPath(cx: number, cy: number, r: number): string {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${pts.join('L')}Z`;
}

/** Determine the dominant layer for color palette selection */
function activePalette(layers: Record<SpectralLayer, boolean>): SpectralLayer {
  if (layers.smap) return 'smap';
  if (layers.ecostress) return 'ecostress';
  if (layers.ndvi) return 'ndvi';
  return 'srtm';
}

/** Layer-specific hex fill color based on intensity 0–1 */
function hexColor(layer: SpectralLayer, intensity: number, tempDelta: number): string {
  const t = Math.min(1, intensity + tempDelta * 0.18);
  if (layer === 'smap') {
    // Deep cobalt → arc-cyan
    const r = Math.round(2  + t * 0  );
    const g = Math.round(132 + t * 108);
    const b = Math.round(199 + t * 56 );
    return `rgb(${r},${g},${b})`;
  }
  if (layer === 'ecostress') {
    // emerald → amber → crimson
    if (t < 0.5) {
      const f = t * 2;
      const r = Math.round(16  + f * 229);
      const g = Math.round(185 - f * 27 );
      const b = Math.round(129 - f * 118);
      return `rgb(${r},${g},${b})`;
    }
    const f = (t - 0.5) * 2;
    const r = Math.round(245 + f * 10 );
    const g = Math.round(158 - f * 158);
    const b = Math.round(11  - f * 11  );
    return `rgb(${r},${g},${b})`;
  }
  if (layer === 'ndvi') {
    // ochre bare → bio-matrix emerald
    const r = Math.round(217 - t * 201);
    const g = Math.round(119 + t * 66 );
    const b = Math.round(6   + t * 123);
    return `rgb(${r},${g},${b})`;
  }
  // srtm — white/grey erosion risk
  const v = Math.round(100 + t * 148);
  return `rgb(${v},${v},${v})`;
}

/** Bare-soil months (NDVI < 0.30) for a year series */
function bareMonthSet(series: MonthlyObservation[]): Set<number> {
  const s = new Set<number>();
  series.forEach((o) => { if (o.ndvi < 0.3) s.add(o.month); });
  return s;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const OrbitalFieldMap: React.FC<Props> = ({
  lang,
  field,
  month,
  layers,
  stressBoost = 1,
  yearSeries = [],
  onMonthChange,
}) => {
  const uid = useId().replace(/:/g, '');
  const clip = `clip-${uid}`;

  // Camera mode: '3d' = pitched perspective, '2d' = flat top-down
  const [camMode, setCamMode] = useState<'3d' | '2d'>('3d');
  // Hovered sector id
  const [hoverId, setHoverId] = useState<string | null>(null);
  // Locked (clicked) sector id — clicking toggles lock
  const [lockedId, setLockedId] = useState<string | null>(null);
  // Mouse position for live LAT/LON readout
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  // Timelapse play state
  const [playing, setPlaying] = useState(false);
  const playRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Currently scrubbed month (driven by external month prop but overrideable locally)
  const [scrubMonth, setScrubMonth] = useState(month.month);

  // Keep scrubMonth in sync when parent changes month
  useEffect(() => { setScrubMonth(month.month); }, [month.month]);

  // Timelapse: advance month on interval
  useEffect(() => {
    if (playing) {
      playRef.current = setInterval(() => {
        setScrubMonth((m) => {
          const next = m >= 12 ? 1 : m + 1;
          onMonthChange?.(next);
          return next;
        });
      }, 650);
    } else {
      if (playRef.current) clearInterval(playRef.current);
    }
    return () => { if (playRef.current) clearInterval(playRef.current); };
  }, [playing, onMonthChange]);

  const palette = activePalette(layers);
  const tempDelta = (stressBoost - 1) * 2; // approx scalar for color shift

  // Intensities from the fused telemetry
  const smapI  = layerIntensity('smap',      month, field, stressBoost);
  const ecoI   = layerIntensity('ecostress', month, field, stressBoost);
  const ndviI  = layerIntensity('ndvi',      month, field, stressBoost);
  const srtmI  = layerIntensity('srtm',      month, field, stressBoost);

  // Active intensity for hex columns (heat = more extension)
  const activeI = palette === 'smap' ? smapI
                : palette === 'ecostress' ? ecoI
                : palette === 'ndvi' ? ndviI
                : srtmI;

  // Bare months for timeline highlight
  const bareMonths = useMemo(() => bareMonthSet(yearSeries), [yearSeries]);

  // Active zone (hover takes priority over lock)
  const activeZoneId = hoverId ?? lockedId;
  const activeZone = field.zones.find((z) => z.id === activeZoneId);
  const activePin  = activeZone ? centroid(activeZone.points) : null;

  // Pseudo-LAT/LON from cursor position (0–100 SVG space → offset around field center)
  const pseudoLat = cursor
    ? (field.lat + (50 - cursor.y) * 0.0012).toFixed(5)
    : field.lat.toFixed(5);
  const pseudoLng = cursor
    ? (field.lng + (cursor.x - 50) * 0.0012).toFixed(5)
    : field.lng.toFixed(5);
  const pseudoElev = cursor
    ? Math.round(28 + field.slopePct * (cursor.y / 100) * 3)
    : 28;

  // Handle SVG mouse move
  const svgRef = useRef<SVGSVGElement>(null);
  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCursor({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  }, []);

  // ─── 3D perspective style ────────────────────────────────────────────────
  const perspectiveStyle: React.CSSProperties =
    camMode === '3d'
      ? {
          perspective: '600px',
          perspectiveOrigin: '50% 100%',
        }
      : {};

  const tiltStyle: React.CSSProperties =
    camMode === '3d'
      ? {
          transform: 'rotateX(42deg) rotateZ(-6deg) scale(1.22)',
          transformOrigin: '50% 80%',
          transformStyle: 'preserve-3d',
        }
      : {};

  // ─── Contour lines (SRTM) ────────────────────────────────────────────────
  const contourPaths = useMemo(() => [
    'M8 72 Q 25 68 42 71 T 72 69 T 92 72',
    'M8 61 Q 28 56 46 59 T 76 57 T 92 60',
    'M10 50 Q 30 45 50 48 T 80 46 T 92 50',
    'M12 39 Q 33 34 52 37 T 82 36 T 92 40',
    'M14 28 Q 36 23 54 26 T 84 25 T 92 29',
  ], []);

  return (
    <div className="relative h-full min-h-[380px] select-none overflow-hidden bg-[#030712]">

      {/* ── Camera toggle button ── */}
      <button
        type="button"
        onClick={() => setCamMode((m) => m === '3d' ? '2d' : '3d')}
        className="absolute right-3 top-3 z-50 flex items-center gap-1 border border-cyan-400/50 bg-[#030712]/80 px-2 py-1 font-hud text-[9px] tracking-widest text-cyan-300 backdrop-blur hover:bg-cyan-400/10 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
        aria-label="Toggle camera mode"
      >
        <span className="material-symbols-outlined text-[13px]">
          {camMode === '3d' ? 'crop_square' : 'view_in_ar'}
        </span>
        {camMode === '3d' ? '2D TOP-DOWN' : '3D TACTICAL'}
      </button>

      {/* ── ORBITAL LOCK badge ── */}
      <div className="absolute left-3 top-3 z-50 flex items-center gap-1.5 font-hud text-[9px] tracking-widest text-emerald-400">
        <span
          className="inline-block h-2 w-2 rounded-full bg-emerald-400"
          style={{ animation: 'arc-pulse 2.6s ease-in-out infinite' }}
        />
        ORBITAL LOCK: ACTIVE
      </div>

      {/* ── Perspective wrapper ── */}
      <div
        style={perspectiveStyle}
        className="absolute inset-0 transition-all duration-700"
      >
        <div style={tiltStyle} className="absolute inset-0 transition-all duration-700">
          {/* ── SVG Field Map ── */}
          <svg
            ref={svgRef}
            viewBox="0 0 100 100"
            className="h-full w-full"
            role="img"
            aria-label={`Orbital field tactical map — ${field.name[lang]}`}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setCursor(null)}
          >
            <defs>
              {/* Field clip */}
              <clipPath id={clip}>
                <polygon points={poly(field.boundary)} />
              </clipPath>

              {/* Terrain gradient */}
              <radialGradient id={`terrain-${uid}`} cx="38%" cy="30%" r="72%">
                <stop offset="0%"   stopColor="#0d2235" />
                <stop offset="45%"  stopColor="#091628" />
                <stop offset="100%" stopColor="#030712" />
              </radialGradient>

              {/* Radar sweep gradient */}
              <linearGradient id={`radar-${uid}`} x1="50%" y1="50%" x2="85%" y2="8%">
                <stop offset="0%"   stopColor="rgba(0,240,255,0)" />
                <stop offset="60%"  stopColor="rgba(0,240,255,0.08)" />
                <stop offset="100%" stopColor="rgba(0,240,255,0.55)" />
              </linearGradient>

              {/* Glow filter for field boundary */}
              <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur in="SourceGraphic" stdDeviation="0.6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Background terrain */}
            <rect width="100" height="100" fill={`url(#terrain-${uid})`} />

            {/* Grid lines */}
            {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((v) => (
              <g key={v}>
                <line x1={v} y1="0" x2={v} y2="100" stroke="rgba(0,240,255,0.045)" strokeWidth="0.18" />
                <line x1="0" y1={v} x2="100" y2={v} stroke="rgba(0,240,255,0.045)" strokeWidth="0.18" />
              </g>
            ))}
            {/* Bold crosshair */}
            <line x1="50" y1="0"  x2="50"  y2="100" stroke="rgba(0,240,255,0.22)" strokeWidth="0.22" />
            <line x1="0"  y1="50" x2="100" y2="50"  stroke="rgba(0,240,255,0.22)" strokeWidth="0.22" />

            {/* ── Range rings (500m / 1km / 2km) ─ centred on field centroid ── */}
            {(() => {
              const fc = centroid(field.boundary);
              return [12, 22, 36].map((r, i) => (
                <g key={r}>
                  <circle
                    cx={fc.x} cy={fc.y} r={r}
                    fill="none"
                    stroke="rgba(0,240,255,0.14)"
                    strokeWidth="0.25"
                    strokeDasharray="1.2 2"
                  />
                  <text
                    x={fc.x + r + 0.8}
                    y={fc.y}
                    fill="rgba(0,240,255,0.5)"
                    fontSize="2"
                    fontFamily="'Share Tech Mono', monospace"
                    dominantBaseline="middle"
                  >
                    {['500m', '1km', '2km'][i]}
                  </text>
                </g>
              ));
            })()}

            {/* ── SRTM contour lines ── */}
            {layers.srtm && contourPaths.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={`rgba(248,250,252,${0.07 + srtmI * 0.22})`}
                strokeWidth="0.3"
              />
            ))}

            {/* ── NDVI vegetation fill ── */}
            {layers.ndvi && (
              <polygon
                points={poly(field.boundary)}
                clipPath={`url(#${clip})`}
                fill={`rgba(16,185,129,${0.09 + ndviI * 0.3})`}
              />
            )}

            {/* ── Hex telemetry columns (3D-extruded look via stacked hexes) ── */}
            {(layers.smap || layers.ecostress || layers.ndvi) &&
              HEX_GRID.map((h, i) => {
                const inside = isPointInPoly(h.cx, h.cy, field.boundary);
                if (!inside) return null;
                // Per-hex intensity variation for organic look
                const jitter = ((i * 7919) % 100) / 100;
                const eff = Math.min(1, activeI * (0.6 + jitter * 0.4));
                const col = hexColor(palette, eff, tempDelta);
                // Height proxy: render 1-3 stacked hex layers
                const levels = Math.max(1, Math.round(1 + eff * 2 + tempDelta * 0.4));
                return (
                  <g key={i} clipPath={`url(#${clip})`}>
                    {Array.from({ length: levels }, (_, li) => {
                      const shrink = h.r * (0.98 - li * 0.08);
                      const offset = li * -0.5;
                      return (
                        <path
                          key={li}
                          d={hexPath(h.cx, h.cy + offset, shrink)}
                          fill={col}
                          fillOpacity={0.18 + eff * 0.28 - li * 0.06}
                          stroke={col}
                          strokeOpacity={0.6 - li * 0.15}
                          strokeWidth={li === 0 ? 0.25 : 0.15}
                        />
                      );
                    })}
                  </g>
                );
              })}

            {/* ── ECOSTRESS heat zones ── */}
            {layers.ecostress &&
              field.zones.filter((z) => z.type === 'heat').map((z) => (
                <polygon
                  key={z.id}
                  points={poly(z.points)}
                  clipPath={`url(#${clip})`}
                  fill={`rgba(245,158,11,${0.1 + ecoI * 0.45})`}
                  stroke="rgba(245,158,11,0.4)"
                  strokeWidth="0.3"
                />
              ))}

            {/* ── SMAP moisture zones ── */}
            {layers.smap &&
              field.zones.filter((z) => z.type === 'moisture').map((z) => (
                <polygon
                  key={z.id}
                  points={poly(z.points)}
                  clipPath={`url(#${clip})`}
                  fill={`rgba(0,240,255,${0.1 + smapI * 0.4})`}
                  stroke="rgba(0,240,255,0.4)"
                  strokeWidth="0.3"
                  style={{ animation: 'pulse-ring 2.4s ease-out infinite' }}
                />
              ))}

            {/* ── Main field boundary (glowing cyan) ── */}
            <polygon
              points={poly(field.boundary)}
              fill="none"
              stroke="#00F0FF"
              strokeWidth="0.65"
              filter={`url(#glow-${uid})`}
              opacity={0.95}
            />
            {/* Inner fill */}
            <polygon
              points={poly(field.boundary)}
              fill="rgba(0,240,255,0.04)"
            />

            {/* ── Sector label overlays (tactical text near corners) ── */}
            {SECTOR_LABELS.map((s, i) => {
              const bd = field.boundary;
              // Place each label near a boundary vertex
              const vertex = bd[i % bd.length];
              const cx2 = centroid(field.boundary);
              // Nudge outward from centroid for readability
              const nx = vertex.x + (vertex.x - cx2.x) * 0.18;
              const ny = vertex.y + (vertex.y - cx2.y) * 0.18;
              return (
                <text
                  key={s.id}
                  x={Math.min(95, Math.max(5, nx))}
                  y={Math.min(95, Math.max(5, ny))}
                  fill="rgba(0,240,255,0.55)"
                  fontSize="2.1"
                  fontFamily="'Orbitron','Share Tech Mono',monospace"
                  textAnchor="middle"
                >
                  {s.label[lang]}
                </text>
              );
            })}

            {/* ── Vulnerability zone dots + reticles ── */}
            {field.zones.map((zone) => {
              const c = centroid(zone.points);
              const isActive = zone.id === activeZoneId;
              return (
                <g
                  key={zone.id}
                  onMouseEnter={() => setHoverId(zone.id)}
                  onMouseLeave={() => setHoverId(null)}
                  onClick={() => setLockedId((prev) => prev === zone.id ? null : zone.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {/* Pulsing outer ring */}
                  <circle
                    cx={c.x} cy={c.y} r={5}
                    fill="none"
                    stroke={ZONE_COLOR[zone.type]}
                    strokeWidth="0.3"
                    style={{ animation: 'pulse-ring 2.4s ease-out infinite', transformOrigin: `${c.x}px ${c.y}px` }}
                  />
                  {/* Inner dot */}
                  <circle
                    cx={c.x} cy={c.y} r={isActive ? 2.8 : 2}
                    fill={ZONE_COLOR[zone.type]}
                    opacity={0.95}
                  />
                  {/* Lock cross when active */}
                  {isActive && (
                    <>
                      <line x1={c.x - 4} y1={c.y} x2={c.x + 4} y2={c.y} stroke={ZONE_COLOR[zone.type]} strokeWidth="0.3" />
                      <line x1={c.x} y1={c.y - 4} x2={c.x} y2={c.y + 4} stroke={ZONE_COLOR[zone.type]} strokeWidth="0.3" />
                      <circle cx={c.x} cy={c.y} r={7} fill="none" stroke={ZONE_COLOR[zone.type]} strokeWidth="0.25" strokeDasharray="1.5 1.5" />
                    </>
                  )}
                </g>
              );
            })}

            {/* ── Diagonal SVG leader line from active zone to callout ── */}
            {activeZone && activePin && (
              (() => {
                const calloutX = Math.min(70, activePin.x + 12);
                const calloutY = Math.max(8,  activePin.y - 15);
                return (
                  <line
                    x1={activePin.x} y1={activePin.y}
                    x2={calloutX} y2={calloutY}
                    stroke={ZONE_COLOR[activeZone.type]}
                    strokeWidth="0.35"
                    strokeDasharray="1.2 0.8"
                    opacity={0.8}
                  />
                );
              })()
            )}

            {/* ── Radar sweep arm ── */}
            <g
              className="radar-arm"
              style={{ transformOrigin: `${centroid(field.boundary).x}px ${centroid(field.boundary).y}px` }}
            >
              {(() => {
                const fc = centroid(field.boundary);
                return (
                  <path
                    d={`M${fc.x} ${fc.y} L${fc.x} ${fc.y - 40} A40 40 0 0 1 ${fc.x + 28} ${fc.y - 28} Z`}
                    fill={`url(#radar-${uid})`}
                  />
                );
              })()}
            </g>
          </svg>
        </div>
      </div>

      {/* ── HUD overlays (pointer-events-none, above WebGL / SVG) ── */}

      {/* Top-left: LAT / LNG / ELEV readout */}
      <div className="pointer-events-none absolute left-3 top-10 z-40 font-mono-hud text-[9px] leading-[1.6] text-cyan-300">
        <p>LAT {pseudoLat}°N</p>
        <p>LNG {pseudoLng}°E</p>
        <p>ELEV {pseudoElev} m</p>
        <p className="mt-0.5 text-slate-500">
          {month.year}.{String(month.month).padStart(2, '0')} · {field.acre} ac
        </p>
      </div>

      {/* Top-right: active metric readout */}
      <div className="pointer-events-none absolute right-3 top-10 z-40 text-right font-mono-hud text-[9px] leading-[1.6]">
        <p className="text-cyan-200">NDVI  {month.ndvi.toFixed(2)}</p>
        <p className="text-amber-300">LST   {month.lstC.toFixed(1)}°C</p>
        <p className="text-emerald-300">ESI   {month.esi.toFixed(2)}</p>
        <p className="text-sky-300">SMAP  {month.smapRoot.toFixed(2)}</p>
        <p className="text-red-400">PRCP  {month.precipMm.toFixed(0)} mm</p>
      </div>

      {/* ── Sector callout popover ── */}
      {activeZone && activePin && (
        <div
          className="pointer-events-none absolute z-50 max-w-[220px] border backdrop-blur-md"
          style={{
            left: `${Math.min(62, activePin.x + 10)}%`,
            top:  `${Math.max(5, activePin.y - 20)}%`,
            borderColor: ZONE_COLOR[activeZone.type] + 'cc',
            background: 'rgba(5, 12, 28, 0.95)',
            boxShadow: `0 0 24px ${ZONE_COLOR[activeZone.type]}44`,
          }}
        >
          {/* Colour accent bar */}
          <div className="h-0.5 w-full" style={{ background: ZONE_COLOR[activeZone.type] }} />
          <div className="p-2">
            <p
              className="font-hud text-[8px] tracking-widest"
              style={{ color: ZONE_COLOR[activeZone.type] }}
            >
              ◈ TARGET LOCKED · {activeZone.label[lang].toUpperCase()}
            </p>
            <p className="mt-1 font-mono-hud text-[9px] text-slate-200 leading-snug">
              {zoneCallout(activeZone.type, month, field, lang)}
            </p>
            {lockedId === activeZone.id && (
              <p className="mt-1 font-hud text-[8px] text-slate-500">CLICK TO UNLOCK</p>
            )}
          </div>
        </div>
      )}

      {/* ── Bottom: Timeline scrubber ── */}
      <div className="absolute bottom-0 left-0 right-0 z-50 border-t border-cyan-500/20 bg-[#030712]/90 backdrop-blur-sm">
        <div className="flex items-center gap-1 px-2 py-1.5">
          {/* Play/Pause button */}
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="flex h-6 w-6 shrink-0 items-center justify-center border border-cyan-400/50 bg-cyan-400/10 font-hud text-[10px] text-cyan-300 hover:bg-cyan-400/20 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            aria-label={playing ? 'Pause timelapse' : 'Play orbital timelapse'}
            title={playing ? 'PAUSE' : 'PLAY ORBITAL TIMELAPSE'}
          >
            <span className="material-symbols-outlined text-[14px]">
              {playing ? 'pause' : 'play_arrow'}
            </span>
          </button>

          {/* Month labels */}
          <div className="flex flex-1 items-center gap-0.5">
            {MONTHS.map((ml, i) => {
              const m = i + 1;
              const isCurrent = m === scrubMonth;
              const isBare    = bareMonths.has(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setScrubMonth(m);
                    onMonthChange?.(m);
                    setPlaying(false);
                  }}
                  className="relative flex-1 flex flex-col items-center transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
                  aria-label={`${ml[lang]} ${isBare ? '(bare field)' : ''}`}
                >
                  {/* Bare-window amber glow */}
                  {isBare && (
                    <span
                      className="absolute inset-0"
                      style={{ background: 'rgba(245,158,11,0.18)' }}
                    />
                  )}
                  {/* Active indicator bar */}
                  <span
                    className="absolute top-0 left-0 right-0 h-0.5 transition-all duration-300"
                    style={{
                      background: isCurrent ? '#00F0FF' : isBare ? '#F59E0B' : 'transparent',
                      boxShadow: isCurrent ? '0 0 6px #00F0FF' : 'none',
                    }}
                  />
                  <span
                    className="relative font-mono-hud text-[8px] leading-none py-1 transition-colors"
                    style={{ color: isCurrent ? '#00F0FF' : isBare ? '#F59E0B' : 'rgba(100,116,139,0.9)' }}
                  >
                    {ml[lang]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Year label */}
          <span className="shrink-0 font-mono-hud text-[9px] text-slate-500">
            {month.year}
          </span>
        </div>

        {/* Bare-field legend strip */}
        {bareMonths.size > 0 && (
          <p className="border-t border-cyan-500/10 px-3 py-0.5 font-mono-hud text-[8px] text-amber-400">
            ▲ BARE-FIELD VULNERABILITY WINDOW — EROSION / MOISTURE RISK ELEVATED
          </p>
        )}
      </div>

      {/* ── CornerBrackets + Scanlines (decorative, above everything) ── */}
      <CornerBrackets className="pointer-events-none absolute inset-0 z-40 h-full w-full" />
      <ScanlineOverlay />
    </div>
  );
};

// ─── Point-in-polygon (ray casting) ─────────────────────────────────────────

function isPointInPoly(px: number, py: number, poly: MapPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
