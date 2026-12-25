import React, { useId, useMemo } from 'react';
import { Lang, MapPoint, MonthlyObservation, SampleField, VulnerabilityType } from '../types';

export const VULNERABILITY_STYLE: Record<
  VulnerabilityType,
  { color: string; fill: string; label: { en: string; bn: string }; icon: string }
> = {
  erosion: {
    color: '#b45309',
    fill: 'rgba(180, 83, 9, 0.24)',
    label: { en: 'Erosion', bn: 'ক্ষয়' },
    icon: 'landscape',
  },
  heat: {
    color: '#ba1a1a',
    fill: 'rgba(186, 26, 26, 0.22)',
    label: { en: 'Heat / ET', bn: 'তাপ / ET' },
    icon: 'thermostat',
  },
  moisture: {
    color: '#2f6f9f',
    fill: 'rgba(47, 111, 159, 0.23)',
    label: { en: 'Moisture', bn: 'আর্দ্রতা' },
    icon: 'water_drop',
  },
  frost: {
    color: '#0e7490',
    fill: 'rgba(14, 116, 144, 0.16)',
    label: { en: 'Frost', bn: 'হিম' },
    icon: 'ac_unit',
  },
};

export interface LocationPin {
  /** Latitude in decimal degrees */
  lat: number;
  /** Longitude in decimal degrees */
  lng: number;
  /** Display position in the schematic SVG 0–100 space */
  svgPoint: MapPoint;
}

interface FieldMapProps {
  lang: Lang;
  field: SampleField;
  boundary: MapPoint[];
  showLayers: Record<VulnerabilityType, boolean>;
  selectedMonth?: MonthlyObservation;
  drawing?: boolean;
  onAddPoint?: (point: MapPoint) => void;
  /** Optional pinned real-world location to display on the map */
  locationPin?: LocationPin | null;
  className?: string;
}

