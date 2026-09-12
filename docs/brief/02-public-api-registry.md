# Public API Registry — Global, by Continent

Companion to `claude-code-prompt-agentic-ci-platform.md`. Seed for the `source_registry` table.

**Legend**
- Pillars: **P** political · **E** economic · **S** social · **T** technological · **En** environmental · **L** legal · **DD** due diligence / key-player profiling
- Tier 1 = official primary source, free or free tier · Tier 2 = aggregator / commercial free tier — discovery only, never sole evidence
- ✓ = documentation verified this session · ◦ = well-established source, verify auth/quota/licence at implementation time
- Rule for Claude Code: record `auth_mode`, `rate_limit`, `licence`, `tos_url` from the linked docs before writing a connector. Never assume.

---

## 0. Global / multilateral (use for every region as the baseline layer)

| Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|
| World Bank WDI + SDMX API ✓ | E, S, En | 1 | `api.worldbank.org/v2/…`; JSON; no auth; ≤15,000 points/query | Baseline macro/social/environment for all 200+ economies. |
| IMF Data (SDMX 2.1/3.0) ✓ | E | 1 | data.imf.org; SDMX; portal account for Swagger | WEO, IFS, BOP, fiscal. |
| OECD Data Explorer ✓ | E, S, En, P | 1 | `sdmx.oecd.org/public/rest/`; `format=jsondata`; no auth | Members + key partners; pin dataflow versions. |
| UNdata SDMX ✓ | E, S | 1 | `data.un.org/ws/rest/`; SDMX-RI | Coverage grows as DSDs are mapped. |
| UN Comtrade ✓ | E | 1/2 | `comtradeapi.un.org`; preview without key; free key for some endpoints; premium for full | Trade flows by HS code, reporter/partner — core for supply-chain KIQs. |
| UNSD SDG API, MBS API ✓ | E, S, En | 1 | REST/Swagger at unstats.un.org | SDG indicators; Monthly Bulletin. |
| UNIDO Statistics Portal API ✓ | E, T | 1 | Swagger at stat.unido.org; dataset IDs must be fetched dynamically; per-country calls | INDSTAT, CIP index, manufacturing trade. |
| FAOSTAT ◦ | E, En, S | 1 | REST (`fenixservices.fao.org/faostat/api/v1/…`) | Agri-food commodities, land use, emissions. |
| WHO GHO OData ◦ | S | 1 | `ghoapi.azureedge.net/api/` | Health indicators. |
| ILOSTAT SDMX ◦ | S, E | 1 | `www.ilo.org/sdmx/rest` | Labour markets. |
| WIPO IP Statistics Data Center + API Catalog ✓ | T | 1 | Data Center exports; WIPO IP API Catalog lists every IP office API worldwide | Use the catalog to discover national office APIs not listed here. |
| WIPO PATENTSCOPE ◦ | T | 1 | Web services (registration) | PCT applications. |
| Google Patents Public Datasets ◦ | T | 1 | BigQuery (paid compute) | Optional global backstop. |
| OpenAlex, Crossref, Semantic Scholar, arXiv ◦ | T | 1 | REST, polite-pool mailto / optional key | Global scholarly output, institutions, concepts. |
| GLEIF LEI API ✓ | DD | 1 | `api.gleif.org/api/v1/lei-records`; no auth; CC0; updated 3×/day | Global entity spine: parents, children, BIC/ISIN mapping. |
| OpenSanctions ✓ | DD, L | 1/2 | `/match`, `/entities/{id}`; free non-commercial, pay-per-query commercial; bulk FTM data; self-host `yente` | 460+ sources: sanctions, PEPs, debarment, watchlists. |
| OpenCorporates ◦ | DD | 1/2 | REST, key; open-data licence for non-commercial | 200+ jurisdictions' registers. |
| Open Ownership register ◦ | DD | 1 | BODS bulk data | Beneficial ownership where published. |
| ICIJ Offshore Leaks ◦ | DD | 1 | Web + bulk CSV/Neo4j | Offshore structures. |
| Wikidata SPARQL ◦ | DD, S | 1 | `query.wikidata.org`; no auth | Identifier crosswalks (LEI, CIK, ISIN, national IDs), pageviews link. |
| Wikimedia REST API ✓ | S | 1 | `wikimedia.org/api/rest_v1/`; no auth | Pageviews per article/language — attention proxy. |
| GDELT Project ◦ | S, P | 1 | DOC 2.0 / GEO / GKG; no auth | Global event/tone stream, 100+ languages. |
| GDELT Cloud API v2 ✓ | S, P, En | 2 | REST, key; significance-ranked events, `metric_inputs` audit trail, energy assets, SEC filings | Early-warning scoring; empty = no coverage, not no activity. |
| ACLED ◦ | P, S | 1 | REST, free registration (non-commercial) | Conflict/protest events. |
| OpenAQ ✓ | En | 1 | REST v3, key | Global air quality. |
| Open-Meteo ✓ | En | 1 | REST; no auth non-commercial | Climate (CMIP6 1950–2050), historical ERA5, forecasts. |
| OpenClimate ✓ | En | 2 | `openclimate.openearth.dev/api/v1/` | Actor-level emissions & targets with source provenance. |
| Emissions API (Sentinel-5P) ✓ | En | 1/2 | REST | Satellite pollutant series. |
| Global Energy Monitor ◦ | En, E | 1 | Bulk trackers (registration) | Coal/gas/steel/plant assets & owners. |
| GitHub REST/GraphQL ◦ | T | 1 | Token | OSS activity of key players. |
| IATI Datastore ◦ | P, E | 1 | REST | Development finance flows. |
| Web discovery: Exa, Tavily, Google CSE | all | 2 | Keys | Discovery only — fetch, store, grade every hit. |

