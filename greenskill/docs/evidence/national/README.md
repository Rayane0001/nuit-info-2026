# GreenSkill sur le projet national : preuve d'applicabilité

- **Commit analysé :** `e5e31e3` (`feat(cameleon): Boutique du musée…`), l'application « Inventaire avant oubli » (SvelteKit + Cloudflare D1).
- **Isolement :** toutes les expériences ont tourné dans une copie `git archive e5e31e3` sous `/tmp`. **`src/` n'est modifié dans aucune branche** : la correction est livrée sous forme de patch (`01-registre-lectures-bornees.patch`), proposée, mesurée et testée isolément. L'appliquer à `src/` est une décision de l'équipe propriétaire du code du musée, volontairement non prise dans cette branche.
- **Méthode de détection :** le détecteur v1 (`node greenskill/skill/scripts/detect.mjs src`, 8 signalements) puis une lecture manuelle des routes serveur, des requêtes D1, du polling et des données envoyées au navigateur. Le correctif déjà retenu dans `greenskill/docs/rapport.md` (hachage du journal en `Promise.all`) est exclu.

## Constat retenu : `GET /api/registre` relit tout le registre à chaque audit

La page **Récolement** (`/recolement`) affiche le total des mises, la part du souvenir en tête, **les 10 dernières mises** et rejoue un double comptage. Pour cela, `GET /api/registre` lisait **toutes** les mises :

```sql
SELECT ticket_id AS ticket, jeton, memory_id AS memory, source FROM mises ORDER BY created_at
```

