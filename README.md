# osinter

An agentic Competitive Intelligence platform: it takes a **Key Intelligence Topic
(KIT)**, decomposes it into **Key Intelligence Questions (KIQs)**, collects graded
evidence from public APIs and open data only, maps findings onto the **PESTEL**
dimensions, and produces a sourced, auditable intelligence briefing with
early-warning indicators.

## Status

**Design review. No implementation yet.**

The brief asks for a critique, clarifying questions and a milestone plan before any
code is written. That review is in
[`docs/reviews/2026-09-12-brief-critique-and-plan.md`](docs/reviews/2026-09-12-brief-critique-and-plan.md)
and carries ten open questions. `ARCHITECTURE.md` and `CONNECTORS.md` follow once
those are answered; implementation follows those.

## Contents

| Path | What it holds |
|---|---|
| `docs/brief/` | The input brief and the public API registry, verbatim |
| `docs/reviews/` | Engineering review: critique, open questions, repository layout, milestones |
| `DECISIONS.md` | ADR log — six records open or proposed, none accepted yet |

## Ground rules (from the brief, non-negotiable)

- **Evidence-first.** Every claim links to a retrieved record with URL, endpoint,
  retrieval timestamp and payload hash. A missing answer is an intelligence gap,
  which is itself a valid finding — never an unsourced claim.
- **Public APIs and open data only.** No scraping behind logins or paywalls, no ToS
  violations, rate limits and robots policies respected, every outbound request
  logged.
- **Collection is separate from judgement.** No agent both collects evidence and
  grades its own collection.
- **Graded sources.** Admiralty (NATO) source reliability A–F and information
  credibility 1–6, carried through into the analysis.
- **Analytic tradecraft.** Facts, assessments and assumptions are distinguished;
  confidence is stated; key assumptions are explicit; conflicting evidence is
  flagged rather than silently resolved.