---

## 1. Europe

### 1a. European Union / pan-European

| Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|
| EUR-Lex / Cellar ✓ | L, P | 1 | SPARQL + REST notices; bulk dumps; RSS; webservice search needs registered account | Authoritative EU law, OJ, CJEU. |
| European Parliament Open Data API v2 ✓ | P | 1 | `data.europarl.europa.eu/api/v2/`; JSON-LD; no auth; ~100 req/min | Always filter by date/year. Roll-call detail lags → DOCEO XML for near-real-time votes. |
| EU consolidated financial sanctions ✓ | L, DD | 1 | XML/CSV via data.europa.eu; daily | DG FISMA. |
| EU Open Data Portal (data.europa.eu) ◦ | all | 1 | CKAN API | Catalogue of everything below. |
| Eurostat SDMX 2.1/3.0 ✓ | E, S, En | 1 | `ec.europa.eu/eurostat/api/dissemination/sdmx/3.0/…`; no auth | Catalogue: `structure/dataflow/*/*/~`. |
| ECB Data Portal ✓ | E | 1 | SDMX 2.1 REST; no auth | Rates, FX, yields. |
| European Environment Agency ◦ | En | 1 | Discodata SQL-over-HTTP; datasets (E-PRTR, EU ETS, AQ e-Reporting) | Installation-level emissions and permits. |
| Copernicus CDS / ADS ◦ | En | 1 | CDS API key | Climate & atmosphere reanalysis. |
| EPO Open Patent Services 3.2 ✓ | T | 1 | REST/XML; OAuth; fair-use quota; usage-stats endpoint; OpenAPI YAML | Biblio, full text, family, legal, register, CPC. |
| EPO Linked Open EP Data ✓ | T | 1 | Linked Data API + SPARQL; occasional use only; weekly N-Triples dump | Not for production backends. |
| EPO Publication Server REST ✓ | T | 1 | `data.epo.org/publication-server/rest/v1.2/`; 10 GB/7 days/IP | Authoritative EP A/B documents. |
| EUIPO ◦ | T, L | 1 | APIs, key | Trademarks, designs (reuse DesignIntel-MAS connector). |
| OpenAIRE Graph API v4 ✓ | T | 1 | `api.openaire.eu/graph/v4/…`; filters, facets, cursor | EC-funded projects/outputs — CORDIS with an API. |
| EU Funding & Tenders Portal search API ✓ | T, P | 1 | Anonymous read | Open calls, topics, budgets. |
| TED (Tenders Electronic Daily) API ✓ | E, P | 1 | Anonymous read | Public procurement notices by CPV/authority. |
| Council register, Commission register, TRIS, comitology, infringements, DG COMP cases ◦ | P, L | 1 | Web / partial exports | Build on demand. |
| Brubru EU Data API ✓ | P, L | 2 | REST, key; 966 endpoints; refresh 6h–monthly | Normalised institutional layer; cite CELEX/procedure IDs. |
| LexAPI ✓ | L | 2 | REST, free credits; EU-region mirror; citation graph | |
| epdb.eu / itsyourparliament ✓ | P | 2 | JSON/XML; ODbL | Historical votes 2004–2014 only. |

