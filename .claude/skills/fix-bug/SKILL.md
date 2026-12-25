---
name: fix-bug
description: Fix a SoilSync bug test-first — reproduce with a failing test, minimal fix, then code and security review of the fix.
argument-hint: "[symptom, error message or pasted findings]"
disable-model-invocation: true
---

# /fix-bug — test-first fix

Bug: **$ARGUMENTS**

1. If the report is too vague to reproduce (no screen, input or error), ask the user one question for the missing detail.
2. Use the **bug-fixer** subagent. Pass the bug report verbatim, plus any error output or stack trace the user gave.
3. Run `npm run lint` and `npm test` yourself to confirm.
4. Run the **code-reviewer** and **security-auditor** subagents in parallel on the fix (current `git diff`).
5. If either reports a CRITICAL/HIGH/IMPORTANT finding, send it to **bug-fixer** once more, then re-run tests.
6. Report: root cause, files changed, the new test, review verdicts, final test counts, and a suggested commit message. Do not commit unless asked.
