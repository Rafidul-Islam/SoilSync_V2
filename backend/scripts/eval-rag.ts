/** Measures retrieval quality on the eval set: hit@4 (any expected chunk in top 4) and MRR. */
import { EVAL_SET } from '../src/knowledge/evalSet.js';
import { defaultRetriever } from '../src/knowledge/retrieval.js';

export function evaluate(search: (q: string, crop?: string) => string[]) {
  let hits = 0, rr = 0;
  const misses: string[] = [];
  for (const c of EVAL_SET) {
    const ids = search(c.q, c.crop).slice(0, 4);
    const rank = ids.findIndex((id) => c.expect.includes(id));
    if (rank >= 0) { hits++; rr += 1 / (rank + 1); } else misses.push(`${c.q}  → got ${ids.join(', ') || '(nothing)'}`);
  }
  return { n: EVAL_SET.length, hitAt4: hits / EVAL_SET.length, mrr: rr / EVAL_SET.length, misses };
}

if (process.argv[1]?.endsWith('eval-rag.ts')) {
  const r = evaluate((q, crop) => defaultRetriever.search(q, { topK: 4, crops: crop ? [crop] : [] }).filter((h) => h.score >= 2.5).map((h) => h.chunk.id));
  console.log(`Lexical RAG: hit@4 ${(r.hitAt4 * 100).toFixed(0)}%  MRR ${r.mrr.toFixed(2)}  (${r.n} questions)`);
  r.misses.forEach((m) => console.log('  miss:', m));
}
