# IA qu'à demander · Le Cabinet du Conservateur

Défi Cyberg, Nuit de l'Info 2026. Le serveur MCP du musée « Inventaire avant oubli ». Une IA visite le vrai site, lit les cartels et **propose** des mises. Le détenteur du cookie du Cabinet (le navigateur qui a ouvert la visite et confié le billet) décide dans `/cabinet`, et les mises approuvées rejoignent le registre public. Licence GPL-3.0 ([LICENSE](LICENSE)).

Ajoutez l'URL du musée suivie de `/mcp` à votre client MCP, avec le transport HTTP Streamable. Ouvrez `/cabinet` dans le musée et transmettez le billet à votre assistant. Il peut visiter le musée et proposer des mises. Approuvez ou refusez chaque proposition dans le Cabinet.

- **Point d'entrée MCP** : `<origine>/mcp`, en HTTP streamable sans état. Le SDK `@modelcontextprotocol/server` 2.4.0 sert les révisions `2026-07-28` et 2025.
- **Surface** : 5 outils, la ressource `musee://collection` et le prompt `visite_guidee` (voir [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#surface-mcp)).
- **Documents** : sécurité dans [docs/SECURITY.md](docs/SECURITY.md), rapport jury dans [docs/RAPPORT.md](docs/RAPPORT.md), démo de 90 s dans [docs/DEMO.md](docs/DEMO.md), transcriptions dans [docs/evidence/](docs/evidence/).

## Architecture

```
client MCP ──POST /mcp (billet)──► garde Origin + 16 Kio ──► outils (sans état) ──► D1 : propositions en attente
navigateur ──/cabinet (cookie propriétaire)──► /api/cabinet/propositions/{id} ──► placeMise (source 'ia') ──► registre public
```

Les détails, les décisions et les sources primaires sont dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Arborescence

```
ia-qua-demander/
├── src/server/    museum.ts (outils, ressource, prompt) · collection.ts (schémas, cartel non fiable) · transport.ts (/mcp)
├── src/security/  cabinet.ts (visite, cookie propriétaire) · proposals.ts (propositions, approbation atomique) · http.ts (Origin, taille, comparaison à temps constant)
├── src/ui/        Cabinet, Billet, Visite, Propositions, Registre, Pourquoi (.svelte) · cabinet-api.ts
├── tests/unit/    cabinet.test.ts (19 tests) · http.test.ts (2, liste blanche d'hôtes) · d1.ts (D1 sur node:sqlite avec les vraies migrations)
├── tests/e2e/     mcp.e2e.ts (6) · cabinet.e2e.ts (mobile + bureau)
├── demos/         client-scripte.mjs (client scripté, pas une IA)
└── docs/          ARCHITECTURE · SECURITY · RAPPORT · DEMO · evidence/
```

Adaptateurs minces hors du dossier, chacun nécessaire :

| Fichier | Pourquoi il est là |
|---|---|
| `migrations/0002_cabinet.sql` | Wrangler applique les migrations depuis un seul dossier. Celle-ci complète le registre D1 partagé (Cabinet, propositions, journal d'activité). |
| `src/routes/mcp/+server.ts` | SvelteKit route depuis `src/routes`. Le fichier ne fait que monter `transport.ts`. |
| `src/routes/api/cabinet/**` | API du Cabinet : création de visite, état, décision. |
| `src/routes/cabinet/+page.svelte` | Page `/cabinet`, qui monte `src/ui/Cabinet.svelte`. |
| `src/lib/server/db.ts` | `placeMise` refuse en 403 les billets `ia` non approuvés, ce qui ferme le contournement par `/api/mises`. |
| `src/lib/components/Ending.svelte` | Une porte « Cabinet du Conservateur » en fin de visite. |
| `wrangler.jsonc` | `vars.ALLOWED_HOSTS` : liste blanche des noms d'hôtes publics. |
| `package.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts` | L'alias `#mcp/*` et les chemins de tests relient ce dossier à l'outillage du musée. |

## Prérequis

Node **22.17 ou plus récent, en version paire** (22, 24, 26) : `@sveltejs/kit` 3.4.1 exige `>=22.17` et `vitest` 5.1.2 `^22.12.0 || ^24.0.0 || >=26.0.0` (champs `engines` des dépendances installées). Vérifié : Node 26.13 (poste) et Node 22.23.5 (conteneur `node:22.23.5`, voir Tests). Installez les dépendances à la racine du dépôt. Ce dossier n'a aucune dépendance propre : son `package.json` ne contient que des scripts qui délèguent à la racine.

## Installer et lancer en local

```bash
npm install
npx vite build      # « npm run build » échoue hors ligne sur « wrangler types --check » : on lance vite build directement
npm run preview     # migrations D1 locales + Worker sur http://localhost:4173
```

## Brancher un client MCP

Avant de brancher un client, ouvrez `/cabinet`, cliquez sur « Ouvrir une visite pour mon IA » et copiez le billet.

**Claude Code** (vérifié, voir `docs/evidence/claude-code.txt` et `claude-code-smoke-final.txt`) :

```bash
claude mcp add --transport http musee http://localhost:4173/mcp
```

Pour un usage ponctuel, passez un fichier de configuration avec `claude -p "…" --mcp-config mcp.json --strict-mcp-config`. Configuration JSON générique :

```json
{ "mcpServers": { "musee": { "type": "http", "url": "http://localhost:4173/mcp" } } }
```

**Codex CLI** (vérifié, voir `docs/evidence/codex.txt`) : `codex exec -c 'mcp_servers.musee.url="http://localhost:4173/mcp"' "…"`.

**Claude Desktop** (non testé cette nuit) : ajoutez l'URL publique `https://…/mcp` comme connecteur personnalisé.

**MCP Inspector** (non testé cette nuit, pas en cache hors ligne) : lancez `npx @modelcontextprotocol/inspector`, choisissez le transport *Streamable HTTP* et l'URL `…/mcp`.

**Client scripté, pas une IA** (vérifié, voir `docs/evidence/client-scripte.txt`) :

```bash
node ia-qua-demander/demos/client-scripte.mjs --url http://localhost:4173 --billet <billet>
```

## Flux de sécurité

Le billet et le cookie propriétaire ne donnent pas les mêmes droits :

- **Billet** : il est donné à l'IA, permet de lire et de proposer, et vaut 2 h.
- **Cookie propriétaire** : il reste dans le navigateur, il est HttpOnly et SameSite=Strict, et c'est le seul moyen d'approuver.

Chaque approbation respecte quatre règles :

1. Elle est liée à l'action exacte par une empreinte.
2. Elle ne sert qu'une fois : un rejeu reçoit 409.
3. Elle expire au bout de 3 min : 410 ensuite.
4. L'état du musée est revérifié au moment de miser. Sinon, la proposition passe à `caduque`.

Aucun outil MCP n'approuve, et `/api/mises` refuse les billets IA. Le modèle de menaces est dans [docs/SECURITY.md](docs/SECURITY.md).

## Tests

Tests exécutés le 4 décembre 2026 vers 03:22, après la dernière fusion, tous hors ligne :

| Commande | Résultat |
|---|---|
| `npx vitest --run` | 55/55 tests (9 fichiers), dont 19 dans `tests/unit/cabinet.test.ts` et 2 dans `tests/unit/http.test.ts` |
| `npx svelte-check --tsconfig ./tsconfig.json` | 0 erreur, 0 avertissement (à lancer avant le build : sinon il analyse aussi la sortie générée dans `.svelte-kit/output`) |
| `PLAYWRIGHT_PORT=4231 npx playwright test` | 28/28 : parcours mobile et bureau, Cabinet, 6 tests MCP. Le test d'inondation passe en dernier. |
| `cd greenskill && npm test` | 118 + 9 |

Deux contraintes pour les relances :

- Le test d'inondation épuise la limite de visites par IP (30 par minute). Attendez environ 70 s entre deux exécutions complètes.
- `npm test` dans ce dossier lance les tests unitaires du dossier et le projet Playwright `mcp-attacks`.

## Déploiement

> **Prérequis de déploiement, bloquant** : `vars.ALLOWED_HOSTS` dans `wrangler.jsonc` vaut `""` par défaut. Seuls `localhost` et `127.0.0.1` sont alors acceptés, et la vérification échoue fermée (`checkHost`, `src/security/http.ts`). Sans le nom d'hôte public exact, `/mcp` et l'API du Cabinet (`/api/cabinet`, `/api/cabinet/propositions/{id}`) répondent 403 « Hôte refusé » en production. La page `/cabinet` s'affiche, mais ses appels échouent. Le musée n'est pas touché : aucune autre route ne fait cette vérification.

Le déploiement se fait uniquement depuis `main`, en quatre étapes :

1. Lancez `wrangler d1 create inventaire` et reportez le `database_id` dans `wrangler.jsonc`.
2. Appliquez les migrations distantes : `npx wrangler d1 migrations apply inventaire --remote`. La migration `0002_cabinet.sql` en fait partie.
3. Vérifiez les liaisons de limites de débit `RL_BILLETS` (30/60 s) et `RL_MISES` (90/60 s), déjà déclarées.
4. **Obligatoire** : mettez le nom d'hôte public exact dans `vars.ALLOWED_HOSTS`. C'est la protection contre le DNS rebinding.
   - Mettez le nom d'hôte seul, sans `https://`, sans port et sans chemin. Séparez plusieurs noms par des virgules.
   - Avec `workers_dev: true`, l'hôte est `inventaire-avant-oubli.<sous-domaine de votre compte>.workers.dev` : recopiez exactement l'URL affichée par `npx wrangler deploy`.
   - Pour un domaine personnalisé, ajoutez aussi son nom.
   - Pour une fois, sans modifier le fichier : `npx wrangler deploy --var ALLOWED_HOSTS:<nom-d-hote>`.
   - Vérifiez ensuite qu'un `POST /mcp` en ligne ne répond pas 403 « Hôte refusé ».

Le cookie propriétaire est `Secure` par défaut en HTTPS.

## Dépendances

`npm audit` signale 5 alertes hautes, toutes dues à `ws` (GHSA-37g9-w4hg-h9qr) dans les outils de développement `wrangler` et `miniflare`. `npm audit --omit=dev` n'en signale aucune. Le détail est dans `docs/SECURITY.md`.

## Limites

- **Pas d'OAuth** : l'autorisation est optionnelle dans la spécification MCP. La voie de production, avec `@cloudflare/workers-oauth-provider`, est décrite dans `docs/SECURITY.md`.
- **Billet au porteur** : valable 2 h, il permet de proposer mais jamais d'approuver.
- **« Humain » = voie visiteur** : le registre classe les mises par route d'arrivée. La voie visiteur publique est scriptable ; un billet du Cabinet ne peut pas l'emprunter.
- **Pas de preuve de présence humaine** : l'approbation prouve la possession du cookie du Cabinet. Un agent qui ouvre lui-même sa propre visite en HTTP peut approuver ses propres propositions (comme n'importe quel visiteur), jamais celles d'une autre visite. Feuille de route : OAuth 2.1 et WebAuthn (`docs/SECURITY.md`).
- **Limites de débit** : comptées par IP et par emplacement Cloudflare. Un jury qui partage une même IP partage aussi les limites.
- **Activité visible dans le Cabinet** : seuls les appels qui portent un billet y apparaissent. `lire_cartel` n'en prend pas.
