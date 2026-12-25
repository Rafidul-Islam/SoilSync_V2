# SoilSync — Data Sources & Provenance

> **Path note (v0.2):** the web app moved to `frontend/`, so `src/...` paths in this document now live under `frontend/src/...`. Stage 2 code lives in `backend/src/`.

**Status legend**

| Status | Meaning |
|---|---|
| **Live** | Fetched at runtime from the named public source; show timestamp and source |
| **Cached** | Previously fetched; show age |
| **Sample** | Deterministic demo data; not a field observation |
| **Modeled** | Derived by a documented rule or model |
| **Planned** | Not implemented; appears only in architecture or roadmap |

Every user-facing number must carry one of these labels. “Verified” is reserved for a completed checkpoint evidence bundle (see [`ARCHITECTURE.md`](ARCHITECTURE.md)).

---

## 1. Source matrix

| Source | Variables used / planned | Native resolution | Cadence | Access | Current repo status | Role |
|---|---|---|---|---|---|---|
| **NASA POWER AG** | T2M, PRECTOTCORR, RH2M, ALLSKY_SFC_SW_DWN; daily/monthly/forecast variants planned | 0.5° × 0.625° | Daily, monthly, climatology | Public, no key | **Live** climatology by lat/lng in `locationDataService.ts`; **sample** series in `sampleFields.ts` | Stage 1 climate baseline; anomaly denominator |
| **Sentinel-2 L2A** | B04/B08 NDVI, B08/B11 NDMI, SCL cloud mask | 10 m (NDVI), 20 m (NDMI) | ~5-day revisit, cloud-limited | Copernicus Data Space / Sentinel Hub OAuth | **Planned** | Stage 1 vegetation signal; Stage 3 plot-scale checkpoint |
| **FAO WaPOR v3** | AETI, NPP, AGBP, water productivity | Level 1: 300 m; Level 2: 100 m; Level 3: 20 m | Dekadal, monthly, annual | Public API (v3 no token) | **Planned**; coverage check required | Stage 3 water-productivity / biomass context |
| **CGIAR Climate Security Observatory (CSO)** | Climate-security hotspots, exposure and vulnerability context | Variable | Periodic / static analyses | Public | **Planned**; country coverage must be checked | Regional context, not plot measurement |
| **SoilGrids (ISRIC)** | pH, SOC, clay, sand, bulk density, N, CEC | 250 m | Static | Public REST v2, no key | **Live** by lat/lng in `locationDataService.ts` | Stage 1 soil prior; never a lab test |
| **Open-Meteo** | Current weather; 14-day forecast | ~1–11 km depending on model | Hourly / daily | Public, no key (check terms) | **Live** current weather; **live** 14-day forecast (`forecastService.ts`, 30 min cache, falls back to `sample` window) | Stage 1 anomaly window and weather |
| **Farmer field checks** | Elevation position, moisture feel, water source | Plot | Per session | Farmer input | **Live** (`FieldRealityChecks.tsx`, persisted in `soilsync-workspace-v2`) | Stage 1 prior adjustment |
| **Peer plots** | Similar plot outcomes in past anomalies | Plot | Historical | Consented / aggregated | **Sample** cohorts (`src/data/peerPlots.ts`, 6 aggregate cohorts) | Stage 1 peer context |

---

## 2. NASA POWER

**Use:** climatology baseline, rainfall/temperature/heat anomalies, solar radiation, frost context.

**Current implementation**

- `src/services/locationDataService.ts` calls:
  `https://power.larc.nasa.gov/api/temporal/climatology/point`
  with `T2M, PRECTOTCORR, RH2M, ALLSKY_SFC_SW_DWN`, `community=AG`, `start=2001&end=2020`.
- Results are cached in memory per coordinate rounded to 0.01°.
- `src/services/nasaClient.ts` contains an optional monthly POWER fetch behind `VITE_NASA_POWER=1`.
- `src/data/sampleFields.ts` uses POWER-anchored seasonal shapes, but the series is generated and **sample**, not live.

**Caveats**

- 0.5° × 0.625° is roughly 50 km; it cannot resolve a 1-acre plot.
- Climatology is a baseline, not a forecast.
- Frost pockets and convective rainfall can differ sharply from the grid mean.
- For Stage 2, use a forecast source (Open-Meteo/ECMWF/GFS) for the 14-day window and POWER for the anomaly baseline. Never present climatology as a forecast.

**Links**

- https://power.larc.nasa.gov/
- https://power.larc.nasa.gov/docs/services/api/

---

## 3. Sentinel-2

