# Brainstorm — défi « All in sur l'expérience utilisateur » (CGI)

> **Version 6, 3 déc. 21 h 20 : on marche dans la salle, à la première ou à la troisième personne (§14). Construite et testée sur `/casino`** : marche libre, trois vues, invites « E · Jouer », clics sur les machines, manette tactile. La vue isométrique de la v5 (§13) reste la « vue d'ensemble ». Retouche de 22 h 20 : souris prise dès l'entrée (plus de clic pour regarder), course avec Maj, caméra par-dessus l'épaule, sol réfléchissant, lampes, lambris, guichet « CAISSE FERMÉE ».
> Version 5, 3 déc. 20 h 25 : la salle devient une scène 3D (§13). Demande du propriétaire : un personnage 3D, plusieurs tables, une pile de jetons qui monte.
> Version 4, 3 déc. 19 h 45, branche `dev`. Remplace la table de bluff des versions 1 et 2 (résumé de leur critique en §2).
> Lots : 500 € / 200 € / 100 € (Amazon). Thème officiel du défi : **ergonomie et accessibilité**.
> **Construit et testé : `/hasards/dates`.** Les §3, §4 et §8 décrivent la version 3 ; ce qui a changé en la construisant est en §12, qui fait foi.

## 0. L'idée, et pourquoi personne d'autre ne l'aura

**« Faites vos dates »** : une roulette dont les cases sont les années du musée.

Le sujet couvre 2006 à 2046, soit **41 années** : 2006, puis les 20 Nuits passées (2007 à 2026), puis les 20 Nuits à venir (2027 à 2046). Une roulette, c'est un zéro, des cases noires et des cases rouges. Donc :

| Roulette | Musée |
|---|---|
| Le zéro | 2006, l'année d'avant la première Nuit |
| 20 cases noires | 2007 à 2026 : le passé, déjà à l'encre |
| 20 cases rouges | 2027 à 2046 : le futur, encore en jeu |
| Le tapis de mises | Les 40 plaques du sol du couloir, dépliées |
| « Rien ne va plus » | Les souvenirs qui s'effacent |

Les couleurs de la spec sont déjà celles d'une roulette : encre noire, vermillon, laiton. Et les trois jetons que le visiteur mise dans le couloir sur des souvenirs de 2046 sont, littéralement, trois mises sur des numéros rouges.

Cette coïncidence n'existe que cette année, avec ce sujet et cette 20ᵉ édition. Aucune autre équipe ne peut l'avoir par hasard, et le jury verra que la fonctionnalité a été pensée pour ce musée.

## 1. Ce qui existe déjà dans le monde

| Référence | Ce que c'est | Ce qu'on en retient | Ce qu'on ne reprend pas |
|---|---|---|---|
| **Timeline** (jeu de cartes), **Wikitrivia** (2020), **Flashback** du New York Times | Placer des évènements dans l'ordre des dates | Deviner une date est un plaisir éprouvé, compris en cinq secondes | Leur règle de placement : la nôtre est une mise sur un intervalle |
| **Bad News** (Cambridge) | Jeu qui « vaccine » contre la désinformation en faisant jouer ses techniques | Une étude de 2020 (environ 15 000 joueurs) mesure une baisse d'environ 21 % de la fiabilité perçue des fausses nouvelles. Les réplications sont plus mitigées : à citer avec prudence | Le rôle du menteur |
| **Recherche 2025–2026 sur la confiance des IA** | Plusieurs articles montrent que la confiance annoncée par un modèle de langage suit mal sa justesse : il se dit sûr de réponses fausses mais plausibles | C'est le cœur de notre composante IA : comparer ce que l'IA annonce et ce qu'elle réussit | — |
| **Paris mutuels et marchés de prédiction** | Miser sur l'avenir, les cotes venant des mises | Déjà la mécanique du couloir (trois jetons sur 2046) | — |
| **Museum of Jurassic Technology** (Los Angeles) | Un musée qui mêle pièces réelles et inventées sans le dire. *Cité de mémoire, non vérifié ce soir.* | L'idée d'une « collection insolite » où le visiteur doit juger | Le mélange non signalé : chez nous tout est démenti ou sourcé |
| **Roulette comme frise chronologique** | Rien trouvé en ligne ce soir | La piste semble libre | — |

Les mécaniques de jeu ne sont pas protégées par le droit d'auteur ; on ne reprend ni nom, ni carte, ni visuel d'un jeu existant.

## 2. Pourquoi la table de bluff (v1, v2) ne suffisait pas

- **« Une IA qui bluffe » est une piste écrite dans le défi.** D'autres équipes la prendront : pas originale par définition.
- **C'était un vrai-ou-faux habillé.** Deux phrases à lire, un choix binaire, cinq fois : beaucoup de lecture, peu de jeu.
- **Rien de visuel n'appartenait au musée.** Des cartes et des jetons, comme partout.
- **L'IA mentait sur commande.** Un mensonge scripté démontre moins qu'une vraie erreur.
- **Le contenu coûtait cher** : pour chaque carte, des bluffs, des indices, trois réponses, une relecture.

On garde de la v2 : les sources à chaque révélation, le geste unique, le casino sans ses pièges, la graine `?donne=jury`, les deux skills.

## 3. Le jeu

**Un tour :**
1. Une œuvre est annoncée **sans sa date** : « Le dernier litre d'essence au plomb vendu pour une voiture. »
2. **L'IA obscure mise la première**, à voix haute : « Je dirais 2018. Sûre à 90 %. » Ses jetons se posent sur le tapis.
3. Le visiteur pose jusqu'à 3 jetons où il veut. Plus la mise est précise, plus elle rapporte :

