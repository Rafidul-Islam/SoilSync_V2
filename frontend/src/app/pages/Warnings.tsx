import { dateRange, num, shortDate } from '../../lib/farm';
import { useField } from '../field';
import { Icon, type IconName } from '../icons';
import { Caveats, DataBadge, Loaded, PageHead, Pill, Sources, Title, type Tone } from '../ui';
import { SEV_LABEL, SEV_TONE, useAdvisories } from './Overview';

const SIGNAL_ICON: Record<string, IconName> = { rain: 'rain', heat: 'heat', cold: 'cloud', dry: 'sun', sun: 'sun', wind: 'waves' };
const LEVEL_TONE: Record<string, Tone> = { alert: 'red', watch: 'amber', normal: 'green' };
const LEVEL = { alert: { en: 'Alert', bn: 'সতর্ক' }, watch: { en: 'Watch', bn: 'নজর রাখুন' }, normal: { en: 'Normal', bn: 'স্বাভাবিক' } };
const KIND = {
  protect: { en: 'Protect the crop', bn: 'ফসল বাঁচান' },
  save: { en: 'Save inputs', bn: 'খরচ বাঁচান' },
  timing: { en: 'Timing', bn: 'সময়' },
  plan: { en: 'Plan ahead', bn: 'আগাম পরিকল্পনা' },
};

