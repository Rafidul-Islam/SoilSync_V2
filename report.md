# BRRI Adhunik Dhaner Chash (25th Edition, June 2025) — Extraction Report

- **Source PDF:** `backend/corpus/443743b8da2149879c5bec2f3be8a138.pdf` (132 PDF pages, Adobe Illustrator 29.0 / PDF 1.6)
- **Extractor:** `backend/scripts/extract_corpus.py` run with `.venv/bin/python` (`pdfminer.six` + `bijoy-unicode==1.0.1`)
- **Output:** `backend/corpus/text/brri-2025/page-001.txt` through `page-132.txt` (plus `_extraction_stats.json`)
- **Font handling:** Only spans in Bijoy-family fonts (`SutonnyMJ*`, classified via `bijoy_unicode.is_bijoy_font`) were converted to Unicode. Non-Bijoy fonts (`Arial-BoldMT`, `TimesNewRomanPSMT`, `Times-Roman`, `MyriadPro-Regular`, `ArialNarrow-Italic`, `Calibri`, `SymbolMT`, `ArialMT`, `AdobeDevanagari-Regular`) were left unchanged.
- **CropBox filtering:** Off-page Adobe Illustrator pasteboard text outside `page_layout.bbox` `(0, 0, 401.669, 623.339)` was excluded (e.g., PDF page 31 contained 1,750 off-page lines vs 34 in-page lines).
- **Printed page numbers:** Noted in the header of each `page-NNN.txt`. PDF pages `1–6` (covers, publication info, TOC) and `131–132` (blank/back cover) have no printed page number (`none`). For the main body (`PDF 7–130`), `PDF page = Printed page + 2` (printed pages `5–128`).

---

## 1. Empty Pages

3 PDF pages have 0 extracted text lines (`[EMPTY PAGE]`):
- `page-002.txt` (PDF page 2 — inside front cover, no text layer)
- `page-131.txt` (PDF page 131 — inside back cover, no text layer)
- `page-132.txt` (PDF page 132 — back cover, no text layer)

---

## 2. Broken / Unconverted Characters

`bijoy_unicode.convert_with_report` reported `0` unknown Bijoy keys and `0` `(cid:...)` tokens across all 132 pages, **however** post-extraction character inspection found unconverted/stray characters where Bijoy glyphs were separated from their base consonant or where `SymbolMT` PUA bullets were used:

| Character | Codepoint | Affected PDF Pages | Observed Example / Cause |
| :--- | :--- | :--- | :--- |
| `` | `U+F0B7` | `108, 109` | `SymbolMT` bullet glyph left as Private Use Area character |
| `©` | `U+00A9` | `4, 21, 49, 50, 57, 69, 74, 90, 93, 98, 108, 113, 114` | Unconverted Bijoy reph/glyph when separated by space (e.g. `আদ্র ©তা`, `কতৃ ©ক`, `অন্তভূ ©ক্তি`, `সাকু ©লার`) |
| `ª` | `U+00AA` | `9, 13, 34, 57, 74, 93, 118` | Unconverted Bijoy ra-phala when separated (e.g. `ব্রি ªশাইল`, `আর্দ ªতা`, `পাইরাক্লোস্ট্র ªবিন`, `ব্রি ª দানাদার`) |
| `œ` | `U+0153` | `55` | Unconverted Bijoy glyph in `নিম্ন œ-মধ্যম` |
| `¨` | `U+00A8` | `66, 74, 93` | Unconverted Bijoy ya-phala in `পঁ¨াচ` |
| `Í` | `U+00CD` | `85` | Unconverted Bijoy glyph in `অন্ত Íত` |
| `„` | `U+201E` | `110, 122` | Unconverted Bijoy glyph in `কর্ত „ক` |
| `¤, ¦, Ö, æ` | `U+00A4, A6, D6, E6` | `74, 93` | Fragmented Bijoy glyphs in rotated vertical calendar charts |

Minor spacing/kar-splitting artifacts also appear where Illustrator placed a vowel sign as a separate text object (e.g., `page-003.txt`: `আধনিক ... ু`; `page-046.txt`: `ঝু ঁকি`; `page-031.txt`: `দোঅাঁশ`). Per instructions, none of these were manually corrected.

---

## 3. Table Pages

