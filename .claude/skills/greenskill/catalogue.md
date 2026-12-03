# Catalogue d'anti-patterns GreenSkill

Chaque règle porte le même identifiant exact (`id`) que dans `scripts/detect.mjs`.

---

### `cs-concat-loop`
- **Langage :** `csharp`
- **Motif :** Concaténation de chaînes (`+=`) à l'intérieur d'une boucle `for`, `foreach` ou `while`.
- **Pourquoi ça gaspille (CPU / mémoire / énergie) :** `System.String` étant immuable, chaque itération alloue une nouvelle chaîne sur le tas managé et recopie l'intégralité des caractères précédents ($O(n^2)$ copies et pression sur le GC).
- **Correctif :** Accumuler dans un `StringBuilder` via `.Append(...)` et n'appeler `.ToString()` qu'une fois après la boucle.
- **Effet mesurable :** Réduit les allocations de $O(n)$ objets temporaires à un seul tampon et abaisse le temps CPU de plus de 90 % dès quelques centaines d'itérations.

### `cs-count-gt-zero`
- **Langage :** `csharp`
- **Motif :** Test d'existence LINQ via `.Count() > 0`, `.Count() != 0` ou `.Count() >= 1` au lieu de `.Any()`.
- **Pourquoi ça gaspille (CPU / mémoire) :** Sur un `IEnumerable<T>` différé (requête LINQ, itérateur), `.Count()` parcourt toute la séquence jusqu'au bout au lieu de s'arrêter dès le premier élément valide.
- **Correctif :** Remplacer `.Count() > 0` (et `.Count(pred) > 0`) par `.Any()` (ou `.Any(pred)`).
- **Effet mesurable :** Transforme un parcours complet $O(n)$ en arrêt immédiat $O(1)$ dès la première correspondance trouvée.

### `cs-repeated-tolist`
- **Langage :** `csharp`
- **Motif :** Appels `.ToList()` / `.ToArray()` répétés en chaîne ou en boucle, ou énumérations multiples d'un même `IEnumerable<T>` différé.
- **Pourquoi ça gaspille (CPU / mémoire) :** Re-matérialiser une liste ou ré-énumérer une requête LINQ réexécute les prédicats/projections et multiplie les tableaux intermédiaires dans le tas GC.
- **Correctif :** Composer le pipeline LINQ sans `.ToList()` intermédiaire et matérialiser une seule fois (`var list = query.ToList();`) avant plusieurs lectures.
- **Effet mesurable :** Divise par 2 (ou par $k$ lectures) les allocations de `List<T>` et le temps CPU de parcours sur la séquence.

### `ts-await-in-loop`
- **Langage :** `ts/js/svelte`
- **Motif :** `await` séquentiel dans une boucle `for` ou `while` sur des appels asynchrones indépendants.
- **Pourquoi ça gaspille (réseau / CPU / énergie) :** Sérialise des entrées-sorties indépendantes, prolongeant la durée d'occupation mémoire du Worker/client et le temps d'attente total.
- **Correctif :** Lancer les promesses indépendantes en parallèle avec `await Promise.all(items.map((item) => ...))`.
- **Effet mesurable :** Ramène la latence totale de la somme $\sum t_i$ au maximum $\max t_i$ (gain typique de 70 à 90 % dès 6 à 10 appels I/O).

### `ts-find-in-loop`
- **Langage :** `ts/js/svelte`
- **Motif :** Appel `.find(...)`, `.findIndex(...)` ou `.includes(...)` sur un tableau à l'intérieur d'une boucle ou d'un callback d'itération (`.map`, `.filter`, `.forEach`).
- **Pourquoi ça gaspille (CPU / énergie) :** Imbrique une recherche linéaire $O(m)$ dans une boucle $O(n)$, générant une complexité quadratique $O(n \times m)$ et des défauts de cache CPU.
- **Correctif :** Pré-indexer la collection de référence avant la boucle dans un `Set` (pour `.includes`) ou une `Map` indexée par clé (pour `.find`).
- **Effet mesurable :** Abaisse la complexité à $O(n + m)$ et réduit le temps CPU de plus de 95 % au-delà de quelques centaines d'éléments.

### `ts-json-deep-clone`
- **Langage :** `ts/js/svelte`
- **Motif :** Clonage profond via `JSON.parse(JSON.stringify(obj))`.
- **Pourquoi ça gaspille (CPU / mémoire) :** Sérialise tout le graphe d'objets en chaîne UTF-16 temporaire puis le re-parse caractère par caractère, doublant le travail CPU et les allocations éphémères.
- **Correctif :** Utiliser l'API native `structuredClone(obj)` (ou une copie superficielle `{ ...obj }` si les sous-objets sont immuables).
- **Effet mesurable :** Supprime la chaîne JSON intermédiaire et réduit de 40 à 70 % le temps CPU et la pression mémoire du clonage.

### `ts-uncleaned-interval`
- **Langage :** `ts/js/svelte`
- **Motif :** `setInterval(...)` sans appel à `clearInterval(...)` associé dans le module ou composant.
- **Pourquoi ça gaspille (CPU / réseau / énergie) :** Laisse tourner indéfiniment un timer orphelin après démontage de la vue, réveillant le processeur et déclenchant des requêtes réseau en arrière-plan.
- **Correctif :** Conserver l'identifiant retourné (`const id = setInterval(...)`) et appeler `clearInterval(id)` au nettoyage (`onDestroy` ou fonction de retour de `$effect`).
- **Effet mesurable :** Réduit à zéro les réveils CPU périodiques et les requêtes résiduelles dès la sortie du composant.

