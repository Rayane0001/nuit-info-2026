# Rapport jury — « IA qu'à demander » (Cyberg)

## En une phrase

Votre IA visite le vrai musée par MCP, lit les cartels et **propose** de sauver des souvenirs de 2046 ; **vous** décidez, dans le Cabinet du Conservateur, et une mise approuvée rejoint le registre de tous les visiteurs.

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

- **Pas d'OAuth** : l'autorisation est optionnelle dans la spécification MCP et le musée n'a pas de comptes. Nous livrons une capacité bornée + un second facteur humain, et décrivons la voie OAuth 2.1 de production (`docs/SECURITY.md`).
- Défense en profondeur, pas immunité : une personne peut encore approuver sans lire.
- Tests et interopérabilité : chiffres et transcriptions dans `docs/evidence/` `⟨phase 2⟩`.

## Vérifié

`⟨phase 2 : nombre de tests unitaires et e2e exécutés, clients réels testés, version de protocole négociée⟩`
