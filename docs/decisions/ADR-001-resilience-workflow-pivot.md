# ADR-001: Pivot from rotation advisory to action-level resilience workflow

## Status

Accepted

## Date

2026-11-20

## Context

The repository was built for the NASA Space Apps Challenge as a crop-rotation and soil-resilience decision-support tool for the Barind Tract. It implements a strong field workspace: GPS pin, real and schematic maps, boundary drawing, GeoJSON upload, live NASA POWER / SoilGrids / Open-Meteo data, a 2019–2025 sample series, a transparent rotation engine, a printable review brief and a bilingual guide.

The product is now being prepared for **AI Builders Congress 2026, Bangladesh**. Three findings drive the change:

1. **The binding constraint is timing, not crop choice.** Farmers already receive crop and package recommendations. Losses often come from a reasonable action taken at the wrong moment: urea before heavy rain, irrigation before a heat spike, a long-duration variety sown into a shrinking window, residue burned in a dry wind.
2. **Advice without verification cannot unlock risk transfer or finance.** Insurers, MFIs and programmes cannot see whether a safer practice was adopted or whether it worked at plot level.
3. **The existing foundation is reusable, but the decision object is wrong.** Field onboarding, live location data, evidence patterns, bilingual copy and print/export are valuable. The rotation score is not the product's core decision.

Continuing to polish the rotation recommender would produce a better version of a crowded category and would not support the verification and partner story.

## Decision

Move the primary decision object from **a rotation strategy** to **a specific farmer action**.

Adopt one continuous three-stage workflow:

1. **Plot Twin** — combine a GPS pin, live coarse-grid data, three field-reality checks and peer-plot context into a plot-specific state with explicit confidence.
2. **Maladaptation Firewall** — stress-test the farmer's planned action against the upcoming 14-day anomaly window using deterministic, cited threshold rules; return PASS, MALADAPTATION WARNING or INSUFFICIENT EVIDENCE with a safer pivot.
3. **Verification Engine** — define satellite/weather/attestation checkpoints for the adopted pivot and issue a **Verifiable Resilience Proof** that can be linked to a partner benefit.

Keep the existing field workspace, location services, sample data and review-brief export as Stage 1 and supporting surfaces. Keep the map/timeline and rotation comparison as secondary evidence views, not the primary story.

Quarantine legacy screens and claims. Do not reuse old “proof” numbers, sensor counts or NASA Space Apps copy.

## Alternatives considered

### Keep the rotation recommender as the primary product

- **Pros:** Already implemented; no migration; familiar demo.
- **Cons:** Does not answer the action-timing question; no verification loop; weak differentiation for the new event.
- **Rejected:** The product insight and partner story both depend on action-level testing.

### Build a new application from scratch

- **Pros:** Clean architecture; no legacy screens.
- **Cons:** Discards working field onboarding, live adapters, bilingual content and print/export; high delivery risk.
- **Rejected:** Reuse the foundation and migrate incrementally.

### Ship a general-purpose agricultural chatbot

- **Pros:** Fast to prototype; broad question coverage.
- **Cons:** Uncited, inconsistent, hard to audit; unsafe for threshold advice; no verification path.
- **Rejected:** Evidence-first rules and citations are a core requirement, not a feature.

## Consequences

**Positive**

- The product has a clear, defensible unit of value: “will this action survive the next 14 days on this plot?”
- Stage 1 reuses the strongest existing code and data.
- Stage 3 creates a credible B2B2C path without pretending to be an insurer or lender.
- The workflow is demonstrable in about 30 seconds and still auditable.

**Negative**

- The current navigation, types and persistence key do not match the target flow and must migrate.
- Stage 2 and Stage 3 are net-new and need agronomist review, a knowledge pack and checkpoint logic.
- The team must resist scope creep from rotation features that no longer carry the story.

**Neutral**

- Rotation screens remain available as secondary evidence; they are not deleted by this decision.
- The old competition documents are obsolete and should be removed rather than archived in the repo.

## References

- [`../PRODUCT.md`](../PRODUCT.md) — product definition and stage contracts
- [`../ARCHITECTURE.md`](../ARCHITECTURE.md) — target architecture and migration plan
- [`../EXECUTION_PLAN.md`](../EXECUTION_PLAN.md) — scope, backlog and demo path
- [`ADR-002`](ADR-002-evidence-first-ai-and-verification.md) — decision authority and proof semantics
- [`ADR-003`](ADR-003-browser-first-demo-and-live-adapters.md) — runtime and adapter strategy
