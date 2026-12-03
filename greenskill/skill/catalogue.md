# Catalogue GreenSkill

Généré par `gs.mjs rules --md`.

### `js.await-in-loop`

Requête attendue à chaque itération

- Langages — javascript, typescript, svelte
- Ressources — network
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Les requêtes indépendantes peuvent accumuler leur latence.
- Correction — Vérifier l’ordre et les limites, puis grouper les requêtes ou borner la concurrence.

### `js.request-in-loop`

Appel au réseau ou à la base dans une boucle

- Langages — javascript, typescript, svelte
- Ressources — network, db
- Sévérité / confiance — high / medium
- Support — verified
- Impact — Le nombre d’allers-retours peut croître avec la collection.
- Correction — Rechercher une API groupée ou mettre en cache les requêtes répétées.

### `js.find-in-loop`

Recherche linéaire répétée

- Langages — javascript, typescript, svelte
- Ressources — cpu
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Un parcours répété peut rendre le coût quadratique.
- Correction — Construire un Set ou une Map selon la sémantique de la recherche.

### `js.json-deep-clone`

Clonage par aller-retour JSON

- Langages — javascript, typescript, svelte
- Ressources — cpu, memory
- Sévérité / confiance — medium / high
- Support — verified
- Impact — La sérialisation crée une représentation intermédiaire.
- Correction — Vérifier les types et la sémantique avant de cibler la copie ou d’utiliser structuredClone.

### `js.regex-in-loop`

Expression régulière constante dans une boucle

- Langages — javascript, typescript, svelte
- Ressources — cpu, memory
- Sévérité / confiance — low / high
- Support — verified
- Impact — Chaque itération peut recréer l’objet RegExp.
- Correction — Réutiliser le motif si les drapeaux globaux ou sticky et lastIndex le permettent.

### `js.missing-cleanup`

Minuterie ou écouteur persistant

- Langages — javascript, typescript, svelte
- Ressources — cpu, memory
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Un composant remonté peut conserver ses anciens abonnements.
- Correction — Associer le démontage à clearInterval, removeEventListener ou un signal d’annulation.

### `js.full-lodash-import`

Import global de Lodash

- Langages — javascript, typescript, svelte
- Ressources — bundle
- Sévérité / confiance — low / high
- Support — verified
- Impact — Un import global peut inclure des fonctions inutilisées dans le bundle.
- Correction — Vérifier le bundle et importer les fonctions effectivement utilisées.
- Équivalent creedengo — GCI9 (partiel) : Règle limitée à Lodash ; GCI9 vise l'import global de toute bibliothèque.

### `js.layout-in-loop`

Lecture de géométrie dans une boucle

- Langages — javascript, typescript, svelte
- Ressources — render
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Une lecture après une mutation DOM peut forcer le recalcul du layout.
- Correction — Grouper les lectures puis les écritures.

### `js.string-concat-loop`

Accumulation de chaînes dans une boucle

- Langages — javascript, typescript, svelte
- Ressources — cpu, memory
- Sévérité / confiance — low / medium
- Support — verified
- Impact — Selon le moteur et l’usage du résultat, la concaténation peut multiplier les allocations.
- Correction — Comparer avec une accumulation de fragments suivie de join.

### `js.gpu-in-render-loop`

Allocation graphique répétée

- Langages — javascript, typescript, svelte
- Ressources — gpu, memory
- Sévérité / confiance — high / medium
- Support — verified
- Impact — Les allocations par image peuvent saturer le GPU et le ramasse-miettes.
- Correction — Réutiliser les ressources entre images et les libérer au démontage.

### `svelte.effect-write-read`

Effet qui modifie son propre état dépendant

- Langages — svelte
- Ressources — cpu, render
- Sévérité / confiance — high / medium
- Support — verified
- Impact — Une lecture suivie d’une écriture peut relancer l’effet.
- Correction — Calculer les valeurs dérivées avec $derived ou déplacer l’écriture dans un gestionnaire.

### `py.concat-loop`

Concaténation de chaînes dans une boucle

- Langages — python
- Ressources — cpu, memory
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — L’accumulation peut recopier plusieurs fois le préfixe.
- Correction — Accumuler les fragments dans une liste et joindre avec str.join.
- Équivalent creedengo — GCI105

### `py.list-membership-loop`

Appartenance à une liste dans une boucle

- Langages — python
- Ressources — cpu
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Le test peut parcourir la liste entière à chaque itération.
- Correction — Construire un set si les valeurs sont hachables.

### `py.request-in-loop`

Requête HTTP dans une boucle

- Langages — python
- Ressources — network
- Sévérité / confiance — high / medium
- Support — verified
- Impact — Chaque enregistrement peut déclencher son propre aller-retour.
- Correction — Rechercher une API groupée ou mettre en cache les requêtes identiques.

### `py.query-in-loop`

Requête de base de données dans une boucle

- Langages — python
- Ressources — db, io
- Sévérité / confiance — high / medium
- Support — verified
- Impact — Une requête par élément multiplie les échanges avec la base.
- Correction — Regrouper les accès avec une jointure ou un filtre IN et respecter les limites de paramètres.
- Équivalent creedengo — GCI72

