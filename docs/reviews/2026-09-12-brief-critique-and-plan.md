# Review of the platform brief — critique, questions, plan

Date: 2026-09-12 · Reviewer: engineering (Claude Code) · Inputs: `docs/brief/01-platform-brief.md`, `docs/brief/02-public-api-registry.md`

Status: **awaiting product-owner answers.** No implementation has started, per instruction 1 of the brief.

---

## 0. Verified environment findings (these change the plan, so they come first)

These were measured in this session, not assumed.

| Check | Result | Consequence |
|---|---|---|
| Outbound HTTPS to target APIs | **Blocked.** GLEIF, Eurostat, EP Open Data, OpenAlex, World Bank, OpenAIRE, EPO, GDELT, Wikimedia REST and the EUR-Lex/Cellar SPARQL endpoint all return `403` at the egress proxy (`CONNECT tunnel failed`) | No connector can be live-tested in this environment. An HTTP record/replay ("cassette") layer moves from a testing nicety to an **M0 deliverable**. Either the environment's network policy is widened to the Tier 1 hosts, or fixtures are recorded outside this environment. |
| PyPI / npm | Reachable (bypass the proxy) | Dependency installation works; CI here is viable for offline tests. |
| Docker daemon | **Absent** (`/var/run/docker.sock` missing) | No containerised Postgres, no `apache/age` image. |
| Local PostgreSQL | Server binaries present (PG 16.13), cluster not running, **neither `pgvector` nor `age` extension files installed** | The storage design as briefed (pgvector + Apache AGE) is untestable here. Installing either needs apt or source downloads, which egress blocks. |
| Python | **3.11.15**, not 3.12. `uv` 0.8.17 and Poetry 2.3.3 available | Either pin 3.12 via `uv python install` or target 3.11. Needs a decision, not a silent drift. |

Per the proxy's own guidance, a 403 is an organisation policy denial and must be reported rather than routed around. It is reported here as question Q1.

---

## 1. Critique of the brief

Ordered by how much each item would cost if discovered during implementation rather than now.

### 1.1 The source registry is the dominant risk, and the "shared clients" estimate is optimistic

The two documents together list roughly 200 sources. The instinct in the brief — "adding a new API is a single file plus a registry entry", one SDMX client rather than five parsers — is correct and is the only way this scales. But the claim that shared clients cover "~60% of the table" should be treated as a hypothesis, not a plan input. Specifically:

- **SDMX is not one protocol in practice.** Eurostat exposes SDMX 2.1 *and* 3.0 with its own dataflow addressing; OECD runs v1 and v2 paths with version-pinning quirks the registry itself flags; the IMF moved to a new portal with a different flavour; and the **World Bank's "SDMX" endpoint is a thin veneer over its own classic API** — the classic `/v2/country/.../indicator/...` path that the brief also lists is not SDMX at all. Realistically: one client core plus a dialect adapter per provider. That is still far better than five parsers, but it is five adapters, and the M1 estimate must carry them.
- Every connector additionally needs its own pagination model, rate-limit semantics, error taxonomy, and licence record. The "single file" target is achievable for the *second* connector onwards only if the base protocol is right, which is why M1 deliberately pairs one trivial connector with one protocol-exercising connector.

**Recommendation:** treat the registry as *data* from day one (seeded, `last_verified = null`, no connector), so the catalogue is useful and auditable long before the connectors exist. Never let the size of the registry imply the size of the build.

### 1.2 `evidence_grader` does five jobs with five different failure modes

As specified it deduplicates, assigns Admiralty grades, detects contradictions, extracts entities, and links them to a knowledge graph. These do not belong together:

- dedup, hashing, language detection and much of entity extraction are **deterministic** and should not cost a model call or vary between runs;
- Admiralty grading is **judgement over a single item**;
- **contradiction detection is analysis, not evidence evaluation.** It requires understanding what a document *claims*, which is precisely the analyst's job, and at grading time no claims exist yet — only documents.

**Recommendation:** split into a deterministic `normalizer` (no LLM), an LLM `grader` (credibility only, see 1.3), and move contradiction detection into the analysis/red-team stage where findings exist and can actually be compared. This also sharpens rule 5 of the brief: the grader currently judges, extracts *and* structures its own input.

