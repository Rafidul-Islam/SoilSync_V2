import { createHash } from 'node:crypto';
import type { ActionId, DailyForecast, FieldContext, FirewallResult, KnowledgeChunk, Lang, Localized } from '../types.js';
import { BRRI_MIN_MATCHED_TERMS, brriRag, type HybridRag, type RagHit } from '../knowledge/semantic.js';
import { inRiceScope, tokenize } from '../knowledge/retrieval.js';
import { detectAction } from '../firewall/actions.js';
import { evaluateAction } from '../firewall/engine.js';
import { getWeatherWindow } from '../weather/window.js';
import { localToday } from '../time.js';
import { buildFieldFacts, type FieldCropInput } from './context.js';
import { llmFromEnv, numbersAreGrounded, parseJsonReply, type ChatMessage, type LlmClient } from './llm.js';

export interface AskInput {
  question: string;
  lang: Lang;
  field?: FieldContext;
  /** The crop on the asker's field, so answers fit their stage. */
  crop?: FieldCropInput;
  /** Earlier turns of this chat, oldest first (max 6 used). */
  history?: ChatMessage[];
  /** Forecast days sent by the client (demo mode). */
  forecast?: DailyForecast[];
  today?: string;
}

export type AnswerMode = 'ai-grounded' | 'ai-general' | 'grounded-template' | 'no-evidence';

export interface AskResult {
  answer: string;
  /**
   * ai-grounded: written by the model from checked sources and field facts.
   * ai-general: no longer produced (the assistant answers only from the BRRI index); kept so older clients still type-check.
   * grounded-template: written by SoilSync's templates from checked sources (no model, or the model's answer failed a check).
   * no-evidence: nothing reliable to say.
   */
  mode: AnswerMode;
  detectedAction: ActionId | null;
  firewall: FirewallResult | null;
  citations: KnowledgeChunk[];
  /** Field facts the answer could use, shown under the answer. */
  facts: Localized[];
  followUps: string[];
  retrieval: { method: 'lexical' | 'hybrid'; hits: { id: string; score: number; similarity?: number }[] };
}

function bullet(lines: string[]): string {
  return lines.filter(Boolean).map((l) => `• ${l}`).join('\n');
}

function composeFromFirewall(fw: FirewallResult, lang: Lang): string {
  const parts = [fw.headline[lang], bullet(fw.reasons.map((r) => r[lang]))];
  if (fw.pivot) parts.push((lang === 'bn' ? 'নিরাপদ বিকল্প: ' : 'Safer pivot: ') + fw.pivot[lang]);
  return parts.join('\n\n');
}

function composeFromChunks(hits: RagHit[], lang: Lang): string {
  const intro = lang === 'bn' ? 'ব্রি-র বই থেকে যা পাওয়া গেছে:' : 'Here is what the BRRI manual says (quoted in Bangla):';
  return [intro, bullet(hits.slice(0, 2).map((h) => `${h.chunk.title[lang]} — ${h.chunk.text[lang]}`))].join('\n\n');
}

const NO_EVIDENCE: Record<Lang, string> = {
  bn: 'ব্রি-র "আধুনিক ধানের চাষ" (২০২৫) বইয়ে এই প্রশ্নের স্পষ্ট উত্তর পাইনি, তাই অনুমান করে বলছি না। আপনার উপজেলা কৃষি কর্মকর্তার সাথে কথা বলুন, অথবা ধানের জাত, বীজতলা, সার, সেচ, আগাছা, পোকা বা রোগ নিয়ে প্রশ্ন করুন।',
  en: 'I could not find a clear answer to this in BRRI’s “Adhunik Dhaner Chash” (2025), so I will not guess. Please ask your Upazila Agriculture Officer, or ask about rice varieties, seedbeds, fertiliser, irrigation, weeds, pests or diseases.',
};

const OUT_OF_SCOPE: Record<Lang, string> = {
  bn: 'আমার উত্তরের একমাত্র উৎস ব্রি-র "আধুনিক ধানের চাষ" (২০২৫) বই, যা শুধু ধান নিয়ে। অন্য ফসলের বিষয়ে আপনার উপজেলা কৃষি কর্মকর্তার সাথে কথা বলুন।',
  en: 'My only source is BRRI’s “Adhunik Dhaner Chash” (2025), which covers rice only. For other crops, please ask your Upazila Agriculture Officer.',
};

/** Follow-up questions when the model is off: picked from what the question touched. */
const TEMPLATE_FOLLOWUPS: Record<Lang, Record<string, string[]>> = {
  en: {
    fertilizer: ['How much urea for my land?', 'When is the next top-dress?'],
    irrigation: ['When is my next irrigation?', 'How can I save irrigation water?'],
    spray: ['When is the next safe day to spray?', 'Does wind matter for spraying?'],
    default: ['What should I do on my field this week?', 'Is any weather risk coming?'],
  },
  bn: {
    fertilizer: ['আমার জমিতে কত ইউরিয়া লাগবে?', 'পরের উপরি সার কবে?'],
    irrigation: ['পরের সেচ কবে?', 'কীভাবে সেচের পানি বাঁচাব?'],
    spray: ['স্প্রের পরের নিরাপদ দিন কবে?', 'বাতাসে কি স্প্রে করা যায়?'],
    default: ['এই সপ্তাহে জমিতে কী করব?', 'সামনে কোনো আবহাওয়ার ঝুঁকি আছে?'],
  },
};

