import type { KnowledgeChunk, KnowledgeSource } from '../types.js';

/**
 * Pure chunking logic for the BRRI "আধুনিক ধানের চাষ" (25th ed., June 2025)
 * index. No file I/O here: `scripts/build-brri-index.ts` reads the corpus and
 * writes `brriIndex.ts`; this module only turns page text into chunks, so it
 * can be unit-tested without the (private, gitignored) corpus.
 *
 * Conservative by design:
 *  - pages with glyph-conversion problems or almost no text are skipped;
 *  - raw table rows in page text (pipe-separated) are dropped, and pages that
 *    are mostly table are skipped, because only tables a person has checked
 *    against the PDF (`status: verified`) may enter the index;
 *  - chunks never cross a page, so every citation points at one page.
 */

export const BRRI_SOURCE: KnowledgeSource = {
  org: 'BRRI',
  title: 'আধুনিক ধানের চাষ (২৫তম সংস্করণ, জুন ২০২৫) — Adhunik Dhaner Chash, 25th ed.',
  // TODO(team): replace with the exact public URL of the 25th-edition PDF.
  url: 'https://brri.gov.bd/',
  year: 2025,
};

export interface PageStats {
  pdf_page: number;
  printed_page: string | null;
  row_count: number;
  pipe_rows: number;
  char_count: number;
  unknown: string[];
  cids: string[];
  pua: string[];
}

export interface SkipNote {
  pdfPage: number;
  reason: string;
}

export interface TableInput {
  /** e.g. brri-2025-p058-t1 */
  id: string;
  caption: string;
  status: string;
  pdfPage: number;
  printedPage: string | null;
  header: string[];
  rows: string[][];
  notes: string[];
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
/** Running footer printed on every page, e.g. "আধুনিক ধানের চাষ ১১৭". */
const FOOTER_RE = /(?:আধুনিক\s+ধানের\s+চাষ\s+[০-৯]+|[০-৯]+\s+আধুনিক\s+ধানের\s+চাষ)/g;
export const toBnDigits = (s: string | number) => String(s).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);

/** A page counts as "mostly table" at this share of pipe rows (team cut-off). */
export const TABLE_PAGE_SHARE = 0.25;
const MAX_CHARS = 800;
const MIN_CHARS = 120;

/** Bangla term → topic word. Topics drive crop ranking and follow-up chips only. */
const TOPIC_RULES: [RegExp, string][] = [
  [/বোরো/, 'boro'],
  [/আমন/, 'aman'],
  [/আউশ/, 'aus'],
  [/সেচ|এডব্লিউডি|পর্যায়ক্রমে/, 'irrigation'],
  [/ইউরিয়া|টিএসপি|ডিএপি|এমওপি|জিপসাম|জিঙ্ক|দস্তা|সার/, 'fertilizer'],
  [/পোকা|ফড়িং|মাজরা|কীটনাশক/, 'pest'],
  [/রোগ|ব্লাস্ট|ঝলসানো|ছত্রাক/, 'disease'],
  [/আগাছা|নিড়ানি/, 'weed'],
  [/বীজতলা/, 'seedbed'],
  [/বীজ/, 'seed'],
  [/জাত|ব্রি ধান|হাইব্রিড/, 'variety'],
  [/কর্তন|মাড়াই|ফসল কাটা/, 'harvest'],
  [/খরা/, 'drought'],
  [/বন্যা|জলমগ্ন/, 'flood'],
  [/লবণ/, 'salinity'],
  [/শীত|ঠান্ডা/, 'cold'],
  [/তাপ|গরম|চিটা/, 'heat'],
  [/স্প্রে/, 'spray'],
];

export function topicsFor(text: string): string[] {
  return ['rice', ...TOPIC_RULES.filter(([re]) => re.test(text)).map(([, t]) => t)].filter((t, i, a) => a.indexOf(t) === i);
}

/** Why a page must not be indexed, or null when it is usable. */
export function pageSkipReason(stats: PageStats | undefined, text = ''): string | null {
  if (!stats) return 'no extraction stats for this page';
  if (stats.unknown.length || stats.cids.length || stats.pua.length) return 'glyph conversion problems (unknown/cid/PUA characters)';
  if (stats.char_count < 50) return 'almost no text';
  if (stats.row_count > 0 && stats.pipe_rows / stats.row_count >= TABLE_PAGE_SHARE) return 'mostly an unverified table';
  // A page that opens with a table caption is a table (or its continuation) laid
  // out in columns; the extracted text interleaves the columns, so skip it.
  if (/^সারণী\s*[০-৯0-9]+/.test(text.split('\n').slice(1).map((l) => l.trim()).find(Boolean) ?? '')) return 'page is an unverified table';
  return null;
}

/** Reads the "[PDF page: 037 | Printed page: 35 (৩৫)]" header line. */
export function parsePageHeader(text: string): { pdfPage: number; printedPage: string | null } | null {
  const m = /^\[PDF page:\s*(\d+)\s*\|\s*Printed page:\s*([^\]]*?)\s*\]/m.exec(text);
  if (!m) return null;
  const printed = /^(\d+)/.exec(m[2]);
  return { pdfPage: Number(m[1]), printedPage: printed ? printed[1] : null };
}

/** Prose sentences of one page: header, table rows and figure captions removed, hard wraps joined. */
export function pageSentences(text: string): string[] {
  const lines = text.split('\n').slice(1).map((l) => l.trim()).filter((l) => {
    if (!l) return false;
    if (l.includes('|')) return false;               // raw (unverified) table row
    if (/^(চিত্র|সারণী)\s*[০-৯0-9]+\s*[।.]/.test(l)) return false; // figure / table caption
    if (/^[০-৯0-9\s.,()-]+$/.test(l)) return false;  // stray numbers from tables
    return true;
  });
  const joined = lines.join(' ').replace(FOOTER_RE, ' ').replace(/\s+/g, ' ').replace(/\s*[•●]\s*/g, '\n').trim();
  return joined
    .split(/\n|(?<=[।?!])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);
}

