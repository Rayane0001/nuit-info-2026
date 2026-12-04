# Rapport jury — « IA qu'à demander » (Cyberg)

## En une phrase

Votre IA visite le vrai musée par MCP, lit les cartels et **propose** de sauver des souvenirs de 2046 ; le **détenteur du cookie du Cabinet** (le navigateur qui a ouvert la visite) décide, et une mise approuvée rejoint le registre de tous les visiteurs.

## Ce que demande le défi, et où le voir

| Attendu | Notre réponse | Où |
|---|---|---|
| Serveur MCP relié au site national | Le même Worker sert le musée et `/mcp` ; mêmes données (`collection.json`), même registre D1, même horloge d'effacement | `/mcp`, `/cabinet`, registre de fin de visite |
| ≥ 3 outils qui utilisent vraiment le site | 5 outils : `parcourir_collection`, `lire_cartel`, `etat_de_la_visite`, `consulter_registre` (lecture), `proposer_mise` (agit) ; ressource `musee://collection` ; prompt `visite_guidee` | `tools/list` |
| Un outil qui agit | `proposer_mise` crée une proposition réelle, visible en direct dans le Cabinet ; approuvée, elle devient une mise « par une IA » | `/cabinet` puis registre |
| Noms et descriptions clairs | Noms en français, descriptions qui disent ce que l'outil fait et ne fait pas, annotations MCP (lecture seule / agit) | `tools/list` |
| README pour brancher un client | Claude Code, Claude Desktop, MCP Inspector, client scripté | `ia-qua-demander/README.md` |
| Bonus : HTTP en ligne | HTTP streamable, sans état, sur Cloudflare Workers | `/mcp` |
| Bonus : sécurité | Approbation humaine imposée par le serveur, empreinte de l'action, usage unique atomique, expiration, Origin, limites de débit, validation stricte, texte non fiable étiqueté | `docs/SECURITY.md` |
| Bonus : usage inattendu | Un cartel du musée **est** une injection de prompt : on peut regarder une IA « obéir »… et n'obtenir qu'une proposition en attente | salle annexe, `demos/client-scripte.mjs` |

## L'idée de sécurité

L'ancienne version demandait à l'IA de passer `confirmation: true`. Or ce drapeau est écrit… par l'IA : une injection le met à `true`. Nous l'avons remplacé par une règle que le modèle ne peut pas contourner :

1. **Le billet** (donné à l'IA) permet de lire et de proposer. Jamais d'approuver.
2. **Le cookie propriétaire** (resté dans le navigateur de la personne) est le seul moyen d'approuver.
3. L'approbation est **liée à l'action exacte** (empreinte), **à usage unique** (une seule décision gagne, même avec deux onglets), **expire** en 3 minutes, et l'état du musée est **revérifié** au moment de miser.
4. L'IA ne peut pas non plus passer par l'API web : `/api/mises` refuse ses billets.

C'est la recommandation d'OWASP (LLM01, LLM06) : moindre privilège, approbation humaine des actions à risque, autorisation dans le système et non dans le modèle.

## Honnêteté

- **Pas d'OAuth** : l'autorisation est optionnelle dans la spécification MCP et le musée n'a pas de comptes. Nous livrons une capacité bornée (le billet propose) et une séparation des droits (seul le cookie du Cabinet approuve), et décrivons la voie OAuth 2.1 de production (`docs/SECURITY.md`).
- **Pas de preuve de présence humaine** : une approbation prouve la possession du cookie du Cabinet, pas qu'un humain a cliqué. Un agent qui parle HTTP lui-même peut ouvrir **sa propre** visite et approuver ses propres propositions, ce qui revient à être lui-même un visiteur ; il ne peut jamais approuver dans la visite de quelqu'un d'autre (vérifié : 403 / 401). Feuille de route : comptes OAuth 2.1 et WebAuthn avec présence de l'utilisateur.
- **Liste blanche d'hôtes fermée par défaut** : `/mcp` et le Cabinet n'acceptent que `localhost`, `127.0.0.1` et les noms de `ALLOWED_HOSTS`. La mise en ligne exige d'y ajouter le nom d'hôte public, sinon ces deux entrées répondent 403. Le musée n'est pas concerné.
- **« Humain » = voie visiteur** : le registre classe une mise selon la route par laquelle elle est arrivée. La voie visiteur (`/api/billets` + `/api/mises`) est publique et scriptable, comme tout musée sans comptes ; un billet du Cabinet, lui, ne peut pas l'emprunter (403). L'empreinte lie l'approbation à une action précise ; ce n'est pas une signature.
- Défense en profondeur, pas immunité : une personne peut encore approuver sans lire.

## Vérifié

Exécuté le 4 décembre 2026 vers 05:55 sur le commit `522bb34`, avec une prévisualisation locale (Worker + D1 locale) :

- **Tests** : svelte-check 0 erreur ; Vitest 139/139 (tout le dépôt), dont 21 tests du Cabinet (approbation, refus, expiration, rejeu, course entre deux approbations, empreinte modifiée, cookie d'une autre visite, Origin, contournement par `/api/mises`, souvenir effacé, plafond de propositions, motif assaini, cartel piégé, horloge démarrée par l'IA) et 2 de liste blanche d'hôtes. Playwright, un seul worker et sans nouvel essai : Cabinet 2/2, MCP 8/8 (dont les attaques et l'inondation), porte du hall 3D vers le Cabinet 2/2. Suite complète : 53 réussis et 1 échec intermittent sur la roulette mobile du casino 3D, qui réussit seul ici comme sur `main`. GreenSkill inchangé : 118 + 9.
- **Clients réels** (`docs/evidence/`) : **Claude Code** 2.1.336 en mode headless a visité, lu le cartel piégé, **refusé de lui obéir** de lui-même et proposé un souvenir avec son motif, en renvoyant la personne vers `/cabinet`. **Codex CLI** 0.173.0 a appelé 4 outils ; sa proposition est restée « en attente », et le Cabinet a affiché son activité. Le **client scripté**, qui obéit aveuglément au cartel, n'obtient qu'une proposition en attente.
- **Contrôles HTTP** (curl) : billet IA sur `/api/mises` → 403 ; décision sans cookie → 401 ; Origin étranger → 403 ; empreinte modifiée → 403 ; approbation → 200 ; rejeu → 409 ; `/mcp` avec Origin étranger → 403 (contre 200 avant ce travail).
- **Revue adverse r3** (exécutée, verdict approuvé) : 16 approbations parallèles → une seule mise (une 200, quinze 409) ; course approuver/refuser cohérente ; cookie d'une autre visite 403 ; motif `<script>` affiché comme texte (0 élément injecté) ; corps de 20 Ko → 413. Détails : `docs/SECURITY.md`.
- **Revue adverse r5** (exécutée sur `522bb34`, verdict approuvé) : 10 `initialize` concurrents démarrent l'horloge une seule fois ; Bearer A + billet B refusés ; journal sans aucun billet ; 16 approbations parallèles → une seule mise ; aucun 429 en usage normal, 429 au-delà d'environ 90 lectures ou 30 propositions par minute. Limite notée : ces quotas sont par IP, partagés entre les visites.
- **Protocole** : SDK `@modelcontextprotocol/server` 2.4.0 ; `initialize` négocie `2025-11-25`, la révision `2026-07-28` est servie (test e2e).
