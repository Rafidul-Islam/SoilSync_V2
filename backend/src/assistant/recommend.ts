import type { FieldContext, KnowledgeChunk, Lang, Localized, WeatherWindow } from '../types.js';
import { buildAdvisories } from '../advisory/engine.js';
import { evaluateWithSaferDay } from '../firewall/saferDay.js';
import { calcFertilizer } from '../field/fertilizer.js';
import { planIrrigation } from '../field/irrigation.js';
import { L, daysBetween, shortDay } from '../field/common.js';
import { buildFieldFacts, type FieldCropInput } from './context.js';
import { llmFromEnv, numbersAreGrounded, parseJsonReply, type LlmClient } from './llm.js';

export const RECOMMEND_VERSION = 'recommend-1.0.0';

/**
 * Daily recommendations: every engine (warnings, action checks, irrigation,
 * fertiliser, sowing windows) proposes items; they are ranked by urgency and
 * severity, and the top ones become "today", "this week" and "plan ahead".
 * A model, when configured, writes a short brief from the ranked items only.
 */
export type Horizon = 'today' | 'week' | 'plan';

export interface Recommendation {
  id: string;
  horizon: Horizon;
  /** Higher = more urgent. */
  priority: number;
  kind: 'protect' | 'save' | 'timing' | 'plan';
  title: Localized;
  detail: Localized;
  /** App page that acts on it, e.g. "check/urea-topdress", "irrigation". */
  link: string;
  evidence: KnowledgeChunk[];
}

export interface RecommendResult {
  version: string;
  items: Recommendation[];
  brief: { text: string; mode: 'ai' | 'template' };
}

const SEV = { high: 3, medium: 2, low: 1 };

