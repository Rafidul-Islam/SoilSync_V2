# SoilSync

**From a GPS pin to a proof of resilience.**

SoilSync is a Bangla-first climate-resilience workflow for smallholder farmers. It turns a field location and three quick field checks into a **plot twin**, stress-tests the farmer's next action against the coming 14-day anomaly window, and verifies the adopted safer pivot with satellite checkpoints. The result is a **Verifiable Resilience Proof** that can be linked to insurance, input credit or water/carbon programmes.

Built by **Arekta Team** for **AI Builders Congress 2026, Bangladesh**.

---

## The 30-second flow

| Stage | Farmer does | SoilSync does | Output |
|---|---|---|---|
| **1. Plot Twin** | Drops a GPS pin, answers 3 field-reality checks | Pulls NASA POWER, Sentinel-2 NDVI, FAO WaPOR and CGIAR climate-security context; downscales the coarse grid with local evidence; finds similar peer plots | A plot-specific micro-climate state with confidence and sources |
| **2. Maladaptation Firewall** | Selects the planned action, e.g. “irrigate + urea” or “sow a 140-day Aman variety” | Builds the upcoming 14-day anomaly window; retrieves failure modes and thresholds from vetted FAO / CGIAR / BRRI / BARI guidance; applies deterministic threshold rules | **PASS** / **MALADAPTATION WARNING** + a safer pivot with cited thresholds |
| **3. Verification Engine** | Adopts the pivot and returns after the checkpoint | Sets satellite-verifiable checkpoints using Sentinel-2 NDVI/NDMI stability and WaPOR water-productivity / biomass context | A **Verifiable Resilience Proof** linked to a partner benefit |

The 30-second target is a demo design goal, not a measured field result. The farmer can always open the evidence, uncertainty and local-validation details.

---

## Repository status

> **v0.3 — rebuilt around the AI Builders Congress brief: Climate Smart Farming = climate data + RAG + recommendations → resilience and sustainability outcomes.**

The farmer sees four tabs:

| Tab | What it answers | Built on |
|---|---|---|
| **আজ · Today** | "What should I do this week?" Stage-aware climate alerts for the crops on *this* field (heat at flowering, cold on the Boro seedbed, fog → late blight, heavy rain → hold urea/spray), what can still be sown, and **My outcomes** | Live 14-day Open-Meteo window · NASA POWER 2001–2020 normal · crop library · RAG citations |
| **যাচাই · Check** | "Is it safe to do X now?" Maladaptation firewall (8 actions) + Bangla/English assistant that answers only from cited sources | Firewall rules · BM25 retrieval over the knowledge pack |
| **পরিকল্পনা · Season plan** | "Which crops next year?" Checks 96 Aman → rabi → Boro → summer sequences against sowing windows and durations, ranks the best 3 for the farmer's goal, compares with Aman–fallow–Boro | Crop library · sourced irrigation ratios (Boro 676 mm net) |
| **জমি · My farm** | Field, water source, crops and sowing dates — three answers | Sample Barind fields or GPS/boundary in expert view |

Everything from the NASA Space Apps build (plot twin, map & timeline, scenario rotation analysis, extension brief, guide, NASA data command center) lives under **বিশেষজ্ঞ · Expert**, with an honest table of which data is live and which is sample.

Key facts:

- **Knowledge pack: 35 cited bilingual chunks** (BRRI, BARI, BINA, IRRI, ICRISAT/DFID, CIMMYT, FAO/AGRIS, DAE/BAMIS, BMDA-linked studies). Every rule threshold and crop parameter names its chunk; team-set values are labelled as such.
- **Crop library: 11 Barind crops** with sowing windows, durations, irrigation need relative to Boro, stage sensitivities and an explicit list of values that are still estimates.
- **No paid API required.** An optional model (Gemini, Groq, OpenAI or Claude) writes answers and the daily brief from engine facts and cited sources; checked replies only.
- **377 automated tests** (315 frontend, 62 backend).

Not implemented yet: live satellite layers (Sentinel-2 / Agromonitoring NDVI, WaPOR, CGIAR map), income figures from DAM market prices, Stage 3 proof/verification, agronomist sign-off of the knowledge pack and crop estimates.

---

## Why this matters

Smallholders are not short of generic advice. They are short of **action-specific, local, honest evidence** at the moment they spend money. A farmer can follow a reasonable recommendation and still lose the season because the timing was wrong: urea before heavy rain, irrigation before a heat spike, or a long-duration variety sown into a shrinking window.

SoilSync changes the unit of advice from “grow this crop” to **“will this action survive the next 14 days on this plot?”** It then closes the loop: if the farmer adopts the safer pivot, the system checks what actually happened and produces evidence that a risk-transfer or finance partner can use.

---

## Quick start

Requires Node.js 20+.

```bash
npm install          # installs frontend + backend (npm workspaces)
npm run dev          # API on :8080 + web app on http://localhost:3000 (proxies /api)
npm test             # all tests (frontend + backend)
npm run lint         # TypeScript checks
npm run build        # production build of both
npm start            # serves the built web app + API on :8080
```

