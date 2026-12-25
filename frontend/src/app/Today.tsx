import { useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { FirewallResult, WeatherWindow } from '../api/types';
import type { Lang, Localized } from '../types';
import { localToday, num, shortDate } from '../lib/farm';
import { MAIN_ACTIONS, MORE_ACTIONS, type ActionId } from './actions';
import { demoResult } from './demo';
import { Icon, VerdictIcon, type IconName } from './icons';
import { getPlace } from './places';
import type { Farm } from './store';
import { nextStep, riskText, verdictView, weekdayShort } from './verdict';
import hero720 from './assets/field-morning-720.webp';
import hero1600 from './assets/field-morning-1600.webp';
import rain720 from './assets/field-rain-720.webp';
import rain1200 from './assets/field-rain-1200.webp';
import wheat720 from './assets/wheat-closeup-720.webp';
import wheat1200 from './assets/wheat-closeup-1200.webp';

type State = { status: 'loading' } | { status: 'error'; offline: boolean } | { status: 'ready'; result: FirewallResult };

const DATA_LABEL: Record<'live' | 'cached' | 'sample' | 'demo', Localized> = {
  live: { bn: 'সরাসরি পূর্বাভাস', en: 'Live forecast' },
  cached: { bn: 'সরাসরি পূর্বাভাস, একটু আগের', en: 'Live forecast, saved minutes ago' },
  sample: { bn: 'নমুনা আবহাওয়া', en: 'Sample weather' },
  demo: { bn: 'ডেমো, বানানো আবহাওয়া', en: 'Demo, invented weather' },
};

function dayIcon(d: WeatherWindow['days'][number]): IconName {
  if (d.precipMm >= 2) return 'rain';
  return d.precipMm > 0.2 || (d.sunshineH !== undefined && d.sunshineH < 5) ? 'cloud' : 'sun';
}

export function Today({ lang, farm, demo, onDemo, initial }: { lang: Lang; farm: Farm; demo: boolean; onDemo: (on: boolean) => void; initial?: ActionId }) {
  const bn = lang === 'bn';
  const [action, setAction] = useState<ActionId>(initial ?? 'urea-topdress');
  const [more, setMore] = useState(() => !!initial && !MAIN_ACTIONS.some((a) => a.id === initial));
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ status: 'loading' });
  const today = localToday();

  // The demo has only the three everyday jobs.
  const chosen: ActionId = demo && !MAIN_ACTIONS.some((a) => a.id === action) ? 'urea-topdress' : action;

  useEffect(() => {
    if (demo) {
      const result = demoResult(chosen, today);
      if (result) setState({ status: 'ready', result });
      return;
    }
    let stale = false;
    setState({ status: 'loading' });
    const place = getPlace(farm.placeId);
    api
      .evaluate(chosen, { lat: place.lat, lng: place.lng, waterSource: farm.waterSource })
      .then((result) => { if (!stale) setState({ status: 'ready', result }); })
      .catch((e: unknown) => { if (!stale) setState({ status: 'error', offline: e instanceof ApiError && e.status === 0 }); });
    return () => { stale = true; };
  }, [chosen, demo, farm.placeId, farm.waterSource, today, attempt]);

  const result = state.status === 'ready' ? state.result : null;
  const view = result ? verdictView(result) : null;
  const dataStatus = demo ? 'demo' : result?.window.dataStatus;
  // When the list is closed it still shows a chosen extra task.
  const actions = demo ? MAIN_ACTIONS : [...MAIN_ACTIONS, ...MORE_ACTIONS.filter((a) => more || a.id === chosen)];

  return (
    <>
      <section className="sf-hero">
        <img className="sf-cover" src={hero1600} srcSet={`${hero720} 720w, ${hero1600} 1600w`} sizes="(max-width: 760px) 100vw, 1200px" alt="" fetchPriority="high" />
        <div className="sf-hero-in">
          <div className="sf-hero-text">
            <h1>{bn ? <>আজ জমিতে<br />কী করবেন?</> : <>What will you do<br />in the field today?</>}</h1>
            <p>{bn ? 'কাজটা বাছুন। আবহাওয়া মিলিয়ে বলে দেব।' : 'Pick a task. We check it against the weather.'}</p>
            <div className="sf-actions" role="group" aria-label={bn ? 'কাজ বাছুন' : 'Pick a task'}>
              {actions.map((a) => (
                <button key={a.id} type="button" aria-pressed={a.id === chosen} onClick={() => { setAction(a.id); setMore(false); }}>
                  <Icon name={a.icon} size={24} />{a.label[lang]}
                </button>
              ))}
              {!demo && (
                <button type="button" className="sf-more" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                  {more ? (bn ? 'কম দেখুন' : 'Fewer') : (bn ? 'আরও কাজ' : 'More tasks')}
                </button>
              )}
            </div>
          </div>
          <div className={`sf-verdict sf-${view?.tone ?? 'idle'}`} aria-live="polite" aria-busy={state.status === 'loading'} data-testid="verdict">
            {state.status === 'loading' && (
              <p className="sf-verdict-wait">{bn ? 'আবহাওয়া মিলিয়ে দেখছি…' : 'Checking the weather…'}</p>
            )}
            {state.status === 'error' && (
              <>
                <strong className="sf-verdict-head">{state.offline ? (bn ? 'ইন্টারনেট পাওয়া যাচ্ছে না' : 'No connection') : (bn ? 'এখন দেখা গেল না' : 'The check did not work')}</strong>
                <button type="button" className="sf-next" onClick={() => setAttempt((n) => n + 1)}>{bn ? 'আবার চেষ্টা করুন' : 'Try again'}</button>
                <button type="button" className="sf-link-light" onClick={() => onDemo(true)}>{bn ? 'ডেমো দেখুন' : 'See the demo'}</button>
              </>
            )}
            {result && view && (
              <>
                <div className="sf-word"><VerdictIcon name={view.tone} /><span>{view.word[lang]}</span></div>
                <strong className="sf-verdict-head">{view.heading[lang]}</strong>
                <p className="sf-next">{nextStep(result, lang)}</p>
                {dataStatus && <small>{DATA_LABEL[dataStatus][lang]}{(dataStatus === 'live' || dataStatus === 'cached') && `, ${shortDate(result.window.start, lang)}`}</small>}
              </>
            )}
          </div>
        </div>
      </section>
      {result && <Details result={result} lang={lang} today={today} onDemo={demo ? undefined : () => onDemo(true)} />}
    </>
  );
}

