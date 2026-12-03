# HANDOFF

## Live URLs
- **Production:** TBD (needs `wrangler login`, then `wrangler d1 create inventaire` and the real `database_id` in `wrangler.jsonc`)
- **Repository:** https://github.com/Rayane0001/nuit-info-2026

## Current State
- Concept « Inventaire avant oubli » locked in `docs/spec.md` (rev 18:00).
- Playable end to end locally: corridor, ledger on D1, ending with registry, `/mcp`, `/hasards`, themed 404. `/recolement` in review, `/boutique` waits for the Decathlon JSON (`docs/defis/decathlon.json`).
- Data test is red until every `source: "TODO"` in `src/data/collection.json` has a real URL.

## Active Branches & Ownership
| Branch | Owner | Scope | Status |
|---|---|---|---|
| `main` | Shared | Production deploys only | Scaffold |
| `feat/corridor` | Rayane | National core + défis so far | Active |

## Code Map
- `src/data/collection.json` → `src/lib/collection.ts`: every exhibit, memory, plaque, bluff card (one source of truth for site, MCP, tests).
- `src/lib/ledger.ts`: counts, shares, pari-mutuel cotes, journal hash chain. `src/lib/clock.ts`: the erasing rule (never takes a staked memory).
- `src/lib/visit.svelte.ts`: one visit's state; `src/routes/+page.svelte` wires the corridor components in `src/lib/components/`.
- `src/lib/server/db.ts`: D1 access + rate limits; `migrations/`: schema.
- API: `/api/billets`, `/api/mises`, `/api/bluff`, `/api/registre`; MCP: `src/lib/server/mcp.ts` at `/mcp`.
- Rooms: `/hasards` (CGI), `/recolement` (BGH), `/boutique` (Decathlon).
- Tests: `src/**/*.test.ts` (Vitest), `e2e/` (Playwright jury path + MCP attacks), `.claude/skills/greenskill/scripts/*.test.mjs`.

## Next Priorities
1. `wrangler login` → create D1, deploy from `main`, put the URL in README.
2. Fill the TODO sources; register the 5 défis.
3. Boutique Caméléon once the JSON is in `docs/defis/`.
