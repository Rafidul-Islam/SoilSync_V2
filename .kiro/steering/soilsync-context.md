# SoilSync — Project Context for AI Collaborators

> **Read this before changing code.** It describes the current repository and the target product. When this file and the code disagree, inspect the code and update the docs.

**Event:** AI Builders Congress 2026, Bangladesh · Team Arekta Team.
**Product status:** Stage 1 (plot twin) and Stage 2 (maladaptation firewall + RAG assistant, in `backend/`) are implemented. Stage 3 (verification + proof) is next. Repo layout: `frontend/` (React SPA) and `backend/` (Express API), npm workspaces. See [`../../docs/PRODUCT.md`](../../docs/PRODUCT.md) and [`../../docs/EXECUTION_PLAN.md`](../../docs/EXECUTION_PLAN.md).

---

## 1. What SoilSync is

**One sentence:** SoilSync turns a farmer's GPS pin and three field checks into a plot-specific action stress test, then verifies the adopted safer action with satellite evidence so insurers, lenders and programmes can reward resilience.

**The 30-second flow**

| Stage | Farmer does | SoilSync does | Output |
|---|---|---|---|
| **1. Plot Twin** | Drops a pin, answers three field-reality checks | Pulls NASA POWER, Sentinel-2 NDVI, WaPOR and CGIAR context; adjusts the coarse prior with local evidence; finds peer plots | A plot state with confidence and sources |
| **2. Maladaptation Firewall** | Selects the planned action | Builds the next 14-day anomaly window; retrieves failure modes from vetted manuals; applies deterministic threshold rules | `PASS` / `MALADAPTATION WARNING` / `INSUFFICIENT EVIDENCE`, a safer pivot and citations |
| **3. Verification Engine** | Adopts the pivot and returns at the checkpoint | Evaluates Sentinel-2 NDVI/NDMI, WaPOR context, weather and attestation | A **Verifiable Resilience Proof** linked to a partner benefit |

The plot twin is a **modeled state**, not a soil probe. A firewall verdict is **not a guarantee**. A proof is a **signed evidence bundle**, not an insurance contract, loan approval or carbon credit.

---

## 2. Non-negotiables

1. **Evidence before generation.** Deterministic rules decide verdicts. Retrieval supplies citations. The language model may explain, not invent thresholds or citations.
2. **No source, no claim.** Every threshold, failure mode and pivot needs a source, year and region. If evidence is missing or conflicting, return `insufficient_evidence`.
3. **Assistive, not prescriptive.** Never order seed, fertiliser, pesticide, irrigation or finance. Human extension review and local validation remain part of the decision.
4. **Label every value.** Use `LIVE`, `CACHED`, `SAMPLE`, `MODELED`, `MISSING` or `PLANNED`. Never present sample data or climatology as a live observation or forecast.
5. **Bangla first.** Every user-facing string is bilingual via `Localized { en, bn }`. Bangla is the farmer path; English is for judges, extension officers and researchers.
6. **Do not reuse legacy claims.** The removed `NasaProofScreen.tsx` and old NASA Space Apps documents contained unsupported claims such as `99.2% MATCH`, `6 SENSORS VERIFIED` and `Aquifer risk: Negligible`. They must not appear in new copy.
7. **Proof semantics.** A proof states what it does and does not prove. It is not a guarantee, policy, loan approval, carbon credit or yield measurement.
8. **No blockchain at MVP.** Canonical JSON + SHA-256 + Ed25519. No tokens, wallets or gas.
9. **Privacy by default.** Farmer name and phone stay device-local in the demo. Partner access is consent-scoped and selective. No exact PII in a public QR.
10. **Offline-safe demo.** The core demo path must work with sample fallback when an API is slow or unavailable.

---

## 3. Current status

### Implemented

