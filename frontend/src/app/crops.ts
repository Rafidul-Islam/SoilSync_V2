import type { Localized } from '../types';

/** Crop ids match backend/src/crops/library.ts. */
export const CROPS: { id: string; name: Localized }[] = [
  { id: 'wheat', name: { bn: 'গম', en: 'Wheat' } },
  { id: 'boro', name: { bn: 'বোরো ধান', en: 'Boro rice' } },
  { id: 'aman-brri71', name: { bn: 'আমন (স্বল্পমেয়াদি)', en: 'Aman (short)' } },
  { id: 'aman-swarna', name: { bn: 'আমন (দীর্ঘমেয়াদি)', en: 'Aman (long)' } },
  { id: 'maize', name: { bn: 'ভুট্টা', en: 'Maize' } },
  { id: 'lentil', name: { bn: 'মসুর', en: 'Lentil' } },
  { id: 'chickpea', name: { bn: 'ছোলা', en: 'Chickpea' } },
  { id: 'mungbean', name: { bn: 'মুগ', en: 'Mung bean' } },
  { id: 'mustard', name: { bn: 'সরিষা', en: 'Mustard' } },
  { id: 'potato', name: { bn: 'আলু', en: 'Potato' } },
  { id: 'tomato', name: { bn: 'টমেটো', en: 'Tomato' } },
];
export const cropName = (id: string): Localized => CROPS.find((c) => c.id === id)?.name ?? CROPS[0].name;
