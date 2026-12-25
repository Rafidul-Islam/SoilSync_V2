import type { Lang } from '../types';
import { Icon } from './icons';
import { PAGES } from './Shell';
import hero720 from './assets/field-morning-720.webp';
import hero1600 from './assets/field-morning-1600.webp';
import rain720 from './assets/field-rain-720.webp';
import wheat720 from './assets/wheat-closeup-720.webp';

/** Public front page. Every number on it is a fact about the product, not a claim about users. */
export function Landing({ lang, onLang, onDemo }: { lang: Lang; onLang: () => void; onDemo: () => void }) {
  const bn = lang === 'bn';
  const features = PAGES.filter((p) => p.id !== 'overview');
  return (
    <div className="lp">
      <header className="lp-hero">
        <img className="sf-cover" src={hero1600} srcSet={`${hero720} 720w, ${hero1600} 1600w`} sizes="100vw" alt="" fetchPriority="high" />
        <nav className="lp-nav" aria-label={bn ? 'প্রধান' : 'Main'}>
          <a className="sf-logo" href="#/"><span className="sf-logo-mark"><Icon name="leaf" size={24} strokeWidth={2.4} /></span>SmartFarm</a>
          <div className="lp-nav-links">
            <a href="#features">{bn ? 'ফিচার' : 'Features'}</a>
            <a href="#how">{bn ? 'কীভাবে কাজ করে' : 'How it works'}</a>
            <a href="#data">{bn ? 'তথ্যের উৎস' : 'Data sources'}</a>
            <button type="button" className="lp-lang" lang={bn ? 'en' : 'bn'} onClick={onLang}>{bn ? 'English' : 'বাংলা'}</button>
          </div>
        </nav>
        <div className="lp-hero-in">
          <p className="lp-badge"><Icon name="check" size={16} />{bn ? 'AI চালিত জলবায়ু-সহনশীল কৃষি' : 'AI-powered climate-smart farming'}</p>
          <h1>{bn ? <>জমির কাজের আগে<br /><em>আবহাওয়া মিলিয়ে নিন।</em></> : <>Check the weather<br /><em>before every field task.</em></>}</h1>
          <p className="lp-lead">{bn
            ? 'আবহাওয়ার পূর্বাভাস, ২০ বছরের জলবায়ু তথ্য আর যাচাই করা কৃষি নির্দেশিকা মিলিয়ে SmartFarm বলে দেয়: আজ করুন, অপেক্ষা করুন, নাকি থামুন।'
            : 'SmartFarm combines the forecast, 20 years of climate data and checked farm guides into one clear answer: do it today, wait, or stop.'}</p>
          <div className="lp-cta">
            <a className="lp-btn" href="#/overview">{bn ? 'ড্যাশবোর্ড খুলুন' : 'Open the dashboard'}<Icon name="arrow" size={18} /></a>
            <button type="button" className="lp-btn ghost" onClick={onDemo}>{bn ? 'ডেমো দেখুন' : 'Try the demo'}</button>
          </div>
        </div>
      </header>

      <section className="lp-strip" aria-label={bn ? 'মূল তথ্য' : 'Key facts'}>
        <div><b>14</b><span>{bn ? 'দিনের পূর্বাভাস' : 'day forecast'}</span></div>
        <div><b>20</b><span>{bn ? 'বছরের জলবায়ু গড়' : 'years of climate normals'}</span></div>
        <div><b>40+</b><span>{bn ? 'উৎসসহ কৃষি তথ্য' : 'cited farm sources'}</span></div>
        <div><b>2</b><span>{bn ? 'ভাষা: বাংলা ও ইংরেজি' : 'languages: Bangla & English'}</span></div>
      </section>

      <section className="lp-sec" id="features">
        <p className="lp-eyebrow">{bn ? 'যা পাবেন' : 'What you get'}</p>
        <h2>{bn ? 'সাতটি কাজ, এক জায়গায়' : 'Seven tools, one place'}</h2>
        <div className="lp-cards">
          {features.map((f) => (
            <a key={f.id} className="lp-card" href={`#/${f.id}`}>
              <span className="sf-chip big"><Icon name={f.icon} size={26} /></span>
              <h3>{f.label[lang]}</h3>
              <p>{f.blurb[lang]}</p>
              <span className="lp-more">{bn ? 'খুলুন' : 'Open'}<Icon name="arrow" size={16} /></span>
            </a>
          ))}
        </div>
      </section>

      <section className="lp-how" id="how">
        <div className="lp-sec">
          <p className="lp-eyebrow light">{bn ? 'কীভাবে কাজ করে' : 'How it works'}</p>
          <h2>{bn ? 'জলবায়ু তথ্য থেকে একটি পরিষ্কার সিদ্ধান্ত' : 'From climate data to one clear decision'}</h2>
          <ol className="lp-steps">
            {[
              [bn ? 'কাজটা বলুন' : 'Tell us the task', bn ? 'ইউরিয়া, সেচ, স্প্রে, বোনা আরও অনেক।' : 'Urea, irrigation, spraying, sowing and more.'],
              [bn ? 'AI আবহাওয়া পড়ে' : 'AI reads the climate', bn ? '১৪ দিনের পূর্বাভাস আর ২০ বছরের গড়।' : '14-day forecast and 20-year climate normals.'],
              [bn ? 'নির্দেশিকা মেলায়' : 'Checks trusted guides', bn ? 'BRRI, BARI, BARC ও FAO-র নিয়ম ও তথ্য।' : 'Rules and evidence from BRRI, BARI, BARC and FAO.'],
              [bn ? 'পরিষ্কার উত্তর' : 'You get a clear answer', bn ? 'করুন, অপেক্ষা বা থামুন, কারণ ও উৎসসহ।' : 'Go, wait or stop, with the reason and source.'],
            ].map(([t, d], i) => (
              <li key={t}><span>{String(i + 1).padStart(2, '0')}</span><strong>{t}</strong><p>{d}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-sec lp-split">
        <img src={rain720} alt="" loading="lazy" />
        <div>
          <p className="lp-eyebrow">{bn ? 'উদাহরণ' : 'Example'}</p>
          <h2>{bn ? 'কাল ভারী বৃষ্টি? আজ ইউরিয়া নয়।' : 'Heavy rain tomorrow? No urea today.'}</h2>
          <p className="lp-lead dark">{bn
            ? 'বৃষ্টিতে উপরি দেওয়া ইউরিয়া ধুয়ে যায়। SmartFarm আগে থেকে বলে দেয়, আর পরের নিরাপদ দিন দেখায়।'
            : 'Rain washes off top-dressed urea. SmartFarm warns you before you spend, and shows the next safe day.'}</p>
          <a className="lp-btn" href="#/check">{bn ? 'কাজ যাচাই খুলুন' : 'Open Action Check'}<Icon name="arrow" size={18} /></a>
        </div>
      </section>

      <section className="lp-sec" id="data">
        <p className="lp-eyebrow">{bn ? 'তথ্যের উৎস' : 'Data sources'}</p>
        <h2>{bn ? 'প্রতিটি পরামর্শের পেছনে প্রমাণ' : 'Evidence behind every answer'}</h2>
        <div className="lp-sources">
          <div><img src={wheat720} alt="" loading="lazy" /></div>
          <ul>
            <li><b>Open-Meteo</b><span>{bn ? '১৪ দিনের আবহাওয়ার পূর্বাভাস' : '14-day weather forecast'}</span></li>
            <li><b>NASA POWER</b><span>{bn ? '২০০১–২০২০ সালের দৈনিক জলবায়ু গড়' : 'Daily climate normals, 2001–2020'}</span></li>
            <li><b>BRRI · BARI · BARC</b><span>{bn ? 'ধান, ফসল ও সারের গবেষণা নির্দেশিকা' : 'Rice, crop and fertiliser research guides'}</span></li>
            <li><b>FAO · {bn ? 'প্রকাশিত গবেষণা' : 'published research'}</b><span>{bn ? 'প্রতিটি তথ্যে লিংক, যেকেউ যাচাই করতে পারে' : 'Every fact links its source so anyone can check it'}</span></li>
          </ul>
        </div>
      </section>

      <footer className="lp-foot">
        <span className="sf-logo"><span className="sf-logo-mark"><Icon name="leaf" size={22} strokeWidth={2.4} /></span>SmartFarm</span>
        <p>{bn ? 'সিদ্ধান্তে সাহায্য, ব্যবস্থাপত্র নয়। নিয়মগুলো কৃষি বিশেষজ্ঞের যাচাইয়ের অপেক্ষায়।' : 'Decision support, not a prescription. Rules are awaiting expert review.'}</p>
      </footer>
    </div>
  );
}
