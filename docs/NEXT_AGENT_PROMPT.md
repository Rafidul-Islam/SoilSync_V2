# SoilSync — Stage 1 Plot Twin: Implementation Prompt for the Next Agent

> **Path note (v0.2):** the web app moved to `frontend/`, so `src/...` paths in this document now live under `frontend/src/...`. Stage 2 code lives in `backend/src/`.

## Mission

Implement **Stage 1 of SoilSync's three-stage workflow: the Plot Twin**.

This is the next implementation milestone after the documentation and product-alignment work. Do **not** implement Stage 2 (Maladaptation Firewall) or Stage 3 (Verification Engine) yet. Stage 1 must produce an honest, useful, tested plot state that the later stages can build on.

---

## 1. Repository and starting state

Work in:

```text
/home/rafid/Documents/nsac/ui/SoilSync
```

The working tree contains uncommitted documentation, metadata, UI-copy and test changes. Treat them as user work. Run `git status` before editing, do not revert unrelated changes, and do not rewrite the docs unless the implementation changes a documented contract or status.

Current stack and state:

- React 19 + TypeScript + Vite 8 + Tailwind CSS 4.
- No router. Navigation is `useState` in `src/App.tsx`.
- Five active tabs: `field`, `explore`, `rotations`, `brief`, `guide` (`src/navigation.ts`).
- Live, key-free services: NASA POWER 2001–2020 climatology, SoilGrids, Open-Meteo current weather (`src/services/locationDataService.ts`).
- Four representative Barind fields with deterministic 2019–2025 monthly sample records (`src/data/sampleFields.ts`). These are **sample**, not live observations.
- Existing rotation engine, map/timeline, printable review brief, bilingual guide and optional expert HUD.
- Stage 2 and Stage 3 do not exist in code.
- Tests: Vitest + Testing Library. All 241 tests currently pass. Do not break them.

Read first:

1. `README.md`
2. `docs/PRODUCT.md` §4, Stage 1
3. `docs/ARCHITECTURE.md` §3–6 and §12 Phase B
4. `docs/DATA_SOURCES.md` §1–3, §6, §10, §12
5. `docs/EXECUTION_PLAN.md` §2, §6, §9
6. `docs/decisions/ADR-001-resilience-workflow-pivot.md`
7. `docs/decisions/ADR-002-evidence-first-ai-and-verification.md`
8. `docs/decisions/ADR-003-browser-first-demo-and-live-adapters.md`
9. `.kiro/steering/soilsync-context.md`

Then inspect:

- `src/App.tsx` — shell, `WorkspaceConfig`, persistence, `FieldSetupScreen` props.
- `src/components/FieldSetupScreen.tsx` — map, pin, `locationPin`, `realMapPin`, `LocationDataPanel` block.
- `src/components/LocationDataPanel.tsx` — async data-card/error pattern.
- `src/components/RealMap.tsx` — Leaflet loading, GPS, manual coordinates.
- `src/services/locationDataService.ts` — `fetchLocationData`, cache and types.
- `src/data/sampleFields.ts` — `SampleField`, `series`, provenance.
- `src/types.ts` — shared types; add Stage 1 types without deleting legacy types.
- `src/components/ui.tsx` — `Pill`, `SectionHeading`, `MetricBar`, `InfoTip`, `tr`.
- `src/test/` — test conventions and setup.

---

## 2. Non-negotiables

