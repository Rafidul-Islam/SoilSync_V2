import { api } from '../../api/client';
import type { AdvisoryResult, FirewallResult, ImpactResult, IrrigationResult, FertilizerResult, RecommendResult } from '../../api/types';
import { num, shortDate } from '../../lib/farm';
import { cropName } from '../crops';
import { fieldKey, useApi, useField } from '../field';
import { Icon, VerdictIcon, type IconName } from '../icons';
import { getPlace } from '../places';
import { verdictView, weekdayShort } from '../verdict';
import { DataBadge, Loaded, Pill, Title, type Tone } from '../ui';
import hero720 from '../assets/field-morning-720.webp';
import hero1600 from '../assets/field-morning-1600.webp';

export const SEV_TONE: Record<string, Tone> = { high: 'red', medium: 'amber', low: 'green' };
export const SEV_LABEL = {
  high: { en: 'High', bn: 'বেশি' },
  medium: { en: 'Medium', bn: 'মাঝারি' },
  low: { en: 'Low', bn: 'কম' },
};

export function useAdvisories() {
  const s = useField();
  return useApi<AdvisoryResult>(fieldKey(s, 'adv'), () => api.advisories(s.field, [{ cropId: s.farm.cropId, sownOn: s.farm.sownOn }], s.today, s.forecast));
}
export function useIrrigation() {
  const s = useField();
  return useApi<IrrigationResult>(fieldKey(s, 'irr'), () => api.irrigation(s.plot));
}
export function useFertilizer() {
  const s = useField();
  return useApi<FertilizerResult>(fieldKey(s, 'fert'), () => api.fertilizer(s.plot));
}
export function useImpact() {
  const s = useField();
  return useApi<ImpactResult>(fieldKey(s, 'impact'), () => api.impact(s.plot));
}
export function useRecommendations() {
  const s = useField();
  return useApi<RecommendResult>(fieldKey(s, 'rec', s.lang), () => api.recommendations({ ...s.plot, lang: s.lang }));
}
export function useCheck(actionId: string) {
  const s = useField();
  return useApi<FirewallResult>(fieldKey(s, 'fw', actionId), () => api.evaluate(actionId, s.field, s.forecast));
}

