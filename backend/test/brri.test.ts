import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { ask, clearAnswerCache, withFollowUpContext } from '../src/assistant/assistant.js';
import type { CompleteInput, LlmClient } from '../src/assistant/llm.js';
import {
  chunkPage, chunkTable, groupSentences, pageSentences, pageSkipReason, parseCsv, parseTableMeta,
  TABLE_PAGE_SHARE, type PageStats,
} from '../src/knowledge/brriChunker.js';
import { BRRI_CHUNKS, BRRI_INDEX_VERSION } from '../src/knowledge/brriIndex.js';
import { Bm25Retriever, brriRetriever, inRiceScope } from '../src/knowledge/retrieval.js';
import { addDays } from '../src/field/common.js';

const stats = (over: Partial<PageStats> = {}): PageStats => ({
  pdf_page: 60, printed_page: '58 (৫৮)', row_count: 30, pipe_rows: 0, char_count: 2400, unknown: [], cids: [], pua: [], ...over,
});
const PROSE = [
  '[PDF page: 060 | Printed page: 58 (৫৮)]',
  '',
  'রোপা ধানে কমপক্ষে দু’বার আগাছা দমন করতে হয়। প্রথমবার ধান লাগানোর ১৫ দিন পর এবং পরের বার',
  '৩০-৩৫ দিন পর। এ পদ্ধতিতে আগাছা দমনে শ্রমিক, সময় ও খরচ বেশি লাগে।',
  'জাত | বীজ বপন | চারার বয়স',
  'চিত্র ৪৬।  ডাবল নজল স্প্রে এর নমুনা।',
  'আধুনিক ধানের চাষ ৫৮',
].join('\n');

describe('BRRI chunker', () => {
  it('keeps prose, drops table rows, captions and the footer, and records the page', () => {
    const { chunks, skip } = chunkPage(PROSE, stats());
    expect(skip).toBeNull();
    expect(chunks).toHaveLength(1);
    const c = chunks[0];
    expect(c.id).toBe('brri25-p060-c1');
    expect(c.locator).toEqual({ pdfPage: 60, printedPage: '58' });
    expect(c.title.bn).toContain('পৃষ্ঠা ৫৮');
    expect(c.text.bn).toContain('১৫ দিন পর');
    expect(c.text.bn).not.toMatch(/\||চিত্র ৪৬|আধুনিক ধানের চাষ ৫৮/);
    expect(c.topics).toEqual(expect.arrayContaining(['rice', 'weed']));
    expect(c.source.org).toBe('BRRI');
  });

  it('skips pages with glyph problems, almost no text, or mostly table (boundary at the cut-off)', () => {
    expect(pageSkipReason(stats({ unknown: ['?'] }))).toMatch(/glyph/);
    expect(pageSkipReason(stats({ char_count: 49 }))).toMatch(/no text/);
    expect(pageSkipReason(stats({ char_count: 50 }))).toBeNull();
    const rows = 100;
    expect(pageSkipReason(stats({ row_count: rows, pipe_rows: rows * TABLE_PAGE_SHARE }))).toMatch(/table/);
    expect(pageSkipReason(stats({ row_count: rows, pipe_rows: rows * TABLE_PAGE_SHARE - 1 }))).toBeNull();
    expect(pageSkipReason(undefined)).toMatch(/no extraction stats/);
  });

  it('skips a page that opens with a table caption (table laid out in columns)', () => {
    const page = '[PDF page: 027 | Printed page: 25 (২৫)]\n\nসারণী ৫। ক্রমশ\nজাতের নাম বৈশিষ্ট্য পরামর্শ। আরও লেখা আছে এখানে।';
    expect(chunkPage(page, stats({ pdf_page: 27 })).skip?.reason).toMatch(/table/);
  });

  it('joins hard-wrapped lines and splits on the Bangla full stop', () => {
    expect(pageSentences('[PDF page: 001 | Printed page: 1 (১)]\nপ্রথম বাক্যটি এখানে\nশেষ হলো। দ্বিতীয় বাক্যটি এখানে।'))
      .toEqual(['প্রথম বাক্যটি এখানে শেষ হলো।', 'দ্বিতীয় বাক্যটি এখানে।']);
  });

  it('never makes a chunk longer than 800 characters unless one sentence is', () => {
    const s = 'ক'.repeat(300) + '।';
    for (const g of groupSentences([s, s, s, s, s])) expect(g.length).toBeLessThanOrEqual(800);
  });

  it('indexes a table only when it is marked verified', () => {
    const md = '# সারণী ১০। সার সুপারিশ\n\n- **status:** unverified\n- **PDF page:** 58\n- **Printed page:** ৫৬ (56)\n- **Source / Footnotes:**\n  - সূত্র : মৃত্তিকা বিজ্ঞান বিভাগ, ব্রি।\n';
    const meta = parseTableMeta(md);
    expect(meta).toMatchObject({ status: 'unverified', pdfPage: 58, printedPage: '56' });
    const rows = parseCsv('মওসুম,ইউরিয়া\n"বোরো, উঁচু",১৭৫০\n');
    expect(rows).toEqual([['মওসুম', 'ইউরিয়া'], ['বোরো, উঁচু', '১৭৫০']]);
    const input = { id: 'brri-2025-p058-t1', ...meta, header: rows[0], rows: rows.slice(1) };
    expect(chunkTable(input).chunks).toHaveLength(0);
    const ok = chunkTable({ ...input, status: 'verified' }).chunks;
    expect(ok).toHaveLength(1);
    expect(ok[0].id).toBe('brri25-p058-t1-r1');
    expect(ok[0].locator?.tableId).toBe('brri-2025-p058-t1');
    expect(ok[0].text.bn).toContain('ইউরিয়া: ১৭৫০');
  });
});

