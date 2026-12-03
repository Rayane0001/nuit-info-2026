# Fix protocol

Preconditions: the user explicitly asked for fixes **and** named a boundary (files or a
directory). One finding = one transaction = one verdict.

## 1. Confirm the finding is real
Run `audit` triage first. Only findings triaged **real** are candidates. Write down, before
editing, what grows (rows, items, requests, renders) and the expected gain.

## 2. Open a transaction
```sh
node "${CLAUDE_SKILL_DIR}/scripts/gs.mjs" tx begin path/a.ts path/b.ts --label js.await-in-loop
```
Snapshots go to `<root>/.greenskill/` (a `*` `.gitignore` is written there). Files outside
`--root` (default cwd), `.git/` and `.greenskill/` are refused. `tx status <id>` and
`tx diff <id> [--out patch]` show what changed.

Transaction limits: use the same repository root for all transactions. Open transactions
reserve paths within that root (an overlapping `tx begin` is refused). Status and diff refresh
the byte-and-mode checkpoint; after a later edit, explicitly review and refresh it before
rollback. Without a checkpoint, rollback uses the current files. Coordinate with external
editors: the reservation only applies to GreenSkill transactions. Rollback restores bytes and
file modes.

## 3. Minimal, behaviour-preserving edit
- Change only what the rule needs; keep ordering, error handling, limits and idempotency.
- Never remove validation, escaping, auth checks, rate limits or accessibility attributes.
- If the "fix" changes semantics (ordering, concurrency, rounding, mutability), stop and ask.

## 4. Tests
Run the project's own test command, only after the user approved it by name. Red tests →
rollback, no discussion.

## 5. Benchmark
Isolate the hot path in a before/after harness (two ESM modules or two commands) that prints or
returns the **same output** for the same input, with a realistic input size stated in the
report. See `measurement.md`. Do not hand-tune input size until a gain appears.

## 6. Decide
| Exit | Verdict | Action |
|---|---|---|
| 0 | improved | keep if tests green → `tx commit <id>` |
| 4 | trade-off | show the regressed metric(s) and numbers; keep only on explicit acceptance |
| 2 | no-gain / regressed | `tx rollback <id>` |
| 3 | not-equivalent | `tx rollback <id>` — the fix changed behaviour |
| 1 | error | fix the harness or rollback; never report a verdict |

Unmeasurable but well-justified fixes (no runtime available, production-only effect such as
DB rows billed) may be kept only with user authorization and must be labelled **non mesuré /
not measured** in every report.

## 7. Report
Per kept fix: file:line, rule, input size, medians before→after with IQR, gain %, equivalence,
tests command + result, energy estimate (labelled), and the bench JSON path.