### 1.3 Admiralty grading is specified at the wrong granularity, and half of it is not a model task

Source reliability (A–F) is a property of the **source**, not of the item. Eurostat will never be anything other than A. Having an LLM re-derive reliability per evidence record produces run-to-run noise, destroys comparability across runs, and makes the grade unauditable — the opposite of what the methodology wants.

**Recommendation:** `source_registry.default_reliability`, human-curated (by you) and versioned, with a per-item override that **requires a stated reason**. Information credibility (1–6) stays per item, model-assigned against an explicit written rubric stored in `docs/methodology/`. This makes the grade reproducible and puts the methodological judgement where the brief says it belongs — with the domain expert.

### 1.4 Six parallel PESTEL analysts will silo findings that are cross-dimensional by construction

In the reference KIT, the EU Battery Regulation is simultaneously Legal, Environmental, Economic and Technological. Six agents each answering "their" KIQs will each partially answer the same question, and the synthesizer inherits the reconciliation problem. Two concrete defects follow:

- **"E" is overloaded.** The brief's own section headers use E for both Economic and Environmental. The enum must be explicit (`political|economic|social|technological|environmental|legal`).
- `kiq.pestel_dimensions[]` is an array but `finding.dimension` is a scalar. A finding that informs three dimensions cannot be expressed, so it will be duplicated — and duplicated findings corrupt the evidence-count column of the PESTEL matrix.

**Recommendation:** analysts are scoped **per KIQ**, with dimensions as tags (`primary_dimension` + `secondary_dimensions[]`). The per-dimension view becomes a *projection* for output #2 rather than the unit of work. Keeps the PESTEL deliverable exactly as briefed while removing the duplication.

### 1.5 "Regenerable without re-collection" is a licensing decision disguised as an architecture requirement

Storing normalised text plus raw payloads so that every output can be rebuilt means building a **derivative database of third-party content**. Several sources in the registry restrict exactly that: OpenSanctions (commercial licence), OpenCorporates (share-alike), ACLED (non-commercial), Comtrade (premium tiers), CNIPA bulk (registration terms). The registry's own note 5 flags these, but the data model has no field that can enforce them.

**Recommendation:** `source_registry` carries `licence`, `redistributable`, `retention_days` and `commercial_use_allowed`; the store refuses to persist raw payloads from sources whose entry forbids it, and the briefing appendix is generated from these fields rather than hand-maintained. This is blocked on Q2 — the answer changes what may be stored at all.

### 1.6 Early-warning indicators are the part most likely to disappoint, and are underspecified

`indicator(description, metric_source, threshold, current_value, last_checked)` assumes a scalar metric with a scalar threshold. The real indicators for this KIT are not all of that shape:

- *"TRIS notifications mentioning battery passport per quarter"* — a count, thresholdable;
- *"an EP committee amendment shifting the SDV type-approval deadline"* — an event, matched not thresholded;
- *"consolidation among CZ tier-2 wiring suppliers"* — qualitative, only watchable.

Also, **an indicator without a baseline is not an indicator**: each needs a backfill period, or its first reading is meaningless.

**Recommendation:** an indicator typology (`metric_threshold | event_match | qualitative_watch`), each with its own checker and its own `baseline_window`. Defer to M3 as briefed, but fix the schema in M0 so M3 is not a migration.

### 1.7 The budget mechanism as specified will not bind where the cost actually is

Per-run token and API-call budgets do not control the real cost driver, which is **the number of evidence items fed to analysts**. A run that collects 4,000 EUR-Lex notices will blow any token budget in the analysis stage, and a counter that trips mid-run yields a half-written briefing.

Separately, `run(budget, cost)` as two scalars cannot attribute spend per agent, which the brief asks for elsewhere.

**Recommendation:** a collection cap per KIQ (top-N after ranking, with the ranking recorded), a hard stop that produces a **valid partial result** flagged as budget-truncated, and a `spend_event(run_id, agent, kind, tokens, api_calls, cost)` table so per-agent spend is queryable.

### 1.8 The evaluation harness cannot measure what the reference KIT needs measured