### `ts-regex-in-loop`
- **Langage :** `ts/js/svelte`
- **Motif :** Instanciation `new RegExp(...)` à l'intérieur d'une boucle ou d'une itération de tableau.
- **Pourquoi ça gaspille (CPU / mémoire) :** Recompile l'automate d'expression régulière et réalloue un objet `RegExp` à chaque tour de boucle alors que le motif est invariant.
- **Correctif :** Extraire le littéral `/motif/` ou l'instance `const rx = new RegExp(...)` une seule fois hors de la boucle.
- **Effet mesurable :** Élimine $n - 1$ compilations d'automates et diminue de 50 à 90 % le temps CPU de validation en boucle.

### `ts-unbounded-fetch`
- **Langage :** `ts/js/svelte`
- **Motif :** `fetch(...)` sur une ressource statique (`.json`, `.csv`, `.svg`, `/data/`, `/static/`) sans mémoïsation mémoire ni politique de cache explicite.
- **Pourquoi ça gaspille (réseau / CPU / énergie) :** Retransfère et re-décode les mêmes octets immuables à chaque appel ou affichage, gaspillant bande passante mobile et cycles radio.
- **Correctif :** Mémoïser la promesse de chargement en module (`cache ??= fetch(...)`) et/ou activer `{ cache: 'force-cache' }` ou le Cache API.
- **Effet mesurable :** Élimine 100 % des requêtes réseau et parsings redondants après le premier chargement de la ressource statique.

### `ts-full-lodash-import`
- **Langage :** `ts/js/svelte`
- **Motif :** Import global du paquet CommonJS `lodash` (`import _ from 'lodash'`, `import { ... } from 'lodash'` ou `require('lodash')`).
- **Pourquoi ça gaspille (réseau / CPU / mémoire) :** Embarque le monolithe `lodash` non éliminable au tree-shaking (~71 ko non compressé), alourdissant le transfert 4G et le parsing JS au démarrage.
- **Correctif :** Utiliser les primitives natives ES (`Set`, `Array.prototype`, `Object.groupBy`) ou un sous-chemin ciblé (`import debounce from 'lodash/debounce'`).
- **Effet mesurable :** Économise ~24 ko gzippés (~71 ko de JS parsé) sur le bundle et accélère le démarrage à froid.

### `svelte-effect-write-read`
- **Langage :** `svelte`
- **Motif :** Bloc réactif Svelte 5 `$effect(() => { ... })` qui réassigne ou mute une variable d'état qu'il lit également sans `untrack`.
- **Pourquoi ça gaspille (CPU / énergie) :** Provoque un double cycle de planification réactive (voire une boucle de ré-exécution) sur le thread principal au lieu d'un calcul dérivé paresseux.
- **Correctif :** Remplacer la synchronisation d'état impérative par `const valeur = $derived(...)`, ou isoler la lecture non suivie dans `untrack(() => ...)`.
- **Effet mesurable :** Divise par deux les passes de mise à jour réactive par mutation et élimine tout risque d'emballement du thread UI.

### `sql-select-star`
- **Langage :** `sql`
- **Motif :** Projection universelle `SELECT * FROM ...`.
- **Pourquoi ça gaspille (mémoire / réseau / CPU) :** Lit sur disque, désérialise et transfère toutes les colonnes (y compris texte long), et empêche les parcours couvrants uniquement par index (`covering index`).
- **Correctif :** Lister explicitement les seules colonnes nécessaires (`SELECT id, title FROM ...`).
- **Effet mesurable :** Réduit le volume d'octets lus par ligne proportionnellement aux colonnes omises et débloque les scans d'index couvrants SQLite/D1.

### `sql-n-plus-one`
- **Langage :** `sql`
- **Motif :** Exécution d'un `SELECT` à l'intérieur d'une boucle procédurale (`LOOP` / `WHILE`) ou répétition unitaire de `SELECT ... WHERE col = ...` par clé.
- **Pourquoi ça gaspille (CPU / réseau / énergie) :** Multiplie par $N$ l'analyse de requête, les allers-retours I/O et les traversées d'arbre B au lieu d'opérer ensemblistement.
- **Correctif :** Remplacer la boucle de requêtes par une seule requête ensembliste utilisant `JOIN` ou `WHERE col IN (...)`.
- **Effet mesurable :** Ramène $N + 1$ exécutions de requêtes à 1 seule passe ensembliste, divisant la latence SQL d'un facteur 10 à 100 selon $N$.

### `sql-missing-index`
- **Langage :** `sql`
- **Motif :** Filtre `SELECT ... FROM ... WHERE <col>` sur une colonne hors clé primaire `id` sans `CREATE INDEX` correspondant ni indication d'index (`-- index: <col>`, `INDEXED BY`, `/*+ INDEX`) dans le fichier (heuristique statique par DDL/commentaire).
- **Pourquoi ça gaspille (CPU / mémoire / énergie) :** Force le moteur SQL à balayer séquentiellement toute la table (`FULL TABLE SCAN`, $O(n)$ pages lues) à chaque requête filtrée.
- **Correctif :** Créer l'index couvrant le prédicat (`CREATE INDEX idx_table_col ON table(col);`) ou documenter l'index existant en migration via `-- index: table(col)`.
- **Effet mesurable :** Passe la recherche d'un balayage linéaire $O(n)$ lignes lues à une descente d'arbre B en $O(\log n)$ lectures de pages.