1. **Stage 1 is descriptive, not prescriptive.** The Plot Twin reports a modeled state. It does not recommend a crop, input, irrigation dose or financial product.
2. **Label every value.** Use `LIVE`, `CACHED`, `SAMPLE`, `MODELED`, `MISSING` or `PLANNED`. Never present climatology as a forecast or sample data as a field observation.
3. **Show the prior, the adjustment and the posterior.** The three field checks adjust a coarse prior; do not hide that inside a single score.
4. **No fabricated precision.** POWER is a 0.5° × 0.625° grid, SoilGrids is a 250 m prior, and a farmer's three answers are bounded adjustments. Say so in the UI.
5. **Bangla first.** Every new user-facing string must be a `Localized { en, bn }`. Use `tr(lang, value)`.
6. **No legacy claims.** Never reuse `99.2% MATCH`, `6 SENSORS VERIFIED`, `Aquifer risk: Negligible` or any old NASA Space Apps copy.
7. **No Stage 2/3 leakage.** Do not add action selection, firewall verdicts, threshold citations, checkpoints, proofs, signing or partner-benefit cards.
8. **Keep the existing app working.** The five-tab field/rotation workspace must continue to function. Do not rename tabs to Plot/Action/Proof yet.
9. **Browser-first.** Use public, key-free APIs. No secrets in the client. Every network call must time out and degrade gracefully.
10. **Privacy.** Farmer name and phone stay device-local. Peer cohorts are aggregate sample data with no PII.

---

## 3. Scope

### In scope

- Three field-reality checks.
- Open-Meteo 14-day forecast adapter.
- A pure, tested Plot Twin engine.
- Sample peer-plot cohorts.
- A Plot Twin card with states, anomaly window, confidence, source status and an evidence drawer.
- Safe workspace persistence and migration.
- Bilingual copy and tests.
- Documentation/status updates where implementation changes the docs.

### Out of scope

- Action catalogue, maladaptation rules, RAG, citations for thresholds.
- Checkpoints, Verifiable Resilience Proof, signatures, QR, partner benefits.
- Live Sentinel-2, WaPOR or CGIAR adapters.
- New navigation stages or deleting quarantined legacy screens.
- Yield, insurance, loan or carbon-credit claims.
- A new router, state library or backend.

---

## 4. Domain contracts

Add these to `src/types.ts`. Keep the shapes stable and export them. If you add or rename fields, update `docs/ARCHITECTURE.md` §4 at the same time.

```ts
export type DataStatus =
  | 'live'
  | 'cached'
  | 'sample'
  | 'modeled'
  | 'missing'
  | 'planned';

export interface FieldRealityCheck {
  elevationPosition: 'low' | 'medium' | 'high';
  moistureFeel: 'dry' | 'moist' | 'wet';
  waterSource: 'rainfed' | 'pond' | 'shallow-tube' | 'deep-tube' | 'canal';
}

export interface AnomalyWindow {
  start: string;              // ISO date
  end: string;                // ISO date
  days: 14;
  forecastSource: string;     // e.g. 'open-meteo:best_match'
  rainfallAnomalyPct: number;
  heatAnomalyC: number;
  drySpellDays: number;
  heavyRainDays: number;
  hotDays: number;
  confidence: 'low' | 'medium' | 'high';
  dataStatus: DataStatus;
}

export interface PeerCohort {
  size: number;
  similarity: number;         // 0–1
  years: number[];
  outcomeSummary: Localized;
  caveat: Localized;
}

export interface EvidenceRef {
  id: string;
  kind: 'weather' | 'soil' | 'field-check' | 'peer';
  title: Localized;
  source: string;
  observedAt?: string;
  value?: number | string;
  unit?: string;
  resolution?: string;
  confidence?: number;
  caveat: Localized;
  dataStatus: DataStatus;
}

export interface PlotTwin {
  id: string;
  fieldId: string;
  pin: { lat: number; lng: number; source: 'pinned' | 'sample' };
  checkedAt: string;
  checks: FieldRealityCheck;
  state: {
    moistureRegime: 'deficit' | 'watch' | 'adequate' | 'excess';
    heatExposure: 'low' | 'moderate' | 'high';
    drainageRisk: 'low' | 'moderate' | 'high';
    irrigationDependence: 'low' | 'moderate' | 'high';
  };
  prior: PlotTwin['state'];
  adjustments: Localized[];
  anomalyWindow: AnomalyWindow;
  peerCohort: PeerCohort;
  evidence: EvidenceRef[];
  confidence: number;         // 0–1
  confidenceFactors: {
    sourceQuality: number;
    freshness: number;
    checkCompleteness: number;
    peerSupport: number;
  };
  dataStatus: Record<string, DataStatus>;
}
```