- Field onboarding: four representative Barind fields, GPS geolocation, manual pin, schematic SVG map, real Leaflet map, drawn boundary, GeoJSON upload.
- Live key-free data for a pinned location: NASA POWER 2001–2020 climatology, SoilGrids soil properties, Open-Meteo current weather.
- **Open-Meteo 14-day forecast** adapter (`src/services/forecastService.ts`): live fetch, 30-min in-memory cache, sample-climatology fallback, `LIVE`/`CACHED`/`SAMPLE` labels.
- **Stage 1 Plot Twin** (`src/lib/plotTwin.ts`, `src/components/PlotTwinCard.tsx`, `src/components/FieldRealityChecks.tsx`):
  - Three field-reality checks (elevation position, moisture feel, water source).
  - Coarse prior derived from the 14-day anomaly window (rainfall/heat/dry-spell/heavy-rain rules).
  - Field-check adjustments applied on top of the prior.
  - Posterior state: moisture regime, heat exposure, drainage risk, irrigation dependence.
  - Confidence score with four factors (source quality, freshness, check completeness, peer support).
  - Peer cohort matching from `src/data/peerPlots.ts` (6 aggregate sample cohorts).
  - Evidence drawer (prior → adjustments → posterior) with `SourceStatus.tsx` chips.
  - Bilingual strings throughout.
- Deterministic 2019–2025 monthly sample series for Tanore, Godagari, Niamatpur and Nachole, labelled as sample.
- Map and timeline with moisture, heat, erosion and frost overlays; monthly scrubber; climate sensitivity lab.
- Transparent rotation engine with weighted scoring, uncertainty ranges, feasibility flags and five-part explainability.
- Printable/downloadable Extension Agent Review Brief with a local validation checklist.
- Bilingual guide, glossary, source transparency and an optional lazy-loaded expert HUD.
- Workspace persistence migrated to `soilsync-workspace-v2` (reads v1 for migration).

### Not implemented

- Stage 2: action catalogue, 14-day anomaly engine for firewall, adversarial retrieval, threshold rules, citations, firewall verdicts or safer pivots.
- Stage 3: satellite checkpoints, proof builder, signing, QR verification or partner benefit integration.
- Live Sentinel-2, WaPOR or CGIAR CSO adapters.
- Any real insurance, MFI, carbon or water-credit transaction.
- A validated yield, premium or credit outcome.

---

## 4. Tech stack and commands

| Layer | Choice | Notes |
|---|---|---|
| UI | React 19 + TypeScript | No router; tab state in `App.tsx` |
| Build | Vite 8 | Dev server on port 3000, `--host=0.0.0.0` |
| Styling | Tailwind CSS 4 via `@tailwindcss/vite` | Light farmer workspace + dark HUD theme in `index.css` |
| Maps | Leaflet + dependency-free SVG | `RealMap.tsx` for tiles; `FieldMap.tsx` for offline schematic overlays |
| Charts | Dependency-free SVG | `MetricTimeChart.tsx` |
| Motion | `motion/react` | HUD only; keep the farmer path calm |
| Icons | Material Symbols CDN; Lucide in parts of the HUD | |
| Domain | Pure TypeScript | `src/lib/rotationEngine.ts` is deterministic and unit-tested |
| Tests | Vitest + Testing Library (jsdom) | Tests in `src/test/` |
| Persistence | `localStorage` | Device-only; no server account |
| Server | None in the active demo | `express` / `@google/genai` remain in `package.json` from earlier scaffolding and are not used by `src/` |

```bash
npm install
npm run dev      # Vite on http://localhost:3000
npm run lint     # tsc --noEmit
npm test         # vitest run
npm run build    # production bundle → dist/
```

No API key is required for the demo. Optional live POWER monthly fetch: `VITE_NASA_POWER=1 npm run dev`.

---

## 5. Repository map

