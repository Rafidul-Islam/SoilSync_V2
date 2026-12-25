import { useState } from 'react';
import type { AreaUnit, WaterSource } from '../api/types';
import type { Lang } from '../types';
import { daysBetween, localToday, num, WATER_SOURCES } from '../lib/farm';
import { CROPS, cropName } from './crops';
import { Icon } from './icons';
import { getPlace, PLACES } from './places';
import type { Farm } from './store';

interface Props {
  lang: Lang;
  farm: Farm;
  demo: boolean;
  onFarm: (f: Farm) => void;
  onDemo: (on: boolean) => void;
  onLang: () => void;
}

export function FarmBar({ lang, farm, demo, onFarm, onDemo, onLang }: Props) {
  const [open, setOpen] = useState(false);
  const bn = lang === 'bn';
  const today = localToday();
  const age = daysBetween(farm.sownOn, today);
  const set = (patch: Partial<Farm>) => onFarm({ ...farm, ...patch });
  return (
    <div>
      <div className="sf-top">
        <button type="button" className="sf-place" aria-expanded={open} aria-controls="farm-form" disabled={demo} onClick={() => setOpen((v) => !v)}>
          <Icon name="pin" />
          <strong>{getPlace(farm.placeId).name[lang]}</strong>
          <span>{cropName(farm.cropId)[lang]}, {bn ? `${num(age, lang)} দিন` : `day ${age}`}</span>
          {!demo && <Icon name="down" size={18} />}
        </button>
        <div className="sf-top-actions">
          <button type="button" className="sf-ghost" aria-pressed={demo} onClick={() => { setOpen(false); onDemo(!demo); }}>
            {demo ? (bn ? 'ডেমো বন্ধ করুন' : 'Exit demo') : (bn ? 'ডেমো দেখুন' : 'See demo')}
          </button>
          <button type="button" className="sf-ghost" lang={bn ? 'en' : 'bn'} onClick={onLang}>{bn ? 'English' : 'বাংলা'}</button>
        </div>
      </div>
      {open && !demo && (
        <form id="farm-form" className="sf-card sf-form" onSubmit={(e) => { e.preventDefault(); setOpen(false); }}>
          <label>{bn ? 'জমি কোথায়?' : 'Where is the field?'}
            <select value={farm.placeId} onChange={(e) => set({ placeId: e.target.value })}>
              {PLACES.map((p) => <option key={p.id} value={p.id}>{p.name[lang]}</option>)}
            </select>
          </label>
          <label>{bn ? 'কী ফসল?' : 'Which crop?'}
            <select value={farm.cropId} onChange={(e) => set({ cropId: e.target.value })}>
              {CROPS.map((c) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}
            </select>
          </label>
          <label>{bn ? 'কবে লাগিয়েছেন?' : 'When was it planted?'}
            <input type="date" value={farm.sownOn} max={today} onChange={(e) => { if (e.target.value && e.target.value <= today) set({ sownOn: e.target.value }); }} />
          </label>
          <label>{bn ? 'সেচের পানি কোথা থেকে?' : 'Where does the water come from?'}
            <select value={farm.waterSource} onChange={(e) => set({ waterSource: e.target.value as WaterSource })}>
              {WATER_SOURCES.map((w) => <option key={w.id} value={w.id}>{w.label[lang]}</option>)}
            </select>
          </label>
          <label>{bn ? 'জমির পরিমাণ' : 'Land size'}
            <span className="sf-inline">
              <input type="number" inputMode="decimal" min="0.01" step="0.01" value={farm.area} onChange={(e) => { const v = Number(e.target.value); if (v > 0 && v <= 10000) set({ area: v }); }} />
              <select aria-label={bn ? 'একক' : 'Unit'} value={farm.unit} onChange={(e) => set({ unit: e.target.value as AreaUnit })}>
                <option value="acre">{bn ? 'একর' : 'acres'}</option>
                <option value="bigha">{bn ? 'বিঘা' : 'bigha'}</option>
                <option value="decimal">{bn ? 'শতক' : 'decimals'}</option>
                <option value="ha">{bn ? 'হেক্টর' : 'hectares'}</option>
              </select>
            </span>
          </label>
          <button type="submit" className="sf-primary">{bn ? 'ঠিক আছে' : 'Done'}</button>
        </form>
      )}
    </div>
  );
}
