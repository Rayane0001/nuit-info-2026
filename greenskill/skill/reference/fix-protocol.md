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
rollback or commit (both refuse a file changed since the checkpoint). Without a checkpoint, rollback uses the current files. Coordinate with external
editors: the reservation only applies to GreenSkill transactions. Rollback restores bytes and
file modes.

## 3. Prepare and run the baseline before editing

Run `gs tx status <id> --json` and confirm all inputs are unchanged. Each file entry
pairs the repository-relative `path` with its absolute `snapshotPath` and original
`mode` (numeric permission bits). Treat the snapshots as read-only. Copy their bytes
into a temporary baseline directory under their original relative names, restoring
modes if needed. The stored snapshots have opaque names and cannot serve directly as
ESM modules. If imports or builds need other files, copy the required dependency
closure and configuration before editing, preserving the layout. Bundle or stub only
with an authorized, equivalent harness. Ensure the baseline resolves its own files
and does not import editable code from the live tree.

With an authorized command, run the baseline harness from that isolated copy before
editing. Record the input, working directory, command, and output or result hash.
Keep the isolated baseline for the final paired benchmark. If a repeatable baseline
cannot be established, stop before editing unless the user authorizes an unmeasured fix.

## 4. Minimal, behaviour-preserving edit
- Change only what the rule needs; keep ordering, error handling, limits and idempotency.
- Never remove validation, escaping, auth checks, rate limits or accessibility attributes.
- If the "fix" changes semantics (ordering, concurrency, rounding, mutability), stop and ask.

## 5. Checkpoint and test
Review `gs tx diff <id>` after editing and before tests. This records the candidate
bytes and mode. A clean test run should leave the candidate unchanged. If a test or
external edit changes a transaction file, stop and inspect before refreshing the
checkpoint or rolling back.

Run the project's own test command, only after the user approved it by name. Red tests →
rollback, no discussion.

## 6. Run the paired benchmark
After tests pass, benchmark the isolated baseline against the edited implementation.
For ESM, point `--before` at the staged baseline harness and `--after` at the edited
harness. For command mode, use each variant’s own entry point and working directory.
Use the same realistic input and workload. Require equivalent outputs and retain the
benchmark JSON. See `measurement.md`. Do not hand-tune input size until a gain appears.

## 7. Decide
| Exit | Verdict | Action |
|---|---|---|
| 0 | improved | keep if tests green → `tx commit <id>` |
| 4 | trade-off | show the regressed metric(s) and numbers; keep only on explicit acceptance |
| 2 | no-gain / regressed / insufficient-samples | `tx rollback <id>` |
| 3 | not-equivalent | `tx rollback <id>` — the fix changed behaviour |
| 1 | error | fix the harness or rollback; never report a verdict |

Unmeasurable but well-justified fixes (no runtime available, production-only effect such as
DB rows billed) may be kept only with user authorization and must be labelled **non mesuré /
not measured** in every report.

## 8. Report
Per kept fix: file:line, rule, input size, medians before→after with IQR, gain %, equivalence,
tests command + result, energy estimate (labelled), and the bench JSON path.
