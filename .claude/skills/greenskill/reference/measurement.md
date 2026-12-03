# Measurement

`gs bench` runs every sample in a **fresh child process**, before/after **interleaved**, after
warmups. Defaults: 15 runs, 3 warmups (`--runs`, `--warmup`), timeout `--timeout-ms`.

## Modes
- `--before a.mjs --after b.mjs [--input JSON]` — ESM default export (sync or async); the return
  value is compared as deep JSON.
- `--cmd-before '["python3","before.py"]' --cmd-after '[...]' [--cwd DIR]` — argv arrays, no
  shell; stdout sha256 is compared.
- `--manifest demo.json` — `{name, lang, rule, build?: [[argv]...], before:{cmd}, after:{cmd},
  runs?, warmup?, timeoutMs?}`; build steps run first in the manifest directory.

## Metrics
- `wallMs` — elapsed time of the child (performance.now around spawn/close).
- `cpuMs` — user+sys CPU of the child, from GNU `time` (Linux) or Python
  `resource.getrusage` fallback. Resolution is 10 ms with GNU time: sub-10 ms values read 0.
- `maxRssKb` — peak resident set size of the child (not a heap delta).
A metric that cannot be collected is `null` with a reason in `unavailable`.

## Statistics and verdict
Per metric: median, p25, p75, IQR, min, max, n. A metric **improved/regressed** only when
medians differ **and** IQRs do not overlap (`significance.method = "IQR non-overlap"`).
Primary metric: `cpuMs` (`--primary`), falling back to `wallMs` if CPU is unavailable.
- `not-equivalent` (exit 3): outputs differ — nothing else matters.
- `improved` (0): primary improved, no other metric regressed beyond `--tolerance` (default 5 %).
- `trade-off` (4): primary improved but another metric regressed beyond tolerance.
- `no-gain` / `regressed` (2).

## Good practice
- Same machine, idle, AC power; note `env` (CPU model, Node version) from the JSON.
- Realistic input sizes; state them. Short programs are dominated by process start-up.
- Keep the raw JSON (`--out`) as evidence; reports are generated from it, never retyped.
- Compiler optimizations can erase a gain (e.g. `-O2` hoists `strlen`): bench the build that ships.
