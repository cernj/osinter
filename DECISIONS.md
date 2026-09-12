# Decision log (ADR)

Architecture Decision Records for the agentic Competitive Intelligence platform.
One entry per architectural choice, newest last. Status is one of
`open` · `proposed` · `accepted` · `superseded`.

A `proposed` record is an engineering recommendation awaiting the product owner's
answer. An `open` record is a question with no recommendation yet. Nothing is
implemented against a record that is not `accepted`.

---

## ADR-0001 — HTTP record/replay is a foundation, not a test utility

- **Status:** proposed (2026-09-12)
- **Context:** Every target API is unreachable from the build environment — GLEIF,
  Eurostat, European Parliament, OpenAlex, World Bank, OpenAIRE, EPO, GDELT,
  Wikimedia and the EUR-Lex/Cellar SPARQL endpoint all return 403 at the egress
  proxy. The brief independently requires connector unit tests with recorded
  fixtures.
- **Decision:** A cassette layer (`http/cassette.py`) sits beneath every connector
  and ships in M0. Connectors are written against it; live calls are the special
  case. Cassettes are committed, and the recorder is a shipped CLI command so
  fixtures can be captured wherever network access exists.
- **Consequences:** Every connector is testable offline by construction. CI needs
  no network. Cost: cassettes drift from live APIs, so M0 also owns a staleness
  check that reports a cassette's age and a `--refresh` path.
- **Blocked on:** Q1 (egress policy).

## ADR-0002 — Source reliability is curated per source; credibility is judged per item

- **Status:** proposed (2026-09-12)
- **Context:** The Admiralty system grades source reliability A–F and information
  credibility 1–6. Reliability is a property of the source, not of the record:
  Eurostat is never anything but A. Having a model re-derive it per item creates
  run-to-run noise and destroys comparability.
- **Decision:** `source_registry.default_reliability` is human-curated and
  versioned. Per-item overrides are permitted but require a stated reason.
  Credibility 1–6 is assigned per item by the grader against a written rubric in
  `docs/methodology/`.
- **Consequences:** Grades become reproducible and auditable, and the
  methodological judgement sits with the domain expert as the brief intends.
  Cost: the registry needs curation before a connector's evidence is usable.
- **Blocked on:** Q3.

## ADR-0003 — Entity graph stays relational until a KIQ needs traversal depth

- **Status:** proposed (2026-09-12)
- **Context:** The brief specifies PostgreSQL with pgvector and Apache AGE, hosted
  on Neon. Neon runs an allow-list of vetted extensions and does not accept
  custom-compiled C extensions; AGE does not appear on that list, and its
  PostgreSQL version support trails the release train. Neither extension is
  installable in the build environment, so the graph layer is currently
  untestable. (Neon's own documentation is blocked by the egress policy, so the
  Neon half of this rests on secondary sources and needs first-hand confirmation.)
- **Decision:** Model `entity` and `relationship` as ordinary relational tables
  behind a repository interface in `store/`. Keep pgvector, which is broadly
  supported. Ownership chains — the only genuine multi-hop case in the registry —
  are two to three hops and resolve with a recursive CTE.
- **Consequences:** The platform runs on plain managed PostgreSQL anywhere in the
  EU. Deep traversal and openCypher are unavailable; adopting a graph engine later
  is a repository swap rather than a rewrite. Cost: graph-shaped queries are more
  verbose in SQL.
- **Blocked on:** Q4, Q8.

## ADR-0004 — Analysts are scoped per KIQ, with PESTEL dimensions as tags

- **Status:** proposed (2026-09-12)
- **Context:** The brief specifies six per-dimension analyst instances. The
  findings in the reference KIT are cross-dimensional by construction — the EU
  Battery Regulation is Legal, Environmental, Economic and Technological at once —
  so per-dimension analysts each partially answer the same question and duplicate
  findings, which corrupts the evidence counts in the PESTEL matrix.
- **Decision:** One analyst invocation per KIQ. Findings carry
  `primary_dimension` plus `secondary_dimensions[]`. The per-dimension PESTEL
  matrix becomes a projection over findings rather than the unit of work.
- **Consequences:** The PESTEL deliverable is unchanged in shape; duplication
  disappears; evidence counts become meaningful. Cost: a KIQ spanning four
  dimensions produces a longer single analysis rather than four shorter ones.
- **Blocked on:** Q5.

## ADR-0005 — Collection is evidence-capped per KIQ, and truncation is a visible state

- **Status:** proposed (2026-09-12)
- **Context:** The brief's budget control counts tokens and API calls, but the cost
  driver is the number of evidence items reaching the analysts. A counter that
  trips mid-run yields a half-written briefing.
- **Decision:** A per-KIQ cap on evidence items admitted to analysis, applied
  after ranking, with the ranking persisted. Exhausting a budget produces a valid
  partial result flagged `budget_truncated`, never a failed run. Spend is recorded
  per agent in a `spend_event` table.
- **Consequences:** Runs have predictable cost and always produce something
  auditable. Per-agent spend becomes queryable, as the brief separately requires.
  Cost: a capped run may miss relevant evidence — so the cap and the ranking must
  appear in the briefing's collection-recommendations section.
- **Blocked on:** Q7.

## ADR-0006 — Personal data in scope needs a stated basis before those connectors are built

- **Status:** open (2026-09-12)
- **Context:** OpenSanctions, PEP lists, ICIJ Offshore Leaks and Companies House
  officer records are all in the registry, and all contain personal data about
  identifiable people, processed in an EU-resident system. The brief is strict on
  licensing and data residency but silent on this.
- **Decision:** None yet. Needs a lawful basis, a retention rule per source, and a
  position on subject-access requests before any due-diligence connector that
  carries named individuals is implemented.
- **Consequences:** Deferring this does not block M0–M2 (GLEIF legal entities,
  Eurostat, EUR-Lex, EPO, GDELT), but it does block the due-diligence pillar.
