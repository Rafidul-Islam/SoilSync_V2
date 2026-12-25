import { AppTab, Localized } from './types';

export interface NavTab {
  id: AppTab;
  icon: string;
  label: Localized;
  short: Localized;
  description?: Localized;
}

/** Farmer-first navigation: the four questions a farmer asks, plus the expert hub. */
export const NAV_TABS: NavTab[] = [
  {
    id: 'today',
    icon: 'wb_sunny',
    label: { en: "Today's advice", bn: 'আজকের পরামর্শ' },
    short: { en: 'Today', bn: 'আজ' },
  },
  {
    id: 'advisor',
    icon: 'shield',
    label: { en: 'Check & ask', bn: 'যাচাই ও প্রশ্ন' },
    short: { en: 'Check', bn: 'যাচাই' },
  },
  {
    id: 'plan',
    icon: 'event_note',
    label: { en: 'Season plan', bn: 'মৌসুম পরিকল্পনা' },
    short: { en: 'Plan', bn: 'পরিকল্পনা' },
  },
  {
    id: 'farm',
    icon: 'agriculture',
    label: { en: 'My farm', bn: 'আমার জমি' },
    short: { en: 'My farm', bn: 'জমি' },
  },
  {
    id: 'expert',
    icon: 'science',
    label: { en: 'Expert view', bn: 'বিশেষজ্ঞ' },
    short: { en: 'Expert', bn: 'বিশেষজ্ঞ' },
  },
];

/** Detailed tools for extension officers, researchers and judges. */
export const EXPERT_TABS: NavTab[] = [
  {
    id: 'field',
    icon: 'my_location',
    label: { en: 'Plot twin & field data', bn: 'প্লট টুইন ও জমির ডেটা' },
    short: { en: 'Plot twin', bn: 'প্লট টুইন' },
    description: {
      en: 'Boundary, live NASA POWER / SoilGrids data, field checks and the plot-state model.',
      bn: 'সীমানা, লাইভ NASA POWER / SoilGrids ডেটা, মাঠ যাচাই ও প্লট-অবস্থা মডেল।',
    },
  },
  {
    id: 'explore',
    icon: 'timeline',
    label: { en: 'Map & timeline', bn: 'মানচিত্র ও সময়রেখা' },
    short: { en: 'Map', bn: 'মানচিত্র' },
    description: {
      en: 'Satellite-style layers and 2019–2025 sample time series for the field.',
      bn: 'জমির স্যাটেলাইট-ধরনের স্তর ও ২০১৯–২০২৫ নমুনা সময়রেখা।',
    },
  },
  {
    id: 'rotations',
    icon: 'compare_arrows',
    label: { en: 'Rotation analysis (scenario)', bn: 'ফসল চক্র বিশ্লেষণ (দৃশ্যকল্প)' },
    short: { en: 'Rotations', bn: 'চক্র' },
    description: {
      en: 'Weighted rotation scoring with climate stress scenarios and uncertainty.',
      bn: 'জলবায়ু চাপের দৃশ্যকল্প ও অনিশ্চয়তাসহ ফসল চক্রের ওজনভিত্তিক স্কোর।',
    },
  },
  {
    id: 'brief',
    icon: 'assignment',
    label: { en: 'Extension officer brief', bn: 'কৃষি কর্মকর্তার রিপোর্ট' },
    short: { en: 'Brief', bn: 'রিপোর্ট' },
    description: {
      en: 'Printable review brief with a local validation checklist.',
      bn: 'স্থানীয় যাচাই তালিকাসহ প্রিন্টযোগ্য রিপোর্ট।',
    },
  },
  {
    id: 'guide',
    icon: 'menu_book',
    label: { en: 'Guide, sources & glossary', bn: 'গাইড, উৎস ও শব্দকোষ' },
    short: { en: 'Guide', bn: 'গাইড' },
    description: {
      en: 'How SoilSync works, every data source, and plain-language terms.',
      bn: 'SoilSync কীভাবে কাজ করে, সব ডেটার উৎস ও সহজ ভাষায় শব্দের মানে।',
    },
  },
];

export const EXPERT_TAB_IDS: AppTab[] = ['expert', ...EXPERT_TABS.map((t) => t.id)];

/** Which bottom-nav item should look active for a given tab. */
export function navOwner(tab: AppTab): AppTab {
  return EXPERT_TAB_IDS.includes(tab) ? 'expert' : tab;
}
