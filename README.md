# Inventaire avant oubli — Nuit de l'Info 2026

> Le musée des réussites de l'Humanité, 2006 → 2046. Vos souvenirs du futur s'effacent : vous avez trois jetons pour en sauver.

- **Site en ligne :** `https://TODO` (déployé depuis `main` uniquement)
- **Licence :** GNU GPL-3.0 — voir [LICENSE](./LICENSE)
- **Crédits & ressources libres :** voir [CREDITS.md](./CREDITS.md)

## Parcours jury (90 secondes)

1. `/` — tapez n'importe quoi (ou touchez l'écran) : le couloir s'ouvre, dessiné à l'encre.
2. L'exposition permanente : six paris pris puis tenus entre 2006 et 2026, chacun sourcé, et les vingt éditions de la Nuit au centre.
3. La ligne « Vous êtes ici — 3 décembre 2026 » : au-delà, sept souvenirs de 2046 s'effacent un à un. Posez vos trois jetons (ou « Main du hasard », ou « Figer le temps » pour lire sans pression).
4. « Rien ne va plus » : votre billet, les plaques des Nuits encore à écrire, le registre des mises de tous les visiteurs (humains et IA), et trois portes.

Sans aucune action, la visite se déroule seule et se termine : un jury inactif voit quand même la fin.

## Défis relevés

| Défi | Partenaire | Où le voir | Éléments attendus couverts |
|---|---|---|---|
| Sujet national | Nuit de l'Info | `/` | Musée 2006–2046, visite guidée, souvenirs qui s'effacent, faits réels sourcés, accessible au clavier et au lecteur d'écran |
| GreenSkill | Salvia | [`.claude/skills/greenskill/`](.claude/skills/greenskill/SKILL.md), rapport [`docs/greenskill-rapport.md`](docs/greenskill-rapport.md) | Skill Claude `/greenskill-analyser` : détection par scripts (hors contexte LLM), correctif conservé seulement si `measure.mjs` prouve un gain, catalogue TS/Svelte/SQL/C#, fixtures, tests |
| IA qu'à demander | Cyberg | Endpoint `/mcp` (HTTP streamable) ; les mises de l'IA apparaissent « par une IA » dans le registre de fin | 4 outils : `prendre_un_billet`, `parcourir_collection`, `lire_cartel`, `miser` (agit, exige `confirmation: true`) ; prompt `visite_guidee` ; validation des entrées, limites de débit, cartel piégé (injection de prompt) servi comme donnée ; tests d'attaque `e2e/mcp.e2e.ts` |
| All in sur l'expérience utilisateur | CGI | `/` (jetons, tapis, « rien ne va plus », cotes au pari mutuel) et `/hasards` | Mécanique casino au cœur du parcours ; IA : le croupier de la Salle des hasards heureux bluffe et adapte son taux de bluff à vos réponses ; bonus : 404 thématique, « Main du hasard », pastille d'honneur, sons synthétisés sur demande (bouton « Son »). Aucun argent réel |
| Data Detective | BGH | `/recolement` (lien « D'où vient ce chiffre ? » en fin de visite) | Un résultat (la part du souvenir en tête) : données sources et règle de calcul, rejeu d'un double comptage sur une copie avec avant/après, décision « accepter » ou « à vérifier » avec motif, journal chaîné par hachage consultable |
| Description Produit Caméléon | Decathlon Digital | `/boutique/…` | *En cours* |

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
