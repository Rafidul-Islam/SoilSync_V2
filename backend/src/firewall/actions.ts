import type { ActionDefinition, ActionId } from '../types.js';

/** The actions a farmer can test against the next 14 days. */
export const ACTIONS: ActionDefinition[] = [
  {
    id: 'urea-topdress',
    label: { en: 'Top-dress urea now', bn: 'এখন ইউরিয়া উপরি প্রয়োগ' },
    short: { en: 'Urea', bn: 'ইউরিয়া' },
    crop: { en: 'Rice / wheat / maize', bn: 'ধান / গম / ভুট্টা' },
    icon: 'science',
    intents: ['urea', 'ইউরিয়া', 'সার', 'fertiliser', 'fertilizer', 'nitrogen', 'top dress', 'উপরি'],
  },
  {
    id: 'spray-pesticide',
    label: { en: 'Spray pesticide now', bn: 'এখন কীটনাশক স্প্রে' },
    short: { en: 'Spray', bn: 'স্প্রে' },
    crop: { en: 'Any crop', bn: 'যেকোনো ফসল' },
    icon: 'sanitizer',
    intents: ['spray', 'স্প্রে', 'pesticide', 'কীটনাশক', 'বালাইনাশক', 'insecticide', 'fungicide', 'ছত্রাকনাশক'],
  },
  {
    id: 'irrigate-rabi',
    label: { en: 'Irrigate my rabi crop now', bn: 'এখন রবি ফসলে সেচ' },
    short: { en: 'Irrigate', bn: 'সেচ' },
    crop: { en: 'Wheat / maize / vegetables', bn: 'গম / ভুট্টা / সবজি' },
    icon: 'water_drop',
    intents: ['irrigate', 'irrigation', 'সেচ', 'পানি দেব', 'water the', 'pump'],
  },
  {
    id: 'boro-continuous-flood',
    label: { en: 'Keep Boro field flooded all the time', bn: 'বোরো জমিতে সবসময় পানি ধরে রাখা' },
    short: { en: 'Boro flooding', bn: 'বোরোতে পানি' },
    crop: { en: 'Boro rice', bn: 'বোরো ধান' },
    icon: 'waves',
    intents: ['flood', 'standing water', 'দাঁড়ানো পানি', 'পানি ধরে', 'awd', 'boro irrigation', 'বোরোতে সেচ'],
  },
  {
    id: 'plan-boro-season',
    label: { en: 'Grow Boro rice this dry season', bn: 'এই শুকনো মৌসুমে বোরো চাষ' },
    short: { en: 'Plan Boro', bn: 'বোরো পরিকল্পনা' },
    crop: { en: 'Boro rice', bn: 'বোরো ধান' },
    icon: 'grass',
    intents: ['boro', 'বোরো', 'dry season rice', 'শুকনো মৌসুমে ধান', 'groundwater', 'ভূগর্ভস্থ'],
  },
  {
    id: 'transplant-long-aman',
    label: { en: 'Transplant long-duration Aman (e.g. Swarna)', bn: 'দীর্ঘমেয়াদি আমন রোপণ (যেমন স্বর্ণা)' },
    short: { en: 'Long Aman', bn: 'দীর্ঘ আমন' },
    crop: { en: 'Aman rice', bn: 'আমন ধান' },
    icon: 'eco',
    intents: ['aman', 'আমন', 'swarna', 'স্বর্ণা', 'transplant', 'রোপণ', 'চারা'],
  },
  {
    id: 'sow-wheat',
    label: { en: 'Sow wheat now', bn: 'এখন গম বপন' },
    short: { en: 'Sow wheat', bn: 'গম বপন' },
    crop: { en: 'Wheat', bn: 'গম' },
    icon: 'agriculture',
    intents: ['wheat', 'গম', 'sow', 'বপন', 'বুনব', 'বোনা'],
  },
  {
    id: 'burn-residue',
    label: { en: 'Burn rice straw to clear the field', bn: 'জমি পরিষ্কারে খড় পোড়ানো' },
    short: { en: 'Burn straw', bn: 'খড় পোড়ানো' },
    crop: { en: 'After rice harvest', bn: 'ধান কাটার পর' },
    icon: 'local_fire_department',
    intents: ['burn', 'পোড়া', 'আগুন', 'straw', 'খড়', 'residue', 'নাড়া'],
  },
];

export function getAction(id: string): ActionDefinition | undefined {
  return ACTIONS.find((a) => a.id === id);
}

export function isActionId(id: unknown): id is ActionId {
  return typeof id === 'string' && ACTIONS.some((a) => a.id === id);
}

/** Pick the action a free-text question is most likely about. */
export function detectAction(question: string): ActionId | null {
  const q = question.toLowerCase();
  // Longer matched phrases win, so 'বোরোতে সেচ' beats the generic 'সেচ'.
  let best: { id: ActionId; score: number } | null = null;
  for (const a of ACTIONS) {
    const score = a.intents
      .filter((w) => q.includes(w.toLowerCase()))
      .reduce((s, w) => s + w.length, 0);
    if (score > 0 && (!best || score > best.score)) best = { id: a.id, score };
  }
  return best?.id ?? null;
}