### Structured Tables (Pipe-delimited rows)
- **সারণী ১** (BRRI inbred varieties & pedigree): `PDF 9–12` (printed `7–10`)
- **সারণী ২** (Season & variety characteristics): `PDF 13–17` (printed `11–15`)
- **সারণী ৩** (T. Aman photoperiod sensitivity & selection): `PDF 18–21` (printed `16–19`)
- **সারণী ৪** (Aus cultivation & varieties): `PDF 22–23` (printed `20–21`)
- **সারণী ৫** (Boro characteristics & selection): `PDF 24–30` (printed `22–28`)
- **সারণী ৬** (Season-based BRRI rice varieties & cropping calendar): `PDF 36–44` (printed `34–42`)
- **সারণী ৭** (Fertilizer doses by season, duration & yield): `PDF 51–53` (printed `49–51`)
- **সারণী ৮** (LCC rules for urea top-dressing): `PDF 54` (printed `52`)
- **সারণী ৯** (AEZ-based soil fertility classes): `PDF 55` (printed `53`)
- **সারণী ১০** (Fertilizer recommendations by yield target, season & fertility): `PDF 58` (printed `56`)
- **সারণী ১১** (Approved herbicides & efficacy): `PDF 62–64` (printed `60–62`)
- **সারণী ১২** (Approved insecticides & rates): `PDF 82–83` (printed `80–81`)
- **সারণী ১৪** (Disease-tolerant rice varieties): `PDF 96` (printed `94`)
- **সারণী ১৬** (Hybrid rice fertilizer rates & application): `PDF 101–102` (printed `99–100`; prose/bulleted layout on `101–102`)
- **সারণী ১৭** (Major cropping patterns & potential): `PDF 108–109` (printed `106–107`)
- **Non-table multi-column pages** (also have `|` column separators): `PDF 5` (TOC), `PDF 130` (telephone directory, printed `128`).

### Unreliable / Garbled Tables — `UNVERIFIED`
- **PDF 74** (printed `72`, insect pest seasonal calendar): **UNVERIFIED** — rotated/vertical chart text extracted out of order as single-character fragments (`মাস | ষ্ঠ | ঢ় | ণ | ক © ত | ...`).
- **PDF 93** (printed `91`, disease seasonal calendar): **UNVERIFIED** — rotated/vertical chart text extracted out of order as single-character fragments (`মাস | ষ্ঠ | ঢ় | ণ | ক © ত | ...`).

*(Note: Multi-page tables such as `সারণী ১–৭` and `সারণী ১১–১২` wrap multi-line cells and vertically merged season headers across rows; exact cell-to-column binding should be verified against the PDF before structured ingestion.)*

---

## 4. Five Check Pages (For Verification)

### Check 1 — Fertilizer Table 1: `page-052.txt` (PDF 52 | Printed 50, `সারণী ৭` cont.)
- **Header:** `মওসুম   জীবনকাল | ইউরিয়া-টিএসপি/ডিএপি-এমওপি-  প্রয়োগ পদ্ধতি*` / `জিপসাম-দস্তা (মনোহাইড্রেট)` / `গ্রাম/শতাংশ`
- **Sample rows:**
  - `১৩৫-১৪৫ দিন (মধ্যম মেয়াদি জাত) | ৭৫০-২৪০-৪২৫-২৭০-২০` (note: `আমন` season label spans from `page-051.txt`)
  - `১২৫ দিনের কম (স্বল্প মেয়াদি জাত) | ৭০০-২১০-৩৪০-২৩০-২০`
  - `বোরো ১৫০ দিনের বেশি (দীর্ঘ মেয়াদি জাত) | ১৫০০-৩৬০-৬৭০-৪০০-২৫`
  - `১৫০ দিনের কম (স্বল্প মেয়াদি জাত ও ব্রি ধান৫০ (সুগন্ধি), ব্রি ধান৬৩, ব্রি ধান৮১ | ১২০০-৩৬০-৬০০-৪০০-২৫`
- **Status:** Readable; numbers and hyphenated dose tuples intact, multi-line application notes wrap in the right column.

