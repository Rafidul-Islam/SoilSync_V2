/**
 * RealMap — Leaflet-based interactive real-world map for FieldSetupScreen.
 *
 * Uses OpenStreetMap tiles (no API key, free). Leaflet + its CSS are loaded
 * via dynamic import so they don't bloat the initial bundle.
 *
 * Features:
 *   - Click-to-draw polygon directly on the real map
 *   - Drop a single location pin by clicking in "pin" mode
 *   - GPS geolocation button
 *   - Manual lat/lng coordinate entry
 *   - Draggable vertices to refine the polygon
 *   - Dashed sample-boundary overlay so the farmer sees the reference
 *   - Emits schematic MapPoints (0–100 space) for the rotation engine
 *
 * The schematic FieldMap (ExploreScreen, HUD) is NOT replaced — this is
 * an additional real-map tab in FieldSetupScreen only.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang, MapPoint, SampleField } from '../types';

// ── Shared types exported to FieldSetupScreen ────────────────────────────────

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface RealMapProps {
  lang: Lang;
  field: SampleField;
  drawnPoints: LatLngPoint[];
  onDrawnPointsChange: (pts: LatLngPoint[]) => void;
  locationPin: LatLngPoint | null;
  onLocationPinChange: (pin: LatLngPoint | null) => void;
  /** Emits schematic boundary + source tag back to the engine. */
  onBoundaryReady: (schematic: MapPoint[], source: 'drawn' | 'pinned') => void;
  className?: string;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Project real lat/lng to schematic 0–100 SVG space. */
function toSchematic(pts: LatLngPoint[], refLat: number, refLng: number): MapPoint[] {
  if (!pts.length) return [];
  const cosLat = Math.cos((refLat * Math.PI) / 180);
  const scale = 100 / 0.012;
  return pts.map(({ lat, lng }) => ({
    x: Math.round(Math.min(94, Math.max(6, 50 + (lng - refLng) * cosLat * scale)) * 10) / 10,
    y: Math.round(Math.min(94, Math.max(6, 50 - (lat - refLat) * scale)) * 10) / 10,
  }));
}

/** Build a small square (~55 m) around a single pin. */
function pinSquare(lat: number, lng: number): LatLngPoint[] {
  const d = 0.0005;
  return [
    { lat: lat + d, lng: lng - d },
    { lat: lat + d, lng: lng + d },
    { lat: lat - d, lng: lng + d },
    { lat: lat - d, lng: lng - d },
  ];
}

// ── Component ─────────────────────────────────────────────────────────────────