/** Groups sentences into chunks of at most MAX_CHARS; a short tail joins the chunk before it. */
export function groupSentences(sentences: string[], minLen = 40): string[] {
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && cur.length + 1 + s.length > MAX_CHARS) {
      out.push(cur);
      cur = s;
    } else {
      cur = cur ? `${cur} ${s}` : s;
    }
  }
  if (cur) {
    if (out.length && cur.length < MIN_CHARS) out[out.length - 1] += ` ${cur}`;
    else out.push(cur);
  }
  return out.filter((c) => c.length >= minLen);
}

function pageTitle(printedPage: string | null, pdfPage: number) {
  const page = printedPage ?? String(pdfPage);
  return {
    en: `BRRI, Adhunik Dhaner Chash (2025), p. ${page}`,
    bn: `ব্রি, আধুনিক ধানের চাষ (২০২৫), পৃষ্ঠা ${toBnDigits(page)}`,
  };
}

/** Chunks for one page of extracted text. The text is Bangla only; it is not translated. */
export function chunkPage(text: string, stats: PageStats | undefined): { chunks: KnowledgeChunk[]; skip: SkipNote | null } {
  const header = parsePageHeader(text);
  if (!header) return { chunks: [], skip: { pdfPage: stats?.pdf_page ?? -1, reason: 'missing page header' } };
  const reason = pageSkipReason(stats, text);
  if (reason) return { chunks: [], skip: { pdfPage: header.pdfPage, reason } };
  const groups = groupSentences(pageSentences(text));
  if (groups.length === 0) return { chunks: [], skip: { pdfPage: header.pdfPage, reason: 'no prose left after removing table rows' } };
  const pad = String(header.pdfPage).padStart(3, '0');
  const chunks = groups.map((g, i): KnowledgeChunk => ({
    id: `brri25-p${pad}-c${i + 1}`,
    title: pageTitle(header.printedPage, header.pdfPage),
    text: { en: g, bn: g },
    keywords: [],
    topics: topicsFor(g),
    source: BRRI_SOURCE,
    review: 'team',
    locator: { pdfPage: header.pdfPage, printedPage: header.printedPage },
  }));
  return { chunks, skip: null };
}

/** Reads a table's `.md` sidecar (caption, status, pages, footnotes). */
export function parseTableMeta(md: string): Pick<TableInput, 'caption' | 'status' | 'pdfPage' | 'printedPage' | 'notes'> {
  const caption = (/^#\s+(.+)$/m.exec(md)?.[1] ?? '').trim();
  const status = (/\*\*status:\*\*\s*(\S+)/.exec(md)?.[1] ?? 'unverified').trim().toLowerCase();
  const pdfPage = Number(/\*\*PDF page:\*\*\s*(\d+)/.exec(md)?.[1] ?? NaN);
  const printedPage = /\*\*Printed page:\*\*\s*[^\d(]*?(?:\(?\s*(\d+)\s*\)?)/.exec(md)?.[1] ?? null;
  const notesBlock = /\*\*Source \/ Footnotes:\*\*([\s\S]*)$/.exec(md)?.[1] ?? '';
  const notes = notesBlock.split('\n').map((l) => l.replace(/^\s*-\s*/, '').trim()).filter((l) => l && !/^none\b/i.test(l));
  return { caption, status, pdfPage, printedPage, notes };
}

/** Minimal CSV parser (quoted fields, commas, newlines inside quotes). */
export function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (quoted) {
      if (ch === '"' && csv[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csv[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f.trim())) rows.push(row.map((f) => f.trim()));
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f.trim())) rows.push(row.map((f) => f.trim()));
  return rows;
}

/** Chunks for one table. Only `status: verified` tables are indexed. */
export function chunkTable(t: TableInput): { chunks: KnowledgeChunk[]; skip: SkipNote | null } {
  if (t.status !== 'verified') return { chunks: [], skip: { pdfPage: t.pdfPage, reason: `table ${t.id} is ${t.status}, not verified` } };
  if (!Number.isFinite(t.pdfPage) || t.header.length === 0 || t.rows.length === 0) {
    return { chunks: [], skip: { pdfPage: t.pdfPage, reason: `table ${t.id} is incomplete` } };
  }
  const lines = t.rows.map((r) => t.header.map((h, i) => (r[i] ? `${h}: ${r[i]}` : '')).filter(Boolean).join('; ') + '।');
  // No minimum length: every table chunk carries its caption.
  const groups = groupSentences(lines, 1);
  const notes = t.notes.length ? ` ${t.notes.join(' ')}` : '';
  const title = pageTitle(t.printedPage, t.pdfPage);
  const chunks = groups.map((g, i): KnowledgeChunk => {
    const text = `${t.caption} ${g}${notes}`;
    return {
      id: `brri25-${t.id.replace(/^brri-2025-/, '')}-r${i + 1}`,
      title: { en: `${title.en}, table`, bn: `${title.bn}, সারণী` },
      text: { en: text, bn: text },
      keywords: [],
      topics: topicsFor(text),
      source: BRRI_SOURCE,
      review: 'team',
      locator: { pdfPage: t.pdfPage, printedPage: t.printedPage, tableId: t.id },
    };
  });
  return { chunks, skip: null };
}