function templateFollowUps(hits: RagHit[], lang: Lang): string[] {
  const topics = new Set(hits.flatMap((h) => h.chunk.topics));
  const key = topics.has('fertilizer') || topics.has('nitrogen') ? 'fertilizer' : topics.has('irrigation') ? 'irrigation' : topics.has('spray') ? 'spray' : 'default';
  return TEMPLATE_FOLLOWUPS[lang][key];
}

// ── The model prompt ─────────────────────────────────────────────────────────

function systemPrompt(lang: Lang): string {
  const language = lang === 'bn' ? 'simple spoken Bangla (চলিত ভাষা), Bangla digits are fine' : 'simple, plain English';
  return [
    `You are SmartFarm, a climate-smart farming adviser for smallholder farmers in Bangladesh. Reply in ${language}.`,
    'You receive FIELD FACTS (computed by SoilSync rule engines from the live forecast and the farmer\'s crop) and SOURCES (numbered S1, S2, ...). SOURCES are Bangla excerpts from BRRI\'s rice manual "Adhunik Dhaner Chash" (2025), except evidence attached to an Action check result. If you reply in English, translate faithfully; do not add anything.',
    'Rules:',
    '1. Base the answer on FIELD FACTS and SOURCES. Put the source tag, e.g. [S1], after each sentence that uses a source.',
    '2. Every number you write (kg, mm, days, dates, °C, %) must appear in FIELD FACTS or SOURCES. Never invent a dose, price, chemical name or product.',
    '3. If FIELD FACTS contain an "Action check result", your answer must agree with it. Never tell the farmer to do what it says to stop or wait for.',
    '4. Lead with what to do, then why, in at most 120 words. Short sentences. No headings, no tables.',
    '5. Answer only what SOURCES or FIELD FACTS state. If they do not answer the question, do not use general knowledge: set "general": true and leave "answer" short.',
    '6. If the question is not about farming, weather or the farm, set "offTopic": true.',
    '7. For pesticide or disease questions, never name a chemical or a dose; say to follow the label and ask the agriculture officer.',
    'Reply with JSON only: {"answer": string, "sources": number[] (the S numbers you used), "followUps": [2 or 3 short questions the farmer may ask next, in the same language], "general": boolean, "offTopic": boolean}',
  ].join('\n');
}

interface ModelReply {
  answer?: unknown;
  sources?: unknown;
  followUps?: unknown;
  general?: unknown;
  offTopic?: unknown;
}

// ── Small in-memory answer cache (same question, same facts → same answer) ──

const CACHE_TTL_MS = 15 * 60 * 1000;
const cache = new Map<string, { at: number; result: AskResult }>();
function cacheGet(key: string): AskResult | null {
  const hit = cache.get(key);
  if (!hit || Date.now() - hit.at > CACHE_TTL_MS) return null;
  return hit.result;
}
function cacheSet(key: string, result: AskResult) {
  if (cache.size > 300) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), result });
}
export function clearAnswerCache() {
  cache.clear();
}

