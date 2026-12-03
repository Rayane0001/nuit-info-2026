Règle `c.strlen-in-loop-condition` — ressource : CPU (parcours O(n²)).
Anti-motif : `strlen(s)` dans la condition du `for` ; correctif : appeler `strlen` une fois.
`-O0` : before 0.26 s 1800 KB / after 0.00 s 1872 KB ; `-O2` : before et after ≈ 0.00 s — gcc hisse `strlen` si `s` n’est pas modifié (écart effacé).
Stdout identique ; le `demo.json` benche les binaires `-O0`.
Bench officiel plus tard via `gs bench --manifest demo.json`.