### 1b. National (selected)

| Country | Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|---|
| CZ | Hlídač státu API ✓ | P, E, DD | 1 | REST, key (connected MCP) | Contracts, subsidies, politicians, insolvency. |
| CZ | ARES REST ◦ | DD | 1 | JSON, no auth | Business register. |
| CZ | Justice.cz open data ◦ | DD, L | 1 | Bulk XML | Commercial register, filings. |
| CZ | ČNB ARAD ◦ | E | 1 | Export/API | Macro & financial series. |
| CZ | ČSÚ open data ◦ | E, S | 1 | API/CSV | National statistics. |
| CZ | e-Sbírka, ÚPV ◦ | L, T | 1 | Verify machine access | National law; CZ IP register. |
| UK | Companies House API ◦ | DD | 1 | REST, free key | Officers, PSC beneficial owners, filings. |
| UK | ONS API ◦ | E, S | 1 | REST | |
| UK | legislation.gov.uk, UK Parliament APIs ◦ | L, P | 1 | REST/XML, no auth | |
| UK | UK sanctions list (OFSI/FCDO) ◦ | L, DD | 1 | Open data | |
| UK | IPO patents ◦ | T | 1 | Via Ipsum / bulk | |
| DE | Destatis GENESIS API ◦ | E, S | 1 | REST, registration | |
| DE | Handelsregister / OffeneRegister ◦ | DD | 1/2 | Bulk (OffeneRegister mirror) | |
| DE | DPMAregister ◦ | T | 1 | Web / DEPATISnet | Limited API; use EPO OPS for DE. |
| FR | INSEE Sirene API ◦ | DD, E | 1 | REST, key | Company register. |
| FR | INPI data.inpi.fr ◦ | T, DD | 1 | API, registration | Companies + IP. |
| FR | Légifrance API ◦ | L | 1 | OAuth (PISTE) | |
| NL | KVK API ◦ | DD | 1/2 | Key; paid tiers | |
| NL | CBS Open Data (OData) ◦ | E, S | 1 | No auth | |
| ES | BOE open data, INE API ◦ | L, E | 1 | REST | |
| IT | ISTAT SDMX, Registro Imprese ◦ | E, DD | 1/2 | SDMX; paid registry | |
| PL | KRS API, GUS BDL API ◦ | DD, E | 1 | REST, key | |
| Nordics | Statistics Sweden/Norway/Denmark/Finland PX-Web APIs, Bolagsverket, Brønnøysund (BRREG open, no auth), CVR (DK), PRH/YTJ (FI) ◦ | E, DD | 1 | REST | BRREG and CVR are fully open. |
| CH | FSO (BFS) API, Zefix API ◦ | E, DD | 1 | REST | |
| Balkans / EE | Statistical office PX-Web APIs; registries vary | E, DD | 1/2 | Mixed | Use OpenCorporates + OpenSanctions KYB as fallback. |
| RU/BY/UA | OpenSanctions KYB (ru_egrul etc.) ✓ | DD | 2 | Bulk FTM | Sanctioned-jurisdiction registries via mirror. |

---

## 2. North America

