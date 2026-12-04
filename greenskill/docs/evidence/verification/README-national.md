# verify-national — summary

**STATUS:** done. Repo untouched (no commits or push). Files are in `/tmp/greenskill-mission/results/verify-national/`.

**1. Demo benchmarks** (`bench-rerun/`: 8 JSON files, log, `comparison.md`)
- `gs.mjs bench --manifest … --out …`: **all 8 verdicts match** (5 improved, 2 trade-off, 1 no-gain at -O2). Equivalence holds and output hashes are identical.
- Primary gains are within 3.3 points (await 68.3 → 65.4 %, deep-clone 33.3 → 30.0 %).
- "Before" medians moved −5 % to +16 %; py-list-membership is the outlier (490 → 570 ms, IQR 110). The rerun ran 3.5 h later under load (load average 1.7).
- `cpuMs` uses 10 ms GNU-`time` ticks. c-strlen "after" reads 0 ms, so its "100 %" CPU gain is an artifact; quote wall time instead (286 → 2.4 ms).

**2. Skill discovery** (`skill-discovery/`)
- The log is convincing. My headless rerun ($0.23) runs `gs.mjs scan` from the symlinked skill path on turn 1 and gets the same `before.py:12` finding.
- **New control:** the CLI does not reject `/greenskill-nonexistent-xyz`. In that run the model never calls `gs.mjs` and names the skill `greenskill-analyser`. So the real run's turn-1 skill path is what proves resolution.
- Fixes needed:
  - Redact the partial username `<user>` in the log.
  - Explain that `slash_commands` lists only `greenskill`, the directory id.
- Redacted transcripts are saved.

**3. Six uncorrected findings** (`national-residual.md`, `bench/residual-bench.mjs`, `residual-results.json`)
- **`journal.ts:9`:** unbounded. Only the format of `mise_ref` is checked, at 90 writes/min per IP.
  - Measured: 1 000 entries → 288 KB and 9 ms client chain check; 10 000 → 2.9 MB and 91 ms.
  - The full read stays justified because the page verifies the whole chain. The wording must admit the growth.
- **`db.ts:49`:** ≤ 14 rows. Justified.
- **`clock.ts:27`:** the loop bound grows with ticket age, but it `break`s after ≤ 7 removals. Measured constant, ≈ 0.7–1.3 µs, from 1 min to 100 years. Justified.
- **`clock.test.ts:8`:** test only. Justified.
- **`Memories.svelte:34`:** ≤ 49 comparisons, at most once per 6 s tick. Justified.
- **`catalogue.ts:6`:** justified, but it runs per Worker isolate start too, not "une seule fois". The regex costs ≈ 1 µs; parsing the JSON ≈ 0.7 ms.
- **No patch needed.** Six `rapport.md` wording changes are listed for lines 112–118, including « corrigé » → « correctif proposé (patch) ».

**BLOCKERS:** none. Claude spend: $0.59 over 3 headless runs.
