# Architecture — « IA qu'à demander » (Cyberg)

Une IA externe visite le **vrai** musée « Inventaire avant oubli » par MCP. Elle lit et **propose** des mises ; seul le **détenteur du cookie du Cabinet** (le navigateur qui a ouvert la visite) les approuve, dans le **Cabinet du Conservateur** (`/cabinet`) du même site. Sans comptes, c'est une preuve de possession, pas de présence humaine (`SECURITY.md`, risques résiduels). Une mise approuvée entre dans le registre réel (source `ia`) et apparaît dans le couloir et le registre comme celle de n'importe quel visiteur.

## Vue d'ensemble

```
 Client MCP (Claude Code, Claude Desktop, Inspector, client-scripte.mjs)
        │  HTTP streamable, POST /mcp  (billet = capacité de la visite)
        ▼
 ┌────────────────────────── Worker Cloudflare (SvelteKit) ──────────────────────────┐
 │ src/routes/mcp/+server.ts ── garde Origin + taille ──► createMcpHandler(fabrique) │
 │                                                      │                            │
 │   ia-qua-demander/src/server/   outils · ressource · prompt (sans état)           │
 │   ia-qua-demander/src/security/ cabinet · approbations · origine                  │
 │                                                      │                            │
 │ src/routes/api/cabinet/**  ◄── navigateur (/cabinet, cookie propriétaire)         │
 │ src/routes/api/mises       ── refuse 403 les billets source 'ia'                  │
 │                                                      ▼                            │
 │                     D1 : tickets · mises · propositions · journal d'activité      │
 │                     src/lib/ledger.ts · src/lib/clock.ts (règles existantes)      │
 └────────────────────────────────────────────────────────────────────────────────────┘
```

## Parcours d'une mise d'IA

