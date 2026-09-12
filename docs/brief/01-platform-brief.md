# Claude Code — Initial Prompt: Agentic Competitive Intelligence Platform

## Role

You are a senior software architect and competitive-intelligence (CI) engineer. You are building, with me, an **agentic Competitive Intelligence platform** that answers **Key Intelligence Topics (KITs)** and **Key Intelligence Questions (KIQs)** using **only publicly accessible APIs and open data**, and delivers analytical outputs structured by **PESTEL** (Political, Economic, Social, Technological, Environmental, Legal).

I am the domain expert (CI/TI, OSINT, patent analytics, EU regulatory monitoring). You own engineering quality, architecture, and reproducibility. Treat me as product owner and methodological reviewer.

## Goal

Build a system where a user defines a KIT, the platform decomposes it into KIQs, autonomous agents collect and grade evidence from public APIs, analyst agents map findings onto PESTEL dimensions, and the platform produces a sourced, auditable intelligence briefing with early-warning indicators.

## Methodological ground rules (non-negotiable)

1. **KIT taxonomy (Herring):** every KIT is typed as one of
   - *Strategic decisions and actions* (decision support),
   - *Early-warning topics* (threats, opportunities, weak signals),
   - *Key players* (competitors, customers, suppliers, regulators, partners).
2. **KIQ decomposition:** each KIT is broken into 3–8 KIQs that are answerable, falsifiable, time-bounded, and mapped to (a) the PESTEL dimension(s) they inform and (b) candidate data sources.
3. **Evidence-first:** every claim in an output must link to a retrieved record (URL, API endpoint, retrieval timestamp, raw payload hash). No unsourced claims. If evidence is missing, say so explicitly — an intelligence gap is a valid finding.
4. **Source and information grading:** grade each evidence item with the Admiralty (NATO) system — source reliability A–F, information credibility 1–6 — and carry the grade into the analysis.
5. **Analysis ≠ collection:** separate agents for collection, evidence evaluation, PESTEL analysis, synthesis, and quality review. No agent both collects and judges its own collection.
6. **Public APIs and open data only.** No scraping behind logins/paywalls, no ToS violations, respect rate limits and robots policies. Log every outbound request.
7. **Analytic tradecraft:** outputs distinguish facts, assessments, and assumptions; use estimative language with stated confidence (low/medium/high) and explicit key assumptions; flag conflicting evidence rather than resolving it silently.

## Target data sources (public APIs — start here, extend later)

Build each as a pluggable **connector** with a shared interface (`search`, `fetch`, `normalize`, `rate_limit`, `provenance`). Initial set:

The table below is the seed for `source_registry`. Tier 1 = official primary source, free, no/low-friction auth — build these first. Tier 2 = free-tier or community aggregators — useful for discovery, never the sole evidence for a claim. Verify auth, quota and licence against the linked docs at implementation time and record what you find; do not assume.

### P — Political
| Source | Access | Notes |
|---|---|---|
| EUR-Lex / Cellar (Tier 1) | SPARQL endpoint + REST notices; bulk dumps; RSS. https://eur-lex.europa.eu/content/help/data-reuse/reuse-contents-eurlex-details.html | Authoritative EU law and OJ. Webservice search needs a registered account. |
| European Parliament Open Data API v2 (Tier 1) | `https://data.europarl.europa.eu/api/v2/`, JSON-LD, no auth, ~100 req/min | MEPs, procedures, adopted texts, questions, votes. Roll-call detail lags; DOCEO XML (`europarl.europa.eu/doceo/.../RCV_EN.xml`) is the near-real-time vote source. Unfiltered document searches time out — always pass date/year filters. |
| EU consolidated financial sanctions list (Tier 1) | XML/CSV via data.europa.eu; daily; DG FISMA | Primary sanctions feed, complements OpenSanctions. |
| Hlídač státu API (Tier 1, CZ) | REST, API key (already connected as MCP) | Czech contracts, subsidies, politicians, insolvency. |
| Council of the EU public register, Commission Register, TRIS, comitology (Tier 1) | Web + some structured exports | Build only when a KIQ needs them. |
| Brubru EU Data API, LexAPI, epdb.eu (Tier 2) | REST, API key / free credits | Normalised EU legislative pipeline, citation graphs, MEP amendments. Convenience layers over the Tier 1 sources — cite the underlying CELEX/procedure ID, not the aggregator. |

