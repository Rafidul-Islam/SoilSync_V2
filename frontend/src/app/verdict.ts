import type { ActionId } from './actions';
import type { FirewallResult } from '../api/types';
import type { Lang, Localized } from '../types';
import type { VerdictIconName } from './icons';
import { num } from '../lib/farm';

/** Actions where the question is "is now the right time?". */
export const TIMING_ACTIONS: ActionId[] = ['urea-topdress', 'irrigate-rabi', 'spray-pesticide'];

export interface VerdictView {
  tone: VerdictIconName;
  word: Localized;
  heading: Localized;
}

const L = (bn: string, en: string): Localized => ({ bn, en });

const HEADINGS: Record<ActionId, { no: Localized; yes: Localized }> = {
  'urea-topdress': { no: L('আজ ইউরিয়া দেবেন না', 'Do not apply urea today'), yes: L('আজ ইউরিয়া দিতে পারেন', 'You can apply urea today') },
  'irrigate-rabi': { no: L('আজ সেচ দেবেন না', 'Hold the irrigation today'), yes: L('আজ সেচ দিতে পারেন', 'You can irrigate today') },
  'spray-pesticide': { no: L('আজ স্প্রে করবেন না', 'Do not spray today'), yes: L('আজ স্প্রে করতে পারেন', 'You can spray today') },
  'boro-continuous-flood': { no: L('সবসময় পানি ধরে রাখবেন না', 'Do not keep the field flooded'), yes: L('পানি রাখতে পারেন', 'You can keep water standing') },
  'plan-boro-season': { no: L('বোরোর আগে আবার ভাবুন', 'Think again before Boro'), yes: L('বোরো করতে পারেন', 'You can grow Boro') },
  'transplant-long-aman': { no: L('দীর্ঘমেয়াদি আমন এড়িয়ে চলুন', 'Avoid long-duration Aman'), yes: L('আমন রোপণ করতে পারেন', 'You can transplant Aman') },
  'sow-wheat': { no: L('এখন গম বুনলে ঝুঁকি আছে', 'Sowing wheat now is risky'), yes: L('এখন গম বুনতে পারেন', 'You can sow wheat now') },
  'burn-residue': { no: L('খড় পোড়াবেন না', 'Do not burn the straw'), yes: L('খড় রেখে দিন', 'Keep the straw') },
};

/** Turns the engine's verdict into words. It never changes the verdict. */
export function verdictView(r: Pick<FirewallResult, 'actionId' | 'verdict' | 'severity'>): VerdictView {
  const id = r.actionId as ActionId;
  const h = HEADINGS[id];
  if (r.verdict === 'insufficient_evidence') {
    return { tone: 'unknown', word: L('তথ্য নেই', 'NO DATA'), heading: L('এখন নিশ্চিত করে বলা যাচ্ছে না', 'We cannot say for sure right now') };
  }
  if (r.verdict === 'pass') return { tone: 'go', word: L('করুন', 'GO'), heading: h.yes };
  // Season choices have a better option rather than a better day, so never "stop" or "wait".
  if (!TIMING_ACTIONS.includes(id)) return { tone: 'wait', word: L('সাবধান', 'CAUTION'), heading: h.no };
  return r.severity === 'high'
    ? { tone: 'stop', word: L('থামুন', 'STOP'), heading: h.no }
    : { tone: 'wait', word: L('অপেক্ষা', 'WAIT'), heading: h.no };
}

const WEEKDAYS: Record<Lang, string[]> = {
  bn: ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
const SHORT: Record<Lang, string[]> = {
  bn: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};
const dow = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
export const weekday = (iso: string, lang: Lang) => WEEKDAYS[lang][dow(iso)];
export const weekdayShort = (iso: string, lang: Lang) => SHORT[lang][dow(iso)];

/** The white line in the verdict card: when to do it instead. */
export function nextStep(r: FirewallResult, lang: Lang): string {
  const bn = lang === 'bn';
  if (r.verdict === 'pass') return bn ? 'আজই করা যায়' : 'Today is fine';
  if (r.verdict === 'insufficient_evidence') return bn ? 'পরে আবার দেখুন' : 'Check again later';
  if (r.saferDay) {
    const day = weekday(r.saferDay.date, lang);
    if (r.saferDay.kind === 'check') return bn ? `${day} মাটি দেখুন` : `Check the soil on ${day}`;
    return bn ? `${day} করুন` : `Do it on ${day}`;
  }
  if (TIMING_ACTIONS.includes(r.actionId as ActionId)) return bn ? `${num(14, lang)} দিনে ভালো দিন পাইনি` : 'No safe day in the next 14 days';
  return bn ? 'নিচে ভালো উপায় দেখুন' : 'See the better option below';
}

/** Engine headlines read "Maladaptation warning: <risk>". Keep the risk part. */
export function riskText(r: FirewallResult, lang: Lang): string {
  const t = r.headline[lang];
  const i = t.indexOf(': ');
  const risk = i >= 0 ? t.slice(i + 2) : t;
  return risk.charAt(0).toUpperCase() + risk.slice(1);
}