export function Warnings() {
  const { lang, bn } = useField();
  const adv = useAdvisories();
  return (
    <>
      <PageHead icon="bell" title={bn ? 'জলবায়ু আগাম সতর্কতা' : 'Climate Early Warning'} sub={bn ? 'আগামী ১৪ দিনের আবহাওয়া আপনার ফসলের পর্যায়ের সাথে মিলিয়ে ঝুঁকি দেখায়।' : 'Matches the next 14 days of weather to your crop’s growth stage and flags the risks.'}>
        {adv.status === 'ready' && <DataBadge status={adv.data.window.dataStatus} />}
      </PageHead>
      <Loaded load={adv} skeleton={3}>
        {(a) => (
          <>
            <section className="sf-signals">
              {a.signals.map((sg) => (
                <div key={sg.id} className={`sf-card sf-signal lv-${sg.level}`}>
                  <div className="sf-signal-top"><span className={`sf-chip ${LEVEL_TONE[sg.level]}`}><Icon name={SIGNAL_ICON[sg.id] ?? 'cloud'} /></span><Pill tone={LEVEL_TONE[sg.level]}>{LEVEL[sg.level][lang]}</Pill></div>
                  <strong>{sg.label[lang]}</strong>
                  <small>{sg.value[lang]}</small>
                </div>
              ))}
            </section>

            {a.window.baselineRainMm !== null && a.window.rainfallAnomalyPct !== null && (
              <section className="sf-card sf-pad sf-compare">
                <Title icon="chart" tone="blue">{bn ? 'স্বাভাবিকের তুলনায়' : 'Compared with normal'}</Title>
                <p className="sf-text">
                  {bn
                    ? `সামনের ${num(a.window.days.length, lang)} দিনে ${num(Math.round(a.window.totalRainMm), lang)} মিমি বৃষ্টির পূর্বাভাস। ২০০১–২০২০ সালের গড়ে এই সময়ে ${num(Math.round(a.window.baselineRainMm), lang)} মিমি হতো।`
                    : `${Math.round(a.window.totalRainMm)} mm of rain is forecast over the next ${a.window.days.length} days. The 2001–2020 average for these days is ${Math.round(a.window.baselineRainMm)} mm.`}
                </p>
                <div className="sf-bars2">
                  <Bar label={bn ? 'পূর্বাভাস' : 'Forecast'} v={a.window.totalRainMm} max={Math.max(a.window.totalRainMm, a.window.baselineRainMm, 1)} tone="blue" lang={lang} />
                  <Bar label={bn ? '২০ বছরের গড়' : '20-year average'} v={a.window.baselineRainMm} max={Math.max(a.window.totalRainMm, a.window.baselineRainMm, 1)} tone="grey" lang={lang} />
                </div>
                <p className="sf-small">{bn ? 'গড়: NASA POWER জলবায়ু তথ্য' : 'Average: NASA POWER climate data'}</p>
              </section>
            )}

            <section className="sf-stack">
              <h2 className="sf-h2">{bn ? `আপনার ফসলের জন্য ${num(a.advisories.length, lang)}টি পরামর্শ` : `${a.advisories.length} action${a.advisories.length === 1 ? '' : 's'} for your crop`}</h2>
              {a.advisories.length === 0 && <p className="sf-card sf-pad sf-text">{bn ? 'আগামী ১৪ দিনে বড় কোনো ঝুঁকি নেই।' : 'No major risk in the next 14 days.'}</p>}
              {a.advisories.map((x) => (
                <article key={x.id} className={`sf-card sf-pad sf-advice sev-${x.severity}`}>
                  <div className="sf-advice-top">
                    <Pill tone={SEV_TONE[x.severity]}>{SEV_LABEL[x.severity][lang]}</Pill>
                    <Pill tone="grey">{KIND[x.kind][lang]}</Pill>
                    {x.when && <span className="sf-when"><Icon name="calendar" size={16} />{dateRange(x.when, lang)}</span>}
                  </div>
                  <h3>{x.title[lang]}</h3>
                  <p className="sf-advice-do"><Icon name="arrow" size={18} />{x.action[lang]}</p>
                  {x.why.length > 0 && <ul className="sf-why-list">{x.why.map((w) => <li key={w.en}>{w[lang]}</li>)}</ul>}
                  {(x.outcome.resilience || x.outcome.sustainability) && (
                    <div className="sf-outcomes">
                      {x.outcome.resilience && <p><b>{bn ? 'ঝুঁকি কমে: ' : 'Resilience: '}</b>{x.outcome.resilience[lang]}</p>}
                      {x.outcome.sustainability && <p><b>{bn ? 'সম্পদ বাঁচে: ' : 'Sustainability: '}</b>{x.outcome.sustainability[lang]}</p>}
                    </div>
                  )}
                  <div className="sf-btnrow">
                    {x.firewallActionId && <a className="sf-primary sm" href={`#/check/${x.firewallActionId}`}>{bn ? 'কাজটি যাচাই করুন' : 'Check this task'}</a>}
                  </div>
                  <Sources items={x.evidence} lang={lang} />
                </article>
              ))}
            </section>

            {a.sowingNow.length > 0 && (
              <section className="sf-card sf-pad">
                <Title icon="sprout">{bn ? 'এখন যা বোনা যায়' : 'What can be sown now'}</Title>
                <ul className="sf-sowing">
                  {a.sowingNow.map((o) => (
                    <li key={o.cropId}>
                      <div><strong>{o.name[lang]}</strong><small>{o.variety[lang]}</small></div>
                      <Pill tone={o.status === 'optimal' ? 'green' : o.status === 'late' ? 'amber' : 'blue'}>
                        {o.status === 'optimal' ? (bn ? 'উপযুক্ত সময়' : 'Right time') : o.status === 'late' ? (bn ? `দেরি, শেষ ${shortDate(o.lateLimit, lang)}` : `Late, by ${shortDate(o.lateLimit, lang)}`) : (bn ? 'শীঘ্রই' : 'Soon')}
                      </Pill>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <Caveats items={a.caveats} lang={lang} />
          </>
        )}
      </Loaded>
    </>
  );
}

function Bar({ label, v, max, tone, lang }: { label: string; v: number; max: number; tone: Tone; lang: 'en' | 'bn' }) {
  return (
    <div className="sf-bar">
      <span>{label}</span>
      <div><i className={tone} style={{ width: `${Math.max(2, (v / max) * 100)}%` }} /></div>
      <b>{num(Math.round(v), lang)} {lang === 'bn' ? 'মিমি' : 'mm'}</b>
    </div>
  );
}
