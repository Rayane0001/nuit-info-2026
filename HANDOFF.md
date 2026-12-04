# HANDOFF

## Live URLs
- **Production:** TBD (needs `wrangler login`, then `wrangler d1 create inventaire` and the real `database_id` in `wrangler.jsonc`)
- **Repository:** https://github.com/Rayane0001/nuit-info-2026

## Current State
- Concept « Inventaire avant oubli » locked in `docs/spec.md` (rev 18:00).
- Playable end to end locally: the whole home page is one walkable 3D museum entered after the trailer (carry 8 objects to the timeline wall, cross the line, stake jetons in the 2046 corridor), ledger on D1, ending with registry, `/mcp`, `/hasards`, themed 404. `/recolement`, `/boutique` (Decathlon data in `src/data/decathlon/`).
- GreenSkill (Salvia): `/greenskill-analyser`, self-contained in `greenskill/` (start at `greenskill/README.md`; jury: `greenskill/docs/rapport.md`). Resume: `cd greenskill && npm test` (118 + 9, Node 20/22/26), `node greenskill/tools/redact-evidence.mjs --check` before committing evidence. Open: national patch (`greenskill/docs/evidence/national/`) proposed, not applied to `src/` (museum owners decide); Go/PHP/Rust/C++ static only; FP precision measured on 8 fixture pairs written with the fix; skill token use n=2.

## Active Branches & Ownership
| Branch | Owner | Scope | Status |
|---|---|---|---|
| `main` | Shared | Production deploys only | Full app, not deployed (offline for now) |
| `feat/corridor` | Rayane | National core + 5 défis | Merged |
| `dev` | Mirac | CGI casino room, linked to the museum (`feat/corridor` merged in) | To merge into `main` after the jury-path test |
| `defi/greenskill` (from `gs/integration`) | GreenSkill workers | `greenskill/`, `.claude/skills/greenskill-analyser`, CI `greenskill.yml` | Local; supervisor fast-forwards; not merged to `main` |

## Code Map
- `src/data/collection.json` → `src/lib/collection.ts`: every exhibit, memory, plaque, bluff card (one source of truth for site, MCP, tests).
- `src/lib/ledger.ts`: counts, shares, pari-mutuel cotes, journal hash chain. `src/lib/clock.ts`: the erasing rule (never takes a staked memory).
- `src/lib/visit.svelte.ts`: one visit's state (results, alive, jetons; a finished visit is kept in `sessionStorage` so every side room leads back to the ticket); `src/routes/+page.svelte` = trailer, then `src/lib/world/World.svelte`.
- The world (`src/lib/world/`): `plan.ts` floor plan without 3D (walls, furniture collisions, reach, routes; tested), `inventaire.svelte.ts` the inventory round (deal, ink, place), `World.svelte` page logic + HUD (no header: one visit panel with the objective, floating tools, signposts, cartel reading, ticket sheet over the world) + « Registre » drawer (the accessible path, and the whole game without WebGL2), `Souvenirs.svelte` jetons tray. 3D, lazy-loaded and warmed behind the trailer: `world3d.ts` frames, slots, memories on easels, camera (intro shot, follow; turns west to face the doors and east in the corridor, a held key keeps its direction through the turn), click-to-walk; `visiteur.ts` the articulated visitor and its walk cycle; `guide.ts` floor arrows to the next goal + beacons over what can be used; `decor.ts` walls, doors, floor signs, line, lights, clean ink edges; `ornements.ts` marble, plaster walls with moulded panels (`wall`), panelling, benches, palms, floor plaques, corridor runner, light pools; `textures.ts` cartels and signs on canvas. Reuses `#lib/casino/commande.ts` and `Manette.svelte`. `src/lib/inventory.ts` keeps the pure rules (deal, fits, insert, ROUND, CARD_MS).
- `src/lib/server/db.ts`: D1 access + rate limits; `migrations/`: schema.
- API: `/api/billets`, `/api/mises`, `/api/bluff`, `/api/dates`, `/api/registre`; MCP: `src/lib/server/mcp.ts` at `/mcp`.
- Rooms: `/hasards` (CGI, bluff table), `/hasards/dates` (CGI, roulette « Faites vos dates »: `src/lib/roulette.ts` engine, `src/lib/components/Tapis.svelte` mat, `src/data/dates.json` wording + recorded AI answers, `/api/dates` live AI with labelled replay), `/casino` (CGI, the « Salle des hasards heureux » door of the ending; walkable 3D room, first person / third person / overview; four real games played straight from the keyboard or an action bar, then a duel against the Gardien that buys a memory of 2046 back: `rachat.ts` the memory at stake, shown on the museum ticket; the room stamps the passport after one coup. Pure rules, no 3D: `roue.ts` roulette 0–36, `rouleaux.ts` slot strip + paytable, `course.ts` animals + odds, `blackjack.ts` cards, bank, basic-strategy advice, Gardien. State: `partie.svelte.ts` (pile 100 → 500, stake, win tiers, streak, counter climb). UI: `Jeu{Roulette,Machine,Course,Blackjack}.svelte` one status line + one button bar each, `Mise.svelte`, `Regles.svelte` rules pop-up (`R`), `touches.ts` shortcuts that leave focused buttons alone, `Compteur.svelte`, `Fete.svelte` win banner, `Accueil.svelte` start card, `salle.css`. 3D: `plan.ts` floor plan without 3D (collisions, reach, walking, routes, camera seats), `commande.ts` keyboard + mouse look, `Manette.svelte` touch stick, `vues.ts` the three cameras, `matiere.ts` palette + materials, `meubles.ts` the four tables with clickable parts, `symboles.ts` slot symbols drawn on canvas, `cartes.ts` playing cards, `decor.ts` room + signs, `ambiance.ts` look only + the Gardien's desk, `tables.ts` table animations, `salle.ts` pawn + AI orb + jetons, `Scene.svelte` plain three.js renderer + bloom (under 42 fps it gives up the mirror and dust, then the bloom, then the pixel ratio); 3D lazy-loaded), `/recolement` (BGH), `/boutique` (Decathlon: `src/lib/boutique.ts` normalize + layout, `src/lib/server/catalogue.ts` loads every JSON).
- Tests: `src/**/*.test.ts` (Vitest), `e2e/` (Playwright: `jury` plays the inventory through the Registre drawer and walks the pawn over the line, idle judge (without WebGL), keyboard-only; `gallery` checks the 3D world is non-blank; `casino` walks the 3D room, plays its four games and beats the Gardien; `dates` plays the roulette; MCP attacks), GreenSkill: `cd greenskill && npm test` (skill + demos + packaged zip; `npm run test:skill` runs `node --test .claude/skills/greenskill-analyser/scripts/test/*.test.mjs` via the symlink; pass test files or globs, a bare directory fails on Node 22).

## Next Priorities
1. `wrangler login` → create D1, deploy from `main`, put the URL in README.
2. Register the 5 défis; teammate handles in README.
