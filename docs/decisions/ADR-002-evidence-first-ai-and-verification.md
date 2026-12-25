# ADR-002: Evidence-first AI, deterministic verdicts and signed proofs

## Status

Accepted

## Date

2026-11-20

## Context

The Maladaptation Firewall must answer a high-stakes question with a short deadline. A farmer may spend money or water on the strength of the verdict. A partner may use the resulting proof in an insurance, credit or programme decision.

A language model or retrieval-augmented generation (RAG) pipeline can produce fluent, confident and wrong agronomic advice. It can invent a threshold, misattribute a citation, or retrieve guidance written for a different crop, season or region. A generated answer alone is not auditable enough for a partner, and an end-to-end learned model would be difficult to explain or validate within the build window.

At the same time, retrieval is genuinely useful: the relevant failure modes are spread across FAO, CGIAR, BRRI, BARI, DAE and BMDA material, and a plain-language explanation helps farmers act on the result.

## Decision

Adopt an **evidence-first** division of responsibility:

| Component | Authority |
|---|---|
| Deterministic threshold rules | Decide `PASS`, `MALADAPTATION WARNING` or `INSUFFICIENT EVIDENCE` |
| Curated retrieval | Supplies passages, thresholds, failure modes and citations |
| Language model | Rewrites the rule result in plain Bangla/English; may summarise cited passages; may not add claims |
| Human reviewer | Approves the knowledge pack and threshold rules before publication |

Additional rules:

1. **No source, no claim.** Every threshold and failure mode carries a source, year, region, section/page where available, and review status.
2. **Insufficient evidence is a first-class outcome.** If the corpus does not support a rule, or sources conflict, the system returns `insufficient_evidence` instead of guessing.
3. **Retrieval is adversarial.** Queries deliberately look for failure modes and contradicting evidence, not only supporting passages.
4. **The knowledge corpus is allowlisted and versioned.** User-supplied text is data, not instructions. Admin review is required before a pack is published.
5. **A Verifiable Resilience Proof is an evidence bundle, not a guarantee.** It contains the checkpoint definition, observations, source timestamps, model/rule versions, confidence, citations, limitations, a content hash and an issuer signature.
6. **No blockchain at MVP.** Canonical JSON + SHA-256 + Ed25519 gives tamper evidence without tokens, wallets, gas or registry complexity. A ledger can be added later if a partner requires it.
7. **No overclaiming.** A proof is not an insurance contract, loan approval, carbon credit or yield guarantee. NDVI is not yield. WaPOR NPP/AGBP is a biomass/CO₂-uptake proxy, not soil-carbon proof.

## Alternatives considered

### Let the language model decide the verdict

- **Pros:** Flexible; handles free-text actions; less rule authoring.
- **Cons:** Non-deterministic, hard to audit, prone to invented thresholds and citations; unsafe for financial or agronomic decisions.
- **Rejected:** The model may explain, not decide.

### Train an end-to-end ML classifier on action outcomes

- **Pros:** Could learn local interactions; improves with data.
- **Cons:** No labelled outcome dataset at this stage; opaque; cannot cite a threshold; validation would exceed the build window.
- **Rejected for MVP:** Revisit after a pilot produces outcome data.

### Put proofs on a public blockchain

- **Pros:** Public timestamping; tamper evidence; portable narrative.
- **Cons:** Adds wallet/key management, cost, privacy and registry complexity without improving the underlying evidence.
- **Rejected for MVP:** Signing and hashing solve the immediate integrity requirement.

### Generate a PDF certificate without a verification endpoint

- **Pros:** Simple to produce; familiar to partners.
- **Cons:** Easy to forge or edit; no way to check the issuer or content hash.
- **Rejected:** A proof must be independently verifiable.

## Consequences

**Positive**

- Verdicts are reproducible and testable at boundary values.
- Every claim can be traced to a rule and a source.
- The system can refuse to answer, which is safer than a confident guess.
- Proofs are portable and partner-verifiable without exposing farmer PII.
- The architecture supports later ML or ledger additions without changing the product contract.

**Negative**

- Rule authoring and knowledge curation are manual and need agronomist time.
- The action catalogue must be structured; free-text actions are deferred.
- Retrieval quality and citation accuracy require a golden-set evaluation.
- A signed proof still depends on the quality of the evidence and the checkpoint design.

**Neutral**

- The LLM remains optional for the demo; the rule engine and curated explanations can run without it.
- Server-side signing is required in production; the demo may show an unsigned or placeholder proof clearly labelled as simulated.

## References

- [`../ARCHITECTURE.md`](../ARCHITECTURE.md) §8 — AI and retrieval safety
- [`../DATA_SOURCES.md`](../DATA_SOURCES.md) §7 — knowledge pack and curation rules
- [`../DATA_SOURCES.md`](../DATA_SOURCES.md) §10 — claims register
- [`ADR-001`](ADR-001-resilience-workflow-pivot.md) — why action-level verdicts exist
- [`ADR-003`](ADR-003-browser-first-demo-and-live-adapters.md) — where signing and retrieval run