```text
src/
  main.tsx                      React root
  App.tsx                       shell, tab/view state, workspace persistence, rotation engine call
  types.ts                      shared domain types (active + legacy)
  navigation.ts                 five active NAV_TABS
  i18n.ts                       language load/save + gate strings; key `cropwise-lang`
  index.css                     farmer light theme + HUD dark theme
  components/
    active shell
      LanguageGate.tsx          first screen: pick Bangla or English
      Header.tsx                sticky header, field name, tab strip, language toggle
      BottomNav.tsx             mobile bottom nav for five tabs
      Logo.tsx
      FieldSetupScreen.tsx      Stage 1 base: field picker/pin, real + schematic maps, acreage, priorities, constraints
      LocationDataPanel.tsx     live data cards for a pinned location
      RealMap.tsx               Leaflet map, GPS button, pin/draw/GeoJSON
      FieldMap.tsx              offline SVG map with vulnerability zones
      ExploreScreen.tsx         map, timeline, climate scenario lab
      RotationsScreen.tsx       strategy comparison and explainability
      BriefScreen.tsx           printable/downloadable review brief + checklist
      GuideScreen.tsx           glossary, sources, guardrails, HUD entry
      CommandCenter.tsx         lazy expert HUD (evidence/QA view)
      JarvisVoiceAssistant.tsx  HUD voice/assistant panel, used by CommandCenter
      hud/                      HUD primitives (panels, gauges, telemetry, boot sequence)
      map/                      HUD orbital map + spectral layer control
      ui.tsx                    shared primitives: tr, InfoTip, Pill, SectionHeading, MetricBar, RiskBadge, EmptyHint, StatCard
    quarantined legacy (not rendered by App.tsx)
      FieldTrackerStep1.tsx, FieldTrackerStep2.tsx, CropComparisonScreen.tsx,
      AiSahayakScreen.tsx, MyFarmScreen.tsx, NasaProofScreen.tsx,
      AcreageModal.tsx, ExportModal.tsx, ProfileModal.tsx, FarmerCard.tsx
  data/
    sampleFields.ts             four fields, 2019–2025 deterministic series, indicators, source links
    nasa_power_climatology_2001_2020.json   captured POWER snapshot
    nasaFusedTelemetry.ts       HUD-only fused sample telemetry + glossary
    barindData.ts               legacy context/economics for quarantined screens
    rotationEngine.ts           legacy duplicate of the lib engine
  lib/
    rotationEngine.ts           scenario, diagnostics, scoring, explainability
  services/
    locationDataService.ts      live POWER climatology + SoilGrids + Open-Meteo, in-memory cache
    nasaClient.ts               adapter status + optional POWER monthly fetch
  test/                         Vitest suites
docs/
  PRODUCT.md, ARCHITECTURE.md, DATA_SOURCES.md, EXECUTION_PLAN.md
  decisions/                    ADR-001 pivot, ADR-002 evidence-first AI, ADR-003 browser-first demo
```

**Do not edit quarantined screens unless you are deleting or deliberately reviving them.** Their assumptions and claims are stale.

---

## 6. Runtime architecture

### Views and navigation

- `App.tsx` owns `lang`, `view: 'workspace' | 'hud'`, `activeTab`, `workspace`, `selectedStrategyId`.
- Active tabs: `field`, `explore`, `rotations`, `brief`, `guide`.
- `AppTab` still includes legacy ids (`field-tracker`, `crop-comparison`, `ai-sahayak`, `my-farm`, `nasa-proof`) for the quarantined screens. Do not add them to navigation.
- `CommandCenter` is lazy-loaded. It is an expert showpiece, not the primary farmer path.
- Deep links: `?lang=bn|en` and `?tab=field|explore|rotations|brief|guide`.

### State and persistence

```ts
interface WorkspaceConfig {
  fieldId: string;
  acre: number;
  boundary: MapPoint[];
  boundarySource: 'sample' | 'drawn' | 'geojson' | 'pinned';
  priorities: PriorityWeights;       // water, soil, erosion, nitrogen, forage, income
  constraints: FieldConstraints;     // irrigation, equipment, marketAccess
  scenario: ClimateScenario;         // rainfallDeltaPct, tempDeltaC
  farmerName: string;
  farmerPhone: string;
  checks: Record<string, boolean>;   // BriefScreen review checklist
  realityChecks: FieldRealityCheck | null;  // Stage 1 field checks
}
```

- Persisted as `soilsync-workspace-v2`; reads `soilsync-workspace-v1` for migration.
- Language persisted as `cropwise-lang` (do not rename without a migration).

### Current data flow

1. `App.tsx` selects a `SampleField` and runs `runRotationEngine(field, priorities, constraints, scenario)` in `useMemo`.
2. `FieldAnalysis` is passed to Explore, Rotations and Brief.
3. `FieldSetupScreen` owns map mode, pin, drawing and GeoJSON. A real-map pin triggers `locationDataService.fetchLocationData(lat, lng)`.
4. `BriefScreen` builds a printable text brief from the selected strategy and checklist.
5. `GuideScreen` documents sources, confidence and guardrails.

### Rotation engine

`runRotationEngine` applies the climate scenario to the 84-month series, derives diagnostics, scores five templates with a transparent weighted sum, applies constraint penalties and builds bilingual explainability. It is pure and tested. Keep it working while the new workflow is built; it becomes a secondary evidence view.

