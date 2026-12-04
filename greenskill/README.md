# GreenSkill — `/greenskill-analyser`

A Claude Code skill that **detects**, **fixes** and **measures** resource-wasting code (CPU,
memory, I/O, network, database queries, rendering) in any repository. A fix is kept only when an
equivalence-gated before/after benchmark proves a gain and the project's tests stay green.
Built for the Salvia "GreenSkill" challenge of the Nuit de l'Info 2026. Node ≥ 20, zero
dependencies, GPL-3.0 (`LICENSE`). This folder is self-contained: it uses no code from the rest
of the repository.

## National result first (measured)

Historical analysis of commit `e5e31e3` (3 Dec 2026): on the national app, `gs scan src` flags `src/lib/server/db.ts:55`
(`sql.unbounded-select`: `GET /api/registre` reads every *mise* to show 10) → Claude triages it
*real* → fix proposed as a patch → at 10 000 visits the response drops from **2 951 132 to 7 577
bytes** (server 41.5 → 0.37 ms), app tests **36/36**. The patch
(`docs/evidence/national/01-registre-lectures-bornees.patch`) is **proposed, measured and tested
in isolation** (a `git archive` copy under `/tmp`); applying it to `src/` is a decision for the
team that owns the museum code, **deliberately not taken in this branch**. Evidence:
[`docs/evidence/national/README.md`](docs/evidence/national/README.md).

