/**
 * JarvisVoiceAssistant.tsx
 *
 * Cinematic JARVIS Holographic Voice & AI Agronomist Co-Pilot.
 *
 * Four orb states:
 *   STANDBY   – breathing cyan concentric rings + rotating HUD arcs + particles
 *   LISTENING – 64 radial equalizer bars (Web Audio API when available; simulated otherwise)
 *   PROCESSING – counter-rotating rings + laser sweep + cross-reference readout
 *   SPEAKING  – emerald-cyan modulation waves + mute override
 *
 * No new npm dependencies — pure SVG + Web Speech API + Web Audio API.
 * Graceful fallback to text-input + animation when Speech API is blocked/unsupported.
 */

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CornerBrackets } from './hud/CornerBrackets';
import { ScanlineOverlay } from './hud/ScanlineOverlay';
import { HudPanel } from './hud/HudPanel';
import { DecoderTooltip } from './hud/DecoderTooltip';
import {
  ClimateScenario,
  FieldAnalysis,
  Lang,
  MonthlyObservation,
  SampleField,
} from '../types';
import { zoneCallout } from '../data/nasaFusedTelemetry';

// ─── Types ───────────────────────────────────────────────────────────────────

type OrbState = 'standby' | 'listening' | 'processing' | 'speaking';

interface EvidenceBadge {
  label: string;
  value: string;
  color: string;
}

interface JarvisResponse {
  id: string;
  question: string;
  answer: string;
  badges: EvidenceBadge[];
  disclaimer: string;
}

// ─── Preset voice triggers ────────────────────────────────────────────────────

interface VoiceChip {
  id: string;
  label: { en: string; bn: string };
  intent: 'dryout' | 'compare' | 'rainfall' | 'erosion';
}

const VOICE_CHIPS: VoiceChip[] = [
  {
    id: 'dryout',
    label: { en: 'Why is my north slope drying out so fast?', bn: 'উত্তর ঢাল এত দ্রুত শুকিয়ে যাচ্ছে কেন?' },
    intent: 'dryout',
  },
  {
    id: 'compare',
    label: { en: 'Compare winter rye vs. crimson clover for my soil.', bn: 'রাই বনাম ক্রিমসন ক্লোভার — কোনটা ভালো?' },
    intent: 'compare',
  },
  {
    id: 'rainfall',
    label: { en: 'What happens if rainfall drops 20%?', bn: 'বৃষ্টি ২০% কমলে ফসলের কী হবে?' },
    intent: 'rainfall',
  },
  {
    id: 'erosion',
    label: { en: 'When is my field most vulnerable to erosion?', bn: 'জমি কখন ক্ষয়ের সবচেয়ে বেশি ঝুঁকিতে?' },
    intent: 'erosion',
  },
];

// ─── Intent-based response engine ────────────────────────────────────────────

