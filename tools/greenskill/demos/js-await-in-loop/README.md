Règle `js.await-in-loop` — ressource : réseau/latence (I/O HTTP locale).
Anti-motif : `await` séquentiel sur N fetches indépendants ; correctif : `Promise.all`.
Les deux versions frappent le même serveur `node:http` (127.0.0.1, port éphémère, latence fixe 6 ms, N=40) ; stdout identique.
Mesure préliminaire (`/usr/bin/time -f "%e s %M KB"`) : before 0.38 s 90704 KB ; after 0.12 s 94984 KB.
Bench officiel plus tard via `gs bench --manifest demo.json`.
Métrique principale : **temps mur** (`gs bench --manifest demo.json --primary wallMs`). Le coût de cet anti-motif est la latence réseau cumulée : le processus attend, il ne calcule pas, donc le CPU ne reflète pas le gain.
