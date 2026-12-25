import React, { useId, useMemo, useState } from 'react';
import { Lang, MonthlyObservation } from '../types';
import { MONTH_LABELS } from '../data/sampleFields';

export type ChartMetric = 'ndvi' | 'smap' | 'esi' | 'water' | 'lst';

interface MetricConfig {
  label: { en: string; bn: string };
  unit: string;
  color: string;
  domain: [number, number];
  threshold?: number;
  thresholdLabel?: { en: string; bn: string };
  better: 'high' | 'low';
  description: { en: string; bn: string };
}

export const CHART_METRICS: Record<ChartMetric, MetricConfig> = {
  ndvi: {
    label: { en: 'Canopy greenness (NDVI)', bn: 'ক্যানোপি সবুজতা (NDVI)' },
    unit: 'index',
    color: '#006a69',
    domain: [0, 0.9],
    threshold: 0.3,
    thresholdLabel: { en: 'Bare-soil threshold 0.30', bn: 'খোলা মাটি সীমা ০.৩০' },
    better: 'high',
    description: {
      en: 'How much live green canopy is present. Low values expose soil to erosion and signal fallow gaps.',
      bn: 'কতটা জীবন্ত সবুজ ক্যানোপি আছে। কম মানে মাটি ক্ষয়ের ঝুঁকিতে এবং পতিত সময় বোঝায়।',
    },
  },
  smap: {
    label: { en: 'Root-zone soil moisture', bn: 'রুট-জোন মাটির আর্দ্রতা' },
    unit: 'm³/m³',
    color: '#2f6f9f',
    domain: [0, 0.4],
    threshold: 0.18,
    thresholdLabel: { en: 'Stress threshold 0.18', bn: 'চাপ সীমা ০.১৮' },
    better: 'high',
    description: {
      en: 'Water available around crop roots. SMAP is downscaled from 9 km, so treat it as an indicator, not a probe reading.',
      bn: 'ফসলের শিকড়ের আশপাশে পাওয়া পানি। SMAP ৯ কিমি থেকে ডাউনস্কেল, তাই প্রোবের পাঠ নয়—সূচক হিসেবে দেখুন।',
    },
  },
  esi: {
    label: { en: 'Evaporative Stress Index (ESI)', bn: 'বাষ্পীভবন চাপ সূচক (ESI)' },
    unit: 'index',
    color: '#c28700',
    domain: [0, 1],
    threshold: 0.42,
    thresholdLabel: { en: 'Stress threshold 0.42', bn: 'চাপ সীমা ০.৪২' },
    better: 'high',
    description: {
      en: 'How quickly the canopy is losing water relative to a well-watered reference. Lower values mean more heat/drought stress.',
      bn: 'সু-সেচিত তুলনায় ক্যানোপি কত দ্রুত পানি হারাচ্ছে। কম মানে বেশি তাপ/খরা চাপ।',
    },
  },
  water: {
    label: { en: 'Monthly water balance (rain − ET)', bn: 'মাসিক পানি ভারসাম্য (বৃষ্টি − ET)' },
    unit: 'mm',
    color: '#0e7490',
    domain: [-170, 190],
    threshold: 0,
    thresholdLabel: { en: 'Deficit below 0', bn: '০-এর নিচে ঘাটতি' },
    better: 'high',
    description: {
      en: 'Rainfall minus evapotranspiration. Bars below zero are months when the crop depends on stored or pumped water.',
      bn: 'বৃষ্টি বিয়োগ বাষ্পীভবন। শূন্যের নিচের বার মানে সঞ্চিত বা পাম্প করা পানির উপর নির্ভরতা।',
    },
  },
  lst: {
    label: { en: 'Land-surface temperature', bn: 'ভূমি-পৃষ্ঠের তাপমাত্রা' },
    unit: '°C',
    color: '#ba1a1a',
    domain: [10, 46],
    threshold: 35,
    thresholdLabel: { en: 'Heat-stress guide 35°C', bn: 'তাপ-চাপ নির্দেশক ৩৫°C' },
    better: 'low',
    description: {
      en: 'How hot the field surface gets. Hotter surfaces increase evaporation and can reduce pollination and yield.',
      bn: 'জমির পৃষ্ঠ কত গরম হয়। গরম পৃষ্ঠ বাষ্পীভবন বাড়ায় এবং পরাগায়ন ও ফলন কমাতে পারে।',
    },
  },
};

