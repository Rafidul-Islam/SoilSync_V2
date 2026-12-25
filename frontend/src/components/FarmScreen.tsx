import React, { useEffect, useState } from 'react';
import type { Lang, Localized, SampleField } from '../types';
import type { CropProfile, FieldCrop, WaterSource } from '../api/types';
import { api } from '../api/client';
import { Pill, tr } from './ui';
import { daysBetween, localToday, num, shortDate, WATER_SOURCES } from '../lib/farm';

interface FarmScreenProps {
  lang: Lang;
  fields: SampleField[];
  field: SampleField;
  onSelectField: (f: SampleField) => void;
  waterSource: WaterSource | undefined;
  onWaterSourceChange: (w: WaterSource) => void;
  fieldCrops: FieldCrop[];
  onFieldCropsChange: (c: FieldCrop[]) => void;
  onOpenExpertField: () => void;
  onDone: () => void;
}

/** Used until /api/crops answers (and if it fails). */
const FALLBACK_CROPS: { id: string; name: Localized }[] = [
  { id: 'aman-brri71', name: { en: 'T. Aman (short)', bn: 'রোপা আমন (স্বল্পমেয়াদি)' } },
  { id: 'aman-swarna', name: { en: 'T. Aman (long)', bn: 'রোপা আমন (দীর্ঘমেয়াদি)' } },
  { id: 'boro', name: { en: 'Boro rice', bn: 'বোরো ধান' } },
  { id: 'wheat', name: { en: 'Wheat', bn: 'গম' } },
  { id: 'maize', name: { en: 'Maize (rabi)', bn: 'ভুট্টা (রবি)' } },
  { id: 'lentil', name: { en: 'Lentil', bn: 'মসুর' } },
  { id: 'chickpea', name: { en: 'Chickpea', bn: 'ছোলা' } },
  { id: 'mustard', name: { en: 'Mustard', bn: 'সরিষা' } },
  { id: 'potato', name: { en: 'Potato', bn: 'আলু' } },
  { id: 'tomato', name: { en: 'Tomato (winter)', bn: 'টমেটো (শীতকালীন)' } },
  { id: 'mungbean', name: { en: 'Mungbean (summer)', bn: 'মুগ (গ্রীষ্মকালীন)' } },
];

