import { useState } from 'react';
import { api } from '../../api/client';
import type { Goal, PlanOption, SeasonPlanResult } from '../../api/types';
import { daysBetween, num, shortDate } from '../../lib/farm';
import { fieldKey, useApi, useField } from '../field';
import { Icon, type IconName } from '../icons';
import { Caveats, Loaded, PageHead, Pill, Sources, Title } from '../ui';

const GOALS: { id: Goal; icon: IconName; label: { en: string; bn: string } }[] = [
  { id: 'water', icon: 'drop', label: { en: 'Save water', bn: 'পানি বাঁচাই' } },
  { id: 'soil', icon: 'leaf', label: { en: 'Healthier soil', bn: 'মাটি ভালো রাখি' } },
  { id: 'risk', icon: 'check', label: { en: 'Less climate risk', bn: 'ঝুঁকি কমাই' } },
  { id: 'more-crops', icon: 'sprout', label: { en: 'More crops a year', bn: 'বছরে বেশি ফসল' } },
];
const COLORS = ['#2f7547', '#c08a1e', '#1f5f8f', '#7b5ea7'];

export function Planner() {
  const s = useField();
  const { lang, bn } = s;
  const [goal, setGoal] = useState<Goal>('water');
  const load = useApi<SeasonPlanResult>(fieldKey(s, 'plan', goal), () => api.seasonPlan(s.field, goal));

  return (
    <>
      <PageHead icon="sprout" title={bn ? 'ফসল ও জাত পরিকল্পনা' : 'Crop & Variety Planner'} sub={bn ? 'আপনার জমি আর পানির জন্য সারা বছরের ফসল চক্র তুলনা করে সবচেয়ে মানানসইটি দেখায়।' : 'Compares whole-year crop cycles for your land and water, and shows the best fit.'} />
      <section className="sf-card sf-pad">
        <p className="sf-label">{bn ? 'আপনার লক্ষ্য কী?' : 'What matters most to you?'}</p>
        <div className="sf-chips" role="group">
          {GOALS.map((g) => (
            <button key={g.id} type="button" className="sf-choice" aria-pressed={goal === g.id} onClick={() => setGoal(g.id)}>
              <Icon name={g.icon} size={20} />{g.label[lang]}
            </button>
          ))}
        </div>
      </section>
      <Loaded load={load} skeleton={3}>
        {(p) => (
          <>
            <p className="sf-small">{bn ? `${num(p.evaluated, lang)}টি ফসল চক্র যাচাই, ${num(p.feasible, lang)}টি সম্ভব।` : `${p.evaluated} crop cycles checked, ${p.feasible} possible.`}</p>
            <PlanCard o={p.baseline} p={p} baseline />
            {p.options.slice(0, 3).map((o, i) => <PlanCard key={o.id} o={o} p={p} best={i === 0} />)}
            <section className="sf-card sf-pad">
              <Title icon="book">{bn ? 'কীভাবে বাছাই হলো' : 'How we ranked them'}</Title>
              <ul className="sf-why-list">{p.method.map((m) => <li key={m.en}>{m[lang]}</li>)}</ul>
              <Caveats items={p.caveats} lang={lang} />
            </section>
          </>
        )}
      </Loaded>
    </>
  );
}

function PlanCard({ o, p, best, baseline }: { o: PlanOption; p: SeasonPlanResult; best?: boolean; baseline?: boolean }) {
  const { lang, bn } = useField();
  const total = Math.max(1, daysBetween(p.cropYear.start, p.cropYear.end));
  const pct = o.metrics.irrigationVsBaselinePct;
  return (
    <article className={`sf-card sf-pad sf-plan${best ? ' is-best' : ''}${baseline ? ' is-base' : ''}`}>
      <div className="sf-plan-top">
        <div>
          {best && <Pill tone="green">{bn ? 'সবচেয়ে মানানসই' : 'Best fit'}</Pill>}
          {baseline && <Pill tone="grey">{bn ? 'এখনকার চক্র' : 'Your current cycle'}</Pill>}
          <h3>{o.label[lang]}</h3>
        </div>
        <div className="sf-plan-metrics">
          <Metric v={`${num(o.metrics.irrigationMm, lang)}`} u={bn ? 'মিমি সেচ' : 'mm irrigation'} />
          {!baseline && <Metric v={`${pct > 0 ? '+' : ''}${num(pct, lang)}%`} u={bn ? 'এখনকার তুলনায়' : 'vs current'} good={pct < 0} />}
          <Metric v={num(o.metrics.cropsPerYear, lang)} u={bn ? 'ফসল/বছর' : 'crops/year'} />
          <Metric v={num(o.metrics.legumes, lang)} u={bn ? 'ডাল ফসল' : 'legumes'} />
        </div>
      </div>
      <div className="sf-gantt" aria-hidden="true">
        {o.crops.map((c, i) => {
          const left = Math.max(0, daysBetween(p.cropYear.start, c.sowOn)) / total * 100;
          const width = Math.max(4, daysBetween(c.sowOn, c.harvestOn) / total * 100);
          return <span key={c.cropId + i} style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, background: COLORS[i % COLORS.length] }}>{c.name[lang]}</span>;
        })}
      </div>
      <ul className="sf-plan-crops">
        {o.crops.map((c, i) => (
          <li key={c.cropId + i}>
            <i style={{ background: COLORS[i % COLORS.length] }} />
            <strong>{c.name[lang]}</strong> <span>{c.variety[lang]}</span>
            <small>{shortDate(c.sowOn, lang)} – {shortDate(c.harvestOn, lang)}{c.late && (bn ? ' · দেরি' : ' · late')}</small>
          </li>
        ))}
      </ul>
      {o.badges.length > 0 && <div className="sf-chips">{o.badges.map((b) => <Pill key={b.en} tone="green">{b[lang]}</Pill>)}</div>}
      {o.flags.length > 0 && (
        <ul className="sf-flags">
          {o.flags.map((f) => <li key={f.id} className={`fl-${f.kind}`}><Icon name={f.kind === 'risk' ? 'alert' : f.kind === 'water' ? 'drop' : 'leaf'} size={18} />{f.text[lang]}</li>)}
        </ul>
      )}
      <Sources items={o.evidence} lang={lang} />
    </article>
  );
}

function Metric({ v, u, good }: { v: string; u: string; good?: boolean }) {
  return <div className={`sf-metric${good ? ' good' : ''}`}><b>{v}</b><span>{u}</span></div>;
}