function buildResponse(
  intent: VoiceChip['intent'] | 'unknown',
  field: SampleField,
  analysis: FieldAnalysis,
  month: MonthlyObservation,
  scenario: ClimateScenario,
  lang: Lang,
): JarvisResponse {
  const d = analysis.diagnostics;
  const rec = analysis.strategies.find((s) => s.id === analysis.recommendedId);
  const isBn = lang === 'bn';

  const disclaimer = isBn
    ? 'এটি সহায়ক তথ্য মাত্র। বীজের হার, বালাইয়ের চাপ ও স্থানীয় বাজার বিষয়ে কৃষি সম্প্রসারণ কর্মকর্তার সাথে যোগাযোগ করুন।'
    : 'This is assistive information only. Please verify seed rates, local pest pressure, and market access with your local extension agronomist before making any investment.';

  if (intent === 'dryout') {
    return {
      id: 'dryout',
      question: isBn ? 'উত্তর ঢাল এত দ্রুত শুকিয়ে যাচ্ছে কেন?' : 'Why is my north slope drying out so fast?',
      answer: isBn
        ? `${field.name.bn}-এ ${field.slopePct}% ঢালে বৃষ্টির পানি দ্রুত গড়িয়ে যায়। বর্তমান SMAP রুট-জোন আর্দ্রতা ${month.smapRoot.toFixed(2)} m³/m³ — স্বাভাবিক থেকে কম। ESI মান ${month.esi.toFixed(2)} মানে মাটি সক্রিয়ভাবে বাষ্পীভূত হচ্ছে। সরিষা-মুগ রোটেশনে সেসবানিয়া কভার ক্রপ মাটির আর্দ্রতা ধরে রাখতে পারে।`
        : `At ${field.slopePct}% slope in ${field.name.en}, rainfall runs off before it can soak in. Current SMAP root-zone moisture is ${month.smapRoot.toFixed(2)} m³/m³ — below the healthy threshold of 0.22. Your ESI of ${month.esi.toFixed(2)} confirms the soil is evaporating faster than it can recharge. A sesbania cover crop in the mustard-mung rotation can hold topsoil moisture and cut this runoff by an estimated 30–40%.`,
      badges: [
        { label: 'SMAP Root', value: `${month.smapRoot.toFixed(2)} m³/m³`, color: '#00F0FF' },
        { label: 'ESI Stress', value: month.esi.toFixed(2), color: '#F59E0B' },
        { label: 'SRTM Slope', value: `${field.slopePct}%`, color: '#94a3b8' },
        { label: 'Erosion Risk', value: `${d.erosionRisk}/100`, color: '#EF4444' },
      ],
      disclaimer,
    };
  }

  if (intent === 'compare') {
    return {
      id: 'compare',
      question: isBn ? 'রাই বনাম ক্রিমসন ক্লোভার — কোনটা ভালো?' : 'Compare winter rye vs. crimson clover for my soil.',
      answer: isBn
        ? `pH ${field.pH} এবং ${field.organicMatterPct}% জৈব পদার্থ সহ ${field.name.bn}-এর মাটিতে ক্রিমসন ক্লোভার সামান্য এগিয়ে। এটি ৮০–১০০ কেজি N/হেক্টর স্থির করে এবং SRTM ঢালে ভালো মাটি আচ্ছাদন দেয়। তবে BRRI অনুমোদিত বীজ পাওয়া কঠিন হতে পারে — স্থানীয় কৃষি অফিসে নিশ্চিত করুন।`
        : `For ${field.name.en}'s soil (pH ${field.pH}, OM ${field.organicMatterPct}%) crimson clover holds a slight edge. It fixes 80–100 kg N/hectare and provides better ground cover on your ${field.slopePct}% SRTM slope. Winter rye is a solid backup — faster establishment, more drought-tolerant. Neither is BRRI-validated locally: check seed availability with your extension office first.`,
      badges: [
        { label: 'Field pH', value: `${field.pH}`, color: '#10B981' },
        { label: 'Org. Matter', value: `${field.organicMatterPct}%`, color: '#10B981' },
        { label: 'NDVI', value: month.ndvi.toFixed(2), color: '#06b6d4' },
        { label: 'N Credit', value: rec ? `+${rec.metrics.nitrogenCreditKgAcre} kg/ac` : '—', color: '#34d399' },
      ],
      disclaimer,
    };
  }

  if (intent === 'rainfall') {
    const rain20 = scenario.rainfallDeltaPct <= -20
      ? isBn ? 'বর্তমানে সিমুলেট করা হচ্ছে' : 'currently being simulated'
      : isBn ? 'জলবায়ু সিমুলেটরে −20% সেট করুন' : 'set Climate Reactor to −20% to simulate live';
    return {
      id: 'rainfall',
      question: isBn ? 'বৃষ্টি ২০% কমলে ফসলের কী হবে?' : 'What happens if rainfall drops 20%?',
      answer: isBn
        ? `−20% বৃষ্টিতে ${field.name.bn}-এ বার্ষিক ঘাটতি ${Math.round(d.waterDeficitMm * 1.4)} মিমি পর্যন্ত বাড়বে। বোরোর ২৮ সেচ সম্পূর্ণ নিশ্চিত করা কঠিন হয়ে পড়বে এবং মাটি দ্রুত শুকিয়ে যাবে। সরিষা-মুগ রোটেশনে সেচ মাত্র ২-৩ বার লাগে — খরার বছরেও কার্যকর। (${rain20})`
        : `A 20% rainfall drop adds roughly ${Math.round(d.waterDeficitMm * 0.4)} mm to your existing ${d.waterDeficitMm} mm annual ET-rain deficit in ${field.name.en}. Boro's 28 required irrigations become very hard to guarantee under BMDA's 980-hour pump cap. The water-smart mustard-mung rotation needs only 2–3 irrigations — it's resilient in exactly this scenario. (${rain20})`,
      badges: [
        { label: 'Current Deficit', value: `${d.waterDeficitMm} mm`, color: '#38bdf8' },
        { label: 'GPM Precip', value: `${month.precipMm.toFixed(0)} mm/mo`, color: '#38bdf8' },
        { label: 'Boro Irrigations', value: '28×', color: '#EF4444' },
        { label: 'Mustard Irrigations', value: '2×', color: '#10B981' },
      ],
      disclaimer,
    };
  }

  if (intent === 'erosion') {
    const bareLabel = d.bareMonths.length
      ? isBn
        ? `${d.bareMonths.length} মাস খোলা মাটি`
        : `${d.bareMonths.length} bare-soil months`
      : isBn ? 'খোলা মাটির সময় কম' : 'low bare-soil exposure';
    return {
      id: 'erosion',
      question: isBn ? 'জমি কখন ক্ষয়ের সবচেয়ে বেশি ঝুঁকিতে?' : 'When is my field most vulnerable to erosion?',
      answer: isBn
        ? `Landsat NDVI-এর তথ্য অনুযায়ী ${field.name.bn}-এ ${bareLabel} পাওয়া গেছে। ${field.slopePct}% ঢালে এই সময়গুলোতে ভারী বৃষ্টিতে মাটি সরে যেতে পারে। ক্ষয় ঝুঁকি স্কোর ${d.erosionRisk}/100। সেসবানিয়া কভার ক্রপ এই ঝুঁকি ৩০–৫০% কমাতে পারে।`
        : `Landsat NDVI data shows ${bareLabel} for ${field.name.en}. On your ${field.slopePct}% SRTM-derived slope, these are the windows when a single heavy monsoon event can remove the most topsoil. Your erosion risk score is ${d.erosionRisk}/100. A sesbania cover crop or mulch during the fallow window can reduce this risk by an estimated 30–50%.`,
      badges: [
        { label: 'Erosion Risk', value: `${d.erosionRisk}/100`, color: '#EF4444' },
        { label: 'Bare Months', value: `${d.bareMonths.length}`, color: '#F59E0B' },
        { label: 'SRTM Slope', value: `${field.slopePct}%`, color: '#94a3b8' },
        { label: 'NDVI Mean', value: `${d.meanNdvi.toFixed(2)}`, color: '#10B981' },
      ],
      disclaimer,
    };
  }

  // Unknown intent — generic field summary
  return {
    id: 'generic',
    question: isBn ? 'প্রশ্ন' : 'Query',
    answer: isBn
      ? `${field.name.bn}-এ বর্তমান NDVI ${month.ndvi.toFixed(2)}, SMAP আর্দ্রতা ${month.smapRoot.toFixed(2)} m³/m³, LST ${month.lstC.toFixed(1)}°C। সুপারিশকৃত বিকল্প: ${rec?.name.bn ?? '—'}।`
      : `${field.name.en}: NDVI ${month.ndvi.toFixed(2)}, SMAP root-zone ${month.smapRoot.toFixed(2)} m³/m³, LST ${month.lstC.toFixed(1)}°C. Best-fit rotation: ${rec?.name.en ?? '—'}. Use the preset chips below for deeper analysis.`,
    badges: [
      { label: 'NDVI', value: month.ndvi.toFixed(2), color: '#10B981' },
      { label: 'SMAP', value: `${month.smapRoot.toFixed(2)}`, color: '#00F0FF' },
      { label: 'LST', value: `${month.lstC.toFixed(1)}°C`, color: '#F59E0B' },
      { label: 'Confidence', value: `${analysis.confidencePct}%`, color: '#94a3b8' },
    ],
    disclaimer,
  };
}