export const FarmScreen: React.FC<FarmScreenProps> = ({
  lang,
  fields,
  field,
  onSelectField,
  waterSource,
  onWaterSourceChange,
  fieldCrops,
  onFieldCropsChange,
  onOpenExpertField,
  onDone,
}) => {
  const bn = lang === 'bn';
  const today = localToday();
  const [crops, setCrops] = useState<{ id: string; name: Localized; variety?: Localized }[]>(FALLBACK_CROPS);
  const [newCrop, setNewCrop] = useState('wheat');
  const [newDate, setNewDate] = useState(today);

  useEffect(() => {
    api.crops().then((list: CropProfile[]) => {
      if (list.length) setCrops(list.map((c) => ({ id: c.id, name: c.name, variety: c.variety })));
    }).catch(() => undefined);
  }, []);

  const nameOf = (id: string) => crops.find((c) => c.id === id)?.name ?? { en: id, bn: id };

  const addCrop = () => {
    if (fieldCrops.length >= 6) return;
    onFieldCropsChange([...fieldCrops.filter((c) => c.cropId !== newCrop), { cropId: newCrop, sownOn: newDate }]);
  };

  return (
    <div className="space-y-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#006a69]">{bn ? 'আমার জমি' : 'My farm'}</p>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight text-[#00172d]">
          {bn ? 'তিনটি তথ্য দিলেই পরামর্শ তৈরি' : 'Three answers, then the advice is yours'}
        </h1>
      </section>

      {/* 1. Field */}
      <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4">
        <h2 className="text-base font-bold text-[#00172d]">{bn ? '১. কোন জমি?' : '1. Which field?'}</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={bn ? 'জমি' : 'Field'}>
          {fields.map((f) => {
            const active = f.id === field.id;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectField(f)}
                className={`flex min-h-[56px] items-center gap-3 rounded-xl border p-3 text-left ${active ? 'border-[#006a69] bg-[#eaf5ff] ring-2 ring-[#006a69]/25' : 'border-[#d8ebfa]'}`}
              >
                <span className="material-symbols-outlined text-[22px] text-[#006a69]" aria-hidden>location_on</span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-[#00172d]">{tr(lang, f.name)}</span>
                  <span className="block text-xs text-[#43474d]">{tr(lang, f.district)} · {num(f.acre, lang)} {bn ? 'একর' : 'acre'}</span>
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" onClick={onOpenExpertField} className="mt-3 text-sm font-bold text-[#006a69] underline">
          {bn ? 'নিজের জমির সীমানা আঁকুন বা GPS দিন (বিশেষজ্ঞ) →' : 'Draw your own boundary or use GPS (expert) →'}
        </button>
      </section>

      {/* 2. Water */}
      <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4">
        <h2 className="text-base font-bold text-[#00172d]">{bn ? '২. সেচের পানি কোথা থেকে আসে?' : '2. Where does your irrigation water come from?'}</h2>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={bn ? 'সেচের উৎস' : 'Water source'}>
          {WATER_SOURCES.map((w) => {
            const active = w.id === waterSource;
            return (
              <button
                key={w.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onWaterSourceChange(w.id)}
                className={`flex min-h-[64px] flex-col items-start gap-1 rounded-xl border p-3 text-left ${active ? 'border-[#006a69] bg-[#eaf5ff] ring-2 ring-[#006a69]/25' : 'border-[#d8ebfa]'}`}
              >
                <span className="material-symbols-outlined text-[22px] text-[#006a69]" aria-hidden>{w.icon}</span>
                <span className="text-sm font-bold text-[#00172d]">{tr(lang, w.label)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Crops */}
      <section className="rounded-2xl border border-[#d8ebfa] bg-white p-4">
        <h2 className="text-base font-bold text-[#00172d]">{bn ? '৩. জমিতে এখন কী আছে (বা শীঘ্রই লাগাবেন)?' : '3. What is on the field now (or going in soon)?'}</h2>
        {fieldCrops.length === 0 ? (
          <p className="mt-2 text-sm text-[#43474d]">{bn ? 'এখনো কোনো ফসল যোগ করা হয়নি।' : 'No crops added yet.'}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {fieldCrops.map((c, i) => {
              const das = daysBetween(c.sownOn, today);
              return (
                <li key={c.cropId} className="flex flex-wrap items-center gap-2 rounded-xl bg-[#f6faff] p-3">
                  <span className="font-bold text-[#00172d]">{tr(lang, nameOf(c.cropId))}</span>
                  <Pill tone={das < 0 ? 'amber' : 'mint'}>
                    {das < 0 ? (bn ? `${num(-das, lang)} দিন পরে লাগাবেন` : `planting in ${-das} d`) : (bn ? `${num(das, lang)} দিন বয়স` : `${das} days old`)}
                  </Pill>
                  <label className="ml-auto flex items-center gap-1 text-xs text-[#43474d]">
                    {bn ? 'বোনা / রোপণ:' : 'Sown:'}
                    <input
                      type="date"
                      value={c.sownOn}
                      onChange={(e) => {
                        if (!/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) return;
                        const next = [...fieldCrops];
                        next[i] = { ...c, sownOn: e.target.value };
                        onFieldCropsChange(next);
                      }}
                      className="rounded-lg border border-[#d8ebfa] px-2 py-1 text-sm"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => onFieldCropsChange(fieldCrops.filter((_, j) => j !== i))}
                    className="inline-flex min-h-[36px] items-center rounded-full px-2 text-red-700 hover:bg-red-50"
                    aria-label={bn ? `${tr(lang, nameOf(c.cropId))} সরান` : `Remove ${tr(lang, nameOf(c.cropId))}`}
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden>delete</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-dashed border-[#acc9ee] p-3">
          <label className="text-xs font-bold text-[#00172d]">
            {bn ? 'ফসল' : 'Crop'}
            <select value={newCrop} onChange={(e) => setNewCrop(e.target.value)} className="mt-1 block min-h-[40px] rounded-lg border border-[#d8ebfa] px-2 text-sm font-normal">
              {crops.map((c) => <option key={c.id} value={c.id}>{tr(lang, c.name)}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-[#00172d]">
            {bn ? 'বোনা / রোপণের তারিখ' : 'Sowing / planting date'}
            <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="mt-1 block min-h-[40px] rounded-lg border border-[#d8ebfa] px-2 text-sm font-normal" />
          </label>
          <button
            type="button"
            onClick={addCrop}
            disabled={fieldCrops.length >= 6 || !/^\d{4}-\d{2}-\d{2}$/.test(newDate)}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#006a69] px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden>add</span>
            {bn ? 'যোগ করুন' : 'Add'}
          </button>
        </div>
        <p className="mt-2 text-[11px] text-[#73777e]">
          {bn
            ? `বোরোর জন্য রোপণের তারিখ দিন — বীজতলার ঠান্ডা থেকে সতর্ক করা হবে। আজ: ${shortDate(today, lang)}।`
            : `For Boro, enter the transplanting date — you will be warned about cold on the seedbed. Today: ${shortDate(today, lang)}.`}
        </p>
      </section>

      <button type="button" onClick={onDone} className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#00172d] text-base font-bold text-white sm:w-auto sm:px-8">
        <span className="material-symbols-outlined text-[20px]" aria-hidden>wb_sunny</span>
        {bn ? 'আজকের পরামর্শ দেখুন' : "See today's advice"}
      </button>
    </div>
  );
};