describe('generated BRRI index', () => {
  it('is non-empty, versioned and every chunk has a page, a public URL and unique id', () => {
    expect(BRRI_INDEX_VERSION).toMatch(/^brri25-[0-9a-f]{10}$/);
    expect(BRRI_CHUNKS.length).toBeGreaterThan(50);
    const ids = new Set<string>();
    for (const c of BRRI_CHUNKS) {
      expect(ids.has(c.id), c.id).toBe(false);
      ids.add(c.id);
      expect(c.locator?.pdfPage, c.id).toBeGreaterThan(0);
      expect(c.source.url).toMatch(/^https:\/\//);
      expect(c.text.bn.length).toBeGreaterThan(40);
      expect(c.text.bn, c.id).not.toContain('|');
    }
  });

  it('contains no rows from unverified tables', () => {
    expect(BRRI_CHUNKS.filter((c) => c.locator?.tableId)).toEqual([]);
  });
});

describe('BRRI retrieval', () => {
  const top = (q: string) => brriRetriever.search(q, { topK: 1, minMatchedTerms: 2 })[0]?.chunk;

  it('finds rice manual pages for Bangla and Banglish questions', () => {
    expect(top('গরমে ধান চিটা হয় কেন')?.text.bn).toMatch(/চিটা/);
    expect(top('ইঁদুর দমন')?.text.bn).toMatch(/ইঁদুর/);
    expect(top('dhaner blast rog')?.text.bn).toMatch(/ব্লাস্ট/);
    expect(top('majra poka dhoman')?.text.bn).toMatch(/মাজরা/);
  });

  it('returns nothing for questions the manual does not cover', () => {
    expect(top('how do I grow mango trees')).toBeUndefined();
    expect(top('who won the cricket match')).toBeUndefined();
  });

  it('requires two matched question words when the question has two or more', () => {
    const r = new Bm25Retriever(BRRI_CHUNKS);
    const loose = r.search('ইঁদুর ক্রিকেট', { topK: 1 });
    const strict = r.search('ইঁদুর ক্রিকেট', { topK: 1, minMatchedTerms: 2 });
    expect(loose.length).toBe(1);
    expect(strict).toEqual([]);
    // A one-word question needs only that word.
    expect(r.search('ইঁদুর', { topK: 1, minMatchedTerms: 2 })).toHaveLength(1);
  });

  it('keeps the manual to rice questions and rice fields', () => {
    expect(inRiceScope('বোরো ধানের বীজতলা')).toBe(true);
    expect(inRiceScope('gomer sech kobe')).toBe(false);
    expect(inRiceScope('সেচ কখন দেব', 'wheat')).toBe(false);
    expect(inRiceScope('সেচ কখন দেব', 'boro')).toBe(true);
    expect(inRiceScope('সেচ কখন দেব', 'aman-brri71')).toBe(true);
    expect(inRiceScope('সেচ কখন দেব')).toBe(true);
  });
});

describe('assistant on the BRRI index', () => {
  const TODAY = '2026-12-26';
  const field = { lat: 24.6, lng: 88.58, waterSource: 'deep-tube' as const, fieldName: 'Tanore' };
  const WET = Array.from({ length: 14 }, (_, i) => ({ date: addDays(TODAY, i), precipMm: [0, 42, 15][i] ?? 0, tmaxC: 26, tminC: 13, windKmh: 8 }));
  const fake = (reply: string): LlmClient & { calls: CompleteInput[] } => {
    const calls: CompleteInput[] = [];
    return { provider: 'openai', model: 'fake', calls, async complete(i) { calls.push(i); return reply; } };
  };
  beforeEach(() => clearAnswerCache());

  it('cites only BRRI pages for a knowledge question', async () => {
    const r = await ask({ question: 'গরমে ধান চিটা হয় কেন', lang: 'bn' }, { llm: null });
    expect(r.mode).toBe('grounded-template');
    expect(r.citations.length).toBeGreaterThan(0);
    for (const c of r.citations) expect(c.id).toMatch(/^brri25-/);
  });

  it('refuses without calling the model when nothing in the manual matches', async () => {
    const llm = fake(JSON.stringify({ answer: 'Mango trees like sun.', sources: [], general: true }));
    const r = await ask({ question: 'how do I grow mango trees', lang: 'en' }, { llm });
    expect(r.mode).toBe('no-evidence');
    expect(r.citations).toEqual([]);
    expect(llm.calls).toHaveLength(0);
  });

  it('says the manual is rice only for another crop', async () => {
    const r = await ask({ question: 'gomer sech kobe dibo', lang: 'bn' }, { llm: null });
    expect(r.mode).toBe('no-evidence');
    expect(r.answer).toMatch(/শুধু ধান/);
  });

  it('refuses when the model finds no answer in the sources, instead of giving general advice', async () => {
    const llm = fake(JSON.stringify({ answer: 'Not covered in the sources.', sources: [], general: true }));
    const r = await ask({ question: 'গরমে ধান চিটা হয় কেন', lang: 'bn' }, { llm });
    expect(r.mode).toBe('no-evidence');
    expect(r.citations).toEqual([]);
  });

  it('sends BRRI excerpts with their page to the model', async () => {
    const llm = fake(JSON.stringify({ answer: 'ফুল ফোটার সময় বেশি গরমে ধান চিটা হয় [S1]।', sources: [1], followUps: [] }));
    const r = await ask({ question: 'গরমে ধান চিটা হয় কেন', lang: 'bn' }, { llm });
    expect(r.mode).toBe('ai-grounded');
    expect(llm.calls[0].messages.at(-1)!.content).toMatch(/S1: ব্রি, আধুনিক ধানের চাষ \(২০২৫\), পৃষ্ঠা/);
  });

  it('keeps the rule-engine verdict for an action question, even for a wheat field', async () => {
    const r = await ask({ question: 'Should I apply urea tomorrow?', lang: 'en', field, crop: { cropId: 'wheat', sownOn: addDays(TODAY, -20) }, forecast: WET, today: TODAY }, { llm: null });
    expect(r.firewall?.verdict).toBe('warning');
    expect(r.mode).toBe('grounded-template');
    expect(r.answer).toContain(r.firewall!.headline.en);
    // Wheat is outside the rice manual, so no BRRI text is added.
    expect(r.retrieval.hits).toEqual([]);
  });

  it('keeps the verdict when the model says the sources do not answer an action question', async () => {
    const llm = fake(JSON.stringify({ answer: 'The sources do not cover this.', sources: [], general: true }));
    const r = await ask({ question: 'Should I apply urea tomorrow?', lang: 'en', field, forecast: WET, today: TODAY }, { llm });
    expect(r.mode).toBe('grounded-template');
    expect(r.firewall?.verdict).toBe('warning');
  });

  it('reads a short follow-up together with the last question', () => {
    const history = [{ role: 'user' as const, content: 'Can I spray today?' }, { role: 'assistant' as const, content: 'No.' }];
    expect(withFollowUpContext('and tomorrow?', history)).toBe('Can I spray today? and tomorrow?');
    expect(withFollowUpContext('when should I spray pesticide on rice', history)).toBe('when should I spray pesticide on rice');
    expect(withFollowUpContext('and tomorrow?', [])).toBe('and tomorrow?');
  });
});

describe('health', () => {
  it('reports the assistant index', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.body.assistantIndex).toEqual({ version: BRRI_INDEX_VERSION, chunks: BRRI_CHUNKS.length });
  });
});
