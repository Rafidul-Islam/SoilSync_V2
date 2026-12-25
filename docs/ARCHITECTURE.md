# SoilSync — Architecture

**Status:** current implementation + target architecture for the three-stage workflow.

> **Update (v0.2):** the repository is now a monorepo with `frontend/` (React SPA) and `backend/` (Express API). Stage 2 — the maladaptation firewall, the RAG knowledge pack and the grounded assistant — runs in the backend; see `backend/src/` and the API table in the README. Sections below that describe a browser-only build reflect v0.1.
**Scope:** Bangla-first plot calibration, action-level maladaptation testing and satellite verification for smallholder agriculture, starting in Bangladesh's Barind Tract.
**Non-goal:** autonomous agronomic, insurance, credit or carbon decisions.

For the product narrative and UI, see [`PRODUCT.md`](PRODUCT.md). For source status and caveats, see [`DATA_SOURCES.md`](DATA_SOURCES.md). For the build plan, see [`EXECUTION_PLAN.md`](EXECUTION_PLAN.md).

---

## 1. Design principles

1. **Evidence before generation.** Deterministic rules and cited sources decide the verdict. A language model may explain, but not invent thresholds.
2. **One workflow, three contracts.** Plot Twin → Action Verdict → Resilience Proof. Each stage has a typed input/output and can be tested alone.
3. **Sample-to-live continuity.** The UI and domain types do not change when a sample adapter is replaced by a live one.
4. **Uncertainty is part of the answer.** Every stage carries confidence, source status and known gaps.
5. **Farmer-first, Bangla-first.** One decision per screen; technical detail stays behind “Why?”.
6. **No overclaiming.** A proof is an evidence bundle, not a guarantee, credit or insurance contract.
7. **Offline-safe demo.** The hackathon demo must run with no credentials and degrade gracefully when an API is slow or unavailable.

---

## 2. Current implemented architecture

```mermaid
flowchart LR
  subgraph Browser["React 19 + Vite SPA"]
    App["App.tsx<br/>tab state + workspace"]
    Field["FieldSetupScreen"]
    Explore["ExploreScreen"]
    Rotations["RotationsScreen"]
    Brief["BriefScreen"]
    Guide["GuideScreen"]
    HUD["CommandCenter<br/>lazy expert HUD"]
  end

  subgraph Data["Sample data"]
    Sample["sampleFields.ts<br/>4 fields · 2019–2025"]
    Fused["nasaFusedTelemetry.ts<br/>HUD telemetry"]
    Legacy["barindData.ts<br/>quarantined legacy"]
  end

  subgraph Domain["Domain logic"]
    Engine["lib/rotationEngine.ts<br/>scenario · diagnostics · scoring · explainability"]
  end

  subgraph Services["Live public services"]
    Power["NASA POWER climatology"]
    Soil["SoilGrids ISRIC"]
    Meteo["Open-Meteo current weather"]
  end

  App --> Field
  App --> Explore
  App --> Rotations
  App --> Brief
  App --> Guide
  App -. lazy .-> HUD
  Field --> Sample
  Field --> Services
  Explore --> Engine
  Rotations --> Engine
  Brief --> Engine
  HUD --> Fused
  HUD --> Engine
  Services --> Power
  Services --> Soil
  Services --> Meteo
  Legacy -. not used by App .-> HUD
```

### Current data flow

1. `App.tsx` holds `lang`, `view` (`workspace` | `hud`), `activeTab`, and a persisted `WorkspaceConfig`.
2. `WorkspaceConfig` stores field ID, acreage, boundary, boundary source, priorities, constraints, scenario, farmer name/phone and checklist state in `localStorage` under `soilsync-workspace-v1`.
3. `FieldSetupScreen` owns the map view toggle, pin, drawing and GeoJSON upload. A real-map pin fetches `LocationDataService` data.
4. `runRotationEngine()` applies the climate sensitivity scenario, derives diagnostics from `SampleField.series`, scores five rotation templates and returns a `FieldAnalysis`.
5. `ExploreScreen` renders the map, timeline and scenario lab from `FieldAnalysis`.
6. `RotationsScreen` compares strategies and opens the five-part explainability.
7. `BriefScreen` builds a printable text brief from the selected strategy and checklist.
8. `GuideScreen` documents the glossary, source/confidence table and guardrails.
9. `CommandCenter` is a separate lazy-loaded expert HUD using fused sample telemetry.

