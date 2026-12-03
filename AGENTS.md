# Nuit de l'Info 2026 — Agent & Team Instructions

Goal: **win 1st place nationally**, plus the **5 partner défis** locked in `docs/spec.md` §3 (owner decision 17:10), all sharing one system. Never bolt on unrelated widgets that dilute the national experience.

- Subject, chosen défis, art direction, architecture, anti-scope and decisions: `docs/spec.md` (locked after the 16:39 reveal).
- Idea search method (16:39–17:05): `brainstorm.md`.
- Live URLs, current state, active branches and code map: `HANDOFF.md`.
- Read only the files/sections your task touches.
- Reply in English, short. All user-facing app copy in **French** unless a défi explicitly requires otherwise.
- No subagents unless the owner asks for them.

## Winning 1st Nationally (Craft & Anti-Slop)
- **No generic AI UI:** never ship default SaaS dashboards, bland card grids, purple/blue AI gradients, or filler copy. Follow the art direction and tone locked in `docs/spec.md`.
- **10-second hook, 90-second complete arc:** national judges screen ~900 entries in under a minute. The landing view must be unmistakable without a wall of text, leading smoothly into a complete interactive journey with a memorable ending.
- **Association fidelity:** weave real facts, numbers, and voice from the national subject's association (`docs/spec.md`) into the experience—never invent fake stats.
- **Zero-friction UX:** responsive on desktop and mobile, fast initial load, keyboard usable, visible focus, alt text, sufficient contrast, and an obvious mute toggle if audio is used.

## Hard Constraints (Competition Rules)
- Public repo under **GNU GPL-3.0** (`LICENSE` at root). Never commit secrets, API keys, `.env`, or personal info; personal info never goes to external services.
- **Free-of-rights resources only.** Self-host fonts/assets where possible and credit every external asset (font, image, icon, sound, data) in `CREDITS.md` (author, license, source URL) as soon as you add it.
- **Défi deliverables:** re-read every chosen défi's exact *"éléments attendus"* before marking it done. `README.md` must map every défi directly to where the jury sees it in the app; update it whenever that feature changes.

## Git, Teamwork & Deploys
- Multiple teammates and agents work in parallel: **never force-push**, never rewrite history, never squash away other authors' commits; rename, move or remove shared files only when the task requires it.
- Every contributor commits with their own git identity on a dedicated branch (`feat/<name>` or `defi/<name>`). Merge to `main` only after the jury-path test passes. Update `HANDOFF.md` when landing major milestones or changing shared structure.
- **No `Co-Authored-By` or other AI attribution lines** in commit messages or PR descriptions.
- **Only `main` deploys**, and hosts cap deploys per day: batch merges/pushes to `main`, never push to `main` in a loop.
- **Hard schedule:**
  - `17:20`: `docs/spec.md` locked; deploy first live URL immediately.
  - `21:30`: core national journey playable end-to-end; final défi choices locked.
  - `02:00`: **no new features** (polish, art direction, content, mobile, performance, accessibility only).
  - `05:00`: **code freeze** (blocking fixes, `README.md`, `CREDITS.md`, and final submissions only).
  - `07:00`: all deliverables submitted and verified on mobile 4G.
  - `08:01`: **never deploy again.**

## Tests & Verification
- All automated tests run **offline in under 60 seconds**.
- The **jury-path test** (home → full national journey → each chosen défi's entry point → mobile viewport → zero console/uncaught errors) runs before every merge to `main`.

## Engineering Rules
- Your job is the best possible result, not obedience: when a request would make the result worse, say why and propose better. Do it our way if we insist.
- Make the smallest change that fully solves the task: reuse what the codebase already has, add nothing nobody asked for, leave code you did not have to touch as it is.
- Write the fewest lines that stay correct and readable. Comment only the why the code cannot show.
- A source or Markdown file over 500 lines is too big: split it before adding to it. Exempt: data, generated code, or a file with a `size-exempt: <reason>` comment in its first 5 lines.
- Fail loudly: no silent fallback, no default that hides a failure.
- A behaviour change that could break later comes with a test that fails without it. Change a failing test only when the test itself is wrong.