export function rankRecommendations(opts: { field: FieldContext; crop: FieldCropInput; window: WeatherWindow; today: string }): Recommendation[] {
  const { field, crop, window: w, today } = opts;
  const items: Recommendation[] = [];
  const das = daysBetween(crop.sownOn, today);
  const adv = buildAdvisories(field, [crop], w, today);

  for (const a of adv.advisories) {
    const soon = a.when ? daysBetween(today, a.when.start) <= 1 : false;
    items.push({
      id: `adv-${a.id}`,
      horizon: soon ? 'today' : a.kind === 'plan' ? 'plan' : 'week',
      priority: SEV[a.severity] * 10 + (soon ? 5 : 0),
      kind: a.kind,
      title: a.title,
      detail: a.action,
      link: a.firewallActionId ? `check/${a.firewallActionId}` : 'warning',
      evidence: a.evidence,
    });
  }

  if (das >= 0) {
    const irr = planIrrigation({ cropId: crop.cropId, sownOn: crop.sownOn, today, window: w });
    if (irr.decision === 'irrigate' || irr.decision === 'skip' || irr.decision === 'keep-water') {
      items.push({
        id: `irr-${irr.decision}`,
        horizon: 'today',
        priority: irr.decision === 'irrigate' ? 26 : 22,
        kind: irr.decision === 'skip' ? 'save' : 'protect',
        title: irr.headline,
        detail: irr.reason,
        link: 'irrigation',
        evidence: irr.evidence,
      });
    } else if (irr.decision === 'wait' && irr.nextDate && daysBetween(today, irr.nextDate) <= 7) {
      items.push({
        id: 'irr-next',
        horizon: 'week',
        priority: 12,
        kind: 'timing',
        title: L(`Next irrigation from ${shortDay(irr.nextDate, 'en')}`, `পরের সেচ ${shortDay(irr.nextDate, 'bn')} থেকে`),
        detail: irr.reason,
        link: 'irrigation',
        evidence: irr.evidence,
      });
    }

    const fert = calcFertilizer({ cropId: crop.cropId, area: 1, unit: 'ha', sownOn: crop.sownOn, today });
    if (fert.nextTopdress) {
      const urea = evaluateWithSaferDay('urea-topdress', field, w);
      const blocked = urea.verdict !== 'pass';
      items.push({
        id: 'urea-topdress',
        horizon: blocked ? 'week' : 'today',
        priority: blocked ? 24 : 20,
        kind: blocked ? 'save' : 'timing',
        title: blocked
          ? L(`Top-dress due, but wait${urea.saferDay ? ` until ${shortDay(urea.saferDay.date, 'en')}` : ''}`, `উপরি সারের সময়, কিন্তু অপেক্ষা করুন${urea.saferDay ? ` ${shortDay(urea.saferDay.date, 'bn')} পর্যন্ত` : ''}`)
          : L('Urea top-dress is due and the weather allows it', 'ইউরিয়া উপরি প্রয়োগের সময়, আবহাওয়াও ঠিক আছে'),
        detail: urea.reasons[0] ?? urea.headline,
        link: 'check/urea-topdress',
        evidence: urea.citations.slice(0, 2),
      });
    }
  }

  for (const s of adv.sowingNow.filter((o) => o.status !== 'upcoming').slice(0, 2)) {
    items.push({
      id: `sow-${s.cropId}`,
      horizon: 'plan',
      priority: s.status === 'late' ? 9 : 6,
      kind: 'plan',
      title: L(`${s.name.en} can be sown now${s.status === 'late' ? ' (late)' : ''}`, `এখন ${s.name.bn} বোনা যায়${s.status === 'late' ? ' (দেরি)' : ''}`),
      detail: L(`Variety: ${s.variety.en}. Sow by ${shortDay(s.lateLimit, 'en')}.`, `জাত: ${s.variety.bn}। ${shortDay(s.lateLimit, 'bn')}-এর মধ্যে বুনুন।`),
      link: 'planner',
      evidence: s.evidence.slice(0, 1),
    });
  }

  // One item per idea: the irrigation engine and a "skip irrigation" warning say the same thing.
  const seen = new Set<string>();
  return items
    .sort((a, b) => b.priority - a.priority)
    .filter((i) => {
      const topic = i.link.startsWith('check/irrigate') || i.link === 'irrigation' ? 'irrigation' : i.link;
      const key = `${topic}|${i.horizon}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}

function templateBrief(items: Recommendation[], lang: Lang): string {
  if (items.length === 0) return lang === 'bn' ? 'আজ জমিতে বিশেষ কোনো কাজ বা ঝুঁকি নেই।' : 'Nothing urgent on your field today.';
  const first = items[0];
  const rest = items.slice(1, 3).map((i) => i.title[lang]);
  return lang === 'bn'
    ? `সবচেয়ে জরুরি: ${first.title.bn}। ${first.detail.bn}${rest.length ? ` এরপর: ${rest.join('; ')}।` : ''}`
    : `Most urgent: ${first.title.en}. ${first.detail.en}${rest.length ? ` Then: ${rest.join('; ')}.` : ''}`;
}

export async function recommend(
  opts: { field: FieldContext; crop: FieldCropInput; window: WeatherWindow; today: string; lang: Lang },
  deps: { llm?: LlmClient | null } = {},
): Promise<RecommendResult> {
  const items = rankRecommendations(opts);
  const llm = deps.llm === undefined ? llmFromEnv() : deps.llm;
  const fallback: RecommendResult = { version: RECOMMEND_VERSION, items, brief: { text: templateBrief(items, opts.lang), mode: 'template' } };
  if (!llm || items.length === 0) return fallback;

  const { lang } = opts;
  const facts = buildFieldFacts(opts).lines.map((f) => `- ${f[lang]}`).join('\n');
  const list = items.map((i, n) => `${n + 1}. [${i.horizon}] ${i.title[lang]} — ${i.detail[lang]}`).join('\n');
  const reply = parseJsonReply<{ brief?: unknown }>(await llm.complete({
    system: [
      `You write a morning brief for a farmer in Bangladesh in ${lang === 'bn' ? 'simple spoken Bangla' : 'simple English'}.`,
      'Use only the RANKED ACTIONS and FIELD FACTS. Keep the order of importance. Do not add advice that is not in RANKED ACTIONS.',
      'Every number must come from the input. 40 to 80 words, warm and direct, no headings or lists.',
      'Reply with JSON only: {"brief": string}',
    ].join('\n'),
    messages: [{ role: 'user', content: `FIELD FACTS:\n${facts}\n\nRANKED ACTIONS:\n${list}` }],
    maxTokens: 400,
  }));
  const text = typeof reply?.brief === 'string' ? reply.brief.trim() : '';
  if (text.length < 20 || text.length > 900 || !numbersAreGrounded(text, `${facts}\n${list}`)) return fallback;
  return { ...fallback, brief: { text, mode: 'ai' } };
}
