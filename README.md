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
| All in sur l'expérience utilisateur | CGI | Porte « Salle des hasards heureux » en fin de visite, ou directement **`/casino`** (essai rapide : `/casino?donne=3`) ; aussi `/` (jetons, tapis, « Rien ne va plus », cotes au pari mutuel), `/hasards` et `/hasards/dates` | Une salle de casino en 3D où l'on marche : roulette 0 à 36, machine à sous, course d'animaux, blackjack conseillé par une IA, puis un duel contre le Gardien pour racheter un souvenir du musée. Chaque jeu s'explique par un exemple et affiche ce qu'un casino cache : ce que la maison garde. Aucun argent réel. Détail exigence par exigence et liste des références casino : [Défi CGI](#défi-cgi--all-in-sur-lexpérience-utilisateur) |
| Data Detective | BGH | `/recolement` (porte « Récolement » du hall, ou lien en fin de visite ; retour au musée toujours visible en haut) | Trois étapes numérotées — le chiffre, l'enquête, la décision. Un résultat (la part du souvenir en tête) : données sources et règle de calcul, rejeu d'un double comptage sur une copie avec avant/après, décision « accepter » ou « à vérifier » avec motif, journal chaîné par hachage consultable |
| Description Produit Caméléon | Decathlon Digital | `/boutique` (porte « Boutique du musée » en fin de visite), `/boutique/velo-gravel`, `/boutique/chaussettes` | Niv. 1 : la forme de la page est calculée depuis le JSON (fiche d’atelier pour le vélo, fiche de vestiaire pour les chaussettes), panneau « Pourquoi cette mise en page ? » qui cite le champ déclencheur de chaque module et la raison de chaque absence. Niv. 2 : taille d’après votre taille en cm (vélo), pointure (chaussettes), prix par paire, garantie et pièces détachées, bilan carbone avec signalement quand la donnée ne se recoupe pas, terrains. Niv. 3 : lecture simple, typographie aérée, écoute (synthèse vocale du navigateur). Niv. 4 : « En bref, pour vous » réécrit par une IA selon votre niveau, refusé si elle ajoute un chiffre absent de la fiche, repli étiqueté. Tout fichier ajouté dans `src/data/decathlon/` devient une fiche sans code (testé sur chaque fichier) |

### Défi CGI · All in sur l'expérience utilisateur

**En 30 secondes :** `/casino?donne=3` → « Jouer sans marcher » → la règle de la roulette s'affiche avec un exemple, `Entrée` → `2` (10 jetons sur Noir) → `Espace`. La bille s'arrête sur le 26 noir, le compteur grimpe de 100 à 110 et le passeport du musée reçoit son tampon. Pour le grand jeu : mise à 50, numéro 26, `Espace` : jackpot ×36, le guichet du Gardien s'ouvre. Pour marcher : « Entrer dans la salle », avancer jusqu'à une table, `E`.