For `EvidenceRef`, use `'weather'` for POWER/Open-Meteo, `'soil'` for SoilGrids, `'field-check'` for farmer answers and `'peer'` for sample cohorts. Extend the documented union in `docs/ARCHITECTURE.md` §4.4 if needed.

Use `PlotTwin.dataStatus` keys such as `climate`, `forecast`, `soil`, `peer`, `state` and `location`. That is what the UI should read for source chips.

---

## 5. Data sources and status

### 5.1 Open-Meteo 14-day forecast (new adapter)

Create `src/services/forecastService.ts`.

Suggested endpoint:

```text
https://api.open-meteo.com/v1/forecast
  ?latitude={lat}
  &longitude={lng}
  &daily=precipitation_sum,temperature_2m_max,temperature_2m_min,temperature_2m_mean,relative_humidity_2m_mean,wind_speed_10m_max,et0_fao_evapotranspiration
  &forecast_days=14
  &timezone=auto
```

Suggested exported shapes:

```ts
export interface DailyForecast {
  date: string;
  precipMm: number;
  tmaxC: number;
  tminC: number;
  tmeanC: number;
  rhPct: number;
  windKmh: number;
  et0Mm: number;
}

export interface ForecastResult {
  source: 'open-meteo';
  lat: number;
  lng: number;
  days: DailyForecast[];
  fetchedAt: number;
}
```

Requirements:

- No API key.
- Validate the response: 14 days, finite numbers, matching array lengths.
- Use `AbortSignal.timeout(10000)`.
- Return `null` on non-OK, malformed data or timeout; never throw into the UI.
- Cache by coordinate rounded to 0.01° with a short TTL (e.g. 30 minutes).
- Export `clearForecastCache()` for a refresh control.
- Label the result `live` on a successful fetch, `cached` on a cache hit, `sample` on fallback.
- Do not use `field.series` as the current 14-day window.

### 5.2 Existing sources

- **NASA POWER climatology** (`fetchLocationData().climate`) is the anomaly baseline. `monthly.precipMm` is a **monthly total** even though the interface comment is ambiguous. For a 14-day baseline, use `monthly.precipMm * 14 / daysInMonth` (or sum per day across the window).
- **SoilGrids** (`fetchLocationData().soil`) is a 250 m prior. Use clay/sand/pH/SOC for drainage context; never call it a soil test.
- **Open-Meteo current weather** (`fetchLocationData().weather`) is current conditions, not a forecast.
- **Sample field series** is 2019–2025 sample data. Use it only for peer/context or deterministic fallback, never as current observation.

### 5.3 Sample fallback

If the forecast or POWER call fails:

- Build a deterministic 14-day sample window from the selected field's climatology/sample series.
- Set `dataStatus` to `sample` and confidence to `low`.
- Show a visible `SAMPLE` chip and a sentence such as “Sample 14-day window — not a forecast. Live Open-Meteo data is unavailable.”
- Keep the rest of the Plot Twin usable offline.

---

## 6. Algorithm

Implement the pure logic in `src/lib/plotTwin.ts`. Keep network calls out of this file.

### 6.1 Build the anomaly window

For the next 14 dates:

```text
baselineRainMm = sum over dates of climate.monthly[month].precipMm / daysInMonth
baselineMeanTempC = mean over dates of climate.monthly[month].tempC
windowRainMm = sum(forecast.precipMm)
windowMeanTempC = mean(forecast.tmeanC)
rainfallAnomalyPct = baselineRainMm > 5
  ? ((windowRainMm - baselineRainMm) / baselineRainMm) * 100
  : 0
heatAnomalyC = windowMeanTempC - baselineMeanTempC
drySpellDays = longest consecutive run with precipMm < 2
heavyRainDays = count(precipMm >= 30)
hotDays = count(tmaxC >= 35)
```