| Country | Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|---|
| US | SEC EDGAR full-text + XBRL (`companyfacts`, `frames`) ◦ | E, DD, L | 1 | JSON; `User-Agent` header required; ~10 req/s | Financials, risk factors, 13D/G, insiders, Exhibit 21 subsidiaries. |
| US | USPTO Open Data Portal ✓ | T | 1 | REST, free key; Swagger; Patent File Wrapper, Bulk Data, PTAB, Office Action APIs | Successor to PEDS/BDSS (transition mappings published). |
| US | PatentsView ◦ | T | 1 | REST, key | Assignee/inventor disambiguation, citations. |
| US | TSDR / Trademark APIs ◦ | T, L | 1 | Key | |
| US | Federal Register API ✓ | L, P | 1 | REST, no auth | Rules, proposed rules, notices, executive orders. |
| US | Regulations.gov API ◦ | L, P | 1 | Key (api.data.gov) | Dockets and public comments. |
| US | GovInfo API, Congress.gov API ◦ | L, P | 1 | Key | Bills, CFR, USC. |
| US | Census Data API ✓ | E, S | 1 | REST, key now required | Economic Census, ACS, CBP. |
| US | BEA API ✓ | E | 1 | REST, key | GDP, industry accounts. |
| US | BLS API ◦ | E, S | 1 | REST, key (v2) | Employment, prices. |
| US | FRED API ◦ | E | 1 | REST, key | Time series aggregator. |
| US | Treasury Fiscal Data API ✓ | E, P | 1 | REST, no auth | Debt, receipts, spending. |
| US | USAspending API ◦ | E, P | 1 | REST, no auth | Federal contracts & grants. |
| US | SAM.gov Entity & Exclusions API ◦ | DD | 1 | Key | Debarment. |
| US | OFAC SDN / Consolidated lists ◦ | DD, L | 1 | XML/CSV | Primary sanctions source. |
| US | EPA AQS API ✓, AirNow ◦, EPA Envirofacts/ECHO ◦ | En | 1 | Key / no auth | AQS is historical (6+ month lag); AirNow real-time; ECHO for facility compliance. |
| US | EIA API ◦ | En, E | 1 | Key | Energy. |
| US | NOAA / NASA POWER ◦ | En | 1 | Key / no auth | Climate & weather. |
| US | State registries (DE, CA, NY…) ◦ | DD | 1/2 | Mostly web; OpenCorporates covers all 50 | |
| US | NIH RePORTER, NSF Award API ◦ | T | 1 | REST | Research funding. |
| CA | Statistics Canada Web Data Service ◦ | E, S | 1 | REST, no auth | |
| CA | ISED Corporations Canada open data ◦ | DD | 1 | Bulk/API | Federal corporations. |
| CA | CIPO patents ◦ | T | 1 | Bulk XML / web | Use EPO OPS for CA coverage. |
| CA | Canada Gazette, LEGISinfo, Parliament open data ◦ | L, P | 1 | XML/REST | |
| CA | Canadian sanctions (SEMA) ◦ | DD, L | 1 | XML | |
| CA | ECCC NPRI, GHG reporting ◦ | En | 1 | Open data | |
| MX | INEGI API ◦ | E, S | 1 | REST, key | |
| MX | Banxico SIE API ◦ | E | 1 | REST, key | |
| MX | IMPI / SIGA ◦ | T | 1/2 | Web | Use WIPO/EPO coverage. |
| MX | DOF (Diario Oficial) ◦ | L | 1 | Web/RSS | |

---

## 3. South America & Caribbean