**Use:** plot-scale NDVI (greenness/stability) and NDMI (canopy/soil moisture proxy); cloud masking; checkpoint evidence.

**Access**

- Copernicus Data Space Ecosystem, Sentinel Hub, or a STAC + COG workflow.
- L2A surface reflectance; B04 (red) and B08 (NIR) for NDVI; B11 (SWIR) for NDMI.
- Requires OAuth client credentials. In production these stay on the server.

**Processing**

- Mask clouds/shadow with the Scene Classification Layer (SCL) or a cloud mask.
- Use a 10-day or 16-day composite; report valid observation count and cloud fraction.
- NDVI = (B08 − B04) / (B08 + B04).
- NDMI = (B08 − B11) / (B08 + B11).
- For small plots, use a buffer or the field polygon with a minimum pixel count; avoid mixed pixels.

**Caveats**

- 5-day revisit is not 5-day usable imagery; monsoon cloud cover can leave gaps.
- NDVI saturates in dense canopy and is not a yield measurement.
- NDMI is a proxy, not a soil-moisture probe.
- A “stable NDVI” does not prove resilience or carbon storage.

**Links**

- https://sentinels.copernicus.eu/web/sentinel/missions/sentinel-2
- https://dataspace.copernicus.eu/
- https://documentation.dataspace.copernicus.eu/

---

## 4. FAO WaPOR

**Use:** water-productivity and biomass context; Stage 3 evidence where coverage and resolution allow.

**What WaPOR provides**

- Actual evapotranspiration and interception (AETI), evaporation, transpiration, interception.
- Net primary production (NPP) and above-ground biomass production (AGBP).
- Water productivity and related land/water productivity layers.
- Levels: Level 1 (300 m, documented as global), Level 2 (100 m, Africa and Near East), Level 3 (20 m, selected irrigation schemes/sub-basins).

**Critical caveats**

- **Coverage:** WaPOR Levels 2–3 are not global; they cover Africa and the Near East. Level 1 is documented as global at 300 m, but Bangladesh coverage and the current v3 catalogue must be checked before promising it.
- **Resolution:** 300 m is much larger than a 1-acre plot. Use WaPOR as landscape/irrigation context, not plot-level proof. Sentinel-2 is the plot-scale signal.
- **Carbon:** NPP/AGBP is a biomass/CO₂-uptake proxy, not soil-carbon measurement and not a carbon credit. Credit-grade MRV needs soil sampling, a certified methodology and a registry.
- **Latency:** WaPOR is released near-real-time and later replaced by final products; verification must use the right version and timestamp.
- **API changes:** v3 API access no longer requires a token, but endpoints and coverage can change. Pin the version and check the current documentation.

**Links**

- https://www.fao.org/in-action/remote-sensing-for-water-productivity/en
- https://data.apps.fao.org/wapor/
- https://www.fao.org/in-action/remote-sensing-for-water-productivity/wapor-data-access/en

---

## 5. CGIAR Climate Security Observatory

**Use:** regional climate-security context; exposure/vulnerability framing for the plot’s district; programme and insurer narrative.

**Caveats**

- CSO is a decision-support and evidence platform, not a field sensor.
- Country and subnational coverage varies. Confirm that Bangladesh layers exist before using them.
- Its analyses are multi-annual and context-oriented; they are not a 14-day forecast or a plot-level threshold.
- Use CSO to explain why resilience matters and to prioritize cohorts, not to decide an individual action.

**Links**

- https://cso.cgiar.org/
- https://climatesecurity.cgiar.org/

---

## 6. SoilGrids and Open-Meteo

### SoilGrids

- Live in `locationDataService.ts`; 0–30 cm mean; 250 m.
- Properties: pH, SOC, clay, sand, bulk density, total N, CEC.
- Use as a prior. A lab test is required before lime, gypsum or major fertiliser changes.

### Open-Meteo

**Current weather** (live): fetched in `locationDataService.ts`.

