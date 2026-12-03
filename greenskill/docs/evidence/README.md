# Evidence — provenance and paths

The raw evidence in this folder was produced at commit **`4c01ed2`**, before GreenSkill moved
into `greenskill/`, and moved with `git mv`.

- **Byte-identical to `4c01ed2` (24 data files):** every file under `demos/`, `logs/`
  (except `skill-discovery.txt`) and `national/` (except `national/README.md`), plus
  `scan-demos.json`, `scan-src.json` and `rapport-greenskill.{html,json}`. Paths written inside
  them (`commands.reproduce`, `invokedFrom`, `root`, log headers) record the **pre-move layout**
  on purpose and were not rewritten. Check: `git hash-object <new path>` equals
  `git rev-parse 4c01ed2:docs/greenskill/evidence/<same relative path>` for all 24.
- **`national/README.md`:** documentation, path-only fix. Its reproduction command
  (`E=$R/greenskill/docs/evidence/national`), detector command and rapport link now use the new
  layout. Nothing else changed.
- **Added after the move:** this `README.md` and `logs/skill-discovery.txt` (headless Claude Code
  runs that check the skill is discovered through the then `.claude/skills/greenskill` symlink, renamed
  `.claude/skills/greenskill-analyser` since; see `logs/skill-discovery-v2.txt`) and
  `logs/node22-ci-verification.txt` (Node 22.23.5 / 20 / 26 runs: the old `node --test <dir>/`
  form fails on Node 22, test-file globs pass). Raw logs at `4c01ed2` keep the old command form.
- **`verification/` (independent verification, added after the move):** `README-national.md`
  (summary), `national-residual.md` + `residual-results.json` + `bench/` (residual national
  findings measured), `bench-rerun/` (all 8 demo benches re-run, verdicts compared in
  `comparison.md`), `skill-discovery/` (slash-command check that found the directory-id gap).
  Copied from the verifier's output with only the user name redacted (`<user>`).
- **`logs/skill-discovery.txt`:** one edit after the move: a partial user name in a truncated
  `ls` line (line 20) was redacted to `<user>`. Nothing else changed.
- **`perf/` (scanner efficiency, from the gs/perf work):** `bench-*.json` had the local home
  directory in path metadata (`cwd`, `commands`, `invokedFrom`); it was redacted to `<home>`.
  Measurements are unchanged.
- **`logs/skill-discovery-v2.txt`:** live check after renaming the entry point
  `.claude/skills/greenskill-analyser`: `init.slash_commands` lists `greenskill-analyser`.
- **`verification/sources.md`:** independent check (2026-12-03) of the energy factors and
  creedengo mappings; provenance of the corrections to `energy-factors.json` and `prior-art.json`.

## Old → new paths

| At `4c01ed2` | Now |
|---|---|
| `.claude/skills/greenskill/` | `greenskill/skill/` (`.claude/skills/greenskill-analyser` is a symlink to it) |
| `.claude/skills/greenskill/scripts/gs.mjs` | `greenskill/skill/scripts/gs.mjs` |
| `tools/greenskill/demos/` | `greenskill/demos/` |
| `tools/greenskill/package.sh`, `tools/greenskill/test/` | `greenskill/tools/package.sh`, `greenskill/tools/test/` |
| `docs/greenskill/README.md` | `greenskill/docs/README.md` |
| `docs/greenskill-rapport.md` | `greenskill/docs/rapport.md` (the old path is a pointer) |
| `docs/greenskill/evidence/` | `greenskill/docs/evidence/` |

## Reproduce with the new paths (from the repository root)

```sh
GS="node greenskill/skill/scripts/gs.mjs"
# demo benches (write to /tmp, not over the evidence); js-await-in-loop uses --primary wallMs
$GS bench --manifest greenskill/demos/py-list-membership/demo.json --out /tmp/py-list-membership.json
$GS bench --manifest greenskill/demos/js-await-in-loop/demo.json --primary wallMs --out /tmp/js-await.json
# scans and report
$GS scan greenskill/demos --format json --out /tmp/scan-demos.json
$GS scan src --format json --out /tmp/scan-src.json
$GS report --scan /tmp/scan-demos.json --bench /tmp/py-list-membership.json --format html --lang fr --out /tmp/rapport.html
```

National bench: follow `national/README.md`, section « Reproduire » (already uses the new
paths; the harness takes every path as an argument).
