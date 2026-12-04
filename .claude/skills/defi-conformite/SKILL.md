---
name: defi-conformite
description: Check the project against one partner défi's exact published requirements before calling it done. Use when the user asks whether a défi (CGI "All in", BGH "Data Detective", …) is finished, compliant or ready to submit, or types /defi-conformite <défi>.
---

# Défi compliance check

`AGENTS.md` requires re-reading a défi's exact *éléments attendus* before marking it done. This skill does that, line by line, against what is really in the repo and on the live site.

## Steps

1. Pick the défi file in `defis/` (`cgi.md`, `bgh.md`). If the défi has no file yet, fetch its page from https://www.nuitdelinfo.com/defis, save the requirements verbatim in a new file here, then continue.
2. For every numbered line of that file, find the evidence: a file and line in the repo, a route on the running app, or a README section. Open the app (skill `run` or the browser) for anything a jury would judge by eye. A requirement with no evidence is **not met**: never assume.
3. Check the README maps the défi to where the jury sees it, and that the live URL works.
4. Report in French, one table: requirement (short), status (`fait` / `partiel` / `manquant`), evidence, what is left. Put blocking gaps first. Do not soften a `manquant`.

## Rules

- The défi text in `defis/` is the reference, not `docs/spec.md` and not memory.
- Bonus items are listed separately from mandatory ones.
- Never mark a défi done if a mandatory line is `partiel` or `manquant`.