### `py.iterrows`

Parcours ligne par ligne avec iterrows

- Langages — python
- Ressources — cpu
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Chaque ligne est matérialisée en Series.
- Correction — Évaluer une opération vectorisée ou itertuples si le parcours est nécessaire.

### `py.regex-in-loop`

Recherche regex constante dans une boucle

- Langages — python
- Ressources — cpu
- Sévérité / confiance — low / medium
- Support — verified
- Impact — Un objet compilé réutilisé évite la recherche dans le cache de motifs.
- Correction — Compiler une fois et vérifier le gain, car re met déjà les motifs en cache.

### `py.open-in-loop`

Ouverture de fichier dans une boucle

- Langages — python
- Ressources — io
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Les ouvertures répétées d’un même fichier peuvent multiplier les opérations I/O.
- Correction — Réutiliser le descripteur quand le fichier et sa durée de vie le permettent.

### `cs.string-concat-loop`

Concaténation de chaînes dans une boucle

- Langages — csharp
- Ressources — cpu, memory
- Sévérité / confiance — medium / high
- Support — verified
- Impact — Les chaînes immuables recopient le préfixe à chaque ajout.
- Correction — Employer StringBuilder puis appeler ToString une fois.
- Équivalent creedengo — GCI75

### `cs.count-gt-zero`

Comptage pour tester l’existence

- Langages — csharp
- Ressources — cpu, db
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Count() peut énumérer la source ou demander un agrégat à la base.
- Correction — Utiliser Any() si seul le résultat booléen est nécessaire.

### `cs.repeated-tolist`

Matérialisation dans une boucle

- Langages — csharp
- Ressources — cpu, memory
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — ToList ou ToArray peut recopier une collection à chaque itération.
- Correction — Matérialiser une fois si la source ne dépend pas de l’itération.

### `cs.httpclient-in-loop`

Nouveau HttpClient dans une boucle

- Langages — csharp
- Ressources — network, memory
- Sévérité / confiance — high / high
- Support — verified
- Impact — La création répétée peut empêcher la réutilisation des connexions.
- Correction — Réutiliser un client ou employer IHttpClientFactory.

### `cs.request-in-loop`

Requête asynchrone dans une boucle

- Langages — csharp
- Ressources — network, db
- Sévérité / confiance — high / medium
- Support — verified
- Impact — Chaque itération peut déclencher un nouvel aller-retour.
- Correction — Examiner les possibilités de requêtes groupées et préserver l’ordre requis.

### `java.string-concat-loop`

Concaténation de chaînes dans une boucle

- Langages — java
- Ressources — cpu, memory
- Sévérité / confiance — medium / high
- Support — verified
- Impact — Chaque résultat intermédiaire peut recopier le préfixe.
- Correction — Accumuler avec StringBuilder puis appeler toString après la boucle.

### `java.regex-in-loop`

Motif constant compilé dans une boucle

- Langages — java
- Ressources — cpu, memory
- Sévérité / confiance — medium / high
- Support — verified
- Impact — La compilation peut être répétée à chaque itération.
- Correction — Compiler un Pattern avant la boucle et réutiliser son matcher.
- Équivalent creedengo — GCI77 (partiel) : GCI77 vise tout Pattern.compile() hors contexte statique, pas seulement en boucle.

### `java.list-membership`

Recherche répétée dans une ArrayList

- Langages — java
- Ressources — cpu
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — contains peut effectuer un parcours par élément traité.
- Correction — Utiliser un HashSet auxiliaire si les clés sont stables.

### `java.explicit-boxing`

Allocation explicite d’un nombre encapsulé

- Langages — java
- Ressources — memory, cpu
- Sévérité / confiance — medium / high
- Support — verified
- Impact — Le constructeur crée un objet même lorsque la valeur pourrait rester primitive.
- Correction — Conserver le type primitif si possible ou utiliser valueOf.

### `java.query-in-loop`

Requête JDBC ou dépôt dans une boucle

- Langages — java
- Ressources — db, io
- Sévérité / confiance — high / medium
- Support — verified
- Impact — Chaque élément peut déclencher une requête supplémentaire.
- Correction — Rechercher une requête groupée ou précharger les données nécessaires.
- Équivalent creedengo — GCI72, GCI1 : GCI72 couvre JDBC, GCI1 les dépôts Spring.

### `java.logger-concat`

Concaténation dans un appel de journalisation

- Langages — java
- Ressources — cpu, memory
- Sévérité / confiance — low / medium
- Support — verified
- Impact — La chaîne est construite même lorsque le niveau est désactivé.
- Correction — Employer le format paramétré du logger ou garder l’appel derrière un test de niveau.

### `c.strlen-in-loop-condition`

Longueur de chaîne dans la condition de boucle

- Langages — c
- Ressources — cpu
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — strlen peut reparcourir la chaîne avant chaque itération.
- Correction — Calculer la longueur une fois si la chaîne reste stable.

### `c.allocation-in-loop`