**14-day forecast** (live, Stage 1): fetched in `src/services/forecastService.ts`.
- Endpoint: `https://api.open-meteo.com/v1/forecast` with `forecast_days=14`, `timezone=auto`.
- Variables: `precipitation_sum`, `temperature_2m_max/min/mean`, `relative_humidity_2m_mean`, `wind_speed_10m_max`, `et0_fao_evapotranspiration`.
- Cache: in-memory per coordinate rounded to 0.01°; TTL 30 minutes.
- Returns `dataStatus: 'live'` on a fresh fetch, `'cached'` on a cache hit.
- Returns `null` on non-OK response, malformed data, timeout (`AbortSignal.timeout(10000)`), or network error — never throws into the UI.
- **Sample fallback:** if the forecast fetch fails, `buildPlotTwin` derives a 14-day sample window from NASA POWER monthly climatology (`precipMm / daysInMonth` per day). The result is labelled `SAMPLE` with the caveat: "Sample 14-day window — not a forecast. Live Open-Meteo data is unavailable."
- **Anomaly baseline:** `monthly.precipMm` from POWER is a monthly total; daily baseline for a 14-day window = `Σ(precipMm / daysInMonth)` over the dates.
- Forecast uncertainty grows with lead time, especially for convective rain. `confidence: 'high'` for a live fetch, `'medium'` for cached, `'low'` for sample.
- Check the licence/terms for commercial use before production.

**Links**

- https://soilgrids.org/
- https://rest.isric.org/soilgrids/v2.0/docs
- https://open-meteo.com/
- https://open-meteo.com/en/docs

---

## 7. Knowledge pack for the firewall

The firewall is only as good as its evidence. The MVP knowledge pack should be small, curated and reviewable.

### Suggested corpus

| Source | Use | Review requirement |
|---|---|---|
| FAO irrigation and water-management guidance | AWD, irrigation timing, water productivity | Agronomist sign-off; cite section/page |
| CGIAR climate-smart agriculture and climate-security material | Adaptation options, failure modes, regional context | Region and crop relevance check |
| BRRI variety and rice-management manuals | Aman/Boro duration, sowing/transplant windows, water management | Bangla/English edition and year |
| BARI crop guides | Mustard, mung, lentil, vegetables, fertiliser and seeding | Variety-specific |
| DAE extension materials | Local recommendations and validation questions | District/season relevance |
| BMDA / WARPO / IWRM reports | Groundwater constraints, pump-hour rules | Context only; not a threshold without a source |
| SRDI soil fertility atlas | Soil constraints, pH, organic matter | Static; field test still required |
| Peer-reviewed papers | Threshold evidence where manuals are silent | Prefer South Asia; record DOI |

### Chunk metadata

Each chunk should carry:

```json
{
  "id": "fao-awd-2023-p12",
  "source": "FAO",
  "title": "AWD guidance",
  "year": 2023,
  "region": "Global",
  "crop": ["rice"],
  "practice": ["irrigation", "AWD"],
  "hazard": ["water-logging", "methane"],
  "section": "Safe AWD",
  "page": "12",
  "url": "https://...",
  "reviewStatus": "approved",
  "reviewer": "agronomist-initials",
  "notes": "Confirm local suitability with DAE"
}
```

### Curation rules

- No source, no claim.
- Region and crop must match, or the answer must say it is extrapolated.
- Prefer recent editions; keep the year visible.
- Store the exact passage and page, not just a document title.
- Remove or quarantine superseded guidance.
- Do not scrape copyrighted manuals into a public repo without permission; use a private index or excerpts with citation.

---

## 8. Barind context sources

These sources support the problem framing and sample calibration. They are not live plot inputs.

| Topic | Source | Use | Caveat |
|---|---|---|---|
| Groundwater decline, pump-hour caps | BMDA / WARPO / IWM reports and credible journalism | Problem framing; irrigation constraint | Verify current figures before public claims |
| Soil fertility, pH, organic matter | SRDI Fertility Atlas; BARC/FRG | Sample calibration; local validation | Atlas is not a plot test |
| Crop area, production, intensity | BBS Yearbook / Pocketbook / Agriculture Census | Context | National/district scale |
| Barind ecology and land type | Banglapedia, SRDI, BARC AEZ | Context | Not a decision input |
| Aman/Boro calendars, variety duration | BRRI, BARI, DAE | Stage 2 rules | Variety- and district-specific |
| AWD water savings | IRRI/ADB and peer-reviewed trials | Safer pivot evidence | Local management and water control required |
| Temperature/rainfall trends | BMD, ERA5, World Bank climate profiles | Context | Regional, not plot-level |

**Do not repeat exact numbers** (“10–15 m drop”, “83% Boro”, “1,605 L/kg”, “980 pump-hours”) in public copy unless the source, year and scope are attached. The old docs used several such numbers without a visible citation trail. Keep a claim register before the demo.

---

## 9. Sample dataset in the current repo

`src/data/sampleFields.ts` contains four representative Barind fields:

