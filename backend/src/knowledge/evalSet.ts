/**
 * Retrieval evaluation set: farmer questions (English, Bangla, Banglish) and the
 * knowledge chunks a good answer must draw on. Used by `npm run eval:rag` and by
 * test/rag.test.ts so retrieval changes are measured, not guessed.
 * `crop` is the crop on the asker's field, when that changes what is relevant.
 */
export interface EvalCase {
  q: string;
  expect: string[];
  crop?: string;
}

export const EVAL_SET: EvalCase[] = [
  // urea & fertiliser
  { q: 'Should I apply urea before rain?', expect: ['urea-losses-timing'] },
  { q: 'বৃষ্টির আগে কি ইউরিয়া দেব?', expect: ['urea-losses-timing'] },
  { q: 'brishti ashbe, urea dibo?', expect: ['urea-losses-timing'] },
  { q: 'How much fertilizer for wheat per hectare?', expect: ['fert-wheat-bari'] },
  { q: 'গমে কত কেজি সার লাগে?', expect: ['fert-wheat-bari'] },
  { q: 'how much urea TSP for my field', expect: ['fert-wheat-bari'], crop: 'wheat' },
  { q: 'আমার জমিতে কত সার দেব?', expect: ['fert-mustard-barc'], crop: 'mustard' },
  { q: 'boro dhane koto sar lage', expect: ['fert-boro-brri'] },
  { q: 'Fertilizer dose for lentil', expect: ['fert-lentil-bari'] },
  { q: 'আমন ধানে সারের মাত্রা', expect: ['fert-aman-brri'] },
  { q: 'What is urea super granule deep placement?', expect: ['urea-deep-placement-usg'] },
  { q: 'Does urea cause greenhouse gas?', expect: ['urea-climate-cost'] },
  // irrigation & water
  { q: 'When should I give the first irrigation to wheat?', expect: ['irr-wheat-cri'] },
  { q: 'গমে প্রথম সেচ কখন দেব?', expect: ['irr-wheat-cri'] },
  { q: 'when to irrigate my crop', expect: ['irr-wheat-cri', 'irr-wheat-three-stages'], crop: 'wheat' },
  { q: 'shorishay kobe sech dibo', expect: ['irr-mustard-stages'] },
  { q: 'What is AWD in boro rice?', expect: ['awd-brri-15cm'] },
  { q: 'বোরো ধানে পানি কিভাবে বাঁচাবো?', expect: ['awd-brri-15cm', 'boro-farmer-practice-water'] },
  { q: 'Which crops need less water than boro?', expect: ['irrigation-need-by-crop', 'barind-low-water-crops'] },
  { q: 'Is groundwater falling in Barind?', expect: ['barind-groundwater-crisis-2025', 'barind-groundwater-tanore-rate'] },
  { q: 'maize irrigation schedule', expect: ['maize-three-irrigations'] },
  // weather risks
  { q: 'Can I spray pesticide if rain is coming?', expect: ['spray-rain-48h'] },
  { q: 'বাতাসে স্প্রে করা যাবে?', expect: ['spray-wind-drift'] },
  { q: 'heat damage to rice at flowering', expect: ['rice-heat-flowering-35c'] },
  { q: 'আলুতে কুয়াশায় রোগ', expect: ['potato-late-blight-fog'] },
  { q: 'boro seedbed cold injury', expect: ['boro-seedbed-cold'] },
  { q: 'shit e boro bijtola', expect: ['boro-seedbed-cold'] },
  // varieties & planning
  { q: 'Which Aman variety tolerates drought?', expect: ['aman-drought-brri56-57', 'brri71-short-drought'] },
  { q: 'খরা সহনশীল আমন জাত কোনটি?', expect: ['aman-drought-brri56-57', 'brri71-short-drought'] },
  { q: 'Last date to sow wheat', expect: ['wheat-sow-by-nov30'] },
  { q: 'heat tolerant wheat variety', expect: ['wheat-bari-gom33'] },
  { q: 'When to sow lentil?', expect: ['lentil-sowing-window', 'lentil-early-sowing-yield'] },
  { q: 'ছোলা চাষ বরেন্দ্রে', expect: ['chickpea-barind-residual', 'chickpea-sowing-window'] },
  { q: 'mustard variety between aman and boro', expect: ['mustard-sarisha14', 'aman-mustard-boro-pattern'] },
  // residue
  { q: 'Should I burn rice straw?', expect: ['residue-retention-yield', 'residue-soil-structure'] },
  { q: 'খড় পোড়ালে কী হয়?', expect: ['residue-retention-yield', 'residue-soil-structure'] },
  // harder: Banglish, paraphrase, and "my crop" questions that need the field context
  { q: 'amar gom e kobe pani dite hobe', expect: ['irr-wheat-cri', 'irr-wheat-three-stages'] },
  { q: 'potash gypsum koto dibo', expect: ['fert-wheat-bari'], crop: 'wheat' },
  { q: 'my crop is flowering and it is very hot', expect: ['rice-heat-flowering-35c'], crop: 'boro' },
  { q: 'Will heavy rain wash away the fertiliser I just spread?', expect: ['urea-losses-timing'] },
  { q: 'poka marar oshudh dewar age ki dekhbo', expect: ['spray-rain-48h', 'spray-wind-drift'] },
  { q: 'kuasha porle alur ki hoy', expect: ['potato-late-blight-fog'] },
  { q: 'tubewell er pani kome jacche ki korbo', expect: ['barind-groundwater-crisis-2025', 'barind-low-water-crops', 'irrigation-need-by-crop'] },
  { q: 'dhan katar por nara ki korbo', expect: ['residue-retention-yield', 'residue-soil-structure'] },
  { q: 'water saving options for my field', expect: ['awd-brri-15cm', 'boro-farmer-practice-water'], crop: 'boro' },
  { q: 'জমিতে কখন পানি দিতে হবে?', expect: ['irr-mustard-stages'], crop: 'mustard' },
  { q: 'shorishar jonno sar', expect: ['fert-mustard-barc'] },
  { q: 'what should I plant after aman to use less water', expect: ['barind-low-water-crops', 'chickpea-barind-residual', 'aman-mustard-boro-pattern', 'irrigation-need-by-crop'] },
  { q: 'nitrogen loss from fields', expect: ['urea-losses-timing', 'urea-climate-cost'] },
  { q: 'can wheat handle late season heat', expect: ['wheat-bari-gom33', 'wheat-sow-by-nov30'] },
];
