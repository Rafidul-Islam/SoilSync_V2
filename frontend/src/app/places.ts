import type { Localized } from '../types';

/** Places the farmer can pick. Coordinates match data/sampleFields.ts (tested). */
export interface Place {
  id: string;
  name: Localized;
  lat: number;
  lng: number;
}

export const PLACES: Place[] = [
  { id: 'tanore', name: { en: 'Tanore, Rajshahi', bn: 'তানোর, রাজশাহী' }, lat: 24.6, lng: 88.58 },
  { id: 'godagari', name: { en: 'Godagari, Rajshahi', bn: 'গোদাগাড়ী, রাজশাহী' }, lat: 24.46, lng: 88.33 },
  { id: 'niamatpur', name: { en: 'Niamatpur, Naogaon', bn: 'নিয়ামতপুর, নওগাঁ' }, lat: 24.85, lng: 88.54 },
  { id: 'nachole', name: { en: 'Nachole, Chapainawabganj', bn: 'নাচোল, চাঁপাইনবাবগঞ্জ' }, lat: 24.72, lng: 88.42 },
];

export const getPlace = (id: string): Place => PLACES.find((p) => p.id === id) ?? PLACES[0];
