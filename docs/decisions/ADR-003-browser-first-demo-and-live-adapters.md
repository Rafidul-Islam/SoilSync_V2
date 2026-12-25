# ADR-003: Browser-first demo with live public adapters and sample fallback

## Status

Accepted

## Date

2026-11-20

## Context

SoilSync must be demonstrated at AI Builders Congress 2026 and then grown into a pilot product. The demo has hard constraints:

- It must run from a static build, without a provisioned backend, database or paid credits.
- Conference connectivity may be slow, filtered or absent.
- Judges need to see real data, not only mocked screens.
- Sentinel-2, WaPOR and any LLM/RAG provider require credentials or server-side secrets that must not ship in a browser bundle.
- Farmer PII and partner verification introduce privacy and audit requirements that a static demo cannot satisfy.

The current app already runs as a React/Vite SPA and fetches three key-free public APIs in the browser: NASA POWER climatology, SoilGrids and Open-Meteo current weather. It also has a deterministic sample dataset that lets every screen work offline.

## Decision

Use a **browser-first demo** with live public adapters and an explicit sample fallback.

1. **The demo runtime is a static Vite SPA.** No server dependency on the core demo path.
2. **Live, key-free sources are used where they already work:** NASA POWER climatology, SoilGrids and Open-Meteo current weather. Add the Open-Meteo 14-day forecast as the next adapter because it unlocks Stage 2 without a key.
3. **Credentialed sources are planned behind stable interfaces:** Sentinel-2, WaPOR, CGIAR CSO, forecast archives and RAG. They run through a server/BFF in production, never with secrets in the browser.
4. **Every adapter can fail gracefully.** The UI falls back to a deterministic sample or a clearly labelled `missing` state. It never silently substitutes sample data for live data.
5. **Data status is visible everywhere:** `LIVE`, `CACHED`, `SAMPLE`, `MODELED`, `MISSING`, `PLANNED`. Every value carries a source and timestamp where applicable.
6. **The domain layer stays pure TypeScript.** `plotTwin`, `maladaptationEngine`, `verificationEngine` and `proof` are testable without network access; adapters are injected at the edges.
7. **The backend is introduced only where it earns its place:** secrets, retrieval indexes, signing keys, scheduled checkpoints, audit logs and partner APIs.
8. **Persistence stays device-local for the demo** (`localStorage`), with a new workflow key. No account, no server sync, no farmer PII upload.
9. **The demo must work offline** with a preloaded state and a recording as the last-resort fallback.

## Alternatives considered

### Build the full backend first

- **Pros:** Production-shaped; secrets and signing in the right place; real partner API.
- **Cons:** Infrastructure, auth and deployment work would consume the build window and add failure modes on stage.
- **Rejected for the hackathon:** Build the domain and UI first; add the backend where it is required.

### Mock every data source

- **Pros:** Fully deterministic; zero network risk.
- **Cons:** Loses credibility; judges cannot distinguish the product from a slide deck; hides integration problems.
- **Rejected:** Use real public data with a labelled sample fallback.

### Call credentialed APIs directly from the browser

- **Pros:** No backend to build.
- **Cons:** Exposes secrets; violates provider terms; impossible to rotate keys or audit access.
- **Rejected:** Credentialed sources go through a server.

### Require a live connection for the demo

- **Pros:** Forces the team to handle real latency and failures.
- **Cons:** A single network failure can end the demo.
- **Rejected:** Offline fallback is mandatory.

## Consequences

**Positive**

- The demo is portable, fast to deploy and resilient to connectivity failures.
- Judges see genuine live data alongside honest sample labels.
- The adapter boundary keeps the migration to production incremental.
- No secret or farmer PII is exposed in the browser demo.

**Negative**

- Sentinel-2, WaPOR, CGIAR and RAG cannot be shown as live until a server exists.
- The sample fallback needs disciplined labelling to avoid implying live observations.
- Browser caching and CORS behaviour vary by source and must be tested.
- The new backend will duplicate some orchestration that currently lives in the client.

**Neutral**

- The existing `localStorage` workspace and language keys remain for compatibility during migration.
- A future service worker can add an offline tile/knowledge-pack cache without changing the domain contracts.

## References

- [`../ARCHITECTURE.md`](../ARCHITECTURE.md) §2, §7, §11 — current runtime, backend and deployment
- [`../DATA_SOURCES.md`](../DATA_SOURCES.md) §1, §12, §13 — source status and data-quality gates
- [`../EXECUTION_PLAN.md`](../EXECUTION_PLAN.md) §2, §5 — must-ship scope and cut list
- [`ADR-002`](ADR-002-evidence-first-ai-and-verification.md) — why signing and retrieval belong on the server