export async function ask(
  input: AskInput,
  deps: { rag?: HybridRag; llm?: LlmClient | null; fetchImpl?: typeof fetch } = {},
): Promise<AskResult> {
  const rag = deps.rag ?? brriRag;
  const llm = deps.llm === undefined ? llmFromEnv() : deps.llm;
  const { lang, question } = input;
  const today = input.today ?? localToday();

  // A short follow-up ("and tomorrow?") is read together with the last question.
  const topic = withFollowUpContext(question, input.history);
  const detectedAction = detectAction(topic);
  // Knowledge comes only from the BRRI rice manual, and only for rice questions.
  const inScope = inRiceScope(topic, input.crop?.cropId);
  const retrieval = inScope
    ? await rag.search(topic, { topK: 4, crops: input.crop ? [input.crop.cropId] : [], minMatchedTerms: BRRI_MIN_MATCHED_TERMS })
    : { hits: [] as RagHit[], method: 'lexical' as const };
  const hits = retrieval.hits;

  let firewall: FirewallResult | null = null;
  let facts: Localized[] = [];
  if (input.field) {
    const window = await getWeatherWindow(input.field.lat, input.field.lng, { fetchImpl: deps.fetchImpl, clientDays: input.forecast });
    if (detectedAction) firewall = evaluateAction(detectedAction, input.field, window);
    facts = buildFieldFacts({ field: input.field, window, today, crop: input.crop, firewall }).lines;
  }

  // Citations: firewall evidence first, then retrieved chunks, de-duplicated.
  const citationMap = new Map<string, KnowledgeChunk>();
  firewall?.citations.forEach((c) => citationMap.set(c.id, c));
  hits.forEach((h) => citationMap.set(h.chunk.id, h.chunk));
  const sources = [...citationMap.values()].slice(0, 6);
  const base = {
    detectedAction,
    firewall,
    facts,
    retrieval: { method: retrieval.method, hits: hits.map((h) => ({ id: h.chunk.id, score: h.score, similarity: h.similarity })) },
  };

  // 0. Nothing to stand on: refuse without asking the model.
  if (!firewall && hits.length === 0) {
    return { ...base, answer: (inScope ? NO_EVIDENCE : OUT_OF_SCOPE)[lang], mode: 'no-evidence', citations: [], followUps: TEMPLATE_FOLLOWUPS[lang].default };
  }

  // 1. Model answer, when a model is configured.
  if (llm) {
    const history = (input.history ?? []).slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 800) }));
    const factText = facts.map((f) => `- ${f[lang]}`).join('\n') || '- (no field selected)';
    const sourceText = sources.map((s, i) => `S${i + 1}: ${s.title[lang]}. ${s.text[lang]} (${s.source.org})`).join('\n') || '(no source matched)';
    const key = createHash('sha1').update(JSON.stringify([llm.model, lang, question, factText, sourceText, history])).digest('hex');
    const cached = cacheGet(key);
    if (cached) return cached;

    const reply = parseJsonReply<ModelReply>(await llm.complete({
      system: systemPrompt(lang),
      messages: [...history, { role: 'user', content: `FIELD FACTS:\n${factText}\n\nSOURCES:\n${sourceText}\n\nQUESTION: ${question}` }],
      maxTokens: 700,
    }));
    const checked = checkReply(reply, { grounding: `${factText}\n${sourceText}\n${question}`, sources, firewall });
    if (checked === 'off-topic' || (checked && checked.general && !firewall)) {
      // Off-topic, or the model found no answer in the sources: refuse rather than guess.
      // (With a verdict, "general" falls through to the rule-engine template below.)
      const result: AskResult = { ...base, answer: NO_EVIDENCE[lang], mode: 'no-evidence', citations: [], followUps: TEMPLATE_FOLLOWUPS[lang].default };
      cacheSet(key, result);
      return result;
    }
    if (checked && !checked.general) {
      const result: AskResult = {
        ...base,
        mode: 'ai-grounded',
        // Keep the numbered list whole so the [S1] tags in the answer point at the right source.
        answer: checked.answer,
        citations: sources,
        followUps: checked.followUps.length ? checked.followUps : templateFollowUps(hits, lang),
      };
      cacheSet(key, result);
      return result;
    }
    // Model failed a check: fall through to the template answer.
  }

  // 2. Template answer from the rule engine and checked sources.
  return {
    ...base,
    answer: firewall ? composeFromFirewall(firewall, lang) : composeFromChunks(hits, lang),
    mode: 'grounded-template',
    citations: sources.slice(0, 5),
    followUps: templateFollowUps(hits, lang),
  };
}

/** Questions with at most this many words, after stop words, count as follow-ups. */
const FOLLOW_UP_MAX_WORDS = 2;

/** The question, prefixed by the previous user turn when the question is a short follow-up. */
export function withFollowUpContext(question: string, history: ChatMessage[] = []): string {
  if (tokenize(question).length > FOLLOW_UP_MAX_WORDS) return question;
  const last = [...history].reverse().find((m) => m.role === 'user');
  return last ? `${last.content.slice(0, 300)} ${question}` : question;
}

const GO_WORDS = /\b(apply (it )?(now|today)|go ahead|safe to (apply|spray))\b|এখনই দিন|আজই দিন|দিতে পারেন/i;

/** Accepts a model reply only if it is well-formed, cites real sources, invents no numbers and agrees with the verdict. */
export function checkReply(
  reply: ModelReply | null,
  ctx: { grounding: string; sources: KnowledgeChunk[]; firewall: FirewallResult | null },
): { answer: string; cited: KnowledgeChunk[]; followUps: string[]; general: boolean } | 'off-topic' | null {
  if (!reply) return null;
  if (reply.offTopic === true) return 'off-topic';
  if (typeof reply.answer !== 'string') return null;
  const answer = reply.answer.trim();
  if (answer.length < 15 || answer.length > 1500) return null;
  if (!numbersAreGrounded(answer.replace(/\[S\d+\]/g, ''), ctx.grounding)) return null;
  if (ctx.firewall && ctx.firewall.verdict !== 'pass' && GO_WORDS.test(answer)) return null;
  const nums = Array.isArray(reply.sources) ? reply.sources.filter((n): n is number => Number.isInteger(n)) : [];
  if (nums.some((n) => n < 1 || n > ctx.sources.length)) return null;
  const tagged = [...answer.matchAll(/\[S(\d+)\]/g)].map((m) => Number(m[1]));
  if (tagged.some((n) => n < 1 || n > ctx.sources.length)) return null;
  const used = [...new Set([...nums, ...tagged])].sort((a, b) => a - b);
  const followUps = Array.isArray(reply.followUps)
    ? reply.followUps.filter((f): f is string => typeof f === 'string' && f.length > 3 && f.length < 120).slice(0, 3)
    : [];
  return { answer, cited: used.map((n) => ctx.sources[n - 1]), followUps, general: reply.general === true };
}