### Check 2 — Fertilizer Table 2: `page-058.txt` (PDF 58 | Printed 56, `সারণী ১০`)
- **Title:** `সারণী ১০। ফলন মাত্রা, মওসুম ও মাটির উর্বরতা-ভিত্তিক সার প্রদানের সুপারিশ।`
- **Columns:** `উর্বরতার শ্রেণি | ইউরিয়া | টিএসপি/ডিএপি | এমওপি | জিপসাম | জিঙ্ক সালফেট` (গ্রাম/শতাংশ)
- **Sample rows:**
  - `বোরো (ফলন মাত্রা ৭.৫ ± ০.৭৫ টন/হেক্টর)` -> `অতি নিম্ন | ১৭৫০ | ৭০০ | ৮৪০ | ৪৭২ | ৪৫`
  - `রোপা আমন (ফলন মাত্রা ৫.০ ± ০.৫০ টন/হেক্টর)` -> `মধ্যম | ৪৪৫ | ১৫০ | ২০২ | ১৩৫ | ৬`
  - `রোপা আউশ (ফলন মাত্রা ৪.০ ± ০.৪০ টন/হেক্টর)` -> `অতি নিম্ন | ৭৮৭ | ২৮০ | ৫০০ | ১৩১ | ২৫`
- **Status:** Cleanly aligned; all 6 columns and numeric values extracted cleanly.

### Check 3 — Sowing Date Table: `page-037.txt` (PDF 37 | Printed 35, `সারণী ৬` cont.)
- **Title:** `সারণী ৬। ক্রমশ।` (`রোপা আউশ`)
- **Columns:** `জাত | বীজ বপন | চারার বয়স | চারার দূরত্ব (সেমি) | সারির দূরত্ব (সেমি) | ফসল কর্তনের সময়`
- **Sample rows:**
  - `বিআর১ | ১৫ চৈত্র-৫ বৈশাখ (২৯ মার্চ-১৮ এপ্রিল) | ২০-২৫ | ১৫ | ২০ | ১৫ শ্রাবণ-৫ ভাদ্র (৩০ জুলাই-২০ আগস্ট)`
  - `ব্রি ধান৮২ | ৮ চৈত্র-২ বৈশাখ (২২ মার্চ-১৫ এপ্রিল) | ১৫-২০ | ১৫ | ২০ | ২-১৮ শ্রাবণ (১৭ জুলাই-২ আগস্ট)`
  - `ব্রি ধান৮৫ | ৮ চৈত্র-২ বৈশাখ (২২ মার্চ-১৫ এপ্রিল) | ২০-২৫ | ১৫ | ২০ | ১০-২৬ শ্রাবণ (২৫ জুলাই-১০ আগস্ট)`
- **Status:** Cleanly aligned; Bangla and Gregorian date ranges preserved accurately.

### Check 4 — Text Page 1: `page-031.txt` (PDF 31 | Printed 29)
- **Sections:** `ধান চাষের উন্নত পদ্ধতি`, `বীজ বাছাই`, `বীজ শোধন ও জাগ দেয়া`, `বীজতলা তৈরী`
- **Sample facts:** `দশ (১০) লিটার পরিষ্কার পানিতে ৩৭৫ গ্রাম ইউরিয়া সার ভালভাবে মেশান। এবার ১০ কেজি বীজ ছেড়ে...`; `৫২-৫৫ ডিগ্রি সেলসিয়াস (হাতে সহনীয়) তাপমাত্রার গরম পানিতে ১৫ মিনিট বীজ ডুবিয়ে রাখলে জীবাণুমুক্ত হয়।`
- **Status:** Clean prose; one minor Bijoy spelling artifact (`দোঅাঁশ`).

### Check 5 — Text Page 2: `page-046.txt` (PDF 46 | Printed 44)
- **Sections:** Double-transplanting (`দ্বিরোপণ`) continuation & `সার ব্যবস্থাপনা`
- **Sample facts:** `সাধারণত মওসুমভেদে ২৫-৪০ দিন পর ঘনভাবে রোপণকৃত জমি হতে গোছা উত্তোলন করে মূল জমিতে ২০ × ২০ সেন্টিমিটার দূরত্বে রোপণ (দ্বিরোপণ) করা হয়।`; `বোরো মওসুমে ব্রি ধান২৯ এবং আমন মওসুমে ব্রি ধান৪৯ অধিক উপযোগী।`
- **Status:** Clean prose; one minor spacing artifact (`ঝু ঁকি`).