| Exigence du défi | Où le jury le voit |
|---|---|
| Intégrée au projet principal | La salle est une porte du musée (fin de visite, « Salle des hasards heureux »). On n'y joue pas pour de l'argent mais pour **racheter un souvenir de 2046 du musée, nommé** dès la carte d'accueil et accroché dans un cadre au mur (il change avec la donne). Le Gardien battu, ce souvenir s'inscrit sur le billet du couloir avec une pastille d'honneur ; dès le premier coup, le passeport du musée est tamponné ; la porte de la salle ramène au billet, pas à l'entrée. Le parcours national parle lui-même casino : trois jetons, tapis, « Rien ne va plus », cotes au pari mutuel. |
| Réelle valeur ajoutée | On sort en sachant jouer et en sachant ce que cela coûte : chaque règle tient en une phrase et **un coup joué en exemple**, et chaque fenêtre de règles affiche « Ce qu'un casino n'affiche pas » : ce que la maison garde sur 100 jetons (roulette 2,7 ; machine 4 ; course 4 à 12 ; blackjack bien conseillé, environ 1), chiffres calculés depuis les règles du jeu elles-mêmes. Au blackjack, l'IA apprend la bonne décision et la justifie. |
| Mécanique inspirée du casino, détournée | Quatre vrais jeux, reconnus au premier regard : **roulette** européenne (0 vert, 18 rouges, 18 noirs), **machine à sous** à trois rouleaux (7, BAR, cloche, citron, cerise), **course** (cheval bai, lévrier gris, lièvre fauve, tortue verte, chacun sa cote), **blackjack**. Le détournement est dans l'enjeu et dans l'honnêteté : les jetons rachètent un souvenir du musée, gardé par un boss final ; le casino montre ses cotes au lieu de les cacher ; une perte n'est jamais déguisée en gain (rien n'est fêté sous la mise), le quasi-gain est écrit « Perdu ». Les deux tables détournées du musée restent à un clic depuis la carte d'accueil : `/hasards/dates` (roulette des dates, la bille s'arrête sur la date vraie) et `/hasards` (table de bluff). |
| IA intégrée intelligemment | **Dans la salle :** au blackjack, « Conseil de l'IA » (`C`) donne le coup qui gagne le plus souvent et dit pourquoi ; elle ne joue jamais à la place du visiteur, et la table compte les conseils suivis. C'est une table de décision publiée (stratégie de base), pas un modèle de langage : elle ne peut pas inventer. L'IA incarnée (la sphère d'encre) tient la banque en face du visiteur ; le **Gardien** est un adversaire qui lit la main du visiteur et tire tant qu'il a moins qu'elle. **Dans le musée :** modèle de langage en direct à `/hasards/dates` (`/api/dates`, Workers AI, repli enregistré annoncé à l'écran) et croupier qui adapte son bluff à `/hasards`. |
| Aucun argent réel | Les jetons ne s'achètent pas et ne quittent pas la salle : c'est écrit sur la carte d'accueil et sur l'enseigne « ZÉRO ARGENT RÉEL ». À zéro, la maison en redonne 100. Aucun paiement, aucun compte. |
| Ergonomie et accessibilité (thème du défi) | **On joue sans interface à apprendre :** une ligne dit ce qui se passe, une barre de boutons joue, chaque bouton porte sa touche (`Espace` joue, `1` à `4` choisissent, `←` `→` règlent la mise, `T` `S` `D` `C` au blackjack, `R` règles, `Échap` quitter). On peut aussi cliquer la roue, le levier, un animal ou le sabot dans la salle. Les règles s'ouvrent seules la première fois à chaque table (une phrase, trois lignes, un exemple), puis sur `R`. Tout se joue au clavier et au lecteur d'écran (boutons HTML, annonces `aria-live`, fenêtre de règles native `<dialog>`, cibles de 44 px) ; un bouton atteint au clavier garde `Espace` et `Entrée` pour lui. Mouvement réduit : vue d'ensemble immobile, résultats immédiats, bannière de gain sans mouvement. Sans WebGL : toutes les tables restent jouables. Jamais la couleur seule : rouge / noir écrits, numéro lu avec sa couleur, nom de l'animal à côté de sa robe. Téléphone : manette à l'écran, touches masquées. |

**Références casino supplémentaires (bonus : une par ligne, pour le décompte du jury)**

1. Page 404 thématisée : « Rien ne va plus. » (essayer `/salle-inconnue`).
2. Avatar thématisé : un pion de papier portant la pastille rouge du musée.
3. L'IA incarnée en croupier : une sphère d'encre à l'œil vermillon, qui suit le visiteur et tient la banque en face de lui au blackjack.
4. Sons synthétisés (jeton, tic du compteur, arrêt de rouleau, carte, gain, gros gain), coupés par défaut, bouton « Son ».
5. Mode aléatoire : « Poser au hasard » pose vos jetons restants au hasard (parcours national).
6. Numéro de donne rejouable : `/casino?donne=3` redonne exactement la même partie, à la carte près.
7. Enseignes au néon : « BLACKJACK », « JACKPOT », « COURSE DES PARIS », « FAITES VOS JEUX », « ZÉRO ARGENT RÉEL ».
8. Ampoules de fête qui courent autour de la roulette.
9. Confettis, jetons qui volent et onde de lumière, réservés aux gains nets (une perte n'est jamais fêtée).
10. Roulette européenne : 37 cases dans l'ordre réel du cylindre, zéro vert.
11. Les annonces du croupier : « Faites vos jeux », « Rien ne va plus ».
12. Le guichet « CAISSE FERMÉE », dont la grille se lève sur « LE GARDIEN » à 500 jetons.
13. Feutre bordeaux sur les tables, tapis d'entrée, lampes suspendues.
14. Machine à sous à trois rouleaux et symboles classiques (7, BAR, cloche, citron, cerise), plaque « 7 7 7 ×100 », levier.
15. Suspense du troisième rouleau : il tourne plus longtemps quand les deux premiers sont identiques.
16. Course à cotes : favori ×2,5, outsider ×8, damier d'arrivée.
17. « Tapis » : miser ses trois jetons sur un seul souvenir ouvre son dossier complet (parcours national).
18. Cotes au pari mutuel du registre de fin de visite.
19. Pastille d'honneur et souvenir racheté, épinglés sur le billet du couloir.
20. Le cadre du souvenir à racheter, accroché au mur de la salle, qui s'allume une fois le Gardien battu.
21. Blackjack complet : sabot de quatre jeux, carte cachée de la banque, « Doubler », blackjack payé ×2,5.
22. Boss final : le Gardien, duel de blackjack en deux manches gagnantes pour le souvenir.
23. Compteur de jetons qui grimpe en cliquetant, jauge vers 500, pile de jetons qui monte sur la table.
24. Trois paliers de gain à l'écran : « Gagné », « Gros gain » (×5), « Jackpot » (×20).
25. Série de gains affichée à partir de deux gains d'affilée.
26. Tableau des huit derniers numéros sortis à la roulette, et « Rejouer la même mise » sur `Espace`.
27. Table des gains de la machine dessinée avec ses propres symboles.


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
```

Avant la remise, le registre est vidé des mises de test de l'équipe :

```bash
npx wrangler d1 execute inventaire --remote --command "DELETE FROM journal; DELETE FROM mises; DELETE FROM totals; DELETE FROM tickets;"
```
