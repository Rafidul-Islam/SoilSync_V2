# SoilSync — Product Definition

**Status:** product direction for AI Builders Congress 2026. The repository currently implements the field workspace and rotation-advisory foundation; the three-stage workflow in this document is the target build. See the status table at the end and [`EXECUTION_PLAN.md`](EXECUTION_PLAN.md).

---

## 1. One sentence

SoilSync is a Bangla-first resilience layer that turns a farmer's GPS pin and three field checks into a plot-specific action stress test, then verifies the adopted safer action with satellite evidence so that insurers, lenders and programmes can reward resilience.

## 2. The problem

Bangladesh's Barind Tract faces compound risk: erratic rainfall, pre-monsoon heat, declining groundwater, expensive inputs and short planting windows. Farmers and extension workers already receive advice, but most of it is:

- **generic** — written for an upazila or a crop calendar, not for one plot;
- **action-blind** — it recommends a crop or a package, but does not test whether the farmer's next action will fail under the next two weeks of weather;
- **unverified** — no one checks whether the farmer actually adopted the safer practice or whether it worked;
- **unrewarded** — insurers, MFIs and carbon/water programmes cannot see resilience at plot level, so they cannot price or reward it.

The result is **maladaptation**: an action that looks reasonable in a general advisory but destroys value in the local context. Examples:

- urea applied immediately before heavy rain → nitrogen leaching and wasted input cost;
- irrigation scheduled before a heat spike → water lost to evaporation, pump cost with little crop benefit;
- a long-duration Aman variety sown into a late monsoon → flowering or harvest failure;
- residue burning before a dry, windy window → erosion, air quality and soil-carbon loss;
- continuous flooding when AWD is safe → unnecessary water use and methane emissions.

The product insight is simple: **the farmer does not need another crop recommendation. The farmer needs a fast, evidence-backed answer to “will this action survive the next 14 days on this plot?”**

## 3. Users and buyers

### Primary user

**Smallholder farmer** in the Barind Tract, with a plot of roughly 0.25–10 acres, limited irrigation, a feature phone or low-end smartphone, and Bangla as the working language. The farmer may be the landowner or a sharecropper.

### Secondary users

- **Extension officer / DAE field staff** — needs a concise, cited brief to review with the farmer.
- **BMDA / irrigation operator** — needs demand and timing signals, not a new command system.
- **Agro-dealer / input retailer** — can use the firewall to reduce failed input sales and returns.
- **MFI loan officer** — needs a verified resilience signal for input credit.
- **Micro-insurer / index-insurer** — needs plot-level evidence and adoption signals for pricing and claims.
- **NGO / development programme** — needs portfolio-level verification of adaptation outcomes.
- **Carbon or water programme developer** — needs a credible, auditable evidence trail before making a credit claim.

### Who pays

The farmer should not pay for the core verdict. SoilSync uses a **B2B2C** model: the institution that benefits from verified resilience pays for the verification, portfolio view or API access. The farmer receives the verdict and the linked benefit (premium discount, input-loan discount, programme eligibility).

## 4. The single workflow

All three stages are one continuous session. The farmer should be able to complete the demo path in about 30 seconds and still open the evidence at any point.

```text
GPS pin + 3 checks
        │
        ▼
┌───────────────────┐
│ 1. PLOT TWIN      │  micro-calibrate the plot
│    “What is my    │  satellite + climate baseline
│    plot like now?”│  + field reality + peer plots
└─────────┬─────────┘
          │ plot state + 14-day anomaly window
          ▼
┌───────────────────┐
│ 2. FIREWALL       │  stress-test the planned action
│    “Will this     │  adversarial retrieval over vetted
│    action fail?”  │  manuals + deterministic thresholds
└─────────┬─────────┘
          │ PASS / WARNING + safer pivot + citations
          ▼
┌───────────────────┐
│ 3. VERIFICATION   │  set checkpoint, observe, prove
│    “Did it work?” │  Sentinel-2 + WaPOR + weather
└─────────┬─────────┘
          │
          ▼
  Verifiable Resilience Proof
  → insurer / MFI / programme benefit
```

### Stage 1 — Micro-Calibrate the Plot (Plot Twin)

**Farmer input**

