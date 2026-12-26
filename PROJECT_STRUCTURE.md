# SoilSync — Project Structure Report

*Verified against the working tree on 2026-12-26: 235 git-tracked files, 444 tests passing (340 frontend + 104 backend). README's repo map and test counts (377) are stale — this report reflects the code as-is.*

## 1. Snapshot

| | |
|---|---|
| Layout | npm-workspaces monorepo: `frontend/` + `backend/`, run from repo root |
| Frontend | React 19 + Vite 8 + Tailwind 4 + TypeScript 7 — 102 code files, ~22,100 lines in `frontend/src` |
| Backend | Express 4 + TypeScript (strict, NodeNext ESM, `.js` import suffixes) — 26 code files, ~5,100 lines in `backend/src` |
| Tests | Vitest everywhere: 23 frontend files / 340 tests (jsdom + Testing Library), 6 backend files / 104 tests (Vitest + Supertest) |
| Deployment | Single service: Express serves API + built SPA (`Dockerfile`, `render.yaml`) — no keys required, all AI optional via `.env` |
| Persistence | None server-side. Farmer data lives in browser `localStorage`; weather caches and rate limits are in-memory |

## 2. Annotated tree

```
SoilSync_V2/
├── package.json                  # workspaces root: dev :8080+:3000, lint, test, build
├── Dockerfile / render.yaml      # multi-stage Node 22 build → one web service, /api/health check
├── .env.example                  # optional LLM/embed keys (server-only; app runs keyless)
├── CLAUDE.md · README.md · CHANGELOG.md · Climate_Smart_Farming_Final_Prompt.md
├── frontend/                     # 115 tracked files — TWO UIs coexist (see §3)
│   ├── index.html, vite.config.ts (proxy /api → :8080, Tailwind 4, `@` alias)
│   └── src/
│       ├── main.tsx              # router: ?classic=1 → classic UI, else SmartFarm
│       ├── smartfarm.tsx         # NEW approved UI entry → app/SmartFarmApp.tsx
│       ├── classic.tsx + App.tsx # LEGACY UI (frozen, no new features per CLAUDE.md)
│       ├── app/                  # ★ new UI: Shell, FarmBar, Landing, Today, store,
│       │                         #   field.tsx (API state/cache), places.ts, verdict.ts,
│       │                         #   ui/icons, app.css+pages.css, assets/*.webp,
│       │                         #   demo.json (generated offline scenario)
│       │   └── pages/            # Overview · Warnings · Irrigation · Fertilizer
│       │                         # Planner · Assistant · Impact  (hash routes #/…)
│       ├── components/           # legacy screens (35 files, ~10,750 lines): Today/
│       │                         # Advisor/Plan/Farm/ExpertHub/FieldSetup/Rotations/
│       │                         # Explore/Brief/Guide/CommandCenter, hud/ (10 files),
│       │                         # map/ (OrbitalFieldMap…), JarvisVoiceAssistant
│       ├── api/                  # client.ts (typed fetch) + types.ts (mirrors backend)
│       ├── services/             # browser-direct LIVE adapters (classic only):
│       │                         # locationDataService (POWER+SoilGrids+Open-Meteo),
│       │                         # forecastService, nasaClient (off by default)
│       ├── lib/                  # farm.ts · plotTwin.ts · rotationEngine.ts (pure, tested)
│       ├── data/                 # sampleFields.ts (synthetic 2019–25), peerPlots.ts,
│       │                         # nasaFusedTelemetry.ts, POWER climatology JSON
│       ├── i18n.ts · navigation.ts · types.ts   # Localized {en,bn} everywhere
│       └── test/                 # 23 files + fixtures/field.json + setup.ts
├── backend/                      # 39 tracked files — all decision logic lives here
│   ├── scripts/                  # make-demo.ts → frontend demo.json · make-fixtures.ts
│   │                             # eval-rag.ts (50-question retrieval eval)
│   ├── src/
│   │   ├── server.ts             # entry: createApp() + static frontend/dist, :8080
│   │   ├── app.ts                # Express app: 14 routes, validation, rate limiting
│   │   ├── types.ts · time.ts
│   │   ├── firewall/             # actions.ts (8 actions) · engine.ts (rules decide)
│   │   │                         # saferDay.ts (finds next safe day)
│   │   ├── advisory/engine.ts    # stage-aware alerts from crop+sowing+weather
│   │   ├── plan/seasonPlan.ts    # Aman→rabi→Boro→kharif-1 sequence planner
│   │   ├── field/                # common · fertilizer · irrigation · impact (outcomes)
│   │   ├── crops/library.ts      # 11 Barind crops, windows/durations/evidence ids
│   │   ├── knowledge/            # pack+cropChunks+fieldChunks (43 cited chunks),
│   │   │                         # retrieval.ts (BM25), semantic.ts (embeddings),
│   │   │                         # lexicon.ts (Bangla/Banglish), evalSet.ts
│   │   ├── assistant/            # assistant.ts (grounded Q&A) · context.ts (field facts)
│   │   │                         # llm.ts (optional rephraser + grounding checks) · recommend.ts
│   │   ├── weather/window.ts     # Open-Meteo 14-day live→cached→sample fallback
│   │   └── data/                 # nasa_power_climatology_2001_2020.json (bundled snapshot)
│   └── test/                     # firewall · advisory · field · api · ai · saferDay
├── docs/                         # PRODUCT · ARCHITECTURE · DATA_SOURCES · EXECUTION_PLAN
│   ├── decisions/                # ADR-001…003 (pivot, evidence-first AI, browser-first)
│   └── screenshots/              # 27 UI captures
├── design-reference/             # approved-design HTML prototypes + screenshots (source of truth for new UI)
├── tools/screenshots/            # Playwright capture tooling
└── .claude/                      # 5 agents (coder, reviewers, bug-fixer, designer),
                                  # 3 skills (/ship /review /fix-bug), typecheck hook
```

