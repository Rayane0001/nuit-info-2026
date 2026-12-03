Règle `cs.string-concat-loop` — ressource : CPU/mémoire (allocations de chaînes).
Anti-motif : `string +=` dans une boucle ; correctif : `StringBuilder`.
Charge : 70 000 concaténations ; stdout identique (longueur + checksum).
Mesure préliminaire (`/usr/bin/time -f "%e s %M KB"`, binaire Release) : before 0.39 s 35224 KB ; after 0.02 s 29964 KB.
Bench officiel plus tard via `gs bench --manifest demo.json`.