No API key is required. NASA POWER, SoilGrids and Open-Meteo are public endpoints; if the forecast is unreachable the firewall labels the window `SAMPLE` and refuses weather verdicts it cannot support.

Optional AI: copy `.env.example` to `.env` and set `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` (Gemini, Groq, OpenAI) or `LLM_PROVIDER=anthropic`. See [AI and RAG](#ai-and-rag).

---

## AI and RAG

**Retrieval (RAG).** Questions are matched against the cited knowledge pack with bilingual BM25 plus a farmer lexicon (English, Bangla, Banglish: *gom, sech, sar, poka, kuasha* …), light Banglish stemming, field-crop boosting (a wheat farmer's "when to irrigate?" finds wheat sources) and near-duplicate removal. With `EMBED_MODEL` set, embedding search runs too and both rankings are merged by reciprocal rank fusion. Quality is measured on a 50-question eval set (`npm run eval:rag -w backend`): hit@4 rose from 88% to 100% and MRR from 0.78 to 0.97 over plain BM25. The set was written by the team; real farmer questions should be added.

**Field facts.** Before answering, the server computes live facts for the field: crop, day and stage, 7-day forecast, rain vs the 2001–2020 normal, warnings, irrigation decision, fertiliser guide and any action verdict.

**Answering.** With a model configured, it writes the answer from those facts and numbered sources, tags sources as [S1], and suggests follow-up questions; the last three exchanges are sent for context. Every reply is checked: valid JSON, only real source numbers, no number that is not in the facts or sources, no "go ahead" when the rule engine says STOP/WAIT. A failed check, timeout or outage falls back to the template answer. Questions no source covers get "general advice" clearly labelled; off-topic questions are declined. Identical questions are cached for 15 minutes; the route is rate-limited.

**Daily brief.** `/api/recommendations` ranks items from every engine (warnings, action checks, irrigation, fertiliser, sowing windows) into Today / This week / Plan; a model, when on, writes a short brief from the ranked items only.

**Corpus extraction.** `backend/scripts/extract_corpus.py` (run with `.venv/bin/python`) extracts legacy Bijoy-encoded Bangla PDFs page by page using `pdfminer.six` and `bijoy-unicode`, converting only Bijoy-font spans while leaving English text, units, and chemical names unchanged, and filtering out off-page Illustrator pasteboard text. Extracted pages (`backend/corpus/text/`) and verified-format CSV tables (`backend/corpus/tables/*.csv` + `.md`, marked `status: unverified` until human sign-off) are kept gitignored under `backend/corpus/`; see [`report.md`](report.md) for the BRRI 2025 audit.

---

## Deploy online

SoilSync deploys as **one web service** (Express serves the API and the built React app).

- **Render (free):** push to GitHub → Render → *New → Blueprint* → select the repo. [`render.yaml`](render.yaml) does the rest.
- **Any Docker host** (Railway, Fly.io, Google Cloud Run, a VPS): `docker build -t soilsync . && docker run -p 8080:8080 soilsync`.

Step-by-step instructions are in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## Repository map

```text
frontend/                     React 19 + Vite web app (Bangla-first)
  src/
    App.tsx                   app shell, tab routing, persisted workspace
    api/                      typed client for the backend API
    components/
      TodayScreen.tsx         আজ: climate signals, advisories, sowing options, outcomes
      AdvisorScreen.tsx       যাচাই: action check + Krishi Sahayak chat
      PlanScreen.tsx          পরিকল্পনা: season planner with 12-month timeline
      FarmScreen.tsx          জমি: field, water source, crops
      ExpertHub.tsx           বিশেষজ্ঞ: entry to the NASA-era expert screens
      FieldSetupScreen.tsx    Stage 1: pin, map, field checks, plot twin
      RotationsScreen.tsx     rotation comparison and explainability
      ExploreScreen.tsx · BriefScreen.tsx · GuideScreen.tsx · CommandCenter.tsx
    lib/                      plotTwin.ts, rotationEngine.ts (pure, tested)
    services/                 live NASA POWER / SoilGrids / Open-Meteo adapters
    data/                     deterministic Barind sample dataset
    test/                     Vitest + Testing Library
backend/                      Express + TypeScript API
  corpus/                     gitignored local RAG source PDFs, extracted pages & tables
  scripts/extract_corpus.py   font-aware Bijoy-to-Unicode PDF extractor (.venv)
  src/
    app.ts                    routes, validation, rate limit, static hosting
    knowledge/pack.ts         RAG knowledge pack (cited, bilingual)
    knowledge/retrieval.ts    bilingual BM25 retriever
    firewall/                 action catalogue + deterministic rule engine
    weather/window.ts         Open-Meteo 14-day window + NASA POWER baseline
    crops/library.ts          Barind crop library (cited, estimates flagged)
    advisory/engine.ts        proactive stage-aware advisory engine
    plan/seasonPlan.ts        crop-sequence planner
    assistant/                grounded Q&A + optional LLM rephraser
  test/                       Vitest + Supertest
docs/                         product, architecture, data sources, plan, deployment, ADRs
tools/screenshots/            demo screenshot capture
Dockerfile · render.yaml      deployment
```

### API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | engine + knowledge pack versions |
| GET | `/api/actions` | the eight testable actions |
| GET | `/api/knowledge` · `/api/knowledge/search?q=` | knowledge pack and retrieval |
| POST | `/api/weather/window` | 14-day window for `{ field: { lat, lng } }` |
| POST | `/api/firewall/evaluate` | `{ actionId, field }` → verdict, pivot, rules, citations |
| POST | `/api/assistant/ask` | `{ question, lang, field? }` → grounded answer + citations |
| GET | `/api/crops` | crop library with sources and estimates |
| POST | `/api/advisories` | `{ field, crops: [{ cropId, sownOn }] }` → climate signals, stage-aware advisories, sowing options |
| POST | `/api/season-plan` | `{ field, goal, irrigation? }` → best 3 crop sequences vs the Aman–fallow–Boro baseline |

---

## Working with Claude Code (agentic workflow)

The repo ships a ready-made [Claude Code](https://code.claude.com/docs/en/overview) setup, shared by the whole team:

| Piece | File | Job |
|---|---|---|
| Project rules | [`CLAUDE.md`](CLAUDE.md) | Commands, architecture, non-negotiables, design standard — read at the start of every session |
| `coder` | `.claude/agents/coder.md` | Implements features with tests |
| `code-reviewer` | `.claude/agents/code-reviewer.md` | Read-only review: correctness, tests, evidence rules |
| `bug-fixer` | `.claude/agents/bug-fixer.md` | Failing test first, then minimal fix |
| `security-auditor` | `.claude/agents/security-auditor.md` | Read-only: secrets, input validation, XSS/SSRF, LLM injection, `npm audit` |
| `frontend-designer` | `.claude/agents/frontend-designer.md` | Palette, components, 390 px mobile, accessibility, natural Bangla |
| `/ship <feature>` | `.claude/skills/ship/` | coder → tests → 3 reviewers in parallel → fixes → re-test → report |
| `/review` | `.claude/skills/review/` | All reviewers on the current diff, no edits |
| `/fix-bug <symptom>` | `.claude/skills/fix-bug/` | Test-first fix + code and security review |
| Type-check hook | `.claude/settings.json`, `.claude/hooks/typecheck.mjs` | After every edit to a `.ts/.tsx` file, runs `tsc`; errors go straight back to Claude |

```bash
cd SoilSync
claude
> /ship add a "harvest before heavy rain" action to the firewall
```

`.claude/settings.json` lets Claude run lint, tests, build and read-only git without asking, asks before `git commit`, `git push` and `npm install`, and blocks reading `.env`.

---

## Guardrails

- **Rules decide, language models explain.** Verdicts come from deterministic, tested rules whose thresholds cite the knowledge pack. Team-set cut-offs are labelled as such in every rule.
- **Assistive, not autonomous.** SoilSync frames evidence and questions. It does not order seed, fertiliser, pesticide or irrigation.
- **No proof without evidence.** A “Verifiable Resilience Proof” is an evidence bundle with sources, uncertainty and model versions — not a guarantee, insurance contract or carbon credit.
- **Sample is labelled sample.** The four fields and 2019–2025 records are representative, deterministic data. They are not live farm observations.
- **Local validation stays human.** Extension officers, soil tests, BMDA quotas, buyers and farmer judgement remain part of the decision.
- **Privacy by default.** Farmer name and phone stay on the device in the current demo. A production proof requires explicit consent and selective disclosure.

---

## Documentation

| Document | What it covers |
|---|---|
| [`docs/PRODUCT.md`](docs/PRODUCT.md) | Problem, users, the three stages, UI, business model, future ideas |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Current implementation, target architecture, contracts, AI/RAG safety, verification, deployment |
| [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) | NASA POWER, Sentinel-2, WaPOR, CGIAR, SoilGrids, knowledge sources, live/sample status |
| [`docs/EXECUTION_PLAN.md`](docs/EXECUTION_PLAN.md) | MVP scope, milestones, owners, demo script, risks, post-hackathon roadmap |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Putting SoilSync online (Render, Docker), environment variables |
| [`docs/NEXT_AGENT_PROMPT.md`](docs/NEXT_AGENT_PROMPT.md) | Copy-paste implementation brief for Stage 1 (Plot Twin) |
| [`docs/decisions/`](docs/decisions/) | ADRs for the pivot, evidence-first AI and browser-first demo architecture |
| [`report.md`](report.md) | BRRI 2025 PDF extraction audit (empty pages, broken chars, table list, 5 check pages) |

---

## Team

Ruman — Team Lead · Mehedi — Project Manager · Rafid — Developer · Mahadi — Data Analyst · Mim — UI/UX · Nowar — SQA Analyst
