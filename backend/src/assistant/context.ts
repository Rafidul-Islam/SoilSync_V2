import type { FieldContext, FirewallResult, Lang, Localized, WeatherWindow } from '../types.js';
import { buildAdvisories, type AdvisoryResult } from '../advisory/engine.js';
import { getCrop } from '../crops/library.js';
import { calcFertilizer } from '../field/fertilizer.js';
import { planIrrigation } from '../field/irrigation.js';
import { L, bnNum, daysBetween } from '../field/common.js';

/**
 * The live facts about one field that the assistant and the daily brief may
 * use: crop and stage, the 7-day weather, warnings, irrigation and fertiliser
 * status, and any action verdict. Everything here comes from the rule engines,
 * so a model that repeats these facts cannot invent them.
 */
export interface FieldFacts {
  lines: Localized[];
  advisories: AdvisoryResult | null;
}

export interface FieldCropInput {
  cropId: string;
  sownOn: string;
}

const WEEKDAY = { en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], bn: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র', 'শনি'] };
const wd = (iso: string, lang: Lang) => WEEKDAY[lang][new Date(`${iso}T00:00:00Z`).getUTCDay()];

export function buildFieldFacts(opts: {
  field: FieldContext;
  window: WeatherWindow;
  today: string;
  crop?: FieldCropInput;
  firewall?: FirewallResult | null;
}): FieldFacts {
  const { field, window: w, today, crop, firewall } = opts;
  const lines: Localized[] = [];
  if (field.fieldName) lines.push(L(`Field: ${field.fieldName}, Bangladesh.`, `জমি: ${field.fieldName}, বাংলাদেশ।`));
  lines.push(L(`Today is ${today}.`, `আজ ${bnNum(today)}।`));

  let advisories: AdvisoryResult | null = null;
  const info = crop ? getCrop(crop.cropId) : undefined;
  if (crop && info) {
    advisories = buildAdvisories(field, [crop], w, today);
    const st = advisories.crops[0];
    const das = daysBetween(crop.sownOn, today);
    if (das >= 0) {
      lines.push(L(
        `Crop: ${info.name.en} (${info.variety.en}), day ${das} after sowing${st?.stage ? `, stage: ${st.stage.en}` : ''}${st ? `, expected harvest ${st.harvestOn}` : ''}.`,
        `ফসল: ${info.name.bn} (${info.variety.bn}), বোনার ${bnNum(das)} দিন${st?.stage ? `, পর্যায়: ${st.stage.bn}` : ''}${st ? `, কাটার সম্ভাব্য দিন ${bnNum(st.harvestOn)}` : ''}।`,
      ));
    } else {
      lines.push(L(`Crop planned: ${info.name.en}, to be sown on ${crop.sownOn}.`, `পরিকল্পিত ফসল: ${info.name.bn}, বোনা হবে ${bnNum(crop.sownOn)}।`));
    }
  } else {
    advisories = buildAdvisories(field, [], w, today);
  }

  const week = w.days.slice(0, 7);
  lines.push(L(
    `Forecast next 7 days (rain mm / max °C): ${week.map((d) => `${wd(d.date, 'en')} ${d.precipMm}/${Math.round(d.tmaxC)}`).join(', ')}.`,
    `আগামী ৭ দিনের পূর্বাভাস (বৃষ্টি মিমি / সর্বোচ্চ °সে): ${week.map((d) => `${wd(d.date, 'bn')} ${bnNum(d.precipMm)}/${bnNum(Math.round(d.tmaxC))}`).join(', ')}।`,
  ));
  lines.push(L(
    `Rain in the next 3 days: ${Math.round(w.rain3dMm)} mm; longest dry spell ahead: ${w.longestDrySpell} days.`,
    `আগামী ৩ দিনে বৃষ্টি: ${bnNum(Math.round(w.rain3dMm))} মিমি; সামনে টানা শুকনো: ${bnNum(w.longestDrySpell)} দিন।`,
  ));
  if (w.baselineRainMm !== null) {
    lines.push(L(
      `Rain forecast over ${w.days.length} days: ${Math.round(w.totalRainMm)} mm, against a 2001–2020 average of ${Math.round(w.baselineRainMm)} mm.`,
      `${bnNum(w.days.length)} দিনে পূর্বাভাস ${bnNum(Math.round(w.totalRainMm))} মিমি, ২০০১–২০২০ গড় ${bnNum(Math.round(w.baselineRainMm))} মিমি।`,
    ));
  }
  if (w.dataStatus === 'sample') lines.push(L('Note: the live forecast was unavailable; these are sample weather values.', 'দ্রষ্টব্য: সরাসরি পূর্বাভাস পাওয়া যায়নি; এগুলো নমুনা আবহাওয়া।'));

  for (const s of advisories.signals.filter((x) => x.level !== 'normal')) {
    lines.push(L(`Weather signal (${s.level}): ${s.label.en}, ${s.value.en}.`, `আবহাওয়া সংকেত (${s.level === 'alert' ? 'সতর্ক' : 'নজর'}): ${s.label.bn}, ${s.value.bn}।`));
  }
  for (const a of advisories.advisories.slice(0, 4)) {
    lines.push(L(`Warning (${a.severity}): ${a.title.en}. Advice: ${a.action.en}`, `সতর্কতা (${a.severity === 'high' ? 'উচ্চ' : a.severity === 'medium' ? 'মাঝারি' : 'কম'}): ${a.title.bn}। পরামর্শ: ${a.action.bn}`));
  }

  if (crop && info && daysBetween(crop.sownOn, today) >= 0) {
    const irr = planIrrigation({ cropId: crop.cropId, sownOn: crop.sownOn, today, window: w });
    lines.push(L(`Irrigation: ${irr.headline.en}. ${irr.reason.en}`, `সেচ: ${irr.headline.bn}। ${irr.reason.bn}`));
    const fert = calcFertilizer({ cropId: crop.cropId, area: 1, unit: 'ha', sownOn: crop.sownOn, today });
    if (fert.available) {
      lines.push(L(
        `Guide fertiliser dose per hectare: ${fert.lines.map((l) => `${l.name.en} ${l.kgPerHa} kg`).join(', ')}.`,
        `হেক্টরে নির্দেশিকার সার: ${fert.lines.map((l) => `${l.name.bn} ${bnNum(l.kgPerHa)} কেজি`).join(', ')}।`,
      ));
      if (fert.nextTopdress) lines.push(L(`A urea top-dress is due around ${fert.nextTopdress.date}.`, `${bnNum(fert.nextTopdress.date)} নাগাদ ইউরিয়া উপরি প্রয়োগের সময়।`));
    }
  }

  if (firewall) {
    lines.push(L(
      `Action check result (decided by the rule engine, do not change it): ${firewall.headline.en}. ${firewall.reasons.map((r) => r.en).join(' ')}${firewall.pivot ? ` Safer option: ${firewall.pivot.en}` : ''}`,
      `কাজ যাচাইয়ের ফল (নিয়ম ইঞ্জিনের সিদ্ধান্ত, বদলাবেন না): ${firewall.headline.bn}। ${firewall.reasons.map((r) => r.bn).join(' ')}${firewall.pivot ? ` নিরাপদ বিকল্প: ${firewall.pivot.bn}` : ''}`,
    ));
  }
  return { lines, advisories };
}