- GPS pin (or manual latitude/longitude, drawn boundary or GeoJSON).
- Three field-reality checks:
  1. **Land elevation position:** low / medium / high within the local landscape.
  2. **Soil moisture feel:** dry / moist / wet at hand depth.
  3. **Water source:** rainfed / pond / shallow tube well / deep tube well / canal.
- Optional: acreage, current crop, irrigation constraint, equipment, market access.

**System input**

- NASA POWER climatology and recent weather (0.5° × 0.625° grid).
- Sentinel-2 L2A NDVI / NDMI at 10–20 m (planned; sample fallback in the demo).
- FAO WaPOR water-productivity and biomass context at the available resolution (planned; coverage caveat in [`DATA_SOURCES.md`](DATA_SOURCES.md)).
- CGIAR Climate Security Observatory context where coverage exists (planned; regional context, not plot measurement).
- SoilGrids 250 m soil properties.
- Peer-plot memory: similar plots in past climate anomalies, matched on soil, rainfall, elevation, irrigation and crop.

**Processing**

1. Pull the coarse-grid baseline for the pin.
2. Compute the current anomaly percentile for rainfall, heat, soil moisture and vegetation.
3. Use the three field checks to adjust the coarse prior within bounded ranges. This is a **downscaling prior update**, not a physical measurement of the plot.
4. Retrieve the most similar peer plots and their outcomes in analogous anomaly years.
5. Build a **Plot Twin** state with explicit confidence and source status.

**Output**

A one-screen plot state:

- moisture regime: deficit / watch / adequate / excess;
- heat exposure: low / moderate / high;
- drainage / waterlogging risk: low / moderate / high;
- irrigation dependence: low / moderate / high;
- current anomaly percentile and the upcoming 14-day window;
- peer-plot summary: what happened to similar plots in similar years;
- confidence and a “why this?” evidence drawer.

**UI**

Use the existing `FieldSetupScreen` pin, `RealMap`, `LocationDataPanel`, acreage, priority and constraint controls. Add a three-check card and a compact Plot Twin summary above the existing map. The existing map/timeline can remain as the “see the season” view.

**What this stage does not claim**

The plot twin is a **modeled state**, not a soil probe, a drone survey or a legal boundary. The 0.5° POWER grid and 250 m SoilGrids layer cannot resolve within-field variation. The three checks reduce, but do not remove, that uncertainty.

### Stage 2 — Stress-Test the Action (Maladaptation Firewall)

**Farmer input**

Select or describe the next action. The MVP catalogue should cover a small, high-value set:

| Action family | Example |
|---|---|
| Irrigation | “Irrigate 25 mm tomorrow”; “Start AWD”; “Keep continuous flooding” |
| Fertiliser | “Apply urea 50 kg/acre now”; “Top-dress after rain” |
| Sowing | “Sow standard 140-day Aman variety”; “Sow short-duration variety” |
| Residue | “Burn residue before land preparation”; “Incorporate residue” |
| Spray | “Spray pesticide before rain” |
| Harvest / post-harvest | “Harvest and dry in the open”; “Delay harvest 7 days” |

**System input**

- Plot Twin state.
- Upcoming 14-day anomaly window: rainfall, heat, dry-spell length, heavy-rain days, wind, humidity. Use a forecast source (e.g. Open-Meteo/ECMWF/GFS) for the next 14 days and NASA POWER climatology for the anomaly baseline. Label forecast uncertainty.
- Vetted knowledge pack: FAO, CGIAR, BRRI, BARI, DAE, BMDA and SRDI documents, chunked with crop, region, season, threshold and citation metadata.
- Deterministic threshold rules written by the team and reviewed by an agronomist.

**Processing**

1. Translate the action into a structured `ActionPlan`.
2. Build the 14-day window and compute the relevant hazards.
3. Run **adversarial retrieval**: query the knowledge pack for failure modes, contradictory evidence and threshold breaches, not just supporting evidence.
4. Apply deterministic rules. A rule fires only when the evidence and threshold are explicit.
5. If a rule fires, select a safer pivot from the curated action catalogue.
6. Ask the language model only to **explain the rule result** with citations. The model does not decide the verdict.

**Output**