| Country | Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|---|
| BR | IBGE SIDRA API ◦ | E, S | 1 | REST, no auth | Statistics. |
| BR | BCB SGS (Central Bank) API ◦ | E | 1 | REST, no auth | Rates, FX, credit. |
| BR | Comex Stat API ✓ | E | 1 | `api-comexstat.mdic.gov.br`; POST JSON; no auth | Trade by NCM/state/partner. |
| BR | Receita Federal CNPJ ✓ | DD | 1 | Official Conecta API is government-only; **bulk CNPJ open data files** are public; community mirrors (BrasilAPI, minhareceita) are Tier 2 | Build on bulk files, not on the restricted API. |
| BR | INPI ◦ | T | 1 | Bulk / web | Use EPO OPS/WIPO. |
| BR | Portal da Transparência API, TCU ◦ | P, DD | 1 | Key | Contracts, sanctions (CEIS/CNEP debarment). |
| BR | Câmara/Senado open data ◦ | P, L | 1 | REST, no auth | |
| BR | Diário Oficial (Querido Diário) ◦ | L | 2 | REST | Civic mirror. |
| AR | INDEC, BCRA API, Boletín Oficial ◦ | E, L | 1 | Mixed | |
| CL | Banco Central API, INE, Ley Chile API, Mercado Público ◦ | E, L, P | 1 | REST | |
| CO | DANE, Banco de la República, SECOP (procurement), RUES registry ◦ | E, P, DD | 1 | Socrata/REST | datos.gov.co is Socrata — one connector. |
| PE | INEI, BCRP API, SUNAT RUC ◦ | E, DD | 1 | REST | |
| Regional | CEPAL/ECLAC CEPALSTAT, IDB Numbers for Development, CAF ◦ | E, S | 1 | REST/SDMX | |
| Regional | Latin American IP offices via WIPO API Catalog ✓ | T | 1 | Varies | |
| Caribbean | Mostly via World Bank / IMF / OpenCorporates ◦ | E, DD | 1/2 | | Registries largely closed. |

---

## 4. Asia

### 4a. East Asia

| Country | Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|---|
| JP | e-Stat API v3.0 ✓ | E, S | 1 | `api.e-stat.go.jp/rest/3.0/app/…`; app ID | Official statistics. |
| JP | Statistics Dashboard WebAPI ✓ | E, S | 1 | `dashboard.e-stat.go.jp/api/1.0/…`; no registration | Indicators; JSON-stat. |
| JP | JPO Patent Information Retrieval API ✓ | T | 1 | Application by email; ID/password → token; strict daily caps (e.g. 400/day per endpoint) | Prosecution data for patents/designs/trademarks; OPD-API registration closed (Aug 2024). |
| JP | RESAS API ✓ | T, E | 1 | Key | Regional patents & R&D. |
| JP | NTA Corporate Number Web-API ✓ | DD | 1 | Application ID (free); REST GET | Legal entities by number/name/period. |
| JP | EDINET API ◦ | E, DD | 1 | Key | Securities filings. |
| JP | e-Gov law API ◦ | L | 1 | REST | |
| KR | data.go.kr open APIs ✓ | all | 1 | Key per API | Portal for every ministry; e.g. KIPO register lookup (JSON+XML). |
| KR | KIPRIS Plus ◦ | T | 1 | Key | Patents/trademarks. |
| KR | KOSIS API, Bank of Korea ECOS API ◦ | E, S | 1 | Key | |
| KR | DART (FSS) API ◦ | E, DD | 1 | Key | Corporate filings. |
| CN | NBS data.stats.gov.cn ◦ | E, S | 1 | Undocumented JSON; fragile | Prefer World Bank/IMF mirrors for stability. |
| CN | CNIPA IP data services ✓ | T | 1 | Registration on ipdps.cnipa.gov.cn; **bulk download** of 62 datasets incl. JP/KR/US/EP/RU; weekly updates | No open REST; use EPO OPS/Google Patents for CN retrieval. |
| CN | NECIPS (企业信用信息公示) ◦ | DD | 1 | Web only, captcha | Use GLEIF, HK registry, OpenSanctions KYB. |
| CN | PBoC, MOFCOM, SAFE ◦ | E | 1 | Web/bulk | |
| HK | Companies Registry ICRIS ◦ | DD | 1/2 | Paid per search | |
| HK | HKEX news/filings, C&SD ◦ | E, DD | 1 | Web/API | |
| TW | GCIS company API ◦ | DD | 1 | REST, no auth | Open. |
| TW | TIPO, DGBAS ◦ | T, E | 1 | Web/API | |

### 4b. South & Southeast Asia