| Mise | Couvre | Rapporte | En clair |
|---|---|---|---|
| Couleur (noir ou rouge) | 20 ans | 2 fois | « C'est déjà arrivé » ou « pas encore » |
| Dizaine | 10 ans | 4 fois | |
| Quinte | 5 ans | 8 fois | |
| Plein | 1 an | 40 fois | L'année exacte |

4. « Rien ne va plus. » La bille tourne et **s'arrête sur la vraie année**. Le cartel s'ouvre avec sa source.
5. Le râteau paie ou ramasse, pour le visiteur et pour l'IA.

**Le détournement, dit en une ligne sur la table :** « Ici la bille ne tombe pas au hasard. Elle tombe sur la vérité. Le seul hasard, c'est ce que vous ignorez. »

**Ce que les mises apprennent sans un mot d'explication :** on peut répartir ses jetons (un sur la couleur, un sur la dizaine, un sur l'année). Être précis rapporte plus et rate plus souvent. C'est exactement la différence entre être sûr et avoir raison.

**Les cartes rouges sont le piège.** Certaines œuvres sont des souvenirs de 2046 : elles n'ont pas encore eu lieu. « Premier antibiotique trouvé dans le compost d'une cantine » est rouge (2033, souvenir) ; « antibiotique trouvé dans des bactéries du sol » est noir (2015, réel, à vérifier). Qui a visité le couloir a vu les dates : **le musée est l'antisèche**, comme un joueur qui compte les cartes.

**Une partie :** 5 tours, 6 jetons au départ, fin automatique, aucune limite de temps. Le premier tour ne propose que les couleurs ; les mises précises arrivent au deuxième.

**La fin :**
- Deux piles de jetons côte à côte : la vôtre, celle de l'IA.
- Le chiffre calculé, jamais écrit à la main : « L'IA s'est dite sûre à 90 % quatre fois. Elle a eu raison deux fois. »
- Une phrase : « Une IA annonce sa confiance. Elle ne la mesure pas. Demandez la source. »
- Le lot : avec au moins vos 6 jetons de départ, la maison offre un jeton rouge de plus pour l'aile 2046.

## 4. La composante IA

| Rôle | Comment | Pourquoi c'est utile et pas décoratif |
|---|---|---|
| **L'IA joue à la même table, à l'aveugle** | Un modèle de langage reçoit la description de l'œuvre, **sans la fiche ni la date**, et répond : une année, une confiance, une phrase. On ne lui dit pas que certaines œuvres sont des souvenirs du futur. | Ses erreurs sont de vraies erreurs. Elle peut dater avec aplomb un évènement qui n'a pas eu lieu : c'est l'« obscure IA » du sujet, observée en direct. |
| **Sa mise suit une règle publique** | 90 % et plus : plein. 70 à 89 % : quinte. 50 à 69 % : dizaine. Moins : couleur. | Le visiteur voit ce que vaut une confiance annoncée quand elle doit se payer. |
| **Le bilan compare l'annoncé et le réussi** | Calcul sur les tours joués, et sur toutes les cartes dans la page « Comment joue l'IA » | C'est la leçon du jeu, appuyée sur la recherche citée en §1. |
| **Le choix des cartes s'adapte** | Algorithme dans le navigateur : il ressert les périodes où vous hésitez | Mémorisation |

**Honnêteté des données :**
- Les réponses de l'IA sont générées une fois, à l'aveugle, puis conservées dans le dépôt avec le nom du modèle, la date et le texte brut. Rien n'est retouché.
- On affiche le résultat mesuré, quel qu'il soit. Si l'IA est bonne, la phrase de fin le dit (« Elle a eu raison 9 fois sur 10 : fiable ce soir, vérifiable toujours »).
- Le serveur ne reçoit que des identifiants de cartes : aucun texte libre, rien à modérer.
- Si le modèle est indisponible, le jeu tourne avec les réponses conservées.

## 5. Ce que le jury voit, critère par critère

| Critère | La preuve à l'écran ou dans le dépôt |
|---|---|
| Pertinence | Le tapis est la frise du musée. Chaque tour apprend une date et ouvre une source. |
| Intégration | Mêmes années, mêmes plaques, mêmes jetons que le couloir. En entrant, les trois mises du visiteur sont déjà posées sur leurs cases rouges. Deux cartels du couloir cachent leur date sous un tampon « En quelle année ? ». Le lot sert dans l'aile 2046. |
| Mécanique casino | Roulette complète : tapis, types de mise, bille, râteau, zéro. Détournée : la bille dit la vérité. |
| Composante IA | Un adversaire réel, dont on mesure la confiance. Page « Comment joue l'IA ». |
| Qualité de l'expérience | Un geste (poser un jeton), un tour en 15 secondes, premier tour guidé. |
| Qualité technique | Moteur pur testé, calcul des gains vérifié par des tests de propriétés, accessibilité testée automatiquement. |
| Bonus casino | Liste numérotée dans le README (§6). |
| Bonus démo | Site en ligne et lien `?donne=jury`. |
| Aucun argent réel | Écrit dans les règles de la maison. |

## 6. Références casino en plus (+1 chacune)

