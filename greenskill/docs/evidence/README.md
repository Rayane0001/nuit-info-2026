# Evidence — provenance and paths

Every raw file in this folder (JSON, logs, patch, HTML/JSON report, national bench harness) was
produced at commit **`4c01ed2`**, before GreenSkill moved into `greenskill/`. The files were moved
**byte-identical** with `git mv`; paths written inside them (`commands.reproduce`,
`invokedFrom`, `root`, log headers, the national README) record that **pre-move layout** on
purpose and were not rewritten.

`logs/skill-discovery.txt` is newer (written after the move): it records the headless Claude Code runs
that check the skill is discovered through the `.claude/skills/greenskill` symlink.

Check it: for each file here except `README.md` and `logs/skill-discovery.txt`, `git hash-object <new path>` equals
`git rev-parse 4c01ed2:docs/greenskill/evidence/<same relative path>` (25/25 identical).

## Old → new paths

| At `4c01ed2` | Now |
|---|---|
| `.claude/skills/greenskill/` | `greenskill/skill/` (`.claude/skills/greenskill` is now a symlink to it) |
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

National bench (`national/README.md`, section « Reproduire »): run the same commands with
`E=$R/greenskill/docs/evidence/national` instead of `E=$R/docs/greenskill/evidence/national`.
The harness takes every path as an argument, so nothing else changes.