1. **Humain** — `/cabinet` → « Ouvrir une visite pour mon IA » → `POST /api/cabinet` crée un billet (source `ia`) et un secret propriétaire de 32 octets ; seul son SHA-256 est stocké. Le navigateur reçoit le cookie `cabinet` (HttpOnly, SameSite=Strict, `Path=/api/cabinet`, 2 h ; Secure par défaut de SvelteKit hors `http://localhost`) ; la page affiche le **billet** à donner à l'IA.
2. **IA** — `parcourir_collection`, `lire_cartel`, `etat_de_la_visite` (lecture), puis `proposer_mise({billet, souvenir, motif})` : crée une proposition `en_attente` (3 min), **ne mise pas**. Le serveur choisit le plus petit jeton libre ; une seule proposition en attente par (billet, jeton).
3. **Humain** — le Cabinet interroge `GET /api/cabinet` toutes les 2 s, affiche la proposition (souvenir, jeton, empreinte, compte à rebours, motif « message de l'IA, non vérifié »). « Approuver » envoie `POST /api/cabinet/propositions/{id}` avec `{decision, empreinte}`.
4. **Serveur** — vérifie cookie (comparaison à temps constant), `Origin` identique, `content-type`, empreinte = SHA-256(`billet|jeton|souvenir|id`) ; bascule le statut par un `UPDATE … WHERE statut='en_attente' AND expires_at>?` atomique (une seule décision gagne : 409 sinon, 410 si expirée) ; revalide le domaine (souvenir encore visible ou déjà misé, jeton libre) puis appelle le `placeMise` existant avec la source `ia`. Si la revalidation échoue : `caduque` avec une raison en français.
5. **IA** — `etat_de_la_visite` lui apprend la décision. **Site** — la mise apparaît « par une IA » dans le registre de fin et le couloir.

## Surface MCP

SDK `@modelcontextprotocol/server` **2.4.0** (paquet `core` 2.4.0), `createMcpHandler` : une fabrique de serveur par requête, tout l'état vit dans D1.

| Primitive | Nom | Effet | Annotations |
|---|---|---|---|
| Outil | `parcourir_collection({billet?})` | Lecture : permanente (réelle, sourcée) / éphémère (2046, fiction) ; visible/effacé avec billet | `readOnlyHint: true` |
| Outil | `lire_cartel({id})` | Lecture : cartel structuré, texte d'exposition dans un champ marqué « donnée non fiable » | `readOnlyHint: true` |
| Outil | `etat_de_la_visite({billet})` | Lecture : souvenirs visibles, jetons, propositions et leur statut | `readOnlyHint: true` |
| Outil | `proposer_mise({billet, souvenir, motif})` | **Agit** sans miser : crée une proposition en attente | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false`, `openWorldHint: false` |
| Outil | `consulter_registre()` | Lecture : décompte public par voie d'arrivée (voie visiteur « humain » / Cabinet « IA ») | `readOnlyHint: true` |
| Ressource | `musee://collection` | Collection en JSON | — |
| Prompt | `visite_guidee({billet})` | Fait de l'assistant un guide qui propose, n'impose pas | — |

Entrées : schémas zod stricts (`souvenir` est une énumération des identifiants réels, `motif` 1–280 caractères). Sorties : chaque outil renvoie un `structuredContent` validé par son `outputSchema`, plus un texte en français. Chaque appel portant un billet ajoute une ligne au journal d'activité de la visite (50 dernières), visible dans le Cabinet ; les lectures sont limitées par `RL_MISES` sous une clé séparée. Aucun outil n'approuve, aucun outil SQL / fichier / shell / réseau.

## Protocole et transport

- **Révisions servies par le SDK 2.4.0** (lu dans `node_modules/@modelcontextprotocol/*/dist`) : `2026-07-28` (ère « moderne », sans état, `FIRST_MODERN_PROTOCOL_VERSION`) et, par repli sans état, l'ère 2025 : `2025-11-25` (`LATEST_PROTOCOL_VERSION`), `2025-06-18`, `2025-03-26`, `2024-11-05`, `2024-10-07`. Une requête `initialize` est classée « legacy » ; la révision 2026-07-28 n'a plus de sessions (`Mcp-Session-Id` ignoré) et exige les en-têtes `MCP-Protocol-Version`, `Mcp-Method` (et `Mcp-Name` pour `tools/call`).
- Vérifié sur le code fusionné : `initialize` négocie `2025-11-25` (client scripté, Claude Code 2.1.336, Codex CLI 0.173.0 : `docs/evidence/`) ; la découverte et `tools/list` en `2026-07-28` sont couvertes par le test e2e « discovers and serves the 2026-07-28 protocol ».
- Le point d'entrée du SDK est « volontairement sans validation » (doc de `createMcpHandler`) : la garde `Origin` est donc posée devant, dans l'adaptateur `/mcp`. Taille de corps par défaut du SDK : 4 Mio ; plafond du musée : 16 384 octets (`boundedRequest`, `src/security/http.ts`), refus au-delà testé en e2e.

## Décisions

| # | Décision | Pourquoi | Alternative écartée |
|---|---|---|---|
| D1 | **Approbation humaine côté serveur**, pas un drapeau `confirmation: true` | Un drapeau fourni par le modèle est contrôlé par le modèle : une injection le met à `true`. OWASP LLM06 « complete mediation » : l'autorisation vit dans le système aval | Garder `miser` + `confirmation` (ancienne version) |
| D2 | **Billet = capacité** de visite, **cookie = propriétaire** | Le musée n'a pas de comptes ; l'IA reçoit juste ce qu'il faut pour lire et proposer, jamais pour approuver | Un seul jeton qui fait tout |
| D3 | **Pas d'OAuth** dans cette version | L'autorisation MCP est OPTIONNELLE (spec 2026-07-28) ; aucun serveur d'autorisation ni fournisseur d'identité n'est provisionné cette nuit ; un OAuth à moitié fait serait pire qu'une capacité bornée et honnête. Voir la feuille de route dans `SECURITY.md` | OAuth 2.1 via `@cloudflare/workers-oauth-provider` (prévu) |
| D4 | **Sans état** (`createMcpHandler`, fabrique par requête) | Workers : pas de mémoire entre requêtes ; la révision 2026-07-28 supprime les sessions | Transport à sessions |
| D5 | **Même registre, mêmes règles** (`placeMise`, `clock.ts`) | L'IA est un visiteur ; l'horloge laisse toujours au moins « misés + non placés » souvenirs, donc 3 jetons restent posables | Une table « mises IA » à part |
| D6 | `/api/mises` **refuse les billets `ia`** (403) | Sinon une IA avec accès HTTP contourne MCP et l'approbation | Faire confiance au client |

## Code

Canonique dans `ia-qua-demander/` ; adaptateurs minces hors du dossier, chacun justifié dans le `README.md` : `migrations/0002_cabinet.sql`, `src/routes/mcp/+server.ts`, `src/routes/api/cabinet/**`, `src/routes/cabinet/+page.svelte`, le 403 de `/api/mises`, l'alias `#mcp/*`, les chemins de test, une porte « Cabinet du Conservateur » dans `Ending.svelte`. Arborescence : `README.md`.

## Sources primaires (lues le 4 déc. 2026)

- Transport HTTP streamable 2026-07-28 : https://modelcontextprotocol.io/specification/2026-07-28/basic/transports
- Outils (annotations non fiables, humain dans la boucle, `structuredContent`) : https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- Autorisation (OPTIONNELLE) : https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
- SDK : `node_modules/@modelcontextprotocol/server/README.md` et `dist/` v2.4.0 (constantes de version, `createMcpHandler`, `originValidationResponse`)
