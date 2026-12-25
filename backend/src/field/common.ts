import type { Localized } from '../types.js';

export const L = (en: string, bn: string): Localized => ({ en, bn });
export const bnNum = (n: number | string) => String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

const DAY = 86400000;
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const addDays = (iso: string, n: number) => new Date(toDate(iso).getTime() + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);

/** Land units used in Bangladesh. A bigha here is the standard 33-decimal bigha. */
export type AreaUnit = 'ha' | 'acre' | 'bigha' | 'decimal';
export const AREA_UNITS: AreaUnit[] = ['ha', 'acre', 'bigha', 'decimal'];
const HA_PER: Record<AreaUnit, number> = {
  ha: 1,
  acre: 0.404686,
  decimal: 0.00404686,
  bigha: 0.00404686 * 33,
};
export const toHectares = (area: number, unit: AreaUnit) => area * HA_PER[unit];

/** Round to a number a farmer can weigh out. */
export const kgRound = (kg: number) => (kg >= 10 ? Math.round(kg) : Math.round(kg * 10) / 10);

const MONTHS = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], bn: ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলাই', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'] };
/** "2026-12-26" → "26 Dec" / "২৬ ডিসে". */
export const shortDay = (iso: string, lang: 'en' | 'bn') => {
  const [, m, d] = iso.split('-').map(Number);
  return lang === 'bn' ? `${bnNum(d)} ${MONTHS.bn[m - 1]}` : `${d} ${MONTHS.en[m - 1]}`;
};
