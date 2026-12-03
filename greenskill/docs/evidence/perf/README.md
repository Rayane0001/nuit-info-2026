# Coût de l’analyse GreenSkill

Version de référence : `8e2d81523c9cc767b957a19d2f293d650f6dd04a`. Le corpus du musée provient de `e5e31e3`. Les démos proviennent de la version de référence.

## Coût avant

Les coûts ci-dessous comptent les parcours du texte masqué par le lexer et les recherches dans les tables, sous réserve du coût des expressions régulières de reconnaissance. Soit **N** la longueur du fichier, **L** le nombre de plages de boucle, **P** le nombre de paires de délimiteurs, **T** le nombre de jetons, **A** le nombre de sites `await`, **H** le nombre de déclarations de fonctions candidates et **F** le nombre d’appels `find/includes/indexOf`. Les références de lignes « avant » désignent le commit de référence.

- **Boucles.** `lib/scan.mjs:110` filtre les **L** plages à chaque recherche. Les deux règles font cette recherche pour tous leurs candidats, soit O((A + F) × L), avec une recherche supplémentaire par résultat à la ligne 133. Les offsets des lignes, le lexing et le calcul des plages étaient déjà mutualisés.
- **`js.await-in-loop`.** Aux lignes 100–124 de `rules/js.mjs`, chaque site admissible parcourt le préfixe et le corps de sa boucle. Pour un corps de longueur Bₐ et qₐ arguments, les tests d’affectation coûtent O((1 + qₐ) × Bₐ). La recherche d’une affectation par déstructuration parcourt aussi les **P** paires et inspecte les cibles candidates. Pour chaque appel local qui passe ces filtres, les lignes 29–69 repassent sur tout le fichier pour trouver la déclaration et, pour `this`, pour retrouver la classe. Cela représente O(N) caractères par appel, plus O(Hₐ × P) pour la portée des **Hₐ** déclarations homonymes candidates. Les lignes 72–96 rescannent le corps de l’auxiliaire à chaque appel, y compris si plusieurs appels invoquent le même auxiliaire. Pour un corps de taille Sₕ, Dₕ déclarations locales et Wₕ écritures candidates, cette partie coûte O(Sₕ + Dₕ × P + Wₕ × Dₕ) au pire. Les termes propres aux appels s’additionnent sur les sites admissibles. Avec A, H et P proportionnels à N, des déclarations et corps de taille bornée et un seul homonyme par appel, les parcours répétés sont déjà quadratiques.
- **`js.find-in-loop`.** Aux lignes 172–191 de `rules/js.mjs`, par candidat dans une boucle, la règle inspecte la tranche du début de la boucle au site (longueur B𝒻). Elle peut ensuite scanner le préfixe complet du fichier jusqu’à la boucle pour les déclarations, filtrer les **T** jetons et rescanner les **N** caractères pour les mutations d’un petit tableau. Le pire coût usuel est O(N + Σ𝒻(L + B𝒻 + N + T)), même pour des petites boucles indépendantes.

## Coût après

- **Boucles.** L’arbre de segments de `lib/scan.mjs` indexe les plages en O(L log L), utilise O(L) mémoire et retrouve en O(log L) la dernière plage dans l’ordre original. Cela conserve la priorité même lorsque deux plages se chevauchent.
- **`await`.** Les déclarations sont indexées par nom et portée. Les événements de blocs et les paires candidates sont triés une fois en O(P log P). Pour les entrées de mesure, les parcours des déclarations sont linéaires en N. Un appel inspecte seulement les paires dont l’ouverture se trouve dans sa boucle, après une recherche O(log P), puis remonte au plus la profondeur lexicale d avec des recherches O(log P) par niveau. Le résumé d’effets de bord est calculé une fois par déclaration atteinte. Sa partie de portée passe de O(Dₕ × P) à O(Dₕ log P). Les vérifications locales au corps de boucle et les tests de liaison restent nécessaires. Des appels nombreux dans une même très grande boucle peuvent donc encore répéter du travail sur son corps.
- **`find`.** Déclarations de tableaux et mutations sont indexées en un seul passage chacune. Par candidat, la recherche d’une déclaration précédente coûte O(log K), où K est le nombre de déclarations du nom. Les jetons sont recherchés par offset en O(log T), puis seuls ceux du tableau sont inspectés. Le test de liaison entre le début de la boucle et le site reste inchangé. Pour les petits tableaux et les corps de taille bornée du générateur, les deux charges passent du régime quadratique à un régime dominé par la construction et les recherches logarithmiques des index.

## Protocole reproductible

Les modules `before.mjs` et `after.mjs` retournent l’intégralité du tableau des constats. GreenSkill vérifie leur égalité par empreinte. `verify.mjs` compare aussi le JSON intégral des deux CLI, après avoir fixé la durée à zéro et recalculé les deux compteurs dépendant de la longueur JSON. Les données synthétiques sont générées hors dépôt. Les répertoires inscrits dans les JSON bruts correspondent à l’environnement d’exécution.