- If `baselineRainMm <= 5`, expose `rainfallAnomalyPct = 0` and add a caveat: “Low rainfall baseline; percentage anomaly is not meaningful.”
- Confidence:
  - `high` — live forecast, fetched recently, 14 valid days.
  - `medium` — cached forecast, or a live forecast near the end of its lead time.
  - `low` — sample fallback or missing baseline.
- Every threshold here is a **modeling choice for Stage 1**, not an agronomic recommendation. Document it in code comments and in the evidence drawer.

### 6.2 Derive the prior state

Use explicit rules, not a black box.

**Moisture regime**

```text
deficit  if rainfallAnomalyPct <= -40 or drySpellDays >= 7
excess   if rainfallAnomalyPct >= 60 or heavyRainDays >= 2
watch    if rainfallAnomalyPct <= -15 or drySpellDays >= 4
adequate otherwise
```

**Heat exposure**

```text
high     if hotDays >= 5 or heatAnomalyC >= 2
moderate if hotDays >= 2 or heatAnomalyC >= 1
low      otherwise
```

**Drainage risk**

```text
high     if heavyRainDays >= 2 and clay >= 30
moderate if heavyRainDays >= 1 or clay >= 35
low      otherwise
```

**Irrigation dependence**

```text
rainfed      -> high
shallow-tube -> moderate, high if moisture regime is deficit
deep-tube    -> low physical dependence, plus an aquifer-pressure note
pond/canal   -> moderate, plus a reliability note
```

### 6.3 Apply the three field checks

The checks are bounded adjustments to the prior, not measurements.

- **Moisture feel**
  - `dry` → one step drier (adequate → watch → deficit).
  - `wet` → one step wetter (adequate → excess, watch → adequate, deficit → watch).
  - `moist` → no change.
- **Elevation position**
  - `low` → drainage risk one step higher.
  - `high` → drainage risk one step lower.
  - `medium` → no change.
- **Water source**
  - Apply the irrigation-dependence rule above.
  - `pond`/`canal` → drainage risk one step higher (waterlogging context).
  - `deep-tube` → add a note that physical access is better but aquifer pressure remains.
- **Heat**
  - `dry` + `rainfed` → one step higher, because the local moisture check reinforces exposure.
- Clamp every state to its allowed range.
- Record each applied adjustment as a bilingual `Localized` string for the evidence drawer.

The card must show:

```text
Prior (coarse grid) → Field-check adjustments → Posterior (Plot Twin)
```

Do not show only the posterior.

### 6.4 Peer cohort

Create `src/data/peerPlots.ts`.

- 4–6 aggregate sample cohorts keyed by field/soil class/texture/water source/elevation.
- Each cohort has `size >= 8`, `similarity` 0–1, `years`, bilingual `outcomeSummary`, bilingual `caveat`.
- Use ranges and caveats, not precise yield-loss claims. Example: “In 2 of 5 analogue years, similar sample plots reported delayed establishment; this is a sample cohort, not a measured outcome.”
- Match by field first, then by soil/texture/water source/elevation, then a generic Barind cohort.
- If no cohort meets the minimum size, return `size: 0` and let the UI say “Not enough similar plots yet.”
- No individual farmer records or PII.

### 6.5 Confidence

Compute a transparent score:

```text
sourceQuality = mean(climate, forecast, soil statuses: live=1, cached=0.8, sample=0.4, missing=0)
freshness = live forecast fetched < 6h ago ? 1 : cached/sample ? 0.6 : 0.3
checkCompleteness = answered checks / 3
peerSupport = cohort.size >= 8 ? min(1, cohort.size / 20) : 0.2

confidence =
  0.35 * sourceQuality +
  0.25 * freshness +
  0.20 * checkCompleteness +
  0.20 * peerSupport
```

