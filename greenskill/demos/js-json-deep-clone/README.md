Règle `js.json-deep-clone` — ressource : CPU/mémoire (sérialisation inutile).
Anti-motif : `JSON.parse(JSON.stringify(x))` ; correctif : deep clone récursif plain (ici plus rapide que `structuredClone` sur cet arbre).
Arbre profondeur 5 / largeur 5, 40 clones ; stdout JSON identique.
Mesure préliminaire (`/usr/bin/time -f "%e s %M KB"`) : before 0.13 s 62036 KB ; after 0.05 s 74440 KB.
Bench officiel plus tard via `gs bench --manifest demo.json`.
