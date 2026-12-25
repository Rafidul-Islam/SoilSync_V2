import type { KnowledgeChunk } from '../types.js';

/**
 * Knowledge pack v2 additions — crops, calendars and climate risks for the
 * Barind season planner and the proactive advisory engine. Same rules as
 * pack.ts: paraphrase, keep numbers as the source states them, link a public
 * source, and stay `review: 'team'` until an agronomist signs off.
 */
export const CROP_CHUNKS: KnowledgeChunk[] = [
  // ── Water: how thirsty each crop is ──────────────────────────────────────────
  {
    id: 'irrigation-need-by-crop',
    title: {
      en: 'Boro needs about twice the irrigation of wheat, maize or potato',
      bn: 'গম, ভুট্টা বা আলুর চেয়ে বোরোতে প্রায় দ্বিগুণ সেচ লাগে',
    },
    text: {
      en: 'A daily soil-water-balance study of nine crops in Bangladesh (1985–2010) put the average net irrigation requirement of Boro rice at 676 mm. Boro needs roughly twice the irrigation of wheat, maize, potato, tomato and sunflower, three times that of pulses and five to six times that of oilseeds.',
      bn: 'বাংলাদেশের নয়টি ফসলের দৈনিক মাটি-পানি হিসাবের এক গবেষণায় (১৯৮৫–২০১০) বোরো ধানের গড় নিট সেচ চাহিদা ৬৭৬ মিমি পাওয়া গেছে। গম, ভুট্টা, আলু, টমেটো ও সূর্যমুখীর চেয়ে বোরোতে প্রায় দ্বিগুণ, ডালের চেয়ে তিনগুণ আর তেলবীজের চেয়ে পাঁচ-ছয়গুণ সেচ লাগে।',
    },
    keywords: ['irrigation', 'সেচ', 'water', 'পানি', 'boro', 'বোরো', 'wheat', 'গম', 'maize', 'ভুট্টা', 'potato', 'আলু', 'pulse', 'ডাল', 'oilseed', 'তেলবীজ', 'mm', 'মিমি'],
    topics: ['irrigation', 'water', 'rotation', 'boro'],
    source: {
      org: 'Irrigation Science (Springer)',
      title: 'Net irrigation requirements of nine crops in Bangladesh, historical and future climate',
      url: 'https://link.springer.com/doi/10.1007/s00271-014-0451-3',
      year: 2015,
    },
    review: 'team',
  },

  {
    id: 'boro-farmer-practice-water',
    title: {
      en: 'Farmers’ continuous flooding used 1,334 mm; AWD saved about 30%',
      bn: 'কৃষকের সবসময় পানি রাখার পদ্ধতিতে ১,৩৩৪ মিমি লেগেছে; AWD-তে প্রায় ৩০% বেঁচেছে',
    },
    text: {
      en: 'In a BAU trial with an electrified tube well, Boro grown the farmers’ way under continuous standing water used 1,334 mm of irrigation water. Alternate wetting and drying, irrigation at saturation and 2–5 cm standing water saved about 30%, 20% and a smaller share respectively.',
      bn: 'বিদ্যুৎচালিত নলকূপে BAU-এর এক পরীক্ষায় কৃষকের প্রচলিত পদ্ধতিতে (সবসময় দাঁড়ানো পানি) বোরোতে ১,৩৩৪ মিমি সেচের পানি লেগেছে। পর্যায়ক্রমে ভেজানো-শুকানো (AWD) প্রায় ৩০%, মাটি ভেজা রেখে সেচ প্রায় ২০% পানি বাঁচিয়েছে।',
    },
    keywords: ['awd', 'boro', 'বোরো', 'irrigation', 'সেচ', 'tube well', 'নলকূপ', 'standing water', 'দাঁড়ানো পানি', '1334', 'water saving', 'পানি সাশ্রয়'],
    topics: ['irrigation', 'boro', 'water'],
    source: {
      org: 'J. Bangladesh Agril. Univ. (BAU, BINA)',
      title: 'Impact of tubewell electrification and water management practices on Boro rice',
      url: 'https://ageconsearch.umn.edu/record/276313/files/bangladesh-ag-uni-0015.pdf',
      year: 2003,
    },
    review: 'team',
  },

  // ── Aman ────────────────────────────────────────────────────────────────────
  {
    id: 'brri71-short-drought',
    title: {
      en: 'BRRI dhan71: 115-day, drought-tolerant Aman',
      bn: 'ব্রি ধান৭১: ১১৫ দিনের খরা সহনশীল আমন',
    },
    text: {
      en: 'BRRI dhan71 is a drought-tolerant T. Aman variety with a growth duration of about 115 days. Because it needs fewer inputs and matures early, farmers can follow it with mustard, barley, potato or vegetables. A Rangpur trial found its best yield when transplanted on 25 July.',
      bn: 'ব্রি ধান৭১ খরা সহনশীল রোপা আমন জাত, জীবনকাল প্রায় ১১৫ দিন। কম উপকরণ লাগে ও আগে পাকে বলে এরপর সরিষা, যব, আলু বা সবজি করা যায়। রংপুরের এক পরীক্ষায় ২৫ জুলাই রোপণ করলে সবচেয়ে বেশি ফলন হয়েছে।',
    },
    keywords: ['brri dhan71', 'ব্রি ধান৭১', 'aman', 'আমন', 'drought', 'খরা', '115', 'transplant', 'রোপণ', 'july', 'জুলাই'],
    topics: ['aman', 'variety', 'drought', 'timing'],
    source: {
      org: 'Int. J. Plant & Soil Science (BRRI)',
      title: 'Early maturing drought tolerant rice variety BRRI dhan71',
      url: 'https://www.sciencegate.app/document/10.9734/ijpss/2020/v32i1230347',
      year: 2020,
    },
    review: 'team',
  },
  {
    id: 'aman-mustard-boro-pattern',
    title: {
      en: 'Short Aman frees an 80–86 day gap for mustard',
      bn: 'স্বল্পমেয়াদি আমনের পর সরিষার জন্য ৮০–৮৬ দিন ফাঁকা থাকে',
    },
    text: {
      en: 'After T. Aman harvest and before Boro transplanting the land usually stays fallow for about 80–86 days. BARI trials in the north-west found that the pattern T. Aman (BRRI dhan71) – mustard (BARI Sarisha-14) – Boro can be grown profitably in place of Aman – fallow – Boro.',
      bn: 'রোপা আমন কাটার পর আর বোরো রোপণের আগে জমি সাধারণত প্রায় ৮০–৮৬ দিন পতিত থাকে। উত্তর-পশ্চিমে BARI-র পরীক্ষায় দেখা গেছে, আমন–পতিত–বোরোর বদলে রোপা আমন (ব্রি ধান৭১) – সরিষা (বারি সরিষা-১৪) – বোরো লাভজনকভাবে করা যায়।',
    },
    keywords: ['pattern', 'ফসল বিন্যাস', 'cropping', 'fallow', 'পতিত', 'mustard', 'সরিষা', 'aman', 'আমন', 'boro', 'বোরো', 'rotation', 'চক্র'],
    topics: ['rotation', 'aman', 'oilseed', 'boro'],
    source: {
      org: 'Bangladesh J. Agricultural Research (BARI OFRD)',
      title: 'Improved cropping pattern T. Aman – mustard – Boro in the north-west',
      url: 'https://banglajol.info/index.php/BJAR/article/view/92406/59590',
    },
    review: 'team',
  },

  // ── Boro ────────────────────────────────────────────────────────────────────
  {
    id: 'boro-seedbed-cold',
    title: {
      en: 'Protect Boro seedbeds from cold waves',
      bn: 'শৈত্যপ্রবাহে বোরো বীজতলা রক্ষা করুন',
    },
    text: {
      en: 'During cold waves DAE advises covering Boro seedbeds with transparent polythene from evening to morning (day and night if the cold lasts long, with both sides partly open), keeping 3–5 cm of water in the bed and replacing it each morning, and shaking dew off seedlings. A Kurigram DAE official warned that below 13 °C seedling leaves can turn yellow.',
      bn: 'শৈত্যপ্রবাহে DAE পরামর্শ দেয়: সন্ধ্যা থেকে সকাল পর্যন্ত বোরো বীজতলা স্বচ্ছ পলিথিনে ঢাকুন (ঠান্ডা দীর্ঘ হলে দিনরাত, দুই পাশ আংশিক খোলা রেখে), বীজতলায় ৩–৫ সেমি পানি রাখুন ও প্রতিদিন সকালে বদলান, আর চারার শিশির ঝেড়ে দিন। কুড়িগ্রামের এক DAE কর্মকর্তা জানান, ১৩°সে-এর নিচে চারার পাতা হলুদ হতে পারে।',
    },
    keywords: ['cold', 'ঠান্ডা', 'শীত', 'শৈত্যপ্রবাহ', 'seedbed', 'বীজতলা', 'polythene', 'পলিথিন', 'boro', 'বোরো', 'fog', 'কুয়াশা', '13'],
    topics: ['boro', 'cold', 'seedbed'],
    source: {
      org: 'DAE / BAMIS special agromet advisory',
      title: 'Special agro-meteorological advisory for cold wave (Rajshahi, Naogaon, Chapainawabganj …)',
      url: 'https://www.bamis.gov.bd/res/pages/2021/02/02/23793.pdf',
      year: 2021,
    },
    review: 'team',
  },

  // ── Wheat & maize ───────────────────────────────────────────────────────────
  {
    id: 'maize-sowing-window',
    title: {
      en: 'Rabi maize: sow in November; three irrigations in High Barind',
      bn: 'রবি ভুট্টা: নভেম্বরে বুনুন; উঁচু বরেন্দ্রে তিনটি সেচ',
    },
    text: {
      en: 'A BARI study found the optimum rabi maize sowing window was 5 November to 5 December in Rangpur and 5–20 November in Jashore. In BARI seeder trials in Rajshahi (High Barind, clay loam, drought prone) maize was planted on 10–15 November with three irrigations. BAMIS crop calendars give rabi maize a duration of about 112 days.',
      bn: 'BARI-র গবেষণায় রবি ভুট্টা বোনার সেরা সময় রংপুরে ৫ নভেম্বর–৫ ডিসেম্বর আর যশোরে ৫–২০ নভেম্বর পাওয়া গেছে। রাজশাহীতে (উঁচু বরেন্দ্র, এঁটেল দোআঁশ, খরাপ্রবণ) BARI সিডারের পরীক্ষায় ১০–১৫ নভেম্বর ভুট্টা বোনা হয়েছে, তিনটি সেচ দিয়ে। BAMIS ফসল-আবহাওয়া পঞ্জিকায় রবি ভুট্টার জীবনকাল প্রায় ১১২ দিন।',
    },
    keywords: ['maize', 'ভুট্টা', 'sowing', 'বপন', 'november', 'নভেম্বর', 'irrigation', 'সেচ', 'rajshahi', 'রাজশাহী'],
    topics: ['maize', 'rabi', 'timing', 'irrigation'],
    source: {
      org: 'Agronomy (MDPI) · BJAR (BARI)',
      title: 'Optimum sowing window for hybrid maize in northern Bangladesh',
      url: 'https://doaj.org/article/d9215333a8c44678bc7d5a1adb36b8bb',
      year: 2021,
    },
    review: 'team',
  },

  {
    id: 'maize-three-irrigations',
    title: {
      en: 'Hybrid maize: three irrigations at 25, 50 and 75 days',
      bn: 'হাইব্রিড ভুট্টা: ২৫, ৫০ ও ৭৫ দিনে তিনটি সেচ',
    },
    text: {
      en: 'A Bangladesh Agronomy Journal trial compared two, three and four irrigations for hybrid maize and found three irrigations at 25, 50 and 75 days after sowing the suitable combination for grain yield and economic return with BARI Hybrid Maize-5.',
      bn: 'বাংলাদেশ অ্যাগ্রোনমি জার্নালের এক পরীক্ষায় হাইব্রিড ভুট্টায় দুই, তিন ও চার সেচ তুলনা করা হয়; বারি হাইব্রিড ভুট্টা-৫-এ বোনার ২৫, ৫০ ও ৭৫ দিন পর তিনটি সেচ ফলন ও লাভের দিক থেকে উপযুক্ত পাওয়া গেছে।',
    },
    keywords: ['maize', 'ভুট্টা', 'irrigation', 'সেচ', 'three', 'তিনটি', '25', '50', '75', 'schedule', 'সূচি'],
    topics: ['maize', 'irrigation', 'rabi'],
    source: {
      org: 'Bangladesh Agronomy Journal',
      title: 'Performance of hybrid maize varieties as influenced by irrigation levels',
      url: 'https://doi.org/10.3329/baj.v18i2.28900',
      year: 2015,
    },
    review: 'team',
  },

  // ── Pulses ──────────────────────────────────────────────────────────────────
  {
    id: 'lentil-early-sowing-yield',
    title: {
      en: 'Early-November lentil after short rice yields more',
      bn: 'স্বল্পমেয়াদি ধানের পর নভেম্বরের শুরুতে বোনা মসুরে ফলন বেশি',
    },
    text: {
      en: 'A 2023 study compared lentil sown early after short-duration kharif rice with lentil sown late after long-duration rice. Early-November sowing yielded 4.8% more than late-November sowing, and short-duration varieties with no-tillage finished their life cycle in about 96–99 days.',
      bn: '২০২৩ সালের এক গবেষণায় স্বল্পমেয়াদি ধানের পর আগে বোনা আর দীর্ঘমেয়াদি ধানের পর দেরিতে বোনা মসুর তুলনা করা হয়। নভেম্বরের শুরুতে বোনা মসুর নভেম্বরের শেষে বোনার চেয়ে ৪.৮% বেশি ফলন দিয়েছে, আর চাষ ছাড়া স্বল্পমেয়াদি জাত প্রায় ৯৬–৯৯ দিনে জীবনচক্র শেষ করেছে।',
    },
    keywords: ['lentil', 'মসুর', 'early sowing', 'আগাম বপন', 'short duration rice', 'স্বল্পমেয়াদি ধান', 'no-till', 'yield', 'ফলন'],
    topics: ['lentil', 'pulse', 'rotation', 'timing'],
    source: {
      org: 'AGRIS (FAO)',
      title: 'Growth, nodulation, yield and economics of lentil as influenced by sowing time, tillage and management',
      url: 'https://agris.fao.org/search/en/records/67597966c7a957febdf82387',
      year: 2023,
    },
    review: 'team',
  },
  {
    id: 'lentil-sowing-window',
    title: {
      en: 'Lentil: sow from late October to mid November',
      bn: 'মসুর: অক্টোবরের শেষ থেকে নভেম্বরের মাঝামাঝি বুনুন',
    },
    text: {
      en: 'BINA gives the last week of October to the second week of November as the best lentil sowing time; late sowing lowers yield. BARI Masur-8 (released 2015) matures in 115–120 days, tolerates stemphylium blight and can still be sown up to the first week of December after long-duration rice.',
      bn: 'BINA-র মতে অক্টোবরের শেষ সপ্তাহ থেকে নভেম্বরের দ্বিতীয় সপ্তাহ মসুর বোনার সেরা সময়; দেরিতে বুনলে ফলন কমে। বারি মসুর-৮ (২০১৫) ১১৫–১২০ দিনে পাকে, স্টেমফাইলিয়াম ব্লাইট সহ্য করে, আর দীর্ঘমেয়াদি ধানের পর ডিসেম্বরের প্রথম সপ্তাহ পর্যন্তও বোনা যায়।',
    },
    keywords: ['lentil', 'মসুর', 'masur', 'বারি মসুর-৮', 'sowing', 'বপন', 'november', 'নভেম্বর', 'pulse', 'ডাল', 'legume'],
    topics: ['lentil', 'pulse', 'rabi', 'timing', 'variety'],
    source: {
      org: 'BINA · J. Plant Registrations (BARI/ICARDA)',
      title: '‘BARI Masur-8’: a high-yielding and biofortified lentil cultivar',
      url: 'https://repo.mel.cgiar.org/items/2a84853a-e525-4533-b568-53ba48795b9e',
      year: 2022,
    },
    review: 'team',
  },
  {
    id: 'chickpea-barind-residual',
    title: {
      en: 'Chickpea grows on leftover moisture after Aman in High Barind',
      bn: 'উঁচু বরেন্দ্রে আমনের পর জমির অবশিষ্ট রসে ছোলা হয়',
    },
    text: {
      en: 'Much of the High Barind is left fallow after rainfed Aman because the soil dries hard. Chickpea can be grown without irrigation on residual soil moisture and winter rain if sown soon after the rice harvest. In on-farm trials, soaking seed in water overnight before sowing (seed priming) raised yield by 47% and halved the risk of crop failure.',
      bn: 'বৃষ্টিনির্ভর আমনের পর উঁচু বরেন্দ্রের অনেক জমি পতিত থাকে, কারণ মাটি শুকিয়ে শক্ত হয়ে যায়। ধান কাটার পরপরই বুনলে মাটির অবশিষ্ট রস ও শীতের বৃষ্টিতে সেচ ছাড়াই ছোলা হয়। মাঠ পরীক্ষায় বোনার আগে বীজ সারারাত পানিতে ভিজিয়ে রাখলে (বীজ প্রাইমিং) ফলন ৪৭% বেড়েছে এবং ফসল নষ্টের ঝুঁকি অর্ধেক হয়েছে।',
    },
    keywords: ['chickpea', 'ছোলা', 'residual moisture', 'রস', 'fallow', 'পতিত', 'priming', 'প্রাইমিং', 'ভিজিয়ে', 'barind', 'বরেন্দ্র', 'rainfed', 'বৃষ্টিনির্ভর'],
    topics: ['chickpea', 'pulse', 'rabi', 'barind', 'drought'],
    source: {
      org: 'DFID / ICRISAT / BARI',
      title: 'Promotion of chickpea following rainfed rice in the Barind area — final technical report',
      url: 'https://www.gov.uk/research-for-development-outputs/promotion-of-chickpea-following-rainfed-rice-in-the-barind-area-of-bangladesh-final-technical-report',
    },
    review: 'team',
  },
  {
    id: 'chickpea-sowing-window',
    title: {
      en: 'Chickpea in High Barind: sow 30 November – 10 December',
      bn: 'উঁচু বরেন্দ্রে ছোলা: ৩০ নভেম্বর – ১০ ডিসেম্বর বুনুন',
    },
    text: {
      en: 'Three seasons of trials in the High Barind (sowing 22 November – 22 December, one-pass minimum tillage) found the preferred chickpea sowing time to be 30 November to 10 December, to reduce the risk of terminal heat and drought during pod formation and filling.',
      bn: 'উঁচু বরেন্দ্রে তিন মৌসুমের পরীক্ষায় (২২ নভেম্বর – ২২ ডিসেম্বর বপন, এক চাষে) ছোলা বোনার পছন্দের সময় পাওয়া গেছে ৩০ নভেম্বর থেকে ১০ ডিসেম্বর, যাতে ফল ধরা ও দানা পুষ্টের সময় শেষ মৌসুমের গরম ও খরার ঝুঁকি কম থাকে।',
    },
    keywords: ['chickpea', 'ছোলা', 'sowing', 'বপন', 'december', 'ডিসেম্বর', 'heat', 'গরম', 'barind', 'বরেন্দ্র'],
    topics: ['chickpea', 'pulse', 'rabi', 'timing', 'heat'],
    source: {
      org: 'Crop & Pasture Science (CSIRO / Murdoch)',
      title: 'Optimum time of sowing for rainfed winter chickpea, north-west Bangladesh',
      url: 'https://researchportal.murdoch.edu.au/esploro/outputs/journalArticle/Optimum-time-of-sowing-for-rainfed/991005543100807891',
      year: 2014,
    },
    review: 'team',
  },
  {
    id: 'mungbean-summer',
    title: {
      en: 'Summer mungbean: BARI Mung-6, about 60 days, sown in March',
      bn: 'গ্রীষ্মকালীন মুগ: বারি মুগ-৬, প্রায় ৬০ দিন, মার্চে বপন',
    },
    text: {
      en: 'BARI Mung-6 matured earliest among summer mungbean cultivars tested, in about 60 days, which fits existing cropping patterns. In a 2009–2015 study at Ishurdi its average yield was highest when sown on 25 March; a Madaripur trial found 10 March best. Mungbean is a legume and adds nitrogen to the soil.',
      bn: 'পরীক্ষিত গ্রীষ্মকালীন মুগের মধ্যে বারি মুগ-৬ সবচেয়ে আগে, প্রায় ৬০ দিনে পেকেছে, তাই প্রচলিত ফসল বিন্যাসে মানায়। ঈশ্বরদীতে ২০০৯–২০১৫ গবেষণায় ২৫ মার্চ বুনলে গড় ফলন সবচেয়ে বেশি হয়েছে; মাদারীপুরের এক পরীক্ষায় ১০ মার্চ সেরা ছিল। মুগ ডাল ফসল, মাটিতে নাইট্রোজেন যোগ করে।',
    },
    keywords: ['mungbean', 'মুগ', 'bari mung-6', 'বারি মুগ-৬', 'summer', 'গ্রীষ্ম', 'march', 'মার্চ', 'legume', 'ডাল', 'nitrogen'],
    topics: ['mungbean', 'pulse', 'kharif1', 'timing', 'soil'],
    source: {
      org: 'Bull. Inst. Tropical Agriculture, Kyushu Univ. (BARI Ishurdi)',
      title: 'Assessing agro-climatological model of summer mungbean',
      url: 'https://www.jstage.jst.go.jp/article/bita/42/0/42_13/_article/-char/en',
      year: 2019,
    },
    review: 'team',
  },

  // ── Oilseed ─────────────────────────────────────────────────────────────────
  {
    id: 'mustard-sarisha14',
    title: {
      en: 'BARI Sarisha-14: 75–80 day mustard between two rice crops',
      bn: 'বারি সরিষা-১৪: দুই ধানের মাঝে ৭৫–৮০ দিনের সরিষা',
    },
    text: {
      en: 'BARI Sarisha-14 is a short-duration mustard that matures in about 75–80 days with a seed yield of about 1.4–1.6 t/ha, so it fits in the fallow gap between T. Aman and Boro rice on high and medium-high land. BARI promotes it as an interim crop on that fallow land.',
      bn: 'বারি সরিষা-১৪ স্বল্পমেয়াদি সরিষা, প্রায় ৭৫–৮০ দিনে পাকে, হেক্টরে প্রায় ১.৪–১.৬ টন বীজ দেয়, তাই উঁচু ও মাঝারি উঁচু জমিতে রোপা আমন ও বোরোর মাঝের পতিত সময়ে মানায়। BARI এটিকে ওই পতিত জমির মধ্যবর্তী ফসল হিসেবে প্রচার করছে।',
    },
    keywords: ['mustard', 'সরিষা', 'bari sarisha-14', 'বারি সরিষা-১৪', 'oilseed', 'তেল', 'short duration', 'স্বল্পমেয়াদি', '75', 'fallow', 'পতিত'],
    topics: ['mustard', 'oilseed', 'rabi', 'variety', 'rotation'],
    source: {
      org: 'Bangladesh Agronomy Journal · BSS (BARI)',
      title: 'Nutrient requirement of short-duration mustard BARI Sarisha-14',
      url: 'https://banglajol.info/index.php/BAJ/article/view/47641/34415',
    },
    review: 'team',
  },

  // ── Vegetables ──────────────────────────────────────────────────────────────
  {
    id: 'potato-planting-window',
    title: {
      en: 'Potato: plant late October to mid November',
      bn: 'আলু: অক্টোবরের শেষ থেকে নভেম্বরের মাঝামাঝি লাগান',
    },
    text: {
      en: 'In Bangladesh potato is usually planted between late October and mid November and harvested from January to March; planting in late October or early November catches the cool, dry winter needed for tuber growth. BAMIS crop calendars use a 105-day duration, and a Rangpur study found 7 November planting the most economic.',
      bn: 'বাংলাদেশে আলু সাধারণত অক্টোবরের শেষ থেকে নভেম্বরের মাঝামাঝি লাগানো হয়, তোলা হয় জানুয়ারি থেকে মার্চে; অক্টোবরের শেষ বা নভেম্বরের শুরুতে লাগালে কন্দ বাড়ার জন্য দরকারি ঠান্ডা ও শুকনো শীত পাওয়া যায়। BAMIS পঞ্জিকায় জীবনকাল ১০৫ দিন, আর রংপুরের গবেষণায় ৭ নভেম্বর লাগানো সবচেয়ে লাভজনক পাওয়া গেছে।',
    },
    keywords: ['potato', 'আলু', 'planting', 'লাগানো', 'november', 'নভেম্বর', 'october', 'অক্টোবর', '105'],
    topics: ['potato', 'vegetable', 'rabi', 'timing'],
    source: {
      org: 'Daily Asian Age (BARI scientist) · J. Bangladesh Agril. Univ.',
      title: 'Advances in potato production technologies in Bangladesh',
      url: 'https://dailyasianage.com/news/347127/advances-in-potato-production-technologies-in-bangladesh-with-emphasis-on-seed-systems-water-management-and-late-blight-management',
      year: 2026,
    },
    review: 'team',
  },
  {
    id: 'potato-late-blight-fog',
    title: {
      en: 'Fog and no sun for 3 days raise late-blight risk',
      bn: 'টানা ৩ দিন রোদ না থাকলে লেট ব্লাইটের ঝুঁকি বাড়ে',
    },
    text: {
      en: 'Agriculture officials warned that if there is no sunlight for three consecutive days, potato fields may develop late blight, which can kill plants. Cold, humid weather around 16–20 °C favours the disease, and dense fog, low sunlight and cold drove the severe 2017 outbreak in northern Bangladesh, including Rajshahi division.',
      bn: 'কৃষি কর্মকর্তারা সতর্ক করেছেন, টানা তিন দিন রোদ না থাকলে আলুক্ষেতে লেট ব্লাইট হতে পারে, যা গাছ মেরে ফেলে। প্রায় ১৬–২০°সে-এর ঠান্ডা, স্যাঁতসেঁতে আবহাওয়ায় রোগটি ছড়ায়; ঘন কুয়াশা, কম রোদ ও ঠান্ডার কারণে ২০১৭ সালে রাজশাহী বিভাগসহ উত্তরাঞ্চলে ভয়াবহ আক্রমণ হয়েছিল।',
    },
    keywords: ['late blight', 'লেট ব্লাইট', 'মড়ক', 'potato', 'আলু', 'tomato', 'টমেটো', 'fog', 'কুয়াশা', 'sun', 'রোদ', 'cold', 'ঠান্ডা', 'fungicide'],
    topics: ['potato', 'vegetable', 'disease', 'cold'],
    source: {
      org: 'The Business Standard · Michigan State Univ. (Feed the Future)',
      title: 'Intense cold, dense fog threaten Boro seedbeds and potato crops',
      url: 'https://www.tbsnews.net/node/1322221',
    },
    review: 'team',
  },
  {
    id: 'tomato-planting-heat',
    title: {
      en: 'Winter tomato: plant early November; heat stops fruit set',
      bn: 'শীতের টমেটো: নভেম্বরের শুরুতে লাগান; গরমে ফল ধরে না',
    },
    text: {
      en: 'Early November is described as the best time to plant tomato in Bangladesh, where production is concentrated in winter. Day temperatures above 32 °C with nights above 21 °C limit fruit set by causing flowers or young fruit to drop, so late plantings that flower in the hot season lose yield.',
      bn: 'বাংলাদেশে টমেটো মূলত শীতকালে হয়, আর নভেম্বরের শুরুকে লাগানোর সেরা সময় বলা হয়। দিনের তাপমাত্রা ৩২°সে-এর বেশি আর রাতের ২১°সে-এর বেশি হলে ফুল বা কচি ফল ঝরে যায়, ফল কম ধরে; তাই দেরিতে লাগিয়ে গরমে ফুল এলে ফলন কমে।',
    },
    keywords: ['tomato', 'টমেটো', 'planting', 'লাগানো', 'november', 'নভেম্বর', 'heat', 'গরম', 'fruit set', 'ফল ধরা', '32', '21'],
    topics: ['tomato', 'vegetable', 'rabi', 'heat', 'timing'],
    source: {
      org: 'IntechOpen · Int. J. Botany (Bangladesh tomato studies)',
      title: 'Tomato production in Bangladesh — planting time and heat tolerance',
      url: 'https://scialert.net/fulltext/?doi=ijb.2010.41.46',
    },
    review: 'team',
  },
  {
    id: 'tomato-cold-northwest',
    title: {
      en: 'North-west nights below 5–6 °C hurt tomato',
      bn: 'উত্তর-পশ্চিমে রাত ৫–৬°সে-এর নিচে নামলে টমেটোর ক্ষতি',
    },
    text: {
      en: 'Tomato sets fruit well when night temperatures are about 15–20 °C. In parts of north-western Bangladesh night temperatures sometimes fall below 5–6 °C, which causes heavy tomato yield losses, so cold spells matter as much as heat.',
      bn: 'রাতের তাপমাত্রা প্রায় ১৫–২০°সে থাকলে টমেটোতে ভালো ফল ধরে। উত্তর-পশ্চিম বাংলাদেশের কিছু এলাকায় রাতের তাপমাত্রা কখনো ৫–৬°সে-এর নিচে নামে, এতে টমেটোর ফলন অনেক কমে যায়; তাই গরমের মতো শৈত্যপ্রবাহও গুরুত্বপূর্ণ।',
    },
    keywords: ['tomato', 'টমেটো', 'cold', 'ঠান্ডা', 'শৈত্যপ্রবাহ', 'night', 'রাত', 'north-west', 'উত্তর-পশ্চিম', 'fruit set', 'ফল ধরা'],
    topics: ['tomato', 'vegetable', 'cold'],
    source: {
      org: 'Bangladesh J. Agricultural Research (BARI tomato sowing-date study)',
      title: 'Performance of tomato varieties under different sowing dates',
      url: 'https://ageconsearch.umn.edu/record/305351/files/21090-Article%20Text-75591-1-10-20141202.pdf',
      year: 2014,
    },
    review: 'team',
  },
];