## 3. The two frontends (key structural fact)

`frontend/src/main.tsx` dispatches on `?classic=1`:

- **Default — SmartFarm** (`src/app/`, ~2,260 lines): landing → 8 hash-routed pages. Pure API consumer; all weather/verdicts come from the backend. Supports `?demo` offline mode fed by generated `demo.json`.
- **Legacy — Classic** (`src/App.tsx` + `components/` + `data/` + `services/`, the bulk of the frontend): farmer tabs (today/advisor/plan/farm) + expert hub (plot twin, map/timeline, rotations, brief, command center). Browser fetches live POWER/SoilGrids/Open-Meteo directly and runs on synthetic sample fields. Frozen by project rule until each page is rebuilt in the new UI.

## 4. Backend API surface (`backend/src/app.ts`, 14 routes)

`GET /health /actions /crops /knowledge /knowledge/search` · `POST /weather/window /firewall/evaluate /advisories /season-plan /fertilizer /irrigation /impact /recommendations /assistant/ask`. Input validated in-app (400s), assistant routes rate-limited; engines are pure/I-O-free except the weather window and optional LLM/embed calls.

Data flow: **Browser → `/api` → validation → deterministic engines** (firewall/advisory/planner/field tools) **+ weather window** (live Open-Meteo → 30-min cache → labelled sample) **+ RAG retrieval** over the static 43-chunk pack → optional LLM rephrases *only* engine facts, with grounding checks and template fallback.

## 5. Structural observations

1. **Logic-heavy backend, thin new frontend** — by design ("rules decide, models explain"); the classic UI is where most code miles sit.
2. **Duplication to watch:** two UIs, two POWER-climatology JSON copies (frontend + backend `data/`), and manually mirrored types (`frontend/src/api/types.ts` ↔ `backend/src/types.ts`).
3. **No database/config layer:** knowledge pack, crop library, and thresholds are compiled TypeScript — changes need a redeploy; in-memory caches reset on restart. Fine for a single-service hackathon deploy, the first thing to revisit for scale.
4. **Docs drift:** README counts/map predate the SmartFarm rebuild; `docs/DATA_SOURCES.md` and `CLAUDE.md` remain the accurate references.