### Current stack

| Layer | Choice | Notes |
|---|---|---|
| UI | React 19 + TypeScript + Vite 8 | No router; tab state in `App.tsx` |
| Styling | Tailwind CSS 4 | Light farmer workspace; dark HUD theme scoped to expert view |
| Maps | Leaflet + schematic SVG | `RealMap.tsx` for real tiles; `FieldMap.tsx` for offline schematic overlays |
| Charts | Dependency-free SVG | `MetricTimeChart.tsx` |
| Domain | Pure TypeScript | `lib/rotationEngine.ts` is deterministic and testable |
| Data | Sample generator + live fetches | `sampleFields.ts`, `locationDataService.ts` |
| Persistence | `localStorage` | Device-only; no server account |
| Tests | Vitest + Testing Library | `src/test/` |
| Expert view | Lazy `CommandCenter` | Optional; not the primary farmer path |

### Current limitations that matter for the pivot

- The decision object is a **rotation strategy**, not an **action**.
- There is no 14-day anomaly window, threshold rule set, knowledge retrieval or citation model.
- There is no checkpoint, proof, signature, partner API or benefit link.
- Sentinel-2, WaPOR and CGIAR are not live adapters.
- Some legacy screens and strings contain old NASA Space Apps claims; they are not part of the active shell and should be removed or rewritten before launch.

---

## 3. Target three-stage architecture

```mermaid
flowchart TB
  subgraph Client["Client — React PWA"]
    UI["Plot / Action / Proof wizard"]
    State["Workspace state<br/>consent + selections"]
    Evidence["Evidence drawer<br/>sources · thresholds · confidence"]
  end

  subgraph Domain["Domain layer — pure TypeScript"]
    Twin["plotTwin.ts<br/>prior update + peer cohort"]
    Firewall["maladaptationEngine.ts<br/>action rules + pivot"]
    Verify["verificationEngine.ts<br/>checkpoint evaluation"]
    Proof["proof.ts<br/>evidence bundle + hash"]
  end

  subgraph Services["Adapter layer"]
    Power["NASA POWER<br/>climatology + daily"]
    S2["Sentinel-2 L2A<br/>NDVI / NDMI"]
    Wapor["FAO WaPOR<br/>AETI / NPP / AGBP"]
    Cso["CGIAR CSO<br/>climate-security context"]
    Soil["SoilGrids"]
    Meteo["Open-Meteo<br/>14-day forecast"]
    Rag["Knowledge retrieval<br/>hybrid search + citations"]
  end

  subgraph Backend["Production backend"]
    API["BFF / API"]
    DB["PostGIS + Postgres"]
    Vec["pgvector / search index"]
    Obj["Object store<br/>proofs + tiles"]
    Sign["Signing service<br/>Ed25519"]
    Jobs["Checkpoint jobs"]
  end

  UI --> State
  UI --> Twin
  Twin --> Power
  Twin --> S2
  Twin --> Wapor
  Twin --> Cso
  Twin --> Soil
  Twin --> Meteo
  Twin --> Evidence
  UI --> Firewall
  Firewall --> Rag
  Firewall --> Meteo
  Firewall --> Evidence
  Firewall --> Verify
  Verify --> S2
  Verify --> Wapor
  Verify --> Proof
  Proof --> Sign
  Proof --> Obj
  State --> API
  API --> DB
  API --> Vec
  API --> Jobs
  Jobs --> Verify
```

