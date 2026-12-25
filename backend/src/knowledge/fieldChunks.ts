import type { KnowledgeChunk } from '../types.js';

/**
 * Knowledge pack v3 additions — fertiliser doses and irrigation timing for the
 * Fertilizer Calculator and Irrigation Scheduler. Every dose is the figure a
 * published Bangladesh paper gives as the BARC / BARI / BRRI recommended dose;
 * the paper is linked so a reviewer can check it. Stay `review: 'team'` until an
 * agronomist signs off. Soil-test-based doses replace these when available.
 */
export const FIELD_CHUNKS: KnowledgeChunk[] = [
  // ── Fertiliser doses ──────────────────────────────────────────────────────────
  {
    id: 'fert-wheat-bari',
    title: {
      en: 'Wheat: urea 220, TSP 180, MoP 50, gypsum 120 kg per hectare',
      bn: 'গম: হেক্টরে ইউরিয়া ২২০, টিএসপি ১৮০, এমওপি ৫০, জিপসাম ১২০ কেজি',
    },
    text: {
      en: 'A Sher-e-Bangla Agricultural University study lists the BARI (2014, Krishi Projukti Hatboi) wheat dose as cowdung 10 t, urea 220 kg, TSP 180 kg, MoP 50 kg and gypsum 120 kg per hectare. All TSP, MoP and gypsum and one third of the urea go in at final land preparation; the rest of the urea is top-dressed in two splits after the first and second irrigation, about 21 and 60 days after sowing.',
      bn: 'শেরেবাংলা কৃষি বিশ্ববিদ্যালয়ের এক গবেষণায় বারি (২০১৪, কৃষি প্রযুক্তি হাতবই) অনুযায়ী গমে হেক্টরে গোবর ১০ টন, ইউরিয়া ২২০ কেজি, টিএসপি ১৮০ কেজি, এমওপি ৫০ কেজি ও জিপসাম ১২০ কেজি দেওয়া হয়েছে। সব টিএসপি, এমওপি, জিপসাম আর এক-তৃতীয়াংশ ইউরিয়া শেষ চাষে; বাকি ইউরিয়া প্রথম ও দ্বিতীয় সেচের পর, বোনার প্রায় ২১ ও ৬০ দিনে, দুই কিস্তিতে উপরি প্রয়োগ।',
    },
    keywords: ['wheat', 'গম', 'fertilizer', 'fertiliser', 'সার', 'urea', 'ইউরিয়া', 'tsp', 'টিএসপি', 'mop', 'এমওপি', 'gypsum', 'জিপসাম', 'dose', 'মাত্রা', 'কত কেজি'],
    topics: ['fertilizer', 'wheat', 'rabi'],
    source: {
      org: 'Sher-e-Bangla Agricultural University (citing BARI 2014)',
      title: 'Effect of foliar application of zinc on the growth and development of wheat',
      url: 'https://saulibrary.edu.bd/daatj/public/index.php/getDownload/14-06323_11.pdf',
    },
    review: 'team',
  },
  {
    id: 'fert-boro-brri',
    title: {
      en: 'Boro rice: urea 272, TSP 90, MoP 106, gypsum 76, zinc sulphate 7.6 kg per hectare',
      bn: 'বোরো ধান: হেক্টরে ইউরিয়া ২৭২, টিএসপি ৯০, এমওপি ১০৬, জিপসাম ৭৬, জিংক সালফেট ৭.৬ কেজি',
    },
    text: {
      en: 'A paper in the journal Agriculturists gives the BRRI (2011) recommended dose for Boro rice as urea 272, TSP 90, MoP 106, gypsum 76 and zinc sulphate 7.6 kg per hectare. TSP, MoP, gypsum and zinc go in at final land preparation; urea is split, not given at once.',
      bn: 'Agriculturists জার্নালের এক প্রবন্ধে ব্রি (২০১১) অনুযায়ী বোরো ধানে হেক্টরে ইউরিয়া ২৭২, টিএসপি ৯০, এমওপি ১০৬, জিপসাম ৭৬ ও জিংক সালফেট ৭.৬ কেজি দেওয়া হয়েছে। টিএসপি, এমওপি, জিপসাম ও জিংক শেষ চাষে; ইউরিয়া একবারে নয়, কিস্তিতে।',
    },
    keywords: ['boro', 'বোরো', 'rice', 'ধান', 'fertilizer', 'সার', 'urea', 'ইউরিয়া', 'tsp', 'টিএসপি', 'mop', 'এমওপি', 'gypsum', 'জিপসাম', 'zinc', 'জিংক', 'dose', 'মাত্রা'],
    topics: ['fertilizer', 'boro'],
    source: {
      org: 'The Agriculturists (citing BRRI 2011)',
      title: 'Nutrient requirement of BRRI dhan47 in Boro season',
      url: 'https://banglajol.info/index.php/AGRIC/article/view/15236/10800',
    },
    review: 'team',
  },
  {
    id: 'fert-aman-brri',
    title: {
      en: 'T. Aman rice: urea 160, TSP 65, MoP 90, gypsum 70, zinc sulphate 10 kg per hectare',
      bn: 'রোপা আমন: হেক্টরে ইউরিয়া ১৬০, টিএসপি ৬৫, এমওপি ৯০, জিপসাম ৭০, জিংক সালফেট ১০ কেজি',
    },
    text: {
      en: 'A Bangladesh Agricultural University trial with BRRI dhan70–73 used the recommended dose of urea 160, TSP 65, MoP 90, gypsum 70 and zinc sulphate 10 kg per hectare for transplanted Aman rice.',
      bn: 'ব্রি ধান৭০–৭৩ নিয়ে বাংলাদেশ কৃষি বিশ্ববিদ্যালয়ের এক পরীক্ষায় রোপা আমনে হেক্টরে ইউরিয়া ১৬০, টিএসপি ৬৫, এমওপি ৯০, জিপসাম ৭০ ও জিংক সালফেট ১০ কেজি সুপারিশকৃত মাত্রা হিসেবে দেওয়া হয়েছে।',
    },
    keywords: ['aman', 'আমন', 'rice', 'ধান', 'fertilizer', 'সার', 'urea', 'ইউরিয়া', 'dose', 'মাত্রা', 'brri dhan71', 'ব্রি ধান৭১'],
    topics: ['fertilizer', 'aman'],
    source: {
      org: 'Fundamental and Applied Agriculture (BAU)',
      title: 'Influence of plant nutrient management on the yield performance of transplant Aman rice',
      url: 'https://agris.fao.org/search/fr/records/65eadef8e40cd00f2527b69f',
      year: 2018,
    },
    review: 'team',
  },
  {
    id: 'fert-mustard-barc',
    title: {
      en: 'Mustard: urea 240, TSP 160, MoP 80, gypsum 140 kg per hectare',
      bn: 'সরিষা: হেক্টরে ইউরিয়া ২৪০, টিএসপি ১৬০, এমওপি ৮০, জিপসাম ১৪০ কেজি',
    },
    text: {
      en: 'A Sher-e-Bangla Agricultural University study with BARI Sarisha-9, 14 and 15 used the BARC recommended dose of urea 240, TSP 160, MoP 80 and gypsum 140 kg per hectare. A Bangladesh Agronomy Journal trial with BARI Sarisha-14 put half the nitrogen in at land preparation and top-dressed the other half at flowering, about 25 days after sowing.',
      bn: 'বারি সরিষা-৯, ১৪ ও ১৫ নিয়ে শেরেবাংলা কৃষি বিশ্ববিদ্যালয়ের গবেষণায় বিএআরসি সুপারিশ অনুযায়ী হেক্টরে ইউরিয়া ২৪০, টিএসপি ১৬০, এমওপি ৮০ ও জিপসাম ১৪০ কেজি দেওয়া হয়েছে। বারি সরিষা-১৪ নিয়ে এক পরীক্ষায় অর্ধেক নাইট্রোজেন জমি তৈরির সময় আর বাকি অর্ধেক ফুল আসার সময় (বোনার প্রায় ২৫ দিনে) উপরি প্রয়োগ করা হয়েছে।',
    },
    keywords: ['mustard', 'সরিষা', 'fertilizer', 'সার', 'urea', 'ইউরিয়া', 'tsp', 'টিএসপি', 'gypsum', 'জিপসাম', 'dose', 'মাত্রা', 'flowering', 'ফুল'],
    topics: ['fertilizer', 'mustard', 'oilseed'],
    source: {
      org: 'Sher-e-Bangla Agricultural University (citing BARC)',
      title: 'Effect of fertilizer levels on growth and yield of mustard varieties',
      url: 'https://archive.saulibrary.edu.bd/handle/123456789/4918',
    },
    review: 'team',
  },
  {
    id: 'fert-lentil-bari',
    title: {
      en: 'Lentil: urea 45, TSP 90, MoP 40, gypsum 55 kg per hectare, all at sowing',
      bn: 'মসুর: হেক্টরে ইউরিয়া ৪৫, টিএসপি ৯০, এমওপি ৪০, জিপসাম ৫৫ কেজি, সব বোনার সময়',
    },
    text: {
      en: 'A Bangladesh Agronomy Journal trial with BARI Masur-8 used the recommended basal dose of urea 45, TSP 90, MoP 40 and gypsum 55 kg per hectare, all applied at final land preparation. Lentil fixes its own nitrogen, so it needs far less urea than cereals.',
      bn: 'বারি মসুর-৮ নিয়ে বাংলাদেশ অ্যাগ্রোনমি জার্নালের এক পরীক্ষায় হেক্টরে ইউরিয়া ৪৫, টিএসপি ৯০, এমওপি ৪০ ও জিপসাম ৫৫ কেজি সুপারিশকৃত মাত্রা হিসেবে সবই শেষ চাষে দেওয়া হয়েছে। মসুর নিজে নাইট্রোজেন ধরে, তাই দানাশস্যের চেয়ে অনেক কম ইউরিয়া লাগে।',
    },
    keywords: ['lentil', 'মসুর', 'pulse', 'ডাল', 'fertilizer', 'সার', 'urea', 'ইউরিয়া', 'tsp', 'টিএসপি', 'dose', 'মাত্রা'],
    topics: ['fertilizer', 'lentil', 'pulse'],
    source: {
      org: 'Bangladesh Agronomy Journal',
      title: 'Micronutrient management in lentil (BARI Masur-8, Binamasur-8)',
      url: 'https://banglajol.info/index.php/BAJ/article/view/76334/50333',
    },
    review: 'team',
  },

  // ── Irrigation timing ─────────────────────────────────────────────────────────
  {
    id: 'irr-wheat-cri',
    title: {
      en: 'Wheat: first irrigation 17–21 days after sowing (crown root stage)',
      bn: 'গম: প্রথম সেচ বোনার ১৭–২১ দিনে (মুকুট শিকড় পর্যায়)',
    },
    text: {
      en: 'In Bangladesh wheat is normally irrigated three to four times. The first irrigation is given 17–21 days after sowing, at crown root initiation (CRI); later irrigations follow at booting and grain filling. A raised-bed trial irrigating at CRI, booting and grain filling saved about 14% water.',
      bn: 'বাংলাদেশে গমে সাধারণত তিন-চারবার সেচ দেওয়া হয়। প্রথম সেচ বোনার ১৭–২১ দিনে, মুকুট শিকড় গজানোর (CRI) সময়; পরের সেচ থোড় ও দানা পুষ্ট হওয়ার সময়। উঁচু বেডে CRI, থোড় ও দানা পুষ্টির সময় সেচ দিয়ে প্রায় ১৪% পানি বেঁচেছে।',
    },
    keywords: ['wheat', 'গম', 'irrigation', 'সেচ', 'cri', 'crown root', 'মুকুট শিকড়', '17', '21', 'booting', 'থোড়', 'grain filling', 'দানা'],
    topics: ['irrigation', 'wheat', 'rabi'],
    source: {
      org: 'CORE (Bangladesh wheat irrigation study)',
      title: 'Raised bed and irrigation level effects on wheat',
      url: 'https://core.ac.uk/download/428342521.pdf',
    },
    review: 'team',
  },
  {
    id: 'irr-wheat-three-stages',
    title: {
      en: 'Wheat: three irrigations at crown root, booting and grain filling gave the best yield',
      bn: 'গম: মুকুট শিকড়, থোড় ও দানা পুষ্টির সময় তিন সেচে ফলন সবচেয়ে ভালো',
    },
    text: {
      en: 'A two-season Mymensingh trial with seven BARI wheat varieties compared no irrigation and one, two or three irrigations. Three irrigations at crown root initiation, booting and grain filling significantly improved tillers, grain weight and harvest index.',
      bn: 'ময়মনসিংহে সাতটি বারি গমের জাত নিয়ে দুই মৌসুমের পরীক্ষায় সেচ ছাড়া এবং এক, দুই ও তিন সেচ তুলনা করা হয়। মুকুট শিকড়, থোড় ও দানা পুষ্টির সময় তিন সেচে কুশি, দানার ওজন ও ফলন সূচক উল্লেখযোগ্য বেড়েছে।',
    },
    keywords: ['wheat', 'গম', 'irrigation', 'সেচ', 'three', 'তিন', 'booting', 'থোড়', 'grain filling', 'দানা', 'schedule', 'সূচি'],
    topics: ['irrigation', 'wheat', 'rabi'],
    source: {
      org: 'Sarhad Journal of Agriculture',
      title: 'Strategic irrigation management enhances growth, phenological development, and grain yield in bread wheat',
      url: 'https://media.researcherslinks.com/uploads/currentIssues/pdf/1775219928SJA_42_2_584-600.pdf',
      year: 2026,
    },
    review: 'team',
  },
  {
    id: 'irr-mustard-stages',
    title: {
      en: 'Mustard: irrigate before flowering and at pod formation',
      bn: 'সরিষা: ফুল আসার আগে আর শুঁটি ধরার সময় সেচ',
    },
    text: {
      en: 'In BARI and BWDB irrigation trials, the mustard treatment with two irrigations gave one before flowering and one at pod formation.',
      bn: 'বারি ও পানি উন্নয়ন বোর্ডের সেচ পরীক্ষায় সরিষার দুই সেচের পদ্ধতিতে একটি সেচ ফুল আসার আগে আর একটি শুঁটি ধরার সময় দেওয়া হয়েছে।',
    },
    keywords: ['mustard', 'সরিষা', 'irrigation', 'সেচ', 'flowering', 'ফুল', 'pod', 'শুঁটি'],
    topics: ['irrigation', 'mustard', 'oilseed'],
    source: {
      org: 'CGIAR Challenge Program on Water and Food (BARI, BWDB)',
      title: 'Response of wheat, mustard and watermelon to irrigation in saline soils',
      url: 'https://www.slideshare.net/CPWF/response-of-wheat-mustard-and-watermelon-to-irrigation-in-saline-soils',
    },
    review: 'team',
  },
];