```sh
evidence=greenskill/docs/evidence/perf
scratch=$(mktemp -d)
mkdir -p "$scratch/old" "$scratch/representative"
git archive 8e2d815 greenskill/skill | tar -x -C "$scratch/old"
git archive e5e31e3 src | tar -x -C "$scratch/representative"
git archive 8e2d815 greenskill/demos | tar -x -C "$scratch/representative"
for n in 250 500 1000 2000; do
  node "$evidence/generate.mjs" "$scratch/synthetic-$n" "$n"
done
node "$evidence/verify.mjs" "$scratch/old" "$scratch/representative" src greenskill/demos
node "$evidence/verify.mjs" "$scratch/old" "$scratch/synthetic-2000" .
node greenskill/skill/scripts/gs.mjs bench \
  --before "$evidence/before.mjs" --after "$evidence/after.mjs" \
  --input "{\"baseline\":\"$scratch/old\",\"root\":\"$scratch/synthetic-2000\",\"paths\":[\".\"]}" \
  --runs 9 --warmup 1 --out "$scratch/bench-synthetic-2000.json"
node --test greenskill/skill/scripts/test/*.test.mjs
```

Le corpus représentatif utilise 21 répétitions par version et 3 échauffements. Les corpus synthétiques utilisent 9 répétitions par version et 1 échauffement. Chaque échantillon démarre un processus neuf. Le temps écoulé inclut ce démarrage. CPU et RSS couvrent la durée de vie du processus enfant. Le test de Mann–Whitney et les seuils de GreenSkill s’appliquent aux mesures de chaque corpus. Le RSS désigne le pic mémoire du processus.

## Résultats

Chaque cellule donne la médiane [IQR] avant → après, puis la p-valeur. Le verdict utilise CPU comme métrique principale.

| Corpus | Taille | Temps écoulé (ms) | CPU (ms) | RSS max (Kio) | Verdict |
| --- | ---: | --- | --- | --- | --- |
| [representative](bench-representative.json) | Musée + démos | 90,74 [4,87] → 90,35 [2,42] (p=0.481) | 120 [10] → 120 [0] (p=0.362) | 72 096 [376] → 72 164 [744] (p=0.521) | `no-gain` |
| [synthetic-250](bench-synthetic-250.json) | 421 394 o | 300,16 [19,81] → 147,02 [14,96] (p=0.000412) | 370 [20] → 180 [20] (p=0.000379) | 90 636 [460] → 88 460 [500] (p=0.000412) | `improved` |
| [synthetic-500](bench-synthetic-500.json) | 843 644 o | 726,59 [28,28] → 273,99 [6,51] (p=0.000412) | 830 [40] → 340 [10] (p=0.000387) | 122 476 [1 204] → 112 480 [756] (p=0.000412) | `improved` |
| [synthetic-1000](bench-synthetic-1000.json) | 1 689 644 o | 1 752,6 [94,23] → 448,52 [17,8] (p=0.000412) | 1 900 [90] → 530 [10] (p=0.000396) | 171 184 [4 220] → 158 896 [280] (p=0.000412) | `improved` |
| [synthetic-2000](bench-synthetic-2000.json) | 3 383 644 o | 5 936,48 [840,08] → 871,34 [60,64] (p=0.000412) | 6 180 [860] → 1 030 [70] (p=0.000401) | 255 432 [2 636] → 226 404 [1 260] (p=0.000412) | `improved` |

Les quatre tailles synthétiques donnent un verdict `improved`. De 421 394 à 3 383 644 octets, la taille est multipliée par 8,0. Le temps écoulé médian est multiplié par 19,8 avant et 5,9 après. Sur la plus grande taille, le temps écoulé médian baisse de 85,3 % et le CPU médian de 83,3 %. Le corpus représentatif donne `no-gain`, avec des médianes CPU identiques. Les mesures synthétiques caractérisent ces charges et cette machine.

Le garde-fou compte les parcours et les lectures. Sur la référence, il détecte 192 parcours de la table des paires et 8 192 lectures de jetons pour 64 recherches. Les limites sont respectivement deux parcours par fichier et 20 lectures par recherche, indépendamment de la vitesse de la machine.

La suite explicite Node 26.13.0 réussit ses 94 tests en 8,37 s. Le test ciblé échoue sur la référence. SHA-256 des cinq JSON normalisés, égaux entre les deux CLI :

```text
representative 5d7db9ca4ab22f86eadd6626b41c4ea79e38557f8f531235ec5f9d23489b7baf
synthetic-250 d90d18f502a641ab32f5d7e83fdbfe63753961a1c13f0037a4d775b85cbb17ec
synthetic-500 6c3bad4bdc8a821bbe2a621b7e6ba22ef1263924a124ad14b26115c31e3b3fc0
synthetic-1000 0c066fcd0d65c9533109a9943bd55e4fe84150eb7415e24dc7a7f359c591a447
synthetic-2000 d96618715b0e2ded6664de117a253d5e61af2da4f332d0826de323edbc501893
```

Transaction GreenSkill `f714559b-1a83-452d-ae83-18ab75f6e205` sous le libellé `perf`. Les fichiers de code ont été sauvegardés par `gs tx begin`, la différence vérifiée par `gs tx diff` et la transaction conservée avec `gs tx commit` après équivalence et verdicts.
