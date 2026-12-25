import type { ReactNode } from 'react';
import type { Lang, Localized } from '../types';
import { Icon, type IconName } from './icons';
import macro from './assets/wheat-closeup-720.webp';

export type PageId = 'overview' | 'warning' | 'check' | 'irrigation' | 'fertilizer' | 'planner' | 'assistant' | 'impact';

export const PAGES: { id: PageId; icon: IconName; label: Localized; blurb: Localized }[] = [
  { id: 'overview', icon: 'grid', label: { en: 'Overview', bn: 'এক নজরে' }, blurb: { en: 'Your field today: verdict, weather, water and fertiliser in one view.', bn: 'আজ আপনার জমি: সিদ্ধান্ত, আবহাওয়া, পানি ও সার এক জায়গায়।' } },
  { id: 'warning', icon: 'bell', label: { en: 'Early Warning', bn: 'আগাম সতর্কতা' }, blurb: { en: 'Heavy rain, heat, cold and dry spells flagged for your crop’s stage, 14 days ahead.', bn: 'ভারী বৃষ্টি, তাপ, শীত ও খরা, আপনার ফসলের পর্যায় মিলিয়ে, ১৪ দিন আগে।' } },
  { id: 'check', icon: 'check', label: { en: 'Action Check', bn: 'কাজ যাচাই' }, blurb: { en: 'Before urea, spraying or irrigation: go, wait or stop, with a safer day.', bn: 'ইউরিয়া, স্প্রে বা সেচের আগে: করুন, অপেক্ষা বা থামুন, সাথে নিরাপদ দিন।' } },
  { id: 'irrigation', icon: 'drop', label: { en: 'Irrigation', bn: 'সেচ সূচি' }, blurb: { en: 'Irrigate at the stages that matter and skip the ones rain will cover.', bn: 'দরকারি পর্যায়ে সেচ দিন, বৃষ্টি যা দেবে সেই সেচ বাদ দিন।' } },
  { id: 'fertilizer', icon: 'flask', label: { en: 'Fertilizer', bn: 'সার হিসাব' }, blurb: { en: 'Kg of urea, TSP, MoP and gypsum for your land, from published guides.', bn: 'প্রকাশিত নির্দেশিকা থেকে আপনার জমির ইউরিয়া, টিএসপি, এমওপি, জিপসামের কেজি।' } },
  { id: 'planner', icon: 'sprout', label: { en: 'Crop Planner', bn: 'ফসল পরিকল্পনা' }, blurb: { en: 'Compare whole-year crop cycles for water, soil and climate risk.', bn: 'পানি, মাটি ও ঝুঁকি দেখে সারা বছরের ফসল চক্র তুলনা।' } },
  { id: 'assistant', icon: 'chat', label: { en: 'AI Assistant', bn: 'AI সহকারী' }, blurb: { en: 'Ask in Bangla or English; answers come with their sources.', bn: 'বাংলা বা ইংরেজিতে প্রশ্ন; উত্তরের সাথে উৎস।' } },
  { id: 'impact', icon: 'chart', label: { en: 'Impact', bn: 'সুফল' }, blurb: { en: 'Water, urea and pump runs saved by following the advice.', bn: 'পরামর্শ মানলে কত পানি, সার ও পাম্প খরচ বাঁচে।' } },
];

export function Shell({ lang, page, topbar, children }: { lang: Lang; page: PageId; topbar: ReactNode; children: ReactNode }) {
  return (
    <div className="sf">
      <a className="sf-skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        {lang === 'bn' ? 'মূল অংশে যান' : 'Skip to content'}
      </a>
      <aside className="sf-side">
        <a className="sf-logo" href="#/">
          <span className="sf-logo-mark"><Icon name="leaf" size={24} strokeWidth={2.4} /></span>SmartFarm
        </a>
        <nav className="sf-nav" aria-label={lang === 'bn' ? 'মূল মেনু' : 'Main menu'}>
          {PAGES.map((p) => (
            <a key={p.id} href={`#/${p.id}`} aria-current={p.id === page ? 'page' : undefined}>
              <Icon name={p.icon} size={21} />{p.label[lang]}
            </a>
          ))}
        </nav>
        <div className="sf-promo">
          <img src={macro} alt="" width={720} height={450} loading="lazy" />
          <p>{lang === 'bn' ? 'ভুল হওয়ার আগেই থামান' : 'Stop the mistake before it happens'}</p>
        </div>
      </aside>
      <main id="main" tabIndex={-1} className="sf-main">
        {topbar}
        {children}
        <footer className="sf-foot">
          {lang === 'bn'
            ? 'আবহাওয়া: Open-Meteo পূর্বাভাস, NASA POWER ২০০১–২০২০ গড় · কৃষি নির্দেশিকা: BRRI, BARI, BARC, FAO · এটি সিদ্ধান্তে সাহায্য, ব্যবস্থাপত্র নয়।'
            : 'Weather: Open-Meteo forecast, NASA POWER 2001–2020 normals · Farm guides: BRRI, BARI, BARC, FAO · Decision support, not a prescription.'}
        </footer>
      </main>
    </div>
  );
}
