import React, { useMemo, useState } from 'react';
import { Lang, Localized, SampleField } from '../types';
import { INDICATORS, SOURCE_LINKS } from '../data/sampleFields';
import { ADAPTER_STATUS } from '../services/nasaClient';
import { InfoTip, Pill, SectionHeading } from './ui';

interface GuideScreenProps {
  lang: Lang;
  field: SampleField;
  onOpenHud?: () => void;
}

interface GlossaryEntry {
  term: string;
  termBn: string;
  plain: Localized;
  technical: Localized;
  read: Localized;
  group: 'satellite' | 'agronomy' | 'decision';
}

const GLOSSARY: GlossaryEntry[] = [
  {
    term: 'NDVI',
    termBn: 'এনডিভিআই',
    group: 'satellite',
    plain: {
      en: 'How green and leafy the field looks from space. Low values mean bare soil or stressed plants.',
      bn: 'উপগ্রহ থেকে জমি কতটা সবুজ ও পাতাময় দেখায়। কম মান মানে খোলা মাটি বা চাপগ্রস্ত ফসল।',
    },
    technical: {
      en: 'Normalized Difference Vegetation Index, computed from red and near-infrared reflectance. Typically 0.1–0.9 for cropland.',
      bn: 'লাল ও নিকট-অবলোহিত প্রতিফলন থেকে হিসাব করা Normalized Difference Vegetation Index। ফসলি জমিতে সাধারণত ০.১–০.৯।',
    },
    read: {
      en: 'Below 0.30 is a practical bare/low-cover flag. Check whether it is a planned fallow, harvest gap or crop failure.',
      bn: '০.৩০-এর নিচে হলে খোলা/কম-আচ্ছাদন সংকেত। দেখুন এটি পরিকল্পিত পতিত, ফসল তোলার ফাঁক নাকি ফসল ব্যর্থতা।',
    },
  },
  {
    term: 'SMAP soil moisture',
    termBn: 'SMAP মাটির আর্দ্রতা',
    group: 'satellite',
    plain: {
      en: 'How much water is in the soil around crop roots. Think of it as the field’s water bank.',
      bn: 'ফসলের শিকড়ের আশপাশের মাটিতে কত পানি আছে। এটিকে জমির পানির ব্যাংক ভাবুন।',
    },
    technical: {
      en: 'NASA SMAP surface and root-zone soil moisture (m³/m³), native ~9 km, downscaled with terrain, vegetation and soil covariates.',
      bn: 'NASA SMAP উপরিভাগ ও রুট-জোন আর্দ্রতা (m³/m³), মূল ~৯ কিমি, ভূ-প্রকৃতি, উদ্ভিদ ও মাটি দিয়ে ডাউনস্কেল।',
    },
    read: {
      en: 'A single reading is not a probe measurement. Watch the seasonal direction and the confidence band; below ~0.18 m³/m³ is a stress flag.',
      bn: 'একটি পাঠ প্রোবের মাপ নয়। মৌসুমি প্রবণতা ও আস্থার ব্যান্ড দেখুন; ~০.১৮ m³/m³-এর নিচে চাপের সংকেত।',
    },
  },
  {
    term: 'Evaporative Stress Index',
    termBn: 'বাষ্পীভবন চাপ সূচক',
    group: 'satellite',
    plain: {
      en: 'Are the plants thirsty? Low ESI means the canopy is using less water than a healthy crop would.',
      bn: 'গাছ কি তৃষ্ণার্ত? কম ESI মানে সুস্থ ফসলের চেয়ে ক্যানোপি কম পানি ব্যবহার করছে।',
    },
    technical: {
      en: 'ECOSTRESS ESI compares actual evapotranspiration with a well-watered reference. Values near 0 indicate severe stress; near 1 indicate little stress.',
      bn: 'ECOSTRESS ESI প্রকৃত বাষ্পীভবনকে সু-সেচিত তুলনার সাথে মেলায়। ০-এর কাছে মানে তীব্র চাপ; ১-এর কাছে মানে কম চাপ।',
    },
    read: {
      en: 'Look for repeated low-ESI months in the pre-monsoon. One low value can be cloud or overpass noise.',
      bn: 'প্রাক-বর্ষায় বারবার কম ESI দেখুন। একটি কম মান মেঘ বা ওভারপাসের শব্দ হতে পারে।',
    },
  },
  {
    term: 'Land-surface temperature',
    termBn: 'ভূমি-পৃষ্ঠের তাপমাত্রা',
    group: 'satellite',
    plain: {
      en: 'How hot the ground and leaves feel from orbit. Very hot surfaces can hurt flowering and raise water demand.',
      bn: 'কক্ষপথ থেকে মাটি ও পাতা কত গরম অনুভূত হয়। অতি গরম পৃষ্ঠ ফুল ও পরাগায়ন ক্ষতিগ্রস্ত করে, পানির চাহিদা বাড়ায়।',
    },
    technical: {
      en: 'ECOSTRESS daytime LST in °C at 70 m, screened for cloud and composited because overpasses are irregular.',
      bn: 'ECOSTRESS দিনের LST, °C-তে ৭০ মি; মেঘ বাদ দিয়ে কম্পোজিট, কারণ ওভারপাস অনিয়মিত।',
    },
    read: {
      en: 'Use LST as a heat-stress warning with ESI. It is not air temperature and not a crop-temperature sensor.',
      bn: 'LST-কে ESI-এর সাথে তাপ-চাপের সতর্কতা হিসেবে ব্যবহার করুন। এটি বাতাসের তাপমাত্রা বা ফসলের সেন্সর নয়।',
    },
  },
  {
    term: 'GRACE-FO water storage',
    termBn: 'GRACE-FO পানি ভাণ্ডার',
    group: 'satellite',
    plain: {
      en: 'Is the wider region losing groundwater? This is a large-area signal, not a measurement of your field.',
      bn: 'আশপাশের অঞ্চল কি ভূগর্ভস্থ পানি হারাচ্ছে? এটি বড় এলাকার সংকেত, আপনার জমির পরিমাপ নয়।',
    },
    technical: {
      en: 'GRACE / GRACE-FO terrestrial water-storage anomaly, ~300 km mascon. Useful for regional trend context only.',
      bn: 'GRACE / GRACE-FO স্থলজ পানি-ভাণ্ডারের অসঙ্গতি, ~৩০০ কিমি মাসকন। কেবল আঞ্চলিক প্রবণতার প্রেক্ষাপটে ব্যবহার্য।',
    },
    read: {
      en: 'Never use GRACE alone to decide a field-level irrigation plan. Pair it with local well and BMDA data.',
      bn: 'শুধু GRACE দেখে মাঠপর্যায়ের সেচ পরিকল্পনা করবেন না। স্থানীয় কূপ ও BMDA তথ্যের সাথে মেলান।',
    },
  },
  {
    term: 'Rainfall minus ET',
    termBn: 'বৃষ্টি বিয়োগ ET',
    group: 'satellite',
    plain: {
      en: 'The water balance: rain coming in versus water leaving through soil evaporation and plant breathing.',
      bn: 'পানি ভারসাম্য: যে বৃষ্টি আসছে বনাম মাটি ও গাছের শ্বাসে যে পানি বের হচ্ছে।',
    },
    technical: {
      en: 'GPM IMERG / NASA POWER monthly precipitation minus ECOSTRESS or POWER evapotranspiration. Negative months indicate a deficit.',
      bn: 'GPM IMERG / NASA POWER মাসিক বৃষ্টি বিয়োগ ECOSTRESS বা POWER বাষ্পীভবন। ঋণাত্মক মাস মানে ঘাটতি।',
    },
    read: {
      en: 'A deficit does not automatically mean crop failure; stored soil water and irrigation can fill the gap. It tells you when to check.',
      bn: 'ঘাটতি মানেই ফসল ব্যর্থ নয়; সঞ্চিত মাটি-পানি ও সেচ ঘাটতি পূরণ করতে পারে। এটি কখন দেখবেন তা বলে দেয়।',
    },
  },
  {
    term: 'Bare-field window',
    termBn: 'খোলা মাটির সময়',
    group: 'agronomy',
    plain: {
      en: 'The weeks when the soil has little living cover — after harvest, before the next crop, or after crop failure.',
      bn: 'যে সপ্তাহগুলোতে মাটিতে জীবন্ত আচ্ছাদন কম — ফসল তোলার পর, পরের ফসলের আগে বা ফসল ব্যর্থ হলে।',
    },
    technical: {
      en: 'A period where Landsat/MODIS NDVI stays below the local bare-soil threshold (0.30 in this demo).',
      bn: 'যে সময়ে ল্যান্ডস্যাট/মডিস NDVI স্থানীয় খোলা-মাটি সীমার (এই ডেমোতে ০.৩০) নিচে থাকে।',
    },
    read: {
      en: 'Bare soil + slope + intense rain = erosion risk. Cover crops, residue and early canopy shorten this window.',
      bn: 'খোলা মাটি + ঢাল + তীব্র বৃষ্টি = ক্ষয় ঝুঁকি। কভার ফসল, অবশিষ্টাংশ ও দ্রুত আচ্ছাদন এই সময় কমায়।',
    },
  },
  {
    term: 'Soil organic matter',
    termBn: 'মাটির জৈব পদার্থ',
    group: 'agronomy',
    plain: {
      en: 'The living and dead carbon in soil. More organic matter usually means better structure, water holding and nutrient cycling.',
      bn: 'মাটিতে জীবিত ও মৃত কার্বন। বেশি জৈব পদার্থ সাধারণত ভালো গঠন, পানি ধারণ ও পুষ্টি চক্র বোঝায়।',
    },
    technical: {
      en: 'Soil organic carbon/organic matter percentage from a lab test or SRDI atlas. The demo value is representative, not a sample result.',
      bn: 'ল্যাব পরীক্ষা বা SRDI অ্যাটলাস থেকে মাটির জৈব কার্বন/জৈব পদার্থের শতাংশ। ডেমো মান প্রতিনিধিত্বমূলক, নমুনার ফল নয়।',
    },
    read: {
      en: 'A single season rarely changes OM measurably. Re-test every 2–3 years and judge the direction, not one decimal.',
      bn: 'এক মৌসুমে OM পরিমাপযোগ্যভাবে বদলায় না। ২–৩ বছর পর পর পরীক্ষা করুন এবং একটি দশমিক নয়, প্রবণতা দেখুন।',
    },
  },
  {
    term: 'Nitrogen fixation',
    termBn: 'নাইট্রোজেন সংযোজন',
    group: 'agronomy',
    plain: {
      en: 'Some legumes pull nitrogen from the air and leave some for the next crop. It is a credit, not a guarantee.',
      bn: 'কিছু ডাল বাতাস থেকে নাইট্রোজেন নিয়ে পরের ফসলের জন্য রেখে যায়। এটি একটি ক্রেডিট, নিশ্চয়তা নয়।',
    },
    technical: {
      en: 'Biological N fixation by mungbean, cowpea, lentil or sesbania. The tool uses a conservative literature range; actual credit depends on nodulation, moisture and termination timing.',
      bn: 'মুগ, বরবটি, মসুর বা সেসবানিয়ার জৈবিক N সংযোজন। টুল রক্ষণশীল সাহিত্য-পরিসর ব্যবহার করে; প্রকৃত ক্রেডিট নডুলেশন, আর্দ্রতা ও কর্তন সময়ের উপর নির্ভরশীল।',
    },
    read: {
      en: 'Do not cut all urea based on this number. Confirm with a soil test and local fertiliser guidance.',
      bn: 'এই সংখ্যার ভিত্তিতে সব ইউরিয়া বাদ দেবেন না। মাটি পরীক্ষা ও স্থানীয় সার-নির্দেশনার সাথে নিশ্চিত করুন।',
    },
  },
  {
    term: 'AWD / alternate wetting and drying',
    termBn: 'AWD / পর্যায়ক্রমে ভেজানো-শুকানো',
    group: 'agronomy',
    plain: {
      en: 'A rice-watering method that lets the field dry a little before re-flooding, instead of keeping it continuously flooded.',
      bn: 'ধান সেচের একটি পদ্ধতি, যেখানে জমি একটু শুকাতে দিয়ে আবার ভেজানো হয় — সারাক্ষণ ডুবিয়ে রাখা হয় না।',
    },
    technical: {
      en: 'Alternate wetting and drying using a field water tube; safe AWD can reduce irrigation without yield loss when managed correctly.',
      bn: 'ফিল্ড ওয়াটার টিউব ব্যবহার করে পর্যায়ক্রমে ভেজানো-শুকানো; সঠিক ব্যবস্থাপনায় ফলন না কমিয়ে সেচ কমানো যায়।',
    },
    read: {
      en: 'Requires water control and timing. This demo does not model AWD; it is a validation question for the extension officer.',
      bn: 'পানি নিয়ন্ত্রণ ও সময়সূচি দরকার। এই ডেমো AWD মডেল করে না; এটি সম্প্রসারণ কর্মকর্তার সাথে যাচাইয়ের প্রশ্ন।',
    },
  },
  {
    term: 'Cover crop',
    termBn: 'কভার ফসল',
    group: 'agronomy',
    plain: {
      en: 'A crop grown mainly to protect and feed the soil, not to harvest grain.',
      bn: 'মাটি রক্ষা ও পুষ্টি দিতে চাষ করা ফসল, যার দানা তোলাই মূল উদ্দেশ্য নয়।',
    },
    technical: {
      en: 'A non-harvest crop (e.g. sesbania, cowpea, rye) that covers soil, adds residue and can fix nitrogen. Termination timing is critical.',
      bn: 'অ-ফসলি উদ্ভিদ (যেমন সেসবানিয়া, বরবটি, রাই) যা মাটি ঢাকে, অবশিষ্টাংশ দেয় ও নাইট্রোজেন সংযোজন করতে পারে। কর্তনের সময় গুরুত্বপূর্ণ।',
    },
    read: {
      en: 'Check seed supply, water use, termination and drill compatibility locally. A cover that fails to establish can cost money and time.',
      bn: 'বীজ সরবরাহ, পানি ব্যবহার, কর্তন ও ড্রিলের উপযোগিতা স্থানীয়ভাবে যাচাই করুন। কভার না জন্মালে টাকা ও সময় নষ্ট হয়।',
    },
  },
  {
    term: 'Pest-cycle interruption',
    termBn: 'পোকা-চক্র ভাঙা',
    group: 'agronomy',
    plain: {
      en: 'Changing crops can break the life cycle of pests and diseases that specialise in one crop.',
      bn: 'ফসল বদলালে একক ফসলের উপর নির্ভরশীল পোকা ও রোগের জীবনচক্র ভাঙতে পারে।',
    },
    technical: {
      en: 'Rotation with non-host crops reduces carry-over inoculum and pest populations. It does not eliminate pesticide needs.',
      bn: 'অ-পোষক ফসলের চক্র পোকা ও রোগের অবশিষ্ট উৎস কমায়। এটি কীটনাশকের প্রয়োজন পুরোপুরি শেষ করে না।',
    },
    read: {
      en: 'Local pest history matters more than a national score. Ask your extension officer about the last two seasons.',
      bn: 'জাতীয় স্কোরের চেয়ে স্থানীয় পোকার ইতিহাস বেশি গুরুত্বপূর্ণ। গত দুই মৌসুম সম্পর্কে কৃষি কর্মকর্তাকে জিজ্ঞাসা করুন।',
    },
  },
  {
    term: 'Confidence',
    termBn: 'আস্থা',
    group: 'decision',
    plain: {
      en: 'How much weight to put on a number, given satellite resolution, cloud gaps and missing local data.',
      bn: 'স্যাটেলাইট রেজোলিউশন, মেঘের ফাঁক ও স্থানীয় তথ্যের ঘাটতি বিবেচনায় একটি সংখ্যাকে কতটা গুরুত্ব দেবেন।',
    },
    technical: {
      en: 'A transparent expert-assessed combination of source confidence and optical coverage. The engine does not learn a hidden confidence score.',
      bn: 'উৎসের আস্থা ও অপটিক্যাল কভারেজের স্বচ্ছভাবে বিশেষজ্ঞ-নির্ধারিত সমন্বয়। ইঞ্জিন কোনো গোপন আস্থা-স্কোর শেখে না।',
    },
    read: {
      en: 'Low confidence does not mean “wrong”; it means “verify locally before acting”. Use the checklist.',
      bn: 'কম আস্থা মানে “ভুল” নয়; মানে “কাজের আগে স্থানীয়ভাবে যাচাই করুন”। চেকলিস্ট ব্যবহার করুন।',
    },
  },
];

