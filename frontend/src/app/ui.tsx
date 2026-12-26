import type { ReactNode } from 'react';
import type { ChunkLocator, KnowledgeChunk } from '../api/types';
import type { Lang, Localized } from '../types';
import { Icon, type IconName } from './icons';
import type { Load } from './field';
import { useField } from './field';

export type Tone = 'green' | 'blue' | 'red' | 'amber' | 'grey';

export function PageHead({ icon, title, sub, children }: { icon: IconName; title: string; sub: string; children?: ReactNode }) {
  return (
    <header className="sf-pagehead">
      <span className="sf-chip big"><Icon name={icon} size={26} /></span>
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {children && <div className="sf-pagehead-side">{children}</div>}
    </header>
  );
}

export function Title({ icon, tone, children, right }: { icon: IconName; tone?: Tone; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="sf-title">
      <span className={`sf-chip ${tone ?? ''}`}><Icon name={icon} /></span>
      <h2>{children}</h2>
      {right && <div className="sf-title-right">{right}</div>}
    </div>
  );
}

export function Pill({ tone = 'green', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`sf-pill ${tone}`}>{children}</span>;
}

/** Shows sources the way every page does: collapsed, with the link. */
const toBnDigits = (s: string) => s.replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

/** "Quoted from page 58" for a chunk taken word for word from a printed source. */
function sourcePage(loc: ChunkLocator, lang: Lang): string {
  const page = loc.printedPage ?? String(loc.pdfPage);
  const table = loc.tableId ? (lang === 'bn' ? ', সারণী' : ', table') : '';
  return lang === 'bn'
    ? `বই থেকে হুবহু অংশ, পৃষ্ঠা ${toBnDigits(page)}${table}`
    : `Quoted in Bangla from the book, page ${page}${table}`;
}

export function Sources({ items, lang, numbered }: { items: KnowledgeChunk[]; lang: Lang; numbered?: boolean }) {
  if (items.length === 0) return null;
  const bn = lang === 'bn';
  const unique = items.filter((c, i) => items.findIndex((x) => x.id === c.id) === i);
  return (
    <details className="sf-sources">
      <summary>{bn ? `${unique.length}টি উৎস দেখুন` : `See ${unique.length} source${unique.length > 1 ? 's' : ''}`}<Icon name="down" /></summary>
      <ul>
        {unique.map((c, i) => (
          <li key={c.id}>
            <strong>{numbered && <span className="sf-cite">{i + 1}</span>}{c.title[lang]}</strong>
            {c.locator && <small className="sf-source-page">{sourcePage(c.locator, lang)}</small>}
            <p lang={c.text.en === c.text.bn && /[\u0980-\u09ff]/.test(c.text.bn) ? 'bn' : undefined}>{c.text[lang]}</p>
            <a href={c.source.url} target="_blank" rel="noreferrer">{c.source.org}: {c.source.title}{c.source.year ? ` (${c.source.year})` : ''}</a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Caveats({ items, lang }: { items: Localized[]; lang: Lang }) {
  if (items.length === 0) return null;
  return <ul className="sf-caveats">{items.map((c) => <li key={c.en}>{c[lang]}</li>)}</ul>;
}

/** Loading and error states shared by every page. */
export function Loaded<T>({ load, children, skeleton = 2 }: { load: Load<T>; children: (data: T) => ReactNode; skeleton?: number }) {
  const { bn, setDemo, demo } = useField();
  if (load.status === 'ready') return <>{children(load.data)}</>;
  if (load.status === 'loading') {
    return (
      <div className="sf-loading" aria-busy="true" aria-live="polite">
        <span className="sf-sr">{bn ? 'লোড হচ্ছে' : 'Loading'}</span>
        {Array.from({ length: skeleton }, (_, i) => <div key={i} className="sf-card sf-skel" />)}
      </div>
    );
  }
  return (
    <section className="sf-card sf-pad sf-err" role="alert">
      <h2>{load.offline ? (bn ? 'ইন্টারনেট পাওয়া যাচ্ছে না' : 'No connection to the server') : (bn ? 'এখন দেখা গেল না' : 'Something went wrong')}</h2>
      <p className="sf-text">{bn ? 'একটু পরে আবার চেষ্টা করুন।' : 'Please try again in a moment.'}</p>
      <div className="sf-btnrow">
        <button type="button" className="sf-primary" onClick={load.retry}>{bn ? 'আবার চেষ্টা করুন' : 'Try again'}</button>
        {!demo && <button type="button" className="sf-ghost" onClick={() => setDemo(true)}>{bn ? 'ডেমো দেখুন' : 'See the demo'}</button>}
      </div>
    </section>
  );
}

const DATA: Record<string, Localized> = {
  live: { en: 'Live forecast', bn: 'সরাসরি পূর্বাভাস' },
  cached: { en: 'Live forecast', bn: 'সরাসরি পূর্বাভাস' },
  sample: { en: 'Sample weather, live forecast unavailable', bn: 'নমুনা আবহাওয়া, সরাসরি পূর্বাভাস পাওয়া যায়নি' },
  demo: { en: 'Demo weather (invented)', bn: 'ডেমো আবহাওয়া (বানানো)' },
};

export function DataBadge({ status }: { status?: string }) {
  const { demo, lang } = useField();
  const key = demo ? 'demo' : status ?? 'live';
  return <Pill tone={key === 'sample' || key === 'demo' ? 'amber' : 'blue'}>{DATA[key]?.[lang] ?? key}</Pill>;
}
