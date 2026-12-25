import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ClimateScenario,
  FieldConstraints,
  IrrigationConstraint,
  Lang,
  PriorityWeights,
} from '../types';
import { SAMPLE_FIELDS, SAMPLE_YEARS, getSampleField, seriesForYear } from '../data/sampleFields';
import {
  DEFAULT_CONSTRAINTS,
  DEFAULT_PRIORITIES,
  DEFAULT_SCENARIO,
  SpectralLayer,
  buildTelemetryFeed,
  observationAt,
} from '../data/nasaFusedTelemetry';
import { runRotationEngine } from '../lib/rotationEngine';
import { ADAPTER_STATUS } from '../services/nasaClient';
import { Logo } from './Logo';
import { BootSequence } from './hud/BootSequence';
import { HudPanel } from './hud/HudPanel';
import { ReactorSlider } from './hud/ReactorSlider';
import { TelemetryTerminal } from './hud/TelemetryTerminal';
import { HoloCard } from './hud/HoloCard';
import { DecoderTooltip } from './hud/DecoderTooltip';
import { OrbitalFieldMap } from './map/OrbitalFieldMap';
import { SpectralLayerControl } from './map/SpectralLayerControl';
import { JarvisVoiceAssistant } from './JarvisVoiceAssistant';

type HudView = 'map' | 'jarvis';

interface CommandCenterProps {
  lang: Lang;
  onToggleLang: () => void;
  onExit?: () => void;
  initialFieldId?: string;
}

