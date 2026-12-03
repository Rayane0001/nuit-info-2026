# Measurement

`gs bench` runs every sample in a **fresh child process**, before/after **interleaved**, after
warmups. Defaults: 15 runs, 3 warmups (`--runs`, `--warmup`), timeout `--timeout-ms`.

**Trust boundary.** Bench executes the code under test and any manifest build steps with your
local privileges. It provides no sandbox, so run only code and commands the user authorized.
OS counters measure resources externally; module-result hashes and fallback counters rely on
the child process.

## Modes
- `--before a.mjs --after b.mjs [--input JSON]` — ESM default export (sync or async); the return
  value is serialized with `v8.serialize` and its sha256 compared.
- `--cmd-before '["python3","before.py"]' --cmd-after '[...]' [--cwd DIR]` — argv arrays, no
  shell; stdout sha256 is compared.
- `--manifest demo.json` — `{name, lang, rule, build?: [[argv]...], before:{cmd}, after:{cmd},
  runs?, warmup?, timeoutMs?}`; build steps run first in the manifest directory.

## Metrics
- `wallMs` — elapsed time measured by the parent around spawn/close.
- `cpuMs` — user+sys CPU of the child, from OS telemetry: GNU `time` (Linux) or Python
  `resource.getrusage`. Resolution is 10 ms with GNU time (read as integer ticks): sub-10 ms
  values read 0, and a median CPU difference ≤ 20 ms (one tick on each of user and system) never
  counts as a gain or trade-off (`significance.minDelta`); if it is otherwise significant it is
  reported as `within-resolution`, not hidden. Without OS telemetry, module mode falls back to
  values the child reports itself (labelled `self-reported`).
- `maxRssKb` — peak resident set size of the child (not a heap delta).
A metric that cannot be collected is `null` with a reason in `unavailable`.

## Statistics and verdict
Per metric: median, p25, p75, IQR, min, max, n. A metric is **improved/regressed** only with
at least 5 samples per side, a two-sided **Mann–Whitney U** p < 0.05 (tie and continuity
corrections; `significance.tests.<metric>.pValue`), **strictly separated IQRs**, and a median
effect ≥ `--min-effect` (default 3 %). Fewer than 5 samples → `insufficient-samples`.
Primary metric: `cpuMs` (`--primary`), falling back to `wallMs` if CPU is unavailable. Use
`--primary wallMs` for latency-bound code (network, I/O waits), where CPU is not the cost.
- `not-equivalent` (exit 3): outputs differ — nothing else matters.
- `improved` (0): primary improved, no other metric regressed beyond `--tolerance` (default 5 %).
- `trade-off` (4): primary improved but another metric regressed beyond tolerance.
- `no-gain` / `regressed` / `insufficient-samples` (2).

## Good practice
- Same machine, idle, AC power; note `env` (CPU model, Node version) from the JSON.
- Realistic input sizes; state them. Short programs are dominated by process start-up.
- Keep the raw JSON (`--out`) as evidence; reports are generated from it, never retyped.
- Compiler optimizations can erase a gain (e.g. `-O2` hoists `strlen`): bench the build that ships.