The reference KIT is forward-looking over 24 months. A forward-looking early-warning judgement **cannot be scored for correctness** at the time it is made — only for sourcing quality, coverage, and tradecraft compliance. The brief promises gold briefings, but a gold briefing for a forecast grades process, not accuracy.

**Recommendation:** two rubrics. A **process rubric** (is every claim sourced? are confidences stated? are assumptions explicit? are gaps named? is conflicting evidence flagged rather than silently resolved?) runnable on any KIT, and an **accuracy rubric** runnable only against a *retrospective* KIT whose outcome is known. Q6 asks for one of each.

### 1.9 pgvector + Apache AGE on Neon is likely undeliverable

Neon runs an allow-list of vetted extensions and does not accept custom-compiled C extensions; Apache AGE does not appear on that list. AGE's PostgreSQL version support also trails the release train (PG17 support is recent, PG18 in progress), which sits badly with a managed host that moves versions on its own schedule. And as recorded in §0, neither extension is installable in this environment, so the graph layer cannot be exercised at all here.

*Caveat on evidence:* Neon's own documentation is blocked by the egress policy, so this rests on secondary sources plus the knowledge that Neon operates an allow-list. It is stated as the first thing to verify, not as a settled fact.

**Recommendation:** model `entity` and `relationship` as ordinary relational tables behind a repository interface. Ownership chains — the only genuine multi-hop case in the registry (GLEIF parents/children, OpenSanctions nested ownership) — are 2–3 hops and a recursive CTE handles them. Keep **pgvector**, which is broadly supported. Revisit a graph engine when a KIQ actually demands traversal depth that SQL cannot express; the repository interface makes that a swap rather than a rewrite. Logged as ADR-0003.

### 1.10 Data-model defects to fix before any migration is written

- `evidence.kiq_ids[]` as an array makes the many-to-many unqueryable *with provenance*. Replace with `evidence_kiq(evidence_id, kiq_id, attached_by_agent, relevance, attached_at)` — you will want to know why a record was attached to a question, and by whom.
- `evidence.normalized_text` as one column cannot hold original *and* translated summary while honouring "no silent translation". Needs `original_text`, `language`, `translated_summary`, `translation_model`.
- `source_registry` lacks the fields document 2 instructs us to write: `last_verified`, plus `tier`, `pillars[]`, `default_reliability` (1.3) and the licence fields (1.5).
- `finding.dimension` scalar → primary + secondary (1.4).

### 1.11 Absent from the brief entirely

1. **Temporal validity.** Intelligence decays. A finding true in March can be false in September. There is no `valid_from`/`valid_to`, no supersession link, no way to express "this assessment was overtaken".
2. **Run-to-run diff.** For early warning the operative question is *"what changed since the last run"*. The brief only offers regeneration of the same briefing. Diff needs to be a first-class feature, designed in M0 even if delivered in M3.
3. **Human-in-the-loop state.** The brief casts you as methodological reviewer but no entity has a review/approval status. At minimum `finding.review_status` and `kiq.answer_approved_by`.
4. **GDPR / PII policy.** OpenSanctions, PEP lists, ICIJ Offshore Leaks and Companies House officer data are all in scope, and they are personal data about identifiable people, processed in the EU. An EU-resident system profiling named individuals needs a stated lawful basis, a retention rule, and a subject-access answer. This is a gap in a brief that is otherwise strict about compliance.
5. **Secrets handling.** Roughly half the registry needs API keys. No statement on where they live or how they are kept out of logs, while rule 6 requires logging every outbound request — the two requirements collide in the obvious place.

### 1.12 What the brief gets right and should not be renegotiated

Stated so the critique is not mistaken for disagreement with the design: evidence-first with no unsourced claims; intelligence gaps as valid findings; separation of collection from judgement; structured outputs between agents with no free-text parsing; CLI before UI; shared protocol clients; registry-driven connectors; ADR logging; and the refusal to scrape behind logins. These are the right calls and they shape the plan below rather than being revisited by it.

---

## 2. Clarifying questions

Ten, ordered by how hard they block work.