function Details({ result: r, lang, today, onDemo }: { result: FirewallResult; lang: Lang; today: string; onDemo?: () => void }) {
  const bn = lang === 'bn';
  const sample = r.window.dataStatus === 'sample';
  const noData = r.verdict === 'insufficient_evidence';
  const best = r.verdict === 'pass' ? r.window.days[0]?.date : r.saferDay?.date;
  const fired = r.rules.filter((x) => x.fired);
  const condition = r.verdict === 'warning' && fired[0] ? fired[0].label[lang] : r.reasons[0]?.[lang];
  const wet = r.window.dataStatus !== 'sample' && r.window.rain3dMm >= 2;
  const unreviewed = r.citations.some((c) => c.review === 'team');
  return (
    <>
      <div className="sf-row">
        <section className="sf-card sf-grow">
          <Title icon="cloud" tone="blue">{bn ? 'সামনের ৫ দিন' : 'Next 5 days'}</Title>
          {sample ? (
            <div className="sf-note">
              <p>{bn ? 'সরাসরি পূর্বাভাস পাওয়া যায়নি। আন্দাজে কিছু দেখাচ্ছি না।' : 'The live forecast is not available, so we show nothing rather than guess.'}</p>
              {onDemo && <button type="button" className="sf-primary" onClick={onDemo}>{bn ? 'ডেমো দেখুন' : 'See the demo'}</button>}
            </div>
          ) : (
            <ol className="sf-week">
              {r.window.days.slice(0, 5).map((d) => (
                <li key={d.date} className={d.date === best ? 'is-best' : d.precipMm >= 2 ? 'is-wet' : undefined}>
                  <strong>{d.date === today ? (bn ? 'আজ' : 'Today') : weekdayShort(d.date, lang)}</strong>
                  <Icon name={dayIcon(d)} size={34} />
                  <b>{num(Math.round(d.tmaxC), lang)}°</b>
                  <span>{num(d.precipMm, lang)} {bn ? 'মিমি' : 'mm'}</span>
                  {d.date === best && <span className="sf-sr">{bn ? 'ভালো দিন' : 'Good day'}</span>}
                </li>
              ))}
            </ol>
          )}
          {r.pivot && !noData && <p className="sf-text">{r.pivot[lang]}</p>}
        </section>
        <section className="sf-card sf-why">
          <img src={wet ? rain1200 : wheat1200} srcSet={wet ? `${rain720} 720w, ${rain1200} 1200w` : `${wheat720} 720w, ${wheat1200} 1200w`} sizes="(max-width: 760px) 100vw, 480px" alt="" loading="lazy" />
          <div>
            <h2>{bn ? 'কেন?' : 'Why?'}</h2>
            {(noData ? r.caveats.slice(0, 1) : r.reasons).map((x) => <p key={x.en} className="sf-text">{x[lang]}</p>)}
          </div>
        </section>
      </div>

      {!noData && (
        <section className="sf-card sf-pad">
          <div className="sf-facts">
            <Fact icon="rain" tone="blue" label={bn ? 'আবহাওয়া ও অবস্থা' : 'Condition'}>{condition}</Fact>
            <Fact icon="heat" tone={r.verdict === 'warning' ? 'red' : 'green'} label={bn ? 'ঝুঁকি' : 'Risk'}>{riskText(r, lang)}</Fact>
            <Fact icon="check" label={bn ? 'ঝুঁকি কমে' : 'Resilience'}>{r.outcomes.resilience[lang]}</Fact>
            <Fact icon="leaf" label={bn ? 'সম্পদ বাঁচে' : 'Sustainability'}>{r.outcomes.sustainability[lang]}</Fact>
          </div>
        </section>
      )}

      <section className="sf-card sf-pad">
        <Title icon="chat">{bn ? 'কীভাবে সিদ্ধান্ত হলো' : 'How we decided'}</Title>
        <ol className="sf-steps">
          <li><span><Icon name="cloud" /></span>{sample ? (bn ? 'পূর্বাভাস পাওয়া যায়নি' : 'Forecast not available') : (bn ? `${num(r.window.days.length, lang)} দিনের পূর্বাভাস দেখেছে` : `Read a ${r.window.days.length}-day forecast`)}</li>
          <li><span><Icon name="check" /></span>{bn ? `${num(r.rules.length, lang)}টি নিয়ম মিলিয়েছে` : `Checked ${r.rules.length} rules`}</li>
          <li><span><Icon name="book" /></span>{bn ? `${num(r.citations.length, lang)}টি কৃষি উৎস মিলিয়েছে` : `Matched ${r.citations.length} farm sources`}</li>
        </ol>
        {r.citations.length > 0 && (
          <details className="sf-sources">
            <summary>{bn ? 'উৎসগুলো দেখুন' : 'See the sources'}<Icon name="down" /></summary>
            <ul>
              {r.citations.map((c) => (
                <li key={c.id}>
                  <strong>{c.title[lang]}</strong>
                  <p>{c.text[lang]}</p>
                  <a href={c.source.url} target="_blank" rel="noreferrer">{c.source.org}: {c.source.title}{c.source.year ? ` (${c.source.year})` : ''}</a>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="sf-small">
          {unreviewed && (bn ? 'নিয়মগুলো কৃষি বিশেষজ্ঞের যাচাইয়ের অপেক্ষায়। ' : 'These rules are awaiting expert review. ')}
          {r.caveats[r.caveats.length - 1]?.[lang]}
        </p>
      </section>
    </>
  );
}

function Title({ icon, tone, children }: { icon: IconName; tone?: 'blue'; children: string }) {
  return <div className="sf-title"><span className={`sf-chip ${tone ?? ''}`}><Icon name={icon} /></span><h2>{children}</h2></div>;
}

function Fact({ icon, tone = 'green', label, children }: { icon: IconName; tone?: 'green' | 'blue' | 'red'; label: string; children?: string }) {
  return (
    <div className="sf-fact">
      <span className={`sf-chip ${tone}`}><Icon name={icon} size={24} /></span>
      <div><span>{label}</span><strong>{children}</strong></div>
    </div>
  );
}
