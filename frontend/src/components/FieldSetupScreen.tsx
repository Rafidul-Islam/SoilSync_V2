import React, { useEffect, useRef, useState } from 'react';
import {
  BoundarySource,
  FieldConstraints,
  FieldRealityCheck,
  Lang,
  LocationPin,
  MapPoint,
  PlotTwin,
  PriorityWeights,
  SampleField,
} from '../types';
import { FieldMap } from './FieldMap';
import { FieldRealityChecks } from './FieldRealityChecks';
import { LocationDataPanel } from './LocationDataPanel';
import { PlotTwinCard } from './PlotTwinCard';
import { RealMap, type LatLngPoint } from './RealMap';
import { buildPlotTwin } from '../lib/plotTwin';
import { fetchForecast } from '../services/forecastService';
import { fetchLocationData } from '../services/locationDataService';
import { InfoTip, Pill, SectionHeading, tr } from './ui';

interface FieldSetupScreenProps {
  lang: Lang;
  fields: SampleField[];
  field: SampleField;
  boundary: MapPoint[];
  boundarySource: BoundarySource;
  onSelectField: (field: SampleField) => void;
  onBoundaryChange: (points: MapPoint[], source: BoundarySource) => void;
  acre: number;
  onAcreChange: (acre: number) => void;
  farmerName: string;
  farmerPhone: string;
  onFarmerNameChange: (value: string) => void;
  onFarmerPhoneChange: (value: string) => void;
  priorities: PriorityWeights;
  onPriorityChange: (key: keyof PriorityWeights, value: number) => void;
  constraints: FieldConstraints;
  onConstraintsChange: (constraints: FieldConstraints) => void;
  onContinue: () => void;
  realityChecks: FieldRealityCheck | null;
  onRealityChecksChange: (rc: Partial<FieldRealityCheck>) => void;
}

const PRIORITY_CONFIG: {
  key: keyof PriorityWeights;
  label: { en: string; bn: string };
  hint: { en: string; bn: string };
  detail: { en: string; bn: string };
  icon: string;
  color: string;
}[] = [
  {
    key: 'water',
    label: { en: 'Water conservation', bn: 'পানি সাশ্রয়' },
    hint: { en: 'Protect the aquifer and cut pumping', bn: 'জলধারা বাঁচান, পাম্প কমান' },
    detail: {
      en: 'Raises the score of rotations that cut irrigation events and pumped litres. SMAP and GPM drive the evidence.',
      bn: 'যে চক্র সেচ ও পাম্প করা লিটার কমায় তার স্কোর বাড়ায়। SMAP ও GPM প্রমাণ দেয়।',
    },
    icon: 'water_drop',
    color: '#006a69',
  },
  {
    key: 'soil',
    label: { en: 'Soil organic matter', bn: 'মাটির জৈব পদার্থ' },
    hint: { en: 'Build soil carbon and structure', bn: 'মাটির কার্বন ও গঠন উন্নত করুন' },
    detail: {
      en: 'Favours living roots, residue retention, compost and legumes. Local soil tests are still required before liming.',
      bn: 'জীবন্ত শিকড়, অবশিষ্টাংশ, কম্পোস্ট ও ডালকে অগ্রাধিকার দেয়। চুন দেওয়ার আগে মাটি পরীক্ষা দরকার।',
    },
    icon: 'compost',
    color: '#7c5c3b',
  },
  {
    key: 'erosion',
    label: { en: 'Erosion control', bn: 'ক্ষয় নিয়ন্ত্রণ' },
    hint: { en: 'Keep topsoil on the field', bn: 'উপরের মাটি জমিতে ধরে রাখুন' },
    detail: {
      en: 'Uses SRTM slope, bare-soil windows and storm intensity. Cover crops and early canopy close the risky window.',
      bn: 'SRTM ঢাল, খোলা মাটির সময় ও ঝড়ের তীব্রতা ব্যবহার করে। কভার ফসল ও দ্রুত আচ্ছাদন ঝুঁকির সময় কমায়।',
    },
    icon: 'landscape',
    color: '#b45309',
  },
  {
    key: 'nitrogen',
    label: { en: 'Nitrogen reduction', bn: 'নাইট্রোজেন কমানো' },
    hint: { en: 'Replace some urea with legumes', bn: 'ইউরিয়ার কিছুটা ডাল দিয়ে পূরণ করুন' },
    detail: {
      en: 'Credits legume nitrogen fixation. The tool uses a conservative literature range and is not a fertiliser prescription.',
      bn: 'ডালের নাইট্রোজেন সংযোজনকে ক্রেডিট দেয়। টুলটি রক্ষণশীল সাহিত্য-পরিসর ব্যবহার করে, সার-প্রেসক্রিপশন নয়।',
    },
    icon: 'science',
    color: '#2f6f9f',
  },
  {
    key: 'forage',
    label: { en: 'Forage value', bn: 'গোখাদ্যের মূল্য' },
    hint: { en: 'Feed for dairy and livestock', bn: 'দুধ ও পশুর জন্য গোখাদ্য' },
    detail: {
      en: 'Raises forage and dairy rotations. Only choose this if you have animals, storage and a feed buyer.',
      bn: 'গোখাদ্য ও দুগ্ধ চক্রের স্কোর বাড়ায়। পশু, সংরক্ষণ ও গোখাদ্য ক্রেতা থাকলেই বেছে নিন।',
    },
    icon: 'pets',
    color: '#6b7f3a',
  },
  {
    key: 'income',
    label: { en: 'Supplemental cash income', bn: 'অতিরিক্ত নগদ আয়' },
    hint: { en: 'Higher margin, higher market risk', bn: 'বেশি মার্জিন, বেশি বাজার ঝুঁকি' },
    detail: {
      en: 'Weights market potential and expected margin. A confirmed buyer and price range are essential before planting.',
      bn: 'বাজার সম্ভাবনা ও সম্ভাব্য মার্জিনকে ওজন দেয়। বপনের আগে নিশ্চিত ক্রেতা ও দামের পরিসর জরুরি।',
    },
    icon: 'payments',
    color: '#8a5a00',
  },
];