- **PASS** — no threshold breach found in the evidence pack for this plot/window.
- **MALADAPTATION WARNING** — one or more thresholds breached; severity and timing.
- **INSUFFICIENT EVIDENCE** — the system cannot support a verdict; show what is missing.
- Triggered thresholds, e.g. “8-day heat spike > 35 °C”, “rain > 30 mm within 48 h”, “N leaching risk high”.
- A **safer pivot**, e.g. “delay urea 5 days and switch to AWD”.
- Citations with source, section/page, year and region.
- Residual risk and the local validation questions.

**UI**

A new action screen or a new step inside the current workspace:

1. action chips / search;
2. timing and quantity inputs;
3. a “Stress-test” button;
4. a verdict card with severity colour and a one-line reason;
5. a “Why?” drawer with thresholds and citations;
6. a “What would change the verdict?” sensitivity strip;
7. a “Use safer pivot” CTA that carries the action into Stage 3.

The existing metric bars, badges, evidence cards and bilingual copy patterns can be reused. Do not reuse the old hardcoded “proof” screen or its sensor counts.

**What this stage does not claim**

- The firewall is not a guarantee that the action will fail or succeed.
- A PASS is not permission; it means no known threshold breach was found in the current evidence.
- Retrieval can miss context. The system must show “insufficient evidence” rather than inventing a citation.
- The 14-day forecast is uncertain, especially for convective rainfall. Show ranges and refresh.

### Stage 3 — Verify & Unlock Resilience Value (Verification Engine)

**Farmer input**

- Accept the safer pivot.
- Consent to checkpoints and to share the resulting proof with a chosen partner.

**System output at adoption**

A checkpoint plan with dates and indicators, for example:

| Checkpoint | Indicator | Evidence source | Pass idea |
|---|---|---|---|
| Day 7 | NDVI stability vs baseline | Sentinel-2 L2A 10 m | no decline beyond expected noise; at least 2 valid observations |
| Day 14 | NDMI / moisture stability | Sentinel-2 B08/B11 20 m | no sustained decline below plot baseline |
| Day 14 | Water-productivity / biomass context | WaPOR AETI/NPP/AGBP, if coverage and resolution allow | no adverse deviation; context only for small plots |
| Day 14 | Weather exposure | Open-Meteo / station observations | no unforecast extreme that invalidates the checkpoint |
| Day 14 | Adoption attestation | Farmer + extension officer | signed confirmation of the pivot and timing |

**Verification statuses**

- **Verified** — all required evidence is present and the criteria are met.
- **Partially verified** — some evidence is missing or mixed; state exactly what is and is not supported.
- **Not verified** — the checkpoint failed or the action was not adopted.
- **Insufficient data** — cloud cover, latency or missing coverage prevents a conclusion.

**Proof artifact**

A **Verifiable Resilience Proof** is a portable evidence bundle:

- proof ID and version;
- plot ID and coarse location (selective disclosure; no unnecessary PII);
- Plot Twin snapshot and confidence;
- action and safer pivot;
- checkpoint definition and result;
- observations, model versions and source timestamps;
- citations and limitations;
- issuer signature and content hash;
- QR code or verification link;
- plain-language “what this proof does not prove” section.

The proof can be exported as PDF/JSON and verified by a partner. At MVP, it is **not** a legal insurance contract, a loan approval or a carbon credit.

**Benefit link (target)**

| Partner | What the proof could unlock | MVP status |
|---|---|---|
| Micro-insurer | premium discount or faster claim evidence | simulated partner card only |
| MFI | input-loan discount or risk-based review | simulated partner card only |
| Carbon / water programme | eligibility signal, not a credit | not implemented; requires MRV |
| Agri-input retailer | validated practice discount | simulated only |
| Development programme | portfolio verification | demo dashboard only |

**UI**

A new `ProofScreen` that reuses the print/export layout of `BriefScreen`:

- checkpoint timeline;
- status badge and evidence cards;
- “what changed” comparison;
- proof QR/hash;
- partner benefit card;
- share/download;
- caveats and consent state.

**What this stage does not claim**

- NDVI stability is not a yield measurement.
- WaPOR NPP/AGBP is a biomass/CO₂-uptake proxy, not soil-carbon proof.
- A proof is not a guarantee, insurance policy, credit approval or verified carbon removal.
- Carbon/water credits require additional measurement, reporting and verification (MRV), legal agreements and registry rules.

