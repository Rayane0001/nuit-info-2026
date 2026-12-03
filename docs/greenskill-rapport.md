# GreenSkill — rapport pour le jury (défi Salvia)

Skill : [`.claude/skills/greenskill/`](../.claude/skills/greenskill/SKILL.md) · invocation :
`/greenskill-analyser` ou « réduis la consommation de … » · mode d'emploi :
[`docs/greenskill/README.md`](greenskill/README.md).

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
   sorties diffèrent, verdict `not-equivalent`. Amélioration seulement si les IQR ne se
   recouvrent pas.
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
l'équivalent creedengo quand il existe (ex. `cs.string-concat-loop` ↔ GCI75,
`py.query-in-loop` ↔ GCI72, `sql.select-star` ↔ GCI74, `java.regex-in-loop` ↔ GCI77,
`py.concat-loop` ↔ GCI105). **Ce que GreenSkill ajoute :** aucune infrastructure (pas de
SonarQube, zéro dépendance), le tri par Claude selon la charge réelle, la correction elle-même,
la mesure protégée par l'équivalence, et le retour arrière automatique.

## 3. Preuves sur des démos contrôlées

Sept démos (`tools/greenskill/demos/`), chacune avec un avant et un après qui produisent une
sortie identique. Commande : `gs bench --manifest <demo>/demo.json` (15 essais, 3 de chauffe).
JSON bruts : [`docs/greenskill/evidence/demos/`](greenskill/evidence/demos/). Machine : Intel
i5-1135G7, Linux 7.2, Node 26.13, 2026-12-03. Valeurs : médiane [p25–p75]. Le CPU est lu par
GNU `time` au pas de 10 ms.

| Démo (règle) | Temps mur ms | CPU ms | RSS max Kio | Verdict |
|---|---|---|---|---|
| `cs-string-concat` (`cs.string-concat-loop`, exemple du sujet) | 394,3 [389,4–399,7] → 29,6 [29,3–30,3] | 380 → 20 | 35 284 → 29 648 | **improved** |
| `java-string-concat-loop` | 263,1 [261,1–270,4] → 23,7 [22,9–24,9] | 290 → 30 | 303 720 → 39 576 | **improved** |
| `py-sqlite-n-plus-one` (`py.query-in-loop`) | 332,1 [310,3–339,0] → 158,9 [155,0–165,7] | 320 → 150 | 31 896 → 31 896 | **improved** |
| `js-await-in-loop` (HTTP local, `Promise.all`) | 385,1 [383,6–389,3] → 128,5 [123,7–130,5] | 190 → 140 | 81 196 → 83 720 (+3,1 %, sous la tolérance) | **improved** |
| `c-strlen-loop` compilé `-O0` | 277,0 [273,1–283,7] → 2,4 [2,2–2,5] | 270 → 0 | 1 816 → 1 816 | **improved** |
| `c-strlen-loop` compilé `-O2` | 2,4 [2,2–2,6] → 2,2 [2,0–2,4] | 0 → 0 | 1 816 → 1 816 | **no-gain** (le compilateur sort déjà `strlen` de la boucle) |
| `py-list-membership` (`set`) | 530,9 [489,6–534,5] → 17,8 [17,5–18,0] | 520 → 10 | 10 756 → 13 444 (**+25,0 %**) | **trade-off** |
| `js-json-deep-clone` (clone récursif) | 106,9 [105,3–110,6] → 66,2 [64,9–67,2] | 100 → 70 | 68 564 → 75 588 (**+10,2 %**) | **trade-off** |

Équivalence : sorties identiques (empreinte SHA-256 de stdout) pour toutes les démos. Le scan
des démos (`evidence/scan-demos.json`, 8 constats) signale la règle de chaque démo sur son
fichier « avant » et jamais sur le fichier « après » ; un test le vérifie
(`node --test tools/greenskill/test/`). Seul constat sur un « après » : `sql.unbounded-select`
sur `py-sqlite-n-plus-one/after.py`, une lecture complète **voulue** (le programme a besoin de
toutes les lignes) : exemple de tri honnête, justifié et non corrigé.
Rapport HTML : [`evidence/rapport-greenskill.html`](greenskill/evidence/rapport-greenskill.html).

## 4. Sur le projet national (« Inventaire avant oubli »)

Détail et reproduction : [`evidence/national/README.md`](greenskill/evidence/national/README.md).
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

`gs scan src` (`evidence/scan-src.json`) : 46 fichiers analysés, 6 non pris en charge,
**7 constats**, 48 ms. Chaque constat a été trié en lisant le code :

