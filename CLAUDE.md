# SoilSync — instructions for Claude Code

SoilSync is a Bangla-first climate-smart farming advisor for smallholders in Bangladesh's Barind Tract, built by Arekta Team for AI Builders Congress 2026 (AgriSphere AI · Climate Smart Farming). It is meant to become a real product, so write production-quality code.

## Repo layout

- `frontend/` — React 19 + Vite + Tailwind 4 SPA. Entry `src/App.tsx`, tabs in `src/navigation.ts` (farmer tabs today/advisor/plan/farm + expert hub), API client in `src/api/`, farm helpers in `src/lib/farm.ts`.
- `backend/` — Express + TypeScript API. Knowledge pack `src/knowledge/pack.ts` + `cropChunks.ts`, retriever `src/knowledge/retrieval.ts`, crop library `src/crops/library.ts`, advisory engine `src/advisory/engine.ts`, season planner `src/plan/seasonPlan.ts`, firewall `src/firewall/engine.ts`, weather window `src/weather/window.ts`, assistant `src/assistant/`.
- Product brief: AI Builders Congress 2026, AgriSphere AI · Climate Smart Farming — "Adaptation guidance for climate-resilient practices; resilience and sustainability outcomes; climate data + RAG + recommendations". Every feature should map to that.
- `docs/` — product, architecture, data sources, execution plan, deployment.
- npm workspaces: run commands from the repo root.

## Commands

```bash
npm run dev     # API :8080 + web :3000
npm run lint    # tsc for both workspaces
npm test        # vitest for both workspaces
npm run build   # production build
npm run test -w backend    # one workspace only
```

A change is not done until `npm run lint` and `npm test` pass.

## Non-negotiables

1. **Rules decide, models explain.** Verdicts come from deterministic rules in `backend/src/firewall/engine.ts`. An LLM may only rephrase grounded text (`backend/src/assistant/llm.ts`) and must never add numbers, thresholds or advice.
2. **No source, no claim.** Every threshold or agronomic fact needs a chunk in `backend/src/knowledge/pack.ts` with a public URL. Rules list those chunk ids in `evidenceIds`. Team-set cut-offs say "team cut-off" in the threshold text. If evidence is missing, return `insufficient_evidence`.
3. **Label data honestly.** `live` / `cached` / `sample`. Never present sample or climatology as a live forecast. Weather-dependent actions refuse a verdict on a sample window.
4. **Bangla first.** Every user-facing string is `Localized { en, bn }`. No hard-coded English in components. Bangla must read naturally (চলিত ভাষা), with Bangla digits in Bangla text.
5. **Assistive, not prescriptive.** Never order seed, fertiliser, pesticide doses or finance. Keep the caveat that farmers confirm with the Upazila Agriculture Officer and the label.
6. **Secrets stay on the server.** Never put keys in `frontend/` or in `VITE_*` variables. Never commit `.env`.
7. **Privacy.** Farmer name/phone stay in the browser's localStorage only.
8. **No overclaiming.** No yield, insurance, credit or carbon promises.

## Code conventions

- TypeScript strict. No `any` without an eslint-disable comment explaining why.
- Backend imports use the `.js` extension (NodeNext ESM).
- Pure logic (engines, retrieval, window maths) stays free of I/O so it can be unit-tested.
- Every new rule gets tests, including boundary values (e.g. 29.9 vs 30 mm).
- Validate all API input in `backend/src/app.ts`; return 400 with a clear message.
- Keep `frontend/src/api/types.ts` in sync with `backend/src/types.ts`.

## Frontend design standard

The approved design is in `design-reference/`. New work goes in `frontend/src/app/` (entry `src/smartfarm.tsx`, styles `app.css`). The previous interface stays at `/?classic=1` (`src/classic.tsx`) until every page is rebuilt; do not add features to it.

- Palette: deep `#123d2c`, green `#2f7547`, accent `#b9d68a`, paper `#f5f7f1`. Verdicts: stop `#a8331a`, wait `#7a4e00`, go `#23633f`, no data `#3d4a52`. Always pair colour with an icon and a word.
- Fonts are bundled (`@fontsource-variable`): Manrope for headings, Inter for text, Noto Sans Bengali for Bangla.
- Use the tokens and `sf-` classes in `app.css`, and the icons in `icons.tsx`, before adding new ones.
- Mobile first: must work at 375 px. Buttons are at least 44 px tall.
- Accessibility: WCAG AA contrast, visible focus, labels on inputs, `aria-live` on results.
- Demo mode (`/?demo`) uses `app/demo.json`, written by `npm run demo:build -w backend`. Its weather is invented and must stay labelled.
- `verdict.ts` only words the engine's verdict. It must never change it.

## Agentic workflow

Specialist subagents live in `.claude/agents/`; orchestration commands in `.claude/skills/`.

- `/ship <feature>` — coder → tests → parallel review (code, security, design) → bug-fixer → re-test.
- `/review` — review the current git diff with all three reviewers, no edits.
- `/fix-bug <symptom>` — reproduce with a failing test, then minimal fix.

When a reviewer reports a finding, fix only what it reports; do not refactor unrelated code.
