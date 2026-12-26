import type { KnowledgeChunk, RetrievedChunk } from '../types.js';
import { KNOWLEDGE_PACK } from './pack.js';
import { BRRI_CHUNKS } from './brriIndex.js';
import { buildLexiconIndex, CROP_TOPICS, cropTopic, RICE_TOPICS } from './lexicon.js';

/**
 * Bilingual (Bangla + English) BM25 retrieval over the knowledge pack.
 *
 * Why not embeddings? The pack is small, the demo must run without paid APIs,
 * and BM25 is transparent: every hit can be explained by the words it matched.
 * The `Retriever` interface lets a vector index replace this later without
 * touching the firewall or assistant.
 */
export interface SearchOptions {
  topK?: number;
  topics?: string[];
  /** Crops on the asker's field. Their chunks rank higher; other crops' rank lower. */
  crops?: string[];
  /** Drop near-duplicate chunks so the top results cover different points. Default true. */
  diverse?: boolean;
  /**
   * Drop a chunk unless it matches at least this many distinct words of the
   * question (a word counts if it or one of its synonyms is in the chunk).
   * Capped at the number of question words, so a one-word question still
   * works. Default 0 (off).
   */
  minMatchedTerms?: number;
}

export interface Retriever {
  search(query: string, opts?: SearchOptions): RetrievedChunk[];
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Common Bangla inflection endings, longest first. Light stemming only. */
const BN_SUFFIXES = ['গুলোতে', 'গুলোর', 'গুলো', 'দের', 'টির', 'টিতে', 'য়ের', 'েরা', 'ের', 'তে', 'টি', 'টা', 'কে', 'রা', 'য়', 'র', 'ে'];

const STOPWORDS = new Set([
  // English
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'is', 'are', 'be', 'it', 'this', 'that',
  'with', 'by', 'at', 'as', 'from', 'my', 'i', 'can', 'should', 'do', 'what', 'how', 'when', 'will', 'me',
  // generic farming verbs that match almost every chunk
  'grow', 'grows', 'grown', 'growing', 'farm', 'farmer', 'farmers', 'cultivate', 'cultivation', 'good', 'best', 'get', 'make', 'use',
  // Bangla
  'আমি', 'আমার', 'কি', 'কী', 'কেন', 'কিভাবে', 'কীভাবে', 'এবং', 'ও', 'বা', 'এই', 'সেই', 'যে', 'না', 'হবে',
  'করব', 'করবো', 'করতে', 'দিতে', 'দেব', 'দিব', 'আছে', 'নেই', 'থেকে', 'জন্য', 'একটি', 'এখন', 'কোন', 'কোনো',
  'চাষ', 'করা', 'করে', 'হয়', 'যায়', 'ভালো', 'কৃষক',
]);

/** Map frequent Bangla/Banglish farmer words to English pack terms. */
const SYNONYMS: Record<string, string[]> = {
  'সেচ': ['irrigation', 'irrigate'],
  'pani': ['water', 'পানি'],
  'sech': ['irrigation', 'সেচ'],
  'বৃষ্টি': ['rain'],
  'brishti': ['rain', 'বৃষ্টি'],
  'ইউরিয়া': ['urea'],
  'urea': ['ইউরিয়া'],
  'sar': ['fertiliser', 'সার'],
  'সার': ['fertiliser', 'urea'],
  'গম': ['wheat'],
  'gom': ['wheat', 'গম'],
  'ধান': ['rice'],
  'dhan': ['rice', 'ধান'],
  'বোরো': ['boro'],
  'আমন': ['aman'],
  'aman': ['আমন'],
  'boro': ['বোরো'],
  'খরা': ['drought'],
  'khora': ['drought', 'খরা'],
  'গরম': ['heat'],
  'তাপ': ['heat'],
  'স্প্রে': ['spray'],
  'কীটনাশক': ['pesticide', 'spray'],
  'খড়': ['residue', 'straw'],
  'পোড়ানো': ['burning'],
  'ভূগর্ভস্থ': ['groundwater'],
  'মসুর': ['lentil'],
  'ছোলা': ['chickpea'],
  'ভুট্টা': ['maize'],
  'জাত': ['variety'],
  'বপন': ['sowing'],
  'বোনা': ['sowing'],
};

function normaliseDigits(s: string): string {
  return s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

function stemBn(token: string): string {
  for (const suf of BN_SUFFIXES) {
    if (token.length > suf.length + 1 && token.endsWith(suf)) {
      return token.slice(0, -suf.length);
    }
  }
  return token;
}

/** Banglish possessive/locative endings: shorishar → shorisha, gome → gom. */
const BANGLISH_SUFFIXES = ['er', 'ar', 'te', 'e', 'r'];
const BANGLISH_STEMS = new Set(['shorisha', 'sorisha', 'sarisha', 'gom', 'dhan', 'alu', 'mosur', 'chola', 'vutta', 'boro', 'amon', 'aman', 'jomi', 'mati', 'pani', 'sar', 'shar', 'poka', 'kuasha', 'brishti', 'tubewell', 'bijtola', 'khor', 'nara']);

function stemEn(token: string): string {
  if (BANGLISH_STEMS.has(token)) return token;
  for (const suf of BANGLISH_SUFFIXES) {
    if (token.endsWith(suf) && BANGLISH_STEMS.has(token.slice(0, -suf.length))) return token.slice(0, -suf.length);
  }
  if (token.length > 4 && token.endsWith('ing')) return token.slice(0, -3);
  if (token.length > 3 && token.endsWith('es')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s')) return token.slice(0, -1);
  return token;
}

export function tokenize(text: string): string[] {
  const cleaned = normaliseDigits(text.toLowerCase())
    // keep Latin letters, digits, Bangla block and the zero-width joiner used in conjuncts
    .replace(/[^a-z0-9\u0980-\u09ff\u200c\u200d]+/g, ' ');
  const out: string[] = [];
  for (const raw of cleaned.split(/\s+/)) {
    if (!raw || STOPWORDS.has(raw)) continue;
    const isBn = /[\u0980-\u09ff]/.test(raw);
    const t = isBn ? stemBn(raw) : stemEn(raw);
    if (t.length < 2) continue;
    out.push(t);
  }
  return out;
}

let lexicon: Map<string, Set<string>> | null = null;

/** Query words plus their synonyms. Synonyms are returned separately so they can weigh less. */
export function expandQuery(tokens: string[]): { terms: string[]; extra: Set<string> } {
  lexicon ??= buildLexiconIndex(tokenize);
  const base = new Set(tokens);
  const extra = new Set<string>();
  for (const t of tokens) lexicon.get(t)?.forEach((x) => { if (!base.has(x)) extra.add(x); });
  for (const t of legacyExpand(tokens)) if (!base.has(t)) extra.add(t);
  return { terms: [...base, ...extra], extra };
}

function legacyExpand(tokens: string[]): string[] {
  const out = new Set(tokens);
  for (const t of tokens) {
    for (const [key, values] of Object.entries(SYNONYMS)) {
      const k = /[\u0980-\u09ff]/.test(key) ? stemBn(key) : key;
      if (t === k) values.forEach((v) => tokenize(v).forEach((x) => out.add(x)));
    }
  }
  return [...out];
}

function docText(c: KnowledgeChunk): string {
  // Title and keywords are weighted by repetition.
  return [
    c.title.en, c.title.en, c.title.bn, c.title.bn,
    // BRRI chunks carry the same Bangla text in both fields; count it once.
    c.text.en, c.text.en === c.text.bn ? '' : c.text.bn,
    c.keywords.join(' '), c.keywords.join(' '),
    c.topics.join(' '),
  ].join(' ');
}

export class Bm25Retriever implements Retriever {
  private readonly docs: { chunk: KnowledgeChunk; tf: Map<string, number>; len: number }[];
  private readonly df = new Map<string, number>();
  private readonly avgLen: number;

  constructor(chunks: KnowledgeChunk[], private readonly k1 = 1.4, private readonly b = 0.7) {
    this.docs = chunks.map((chunk) => {
      const tokens = tokenize(docText(chunk));
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      return { chunk, tf, len: tokens.length };
    });
    for (const d of this.docs) for (const t of d.tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    this.avgLen = this.docs.reduce((s, d) => s + d.len, 0) / Math.max(1, this.docs.length);
  }

  search(query: string, opts: SearchOptions = {}): RetrievedChunk[] {
    const topK = opts.topK ?? 4;
    const qTokens = tokenize(query);
    const { terms, extra } = expandQuery(qTokens);
    if (terms.length === 0) return [];
    const N = this.docs.length;
    const fieldCrops = new Set((opts.crops ?? []).map(cropTopic));
    const named = new Set(terms.filter((t) => CROP_TOPICS.includes(t)));
    const minMatched = Math.min(opts.minMatchedTerms ?? 0, new Set(qTokens).size);
    const wordGroups = minMatched > 0 ? [...new Set(qTokens)].map((t) => [t, ...expandQuery([t]).extra]) : [];
    const scored: (RetrievedChunk & { tf: Map<string, number> })[] = [];
    for (const d of this.docs) {
      if (opts.topics && !opts.topics.some((t) => d.chunk.topics.includes(t))) continue;
      let score = 0;
      for (const term of terms) {
        const f = d.tf.get(term);
        if (!f) continue;
        const n = this.df.get(term) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        const w = extra.has(term) ? 0.6 : 1;
        score += w * idf * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * d.len) / this.avgLen)));
      }
      if (score <= 0) continue;
      if (minMatched > 0 && wordGroups.filter((g) => g.some((x) => d.tf.has(x))).length < minMatched) continue;
      score *= cropFactor(d.chunk.topics, fieldCrops, named);
      scored.push({ chunk: d.chunk, score: Number(score.toFixed(3)), tf: d.tf });
    }
    scored.sort((a, b) => b.score - a.score);
    const picked = opts.diverse === false ? scored.slice(0, topK) : diversify(scored, topK);
    return picked.map(({ chunk, score }) => ({ chunk, score }));
  }
}