1. **Egress (blocks M1).** Can this environment's network policy be widened to the Tier 1 hosts (at minimum `api.gleif.org`, `ec.europa.eu`, `data.europarl.europa.eu`, `publications.europa.eu`, `ops.epo.org`, `api.gdeltproject.org`)? If not, the workflow becomes: you record fixtures on your machine with a recorder I ship in M0, and I build against cassettes. Which do you want?
2. **Licensing / derivative database (blocks the schema).** Is the evidence store for your internal analysis only, or will it back client deliverables or a commercial product? This determines whether OpenSanctions, OpenCorporates, ACLED and Comtrade content may be persisted at all, and whether raw payload retention is permitted.
3. **Admiralty granularity (blocks the grader).** Do you accept source reliability A–F as a human-curated registry field with reasoned per-item override, rather than per-item LLM assignment? And do you have a house rubric for credibility 1–6 you want encoded, or should I draft one for your review?
4. **Graph engine.** Is there a KIQ in your first three KITs needing more than three hops of traversal? If not, I drop Apache AGE and go relational behind a repository interface (ADR-0003). Confirm or give me the counter-example.
5. **Analyst granularity.** Per-dimension analysts as briefed, or per-KIQ analysts with dimension tags as I propose in 1.4? This shapes the whole analysis stage and the PESTEL matrix is preserved either way.
6. **Gold briefings.** Can you provide one or two now — and can one be **retrospective**, with a known outcome (e.g. how EU CO2 fleet targets actually moved over 2023–2025), so the harness can measure accuracy and not only process compliance?
7. **Cost and latency envelope.** What is acceptable per run for the reference KIT — roughly $5 and 20 minutes, or $50 and two hours? Collection caps should be derived from your answer rather than invented by me.
8. **Hosting.** Is Neon a requirement, or is "PostgreSQL 16/17 hosted in the EU" sufficient? Is there an existing Neon project and region I should target? This interacts with Q4.
9. **Reuse.** You mention an existing EUIPO connector in DesignIntel-MAS. Can I see that repository? Should this platform adopt its connector interface, or start clean and port later?
10. **First live connectors.** For the reference KIT's first real briefing, which five must be live? My proposal, in build order: **GLEIF** (entity spine, no auth, CC0), **Eurostat SDMX** (E), **EUR-Lex/Cellar** (L+P), **European Parliament Open Data v2** (P), **EPO OPS** (T), with **GDELT** (S) sixth. Confirm or reorder.

---

## 3. Proposed repository layout

```
osinter/
├── pyproject.toml                 # uv-managed; Python pin per Q (§0)
├── README.md
├── ARCHITECTURE.md                # written after your answers, before code
├── CONNECTORS.md                  # connector contract + per-source notes
├── DECISIONS.md                   # ADR log; seeded with the open decisions
├── docs/
│   ├── brief/                     # your two input documents, verbatim
│   ├── methodology/               # Admiralty rubric, PESTEL mapping rules,
│   │                              #   estimative-language standard, eval rubrics
│   └── reviews/                   # this document and successors
├── src/osinter/
│   ├── cli/                       # ci kit new | run | brief | sources | indicators | diff
│   ├── core/
│   │   ├── models/                # pydantic: kit, kiq, evidence, finding, indicator, run
│   │   ├── provenance.py          # retrieval envelope: request_id, payload_sha256, timestamps
│   │   ├── budget.py              # collection caps, spend events, partial-result path
│   │   └── errors.py
│   ├── http/
│   │   ├── client.py              # async httpx, retry/backoff, per-host rate limiting
│   │   ├── cassette.py            # record/replay — M0 deliverable, see §0
│   │   └── ratelimit.py
│   ├── sources/
│   │   ├── base.py                # Connector protocol: search/fetch/normalize/provenance
│   │   ├── registry.py            # registry entry -> connector; licence and auth metadata
│   │   ├── shared/                # sdmx/ (core + per-provider dialects), ckan/, socrata/,
│   │   │                          #   pxweb/, sparql/, ftm/ (FollowTheMoney), lei/
│   │   └── <source>.py            # gleif.py, eurostat.py, eurlex.py, europarl.py, epo_ops.py …
│   ├── agents/
│   │   ├── base.py                # typed structured-output wrapper; no free-text between agents
│   │   ├── kit_planner.py
│   │   ├── normalizer.py          # deterministic: dedup, hash, language, entities  (§1.2)
│   │   ├── grader.py              # credibility only                                 (§1.3)
│   │   ├── analyst.py             # per-KIQ, dimension-tagged                         (§1.4)
│   │   ├── synthesizer.py
│   │   ├── red_team.py
│   │   └── briefing_writer.py
│   ├── pipeline/                  # orchestrator, run state, resume, run-to-run diff
│   ├── store/                     # repositories + alembic migrations; no ORM in agents
│   └── render/                    # markdown / json output templates
├── tests/
│   ├── fixtures/cassettes/        # recorded payloads, committed, licence-checked
│   ├── unit/
│   ├── contract/                  # every connector against its cassette
│   └── eval/                      # process + accuracy rubrics, gold briefings
└── .github/workflows/ci.yml       # offline: lint, types, unit + contract tests
```