/** Keyword → intent router */
function detectIntent(text: string): VoiceChip['intent'] | 'unknown' {
  const t = text.toLowerCase();
  if (/(dry|moisture|slope|শুকিয়|আর্দ্রতা|ঢাল)/.test(t)) return 'dryout';
  if (/(compare|rye|clover|vs|বনাম|তুলনা)/.test(t)) return 'compare';
  if (/(rainfall|rain|drop|বৃষ্টি|কম)/.test(t)) return 'rainfall';
  if (/(erosion|vulnerable|bare|ক্ষয়|ঝুঁকি)/.test(t)) return 'erosion';
  return 'unknown';
}

// ─── Orb SVG ─────────────────────────────────────────────────────────────────

const ORB_SIZE = 220;
const CX = ORB_SIZE / 2;

interface OrbProps {
  state: OrbState;
  bars: number[];  // 64 values 0–1 for equalizer
  uid: string;
}

const NeuralCoreOrb: React.FC<OrbProps> = ({ state, bars, uid }) => {
  const isSpeaking    = state === 'speaking';
  const isListening   = state === 'listening';
  const isProcessing  = state === 'processing';
  const isStandby     = state === 'standby';

  // Animated ring radii
  const rings = [38, 54, 70, 86, 102];

  // Particle positions (fixed, 12 particles)
  const particles = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        return { x: CX + 94 * Math.cos(angle), y: CX + 94 * Math.sin(angle) };
      }),
    [],
  );

  // HUD arc segments (decorative corner arcs)
  const arcSegs = useMemo(
    () =>
      [0, 90, 180, 270].map((startDeg) => {
        const r = 110;
        const a0 = (startDeg * Math.PI) / 180;
        const a1 = ((startDeg + 55) * Math.PI) / 180;
        const x0 = CX + r * Math.cos(a0);
        const y0 = CX + r * Math.sin(a0);
        const x1 = CX + r * Math.cos(a1);
        const y1 = CX + r * Math.sin(a1);
        return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      }),
    [],
  );

  // Core color based on state
  const coreColor   = isSpeaking ? '#10B981' : isProcessing ? '#a855f7' : '#00F0FF';
  const glowColor   = isSpeaking ? '#10B981' : isProcessing ? '#a855f7' : '#00F0FF';
  const ringOpacity = isListening ? 0.35 : isProcessing ? 0.55 : 0.2;

  return (
    <svg
      width={ORB_SIZE}
      height={ORB_SIZE}
      viewBox={`0 0 ${ORB_SIZE} ${ORB_SIZE}`}
      className="overflow-visible"
      role="img"
      aria-label={`JARVIS neural core — ${state}`}
    >
      <defs>
        <radialGradient id={`core-bg-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%"   stopColor={coreColor} stopOpacity="0.18" />
          <stop offset="60%"  stopColor={coreColor} stopOpacity="0.04" />
          <stop offset="100%" stopColor="#030712"   stopOpacity="0" />
        </radialGradient>
        <filter id={`glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`glow-soft-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" />
        </filter>
      </defs>

      {/* Background radial fill */}
      <circle cx={CX} cy={CX} r={110} fill={`url(#core-bg-${uid})`} />

      {/* Concentric rings */}
      {rings.map((r, i) => (
        <circle
          key={r}
          cx={CX}
          cy={CX}
          r={r}
          fill="none"
          stroke={coreColor}
          strokeWidth={i === 0 ? 1.5 : 0.7}
          opacity={ringOpacity + i * 0.03}
          strokeDasharray={isProcessing ? `${r * 0.4} ${r * 0.2}` : undefined}
          style={
            isProcessing
              ? {
                  animation: `radar-sweep ${2 + i * 0.4}s linear infinite ${i % 2 === 0 ? '' : 'reverse'}`,
                  transformOrigin: `${CX}px ${CX}px`,
                }
              : isStandby
              ? { animation: `standby-breathe ${3 + i * 0.4}s ease-in-out infinite alternate` }
              : undefined
          }
        />
      ))}

      {/* Rotating HUD arc segments */}
      {arcSegs.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={coreColor}
          strokeWidth="1.5"
          opacity={0.55}
          style={{
            animation: `radar-sweep ${isProcessing ? 1.2 : 12}s linear infinite ${i % 2 === 0 ? '' : 'reverse'}`,
            transformOrigin: `${CX}px ${CX}px`,
          }}
        />
      ))}

      {/* Processing laser sweep */}
      {isProcessing && (
        <line
          x1={CX}
          y1={CX}
          x2={CX}
          y2={CX - 108}
          stroke="#a855f7"
          strokeWidth="1.5"
          opacity="0.8"
          style={{ animation: 'radar-sweep 0.9s linear infinite', transformOrigin: `${CX}px ${CX}px` }}
        />
      )}

      {/* Speaking modulation waves */}
      {isSpeaking &&
        [0.55, 0.72, 0.9].map((phase, i) => (
          <circle
            key={i}
            cx={CX}
            cy={CX}
            r={40 + i * 20}
            fill="none"
            stroke="#10B981"
            strokeWidth="1.5"
            opacity={phase}
            style={{ animation: `pulse-ring ${1.1 + i * 0.3}s ease-out infinite` }}
          />
        ))}

      {/* 64 Radial equalizer bars (listening state) */}
      {isListening &&
        bars.map((v, i) => {
          const angle = (i / bars.length) * Math.PI * 2 - Math.PI / 2;
          const innerR = 44;
          const outerR = 44 + v * 56;
          return (
            <line
              key={i}
              x1={CX + innerR * Math.cos(angle)}
              y1={CX + innerR * Math.sin(angle)}
              x2={CX + outerR * Math.cos(angle)}
              y2={CX + outerR * Math.sin(angle)}
              stroke={v > 0.6 ? '#F59E0B' : '#00F0FF'}
              strokeWidth="1.8"
              opacity={0.7 + v * 0.3}
            />
          );
        })}

      {/* Standby subtle particles */}
      {isStandby &&
        particles.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={1.4}
            fill={coreColor}
            opacity="0.5"
            style={{ animation: `pulse-ring ${2 + (i % 4) * 0.5}s ease-out infinite` }}
          />
        ))}

      {/* Core inner glow circle */}
      <circle
        cx={CX}
        cy={CX}
        r={34}
        fill={coreColor}
        fillOpacity="0.08"
        filter={`url(#glow-soft-${uid})`}
      />
      <circle
        cx={CX}
        cy={CX}
        r={28}
        fill="none"
        stroke={coreColor}
        strokeWidth="2"
        filter={`url(#glow-${uid})`}
        opacity={0.9}
        style={
          isSpeaking
            ? { animation: 'arc-pulse 0.8s ease-in-out infinite' }
            : isStandby
            ? { animation: 'arc-pulse 2.6s ease-in-out infinite' }
            : undefined
        }
      />

      {/* Core center icon */}
      <text
        x={CX}
        y={CX + 1}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={glowColor}
        fontSize="20"
        fontFamily="'Share Tech Mono', monospace"
        filter={`url(#glow-${uid})`}
        opacity={0.9}
      >
        {isListening ? '◉' : isProcessing ? '⟳' : isSpeaking ? '◈' : '⊕'}
      </text>
    </svg>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