### Why this shape

- **The browser remains the demo runtime.** The hackathon build stays a static SPA so it can run without a server. The live APIs used today are public and key-free.
- **The domain layer is pure.** `plotTwin`, `maladaptationEngine`, `verificationEngine` and `proof` can be unit-tested without network access.
- **The backend is introduced only where it earns its place.** Secrets, retrieval indexes, signing, audit logs, scheduled checkpoints and partner APIs belong on the server. The demo can mock them behind the same interfaces.
- **The rule engine is the decision authority.** Retrieval supplies evidence; the language model supplies explanation. This prevents a fluent but ungrounded answer from becoming a verdict.

---

## 4. Domain contracts

These are target interfaces, not yet implemented. Keep them stable so the UI, services and tests can evolve independently.

### 4.1 Plot Twin

```ts
export type DataStatus = 'live' | 'cached' | 'sample' | 'modeled' | 'missing';

export interface FieldRealityCheck {
  elevationPosition: 'low' | 'medium' | 'high';
  moistureFeel: 'dry' | 'moist' | 'wet';
  waterSource: 'rainfed' | 'pond' | 'shallow-tube' | 'deep-tube' | 'canal';
}

export interface AnomalyWindow {
  start: string;              // ISO date
  end: string;                // ISO date
  days: 14;
  forecastSource: string;     // e.g. 'open-meteo:ecmwf'
  rainfallAnomalyPct: number;
  heatAnomalyC: number;
  drySpellDays: number;
  heavyRainDays: number;
  confidence: 'low' | 'medium' | 'high';
}

export interface PeerCohort {
  size: number;
  similarity: number;         // 0–1
  years: number[];
  outcomeSummary: Localized;
  caveat: Localized;
}

export interface PlotTwin {
  id: string;
  fieldId: string;
  pin: { lat: number; lng: number };
  checkedAt: string;
  checks: FieldRealityCheck;
  state: {
    moistureRegime: 'deficit' | 'watch' | 'adequate' | 'excess';
    heatExposure: 'low' | 'moderate' | 'high';
    drainageRisk: 'low' | 'moderate' | 'high';
    irrigationDependence: 'low' | 'moderate' | 'high';
  };
  anomalyWindow: AnomalyWindow;
  peerCohort: PeerCohort;
  evidence: EvidenceRef[];
  confidence: number;         // 0–1
  dataStatus: Record<string, DataStatus>;
}
```

### 4.2 Action and firewall verdict

```ts
export type ActionType =
  | 'irrigate'
  | 'fertilise'
  | 'sow'
  | 'spray'
  | 'residue'
  | 'harvest';

export interface ActionPlan {
  id: string;
  type: ActionType;
  crop?: string;
  variety?: string;
  input?: string;
  timing: string;             // ISO date or 'now'
  quantity?: number;
  unit?: string;
}

export interface TriggeredThreshold {
  id: string;
  label: Localized;
  observed: number;
  threshold: number;
  unit: string;
  window: string;
  direction: 'above' | 'below';
  source: string;
}

export interface Citation {
  id: string;
  title: string;
  publisher: string;
  year: number;
  section?: string;
  page?: string;
  url?: string;
  region: 'BD' | 'South Asia' | 'Global';
  retrievedAt: string;
}

export interface FirewallVerdict {
  id: string;
  plotTwinId: string;
  action: ActionPlan;
  status: 'pass' | 'warning' | 'insufficient_evidence';
  severity: 'none' | 'caution' | 'high';
  triggered: TriggeredThreshold[];
  saferPivot?: ActionPlan;
  citations: Citation[];
  residualRisk: Localized;
  confidence: number;
  dataStatus: Record<string, DataStatus>;
}
```

### 4.3 Checkpoint and proof

