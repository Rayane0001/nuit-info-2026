# HANDOFF

## Live URLs
- **Production:** TBD (needs `wrangler login`, then `wrangler d1 create inventaire` and the real `database_id` in `wrangler.jsonc`)
- **Repository:** https://github.com/Rayane0001/nuit-info-2026

## Current State
- Concept « Inventaire avant oubli » locked in `docs/spec.md` (rev 18:00).
- Playable end to end locally: « La rotonde » (3D inventory: place 8 objects on the timeline wall), ledger on D1, ending with registry, `/mcp`, `/hasards`, themed 404. `/recolement`, `/boutique` (Decathlon data in `src/data/decathlon/`).

## Active Branches & Ownership
| Branch | Owner | Scope | Status |
|---|---|---|---|
| `main` | Shared | Production deploys only | Full app, not deployed (offline for now) |
| `feat/corridor` | Rayane | National core + 5 défis | Merged |

## Code Map
- `src/data/collection.json` → `src/lib/collection.ts`: every exhibit, memory, plaque, bluff card (one source of truth for site, MCP, tests).
- `src/lib/ledger.ts`: counts, shares, pari-mutuel cotes, journal hash chain. `src/lib/clock.ts`: the erasing rule (never takes a staked memory).
- `src/lib/visit.svelte.ts`: one visit's state (results, alive, jetons); `src/routes/+page.svelte` wires the room components in `src/lib/components/`.
- The game: `src/lib/inventory.ts` (deal, fits, insert, ROUND, CARD_MS); `src/lib/components/Inventory.svelte` holds all game state and `place(gap)`; `src/lib/gallery3d.ts` (plain Three.js, `createGallery(canvas, { onGap })` → `update(state)`, `dispose()`) only renders it, lazy-loaded by `src/lib/components/Gallery3D.svelte` (off under reduced motion or without WebGL2; the « Registre écrit » DOM board is the accessible path).
- `src/lib/server/db.ts`: D1 access + rate limits; `migrations/`: schema.
- API: `/api/billets`, `/api/mises`, `/api/bluff`, `/api/registre`; MCP: `src/lib/server/mcp.ts` at `/mcp`.
- Rooms: `/hasards` (CGI), `/recolement` (BGH), `/boutique` (Decathlon: `src/lib/boutique.ts` normalize + layout, `src/lib/server/catalogue.ts` loads every JSON).
- Tests: `src/**/*.test.ts` (Vitest), `e2e/` (Playwright: `jury` plays the inventory, idle judge, keyboard-only; `gallery` checks the 3D canvas; MCP attacks), `.claude/skills/greenskill/scripts/*.test.mjs`.

## Next Priorities
1. `wrangler login` → create D1, deploy from `main`, put the URL in README.
2. Register the 5 défis; teammate handles in README.