export interface JarvisVoiceAssistantProps {
  lang: Lang;
  field: SampleField;
  analysis: FieldAnalysis;
  month: MonthlyObservation;
  scenario: ClimateScenario;
}

export const JarvisVoiceAssistant: React.FC<JarvisVoiceAssistantProps> = ({
  lang,
  field,
  analysis,
  month,
  scenario,
}) => {
  const uid = useId().replace(/:/g, '');
  const isBn = lang === 'bn';

  // ── Core state ──────────────────────────────────────────────────────────
  const [orbState, setOrbState]       = useState<OrbState>('standby');
  const [transcript, setTranscript]   = useState('');
  const [interimText, setInterimText] = useState('');
  const [responses, setResponses]     = useState<JarvisResponse[]>([]);
  const [speakId, setSpeakId]         = useState<string | null>(null);
  const [textInput, setTextInput]     = useState('');
  const [bars, setBars]               = useState<number[]>(Array(64).fill(0));
  const [micSupported, setMicSupported] = useState(true);

  // ── Refs ─────────────────────────────────────────────────────────────────
  const recogRef         = useRef<any>(null);
  const audioCtxRef      = useRef<AudioContext | null>(null);
  const analyserRef      = useRef<AnalyserNode | null>(null);
  const rafRef           = useRef<number>(0);
  const synthUtterRef    = useRef<SpeechSynthesisUtterance | null>(null);
  const simIntervalRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const responseEndRef   = useRef<HTMLDivElement>(null);

  // Check Speech API support once
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setMicSupported(!!SR);
  }, []);

  // Auto-scroll to latest response
  useEffect(() => {
    responseEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [responses]);

  // ── Audio visualizer helpers ─────────────────────────────────────────────

  const startRealBars = useCallback(() => {
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        ctx.createMediaStreamSource(stream).connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const normalised = Array.from(data).map((v) => v / 255);
          setBars(normalised);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      })
      .catch(() => startSimBars());
  }, []);

  const startSimBars = useCallback(() => {
    let t = 0;
    simIntervalRef.current = setInterval(() => {
      t += 0.18;
      setBars(
        Array.from({ length: 64 }, (_, i) => {
          const base = Math.sin(t + i * 0.3) * 0.4 + 0.45;
          const spike = i % 7 === 0 ? Math.abs(Math.sin(t * 2.5 + i)) * 0.4 : 0;
          return Math.min(1, Math.max(0, base + spike));
        }),
      );
    }, 50);
  }, []);

  const stopBars = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current  = null;
    analyserRef.current  = null;
    setBars(Array(64).fill(0));
  }, []);

  // ── Speaking helpers ─────────────────────────────────────────────────────

  const speak = useCallback(
    (text: string, id: string) => {
      try {
        const synth = window.speechSynthesis;
        if (!synth) return;
        synth.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = isBn ? 'bn-BD' : 'en-US';
        u.rate = 0.92;
        u.pitch = 1.05;
        synthUtterRef.current = u;
        u.onstart = () => { setSpeakId(id); setOrbState('speaking'); };
        u.onend   = () => { setSpeakId(null); setOrbState('standby'); };
        u.onerror = () => { setSpeakId(null); setOrbState('standby'); };
        synth.speak(u);
      } catch { /* TTS unavailable */ }
    },
    [isBn],
  );

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    setSpeakId(null);
    setOrbState('standby');
  }, []);

  // ── Main pipeline: text/intent → processing → response → speak ──────────

  const processQuery = useCallback(
    (text: string) => {
      const intent = detectIntent(text);
      setTranscript(text);
      setInterimText('');
      setOrbState('processing');

      setTimeout(() => {
        const resp = buildResponse(intent, field, analysis, month, scenario, lang);
        setResponses((prev) => [resp, ...prev].slice(0, 6));
        setOrbState('speaking');
        speak(resp.answer, resp.id);
      }, 1600);
    },
    [field, analysis, month, scenario, lang, speak],
  );

  // ── Microphone trigger ───────────────────────────────────────────────────

  const handleMic = useCallback(() => {
    if (orbState === 'listening') {
      recogRef.current?.stop();
      stopBars();
      setOrbState('standby');
      return;
    }
    if (orbState === 'speaking') {
      stopSpeaking();
      return;
    }

    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      // Fallback: use text input area
      setOrbState('listening');
      startSimBars();
      setTimeout(() => {
        stopBars();
        processQuery(textInput || (isBn ? 'বোরো নাকি সরিষা' : 'Boro or mustard'));
      }, 2200);
      return;
    }

    const recog = new SR();
    recogRef.current = recog;
    recog.lang = isBn ? 'bn-BD' : 'en-US';
    recog.interimResults = true;
    recog.continuous = false;

    recog.onstart = () => {
      setOrbState('listening');
      startRealBars();
    };
    recog.onresult = (e: any) => {
      let interim = '';
      let final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      setInterimText(interim);
      if (final) {
        recog.stop();
        stopBars();
        processQuery(final.trim());
      }
    };
    recog.onerror  = () => { stopBars(); setOrbState('standby'); };
    recog.onend    = () => { stopBars(); };
    recog.start();
  }, [orbState, startRealBars, startSimBars, stopBars, stopSpeaking, processQuery, textInput, isBn]);

  // ── Preset chip trigger ──────────────────────────────────────────────────

  const handleChip = useCallback(
    (chip: VoiceChip) => {
      if (orbState === 'speaking') stopSpeaking();
      setTranscript(chip.label[lang]);
      setInterimText('');
      setOrbState('listening');
      startSimBars();
      setTimeout(() => {
        stopBars();
        setOrbState('processing');
        setTimeout(() => {
          const resp = buildResponse(chip.intent, field, analysis, month, scenario, lang);
          setResponses((prev) => [resp, ...prev].slice(0, 6));
          setOrbState('speaking');
          speak(resp.answer, resp.id);
        }, 1600);
      }, 900);
    },
    [orbState, stopSpeaking, startSimBars, stopBars, field, analysis, month, scenario, lang, speak],
  );

  // ── Text submit ──────────────────────────────────────────────────────────

  const handleTextSubmit = useCallback(() => {
    const q = textInput.trim();
    if (!q) return;
    setTextInput('');
    if (orbState === 'speaking') stopSpeaking();
    processQuery(q);
  }, [textInput, orbState, stopSpeaking, processQuery]);

  // ── State label ─────────────────────────────────────────────────────────

  const stateLabel = (() => {
    if (orbState === 'listening')  return isBn ? '[ শুনছি... ]' : '[ LISTENING... ]';
    if (orbState === 'processing') return isBn ? '[ SMAP + ECOSTRESS + মাটি ক্রস-রেফারেন্স... ]' : '[ CROSS-REFERENCING SMAP + ECOSTRESS + LOCAL SOIL DATA... ]';
    if (orbState === 'speaking')   return isBn ? '[ J.A.R.V.I.S. উত্তর দিচ্ছে ]' : '[ J.A.R.V.I.S. RESPONDING ]';
    return isBn ? '[ স্ট্যান্ডবাই — অনুগ্রহ করে বলুন ]' : '[ STANDBY — AWAITING VOCAL INPUT ]';
  })();

  const stateColor =
    orbState === 'listening'  ? 'text-amber-300'  :
    orbState === 'processing' ? 'text-purple-400' :
    orbState === 'speaking'   ? 'text-emerald-400':
                                'text-cyan-300';

  // ── Mic button label ─────────────────────────────────────────────────────

  const micIcon =
    orbState === 'listening'  ? 'stop'          :
    orbState === 'speaking'   ? 'volume_off'    :
    orbState === 'processing' ? 'hourglass_top' :
                                'mic';

  const micLabel =
    orbState === 'listening'  ? (isBn ? 'বন্ধ'   : 'STOP')   :
    orbState === 'speaking'   ? (isBn ? 'নিরব'   : 'MUTE')   :
    orbState === 'processing' ? (isBn ? 'অপেক্ষা' : 'WAIT')  :
                                (isBn ? 'বলুন'   : 'SPEAK');

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="hud-grid relative flex min-h-full flex-col bg-[#030712] text-slate-100">
      <ScanlineOverlay />

      {/* ── Header ── */}
      <div className="relative z-20 border-b border-cyan-500/60 px-4 py-3">
        <p className="font-hud text-[10px] tracking-[0.32em] text-cyan-300">
          AREKTA // SOILSYNC
        </p>
        <h2 className="font-hud text-base text-slate-100">
          {isBn ? 'J.A.R.V.I.S. কৃষি সহ-পাইলট' : 'J.A.R.V.I.S. AGRONOMIST CO-PILOT'}
        </h2>
        <p className="mt-0.5 font-plain text-xs text-slate-500">
          {isBn
            ? `${field.name.bn} · ${field.acre} একর · ${field.district.bn}`
            : `${field.name.en} · ${field.acre} ac · ${field.district.en}`}
          {!micSupported && (
            <span className="ml-2 text-amber-400">
              {isBn ? '(মাইক্রোফোন অনুপলব্ধ — টাইপ বা চিপ ব্যবহার করুন)' : '(Mic unavailable — use chips or type)'}
            </span>
          )}
        </p>
      </div>

      <div className="relative z-20 flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">

        {/* ── Neural Core Orb + state label ── */}
        <div className="flex flex-col items-center gap-3">
          {/* Orb wrapper — clickable */}
          <button
            type="button"
            onClick={handleMic}
            className="relative focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            aria-label={micLabel}
            disabled={orbState === 'processing'}
            style={{ cursor: orbState === 'processing' ? 'wait' : 'pointer' }}
          >
            <NeuralCoreOrb state={orbState} bars={bars} uid={uid} />
            {/* Mic label below orb */}
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2">
              <span className="flex items-center gap-1 border border-cyan-400/40 bg-[#030712]/80 px-2 py-0.5 font-hud text-[9px] tracking-widest text-cyan-200">
                <span className="material-symbols-outlined text-[13px]">{micIcon}</span>
                {micLabel}
              </span>
            </div>
          </button>

          {/* State readout */}
          <p
            className={`font-mono-hud text-[11px] tracking-widest ${stateColor}`}
            style={{ animation: orbState !== 'standby' ? 'timeline-pulse 1.1s ease-in-out infinite' : undefined }}
          >
            {stateLabel}
          </p>

          {/* Live interim transcript bar */}
          {(interimText || transcript) && (
            <div
              className="w-full max-w-xl border border-cyan-400/70 bg-[#0a1628] px-3 py-2"
              style={{ animation: 'callout-in 0.2s ease both' }}
            >
              <p className="font-hud text-[9px] tracking-widest text-cyan-400">
                {isBn ? '◉ ভয়েস ইনপুট' : '◉ VOCAL INPUT'}
              </p>
              <p className="mt-0.5 font-plain text-sm italic text-slate-200">
                {interimText || transcript}
                {orbState === 'listening' && (
                  <span className="ml-1 inline-block h-3 w-0.5 animate-pulse bg-cyan-400 align-middle" />
                )}
              </p>
            </div>
          )}
        </div>

        {/* ── Preset voice chips ── */}
        <div>
          <p className="mb-2 font-hud text-[10px] tracking-[0.28em] text-cyan-300">
            {isBn ? 'প্রিসেট প্রশ্ন' : 'QUICK-TRIGGER VOICE COMMANDS'}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {VOICE_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleChip(chip)}
                disabled={orbState === 'processing'}
                className="group relative overflow-hidden border border-cyan-500/60 bg-[#0a1628] px-3 py-2.5 text-left font-plain text-xs text-slate-200 transition-colors hover:border-cyan-400 hover:bg-cyan-400/12 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 disabled:opacity-40"
              >
                <span
                  className="pointer-events-none absolute left-0 top-0 h-full w-0.5"
                  style={{ background: '#00F0FF', opacity: 0.6 }}
                />
                <span className="font-hud text-[8px] tracking-widest text-cyan-400">
                  {isBn ? '▸ ভয়েস প্রম্পট' : '▸ VOICE PROMPT'}
                </span>
                <p className="mt-0.5 leading-snug">{chip.label[lang]}</p>
              </button>
            ))}
          </div>
        </div>

        {/* ── Text input fallback ── */}
        <div className="flex gap-2">
          <input
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleTextSubmit()}
            placeholder={isBn ? 'অথবা এখানে টাইপ করুন…' : 'Or type your question here…'}
            className="flex-1 border border-cyan-500/60 bg-[#0a1628] px-3 py-2 font-plain text-sm text-slate-200 placeholder-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400/50"
          />
          <button
            type="button"
            onClick={handleTextSubmit}
            disabled={!textInput.trim() || orbState === 'processing'}
            className="border border-cyan-400/70 bg-cyan-400/15 px-3 py-2 font-hud text-[10px] tracking-widest text-cyan-200 hover:bg-cyan-400/25 disabled:opacity-40 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
          >
            <span className="material-symbols-outlined text-[16px]">send</span>
          </button>
        </div>

        {/* ── Holographic response cards ── */}
        {responses.length > 0 && (
          <div className="space-y-3">
            <p className="font-hud text-[10px] tracking-[0.28em] text-cyan-300">
              {isBn ? 'J.A.R.V.I.S. উত্তর' : 'J.A.R.V.I.S. RESPONSE DECK'}
            </p>
            {responses.map((resp, idx) => (
              <ResponseCard
                key={resp.id + idx}
                resp={resp}
                lang={lang}
                isActive={speakId === resp.id}
                onSpeak={() => speak(resp.answer, resp.id)}
                onStop={stopSpeaking}
              />
            ))}
          </div>
        )}

        {/* Spacer for scroll */}
        <div ref={responseEndRef} className="h-2" />
      </div>
    </div>
  );
};