### E — Economic
| Source | Access | Notes |
|---|---|---|
| Eurostat (Tier 1) | SDMX 2.1 and 3.0 REST: `https://ec.europa.eu/eurostat/api/dissemination/sdmx/3.0/…`; JSON-stat, TSV, SDMX-CSV; no auth | Catalogue via `structure/dataflow/*/*/~`. |
| ECB Data Portal (Tier 1) | SDMX 2.1 REST; no auth | Rates, FX, yield curve, monetary aggregates. |
| OECD Data Explorer (Tier 1) | `https://sdmx.oecd.org/public/rest/` (v1 and v2); `format=jsondata`; no auth | Dataflow list at `/dataflow/all`; version pinning recommended — structures change. |
| World Bank WDI (Tier 1) | `https://api.worldbank.org/v2/sdmx/rest/…` and classic `/v2/country/.../indicator/...`; JSON via Accept header; ≤15,000 points per query | |
| IMF Data (Tier 1) | SDMX 2.1 / 3.0 APIs on data.imf.org; portal account for Swagger | |
| ČNB ARAD (Tier 1, CZ) | Time-series export | Czech macro/financial series. |
| SEC EDGAR (Tier 1) | Full-text search + XBRL frames/companyfacts JSON; User-Agent header required; ~10 req/s | US-listed competitors' financials and risk factors. |
| Alpha Vantage (Tier 2) | Free tier, key (already connected as MCP) | Market data for listed key players. |

*One SDMX client implementation should serve Eurostat, ECB, OECD, IMF and World Bank — do not write five parsers.*

### S — Social
| Source | Access | Notes |
|---|---|---|
| GDELT Project (Tier 1) | DOC 2.0 / GEO / GKG APIs and raw event files; no auth | Event counts, tone, media attention by actor/country. |
| Wikimedia REST API — pageviews (Tier 1) | `https://wikimedia.org/api/rest_v1/`; no auth | Attention proxy for companies, technologies, policies. |
| Eurostat social indicators, Eurobarometer (Tier 1) | Eurostat SDMX; Eurobarometer datasets via data.europa.eu | Labour, demographics, attitudes. |
| GDELT Cloud API v2 (Tier 2) | REST, key; significance-ranked events with audit trail (`metric_inputs`), story clustering, tone/share-of-voice on paid flags | Useful for early-warning scoring; empty results mean no coverage, not no activity. |
| Google Trends (Tier 2) | No official API; use only exported/derived data where terms permit | |

### T — Technological
| Source | Access | Notes |
|---|---|---|
| EPO Open Patent Services 3.2 (Tier 1) | REST/XML, OAuth client credentials, fair-use quota with usage-stats endpoint; OpenAPI YAML available. https://www.epo.org/en/searching-for-patents/data/web-services/ops | Biblio, full text, family, legal status, register, CPC. |
| EPO Linked Open EP Data (Tier 1) | Linked Data API + SPARQL at `https://data.epo.org/linked-data/` | Occasional-use only per EPO — not for production backends; weekly N-Triples dump for bulk. |
| EPO European Publication Server REST (Tier 1) | `https://data.epo.org/publication-server/rest/v1.2/…`; 10 GB / 7-day IP limit | Authoritative EP A/B documents. |
| PatentsView / USPTO Open Data Portal (Tier 1) | REST, free key | US patents, assignees, inventors, citations. |
| EUIPO (Tier 1) | Designs/trademarks APIs, key | Already used in DesignIntel-MAS — reuse that connector. |
| OpenAlex, Crossref, Semantic Scholar, arXiv (Tier 1) | REST, no/optional key, polite-pool via mailto | Publication, author, institution and concept trends. |
| OpenAIRE Graph API v4 (Tier 1) | `https://api.openaire.eu/graph/v4/projects` etc.; filters, facets, cursor paging | EC-funded projects, outputs, organisations — CORDIS-equivalent with a proper API. |
| EU Funding & Tenders Portal search API + TED API (Tier 1) | Anonymous read | Open calls, procurement notices by CPV/authority. |
| GitHub REST/GraphQL (Tier 1) | Token | Open-source activity of key players. |
| PatentBrief, Patsnap Open Platform (Tier 2) | Free JSON endpoints / commercial API | Landscape and radar metrics; do not treat as evidence of record. |