```ts
export type CheckpointStatus =
  | 'pending'
  | 'verified'
  | 'partial'
  | 'failed'
  | 'insufficient_data';

export interface CheckpointIndicator {
  id: string;
  label: Localized;
  source: 'sentinel-2' | 'wapor' | 'weather' | 'attestation';
  baseline?: number;
  observed?: number;
  unit?: string;
  threshold?: string;
  status: CheckpointStatus;
}

export interface VerificationCheckpoint {
  id: string;
  plotTwinId: string;
  action: ActionPlan;
  dueAt: string;
  indicators: CheckpointIndicator[];
  passCriteria: Localized;
  status: CheckpointStatus;
  evidence: EvidenceRef[];
  evaluatedAt?: string;
}

export interface ResilienceProof {
  id: string;
  fieldId: string;
  plotTwinId: string;
  action: ActionPlan;
  checkpointId: string;
  status: CheckpointStatus;
  evidence: EvidenceRef[];
  modelVersions: Record<string, string>;
  issuedAt: string;
  signature: string;          // Ed25519 signature over canonical JSON
  hash: string;               // SHA-256 of canonical JSON
  disclaimers: Localized[];
}
```

### 4.4 Evidence references

```ts
export interface EvidenceRef {
  id: string;
  kind: 'satellite' | 'weather' | 'soil' | 'knowledge' | 'attestation';
  title: string;
  source: string;
  observedAt?: string;
  value?: number | string;
  unit?: string;
  resolution?: string;
  confidence?: number;
  citation?: Citation;
  caveat: Localized;
}
```

---

## 5. Stage pipelines

### 5.1 Stage 1 — Plot Twin

```text
GPS pin / boundary
  → fetch climatology, current weather, soil, vegetation, WaPOR/CGIAR context
  → compute anomaly percentile and 14-day window
  → update coarse prior with 3 field checks (bounded)
  → match peer plots
  → assemble PlotTwin + evidence + confidence
```

**Downscaling method**

- Treat the coarse-grid value as a prior, not a measurement.
- Compute the local anomaly percentile against the 2001–2020 baseline.
- Use the three checks as bounded adjustments:
  - low elevation / wet feel / canal → raise waterlogging and drainage risk, lower irrigation dependence;
  - high elevation / dry feel / rainfed → raise moisture deficit and irrigation dependence;
  - deep tube well → lower physical water-access risk but raise aquifer pressure.
- Show the prior, adjustment and posterior. Do not hide the adjustment in a single score.
- If a check is missing, keep the prior and lower confidence.

**Peer-plot matching**

- Features: soil class, texture, pH, slope, annual rainfall, elevation position, water source, crop, season.
- Similarity: standardised Euclidean or Gower distance; k-nearest neighbours with a minimum cohort size (e.g. 8).
- Output: distribution of outcomes in analogous anomaly years, not a single “peer story”.
- Privacy: aggregate only; no individual farmer records in the proof.

**Confidence**

```text
confidence = source_quality
           × temporal_freshness
           × spatial_fit
           × field_check_completeness
           × peer_support
```

Report the factors, not just the final number. If any factor is missing, label the output as insufficient.

**UI mapping**

- Existing `FieldSetupScreen` pin, `RealMap`, `FieldMap`, `LocationDataPanel`, acreage, priorities and constraints.
- Add `FieldRealityChecks` card and `PlotTwinCard`.
- Keep `ExploreScreen` as the deeper “season evidence” view.

### 5.2 Stage 2 — Maladaptation Firewall

```text
ActionPlan
  → resolve 14-day window and hazards
  → generate failure-mode queries
  → hybrid retrieval over vetted knowledge pack
  → deterministic threshold rules
  → PASS / WARNING / INSUFFICIENT EVIDENCE
  → safer pivot + citations + residual risk
```

**Action schema**

The action must be structured, not a free-text prompt. Start with six families and a small catalogue. Free text can be parsed into an action only after the structured path works.

**14-day window**