- Cap at 0.55 when the forecast is sample/missing.
- Cap at 0.70 when POWER or SoilGrids is sample/missing.
- Require all three checks before showing a full Plot Twin. If checks are incomplete, show a prompt and keep the card in a draft state.
- Report the four factors in the card; do not show only the final percentage.

---

## 7. UI integration

### 7.1 New components

- `src/components/FieldRealityChecks.tsx`
  - Three questions, each with a `fieldset`/`legend` and accessible radio options.
  - Bilingual labels. Suggested Bangla:
    - Elevation: নিচু / মাঝারি / উঁচু
    - Moisture: শুকনো / স্যাঁতসেঁতে / ভেজা
    - Water source: বৃষ্টিনির্ভর / পুকুর / অগভীর নলকূপ / গভীর নলকূপ / খাল
  - A short “Why we ask” note: these adjust the coarse satellite/climate prior; they are not measurements.
  - 44 px touch targets and keyboard focus.
- `src/components/PlotTwinCard.tsx`
  - Four state tiles: moisture, heat, drainage, irrigation dependence.
  - 14-day window strip: dates, rain anomaly, heat anomaly, dry-spell days, heavy-rain days, forecast source and confidence.
  - Peer cohort summary with size, similarity, years and caveat.
  - Confidence bar with the four factors.
  - “Why this?” `<details>` drawer with prior → adjustments → posterior and evidence cards.
  - Caveat: modeled state, not a soil probe, legal boundary or guarantee.
- `src/components/SourceStatus.tsx`
  - Small chip for `LIVE`, `CACHED`, `SAMPLE`, `MODELED`, `MISSING`, `PLANNED`.
  - Bangla: লাইভ / ক্যাশে / নমুনা / মডেলকৃত / অনুপস্থিত / পরিকল্পিত.

Use `Pill`, `SectionHeading`, `MetricBar`, `InfoTip` and `tr` from `ui.tsx` where they fit. Do not create a parallel design system.

### 7.2 Where it goes

Integrate into the existing `field` tab, not a new navigation stage.

- Add a section below the map/pin and live-data area, before the priorities section.
- Determine the active location:
  1. `realMapPin` if the real map has a pin.
  2. `locationPin` if the schematic map or GPS pin is active.
  3. `{ lat: field.lat, lng: field.lng, source: 'sample' }` for the selected sample field.
- Fetch `fetchLocationData` and `fetchForecast` for the active location. The existing location service caches by 0.01°, so parallel calls are acceptable. If you can cleanly extract a shared `useLocationData` hook, do so, but do not destabilize `LocationDataPanel`.
- If the pin is far from the selected sample field, show a provenance note: “Climate is for the pin; soil/crop context is the selected sample field.” Do not imply the sample soil belongs to the pin.
- Keep `LocationDataPanel` behavior intact. It currently renders only for the real-map pin; do not remove that.
- If checks are incomplete, show the checks and a short prompt; do not fabricate defaults.
- Keep the existing “Continue” flow working.

### 7.3 Copy rules

- Use `Localized` for every new label, value and caveat.
- Never say “verified”, “proof”, “guaranteed” or “credit” in Stage 1.
- Say “modeled”, “sample”, “live” and “cached” precisely.
- Show a “what this does not tell you” line: no soil test, no within-field variation, no forecast certainty, no yield prediction.

---

## 8. Persistence

Extend the existing workspace without breaking it.

- Add `realityChecks: FieldRealityCheck | null` to `WorkspaceConfig`.
- Do **not** reuse `checks`; that is the existing review checklist in `BriefScreen`.
- Move to a new key:

```ts
const WORKSPACE_KEY = 'soilsync-workspace-v2';
const LEGACY_WORKSPACE_KEY = 'soilsync-workspace-v1';
```

- `loadWorkspace` reads v2 first, then v1, validates and migrates. Persist to v2 only.
- Validate each check value against its allowed union; discard invalid or partial data.
- Do not persist the derived `PlotTwin`, forecast or confidence; recompute them from inputs.
- Keep `cropwise-lang` unchanged.
- Keep the default field/acreage/boundary/priorities/constraints/scenario/farmer fields working.