function valueFor(o: MonthlyObservation, metric: ChartMetric): number {
  if (metric === 'ndvi') return o.ndvi;
  if (metric === 'smap') return o.smapRoot;
  if (metric === 'esi') return o.esi;
  if (metric === 'lst') return o.lstC;
  return o.precipMm - o.etMm;
}

function format(value: number, metric: ChartMetric) {
  if (metric === 'ndvi' || metric === 'smap' || metric === 'esi') return value.toFixed(2);
  return value.toFixed(0);
}

interface MetricTimeChartProps {
  lang: Lang;
  series: MonthlyObservation[];
  metric: ChartMetric;
  selectedMonth: number;
  onSelectMonth: (month: number) => void;
  bareMonths?: number[];
}

export const MetricTimeChart: React.FC<MetricTimeChartProps> = ({
  lang,
  series,
  metric,
  selectedMonth,
  onSelectMonth,
  bareMonths = [],
}) => {
  const uid = useId().replace(/:/g, '');
  const [hovered, setHovered] = useState<number | null>(null);
  const config = CHART_METRICS[metric];
  const values = series.map((o) => valueFor(o, metric));
  const width = 380;
  const height = 176;
  const left = 30;
  const right = 8;
  const top = 14;
  const bottom = 24;
  const plotW = width - left - right;
  const plotH = height - top - bottom;

  const [d0, d1] = config.domain;
  const xFor = (i: number) => left + (i / Math.max(1, series.length - 1)) * plotW;
  const yFor = (v: number) => top + (1 - (v - d0) / (d1 - d0)) * plotH;
  const zeroY = yFor(0);

  const linePath = useMemo(() => {
    if (metric === 'water') return '';
    return values
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(2)} ${yFor(v).toFixed(2)}`)
      .join(' ');
  }, [values, metric, d0, d1, series.length]);

  const areaPath = useMemo(() => {
    if (metric === 'water') return '';
    const base = yFor(Math.max(d0, config.threshold ?? d0));
    return `${linePath} L ${xFor(values.length - 1).toFixed(2)} ${base.toFixed(2)} L ${xFor(0).toFixed(2)} ${base.toFixed(2)} Z`;
  }, [linePath, config.threshold, d0, d1, series.length]);

  const activeIndex = hovered ?? selectedMonth - 1;
  const activeValue = values[activeIndex] ?? 0;
  const activeObservation = series[activeIndex];

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-[#00172d]">{config.label[lang]}</p>
          <p className="text-[11px] leading-snug text-[#43474d]">{config.description[lang]}</p>
        </div>
        <div className="rounded-lg bg-[#eaf5ff] px-2.5 py-1 text-right">
          <span className="block text-lg font-extrabold leading-none text-[#00172d]">
            {format(activeValue, metric)}{' '}
            <span className="text-[10px] font-semibold text-[#43474d]">{config.unit}</span>
          </span>
          <span className="text-[10px] font-semibold text-[#006a69]">
            {activeObservation ? MONTH_LABELS[activeObservation.month - 1][lang] : ''}{' '}
            {activeObservation?.year}
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full"
          role="img"
          aria-label={config.label.en}
        >
          <defs>
            <linearGradient id={`area-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={config.color} stopOpacity="0.28" />
              <stop offset="1" stopColor={config.color} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* bare-soil bands */}
          {bareMonths.map((m) => (
            <rect
              key={`bare-${m}`}
              x={xFor(m) - plotW / 26}
              y={top}
              width={plotW / 13}
              height={plotH}
              fill="#ba1a1a"
              opacity="0.055"
            />
          ))}

          {/* horizontal grid */}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const y = top + f * plotH;
            const label = (d1 - f * (d1 - d0)).toFixed(metric === 'lst' ? 0 : 2);
            return (
              <g key={f}>
                <line x1={left} y1={y} x2={width - right} y2={y} stroke="#d8ebfa" strokeWidth="0.7" />
                <text x={left - 4} y={y + 2.8} textAnchor="end" fontSize="7.5" fill="#73777e">
                  {label}
                </text>
              </g>
            );
          })}

          {/* threshold */}
          {config.threshold !== undefined && (
            <g>
              <line
                x1={left}
                y1={yFor(config.threshold)}
                x2={width - right}
                y2={yFor(config.threshold)}
                stroke={config.color}
                strokeWidth="0.8"
                strokeDasharray="3 2"
                opacity="0.6"
              />
              <text
                x={width - right}
                y={yFor(config.threshold) - 3}
                textAnchor="end"
                fontSize="7"
                fill={config.color}
              >
                {config.thresholdLabel?.[lang]}
              </text>
            </g>
          )}

          {metric === 'water' ? (
            values.map((v, i) => {
              const y = yFor(v);
              const h = Math.abs(zeroY - y);
              return (
                <rect
                  key={`bar-${i}`}
                  x={xFor(i) - plotW / 30}
                  y={v >= 0 ? y : zeroY}
                  width={plotW / 15}
                  height={Math.max(1.2, h)}
                  rx="1"
                  fill={v >= 0 ? '#0e7490' : '#b45309'}
                  opacity={i === activeIndex ? 1 : 0.72}
                />
              );
            })
          ) : (
            <>
              <path d={areaPath} fill={`url(#area-${uid})`} />
              <path
                d={linePath}
                fill="none"
                stroke={config.color}
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}

          {/* selected / hover guide */}
          <line
            x1={xFor(activeIndex)}
            y1={top}
            x2={xFor(activeIndex)}
            y2={height - bottom}
            stroke="#00172d"
            strokeWidth="0.7"
            strokeDasharray="2 2"
            opacity="0.45"
          />
          <circle
            cx={xFor(activeIndex)}
            cy={yFor(activeValue)}
            r="3"
            fill="#fff"
            stroke={config.color}
            strokeWidth="1.6"
          />

          {/* month labels */}
          {series.map((o, i) => (
            <g key={o.key}>
              <rect
                x={xFor(i) - plotW / 24}
                y={top}
                width={plotW / 12}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onClick={() => onSelectMonth(i + 1)}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
              >
                <title>{`${o.year}-${String(o.month).padStart(2, '0')}: ${format(values[i], metric)} ${config.unit}`}</title>
              </rect>
              {i % 2 === 0 && (
                <text
                  x={xFor(i)}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="7.5"
                  fill={i + 1 === selectedMonth ? '#006a69' : '#73777e'}
                  fontWeight={i + 1 === selectedMonth ? '700' : '400'}
                >
                  {MONTH_LABELS[o.month - 1][lang]}
                </text>
              )}
            </g>
          ))}

          {metric === 'water' && (
            <line
              x1={left}
              y1={zeroY}
              x2={width - right}
              y2={zeroY}
              stroke="#00172d"
              strokeWidth="0.9"
              opacity="0.45"
            />
          )}
        </svg>
      </div>
      <p className="mt-1 text-[10px] leading-snug text-[#73777e]">
        {lang === 'bn'
          ? 'বার/রেখায় ট্যাপ করুন। লাল হালকা ব্যান্ড = NDVI ০.৩০-এর নিচে খোলা মাটি।'
          : 'Tap a bar or point. Red shading = months with NDVI below 0.30 (bare soil).'}
      </p>
    </div>
  );
};