| Hazard | Input | Example threshold |
|---|---|---|
| Heavy rain | Forecast rainfall | > 30 mm within 48 h |
| Heat spike | Forecast Tmax | > 35 °C for 2+ days |
| Dry spell | Forecast rainfall | < 2 mm for 7+ days |
| N leaching | Rain + soil texture + urea timing | high risk if heavy rain within 48 h of urea |
| Evaporation loss | Heat + wind + irrigation timing | high loss if irrigation before heat spike |
| Sowing window | Variety duration + monsoon onset | harvest/flowering outside safe window |
| Residue burn | Wind + dryness + regulation | high fire/air-quality risk |
| Spray wash-off | Rain within 24 h | high wash-off risk |

Thresholds are **curated**, not learned, for the MVP. Each rule carries a source and a review status.

**Adversarial retrieval**

1. Build queries for the action, crop, season and hazard.
2. Retrieve both supporting and contradicting passages.
3. Require a citation for every threshold and failure mode.
4. Rerank by region, crop, season, year and source quality.
5. If no passage supports a rule, do not fire it.
6. If the evidence is conflicting, return `insufficient_evidence` with the conflict shown.

**Decision authority**

| Component | Role |
|---|---|
| Deterministic rule engine | Decides PASS / WARNING / INSUFFICIENT EVIDENCE |
| Retrieval | Supplies passages, thresholds and citations |
| Language model | Rewrites the rule result in plain Bangla/English; cannot add claims |
| Human review | Approves the knowledge pack and threshold rules |

**UI mapping**

- New `ActionFirewallScreen` with action chips, timing/quantity inputs, verdict card, threshold list, citation drawer, pivot CTA.
- Reuse `Pill`, `MetricBar`, `InfoTip`, `SectionHeading` and the bilingual patterns from `ui.tsx`.
- Do not reuse the old `NasaProofScreen` claims or its hardcoded sensor counts.

### 5.3 Stage 3 — Verification Engine

```text
Adopted pivot
  → checkpoint plan (day 7 / 14 / 30)
  → collect Sentinel-2, WaPOR, weather, attestation
  → evaluate each indicator
  → status: verified / partial / failed / insufficient
  → build proof bundle
  → sign + hash + QR
  → partner benefit link
```

**Checkpoint design**

| Checkpoint | Primary evidence | Why | Caveat |
|---|---|---|---|
| Day 7 vegetation stability | Sentinel-2 NDVI | Early stress signal at 10 m | Cloud gaps; NDVI is not yield |
| Day 14 moisture stability | Sentinel-2 NDMI | Canopy/soil moisture proxy at 20 m | Saturation in dense canopy |
| Day 14 water productivity context | WaPOR AETI/NPP/AGBP | Landscape water/biomass context | 300 m Level 1 may be too coarse for a 1-acre plot; Levels 2–3 may not cover Bangladesh |
| Day 14 weather exposure | Open-Meteo observations | Check whether the forecast window held | Forecast error; station representativeness |
| Day 14 adoption | Farmer + extension attestation | Confirms the pivot and timing | Social-desirability bias; optional photo |

**Pass logic**

- Require a minimum number of valid observations (e.g. 2–3 cloud-free dates).
- Use a tolerance band around the plot baseline, not a single threshold.
- If the action was not adopted, status is `failed` or `not_adopted` (add this status if needed).
- If cloud cover or latency prevents a conclusion, status is `insufficient_data`.
- A `verified` result means “the defined checkpoint evidence is complete and the criteria are met”, not “the farm is resilient”.

**Proof format**

- Canonical JSON (RFC 8785 style) + SHA-256 hash.
- Ed25519 signature by the issuer key.
- QR encodes a verification URL or a compact proof ID.
- Human-readable PDF with the same evidence and caveats.
- Selective disclosure: show coarse location, not exact PII, unless the partner has consent.
- Audit log: issuer, timestamp, model version, source fetch times, checkpoint version.

**Why not blockchain at MVP**