// ─── Response Card ────────────────────────────────────────────────────────────

const ResponseCard: React.FC<{
  resp: JarvisResponse;
  lang: Lang;
  isActive: boolean;
  onSpeak: () => void;
  onStop: () => void;
}> = ({ resp, lang, isActive, onSpeak, onStop }) => {
  const isBn = lang === 'bn';
  return (
    <article
      className="relative overflow-hidden hud-glass"
      style={{
        boxShadow: isActive
          ? '0 0 28px rgba(16,185,129,0.25), inset 0 0 40px rgba(16,185,129,0.06)'
          : '0 0 18px rgba(0,240,255,0.08)',
        animation: 'callout-in 0.25s ease both',
      }}
    >
      <CornerBrackets color={isActive ? 'rgba(16,185,129,0.85)' : 'rgba(0,240,255,0.7)'} />

      {/* Top accent bar */}
      <div
        className="h-0.5 w-full"
        style={{ background: isActive ? '#10B981' : '#00F0FF', opacity: 0.7 }}
      />

      <div className="relative z-10 p-3 sm:p-4">
        {/* Question echo */}
        <p className="font-hud text-[9px] tracking-widest text-slate-500">
          {isBn ? '◈ কৃষকের প্রশ্ন' : '◈ FARMER QUERY'}
        </p>
        <p className="mt-0.5 font-plain text-xs italic text-slate-400">
          "{resp.question}"
        </p>

        {/* Main answer */}
        <p className="mt-3 font-plain text-sm leading-relaxed text-slate-100">
          {resp.answer}
        </p>

        {/* NASA Evidence badges */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {resp.badges.map((b) => (
            <span
              key={b.label}
              className="inline-flex items-center gap-1 border px-2 py-0.5 font-mono-hud text-[10px]"
              style={{ borderColor: b.color, color: b.color, background: b.color + '22' }}
            >
              <span className="font-hud text-[8px] tracking-widest opacity-90">{b.label}</span>
              <span className="font-bold">{b.value}</span>
            </span>
          ))}
          {/* Decoder pill shortcuts */}
          <DecoderTooltip term="SMAP" lang={lang} />
          <DecoderTooltip term="NDVI" lang={lang} />
        </div>

        {/* Controls */}
        <div className="mt-3 flex items-center gap-2">
          {isActive ? (
            <button
              type="button"
              onClick={onStop}
              className="flex items-center gap-1 border border-emerald-400/80 bg-emerald-400/15 px-2 py-1 font-hud text-[9px] tracking-widest text-emerald-200 hover:bg-emerald-400/25 focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
              style={{ animation: 'arc-pulse 0.9s ease-in-out infinite' }}
            >
              <span className="material-symbols-outlined text-[13px]">volume_off</span>
              {isBn ? 'বন্ধ / MUTE' : 'MUTE / STOP AUDIO'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSpeak}
              className="flex items-center gap-1 border border-cyan-400/70 bg-cyan-400/15 px-2 py-1 font-hud text-[9px] tracking-widest text-cyan-200 hover:bg-cyan-400/25 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            >
              <span className="material-symbols-outlined text-[13px]">volume_up</span>
              {isBn ? 'শুনুন' : 'SPEAK'}
            </button>
          )}
        </div>

        {/* Epistemic humility footer */}
        <p className="mt-3 border-t border-cyan-500/50 pt-2 font-plain text-[10px] leading-snug text-slate-400">
          <span className="text-amber-400">⚠ </span>
          {resp.disclaimer}
        </p>
      </div>
    </article>
  );
};