function pointsAttr(points: MapPoint[]) {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

export const FieldMap: React.FC<FieldMapProps> = ({
  lang,
  field,
  boundary,
  showLayers,
  selectedMonth,
  drawing = false,
  onAddPoint,
  locationPin = null,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `field-clip-${uid}`;
  const gradientId = `field-ground-${uid}`;
  const polygon = useMemo(() => pointsAttr(boundary), [boundary]);

  const handleClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!drawing || !onAddPoint) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(4, Math.min(96, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(4, Math.min(96, ((event.clientY - rect.top) / rect.height) * 100));
    onAddPoint({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-[#d8ebfa] bg-[#dff0ff] ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className={`h-full w-full ${drawing ? 'cursor-crosshair' : ''}`}
        onClick={handleClick}
        role="img"
        aria-label={lang === 'bn' ? 'জমির ঝুঁকি মানচিত্র' : 'Field vulnerability map'}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e8f4e9" />
            <stop offset="0.55" stopColor="#d7e9d7" />
            <stop offset="1" stopColor="#c9dfd1" />
          </linearGradient>
          <pattern id={`grid-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(0,23,45,0.06)" strokeWidth="0.25" />
          </pattern>
          <clipPath id={clipId}>
            <polygon points={polygon} />
          </clipPath>
        </defs>

        <rect width="100" height="100" fill={`url(#${gradientId})`} />
        <rect width="100" height="100" fill={`url(#grid-${uid})`} />

        {/* Stylised terrain contours */}
        <g fill="none" stroke="rgba(44, 73, 54, 0.16)" strokeWidth="0.55">
          <path d="M -4 22 C 15 12, 27 28, 44 20 S 72 8, 104 18" />
          <path d="M -4 31 C 16 21, 29 37, 47 29 S 75 17, 104 27" />
          <path d="M -6 63 C 18 52, 30 72, 52 63 S 82 50, 106 61" />
          <path d="M -6 72 C 15 62, 34 79, 56 71 S 84 59, 106 70" />
          <path d="M 8 94 C 24 78, 39 96, 62 85 S 88 75, 104 83" />
        </g>

        {/* A small drainage line for orientation */}
        <path
          d="M 2 78 C 18 75, 24 67, 37 69 S 58 82, 74 76 S 92 65, 102 67"
          fill="none"
          stroke="rgba(47, 111, 159, 0.28)"
          strokeWidth="0.9"
          strokeLinecap="round"
        />

        {/* Field boundary */}
        <polygon
          points={polygon}
          fill="rgba(0, 106, 105, 0.08)"
          stroke="#006a69"
          strokeWidth="1.2"
          strokeDasharray={drawing ? '2 2' : undefined}
          strokeLinejoin="round"
        />

        {/* Vulnerability zones, clipped to the field */}
        <g clipPath={`url(#${clipId})`}>
          {field.zones.map((zone) => {
            if (!showLayers[zone.type]) return null;
            const style = VULNERABILITY_STYLE[zone.type];
            return (
              <g key={zone.id}>
                <polygon
                  points={pointsAttr(zone.points)}
                  fill={style.fill}
                  stroke={style.color}
                  strokeWidth="0.7"
                  strokeDasharray="1.4 1.2"
                  opacity={0.55 + zone.severity * 0.4}
                />
                <circle
                  cx={zone.points.reduce((a, p) => a + p.x, 0) / zone.points.length}
                  cy={zone.points.reduce((a, p) => a + p.y, 0) / zone.points.length}
                  r={2 + zone.severity * 2.2}
                  fill={style.color}
                  opacity="0.8"
                />
              </g>
            );
          })}
        </g>

        {/* Optional soil-moisture sampling points (illustrative ground truth) */}
        {[
          [32, 42],
          [58, 56],
          [40, 72],
        ].map(([x, y], i) => (
          <g key={`sample-${i}`}>
            <circle cx={x} cy={y} r="1.4" fill="#fff" stroke="#0b2c4a" strokeWidth="0.6" />
            <circle cx={x} cy={y} r="0.55" fill="#0b2c4a" />
          </g>
        ))}

        {/* Drawing vertices */}
        {drawing &&
          boundary.map((p, i) => (
            <g key={`vertex-${i}`}>
              <circle cx={p.x} cy={p.y} r="2.6" fill="#006a69" stroke="#fff" strokeWidth="1" />
              <text
                x={p.x}
                y={p.y + 0.8}
                textAnchor="middle"
                fontSize="2.3"
                fontWeight="700"
                fill="#fff"
              >
                {i + 1}
              </text>
            </g>
          ))}

        {/* Location pin — real-world coordinate dropped by farmer */}
        {locationPin && (
          <g>
            {/* Pulse ring */}
            <circle
              cx={locationPin.svgPoint.x}
              cy={locationPin.svgPoint.y}
              r="6"
              fill="none"
              stroke="#dc2626"
              strokeWidth="0.8"
              opacity="0.5"
              style={{ animation: 'location-pulse 1.6s ease-out infinite' }}
            />
            <circle
              cx={locationPin.svgPoint.x}
              cy={locationPin.svgPoint.y}
              r="3.8"
              fill="none"
              stroke="#dc2626"
              strokeWidth="0.9"
              opacity="0.35"
              style={{ animation: 'location-pulse 1.6s ease-out 0.5s infinite' }}
            />
            {/* Pin body */}
            <circle
              cx={locationPin.svgPoint.x}
              cy={locationPin.svgPoint.y}
              r="2.4"
              fill="#dc2626"
              stroke="#fff"
              strokeWidth="0.9"
            />
            <circle
              cx={locationPin.svgPoint.x}
              cy={locationPin.svgPoint.y}
              r="0.9"
              fill="#fff"
            />
            {/* Coordinate label */}
            <rect
              x={locationPin.svgPoint.x + 3.5}
              y={locationPin.svgPoint.y - 5.5}
              width="28"
              height="6"
              rx="1.5"
              fill="rgba(220,38,38,0.92)"
            />
            <text
              x={locationPin.svgPoint.x + 17.5}
              y={locationPin.svgPoint.y - 1.6}
              textAnchor="middle"
              fontSize="2.3"
              fontWeight="700"
              fill="#fff"
              fontFamily="monospace"
            >
              {locationPin.lat.toFixed(4)}°N {locationPin.lng.toFixed(4)}°E
            </text>
          </g>
        )}

        {/* North arrow */}
        <g transform="translate(91 10)">
          <circle cx="0" cy="0" r="4.4" fill="rgba(255,255,255,0.82)" />
          <path d="M 0 -3 L 1.5 2.6 L 0 1.5 L -1.5 2.6 Z" fill="#0b2c4a" />
          <text x="0" y="-5.7" textAnchor="middle" fontSize="3" fontWeight="700" fill="#0b2c4a">
            N
          </text>
        </g>
      </svg>

      {/* Map overlays */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
        <span className="rounded-md border border-white/60 bg-white/90 px-2 py-1 text-[10px] font-bold text-[#00172d] shadow-sm backdrop-blur">
          {field.name[lang]}, {field.district[lang]}
        </span>
        <span className="rounded-md border border-white/60 bg-[#00172d]/85 px-2 py-1 text-[10px] font-semibold text-[#e5f2ff] shadow-sm backdrop-blur">
          {field.lat.toFixed(2)}°N, {field.lng.toFixed(2)}°E
        </span>
      </div>

      <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-md border border-white/60 bg-white/90 px-2 py-1 text-[10px] font-semibold text-[#43474d] shadow-sm backdrop-blur">
        <span className="inline-block h-1.5 w-8 rounded-full bg-[#00172d]" />
        <span>100 m</span>
        <span className="text-[#c3c6ce]">|</span>
        <span>schematic</span>
      </div>

      {selectedMonth && (
        <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-md border border-white/60 bg-white/90 px-2 py-1 text-[10px] font-bold text-[#00172d] shadow-sm backdrop-blur">
          {selectedMonth.year}-{String(selectedMonth.month).padStart(2, '0')} · ESI{' '}
          {selectedMonth.esi.toFixed(2)} · SMAP {selectedMonth.smapRoot.toFixed(2)}
        </div>
      )}

      {locationPin && !selectedMonth && (
        <div className="pointer-events-none absolute bottom-2.5 right-2.5 flex items-center gap-1.5 rounded-md border border-red-200 bg-white/95 px-2 py-1 text-[10px] font-bold text-red-700 shadow-sm backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-red-500" />
          {locationPin.lat.toFixed(5)}°N, {locationPin.lng.toFixed(5)}°E
        </div>
      )}

      {drawing && (
        <div className="pointer-events-none absolute inset-x-3 top-11 rounded-lg bg-[#00172d]/85 px-3 py-2 text-center text-[11px] font-semibold text-white shadow-lg">
          {lang === 'bn'
            ? 'মানচিত্রে ট্যাপ করে জমির কোণ যোগ করুন। অন্তত ৩টি বিন্দু দিন।'
            : 'Tap the map to add field corners. Add at least 3 points.'}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2.5 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#00172d]/80 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-[#98f2f0] backdrop-blur sm:flex">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#98f2f0] animate-pulse" />
        {lang === 'bn' ? 'নমুনা মানচিত্র · মাপযোগ্য নয়' : 'Sample map · not survey-grade'}
      </div>
    </div>
  );
};
