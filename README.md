# Inventaire avant oubli — Nuit de l'Info 2026

> Le musée des réussites de l'Humanité, 2006 → 2046. Vos souvenirs du futur s'effacent : vous avez trois jetons pour en sauver.

- **Site en ligne :** `https://TODO` (déployé depuis `main` uniquement)
- **Licence :** GNU GPL-3.0 — voir [LICENSE](./LICENSE)
- **Crédits & ressources libres :** voir [CREDITS.md](./CREDITS.md)

## Parcours jury (90 secondes)

1. `/` — une bande-annonce en 3D CSS (une seule fois, « Passer » à tout moment, « Revoir la bande-annonce » sur l'entrée), puis « Faites l'inventaire avant l'oubli ! ».
2. **Le jeu : l'inventaire, dans « La rotonde ».** Une galerie 3D dont le mur courbe est la frise : huit objets arrivent un par un — des réussites réelles de l'Humanité (2006 — 2026, chacune sourcée) et des sujets des Nuits de l'Info passées (chiffres de nuitdelinfo.com). Placez chacun à sa date dans un emplacement du mur avant que son encre ne s'efface. Bien placé : son cadre s'allume et son cartel se révèle. Mal placé : « Mal inventorié », le cadre penche sous une lumière vermillon et une des sept lampes du couloir vers 2046 s'éteint — un souvenir du futur s'efface. « Figer le temps » met l'encre en pause. Clavier et lecteur d'écran : le « Registre écrit » sous la scène joue la même partie ; sans WebGL ou avec « réduire les animations », ce registre seul sert de plateau.
3. La ligne « Vous êtes ici — 3 décembre 2026 » : les souvenirs du futur que votre inventaire a sauvés. Posez vos trois jetons pour graver ceux que vous voulez voir arriver (ou « Main du hasard »).
4. « Rien ne va plus » : votre rang d'inventaire tamponné sur le billet (Conservateur en chef, Archiviste…), la grille à partager, votre style de mise et votre gain au pari mutuel, les plaques 2027 — 2046 gravées, le registre des mises de tous les visiteurs (humains et IA), et le passeport du musée : un tampon par salle (couloir, Salle des hasards heureux, Récolement, Boutique) ; les quatre font de vous un visiteur d'honneur de la 20ᵉ Nuit.

Sans aucune action, la visite se déroule seule et se termine : un jury inactif voit quand même la fin.

## Défis relevés

| Défi | Partenaire | Où le voir | Éléments attendus couverts |
|---|---|---|---|
| Sujet national | Nuit de l'Info | `/` | Musée 2006–2046, visite guidée, souvenirs qui s'effacent, faits réels sourcés, accessible au clavier et au lecteur d'écran |
| GreenSkill | Salvia | [`.claude/skills/greenskill/`](.claude/skills/greenskill/SKILL.md), rapport [`docs/greenskill-rapport.md`](docs/greenskill-rapport.md) | Skill Claude `/greenskill-analyser` : détection par scripts (hors contexte LLM), correctif conservé seulement si `measure.mjs` prouve un gain, catalogue TS/Svelte/SQL/C#, fixtures, tests |
| IA qu'à demander | Cyberg | Endpoint `/mcp` (HTTP streamable) ; les mises de l'IA apparaissent « par une IA » dans le registre de fin | 4 outils : `prendre_un_billet`, `parcourir_collection`, `lire_cartel`, `miser` (agit, exige `confirmation: true`) ; prompt `visite_guidee` ; validation des entrées, limites de débit, cartel piégé (injection de prompt) servi comme donnée ; tests d'attaque `e2e/mcp.e2e.ts` |
| All in sur l'expérience utilisateur | CGI | `/` (jetons, tapis, « rien ne va plus », cotes au pari mutuel), `/hasards`, **`/casino`** (la salle en 3D où l'on marche ; essai rapide : `/casino?donne=3`, « Entrer dans la salle », avancer jusqu'à la roulette, `E`, misez sur 2020) et `/hasards/dates` (la même table en vue simple) | Mécanique casino au cœur du parcours. **La salle en 3D** : on y marche soi-même, à la première ou à la troisième personne (touches ZQSD ou WASD, reconnues par position, ou flèches ; `Maj` pour courir ; la souris est prise dès l'entrée, on regarde en la bougeant, sans cliquer, et `Échap` la libère ; doigt et manette à l'écran sur téléphone ; `V` change de vue, dont une vue d'ensemble immobile, choisie d'office si le mouvement réduit est demandé). Près d'une table, l'invite « E · Jouer » pose la caméra devant la machine, et l'on joue sur l'objet lui-même : cliquer une case de la roue, son moyeu pour lancer la bille, le levier, un rouleau pour le garder, un coureur, la ligne de départ ; `Échap` quitte la table, la porte ramène au couloir. Chaque geste existe aussi en bouton HTML : rien n'est jouable seulement à la souris. Le personnage est un pion de papier dans une salle « nuit d'encre » (three.js, tout en géométrie procédurale : sol carrelé qui reflète les néons, lampes suspendues et faisceaux, lambris, et un guichet « CAISSE FERMÉE » qui rappelle qu'aucun argent n'entre ici) ; l'IA du musée le suit et partage avec lui une pile de jetons, à faire passer de 6 à 30 en cinq coups pour racheter un souvenir de 2046. Trois mécaniques détournées : la **roulette des dates** (ci-dessous) ; la **machine à sous des hasards heureux**, qui tire trois découvertes réelles au lieu de fruits, avec « garder / relancer » : on garde celles qu'on croit nées d'un accident, et seule une ligne de trois vrais hasards paie (×5), sans lot de consolation ; la **course des paris**, où trois paris tenus du musée courent et arrivent dans l'ordre de leurs dates (gagnant ×3, tiercé dans l'ordre ×6), l'IA misant sur celui qu'elle date le plus tôt. Aucun résultat n'est tiré au sort : c'est toujours la vérité sourcée qui tombe. On voit le résultat en direct (bille, rouleaux qui s'arrêtent un à un, coureurs, jetons qui volent vers la pile, compteur qui monte jeton par jeton) ; seuls les gains nets sont fêtés, toute l'interface de jeu reste en HTML (clavier, lecteur d'écran), le mouvement réduit est respecté et la vue simple remplace la 3D si WebGL manque. **« Faites vos dates »** : la roulette détournée en frise du musée, 41 cases = 2006 (le zéro) + 20 années écrites + 20 à écrire ; la bille ne tombe pas au hasard, elle s'arrête sur la date vraie et sourcée de l'œuvre tirée ; plus la mise est précise, plus elle paie (×40, ×8, ×4, ×2). Utilité : retenir les dates du musée et apprendre quand se fier à une IA. IA : elle joue à la même table, à l'aveugle (elle ne reçoit que l'intitulé), sa confiance annoncée fixe sa mise selon une règle publique, sa mise reste scellée jusqu'à la bille, on peut parier sur elle, et le bilan compare sa confiance à ses résultats ; modèle en direct, partie enregistrée et annoncée comme telle s'il ne répond pas. `/hasards` : le croupier bluffe et adapte son taux de bluff à vos réponses. Accessibilité : tapis jouable au clavier (flèches, Entrée, Retour arrière), annonces pour lecteur d'écran, cibles de 44 px, mouvement réduit respecté. Bonus casino : avatar thématisé (pion de papier à pastille rouge) et IA incarnée, enseignes au néon, ampoules de fête, confettis, zéro sans couleur (avantage de la maison), « Rien ne va plus », « Les jeux sont faits », numéro de donne rejouable, mise scellée, 404 thématique, « Main du hasard », pastille d'honneur, sons synthétisés sur demande (bouton « Son »). Aucun argent réel : les jetons ne s'achètent pas et ne quittent pas la page |
| Data Detective | BGH | `/recolement` (lien « D'où vient ce chiffre ? » en fin de visite) | Un résultat (la part du souvenir en tête) : données sources et règle de calcul, rejeu d'un double comptage sur une copie avec avant/après, décision « accepter » ou « à vérifier » avec motif, journal chaîné par hachage consultable |
| Description Produit Caméléon | Decathlon Digital | `/boutique` (porte « Boutique du musée » en fin de visite), `/boutique/velo-gravel`, `/boutique/chaussettes` | Niv. 1 : la forme de la page est calculée depuis le JSON (fiche d’atelier pour le vélo, fiche de vestiaire pour les chaussettes), panneau « Pourquoi cette mise en page ? » qui cite le champ déclencheur de chaque module et la raison de chaque absence. Niv. 2 : taille d’après votre taille en cm (vélo), pointure (chaussettes), prix par paire, garantie et pièces détachées, bilan carbone avec signalement quand la donnée ne se recoupe pas, terrains. Niv. 3 : lecture simple, typographie aérée, écoute (synthèse vocale du navigateur). Niv. 4 : « En bref, pour vous » réécrit par une IA selon votre niveau, refusé si elle ajoute un chiffre absent de la fiche, repli étiqueté. Tout fichier ajouté dans `src/data/decathlon/` devient une fiche sans code (testé sur chaque fichier) |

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
