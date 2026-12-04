# GreenSkill — rapport pour le jury (défi Salvia)

Skill : [`greenskill/skill/`](../skill/SKILL.md) · invocation :
`/greenskill-analyser` ou « réduis la consommation de … » · mode d'emploi :
[`greenskill/docs/README.md`](README.md).

Règle du skill : **pas de gain mesuré, d'équivalence prouvée et de tests verts, pas de correctif
gardé.** Tous les chiffres ci-dessous viennent de fichiers JSON bruts versionnés ; aucun n'est
retapé à la main.

## 1. Le problème

Un assistant de code qui « optimise » sans mesurer produit des changements plausibles, parfois
plus lents, parfois faux. Les analyseurs verts existants signalent des motifs mais ne prouvent
pas le gain et ne savent pas si le motif compte vraiment pour la charge réelle.

## 2. L'approche : détecter par script, trier par Claude, décider par la mesure

1. **Détection hors contexte LLM.** `gs scan` (Node, zéro dépendance) lexe le code (commentaires
   et chaînes masqués), repère les boucles et applique 45 règles sur 12 langages. Lecture seule,
   jamais d'exécution du code cible, ne suit pas les liens symboliques hors de la racine.
2. **Tri sémantique par Claude.** Chaque constat reçoit un verdict : *réel*, *faux positif* ou
   *pas rentable*, avec la charge qui le justifie (ce qui grandit, combien).