const EQUIPMENT = [
  { id: 'seed-drill', en: 'Seed drill', bn: 'সিড ড্রিল' },
  { id: 'no-till-drill', en: 'No-till / happy seeder', bn: 'নো-টিল / হ্যাপি সিডার' },
  { id: 'sprayer', en: 'Knapsack sprayer', bn: 'ন্যাপস্যাক স্প্রেয়ার' },
  { id: 'thresher', en: 'Thresher', bn: 'মাড়াই যন্ত্র' },
  { id: 'shallow-pump', en: 'Shallow pump', bn: 'অগভীর পাম্প' },
];

const IRRIGATION_OPTIONS: {
  id: FieldConstraints['irrigation'];
  en: string;
  bn: string;
  hintEn: string;
  hintBn: string;
}[] = [
  { id: 'full', en: 'Reliable irrigation', bn: 'নির্ভরযোগ্য সেচ', hintEn: 'Pump quota generally available', hintBn: 'পাম্প কোটা সাধারণত পাওয়া যায়' },
  { id: 'limited', en: 'Limited irrigation', bn: 'সীমিত সেচ', hintEn: 'Enough for 2–3 critical waterings', hintBn: '২–৩টি জরুরি সেচের মতো' },
  { id: 'rainfed', en: 'Rainfed only', bn: 'শুধু বৃষ্টিনির্ভর', hintEn: 'No guaranteed pump water', hintBn: 'নিশ্চিত পাম্প পানি নেই' },
];

const MARKET_OPTIONS: { id: FieldConstraints['marketAccess']; en: string; bn: string }[] = [
  { id: 'local', en: 'Local village market', bn: 'স্থানীয় বাজার' },
  { id: 'district', en: 'District market', bn: 'জেলা বাজার' },
  { id: 'contract', en: 'Contract / buyer', bn: 'চুক্তি / ক্রেতা' },
];

function parseGeoJson(text: string): MapPoint[] {
  const data = JSON.parse(text) as unknown;
  const rings: number[][][] = [];

  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    if (obj.type === 'Polygon' && Array.isArray(obj.coordinates)) {
      const ring = (obj.coordinates as unknown[])[0];
      if (Array.isArray(ring)) rings.push(ring as number[][]);
    } else if (obj.type === 'MultiPolygon' && Array.isArray(obj.coordinates)) {
      const first = (obj.coordinates as unknown[])[0];
      if (Array.isArray(first) && Array.isArray(first[0])) rings.push(first[0] as number[][]);
    }
    for (const key of ['features', 'geometry', 'coordinates']) {
      const child = obj[key];
      if (Array.isArray(child)) child.forEach(visit);
      else if (child && typeof child === 'object') visit(child);
    }
  };

  visit(data);
  const ring = rings.find((r) => r.length >= 3);
  if (!ring) throw new Error('No Polygon geometry found');

  const coords = ring
    .map((pair) => [Number(pair[0]), Number(pair[1])] as [number, number])
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (coords.length < 3) throw new Error('Polygon has fewer than 3 valid vertices');

  const minX = Math.min(...coords.map(([x]) => x));
  const maxX = Math.max(...coords.map(([x]) => x));
  const minY = Math.min(...coords.map(([, y]) => y));
  const maxY = Math.max(...coords.map(([, y]) => y));
  const dx = maxX - minX || 1;
  const dy = maxY - minY || 1;
  const scale = Math.min(80 / dx, 80 / dy);

  return coords.map(([x, y]) => ({
    x: Math.round((10 + (x - minX) * scale + (80 - dx * scale) / 2) * 10) / 10,
    y: Math.round((90 - (y - minY) * scale - (80 - dy * scale) / 2) * 10) / 10,
  }));
}