---

## 7. Data and services

### Live now (key-free, browser-side)

| Source | What | Caveat |
|---|---|---|
| NASA POWER climatology | 2001–2020 monthly means for T2M, PRECTOTCORR, RH2M, solar | 0.5° × 0.625° (~50 km); baseline, not forecast |
| SoilGrids (ISRIC) | pH, SOC, clay, sand, bulk density, N, CEC at 0–30 cm | 250 m prior; not a lab test |
| Open-Meteo | Current weather | Model/grid representation; check terms for production |

### Sample now

- Four Barind fields with deterministic January 2019 – December 2025 monthly records.
- Seasonal anchors are POWER climatology and published SMAP/ECOSTRESS/Landsat ranges.
- Series include NDVI, EVI, SMAP surface/root moisture, GRACE-FO context, ESI, LST, ET, rainfall, Tmax/Tmin, frost days, solar, optical coverage and quality flags.
- **Always label as sample.** Do not describe them as live observations.

### Planned

- Open-Meteo 14-day forecast (next adapter; unlocks Stage 2).
- Sentinel-2 L2A NDVI (10 m) / NDMI (20 m) with cloud masking and valid-observation counts.
- FAO WaPOR AETI/NPP/AGBP. **Coverage must be verified:** Levels 2–3 are Africa/Near East; Level 1 is documented as global at 300 m but is far coarser than a small plot. NPP/AGBP is a biomass/CO₂-uptake proxy, not soil carbon.
- CGIAR Climate Security Observatory context. **Bangladesh coverage must be verified.** Regional context only.
- Curated knowledge pack from FAO, CGIAR, BRRI, BARI, DAE, BMDA/WARPO, SRDI and peer-reviewed papers.

### Full source matrix

See [`../../docs/DATA_SOURCES.md`](../../docs/DATA_SOURCES.md) for resolution, cadence, licensing, data-quality gates and banned claims.

---

## 8. Target design (do not assume it exists)

### Domain contracts to add in `src/types.ts`

- `DataStatus`
- `FieldRealityCheck` (elevation position, moisture feel, water source)
- `AnomalyWindow` (14 days, forecast source, rainfall/heat/dry-spell/heavy-rain anomalies, confidence)
- `PeerCohort`
- `PlotTwin`
- `ActionPlan` / `ActionType`
- `TriggeredThreshold`, `Citation`
- `FirewallVerdict` (`pass | warning | insufficient_evidence`)
- `CheckpointIndicator`, `VerificationCheckpoint`, `CheckpointStatus`
- `ResilienceProof`
- `EvidenceRef`