---

## 9. Tests

Add focused tests in `src/test/`.

### Domain — `plotTwin.test.ts`

- 14-day window dates, including a month boundary.
- Baseline rainfall calculation from monthly totals.
- Zero/low baseline handling.
- Dry-spell and heavy-rain day counting.
- Heat thresholds at boundary values (34/35/36 °C; 1/2/5 hot days).
- Moisture prior rules at -40/-15/60 percent and 4/7 dry days.
- Field-check adjustments: dry → drier, wet → wetter, low elevation → higher drainage, high elevation → lower drainage, pond/canal → higher drainage.
- Irrigation dependence by water source.
- Confidence factors and caps.
- Incomplete checks → no full twin.
- Peer cohort minimum size and generic fallback.

### Service — `forecastService.test.ts`

- Mock `fetch` with a valid Open-Meteo response → 14 parsed days.
- Non-OK response → `null`.
- Malformed/missing fields → `null`.
- Cache hit → `cached`/same result; `clearForecastCache()` works.
- No real network calls.

### UI — `FieldRealityChecks.test.tsx`, `PlotTwinCard.test.tsx`

- Renders all options and Bangla labels.
- Calls `onChange` with the correct value.
- Renders the four state tiles, window, peer cohort, confidence and source chips.
- Opens “Why this?” and shows prior/adjustments/evidence.
- Renders the incomplete-checks prompt.
- Renders the sample/error state without crashing.

### Regression

- Keep the existing 241 tests passing.
- If a test must change because of intentional new UI, make the selector more specific; do not delete coverage.

---

## 10. Acceptance criteria

A reviewer must be able to:

1. Open the app, choose Tanore, and either use the sample field or pin a location.
2. Answer low elevation, dry feel, shallow tube well.
3. See a Plot Twin with moisture deficit/watch, heat exposure, drainage risk, irrigation dependence, confidence and source chips.
4. Open “Why this?” and see the prior, the adjustments and the posterior, plus evidence and caveats.
5. Switch to Bangla and see all new labels, states, caveats and source chips translated.
6. Disconnect the network, reload, and still get a clearly labelled `SAMPLE` fallback without a crash.
7. Use the existing Explore, Rotations, Brief and Guide tabs without regressions.
8. Run `npm run lint`, `npm test`, and `npm run build` successfully.

The demo path should take well under a minute and must not imply that the Plot Twin is a measurement, a forecast guarantee or an agronomic prescription.

---

## 11. Verification commands

```bash
npm run lint
npm test
npm run build
```

Also manually test:

- sample field with no pin;
- real-map pin;
- GPS/manual coordinates;
- forecast failure;
- POWER failure;
- soil failure;
- all three failures;
- Bangla/English toggle;
- mobile width;
- keyboard-only radio selection.

---

## 12. Documentation updates

Update only what the implementation changes:

- `README.md` — move “Open-Meteo 14-day forecast” and the Plot Twin from missing/planned to implemented; keep Stage 2/3 listed as not implemented.
- `docs/ARCHITECTURE.md` §4 — keep contracts in sync if you add fields.
- `docs/DATA_SOURCES.md` §1/§6/§13 — mark the forecast adapter live, with cache/TTL and fallback caveats.
- `docs/EXECUTION_PLAN.md` — tick Stage 1 items and note what remains.
- `docs/PRODUCT.md` — only if the Stage 1 UI materially differs from the written definition.
- `.kiro/steering/soilsync-context.md` — update the current-status section and new file list.

Do not claim Stage 2 or Stage 3 is implemented. Do not add partner, insurance, credit or carbon claims.

---

## 13. Final response

When done, report:

- Files added/changed.
- The exact command results for lint, test and build.
- What is live, cached, sample and modeled.
- The manual demo path and any known gaps.
- Any contract or documentation changes.
- Open questions for the human reviewer.

Do not commit unless explicitly asked.