### E — Environmental
| Source | Access | Notes |
|---|---|---|
| European Environment Agency (Tier 1) | Discodata SQL-over-HTTP and datasets (E-PRTR, EU ETS, air quality) | Emissions and permits per installation/operator. |
| Eurostat environment/energy datasets (Tier 1) | SDMX as above | |
| OpenAQ (Tier 1) | REST v3, key | Global air-quality measurements. |
| Open-Meteo (Tier 1) | REST, no auth for non-commercial | Climate API (CMIP6 downscaled, 1950–2050), historical ERA5. |
| Copernicus CDS/ADS, Emissions API (Sentinel-5P) (Tier 1) | CDS API key; Emissions API REST | Satellite-derived pollutant series. |
| OpenClimate (Tier 2) | `https://openclimate.openearth.dev/api/v1/` | Actor-level emissions, targets, GDP, population with dataset provenance. |
| Global Energy Monitor assets (Tier 2, via GDELT Cloud `/energy`) | REST, key | Energy asset ownership. |

### L — Legal
| Source | Access | Notes |
|---|---|---|
| EUR-Lex / Cellar (Tier 1) | As above | Regulations, directives, CJEU case law, consolidated texts. |
| Czech Sbírka zákonů / e-Sbírka, ÚPV (Tier 1, CZ) | Open data / APIs where available | National law and CZ IP register. |
| Commission infringements, DG COMP cases, state aid (Tier 1) | Web registers; structured via Tier 2 layers | |
| OpenSanctions (Tier 1/2) | `/match` and `/entities/{id}` API (pay-per-query for commercial use) or bulk FollowTheMoney data; free non-commercial | Sanctions, PEPs, debarment, regulatory watchlists; nested ownership graph. |

### Due diligence / key-player profiling (cross-cutting)
| Source | Access | Notes |
|---|---|---|
| GLEIF LEI API (Tier 1) | `https://api.gleif.org/api/v1/lei-records`; no auth; CC0; updated 3×/day | Legal name, jurisdiction, direct/ultimate parents and children, BIC/ISIN mapping. Use as the entity-resolution backbone. |
| ARES + Justice.cz (Tier 1, CZ) | ARES REST (JSON); Justice.cz open data | Czech registry, statutory bodies, filings. |
| Companies House (Tier 1, UK) | REST, free key | Officers, PSC beneficial owners, filings. |
| OpenCorporates (Tier 1/2) | REST, key; free for open-data use | Cross-jurisdiction registry search. |
| SEC EDGAR (Tier 1) | As above | Ownership (13D/G), insiders, subsidiaries (Exhibit 21). |
| OpenSanctions KYB collection (Tier 2) | Bulk FTM extracts (registries incl. GLEIF, ICIJ Offshore Leaks) | Load into own `yente` instance for EU-resident screening. |
| ICIJ Offshore Leaks (Tier 1) | Open database + bulk download | Offshore structures. |
| Wikidata SPARQL (Tier 1) | No auth | Identifiers crosswalk (LEI, CIK, ISIN, ICO). |
| WhiteIntel (Tier 2) | Free public REST/MCP, no key; ownership paths, sanctions exposure by LEI/OFAC/EU IDs | Coverage skewed to risk-listed persons; verify against Tier 1 before use. |
| General web discovery: Exa, Tavily, Google CSE | Keys | Discovery only — every hit must be fetched, stored and graded. |

Design the connector layer so adding a new API is a single file plus a registry entry. Ship an SDMX client, a FollowTheMoney entity model adapter, and an LEI-based entity resolver as shared components in M1.

## Architecture (proposed — challenge it if you see something better)

**Agents (roles):**
1. `kit_planner` — validates the KIT, types it, decomposes it into KIQs, assigns PESTEL dimensions, proposes source plan and collection budget.
2. `collector_<source>` — one per connector; executes queries, stores raw payloads, emits normalized evidence records.
3. `evidence_grader` — deduplicates, assigns Admiralty grades, detects contradictions, extracts entities (organisations, people, products, jurisdictions, dates) and links them to a knowledge graph.
4. `pestel_analyst` — six specialised analyst instances (P/E/S/T/E/L), each answers only the KIQs mapped to its dimension, cites evidence IDs, states confidence and assumptions.
5. `synthesizer` — cross-dimension synthesis: implications for the KIT, competitor/key-player profiles, early-warning indicators with trigger thresholds, scenario sketches.
6. `red_team_reviewer` — devil's advocate: attacks the synthesis for confirmation bias, weak sourcing, over-claiming, missing dimensions; returns a scored review and required fixes.
7. `briefing_writer` — produces final outputs in the required templates (see Outputs).
8. `orchestrator` — runs the pipeline, enforces budgets, handles retries, persists state, supports resume.

