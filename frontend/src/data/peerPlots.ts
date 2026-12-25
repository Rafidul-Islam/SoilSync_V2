/**
 * peerPlots.ts
 *
 * Aggregate sample cohort data for the Plot Twin peer-plot context.
 *
 * These are NOT individual farmer records. Each cohort is an aggregate
 * summary of similar sample plots in the Barind Tract. No PII is stored.
 * Outcomes use ranges and caveats, not precise yield-loss claims.
 */

import { PeerCohort } from '../types';

export type SoilClass = string;
export type WaterSourceKey = 'rainfed' | 'pond' | 'shallow-tube' | 'deep-tube' | 'canal';
export type ElevationKey = 'low' | 'medium' | 'high';
export type TextureKey = 'clay' | 'loam' | 'sandy' | 'clay-loam';

export interface CohortKey {
  fieldId?: string;
  soilClass?: SoilClass;
  textureKey?: TextureKey;
  waterSource?: WaterSourceKey;
  elevationPosition?: ElevationKey;
}

export interface PeerCohortRecord {
  id: string;
  key: CohortKey;
  cohort: PeerCohort;
}

/**
 * 4–6 aggregate sample cohorts for Barind sample fields.
 * Similarity values are set at definition time; the matching function
 * computes a runtime similarity multiplier based on how many dimensions match.
 */
export const PEER_COHORT_RECORDS: PeerCohortRecord[] = [
  {
    id: 'tanore-shallow-tube-low',
    key: { fieldId: 'tanore', waterSource: 'shallow-tube', elevationPosition: 'low' },
    cohort: {
      size: 14,
      similarity: 0.82,
      years: [2019, 2020, 2021, 2022, 2023],
      outcomeSummary: {
        en: 'In 3 of 5 analogue years, similar sample plots in Tanore with shallow-tube irrigation and low elevation reported delayed boro establishment due to waterlogging. This is a sample cohort, not a measured outcome.',
        bn: 'ট্যানোরের অগভীর নলকূপ ও নিচু উচ্চতার ৫টি অনুরূপ বছরের মধ্যে ৩টিতে জলাবদ্ধতার কারণে বোরো স্থাপনে বিলম্ব রিপোর্ট হয়েছে। এটি একটি নমুনা কোহর্ট, পরিমাপিত ফলাফল নয়।',
      },
      caveat: {
        en: 'Sample data only. Within-field variation, actual soil tests and local drainage infrastructure are not captured here.',
        bn: 'শুধুমাত্র নমুনা ডেটা। জমির মধ্যে পার্থক্য, প্রকৃত মাটি পরীক্ষা ও স্থানীয় নিষ্কাশন অবকাঠামো এখানে ধরা হয়নি।',
      },
    },
  },
  {
    id: 'barind-rainfed-high',
    key: { waterSource: 'rainfed', elevationPosition: 'high', soilClass: 'Entisol' },
    cohort: {
      size: 11,
      similarity: 0.70,
      years: [2020, 2021, 2022, 2023],
      outcomeSummary: {
        en: 'In 2 of 4 analogue years, rainfed high-elevation plots in the Barind sample reported partial crop failure during dry spells exceeding 10 days pre-monsoon. This is a sample cohort, not a measured outcome.',
        bn: 'বরেন্দ্রের বৃষ্টিনির্ভর উঁচু জমির ৪টি অনুরূপ বছরের ২টিতে প্রাক-বর্ষায় ১০ দিনের বেশি খরায় আংশিক ফসল নষ্ট রিপোর্ট হয়েছে। এটি একটি নমুনা কোহর্ট।',
      },
      caveat: {
        en: 'High-elevation rainfed plots have high sensitivity to dry-spell duration. Sample data; no insurance or yield guarantee implied.',
        bn: 'উঁচু বৃষ্টিনির্ভর জমিতে খরার দৈর্ঘ্যের প্রতি সংবেদনশীলতা বেশি। নমুনা ডেটা; কোনো বীমা বা ফলন গ্যারান্টি নেই।',
      },
    },
  },
  {
    id: 'barind-shallow-tube-medium',
    key: { waterSource: 'shallow-tube', elevationPosition: 'medium' },
    cohort: {
      size: 19,
      similarity: 0.65,
      years: [2019, 2020, 2021, 2022, 2023, 2024],
      outcomeSummary: {
        en: 'Across 6 analogue years, shallow-tube medium-elevation Barind plots showed adequate moisture in monsoon months but recurring deficit stress in March–April. This is a sample cohort, not a measured outcome.',
        bn: 'বরেন্দ্রের অগভীর নলকূপ ও মধ্যম উচ্চতার ৬ বছরে বর্ষা মাসে পর্যাপ্ত আর্দ্রতা কিন্তু মার্চ–এপ্রিলে বারবার ঘাটতির চাপ দেখা গেছে। এটি একটি নমুনা কোহর্ট।',
      },
      caveat: {
        en: 'Groundwater level during March–April varies by year and pump quota. Sample data only.',
        bn: 'মার্চ–এপ্রিলে ভূগর্ভস্থ পানির স্তর বছর ও পাম্প কোটার উপর নির্ভর করে পরিবর্তিত হয়। শুধুমাত্র নমুনা ডেটা।',
      },
    },
  },
  {
    id: 'barind-deep-tube',
    key: { waterSource: 'deep-tube' },
    cohort: {
      size: 9,
      similarity: 0.58,
      years: [2021, 2022, 2023],
      outcomeSummary: {
        en: 'In 3 analogue years, deep-tube plots had lower surface moisture deficit but regional aquifer pressure continued declining at 0.3–0.6 m/year in the Barind sample. This is a sample cohort, not a measured outcome.',
        bn: 'গভীর নলকূপের ৩ বছরে মাটির উপরিভাগের আর্দ্রতার ঘাটতি কম ছিল কিন্তু বরেন্দ্র নমুনায় আঞ্চলিক জলস্তর প্রতি বছর ০.৩–০.৬ মিটার কমছে। এটি একটি নমুনা কোহর্ট।',
      },
      caveat: {
        en: 'Deep-tube access reduces surface stress but does not resolve the long-term aquifer pressure. Sample data; no policy or financial recommendation.',
        bn: 'গভীর নলকূপের প্রবেশাধিকার মাটির উপরিভাগের চাপ কমায় কিন্তু দীর্ঘমেয়াদী জলস্তর সমস্যার সমাধান করে না। নমুনা ডেটা।',
      },
    },
  },
  {
    id: 'barind-pond-canal-low',
    key: { waterSource: 'pond', elevationPosition: 'low' },
    cohort: {
      size: 8,
      similarity: 0.55,
      years: [2019, 2020, 2022],
      outcomeSummary: {
        en: 'In 2 of 3 analogue years, pond-irrigated low-elevation plots reported drainage challenges during heavy-rain events (≥30 mm/day). Pond reliability varied year to year. This is a sample cohort.',
        bn: 'পুকুর-সেচ ও নিচু উচ্চতার ৩ বছরের মধ্যে ২টিতে ভারী বৃষ্টির (≥৩০ মিমি/দিন) সময় নিষ্কাশনের সমস্যা রিপোর্ট হয়েছে। পুকুরের নির্ভরযোগ্যতা বছরভেদে পরিবর্তিত হয়েছে। এটি একটি নমুনা কোহর্ট।',
      },
      caveat: {
        en: 'Pond water availability depends on pre-season rainfall and storage capacity, neither of which is tracked in this sample. Sample data only.',
        bn: 'পুকুরের পানির প্রাপ্যতা মৌসুম-পূর্ব বৃষ্টি ও ধারণক্ষমতার উপর নির্ভর করে, যা এই নমুনায় ধরা হয়নি। শুধুমাত্র নমুনা ডেটা।',
      },
    },
  },
  {
    id: 'generic-barind',
    key: {},
    cohort: {
      size: 22,
      similarity: 0.40,
      years: [2019, 2020, 2021, 2022, 2023, 2024],
      outcomeSummary: {
        en: 'Across 6 years in the broader Barind sample, plots showed high variability in monsoon timing and pre-monsoon heat stress. No consistent outcome pattern was identified without additional field context. This is a sample cohort.',
        bn: 'বরেন্দ্রের বিস্তৃত নমুনায় ৬ বছরে বর্ষার সময় ও প্রাক-বর্ষায় তাপ চাপে উচ্চ পরিবর্তনশীলতা দেখা গেছে। অতিরিক্ত মাঠ প্রেক্ষাপট ছাড়া কোনো ধারাবাহিক ফলাফল চিহ্নিত করা যায়নি। এটি একটি নমুনা কোহর্ট।',
      },
      caveat: {
        en: 'Generic Barind cohort — low similarity. Provide field checks for a better-matched cohort.',
        bn: 'সাধারণ বরেন্দ্র কোহর্ট — কম মিল। আরও উপযুক্ত কোহর্টের জন্য মাঠ পরীক্ষা দিন।',
      },
    },
  },
];

