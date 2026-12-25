# v0.6.0 — AI assistant and RAG v2 (2026-12-22)

- RAG v2: farmer lexicon (English/Bangla/Banglish), Banglish stemming, field-crop boosting, near-duplicate removal, optional embedding search fused by RRF (`EMBED_MODEL`). 50-question eval set: hit@4 88% → 100%, MRR 0.78 → 0.97.
- Assistant: field facts (crop stage, forecast, warnings, irrigation, fertiliser, verdict) + numbered sources go to the model; answers carry [S#] tags and follow-up questions; chat history; answer checks with template fallback; labelled general advice; off-topic refusal; 15-minute cache.
- Providers: any OpenAI-compatible API (Gemini, Groq, OpenAI) and Anthropic.
- `/api/recommendations` and the AI daily brief on Overview.
- 21 new backend tests, 4 new frontend tests.

# v0.5.0 — SmartFarm feature build (2026-12-22)

- New app shell with 8 pages: Overview, Early Warning, Action Check, Irrigation, Fertilizer, Crop Planner, AI Assistant, Impact; landing page at `#/`.
- Backend: `/api/fertilizer`, `/api/irrigation`, `/api/impact` (`backend/src/field/`), 13 new tests.
- Knowledge pack kp-2026.12.3: 8 new cited chunks (fertiliser doses for wheat, Boro, Aman, mustard, lentil; wheat and mustard irrigation timing). Crops without a sourced dose return "not available" instead of a guess.
- Demo mode sends the invented forecast to every API, so all pages work in demo; assistant accepts `forecast` too.
- Farm settings gain land size and unit (acre, bigha = 33 decimals, decimal, hectare).
- Frontend page tests use real engine output (`npm run fixtures -w backend`).

# Changelog

## 0.3.0 — Climate Smart Farming rebuild

- New farmer-first navigation: আজ (Today) · যাচাই (Check) · পরিকল্পনা (Season plan) · জমি (My farm) · বিশেষজ্ঞ (Expert hub). NASA-era screens moved under Expert.
- Backend: crop library (11 crops), proactive advisory engine (`/api/advisories`), season planner (`/api/season-plan`), `/api/crops`.
- Knowledge pack 18 → 35 cited chunks (pulses, oilseed, maize, potato, tomato, Boro seedbed cold, irrigation ratios).
- Weather window adds sunshine hours, min/max temperature and cold days.
- My outcomes ledger (what the farmer acted on) and chosen next-year plan.
- Icon-font guard so a blocked font never breaks the layout.
- Retrieval ignores generic farming verbs so unrelated questions return "no evidence".
- Tests: 315 frontend + 62 backend.

## 0.2.0 — Climate-smart advisor (AI Builders Congress 2026 final)

### Structure
- Repo is now an npm-workspaces monorepo: `frontend/` (React + Vite) and `backend/` (Express + TypeScript).
- Screenshot tool moved to `tools/screenshots/`; images to `docs/screenshots/`.
- Removed ten unused legacy screens (`FieldTrackerStep1/2`, `CropComparisonScreen`, `AiSahayakScreen`, `MyFarmScreen`, `NasaProofScreen`, `AcreageModal`, `ExportModal`, `ProfileModal`, `FarmerCard`), `barindData.ts`, and the legacy types.
- Removed unused frontend dependencies (`@google/genai`, `express`, `dotenv`, `esbuild`).

### Fixed
- `npm install` failed with an `ERESOLVE` conflict (`esbuild@^0.25` vs Vite 8's `^0.27 || ^0.28`).
- `tools/screenshots/capture.mjs` imported Puppeteer from a hard-coded path on one developer's laptop.
- Advisor screen: an empty `/api/actions` reply no longer hides the action buttons.

### Added — Stage 2
- **Maladaptation Firewall** (`backend/src/firewall/`): 8 actions, deterministic rules, PASS / WARNING / INSUFFICIENT EVIDENCE, safer pivots, resilience and sustainability outcomes. Weather verdicts are refused when only a sample window is available.
- **14-day weather window** (`backend/src/weather/`): live Open-Meteo forecast with 30-minute cache, NASA POWER 2001–2020 rainfall normal as baseline, labelled sample fallback.
- **RAG knowledge pack** (`backend/src/knowledge/`): 18 cited bilingual chunks (BRRI, BARI, IRRI, FAO/AGRIS, BMDA-linked studies, extension guides) and a bilingual BM25 retriever.
- **Krishi Sahayak** (`backend/src/assistant/`): grounded Q&A in Bangla/English, "no evidence" instead of guessing, optional OpenAI-compatible LLM rephraser that cannot add numbers.
- **Advisor tab** (`frontend/src/components/AdvisorScreen.tsx`): action check with verdict card, rule table and sources; chat panel.
- API: `/api/health`, `/api/actions`, `/api/knowledge`, `/api/knowledge/search`, `/api/weather/window`, `/api/firewall/evaluate`, `/api/assistant/ask`.
- Deployment: `Dockerfile`, `render.yaml`, `docs/DEPLOYMENT.md`.
- Tests: 305 frontend (4 new) + 41 backend.

### Added — Claude Code workflow
- `CLAUDE.md`, five subagents in `.claude/agents/`, `/ship`, `/review` and `/fix-bug` skills, shared permissions and a type-check hook in `.claude/settings.json`.

### Needs a human
- Agronomist review of every knowledge chunk (`review: 'team'`) and of the team-set cut-offs listed in `docs/EXECUTION_PLAN.md`.