/**
 * Field context: a chunk about a crop the question names, or (if it names none)
 * a crop on the asker's field, ranks higher; a chunk only about some other crop
 * ranks lower. Chunks about no crop (urea, spraying, rain) are unchanged.
 */
function cropFactor(topics: string[], fieldCrops: Set<string>, named: Set<string>): number {
  const chunkCrops = topics.filter((t) => CROP_TOPICS.includes(t));
  if (chunkCrops.length === 0) return 1;
  const wanted = named.size > 0 ? named : fieldCrops;
  if (wanted.size === 0) return 1;
  return chunkCrops.some((c) => wanted.has(c)) ? 1.9 : 0.5;
}

/** Maximal marginal relevance: skip a chunk that mostly repeats one already picked. */
function diversify<T extends { tf: Map<string, number>; score: number }>(ranked: T[], k: number): T[] {
  const out: T[] = [];
  for (const cand of ranked) {
    if (out.length >= k) break;
    const dup = out.some((p) => overlap(p.tf, cand.tf) > 0.72);
    if (!dup) out.push(cand);
  }
  return out;
}

function overlap(a: Map<string, number>, b: Map<string, number>): number {
  let inter = 0;
  for (const t of a.keys()) if (b.has(t)) inter++;
  return inter / Math.max(1, Math.min(a.size, b.size));
}

export const defaultRetriever: Retriever = new Bm25Retriever(KNOWLEDGE_PACK);

/**
 * The BRRI manual is about rice only. It may answer a question that names rice
 * (ধান, বোরো, আমন, আউশ…), or one that names no crop when the asker's field is
 * rice. A question about another crop, or a generic question from a field of
 * another crop, is out of its scope.
 */
export function inRiceScope(question: string, fieldCropId?: string): boolean {
  const { terms } = expandQuery(tokenize(question));
  if (terms.some((t) => RICE_TOPICS.includes(t))) return true;
  if (terms.some((t) => CROP_TOPICS.includes(t))) return false;
  if (!fieldCropId) return true;
  return RICE_TOPICS.includes(cropTopic(fieldCropId));
}

/** The retriever the assistant answers from: BRRI আধুনিক ধানের চাষ (2025) only. */
export const brriRetriever: Retriever = new Bm25Retriever(BRRI_CHUNKS);