export const GuideScreen: React.FC<GuideScreenProps> = ({ lang, field, onOpenHud }) => {
  const bn = lang === 'bn';
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | GlossaryEntry['group']>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter((entry) => {
      const inGroup = group === 'all' || entry.group === group;
      if (!inGroup) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.termBn.includes(query.trim()) ||
        entry.plain[lang].toLowerCase().includes(q) ||
        entry.technical[lang].toLowerCase().includes(q)
      );
    });
  }, [query, group, lang]);

  const groups: { id: 'all' | GlossaryEntry['group']; label: string }[] = [
    { id: 'all', label: bn ? 'সব' : 'All' },
    { id: 'satellite', label: bn ? 'স্যাটেলাইট' : 'Satellite' },
    { id: 'agronomy', label: bn ? 'কৃষিতত্ত্ব' : 'Agronomy' },
    { id: 'decision', label: bn ? 'সিদ্ধান্ত' : 'Decision' },
  ];

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={bn ? 'গাইড ও ডেটা স্বচ্ছতা' : 'Guide & data transparency'}
        title={bn ? 'সংকেতের ভাষা বুঝুন' : 'Understand the signal language'}
        sub={
          bn
            ? 'প্রতিটি কৃষি-স্যাটেলাইট শব্দের সহজ অর্থ, কীভাবে পড়বেন এবং কোথায় অনিশ্চয়তা আছে—এক জায়গায়।'
            : 'Every agri-satellite term with its plain meaning, how to read it, and where the uncertainty sits — in one place.'
        }
        action={
          <div className="flex flex-wrap gap-1.5">
            <Pill tone="amber">{bn ? 'নমুনা ডেটা' : 'Sample data'}</Pill>
            <Pill tone="mint">{field.name[lang]}</Pill>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[0.83fr_1.17fr]">
        <section className="rounded-3xl border border-[#d8ebfa] bg-[#00172d] p-4 text-white shadow-sm sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#98f2f0]">
            {bn ? 'পাঁচ-ধাপের ব্যাখ্যা' : 'THE FIVE-PART EXPLANATION'}
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight">
            {bn ? 'সুপারিশের পিছনে কী আছে?' : 'What sits behind every recommendation?'}
          </h2>
          <div className="mt-3 space-y-2">
            {[
              {
                n: '01',
                t: bn ? 'কেন প্রস্তাব করা হলো' : 'Why it was suggested',
                d: bn
                  ? 'আপনার জমির NDVI, আর্দ্রতা, ESI, ঢাল ও অগ্রাধিকারের সাথে যুক্ত।'
                  : 'Linked to your field’s NDVI, moisture, ESI, slope and priorities.',
              },
              {
                n: '02',
                t: bn ? 'সমর্থনকারী প্রমাণ' : 'Supporting evidence',
                d: bn
                  ? 'কোন NASA সূচক, কোন সময়কাল, কোন আস্থা।'
                  : 'Which NASA indicator, over what period, at what confidence.',
              },
              {
                n: '03',
                t: bn ? 'সম্ভাব্য সুফল' : 'Projected benefits',
                d: bn
                  ? 'পানি, খরচ, নাইট্রোজেন, ক্ষয় ও মার্জিনের আনুমানিক পরিসর।'
                  : 'Estimated water, cost, nitrogen, erosion and margin ranges.',
              },
              {
                n: '04',
                t: bn ? 'তথ্যের ঘাটতি ও অনিশ্চয়তা' : 'Information gaps & uncertainty',
                d: bn
                  ? 'SMAP-এর স্থূলতা, GRACE-এর স্কেল, বাজার ও subsurface তথ্যের অভাব।'
                  : 'SMAP coarseness, GRACE scale, missing market and subsurface data.',
              },
              {
                n: '05',
                t: bn ? 'স্থানীয় যাচাইয়ের তালিকা' : 'Local validation checklist',
                d: bn
                  ? 'বীজ, সেচ, যন্ত্রপাতি, পোকা ও ক্রেতা নিয়ে নির্দিষ্ট প্রশ্ন।'
                  : 'Specific questions on seed, irrigation, equipment, pests and buyers.',
              },
            ].map((item) => (
              <div key={item.n} className="flex gap-2.5 rounded-xl bg-white/5 p-2.5">
                <span className="font-mono-hud text-[10px] font-bold text-[#98f2f0]">{item.n}</span>
                <div>
                  <p className="text-[11px] font-bold">{item.t}</p>
                  <p className="text-[10px] leading-snug text-[#acc9ee]">{item.d}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
                {bn ? 'ডেটা ফিউশন পাইপলাইন' : 'DATA-FUSION PIPELINE'}
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#00172d]">
                {bn ? 'ভিন্ন রেজোলিউশন থেকে একটি মাঠ-স্কেল সিদ্ধান্ত' : 'From mixed resolutions to one field-scale decision'}
              </h2>
            </div>
            <Pill tone="neutral">{bn ? 'নমুনা → লাইভ হুক' : 'sample → live hook'}</Pill>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            {[
              {
                icon: 'satellite_alt',
                t: bn ? '১. সংগ্রহ' : '1. Acquire',
                d: 'POWER · AppEEARS · GES DISC',
              },
              {
                icon: 'grid_view',
                t: bn ? '২. সমন্বয়' : '2. Harmonize',
                d: bn ? 'AOI গ্রিড · রিস্যাম্পল · সময়' : 'AOI grid · resample · time',
              },
              {
                icon: 'analytics',
                t: bn ? '৩. সূচক' : '3. Derive',
                d: 'NDVI · ESI · SMAP · slope',
              },
              {
                icon: 'lightbulb',
                t: bn ? '৪. ব্যাখ্যা' : '4. Explain',
                d: bn ? 'স্কোর · অনিশ্চয়তা · চেকলিস্ট' : 'score · uncertainty · checklist',
              },
            ].map((step) => (
              <div key={step.t} className="rounded-xl border border-[#d8ebfa] bg-[#f6faff] p-2.5">
                <span className="material-symbols-outlined text-[20px] text-[#006a69]">{step.icon}</span>
                <p className="mt-1 text-[11px] font-bold text-[#00172d]">{step.t}</p>
                <p className="text-[10px] leading-snug text-[#73777e]">{step.d}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#43474d]">
            {bn
              ? 'ফিল্ড AOI-কে ১০–৩০ মিটার বিশ্লেষণ গ্রিডে নামানো হয়। NDVI, LST ও ET-এর জন্য বিলিনিয়ার/এরিয়া-ওয়েটেড রিস্যাম্পলিং; শ্রেণিবদ্ধ মাটি/ভূমি-ব্যবহারে নিকটতম প্রতিবেশী। মেঘ বাদ দিয়ে ৮–১৬ দিনের কম্পোজিট, তারপর মাসিক ফিচার। SMAP ৯ কিমি থেকে ভূ-প্রকৃতি, NDVI ও মাটি দিয়ে ১ কিমি-তে ডাউনস্কেল; GRACE শুধু আঞ্চলিক প্রবণতা হিসেবে থাকে।'
              : 'The field AOI is mapped to a 10–30 m analysis grid. Continuous layers (NDVI, LST, ET) use bilinear or area-weighted resampling; categorical soil/land-cover uses nearest-neighbour. Cloud-masked 8–16 day composites become monthly features. SMAP is downscaled from 9 km to 1 km using terrain, NDVI and soil covariates; GRACE is retained only as regional trend context.'}
          </p>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            <code className="rounded-lg bg-[#00172d] px-2.5 py-1.5 text-[10px] text-[#98f2f0]">
              POST /v1/fields/analyze
            </code>
            <code className="rounded-lg bg-[#00172d] px-2.5 py-1.5 text-[10px] text-[#98f2f0]">
              GET /v1/fields/:id/timeseries
            </code>
          </div>
        </section>
      </div>

      {/* Glossary */}
      <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'সহজ ভাষার শব্দকোষ' : 'PLAIN-LANGUAGE GLOSSARY'}
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#00172d]">
              {bn ? 'জার্গন নয়, সিদ্ধান্তের ভাষা' : 'Not jargon — decision language'}
            </h2>
          </div>
          <div className="w-full sm:w-64">
            <label className="sr-only" htmlFor="glossary-search">
              {bn ? 'শব্দ খুঁজুন' : 'Search terms'}
            </label>
            <input
              id="glossary-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bn ? 'শব্দ বা সূচক খুঁজুন…' : 'Search a term or indicator…'}
              className="w-full rounded-full border border-[#d8ebfa] bg-[#f6faff] px-3.5 py-2 text-xs font-medium text-[#00172d] outline-none focus:ring-2 focus:ring-[#006a69]"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                group === g.id ? 'bg-[#006a69] text-white' : 'bg-[#eaf5ff] text-[#43474d]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid gap-2 lg:grid-cols-2">
          {filtered.map((entry) => (
            <details
              key={entry.term}
              className="group rounded-2xl border border-[#d8ebfa] bg-[#f6faff] p-3 open:bg-white"
            >
              <summary className="flex cursor-pointer list-none items-start justify-between gap-2">
                <span>
                  <span className="block text-sm font-bold text-[#00172d]">
                    {bn ? entry.termBn : entry.term}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-[#43474d]">
                    {entry.plain[lang]}
                  </span>
                </span>
                <span className="material-symbols-outlined flex-shrink-0 text-[18px] text-[#006a69] transition-transform group-open:rotate-180">
                  expand_more
                </span>
              </summary>
              <div className="mt-2 space-y-1.5 border-t border-[#d8ebfa] pt-2">
                <p className="text-[10px] leading-relaxed text-[#43474d]">
                  <strong className="text-[#006a69]">{bn ? 'বৈজ্ঞানিক অর্থ: ' : 'Technical: '}</strong>
                  {entry.technical[lang]}
                </p>
                <p className="text-[10px] leading-relaxed text-[#43474d]">
                  <strong className="text-[#006a69]">{bn ? 'কীভাবে পড়বেন: ' : 'How to read it: '}</strong>
                  {entry.read[lang]}
                </p>
              </div>
            </details>
          ))}
        </div>
        {filtered.length === 0 && (
          <p className="mt-3 rounded-xl bg-[#eaf5ff] p-3 text-xs text-[#43474d]">
            {bn ? 'এই শব্দটি খুঁজে পাওয়া যায়নি। অন্য শব্দ চেষ্টা করুন।' : 'No matching term. Try a different word.'}
          </p>
        )}
      </section>

      {/* Source / confidence table */}
      <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
              {bn ? 'উৎস ও আস্থা' : 'SOURCES & CONFIDENCE'}
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#00172d]">
              {bn ? 'কোন স্তর কতটা মাঠ-স্কেল?' : 'Which layer is actually field-scale?'}
            </h2>
          </div>
          <Pill tone="amber">{bn ? 'নমুনা মান ২০১৯–২০২৫' : 'Sample values 2019–2025'}</Pill>
        </div>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-[#d8ebfa]">
          <table className="w-full min-w-[760px] border-collapse text-left text-[11px]">
            <thead>
              <tr className="bg-[#00172d] text-white">
                <th className="px-3 py-2 text-[10px] font-bold uppercase">Layer</th>
                <th className="px-3 py-2 text-[10px] font-bold uppercase">Source / resolution</th>
                <th className="px-3 py-2 text-[10px] font-bold uppercase">Cadence</th>
                <th className="px-3 py-2 text-[10px] font-bold uppercase">Field confidence</th>
                <th className="px-3 py-2 text-[10px] font-bold uppercase">Read this carefully</th>
              </tr>
            </thead>
            <tbody>
              {INDICATORS.map((indicator, i) => (
                <tr key={indicator.id} className={i % 2 ? 'bg-[#f6faff]' : 'bg-white'}>
                  <td className="px-3 py-2 font-bold text-[#00172d]">
                    {bn ? indicator.labelBn : indicator.label}
                  </td>
                  <td className="px-3 py-2 text-[#43474d]">
                    {indicator.source}
                    <span className="block text-[10px] text-[#73777e]">{indicator.resolution}</span>
                  </td>
                  <td className="px-3 py-2 text-[#43474d]">{indicator.cadence}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#eaf5ff]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${indicator.confidence * 100}%`, backgroundColor: indicator.color }}
                        />
                      </div>
                      <span className="font-bold text-[#00172d]">{Math.round(indicator.confidence * 100)}%</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-[10px] leading-snug text-[#43474d]">{indicator.caveat[lang]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-[#fff7e6] p-3 text-[11px] leading-relaxed text-[#604100]">
            <p className="flex items-center font-bold">
              {bn ? 'নমুনা বনাম লাইভ' : 'Sample vs live'}
              <InfoTip label={bn ? 'নমুনা তথ্য' : 'Sample data'}>
                {bn
                  ? 'এই ডেমোতে ২০১৯–২০২৫ সালের প্রতিনিধিত্বমূলক নমুনা টাইম-সিরিজ আছে, যা NASA POWER জলবায়ু ও প্রকাশিত SMAP/ECOSTRESS সীমার উপর ভিত্তি করে তৈরি। এটি কোনো নির্দিষ্ট কৃষকের লাইভ মাঠ নয়।'
                  : 'This demo contains a representative 2019–2025 sample time series anchored to NASA POWER climatology and published SMAP/ECOSTRESS ranges. It is not a specific farmer’s live field record.'}
              </InfoTip>
            </p>
            <p className="mt-1">{field.provenance[lang]}</p>
          </div>
          <div className="rounded-xl bg-[#eaf5ff] p-3 text-[11px] leading-relaxed text-[#43474d]">
            <p className="font-bold text-[#00172d]">{bn ? 'লাইভ হুক' : 'Live hooks'}:</p>
            <p className="mt-1">
              {bn
                ? 'NASA POWER-এর জন্য VITE_NASA_POWER=1; Earthdata/AppEEARS, GES DISC ও SMAP লাইভ টোকেন ব্যাকএন্ডে রাখতে হবে—ব্রাউজারে নয়।'
                : 'Set VITE_NASA_POWER=1 for the public POWER endpoint. Earthdata / AppEEARS, GES DISC and SMAP tokens belong on the backend, never in the browser.'}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {ADAPTER_STATUS.map((a) => (
                <span
                  key={a.id}
                  className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-[#43474d]"
                  title={a.note}
                >
                  {a.label}: {a.live ? 'live' : 'sample'}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Guardrails + links */}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
            {bn ? 'মানব-কেন্দ্রিক সীমা' : 'HUMAN GUARDRAILS'}
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#00172d]">
            {bn ? 'এই টুল কী করে না' : 'What this tool does not do'}
          </h2>
          <ul className="mt-2 space-y-1.5">
            {[
              bn
                ? 'কোনো ফসল, বীজ, সার বা কীটনাশক কেনার নির্দেশ দেয় না।'
                : 'Does not order any crop, seed, fertiliser or pesticide purchase.',
              bn
                ? 'ফলন, দাম বা সার প্রতিক্রিয়ার নিশ্চয়তা দেয় না।'
                : 'Does not guarantee yield, price or fertiliser response.',
              bn
                ? 'স্থানীয় পোকার চাপ, salinity, nematode বা soil microbiome জানে না।'
                : 'Does not know local pest pressure, salinity, nematodes or the soil microbiome.',
              bn
                ? 'কৃষি কর্মকর্তা, মাটি পরীক্ষা বা ক্রেতার সাথে কথা প্রতিস্থাপন করে না।'
                : 'Does not replace an extension officer, soil test or buyer conversation.',
            ].map((item) => (
              <li key={item} className="flex gap-1.5 text-[11px] leading-relaxed text-[#43474d]">
                <span className="material-symbols-outlined text-[15px] text-[#006a69]">close</span>
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-3 rounded-xl bg-[#eaf5ff] p-3 text-[11px] leading-relaxed text-[#43474d]">
            <strong className="text-[#00172d]">{bn ? 'সিদ্ধান্তের নিয়ম: ' : 'Decision rule: '}</strong>
            {bn
              ? 'প্রমাণ দেখুন → অনিশ্চয়তা দেখুন → স্থানীয়ভাবে যাচাই করুন → তারপর বিনিয়োগ করুন।'
              : 'See the evidence → see the uncertainty → validate locally → then invest.'}
          </div>
        </section>

        <section className="rounded-3xl border border-[#d8ebfa] bg-white p-4 shadow-sm sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a69]">
            {bn ? 'তথ্যসূত্র' : 'SOURCE LINKS'}
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#00172d]">
            {bn ? 'NASA ও স্থানীয় ডেটা' : 'NASA & local data'}
          </h2>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {SOURCE_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[38px] items-center justify-between gap-1 rounded-lg border border-[#d8ebfa] bg-[#f6faff] px-2.5 py-1.5 text-[10px] font-bold text-[#00172d] hover:border-[#006a69] hover:text-[#006a69]"
              >
                {link.label}
                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </a>
            ))}
          </div>
          {onOpenHud && (
            <div className="mt-3 rounded-xl bg-[#00172d] p-3 text-white">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#98f2f0]">
                {bn ? 'বিশেষজ্ঞ মোড' : 'EXPERT MODE'}
              </p>
              <p className="mt-1 text-[10px] leading-snug text-[#acc9ee]">
                {bn
                  ? 'বিচারক বা টেকনিক্যাল রিভিউয়ের জন্য হোলোগ্রাফিক কমান্ড সেন্টার। কৃষকের ডিফল্ট ভিউ নয়।'
                  : 'A holographic command center for judges or technical review. Not the default farmer view.'}
              </p>
              <button
                type="button"
                onClick={onOpenHud}
                className="mt-2 flex w-full items-center justify-between rounded-lg bg-[#98f2f0] px-3 py-2 text-[11px] font-extrabold text-[#002020]"
              >
                {bn ? 'কমান্ড সেন্টার খুলুন' : 'Open command center'}
                <span className="material-symbols-outlined text-[16px]">terminal</span>
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