A signed, hash-verifiable JSON proof gives tamper evidence without tokens, gas, wallets or registry complexity. A distributed ledger can be added later if a partner requires it; it is not a substitute for good evidence.

---

## 6. Frontend architecture

### 6.1 App shell and state

The current shell uses `useState` and `localStorage`. Keep that for the hackathon, but add a typed workflow state:

```ts
interface WorkspaceV2 {
  plotTwin?: PlotTwin;
  action?: ActionPlan;
  verdict?: FirewallVerdict;
  checkpoint?: VerificationCheckpoint;
  proof?: ResilienceProof;
  consent: { checkpoints: boolean; partnerShare: boolean };
  mode: 'demo' | 'live';
}
```

Persist under a new key, e.g. `soilsync-workspace-v2`. Migrate or ignore v1 cleanly. Do not silently reuse old fields.

### 6.2 Target screens

| Screen | Purpose | Key components |
|---|---|---|
| `PlotScreen` | Pin, checks, Plot Twin | `FieldSetupScreen` refactor, `RealMap`, `LocationDataPanel`, `FieldRealityChecks`, `PlotTwinCard` |
| `ActionScreen` | Select action, stress-test | `ActionPicker`, `ActionWindow`, `VerdictCard`, `ThresholdList`, `CitationDrawer`, `PivotCard` |
| `ProofScreen` | Checkpoint and proof | `CheckpointTimeline`, `IndicatorCard`, `ProofCard`, `PartnerBenefit`, `ConsentPanel` |
| `GuideScreen` | Glossary and sources | Existing glossary + firewall/proof terms |
| `ExpertHud` | QA and evidence audit | Existing `CommandCenter`, reduced to an evidence view |

### 6.3 Navigation

Target: `Plot → Action → Proof → Guide`, with a persistent progress indicator. Keep `Map & timeline` and `Rotations` as secondary routes or drawers if time allows. The current five-tab navigation should not be renamed to the new stages until the screens behind them actually implement those stages.

### 6.4 Internationalisation

- All strings are `Localized { en, bn }`.
- Bangla first; English for judges and extension officers.
- The current `i18n.ts` uses `cropwise-lang` as a storage key. Rename to `soilsync-lang` in a migration, or keep it for compatibility and document it.
- New terms to add: maladaptation, threshold breach, safer pivot, checkpoint, evidence bundle, verification status, selective disclosure.

### 6.5 Accessibility and low bandwidth

- 44 px minimum touch targets; visible focus; semantic headings.
- No motion-heavy effects on the farmer path.
- The verdict and proof must be readable without tiles or charts.
- Print styles for the proof and review brief.
- Cache the last successful Plot Twin and verdict for offline review; label staleness.

---

## 7. Production backend

### 7.1 Services

| Service | Responsibility |
|---|---|
| BFF / API | Auth, validation, orchestration, rate limits, partner scopes |
| Plot service | Field geometry, plot twin snapshots, peer cohort jobs |
| Firewall service | Action catalogue, threshold rules, retrieval, verdicts |
| Verification service | Checkpoint scheduling, satellite/weather pulls, status evaluation |
| Proof service | Canonicalisation, signing, storage, verification endpoint |
| Knowledge service | Corpus ingestion, chunking, embeddings, hybrid search, citation validation |
| Source-status service | Live/cached/sample/missing states and freshness |
| Partner service | Consent, benefit eligibility, webhook/API delivery |

### 7.2 Storage

- **PostgreSQL + PostGIS** — fields, plots, actions, checkpoints, proofs, partner grants, audit events.
- **pgvector** (or a managed vector index) — knowledge chunks and embeddings.
- **Object store** — proof PDFs/JSON, COG subsets, checkpoint thumbnails, audit exports.
- **Redis** — source cache, rate limits, job status.
- **Queue** — checkpoint evaluation, satellite pulls, proof issuance, notifications.

### 7.3 API sketch

