# Commands

`gs` = `node "${CLAUDE_SKILL_DIR}/scripts/gs.mjs"`, run from the target repository root.

| Command | Effect |
|---|---|
| `gs scan <paths> [--json\|--format sarif] [--lang L] [--min-confidence medium]` | read-only scan |
| `gs rules [--md\|--json]`, `gs langs [paths]` | catalogue, language support |
| `gs tx begin\|status\|diff\|rollback\|commit` | reversible edits (`fix-protocol.md`) |
| `gs bench …` | equivalence-gated before/after measurement (`measurement.md`) |
| `gs report …` | HTML/JSON/Markdown evidence report |

Inline suppression in target code: a comment containing `greenskill-ignore[: rule-id]` on the
line or the line above.