export function Overview() {
  const s = useField();
  const { lang, bn, farm, today } = s;
  const adv = useAdvisories();
  const irr = useIrrigation();
  const fert = useFertilizer();
  const urea = useCheck('urea-topdress');
  const impact = useImpact();
  const place = getPlace(farm.placeId);
  const crop = adv.status === 'ready' ? adv.data.crops[0] : null;
  const day = crop?.daysAfterSowing;

  return (
    <>
      <section className="sf-ovhero">
        <img className="sf-cover" src={hero1600} srcSet={`${hero720} 720w, ${hero1600} 1600w`} sizes="(max-width: 760px) 100vw, 1100px" alt="" />
        <div className="sf-ovhero-in">
          <div>
            <p className="sf-eyebrow">{place.name[lang]}</p>
            <h1>{cropName(farm.cropId)[lang]}{day !== undefined && <span>{bn ? `, ${num(day, lang)} দিন` : `, day ${day}`}</span>}</h1>
            <p>
              {crop?.stage ? `${crop.stage[lang]} · ` : ''}
              {num(farm.area, lang)} {UNIT[farm.unit][lang]}
              {crop && (bn ? ` · কাটা ${shortDate(crop.harvestOn, lang)}` : ` · harvest ${shortDate(crop.harvestOn, lang)}`)}
            </p>
          </div>
          {adv.status === 'ready' && <DataBadge status={adv.data.window.dataStatus} />}
        </div>
      </section>

      <Brief />

      <div className="sf-kpis">
        <Loaded load={urea} skeleton={1}>
          {(r) => {
            const v = verdictView(r);
            return (
              <a className={`sf-card sf-kpi sf-kpi-${v.tone}`} href="#/check">
                <span className="sf-kpi-label"><VerdictIconSmall tone={v.tone} />{bn ? 'আজ ইউরিয়া?' : 'Urea today?'}</span>
                <strong>{v.word[lang]}</strong>
                <small>{v.heading[lang]}</small>
              </a>
            );
          }}
        </Loaded>
        <Loaded load={adv} skeleton={1}>
          {(a) => {
            const d = a.window.days[0];
            return (
              <div className="sf-card sf-kpi">
                <span className="sf-kpi-label"><Icon name="sun" />{bn ? 'আজকের আবহাওয়া' : 'Weather today'}</span>
                <strong>{num(Math.round(d.tmaxC), lang)}° / {num(Math.round(d.tminC), lang)}°</strong>
                <small>{bn ? `বৃষ্টি ${num(d.precipMm, lang)} মিমি` : `Rain ${d.precipMm} mm`}</small>
              </div>
            );
          }}
        </Loaded>
        <Loaded load={adv} skeleton={1}>
          {(a) => (
            <div className="sf-card sf-kpi">
              <span className="sf-kpi-label"><Icon name="rain" />{bn ? 'আগামী ৩ দিনে বৃষ্টি' : 'Rain, next 3 days'}</span>
              <strong>{num(Math.round(a.window.rain3dMm), lang)} {bn ? 'মিমি' : 'mm'}</strong>
              <Spark days={a.window.days.slice(0, 7).map((d) => d.precipMm)} />
            </div>
          )}
        </Loaded>
        <Loaded load={irr} skeleton={1}>
          {(r) => (
            <a className="sf-card sf-kpi" href="#/irrigation">
              <span className="sf-kpi-label"><Icon name="drop" />{bn ? 'সেচ' : 'Irrigation'}</span>
              <strong className="sf-kpi-text">{r.headline[lang]}</strong>
              <small>{r.nextDate ? (bn ? `পরের দিন: ${shortDate(r.nextDate, lang)}` : `Next look: ${shortDate(r.nextDate, lang)}`) : r.stage?.[lang] ?? ''}</small>
            </a>
          )}
        </Loaded>
      </div>

      <div className="sf-grid3">
        <section className="sf-card sf-pad">
          <Title icon="bell" tone="red" right={<a className="sf-link" href="#/warning">{bn ? 'সব দেখুন' : 'View all'}</a>}>{bn ? 'আগাম সতর্কতা' : 'Early warnings'}</Title>
          <Loaded load={adv}>
            {(a) => a.advisories.length === 0 ? (
              <p className="sf-text">{bn ? 'আগামী ১৪ দিনে বড় কোনো ঝুঁকি নেই।' : 'No major risk in the next 14 days.'}</p>
            ) : (
              <ul className="sf-alerts">
                {a.advisories.slice(0, 4).map((x) => (
                  <li key={x.id}>
                    <span className={`sf-dot ${SEV_TONE[x.severity]}`} />
                    <div><strong>{x.title[lang]}</strong><small>{x.action[lang]}</small></div>
                    <Pill tone={SEV_TONE[x.severity]}>{SEV_LABEL[x.severity][lang]}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </section>

        <section className="sf-card sf-pad">
          <Title icon="cloud" tone="blue">{bn ? 'সামনের ৭ দিন' : 'Next 7 days'}</Title>
          <Loaded load={adv}>
            {(a) => (
              <ol className="sf-week7">
                {a.window.days.slice(0, 7).map((d) => (
                  <li key={d.date} className={d.precipMm >= 10 ? 'is-wet' : undefined}>
                    <span>{d.date === today ? (bn ? 'আজ' : 'Today') : weekdayShort(d.date, lang)}</span>
                    <Icon name={d.precipMm >= 2 ? 'rain' : 'sun'} size={22} />
                    <b>{num(Math.round(d.tmaxC), lang)}°</b>
                    <small>{num(d.precipMm, lang)}</small>
                  </li>
                ))}
              </ol>
            )}
          </Loaded>
          <p className="sf-small">{bn ? 'নিচের সংখ্যা বৃষ্টি, মিমি' : 'Bottom number: rain in mm'}</p>
        </section>

        <section className="sf-card sf-pad">
          <Title icon="flask" tone="amber" right={<a className="sf-link" href="#/fertilizer">{bn ? 'হিসাব' : 'Calculator'}</a>}>{bn ? 'সার' : 'Fertilizer'}</Title>
          <Loaded load={fert}>
            {(f) => !f.available ? (
              <p className="sf-text">{f.caveats[0][lang]}</p>
            ) : (
              <>
                <ul className="sf-ferts">
                  {f.lines.slice(0, 4).map((l) => <li key={l.id}><span>{l.name[lang]}</span><b>{num(l.kg, lang)} {bn ? 'কেজি' : 'kg'}</b></li>)}
                </ul>
                {f.nextTopdress && (
                  <p className="sf-note-line"><Icon name="calendar" size={18} />{bn ? `পরের উপরি সার: ${num(f.nextTopdress.ureaKg, lang)} কেজি ইউরিয়া` : `Next top-dress: ${f.nextTopdress.ureaKg} kg urea`}</p>
                )}
              </>
            )}
          </Loaded>
        </section>
      </div>

      <section className="sf-card sf-pad">
        <Title icon="chart" right={<a className="sf-link" href="#/impact">{bn ? 'বিস্তারিত' : 'Details'}</a>}>{bn ? 'এই পরামর্শে কী বাঁচে' : 'What following the advice saves'}<Pill tone="amber">{bn ? 'অনুমান' : 'Estimate'}</Pill></Title>
        <Loaded load={impact} skeleton={1}>
          {(im) => (
            <div className="sf-impacts">
              {im.items.map((i) => (
                <div key={i.id} className="sf-impact">
                  <span className={`sf-chip ${KIND_TONE[i.kind]}`}><Icon name={KIND_ICON[i.kind]} /></span>
                  <div><strong>{num(i.value.toLocaleString('en-US'), lang)}</strong> <span>{i.unit[lang]}</span><small>{i.label[lang]}</small></div>
                </div>
              ))}
            </div>
          )}
        </Loaded>
      </section>
    </>
  );
}

export const UNIT = {
  ha: { en: 'ha', bn: 'হেক্টর' },
  acre: { en: 'acres', bn: 'একর' },
  bigha: { en: 'bigha', bn: 'বিঘা' },
  decimal: { en: 'decimals', bn: 'শতক' },
};

export const KIND_ICON: Record<string, IconName> = { water: 'drop', fertilizer: 'bag', pump: 'waves', risk: 'bell' };
export const KIND_TONE: Record<string, Tone> = { water: 'blue', fertilizer: 'amber', pump: 'blue', risk: 'red' };

function VerdictIconSmall({ tone }: { tone: string }) {
  return <span className={`sf-vsmall sf-${tone}`}><VerdictIcon name={tone as 'stop'} /></span>;
}

function Spark({ days }: { days: number[] }) {
  const max = Math.max(10, ...days);
  return (
    <svg className="sf-spark" viewBox="0 0 70 24" aria-hidden="true">
      {days.map((v, i) => <rect key={i} x={i * 10 + 1} y={24 - (v / max) * 22} width={7} height={(v / max) * 22 + 1} rx={2} />)}
    </svg>
  );
}

const HORIZON = { today: { en: 'Today', bn: 'আজ' }, week: { en: 'This week', bn: 'এই সপ্তাহ' }, plan: { en: 'Plan', bn: 'পরিকল্পনা' } };

/** Ranked to-do list from every engine, with a short brief (written by AI when it is on). */
function Brief() {
  const { lang, bn } = useField();
  const rec = useRecommendations();
  return (
    <Loaded load={rec} skeleton={1}>
      {(r) => (
        <section className="sf-card sf-brief" aria-labelledby="brief-h">
          <div>
            <Title icon="leaf" right={<Pill>{r.brief.mode === 'ai' ? (bn ? 'AI সারাংশ' : 'AI brief') : (bn ? 'সারাংশ' : 'Summary')}</Pill>}><span id="brief-h">{bn ? 'আজকের পরামর্শ' : 'Today’s advice'}</span></Title>
            <p className="sf-brief-text">{r.brief.text}</p>
          </div>
          <div className="sf-brief-items">
            {r.items.slice(0, 4).map((i) => (
              <a key={i.id} className="sf-brief-item" href={`#/${i.link}`}>
                <span className={`sf-hz ${i.horizon}`}>{HORIZON[i.horizon][lang]}</span>
                <div><strong>{i.title[lang]}</strong><small>{i.detail[lang]}</small></div>
                <Icon name="arrow" size={18} />
              </a>
            ))}
            {r.items.length === 0 && <p>{bn ? 'আজ জরুরি কিছু নেই।' : 'Nothing urgent today.'}</p>}
          </div>
        </section>
      )}
    </Loaded>
  );
}
