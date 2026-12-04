# Inventaire avant oubli — Nuit de l'Info 2026

> Le musée des réussites de l'Humanité, 2006 → 2046. Vos souvenirs du futur s'effacent : vous avez trois jetons pour en sauver.

**▶ Site en ligne : https://musee.nuit-info-2026.workers.dev** (production, déployée depuis `main` uniquement)

- **Dépôt :** https://github.com/Rayane0001/nuit-info-2026
- **Licence :** GNU GPL-3.0 — voir [LICENSE](./LICENSE)
- **Crédits & ressources libres :** voir [CREDITS.md](./CREDITS.md)

## Lancer le projet

**Le plus simple : rien à installer.** Le site est déployé et jouable sur https://musee.nuit-info-2026.workers.dev (ordinateur ou téléphone).

Pour le lancer sur votre machine, il faut Node **22.17 ou plus récent** (exigé par SvelteKit 3 ; `.npmrc` refuse l'installation sinon) :

```bash
git clone https://github.com/Rayane0001/nuit-info-2026.git
cd nuit-info-2026
npm install
npm run db:migrate      # crée la base D1 locale (tables de `migrations/`)
npm run dev             # http://localhost:5173
```

Aucun compte ni clé d'API n'est nécessaire : la base est un fichier local, et hors ligne l'IA (Workers AI) est remplacée par un repli affiché comme tel.

| Besoin | Commande |
|---|---|
| Servir le build de production en local | `npx vite build && npm run preview` (http://localhost:4173) |
| Lancer les tests | voir [Tests](#tests) |
| Mettre en production (compte Cloudflare de l'équipe) | `npm run deploy` : build, migrations D1 de production, puis mise en ligne du Worker |

## Le projet en un coup d'œil

Un seul site, un seul musée, six entrées pour le jury. Chaque défi partenaire est une salle du même musée et partage son registre, son billet et son passeport.

| Vous jugez | Ouvrez | Ce que vous y voyez |
|---|---|---|
| Sujet national | [`/`](https://musee.nuit-info-2026.workers.dev/) | La bande-annonce, puis le musée en 3D où l'on marche : six objets à poser à leur date, la ligne du 3 décembre 2026, le couloir de 2046 qui s'efface |
| CGI · All in sur l'expérience utilisateur | [`/casino?donne=3`](https://musee.nuit-info-2026.workers.dev/casino?donne=3) | La Salle des hasards heureux : quatre jeux de casino en 3D, une IA de table, le Gardien du musée à battre |
| Cyberg · IA qu'à demander | [`/cabinet`](https://musee.nuit-info-2026.workers.dev/cabinet) et l'endpoint `/mcp` | Votre IA visite le musée par MCP et propose des mises, vous approuvez |
| BGH · Data Detective | [`/recolement`](https://musee.nuit-info-2026.workers.dev/recolement) | Une salle d'enquête en 3D : trois tables, trois anomalies (doublon, incohérence, donnée manquante) sur un chiffre du registre |
| Decathlon Digital · Description Produit Caméléon | [`/boutique`](https://musee.nuit-info-2026.workers.dev/boutique) | Deux fiches produits qui se métamorphosent depuis leur JSON, et l'import de n'importe quel JSON Decathlon |
| Salvia · GreenSkill | [`greenskill/`](greenskill/README.md) (dans ce dépôt) | Le skill Claude `/greenskill-analyser`, son mode d'emploi et son rapport de mesures |

Dans le musée, ces salles sont les quatre portes du mur ouest du hall (Casino, Enquête, Boutique, Cabinet) ; on les retrouve en fin de visite et dans la « Version texte ».

## Concept et objectifs

Le sujet 2026 demande un *musée des réussites de l'Humanité*, de 2006 à 2046, et prévient : « Vos souvenirs du futur commencent déjà à s'effacer. Le temps presse. » Nous avons construit le musée autour de cette phrase.

- **Chaque réussite fut un pari.** Le mur du passé expose six réussites réelles (2006 — 2026), chacune avec la date où le pari a été pris, la date où il a été tenu et sa source, affichée sur le cartel.
- **Le futur s'efface pendant qu'on le regarde.** Passé la ligne du 3 décembre 2026, sept souvenirs de 2046 attendent sur leurs chevalets. Ce sont des fictions, étiquetées « souvenir » ; chacune porte une ligne réelle et sourcée, « déjà en cours en 2026 ». L'encre part, et le visiteur a trois jetons pour graver ceux qu'il veut voir arriver.
- **Le musée parle au jury de sa propre histoire.** Au sol, une plaque de laiton par Nuit de l'Info : vingt gravées (2007 → 2026, sujets, participants et équipes relevés sur nuitdelinfo.com), vingt blanches (2027 → 2046). Les souvenirs sauvés se gravent sur les plaques de leur année.
- **Accessible au plus grand nombre.** Toute la partie se joue aussi dans le registre écrit (« Version texte »), au clavier et au lecteur d'écran, sans WebGL, sur téléphone, avec le mouvement réduit respecté. Le son est coupé par défaut.
- **Un seul registre pour tous.** Les mises des visiteurs, et celles qu'une IA propose et qu'un humain approuve, entrent dans le même registre public (Cloudflare D1), avec ses cotes au pari mutuel et son journal chaîné par hachage.

## Direction artistique

Un musée imprimé, pas de la science-fiction. Tout est dessiné dans le code : géométrie three.js et textures tracées sur canvas, aucun modèle, aucune image générée, aucun son enregistré (les sons sont synthétisés).

- **Palette :** papier d'archive `#F5F0E6`, encre de Chine `#141413`, un seul accent vermillon `#C9332B`, filets de laiton `#A6894A`.
- **Typographie :** EB Garamond et IBM Plex Mono, auto-hébergées (licence OFL).
- **Deux matières :** le hall du passé est une galerie de palais (damas rouge et or, marbre noir et blanc, lustres, cadres dorés) ; le couloir de 2046 reste couleur de papier nu, et se dissout dans le blanc à mesure que les souvenirs s'effacent.
- **Le mouvement, c'est l'encre qui part.** Cartels avec numéro d'inventaire, date et provenance, comme dans un vrai musée.

## Parcours jury (90 secondes)

1. `/` — une bande-annonce d'une douzaine de secondes, tournée dans le vrai musée en 3D : la caméra passe du hall à l'objet qui a perdu sa date, puis s'enfonce dans le couloir de 2046, où un souvenir s'efface sous vos yeux (sous-titres en grand ; à chaque nouvelle visite, « Passer » à tout moment ; « Revoir la bande-annonce » dans la version texte ; sans WebGL ou tant que le musée charge, la même bande-annonce en 3D CSS). « Entrer au musée » fait redescendre la caméra derrière vous. Chaque objet bien posé au mur éclate en confettis sous un tampon « Bien placé » ; une erreur le fait pencher sous « Raté ».
2. **Le jeu : un musée qu'on parcourt.** Vous incarnez un visiteur au béret vermillon dans un musée en 3D dessiné à l'encre, habillé comme une galerie de palais (salles rouges du Louvre, galerie des Glaces) : murs de damas rouge et or, pilastres dorés, soleil d'or rayonnant derrière la frise, cadres dorés, lustres à trois couronnes et pendeloques de cristal, plafond à caissons rouge et or, banquettes de velours, marbre noir et blanc veiné d'or et poli, où la salle se reflète, rose des vents incrustée d'or au centre du hall, portail doré vers 2046, poussière d'or dans la lumière, boiseries, bancs, palmiers — le couloir de 2046, lui, reste couleur de papier nu ; et au sol les vingt éditions de la Nuit en plaques de laiton (participants réels, nuitdelinfo.com). ZQSD pour marcher, la vue se tourne librement (flèches ← →, souris en maintenant le bouton, ou un doigt qui glisse), E pour agir, V ou le bouton « Vue » pour voir le musée par les yeux du visiteur (l'objet tenu devant soi, les plaques sous les pieds), ou cliquez/touchez où aller ; joystick sur mobile. Un seul panneau, en haut à gauche, dit à chaque instant où en est la visite et quoi faire (« Objectif ») ; des flèches vermillon au sol mènent au prochain geste. Près du mur des portes ou dans le couloir, dès qu'on s'arrête, la caméra propose la vue de face (quatre portes et leurs enseignes : Casino, Enquête, Boutique, Cabinet) — jamais pendant qu'on marche ; deux panneaux cliquables y mènent, ou au couloir. Six objets arrivent un par un — des réussites réelles de l'Humanité (2006 — 2026, chacune sourcée) et des sujets des Nuits de l'Info passées. Portez chacun jusqu'au mur de la frise et posez-le à sa date (anneau vermillon au sol) avant que son encre ne s'efface. Le chrono attend : la règle tient en deux lignes, et l'encre ne coule qu'après « Compris, lancer le chrono ». Bien placé : « Bien inventorié ». Mal placé : le cadre penche, et une lucarne s'ouvre sur 2046 où l'on voit le souvenir perdu s'effacer de son chevalet. Passer la ligne du 3 décembre 2026, c'est vingt ans en une seconde : l'année défile de 2026 à 2046. Dans le couloir, 2046 se dissout dans le papier blanc : moins il reste de souvenirs, plus le blanc avance. « Figer le temps » met l'encre en pause. Clavier et lecteur d'écran : le bouton « Version texte » ouvre le registre écrit, qui joue la même partie ; sans WebGL, il sert seul de plateau.
3. « Passer la ligne du 3 décembre 2026 » : le visiteur franchit la ligne et entre dans le couloir vers 2046, où chaque souvenir du futur sauvé par votre inventaire est exposé sous sa lampe. Approchez-vous et posez vos trois jetons (E) sur les chevalets pour graver ceux que vous voulez voir arriver (ou « Poser au hasard »).
4. « Rien ne va plus » : votre rang d'inventaire tamponné sur le billet (Conservateur en chef, Archiviste…), la grille à partager, votre style de mise et votre gain au pari mutuel, les plaques 2027 — 2046 gravées, le registre des mises de tous les visiteurs (humains et IA), et le passeport du musée : un tampon par salle (couloir, Salle des hasards heureux, Récolement, Boutique) ; les quatre font de vous un visiteur d'honneur de la 20ᵉ Nuit. Le billet est remis dans le musée : « Continuer la visite » le range (bouton « Billet » pour le rouvrir) et la visite devient libre (« Rejouer l'inventaire » relance une partie) — E devant un cadre de la frise ouvre son cartel (source de la réussite, ou participants et équipes de cette Nuit), et les quatre portes se poussent à pied. Chaque porte ramène à ce billet : de retour de la Salle des hasards heureux, le souvenir racheté aux tables y est inscrit.

Sans aucune action, la visite se déroule seule et se termine : un jury inactif voit quand même la fin.

## Défis relevés

Le sujet national et cinq défis partenaires, tous dans le même site. Le tableau dit où le jury voit chaque défi ; une section par défi suit.

| Défi | Partenaire | Où le voir | Éléments attendus couverts |
|---|---|---|---|
| Sujet national | Nuit de l'Info | `/` | Musée 2006–2046, visite guidée, souvenirs qui s'effacent, faits réels sourcés, accessible au clavier et au lecteur d'écran |
| GreenSkill | Salvia | [`greenskill/`](greenskill/README.md) (skill [`greenskill/skill/`](greenskill/skill/SKILL.md), découvert via `.claude/skills/greenskill-analyser`), mode d'emploi [`greenskill/docs/README.md`](greenskill/docs/README.md), rapport [`greenskill/docs/rapport.md`](greenskill/docs/rapport.md) | Skill Claude `/greenskill-analyser` (« réduis la consommation de … ») : 4 modes audit/fix/bench/report, 45 règles (scan hors contexte LLM, zéro dépendance) : 37 sur 8 langages vérifiés par fixtures (JS/TS/Svelte, Python, C#, Java, C, SQL — dont SQL embarqué dans JS/TS/Python) et mesurés sur 5 runtimes (Node, Python, .NET, JVM, C) ; 8 pour Go, PHP, Rust, C++ en détection statique expérimentale, tri réel/faux positif/pas rentable par Claude, correctif transactionnel gardé seulement si `gs bench` prouve un gain avec sorties identiques ; 7 démos mesurées (C#, Java, Python, JS, C) et preuve sur `/api/registre` du projet national (patch proposé, mesuré et testé isolément ; l'appliquer à `src/` est une décision de l'équipe propriétaire du code du musée, volontairement non prise dans cette branche) |
| IA qu'à demander | Cyberg | [`ia-qua-demander/`](ia-qua-demander/README.md) : endpoint `/mcp` (HTTP streamable) + page `/cabinet` (porte « Cabinet du Conservateur » dans le hall 3D du musée et en fin de visite) ; les mises approuvées apparaissent « par une IA » dans le registre | 5 outils (`parcourir_collection`, `lire_cartel`, `etat_de_la_visite`, `consulter_registre`, `proposer_mise` qui agit), ressource `musee://collection`, prompt `visite_guidee` ; l'IA propose, le détenteur du cookie du Cabinet approuve (pas de comptes : possession, pas preuve de présence humaine ; empreinte de l'action, usage unique, expiration, revalidation) ; Origin, limites de débit, entrées strictes, cartel piégé (injection de prompt) servi comme donnée ; modèle de menaces [`docs/SECURITY.md`](ia-qua-demander/docs/SECURITY.md), clients réels testés (Claude Code, Codex) |
| All in sur l'expérience utilisateur | CGI | Porte « Salle des hasards heureux » en fin de visite, ou directement **`/casino`** (essai rapide : `/casino?donne=3`) ; aussi `/` (jetons, tapis, « Rien ne va plus », cotes au pari mutuel), `/hasards` et `/hasards/dates` | Une salle de casino en 3D où l'on marche : roulette 0 à 36, machine à sous, course d'animaux, blackjack tenu par un croupier et conseillé par une IA, puis trois duels contre le Gardien du musée pour racheter trois de ses souvenirs (500, 2000, 5000 jetons). Chaque jeu s'explique par un exemple et affiche ce qu'un casino cache : ce que la maison garde. Aucun argent réel. Détail exigence par exigence et liste des références casino : [Défi CGI](#défi-cgi--all-in-sur-lexpérience-utilisateur) |
| Data Detective | BGH | `/recolement` (porte « Récolement » du hall, ou tampon « FIABLE » posé sur le résultat en fin de visite) | Une **salle 3D où l'on marche**, avec le pion du musée : le chiffre du musée est écrit en grand sur le mur du fond, avec son tampon (« FIABLE », « DOUTEUX », « CORRIGÉ », « ESTIMÉ », « À VÉRIFIER »). Devant, **trois tables, trois jeux** : une donnée en double (cartes), une incohérente (tapis de mises), une manquante (dominos). Détail des éléments attendus dans la section « Défi BGH » ci-dessous |
| Description Produit Caméléon | Decathlon Digital | `/boutique` (porte « Boutique du musée » en fin de visite), `/boutique/velo-gravel`, `/boutique/chaussettes` | Niv. 1 : métamorphose complète calculée depuis le JSON (fiche d’atelier sombre en grille technique numérotée + bande de spécifications pour le vélo ; fiche de vestiaire claire teintée au coloris choisi + galerie multi-vues pour les chaussettes), comparateur en 1 clic entre produits, panneau « Pourquoi cette mise en page ? » (champ déclencheur et raison de chaque absence). Niv. 2 : taille en cm + poids exact par taille et vérificateur de charge max (vélo), pointure + disponibilités et prix par paire (chaussettes), garantie, pièces détachées, contenu de boîte et accessoires référencés (ex. 8486947), tests labo/terrain, bilan carbone avec signalement de donnée incohérente. Niv. 3 : lecture simple, typographie aérée, contraste élevé, écoute (synthèse vocale). Niv. 4 : « En bref, pour vous » réécrit par Workers AI selon le niveau (refusé si un chiffre absent du JSON apparaît, repli étiqueté) + densité technique adaptée au niveau. Généralisation prouvable en direct : tout JSON Decathlon importé ou collé dans `/boutique` génère sa fiche caméléon sans une ligne de code (et tout fichier ajouté dans `src/data/decathlon/` devient une route statique) |

### Salvia · GreenSkill

Le skill Claude Code `/greenskill-analyser` détecte, corrige et **mesure** le code gaspilleur de ressources dans n'importe quel dépôt ; un correctif n'est gardé que si un banc avant/après prouve un gain à sorties identiques. Il est autonome dans [`greenskill/`](greenskill/README.md) : Node ≥ 20, zéro dépendance.

- **Essai sans IA, depuis la racine :** `node greenskill/skill/scripts/gs.mjs scan src` (scan statique du musée lui-même).
- **Résultat mesuré sur le projet national** (commit `e5e31e3`, détail et reproduction dans [`greenskill/docs/evidence/national/`](greenskill/docs/evidence/national/README.md)) : la lecture non bornée de `GET /api/registre` passe, à 10 000 visites, de 2 951 132 à 7 577 octets. Le patch est proposé, mesuré et testé isolément ; il n'est pas appliqué à `src/`.
- **À lire :** [mode d'emploi](greenskill/docs/README.md) · [rapport jury](greenskill/docs/rapport.md) · [le skill](greenskill/skill/SKILL.md).

### Cyberg · IA qu'à demander

Le serveur MCP du musée est le site lui-même : même Worker, même collection, même registre. Une IA visite, lit les cartels et **propose** des mises ; elle ne peut pas les valider.

1. Dans le hall 3D, poussez la porte « Cabinet du Conservateur » (ou ouvrez [`/cabinet`](https://musee.nuit-info-2026.workers.dev/cabinet)), puis « Ouvrir une visite pour mon IA ».
2. Collez dans un terminal la commande que le Cabinet affiche, avec votre billet :

```bash
claude mcp add --transport http musee https://musee.nuit-info-2026.workers.dev/mcp --header "Authorization: Bearer <billet>"
```

3. Demandez à l'assistant : « Fais-moi visiter le musée et propose-moi un souvenir à sauver. » Le journal du Cabinet se remplit en direct, puis une proposition arrive : « Approuver » ou « Refuser ». Une mise approuvée apparaît « par une IA » dans le registre public.

Sans accès à une IA, un client scripté joue le même scénario : `node ia-qua-demander/demos/client-scripte.mjs --url https://musee.nuit-info-2026.workers.dev --billet <billet>`.

- **Surface MCP :** HTTP streamable sans état sur `/mcp` ; cinq outils (`parcourir_collection`, `lire_cartel`, `etat_de_la_visite`, `consulter_registre`, `proposer_mise`), la ressource `musee://collection`, le prompt `visite_guidee`.
- **Sécurité :** le billet permet de lire et de proposer ; seule la possession du cookie du Cabinet permet d'approuver (possession, pas preuve de présence humaine). Empreinte de l'action, usage unique, expiration, liste blanche d'hôtes, contrôle d'Origin, limites de débit, entrées strictes. Un cartel piégé (« Injection de prompt ») est servi à l'IA comme une donnée : même si elle obéit, elle n'obtient qu'une proposition en attente.
- **À savoir pour la démo :** l'horloge du musée tourne aussi pour l'IA, et un souvenir effacé ne peut plus être approuvé. Les trois premiers (plastique, glacier, mot de passe) ne s'effacent jamais.
- **À lire :** [README du défi](ia-qua-demander/README.md) · [démo 90 s](ia-qua-demander/docs/DEMO.md) · [architecture](ia-qua-demander/docs/ARCHITECTURE.md) · [modèle de menaces](ia-qua-demander/docs/SECURITY.md) · [rapport](ia-qua-demander/docs/RAPPORT.md) · [transcriptions de clients réels](ia-qua-demander/docs/evidence/).

### Défi BGH · Data Detective : peut-on faire confiance à ce résultat ?

**En 30 secondes :** [`/recolement`](https://musee.nuit-info-2026.workers.dev/recolement) → « Commencer à la table 1 ». Les cartes sont déjà données : toucher l'une des deux cartes identiques (ou « Montre-moi (IA) ») → le chiffre avant, avec l'anomalie, après correction → choisir la cause, puis « Retirer la copie » ou « Laisser à vérifier » → « Table suivante » (deux fois) → « Voir le mur du journal ». Tout se joue aussi au clavier (chiffres `1` à `8` pour les pièces, `Échap` pour reculer), au doigt, et sans 3D.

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

### Decathlon Digital · Description Produit Caméléon

[`/boutique`](https://musee.nuit-info-2026.workers.dev/boutique), « S'équiper pour 2046 » : la même page devient une fiche d'atelier sombre pour le [vélo gravel](https://musee.nuit-info-2026.workers.dev/boutique/velo-gravel) et une fiche de vestiaire claire pour les [chaussettes](https://musee.nuit-info-2026.workers.dev/boutique/chaussettes), calculée depuis le seul JSON du produit.

- « Pourquoi cette mise en page ? » liste les modules affichés, ceux écartés, et le champ du JSON qui a décidé.
- Trois niveaux de pratique (« Je débute », « Je pratique », « Je maîtrise ») changent la densité technique et le résumé « En bref, pour vous » (Workers AI, refusé s'il contient un chiffre absent du JSON, repli étiqueté).
- « Lecture simple », « Typographie aérée », « Contraste élevé » et l'écoute par synthèse vocale.
- « Tester la généralisation : charger un autre JSON Decathlon » : collez ou importez une fiche, « Générer la fiche caméléon ».

Le moteur est dans `src/lib/boutique.ts` (testé) ; tout fichier ajouté à `src/data/decathlon/` devient une route.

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

## Architecture et stack

Une seule application, un seul Worker Cloudflare.

| Brique | Rôle |
|---|---|
| SvelteKit 3 (Svelte 5) + TypeScript, `@sveltejs/adapter-cloudflare` | Pages, API et endpoint MCP dans le même Worker |
| three.js | Le musée de la page d'accueil et la salle `/casino`, chargés à la demande ; sans WebGL, le registre écrit et les tables restent jouables |
| Cloudflare D1 (`inventaire`, 3 migrations dans `migrations/`) | Billets, mises, totaux, journal chaîné, visites et propositions du Cabinet |
| Cloudflare Workers AI (Mistral Small 3.1) | Répliques du croupier de `/hasards/dates` et résumés de la boutique, avec repli annoncé à l'écran |
| Limites de débit Workers (`RL_BILLETS`, `RL_MISES`) | Billets, mises, propositions et appels MCP |
| `@modelcontextprotocol/server` 2.4.0 | Serveur MCP sans état sur `/mcp` |

```
src/data/collection.json   une seule source de vérité : réussites, souvenirs, plaques, cartes (site, MCP et tests)
src/lib/                   règles pures et testées : clock, inventory, ledger, score, recolement, boutique, roulette
src/lib/world/             le musée 3D (plan, décor, visiteur, bande-annonce, guidage)
src/lib/casino/            la salle de casino (règles des quatre jeux, IA de table, scène 3D)
src/lib/server/            accès D1, limites de débit, catalogue de la boutique
src/routes/                pages et API
ia-qua-demander/           serveur MCP, sécurité, interface du Cabinet, tests, preuves
greenskill/                le skill GreenSkill, autonome
migrations/                schéma D1
e2e/                       parcours jury Playwright
```

La carte détaillée du code est dans [HANDOFF.md](HANDOFF.md), le concept verrouillé dans [docs/spec.md](docs/spec.md).

## Endpoints publics

Tous sous https://musee.nuit-info-2026.workers.dev.

| Chemin | Usage |
|---|---|
| `/` | Bande-annonce, musée 3D, couloir de 2046, billet de fin |
| `/casino`, `/hasards`, `/hasards/dates` | Salle des hasards heureux, table de bluff, roulette des dates |
| `/recolement` | Salle du Récolement : trois tables pour auditer un chiffre du registre |
| `/boutique`, `/boutique/velo-gravel`, `/boutique/chaussettes` | Fiches produits caméléon |
| `/cabinet` | Cabinet du Conservateur : confier une visite à une IA, approuver ses propositions |
| `POST /mcp` | Serveur MCP (HTTP streamable) |
| `GET /api/registre`, `GET /api/mises` | Registre public et comptes des mises |
| `/api/billets`, `/api/mises`, `/api/bluff`, `/api/dates`, `/api/boutique`, `/api/cabinet` | API du site (billets et mises limités en débit) |

Une adresse inconnue répond par une page 404 du musée : « Rien ne va plus. »

## Tests

```bash
npm run check           # types (svelte-check)
npm run test:unit -- --run   # Vitest : règles du musée, du casino, du registre, du Cabinet
npm run test:e2e        # Playwright : parcours jury mobile et bureau, salles, Cabinet, attaques MCP
cd greenskill && npm test    # le skill, ses démos et son archive
```

`npm test` enchaîne Vitest, les tests du skill et Playwright (Linux ou macOS : les tests du skill passent par un lien symbolique).

### Résultats mesurés

Recette finale du 4 décembre 2026, poste Windows. Types, tests unitaires et build : `main` après la fusion de la salle du Récolement. Attaques MCP et production : `0bf928e`, la version en ligne à 07:20.

| Vérification | Résultat |
|---|---|
| Types (`svelte-check`) | 0 erreur, 0 avertissement |
| Tests unitaires (Vitest) | 159 réussis sur 159 (25 fichiers) |
| Build de production (`vite build`) | réussi |
| Attaques MCP (Playwright, projet `mcp-attacks`, API seule) | 8 réussies sur 8 |
| GreenSkill | CI GitHub Actions `greenskill` verte (Ubuntu, Node 22) ; sur le poste Windows 113 sur 118, les 5 échecs portant sur des liens symboliques et des droits POSIX |
| Production | À 07:20, les fichiers servis par le site en ligne sont identiques au build de `0bf928e` ; toutes les pages listées ci-dessus répondent ; `/mcp` annonce ses cinq outils |
| Cabinet et MCP en production | Une visite ouverte, une proposition créée par MCP puis refusée : approbation sans le cookie du Cabinet refusée (401), origine étrangère refusée (403), rejeu refusé (409), registre public inchangé |
| Parcours en production (bureau et 375 px) | Bande-annonce, musée 3D, casino, récolement, boutique, Cabinet : aucune erreur dans la console, aucun défilement horizontal |

Les suites Playwright qui pilotent un navigateur (parcours jury, salles, Cabinet) n'ont pas été rejouées lors de cette recette : leur état est noté dans [HANDOFF.md](HANDOFF.md).

## Équipe & contributions

Chaque membre committe avec son propre compte GitHub (voir **Insights → Contributors**).

| Membre | Compte GitHub | Périmètre |
|---|---|---|
| Rayane Rousseau | `@Rayane0001` | Couloir national, musée 3D, direction artistique, boutique & récolement, déploiement |
| Khelifa Oussama | `Khelifa Oussama` (voir Contributors) | Serveur MCP `/mcp` & Cabinet du Conservateur, GreenSkill, backend D1 |
| Mirac | `@MiracOK` | Salle de casino en 3D (`/casino`), IA de table, QA |

## Licence et crédits

Code sous **GNU GPL-3.0** ([LICENSE](./LICENSE)). Polices, bibliothèques, données et modèle d'IA sont recensés avec auteur, licence et source dans [CREDITS.md](./CREDITS.md). Les faits exposés portent leur source sur chaque cartel (`src/data/collection.json`).