- **D1 (lignes lues) :** parcours complet de `mises` + tri temporaire (pas d'index sur `created_at`) à chaque ouverture de la page. Le coût croît avec chaque visite, alors que la table `totals` (≤ 2 lignes par souvenir) existe justement pour éviter ça (`migrations/0001_init.sql` : « reading 14 rows instead of scanning every mise »).
- **Réseau :** environ 100 octets par mise, envoyés au navigateur pour n'en afficher que 10.
- **CPU client :** le navigateur recalcule le décompte à partir de chaque mise.

### Correction proposée (patch, non appliquée)

`01-registre-lectures-bornees.patch` (5 fichiers, +96/−31) :

1. `db.ts` : `allMises` est remplacée par `latestMises(db, 10)` (`ORDER BY rowid DESC LIMIT ?`) et `firstMiseOn(db, memory)` (`WHERE memory_id = ? ORDER BY rowid LIMIT 1`). `rowid` suit l'ordre d'insertion de cette table en ajout seul : SQLite ne parcourt que les lignes renvoyées, sans tri ni nouvel index (donc sans coût d'écriture en plus).
2. La route renvoie `{ counts, latest, first, journal }` : les totaux viennent de la table `totals`, déjà utilisée par `/api/mises`.
3. `replayDoubleCount(counts, mise, memoryIds)` rejoue le doublon sur les totaux. Il lève une erreur si les totaux et la mise rejouée se contredisent (échec bruyant).
4. La page lit `rawTally.total` au lieu de `mises.length`. `SOURCE_LIMIT` est partagé avec le serveur.
5. Tests : les cas existants sont conservés. On ajoute un **test oracle** (200 registres aléatoires : l'ancien rejeu sur toutes les mises doit donner exactement le nouveau résultat) et un test d'échec bruyant.

### Mesure

Le harnais `bench/registre-bench.mjs` exécute **le vrai code** des deux arbres (`+server.ts`, `db.ts`, `journal.ts`, `ledger.ts`, `recolement.ts`, chargés tels quels grâce au retrait natif des types de Node 26). Il les fait tourner sur un adaptateur D1 minimal branché sur `node:sqlite`, avec **le vrai schéma** `migrations/0001_init.sql`. Le registre est rempli **par les fonctions de l'appli** (`createTicket`, `placeMise`, `appendJournal`, donc le trigger `totals` s'exécute), de façon déterministe : 3 mises par visite, souvenirs tirés uniformément parmi les 7 de `collection.json`, 10 % de billets `ia`, 20 écritures de journal.

- Les mesures avant et après sont **alternées**, sur 31 essais après 5 essais de chauffe. Pour chaque mesure : médiane [p25–p75].
- `fullscanStep` et `sort` sont les **compteurs réels de SQLite** (`StatementSync.stat`). `fullscanStep` (lignes parcourues par balayage de table) est l'équivalent local le plus proche des « rows read » facturés par D1.
- **Garde d'équivalence :** pour chaque essai, ce que la page affiche (décompte, total, 10 dernières mises, rejeu, nombre « à vérifier », journal) est sérialisé, et les versions avant et après doivent être identiques. Sinon le harnais sort avec le code 3. Ce cas a été vérifié en forçant `SOURCE_LIMIT = 9` : `équivalent=false` et code de sortie 3.

Machine : Node v26.13.0, Linux 7.2.14, Intel i5-1135G7 (8 fils), 2026-12-03.

| Visites / mises | Octets de la réponse | Lignes renvoyées | `fullscanStep` (lignes balayées) | Tris | Serveur ms, médiane [IQR] | Client ms, médiane [IQR] | Équivalent |
|---|---|---|---|---|---|---|---|
| 100 / 300 | 35 365 → 7 546 | 320 → 45 | 318 → 41 | 1 → 0 | 0,51 [0,47–0,57] → 0,25 [0,21–0,30] | 0,26 [0,23–0,37] → 0,04 [0,04–0,05] | oui |
| 1 000 / 3 000 | 300 582 → 7 570 | 3 020 → 45 | 3 018 → 42 | 1 → 0 | 4,24 [3,80–4,52] → 0,30 [0,26–0,34] | 2,09 [1,97–2,46] → 0,05 [0,04–0,06] | oui |
| 10 000 / 30 000 | 2 951 132 → 7 577 | 30 020 → 45 | 30 018 → 46 | 1 → 0 | 41,53 [41,03–42,47] → 0,37 [0,26–0,41] | 20,62 [19,81–23,43] → 0,05 [0,04–0,05] | oui |

**En résumé :** avant, le coût d'un audit croît linéairement avec le nombre de mises. Après, il est **constant** : environ 7,5 Ko, environ 45 lignes, aucun tri. À 1 000 visites, la réponse est 40 fois plus petite et SQLite balaie 72 fois moins de lignes. À 10 000 visites, ces rapports passent à 390 et 650. Les données brutes sont dans `results/registre-bench.json`.

**Tests de l'appli sur la copie :**

| Arbre | `npx vitest --run` | `svelte-check` |
|---|---|---|
| Avant (`e5e31e3`) | 7 fichiers, 34 tests réussis (`results/vitest-avant.txt`) | non relancé |
| Après (patch appliqué) | 7 fichiers, **36 tests réussis** (`results/vitest-apres.txt`) | 0 erreur, 0 avertissement (`results/svelte-check-apres.txt`) |

Contrôle par mutation : si l'on remplace le résultat corrigé du rejeu par le résultat doublé, 3 tests échouent, dont le test oracle.

**D1 local (workerd) :** sur 1 000 visites injectées dans un D1 local Wrangler, les nouvelles requêtes s'exécutent et renvoient 10, 1 et 14 lignes, contre 3 000 pour l'ancienne requête (`results/d1-local-requetes-1000.jsonl`). Le D1 local ne renvoie que `duration` dans `meta`, pas `rows_read` : le nombre de lignes facturées par D1 en production **n'a pas été mesuré**.

### Limites

- Les temps viennent de SQLite en mémoire dans Node, pas du D1 de production (qui ajoute la latence réseau). Ce sont les **octets** et les **lignes balayées** qui comptent ; les ms servent d'indication relative.
- La version corrigée envoie 4 requêtes au lieu de 2, en **2 allers-retours** successifs (la mise rejouée dépend du souvenir en tête). Sur D1, cela peut ajouter quelques ms de latence à petit volume, ce que ce harnais ne mesure pas.
- `ORDER BY rowid` remplace `ORDER BY created_at`. C'est le même ordre tant que la table reste en ajout seul (le principe du registre : aucune suppression) et que `created_at` croît avec l'insertion. En cas d'égalité ou de décalage d'horloge entre isolats, `rowid` donne l'ordre réel d'insertion.
- Le volume (100 à 10 000 visites) est un **scénario**, pas une fréquentation observée. Les 10 % de billets `ia` sont une hypothèse.
- Le journal est toujours relu en entier : la page l'affiche et vérifie toute la chaîne de hachage.
- Parcours e2e (Playwright) non lancé : aucun navigateur n'est installé hors ligne. Les assertions de `e2e/rooms.e2e.ts` reposent sur le décompte, le rejeu et le journal, couverts par la garde d'équivalence.
- Énergie : non estimée ici. Aucun relevé RAPL n'a été fait.

## Constats examinés et non retenus

| Constat | Source | Décision et raison |
|---|---|---|
| Polling `/api/mises` toutes les 5 s sur l'écran de fin, même onglet masqué | `src/routes/+page.svelte:86` | **Réel mais non mesuré.** Selon les constantes du code, c'est au plus 720 requêtes par heure et par onglet laissé ouvert, chacune lisant `totals` (14 lignes). Les navigateurs ralentissent déjà les minuteries des onglets masqués, donc le gain réel dépend du navigateur, et aucun navigateur n'était disponible hors ligne pour le mesurer. Recommandation : ne rien faire si `document.hidden`, rafraîchir sur `visibilitychange`. Aucun patch n'est livré sans mesure. |
| `ts-await-in-loop` : 3 `POST /api/mises` successifs | `src/lib/visit.svelte.ts:90` | Volontaire (« each jeton is its own idempotent mise ») et borné à 3 par visite. Les regrouper changerait l'API et l'idempotence pour un gain de 2 requêtes par visite. Non retenu. |
| `ts-find-in-loop` (×3) | `src/lib/boutique.ts:44,55`, `boutique/[produit]/+page.svelte:24` | Tableaux de quelques éléments, exécutés au **prérendu** (build) ou une fois par page. Faux positif utile pour calibrer la règle. |
| `ts-find-in-loop` | `src/lib/server/mcp.ts:59` | `includes` sur les 7 souvenirs. Négligeable. |
| `svelte-effect-write-read` (×2) | `src/lib/components/Memories.svelte:15,19` | `heard` est une variable ordinaire, pas un `$state` : l'effet ne se redéclenche pas. **Faux positif.** |
| `ts-await-in-loop` | `src/lib/ledger.test.ts:49` | Fichier de test. Hors périmètre. |
| JSON Decathlon de 159 et 212 Ko | `src/data/decathlon/` | Déjà normalisés côté serveur et prérendus : la page du vélo reçoit 9,8 Ko de données, celle des chaussettes 5,3 Ko (mesuré avec `normalize` et `layout`). Rien à gagner. |
| `getTicket` avant chaque insertion de mise | `src/lib/server/db.ts:38` | Une lecture par clé primaire (1 ligne) par mise. Gain marginal. |
| Lecture du dernier hash avant chaque écriture au journal | `src/lib/server/journal.ts:21` | Nécessaire à la chaîne et à la protection contre les écritures concurrentes. |
| Ressources de `static/` | `static/` | 4 Ko au total. Rien à gagner. |

## Reproduire

Prérequis : Node ≥ 23.5 (retrait natif des types et `node:sqlite` avec `stat`), mesuré avec v26.13.0. Les commandes se lancent depuis la racine du dépôt.

```sh
R=$PWD; E=$R/greenskill/docs/evidence/national
mkdir -p /tmp/gs/avant /tmp/gs/apres
git archive e5e31e3 | tar -x -C /tmp/gs/avant
git archive e5e31e3 | tar -x -C /tmp/gs/apres
(cd /tmp/gs/apres && git apply "$E/01-registre-lectures-bornees.patch")
(cd /tmp/gs/avant && npm ci --ignore-scripts && npx svelte-kit sync)   # dépendances de l'appli, dans /tmp seulement
ln -s /tmp/gs/avant/node_modules /tmp/gs/apres/node_modules
(cd /tmp/gs/apres && npx svelte-kit sync && npx vitest --run && npx svelte-check --tsconfig ./tsconfig.json)
node --import "$E/bench/register.mjs" "$E/bench/registre-bench.mjs" \
  --before /tmp/gs/avant --after /tmp/gs/apres --visits 100,1000,10000 --runs 31 --warmup 5 --out /tmp/gs/registre.json
```

Le harnais dure environ 5 s. Codes de sortie : 0 si les versions sont équivalentes, 3 sinon.

## Reproductibilité (4 déc. 2026)

Les mesures ci-dessus portent sur `e5e31e3` et restent inchangées. Le 4 déc. 2026, la même commande a été relancée sur ce commit et sur `main` (`a61b66d`), avec le scanner actuel du dépôt (il n'existe pas encore dans `e5e31e3`, on le lance donc dans une copie exportée). Gravités lues dans la sortie `--json` : le suffixe `[règle/xxx]` de la sortie texte est la **confiance**, pas la gravité.

| Commit | Constats | Gravité | Fichiers analysés | Patch `git apply --check` |
|---|---|---|---|---|
| `e5e31e3` (historique, 3 déc.) | **7** | 6 moyenne (3 `js.find-in-loop`, 3 `sql.unbounded-select` : `db.ts:49`, `db.ts:55`, `journal.ts:9`), 1 faible (`js.regex-in-loop`) | 46 | **s'applique** |
| `13295be` (4 déc.) | 7, identiques (`src/` inchangé) | idem | 46 | s'applique |
| `a61b66d` (`main`, 4 déc.) | **43** | 27 haute (`js.gpu-in-render-loop`, nouveau code 3D/casino/monde, confiance moyenne), 13 moyenne (10 `js.find-in-loop`, 3 `sql.unbounded-select` : `db.ts:62`, `db.ts:68`, `journal.ts:9`), 3 faible (`js.regex-in-loop`) | 116 | **échoue** (`src/lib/recolement.test.ts`, `src/routes/recolement/+page.svelte` ont changé) |

Les 36 nouveaux constats de `a61b66d` sont des **candidats statiques non triés** : aucun n'a été lu ni mesuré. La lecture non bornée visée par le patch existe toujours : `db.ts:55` est devenu **`src/lib/server/db.ts:68`** (`allMises`, toujours appelé par `GET /api/registre`). Le patch devra être refait sur le code actuel ; le gain mesuré ci-dessus vaut pour `e5e31e3`.

```sh
R=$PWD; rm -rf /tmp/gs-e5e31e3; mkdir -p /tmp/gs-e5e31e3
git archive e5e31e3 | tar -x -C /tmp/gs-e5e31e3
(cd /tmp/gs-e5e31e3 && node "$R/greenskill/skill/scripts/gs.mjs" scan src)   # 7 signalement(s), 46 fichier(s)
(cd /tmp/gs-e5e31e3 && git apply --check "$R/greenskill/docs/evidence/national/01-registre-lectures-bornees.patch")   # sans sortie : s'applique
node greenskill/skill/scripts/gs.mjs scan src   # à a61b66d : 43 signalement(s), 116 fichier(s) ; évolue avec le musée
```
