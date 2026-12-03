Règle `py.query-in-loop` — ressource : DB/I/O (requêtes bavardes).
Anti-motif : un `SELECT` par id ; correctif : un seul `SELECT … ORDER BY id` quand toutes les lignes sont nécessaires.
sqlite3 en mémoire, 100 000 lignes ; stdout identique.
Mesure préliminaire (`/usr/bin/time -f "%e s %M KB"`) : before 0.30 s 32328 KB ; after 0.14 s 32392 KB.
Bench officiel plus tard via `gs bench --manifest demo.json`.
Tri honnête : `gs scan` signale aussi `sql.unbounded-select` sur `after.py:18` ; c'est voulu (le programme a besoin des 100 000 lignes), donc justifié et non corrigé.
