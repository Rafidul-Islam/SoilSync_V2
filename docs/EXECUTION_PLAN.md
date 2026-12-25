# SoilSync — Execution Plan

**Goal:** ship a convincing, honest demo of the three-stage workflow for AI Builders Congress 2026, plus a credible pilot plan for after the event.

**Definition of done:** a judge can open the app, pin a Barind field, answer three checks, see a Plot Twin, choose an action, receive a cited PASS/WARNING with a safer pivot, adopt the pivot, see a checkpoint and export a Verifiable Resilience Proof — in Bangla or English, with sample/live labels, and without a server or credentials.

This document assumes the product definition in [`PRODUCT.md`](PRODUCT.md) and the architecture in [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## 1. Constraints and assumptions

- Event date, format and judging rubric are not fixed in this repository. The plan therefore has a **two-week build** and a **48-hour compression**.
- Team: Ruman (lead), Mehedi (PM), Rafid (developer), Mahadi (data), Mim (UI/UX), Nowar (SQA).
- No paid satellite or model credits are assumed. Public NASA POWER, SoilGrids and Open-Meteo are key-free. Sentinel-2 and WaPOR credentials may or may not arrive in time.
- The demo must work offline with sample data.
- No real insurer, MFI or carbon partner is assumed. Partner benefits are simulated and labelled.
- Do not claim yield, premium, loan or credit outcomes.

---

## 2. MVP scope

### Must ship

1. **Stage 1 — Plot Twin**
   - GPS pin, manual pin, sample field, or drawn boundary.
   - Three field checks.
   - Live NASA POWER climatology and Open-Meteo current weather for a pin; SoilGrids where available.
   - A Plot Twin card: moisture regime, heat exposure, drainage risk, irrigation dependence, confidence, source status.
   - A 14-day anomaly window, using Open-Meteo forecast if available; otherwise a clearly labelled sample window.
   - Peer cohort summary from sample or curated cohorts.

2. **Stage 2 — Maladaptation Firewall**
   - Six to eight curated actions across irrigation, fertiliser, sowing, residue, spray and harvest.
   - Deterministic threshold rules.
   - At least one strong warning scenario and one PASS scenario.
   - Safer pivot for each warning.
   - Citations from a curated knowledge pack.
   - `INSUFFICIENT EVIDENCE` path.

3. **Stage 3 — Verification Engine**
   - Checkpoint plan (day 7 / 14) with indicators.
   - Simulated or sample-based checkpoint evaluation, clearly labelled.
   - Proof card with proof ID, hash/QR placeholder, evidence and caveats.
   - Export/download.
   - Simulated partner benefit card.

4. **Cross-cutting**
   - Bangla-first and English.
   - `LIVE` / `CACHED` / `SAMPLE` / `MODELED` / `MISSING` labels.
   - Mobile layout and keyboard/focus basics.
   - Demo mode that survives API failure.
   - Updated README, architecture, data sources and ADRs.
   - Removed stale NASA Space Apps submission/demo files.

### Should ship

- Live Sentinel-2 NDVI for the selected plot (if Copernicus credentials and time allow).
- WaPOR coverage probe and a context card.
- Hybrid retrieval over 10–20 vetted knowledge chunks with citation validation.
- Peer cohort from real (consented/anonymised) or realistic sample data.
- Signed proof (Ed25519) and a verification page.
- Partner mock dashboard for an insurer/MFI.
- Expert HUD reworked as an evidence/QA view.

### Could ship

- Bangla voice readout.
- Offline knowledge-pack cache.
- Photo attestation.
- QR scan verification.
- Multi-plot portfolio.
- Carbon/water MRV placeholder with a clear “not a credit” label.

### Will not ship

- Real insurance underwriting, claims or premium pricing.
- Real loan approval or credit scoring.
- Real carbon/water credit issuance or registry integration.
- Field sensors, drones or lab measurements.
- National-scale rollout.
- Autonomous recommendations.
- A blockchain/token.

---

## 3. Workstreams and owners

| Workstream | Owner | Support | Deliverable |
|---|---|---|---|
| Product narrative, scope, judging | Ruman | Mehedi | One-page story, demo script, scope freeze |
| Stage 1 data and Plot Twin | Rafid | Mahadi | Pin/checks, plot state, confidence, peer cohort |
| Stage 2 knowledge and firewall | Mahadi | Rafid, Mehedi | Action catalogue, rules, citations, verdicts |
| Stage 3 verification and proof | Rafid | Nowar | Checkpoints, proof bundle, export |
| UI/UX and Bangla copy | Mim | Ruman | Plot/Action/Proof screens, bilingual strings |
| QA, demo reliability, fallbacks | Nowar | Mehedi | Test matrix, offline mode, rehearsal |
| Partnerships and pilot design | Ruman | Mehedi | 3 partner conversations, pilot one-pager |

**Rule:** one owner per workstream. No shared “someone will do it” items.

---

## 4. Two-week build plan

### Day 0–1 — Scope freeze and contracts

- Freeze the three-stage narrative and demo path.
- Approve the target types in [`ARCHITECTURE.md`](ARCHITECTURE.md) §4.
- Choose the six to eight actions and the two demo scenarios.
- Choose the knowledge pack sources and the agronomist reviewer.
- Decide the demo mode/live mode behaviour.
- Remove stale docs (`CropWise_Project_Submission.md`, `DEMO_SCRIPT.txt`) and update metadata.

**Exit:** a one-page scope, a type contract, and a named reviewer.

### Day 1–4 — Stage 1 ✅

- ~~Add `FieldRealityChecks` and `PlotTwinCard`.~~
- ~~Add `src/lib/plotTwin.ts`, `src/data/peerPlots.ts`.~~
- ~~Add `src/services/forecastService.ts` with 14-day Open-Meteo forecast, cache and sample fallback.~~
- ~~Wire the plot twin into `FieldSetupScreen`.~~
- ~~Add Bangla/English strings and `SourceStatus.tsx`.~~
- ~~Add unit tests for the prior update and confidence.~~
- ~~Migrate workspace key to `soilsync-workspace-v2`.~~

**Exit:** ✅ A judge can pin a field, answer three checks, and see a plot state and anomaly window (live or sample-labelled).

Remaining for Stage 1 polish: `src/data/fieldChecks.ts` (not needed as a separate file — checks are typed in `types.ts` and stored in the workspace).

### Day 3–7 — Stage 2 ✅

- ~~Action catalogue~~ → `backend/src/firewall/actions.ts` (8 actions).
- ~~Knowledge pack~~ → `backend/src/knowledge/pack.ts` (18 cited, bilingual chunks).
- ~~Maladaptation engine~~ → `backend/src/firewall/engine.ts` with threshold rules, `insufficient_evidence` path, safer pivots and citations.
- ~~Retrieval service~~ → `backend/src/knowledge/retrieval.ts` (bilingual BM25 behind a `Retriever` interface; a vector index can replace it).
- ~~Action screen~~ → `frontend/src/components/AdvisorScreen.tsx` (action check + Krishi Sahayak chat).
- ~~Tests for every threshold, including boundary values~~ → `backend/test/`.

**Exit:** ✅ "Urea before heavy rain" produces a warning, a pivot and citations; dry-window urea and calm-day spraying produce PASS.

Remaining: agronomist review of the knowledge pack and team-set cut-offs (30 mm/day heavy rain, 20 mm/3 days irrigation skip, 15 mm/2 days urea caution).

### Day 5–9 — Stage 3

- Add `src/lib/verificationEngine.ts`, `src/lib/proof.ts`, `src/data/checkpoints.ts`.
- Add `ProofScreen` with a checkpoint timeline and proof card.
- Start with a simulated checkpoint from sample NDVI/NDMI values; label it `SAMPLE`.
- Add a proof export (text/PDF/JSON) and a QR placeholder.
- Add the mock partner benefit card.
- Add tests for `verified`, `partial`, `failed` and `insufficient_data`.

**Exit:** a judge can adopt the pivot, see a checkpoint, and export a proof with clear caveats.

### Day 8–11 — Integration and QA

- Add a four-step navigation: Plot → Action → Proof → Guide.
- Keep the old map/rotation screens reachable as secondary views if they do not confuse the flow.
- Add demo/live mode switch.
- Test slow/failed APIs, missing WaPOR coverage, cloud gaps, and offline fallback.
- Run `npm run lint`, `npm test`, `npm run build`.
- Verify all docs links.
- Do a Bangla copy review and a farmer comprehension check with 3–5 people.
- Rehearse the demo three times.

**Exit:** a stable build, a backup recording, and a demo that works without internet.

### Day 12–14 — Polish and rehearsal

- Fix only demo-blocking bugs.
- Freeze the knowledge pack and proof template.
- Prepare a one-page pilot brief and partner list.
- Prepare the 3-minute pitch and 30-second backup.
- Record a screen capture of the full flow as a fallback.
- Do a final claims audit: every number labelled; no banned claims.

**Exit:** demo-ready.

---

## 5. 48-hour compression

If the event is a 48-hour hackathon, use this compressed path:

| Hours | Work |
|---|---|
| 0–4 | Scope freeze, types, action catalogue, demo scenario, remove stale docs |
| 4–12 | Stage 1: pin + checks + plot twin card + source labels |
| 10–24 | Stage 2: rules + verdict + pivot + citations (curated JSON, no live RAG if needed) |
| 20–36 | Stage 3: simulated checkpoint + proof card + export |
| 30–42 | Integration, Bangla/English, offline fallback, QA |
| 42–48 | Rehearse, record fallback, fix demo-blockers only |

**Cut list if time runs out:** live Sentinel-2, live WaPOR, real RAG, signed proof, partner dashboard, voice, QR verification. **Never cut:** source labels, caveats, the warning scenario, the safer pivot, or the proof export.

---

## 6. Backlog by file

| File | Change | Owner |
|---|---|---|
| `src/types.ts` | Add `PlotTwin`, `AnomalyWindow`, `ActionPlan`, `FirewallVerdict`, `VerificationCheckpoint`, `ResilienceProof`, `EvidenceRef` | Rafid |
| `src/data/fieldChecks.ts` | Three checks, options, bounded adjustments, bilingual copy | Rafid |
| `src/data/actions.ts` | Action catalogue, parameters, pivots | Mahadi |
| `src/data/knowledge/*.json` | Curated chunks with citations and review status | Mahadi |
| `src/data/peerPlots.ts` | Sample/consented peer cohorts | Mahadi |
| `src/data/checkpoints.ts` | Checkpoint definitions and pass criteria | Rafid |
| `src/lib/plotTwin.ts` | Prior update, anomaly window, confidence, cohort summary | Rafid |
| `src/lib/maladaptationEngine.ts` | Threshold rules, verdicts, pivots, evidence refs | Rafid |
| `src/lib/verificationEngine.ts` | Indicator evaluation and status | Rafid |
| `src/lib/proof.ts` | Canonical JSON, hash, proof payload, caveats | Rafid |
| `src/services/forecastService.ts` | Open-Meteo 14-day forecast; source timestamps | Rafid |
| `src/services/sentinel2Service.ts` | STAC/Statistics API adapter; cloud mask; NDVI/NDMI | Rafid |
| `src/services/waporService.ts` | WaPOR coverage probe and context; no plot overclaim | Mahadi |
| `src/services/knowledgeRetrievalService.ts` | Local curated search first; RAG interface later | Mahadi |
| `src/components/FieldRealityChecks.tsx` | Three-check UI | Mim |
| `src/components/PlotTwinCard.tsx` | Plot state, confidence, evidence | Mim |
| `src/components/ActionFirewallScreen.tsx` | Action picker, verdict, citations, pivot | Mim |
| `src/components/ProofScreen.tsx` | Checkpoint timeline, proof card, export | Mim |
| `src/components/CitationDrawer.tsx` | Sources and thresholds | Mim |
| `src/components/SourceStatus.tsx` | Live/cached/sample/missing chips | Mim |
| `src/navigation.ts`, `src/App.tsx` | Four-step flow + persisted workflow state | Rafid |
| `src/i18n.ts` | New terms; rename storage key if safe | Mim |
| `src/test/*` | Domain, UI, contract and safety tests | Nowar |

Avoid editing the legacy screens unless you are deleting them. Do not reuse the old hardcoded NASA proof claims.

---

## 7. Demo scenario

### Primary scenario: Tanore, “irrigate + urea”

| Beat | Action | What the judge sees |
|---|---|---|
| 0:00 | Hook | “Every advisory tells a farmer what to do. Almost none checks whether the action will fail before the farmer spends money.” |
| 0:20 | Pick Tanore, pin the field | Map, live POWER/SoilGrids/Open-Meteo cards, sample label |
| 0:40 | Answer three checks | Low elevation, dry feel, shallow tube well |
| 0:55 | Plot Twin | Moisture deficit, high heat exposure, moderate drainage, confidence, peer summary |
| 1:10 | Choose “Irrigate + apply urea” | Action sheet with timing and quantity |
| 1:20 | Stress-test | 14-day window; warning: heat spike + heavy rain in 8 days; high N-leaching and evaporation risk |
| 1:45 | Open “Why?” | Triggered thresholds and citations |
| 1:55 | Accept safer pivot | Delay urea 5 days; switch to AWD; keep irrigation timing |
| 2:10 | Checkpoint | Day 7 NDVI, day 14 NDMI, weather, attestation |
| 2:25 | Proof | Verified/partial status, evidence, caveats, QR/hash, partner benefit |
| 2:40 | Business close | Insurer/MFI pays for verification; farmer gets the benefit; portable proof; scalable knowledge packs |
| 2:55 | Ask | Pilot partner, agronomist review, field cohort |

### Backup scenario: PASS

Use a short-duration variety sown within the safe window and no threshold breach. Show that the system is not a warning generator; it can say PASS with evidence.

### Fallback

- Preloaded demo state and a screen recording.
- Sample mode if APIs fail.
- Never debug live on stage.

---

## 8. Judging alignment

Prepare a one-line answer for each criterion:

| Criterion | SoilSync answer |
|---|---|
| Problem | Smallholders get generic advice and maladaptive actions waste money and water |
| Innovation | Action-level firewall + verification loop, not another crop recommender |
| Technical depth | Typed three-stage pipeline, deterministic rules, cited retrieval, satellite checkpoints, signed proof |
| Feasibility | Built on an existing React app and live public APIs; sample fallback; 2-week path |
| Impact | Fewer failed inputs, lower water/emissions, verified resilience for finance |
| Business | B2B2C: insurer/MFI/programme pays; farmer gets the benefit |
| Scalability | Knowledge packs, adapter layer, portable proof schema, language packs |
| Demo | A clear 30-second flow with a warning, a pivot and a proof |
| Honesty | Live/sample labels, citations, caveats, no fake partnerships |

---

## 9. Validation plan

### Before the demo

- **Agronomist review:** one reviewer signs off on the action catalogue, thresholds and safer pivots.
- **Citation audit:** sample 20 claims; every threshold must map to a passage, page and year.
- **Boundary tests:** rain at 29/30/31 mm, heat at 34/35/36 °C, dry spell 6/7/8 days.
- **Refusal tests:** missing source, conflicting sources, missing forecast, missing plot checks.
- **Farmer comprehension:** 3–5 farmers read the Bangla verdict and explain the pivot; target > 80% correct.
- **Demo reliability:** airplane mode, slow 3G, failed API, cloud-cover gap.

### After the hackathon

- **Hindcast:** replay 3–5 past seasons; compare firewall warnings with observed outcomes and expert judgement.
- **Pilot:** 20–50 plots with an extension partner; measure adoption, checkpoint completion and false warnings.
- **Partner interviews:** 3 insurers/MFIs; test whether the proof is useful for a real decision.
- **MRV feasibility:** only start carbon/water claims with a methodology partner.

### Kill criteria

Do not ship a claim if:

- no agronomist has reviewed the threshold;
- no citation supports it;
- the data is sample but presented as live;
- the proof cannot state its own limits;
- a partner has not agreed to the benefit.

---

## 10. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| WaPOR coverage/resolution does not fit Bangladesh or 1-acre plots | Stage 3 proof weak | Use WaPOR as context; make Sentinel-2 the plot-scale signal; label coverage |
| CGIAR CSO lacks Bangladesh layers | Context gap | Use national/regional sources; do not invent a layer |
| 14-day forecast uncertainty | False warnings | Show range; refresh; require a threshold margin; allow `insufficient_evidence` |
| Cloud cover blocks Sentinel-2 | Checkpoint delay | Use 10–16-day composites; min observation count; `insufficient_data` |
| RAG hallucination or bad citation | Trust loss | Rule engine decides; citation validator; golden set; no source, no claim |
| Overclaiming proof/insurance/carbon | Credibility and legal risk | Label simulated partner; proof caveats; no credit claims |
| API rate limits or outage | Demo failure | Cache, sample fallback, preloaded state, recording |
| Scope creep | Nothing finishes | Must/Should/Could/Won't; cut list |
| Team capacity | Delay | One owner per workstream; daily 15-minute stand-up |
| Farmer distrust | Low adoption | Bangla-first, local validation, extension officer, no forced data sharing |
| Legal/privacy issues | Partner block | Consent, data minimisation, selective disclosure, audit |

---

## 11. Metrics to instrument

- Time from pin to Plot Twin.
- Time from action selection to verdict.
- Verdict distribution: PASS / WARNING / INSUFFICIENT.
- Citation count per verdict and citation audit pass rate.
- Checkpoint completion and status distribution.
- Proof export and verification counts.
- API latency and failure rate by source.
- Farmer comprehension in usability tests.
- Partner conversations/LOIs.

Do not instrument or report yield, premium or credit outcomes without a validated pilot.

---

## 12. Partnerships and pilot design

### Target partners

1. **Micro-insurer / index-insurer** — test whether a verified checkpoint can support a premium discount or claim evidence.
2. **MFI / input lender** — test whether a proof can support input-credit review or a discount.
3. **DAE / BMDA / SRDI** — agronomic review, local validation and data access.
4. **Agro-dealer / buyer** — practice-linked discount or supply-chain verification.
5. **Development programme** — cohort funding and impact verification.

### Pilot one-pager

- 20–50 plots in Tanore/Godagari with a partner.
- 2–3 actions (urea timing, AWD, short-duration Aman).
- 2 checkpoints per plot.
- Agronomist-reviewed rules.
- Farmer consent and data minimisation.
- Pre/post comparison with a control group if possible.
- Success: adoption, checkpoint completion, partner usefulness, no harm.

### Business model hypotheses to test

- Per-verification fee.
- Portfolio subscription.
- API/white-label.
- Programme contract.
- Future carbon/water MRV.

Do not put a price on the slide until a partner confirms willingness to pay.

---

## 13. Post-hackathon roadmap

### 0–3 months

- Pilot with 20–50 plots and 1–2 partners.
- Harden the knowledge pack and citation audit.
- Add live Sentinel-2 and forecast adapters.
- Publish a proof schema and verification endpoint.
- Recruit an agronomist panel.

### 3–6 months

- Add WaPOR/CGIAR if coverage supports it.
- Add partner dashboard and consent management.
- Test an insurer/MFI workflow with a mock decision.
- Add Bangla voice/IVR and offline pack.
- Publish a transparency report: sources, rules, errors, limitations.

### 6–12 months

- Multi-village cohort and peer network.
- Expand to another district or crop.
- Explore carbon/water MRV with a methodology partner.
- Prepare a seed/incubation application with pilot evidence.
- Consider a regional language pack and a portable proof standard.

---

## 14. Open decisions

1. What is the exact event date, format and judging rubric?
2. Which six to eight actions are in the MVP?
3. Which knowledge sources can we legally index and cite?
4. Do we have a named agronomist reviewer?
5. Do we have Copernicus/Sentinel Hub credentials?
6. Is WaPOR coverage sufficient for the demo, or is it context only?
7. Which partner (insurer, MFI, DAE) will review the pilot design?
8. Do we keep the current rotation screens as secondary views or hide them?
9. Do we rename the storage key and navigation now or after the demo?
10. What is the fallback if the live demo fails completely?

Resolve 1–6 before Day 2. Resolve 7 before the pitch. Resolve 8–10 before integration.