The full shapes are in [`../../docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md) §4. Keep them stable so adapters and UI can evolve independently.

### New files added in Stage 1

```text
src/lib/plotTwin.ts               pure engine: anomaly calc, prior derivation, check adjustments, confidence
src/data/peerPlots.ts             6 aggregate sample cohorts, findPeerCohort()
src/services/forecastService.ts   Open-Meteo 14-day fetch, cache, clearForecastCache()
src/components/FieldRealityChecks.tsx  three-question form, bilingual, 44px targets
src/components/PlotTwinCard.tsx   state tiles, anomaly window, peer cohort, confidence, evidence drawer
src/components/SourceStatus.tsx   LIVE/CACHED/SAMPLE/MODELED/MISSING/PLANNED chips
src/test/plotTwin.test.ts         49 domain tests
src/test/forecastService.test.ts  10 service tests
src/test/FieldRealityChecks.test.tsx  7 UI tests
src/test/PlotTwinCard.test.tsx    11 UI tests
src/test/SourceStatus.test.tsx    8 UI tests
```

### Remaining suggested files (Stage 2+)

```text
src/data/actions.ts, checkpoints.ts, knowledge/*.json
src/lib/maladaptationEngine.ts, verificationEngine.ts, proof.ts
src/services/sentinel2Service.ts, waporService.ts, knowledgeRetrievalService.ts
src/components/ActionFirewallScreen.tsx, ProofScreen.tsx, CitationDrawer.tsx
```

### Target UI flow

`Plot → Action → Proof → Guide`, with a persistent progress indicator. Keep the current map/timeline and rotation comparison as secondary “see the season” / “compare practices” views if time allows. Do not rename tabs to the new stages until the screens behind them implement those stages.

### Decision authority

| Component | Role |
|---|---|
| Deterministic rules | Decide the verdict |
| Retrieval | Supplies passages, thresholds and citations |
| Language model | Explains the rule result; cannot add claims |
| Agronomist | Approves rules and knowledge pack |

### Verification design

- Checkpoint at day 7: Sentinel-2 NDVI stability vs plot baseline, minimum valid observations.
- Checkpoint at day 14: NDMI/moisture stability, WaPOR context (if coverage), weather exposure, farmer + extension attestation.
- Statuses: `verified`, `partial`, `failed`, `insufficient_data` (and `not_adopted` if needed).
- Proof: canonical JSON, SHA-256, Ed25519 signature, QR/verification link, evidence, model/rule versions, caveats, selective disclosure.
- Do not claim carbon/water credits. MRV requires a certified methodology, soil sampling and a registry.

---

## 9. UI and code conventions

- Use `Localized` for every user-visible string; use `tr(lang, value)` from `ui.tsx`.
- Reuse `Pill`, `SectionHeading`, `MetricBar`, `InfoTip`, `RiskBadge`, `StatCard`, `EmptyHint` before creating new primitives.
- One decision per screen. Put thresholds, citations and uncertainty behind a clear “Why?” control.
- Show source/status chips next to values. Missing data is a state, not an empty space.
- Minimum 44 px touch targets, visible focus, semantic headings, no motion-heavy effects on the farmer path.
- Print styles must keep the brief and proof readable; PDF/text export is required.
- Do not add a router library. Keep navigation in `App.tsx` for the hackathon.
- Keep domain logic pure and side-effect free. Put network calls in `src/services/` and inject results at the edges.
- TypeScript is strict; avoid `any`; prefer discriminated unions for statuses.
- Keep comments about *why*, not *what*. Do not leave commented-out code or stale TODOs.
- Tests go in `src/test/` and should cover boundary values, missing data and refusals, not just the happy path.
- Update the relevant docs and ADRs when a decision changes.

---

## 10. Testing and verification

Before handing off or demoing:

```bash
npm run lint
npm test
npm run build
```

Also check:

- every doc link resolves;
- no stale `NASA Space Apps` copy in active UI/metadata;
- every displayed number is labelled live/sample/modeled;
- the demo works with the network disabled;
- a warning scenario, a PASS scenario and an `insufficient_evidence` scenario all exist;
- the proof export states its limitations.

---

## 11. Open decisions

1. Exact event date, format and judging rubric.
2. Final six to eight actions in the MVP catalogue.
3. Which sources can be legally indexed and cited.
4. Named agronomist reviewer and review turnaround.
5. Copernicus/Sentinel Hub credentials and budget.
6. WaPOR coverage: context only or checkpoint input?
7. Pilot partner (insurer, MFI, DAE) and consent model.
8. Keep or hide the rotation screens for the demo.
9. ~~Rename `cropwise-lang` and migrate to `soilsync-workspace-v2` now or after the demo.~~ ✅ Migrated to `soilsync-workspace-v2`; `cropwise-lang` unchanged.
10. Fallback if the live demo fails completely.

---

## 12. Documentation index

| Document | Use |
|---|---|
| [`../../README.md`](../../README.md) | Overview, quick start, repository status |
| [`../../docs/PRODUCT.md`](../../docs/PRODUCT.md) | Problem, users, three stages, UI mapping, business model, metrics, future ideas |
| [`../../docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md) | Current + target architecture, contracts, pipelines, AI safety, verification, migration, deployment |
| [`../../docs/DATA_SOURCES.md`](../../docs/DATA_SOURCES.md) | Source matrix, coverage caveats, knowledge pack, claim policy, data-quality gates |
| [`../../docs/EXECUTION_PLAN.md`](../../docs/EXECUTION_PLAN.md) | MVP scope, owners, two-week and 48-hour plans, backlog, demo script, risks, roadmap |
| [`../../docs/decisions/`](../../docs/decisions/) | ADR-001 pivot, ADR-002 evidence-first AI, ADR-003 browser-first demo |

**If you are about to add a feature:** check the scope table in `docs/EXECUTION_PLAN.md` first. If it is not in “Must ship” or “Should ship”, ask before building it.