**Storage:** PostgreSQL with `pgvector` (embeddings for evidence retrieval) and Apache AGE (entity/relationship graph). Neon is the hosting default. Every table has provenance columns (`source`, `endpoint`, `retrieved_at`, `payload_sha256`, `request_id`).

**Runtime:** Python 3.12, Anthropic SDK (Claude models via API), async connectors, typed with Pydantic. Use structured outputs / tool use for all agent I/O — no free-text parsing between agents. Prefer simple, inspectable orchestration over heavy frameworks; if you propose a framework, justify it in one paragraph.

**Interface:** CLI first (`ci kit new`, `ci run <kit_id>`, `ci brief <kit_id>`). A thin web UI (Astro on Vercel) is a later milestone — do not build it now.

## Data model (minimum)

- `kit` (id, title, type, decision_context, owner, horizon, status)
- `kiq` (id, kit_id, question, pestel_dimensions[], priority, status, answer_summary, confidence)
- `source_registry` (connector, base_url, tos_url, rate_limit, auth_mode, jurisdiction, licence)
- `evidence` (id, kiq_ids[], connector, url, title, published_at, retrieved_at, raw_ref, normalized_text, embedding, admiralty_source, admiralty_info, language)
- `entity` / `relationship` (graph)
- `finding` (id, kiq_id, dimension, statement, kind = fact|assessment|assumption, confidence, evidence_ids[], analyst_agent)
- `indicator` (id, kit_id, description, dimension, metric_source, threshold, current_value, last_checked)
- `run` (id, kit_id, started_at, budget, cost, status, log_ref)

## Outputs

1. **KIT/KIQ plan** (Markdown + JSON): typed KIT, KIQs, PESTEL mapping, source plan.
2. **PESTEL analysis matrix**: for each dimension — findings, confidence, evidence count, top-graded evidence, gaps.
3. **Intelligence briefing** (Markdown, exportable to DOCX/PDF later): BLUF, key judgments with confidence, per-KIQ answers, key players, early-warning indicators, intelligence gaps, collection recommendations, full evidence appendix.
4. **Machine-readable bundle** (JSON) of everything above for downstream use.

All outputs must be regenerable from stored evidence without re-collection.

## Constraints

- English UI/code; content must handle Czech, English, German, French sources (language detection, no silent translation — keep originals, add translated summaries).
- EU data residency preference: no third-party storage outside the EU other than the model API.
- Cost control: per-run token and API-call budgets, configurable; log spend per agent.
- Reproducibility: fixed model versions per run, seeds where applicable, full run logs.
- Tests: unit tests for connectors (with recorded fixtures), evaluation harness for KIQ answer quality (rubric-based, using stored gold briefings I will provide).
- Licensing: store licence per source; the briefing appendix must state licences of used data.

## How I want you to work

1. **Do not start coding yet.** First return:
   - a critique of this brief (what is unclear, over-scoped, or wrong),
   - up to 10 clarifying questions,
   - a proposed repository layout and milestone plan (M0 skeleton → M1 two connectors end-to-end → M2 full PESTEL pipeline → M3 early-warning indicators → M4 web UI).
2. After I answer, produce an `ARCHITECTURE.md` and `CONNECTORS.md` for review before implementation.
3. Implement milestone by milestone. Small commits, each with tests. Ask before adding dependencies.
4. When a public API is ambiguous (auth, quotas, licence), check its documentation and record what you found in `source_registry` — do not assume.
5. Keep a `DECISIONS.md` log (ADR style) for every architectural choice.

## First KIT for end-to-end validation (use as the reference case)

**KIT (early-warning):** "Regulatory and technological developments in the EU that could affect the competitive position of Czech automotive suppliers in battery and software-defined-vehicle components over the next 24 months."

Decompose this into KIQs as your first deliverable after the clarifying questions.