## 5. Why this is different

| Common advisory | SoilSync |
|---|---|
| Recommends a crop or package | Stress-tests the farmer's specific next action |
| Generic for an upazila | Calibrated to a pin + three field checks + peer plots |
| Gives a score | Shows the threshold, citation and uncertainty behind the verdict |
| Stops at advice | Sets a checkpoint and verifies adoption |
| Leaves impact unmeasured | Produces a portable proof for a risk-transfer or finance partner |
| AI-first, source-optional | Evidence-first; deterministic rules decide; AI explains |

## 6. Product surface and UI implementation

### Target navigation

For the hackathon build, collapse the current five tabs into a four-step flow:

1. **Plot** — pin, three checks, plot twin, evidence.
2. **Action** — action selection, 14-day window, firewall verdict.
3. **Proof** — checkpoint plan, status, proof export, partner benefit.
4. **Guide** — glossary, sources, guardrails, expert view.

Keep the existing `Map & timeline` and `Rotations` screens reachable as “See the season” and “Compare practices” secondary views if time allows. They are useful evidence, not the primary story.

### Screen-by-screen reuse

| Target surface | Reuse | New work |
|---|---|---|
| Plot | `FieldSetupScreen`, `RealMap`, `FieldMap`, `LocationDataPanel`, GPS/manual pin, GeoJSON, acreage, priorities, constraints | Three field checks, Plot Twin state card, peer cohort summary, source/confidence strip |
| Action | `ui.tsx` cards, `Pill`, `MetricBar`, `InfoTip`, bilingual patterns | `ActionFirewallScreen`, action catalogue, 14-day window, verdict card, citation drawer, pivot CTA |
| Proof | `BriefScreen` print/export pattern, `SectionHeading`, checklists | `ProofScreen`, checkpoint timeline, proof ID/QR, partner benefit card, consent state |
| Guide | `GuideScreen` glossary, source table, guardrails, `CommandCenter` expert HUD | New glossary terms for firewall, checkpoint, proof; source status for Sentinel-2/WaPOR/CGIAR |

### Design rules

- **Bangla first.** Every verdict, warning, pivot, checkpoint and proof label has a Bangla string. English is for judges, extension officers and researchers.
- **One decision per screen.** Do not make the farmer parse a dashboard before the verdict.
- **Show the evidence, not the model.** “Why?” opens thresholds, citations, dates and confidence.
- **Label data status everywhere.** `LIVE`, `CACHED`, `SAMPLE`, `MISSING`, `MODELED`.
- **No dead ends.** If data is missing, show what is missing and the local validation step.
- **Low bandwidth.** The demo must work with a small payload; Leaflet tiles and satellite imagery are optional enhancements.
- **Human-in-the-loop.** The safer pivot is a recommendation to discuss, not an order.
- **Print/share.** The proof and the extension brief must survive as PDF or text.

### Current UI vs target UI

| Current | Target |
|---|---|
| Five tabs: Field, Explore, Rotations, Brief, Guide | Four steps: Plot, Action, Proof, Guide |
| Rotation score is the main decision object | Action verdict is the main decision object |
| Review brief is the end product | Resilience proof is the end product; brief remains a supporting document |
| Sample data drives most screens | Live public data where available; sample fallback clearly labelled |
| Expert HUD is a separate showpiece | Expert HUD becomes an evidence/QA view, still optional |

## 7. Business model

### Model

**B2B2C.** Institutions pay for verification and portfolio insight; farmers receive the verdict and the linked benefit.

### Revenue lines

1. **Per-verification fee** — insurer, MFI or programme pays per completed checkpoint/proof.
2. **Portfolio subscription** — dashboards, alerts and aggregate resilience metrics for a lender, insurer or NGO.
3. **API / white-label** — agri-input companies, extension platforms and insurers integrate the firewall and proof.
4. **Programme contracts** — adaptation programmes fund plot cohorts and independent verification.
5. **Future carbon/water MRV** — only after a certified methodology and partner; not a hackathon claim.

### Why a partner would pay