| # | Référence | À qui |
|---|---|---|
| 1 | Page 404 : « Rien ne va plus. La bille est tombée sur 404. » | Équipe musée |
| 2 | « Main du hasard » : lancer la roue pour être emmené devant une année au hasard | Équipe musée + moi |
| 3 | Le billet de fin est un **ticket à gratter** : gratter fait réapparaître ce qui s'effaçait | Moi |
| 4 | Les piles de jetons servent de graphique (vous, l'IA, tous les visiteurs) | Moi |
| 5 | Sons synthétisés (bille, jeton), coupés par défaut | Moi |
| 6 | Taper `tapis` pousse tous vos jetons sur la case sous le curseur | Moi |
| 7 | Message dans la console : « La maison gagne toujours. Sauf ici. » | Moi |
| 8 | Page « Règles de la maison », avec la table des gains | Moi |
| 9 | Mention détournée : « Douter comporte des bénéfices. » | Moi |
| 10 | Annonces du croupier : « Faites vos dates », « Les jeux sont faits », « Rien ne va plus » | Moi |

**Un casino sans ses pièges :** partie courte qui s'arrête seule, pas de série à entretenir, pas de relance après une perte. L'écart affiché après un raté (« à 3 ans près ») est une information vraie, pas un appât.

## 7. Ergonomie et accessibilité

- Le tapis est une **grille de boutons HTML**, par-dessus la scène 3D : 10 colonnes sur ordinateur, 5 sur téléphone (chaque ligne est alors une quinte, cases d'au moins 44 px).
- Flèches du clavier pour parcourir le tapis, Entrée pour poser, Retour arrière pour reprendre.
- Chaque case s'annonce en clair : « 2021, passé ». Passé et futur se distinguent par la couleur **et** par le motif (plein, hachuré).
- La mise en cours et le résultat sont annoncés (`aria-live`).
- Animations réduites : la bille est remplacée par un fondu sur la case gagnante.
- La salle s'ouvre aussi sans la 3D : lien dans le plan du musée et adresse directe.

## 8. Pile technique (inchangée, allégée)

- **TypeScript strict.** Rust ou WASM n'apportent rien ici.
- **Moteur pur** `(état, action) → état` : tapis, mises, gains, mise de l'IA, bilan. Tests **Vitest** + **fast-check** (par exemple : « une mise qui couvre n années ne rapporte jamais plus que 40 ÷ n »).
- **Interface en Svelte 5**, compilée en élément web si le musée n'est pas en Svelte ; composant React si l'équipe part sur React Three Fiber.
- **Données :** un seul fichier de cartes (description, année, réel ou souvenir, source) partagé avec le couloir, et un fichier des réponses de l'IA.
- **Playwright + axe-core** : une partie complète au clavier, sur écran de téléphone, zéro erreur console.
- **Web Audio** pour les sons, aucune bibliothèque d'animation.

Plus besoin de la v2 : pas de bluffs à écrire, pas de réponses à trois questions, pas de sceau SHA-256, pas de contrôle de diffamation. Le contenu se réduit à une ligne et une source par carte.

## 9. Critique de cette version

| Faiblesse | Gravité | Parade |
|---|---|---|
| Mal exécuté, c'est un quiz de dates déguisé | Forte | Le tapis, la répartition des mises et le duel avec l'IA doivent se sentir dès le premier tour : premier tour guidé, IA qui mise avant vous |
| L'IA peut être trop bonne (ou trop mauvaise) pour que la leçon porte | Moyenne | On affiche la mesure réelle ; trois phrases de fin selon le résultat. Choisir des cartes peu connues |
| L'authenticité dépend d'une génération vraiment à l'aveugle | Forte | Le modèle ne doit jamais voir les dates : script dédié, sortie brute conservée |
| 41 cases au lieu de 37 | Faible | Assumé et expliqué : c'est la roulette de ce musée |
| L'année exacte d'un souvenir fictif est arbitraire | Faible | La couleur « pas encore arrivé » se devine par raisonnement ; l'année exacte récompense la visite |
| Dépend du fichier de cartes de l'équipe musée | Moyenne | Format commun à fixer ce soir |

## 10. Ce qu'il me manque

1. **Le cadre du musée 3D** et l'hébergeur.
2. **Les cartes :** 12 à 14 œuvres datées. Les 6 réelles et les 7 souvenirs de la spec en donnent 13 ; il faut vérifier les sources des réelles. Aucune ne l'est.
3. **Quel modèle joue l'IA**, et l'autorisation de lancer la génération à l'aveugle (un agent séparé qui ne voit pas les dates, ou le modèle Cloudflare de l'équipe).
4. **L'accord de l'équipe musée** : tampon « En quelle année ? » sur deux cartels, mises du couloir visibles sur le tapis.

## 11. Ordre de construction et coupes

1. Moteur : tapis, mises, gains, tests.
2. Tapis jouable au clavier avec les cartes de la spec, bille, râteau.
3. L'IA à la table (réponses conservées), fin de partie, lot.
4. Intégration : mises du couloir sur le tapis, tampon sur deux cartels.
5. Références bonus.

**À couper en premier :** ticket à gratter → sons → `tapis` → choix adaptatif des cartes → tampon dans le couloir. **À ne jamais couper :** les sources, le clavier, l'IA à l'aveugle, le lot, le fonctionnement sans réseau.

## 12. Version 4 : dernières faiblesses corrigées, et ce qui est construit

Découverte en ouvrant le dépôt : l'application de Rayane (`feat/corridor`) existe déjà, en SvelteKit, avec une première table CGI (`/hasards`, le bluff). La roulette est donc une **seconde table de la même salle**, dans la même application, avec ses jetons, sa pastille d'honneur et ses sons. Aucune dépendance ajoutée.

| Faiblesse de la v3 | Correction construite |
|---|---|
| L'IA annonçait son année : il suffisait de la copier | **Mise scellée.** Elle n'annonce que sa précision et sa confiance (« Je mise une rangée. Sûre à 85 % ») ; son année s'ouvre avec la bille |
| L'IA était un décor à côté du jeu | **On peut parier sur elle** (« elle a l'année exacte » / « elle se trompe », ×2). Sa confiance annoncée devient une information à lire pour miser : c'est l'utilité du jeu |
| IA enregistrée seulement, donc discutable comme « composante IA » | **Modèle en direct** (`/api/dates`, Workers AI, une réponse par carte gardée en mémoire) ; s'il ne répond pas, la table rejoue la partie enregistrée et **le dit** |
| Le zéro ne servait à rien | **2006 est une carte** (départ de New Horizons, source NASA) et **n'a pas de couleur** : seul un plein le touche. C'est l'avantage de la maison d'une vraie roulette (41 cases, plein payé 40) |
| Une donne pouvait ne contenir que du passé | Chaque donne : **3 années écrites + 2 souvenirs de 2046**, numérotée et rejouable (`?donne=3`) |
| Conclusion écrite d'avance | Le bilan est **calculé** sur la partie jouée : confiance moyenne annoncée, années exactes, cartes passées ; la phrase finale en dépend |
| Bibliothèque de tests à ajouter | Aucune : boucles exhaustives sur les 41 cases dans Vitest |

