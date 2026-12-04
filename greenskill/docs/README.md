# GreenSkill — `/greenskill-analyser`

Skill Claude Code qui **détecte**, **corrige** et **mesure** le code gaspilleur de ressources
(CPU, mémoire, E/S, réseau, base de données, rendu) dans n'importe quel dépôt. Un correctif n'est
gardé que si un banc avant/après, protégé par une vérification d'équivalence, prouve un gain
et que les tests restent verts.

> **Sur le projet national, mesuré (commit `e5e31e3`) :** le scan signale `src/lib/server/db.ts:55` (lecture de
> toutes les mises pour en afficher 10) → Claude le trie *réel* → correctif proposé en patch →
> réponse de `GET /api/registre` à 10 000 visites : **2 951 132 → 7 577 octets**, serveur
> 41,5 → 0,37 ms, tests de l'appli **36/36**. Patch mesuré et testé isolément ; l'appliquer à
> `src/` est une décision de l'équipe propriétaire du code du musée
> ([preuves](evidence/national/README.md)).

- Skill : [`greenskill/skill/`](../skill/SKILL.md) (Node ≥ 20, **zéro dépendance**)
- Rapport jury : [`greenskill/docs/rapport.md`](rapport.md)
- Rapport HTML généré : [`evidence/rapport-greenskill.html`](evidence/rapport-greenskill.html)
- Démonstration sur le projet national : [`evidence/national/README.md`](evidence/national/README.md)

## Installation

**Copie du dossier** (par projet ou pour tous vos projets) :

```sh
cp -R greenskill/skill  <autre-dépôt>/.claude/skills/greenskill-analyser
cp -R greenskill/skill  ~/.claude/skills/greenskill-analyser
```

Dans ce dépôt, rien à copier : `.claude/skills/greenskill-analyser` est un lien symbolique vers
`greenskill/skill`, et Claude Code y découvre le skill.

**Archive** : `greenskill/tools/package.sh [DOSSIER]` produit `greenskill-analyser.zip`
(dans `/tmp` par défaut, jamais dans le dépôt). Le dossier y est renommé `greenskill-analyser/`
pour respecter la spécification agentskills.io (nom = dossier). Décompresser dans
`.claude/skills/` ou `~/.claude/skills/`.

## Utilisation

Dans Claude Code : `/greenskill-analyser audit src` ou simplement
« réduis la consommation de `src/lib` ». Sans mode, le skill fait un **audit**.

| Mode | Ce qu'il fait | Modifie le code ? |
|---|---|---|
| `audit` | `gs scan` (script, hors contexte LLM) puis tri par Claude : **réel / faux positif / pas rentable**, avec la charge qui justifie le verdict | non |
| `fix` | sur autorisation explicite et périmètre donné : transaction `gs tx`, correctif minimal, tests du projet, `gs bench` avant/après ; gardé si **amélioré**, compromis présenté à l'utilisateur, sinon **rollback** | oui, réversible |
| `bench` | mesure seule : processus neuf par essai, avant/après alternés, 15 essais + 3 de chauffe, médiane et IQR, test de Mann–Whitney, CPU / mur / RSS max. Exécute le code mesuré : pas un bac à sable | non |
| `report` | rapport HTML/JSON/Markdown, FR ou EN, à partir des JSON de scan et de banc | non |

Les scripts s'utilisent aussi sans Claude :

```sh
GS="node greenskill/skill/scripts/gs.mjs"
$GS scan src                     # texte ; --json ou --format sarif
$GS bench --manifest greenskill/demos/py-list-membership/demo.json
$GS report --scan scan.json --bench b.json --format html --lang fr --out rapport.html
```

## Langages

| Langage | Règles | Statut |
|---|---|---|
| JavaScript, TypeScript, Svelte | 10 (+1 Svelte) | **vérifié à l'exécution** (démos JS mesurées) + fixtures |
| Python | 7 | **vérifié à l'exécution** (2 démos) + fixtures |
| C# | 5 | **vérifié à l'exécution** (démo .NET 10) + fixtures |
| Java | 6 | **vérifié à l'exécution** (démo) + fixtures |
| C | 3 | **vérifié à l'exécution** (démo `-O0` et `-O2`) + fixtures |
| SQL (fichiers `.sql` et requêtes dans les chaînes JS/TS/Python) | 5 | testé statiquement (fixtures) ; mesuré sur le projet national |
| Go, PHP, Rust, C++ | 2 chacun | **expérimental** : fixtures statiques seulement |

Catalogue complet (avec l'équivalent creedengo quand il existe) :
[`catalogue.md`](../skill/catalogue.md).

## Lire les mesures CPU

Sous Linux, le CPU est lu par GNU `time`, au pas de **10 ms** : une médiane de 0 ms signifie
« moins de 10 ms », pas « zéro ». Un gain CPU affiché « 100 % » n'existe donc pas : le rapport
généré affiche une borne (« ≥ 96 % ») ou « < résolution ». Pour les programmes très courts, se
fier au temps mur.

## Scénario de démo (≤ 2 min)

1. **Le résultat national (30 s)** : [`evidence/national/README.md`](evidence/national/README.md),
   tableau « Mesure » — 100, 1 000 puis 10 000 visites, octets et lignes lues avant/après,
   équivalence de ce qu'affiche la page vérifiée à chaque essai.
2. **Une commande en direct (10 s)**, depuis la racine du dépôt :
   `node greenskill/skill/scripts/gs.mjs scan src`, en < 0,2 s, sans LLM. Sur le commit historique
   `e5e31e3` → 7 signalements dont `db.ts:55 [sql.unbounded-select/high]` (suffixe = confiance) ;
   le tri des 7 est au §4 du [rapport](rapport.md). Sur `main` (`a61b66d`, 4 déc.) → 43 candidats
   non triés ; commandes exactes pour les deux :
   [Reproductibilité](evidence/national/README.md#reproductibilité-4-déc-2026).
3. **Les démos (1 min)** :
   - `cs-string-concat` : l'exemple du sujet (concaténation C# en boucle → `StringBuilder`),
     CPU médian 390 → 20 ms, *p* = 6,7·10⁻⁷, verdict `improved` ;
   - `py-list-membership` : verdict **`trade-off`** (temps mur −97 %, RSS +25 %) : le skill
     montre le compromis et demande avant de garder ;
   - `c-strlen-loop/demo-O2.json` : **`no-gain`**, à `-O2` le compilateur fait déjà le travail ;
   - rapport généré : [`evidence/rapport-greenskill.html`](evidence/rapport-greenskill.html).

## Tests

```sh
node --test greenskill/skill/scripts/test/*.test.mjs   # moteur + mesure (ou .claude/skills/greenskill-analyser/scripts/test/*.test.mjs, lien symbolique)
node --test greenskill/tools/test/*.test.mjs           # démos signalées/propres, archive portable
cd greenskill && npm test             # les deux suites
```
