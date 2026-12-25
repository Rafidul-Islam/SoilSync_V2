import type { Lang, Localized } from '../types';
import type { AdvisoryKind, FieldCrop, WaterSource } from '../api/types';

// ── Dates & numbers ──────────────────────────────────────────────────────────

/** Today on the farmer's own clock, as YYYY-MM-DD. */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86400000);
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export function num(n: number | string, lang: Lang): string {
  return lang === 'bn' ? String(n).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]) : String(n);
}

const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  bn: ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'],
};
export const MONTHS_FULL_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

export function shortDate(iso: string, lang: Lang): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${num(d.getUTCDate(), lang)} ${MONTHS[lang][d.getUTCMonth()]}`;
}

export function monthLabel(index: number, lang: Lang): string {
  return MONTHS[lang][((index % 12) + 12) % 12];
}

export function dateRange(r: { start: string; end: string } | null, lang: Lang): string | null {
  if (!r) return null;
  return r.start === r.end ? shortDate(r.start, lang) : `${shortDate(r.start, lang)} – ${shortDate(r.end, lang)}`;
}

// ── Farm state helpers ───────────────────────────────────────────────────────

export const WATER_SOURCES: { id: WaterSource; icon: string; label: Localized }[] = [
  { id: 'deep-tube', icon: 'water_pump', label: { en: 'Deep tube well', bn: 'গভীর নলকূপ' } },
  { id: 'shallow-tube', icon: 'plumbing', label: { en: 'Shallow tube well', bn: 'অগভীর নলকূপ' } },
  { id: 'pond', icon: 'water', label: { en: 'Pond / canal', bn: 'পুকুর / খাল' } },
  { id: 'rainfed', icon: 'rainy', label: { en: 'Rain only', bn: 'শুধু বৃষ্টি' } },
];

/** First-run demo crop: potato in Tanore, planted ~6 weeks ago (Tanore is a major potato area). */
export function defaultFieldCrops(today: string = localToday()): FieldCrop[] {
  return [{ cropId: 'potato', sownOn: addDays(today, -42) }];
}

export function isFieldCropList(raw: unknown): raw is FieldCrop[] {
  return (
    Array.isArray(raw) &&
    raw.length <= 6 &&
    raw.every(
      (c) =>
        c && typeof c === 'object' &&
        typeof (c as FieldCrop).cropId === 'string' &&
        typeof (c as FieldCrop).sownOn === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test((c as FieldCrop).sownOn),
    )
  );
}

// ── Outcomes ledger (what the farmer actually did) ───────────────────────────

export interface OutcomeEntry {
  advisoryId: string;
  kind: AdvisoryKind;
  title: Localized;
  cropId: string | null;
  /** Date the farmer marked it done. */
  doneOn: string;
  /** Advisory window start, so the same alert next week counts again. */
  forDate: string;
}

const OUTCOMES_KEY = 'soilsync-outcomes-v1';

export function loadOutcomes(): OutcomeEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(OUTCOMES_KEY) ?? '[]');
    return Array.isArray(raw)
      ? raw.filter((e) => e && typeof e.advisoryId === 'string' && typeof e.kind === 'string' && e.title).slice(-200)
      : [];
  } catch {
    return [];
  }
}

export function saveOutcomes(entries: OutcomeEntry[]): void {
  try {
    localStorage.setItem(OUTCOMES_KEY, JSON.stringify(entries.slice(-200)));
  } catch {
    // storage unavailable: keep in memory only
  }
}

export function outcomeKey(advisoryId: string, forDate: string): string {
  return `${advisoryId}@${forDate}`;
}

export interface OutcomeSummary {
  total: number;
  protected: number; // crop protected from a climate hazard
  saved: number; // water / fertiliser / pesticide saved
  planned: number; // timing and plan decisions
  awd: boolean;
}

export function summariseOutcomes(entries: OutcomeEntry[]): OutcomeSummary {
  return {
    total: entries.length,
    protected: entries.filter((e) => e.kind === 'protect').length,
    saved: entries.filter((e) => e.kind === 'save').length,
    planned: entries.filter((e) => e.kind === 'timing' || e.kind === 'plan').length,
    awd: entries.some((e) => e.advisoryId === 'awd-boro'),
  };
}

/** Which period an advisory belongs to, so "done" resets when the same alert returns later. */
export function forDateOf(a: { when: { start: string } | null }, today: string): string {
  return a.when?.start ?? today.slice(0, 7);
}