/**
 * Find the best-matching peer cohort for a given field and check context.
 *
 * Matching order:
 * 1. fieldId + waterSource + elevationPosition (most specific)
 * 2. waterSource + elevationPosition + soilClass
 * 3. waterSource alone
 * 4. elevationPosition alone
 * 5. Generic Barind fallback
 *
 * Returns the cohort with the highest match score. If no cohort reaches
 * minimum size (8), returns a size-0 cohort.
 */
export function findPeerCohort(
  fieldId: string,
  waterSource: WaterSourceKey,
  elevationPosition: ElevationKey,
  soilClass?: SoilClass,
): PeerCohort {
  // Score each record by how many dimensions match
  function score(r: PeerCohortRecord): number {
    let s = 0;
    if (r.key.fieldId && r.key.fieldId === fieldId) s += 4;
    if (r.key.waterSource && r.key.waterSource === waterSource) s += 3;
    if (r.key.elevationPosition && r.key.elevationPosition === elevationPosition) s += 2;
    if (r.key.soilClass && soilClass && r.key.soilClass === soilClass) s += 1;
    // Generic (no constraints) gets a base score of 0
    return s;
  }

  const sorted = [...PEER_COHORT_RECORDS]
    .map((r) => ({ r, s: score(r) }))
    .sort((a, b) => b.s - a.s);

  const best = sorted[0]?.r;
  if (best && best.cohort.size >= 8) {
    return best.cohort;
  }

  // No cohort with sufficient size
  return {
    size: 0,
    similarity: 0,
    years: [],
    outcomeSummary: {
      en: 'Not enough similar plots yet. Add field checks to improve matching.',
      bn: 'এখনো যথেষ্ট অনুরূপ জমি নেই। উপযুক্ত কোহর্টের জন্য মাঠ পরীক্ষা দিন।',
    },
    caveat: {
      en: 'Sample data only. Peer context will improve as more field checks are added.',
      bn: 'শুধুমাত্র নমুনা ডেটা। আরও মাঠ পরীক্ষা যোগ হলে কোহর্ট উন্নত হবে।',
    },
  };
}