export const FieldSetupScreen: React.FC<FieldSetupScreenProps> = ({
  lang,
  fields,
  field,
  boundary,
  boundarySource,
  onSelectField,
  onBoundaryChange,
  acre,
  onAcreChange,
  farmerName,
  farmerPhone,
  onFarmerNameChange,
  onFarmerPhoneChange,
  priorities,
  onPriorityChange,
  constraints,
  onConstraintsChange,
  onContinue,
  realityChecks,
  onRealityChecksChange,
}) => {
  const bn = lang === 'bn';
  const [drawing, setDrawing] = useState(false);
  const [draft, setDraft] = useState<MapPoint[]>([]);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // ── Plot Twin state ──────────────────────────────────────────────────────
  const [plotTwin, setPlotTwin] = useState<PlotTwin | null>(null);
  const [twinLoading, setTwinLoading] = useState(false);

  // ── Location pin state ──────────────────────────────────────────────────
  const [locationPin, setLocationPin] = useState<LocationPin | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [showLocPanel, setShowLocPanel] = useState(false);

  // ── Map view toggle: schematic SVG vs real Leaflet map ───────────────────
  const [mapView, setMapView] = useState<'schematic' | 'real'>('schematic');
  // State for the RealMap's drawn polygon (in real lat/lng coords)
  const [realMapPoints, setRealMapPoints] = useState<LatLngPoint[]>([]);
  const [realMapPin, setRealMapPin] = useState<LatLngPoint | null>(null);

  // ── Plot Twin computation ────────────────────────────────────────────────
  useEffect(() => {
    if (!realityChecks?.elevationPosition || !realityChecks?.moistureFeel || !realityChecks?.waterSource) {
      setPlotTwin(null);
      return;
    }
    const lat = realMapPin?.lat ?? locationPin?.lat ?? field.lat;
    const lng = realMapPin?.lng ?? locationPin?.lng ?? field.lng;
    const pinSource: 'pinned' | 'sample' = realMapPin || locationPin ? 'pinned' : 'sample';

    setTwinLoading(true);
    Promise.all([fetchLocationData(lat, lng), fetchForecast(lat, lng)]).then(([locData, forecast]) => {
      const twin = buildPlotTwin({
        fieldId: field.id,
        lat,
        lng,
        pinSource,
        checks: realityChecks,
        forecast,
        climate: locData.climate,
        soil: locData.soil,
        soilClass: field.soilClass,
      });
      setPlotTwin(twin);
      setTwinLoading(false);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realityChecks, realMapPin, locationPin, field.id]);
  /**
   * Convert a real-world lat/lng into the schematic 0–100 SVG space,
   * centred on the currently selected field.
   * The map uses the field's lat/lng as the reference origin.
   * We place the pin relative to the field's sample boundary centroid.
   */
  function latLngToSvg(lat: number, lng: number): MapPoint {
    // Field centroid in real coords
    const refLat = field.lat;
    const refLng = field.lng;
    // 1 degree lat ≈ 111 km; 1 degree lng ≈ 111 km * cos(lat)
    const cosLat = Math.cos((refLat * Math.PI) / 180);
    const dxDeg = (lng - refLng) * cosLat;
    const dyDeg = lat - refLat;
    // Scale: the schematic covers roughly 1 km across ≈ ~0.009° at this latitude
    const scalePx = 100 / 0.012;
    const cx = 50 + dxDeg * scalePx;
    const cy = 50 - dyDeg * scalePx;
    return {
      x: Math.round(Math.min(94, Math.max(6, cx)) * 10) / 10,
      y: Math.round(Math.min(94, Math.max(6, cy)) * 10) / 10,
    };
  }

  /** Build a small square boundary (~0.3 acre schematic) around the pin. */
  function pinToBoundary(svgPoint: MapPoint): MapPoint[] {
    const r = 7; // radius in SVG units
    return [
      { x: Math.round((svgPoint.x - r) * 10) / 10, y: Math.round((svgPoint.y - r) * 10) / 10 },
      { x: Math.round((svgPoint.x + r) * 10) / 10, y: Math.round((svgPoint.y - r) * 10) / 10 },
      { x: Math.round((svgPoint.x + r) * 10) / 10, y: Math.round((svgPoint.y + r) * 10) / 10 },
      { x: Math.round((svgPoint.x - r) * 10) / 10, y: Math.round((svgPoint.y + r) * 10) / 10 },
    ];
  }

  function applyPin(lat: number, lng: number) {
    const svgPoint = latLngToSvg(lat, lng);
    const pin: LocationPin = { lat, lng, svgPoint };
    setLocationPin(pin);
    setLocError(null);
    onBoundaryChange(pinToBoundary(svgPoint), 'pinned');
    setDrawing(false);
    setDraft([]);
    setShowLocPanel(false);
  }

  function handleGeolocate() {
    if (!navigator.geolocation) {
      setLocError(bn ? 'এই ব্রাউজার জিওলোকেশন সমর্থন করে না।' : 'Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setManualLat(pos.coords.latitude.toFixed(6));
        setManualLng(pos.coords.longitude.toFixed(6));
        applyPin(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setLocating(false);
        setLocError(
          bn
            ? `অবস্থান পাওয়া যায়নি: ${err.message}`
            : `Could not get location: ${err.message}`,
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function handleManualPin() {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setLocError(bn ? 'অক্ষাংশ সঠিক নয় (−90 থেকে 90)।' : 'Invalid latitude (must be −90 to 90).');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setLocError(bn ? 'দ্রাঘিমাংশ সঠিক নয় (−180 থেকে 180)।' : 'Invalid longitude (must be −180 to 180).');
      return;
    }
    applyPin(lat, lng);
  }

  function clearPin() {
    setLocationPin(null);
    setManualLat('');
    setManualLng('');
    setLocError(null);
    setRealMapPin(null);
    setRealMapPoints([]);
    onBoundaryChange(field.boundary, 'sample');
  }
  // ────────────────────────────────────────────────────────────────────────

  const startDrawing = () => {
    setDraft([]);
    setDrawing(true);
    setUploadNote(null);
  };

  const finishDrawing = () => {
    if (draft.length < 3) return;
    onBoundaryChange(draft, 'drawn');
    setDrawing(false);
    setDraft([]);
  };

  const handleAddPoint = (point: MapPoint) => {
    setDraft((prev) => [...prev, point]);
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const points = parseGeoJson(text);
      onBoundaryChange(points, 'geojson');
      setDrawing(false);
      setDraft([]);
      setUploadNote(
        bn
          ? 'GeoJSON সীমা লোড হয়েছে (স্যাম্পল স্কেল)। সার্ভে-গ্রেড যাচাই করুন।'
          : 'GeoJSON boundary loaded (schematic scale). Validate against a survey.',
      );
    } catch {
      setUploadNote(
        bn
          ? 'এই ফাইল থেকে Polygon পড়া যায়নি। GeoJSON Polygon বা Feature দিন।'
          : 'Could not read a Polygon from that file. Upload a GeoJSON Polygon or Feature.',
      );
    } finally {
      event.target.value = '';
    }
  };

  const toggleEquipment = (id: string) => {
    const has = constraints.equipment.includes(id);
    onConstraintsChange({
      ...constraints,
      equipment: has
        ? constraints.equipment.filter((e) => e !== id)
        : [...constraints.equipment, id],
    });
  };

  const sourceLabel =
    boundarySource === 'sample'
      ? bn ? 'নমুনা সীমা' : 'Sample boundary'
      : boundarySource === 'drawn'
        ? bn ? 'আপনার আঁকা সীমা' : 'Your drawn boundary'
        : boundarySource === 'pinned'
          ? bn ? 'পিন করা অবস্থান' : 'Pinned location'
          : bn ? 'আপলোড করা GeoJSON' : 'Uploaded GeoJSON';

  return (
    <div className="space-y-7">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#d8ebfa] bg-[#00172d] px-5 py-6 text-white shadow-sm sm:px-7">
        <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-[#006a69]/35 blur-2xl" />
        <div className="relative max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="mint">NASA EARTH OBSERVATIONS × LOCAL AGRONOMY</Pill>
            <Pill tone="amber">{bn ? 'সহায়ক সিদ্ধান্ত, প্রেসক্রিপশন নয়' : 'Assistive, never a prescription'}</Pill>
          </div>
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            {bn ? 'আপনার জমি, আপনার অগ্রাধিকার, প্রমাণসহ বিকল্প।' : 'Your field. Your priorities. Evidence-backed options.'}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#acc9ee] sm:text-[15px]">
            {bn
              ? 'জমির সীমা বাছুন, নাসার মাটি-পানি-তাপের সংকেত দেখুন এবং কোন ফসল চক্র আপনার ঝুঁকি কমাবে তা তুলনা করুন। প্রতিটি সুপারিশের সাথে অনিশ্চয়তা ও স্থানীয় যাচাইয়ের তালিকা থাকবে।'
              : 'Choose a field, read the NASA soil–water–heat signals, and compare which rotation reduces your risk. Every recommendation carries its uncertainty and a local validation checklist.'}
          </p>
          <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
            <span className="rounded-full bg-white/10 px-2.5 py-1">SMAP · GRACE-FO · ECOSTRESS</span>
            <span className="rounded-full bg-white/10 px-2.5 py-1">GPM · POWER · Landsat · SRTM</span>
            <span className="rounded-full bg-white/10 px-2.5 py-1">{bn ? 'নমুনা ডেটা ২০১৯–২০২৫' : 'Sample data 2019–2025'}</span>
          </div>
        </div>
      </section>

      {/* Step 1: field */}
      <section className="space-y-3">
        <SectionHeading
          eyebrow={bn ? 'ধাপ ১' : 'Step 1'}
          title={bn ? 'জমি বেছে নিন বা সীমা আঁকুন' : 'Choose a field or draw a boundary'}
          sub={
            bn
              ? 'ডেমোর জন্য চারটি বরেন্দ্র নমুনা জমি আছে। চাইলে নিজের পলিগন আঁকুন বা GeoJSON আপলোড করুন — সব হিসাব একই ইঞ্জিনে চলবে।'
              : 'Four Barind sample fields are ready. Or draw your own polygon / upload GeoJSON — the same engine will analyse it.'
          }
        />

        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {fields.map((f) => {
            const active = field.id === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectField(f)}
                className={`rounded-2xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-[#006a69] bg-[#eaf5ff] ring-2 ring-[#006a69]/30'
                    : 'border-[#d8ebfa] bg-white hover:border-[#006a69]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#00172d]">{f.name[lang]}</p>
                    <p className="text-[11px] text-[#43474d]">{f.district[lang]}</p>
                  </div>
                  {active && <Pill tone="mint">{bn ? 'নির্বাচিত' : 'Selected'}</Pill>}
                </div>
                <div className="mt-2 flex flex-wrap gap-1 text-[10px]">
                  <span className="rounded-full bg-[#d8ebfa] px-2 py-0.5 font-bold text-[#00172d]">
                    {f.acre} {bn ? 'একর' : 'acre'}
                  </span>
                  <span className="rounded-full bg-[#f6faff] px-2 py-0.5 font-semibold text-[#43474d]">
                    {f.slopePct}% {bn ? 'ঢাল' : 'slope'}
                  </span>
                  <span className="rounded-full bg-[#f6faff] px-2 py-0.5 font-semibold text-[#43474d]">
                    pH {f.pH}
                  </span>
                </div>
                <p className="mt-2 text-[11px] leading-snug text-[#43474d]">
                  {bn ? 'বর্তমান: ' : 'Current: '}
                  {f.currentRotation[lang]}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Map + field detail */}
      {/* Map + field detail */}
      <section className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="rounded-3xl border border-[#d8ebfa] bg-white p-3 shadow-sm">
          {/* ── Map view tab switcher ─────────────────────────────────── */}
          <div className="mb-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMapView('schematic')}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${
                mapView === 'schematic'
                  ? 'bg-[#00172d] text-white'
                  : 'border border-[#d8ebfa] bg-[#f6faff] text-[#43474d] hover:border-[#006a69]'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">map</span>
              {bn ? 'স্কিম্যাটিক' : 'Schematic'}
            </button>
            <button
              type="button"
              onClick={() => setMapView('real')}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${
                mapView === 'real'
                  ? 'bg-[#006a69] text-white'
                  : 'border border-[#d8ebfa] bg-[#f6faff] text-[#43474d] hover:border-[#006a69]'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">satellite_alt</span>
              {bn ? 'রিয়েল ম্যাপ' : 'Real map'}
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700">
                NEW
              </span>
            </button>
            <span className="ml-auto text-[10px] text-[#73777e]">
              {mapView === 'real'
                ? (bn ? '© OpenStreetMap' : '© OpenStreetMap')
                : (bn ? 'স্কিম্যাটিক · NASA ঝুঁকি ওভারলে' : 'Schematic · NASA risk overlays')}
            </span>
          </div>

          {/* ── Real Leaflet map ─────────────────────────────────────── */}
          {mapView === 'real' && (
            <RealMap
              lang={lang}
              field={field}
              drawnPoints={realMapPoints}
              onDrawnPointsChange={setRealMapPoints}
              locationPin={realMapPin}
              onLocationPinChange={(pin) => {
                setRealMapPin(pin);
                if (pin) {
                  // Mirror into schematic pin for the existing SVG map
                  const cosLat = Math.cos((field.lat * Math.PI) / 180);
                  const scalePx = 100 / 0.012;
                  const svgPoint = {
                    x: Math.round(Math.min(94, Math.max(6, 50 + (pin.lng - field.lng) * cosLat * scalePx)) * 10) / 10,
                    y: Math.round(Math.min(94, Math.max(6, 50 - (pin.lat - field.lat) * scalePx)) * 10) / 10,
                  };
                  setLocationPin({ lat: pin.lat, lng: pin.lng, svgPoint });
                } else {
                  setLocationPin(null);
                }
              }}
              onBoundaryReady={(schematic, source) => {
                onBoundaryChange(schematic, source);
              }}
              className="h-[310px] sm:h-[400px]"
            />
          )}

          {/* ── Schematic SVG map (original, all features preserved) ─── */}
          {mapView === 'schematic' && (
            <>
              <FieldMap
                lang={lang}
                field={field}
                boundary={drawing ? draft : boundary}
                showLayers={{ erosion: true, heat: true, moisture: true, frost: true }}
                drawing={drawing}
                onAddPoint={handleAddPoint}
                locationPin={locationPin}
                className="h-[310px] sm:h-[380px]"
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Pill tone={drawing ? 'amber' : boundarySource === 'sample' ? 'neutral' : boundarySource === 'pinned' ? 'red' : 'mint'}>
                  {drawing ? (bn ? 'আঁকা চলছে' : 'Drawing') : sourceLabel}
                </Pill>
                {!drawing ? (
                  <>
                    {/* Location pin toggle button */}
                    <button
                      type="button"
                      onClick={() => { setShowLocPanel((v) => !v); setLocError(null); }}
                      className={`min-h-[40px] rounded-full border px-3.5 text-xs font-bold transition-colors ${
                        showLocPanel || locationPin
                          ? 'border-red-500 bg-red-50 text-red-700 hover:bg-red-100'
                          : 'border-[#d8ebfa] bg-[#fff7f7] text-red-700 hover:border-red-400'
                      }`}
                    >
                      📍 {locationPin
                        ? (bn ? 'পিন সরান' : 'Remove pin')
                        : (bn ? 'অবস্থান পিন করুন' : 'Pin my location')}
                    </button>
                    <button
                      type="button"
                      onClick={startDrawing}
                      className="min-h-[40px] rounded-full bg-[#006a69] px-3.5 text-xs font-bold text-white hover:bg-[#00504f]"
                    >
                      {bn ? '＋ সীমা আঁকুন' : '＋ Draw boundary'}
                    </button>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="min-h-[40px] rounded-full border border-[#d8ebfa] bg-[#f6faff] px-3.5 text-xs font-bold text-[#00172d] hover:border-[#006a69]"
                    >
                      {bn ? '⤒ GeoJSON আপলোড' : '⤒ Upload GeoJSON'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearPin();
                        setShowLocPanel(false);
                        setUploadNote(null);
                      }}
                      className="min-h-[40px] rounded-full px-3 text-xs font-semibold text-[#43474d] hover:text-[#006a69]"
                    >
                      {bn ? 'নমুনায় ফিরুন' : 'Reset to sample'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={finishDrawing}
                      disabled={draft.length < 3}
                      className="min-h-[40px] rounded-full bg-[#006a69] px-3.5 text-xs font-bold text-white disabled:bg-[#c3c6ce]"
                    >
                      {bn ? `✓ শেষ করুন (${draft.length} বিন্দু)` : `✓ Finish (${draft.length} pins)`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft((p) => p.slice(0, -1))}
                      disabled={!draft.length}
                      className="min-h-[40px] rounded-full border border-[#d8ebfa] bg-white px-3.5 text-xs font-bold text-[#43474d] disabled:opacity-40"
                    >
                      {bn ? '↶ ফিরিয়ে নিন' : '↶ Undo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDrawing(false); setDraft([]); }}
                      className="min-h-[40px] rounded-full px-3 text-xs font-semibold text-[#43474d]"
                    >
                      {bn ? 'বাতিল' : 'Cancel'}
                    </button>
                  </>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept=".geojson,.json,application/geo+json,application/json"
                  onChange={handleUpload}
                  className="hidden"
                />
              </div>

              {/* ── Location pin panel (schematic) ───────────────────── */}
              {showLocPanel && !locationPin && (
                <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-3.5 space-y-3">
                  <div className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-[20px] text-red-600 mt-0.5">location_on</span>
                    <div>
                      <p className="text-xs font-bold text-red-800">
                        {bn ? 'জমির আসল অবস্থান পিন করুন' : 'Pin your actual field location'}
                      </p>
                      <p className="text-[11px] text-red-600 leading-snug mt-0.5">
                        {bn
                          ? 'জিপিএস ব্যবহার করুন অথবা ম্যানুয়ালি অক্ষাংশ ও দ্রাঘিমাংশ লিখুন।'
                          : 'Use GPS or type the latitude and longitude manually.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleGeolocate}
                    disabled={locating}
                    className="flex w-full items-center justify-center gap-2 min-h-[44px] rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {locating
                      ? <><span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />{bn ? 'অবস্থান খোঁজা হচ্ছে…' : 'Locating…'}</>
                      : <><span className="material-symbols-outlined text-[18px]">my_location</span>{bn ? 'জিপিএস দিয়ে সনাক্ত করুন' : 'Detect via GPS'}</>}
                  </button>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-px bg-red-200" />
                    <span className="text-[10px] font-bold text-red-400 uppercase tracking-widest">{bn ? 'অথবা' : 'or'}</span>
                    <div className="flex-1 h-px bg-red-200" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] font-bold text-red-700 uppercase tracking-wide">{bn ? 'অক্ষাংশ' : 'Latitude'}</span>
                      <input type="number" step="0.000001" min="-90" max="90" placeholder="24.6052"
                        value={manualLat} onChange={(e) => setManualLat(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-mono text-[#00172d] outline-none focus:ring-2 focus:ring-red-400" />
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-bold text-red-700 uppercase tracking-wide">{bn ? 'দ্রাঘিমাংশ' : 'Longitude'}</span>
                      <input type="number" step="0.000001" min="-180" max="180" placeholder="88.5872"
                        value={manualLng} onChange={(e) => setManualLng(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-mono text-[#00172d] outline-none focus:ring-2 focus:ring-red-400" />
                    </label>
                  </div>
                  <button type="button" onClick={handleManualPin} disabled={!manualLat || !manualLng}
                    className="flex w-full items-center justify-center gap-2 min-h-[44px] rounded-xl border-2 border-red-600 bg-white px-4 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-40">
                    <span className="material-symbols-outlined text-[18px]">push_pin</span>
                    {bn ? 'এই স্থানে পিন করুন' : 'Pin this location'}
                  </button>
                  {locError && <p className="rounded-xl bg-red-100 px-3 py-2 text-[11px] font-semibold text-red-700">⚠ {locError}</p>}
                  <p className="text-[10px] leading-snug text-red-500">
                    {bn
                      ? 'পিনটি স্কিম্যাটিক মানচিত্রে প্রদর্শিত হবে। প্রকৃত মাঠের সীমানা সার্ভে বা অফিসিয়াল জিওডেটা দিয়ে যাচাই করুন।'
                      : 'The pin will appear on the schematic map. Validate actual boundaries with a survey or official geodata.'}
                  </p>
                </div>
              )}

              {/* Active pin info */}
              {locationPin && (
                <div className="mt-3 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-3">
                  <span className="material-symbols-outlined text-[22px] text-red-600 flex-shrink-0">location_on</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-red-800">{bn ? 'পিন করা অবস্থান' : 'Pinned location'}</p>
                    <p className="text-[11px] font-mono text-red-700 mt-0.5">{locationPin.lat.toFixed(6)}°N, {locationPin.lng.toFixed(6)}°E</p>
                    <p className="text-[10px] text-red-500 mt-1 leading-snug">
                      {bn
                        ? 'এই পিনের চারপাশে একটি ডিফল্ট সীমানা তৈরি হয়েছে। সঠিক সীমানার জন্য পলিগন আঁকুন।'
                        : 'A default boundary was created around this pin. Draw a polygon for precise boundaries.'}
                    </p>
                  </div>
                  <button type="button" onClick={clearPin}
                    className="flex-shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100" aria-label="Remove pin">✕</button>
                </div>
              )}

              {uploadNote && <p className="mt-2 text-[11px] font-semibold text-[#8a5a00]">{uploadNote}</p>}
            </>
          )}

          <p className="mt-2 text-[10px] leading-snug text-[#73777e]">
            {mapView === 'real'
              ? (bn
                  ? 'রিয়েল ম্যাপে আঁকা পলিগন ও পিন স্বয়ংক্রিয়ভাবে বিশ্লেষণ ইঞ্জিনে যায়। সার্ভে-গ্রেড নির্ভুলতার জন্য আনুষ্ঠানিক ডেটা ব্যবহার করুন।'
                  : 'Polygon and pin drawn on the real map feed directly into the analysis engine. Use official geodata for survey-grade accuracy.')
              : (bn
                  ? 'নমুনা সীমা শুধু ইন্টারঅ্যাকশনের জন্য। বাস্তব সীমানা সার্ভে বা জিওডেটা দিয়ে যাচাই করুন।'
                  : 'Sample boundaries are for interaction only. Validate real boundaries with a survey or official geodata.')}
          </p>
        </div>

        <div className="space-y-3">
          <div className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
                  {bn ? 'জমির প্রোফাইল' : 'FIELD PROFILE'}
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#00172d]">{field.name[lang]}</h3>
                <p className="text-xs text-[#43474d]">
                  {field.district[lang]} · {field.lat.toFixed(2)}°N, {field.lng.toFixed(2)}°E
                </p>
              </div>
              <Pill tone="mint">{field.soilClass}</Pill>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { l: bn ? 'মাটির ধরন' : 'Soil', v: field.texture[lang] },
                { l: bn ? 'ঢাল' : 'Slope', v: `${field.slopePct}%` },
                { l: bn ? 'জৈব পদার্থ' : 'Organic matter', v: `${field.organicMatterPct}%` },
                { l: bn ? 'বৃষ্টি (বার্ষিক)' : 'Rainfall / year', v: `${field.annualRainfallMm} mm` },
                { l: bn ? 'ভূগর্ভস্থ প্রবণতা' : 'Aquifer trend', v: `${field.groundwaterTrendMPerYear} m/yr` },
                { l: bn ? 'বর্তমান চক্র' : 'Current rotation', v: field.currentRotation[lang] },
              ].map((item) => (
                <div key={item.l} className="rounded-xl bg-[#f6faff] p-2.5">
                  <p className="text-[9px] font-bold uppercase tracking-wide text-[#73777e]">{item.l}</p>
                  <p className="mt-0.5 text-[11px] font-bold leading-snug text-[#00172d]">{item.v}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
                  {bn ? 'জমির পরিমাণ' : 'FIELD SIZE'}
                </p>
                <p className="mt-1 text-xl font-extrabold text-[#00172d]">
                  {acre.toFixed(2)} {bn ? 'একর' : 'acre'}
                </p>
              </div>
              <Pill tone="mint">≈ {(acre * 3.025).toFixed(1)} {bn ? 'বিঘা' : 'bigha'}</Pill>
            </div>
            <input
              type="range"
              min="0.25"
              max="10"
              step="0.25"
              value={acre}
              onChange={(e) => onAcreChange(parseFloat(e.target.value))}
              className="mt-3 w-full accent-[#006a69]"
              aria-label={bn ? 'জমির পরিমাণ' : 'Field acreage'}
            />
            <div className="flex justify-between text-[10px] text-[#73777e]">
              <span>0.25</span>
              <span>10 {bn ? 'একর' : 'acre'}</span>
            </div>
          </div>

          <div className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'রিভিউ ব্রিফের জন্য' : 'FOR THE REVIEW BRIEF'}
            </p>
            <div className="mt-2 space-y-2">
              <label className="block text-[11px] font-bold text-[#43474d]">
                {bn ? 'কৃষকের নাম (ঐচ্ছিক)' : 'Farmer name (optional)'}
                <input
                  value={farmerName}
                  onChange={(e) => onFarmerNameChange(e.target.value)}
                  placeholder={bn ? 'যেমন: রফিকুল ইসলাম' : 'e.g. Rafiqul Islam'}
                  className="mt-1 w-full rounded-xl border border-[#d8ebfa] bg-[#f6faff] px-3 py-2.5 text-sm font-medium text-[#00172d] outline-none focus:ring-2 focus:ring-[#006a69]"
                />
              </label>
              <label className="block text-[11px] font-bold text-[#43474d]">
                {bn ? 'মোবাইল (ঐচ্ছিক)' : 'Phone (optional)'}
                <input
                  value={farmerPhone}
                  onChange={(e) => onFarmerPhoneChange(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="mt-1 w-full rounded-xl border border-[#d8ebfa] bg-[#f6faff] px-3 py-2.5 text-sm font-medium text-[#00172d] outline-none focus:ring-2 focus:ring-[#006a69]"
                />
              </label>
            </div>
            <p className="mt-2 text-[10px] leading-snug text-[#73777e]">
              {bn
                ? 'নাম ও ফোন শুধু আপনার ডিভাইসে থাকে। কোনো সার্ভারে পাঠানো হয় না।'
                : 'Name and phone stay on this device. Nothing is sent to a server.'}
            </p>
          </div>
        </div>
      </section>

      {/* ── Live data for pinned real-map location ───────────────────────── */}
      {mapView === 'real' && (realMapPin || realMapPoints.length >= 3) && (() => {
        const pinLat = realMapPin?.lat ?? (realMapPoints.reduce((s, p) => s + p.lat, 0) / realMapPoints.length);
        const pinLng = realMapPin?.lng ?? (realMapPoints.reduce((s, p) => s + p.lng, 0) / realMapPoints.length);
        return (
          <section className="rounded-3xl border border-[#d8ebfa] bg-[#f6faff] p-4 shadow-sm sm:p-5">
            <LocationDataPanel lat={pinLat} lng={pinLng} lang={lang} />
          </section>
        );
      })()}

      {/* ── Plot Twin ────────────────────────────────────────────────────── */}
      <section className="space-y-4">
        <SectionHeading
          eyebrow={bn ? 'ধাপ ২ক' : 'Step 2a'}
          title={bn ? 'মাঠ বাস্তবতা পরীক্ষা' : 'Field Reality Checks'}
          sub={
            bn
              ? 'তিনটি প্রশ্নের উত্তর দিন। এগুলো উপগ্রহ ও জলবায়ু ডেটার মোটা পূর্বানুমান সমন্বয় করে — পরিমাপ নয়।'
              : 'Answer three questions. They adjust the coarse satellite/climate prior — they are not measurements.'
          }
        />
        <FieldRealityChecks
          lang={lang}
          value={realityChecks ?? {}}
          onChange={onRealityChecksChange}
        />

        {/* Provenance note when pin is far from sample field */}
        {(realMapPin || locationPin) && (
          <div className="rounded-xl border border-[#d8ebfa] bg-[#f6faff] px-3 py-2.5 flex items-start gap-2">
            <span className="material-symbols-outlined text-[15px] text-[#006a69] mt-0.5 flex-shrink-0">info</span>
            <p className="text-[11px] leading-relaxed text-[#43474d]">
              {bn
                ? 'জলবায়ু ও মাটির ডেটা পিন করা অবস্থানের জন্য। মাটি ও ফসলের প্রেক্ষাপট নির্বাচিত নমুনা জমির।'
                : 'Climate and soil data are for the pinned location. Soil and crop context comes from the selected sample field.'}
            </p>
          </div>
        )}

        {realityChecks?.elevationPosition && realityChecks?.moistureFeel && realityChecks?.waterSource ? (
          twinLoading ? (
            <div className="flex items-center justify-center gap-2 py-6">
              <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#006a69] border-t-transparent" />
              <span className="text-sm text-[#43474d]">
                {bn ? 'প্লট টুইন তৈরি হচ্ছে…' : 'Building Plot Twin…'}
              </span>
            </div>
          ) : plotTwin ? (
            <PlotTwinCard twin={plotTwin} lang={lang} />
          ) : null
        ) : (
          <div className="rounded-2xl border border-dashed border-[#c3c6ce] bg-[#f6faff] p-4 text-center">
            <p className="text-sm text-[#43474d]">
              {bn
                ? 'তিনটি প্রশ্নের উত্তর দিন প্লট টুইন তৈরি করতে।'
                : 'Answer all three questions above to build the Plot Twin.'}
            </p>
          </div>
        )}
      </section>

      {/* Priorities */}
      <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
        <SectionHeading
          eyebrow={bn ? 'ধাপ ২' : 'Step 2'}
          title={bn ? 'আপনার অগ্রাধিকার ঠিক করুন' : 'Set your priorities'}
          sub={
            bn
              ? 'ভারসাম্য বদলালে সুপারিশ বদলাবে। এগুলো কোনো বাধ্যতামূলক আদেশ নয় — আপনার বাস্তব অবস্থার সাথে মিলিয়ে নিন।'
              : 'Change the balance and the recommendation changes. These are weights, not prescriptions — keep them honest to your situation.'
          }
          action={
            <Pill tone="neutral">
              {bn ? '৬টি অগ্রাধিকার' : '6 priorities'}
            </Pill>
          }
        />
        <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {PRIORITY_CONFIG.map((p) => (
            <div key={p.key}>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`priority-${p.key}`} className="flex items-center gap-2 text-sm font-bold text-[#00172d]">
                  <span className="material-symbols-outlined text-[20px]" style={{ color: p.color }}>
                    {p.icon}
                  </span>
                  {p.label[lang]}
                  <InfoTip label={p.label[lang]}>{p.detail[lang]}</InfoTip>
                </label>
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-extrabold"
                  style={{ backgroundColor: `${p.color}18`, color: p.color }}
                >
                  {priorities[p.key]}%
                </span>
              </div>
              <p className="mt-0.5 pl-7 text-[11px] text-[#73777e]">{p.hint[lang]}</p>
              <input
                id={`priority-${p.key}`}
                type="range"
                min="0"
                max="100"
                step="5"
                value={priorities[p.key]}
                onChange={(e) => onPriorityChange(p.key, parseInt(e.target.value, 10))}
                className="mt-2 w-full accent-[#006a69]"
                aria-valuetext={`${priorities[p.key]}%`}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Constraints */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#006a69]">water_drop</span>
            <h3 className="text-sm font-bold text-[#00172d]">{bn ? 'সেচের সীমা' : 'Irrigation availability'}</h3>
          </div>
          <div className="mt-3 space-y-2">
            {IRRIGATION_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => onConstraintsChange({ ...constraints, irrigation: o.id })}
                className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  constraints.irrigation === o.id
                    ? 'border-[#006a69] bg-[#98f2f0]/25 ring-1 ring-[#006a69]'
                    : 'border-[#d8ebfa] bg-[#f6faff] hover:border-[#006a69]/60'
                }`}
              >
                <span className="block text-xs font-bold text-[#00172d]">{o[lang]}</span>
                <span className="mt-0.5 block text-[10px] text-[#73777e]">
                  {bn ? o.hintBn : o.hintEn}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#006a69]">agriculture</span>
            <h3 className="text-sm font-bold text-[#00172d]">{bn ? 'যন্ত্রপাতি' : 'Equipment available'}</h3>
          </div>
          <div className="mt-3 space-y-2">
            {EQUIPMENT.map((e) => {
              const checked = constraints.equipment.includes(e.id);
              return (
                <label
                  key={e.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1.5 text-xs font-semibold text-[#43474d] hover:bg-[#f6faff]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleEquipment(e.id)}
                    className="h-4 w-4 rounded border-[#c3c6ce] accent-[#006a69]"
                  />
                  {e[lang]}
                </label>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#006a69]">storefront</span>
            <h3 className="text-sm font-bold text-[#00172d]">{bn ? 'বাজার প্রবেশ' : 'Market access'}</h3>
          </div>
          <div className="mt-3 space-y-2">
            {MARKET_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onConstraintsChange({ ...constraints, marketAccess: m.id })}
                className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                  constraints.marketAccess === m.id
                    ? 'border-[#006a69] bg-[#98f2f0]/25 text-[#00172d] ring-1 ring-[#006a69]'
                    : 'border-[#d8ebfa] bg-[#f6faff] text-[#43474d] hover:border-[#006a69]/60'
                }`}
              >
                {m[lang]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Guardrail + CTA */}
      <section className="rounded-3xl border border-[#d8ebfa] bg-[#eaf5ff] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#0b2c4a] text-[#98f2f0]">
            <span className="material-symbols-outlined text-[22px]">handshake</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#00172d]">
              {bn ? 'মানুষ-কেন্দ্রিক সীমা (Human-in-the-loop guardrail)' : 'Human-in-the-loop guardrail'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#43474d]">
              {bn
                ? 'এই টুল কোনো ফসল, সার বা বীজ কেনার নির্দেশ দেয় না। এটি প্রশ্ন তৈরি করে, প্রমাণ দেখায় এবং আপনার কৃষি সম্প্রসারণ কর্মকর্তার সাথে আলোচনার জন্য একটি ব্রিফ তৈরি করে।'
                : 'This tool does not order a crop, fertiliser or seed purchase. It frames questions, shows evidence, and creates a brief for a conversation with your extension officer.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onContinue}
          className="mt-4 flex min-h-[54px] w-full items-center justify-between rounded-2xl bg-[#006a69] px-4 py-3 text-left text-white shadow-md transition-colors hover:bg-[#00504f]"
        >
          <span>
            <span className="block text-base font-bold">{bn ? 'মানচিত্র ও সময়রেখা দেখুন' : 'Explore the map & timeline'}</span>
            <span className="mt-0.5 block text-[11px] font-medium text-[#98f2f0]">
              {bn ? 'NASA সংকেত, ঝুঁকি ও খরা-পরিস্থিতি' : 'NASA signals, risks and climate stress tests'}
            </span>
          </span>
          <span className="material-symbols-outlined">arrow_forward</span>
        </button>
      </section>
    </div>
  );
};