| Country | Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|---|
| IN | data.gov.in API ◦ | all | 1 | Key | Catalogue. |
| IN | MCA21 ◦ | DD | 1 | Paid; bulk via third parties | |
| IN | Indian Patent Office (InPASS) ◦ | T | 1 | Web | Via WIPO/EPO. |
| IN | RBI DBIE, MOSPI ◦ | E | 1 | Export/API | |
| IN | India Code, PRS ◦ | L | 1/2 | Web | |
| SG | data.gov.sg + ACRA open data ✓ | E, DD | 1 | REST, no auth for datasets | 7 ACRA datasets, 1.5M+ entities. |
| SG | IPOS ◦ | T | 1 | API, key | |
| SG | SingStat Table Builder API ◦ | E, S | 1 | REST | |
| MY | SSM (paid), DOSM OpenDOSM API ◦ | DD, E | 1/2 | REST | |
| ID | BPS API, OSS/AHU registry ◦ | E, DD | 1/2 | Key | |
| TH | NSO, DBD Data Warehouse ◦ | E, DD | 1 | Web/API | |
| VN | GSO, National Business Registration Portal ◦ | E, DD | 1 | Web | |
| PH | PSA OpenSTAT, SEC ◦ | E, DD | 1 | API/web | |
| Regional | ASEANstats, ADB Data Library / Key Indicators API ◦ | E, S | 1 | REST/SDMX | |

### 4c. Middle East & Central Asia

| Country | Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|---|
| SA | Etimad Developer Portal ✓ | P, E | 1 | Registration; sandbox; production needs Business/Government account | Government contracts. |
| SA | GASTAT open data ◦ | E, S | 1 | Portal/API | |
| SA | Commercial Registration via Wathq / Lean ✓ | DD | 1/2 | Wathq (official, key); Lean (commercial) | Ownership, managers, branches. |
| SA | SAIP ◦ | T | 1 | Web | |
| SA | Argaam ✓ | E, DD | 2 | Commercial developer portal | Saudi/MENA market & filings. |
| AE | Bayanat.ae / FCSC, UAE Pass registries ◦ | E, DD | 1 | Portal | Registry access mostly web/paid. |
| BH | Sijilat API ✓ | DD | 1 | REST; bilingual search | Bahrain commercial registry — 270k+ entities, ownership. |
| QA/KW/OM | Statistics authorities (PSA, CSB, NCSI) ◦ | E, S | 1 | Portal/API | |
| IL | data.gov.il (CKAN) ◦ | all | 1 | REST, no auth | Companies registrar dataset included. |
| TR | TÜİK API, KAP (public disclosure), Ticaret Sicil Gazetesi ◦ | E, DD | 1 | Mixed | |
| IR/IQ/others | Via World Bank/IMF, OpenSanctions | E, DD | 1/2 | | |
| Central Asia | National stats (stat.gov.kz API, stat.uz), Kazakhstan e-gov open data ◦ | E, DD | 1 | REST | |
| Regional | Arab Monetary Fund, ESCWA data portal, GCC-Stat ◦ | E, S | 1 | Portal/API | |

---

## 5. Africa

Official machine-readable APIs are scarce; most national registries are web-only. Baseline via multilaterals, then aggregators with per-field provenance.

| Country / Region | Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|---|
| Continental | African Development Bank data portal ◦ | E, S | 1 | Portal/API | |
| Continental | Afreximbank, AfCFTA trade data ◦ | E | 1 | Portal | |
| Continental | ARIPO, OAPI ◦ | T | 1 | Web; via WIPO Catalog | Regional IP. |
| Continental | Africa API ✓ | E, S, En, P | 2 | REST, key; 200+ indicators, elections, policies; per-observation `source` + `/v1/sources` provenance | Aggregates WB/IMF/UN/WHO/FAO — cite the upstream. |
| Continental | Fylings KYB API ✓ | DD | 2 | REST, free key (100 req/month); 18 registries; OFAC/UN screening; procurement awards NG/TZ/UG/ZM/GH/KE | Provenance per field; live registry fallback. |
| ZA | Stats SA, SARB API ◦ | E, S | 1 | Portal/API | |
| ZA | CIPC ◦ | DD | 1 | Paid e-services; BizPortal | |
| ZA | CIPC patents (via WIPO), SAIIPL ◦ | T | 1 | Web | |
| ZA | AfriGIS Business Analysis ✓ | DD, S | 2 | OAuth2, trial | Enterprise/director stats by area. |
| NG | CAC ◦ | DD | 1 | Official portal web; third-party agent APIs (Tier 2) | |
| NG | NBS, CBN statistics API ◦ | E | 1 | Portal | |
| NG | NOTAP / Trademarks registry ◦ | T | 1 | Web | |
| KE | KNBS, Kenya Open Data, eCitizen/BRS ◦ | E, DD | 1 | Portal | |
| GH | GSS, RGD ◦ | E, DD | 1 | Portal | |
| RW | NISR, RDB ◦ | E, DD | 1 | Portal | Relatively open. |
| EG | CAPMAS, GAFI ◦ | E, DD | 1 | Web | |
| MA/TN/DZ | HCP (MA), OMPIC (MA, API key), INS (TN), CNRC (DZ) ◦ | E, DD | 1 | Mixed | OMPIC has a documented API. |
| ET/TZ/UG/others | National stats offices; registries web-only ◦ | E, DD | 1 | | |
| Sanctions/PEP | OpenSanctions (AU, national lists) ✓ | DD, L | 1/2 | As global | |