Two structural points worth noting. `store/` is the only module that touches SQL, so the graph decision in Q4 is a swap rather than a rewrite. And `http/cassette.py` sits below `sources/`, so every connector is testable offline by construction rather than by discipline.

---

## 4. Milestone plan

Each milestone: small commits, tests with every commit, no new dependency without asking.

### M0 — skeleton, schema and contracts · *no agents, no LLM calls*
Project scaffolding (uv, ruff, mypy, pytest, CI); pydantic models for the full data model including the §1.10 corrections, temporal validity and review state (§1.11); alembic migrations; the provenance envelope; the async HTTP client with per-host rate limiting and **record/replay**; `source_registry` seeded from both input documents as data, every row `last_verified = null`; CLI shell; `DECISIONS.md` seeded with the open ADRs.

*Exit:* `ci sources list --pillar legal --tier 1` prints the catalogue; `pytest` green with zero network access; `ARCHITECTURE.md` and `CONNECTORS.md` submitted for your review **before** M1 code.

### M1 — two connectors end-to-end, plus the entity spine
**GLEIF** first: no auth, CC0, and it is the entity-resolution backbone the rest of the platform leans on. **Eurostat SDMX** second, to exercise the shared SDMX core and prove the dialect-adapter shape from §1.1. Contract tests against committed cassettes. One LLM touchpoint only: `kit_planner` decomposing the reference KIT into KIQs.

*Exit:* `ci collect --source gleif --entity "Škoda Auto a.s."` persists normalised evidence with full provenance; **output #1 (KIT/KIQ plan) for the reference KIT**, in Markdown and JSON, for your methodological review.

### M2 — full PESTEL pipeline on five to six connectors
Add EUR-Lex/Cellar (SPARQL), European Parliament Open Data v2, EPO OPS (first OAuth connector), GDELT. Then normalizer, grader, per-KIQ analysts, synthesizer, red-team reviewer, briefing writer — all with structured I/O.

*Exit:* **outputs #2, #3 and #4** for the reference KIT, every one regenerable from the store with collection disabled; the process rubric runs in CI against your gold briefing.

### M3 — early warning and run-to-run diff
The indicator typology from §1.6 with baseline backfill; `ci watch`; scheduled re-collection; and the run diff from §1.11 — *what changed since last run*, which is what makes this a monitoring system rather than a report generator.

*Exit:* indicators for the reference KIT with baselines and live readings; a diff report between two runs.

### M4 — thin web UI (Astro on Vercel)
Not started before M3 ships, per the brief.

### Sequencing note
M0's schema carries the M3 shapes (indicator typology, temporal validity, diff) deliberately. Those three are cheap to design now and expensive to migrate into later, which is the one place where I would rather front-load than stay minimal.

---

## 5. Dependencies proposed for M0

Approve once and I will not ask again inside M0: `httpx`, `pydantic` v2, `typer`, `sqlalchemy` + `alembic`, `anthropic`, `structlog`, `pytest` + `pytest-asyncio` + `respx`, `py3langid` (language detection), `python-dateutil`.

Flagged rather than assumed: **`sdmx1`** — I lean towards hand-rolling the subset we need, because the library's model is heavier than five dialects warrant, but I will benchmark it in M1 before deciding; **`rdflib`** — probably needed for Cellar SPARQL in M2; **`pandas`** — I would rather avoid it entirely in the core.