export const RealMap: React.FC<RealMapProps> = ({
  lang,
  field,
  drawnPoints,
  onDrawnPointsChange,
  locationPin,
  onLocationPinChange,
  onBoundaryReady,
  className = '',
}) => {
  const bn = lang === 'bn';
  const containerRef = useRef<HTMLDivElement>(null);

  // We store the Leaflet module and map instance in refs so effects can access them
  // without being listed as dependencies (they never change after init).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const LRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const polygonLayerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markerLayersRef = useRef<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pinLayerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sampleLayerRef = useRef<any>(null);

  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<'view' | 'draw' | 'pin'>('view');
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [showCoords, setShowCoords] = useState(false);

  // ── 1. Dynamically load Leaflet + CSS ───────────────────────────────────
  useEffect(() => {
    if (LRef.current) return;
    // Both imports in a single Promise.all so they resolve together
    Promise.all([
      import('leaflet'),
      import('leaflet/dist/leaflet.css' as string),
    ]).then(([leafletModule]) => {
      // Leaflet is a UMD/CJS module. Bundlers and test mocks differ on whether
      // the API appears on `default` or on the module namespace, so normalise.
      const L = ((leafletModule as { default?: unknown }).default ??
        leafletModule) as typeof import('leaflet');
      // Fix Leaflet default icon path under Vite
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconUrl: new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
        iconRetinaUrl: new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href,
        shadowUrl: new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
      });
      LRef.current = L;
      setLoaded(true);
    });
  }, []);

  // ── 2. Initialise map once Leaflet is ready and container exists ─────────
  useEffect(() => {
    if (!loaded || !containerRef.current || mapRef.current) return;
    const L = LRef.current;

    const map = L.map(containerRef.current, {
      center: [field.lat, field.lng],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // ── 3. Cleanup on unmount ────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // ── 4. Re-centre when field switches ────────────────────────────────────
  useEffect(() => {
    mapRef.current?.setView([field.lat, field.lng], 15, { animate: true });
  }, [field.lat, field.lng]);

  // ── 5. Sample boundary dashed overlay ───────────────────────────────────
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    sampleLayerRef.current?.remove();

    const cosLat = Math.cos((field.lat * Math.PI) / 180);
    const scale = 0.012 / 100;
    const latlngs: [number, number][] = field.boundary.map((p) => [
      field.lat - (p.y - 50) * scale,
      field.lng + (p.x - 50) * scale * (1 / cosLat),
    ]);

    if (latlngs.length >= 3) {
      sampleLayerRef.current = L.polygon(latlngs, {
        color: '#006a69',
        fillColor: 'rgba(0,106,105,0.08)',
        fillOpacity: 1,
        weight: 1.8,
        dashArray: '6 4',
      })
        .bindTooltip(bn ? 'নমুনা সীমানা' : 'Sample boundary')
        .addTo(map);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field, loaded, bn]);

  // ── 6. Drawn polygon + draggable vertex markers ──────────────────────────
  const renderDrawn = useCallback(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    markerLayersRef.current.forEach((m) => m.remove());
    markerLayersRef.current = [];
    polygonLayerRef.current?.remove();
    polygonLayerRef.current = null;

    if (!drawnPoints.length) return;

    drawnPoints.forEach((pt, i) => {
      const marker = L.marker([pt.lat, pt.lng], {
        draggable: true,
        icon: L.divIcon({
          className: '',
          html: `<div style="
            width:22px;height:22px;border-radius:50%;
            background:#006a69;border:3px solid #fff;
            box-shadow:0 2px 6px rgba(0,0,0,.4);
            display:flex;align-items:center;justify-content:center;
            font-size:9px;font-weight:700;color:#fff;">${i + 1}</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
      });
      marker.on('dragend', () => {
        const { lat, lng } = marker.getLatLng();
        const updated = drawnPoints.map((p, idx) => (idx === i ? { lat, lng } : p));
        onDrawnPointsChange(updated);
      });
      marker.addTo(map);
      markerLayersRef.current.push(marker);
    });

    if (drawnPoints.length >= 3) {
      polygonLayerRef.current = L.polygon(
        drawnPoints.map((p) => [p.lat, p.lng] as [number, number]),
        { color: '#006a69', fillColor: 'rgba(0,106,105,0.18)', fillOpacity: 1, weight: 2.5 },
      ).addTo(map);
    }
  }, [drawnPoints, onDrawnPointsChange]);

  useEffect(() => { renderDrawn(); }, [renderDrawn]);

  // ── 7. Location pin marker ───────────────────────────────────────────────
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    pinLayerRef.current?.remove();
    pinLayerRef.current = null;

    if (!locationPin) return;

    const icon = L.divIcon({
      className: '',
      html: `<div style="
        width:16px;height:16px;border-radius:50%;
        background:#dc2626;border:3px solid #fff;
        box-shadow:0 0 0 2px #dc2626,0 2px 6px rgba(0,0,0,.4);"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    pinLayerRef.current = L.marker([locationPin.lat, locationPin.lng], { icon })
      .bindPopup(
        `<b>${bn ? 'পিন করা অবস্থান' : 'Pinned location'}</b><br>${locationPin.lat.toFixed(5)}°N, ${locationPin.lng.toFixed(5)}°E`,
      )
      .addTo(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationPin, bn, loaded]);

  // ── 8. Map click handler ─────────────────────────────────────────────────
  // Using a ref for mode so the click handler always has the latest value
  const modeRef = useRef(mode);
  useEffect(() => { modeRef.current = mode; }, [mode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onClick = (e: any) => {
      const { lat, lng } = e.latlng;
      if (modeRef.current === 'draw') {
        const updated = [...drawnPoints, { lat, lng }];
        onDrawnPointsChange(updated);
        if (updated.length >= 3) {
          onBoundaryReady(toSchematic(updated, field.lat, field.lng), 'drawn');
        }
      } else if (modeRef.current === 'pin') {
        const pin = { lat, lng };
        onLocationPinChange(pin);
        const sq = pinSquare(lat, lng);
        onDrawnPointsChange(sq);
        onBoundaryReady(toSchematic(sq, field.lat, field.lng), 'pinned');
        setMode('view');
        setManualLat(lat.toFixed(6));
        setManualLng(lng.toFixed(6));
      }
    };

    map.on('click', onClick);
    return () => { map.off('click', onClick); };
    // We only want to re-attach when the map instance changes (on init)
    // drawnPoints etc. are captured via refs or closures on each call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // Keep latest drawnPoints accessible to the click handler
  const drawnRef = useRef(drawnPoints);
  useEffect(() => { drawnRef.current = drawnPoints; }, [drawnPoints]);

  // ── Cursor ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.cursor = mode !== 'view' ? 'crosshair' : '';
    }
  }, [mode]);

  // ── GPS ──────────────────────────────────────────────────────────────────
  const handleGPS = () => {
    if (!navigator.geolocation) {
      setLocError(bn ? 'এই ব্রাউজার জিওলোকেশন সমর্থন করে না।' : 'Geolocation not supported.');
      return;
    }
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const { latitude: lat, longitude: lng } = coords;
        setManualLat(lat.toFixed(6));
        setManualLng(lng.toFixed(6));
        const pin = { lat, lng };
        onLocationPinChange(pin);
        mapRef.current?.setView([lat, lng], 16, { animate: true });
        const sq = pinSquare(lat, lng);
        onDrawnPointsChange(sq);
        onBoundaryReady(toSchematic(sq, field.lat, field.lng), 'pinned');
      },
      (err) => {
        setLocating(false);
        setLocError(bn ? `অবস্থান পাওয়া যায়নি: ${err.message}` : `Location error: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  // ── Manual coordinate pin ────────────────────────────────────────────────
  const handleCoordPin = () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setLocError(bn ? 'অক্ষাংশ সঠিক নয় (−90 থেকে 90)।' : 'Invalid latitude (−90 to 90).');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setLocError(bn ? 'দ্রাঘিমাংশ সঠিক নয় (−180 থেকে 180)।' : 'Invalid longitude (−180 to 180).');
      return;
    }
    setLocError(null);
    const pin = { lat, lng };
    onLocationPinChange(pin);
    mapRef.current?.setView([lat, lng], 16, { animate: true });
    const sq = pinSquare(lat, lng);
    onDrawnPointsChange(sq);
    onBoundaryReady(toSchematic(sq, field.lat, field.lng), 'pinned');
    setShowCoords(false);
  };

  const finishDraw = () => {
    setMode('view');
    if (drawnPoints.length >= 3) {
      onBoundaryReady(toSchematic(drawnPoints, field.lat, field.lng), 'drawn');
    }
  };

  const handleClear = () => {
    onDrawnPointsChange([]);
    onLocationPinChange(null);
    setMode('view');
    setLocError(null);
    setManualLat('');
    setManualLng('');
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className={`flex flex-col overflow-hidden rounded-2xl border border-[#d8ebfa] bg-white ${className}`}>

      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#d8ebfa] bg-[#f6faff] px-3 py-2">

        {/* Draw polygon */}
        <button
          type="button"
          onClick={() => { setMode(mode === 'draw' ? 'view' : 'draw'); setLocError(null); }}
          className={`flex items-center gap-1.5 min-h-[36px] rounded-full px-3 text-xs font-bold transition-colors ${
            mode === 'draw'
              ? 'bg-[#006a69] text-white'
              : 'border border-[#d8ebfa] bg-white text-[#006a69] hover:border-[#006a69]'
          }`}
        >
          <span className="material-symbols-outlined text-[15px]">polyline</span>
          {mode === 'draw'
            ? (bn ? `আঁকা চলছে (${drawnPoints.length})` : `Drawing… (${drawnPoints.length} pts)`)
            : (bn ? 'পলিগন আঁকুন' : 'Draw polygon')}
        </button>

        {/* Drop pin */}
        <button
          type="button"
          onClick={() => { setMode(mode === 'pin' ? 'view' : 'pin'); setLocError(null); }}
          className={`flex items-center gap-1.5 min-h-[36px] rounded-full px-3 text-xs font-bold transition-colors ${
            mode === 'pin'
              ? 'bg-red-600 text-white'
              : 'border border-[#d8ebfa] bg-white text-red-600 hover:border-red-400'
          }`}
        >
          <span className="material-symbols-outlined text-[15px]">add_location</span>
          {mode === 'pin'
            ? (bn ? 'ক্লিক করুন…' : 'Click map…')
            : (bn ? 'পিন ড্রপ' : 'Drop pin')}
        </button>

        {/* GPS */}
        <button
          type="button"
          onClick={handleGPS}
          disabled={locating}
          className="flex items-center gap-1.5 min-h-[36px] rounded-full border border-[#d8ebfa] bg-white px-3 text-xs font-bold text-[#00172d] hover:border-[#006a69] disabled:opacity-50"
        >
          {locating
            ? <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#006a69] border-t-transparent" />
            : <span className="material-symbols-outlined text-[15px] text-[#006a69]">my_location</span>}
          {bn ? 'জিপিএস' : 'GPS'}
        </button>

        {/* Manual coords */}
        <button
          type="button"
          onClick={() => setShowCoords((v) => !v)}
          className={`flex items-center gap-1.5 min-h-[36px] rounded-full px-3 text-xs font-bold transition-colors ${
            showCoords ? 'bg-[#00172d] text-white' : 'border border-[#d8ebfa] bg-white text-[#00172d] hover:border-[#006a69]'
          }`}
        >
          <span className="material-symbols-outlined text-[15px]">pin_drop</span>
          {bn ? 'স্থানাঙ্ক' : 'Coordinates'}
        </button>

        {/* Finish draw */}
        {mode === 'draw' && drawnPoints.length >= 3 && (
          <button type="button" onClick={finishDraw}
            className="flex items-center gap-1 min-h-[36px] rounded-full bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700">
            <span className="material-symbols-outlined text-[15px]">check_circle</span>
            {bn ? 'সম্পন্ন' : 'Finish'}
          </button>
        )}

        {/* Undo */}
        {mode === 'draw' && drawnPoints.length > 0 && (
          <button type="button" onClick={() => onDrawnPointsChange(drawnPoints.slice(0, -1))}
            className="flex items-center gap-1 min-h-[36px] rounded-full border border-[#d8ebfa] bg-white px-2.5 text-xs font-bold text-[#43474d] hover:border-[#006a69]">
            <span className="material-symbols-outlined text-[15px]">undo</span>
            {bn ? 'পূর্বাবস্থায়' : 'Undo'}
          </button>
        )}

        {/* Clear */}
        {(drawnPoints.length > 0 || locationPin) && (
          <button type="button" onClick={handleClear}
            className="ml-auto flex items-center gap-1 min-h-[36px] rounded-full px-2.5 text-xs font-bold text-[#73777e] hover:text-red-600">
            <span className="material-symbols-outlined text-[15px]">delete</span>
            {bn ? 'মুছুন' : 'Clear'}
          </button>
        )}
      </div>

      {/* ── Coordinate input panel ── */}
      {showCoords && (
        <div className="flex flex-wrap items-end gap-2 border-b border-[#d8ebfa] bg-[#fff7f7] px-3 py-2.5">
          <label className="flex flex-col gap-1 text-[10px] font-bold text-red-700">
            {bn ? 'অক্ষাংশ (Lat)' : 'Latitude'}
            <input type="number" step="0.000001" min="-90" max="90" placeholder="24.6052"
              value={manualLat} onChange={(e) => setManualLat(e.target.value)}
              className="w-36 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 font-mono text-xs text-[#00172d] outline-none focus:ring-2 focus:ring-red-400" />
          </label>
          <label className="flex flex-col gap-1 text-[10px] font-bold text-red-700">
            {bn ? 'দ্রাঘিমাংশ (Lng)' : 'Longitude'}
            <input type="number" step="0.000001" min="-180" max="180" placeholder="88.5872"
              value={manualLng} onChange={(e) => setManualLng(e.target.value)}
              className="w-36 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 font-mono text-xs text-[#00172d] outline-none focus:ring-2 focus:ring-red-400" />
          </label>
          <button type="button" onClick={handleCoordPin} disabled={!manualLat || !manualLng}
            aria-label={bn ? 'পিন করুন' : 'Pin'}
            className="flex items-center gap-1.5 min-h-[34px] rounded-lg bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40">
            <span className="material-symbols-outlined text-[14px]">push_pin</span>
            {bn ? 'পিন করুন' : 'Pin'}
          </button>
        </div>
      )}

      {/* Error */}
      {locError && (
        <div className="border-b border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-700">
          ⚠ {locError}
        </div>
      )}

      {/* Mode instruction */}
      {(mode === 'draw' || mode === 'pin') && (
        <div className={`border-b px-3 py-1.5 text-center text-[11px] font-semibold ${
          mode === 'draw'
            ? 'border-[#006a69]/30 bg-[#eaf5ff] text-[#006a69]'
            : 'border-red-300 bg-red-50 text-red-700'
        }`}>
          {mode === 'draw'
            ? (bn
                ? `মানচিত্রে ক্লিক করে কোণ যোগ করুন (${drawnPoints.length} বিন্দু)। ৩+ এর পর "সম্পন্ন" চাপুন।`
                : `Click the map to add corners (${drawnPoints.length} pts). Press "Finish" after 3+.`)
            : (bn ? 'মানচিত্রে যেকোনো জায়গায় ক্লিক করে পিন ড্রপ করুন।' : 'Click anywhere on the map to drop your pin.')}
        </div>
      )}

      {/* Loading spinner */}
      {!loaded && (
        <div className="flex flex-1 items-center justify-center bg-[#f6faff] py-16">
          <div className="text-center">
            <span className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-[#006a69] border-t-transparent" />
            <p className="mt-2 text-xs text-[#43474d]">{bn ? 'মানচিত্র লোড হচ্ছে…' : 'Loading map…'}</p>
          </div>
        </div>
      )}

      {/* Leaflet canvas — hidden until loaded to avoid a 0-height flash */}
      <div
        ref={containerRef}
        className="flex-1"
        style={{ minHeight: 0, display: loaded ? undefined : 'none' }}
      />

      {/* Status bar */}
      <div className="flex items-center justify-between gap-2 border-t border-[#d8ebfa] bg-[#f6faff] px-3 py-1.5 text-[10px] text-[#73777e]">
        <span>
          {locationPin
            ? `📍 ${locationPin.lat.toFixed(5)}°N, ${locationPin.lng.toFixed(5)}°E`
            : drawnPoints.length > 0
              ? `✏ ${drawnPoints.length} ${bn ? 'বিন্দু আঁকা' : 'points drawn'}`
              : (bn ? 'মানচিত্রে ক্লিক করে শুরু করুন' : 'Click on the map to start')}
        </span>
        <span className="text-[9px] opacity-60">© OpenStreetMap contributors</span>
      </div>
    </div>
  );
};