Reproduce it, from the repository root, no LLM, < 0.2 s per scan (the scanner was added after
`e5e31e3`, so the repository's current scanner is run inside an export of that commit):

```sh
R=$PWD; rm -rf /tmp/gs-e5e31e3; mkdir -p /tmp/gs-e5e31e3
git archive e5e31e3 | tar -x -C /tmp/gs-e5e31e3
(cd /tmp/gs-e5e31e3 && node "$R/greenskill/skill/scripts/gs.mjs" scan src)   # historical: 7 findings, incl. db.ts:55
(cd /tmp/gs-e5e31e3 && git apply --check "$R/greenskill/docs/evidence/national/01-registre-lectures-bornees.patch")   # patch applies
node greenskill/skill/scripts/gs.mjs scan src   # current main: 43 findings at a61b66d (4 Dec 2026)
```

The current count changes as the museum evolves: at `a61b66d` the 43 are untriaged static
candidates (27 `js.gpu-in-render-loop` from the new 3D code, rated high severity but medium
confidence), the patch no longer applies there, and the targeted unbounded read is still present
at `db.ts:68`. Details: [reproducibility](docs/evidence/national/README.md#reproductibilité-4-déc-2026).
The `[rule/xxx]` suffix of the text output is the *confidence*, not the severity (`--json` gives both).
Then the controlled demos (C# string concat `improved`, Python `trade-off`, C `-O2` `no-gain`):
[`docs/README.md`](docs/README.md#scénario-de-démo--2-min).

French jury documents: [`docs/README.md`](docs/README.md) (usage guide),
[`docs/rapport.md`](docs/rapport.md) (report), [`docs/evidence/`](docs/evidence/README.md)
(raw measurements).

## Layout

```
greenskill/
├── package.json        zero-dependency scripts: test, test:skill, test:tools, scan, package
├── LICENSE             GPL-3.0
├── .greenskill-project marker: lets a host-root scan skip this whole project
├── skill/              the distributable skill (this is what gets installed)
│   ├── SKILL.md        name: greenskill-analyser — 4 modes: audit, fix, bench, report
│   ├── catalogue.md    generated rule catalogue (`gs rules --md`)
│   ├── reference/      fix-protocol, measurement, energy, extending, commands (loaded on demand)
│   └── scripts/
│       ├── gs.mjs      CLI: scan | rules | langs | bench | tx | report
│       ├── lib/        lexer, walk, scan, format | bench, stats, tx, diff, energy, report, cli-measure
│       ├── rules/      one module per language (45 rules)
│       ├── energy-factors.json, prior-art.json
│       ├── detect.mjs, measure.mjs   v1-compatible wrappers
│       └── test/       engine + measurement tests and fixtures
├── demos/              7 controlled before/after projects (C#, Java, Python ×2, JS ×2, C)
├── tools/              package.sh (zip) and integration tests (demos, packaged zip)
└── docs/               FR usage guide, FR jury report, evidence/
```

## Architecture

1. **Scan** (`lib/walk` → `lib/lexer` → `rules/*` → `lib/scan` → `lib/format`): read-only walk
   under `--root` (no symlinks out, skips `.git`, `node_modules`, minified, binary and large
   files, and GreenSkill itself unless targeted explicitly). Comments and strings are masked;
   loops are located; each rule matches on the masked source. Output: schema
   `greenskill.scan/1` (text, JSON or SARIF).
2. **Triage**: Claude reads only the flagged lines and labels each finding *real*, *false
   positive* or *not worth it*, with the workload that justifies it.
3. **Transaction** (`lib/tx`, `lib/diff`): `gs tx begin` snapshots files into `.greenskill/`;
   `rollback`/`commit` end it; `diff` emits a unified patch.
4. **Bench** (`lib/bench`, `lib/stats`): fresh process per sample, before/after interleaved;
   wall time, CPU and peak RSS; Mann–Whitney U + IQR separation + minimum effect; output
   equivalence gate. Schema `greenskill.bench/1`. Exit 0 improved, 2 no gain, 3 not
   equivalent, 4 trade-off. It executes the code under test: not a sandbox.
5. **Energy** (`lib/energy`, `energy-factors.json`): sourced *estimates* (Cloud Carbon
   Footprint vCPU power, ADEME/IEA grid intensity), never presented as measurements.
6. **Report** (`lib/report`): HTML, JSON or Markdown, French or English, from scan and bench JSON.

## Installation

- **In this repository**: nothing to do. `.claude/skills/greenskill-analyser` is a symlink to
  `greenskill/skill`; Claude Code discovers project skills in `.claude/skills/<dir>/SKILL.md`
  and registers `/greenskill-analyser` from the `name` field.
- **Another repository or all projects**: copy the folder:
  `cp -R greenskill/skill <repo>/.claude/skills/greenskill-analyser` or
  `cp -R greenskill/skill ~/.claude/skills/greenskill-analyser`.
- **Zip**: `npm run package` (or `bash tools/package.sh [OUT_DIR]`, default `/tmp`) builds
  `greenskill-analyser.zip` with the folder named `greenskill-analyser/` (agentskills.io:
  name = directory). Unzip it into `.claude/skills/` or `~/.claude/skills/`.

## Running

In Claude Code: `/greenskill-analyser audit src`, or ask « réduis la consommation de src/lib ».
Without Claude, from the repository root:

```sh
GS="node greenskill/skill/scripts/gs.mjs"
$GS scan src                                    # text; --json or --format sarif
$GS bench --manifest greenskill/demos/cs-string-concat/demo.json --out /tmp/bench.json
$GS tx begin src/a.ts --label js.await-in-loop  # then: tx diff|rollback|commit <id>
$GS report --scan scan.json --bench /tmp/bench.json --format html --lang fr --out /tmp/report.html
```

## Tests

```sh
cd greenskill && npm test          # both suites, offline, < 60 s
npm run test:skill                 # skill/scripts/test/*.test.mjs (also: node --test .claude/skills/greenskill-analyser/scripts/test/*.test.mjs from the repo root)
npm run test:tools                 # demos flagged/fixed, packaged zip works in a foreign repo
```

## Support levels

| Languages | Rules | Status |
|---|---|---|
| JavaScript, TypeScript, Svelte, Python, C#, Java, C, SQL (incl. SQL embedded in JS/TS/Python strings) | 37 | verified by fixtures; benchmarked demos on Node, Python, .NET, JVM, C |
| Go, PHP, Rust, C++ | 8 | experimental: static fixtures only |