3. **Correctif transactionnel.** `gs tx begin` sauvegarde les fichiers, Claude fait l'édition
   minimale, les tests du projet tournent (commande validée par l'utilisateur).
4. **Mesure protégée par l'équivalence.** `gs bench` : un processus neuf par essai, avant/après
   alternés, 15 essais + 3 de chauffe, médiane et IQR sur temps mur, CPU et RSS max. Si les
   sorties diffèrent, verdict `not-equivalent`. Amélioration seulement avec au moins 5 essais par
   côté, un test de Mann–Whitney *p* < 0,05, des IQR disjoints et un effet ≥ 3 %. Le banc exécute
   le code mesuré avec les droits de l'utilisateur : ce n'est pas un bac à sable, on ne mesure
   que du code autorisé.
5. **Décision.** `improved` → gardé ; `trade-off` (une autre ressource se dégrade de plus de 5 %)
   → présenté à l'utilisateur, gardé seulement s'il l'accepte ; sinon `gs tx rollback`.

### Architecture

```
SKILL.md (≈5 Ko, 4 modes)  ──►  reference/*.md, catalogue.md   (chargés à la demande)
scripts/gs.mjs scan|rules|langs ─ lib/{lexer,walk,scan,format} + rules/<langage>.mjs
               bench|tx|report ── lib/cli-measure ─ {bench,stats,tx,diff,energy,report}
                                                   energy-factors.json, prior-art.json
```

### Travaux antérieurs

[creedengo](https://github.com/green-code-initiative/creedengo-rules-specifications) (ex-ecoCode,
GPL-3.0) est la référence des règles d'éco-conception (plugins SonarQube). Nos règles indiquent
l'équivalent creedengo quand il existe : équivalents pour `cs.string-concat-loop` ↔ GCI75,
`py.concat-loop` ↔ GCI105, `py.query-in-loop` ↔ GCI72, `java.query-in-loop` ↔ GCI72 (JDBC) et
GCI1 (dépôts Spring) ; correspondances **partielles**, de portée différente, pour
`java.regex-in-loop` ↔ GCI77 (tout `Pattern.compile()` non statique), `sql.select-star` ↔ GCI74
et `sql.unbounded-select` ↔ GCI24 (SQL dans le code hôte, pas les fichiers `.sql`),
`js.full-lodash-import` ↔ GCI9 (nous ne visons que Lodash). Vérification :
[`evidence/verification/sources.md`](evidence/verification/sources.md). **Ce que GreenSkill ajoute :** aucune infrastructure (pas de
SonarQube, zéro dépendance), le tri par Claude selon la charge réelle, la correction elle-même,
la mesure protégée par l'équivalence, et le retour arrière automatique.

## 3. Preuves sur des démos contrôlées

Sept démos (`greenskill/demos/`), chacune avec un avant et un après qui produisent une
sortie identique. Commande : `gs bench --manifest <demo>/demo.json` (15 essais, 3 de chauffe) ;
commandes exactes, sorties et codes de retour dans
[`evidence/logs/bench-demos.txt`](evidence/logs/bench-demos.txt), JSON bruts dans
[`evidence/demos/`](evidence/demos/). Machine : Intel i5-1135G7, Linux 7.2,
Node 26.13, 2026-12-03. Valeurs : médiane [p25–p75] ; *p* = test de Mann–Whitney bilatéral sur la
métrique principale. Une amélioration exige *p* < 0,05, des IQR disjoints et un effet ≥ 3 %.
Le CPU est lu par GNU `time` au pas de 10 ms : une valeur 0 signifie « moins de 10 ms ». Métrique principale : CPU, sauf `js-await-in-loop`,
limité par la latence réseau et non par le calcul (`--primary wallMs`).

| Démo (règle) | Temps mur ms | CPU ms | RSS max Kio | *p* (principale) | Verdict |
|---|---|---|---|---|---|
| `cs-string-concat` (`cs.string-concat-loop`, exemple du sujet) | 403,8 [385,3–410,9] → 30,8 [30,1–31,6] | 390 [375–400] → 20 [20–20] | 35 284 → 29 632 | 6,7·10⁻⁷ | **improved** |
| `java-string-concat-loop` | 246,3 [245,1–250,5] → 21,6 [21,5–22,7] | 280 [275–280] → 30 [30–30] | 303 804 → 39 668 | 9,3·10⁻⁷ | **improved** |
| `py-sqlite-n-plus-one` (`py.query-in-loop`) | 304,8 [289,2–308,2] → 147,4 [146,5–148,8] | 290 [275–295] → 140 [130–140] | 31 896 → 31 896 | 2,2·10⁻⁶ | **improved** |
| `js-await-in-loop` (HTTP local, `Promise.all`, principale = temps mur) | 383,1 [380,7–386,6] → 121,4 [118,1–125,3] | 180 [180–185] → 130 [130–140] | 81 324 → 83 832 (+3,1 %, sous la tolérance de 5 %) | 3,4·10⁻⁶ | **improved** |
| `c-strlen-loop` compilé `-O0` | 262,9 [262,1–264,0] → 2,3 [2,2–2,4] | 250 [250–260] → 0 [0–0] (0 = moins de 10 ms : gain CPU ≥ 96 %, pas 100 %) | 1 816 → 1 816 | 4,3·10⁻⁷ | **improved** |
| `c-strlen-loop` compilé `-O2` | 1,8 [1,7–1,9] → 1,8 [1,8–1,9] | 0 → 0 | 1 864 → 1 864 | 1,0 | **no-gain** (le compilateur sort déjà `strlen` de la boucle) |
| `py-list-membership` (`set`) | 498,2 [464,9–500,6] → 16,9 [16,7–17,0] | 490 [455–490] → 10 [10–10] | 10 756 → 13 444 (**+25,0 %**) | 8,2·10⁻⁷ | **trade-off** |
| `js-json-deep-clone` (clone récursif) | 99,7 [99,0–100,9] → 62,6 [60,7–63,2] | 90 [90–90] → 60 [60–60] | 68 612 → 75 636 (**+10,2 %**) | 5,1·10⁻⁷ | **trade-off** |

Bancs relancés indépendamment (même machine, 15 essais, 3 de chauffe) : **8 verdicts sur 8
reproduits**, sorties identiques
([`evidence/verification/bench-rerun/comparison.md`](evidence/verification/bench-rerun/comparison.md)).
Pour `c-strlen-loop` `-O0`, le gain se lit sur le temps mur, **262,9 → 2,3 ms** (−99 %) ; le CPU
« 250 → 0 » signifie seulement « moins de 10 ms » après correction (résolution de GNU `time`).

Équivalence : sorties identiques (empreinte SHA-256 de stdout) pour toutes les démos. Le scan
des démos (`evidence/scan-demos.json`, 8 constats) signale la règle de chaque démo sur son
fichier « avant » et jamais sur le fichier « après » ; un test le vérifie
(`node --test greenskill/tools/test/*.test.mjs`). Seul constat sur un « après » : `sql.unbounded-select`
sur `py-sqlite-n-plus-one/after.py`, une lecture complète **voulue** (le programme a besoin de
toutes les lignes) : exemple de tri honnête, justifié et non corrigé.
Rapport HTML : [`evidence/rapport-greenskill.html`](evidence/rapport-greenskill.html).

## 4. Sur le projet national (« Inventaire avant oubli »)

Détail et reproduction : [`evidence/national/README.md`](evidence/national/README.md).
**Le correctif est proposé, mesuré et testé isolément** (copie `git archive` sous `/tmp`) ; l'appliquer à `src/` est une décision de l'équipe propriétaire du code du musée, **volontairement non prise dans cette branche**.
Constat retenu : `GET /api/registre` relisait **toutes** les mises (balayage complet + tri) et
les envoyait au navigateur, qui n'en affiche que 10. Le correctif (fourni en patch, `src/` non
modifié) lit les totaux, les 10 dernières mises et la première mise du souvenir en tête. Mesure
sur le vrai code et le vrai schéma (`node:sqlite`, 31 essais, 5 de chauffe), équivalence de ce
qu'affiche la page vérifiée à chaque essai :