| Field | District | Approx. location | Acreage |
|---|---|---|---|
| Tanore | Rajshahi | 24.60 N, 88.58 E | 1.25 |
| Godagari | Rajshahi | 24.46 N, 88.33 E | 2.0 |
| Niamatpur | Naogaon | 24.85 N, 88.54 E | 0.8 |
| Nachole | Chapainawabganj | 24.72 N, 88.42 E | 1.0 |

Each has monthly records for **January 2019 – December 2025**, generated deterministically from a seeded PRNG. The seasonal anchors are NASA POWER 2001–2020 climatology and published SMAP/ECOSTRESS/Landsat ranges. The series is **not** a live field observation and must not be presented as one.

Fields include NDVI, EVI, SMAP surface/root moisture, GRACE-FO context, ESI, LST, ET, precipitation, Tmax/Tmin, frost-risk days, solar radiation, optical coverage and SMAP quality.

**What is not in the sample**

- No current market price, buyer contract, subsurface salinity, nematode or soil-microbiome data.
- No farmer PII.
- No real insurance, loan or carbon outcome.
- No live satellite granule or station observation.

---

## 10. Claims register and provenance rules

### Three-tier claim policy

| Tier | Example | Requirement |
|---|---|---|
| **Direct observation** | “NASA POWER climatology for this pin: 1,394 mm/year” | Source, timestamp, resolution |
| **Model / rule output** | “High N-leaching risk if urea is applied 24 h before >30 mm rain” | Rule ID, threshold source, confidence |
| **Narrative / sample** | “Similar plots in 2023 lost establishment” | Label sample/peer, sample size, caveat |

### Banned without evidence

- “99.2% match”, “6 sensors verified”, “aquifer risk: negligible”.
- “Guaranteed yield”, “guaranteed premium discount”, “verified carbon credit”.
- “Real-time satellite proof” when the data is sample or cached.
- “AI says” as a substitute for a rule and a citation.
- “Bankable” or “investment-grade” proof without a partner agreement.

### Required on every proof

- Source names and timestamps.
- Model and rule versions.
- Confidence and missing-data notes.
- “What this proof does not prove”.
- Issuer and verification method.

---

## 11. Licensing and attribution

| Source | Licence / terms | Action |
|---|---|---|
| NASA POWER | NASA open data; check attribution guidance | Attribute NASA POWER |
| Sentinel-2 / Copernicus | Free and open; Copernicus attribution | Attribute “Contains modified Copernicus Sentinel data” |
| FAO WaPOR | Open access; FAO terms | Attribute FAO WaPOR and version |
| CGIAR CSO | Public; check specific dataset licence | Attribute CGIAR and source |
| SoilGrids | CC BY 4.0 (check current) | Attribute ISRIC |
| Open-Meteo | CC BY 4.0; check commercial terms | Attribute Open-Meteo |
| BRRI / BARI / DAE manuals | Institutional copyright likely | Cite excerpts; obtain permission for redistribution |
| Peer-reviewed papers | Publisher terms | Cite DOI; do not redistribute PDFs |

---

## 12. Data-quality gates before a verdict or proof

| Gate | Pass condition | If it fails |
|---|---|---|
| POWER fetch | response valid; timestamp present | use cached/sample; label |
| Forecast | 14-day window present; uncertainty shown | use sample window; label `insufficient` |
| Sentinel-2 | ≥2 valid observations; cloud < 30%; polygon overlap | `insufficient_data` |
| NDVI/NDMI | value within plausible range; no mixed-pixel flag | downgrade confidence |
| WaPOR | Bangladesh coverage confirmed; resolution appropriate | use context only; do not use for plot proof |
| CGIAR | country/region layer exists | omit; do not invent |
| SoilGrids | response valid; depth 0–30 cm | use sample/field test note |
| Knowledge | citation + region + year + review status | no rule, no claim |
| Peer cohort | ≥8 similar plots | show “not enough peers” |
| Proof | all required evidence + signature + caveats | `partial` or `insufficient` |

---

## 13. Recommended replacement order

1. **Open-Meteo 14-day forecast** — unlocks Stage 2 with a public, key-free source.
2. **Sentinel-2 NDVI/NDMI** — unlocks plot-scale Stage 1 evidence and Stage 3 checkpoints.
3. **Curated knowledge pack** — unlocks credible firewall citations.
4. **WaPOR coverage check** — decide whether it is context or a checkpoint input.
5. **CGIAR CSO check** — add regional context only if Bangladesh coverage exists.
6. **Signed proof + partner mock** — unlocks the Stage 3 story without pretending to be a real insurer.

Keep the `PlotTwin`, `FirewallVerdict` and `ResilienceProof` contracts stable while swapping adapters.