| Constat | Règle | Verdict | Raison |
|---|---|---|---|
| `src/lib/server/db.ts:55` `allMises` : `SELECT … FROM mises ORDER BY created_at` | `sql.unbounded-select` (high) | **réel → corrigé et mesuré** | Appelé par `GET /api/registre` : lit toutes les mises, qui croissent à chaque visite, pour en afficher 10. C'est le constat traité au §4 ci-dessus. |
| `src/lib/server/journal.ts:9` `readJournal` : `SELECT … FROM journal ORDER BY id` | `sql.unbounded-select` (high) | **lecture complète justifiée** | La page vérifie toute la chaîne de hachage (`prev_hash` de chaque écriture) et l'affiche : chaque ligne est nécessaire. La paginer casserait la vérification d'intégrité. |
| `src/lib/server/db.ts:49` `counts` : `SELECT … FROM totals` | `sql.unbounded-select` (medium) | **pas rentable** | `totals` est une table agrégée (trigger) : au plus 7 souvenirs × 2 sources = 14 lignes. |
| `src/lib/clock.ts:27` `alive.splice(alive.indexOf(id), 1)` | `js.find-in-loop` | **pas rentable** | `alive` ≤ 7 souvenirs (`collection.json`) ; l'ordre du tableau compte, un `Set` compliquerait sans gain mesurable. |
| `src/lib/clock.test.ts:8` | `js.find-in-loop` | **pas rentable** | Fichier de test, même tableau de 7. |
| `src/lib/components/Memories.svelte:34` `visit.alive.includes(m.id)` | `js.find-in-loop` | **pas rentable** | 7 × 7 = 49 comparaisons par rendu, taille fixée par la collection. |
| `src/lib/server/catalogue.ts:6` regex dans `map` | `js.regex-in-loop` | **faux positif en pratique** | Exécuté une seule fois, au chargement du module, sur 2 fichiers produits : 2 évaluations de la regex au total. |

La chaîne complète du skill sur le projet national est donc visible : **scan** (`db.ts:55`,
gravité haute) → **tri** (réel : le coût croît avec les visites) → **correctif** minimal
(`evidence/national/01-registre-lectures-bornees.patch`) → **mesure** avec garde d'équivalence
(tableau ci-dessus : réponse 390 fois plus petite à 10 000 visites) → **tests** 36/36. Sur les
trois lectures SQL complètes signalées, une seule méritait un correctif ; les deux autres sont
justifiées, et le rapport l'explique au lieu de les « corriger ».

Historique (v1, déjà sur `main`) : le hachage du journal du Récolement (`src/lib/ledger.ts`)
est passé en `Promise.all` ; mesuré alors avec l'outil v1 (`measure.mjs`, 30 essais, journal de
500 écritures) : médiane 15,08 → 7,09 ms, tests 24/24.

## 5. Énergie et carbone : des estimations, pas des mesures

GreenSkill **mesure** temps, CPU et mémoire. L'énergie et le CO₂e sont **estimés** à partir de
ces mesures (modèle d'un vCPU) avec des facteurs sourcés (`scripts/energy-factors.json`,
consultés le 2026-12-03) :

- puissance par vCPU = 0,74 W + utilisation × (3,5 − 0,74) W, utilisation = CPU / temps mur
  plafonnée à 1 — constantes AWS de [Cloud Carbon Footprint](https://www.cloudcarbonfootprint.org/docs/methodology/) ;
- France : **51,9 gCO₂e/kWh** (ADEME Base Empreinte, mix moyen 2024, cycle de vie) ; monde
  (`--region world`) : **445 gCO₂/kWh** (AIE, Electricity 2025, données 2024, émissions directes).

Par exécution, les écarts sont de l'ordre du microgramme. Pour donner un ordre de grandeur, le
tableau les **extrapole à 1 million d'exécutions** (estimation mise à l'échelle, pas une prévision) :

| Démo | kWh / 1 M exécutions (avant → après) | gCO₂e / 1 M exécutions, France |
|---|---|---|
| `cs-string-concat` | 0,372 → 0,021 | 19,3 → 1,1 |
| `java-string-concat-loop` | 0,256 → 0,023 | 13,3 → 1,2 |
| `py-list-membership` (compromis mémoire) | 0,508 → 0,011 | 26,4 → 0,6 |
| `py-sqlite-n-plus-one` | 0,314 → 0,148 | 16,3 → 7,7 |
| `js-await-in-loop` | 0,225 → 0,125 | 11,7 → 6,5 |
| `js-json-deep-clone` (compromis mémoire) | 0,099 → 0,064 | 5,1 → 3,3 |
| `c-strlen-loop` `-O0` | 0,264 → 0,000 | 13,7 → 0,0 |

Statut : **estimation (facteurs sourcés)**. RAPL (compteurs d'énergie du processeur) :
**non disponible** pour ces mesures (option `--rapl`, nécessite l'accès à
`/sys/class/powercap`). Le modèle ignore mémoire, réseau, disque et fabrication du matériel.
Pour la démo réseau, l'essentiel de l'économie (allers-retours) se fait sur d'autres machines et
n'est pas estimé.

## 6. Coût du skill lui-même

- Le scan tourne dans un script : 48 ms pour `src/` (121 Ko lus), 18 ms pour les démos.
- Ce qui entre dans le contexte de Claude, estimé à octets / 4 : `SKILL.md` 5,2 Ko ≈ 1 300
  tokens ; sortie texte du scan de `src/` 1 239 o ≈ 310 tokens (JSON : 5,6 Ko ≈ 1 400 tokens) ;
  plus les extraits ouverts (±15 lignes par constat). Les références (≈ 8 Ko) et le catalogue
  (16 Ko) ne sont lus qu'au besoin.
- Tests hors ligne : 76 tests du skill en ≈ 7 s, plus 8 tests d'intégration (démos, archive) en < 1 s.

## 7. Limites

- Détection par lexème et motifs, pas par analyse de types : des faux positifs restent possibles,
  d'où le tri obligatoire par Claude.
- Go, PHP, Rust et C++ : fixtures statiques seulement, aucune démo exécutée.
- Les démos sont des programmes courts : le démarrage du processus pèse dans le temps mur.
- Une démo à `-O2` montre que le compilateur peut annuler le gain : il faut mesurer le binaire
  réellement livré.
- Les volumes du projet national (100 à 10 000 visites) sont des scénarios, pas une fréquentation
  observée.