---

## 6. Oceania

| Country | Source | Pillar | Tier | Access | Notes |
|---|---|---|---|---|---|
| AU | ABS Data API (SDMX) ◦ | E, S | 1 | REST, no auth | |
| AU | ABN Lookup web services ◦ | DD | 1 | GUID registration | Entities by ABN/name. |
| AU | ASIC Connect / data.gov.au company register ◦ | DD | 1 | Bulk CSV | |
| AU | IP Australia data / AusPat ◦ | T | 1 | Bulk (IPGOD), API | |
| AU | Federal Register of Legislation, ParlInfo, AusTender ◦ | L, P, E | 1 | Open data | |
| AU | RBA statistics, Clean Energy Regulator, NGER ◦ | E, En | 1 | Export | |
| AU | DFAT sanctions list ◦ | DD, L | 1 | Open data | |
| NZ | Companies Office API ◦ | DD | 1 | REST, key | Officers, shareholders — fully open. |
| NZ | Stats NZ API, RBNZ ◦ | E | 1 | Key | |
| NZ | IPONZ ◦ | T | 1 | Bulk/API | |
| NZ | legislation.govt.nz, GETS procurement ◦ | L, E | 1 | Open data | |
| Pacific Islands | Pacific Data Hub (.Stat SDMX) ◦ | E, S, En | 1 | SDMX REST | One SDMX connector covers it. |

---

## Implementation notes for Claude Code

1. **Shared clients first.** One SDMX client (Eurostat, ECB, OECD, IMF, World Bank, UNdata, ILO, ABS, Pacific Data Hub, UNIDO-style variants), one CKAN client (data.europa.eu, data.gov.il, data.gov.in, data.gov.au), one Socrata client (datos.gov.co, several US states), one PX-Web client (Nordics, Baltics), one FollowTheMoney adapter (OpenSanctions), one LEI resolver (GLEIF). This covers ~60% of the table.
2. **Entity resolution order:** GLEIF → national registry → OpenCorporates → Wikidata → OpenSanctions KYB. Store every identifier found.
3. **Patents:** EPO OPS is the global workhorse (DOCDB covers 100+ offices). National APIs (USPTO ODP, JPO, KIPRIS, CNIPA bulk) only for prosecution/legal-status detail the KIQ requires.
4. **Coverage honesty:** for Africa, Middle East, Central Asia and parts of LatAm, evidence will often come from multilateral or Tier 2 sources. The `evidence` record must carry the Admiralty grade and the upstream source named by the aggregator; the analyst agent must flag when a claim rests only on Tier 2.
5. **Licences to check before commercial use:** OpenSanctions (commercial licence), OpenCorporates (share-alike), Comtrade (premium tiers), ACLED (non-commercial), CNIPA bulk (registration terms), JPO API (terms of use PDF), Companies House (OGL), GLEIF (CC0).
6. **Verify every ◦ entry** by fetching its docs at connector build time and writing `auth_mode`, `rate_limit`, `licence`, `tos_url`, `last_verified` into `source_registry`.
