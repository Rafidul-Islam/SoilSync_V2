/**
 * Farmer vocabulary: each line is one idea in English, Bangla and Banglish
 * (Bangla typed in Latin letters, as most farmers text). If a query has any word
 * of a group, retrieval also searches for the other words of that group.
 * Words here are matched after tokenising, so write them in lower case.
 */
export const LEXICON: string[][] = [
  // crops
  ['wheat', 'গম', 'gom', 'gam'],
  ['rice', 'ধান', 'dhan', 'chal'],
  ['boro', 'বোরো', 'boro dhan'],
  ['aman', 'আমন', 'amon'],
  ['mustard', 'সরিষা', 'sorisha', 'shorisha', 'sarisha', 'shorshe', 'oilseed'],
  ['lentil', 'মসুর', 'mosur', 'masur', 'pulse', 'ডাল', 'dal'],
  ['chickpea', 'ছোলা', 'chola', 'chhola'],
  ['maize', 'ভুট্টা', 'vutta', 'bhutta', 'corn'],
  ['potato', 'আলু', 'alu', 'aloo'],
  ['tomato', 'টমেটো', 'tometo'],
  ['mungbean', 'মুগ', 'mug', 'moog'],
  // inputs
  ['fertiliser', 'fertilizer', 'সার', 'sar', 'shar', 'dose', 'মাত্রা', 'matra'],
  ['urea', 'ইউরিয়া', 'uria', 'nitrogen', 'নাইট্রোজেন'],
  ['tsp', 'টিএসপি', 'phosphate'],
  ['mop', 'এমওপি', 'potash', 'পটাশ', 'potas'],
  ['gypsum', 'জিপসাম', 'jipsam'],
  ['pesticide', 'কীটনাশক', 'oshudh', 'oshud', 'বিষ', 'bish', 'spray', 'স্প্রে', 'sprey'],
  ['pest', 'পোকা', 'poka', 'insect', 'pokamakor'],
  ['disease', 'রোগ', 'rog', 'blight', 'ধসা', 'dhosha'],
  ['seed', 'বীজ', 'bij', 'beej'],
  ['seedbed', 'বীজতলা', 'bijtola'],
  ['variety', 'জাত', 'jat'],
  // water
  ['irrigation', 'irrigate', 'সেচ', 'sech', 'pani', 'পানি', 'pump', 'পাম্প'],
  ['water', 'পানি', 'pani', 'jol', 'জল'],
  ['groundwater', 'ভূগর্ভস্থ', 'tubewell', 'নলকূপ', 'nolkup', 'deep tubewell', 'water table', 'পানির স্তর'],
  ['awd', 'alternate wetting', 'পর্যায়ক্রমে ভেজানো', 'pipe', 'পাইপ'],
  // weather
  ['rain', 'বৃষ্টি', 'brishti', 'bristi', 'borsha', 'বর্ষা', 'runoff', 'wash'],
  ['drought', 'খরা', 'khora', 'dry spell', 'শুকনো', 'shukna'],
  ['heat', 'গরম', 'gorom', 'তাপ', 'tap', 'hot', 'heatwave', 'তাপপ্রবাহ'],
  ['cold', 'শীত', 'shit', 'sheet', 'ঠান্ডা', 'thanda'],
  ['fog', 'কুয়াশা', 'kuasha', 'kuyasha'],
  ['wind', 'বাতাস', 'batash', 'বায়ু', 'drift'],
  // stages & work
  ['flowering', 'ফুল', 'ful', 'phool'],
  ['sowing', 'বপন', 'বোনা', 'bona', 'lagano', 'লাগানো', 'planting', 'plant', 'ropon', 'রোপণ'],
  ['harvest', 'কাটা', 'kata', 'ফসল কাটা'],
  ['residue', 'খড়', 'khor', 'nara', 'নাড়া', 'straw', 'stubble'],
  ['burning', 'পোড়ানো', 'porano', 'burn', 'pora'],
  ['soil', 'মাটি', 'mati'],
  ['salinity', 'লবণ', 'lobon', 'salt'],
  ['flood', 'বন্যা', 'bonna', 'jolabaddhota'],
  // rice manual (BRRI আধুনিক ধানের চাষ) vocabulary
  ['aus', 'আউশ', 'aush', 'ous'],
  ['seedling', 'চারা', 'chara', 'charar'],
  ['age', 'বয়স', 'boyos', 'boyosh', 'boyes'],
  ['transplant', 'রোপা', 'ropa', 'transplanting'],
  ['weed', 'আগাছা', 'agacha', 'aghasha', 'নিড়ানি', 'nirani', 'weeding'],
  ['hybrid', 'হাইব্রিড', 'haibrid'],
  ['zinc', 'জিঙ্ক', 'দস্তা', 'dosta'],
  ['yield', 'ফলন', 'folon', 'falan'],
  ['duration', 'জীবনকাল', 'jibonkal', 'lifespan'],
  ['spacing', 'দূরত্ব', 'durotto', 'durutto'],
  ['tiller', 'কুশি', 'kushi'],
  ['blast', 'ব্লাস্ট', 'blust'],
  ['stemborer', 'মাজরা', 'majra'],
  ['planthopper', 'গাছফড়িং', 'gachforing', 'bph'],
  ['rat', 'ইঁদুর', 'idur', 'indur', 'rodent'],
  ['threshing', 'মাড়াই', 'marai'],
  ['sterility', 'চিটা', 'chita'],
  ['organic', 'জৈব', 'joibo', 'compost', 'কম্পোস্ট', 'gobor', 'গোবর'],
  // Bangla months (farmers often give dates this way)
  ['baishakh', 'বৈশাখ', 'boishakh'],
  ['jyoishtho', 'জ্যৈষ্ঠ', 'joishtho', 'jaistha'],
  ['ashar', 'আষাঢ়', 'asar', 'asharh'],
  ['srabon', 'শ্রাবণ', 'shrabon', 'sraban'],
  ['bhadro', 'ভাদ্র', 'vadro', 'bhadra'],
  ['ashwin', 'আশ্বিন', 'ashshin', 'ashin'],
  ['kartik', 'কার্তিক', 'kartick'],
  ['agrahayan', 'অগ্রহায়ণ', 'ogrohayon', 'aghrayan'],
  ['poush', 'পৌষ', 'pous', 'paush'],
  ['magh', 'মাঘ'],
  ['falgun', 'ফাল্গুন', 'phalgun'],
  ['chaitra', 'চৈত্র', 'choitro', 'choitra'],
];

/** Lower-case word → every other word of its groups. Built once. */
export function buildLexiconIndex(tokenize: (s: string) => string[]): Map<string, Set<string>> {
  const index = new Map<string, Set<string>>();
  for (const group of LEXICON) {
    const tokens = new Set(group.flatMap((w) => tokenize(w)));
    // Only one-word entries trigger a group: "deep tubewell" must not fire on "deep".
    const triggers = new Set(group.filter((w) => !w.includes(' ')).flatMap((w) => tokenize(w)));
    for (const t of triggers) {
      const set = index.get(t) ?? new Set<string>();
      tokens.forEach((x) => set.add(x));
      index.set(t, set);
    }
  }
  return index;
}

/** Crop ids on a field → the topic word the knowledge pack uses for them. */
export function cropTopic(cropId: string): string {
  return cropId.split('-')[0];
}

/** Crop topics the BRRI rice manual covers. */
export const RICE_TOPICS = ['rice', 'boro', 'aman', 'aus'];

export const CROP_TOPICS = ['wheat', 'boro', 'aman', 'mustard', 'lentil', 'chickpea', 'maize', 'potato', 'tomato', 'mungbean'];
