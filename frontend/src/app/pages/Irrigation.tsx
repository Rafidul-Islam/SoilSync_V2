import { num, shortDate } from '../../lib/farm';
import { cropName } from '../crops';
import { useField } from '../field';
import { Icon, type IconName } from '../icons';
import { weekdayShort } from '../verdict';
import { Caveats, DataBadge, Loaded, PageHead, Pill, Sources, Title, type Tone } from '../ui';
import { useIrrigation } from './Overview';

const DECISION: Record<string, { tone: Tone; icon: IconName }> = {
  irrigate: { tone: 'blue', icon: 'drop' },
  skip: { tone: 'green', icon: 'rain' },
  wait: { tone: 'grey', icon: 'calendar' },
  'keep-water': { tone: 'blue', icon: 'waves' },
  awd: { tone: 'blue', icon: 'drop' },
  rainfed: { tone: 'green', icon: 'cloud' },
  none: { tone: 'grey', icon: 'alert' },
};
const STATUS = {
  done: { en: 'Past', bn: 'শেষ' },
  due: { en: 'Now', bn: 'এখন' },
  upcoming: { en: 'Coming', bn: 'আসছে' },
};

export function Irrigation() {
  const { lang, bn, farm, today } = useField();
  const irr = useIrrigation();
  return (
    <>
      <PageHead icon="drop" title={bn ? 'স্মার্ট সেচ সূচি' : 'Smart Irrigation Scheduler'} sub={bn ? 'ফসলের পর্যায় অনুযায়ী সেচের সময়, আর বৃষ্টি এলে কোন সেচ বাদ দেওয়া যায়।' : 'When your crop needs water by growth stage, and which irrigation to skip when rain is coming.'}>
        {irr.status === 'ready' && <DataBadge status={irr.data.window.dataStatus} />}
      </PageHead>
      <Loaded load={irr} skeleton={2}>
        {(r) => {
          const d = DECISION[r.decision];
          return (
            <>
              <section className={`sf-card sf-decision tone-${d.tone}`}>
                <span className="sf-decision-icon"><Icon name={d.icon} size={40} /></span>
                <div>
                  <p className="sf-eyebrow">{cropName(farm.cropId)[lang]} · {bn ? `বোনার ${num(r.daysAfterSowing, lang)} দিন` : `day ${r.daysAfterSowing} after sowing`}{r.stage ? ` · ${r.stage[lang]}` : ''}</p>
                  <h2>{r.headline[lang]}</h2>
                  <p>{r.reason[lang]}</p>
                  {r.nextDate && r.nextDate !== today && <p className="sf-decision-next"><Icon name="calendar" size={18} />{bn ? `আবার দেখুন: ${shortDate(r.nextDate, lang)}` : `Look again on ${shortDate(r.nextDate, lang)}`}</p>}
                </div>
              </section>

              <div className="sf-row">
                <section className="sf-card sf-pad sf-grow">
                  <Title icon="calendar" tone="blue">{bn ? 'এই মৌসুমের সেচ সূচি' : 'Irrigation plan for this season'}</Title>
                  {r.events.length === 0 ? (
                    <p className="sf-text">{r.mode === 'awd'
                      ? (bn ? 'বোরোতে নির্দিষ্ট তারিখ নয়, পাইপে পানির মাপ দেখে সেচ (AWD)।' : 'Boro follows the water level in a pipe (AWD), not fixed dates.')
                      : r.mode === 'rainfed' ? (bn ? 'এই ফসলে নির্দিষ্ট সেচ সূচি লাগে না।' : 'This crop does not need a fixed irrigation plan.')
                      : (bn ? 'এই ফসলের সূচি এখনও যোগ হয়নি।' : 'No plan loaded for this crop yet.')}</p>
                  ) : (
                    <ol className="sf-timeline">
                      {r.events.map((e) => (
                        <li key={e.id} className={`st-${e.status}`}>
                          <span className="sf-tl-dot" />
                          <div>
                            <strong>{e.label[lang]}</strong>
                            <small>{shortDate(e.from, lang)} – {shortDate(e.to, lang)}{e.estimate && (bn ? ' · আনুমানিক' : ' · estimate')}</small>
                          </div>
                          <Pill tone={e.status === 'due' ? 'blue' : e.status === 'done' ? 'grey' : 'green'}>{STATUS[e.status][lang]}</Pill>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
                <section className="sf-card sf-pad sf-grow">
                  <Title icon="rain" tone="blue">{bn ? 'বৃষ্টির পূর্বাভাস' : 'Rain forecast'}</Title>
                  <div className="sf-rainbars" role="img" aria-label={bn ? 'আগামী ১০ দিনের বৃষ্টি' : 'Rain over the next 10 days'}>
                    {r.window.days.slice(0, 10).map((day) => {
                      const max = Math.max(20, ...r.window.days.slice(0, 10).map((x) => x.precipMm));
                      return (
                        <div key={day.date}>
                          <small>{day.precipMm > 0 ? num(Math.round(day.precipMm), lang) : ''}</small>
                          <i style={{ height: `${Math.max(3, (day.precipMm / max) * 100)}%` }} className={day.precipMm >= 10 ? 'wet' : undefined} />
                          <span>{day.date === today ? (bn ? 'আজ' : 'Today') : weekdayShort(day.date, lang)}</span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="sf-text">{bn ? `আগামী ৩ দিনে মোট ${num(r.rain3dMm, lang)} মিমি।` : `${r.rain3dMm} mm in total over the next 3 days.`}</p>
                </section>
              </div>

              <section className="sf-card sf-pad">
                <Title icon="book">{bn ? 'কিসের ভিত্তিতে' : 'Based on'}</Title>
                <Sources items={r.evidence} lang={lang} />
                <Caveats items={r.caveats} lang={lang} />
              </section>
            </>
          );
        }}
      </Loaded>
    </>
  );
}