```http
POST /v1/plot-twins
  body: { fieldId, pin, checks, mode }
  → PlotTwin

GET  /v1/plot-twins/:id
  → PlotTwin + evidence + dataStatus

POST /v1/actions/stress-test
  body: { plotTwinId, action }
  → FirewallVerdict

POST /v1/checkpoints
  body: { plotTwinId, action, acceptedPivot, consent }
  → VerificationCheckpoint

GET  /v1/checkpoints/:id
  → VerificationCheckpoint + evidence

POST /v1/proofs
  body: { checkpointId, partnerGrantId? }
  → ResilienceProof

GET  /v1/proofs/:id
  → ResilienceProof

POST /v1/proofs/:id/verify
  body: { hash, signature } or { proofId }
  → { valid: boolean, status, issuer, issuedAt }

GET  /v1/sources/status
  → source freshness, coverage and mode

POST /v1/knowledge/search   (internal / admin)
  body: { query, crop, region, season, hazard }
  → { chunks, citations, scores }
```

### 7.4 Auth and secrets

- Farmer auth: phone OTP or a partner-issued token. The demo can be anonymous.
- Partner auth: OAuth2 client credentials or signed API keys with scoped access.
- Secrets: Earthdata, Copernicus/Sentinel Hub, WaPOR, model API keys and signing keys live only on the server.
- No exact farmer PII in analytics or satellite queries. Use a plot ID and coarse geometry.
- Consent is recorded per partner grant and can be revoked.

---

## 8. AI and retrieval safety

### 8.1 What the model may do

- Rewrite a deterministic verdict in plain Bangla/English.
- Summarise retrieved passages with citations.
- Ask the farmer a clarifying question.
- Draft a local-validation checklist.

### 8.2 What the model may not do

- Invent a threshold, citation, input rate or variety duration.
- Decide PASS/WARNING without the rule engine.
- Give a yield, premium, loan or carbon-credit guarantee.
- Browse the open web at request time.
- Store or expose farmer PII.

### 8.3 Retrieval pipeline

```text
query builder
  → hybrid BM25 + embedding search
  → metadata filter (crop, region, season, source, year)
  → rerank
  → citation validator
  → rule engine
  → explanation generator (schema-constrained)
  → output validator
```

### 8.4 Evaluation

Build a golden set of at least 50 action × plot × window cases reviewed by an agronomist. Measure:

- rule precision/recall;
- citation accuracy (does the cited passage support the claim?);
- refusal rate on insufficient evidence;
- hallucinated threshold rate (target: zero in sampled audits);
- Bangla comprehension;
- latency.

### 8.5 Prompt-injection defence

- Corpus is allowlisted and versioned; no user-supplied documents at inference time.
- Retrieved text is data, not instructions.
- The output schema rejects uncited claims.
- Admin review before a knowledge pack is published.

---

## 9. Data quality and uncertainty

### 9.1 Source gates

| Gate | Rule |
|---|---|
| POWER | label 0.5° grid; do not present as field measurement |
| Sentinel-2 | cloud/shadow mask; minimum valid observations; report coverage fraction |
| WaPOR | verify Bangladesh coverage and resolution; label 300 m context |
| CGIAR CSO | verify country coverage; use as regional context only |
| Forecast | show 14-day uncertainty; refresh; do not label as observation |
| SoilGrids | 250 m prior; field test required before lime/fertiliser |
| Knowledge | citation, year, region, review status required |
| Peer cohort | minimum size; aggregate only; no PII |

### 9.2 Confidence propagation

```text
stage_confidence = f(source_quality, freshness, spatial_fit, completeness, model_error)
```

Report the inputs. When a source is missing, downgrade to `insufficient_data` rather than silently substituting.

### 9.3 Calibration

- Backtest firewall rules on historical windows where the outcome is known (e.g. false warnings, missed warnings).
- Compare forecast-based verdicts with observed weather.
- Calibrate confidence against expert labels.
- Do not claim accuracy from a demo sample.

