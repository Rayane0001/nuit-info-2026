# Mémoire du scanner sur un grand arbre

Le générateur a créé 3 000 modules répartis dans 30 répertoires, totalisant 98 028 840 octets lus et 30 constats. L’arbre est généré hors dépôt. La référence `a30d4a8` conservait tous les textes décodés dans le parcours avant de les analyser. La variante de mesure remplace cette accumulation par un rappel synchrone qui reçoit chaque source dès son décodage. Une fois le fichier analysé, le scanner conserve ses constats et les compteurs.

La première mesure directe de `gs scan` sur la référence a donné **251 188 Kio** de RSS maximum avec GNU time. Le benchmark compare cette référence à une copie qui contient uniquement le changement de parcours. Les changements de règles sont exclus de ce benchmark. Les deux commandes lisent le même arbre dans le même ordre. La sortie SARIF fournit un JSON stable pour la porte d’équivalence des commandes. Le JSON complet du scan a aussi été comparé sur les deux versions de mesure et sur la version finale, en neutralisant la durée et les deux compteurs de taille qui en dépendent. Les 30 constats, leur ordre et tous les autres champs sont identiques. Une cible explicite manquante après un répertoire valide donne toujours le code 1, une erreur ENOENT et une sortie standard vide.

| Métrique | Médiane avant [IQR] | Médiane après [IQR] | p |
| --- | ---: | ---: | ---: |
| RSS maximum (Kio) | 250 668 [652] | 140 828 [162] | 0,00217 |
| CPU (ms) | 6 220 [460] | 5 920 [215] | 0,0842 |
| Temps écoulé (ms) | 6 051,19 [469,08] | 5 814,35 [220,70] | 0,201 |

Verdict **`improved`**, sur le RSS maximum comme métrique principale. La médiane RSS baisse de **43,8 %**, soit 109 840 Kio. Les écarts CPU et temps écoulé ne sont pas significatifs. Mesures par processus neuf sous Node 26.13.0, sept échantillons par version et un échauffement. [JSON brut](bench-memory.json)

## Reproduction

Le benchmark brut utilise une copie « après » contenant seulement les deux changements de parcours. Pour la recréer, extraire deux copies de `a30d4a8` et recopier uniquement `lib/walk.mjs` et `lib/scan.mjs` de la version finale dans la seconde copie.

```sh
evidence=greenskill/docs/evidence/perf/memory
scratch=$(mktemp -d)
mkdir -p "$scratch/old" "$scratch/stream"
git archive a30d4a8 greenskill/skill | tar -x -C "$scratch/old"
git archive a30d4a8 greenskill/skill | tar -x -C "$scratch/stream"
cp greenskill/skill/scripts/lib/walk.mjs greenskill/skill/scripts/lib/scan.mjs \
  "$scratch/stream/greenskill/skill/scripts/lib/"
node "$evidence/generate.mjs" "$scratch/tree"
before=$(node -e 'console.log(JSON.stringify([process.execPath,process.argv[1],"scan",".","--root",process.argv[2],"--format","sarif"]))' "$scratch/old/greenskill/skill/scripts/gs.mjs" "$scratch/tree")
after=$(node -e 'console.log(JSON.stringify([process.execPath,process.argv[1],"scan",".","--root",process.argv[2],"--format","sarif"]))' "$scratch/stream/greenskill/skill/scripts/gs.mjs" "$scratch/tree")
node greenskill/skill/scripts/gs.mjs bench --cmd-before "$before" --cmd-after "$after" \
  --runs 7 --warmup 1 --primary maxRssKb --out "$scratch/bench-memory.json"
```
