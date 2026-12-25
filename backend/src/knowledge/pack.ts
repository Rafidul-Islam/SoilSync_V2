import type { KnowledgeChunk } from '../types.js';
import { CROP_CHUNKS } from './cropChunks.js';
import { FIELD_CHUNKS } from './fieldChunks.js';

/**
 * SoilSync knowledge pack v1 — the retrieval corpus for the RAG layer.
 *
 * Rules for adding a chunk:
 *  1. One idea per chunk, written as a paraphrase in our own words (no copied
 *     paragraphs). Keep numbers exactly as the source states them.
 *  2. Every chunk links to a public source a judge or extension officer can open.
 *  3. `review` stays 'team' until a BRRI/BARI/DAE agronomist signs off.
 *  4. Thresholds used by the firewall rules must come from a chunk here, and the
 *     rule must list that chunk's id in `evidenceIds`.
 */
export const KNOWLEDGE_PACK_VERSION = 'kp-2026.12.3';

const CORE_CHUNKS: KnowledgeChunk[] = [
  // ── Water: AWD and groundwater ──────────────────────────────────────────────
  {
    id: 'awd-brri-15cm',
    title: {
      en: 'AWD irrigation for Boro rice: re-irrigate at 15 cm',
      bn: 'বোরো ধানে AWD সেচ: পানি ১৫ সেমি নামলে আবার সেচ',
    },
    text: {
      en: 'BRRI trials at Gazipur (Boro 2010–12) tested how far the water level may fall below the soil before the next irrigation. Re-irrigating when the water in the perforated pipe dropped to 15 cm below ground was the most profitable option; letting it fall deeper reduced grain yield. The authors report that recommended AWD can save 25–30% of irrigation water.',
      bn: 'গাজীপুরে BRRI-র বোরো মৌসুমের (২০১০–১২) পরীক্ষায় দেখা হয়েছে, মাটির নিচে পানি কতটা নামলে আবার সেচ দিতে হবে। ছিদ্রযুক্ত পাইপে পানি মাটির ১৫ সেমি নিচে নামলে সেচ দেওয়াই সবচেয়ে লাভজনক ছিল; এর বেশি নামতে দিলে ফলন কমেছে। গবেষকদের হিসাবে সুপারিশকৃত AWD পদ্ধতিতে ২৫–৩০% সেচের পানি বাঁচে।',
    },
    keywords: ['awd', 'alternate wetting drying', 'পর্যায়ক্রমে ভেজানো ও শুকানো', 'পাইপ', 'pipe', 'সেচ', 'পানি সাশ্রয়', 'water saving', 'বোরো', 'boro'],
    topics: ['irrigation', 'boro', 'water'],
    source: {
      org: 'BRRI · Bangladesh Rice Journal',
      title: 'Maximum depth of water level below ground in AWD (Boro, BRRI Gazipur)',
      url: 'https://banglajol.info/index.php/BRJ/article/view/20899/14370',
    },
    review: 'team',
  },
  {
    id: 'awd-flowering-exception',
    title: {
      en: 'Keep water standing during flowering, even under AWD',
      bn: 'AWD করলেও ফুল ফোটার সময় জমিতে পানি রাখুন',
    },
    text: {
      en: 'AWD guidance from IRRI keeps the field flooded at two moments: early on to suppress weeds, and during flowering and grain filling, to avoid water stress at the most sensitive stage. Outside these windows the water level may fall to about 15 cm below the surface while the soil stays saturated, monitored with a perforated plastic pipe or bottle.',
      bn: 'IRRI-র AWD নির্দেশনায় দুই সময়ে জমিতে পানি ধরে রাখা হয়: শুরুতে আগাছা দমনের জন্য, আর ফুল ফোটা ও দানা পুষ্ট হওয়ার সময়, কারণ তখন ধান পানির অভাবে সবচেয়ে বেশি ক্ষতিগ্রস্ত হয়। অন্য সময়ে পানি মাটির প্রায় ১৫ সেমি নিচে নামতে দেওয়া যায়, তখনো মাটি ভেজা থাকে। ছিদ্রযুক্ত প্লাস্টিক পাইপ বা বোতল দিয়ে এটি দেখা হয়।',
    },
    keywords: ['awd', 'flowering', 'ফুল', 'দানা', 'grain filling', 'আগাছা', 'weed', 'standing water', 'দাঁড়ানো পানি'],
    topics: ['irrigation', 'boro', 'heat'],
    source: {
      org: 'J. Bangladesh Agril. Univ. (citing IRRI rice fact sheet)',
      title: 'Alternate wetting and drying (AWD) technology: a way to reduce irrigation cost',
      url: 'https://ageconsearch.umn.edu/record/350266/files/admin%2C%2B36471_1-4.pdf',
      year: 2018,
    },
    review: 'team',
  },
  {
    id: 'awd-national-programme',
    title: {
      en: 'AWD is a national programme in Bangladesh',
      bn: 'AWD বাংলাদেশের জাতীয় কর্মসূচির অংশ',
    },
    text: {
      en: 'Bangladesh ran its first AWD trial in 2004 (BRRI and BRAC, supported by IRRI). The agriculture ministry later adopted AWD as a national programme and asked DAE to promote it to farmers; BADC, DAE, BRRI and BMDA submitted joint AWD plans for the 2008–09 Boro seasons.',
      bn: 'বাংলাদেশে প্রথম AWD পরীক্ষা হয় ২০০৪ সালে (BRRI ও BRAC, IRRI-র সহায়তায়)। পরে কৃষি মন্ত্রণালয় AWD-কে জাতীয় কর্মসূচি হিসেবে নেয় এবং কৃষকের কাছে পৌঁছাতে DAE-কে নির্দেশ দেয়; ২০০৮–০৯ বোরো মৌসুমের জন্য BADC, DAE, BRRI ও BMDA যৌথ পরিকল্পনা জমা দেয়।',
    },
    keywords: ['awd', 'dae', 'bmda', 'badc', 'national', 'জাতীয়', 'কর্মসূচি', 'কৃষি সম্প্রসারণ'],
    topics: ['irrigation', 'policy', 'boro'],
    source: {
      org: 'CCAC',
      title: 'Socio-economic assessment of AWD for Bangladesh',
      url: 'https://www.ccacoalition.org/sites/default/files/resources/Socio-economic%20Assesment%20for%20Bangladesh.compressed.pdf',
    },
    review: 'team',
  },
  {
    id: 'barind-groundwater-crisis-2025',
    title: {
      en: '25 Barind upazilas declared water-crisis prone (Dec 2025)',
      bn: 'বরেন্দ্রের ২৫টি উপজেলা পানি-সংকটপ্রবণ ঘোষণা (ডিসেম্বর ২০২৫)',
    },
    text: {
      en: 'Because the groundwater table in the Barind Tract is falling fast, the government declared 25 upazilas of the region water-crisis prone in December 2025. A circular asked farmers to cut back irrigation-heavy Boro rice and told BMDA to stop supplying irrigation, which led to friction between BMDA and farmers.',
      bn: 'বরেন্দ্র অঞ্চলে ভূগর্ভস্থ পানির স্তর দ্রুত নামায় সরকার ডিসেম্বর ২০২৫-এ এ অঞ্চলের ২৫টি উপজেলাকে পানি-সংকটপ্রবণ ঘোষণা করে। এক পরিপত্রে কৃষকদের বেশি সেচনির্ভর বোরো ধানের চাষ কমাতে বলা হয় এবং BMDA-কে সেচ বন্ধ রাখতে বলা হয়; এতে BMDA ও কৃষকের মধ্যে টানাপোড়েন তৈরি হয়।',
    },
    keywords: ['groundwater', 'ভূগর্ভস্থ পানি', 'পানির স্তর', 'water table', 'barind', 'বরেন্দ্র', 'bmda', 'বোরো', 'boro', 'deep tube', 'গভীর নলকূপ', 'সংকট'],
    topics: ['groundwater', 'boro', 'policy', 'barind'],
    source: {
      org: 'Mongabay',
      title: 'Bangladesh struggles to choose between food security and a stable groundwater table',
      url: 'https://news.mongabay.com/2026/04/bangladesh-struggles-to-choose-between-food-security-stable-groundwater-table/',
      year: 2026,
    },
    review: 'team',
  },
  {
    id: 'barind-groundwater-tanore-rate',
    title: {
      en: 'Tanore: water table falling every year',
      bn: 'তানোর: প্রতি বছর পানির স্তর নামছে',
    },
    text: {
      en: 'A study of Tanore upazila using BWDB and BMDA observation wells found that groundwater irrigation since the mid-1980s raised cropping intensity, but the water level kept falling, at about 1.37 ft per year in the wet season and 0.72 ft per year in the dry season. The authors list crop diversification and artificial recharge among the responses.',
      bn: 'BWDB ও BMDA-র পর্যবেক্ষণ কূপের তথ্য দিয়ে তানোর উপজেলার এক গবেষণায় দেখা গেছে, ১৯৮০-র দশকের মাঝামাঝি থেকে ভূগর্ভস্থ পানির সেচে ফসলের নিবিড়তা বেড়েছে, কিন্তু পানির স্তর নামতেই থেকেছে: বর্ষায় বছরে প্রায় ১.৩৭ ফুট আর শুকনো মৌসুমে প্রায় ০.৭২ ফুট। সমাধান হিসেবে ফসল বহুমুখীকরণ ও কৃত্রিম রিচার্জের কথা বলা হয়েছে।',
    },
    keywords: ['tanore', 'তানোর', 'groundwater', 'ভূগর্ভস্থ', 'water level', 'পানির স্তর', 'diversification', 'বহুমুখীকরণ', 'recharge'],
    topics: ['groundwater', 'barind', 'rotation'],
    source: {
      org: 'J. Water Resource and Protection',
      title: 'Groundwater depletion with expansion of irrigation in Barind Tract: a case study of Tanore',
      url: 'https://www.scirp.org/html/22010.html',
      year: 2012,
    },
    review: 'team',
  },
  {
    id: 'barind-low-water-crops',
    title: {
      en: 'Barind: shift to crops that need less irrigation',
      bn: 'বরেন্দ্র: কম সেচের ফসলের দিকে যাওয়া',
    },
    text: {
      en: 'BMDA officials warn that continuous paddy in the Barind Tract faces an acute water crisis and urge more weight on cereals and pulses that need less irrigation. Wheat, maize, chickpea and black gram acreage has been rising across the 25 Barind upazilas of Rajshahi, Chapainawabganj and Naogaon.',
      bn: 'BMDA কর্মকর্তারা সতর্ক করেছেন, বরেন্দ্রে একটানা ধান চাষে তীব্র পানি সংকট হতে পারে; তাই কম সেচ লাগে এমন দানাশস্য ও ডালে বেশি জোর দিতে হবে। রাজশাহী, চাঁপাইনবাবগঞ্জ ও নওগাঁর ২৫টি বরেন্দ্র উপজেলায় গম, ভুট্টা, ছোলা ও মাষকলাইয়ের আবাদ ধীরে ধীরে বাড়ছে।',
    },
    keywords: ['wheat', 'গম', 'maize', 'ভুট্টা', 'chickpea', 'ছোলা', 'black gram', 'মাষকলাই', 'lentil', 'মসুর', 'less irrigation', 'কম সেচ', 'rabi', 'রবি', 'rotation', 'ফসল চক্র'],
    topics: ['rotation', 'groundwater', 'barind', 'rabi'],
    source: {
      org: 'The Financial Express (BMDA, DAE)',
      title: 'Barind farmers start applying modern methods to grow crops',
      url: 'https://today.thefinancialexpress.com.bd/print/barind-farmers-start-applying-modern-methods-to-grow-crops-1526743236',
      year: 2018,
    },
    review: 'team',
  },

  // ── Nitrogen ────────────────────────────────────────────────────────────────
  {
    id: 'urea-losses-timing',
    title: {
      en: 'Urea is lost to runoff, leaching and volatilisation',
      bn: 'ইউরিয়া পানিতে ধুয়ে, চুইয়ে ও বাতাসে উড়ে নষ্ট হয়',
    },
    text: {
      en: 'Surface-applied urea in rice fields is lost through volatilisation, denitrification, leaching and surface run-off. Research from Bangladesh notes these losses can be reduced by correct timing and rate, modified forms of urea, and deep placement of nitrogen into the soil.',
      bn: 'ধানক্ষেতে ছিটিয়ে দেওয়া ইউরিয়া বাতাসে উড়ে (ভোলাটিলাইজেশন), ডিনাইট্রিফিকেশন, চুইয়ে নিচে যাওয়া ও উপরিতলের পানির সাথে ধুয়ে নষ্ট হয়। বাংলাদেশের গবেষণা বলছে, সঠিক সময় ও মাত্রা, পরিবর্তিত ইউরিয়া এবং মাটির গভীরে সার পুঁতে দিলে এই অপচয় কমানো যায়।',
    },
    keywords: ['urea', 'ইউরিয়া', 'সার', 'fertiliser', 'fertilizer', 'nitrogen', 'নাইট্রোজেন', 'runoff', 'ধুয়ে', 'leaching', 'rain', 'বৃষ্টি', 'top dress', 'উপরি প্রয়োগ'],
    topics: ['nitrogen', 'rice'],
    source: {
      org: 'Bangladesh J. Agricultural Research',
      title: 'Nitrogen loss from USG deep placement vs split prilled urea in Aman rice',
      url: 'https://ageconsearch.umn.edu/record/209860/files/19897-71187-1-PB.pdf',
    },
    review: 'team',
  },
  {
    id: 'urea-deep-placement-usg',
    title: {
      en: 'Deep placement (USG / BRRI applicator) beats broadcasting',
      bn: 'ছিটানোর চেয়ে গভীরে প্রয়োগ (গুটি ইউরিয়া / BRRI অ্যাপ্লিকেটর) ভালো',
    },
    text: {
      en: 'In Bangladesh trials, urea super granules (USG) placed deep by hand or machine gave the highest agronomic nitrogen efficiency and recovery, ahead of three split broadcasts of prilled urea. BRRI has also developed a Prilled Urea Applicator for deep placement of ordinary urea.',
      bn: 'বাংলাদেশের পরীক্ষায় হাতে বা যন্ত্রে মাটির গভীরে দেওয়া গুটি ইউরিয়া (USG) সবচেয়ে বেশি নাইট্রোজেন কাজে লাগিয়েছে, তিন কিস্তিতে ছিটানো দানাদার ইউরিয়ার চেয়েও বেশি। সাধারণ দানাদার ইউরিয়া গভীরে দেওয়ার জন্য BRRI একটি প্রিলড ইউরিয়া অ্যাপ্লিকেটরও তৈরি করেছে।',
    },
    keywords: ['usg', 'গুটি ইউরিয়া', 'deep placement', 'গভীরে', 'applicator', 'অ্যাপ্লিকেটর', 'urea', 'ইউরিয়া', 'split', 'কিস্তি'],
    topics: ['nitrogen', 'rice'],
    source: {
      org: 'BARC / AGRIS (Roy, Mazid & Siddique)',
      title: 'Efficiency of different forms and application methods of N fertilizer on rainfed lowland rice',
      url: 'https://agris.fao.org/search/en/records/6471f3f577fd37171a71a254',
      year: 1991,
    },
    review: 'team',
  },
  {
    id: 'urea-climate-cost',
    title: {
      en: 'Wasted urea costs money and adds nitrous oxide',
      bn: 'নষ্ট ইউরিয়া মানে টাকার অপচয় ও নাইট্রাস অক্সাইড',
    },
    text: {
      en: 'An analysis in The Daily Star estimates that 65–70% of applied nitrogen is lost in Bangladesh rice fields, which it values at roughly Tk 6,500–7,000 crore a year. Nitrogen runoff pollutes water, and urea use releases nitrous oxide, a greenhouse gas far more potent than carbon dioxide.',
      bn: 'দ্য ডেইলি স্টারের এক বিশ্লেষণ অনুযায়ী বাংলাদেশের ধানক্ষেতে প্রয়োগ করা নাইট্রোজেনের ৬৫–৭০% নষ্ট হয়, যার দাম বছরে প্রায় ৬,৫০০–৭,০০০ কোটি টাকা। নাইট্রোজেন ধুয়ে পানি দূষিত হয়, আর ইউরিয়া থেকে নাইট্রাস অক্সাইড বের হয়, যা কার্বন ডাই-অক্সাইডের চেয়ে অনেক শক্তিশালী গ্রিনহাউস গ্যাস।',
    },
    keywords: ['urea', 'ইউরিয়া', 'cost', 'খরচ', 'টাকা', 'nitrous oxide', 'গ্রিনহাউস', 'emission', 'pollution', 'দূষণ'],
    topics: ['nitrogen', 'mitigation'],
    source: {
      org: 'The Daily Star',
      title: 'We must adopt climate-smart urea management',
      url: 'https://www.thedailystar.net/opinion/views/news/we-must-adopt-climate-smart-urea-management-3862441',
    },
    review: 'team',
  },

  // ── Heat ────────────────────────────────────────────────────────────────────
  {
    id: 'rice-heat-flowering-35c',
    title: {
      en: 'Rice flowering above 35 °C causes empty grains',
      bn: '৩৫°সে-এর বেশি তাপে ফুল ফোটার সময় ধান চিটা হয়',
    },
    text: {
      en: 'Flowering is the stage of rice most sensitive to heat. Spikelets exposed to more than 35 °C at anthesis for 4–5 days become sterile, because anthers fail to release enough pollen. Day temperatures above 35 °C and nights above 25 °C during flowering can significantly cut yield.',
      bn: 'ফুল ফোটার সময় ধান তাপে সবচেয়ে বেশি ক্ষতিগ্রস্ত হয়। এ সময় ৪–৫ দিন ৩৫°সে-এর বেশি তাপ থাকলে পরাগ ঠিকমতো বের হয় না, ফলে দানা চিটা হয়ে যায়। ফুল ফোটার সময় দিনের তাপমাত্রা ৩৫°সে-এর বেশি এবং রাতের তাপমাত্রা ২৫°সে-এর বেশি হলে ফলন অনেক কমতে পারে।',
    },
    keywords: ['heat', 'তাপ', 'গরম', 'তাপপ্রবাহ', 'heatwave', 'flowering', 'ফুল', 'চিটা', 'sterility', '35', 'boro', 'বোরো'],
    topics: ['heat', 'rice', 'boro'],
    source: {
      org: 'Springer (Satake & Yoshida; Jagadish et al.)',
      title: 'Heat stress in rice — physiological mechanisms and adaptation',
      url: 'https://link.springer.com/chapter/10.1007/978-3-319-77338-4_2',
    },
    review: 'team',
  },

  // ── Drought-escaping Aman varieties ─────────────────────────────────────────
  {
    id: 'aman-drought-brri56-57',
    title: {
      en: 'BRRI dhan56 and dhan57 for drought-prone Aman',
      bn: 'খরাপ্রবণ আমনে ব্রি ধান৫৬ ও ব্রি ধান৫৭',
    },
    text: {
      en: 'BRRI dhan56 (drought-tolerant) and BRRI dhan57 (drought-escaping) were selected after trials in the rainfed High Barind at Godagari, Rajshahi. Because they mature earlier than popular local varieties, they stay healthy when drought arrives at the end of the Aman season. IRRI reports BRRI dhan56 can yield 0.8–1.2 t/ha more than current varieties despite three weeks without rain.',
      bn: 'রাজশাহীর গোদাগাড়ীতে বৃষ্টিনির্ভর উঁচু বরেন্দ্রে পরীক্ষার পর ব্রি ধান৫৬ (খরা সহনশীল) ও ব্রি ধান৫৭ (খরা এড়ানো) বাছাই করা হয়। প্রচলিত জাতের চেয়ে আগে পাকে বলে আমন মৌসুমের শেষে খরা এলেও এগুলো ভালো থাকে। IRRI-র তথ্যে, টানা তিন সপ্তাহ বৃষ্টি না হলেও ব্রি ধান৫৬ প্রচলিত জাতের চেয়ে হেক্টরে ০.৮–১.২ টন বেশি ফলন দিতে পারে।',
    },
    keywords: ['aman', 'আমন', 'drought', 'খরা', 'brri dhan56', 'ব্রি ধান৫৬', 'brri dhan57', 'ব্রি ধান৫৭', 'short duration', 'স্বল্পমেয়াদি', 'আগাম', 'variety', 'জাত', 'godagari', 'গোদাগাড়ী'],
    topics: ['aman', 'drought', 'variety', 'barind'],
    source: {
      org: 'Rothamsted repository / IRRI',
      title: 'Drought-tolerant rice genotypes evaluated in the High Barind, Godagari',
      url: 'https://repository.rothamsted.ac.uk/id/eprint/33696/1/13_8047_H2%20%281%29.pdf',
    },
    review: 'team',
  },
  {
    id: 'aman-replace-swarna',
    title: {
      en: 'Replace Swarna with short-duration BRRI varieties in Barind',
      bn: 'বরেন্দ্রে স্বর্ণার বদলে স্বল্পমেয়াদি ব্রি জাত',
    },
    text: {
      en: 'At a BRRI regional seminar in Rajshahi, scientists presented BRRI dhan71, 75, 80, 87 and 90 as higher-yielding, drought-tolerant and shorter-duration than the local favourite Swarna, and said Swarna can be replaced with these varieties in the Barind area. DAE has urged expansion of drought-tolerant varieties in Tanore, Godagari, Nachole and Gomostapur.',
      bn: 'রাজশাহীতে BRRI-র আঞ্চলিক সেমিনারে বিজ্ঞানীরা জানান, ব্রি ধান৭১, ৭৫, ৮০, ৮৭ ও ৯০ স্থানীয় জনপ্রিয় স্বর্ণার চেয়ে বেশি ফলনশীল, খরা সহনশীল ও স্বল্পমেয়াদি, এবং বরেন্দ্রে স্বর্ণার বদলে এগুলো চাষ করা যায়। তানোর, গোদাগাড়ী, নাচোল ও গোমস্তাপুরে খরা সহনশীল জাত বাড়াতে DAE তাগিদ দিয়েছে।',
    },
    keywords: ['swarna', 'স্বর্ণা', 'brri dhan71', 'ব্রি ধান৭১', 'brri dhan75', 'aman', 'আমন', 'long duration', 'দীর্ঘমেয়াদি', 'variety', 'জাত', 'tanore', 'তানোর', 'nachole', 'নাচোল'],
    topics: ['aman', 'drought', 'variety', 'barind', 'rotation'],
    source: {
      org: 'The Financial Express (BSS) · TBS News',
      title: 'BRRI develops seven high-yielding Aman paddy varieties',
      url: 'https://today.thefinancialexpress.com.bd/print/brri-develops-seven-high-yielding-aman-paddy-varieties-1561573144',
      year: 2019,
    },
    review: 'team',
  },

  // ── Wheat ───────────────────────────────────────────────────────────────────
  {
    id: 'wheat-sow-by-nov30',
    title: {
      en: 'Sow wheat by 30 November: each day late costs yield',
      bn: '৩০ নভেম্বরের মধ্যে গম বুনুন: প্রতিদিন দেরিতে ফলন কমে',
    },
    text: {
      en: 'In Bangladesh the best wheat sowing window is mid-November to the first week of December. Wheat yield declined by about 1.3% for each day sowing was delayed beyond 30 November (Krupnik et al., 2015), because late-sown wheat meets terminal heat at grain filling.',
      bn: 'বাংলাদেশে গম বোনার সবচেয়ে ভালো সময় নভেম্বরের মাঝামাঝি থেকে ডিসেম্বরের প্রথম সপ্তাহ। ৩০ নভেম্বরের পর প্রতিদিন দেরিতে বুনলে ফলন প্রায় ১.৩% কমেছে (Krupnik et al., ২০১৫), কারণ দেরিতে বোনা গম দানা পুষ্ট হওয়ার সময় শেষ মৌসুমের গরমে পড়ে।',
    },
    keywords: ['wheat', 'গম', 'sowing', 'বপন', 'বোনা', 'late', 'দেরি', 'november', 'নভেম্বর', 'december', 'ডিসেম্বর', 'terminal heat', 'গরম'],
    topics: ['wheat', 'heat', 'rabi', 'timing'],
    source: {
      org: 'Frontiers in Plant Science (CIMMYT, BWMRI)',
      title: 'Early sowing enhances genotypic performance in mitigating wheat blast yield loss in Bangladesh',
      url: 'https://www.frontiersin.org/articles/10.3389/fpls.2025.1568461/full',
      year: 2025,
    },
    review: 'team',
  },
  {
    id: 'wheat-bari-gom33',
    title: {
      en: 'BARI Gom 33: heat- and blast-tolerant wheat',
      bn: 'বারি গম ৩৩: তাপ ও ব্লাস্ট সহনশীল গম',
    },
    text: {
      en: 'BARI Gom 33, released by BARI with CIMMYT in 2017, was the first Bangladeshi wheat carrying blast resistance, and in late-sowing trials it handled heat stress better than BARI Gom 27. Even so, its yield fell steeply when sown after 30 November, so the variety does not replace timely sowing.',
      bn: '২০১৭ সালে BARI ও CIMMYT-এর ছাড়া বারি গম ৩৩ বাংলাদেশের প্রথম ব্লাস্ট-প্রতিরোধী গম, আর দেরিতে বোনার পরীক্ষায় এটি বারি গম ২৭-এর চেয়ে গরম ভালো সহ্য করেছে। তবু ৩০ নভেম্বরের পর বুনলে এর ফলনও অনেক কমে গেছে, তাই জাত বদলালেও সময়মতো বোনা জরুরি।',
    },
    keywords: ['bari gom 33', 'বারি গম ৩৩', 'wheat', 'গম', 'blast', 'ব্লাস্ট', 'heat tolerant', 'তাপ সহনশীল', 'variety', 'জাত'],
    topics: ['wheat', 'heat', 'variety'],
    source: {
      org: 'Madras Agricultural Journal (BAU)',
      title: 'Combating heat stress in late sown wheat through pre-sowing seed priming',
      url: 'https://www.masujournal.org/view_journal.php?id=568',
      year: 2025,
    },
    review: 'team',
  },

  // ── Spraying ────────────────────────────────────────────────────────────────
  {
    id: 'spray-rain-48h',
    title: {
      en: 'Do not spray if rain is forecast within 48 hours',
      bn: '৪৮ ঘণ্টার মধ্যে বৃষ্টির পূর্বাভাস থাকলে স্প্রে করবেন না',
    },
    text: {
      en: 'Pesticide applicator guidance advises against spraying when it is raining or rain is forecast within 48 hours, because rain washes the product off the crop into water, and against spraying when sustained wind is high or gusty and changing direction. Always follow the product label.',
      bn: 'কীটনাশক প্রয়োগের নির্দেশনায় বলা হয়, বৃষ্টি হলে বা ৪৮ ঘণ্টার মধ্যে বৃষ্টির পূর্বাভাস থাকলে স্প্রে করা উচিত নয়, কারণ বৃষ্টি ওষুধ ধুয়ে পানিতে নিয়ে যায়। জোরালো বা দমকা, দিক বদলানো বাতাসেও স্প্রে করা উচিত নয়। সবসময় বোতলের লেবেল মেনে চলুন।',
    },
    keywords: ['spray', 'স্প্রে', 'pesticide', 'কীটনাশক', 'বালাইনাশক', 'rain', 'বৃষ্টি', 'wind', 'বাতাস', 'label', 'লেবেল'],
    topics: ['spray', 'pest'],
    source: {
      org: 'NCAT / ATTRA (California DPR grant)',
      title: 'When applying a pesticide — applicator poster',
      url: 'https://attra.ncat.org/wp-content/uploads/2023/12/Applying-Poster-English-color-v3-logosreduced.pdf',
      year: 2023,
    },
    review: 'team',
  },
  {
    id: 'spray-wind-drift',
    title: {
      en: 'Wind and spray drift: forecast wind is higher than at nozzle height',
      bn: 'বাতাসে স্প্রে উড়ে যায়: পূর্বাভাসের বাতাস নজলের উচ্চতার চেয়ে বেশি',
    },
    text: {
      en: 'Ontario extension guidance rates 3.2–9.6 km/h as ideal for spraying, treats 9.6–16 km/h as high wind needing extra precautions, and says not to spray in still or gusty air. Scottish advice notes that most forecasts give wind at 10 m height and that wind at boom height is roughly half of that.',
      bn: 'অন্টারিওর কৃষি নির্দেশনায় ঘণ্টায় ৩.২–৯.৬ কিমি বাতাস স্প্রের জন্য আদর্শ, ৯.৬–১৬ কিমি জোরালো বাতাস যাতে বাড়তি সতর্কতা লাগে, আর একদম স্থির বা দমকা বাতাসে স্প্রে না করতে বলা হয়েছে। স্কটল্যান্ডের নির্দেশনা বলছে, বেশিরভাগ পূর্বাভাস ১০ মিটার উচ্চতার বাতাস দেয়, আর স্প্রের নজলের উচ্চতায় বাতাস তার মোটামুটি অর্ধেক।',
    },
    keywords: ['wind', 'বাতাস', 'drift', 'উড়ে যাওয়া', 'spray', 'স্প্রে', 'km/h', 'কিমি'],
    topics: ['spray', 'pest'],
    source: {
      org: 'Ontario OMAFA · FAS Scotland',
      title: 'Pesticide drift from ground applications',
      url: 'https://www.ontario.ca/page/pesticide-drift-ground-applications',
      year: 2026,
    },
    review: 'team',
  },

  // ── Soil health ─────────────────────────────────────────────────────────────
  {
    id: 'residue-retention-yield',
    title: {
      en: 'Keep rice straw on the field instead of burning it',
      bn: 'খড় না পুড়িয়ে জমিতে রেখে দিন',
    },
    text: {
      en: 'Two-year on-farm trials in Bangladesh found that keeping 50% of crop residue with strip tillage gave the highest rice yield and benefit-cost ratio, and residue retention alone raised yield by about 3% and benefit-cost ratio by about 10% over removing residue. In a rice–lentil–mungbean system, high residue raised lentil yield by 18–23% by the third season.',
      bn: 'বাংলাদেশে দুই বছরের মাঠ পরীক্ষায় দেখা গেছে, স্ট্রিপ চাষের সাথে ৫০% ফসলের অবশিষ্ট (খড়) রেখে দিলে ধানের ফলন ও লাভ-খরচ অনুপাত সবচেয়ে বেশি হয়েছে; শুধু খড় রেখে দিলেই ফলন প্রায় ৩% আর লাভ-খরচ অনুপাত প্রায় ১০% বেড়েছে। ধান–মসুর–মুগ চক্রে বেশি খড় রাখায় তৃতীয় মৌসুমে মসুরের ফলন ১৮–২৩% বেড়েছে।',
    },
    keywords: ['residue', 'খড়', 'straw', 'burning', 'পোড়ানো', 'আগুন', 'mulch', 'মালচ', 'soil health', 'মাটির স্বাস্থ্য', 'conservation agriculture', 'lentil', 'মসুর', 'strip tillage'],
    topics: ['soil', 'residue', 'rotation'],
    source: {
      org: 'AGRIS / BAU (Hossain et al.)',
      title: 'Effects of conservation agriculture components on rice profitability in the Eastern Gangetic Plain',
      url: 'https://agris.fao.org/search/en/records/65a52601b48850e523516cb6',
      year: 2021,
    },
    review: 'team',
  },
  {
    id: 'residue-soil-structure',
    title: {
      en: 'Residue retention improves soil structure in NW Bangladesh',
      bn: 'খড় রাখলে উত্তর-পশ্চিমাঞ্চলের মাটির গঠন ভালো হয়',
    },
    text: {
      en: 'A rice–maize study on sandy loam soil in Northwest Bangladesh found that strip tillage with 25–50% residue retention lowered bulk density and penetration resistance and raised porosity. Residue retention with strip tillage increased rice, maize and system yields by about 9%, 14% and 14% compared with conventional tillage. Burning residue damages soil aggregates.',
      bn: 'উত্তর-পশ্চিম বাংলাদেশের বেলে-দোআঁশ মাটিতে ধান–ভুট্টা চক্রের গবেষণায় দেখা গেছে, স্ট্রিপ চাষের সাথে ২৫–৫০% খড় রাখলে মাটি কম শক্ত হয়, ফাঁপা ভাব বাড়ে। প্রচলিত চাষের তুলনায় ধান, ভুট্টা ও মোট ফলন যথাক্রমে প্রায় ৯%, ১৪% ও ১৪% বেড়েছে। খড় পোড়ালে মাটির দানা গঠন নষ্ট হয়।',
    },
    keywords: ['residue', 'খড়', 'soil', 'মাটি', 'structure', 'গঠন', 'maize', 'ভুট্টা', 'strip tillage', 'burning', 'পোড়ানো'],
    topics: ['soil', 'residue'],
    source: {
      org: 'Frontiers in Environmental Science (BWMRI)',
      title: 'Conservation tillage and residue management improve soil health and crop productivity in a rice–maize system',
      url: 'https://www.frontiersin.org/articles/10.3389/fenvs.2022.969819/full',
      year: 2022,
    },
    review: 'team',
  },
];

export const KNOWLEDGE_PACK: KnowledgeChunk[] = [...CORE_CHUNKS, ...CROP_CHUNKS, ...FIELD_CHUNKS];

export function getChunk(id: string): KnowledgeChunk | undefined {
  return KNOWLEDGE_PACK.find((c) => c.id === id);
}

export function getChunks(ids: string[]): KnowledgeChunk[] {
  return ids.map(getChunk).filter((c): c is KnowledgeChunk => Boolean(c));
}
