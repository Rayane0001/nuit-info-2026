# Inventaire avant oubli — Nuit de l'Info 2026

> Le musée des réussites de l'Humanité, 2006 → 2046. Vos souvenirs du futur s'effacent : vous avez trois jetons pour en sauver.

- **Site en ligne :** `https://TODO` (déployé depuis `main` uniquement)
- **Licence :** GNU GPL-3.0 — voir [LICENSE](./LICENSE)
- **Crédits & ressources libres :** voir [CREDITS.md](./CREDITS.md)

## Parcours jury (90 secondes)

1. `/` — une bande-annonce en 3D CSS d'une douzaine de secondes, aux légendes en grand (à chaque nouvelle visite, « Passer » à tout moment ; « Revoir la bande-annonce » dans la version texte). Le musée se charge pendant qu'elle joue : son carton-titre s'ouvre sur le vrai hall, et « Entrer au musée » vous y dépose. Chaque objet posé au mur éclate en confettis sous un tampon « Bien placé » ou « Raté ».
2. **Le jeu : un musée qu'on parcourt.** Vous incarnez un visiteur au béret vermillon dans un musée en 3D dessiné à l'encre : sol de marbre, boiseries, bancs, palmiers, et au sol les vingt éditions de la Nuit en plaques de laiton (participants réels, nuitdelinfo.com). ZQSD pour marcher, la vue se tourne librement (flèches ← →, souris en maintenant le bouton, ou un doigt qui glisse), E pour agir, ou cliquez/touchez où aller ; joystick sur mobile. Un seul panneau, en haut à gauche, dit à chaque instant où en est la visite et quoi faire (« Objectif ») ; des flèches vermillon au sol mènent au prochain geste. Près du mur des portes ou dans le couloir, dès qu'on s'arrête, la caméra propose la vue de face (trois portes et leurs enseignes : Casino, Enquête, Boutique) — jamais pendant qu'on marche ; deux panneaux cliquables y mènent, ou au couloir. Huit objets arrivent un par un — des réussites réelles de l'Humanité (2006 — 2026, chacune sourcée) et des sujets des Nuits de l'Info passées. Portez chacun jusqu'au mur de la frise et posez-le à sa date (anneau vermillon au sol) avant que son encre ne s'efface. Le chrono attend : la règle tient en deux lignes, et l'encre ne coule qu'après « Compris, lancer le chrono ». Bien placé : « Bien inventorié ». Mal placé : le cadre penche et un souvenir de 2046 s'efface au fond du couloir. « Figer le temps » met l'encre en pause. Clavier et lecteur d'écran : le bouton « Version texte » ouvre le registre écrit, qui joue la même partie ; sans WebGL, il sert seul de plateau.
3. « Passer la ligne du 3 décembre 2026 » : le visiteur franchit la ligne et entre dans le couloir vers 2046, où chaque souvenir du futur sauvé par votre inventaire est exposé sous sa lampe. Approchez-vous et posez vos trois jetons (E) sur les chevalets pour graver ceux que vous voulez voir arriver (ou « Poser au hasard »).
4. « Rien ne va plus » : votre rang d'inventaire tamponné sur le billet (Conservateur en chef, Archiviste…), la grille à partager, votre style de mise et votre gain au pari mutuel, les plaques 2027 — 2046 gravées, le registre des mises de tous les visiteurs (humains et IA), et le passeport du musée : un tampon par salle (couloir, Salle des hasards heureux, Récolement, Boutique) ; les quatre font de vous un visiteur d'honneur de la 20ᵉ Nuit. Le billet est remis dans le musée : « Continuer la visite » le range (bouton « Billet » pour le rouvrir) et la visite devient libre (« Rejouer l'inventaire » relance une partie) — E devant un cadre de la frise ouvre son cartel (source de la réussite, ou participants et équipes de cette Nuit), et les trois portes se poussent à pied. Chaque porte ramène à ce billet : de retour de la Salle des hasards heureux, le souvenir racheté aux tables y est inscrit.

Sans aucune action, la visite se déroule seule et se termine : un jury inactif voit quand même la fin.

## Défis relevés

| Défi | Partenaire | Où le voir | Éléments attendus couverts |
|---|---|---|---|
| Sujet national | Nuit de l'Info | `/` | Musée 2006–2046, visite guidée, souvenirs qui s'effacent, faits réels sourcés, accessible au clavier et au lecteur d'écran |
| GreenSkill | Salvia | [`greenskill/`](greenskill/README.md) (skill [`greenskill/skill/`](greenskill/skill/SKILL.md), découvert via `.claude/skills/greenskill-analyser`), mode d'emploi [`greenskill/docs/README.md`](greenskill/docs/README.md), rapport [`greenskill/docs/rapport.md`](greenskill/docs/rapport.md) | Skill Claude `/greenskill-analyser` (« réduis la consommation de … ») : 4 modes audit/fix/bench/report, 45 règles (scan hors contexte LLM, zéro dépendance) : 37 sur 8 langages vérifiés par fixtures (JS/TS/Svelte, Python, C#, Java, C, SQL — dont SQL embarqué dans JS/TS/Python) et mesurés sur 5 runtimes (Node, Python, .NET, JVM, C) ; 8 pour Go, PHP, Rust, C++ en détection statique expérimentale, tri réel/faux positif/pas rentable par Claude, correctif transactionnel gardé seulement si `gs bench` prouve un gain avec sorties identiques ; 7 démos mesurées (C#, Java, Python, JS, C) et preuve sur `/api/registre` du projet national (patch proposé, mesuré et testé isolément ; l'appliquer à `src/` est une décision de l'équipe propriétaire du code du musée, volontairement non prise dans cette branche) |
| IA qu'à demander | Cyberg | Endpoint `/mcp` (HTTP streamable) ; les mises de l'IA apparaissent « par une IA » dans le registre de fin | 4 outils : `prendre_un_billet`, `parcourir_collection`, `lire_cartel`, `miser` (agit, exige `confirmation: true`) ; prompt `visite_guidee` ; validation des entrées, limites de débit, cartel piégé (injection de prompt) servi comme donnée ; tests d'attaque `e2e/mcp.e2e.ts` |
| All in sur l'expérience utilisateur | CGI | Porte « Salle des hasards heureux » en fin de visite, ou directement **`/casino`** (essai rapide : `/casino?donne=3`) ; aussi `/` (jetons, tapis, « Rien ne va plus », cotes au pari mutuel), `/hasards` et `/hasards/dates` | Une salle de casino en 3D où l'on marche : roulette 0 à 36, machine à sous, course d'animaux, blackjack tenu par un croupier et conseillé par une IA, puis trois duels contre le Gardien du musée pour racheter trois de ses souvenirs (500, 2000, 5000 jetons). Chaque jeu s'explique par un exemple et affiche ce qu'un casino cache : ce que la maison garde. Aucun argent réel. Détail exigence par exigence et liste des références casino : [Défi CGI](#défi-cgi--all-in-sur-lexpérience-utilisateur) |
| Data Detective | BGH | `/recolement` (porte « Récolement » du hall, ou tampon « FIABLE » posé sur le résultat en fin de visite) | Une **salle 3D où l'on marche**, avec le pion du musée : le chiffre du musée est écrit en grand sur le mur du fond, avec son tampon (« FIABLE », « DOUTEUX », « CORRIGÉ », « ESTIMÉ », « À VÉRIFIER »). Devant, **trois tables, trois jeux** : une donnée en double (cartes), une incohérente (tapis de mises), une manquante (dominos). Détail des éléments attendus dans la section « Défi BGH » ci-dessous |
| Description Produit Caméléon | Decathlon Digital | `/boutique` (porte « Boutique du musée » en fin de visite), `/boutique/velo-gravel`, `/boutique/chaussettes` | Niv. 1 : la forme de la page est calculée depuis le JSON (fiche d’atelier pour le vélo, fiche de vestiaire pour les chaussettes), panneau « Pourquoi cette mise en page ? » qui cite le champ déclencheur de chaque module et la raison de chaque absence. Niv. 2 : taille d’après votre taille en cm (vélo), pointure (chaussettes), prix par paire, garantie et pièces détachées, bilan carbone avec signalement quand la donnée ne se recoupe pas, terrains. Niv. 3 : lecture simple, typographie aérée, écoute (synthèse vocale du navigateur). Niv. 4 : « En bref, pour vous » réécrit par une IA selon votre niveau, refusé si elle ajoute un chiffre absent de la fiche, repli étiqueté. Tout fichier ajouté dans `src/data/decathlon/` devient une fiche sans code (testé sur chaque fichier) |

### Défi BGH · Data Detective : peut-on faire confiance à ce résultat ?

**En 30 secondes :** `/recolement` → « Commencer à la table 1 ». Les cartes sont déjà données : toucher l'une des deux cartes identiques (ou « Montre-moi (IA) ») → le chiffre avant, avec l'anomalie, après correction → choisir la cause, puis « Retirer la copie » ou « Laisser à vérifier » → « Table suivante » (deux fois) → « Voir le mur du journal ». Tout se joue aussi au clavier (chiffres `1` à `8` pour les pièces, `Échap` pour reculer), au doigt, et sans 3D.

**Un seul résultat, trois façons de le fausser.** Le résultat : la part des jetons du souvenir en tête, affichée en fin de visite. Il y porte déjà le verdict des deux contrôles, passés sur le vrai registre (tampon « FIABLE » ou « À VÉRIFIER », `src/lib/components/Controle.svelte`), et ce tampon mène à la salle. Le défi nomme trois défauts d'une donnée, « manquante, incohérente ou dupliquée » : la salle a une table pour chacun, et les trois se jouent de la même façon (trouver, comparer, décider).

| Table | Le jeu | L'anomalie rejouée sur une copie | Ce que propose l'IA |
|---|---|---|---|
| 1 · Donnée en double | Une main de 8 cartes : le symbole est le billet, le chiffre le n° du jeton | La même ligne deux fois | Retirer la copie : le chiffre redevient **exact** |
| 2 · Donnée incohérente | Un tapis de mises, un couloir par souvenir | Le même jeton posé sur deux souvenirs | **Laisser à vérifier** : rien ne dit lequel est le bon, garder le premier n'est qu'une **estimation** (les deux lectures sont affichées) |
| 3 · Donnée manquante | Un domino par souvenir : compteur du musée \| lignes du registre | Une ligne perdue : le compteur en a vu passer une de plus | Rétablir le chiffre d'après le compteur, annoncé comme **estimation** |

| Élément attendu | Où le jury le voit |
|---|---|
| Consulter les données sources ou la règle de calcul | Mur du fond : le chiffre, le compte qui le fonde (« N jetons sur M ») et **une pile de jetons par souvenir**, aussi haute que son compte (laiton : posés par une IA). Bouton « Registre » (mur est) : la règle avec ses nombres, les deux contrôles, et les dernières lignes du registre. Le compteur et les lignes sont lus séparément par `GET /api/registre` et rapprochés (`rapprocher`, `src/lib/recoleur.ts`) |
| Rejouer un cas d'incohérence et comparer le résultat initial au résultat estimé après correction | À chaque table, l'anomalie est glissée **dans une copie**, jamais dans le registre. Le mur annonce le chiffre faussé, « DOUTEUX » ; sur l'étagère, le jeton en trop tombe sur sa pile (ou le jeton perdu se soulève). Pièce trouvée : tableau **Avant / Avec l'anomalie / Après correction**, chaque part avec ses jetons (« 181 sur 267 » → « 181 sur 268 »), pour l'incohérence **les deux corrections possibles**, et une ligne qui dit si le souvenir en tête change |
| Accepter la correction ou laisser l'anomalie à vérifier ; le choix et sa raison restent consultables | Deux boutons : corriger, ou laisser à vérifier, avec la cause choisie. La décision part s'épingler au **mur du journal** : une fiche par décision, reliées par un fil rouge (chaque sceau est calculé à partir du précédent, `src/lib/ledger.ts`). Liste complète sous le mur : décision, cause, type d'anomalie, sceau |
| IA (facultative) | **Le Récoleur**, une IA à règles (`src/lib/recoleur.ts`, testée) : elle montre la pièce en cause, dit sa preuve en une phrase et propose. Elle s'abstient quand les données ne permettent pas de trancher, et dit quand sa correction n'est qu'une estimation. Sa proposition est écrite au journal **sous le même sceau** que la décision du visiteur (le serveur la déduit du cas, jamais du client), et le journal compte combien de fois elle a été suivie |

### Défi CGI · All in sur l'expérience utilisateur

**En 30 secondes :** `/casino?donne=3` → « Jouer sans marcher » → la règle de la roulette s'affiche avec un exemple, `Entrée` → `2` (un jeton de 10 posé sur la case Noir du tapis) → `Espace`. Le tapis s'efface, on ne voit plus que la roue et sa mise (« 10 Noir ») ; la bille s'arrête sur le 26 noir, la mise s'écrit « gagné +10 », le compteur grimpe de 100 à 110 et le passeport du musée reçoit son tampon. Pour le grand jeu : `M` (retour au tapis), jeton de 50, case 26, `Espace` : jackpot ×36, le Gardien lève sa grille. On peut aller le voir avant : il dit ce qu'il manque. Pour marcher : « Entrer dans la salle », avancer jusqu'à une table, `E`.

| Exigence du défi | Où le jury le voit |
|---|---|
| Intégrée au projet principal | La salle est une porte du musée (fin de visite, « Salle des hasards heureux »). On n'y joue pas pour de l'argent mais pour **racheter des souvenirs du futur du musée** : le premier est nommé dès la carte d'accueil, et cinq cadres pendent aux murs comme dans la rotonde (numéro d'inventaire, année, titre) : les trois que garde le **Gardien du musée**, présent en personne à son guichet, et deux « conservés au musée ». Ils changent avec la donne. Le Gardien battu, le cadre est tamponné « RACHETÉ » et le premier souvenir s'inscrit sur le billet du couloir avec une pastille d'honneur ; dès le premier coup, le passeport du musée est tamponné ; la porte de la salle ramène au billet, pas à l'entrée. Le parcours national parle lui-même casino : trois jetons, tapis, « Rien ne va plus », cotes au pari mutuel. |
| Réelle valeur ajoutée | On sort en sachant jouer et en sachant ce que cela coûte : chaque règle tient en une phrase et **un coup joué en exemple**, et chaque fenêtre de règles affiche « Ce qu'un casino n'affiche pas » : ce que la maison garde sur 100 jetons (roulette 2,7 ; machine 4 ; course 4 à 12 ; blackjack bien conseillé, environ 1), chiffres calculés depuis les règles du jeu elles-mêmes. Au blackjack, l'IA apprend la bonne décision et la justifie. |
| Mécanique inspirée du casino, détournée | Quatre vrais jeux, reconnus au premier regard : **roulette** européenne (0 vert, 18 rouges, 18 noirs), **machine à sous** à trois rouleaux (7, BAR, cloche, citron, cerise), **course** (cheval bai, lévrier gris, lièvre fauve, tortue verte, chacun sa cote), **blackjack**. Le détournement est dans l'enjeu et dans l'honnêteté : les jetons rachètent un souvenir du musée, gardé par un boss final ; le casino montre ses cotes au lieu de les cacher ; une perte n'est jamais déguisée en gain (rien n'est fêté sous la mise), le quasi-gain est écrit « Perdu ». Les deux tables détournées du musée restent à un clic depuis la carte d'accueil : `/hasards/dates` (roulette des dates, la bille s'arrête sur la date vraie) et `/hasards` (table de bluff). |
| IA intégrée intelligemment | **Dans la salle, à chaque table :** « Conseil de l'IA » (`C`) dit **combien miser et sur quoi**, avec le chiffre qui le justifie : la chance d'atteindre le prix du Gardien avant zéro, comparée à celle de la mise en main (« environ 17 chances sur 100, contre 8 à 10 la mise »), et ce que la maison garde à cette table, à côté du blackjack. Elle ne conseille **jamais plus du quart de la pile** sur un coup : tout miser atteint le prix plus souvent, mais une seule perte finit la soirée. Une fois le prix atteint, elle dit d'arrêter de miser et d'aller défier le Gardien. Au blackjack elle donne aussi le coup qui gagne le plus souvent et dit pourquoi, et la table compte les conseils suivis ; face au Gardien elle pèse chaque carte à venir jusqu'à la fin de la main. Elle nomme deux pièges quand ils arrivent : la **martingale** (trois mises relevées après trois pertes) et la **mémoire de la roulette** (miser Rouge ou Noir quand une couleur vient de sortir trois fois de suite : la roue ne s'en souvient pas). Elle ne joue jamais à la place du visiteur. C'est un calcul, pas un modèle de langage (`src/lib/casino/ia.ts`, testé) : chaque chiffre sort des règles de la table, des gains affichés, de la pile et du prix à atteindre, donc elle ne peut pas en inventer un ; la part de la maison au blackjack (1,2 jeton sur 100) est mesurée sur trois millions de mains jouées avec les règles de la table. L'IA incarnée (la sphère d'encre) se tient à côté du croupier, du côté du visiteur : elle conseille, elle ne tient pas la banque ; le **Gardien** est un adversaire qui lit la main du visiteur et tire tant qu'il a moins qu'elle. **Dans le musée :** modèle de langage en direct à `/hasards/dates` (`/api/dates`, Workers AI, repli enregistré annoncé à l'écran) et croupier qui adapte son bluff à `/hasards`. |
| Aucun argent réel | Les jetons ne s'achètent pas et ne quittent pas la salle : c'est écrit sur la carte d'accueil et sur l'enseigne « ZÉRO ARGENT RÉEL ». À zéro, la maison en redonne 100. Aucun paiement, aucun compte. |
| Ergonomie et accessibilité (thème du défi) | **On joue sans interface à apprendre :** une ligne dit ce qui se passe, une barre de boutons joue, chaque bouton porte sa touche (`Espace` joue, `1` à `6` posent sur les chances simples de la roulette, `1` à `4` choisissent l'animal, `←` `→` changent de jeton, `Retour arrière` vide le tapis, `T` `S` `D` au blackjack, `C` conseil de l'IA à chaque table, `R` règles, `Échap` quitter, `V` change de vue, écrit sur son bouton). **Rien ne change de place ni de nom :** les boutons d'une table sont toujours tous là, ils s'activent ou se grisent ; « Quitter » et « Règles » restent en haut de l'écran. **La mise se prend ou se tape**, de la même façon à toutes les tables : un jeton (5, 10, 25, 50), « Tapis » pour toute la pile, ou un montant libre au clavier, de 1 jeton à ce que la pile peut payer. Zéro, un nombre négatif, à virgule ou trop grand est refusé avec la raison écrite au-dessus du champ ; la mise en main ne bouge pas, rien n'est arrondi dans le dos du visiteur, et la table ne se décale pas sous le pointeur. Le champ ne contient que ce qu'on y tape : ni la molette ni les flèches n'y ajoutent un jeton. **La souris ne se perd pas :** quitter une table, par `Échap` ou par le bouton, la rend à la salle sans clic de plus ; curseur libre (après `Échap`), il va vers les boutons sans faire tourner la vue, on regarde en glissant, et un clic dans la salle reprend la souris sans envoyer le pion ailleurs. Si le navigateur refuse de prêter la souris, la page fait comme lui en attendant (curseur caché, la vue suit la souris) et `Échap` rend le curseur. **Une perte se voit :** « Mise perdue −N » traverse l'écran, et le montant s'écrit à côté de la pile. **À la roulette, deux moments, deux images :** pour miser, le tapis d'une vraie table (0, 36 numéros, six chances simples), on clique une case, le jeton s'y pose avec son montant ; bille lancée, le tapis s'efface, il reste la roue et la liste de ses mises, chacune notée « gagné +N » ou « perdu ». `Espace` relance les mêmes mises, `M` rouvre le tapis où le numéro sorti est cerclé. **À la course**, les quatre animaux se présentent en rang dans l'ordre de leurs fiches (dossard 1 à 4) ; survoler une fiche ou un animal l'éclaire d'un anneau, celui qu'on choisit grandit et porte une flèche, sa fiche écrit « Votre pari » ; on s'assoit depuis n'importe quel côté de la piste. On peut aussi cliquer la roue, le levier, un animal ou le sabot dans la salle. Les règles s'ouvrent seules la première fois à chaque table (une phrase, trois lignes, un exemple), puis sur `R`. Tout se joue au clavier et au lecteur d'écran (boutons HTML, annonces `aria-live`, fenêtre de règles native `<dialog>`, cibles de 44 px) ; un bouton atteint au clavier garde `Espace` et `Entrée` pour lui. Mouvement réduit : vue d'ensemble immobile, résultats immédiats, bannière de gain sans mouvement. Sans WebGL : toutes les tables restent jouables. Jamais la couleur seule : rouge / noir écrits, numéro lu avec sa couleur, nom et numéro de dossard de l'animal à côté de sa robe, jeton choisi soulevé et cerclé, pari écrit en toutes lettres, mise gagnée ou perdue écrite. Téléphone : manette à l'écran, touches masquées, mise sur deux lignes nettes (montant et Tapis, puis les quatre jetons), tableaux des règles resserrés. |
| Fluidité | La salle est dessinée en 160 objets environ au lieu de 380 : les pièces immobiles de même matière (lambris, lampes, cadres, grille, corps des personnages et des animaux) sont soudées en un seul maillage à la construction (`src/lib/casino/fusion.ts`, testé). Avec le sol miroir, une image demande 220 appels de dessin au lieu de 490. Un appareil à la peine garde le jeu et rend, dans l'ordre, le miroir et la poussière, le halo, puis la netteté. |