| Visites / mises | Octets de la réponse | Lignes balayées par SQLite | Serveur ms (médiane) |
|---|---|---|---|
| 100 / 300 | 35 365 → 7 546 | 318 → 41 | 0,51 → 0,25 |
| 1 000 / 3 000 | 300 582 → 7 570 | 3 018 → 42 | 4,24 → 0,30 |
| 10 000 / 30 000 | 2 951 132 → 7 577 | 30 018 → 46 | 41,53 → 0,37 |

Tests de l'appli sur la copie patchée : 36/36 (dont un test oracle sur 200 registres aléatoires),
`svelte-check` 0 erreur. Le nombre de lignes facturées par D1 en production **n'a pas été
mesuré** (le D1 local ne le renvoie pas). Neuf autres pistes ont été examinées et écartées avec
leur raison (même document).

### Tri du scan v2 de `src/` : de la détection à la preuve

`gs scan src` sur le commit `e5e31e3` (`evidence/scan-src.json`) : 46 fichiers analysés, 6 non pris en charge,
**7 constats**, 41 ms (sur `main` `a61b66d` le 4 déc. : 43 candidats non triés, voir [Reproductibilité](evidence/national/README.md#reproductibilité-4-déc-2026)). Chaque constat a été trié en lisant le code ; les six constats non corrigés ont été revérifiés et
mesurés indépendamment ([`evidence/verification/national-residual.md`](evidence/verification/national-residual.md)) :

| Constat | Règle | Verdict | Raison |
|---|---|---|---|
| `src/lib/server/db.ts:55` `allMises` : `SELECT … FROM mises ORDER BY created_at` | `sql.unbounded-select` (high) | **réel → correctif proposé (patch, `src/` non modifié) et mesuré** | Appelé par `GET /api/registre` : lit toutes les mises, qui croissent à chaque visite, pour en afficher 10. C'est le constat traité au §4 ci-dessus. |
| `src/lib/server/journal.ts:9` `readJournal` : `SELECT … FROM journal ORDER BY id` | `sql.unbounded-select` (high) | **lecture complète justifiée** | La page vérifie toute la chaîne de hachage (`prev_hash` de chaque écriture) et l'affiche ; la paginer casserait la vérification d'intégrité. Mais le journal croît sans borne avec chaque décision (format de `mise_ref` seul vérifié, 90 écritures/min/IP) : mesuré 288 Ko et 9 ms de vérification client pour 1 000 écritures, 2,9 Mo et 91 ms pour 10 000. Lecture complète conservée car la page vérifie toute la chaîne ; suite proposée : refuser une `mise_ref` inexistante. |
| `src/lib/server/db.ts:49` `counts` : `SELECT … FROM totals` | `sql.unbounded-select` (medium) | **pas rentable** | `totals` est une table agrégée (trigger) : au plus 7 souvenirs × 2 sources = 14 lignes, borne imposée par la clé primaire `(memory_id, source)`, la validation de `placeMise` et le CHECK sur `source`. |
| `src/lib/clock.ts:27` `alive.splice(alive.indexOf(id), 1)` | `js.find-in-loop` | **pas rentable** | `alive` ≤ 7 souvenirs (`collection.json`) ; l'ordre du tableau compte, un `Set` compliquerait sans gain mesurable. La boucle est bornée par l'âge du billet (`floor(âge / 6 s)`) mais s'arrête après ≤ 7 retraits : mesuré constant, ≈ 1 µs par appel, de 1 min à 100 ans. |
| `src/lib/clock.test.ts:8` | `js.find-in-loop` | **pas rentable** | Fichier de test, même tableau de 7. |
| `src/lib/components/Memories.svelte:34` `visit.alive.includes(m.id)` | `js.find-in-loop` | **pas rentable** | 7 × 7 = 49 comparaisons par rendu, taille fixée par la collection ; recalculé à chaque changement de `visit.alive` (au plus un tick toutes les 6 s). |
| `src/lib/server/catalogue.ts:6` regex dans `map` | `js.regex-in-loop` | **faux positif en pratique** | Exécuté à chaque chargement du module (build/prérendu et démarrage de chaque isolat Worker qui sert `/api/boutique`) : 2 évaluations (≈ 1 µs) ; le coût du chargement vient surtout des 370 Ko de JSON (≈ 0,7 ms sous Node). |

La chaîne complète du skill sur le projet national est donc visible : **scan** (`db.ts:55`,
confiance haute) → **tri** (réel : le coût croît avec les visites) → **correctif proposé** minimal
(patch `evidence/national/01-registre-lectures-bornees.patch`, `src/` non modifié) → **mesure** avec garde d'équivalence
(tableau ci-dessus : réponse 390 fois plus petite à 10 000 visites) → **tests** 36/36. Sur les
trois lectures SQL complètes signalées, une seule méritait un correctif ; les deux autres sont
justifiées, et le rapport l'explique au lieu de les « corriger ».

Historique : une passe v1 antérieure avait déjà fait passer le hachage du journal du Récolement
(`src/lib/ledger.ts`) en `Promise.all`. Ses données brutes n'ayant pas été conservées, nous n'en
citons aucun chiffre.

## 5. Énergie et carbone : des estimations, pas des mesures

GreenSkill **mesure** temps, CPU et mémoire. L'énergie et le CO₂e sont **estimés** à partir de
ces mesures (modèle d'un vCPU) avec des facteurs sourcés (`greenskill/skill/scripts/energy-factors.json`,
consultés le 2026-12-03) :

- puissance par vCPU = 0,74 W + utilisation × (3,5 − 0,74) W, utilisation = CPU / temps mur
  plafonnée à 1 — constantes AWS de [Cloud Carbon Footprint](https://www.cloudcarbonfootprint.org/docs/methodology/)
  (dérivées de SPECpower ; la source ne donne pas d'année) ;
- France : **51,9 gCO₂e/kWh** (ADEME Base Empreinte, élément 43642, mix moyen 2024,
  cycle de vie lissé 2021–2024) ; monde (`--region world`) : **435 gCO₂/kWh** (AIE, Electricity
  2026, données 2025, émissions directes), qui remplace 445 gCO₂/kWh (Electricity 2025, données
  2024). Les bancs versionnés ont tous été calculés avec le facteur France : ce changement ne
  modifie aucune preuve ni le tableau ci-dessous.
- Sources vérifiées le 2026-12-03 : [`evidence/verification/sources.md`](evidence/verification/sources.md).

Par exécution, les écarts sont de l'ordre du microgramme. Pour donner un ordre de grandeur, le
tableau les **extrapole à 1 million d'exécutions** (estimation mise à l'échelle, pas une prévision) :

| Démo | kWh / 1 M exécutions (avant → après) | gCO₂e / 1 M exécutions, France |
|---|---|---|
| `cs-string-concat` | 0,382 → 0,022 | 19,8 → 1,1 |
| `java-string-concat-loop` | 0,239 → 0,021 | 12,4 → 1,1 |
| `py-list-membership` (compromis mémoire) | 0,478 → 0,011 | 24,8 → 0,6 |
| `py-sqlite-n-plus-one` | 0,285 → 0,138 | 14,8 → 7,1 |
| `js-await-in-loop` | 0,217 → 0,118 | 11,2 → 6,1 |
| `js-json-deep-clone` (compromis mémoire) | 0,089 → 0,059 | 4,6 → 3,1 |
| `c-strlen-loop` `-O0` | 0,246 → 0,000 | 12,8 → 0,0 |

Valeurs lues dans `energy.<avant|après>.per1MRuns` de chaque JSON de `evidence/demos/`.

Statut : **estimation (facteurs sourcés)**. RAPL (compteurs d'énergie du processeur) :
**non disponible** pour ces mesures (option `--rapl`, nécessite l'accès à
`/sys/class/powercap`). Modèle d'**un seul vCPU** (utilisation plafonnée à 1 : le travail
multi-cœur est sous-estimé), **sans PUE** (surcoût du centre de données), sans mémoire, réseau ni
disque, et **sans émissions de fabrication** (on calcule E × I du SCI, pas M).
Pour la démo réseau, l'essentiel de l'économie (allers-retours) se fait sur d'autres machines et
n'est pas estimé.

## 6. Coût du skill lui-même

Sources : `durationMs` et `selfCost` de `evidence/scan-src.json` / `scan-demos.json`, et les
journaux [`logs/self-cost.txt`](evidence/logs/self-cost.txt) et
[`logs/test-suite-timing.txt`](evidence/logs/test-suite-timing.txt).

- Le scan tourne dans un script : 41 ms pour `src/` (121 145 octets lus), 19 ms pour les démos.
- Ce qui entre dans le contexte de Claude, estimé à octets / 4 : `SKILL.md` 4 955 o ≈ 1 240
  tokens (5 485 o avant condensation) ; sortie texte du scan de `src/` 1 317 o ≈ 330 tokens, dont
  une dernière ligne qui donne le coût du skill (JSON : 5 585 o ≈ 1 400 tokens) ; plus les extraits
  ouverts (±15 lignes par constat). Les références (12 272 o) et le catalogue (16 710 o) ne sont
  lus qu'au besoin : le catalogue seulement si l'indice de correction du scan ne suffit pas.
- Audit sans tête de la démo `py-list-membership`, même invite, 2 essais par version : appels
  d'outils 4 et 5 (version initiale) → 2 et 4 (condensée) → **2 et 2** (coût lu sur la ligne de
  résumé, plus de second scan) ; catalogue lu 2 fois sur 2 → 0 ; même verdict (*réel*) dans les 6
  essais ; compteurs d'usage de Claude Code, n = 2, bruités
  ([`logs/skill-token-efficiency.txt`](evidence/logs/skill-token-efficiency.txt)).
- Tests hors ligne (mesuré le 2026-12-04, Node 26) : 118 tests du skill en 7,3 s, plus 9 tests
  d'intégration (démos, archive, preuve de caviardage) en 0,24 s ; aussi verts sous Node 20 et 22.23.5
  ([`logs/test-suite-timing-2026-12-04.txt`](evidence/logs/test-suite-timing-2026-12-04.txt)).

### Efficacité du scanner (le skill appliqué à lui-même)

Détail et reproduction : [`evidence/perf/README.md`](evidence/perf/README.md). Deux règles
(`js.await-in-loop`, `js.find-in-loop`) et la recherche des boucles reparcouraient le fichier pour
chaque candidat : coût **quadratique** dans le pire cas. Les plages de boucle sont désormais
indexées (arbre de segments, recherche en O(log L)), les déclarations et mutations le sont en un
passage. Constats identiques avant et après (empreintes des JSON égales sur le musée, les démos
et les corpus synthétiques), via une transaction `gs tx` et un `gs bench` avec garde
d'équivalence. Sur un corpus synthétique de 3,4 Mo : temps mur médian **5 936 → 871 ms**, CPU
6 180 → 1 030 ms (`improved`). Sur un corpus **représentatif** (musée + démos) : **aucun gain**
(CPU 120 → 120 ms, *p* = 0,362, `no-gain`) : un dépôt ordinaire ne verra pas de différence ;
le gain ne compte que sur de très gros fichiers.

Mémoire : le scanner analysait les sources après les avoir toutes chargées ; il les traite
désormais une à une. Sur un arbre généré de 3 000 fichiers (98 Mo), RSS max médian
**250 668 → 140 828 Kio (−43,8 %, *p* = 0,002, `improved`)**, CPU et temps mur sans gain
significatif, 30 constats identiques ([`evidence/perf/memory/`](evidence/perf/memory/README.md)).

## 7. Limites

- Détection par lexème et motifs, pas par analyse de types : des faux positifs restent possibles,
  d'où le tri obligatoire par Claude. Les faux positifs relevés par l'audit (tableaux masqués
  JS/TS, session Python, cache C#, requête Java en mémoire, allocations C, état Svelte) et deux
  oublis (dont `WHERE 1=1`) sont corrigés : précision 41,7 → 100 %, rappel 62,5 → 100 %, **mesurés
  sur 8 paires de fixtures écrites en même temps que la correction, pas sur un jeu indépendant**
  ([`evidence/quality.md`](evidence/quality.md)) ; 106 fixtures historiques et les scans du musée
  et des démos sont inchangés.
- Go, PHP, Rust et C++ : fixtures statiques seulement, aucune démo exécutée.
- Les démos sont des programmes courts : le démarrage du processus pèse dans le temps mur.
- Une démo à `-O2` montre que le compilateur peut annuler le gain : il faut mesurer le binaire
  réellement livré.
- Les volumes du projet national (100 à 10 000 visites) sont des scénarios, pas une fréquentation
  observée.
