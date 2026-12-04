Checked `8e2d815` (`/tmp/gs-src`); fetched all URLs 2026-12-03.

### 1. Energy (`energy-factors.json`, `reference/energy.md`, `rapport.md` §5)
- **CCF vCPU:** [AwsFootprintEstimationConstants.ts](https://raw.githubusercontent.com/cloud-carbon-footprint/cloud-carbon-footprint/trunk/packages/aws/src/domain/AwsFootprintEstimationConstants.ts) has `MIN_WATTS_AVG: 0.74`, `MAX_WATTS_AVG: 3.5` W/vCPU; [methodology](https://www.cloudcarbonfootprint.org/docs/methodology/) uses `Min + util * (Max - Min)` (`vCPU Hours`). **Flags:** `year: 2026` is retrieval year (CCF ©2021); `energy.mjs`/`energy.md` clamp `cpuMs/wallMs ≤ 1` (single-vCPU model; omits PUE/RAM/embodied).
- **ADEME FR:** [API](https://data.ademe.fr/data-fair/api/v1/datasets/base-carboner/lines?qs=Identifiant_de_l_%27%C3%A9l%C3%A9ment%3A43642) id `43642` (`Electricité`, `2024 - mix moyen`, `consommation`, France continentale, `2025-04-24`): `0.0519 kgCO2e/kWh` = **51.9 gCO2e/kWh** (2021–2024 LCA). **Flag:** `energy-factors.json` uses bare `/lines` URL instead of pinning `43642`.
- **IEA World:** [Electricity 2025](https://www.iea.org/reports/electricity-2025/emissions) confirms 2024 direct generation **445 gCO2/kWh** (`gCO2` vs `CO2e` kept distinct in `energy.mjs`/`rapport.md`). **Stale:** [Electricity 2026](https://www.iea.org/reports/electricity-2026/emissions) reports 2025 **435 gCO2/kWh**; update or note 2024 vintage.

### 2. Creedengo ([RULES.md](https://raw.githubusercontent.com/green-code-initiative/creedengo-rules-specifications/main/RULES.md))
All 10 IDs in `prior-art.json`/`catalogue.md`/`rapport.md` exist (`✅` = implemented):

|Rule|GCI|Official title (`✅` langs)|Match|Fix|
|---|---|---|---|---|
|`cs.string-concat-loop`|GCI75|Don't concatenate strings in loops (C#)|yes|—|
|`py.concat-loop`|GCI105|Python String Concatenation (Py; `+=` loop)|yes|—|
|`py.query-in-loop`|GCI72|Perform an SQL query inside a loop (Java,PHP,Py,C#)|yes|—|
|`php.query-in-loop`|GCI72|Perform an SQL query inside a loop (Java,PHP,Py,C#)|yes|—|
|`java.query-in-loop`|GCI1|Calling a Spring repository inside a loop or a stream (Java)|partial|Add `GCI72` (covers JDBC)|
|`java.regex-in-loop`|GCI77|Usage Pattern.compile() in a non-static context (Java)|partial|Note non-static (not loop-only)|
|`sql.select-star`|GCI74|Write SELECT * FROM (Java,PHP,Py)|partial|Note host-lang scope (no `.sql`)|
|`sql.unbounded-select`|GCI24|Returned SQL results should be limited (JS,Py)|partial|Note JS/Py scope (no `.sql`)|
|`php.count-in-condition`|GCI3|Getting the size of the collection in the loop (Java,PHP)|yes|—|
|`js.full-lodash-import`|GCI9|Importing everything from library should be avoided (JS)|partial|Note lodash-only scope|

### 3. Official Challenge ([nuitdelinfo.com](https://www.nuitdelinfo.com/defis/01a21f23-42c9-7c60-89c8-11ec0c8b6ee4))
- Claude skill files: **met** (`.claude/skills/greenskill` → `greenskill/skill/SKILL.md`, `reference/*.md`, `catalogue.md`).
- Ecological impact: **met** (`catalogue.md`, `rapport.md` §3–§5, `energy.mjs`).
- Detects + fixes (CPU/mem/I/O): **met** (`rules/*.mjs`, `SKILL.md`, `fix-protocol.md`).
- Examples: C# `StringBuilder` **met** (`rules/csharp.mjs`, `demos/cs-string-concat/`); web-service loop **met** (`rules/js.mjs`, `demos/js-await-in-loop/`).
- National project: **partially** — audited, patched, tested (36/36), benchmarked (`evidence/national/01-registre-lectures-bornees.patch`, `README.md`, `rapport.md` §4), `src/` unpatched in `8e2d815`.
- Triggers (`« réduis la consommation de … »`, `/greenskill-analyser`): **met** (`SKILL.md` `name` + 479-char `description`).
