Règle `py.list-membership-loop` — ressource : CPU (recherche linéaire répétée).
Anti-motif : `x in list` dans une boucle ; correctif : convertir en `set` une fois.
Charge : haystack 25 000, 8 000 aiguilles ; stdout identique.
Mesure préliminaire (`/usr/bin/time -f "%e s %M KB"`) : before 0.50 s 11164 KB ; after 0.01 s 13800 KB.
Bench officiel plus tard via `gs bench --manifest demo.json`.