- lower loss ratios or better risk selection (insurer);
- lower default risk or better input-loan targeting (MFI);
- evidence for adaptation finance and impact reporting (programme);
- reduced failed input sales and returns (agro-dealer);
- audit-ready practice adoption (carbon/water programme).

### Scalability

- **Knowledge packs** per crop/region, not a rewrite of the engine.
- **Adapter layer** for NASA POWER, Sentinel-2, WaPOR, CGIAR, SoilGrids and weather forecasts.
- **Proof schema** that partners can verify without seeing farmer PII.
- **Language packs** for Bangla, English and future regional languages.
- **NRB/global angle:** a portable proof schema can serve diaspora-funded climate finance, global insurers and other smallholder regions; the first pilot stays in Bangladesh.

### What we will not claim

We do not have unit economics, insurer partnerships or credit outcomes yet. The hackathon deliverable is a working demo plus a credible pilot plan, not a signed commercial contract.

## 8. Scope boundaries

### In scope for the hackathon

- Plot Twin for the four sample fields and a pinned location.
- Three field checks.
- A small action catalogue (6–8 actions).
- 14-day anomaly window with a live or clearly labelled forecast.
- Firewall verdict with cited thresholds from a curated knowledge pack.
- Safer pivot.
- Checkpoint plan and a simulated/observational proof.
- Bangla/English UI.
- Honest sample/live/planned labels.

### Out of scope

- Real insurance underwriting, claims or premium pricing.
- Real loan approval or credit scoring.
- Real carbon/water credit issuance.
- Field sensors, drones or lab measurements.
- National-scale rollout.
- Autonomous agronomic decisions.
- A blockchain/token.
- A guarantee of yield, profit or resilience.

## 9. Success metrics

### Demo metrics

- Farmer reaches a verdict in under 30 seconds on the demo path.
- Every verdict has at least one visible threshold and citation.
- Every number is labelled live/sample/modeled.
- The demo works offline with sample fallback.

### Pilot metrics (post-hackathon)

- Farmer comprehension of verdict and pivot (target > 80% in a small usability test).
- Firewall precision/recall against an agronomist-reviewed golden set.
- Citation accuracy: no unsupported claim in a sampled audit.
- Checkpoint completion rate and verified-proof rate.
- Partner LOIs / pilot conversations.
- Reduction in flagged maladaptive actions in a cohort (with a proper comparison design).

### Anti-metrics

- Do not optimise for “number of recommendations”.
- Do not optimise for model confidence without calibration.
- Do not count a proof as success if the evidence is insufficient.

## 10. Future ideas

These are explicitly future, not current features:

- **Peer-plot network:** opt-in cohort learning across villages, with privacy-preserving aggregation.
- **Sensor kit:** low-cost soil moisture and water-level sensors for plots that need higher confidence.
- **Index insurance integration:** parametric triggers co-designed with an insurer, using verified plot evidence.
- **Carbon/water MRV:** soil sampling, biomass models and registry-grade methodology.
- **Agent API:** extension platforms and chatbots call the firewall and proof services.
- **Voice/IVR:** Bangla voice verdicts for feature phones.
- **Offline pack:** tile and knowledge-pack cache for low-connectivity areas.
- **Salinity and pest modules:** additional local constraints.
- **Multi-country packs:** South Asia and other smallholder regions with the same proof schema.
- **Contract integration:** buyer quality/timing requirements in the action test.
- **Portfolio dashboard:** insurer/MFI view of resilience trends without farmer PII.

## 11. Claim taxonomy

Every user-facing statement must fit one of these:

| Label | Meaning | Example |
|---|---|---|
| **Live** | Fetched from a named source at this session; show timestamp | “NASA POWER climatology, fetched 12:41” |
| **Cached** | Previously fetched, still labelled with timestamp | “Cached 6 h ago” |
| **Modeled** | Derived by a documented model or rule | “14-day leaching risk: high” |
| **Sample** | Deterministic demo data, not a field observation | “Tanore sample field 2019–2025” |
| **Planned** | Not implemented; appears only in roadmap | “Sentinel-2 adapter planned” |
| **Verified** | A defined checkpoint evidence bundle is complete | “Checkpoint 2 verified: 4 valid observations” |

Never use “verified”, “proof”, “guaranteed” or “credit” outside these definitions.
