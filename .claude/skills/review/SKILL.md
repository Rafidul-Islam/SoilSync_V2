---
name: review
description: Review the current SoilSync changes with the code, security and design reviewers in parallel. Read-only — reports findings, changes nothing.
argument-hint: "[optional: files or 'full' for a whole-repo audit]"
disable-model-invocation: true
---

# /review — three reviewers, no edits

Target: **$ARGUMENTS** (empty = the current `git diff` plus untracked files; `full` = the whole repository).

1. Run `git status` and `git diff --stat` so you know what changed. If nothing changed and the target is not `full`, tell the user and stop.
2. Launch in parallel, each in review mode with the same target:
   - **code-reviewer**
   - **security-auditor**
   - **frontend-designer** — only if frontend UI files are in scope
3. Do not edit any file.
4. Merge the results into one report for the user:
   - First line per reviewer: its verdict (APPROVE / CHANGES REQUESTED, PASS / ISSUES FOUND).
   - Then one combined list, most severe first, de-duplicated, each with file:line, the problem and the suggested fix.
   - End with: "Run `/fix-bug` with these findings, or ask me to fix them."