Allocation dans une boucle

- Langages — c
- Ressources — cpu, memory
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Les allocations temporaires répétées ajoutent un coût de gestion du tas.
- Correction — Réutiliser un tampon lorsque sa taille et sa durée de vie le permettent.

### `c.realloc-plus-one`

Croissance d’un tampon par un seul élément

- Langages — c
- Ressources — cpu, memory
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — La copie répétée d’un tampon croissant peut devenir quadratique.
- Correction — Suivre la capacité et adopter une croissance géométrique avec contrôle du débordement.

### `sql.select-star`

Projection SELECT *

- Langages — sql
- Ressources — db, network
- Sévérité / confiance — low / high
- Support — verified
- Impact — La projection peut transférer des colonnes inutilisées.
- Correction — Nommer les colonnes requises par le consommateur.
- Équivalent creedengo — GCI74 (partiel) : GCI74 analyse le SQL dans le code Java, PHP et Python, pas les fichiers .sql.

### `sql.write-without-where`

Écriture SQL sans filtre

- Langages — sql
- Ressources — db, io
- Sévérité / confiance — high / medium
- Support — verified
- Impact — La requête peut modifier toutes les lignes de la table.
- Correction — Vérifier la portée et ajouter un filtre si l’opération cible un sous-ensemble.

### `sql.leading-like-wildcard`

Motif LIKE commençant par un joker

- Langages — sql
- Ressources — db
- Sévérité / confiance — medium / high
- Support — verified
- Impact — Un index B-tree ordinaire ne peut généralement pas exploiter ce préfixe.
- Correction — Vérifier EXPLAIN et évaluer un index adapté à la recherche de sous-chaîne.

### `sql.unbounded-select`

Lecture de table sans filtre ni limite

- Langages — sql
- Ressources — db, network
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Le résultat peut croître avec la table et un tri peut être nécessaire selon le plan.
- Correction — Paginer les lectures interactives ou traiter les exports par flux.
- Équivalent creedengo — GCI24 (partiel) : GCI24 analyse le SQL dans le code JS et Python, pas les fichiers .sql.

### `sql.function-in-where`

Transformation de colonne dans un filtre

- Langages — sql
- Ressources — db
- Sévérité / confiance — medium / medium
- Support — verified
- Impact — Une fonction sur la colonne peut empêcher l’usage d’un index ordinaire.
- Correction — Vérifier EXPLAIN et chercher un prédicat sargable ou un index d’expression.

### `go.defer-in-loop`

defer dans une boucle

- Langages — go
- Ressources — memory, io
- Sévérité / confiance — medium / high
- Support — static
- Impact — Les appels différés s’accumulent jusqu’au retour de la fonction.
- Correction — Fermer la ressource par itération avec une fonction de portée dédiée.

### `go.concat-loop`

Accumulation de chaînes dans une boucle

- Langages — go
- Ressources — cpu, memory
- Sévérité / confiance — medium / medium
- Support — static
- Impact — La concaténation peut recopier les chaînes précédentes.
- Correction — Utiliser strings.Builder si les fragments sont accumulés séquentiellement.

### `php.count-in-condition`

count répété dans une condition for

- Langages — php
- Ressources — cpu
- Sévérité / confiance — low / medium
- Support — static
- Impact — Un objet Countable peut recalculer la taille à chaque appel.
- Correction — Calculer la taille avant la boucle si la collection est stable et le comptage coûteux.
- Équivalent creedengo — GCI3

### `php.query-in-loop`

Requête de base de données dans une boucle

- Langages — php
- Ressources — db
- Sévérité / confiance — high / medium
- Support — static
- Impact — Les requêtes peuvent générer un aller-retour par élément.
- Correction — Examiner les jointures ou les requêtes groupées.
- Équivalent creedengo — GCI72

### `rust.clone-in-loop`

Clone dans une boucle

- Langages — rust
- Ressources — memory, cpu
- Sévérité / confiance — low / low
- Support — static
- Impact — Selon le type, clone peut copier des allocations.
- Correction — Vérifier le type et emprunter la valeur si sa durée de vie le permet.

### `rust.format-push-loop`

Chaîne formatée intermédiaire

- Langages — rust
- Ressources — memory, cpu
- Sévérité / confiance — medium / high
- Support — static
- Impact — format! alloue avant la copie dans la chaîne cible.
- Correction — Écrire directement dans la chaîne avec write! et std::fmt::Write.

### `cpp.value-parameter`

Paramètre de collection passé par valeur

- Langages — cpp
- Ressources — memory, cpu
- Sévérité / confiance — low / low
- Support — static
- Impact — Une valeur peut copier son stockage lorsque l’appel reçoit une lvalue.
- Correction — Vérifier le transfert de propriété et envisager const& pour une lecture seule.

### `cpp.endl-in-loop`

Vidage de flux par itération

- Langages — cpp
- Ressources — io
- Sévérité / confiance — medium / high
- Support — static
- Impact — std::endl force le vidage après le retour à la ligne.
- Correction — Écrire un retour à la ligne et vider le flux à la frontière requise.