export const CommandCenter: React.FC<CommandCenterProps> = ({
  lang,
  onToggleLang,
  onExit,
  initialFieldId,
}) => {
  const [booting, setBooting] = useState(true);
  const [hudView, setHudView] = useState<HudView>('map');
  const [fieldId, setFieldId] = useState(initialFieldId ?? SAMPLE_FIELDS[0].id);
  const [year, setYear] = useState(2025);
  const [month, setMonth] = useState(10);
  const [priorities, setPriorities] = useState<PriorityWeights>(DEFAULT_PRIORITIES);
  const [scenario, setScenario] = useState<ClimateScenario>(DEFAULT_SCENARIO);
  const [constraints, setConstraints] = useState<FieldConstraints>(DEFAULT_CONSTRAINTS);
  const [layers, setLayers] = useState<Record<SpectralLayer, boolean>>({
    smap: true,
    ecostress: true,
    ndvi: true,
    srtm: false,
  });
  const [terminalOpen, setTerminalOpen] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => setBooting(false), 1700);
    return () => window.clearTimeout(t);
  }, []);

  const field = getSampleField(fieldId);
  const obs = useMemo(
    () => observationAt(field, year, month, scenario),
    [field, year, month, scenario],
  );
  const analysis = useMemo(
    () => runRotationEngine(field, priorities, constraints, scenario),
    [field, priorities, constraints, scenario],
  );
  const logs = useMemo(
    () => buildTelemetryFeed(field, analysis, obs, layers),
    [field, analysis, obs, layers],
  );
  const deck = analysis.strategies.filter((s) =>
    ['baseline', 'water-smart', 'soil-builder'].includes(s.id),
  );
  const stressBoost =
    1 + Math.max(0, -scenario.rainfallDeltaPct) / 40 + scenario.tempDeltaC / 4;

  const setP = (key: keyof PriorityWeights) => (v: number) =>
    setPriorities((p) => ({ ...p, [key]: v }));

  return (
    <div className="hud-grid relative min-h-screen bg-[#030712] text-slate-100">
      <BootSequence show={booting} lang={lang} />

      <header className="sticky top-0 z-50 border-b border-cyan-500/60 bg-[#030712]/95 pt-safe backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-3 py-2 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Logo size={36} />
            <div className="min-w-0">
              <p className="font-hud text-[10px] tracking-[0.32em] text-cyan-300">AREKTA // NASA SPACE APPS</p>
              <h1 className="truncate font-hud text-sm text-slate-100 sm:text-base">SOILSYNC COMMAND CENTER</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 font-mono-hud text-[10px] text-emerald-400 sm:flex">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 arc-live" />
              FUSED MOCK LIVE
            </span>
            {/* JARVIS Voice Co-Pilot toggle */}
            <button
              type="button"
              onClick={() => setHudView((v) => v === 'jarvis' ? 'map' : 'jarvis')}
              className={`focus-hud flex items-center gap-1 border px-2 py-1 font-hud text-[10px] tracking-widest transition-colors ${
                hudView === 'jarvis'
                  ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200'
                  : 'border-cyan-400/70 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/20'
              }`}
              style={hudView === 'jarvis' ? { boxShadow: '0 0 14px rgba(16,185,129,0.3)' } : undefined}
            >
              <span className="material-symbols-outlined text-[13px]">
                {hudView === 'jarvis' ? 'satellite_alt' : 'mic'}
              </span>
              {hudView === 'jarvis'
                ? (lang === 'bn' ? 'ম্যাপ' : 'MAP')
                : (lang === 'bn' ? 'ভয়েস' : 'VOICE CO-PILOT')}
            </button>
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="focus-hud flex items-center gap-1 border border-emerald-400/70 bg-emerald-400/15 px-2 py-1 font-hud text-[10px] tracking-widest text-emerald-200 hover:bg-emerald-400/25"
              >
                <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                {lang === 'bn' ? 'কৃষক ভিউ' : 'FARMER VIEW'}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLang}
              className="focus-hud border border-cyan-400/70 px-2 py-1 font-hud text-[10px] tracking-widest text-cyan-200"
            >
              {lang === 'bn' ? 'EN' : 'বাং'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-3 py-3 pb-8 sm:px-5">
        <p className="font-plain text-xs text-slate-300">
          {lang === 'bn'
            ? 'এটি সহায়ক সহ-পাইলট। স্থানীয় কৃষি সম্প্রসারণ ও আপনার অভিজ্ঞতাই চূড়ান্ত সিদ্ধান্ত।'
            : 'Assistive co-pilot only. Local extension advice and your field knowledge remain the final call.'}
        </p>

        {/* ── JARVIS Voice Co-Pilot view ── */}
        {hudView === 'jarvis' && (
          <motion.div
            key="jarvis"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="min-h-[600px]"
          >
            <JarvisVoiceAssistant
              lang={lang}
              field={getSampleField(fieldId)}
              analysis={analysis}
              month={obs}
              scenario={scenario}
            />
          </motion.div>
        )}

        {/* ── Orbital Map Command Center view ── */}
        {hudView === 'map' && (<>

        <div className="grid gap-3 lg:grid-cols-[260px_minmax(0,1fr)_300px]">
          <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}>
            <HudPanel>
              <p className="font-hud text-[10px] tracking-[0.28em] text-cyan-300">
                {lang === 'bn' ? 'ক্ষেত্র নির্বাচন' : 'FIELD SELECT'}
              </p>
              <div className="mt-2 space-y-1">
                {SAMPLE_FIELDS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFieldId(f.id)}
                    className={`focus-hud w-full border px-2 py-2 text-left font-plain text-xs ${
                      fieldId === f.id
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-100'
                        : 'border-cyan-500/50 text-slate-200 hover:border-cyan-400/80 hover:bg-cyan-400/10'
                    }`}
                  >
                    <span className="block font-medium">{f.name[lang]}</span>
                    <span className="font-mono-hud text-[10px] text-slate-400">
                      {f.lat.toFixed(2)}°N {f.lng.toFixed(2)}°E · {f.acre} ac
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <SpectralLayerControl
                  lang={lang}
                  layers={layers}
                  onToggle={(id) => setLayers((l) => ({ ...l, [id]: !l[id] }))}
                />
              </div>
              <div className="mt-4 space-y-1 border-t border-cyan-500/50 pt-3">
                <p className="font-hud text-[10px] tracking-[0.2em] text-cyan-400">ADAPTERS</p>
                {ADAPTER_STATUS.map((a) => (
                  <p key={a.id} className="font-plain text-[10px] text-slate-300">
                    <span className="text-amber-300">{a.label}</span> — {a.note}
                  </p>
                ))}
              </div>
            </HudPanel>
          </motion.div>

          <motion.div
            className="flex min-h-[380px] flex-col gap-2"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22 }}
          >
            <div className="min-h-[480px] flex-1">
              <OrbitalFieldMap
                lang={lang}
                field={field}
                month={obs}
                layers={layers}
                stressBoost={stressBoost}
                yearSeries={seriesForYear(field, year)}
                onMonthChange={(m) => setMonth(m)}
              />
            </div>
            <HudPanel>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="font-plain text-xs">
                  <span className="font-hud text-[10px] tracking-widest text-cyan-300">
                    {lang === 'bn' ? 'বছর' : 'YEAR'}
                  </span>
                  <select
                    className="mt-1 w-full border border-cyan-500/60 bg-[#0a1628] px-2 py-1 font-mono-hud text-cyan-100"
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                  >
                    {SAMPLE_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
                <ReactorSlider
                  label={lang === 'bn' ? 'মাস স্ক্রাবার' : 'Month scrubber'}
                  value={month}
                  min={1}
                  max={12}
                  format={(v) => String(Math.round(v)).padStart(2, '0')}
                  onChange={setMonth}
                />
              </div>
              <p className="mt-2 font-plain text-[11px] text-slate-300">{field.provenance[lang]}</p>
            </HudPanel>
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.28 }}>
            <HudPanel>
              <p className="font-hud text-[10px] tracking-[0.28em] text-cyan-300">
                {lang === 'bn' ? 'অগ্রাধিকার থ্রাস্টার' : 'PRIORITY THRUSTERS'}
              </p>
              <div className="mt-3 space-y-3">
                <ReactorSlider label={lang === 'bn' ? 'পানি সংরক্ষণ' : 'Water conservation'} value={priorities.water} min={0} max={100} onChange={setP('water')} />
                <ReactorSlider label={lang === 'bn' ? 'জৈব পদার্থ' : 'Soil organic matter'} value={priorities.soil} min={0} max={100} accent="#10B981" onChange={setP('soil')} />
                <ReactorSlider label={lang === 'bn' ? 'ক্ষয় নিয়ন্ত্রণ' : 'Erosion control'} value={priorities.erosion} min={0} max={100} accent="#EF4444" onChange={setP('erosion')} />
                <ReactorSlider label={lang === 'bn' ? 'নাইট্রোজেন হ্রাস' : 'Nitrogen reduction'} value={priorities.nitrogen} min={0} max={100} accent="#34d399" onChange={setP('nitrogen')} />
                <ReactorSlider label={lang === 'bn' ? 'গোখাদ্য মূল্য' : 'Forage value'} value={priorities.forage} min={0} max={100} accent="#a3e635" onChange={setP('forage')} />
                <ReactorSlider label={lang === 'bn' ? 'নগদ আয়' : 'Cash income'} value={priorities.income} min={0} max={100} accent="#F59E0B" onChange={setP('income')} />
              </div>

              <p className="mt-5 font-hud text-[10px] tracking-[0.28em] text-amber-300">
                {lang === 'bn' ? 'জলবায়ু চাপ সিমুলেটর' : 'CLIMATE STRESS SIMULATOR'}
              </p>
              <div className="mt-3 space-y-3">
                <ReactorSlider
                  label={lang === 'bn' ? 'বৃষ্টির পরিবর্তন' : 'Rainfall shift'}
                  value={scenario.rainfallDeltaPct}
                  min={-30}
                  max={20}
                  accent="#38bdf8"
                  format={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}%`}
                  hint={lang === 'bn' ? 'সংবেদনশীলতা পরীক্ষা, পূর্বাভাস নয়' : 'Sensitivity test, not a forecast'}
                  onChange={(v) => setScenario((s) => ({ ...s, rainfallDeltaPct: v }))}
                />
                <ReactorSlider
                  label={lang === 'bn' ? 'তাপমাত্রা অসঙ্গতি' : 'Temperature anomaly'}
                  value={scenario.tempDeltaC}
                  min={0}
                  max={3.5}
                  step={0.1}
                  accent="#F59E0B"
                  format={(v) => `+${v.toFixed(1)}°C`}
                  onChange={(v) => setScenario((s) => ({ ...s, tempDeltaC: v }))}
                />
              </div>

              <p className="mt-5 font-hud text-[10px] tracking-[0.28em] text-cyan-300">
                {lang === 'bn' ? 'সীমাবদ্ধতা' : 'CONSTRAINT TOGGLES'}
              </p>
              <div className="mt-2 space-y-2 font-plain text-xs">
                <label className="block">
                  {lang === 'bn' ? 'সেচ' : 'Irrigation'}
                  <select
                    className="mt-1 w-full border border-cyan-500/60 bg-[#0a1628] px-2 py-1 font-mono-hud text-cyan-100"
                    value={constraints.irrigation}
                    onChange={(e) =>
                      setConstraints((c) => ({ ...c, irrigation: e.target.value as IrrigationConstraint }))
                    }
                  >
                    <option value="full">{lang === 'bn' ? 'পূর্ণ সেচ' : 'Full irrigation'}</option>
                    <option value="limited">{lang === 'bn' ? 'সীমিত সেচ' : 'Limited irrigation'}</option>
                    <option value="rainfed">{lang === 'bn' ? 'শুধু বৃষ্টি' : 'Rainfed'}</option>
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={constraints.equipment.includes('no-till-drill')}
                    onChange={(e) =>
                      setConstraints((c) => ({
                        ...c,
                        equipment: e.target.checked
                          ? [...c.equipment.filter((x) => x !== 'no-till-drill'), 'no-till-drill']
                          : c.equipment.filter((x) => x !== 'no-till-drill'),
                      }))
                    }
                  />
                  {lang === 'bn' ? 'নো-টিল যন্ত্র আছে' : 'No-till equipment access'}
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={constraints.marketAccess === 'local'}
                    onChange={(e) =>
                      setConstraints((c) => ({
                        ...c,
                        marketAccess: e.target.checked ? 'local' : 'district',
                      }))
                    }
                  />
                  {lang === 'bn' ? 'শুধু স্থানীয় বাজার' : 'Local market focus'}
                </label>
              </div>
            </HudPanel>
          </motion.div>
        </div>

        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-hud text-[10px] tracking-[0.28em] text-cyan-300">
                {lang === 'bn' ? 'হলোগ্রাফিক রোটেশন ডেক' : 'HOLOGRAPHIC ROTATION DECK'}
              </p>
              <p className="font-plain text-xs text-slate-300">
                {lang === 'bn'
                  ? `সুপারিশকৃত সহায়ক বিকল্প: ${analysis.strategies.find((s) => s.id === analysis.recommendedId)?.name.bn ?? '—'}`
                  : `Assistive best-fit: ${analysis.strategies.find((s) => s.id === analysis.recommendedId)?.name.en ?? '—'}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              <DecoderTooltip term="NDVI" lang={lang} />
              <DecoderTooltip term="ET" lang={lang} />
              <DecoderTooltip term="GRACE" lang={lang} />
            </div>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {deck.map((strategy, i) => (
              <HoloCard
                key={strategy.id}
                lang={lang}
                strategy={strategy}
                recommended={strategy.id === analysis.recommendedId}
                index={i}
              />
            ))}
          </div>
        </motion.section>

        <TelemetryTerminal
          lang={lang}
          logs={logs}
          collapsed={!terminalOpen}
          onToggle={() => setTerminalOpen((v) => !v)}
        />

        <p className="text-center font-plain text-[10px] text-slate-500">
          SoilSync by Arekta Team · Barind Tract, Bangladesh · SMAP 9 km downscaled · GRACE ~300 km
        </p>
        </>)}
      </main>
    </div>
  );
};