**Références casino supplémentaires (bonus : une par ligne, pour le décompte du jury)**

1. Page 404 thématisée : « Rien ne va plus. » (essayer `/salle-inconnue`).
2. Avatar thématisé : le pion de papier du musée, pastille rouge sur le cœur, habillé pour la soirée (béret d'encre, lunettes rondes de laiton, écharpe vermillon qui flotte, sacoche en bandoulière) ; en 3e personne il marche, balance les bras et tourne la tête vers ce qu'on regarde.
3. L'IA incarnée : une sphère d'encre à l'œil vermillon, qui suit le visiteur et se tient près du croupier au blackjack.
4. Sons synthétisés (jeton, tic du compteur, arrêt de rouleau, carte, gain, gros gain), coupés par défaut, bouton « Son ».
5. Mode aléatoire : « Poser au hasard » pose vos jetons restants au hasard (parcours national).
6. Numéro de donne rejouable : `/casino?donne=3` redonne exactement la même partie, à la carte près.
7. Enseignes au néon : « BLACKJACK », « JACKPOT », « COURSE DES PARIS », « FAITES VOS JEUX », « ZÉRO ARGENT RÉEL ».
8. Ampoules de fête qui courent autour de la roulette.
9. Confettis, jetons qui volent et onde de lumière, réservés aux gains nets (une perte n'est jamais fêtée).
10. Roulette européenne : 37 cases dans l'ordre réel du cylindre, zéro vert.
11. Les annonces du croupier : « Faites vos jeux », « Rien ne va plus ».
12. Le guichet du Gardien : un gardien de musée en personne (casquette à écusson, moustache, boutons de laiton) derrière sa grille, qui suit le visiteur des yeux ; le prix du duel est écrit sur son comptoir, la grille se lève quand on peut le payer.
13. Feutre bordeaux sur les tables, tapis d'entrée, lampes suspendues.
14. Machine à sous à trois rouleaux et symboles classiques (7, BAR, cloche, citron, cerise), plaque « 7 7 7 ×100 », levier.
15. Suspense du troisième rouleau : il tourne plus longtemps quand les deux premiers sont identiques.
16. Course à cotes : favori ×2,5, outsider ×8, damier d'arrivée, dossards numérotés et présentation des partants avant le départ.
17. « Tapis » : miser ses trois jetons sur un seul souvenir ouvre son dossier complet (parcours national).
18. Cotes au pari mutuel du registre de fin de visite.
19. Pastille d'honneur et souvenir racheté, épinglés sur le billet du couloir.
20. Cinq cadres accrochés comme au musée (numéro d'inventaire, année, titre, applique de laiton) : les trois souvenirs que garde le Gardien, tamponnés « RACHETÉ » un à un, et deux restés au musée.
21. Blackjack complet : sabot de quatre jeux, carte cachée de la banque, « Doubler », blackjack payé ×2,5.
22. Boss final à trois paliers : le Gardien se défie à 500, 2000 puis 5000 jetons, en 2 puis 3 manches gagnantes ; perdu, il garde un péage (200, 800, 2000).
23. Compteur de jetons qui grimpe en cliquetant, jauge vers le prix du prochain duel, pile de jetons qui monte sur la table.
24. Trois paliers de gain à l'écran : « Gagné », « Gros gain » (×5), « Jackpot » (×20).
25. Série de gains affichée à partir de deux gains d'affilée.
26. Tableau des huit derniers numéros sortis à la roulette ; bille lancée, la roue seule et le ticket de ses mises ; `Espace` relance les mêmes.
27. Table des gains de la machine dessinée avec ses propres symboles.
28. Tapis de roulette comme sur une vraie table : le zéro, trois rangées de douze numéros, les six chances simples ; le numéro sorti s'y cercle de laiton.
29. Jetons de casino à bord rayé (5, 10, 25, 50) pour choisir sa mise, les mêmes à toutes les tables.
30. « Tapis » à chaque table de la salle : toute la pile misée d'un geste.
31. Un croupier de papier au blackjack : nœud papillon vermillon, visière de laiton, il suit le visiteur des yeux.
32. Le paquet de cartes posé sur le feutre, au dos du musée : un clic dessus distribue.
33. L'IA dit combien miser à chaque table, chances chiffrées à l'appui, et reconnaît la martingale quand on la joue.


### Brancher un client MCP

```bash
claude mcp add --transport http inventaire https://TODO/mcp
```

Puis demandez : « Utilise le prompt visite_guidee ». Tout client MCP en HTTP streamable fonctionne (MCP Inspector : `npx @modelcontextprotocol/inspector`, transport *Streamable HTTP*, URL `…/mcp`).

## Équipe & contributions

Chaque membre committe avec son propre compte GitHub (voir **Insights → Contributors**).

| Membre | Compte GitHub | Périmètre |
|---|---|---|
| Rayane | `TODO` | Couloir national, direction artistique |
| | `TODO` | |

## Lancer en local & tests

SvelteKit 3 (Svelte 5) + TypeScript sur Cloudflare Workers, registre sur D1.

```bash
npm install
npm run db:migrate      # D1 locale
npm run dev             # http://localhost:5173 (Workers AI désactivé hors ligne : repli affiché)
npm test                # Vitest + tests du skill + Playwright (parcours jury mobile/desktop, attaques MCP)
npm run deploy          # build, migrations D1 de production (`migrations/`), puis mise en ligne du Worker
```

Avant la remise, le registre est vidé des mises de test de l'équipe :

```bash
npx wrangler d1 execute inventaire --remote --command "DELETE FROM journal; DELETE FROM mises; DELETE FROM totals; DELETE FROM tickets;"
```
