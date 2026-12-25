import { useState } from 'react';
import { api } from '../../api/client';
import type { AreaUnit, FertilizerResult } from '../../api/types';
import { num, shortDate } from '../../lib/farm';
import { CROPS } from '../crops';
import { fieldKey, useApi, useField } from '../field';
import { Icon } from '../icons';
import { verdictView } from '../verdict';
import { Caveats, Loaded, PageHead, Pill, Sources, Title } from '../ui';
import { UNIT, useCheck } from './Overview';

const SPLIT = {
  done: { en: 'Done', bn: 'শেষ' },
  due: { en: 'Due now', bn: 'এখন' },
  upcoming: { en: 'Coming', bn: 'আসছে' },
  basal: { en: 'At sowing', bn: 'বোনার সময়' },
  ask: { en: 'Ask officer', bn: 'অফিসারকে জিজ্ঞেস' },
};
const BAR: Record<string, string> = { urea: '#2f7547', tsp: '#c08a1e', mop: '#1f5f8f', gypsum: '#8a8f86', zinc: '#7b5ea7' };

export function Fertilizer() {
  const s = useField();
  const { lang, bn, farm } = s;
  const [cropId, setCropId] = useState(farm.cropId);
  const [area, setArea] = useState(String(farm.area));
  const [unit, setUnit] = useState<AreaUnit>(farm.unit);
  const areaNum = Math.min(10000, Math.max(0.01, Number(area) || 0.01));
  const load = useApi<FertilizerResult>(fieldKey(s, 'fert', cropId, areaNum, unit), () => api.fertilizer({ ...s.plot, cropId, area: areaNum, unit }));
  const urea = useCheck('urea-topdress');

  return (
    <>
      <PageHead icon="flask" title={bn ? 'সার হিসাব' : 'Fertilizer Calculator'} sub={bn ? 'জমির মাপ দিন, সরকারি গবেষণা নির্দেশিকা অনুযায়ী কোন সার কত কেজি লাগবে দেখুন।' : 'Enter your land size and see how many kg of each fertiliser the published BARI / BRRI / BARC guides give.'} />

      <section className="sf-card sf-pad">
        <form className="sf-calcform" onSubmit={(e) => e.preventDefault()}>
          <label>{bn ? 'ফসল' : 'Crop'}
            <select value={cropId} onChange={(e) => setCropId(e.target.value)}>
              {CROPS.map((c) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}
            </select>
          </label>
          <label>{bn ? 'জমির পরিমাণ' : 'Land size'}
            <input type="number" inputMode="decimal" min="0.01" step="0.01" value={area} onChange={(e) => setArea(e.target.value)} />
          </label>
          <label>{bn ? 'একক' : 'Unit'}
            <select value={unit} onChange={(e) => setUnit(e.target.value as AreaUnit)}>
              {(Object.keys(UNIT) as AreaUnit[]).map((u) => <option key={u} value={u}>{UNIT[u][lang]}</option>)}
            </select>
          </label>
        </form>
        {unit === 'bigha' && <p className="sf-small">{bn ? '১ বিঘা = ৩৩ শতক ধরা হয়েছে।' : '1 bigha is taken as 33 decimals.'}</p>}
      </section>

      <Loaded load={load} skeleton={2}>
        {(f) => !f.available ? (
          <section className="sf-card sf-pad">
            <Title icon="alert" tone="amber">{bn ? 'এই ফসলের মাত্রা এখনও নেই' : 'No dose for this crop yet'}</Title>
            <p className="sf-text">{f.caveats[0][lang]}</p>
            <p className="sf-small">{bn ? 'আন্দাজে কোনো সংখ্যা দেখাই না। এখন যে ফসলের মাত্রা আছে: গম, বোরো, আমন, সরিষা, মসুর।' : 'We never show a guessed number. Doses available now: wheat, Boro, Aman, mustard, lentil.'}</p>
          </section>
        ) : (
          <>
            <div className="sf-row">
              <section className="sf-card sf-pad sf-grow">
                <Title icon="bag" tone="amber" right={<Pill tone="grey">{bn ? `${num(f.areaHa, lang)} হেক্টর` : `${f.areaHa} ha`}</Pill>}>{bn ? 'আপনার জমিতে মোট সার' : 'Total for your land'}</Title>
                <ul className="sf-fertbars">
                  {f.lines.map((l) => {
                    const max = Math.max(...f.lines.map((x) => x.kg));
                    return (
                      <li key={l.id}>
                        <span>{l.name[lang]}</span>
                        <div><i style={{ width: `${Math.max(3, (l.kg / max) * 100)}%`, background: BAR[l.id] }} /></div>
                        <b>{num(l.kg, lang)} {bn ? 'কেজি' : 'kg'}</b>
                      </li>
                    );
                  })}
                </ul>
                <p className="sf-small">{bn ? 'হেক্টর প্রতি: ' : 'Per hectare: '}{f.lines.map((l) => `${l.name[lang]} ${num(l.kgPerHa, lang)}`).join(' · ')}</p>
              </section>

              <section className="sf-card sf-pad sf-grow">
                <Title icon="calendar" tone="green">{bn ? 'কখন কতটা দেবেন' : 'When to apply'}</Title>
                <ol className="sf-timeline">
                  {f.splits.map((sp, i) => (
                    <li key={i} className={`st-${sp.status}`}>
                      <span className="sf-tl-dot" />
                      <div>
                        <strong>{sp.label[lang]}</strong>
                        <small>
                          {sp.ureaKg !== null && sp.ureaKg > 0 && (bn ? `ইউরিয়া ${num(sp.ureaKg, lang)} কেজি` : `Urea ${sp.ureaKg} kg`)}
                          {sp.date && cropId === farm.cropId && ` · ${shortDate(sp.date, lang)}`}
                        </small>
                      </div>
                      <Pill tone={sp.status === 'due' ? 'amber' : sp.status === 'done' ? 'grey' : 'green'}>{SPLIT[sp.status][lang]}</Pill>
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            {f.nextTopdress && cropId === farm.cropId && (
              <Loaded load={urea} skeleton={1}>
                {(u) => {
                  const v = verdictView(u);
                  return (
                    <section className={`sf-card sf-decision tone-${v.tone === 'go' ? 'green' : v.tone === 'unknown' ? 'grey' : 'red'}`}>
                      <span className="sf-decision-icon"><Icon name="rain" size={40} /></span>
                      <div>
                        <p className="sf-eyebrow">{bn ? `উপরি সার এখন দেওয়ার সময়: ${num(f.nextTopdress!.ureaKg, lang)} কেজি ইউরিয়া` : `Top-dress due now: ${f.nextTopdress!.ureaKg} kg urea`}</p>
                        <h2>{v.heading[lang]}</h2>
                        <p>{u.reasons[0]?.[lang]}</p>
                        {u.saferDay && <p className="sf-decision-next"><Icon name="calendar" size={18} />{bn ? `নিরাপদ দিন: ${shortDate(u.saferDay.date, lang)}` : `Safer day: ${shortDate(u.saferDay.date, lang)}`}</p>}
                        <a className="sf-link" href="#/check/urea-topdress">{bn ? 'বিস্তারিত যাচাই' : 'Full check'}</a>
                      </div>
                    </section>
                  );
                }}
              </Loaded>
            )}

            <section className="sf-card sf-pad">
              <Title icon="book">{bn ? 'মাত্রা কোথা থেকে' : 'Where the doses come from'}</Title>
              <Sources items={f.evidence} lang={lang} />
              <Caveats items={f.caveats} lang={lang} />
            </section>
          </>
        )}
      </Loaded>
    </>
  );
}
