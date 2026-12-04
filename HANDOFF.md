# HANDOFF

## Live URLs
- **Production:** TBD (needs `wrangler login`, then `wrangler d1 create inventaire` and the real `database_id` in `wrangler.jsonc`)
- **Repository:** https://github.com/Rayane0001/nuit-info-2026

## Current State
- Concept « Inventaire avant oubli » locked in `docs/spec.md` (rev 18:00).
- Playable end to end locally: corridor, ledger on D1, ending with registry, `/mcp`, `/hasards`, themed 404. `/recolement`, `/boutique` (Decathlon data in `src/data/decathlon/`).
- IA qu'à demander (Cyberg): `ia-qua-demander/` (start at its README): MCP at `/mcp` proposes only; the Cabinet cookie holder approves in `/cabinet` (no accounts: possession, not human presence); old `src/lib/server/mcp.ts` and `e2e/mcp.e2e.ts` replaced. Resume: `npx vitest --run` (55), `PLAYWRIGHT_PORT=<free port> npx playwright test` (28; wait ~70 s between runs, flood test exhausts the per-IP visit limit). **Deploy prerequisite:** `vars.ALLOWED_HOSTS` (`wrangler.jsonc`) defaults to `""` = loopback only and fails closed. Set the production hostname before deploying, or `/mcp` and the Cabinet API answer 403 « Hôte refusé » (museum routes unaffected).
- GreenSkill (Salvia): `/greenskill-analyser`, self-contained in `greenskill/` (start at `greenskill/README.md`; jury: `greenskill/docs/rapport.md`). Resume: `cd greenskill && npm test` (118 + 9, Node 20/22/26), `node greenskill/tools/redact-evidence.mjs --check` before committing evidence. Open: national patch (`greenskill/docs/evidence/national/`) proposed, not applied to `src/` (museum owners decide); Go/PHP/Rust/C++ static only; FP precision measured on 8 fixture pairs written with the fix; skill token use n=2.

## Active Branches & Ownership
| Branch | Owner | Scope | Status |
|---|---|---|---|
| `main` | Shared | Production deploys only | Full app, not deployed (offline for now) |
| `feat/corridor` | Rayane | National core + 5 défis | Merged |
| `defi/greenskill` (from `gs/integration`) | GreenSkill workers | `greenskill/`, `.claude/skills/greenskill-analyser`, CI `greenskill.yml` | Local; supervisor fast-forwards; not merged to `main` |

## Code Map
- `src/data/collection.json` → `src/lib/collection.ts`: every exhibit, memory, plaque, bluff card (one source of truth for site, MCP, tests).
- `src/lib/ledger.ts`: counts, shares, pari-mutuel cotes, journal hash chain. `src/lib/clock.ts`: the erasing rule (never takes a staked memory).
- `src/lib/visit.svelte.ts`: one visit's state; `src/routes/+page.svelte` wires the corridor components in `src/lib/components/`.
- `src/lib/server/db.ts`: D1 access + rate limits; `migrations/`: schema.
- API: `/api/billets`, `/api/mises`, `/api/bluff`, `/api/registre`; MCP: `ia-qua-demander/src/server/` at `/mcp`, Cabinet API `/api/cabinet`.
- Rooms: `/hasards` (CGI), `/recolement` (BGH), `/boutique` (Decathlon: `src/lib/boutique.ts` normalize + layout, `src/lib/server/catalogue.ts` loads every JSON).
- Tests: `src/**/*.test.ts` (Vitest), `e2e/` (Playwright jury path + MCP attacks), GreenSkill: `cd greenskill && npm test` (skill + demos + packaged zip; `npm run test:skill` runs `node --test .claude/skills/greenskill-analyser/scripts/test/*.test.mjs` via the symlink; pass test files or globs, a bare directory fails on Node 22).

## Next Priorities
1. `wrangler login` → create D1, deploy from `main`, put the URL in README.
2. Register the 5 défis; teammate handles in README.
