/**
 * LocationDataPanel
 *
 * Shown below the Real Map when a farmer has pinned a location.
 * Displays three live data cards:
 *   1. Current weather (Open-Meteo)
 *   2. NASA POWER climatology (2001–2020 mean, public endpoint)
 *   3. SoilGrids soil properties (ISRIC, public endpoint)
 *
 * All three are fetched in parallel, no API key required.
 * Shows a spinner per-card, graceful error state, and a data-provenance footer.
 */

import React, { useEffect, useState } from 'react';
import {
  ClimateData,
  CurrentWeather,
  LocationDataResult,
  SoilData,
  clearLocationDataCache,
  fetchLocationData,
} from '../services/locationDataService';
import type { Lang } from '../types';

interface LocationDataPanelProps {
  lat: number;
  lng: number;
  lang: Lang;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function ConfidenceDot({ level }: { level: 'high' | 'medium' | 'low' }) {
  const color = level === 'high' ? '#10b981' : level === 'medium' ? '#f59e0b' : '#ef4444';
  return (
    <span
      title={`Data confidence: ${level}`}
      style={{ background: color }}
      className="inline-block h-2 w-2 rounded-full flex-shrink-0"
    />
  );
}

function CardShell({
  icon,
  title,
  badge,
  loading,
  error,
  children,
}: {
  icon: string;
  title: string;
  badge?: React.ReactNode;
  loading?: boolean;
  error?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#d8ebfa] bg-white p-4 shadow-sm flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[20px] text-[#006a69]">{icon}</span>
        <p className="text-xs font-bold text-[#00172d] flex-1">{title}</p>
        {badge}
      </div>
      {loading && (
        <div className="flex items-center gap-2 py-4 justify-center">
          <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[#006a69] border-t-transparent" />
          <span className="text-xs text-[#73777e]">Fetching…</span>
        </div>
      )}
      {error && !loading && (
        <p className="text-[11px] text-[#ba1a1a] bg-red-50 rounded-xl px-3 py-2">
          ⚠ Could not reach this data source. Check your connection and try again.
        </p>
      )}
      {!loading && !error && children}
    </div>
  );
}

// ── Weather card ─────────────────────────────────────────────────────────────

function WeatherCard({ data, lang }: { data: CurrentWeather; lang: Lang }) {
  const bn = lang === 'bn';

  const stats = [
    { label: bn ? 'তাপমাত্রা' : 'Temperature', value: `${data.tempC.toFixed(1)} °C`, icon: 'thermostat' },
    { label: bn ? 'আর্দ্রতা' : 'Humidity', value: `${data.relativeHumidity} %`, icon: 'humidity_percentage' },
    { label: bn ? 'বৃষ্টি' : 'Precipitation', value: `${data.precipMm.toFixed(1)} mm`, icon: 'water_drop' },
    { label: bn ? 'বাতাস' : 'Wind', value: `${data.windSpeedKmh.toFixed(1)} km/h`, icon: 'air' },
  ];

  return (
    <>
      <div className="rounded-xl bg-[#eaf5ff] px-3 py-2 text-center">
        <p className="text-sm font-bold text-[#00172d]">{data.weatherLabel}</p>
        <p className="text-[10px] text-[#43474d] mt-0.5">{bn ? 'বর্তমান আবহাওয়া' : 'Current conditions'}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center gap-2 rounded-xl bg-[#f6faff] px-2.5 py-2">
            <span className="material-symbols-outlined text-[16px] text-[#006a69]">{s.icon}</span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-wide text-[#73777e]">{s.label}</p>
              <p className="text-xs font-bold text-[#00172d]">{s.value}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="text-[10px] text-[#73777e]">
        {bn ? 'উৎস: Open-Meteo · লাইভ ডেটা' : 'Source: Open-Meteo · Live data'}
      </p>
    </>
  );
}

// ── Climate card ─────────────────────────────────────────────────────────────

const MONTH_SHORT = ['J','F','M','A','M','J','J','A','S','O','N','D'];

function ClimateCard({ data, lang }: { data: ClimateData; lang: Lang }) {
  const bn = lang === 'bn';
  const maxPrecip = Math.max(...data.monthly.map((m) => m.precipMm), 1);
  const maxTemp = Math.max(...data.monthly.map((m) => m.tempC), 1);

  return (
    <>
      {/* Key stats */}
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { label: bn ? 'বার্ষিক তাপ' : 'Annual temp', value: `${data.annualTempC.toFixed(1)} °C` },
          { label: bn ? 'বার্ষিক বৃষ্টি' : 'Annual rain', value: `${data.annualPrecipMmYear} mm` },
          { label: bn ? 'পিক তাপ' : 'Peak heat', value: `${data.peakHeatTempC.toFixed(1)} °C (${data.peakHeatMonth})` },
        ].map((s) => (
          <div key={s.label} className="rounded-xl bg-[#f6faff] px-2 py-2 text-center">
            <p className="text-[9px] font-semibold uppercase tracking-wide text-[#73777e]">{s.label}</p>
            <p className="text-[11px] font-bold text-[#00172d] mt-0.5">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Dry season pill */}
      {data.drySeasonMonths.length > 0 && (
        <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5">
          <span className="material-symbols-outlined text-[14px] text-amber-600">wb_sunny</span>
          <p className="text-[11px] font-semibold text-amber-800">
            {bn
              ? `শুষ্ক মৌসুম: ${data.drySeasonMonths.join(', ')} (${data.drySeasonMonths.length} মাস)`
              : `Dry months (<1 mm/day): ${data.drySeasonMonths.join(', ')} (${data.drySeasonMonths.length} months)`}
          </p>
        </div>
      )}

      {/* Monthly dual-bar mini chart: temperature + rainfall */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69] mb-1">
          {bn ? 'মাসিক তাপমাত্রা ও বৃষ্টি' : 'Monthly temperature & rainfall'}
        </p>
        <div className="flex items-end gap-0.5 h-14">
          {data.monthly.map((m, i) => (
            <div key={m.month} className="flex-1 flex flex-col items-center gap-0.5">
              {/* precip bar */}
              <div className="w-full flex flex-col justify-end" style={{ height: 36 }}>
                <div
                  className="w-full rounded-t-sm"
                  style={{
                    height: `${Math.max(2, (m.precipMm / maxPrecip) * 36)}px`,
                    backgroundColor: m.precipMm < 30 ? '#fbbf24' : '#2f6f9f',
                    opacity: 0.85,
                  }}
                  title={`${m.month}: ${m.precipMm.toFixed(0)} mm`}
                />
              </div>
              {/* temp dot */}
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: `hsl(${30 - (m.tempC / maxTemp) * 30}deg 90% 50%)`,
                }}
                title={`${m.month}: ${m.tempC.toFixed(1)} °C`}
              />
              <span className="text-[8px] text-[#73777e]">{MONTH_SHORT[i]}</span>
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-3 text-[9px] text-[#73777e]">
          <span><span className="inline-block h-2 w-2 rounded-sm bg-[#2f6f9f] mr-0.5" />
            {bn ? 'বৃষ্টি (মিমি)' : 'Rain (mm)'}
          </span>
          <span><span className="inline-block h-1.5 w-1.5 rounded-full bg-orange-500 mr-0.5" />
            {bn ? 'তাপমাত্রা' : 'Temp'}
          </span>
          <span><span className="inline-block h-2 w-2 rounded-sm bg-amber-400 mr-0.5" />
            {bn ? 'শুষ্ক (&lt;30 মিমি)' : 'Dry (<30 mm)'}
          </span>
        </div>
      </div>

      <p className="text-[10px] text-[#73777e]">
        {bn
          ? 'উৎস: NASA POWER AG API · 2001–2020 জলবায়ু গড়'
          : 'Source: NASA POWER AG API · 2001–2020 climatology baseline'}
      </p>
    </>
  );
}

// ── Soil card ─────────────────────────────────────────────────────────────────

function SoilCard({ data, lang }: { data: SoilData; lang: Lang }) {
  const bn = lang === 'bn';

  const ph = data.layers.find((l) => l.name === 'phh2o');
  const soc = data.layers.find((l) => l.name === 'soc');
  const clay = data.layers.find((l) => l.name === 'clay');
  const sand = data.layers.find((l) => l.name === 'sand');
  const nitrogen = data.layers.find((l) => l.name === 'nitrogen');

  // pH interpretation
  function phInterpret(val: number): { label: string; color: string } {
    if (val < 5.5) return { label: bn ? 'অম্লীয়' : 'Acidic', color: '#dc2626' };
    if (val < 6.5) return { label: bn ? 'হালকা অম্লীয়' : 'Slightly acidic', color: '#d97706' };
    if (val < 7.5) return { label: bn ? 'নিরপেক্ষ' : 'Neutral', color: '#16a34a' };
    return { label: bn ? 'ক্ষারীয়' : 'Alkaline', color: '#2563eb' };
  }

  // Soil texture from clay + sand
  function textureClass(c: number, s: number): string {
    if (c > 40) return bn ? 'এঁটেল মাটি' : 'Clay';
    if (c > 27 && s < 45) return bn ? 'কাদা-দোআঁশ' : 'Clay loam';
    if (s > 70) return bn ? 'বালি মাটি' : 'Sandy';
    return bn ? 'দোআঁশ মাটি' : 'Loam';
  }

  const phVal = ph && !isNaN(ph.value) ? ph.value : null;
  const phInfo = phVal ? phInterpret(phVal) : null;
  const textureStr =
    clay && sand && !isNaN(clay.value) && !isNaN(sand.value)
      ? textureClass(clay.value, sand.value)
      : null;

  return (
    <>
      {/* pH + texture hero */}
      {(phVal || textureStr) && (
        <div className="grid grid-cols-2 gap-2">
          {phVal && phInfo && (
            <div className="rounded-xl border p-2.5 text-center" style={{ borderColor: phInfo.color + '44', backgroundColor: phInfo.color + '0d' }}>
              <p className="text-[9px] font-bold uppercase tracking-wide" style={{ color: phInfo.color }}>
                {bn ? 'মাটির pH' : 'Soil pH'}
              </p>
              <p className="text-xl font-extrabold mt-0.5" style={{ color: phInfo.color }}>{phVal.toFixed(1)}</p>
              <p className="text-[10px] font-semibold" style={{ color: phInfo.color }}>{phInfo.label}</p>
            </div>
          )}
          {textureStr && clay && sand && (
            <div className="rounded-xl border border-[#d8ebfa] bg-[#f6faff] p-2.5 text-center">
              <p className="text-[9px] font-bold uppercase tracking-wide text-[#73777e]">
                {bn ? 'মাটির গঠন' : 'Soil texture'}
              </p>
              <p className="text-sm font-bold text-[#00172d] mt-0.5">{textureStr}</p>
              <p className="text-[10px] text-[#43474d]">
                {clay.value.toFixed(0)}% {bn ? 'কাদা' : 'clay'} · {sand.value.toFixed(0)}% {bn ? 'বালি' : 'sand'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* All layers table */}
      <div className="space-y-1.5">
        {data.layers.filter((l) => !isNaN(l.value)).map((layer) => (
          <div key={layer.name} className="flex items-center gap-2 rounded-lg bg-[#f6faff] px-2.5 py-1.5">
            <ConfidenceDot level={layer.confidence} />
            <span className="flex-1 text-[11px] font-semibold text-[#00172d]">{layer.label}</span>
            <span className="font-mono text-[11px] font-bold text-[#43474d]">{layer.valueDisplay}</span>
          </div>
        ))}
      </div>

      {/* SOC interpretation */}
      {soc && !isNaN(soc.value) && (
        <div className={`flex items-start gap-2 rounded-xl px-3 py-2 ${
          soc.value < 10 ? 'bg-red-50 border border-red-200' : 'bg-emerald-50 border border-emerald-200'
        }`}>
          <span className={`material-symbols-outlined text-[16px] ${soc.value < 10 ? 'text-red-600' : 'text-emerald-600'}`}>
            {soc.value < 10 ? 'warning' : 'check_circle'}
          </span>
          <p className={`text-[11px] font-semibold ${soc.value < 10 ? 'text-red-800' : 'text-emerald-800'}`}>
            {soc.value < 10
              ? (bn
                  ? `জৈব কার্বন কম (${soc.value.toFixed(2)} g/kg) — মাটির স্বাস্থ্য উন্নয়ন দরকার।`
                  : `Low organic carbon (${soc.value.toFixed(2)} g/kg) — soil health improvement needed.`)
              : (bn
                  ? `জৈব কার্বন পর্যাপ্ত (${soc.value.toFixed(2)} g/kg)`
                  : `Adequate organic carbon (${soc.value.toFixed(2)} g/kg)`)}
          </p>
        </div>
      )}

      {/* Nitrogen note */}
      {nitrogen && !isNaN(nitrogen.value) && (
        <div className="flex items-center gap-2 rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5">
          <span className="material-symbols-outlined text-[14px] text-blue-600">science</span>
          <p className="text-[11px] font-semibold text-blue-800">
            {bn
              ? `মোট নাইট্রোজেন: ${nitrogen.value.toFixed(3)} g/kg — ডাল চাষে নাইট্রোজেন বাড়ানো সম্ভব।`
              : `Total N: ${nitrogen.value.toFixed(3)} g/kg — legume rotation can increase nitrogen.`}
          </p>
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <ConfidenceDot level="medium" />
        <p className="text-[10px] text-[#73777e]">
          {bn
            ? 'উৎস: SoilGrids ISRIC REST v2 · 250 মিটার রেজোলিউশন · 0–30 সেমি গড়। মাঠ পরীক্ষার পরিপূরক, বিকল্প নয়।'
            : 'Source: SoilGrids ISRIC REST v2 · 250 m resolution · 0–30 cm mean. Complements lab tests, does not replace them.'}
        </p>
      </div>
    </>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export const LocationDataPanel: React.FC<LocationDataPanelProps> = ({ lat, lng, lang }) => {
  const bn = lang === 'bn';
  const [result, setResult] = useState<LocationDataResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setResult(null);
    fetchLocationData(lat, lng).then((r) => {
      setResult(r);
      setLoading(false);
    });
  }, [lat, lng, refreshKey]);

  const handleRefresh = () => {
    clearLocationDataCache();
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
            {bn ? 'পিন করা অবস্থানের ডেটা' : 'DATA FOR PINNED LOCATION'}
          </p>
          <p className="text-sm font-bold text-[#00172d]">
            {lat.toFixed(5)}°N, {lng.toFixed(5)}°E
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-full border border-[#d8ebfa] bg-white px-3 py-1.5 text-[11px] font-bold text-[#43474d] hover:border-[#006a69] disabled:opacity-50"
        >
          <span className={`material-symbols-outlined text-[14px] ${loading ? 'animate-spin' : ''}`}>refresh</span>
          {bn ? 'রিফ্রেশ' : 'Refresh'}
        </button>
      </div>

      {/* Source badges */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { label: 'NASA POWER AG', ok: !loading && !!result?.climate, source: 'free · no key' },
          { label: 'SoilGrids ISRIC', ok: !loading && !!result?.soil, source: 'free · no key' },
          { label: 'Open-Meteo', ok: !loading && !!result?.weather, source: 'free · no key' },
        ].map((s) => (
          <span
            key={s.label}
            className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              loading
                ? 'bg-[#f6faff] text-[#73777e]'
                : s.ok
                  ? 'bg-[#eaf5ff] text-[#006a69]'
                  : 'bg-red-50 text-red-600'
            }`}
          >
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${
              loading ? 'bg-[#73777e] animate-pulse' : s.ok ? 'bg-[#006a69]' : 'bg-red-500'
            }`} />
            {s.label}
            <span className="font-normal opacity-70">· {s.source}</span>
          </span>
        ))}
      </div>

      {/* Three data cards in a responsive grid */}
      <div className="grid gap-3 md:grid-cols-3">

        {/* Current weather */}
        <CardShell
          icon="cloud"
          title={bn ? 'বর্তমান আবহাওয়া' : 'Current weather'}
          badge={
            result?.weather
              ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-700">LIVE</span>
              : undefined
          }
          loading={loading}
          error={!loading && result !== null && !result.weather}
        >
          {result?.weather && <WeatherCard data={result.weather} lang={lang} />}
        </CardShell>

        {/* NASA POWER climate */}
        <CardShell
          icon="satellite_alt"
          title={bn ? 'NASA POWER জলবায়ু (2001–2020)' : 'NASA POWER climate 2001–2020'}
          badge={
            result?.climate
              ? <span className="rounded-full bg-[#eaf5ff] px-2 py-0.5 text-[9px] font-bold text-[#006a69]">NASA</span>
              : undefined
          }
          loading={loading}
          error={!loading && result !== null && !result.climate}
        >
          {result?.climate && <ClimateCard data={result.climate} lang={lang} />}
        </CardShell>

        {/* SoilGrids */}
        <CardShell
          icon="yard"
          title={bn ? 'মাটির বৈশিষ্ট্য (SoilGrids)' : 'Soil properties (SoilGrids)'}
          badge={
            result?.soil
              ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-700">ISRIC</span>
              : undefined
          }
          loading={loading}
          error={!loading && result !== null && !result.soil}
        >
          {result?.soil && <SoilCard data={result.soil} lang={lang} />}
        </CardShell>

      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-2 rounded-2xl border border-[#d8ebfa] bg-[#f6faff] px-4 py-3">
        <span className="material-symbols-outlined text-[18px] text-[#006a69] flex-shrink-0 mt-0.5">info</span>
        <p className="text-[11px] leading-relaxed text-[#43474d]">
          {bn
            ? 'এই ডেটা তিনটি পাবলিক API থেকে সরাসরি আনা হয়েছে — কোনো API কী লাগে না। NASA POWER ০.৫° গ্রিড, SoilGrids ২৫০ মিটার — মাঠের ভিতরের সূক্ষ্ম পার্থক্য অনিশ্চিত। বীজ, সার বা সেচ সিদ্ধান্তের আগে মাঠ পরীক্ষা করুন।'
            : 'Data fetched live from three public APIs — no key required. NASA POWER is on a 0.5° grid; SoilGrids at 250 m — within-field variation is uncertain. Always validate with field testing before seed, fertiliser or irrigation decisions.'}
        </p>
      </div>
    </div>
  );
};
