import React from 'react';
import type { FieldRealityCheck, Lang } from '../types';
import { tr } from './ui';

interface FieldRealityChecksProps {
  lang: Lang;
  value: Partial<FieldRealityCheck>;
  onChange: (checks: Partial<FieldRealityCheck>) => void;
}

const ELEVATION_OPTIONS: {
  value: FieldRealityCheck['elevationPosition'];
  label: { en: string; bn: string };
}[] = [
  {
    value: 'low',
    label: { en: 'Low — often collects water', bn: 'নিচু — প্রায়ই পানি জমে' },
  },
  {
    value: 'medium',
    label: { en: 'Medium — slopes away gently', bn: 'মাঝারি — হালকা ঢালু' },
  },
  {
    value: 'high',
    label: { en: 'High — water drains quickly', bn: 'উঁচু — পানি দ্রুত সরে যায়' },
  },
];

const MOISTURE_OPTIONS: {
  value: FieldRealityCheck['moistureFeel'];
  label: { en: string; bn: string };
}[] = [
  { value: 'dry', label: { en: 'Dry — cracked or dusty', bn: 'শুকনো — ফাটল বা ধুলো' } },
  { value: 'moist', label: { en: 'Moist — damp but firm', bn: 'স্যাঁতসেঁতে — ভেজা কিন্তু শক্ত' } },
  {
    value: 'wet',
    label: { en: 'Wet — muddy or waterlogged', bn: 'ভেজা — কাদা বা জলাবদ্ধ' },
  },
];

const WATER_SOURCE_OPTIONS: {
  value: FieldRealityCheck['waterSource'];
  label: { en: string; bn: string };
}[] = [
  { value: 'rainfed', label: { en: 'Rainfed only', bn: 'বৃষ্টিনির্ভর' } },
  { value: 'pond', label: { en: 'Pond', bn: 'পুকুর' } },
  { value: 'shallow-tube', label: { en: 'Shallow tube well', bn: 'অগভীর নলকূপ' } },
  { value: 'deep-tube', label: { en: 'Deep tube well', bn: 'গভীর নলকূপ' } },
  { value: 'canal', label: { en: 'Canal / river', bn: 'খাল / নদী' } },
];

function RadioGroup<T extends string>({
  legend,
  options,
  name,
  selected,
  onChange,
  lang,
}: {
  legend: { en: string; bn: string };
  options: { value: T; label: { en: string; bn: string } }[];
  name: string;
  selected: T | undefined;
  onChange: (val: T) => void;
  lang: Lang;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-bold text-[#00172d]">{tr(lang, legend)}</legend>
      <div className="flex flex-wrap gap-2 pt-1">
        {options.map((opt) => {
          const id = `${name}-${opt.value}`;
          const checked = selected === opt.value;
          return (
            <label
              key={opt.value}
              htmlFor={id}
              className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all ${
                checked
                  ? 'border-[#006a69] bg-[#eaf5ff] text-[#006a69] ring-2 ring-[#006a69]/30'
                  : 'border-[#d8ebfa] bg-white text-[#43474d] hover:border-[#006a69]/50'
              }`}
            >
              <input
                id={id}
                type="radio"
                name={name}
                value={opt.value}
                checked={checked}
                onChange={() => onChange(opt.value)}
                className="sr-only"
              />
              <span
                className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border-2 ${
                  checked ? 'border-[#006a69] bg-[#006a69]' : 'border-[#c3c6ce] bg-white'
                }`}
              >
                {checked && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              {tr(lang, opt.label)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export const FieldRealityChecks: React.FC<FieldRealityChecksProps> = ({
  lang,
  value,
  onChange,
}) => {
  const bn = lang === 'bn';

  return (
    <div className="space-y-5 rounded-2xl border border-[#d8ebfa] bg-white p-4">
      {/* Header */}
      <div className="flex items-start gap-2">
        <span className="material-symbols-outlined mt-0.5 text-[20px] text-[#006a69]">
          checklist
        </span>
        <div>
          <p className="text-sm font-bold text-[#00172d]">
            {bn ? 'মাঠ বাস্তবতা পরীক্ষা' : 'Field Reality Checks'}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-[#43474d]">
            {bn
              ? 'এই তিনটি উত্তর উপগ্রহ ও জলবায়ু ডেটার মোটা পূর্বানুমান সমন্বয় করে। এগুলো পরিমাপ নয়, সীমাবদ্ধ সমন্বয়।'
              : 'These three answers adjust the coarse satellite/climate prior. They are bounded adjustments, not measurements.'}
          </p>
        </div>
      </div>

      <RadioGroup
        legend={{ en: 'Elevation position', bn: 'জমির উচ্চতার অবস্থান' }}
        options={ELEVATION_OPTIONS}
        name="elevation-position"
        selected={value.elevationPosition}
        onChange={(v) => onChange({ ...value, elevationPosition: v })}
        lang={lang}
      />

      <RadioGroup
        legend={{ en: 'Soil moisture feel', bn: 'মাটির আর্দ্রতার অনুভব' }}
        options={MOISTURE_OPTIONS}
        name="moisture-feel"
        selected={value.moistureFeel}
        onChange={(v) => onChange({ ...value, moistureFeel: v })}
        lang={lang}
      />

      <RadioGroup
        legend={{ en: 'Main water source', bn: 'প্রধান পানির উৎস' }}
        options={WATER_SOURCE_OPTIONS}
        name="water-source"
        selected={value.waterSource}
        onChange={(v) => onChange({ ...value, waterSource: v })}
        lang={lang}
      />

      {/* What this does not tell you */}
      <div className="rounded-xl border border-[#d8ebfa] bg-[#f6faff] px-3 py-2.5">
        <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#43474d]">
          {bn ? 'এই পরীক্ষা যা বলে না' : 'What this does not tell you'}
        </p>
        <p className="text-[11px] leading-relaxed text-[#73777e]">
          {bn
            ? 'কোনো মাটি পরীক্ষার ফলাফল নয় · জমির মধ্যে পার্থক্য নয় · পূর্বাভাসের নিশ্চয়তা নয় · কোনো ফলন পূর্বাভাস নয়।'
            : 'No soil test result · No within-field variation · No forecast certainty · No yield prediction.'}
        </p>
      </div>
    </div>
  );
};
