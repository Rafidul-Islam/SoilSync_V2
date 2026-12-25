---
name: ship
description: Full build pipeline for a SoilSync feature — implement, test, review (code, security, design) in parallel, fix findings, re-verify.
argument-hint: "[feature description]"
disable-model-invocation: true
---

# /ship — build a feature end to end

Feature request: **$ARGUMENTS**

You are the orchestrator. Delegate the work to the subagents in `.claude/agents/`; do not write the feature code yourself. Keep the user informed with one short line per stage.

## Stage 0 — Scope (you)

Restate the feature in 2–4 bullet points: what changes, which workspace (frontend/backend/both), what "done" means. If the request is ambiguous in a way that would waste a build (e.g. which action, which crop, which screen), ask the user once, then continue.

## Stage 1 — Implement

Use the **coder** subagent. Pass it the scoped bullets and remind it: follow `CLAUDE.md`, add tests, run `npm run lint` and `npm test`.

## Stage 2 — Verify

Run `npm run lint` and `npm test` yourself. If either fails, send the exact failure output to the **bug-fixer** subagent and repeat this stage (max 2 attempts, then stop and report).

## Stage 3 — Review in parallel

Launch these at the same time, each in review mode, each told to review the current `git diff` plus untracked files:

- **code-reviewer**
- **security-auditor**
- **frontend-designer** — only if any file under `frontend/src/components/` or `frontend/src/index.css` changed

## Stage 4 — Fix

Collect every CRITICAL / HIGH / IMPORTANT finding (and MEDIUM design findings).

- Backend, logic, test or security findings → **bug-fixer**, with the findings pasted verbatim.
- UI findings → **frontend-designer** in fix mode, with the findings pasted verbatim.

NIT / LOW findings: list them for the user; do not fix automatically.

## Stage 5 — Re-verify

Run `npm run lint` and `npm test`. Then run Stage 3 again **only for the reviewers that reported blocking findings**. Stop after 2 full review rounds even if findings remain.

## Stage 6 — Report

Give the user:

1. What was built (2–4 lines).
2. Review result per reviewer: APPROVE / remaining findings.
3. Final lint and test results (counts).
4. Open items: LOW/NIT findings, anything needing a human (agronomist review, product decision).
5. A suggested commit message. Do not commit or push unless the user asks.
