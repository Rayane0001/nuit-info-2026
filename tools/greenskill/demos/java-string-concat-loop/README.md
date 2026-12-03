Règle `java.string-concat-loop` — ressource : CPU/mémoire (allocations de `String`).
Anti-motif : `result = result + …` en boucle ; correctif : `StringBuilder`.
Charge : 60 000 concaténations ; stdout identique (longueur + checksum).
Mesure préliminaire (`/usr/bin/time -f "%e s %M KB"`) : before 0.26 s 305484 KB ; after 0.02 s 39412 KB.
Bench officiel plus tard via `gs bench --manifest demo.json`.