export const AnnualTrendStrip: React.FC<{
  lang: Lang;
  years: number[];
  values: number[];
  color: string;
  label: string;
  unit: string;
  higherIsBetter?: boolean;
}> = ({ lang, years, values, color, label, unit, higherIsBetter = true }) => {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  return (
    <div className="rounded-xl border border-[#d8ebfa] bg-white p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] font-bold text-[#43474d]">{label}</p>
        <span className="text-[10px] font-semibold text-[#006a69]">
          {higherIsBetter ? (lang === 'bn' ? 'বেশি ভালো' : 'higher is better') : lang === 'bn' ? 'কম ভালো' : 'lower is better'}
        </span>
      </div>
      <div className="mt-2 flex h-16 items-end gap-1.5">
        {values.map((v, i) => {
          const h = 18 + ((v - min) / range) * 42;
          return (
            <div key={years[i]} className="flex flex-1 flex-col items-center justify-end gap-1">
              <div
                className="w-full rounded-t"
                style={{ height: `${h}px`, backgroundColor: color, opacity: 0.82 }}
                title={`${years[i]}: ${v.toFixed(2)} ${unit}`}
              />
              <span className="text-[9px] font-semibold text-[#73777e]">{years[i]}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-[#43474d]">
        <span>
          {min.toFixed(2)} {unit}
        </span>
        <span>
          {max.toFixed(2)} {unit}
        </span>
      </div>
    </div>
  );
};
