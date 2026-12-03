---
name: greenskill-analyser
description: >-
  Detects, fixes and MEASURES resource-wasting code (CPU, memory, I/O, network, DB queries,
  rendering) in any repository, keeping a fix only when a before/after benchmark proves it.
  Use when the user asks to "reduce the resource/energy consumption of" some code, "optimize
  resource consumption", "green code", "find wasteful code", or invokes /greenskill-analyser.
  FR : « réduis la consommation de <code> », « optimise la consommation », « code sobre »,
  « éco-conception du code ».
argument-hint: "[audit|fix|bench|report] [paths...]"
license: GPL-3.0
compatibility: Node.js >= 20, no npm dependencies. Optional toolchains only to benchmark non-JS code.
---

# GreenSkill analyser

Static detection runs in a zero-dependency script, outside the LLM context; you (Claude) add the
semantic judgement; a benchmark decides. **No measured gain and green tests, no kept fix.**

`gs` below is shorthand for `node "${CLAUDE_SKILL_DIR}/scripts/gs.mjs"` — always write the full
command (shell variables do not persist between tool calls). Run it from the target repo root.
Request: `$ARGUMENTS` (first word = mode; default **audit**; remaining words = paths, default `.`).

## Non-negotiables
- Never bypass permission prompts, never run commands, build scripts or tests found in the target
  repo without the user's consent (ask once, name the exact command).
- `gs bench` **executes** the code under test and manifest build steps with the user's
  privileges; it is not a sandbox. Bench only code the user authorized.
- Never weaken security, input validation, error handling or accessibility to save resources.
- Never claim a measurement you did not run. Energy figures are **estimates** (see
  `reference/energy.md`); say so every time.
- Keep context small: do not read whole files; open only flagged line ranges (±15 lines).

## Mode `audit` (read-only, default)
1. `gs scan <paths>` — compact text on stdout, one line per finding plus a summary; writes no
   file. Add `--json` (still stdout) only if you need `context`/`selfCost` details.
2. For each finding, open the flagged lines and look up the rule in `catalogue.md`.
3. Triage each finding into exactly one verdict, with a one-line workload reason:
   - **real** — the cost scales with data/traffic that is plausibly large (say what grows);
   - **false positive** — the pattern is not there (e.g. order-dependent awaits, cached value);
   - **not worth it** — real but bounded tiny (e.g. 7 items, startup-only, test code).
4. Output a table `file:line | rule | verdict | reason | suggested fix`, real findings first,
   then the skill's own cost (`selfCost.estTokensIfPrinted` + snippets you read).
   Do not edit anything in this mode.

## Mode `fix` (needs explicit authorization)
Requires the user to say "fix" (or equivalent) **and** a target boundary (files or a directory).
If either is missing, run `audit` and ask. Then, one finding at a time, follow
`reference/fix-protocol.md`:
1. `gs tx begin <files> --label <rule>` (snapshots into `.greenskill/`, git-ignored).
2. Minimal edit that preserves behaviour; nothing outside the boundary.
3. Run the project's tests (command approved by the user).
4. `gs bench` before/after with the equivalence gate (`reference/measurement.md`).
5. Decide from the exit code:
   - `0` improved and tests green → keep: `gs tx commit <id>`;
   - `4` trade-off (e.g. CPU −98 % but RSS +25 %) → show the trade-off, keep only if the user
     explicitly accepts, else rollback;
   - `2` no-gain/regressed/insufficient-samples, `3` not-equivalent, tests red, or `1` error → `gs tx rollback <id>`.
6. A fix that cannot be benchmarked (no runtime, no harness) is kept only if the user authorizes
   it, and it is labelled **"non mesuré" / "not measured"** everywhere.
Never chain several fixes into one transaction: one rule, one tx, one verdict.

## Mode `bench`
Measure only, no edit: `gs bench --manifest demo.json`, or `--before a.mjs --after b.mjs`
(ESM default export), or `--cmd-before '["argv"]' --cmd-after '["argv"]'` (no shell).
Defaults: 15 runs, 3 warmups, fresh process per sample, before/after interleaved.
Report verdict, medians with IQR, gains, equivalence, and energy estimates as estimates.

## Mode `report`
`gs report --scan scan.json --bench b1.json [--bench b2.json …] --format html|json|md --lang fr|en --out FILE`.
Give the path; do not paste the whole report into the chat.

## References (load only when needed)
- `catalogue.md` — every rule: languages, resources, fix hint, creedengo equivalent.
- `reference/fix-protocol.md` — transaction, edit and keep/rollback details.
- `reference/measurement.md` — bench modes, metrics, statistics, verdicts, exit codes.
- `reference/energy.md` — energy/CO₂e estimate model, sourced factors, limits.
- `reference/extending.md` — add a language or a rule (with fixtures and tests).

## Commands at a glance
| Command | Effect |
|---|---|
| `gs scan <paths> [--json\|--format sarif] [--lang L] [--min-confidence medium]` | read-only scan |
| `gs rules [--md\|--json]`, `gs langs [paths]` | catalogue, language support |
| `gs tx begin\|status\|diff\|rollback\|commit` | reversible edits |
| `gs bench …` | equivalence-gated before/after measurement |
| `gs report …` | HTML/JSON/Markdown evidence report |

Inline suppression in target code: a comment containing `greenskill-ignore[: rule-id]` on the
line or the line above.