**Ce que l'IA a répondu à l'aveugle** (Claude Haiku 5.5, 3 déc. 2026, réponses gardées telles quelles dans `src/data/dates.json`) : 11 années données sur 19 cartes, 10 exactes, une erreur annoncée à 35 % de confiance (l'enzyme : 2020 au lieu de 2018), et **aucune année sur les 7 souvenirs de 2046**. C'est le propos du musée, obtenu sans le forcer : ce qui est écrit, elle le sait ; ce qui reste à écrire, elle ne le mise pas.

**Fichiers** : `src/lib/roulette.ts` (moteur pur) et `roulette.test.ts` (18 tests), `src/lib/components/Tapis.svelte` (tapis au clavier), `src/routes/hasards/dates/+page.svelte`, `src/routes/api/dates/+server.ts`, `src/data/dates.json`, `e2e/dates.e2e.ts`.

**Reste ouvert** : le modèle en direct n'a pas pu être essayé en local (la liaison IA demande un compte Cloudflare connecté) ; seul le repli enregistré est vérifié de bout en bout. À contrôler après le premier déploiement.

## 13. Version 5 : « Nuit d'encre », la salle en 3D

### 13.1 Ce que le défi impose à cette idée
Un casino 3D « posé là » échoue sur trois critères : pas d'IA, pas de lien avec le musée (« une machine à sous dans un coin du site ne suffit pas »), mécanique non détournée. Les trois réponses :
- **L'IA est la coéquipière.** Une seule pile de jetons, partagée. Avant chaque mise elle propose la sienne avec sa confiance ; le visiteur la laisse jouer ou joue seul. Apprendre quand se fier à elle est la valeur du jeu.
- **La dette est celle du musée.** Six mises, pas de chronomètre (un compte à rebours est un motif de casino et un obstacle d'accessibilité) : atteindre 30 jetons rachète un souvenir de 2046 avant qu'il ne s'efface.
- **Trois tables détournées sur les données du musée** : machine à sous des hasards heureux (aligner ce qu'on cherchait, l'accident, la découverte), course des paris (les réussites courent à la vitesse de leur durée réelle), roulette des dates (moteur `src/lib/roulette.ts`, déjà testé).

Mécaniques reprises de « Gamble With Your Friends » : le compte commun, la dette, le nombre de coups limité. Rien de son nom, de ses personnages ni de son apparence.

### 13.2 Le passage du musée à la salle : les risques
| Risque | Parade |
|---|---|
| Deux sites séparés : le défi exige « directement intégrée au projet principal » | Une seule application, une seule origine : la salle est une route de ce dépôt (`/casino`), jamais un autre déploiement |
| L'état se perd : `Visit` est créé dans la page du couloir, il disparaît dès qu'on change de page (déjà vrai pour `/hasards`) | La salle a sa propre pile et rend son résultat par `localStorage` (pastille, souvenir racheté), comme la pastille actuelle |
| Écran vide pendant le chargement de la 3D en 4G | Squelette HTML rendu par le serveur, code 3D préchargé quand la fin du couloir s'affiche, ouverture de la porte comme masque de chargement |
| Deux contextes WebGL si le musée passe aussi en three.js : plantage sur téléphone | Une seule version de `three` dans `package.json` ; libérer la scène en quittant, ou un seul canevas dans la mise en page commune |
| Perte du contexte WebGL sur téléphone, WebGL absent, mouvement réduit | Bascule automatique sur la « vue simple » : les mêmes jeux en HTML (la table `/hasards/dates` actuelle en est la première) |
| Conflits avec le travail de Rayane | Fichiers nouveaux uniquement, plus un lien de porte |

État du dépôt au 3 déc. 20 h 15 : aucun musée three.js sur GitHub, le couloir est en 2D et `docs/spec.md` interdit un moteur 3D. La salle 3D derrière une porte demande l'accord de Rayane.

### 13.3 Pile technique
| Choix | Raison |
|---|---|
| SvelteKit 3, Svelte 5, TypeScript : l'application existante | Une application, un déploiement, l'état et les styles partagés |
| `three` 0.187 + `@threlte/core` 8.7 + `@threlte/extras` 9.23 (MIT) | Threlte est la couche Svelte 5 de three.js : scène déclarative, rendu à la demande, clics sur les objets |
| Rendu WebGL 2, pas WebGPU | Marche sur tous les téléphones ; pour deux cents objets WebGPU n'apporte rien et ajoute un risque la nuit du concours |
| Géométrie écrite en code, aucun modèle ni texture | Rien à télécharger, rien à créditer, le style reste le nôtre |
| Jetons en `InstancedMesh`, densité de pixels plafonnée à 2, halo lumineux sur ordinateur seulement | 60 images par seconde sur téléphone |
| Animations avec `svelte/motion` et la boucle de Threlte | Pas de GSAP (licence non libre, dépôt en GPL-3.0), pas de moteur physique (Rapier pèse 15 Mo décompressé) |
| Interface de jeu en HTML par-dessus la scène | Clavier, lecteur d'écran, texte net ; réutilise les moteurs testés |

Écartés : Babylon.js et PlayCanvas (plus lourds, hors Svelte), React Three Fiber (ajouterait React), Unity ou Godot en export web (dizaines de Mo), Rust et Bevy en WebAssembly (trop lent à construire cette nuit).

### 13.4 Direction visuelle : « Nuit d'encre »
Le couloir est de l'encre sur du papier ; la salle inverse la palette. Franchir la porte, c'est passer du papier à la nuit.
- **Maquette de papier, de nuit** : une boîte ouverte vue de dessus (caméra orthographique fixe), murs et sol à l'encre, arêtes tracées en papier.
- **Néons vermillon** pour seules couleurs vives : une enseigne par table, le liseré de la table active. Vermillon éclairci (`#f0564a`) pour tenir un contraste de 4,5:1 sur l'encre.
- **Laiton** pour les jetons : la pile commune grandit physiquement entre le personnage et l'IA, le compteur défile comme un compteur de machine à sous.
- **Le personnage** : un pion de papier avec la pastille rouge du musée, qui se déplace par petits bonds.
- **L'IA** : une sphère d'encre flottante à l'œil vermillon, qui regarde la table sur laquelle elle veut miser.
- **Téléphone** : on touche une table pour s'y rendre, la caméra cadre la table active, les mises sont dans un panneau en bas d'écran.

### 13.5 Ordre de construction (fin des fonctionnalités à 02 h 00)
1. Salle, personnage, pile commune, roulette jouable en 3D, vue simple.
2. Proposition de l'IA sur la pile commune, dette, fin.
3. Machine à sous.
4. Course, néons, réglages téléphone.

Coupes, dans l'ordre : la course, le halo lumineux, les animations de trajet.

## 14. Version 6 : marcher dans la salle (proposition du 3 déc., 21 h 20)

Demande du propriétaire : diriger le personnage au clavier (ZQSD ou WASD), en première ou troisième personne, et jouer aux tables « comme dans Gamble With Your Friends ».

### 14.1 Ce qu'on prend du jeu, et ce qu'on ne prend pas

- **Pris (genre et mécaniques)** : on marche soi-même entre les machines ; une cagnotte commune et une dette (déjà là) ; on s'approche d'une machine et on l'actionne à la main ; des objets qui modifient un coup.
- **Pas pris** : son nom, ses personnages, ses décors, ses étages, son humour (membres vendus contre des tickets). Notre salle garde l'encre, le papier et le vermillon du musée.
- **Écart voulu** : pas de chrono de cinq minutes. Le thème du défi est l'accessibilité ; la limite reste « cinq coups ».

### 14.2 Commandes

| Support | Se déplacer | Regarder | Agir |
|---|---|---|---|
| Clavier + souris | `event.code` KeyW/A/S/D (donc ZQSD sur AZERTY sans réglage) et flèches | souris, pointeur verrouillé après un clic ; sinon glisser | E ou Entrée : jouer ; V : changer de vue ; Échap : rendre la souris |
| Clavier seul | idem | Q/E du clavier physique ou flèches gauche/droite pour tourner | idem |
| Téléphone | manette tactile à gauche | glisser à droite | bouton « Jouer » qui apparaît près d'une table |
| Mouvement réduit, ou sans WebGL | les boutons de table actuels (le personnage s'y rend seul) | vue isométrique fixe actuelle | panneau HTML actuel |

Trois vues : première personne (caméra à hauteur de tête, pion masqué), troisième personne (caméra derrière l'épaule), vue d'ensemble isométrique (l'actuelle, gardée pour le mouvement réduit).

### 14.3 Jouer « à la main »

Près d'une table, une invite « E · Jouer » s'affiche ; la caméra vient se poser devant la machine. On agit alors sur l'objet lui-même : cliquer le levier, cliquer une case de la roue, toucher un coureur. Le panneau HTML devient un bandeau bas qui porte le texte à lire (carte, proposition de l'IA, résultat, sources) et les mêmes actions au clavier : rien n'est jouable seulement à la souris.

### 14.4 Technique

| Besoin | Choix | Pourquoi |
|---|---|---|
| Regard souris | `PointerLockControls` de three.js | déjà installé, MIT |
| Collisions | calcul direct : quatre murs et trois obstacles | une salle carrée n'a pas besoin de moteur physique ; Rapier ajouterait un gros fichier WASM |
| Si le décor se complique | `Octree` + `Capsule` de three.js (exemple officiel `games_fps`) | déjà installés, MIT |
| Manette tactile | une trentaine de lignes maison | évite une dépendance (nipplejs possible, licence à vérifier) |
| Personnage | le pion de papier actuel | 0 octet ; le robot animé CC0 des exemples three.js existe, mais « science-fiction » contredit la direction artistique |
| Décor | géométrie dessinée dans le code | aucune maquette de casino en CC0 trouvée : tout ce qui sort est payant |
| Vue | caméra perspective, plafond et quatre murs à ajouter | la salle actuelle est une maquette ouverte, vue de dessus |

Coût en performance : une vingtaine d'objets de plus, toujours sans ombres ni textures chargées. Le halo s'éteint déjà seul sous 40 images par seconde.

### 14.5 Risques

1. `docs/spec.md` ligne 81 : « No 3D engine, no free-roam navigation », et la ligne 57 dit que les équipes fortes feront justement une galerie 3D en déplacement libre. À faire valider par Rayane ; la salle reste une pièce à part pour le défi CGI.
2. Mal des transports et accessibilité : la vue fixe et le panneau HTML restent le chemin par défaut quand le mouvement réduit est demandé.
3. Temps : environ quatre heures, soit une fin vers 1 h 30 pour un gel des nouveautés à 2 h, et autant de moins pour le défi BGH.

Décision du 3 déc., 21 h 25 (Mirac) : on construit la version 6 entière, sans coupe, malgré les risques 1 et 3.

### 14.6 Ordre de construction et coupes

1. Déplacement, trois vues, collisions (1 h 15).
2. Salle fermée, invites « E · Jouer », caméra posée devant la table (1 h).
3. Actions sur les objets pour les trois tables (1 h).
4. Manette tactile, tests, réglages téléphone (45 min).

Coupes, dans l'ordre : les objets à acheter, les actions sur les objets (on garde le bandeau), la première personne (on garde la troisième).

## 15. Liaison avec le musée, couleurs et simplification (3 déc., 23 h 50)

- **Liaison.** La porte « Salle des hasards heureux » de la fin de visite mène à `/casino`. Chaque donne joue pour un souvenir de 2046 nommé (`rachat.ts`) : il est sur la carte d'accueil, dans un cadre au mur de la salle, et, dette réglée, sur le billet du couloir. Un coup joué tamponne le passeport. Une visite terminée est gardée le temps de l'onglet : la porte ramène au billet.
- **Couleurs.** Toujours les quatre teintes du musée. La salle est éclairée par une lumière de lampe (papier tiré vers le laiton) au lieu d'un bain rouge ; le vermillon redevient l'unique accent (enseignes, ce qui se joue) et se décline en feutre bordeaux sur la piste, le tour de la roue et le tapis d'entrée.
- **Simplification.** Carte d'accueil : le souvenir en jeu, une phrase, trois touches, un bouton. Une jauge sous la pile. Une seule consigne à la fois, qui disparaît dès la première table trouvée. Un losange de laiton tourne au-dessus de chaque table.
- **Technique.** Threlte retiré (un pont three.js de 140 lignes, comme la rotonde) ; un matériau par couleur ; miroir du sol à 512 px (384 sur téléphone) ; lissage dans la cible de rendu ; repli par paliers sous 42 images par seconde.

## 16. Version 7 : de vrais jeux, joués sans interface (4 déc., 0 h 30)

Retour de Mirac après essai : les tables détournées étaient trop expliquées et pas comprises (la roulette des dates surtout). Demande : des jeux comme dans la réalité, plus dynamiques, jouables directement, une règle courte avec un exemple, un blackjack contre une IA, un boss final, l'argent qu'on voit monter.

- **Jeux.** Roulette européenne 0 à 36 ; machine à sous trois rouleaux (7, BAR, cloche, citron, cerise) ; course de quatre animaux à leur vraie robe et à cotes ; blackjack (banque qui tire sur 17 souple, blackjack ×2,5, doubler). Tous les tirages viennent de la donne numérotée : `?donne=3` rejoue à la carte près.
- **But.** 100 jetons au départ, 500 ouvrent le guichet du Gardien ; duel de blackjack en deux manches gagnantes ; gagné, le souvenir du musée est racheté ; perdu, 200 jetons.
- **Jeu direct.** Plus de panneau : une ligne d'état, une barre de boutons avec leur touche, `Espace` rejoue. Règles en fenêtre : une phrase, trois lignes, un exemple ; ouvertes seules la première fois, puis `R`.
- **Ce qui rend le gain fort, sans tricher.** Attente (bille qui ralentit, troisième rouleau retenu quand deux symboles sont identiques), compteur qui grimpe en cliquetant, trois paliers (gagné, gros gain ×5, jackpot ×20), série, pile de jetons sur la table, confettis. Écarté volontairement : la perte déguisée en gain (fêter un retour inférieur à la mise), que la recherche sur les machines à sous décrit comme trompeuse ; le quasi-gain n'est jamais plus fréquent que le hasard et s'écrit « Perdu ».
- **Détournement gardé.** L'enjeu est un souvenir du musée et non de l'argent ; le casino affiche ce que la maison garde (roulette 2,7 %, machine 4 %, course 4 à 12 %, blackjack conseillé environ 1,2 % mesuré sur 400 000 mains simulées avec le moteur du jeu) ; les tables détournées `/hasards/dates` et `/hasards` restent liées depuis la carte d'accueil.
- **Limites connues.** Le conseil du blackjack est une table de décision (stratégie de base, sans partage ni abandon), pas un modèle de langage. Le modèle en direct ne joue plus dans la salle 3D, seulement à `/hasards/dates`.

## 17. Version 8 : mise, tapis et course plus lisibles (4 déc., 1 h 45)

Retour de Mirac après essai : la mise n'était ni belle ni pratique, la roulette changeait d'interface quand on cliquait « Pair », le choix de l'animal n'était pas évident, et la piste ne se laissait pas aborder depuis le départ.

- **Règle retenue pour toutes les tables.** Rien ne change de place ni de nom pendant qu'on joue : tous les boutons d'une table sont présents dès l'arrivée, ils s'activent ou se grisent. « Quitter » et « Règles » montent dans la barre du haut.
- **Mise.** Quatre jetons de casino (5, 10, 25, 50) au lieu d'un compteur à flèches : on prend le jeton, il se soulève et se cercle ; `←` `→` restent. Un jeton que la pile ne peut pas payer se grise.
- **Roulette.** Un tapis de vraie table : le zéro, trois rangées de douze numéros, six chances simples (`1` à `6`). On clique une case, le jeton s'y pose avec son montant. Le numéro sorti et les chances gagnantes se cerclent de laiton. Les mises restent sur le tapis pour le coup suivant (si la pile peut les payer), « Effacer » ou `Retour arrière` les retire. La caméra remonte la roue dans ce que le tapis laisse libre.
- **Course.** On s'assoit depuis tout le tour de la piste. Animaux refaits (cheval bai à crinière et balzanes noires, lévrier gris, lièvre fauve aux oreilles à pointe noire, tortue verte à écailles), dossard numéroté sur chacun. Pendant le choix ils se présentent en rang, tournés vers le visiteur, dans l'ordre des quatre fiches de pari ; survoler une fiche ou un animal l'éclaire d'un anneau, l'animal choisi grandit et porte une flèche, sa fiche écrit « Votre pari ». Au départ ils prennent leur couloir et la caméra recule sur toute la piste.
- **Écarté.** Maestro pour les tests : outil pensé pour les applications mobiles, il demande une machine Java et ne ferait pas gagner de temps sur une suite Playwright qui joue les 44 scénarios en une minute.

## 18. Version 9 : des gens dans la salle, trois duels, mise libre (4 déc., 3 h)

Retour de Mirac après essai : un carré noir à la place des cartes, des mises bloquées sur quatre montants, un guichet vide qui ne dit pas quoi faire, des cadres sans style, et à la roulette les chiffres du tapis qui restent devant la roue pendant le lancer. Demandes en plus : rester dans le sujet du musée, téléphone, performance.

- **Des gens.** Deux figures de papier de la famille du pion : un croupier au blackjack (nœud papillon vermillon, visière de laiton) et le Gardien du musée à son guichet (casquette à écusson, moustache, boutons de laiton). Leur tête suit le visiteur. Le Gardien est là grille baissée comme levée : le guichet n'est plus jamais vide, son comptoir affiche le prix du duel, et lui parler sous ce prix donne ce qu'il manque.
- **Trois duels.** 500, 2000 puis 5000 jetons ; 2 puis 3 manches gagnantes ; péage de 40 % du prix si l'on perd (200, 800, 2000). Chaque victoire rachète un souvenir de la collection ; le premier va sur le billet du couloir.
- **Le musée aux murs.** Cinq cadres avec le vocabulaire de la rotonde (encre, papier, vermillon, laiton, numéro d'inventaire, année en grand, titre en Garamond) : les trois souvenirs que garde le Gardien, tamponnés « RACHETÉ » un à un, et deux « conservés au musée ». Les tableaux des fenêtres de règles sont réglés comme une page de registre.
- **Mise libre.** Un champ à côté des jetons : tout entier de 1 à ce que la pile peut payer, « Tapis » pour tout miser. Zéro, négatif, à virgule, trop grand : refusé avec la raison, jamais corrigé en silence ; l'état de la partie refuse aussi (`Partie.miser`, `Partie.open`), testé. Le message est une étiquette au-dessus du champ, hors du flux : affiché dans le flux, il décalait la table au moment du clic et le clic tombait à côté.
- **Roulette en deux images.** Le tapis pour miser ; bille lancée, la roue seule et la liste de ses mises, chacune notée « gagné +N » ou « perdu ». `Espace` relance, `M` rouvre le tapis. La règle « rien ne change de place » tient à l'intérieur de chaque image.
- **Cartes.** Un paquet un peu défait, au dos du musée, à la place du sabot noir ; un clic dessus distribue.
- **Performance.** Mesuré : 383 objets dessinés, 492 appels de dessin par image avec le sol miroir. Les pièces immobiles de même matière sont soudées à la construction (`fusion.ts`) : 158 objets, 219 appels, mêmes triangles, même image. Ce qui bouge, se cache ou se clique reste à part. Mesure faite en rendu logiciel : elle compte les appels, elle ne dit rien des images par seconde d'un vrai téléphone.
- **Téléphone.** Mise sur deux lignes (montant et Tapis, puis les quatre jetons), tableaux de règles resserrés à 360 px, pion décalé sur le côté du guichet du Gardien : au milieu, sa tête cachait les cartes à la caméra placée derrière lui.

## 19. Version 10 : l'IA à toutes les tables, un pion habillé, une souris qui ne se perd plus (4 déc., 4 h)

Retour de Mirac : « je mise 50, j'ai 51 » ; le curseur reste à l'écran en quittant une table ; un bogue de clic qu'il ne situe pas ; la 3e personne et le personnage à refaire ; l'IA seulement au blackjack, à étendre, « qu'elle conseille combien mettre ».

**L'IA : ce qui a été pesé.**

- *Un modèle de langage qui commente la partie.* Écarté : un chiffre de chance inventé est pire que pas de chiffre, la salle doit marcher hors ligne, et Workers AI ne se vérifie pas en local. Le musée a déjà son modèle en direct à `/hasards/dates`.
- *Un conseil de mise par table de règles simples* (« misez 10 % de la pile »). Écarté : arbitraire, et faux ici. La maison garde une part à chaque coup : pour atteindre un prix fixé, miser gros et peu de fois donne plus de chances que miser petit et longtemps.
- *Le calcul exact, retenu.* Le visiteur a un but chiffré (le prix du Gardien) et une pile : la question « combien miser » a une réponse. L'IA suit toutes les piles possibles coup après coup jusqu'au prix ou à zéro, pour chaque mise (5, 10, 25, 50, tapis, et « juste ce qu'il manque » sur les paris qui paient à peu près le double) et chaque pari de la table, et garde le meilleur. À moins d'une chance et demie sur 100 d'écart, elle préfère le pari qui gagne le plus souvent, puis la plus petite mise : un conseil qu'on peut suivre.
- *Un entraîneur contre les biais.* Retenu en petit, parce que c'est là qu'un casino gagne : la martingale est nommée quand elle se joue (trois mises relevées après trois pertes, dite une fois), la mémoire de la roulette quand on mise Rouge ou Noir après trois sorties de la même couleur.
- *Une IA qui joue à la place du visiteur.* Écarté depuis le début : elle conseille, il décide.

**Ce qui est construit.** `ia.ts`, sans 3D ni réseau : un pari est la liste de ses résultats (chance, gain net par jeton) ; la roulette et la course sortent de leurs règles, la machine de ses 3 rouleaux comptés ligne par ligne, le blackjack de trois millions de mains jouées avec les règles de la table (1,2 jeton gardé sur 100 ; un test rejoue 300 000 mains et compare). `C` à chaque table, même ligne d'avis partout. Prix atteint : « allez le défier », avec ce que coûte chaque coup de plus. Plus rien à racheter : « misez petit ». Dans le duel, le Gardien voit la main et tire jusqu'à la dépasser : la stratégie de base n'y vaut plus rien, l'IA pèse donc chaque carte à venir jusqu'au bout de la main et donne les manches gagnées sur 100 pour « tirer » et pour « rester ».

**50 qui devient 51.** Les gains étaient justes. Le champ de mise était un champ numérique du navigateur : la molette au-dessus de lui, ou `↑`, ajoutait 1 sans un mot. C'est maintenant un champ de texte à chiffres seuls (clavier numérique sur téléphone). Au passage : un gain non entier est refusé bruyamment (`Partie.close`), et un compteur encore en train de monter est arrêté quand la mise suivante part.

**La souris.** Quatre défauts trouvés : quitter une table par le bouton ne rendait pas la souris à la salle ; le clic qui la reprenait envoyait aussi le pion vers la table sous le curseur ; curseur libre, la vue tournait pendant qu'on allait vers un bouton ; tout clic sur un bouton du haut reprenait la souris. Règle désormais : la salle reprend la souris dès que la marche reprend ; curseur libre, on regarde en glissant ; un clic dans la salle reprend la souris et ne fait rien d'autre. `V` est écrit sur le bouton de vue.

**Le pion.** Toujours le pion de papier à pastille (décision gardée), habillé : béret, lunettes rondes, écharpe dont le pan flotte, sacoche en bandoulière, deux bras, deux souliers. En 3e personne le corps se tourne vers ses pas (de côté, en arrière) et la tête vers le regard ; plus de sautillement, des pas ; la caméra le suit avec un léger retard.

### 19.1 Retouches après essai (4 déc., 5 h)

- **Plus jamais de tapis conseillé.** Le calcul disait « tout miser » : c'est ce qui atteint le prix le plus souvent, et c'est un mauvais conseil, une perte et la soirée est finie. L'IA cherche maintenant la meilleure mise **sous le quart de la pile** (1, 5, 10, 25, 50, 100… ou juste ce qu'il manque), le dit, compare avec la mise en main (« à 100 la mise, une seule perte et la pile est vide ») et rappelle ce que garde le blackjack quand on est à une autre table.
- **Une perte se voit.** « Mise perdue −N » au milieu de l'écran, blanc papier, qui descend au lieu de monter comme un gain ; le même montant en vermillon à côté de la pile. Le péage du Gardien s'affiche de la même façon (« Péage payé »).
- **Souris.** Un navigateur refuse de prêter la souris sans geste qu'il reconnaît, et `Échap` n'en est pas un : quitter une table par `Échap` après avoir une fois libéré le curseur laissait le curseur à l'écran. La page fait désormais comme si elle l'avait (curseur caché, la vue suit la souris) jusqu'à la touche ou au clic suivant, qui la prend pour de bon ; ce clic ne tombe sur aucun bouton. `Échap` rend le curseur. `Échap` quitte aussi la table depuis le champ de mise.
- **Règles.** Fermer la fenêtre libère les touches tout de suite (son événement de fermeture arrivait un instant après : une touche pressée entre les deux était perdue) ; ouverte à la souris, elle ne rend plus le focus au bouton « Règles », qu'`Espace` rouvrait au lieu de jouer.

## Sources consultées (3 déc. 2026)

- [Timeline, présentation du jeu (Université de Tulsa)](https://utulsa.edu/news/timeline-board-game/) et [mécanique de Timeline (Programming Historian)](https://programminghistorian.org/en/lessons/designing-a-timeline-tabletop-simulator)
- [Bad News, Université de Cambridge](https://www.cam.ac.uk/research/news/fake-news-vaccine-works-pre-bunk-game-reduces-susceptibility-to-disinformation) et [étude de suivi (Journal of Cognition)](https://www.doi.org/10.5334/JOC.91)
- Confiance annoncée des modèles de langage : [arXiv 2605.27752](https://arxiv.org/abs/2605.27752), [arXiv 2509.25532](https://arxiv.org/abs/2509.25532v1), [arXiv 2603.25052](https://arxiv.org/abs/2603.25052) (résumés seulement)
- [Roulette (Britannica)](https://www.britannica.com/topic/roulette-gambling-game)
- [Tarifs Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Svelte : éléments web](https://svelte.dev/docs/custom-elements-api), [Playwright : tests d'accessibilité](https://playwright.dev/docs/accessibility-testing)
- Version 6 : [jeux de Gamble With Your Friends (Destructoid)](https://www.destructoid.com/all-casino-games-in-gamble-with-your-friends-and-how-to-win/), [objets (Destructoid)](https://www.destructoid.com/all-items-in-gamble-with-your-friends-and-what-they-do/), [guide du débutant (games.gg)](https://games.gg/gamble-with-your-friends/guides/gamble-with-your-friends-beginners-guide/), [PointerLockControls (three.js)](https://threejs.org/docs/pages/PointerLockControls.html), [robot CC0 des exemples three.js](https://threejs.org/examples/models/gltf/RobotExpressive/), [contrôleur de personnage Rapier](https://rapier.rs/docs/user_guides/templates/character_controller/), [touches physiques `event.code` (MDN)](https://developer.mozilla.org/docs/Web/API/KeyboardEvent/code), [WASD sur le web (Bramus)](https://bram.us/2022/03/31/wasd-controls-on-the-web)
- Version 7 : [pertes déguisées en gains et quasi-gains, étude (Journal of Gambling Studies)](https://link.springer.com/article/10.1007/s10899-017-9688-0), [la mise en scène de la récompense, des arcades à Balatro (PSU)](https://www.psu.com/news/why-winning-feels-so-good-reward-design-from-arcades-to-balatro/), [Gamble With Your Friends, guide du débutant (games.gg)](https://games.gg/gamble-with-your-friends/guides/gamble-with-your-friends-beginners-guide/), [stratégie de base du blackjack (Wikipédia)](https://en.wikipedia.org/wiki/Blackjack#Basic_strategy)
