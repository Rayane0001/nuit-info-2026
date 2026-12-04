# Extending GreenSkill

All code is Node ≥ 20 built-ins; no dependency may be added.

## Add a rule to an existing language
1. Edit `scripts/rules/<lang>.mjs`. Each entry of `pack(prefix, langs, [...])` is
   `[slug, resources, severity, confidence, title, why, fix, detector]`; the id becomes
   `<prefix>.<slug>`. Detectors come from `rules/shared.mjs` (`loop(regex)`, `matches(regex)`,
   `concatInLoop`, …) and run on lexed source (comments/strings masked by `lib/lexer.mjs`).
2. Add fixtures: `scripts/test/fixtures/<lang>/positive/<rule-id>.<ext>.fixture` (must be flagged)
   and `.../negative/...` (must stay clean, include the tricky near-misses).
3. Regenerate the catalogue: `node scripts/gs.mjs rules --md > catalogue.md`.
4. If a creedengo rule matches, add `"<rule-id>": "GCIxx"` to `scripts/prior-art.json`.
5. `node --test scripts/test/*.test.mjs` must stay green and under 60 s (list test files or use a
   glob: a bare directory argument fails on Node 22).

## Add a language
1. Register extensions in `scripts/lib/langs.mjs` (`languages`). `support` marks the first
   eight languages `verified` (fixtures + runtime demo); append a new language after them so it
   is `static`, and pass `verified = false` as the 4th argument of `pack(...)`.
2. Make sure the lexer handles its comment/string syntax (add a case in `lib/lexer.mjs` if not).
3. Create `scripts/rules/<lang>.mjs`, import it in `lib/scan.mjs` and add it to `rules`.
4. Fixtures and tests as above. Promote to `verified` only with a demo benchmarked by
   `gs bench --manifest`.

## Quality bar
- Prefer missing a pattern to flagging correct code: every false positive costs reviewer trust.
- Confidence `high` only when the pattern is almost always wasteful; otherwise `medium`/`low`.
- Never execute target code during `scan`.
