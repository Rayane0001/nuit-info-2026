# IA qu'à demander — Le Cabinet du Conservateur

Défi Cyberg, Nuit de l'Info 2026. Serveur MCP du musée « Inventaire avant oubli » : une IA visite le vrai site, lit les cartels et **propose** des mises ; la personne décide dans `/cabinet`. Licence GPL-3.0 (`LICENSE`).

> Squelette (phase 1). Les marqueurs `⟨phase 2⟩` sont remplis avec des commandes et chiffres réellement exécutés.

## En bref

- Point d'entrée MCP : `<origine>/mcp` (HTTP streamable, sans état).
- Cabinet humain : `<origine>/cabinet`.
- 5 outils, 1 ressource, 1 prompt : voir [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#surface-mcp).
- Sécurité : [docs/SECURITY.md](docs/SECURITY.md). Rapport jury : [docs/RAPPORT.md](docs/RAPPORT.md). Démo 90 s : [docs/DEMO.md](docs/DEMO.md).

## Architecture

Résumé + schéma : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Arborescence

`⟨phase 2 : arbre réel de ia-qua-demander/ + adaptateurs hors dossier, une ligne de justification chacun⟩`

## Prérequis

Node `⟨phase 2⟩`, dépendances installées à la racine du dépôt (`npm install`). Aucune dépendance propre : `package.json` ne contient que des scripts qui délèguent à l'outillage racine.

## Installer et lancer

```bash
npm install                 # à la racine
⟨phase 2 : migration D1 locale, build, preview⟩
```

## Brancher un client MCP

**Claude Code**

```bash
claude mcp add --transport http musee <origine>/mcp
```

**Claude Desktop** `⟨phase 2 : configuration vérifiée⟩`

**MCP Inspector** : `npx @modelcontextprotocol/inspector`, transport *Streamable HTTP*, URL `<origine>/mcp`.

**Client scripté (pas une IA)** : `node ia-qua-demander/demos/client-scripte.mjs --url <origine> --billet <billet>`.

Ensuite : ouvrez `/cabinet`, « Ouvrir une visite pour mon IA », donnez le billet à l'IA.

## Flux de sécurité

Billet (IA : lire, proposer) ≠ cookie propriétaire (humain : approuver). Approbation liée à l'action exacte, à usage unique, expirant en 3 min, revalidée. Détails et modèle de menaces : [docs/SECURITY.md](docs/SECURITY.md).

## Tests

`⟨phase 2 : commandes exactes et nombres de tests réellement exécutés⟩`

## Déploiement

`⟨phase 2 : prérequis — base D1, migrations distantes, liaisons de limites de débit ; déploiement uniquement depuis main⟩`

## Limites

- Pas d'OAuth (autorisation optionnelle dans la spécification MCP ; voie de production dans `docs/SECURITY.md`).
- Billet au porteur, valable 2 h, sans droit d'approbation.
- Limites de débit par IP et par emplacement Cloudflare.