---

## 10. Security, privacy and audit

- Minimise PII; keep farmer name/phone device-only in the demo.
- Encrypt at rest and in transit in production.
- Separate plot identity from partner identity with a grant token.
- Log source fetches, rule versions, model versions, signatures and partner access.
- Make proofs revocable/expiring where a partner agreement requires it.
- Do not put exact coordinates in a public QR; use a verification endpoint with scoped access.
- Follow local data protection requirements and partner agreements.

---

## 11. Deployment and observability

### Demo

- Static Vite build on a CDN.
- Public APIs fetched in the browser.
- Sample fallback if an API fails.
- No server dependency for the core demo path.

### Production

- Static frontend + containerised API + managed Postgres/PostGIS + object store + queue.
- Source-status dashboard and alerting on freshness.
- Job dashboard for checkpoint evaluation and proof issuance.
- Metrics: verdict distribution, citation rate, checkpoint pass rate, latency, error rate, partner verification rate.
- Cost controls: cache monthly features and tiles; only recompute when a new composite or field arrives.

---

## 12. Migration plan from the current code

### Phase A — Keep the foundation

- Keep `FieldSetupScreen`, `RealMap`, `FieldMap`, `LocationDataPanel`, `sampleFields.ts`, `rotationEngine.ts` and `BriefScreen`.
- Keep the five-tab app working while the new flow is built behind a feature flag.
- Add new domain types without deleting `SampleField`, `MonthlyObservation` or `FieldAnalysis`.

### Phase B — Add Stage 1

- Add `FieldRealityChecks` and `PlotTwinCard`.
- Add `lib/plotTwin.ts`, `data/fieldChecks.ts`, `data/peerPlots.ts`.
- Extend `locationDataService` with a 14-day forecast and source timestamps.
- Add a `mode: 'demo' | 'live'` switch and source-status labels.

### Phase C — Add Stage 2

- Add `data/actions.ts`, `data/knowledge/*.json`, `lib/maladaptationEngine.ts`.
- Add `ActionFirewallScreen` and a citation drawer.
- Start with rules and curated evidence; add retrieval behind an interface.
- Add tests for every threshold and for `insufficient_evidence`.

### Phase D — Add Stage 3

- Add `lib/verificationEngine.ts`, `lib/proof.ts`, `data/checkpoints.ts`.
- Add `ProofScreen` and checkpoint timeline.
- Start with a simulated checkpoint from sample observations; then add a live Sentinel-2 adapter.
- Sign proofs only after the evidence pipeline is deterministic and tested.

### Phase E — Clean up

- Remove or rewrite quarantined legacy screens and claims.
- Rename `cropwise-lang` if safe.
- Update header, language gate, footer and metadata.
- Delete stale docs and old competition assets.

---

## 13. Testing strategy

| Layer | What to test |
|---|---|
| Domain | Pure rule functions: thresholds, pivots, confidence, checkpoint status |
| Data adapters | Response parsing, missing fields, timeouts, cache behaviour |
| UI | Plot Twin, verdict card, citation drawer, proof export, Bangla/English strings |
| Accessibility | Keyboard, focus, contrast, 44 px targets |
| Contract | JSON schema for PlotTwin, FirewallVerdict, ResilienceProof |
| Safety | No uncited claim, refusal on insufficient evidence, no PII in proof |
| Demo | Offline fallback, slow API, cloud-cover gap, missing WaPOR coverage |

Commands:

```bash
npm run lint
npm test
npm run build
```

---

## 14. Guardrails

- The tool is assistive. It does not order inputs or guarantee outcomes.
- A PASS is not permission; a WARNING is not a diagnosis.
- A proof is not an insurance contract, loan approval or carbon credit.
- Local extension, soil tests, BMDA quotas, buyers and farmer judgement remain required.
- No farmer data is sold. Partner access is consent-scoped and auditable.
- The demo must always show which parts are live, modeled, sample or planned.
