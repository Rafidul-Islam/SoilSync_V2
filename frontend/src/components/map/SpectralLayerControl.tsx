import React from 'react';
import { Lang } from '../../types';
import { SpectralLayer } from '../../data/nasaFusedTelemetry';
import { DecoderTooltip } from '../hud/DecoderTooltip';

const LAYERS: {
  id: SpectralLayer;
  decoder: string;
  en: string;
  bn: string;
  color: string;
}[] = [
  { id: 'smap', decoder: 'SMAP', en: 'SMAP moisture anomalies', bn: 'SMAP আর্দ্রতা অসঙ্গতি', color: '#00F0FF' },
  { id: 'ecostress', decoder: 'ESI', en: 'ECOSTRESS heat & ET', bn: 'ECOSTRESS তাপ ও ET', color: '#F59E0B' },
  { id: 'ndvi', decoder: 'NDVI', en: 'MODIS/Landsat vegetation', bn: 'MODIS/Landsat সবুজতা', color: '#10B981' },
  { id: 'srtm', decoder: 'SRTM', en: 'SRTM slope & erosion', bn: 'SRTM ঢাল ও ক্ষয়', color: '#f8fafc' },
];

export const SpectralLayerControl: React.FC<{
  lang: Lang;
  layers: Record<SpectralLayer, boolean>;
  onToggle: (id: SpectralLayer) => void;
}> = ({ lang, layers, onToggle }) => (
  <div className="space-y-2">
    <p className="font-hud text-[10px] tracking-[0.28em] text-cyan-300">
      {lang === 'bn' ? 'বহু-বর্ণালী স্তর' : 'MULTI-SPECTRAL LAYERS'}
    </p>
    {LAYERS.map((layer) => (
      <div key={layer.id} className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onToggle(layer.id)}
          className="focus-hud flex flex-1 items-center gap-3 py-1 text-left"
          aria-pressed={layers[layer.id]}
        >
          <span
            className="relative h-5 w-9 border"
            style={{
              borderColor: layer.color,
              background: layers[layer.id] ? `${layer.color}44` : 'rgba(15,23,42,0.8)',
            }}
          >
            <span
              className="absolute top-0.5 h-4 w-4 transition-all"
              style={{
                left: layers[layer.id] ? 16 : 2,
                background: layers[layer.id] ? layer.color : '#94a3b8',
                boxShadow: layers[layer.id] ? `0 0 10px ${layer.color}` : 'none',
              }}
            />
          </span>
          <span className="font-plain text-xs text-slate-200">{lang === 'bn' ? layer.bn : layer.en}</span>
        </button>
        <DecoderTooltip term={layer.decoder} lang={lang} />
      </div>
    ))}
  </div>
);
