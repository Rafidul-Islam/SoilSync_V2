import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { KnowledgeChunk, RetrievedChunk } from '../types.js';
import { brriRetriever, defaultRetriever, type Retriever, type SearchOptions } from './retrieval.js';
import { KNOWLEDGE_PACK, KNOWLEDGE_PACK_VERSION } from './pack.js';
import { BRRI_CHUNKS, BRRI_INDEX_VERSION } from './brriIndex.js';

/**
 * Hybrid retrieval: the lexical BM25 retriever plus, when an embedding model is
 * configured, meaning-based search. The two rankings are merged with reciprocal
 * rank fusion, so a chunk that either method ranks high comes up. Without an
 * embedding model this is exactly the lexical retriever.
 *
 * Env: EMBED_MODEL (e.g. gemini-embedding-001 or text-embedding-3-small);
 * EMBED_BASE_URL / EMBED_API_KEY default to LLM_BASE_URL / LLM_API_KEY.
 */
export interface Embedder {
  model: string;
  embed(texts: string[]): Promise<number[][] | null>;
}

export function embedderFromEnv(env: NodeJS.ProcessEnv = process.env): Embedder | null {
  const model = env.EMBED_MODEL;
  const baseUrl = (env.EMBED_BASE_URL ?? env.LLM_BASE_URL)?.replace(/\/$/, '');
  const apiKey = env.EMBED_API_KEY ?? env.LLM_API_KEY;
  if (!model || !baseUrl || !apiKey) return null;
  return {
    model,
    async embed(texts) {
      try {
        const res = await fetch(`${baseUrl}/embeddings`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ model, input: texts }),
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) return null;
        const body = (await res.json()) as { data?: { embedding: number[]; index?: number }[] };
        if (!Array.isArray(body.data) || body.data.length !== texts.length) return null;
        return [...body.data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((d) => d.embedding);
      } catch {
        return null;
      }
    },
  };
}

export interface RagHit extends RetrievedChunk {
  /** Cosine similarity to the question, when embeddings were used. */
  similarity?: number;
}

export interface RagResult {
  hits: RagHit[];
  method: 'lexical' | 'hybrid';
}

const LEXICAL_MIN = 2.5;
const SEMANTIC_MIN = 0.6;
const RRF_K = 60;
/** Texts per embeddings request; providers cap the batch size. */
const EMBED_BATCH = 64;

const chunkText = (c: KnowledgeChunk) => `${c.title.en}. ${c.text.en} ${c.title.bn}`;

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na * nb) || 1);
}

export class HybridRag {
  private vectors: Promise<number[][] | null> | null = null;

  constructor(
    private readonly lexical: Retriever = defaultRetriever,
    private readonly embedder: Embedder | null = embedderFromEnv(),
    private readonly chunks: KnowledgeChunk[] = KNOWLEDGE_PACK,
    private readonly cacheDir: string | null = join(tmpdir(), 'soilsync-embeddings'),
    /** Index version; part of the embedding cache key. */
    private readonly version: string = KNOWLEDGE_PACK_VERSION,
  ) {}

  get semanticEnabled(): boolean {
    return this.embedder !== null;
  }

  /** Embeds the chunks once; cached on disk per index version and model. */
  private chunkVectors(): Promise<number[][] | null> {
    if (!this.embedder) return Promise.resolve(null);
    this.vectors ??= (async () => {
      const key = createHash('sha1').update(`${this.version}|${this.embedder!.model}|${this.chunks.map((c) => c.id).join(',')}`).digest('hex').slice(0, 16);
      const file = this.cacheDir ? join(this.cacheDir, `${key}.json`) : null;
      if (file) {
        try {
          const cached = JSON.parse(readFileSync(file, 'utf8')) as number[][];
          if (cached.length === this.chunks.length) return cached;
        } catch { /* not cached yet */ }
      }
      const vecs: number[][] = [];
      for (let i = 0; i < this.chunks.length; i += EMBED_BATCH) {
        const part = await this.embedder!.embed(this.chunks.slice(i, i + EMBED_BATCH).map(chunkText));
        if (!part) { this.vectors = null; return null; }
        vecs.push(...part);
      }
      if (file) {
        try { mkdirSync(this.cacheDir!, { recursive: true }); writeFileSync(file, JSON.stringify(vecs)); } catch { /* cache is optional */ }
      }
      return vecs;
    })();
    return this.vectors;
  }

  async search(query: string, opts: SearchOptions = {}): Promise<RagResult> {
    const topK = opts.topK ?? 4;
    const lexical = this.lexical.search(query, { ...opts, topK: 10, diverse: false }).filter((h) => h.score >= LEXICAL_MIN);
    const vecs = await this.chunkVectors();
    const qv = vecs ? (await this.embedder!.embed([query]))?.[0] : undefined;
    if (!vecs || !qv) {
      return { hits: this.lexical.search(query, { ...opts, topK }).filter((h) => h.score >= LEXICAL_MIN), method: 'lexical' };
    }

    const semantic = this.chunks
      .map((chunk, i) => ({ chunk, similarity: cosine(qv, vecs[i]) }))
      .filter((s) => s.similarity >= SEMANTIC_MIN && (!opts.topics || opts.topics.some((t) => s.chunk.topics.includes(t))))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 10);

    const fused = new Map<string, RagHit & { rrf: number }>();
    lexical.forEach((h, rank) => fused.set(h.chunk.id, { ...h, rrf: 1 / (RRF_K + rank + 1) }));
    semantic.forEach((s, rank) => {
      const prev = fused.get(s.chunk.id);
      const add = 1 / (RRF_K + rank + 1);
      if (prev) { prev.rrf += add; prev.similarity = s.similarity; }
      else fused.set(s.chunk.id, { chunk: s.chunk, score: 0, similarity: Number(s.similarity.toFixed(3)), rrf: add });
    });
    const hits = [...fused.values()].sort((a, b) => b.rrf - a.rrf).slice(0, topK).map(({ rrf: _r, ...h }) => h);
    return { hits, method: 'hybrid' };
  }
}

export const defaultRag = new HybridRag();

/** Assistant retrieval: BRRI আধুনিক ধানের চাষ (2025) only, with a matched-words floor. */
export const BRRI_MIN_MATCHED_TERMS = 2;
export const brriRag = new HybridRag(brriRetriever, embedderFromEnv(), BRRI_CHUNKS, join(tmpdir(), 'soilsync-embeddings'), BRRI_INDEX_VERSION);
