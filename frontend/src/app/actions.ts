import type { Localized } from '../types';
import type { IconName } from './icons';

export type ActionId =
  | 'urea-topdress'
  | 'irrigate-rabi'
  | 'spray-pesticide'
  | 'boro-continuous-flood'
  | 'plan-boro-season'
  | 'transplant-long-aman'
  | 'sow-wheat'
  | 'burn-residue';

export interface FarmAction {
  id: ActionId;
  icon: IconName;
  label: Localized;
}

/** The three everyday jobs come first; the rest open with "More". */
export const MAIN_ACTIONS: FarmAction[] = [
  { id: 'urea-topdress', icon: 'bag', label: { bn: 'ইউরিয়া দেব', en: 'Apply urea' } },
  { id: 'irrigate-rabi', icon: 'drop', label: { bn: 'সেচ দেব', en: 'Irrigate' } },
  { id: 'spray-pesticide', icon: 'spray', label: { bn: 'স্প্রে করব', en: 'Spray' } },
];

export const MORE_ACTIONS: FarmAction[] = [
  { id: 'sow-wheat', icon: 'sprout', label: { bn: 'গম বুনব', en: 'Sow wheat' } },
  { id: 'plan-boro-season', icon: 'leaf', label: { bn: 'বোরো করব', en: 'Grow Boro' } },
  { id: 'boro-continuous-flood', icon: 'waves', label: { bn: 'বোরোতে পানি রাখব', en: 'Flood Boro' } },
  { id: 'transplant-long-aman', icon: 'sprout', label: { bn: 'স্বর্ণা আমন রোপব', en: 'Plant Swarna Aman' } },
  { id: 'burn-residue', icon: 'fire', label: { bn: 'খড় পোড়াব', en: 'Burn straw' } },
];

const ALL: ActionId[] = ['urea-topdress', 'irrigate-rabi', 'spray-pesticide', 'boro-continuous-flood', 'plan-boro-season', 'transplant-long-aman', 'sow-wheat', 'burn-residue'];
export const isActionId = (v: string): v is ActionId => (ALL as string[]).includes(v);
