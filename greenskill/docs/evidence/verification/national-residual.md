# Six national findings left uncorrected: verification (e5e31e3)

Method: I read each finding's code and its callers in an `e5e31e3` export. For the three cases where growth was plausible, I measured the real modules (`bench/residual-bench.mjs`, raw data in `residual-results.json`, 31 runs, Node v26.13.0, i5-1135G7, 2026-12-03).

Reproduce:
```
cd bench && node --import ./register.mjs residual-bench.mjs --root <e5e31e3 tree with node_modules> --runs 31 --out ../residual-results.json
```

| Finding | Real size and growth | How often it runs | Verdict |
|---|---|---|---|
| `journal.ts:9` `readJournal` (sql.unbounded-select) | **Grows linearly with journal entries and is not bounded.** `appendJournal` checks only the *format* of `mise_ref`, not that the mise exists. The only throttle is `RL_MISES`, 90 writes/min per IP, so about 10 000 entries in under 2 h from one client. Measured: 20 entries → 5.7 KB, 0.3 ms chain check in the client; 1 000 → 288 KB, 8.9 ms; 10 000 → 2.9 MB, server 18 ms, client `firstBroken` 91 ms. | Every `GET` and `POST /api/registre` (each Récolement visit and each decision). | **No code fix needed at realistic volume; the wording must change.** The page verifies the whole chain, so it does need every row. But "chaque ligne est nécessaire" hides the unbounded growth. Suggested follow-ups (not GreenSkill fixes): check that `mise_ref` refers to an existing mise (1 primary-key read), or have the server keep a chain checkpoint and send the last N entries. That second option changes the feature (verification would move off the client), so the team decides. No patch. |
| `db.ts:49` `counts` (sql.unbounded-select, `totals`) | Bounded: primary key `(memory_id, source)`, `placeMise` accepts only `memoryIds` (7, from `collection.json`), and a CHECK limits `source` to 2 values → **≤ 14 rows**. Does not grow with visits. | Every `GET`/`POST /api/mises`, including the ending screen's 5 s poll. | **Justified.** |
| `clock.ts:27` `alive.splice(alive.indexOf(id), 1)` (js.find-in-loop) | The loop bound is `floor(age of ticket / 6 s)`, which grows with time, but the loop `break`s once `nextToErase` returns null, which happens after at most 7 removals. Measured: 4 removals with no jetons and 6 with 3 jetons on one memory, at every age. **0.68–0.78 µs/call (no jetons) and 1.08–1.28 µs/call (3 jetons), from 1 min to 100 years.** It doesn't loop over mises. | `aliveAfter`, called on every MCP call (`mcp.ts:22`). | **Justified.** |
| `clock.test.ts:8` (js.find-in-loop) | Test helper over a fixed 7-item array. | Tests only. | **Justified.** The rule could skip or downgrade `*.test.*` files. |
| `Memories.svelte:34` `visit.alive.includes(m.id)` (js.find-in-loop) | 7 memories × ≤ 7 alive = ≤ 49 comparisons. Fixed by the collection. | Each time `visit.alive` changes: at most one clock tick every 6 s, plus « rien ne va plus ». | **Justified.** |
| `catalogue.ts:6` regex in `map` (js.regex-in-loop) | 2 files → 2 regex evaluations, about 1 µs each. | **Once per module load**, not once in total: at build/prerender **and at each Worker isolate start** that serves `/api/boutique`. The load cost is dominated by the 370 KB of Decathlon JSON: `JSON.parse` 0.26 + 0.40 ms, `normalize` 0.04 + 0.02 ms (Node; in the Worker, Vite inlines the JSON as a module, so this is an approximation). | **Justified (the regex is negligible); the wording must change.** |

## Required wording changes in `greenskill/docs/rapport.md`
- **l.112** « réel → corrigé et mesuré » → « réel → correctif proposé (patch, `src/` non modifié) et mesuré ».
- **l.113** add: « Le journal croît sans borne avec chaque décision (format de `mise_ref` seul vérifié, 90 écritures/min/IP) : mesuré 288 Ko et 9 ms de vérification client pour 1 000 écritures, 2,9 Mo et 91 ms pour 10 000. Lecture complète conservée car la page vérifie toute la chaîne ; suite proposée : refuser une `mise_ref` inexistante. »
- **l.114** add: « borne imposée par la clé primaire `(memory_id, source)`, la validation de `placeMise` et le CHECK sur `source` ».
- **l.115** add: « la boucle est bornée par l'âge du billet (`floor(âge / 6 s)`) mais s'arrête après ≤ 7 retraits : mesuré constant, ≈ 1 µs par appel, de 1 min à 100 ans ».
- **l.117** add the frequency: « à chaque changement de `visit.alive` (au plus un tick toutes les 6 s) ».
- **l.118** « Exécuté une seule fois, au chargement du module » → « Exécuté à chaque chargement du module (build/prérendu et démarrage de chaque isolat Worker qui sert `/api/boutique`) : 2 évaluations (≈ 1 µs) ; le coût du chargement vient surtout des 370 Ko de JSON (≈ 0,7 ms sous Node) ».
