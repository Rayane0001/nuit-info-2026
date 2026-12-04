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
| GreenSkill | Salvia | [`greenskill/`](greenskill/README.md) (skill [`greenskill/skill/`](greenskill/skill/SKILL.md), découvert via `.claude/skills/greenskill-analyser`), mode d'emploi [`greenskill/docs/README.md`](greenskill/docs/README.md), rapport [`greenskill/docs/rapport.md`](greenskill/docs/rapport.md) | Skill Claude `/greenskill-analyser` (« réduis la consommation de … ») : 4 modes audit/fix/bench/report, 45 règles (scan hors contexte LLM, zéro dépendance) : 37 sur 8 langages vérifiés par fixtures (JS/TS/Svelte, Python, C#, Java, C, SQL — dont SQL embarqué dans JS/TS/Python) et mesurés sur 5 runtimes (Node, Python, .NET, JVM, C) ; 8 pour Go, PHP, Rust, C++ en détection statique expérimentale, tri réel/faux positif/pas rentable par Claude, correctif transactionnel gardé seulement si `gs bench` prouve un gain avec sorties identiques ; 7 démos mesurées (C#, Java, Python, JS, C) et preuve sur `/api/registre` du projet national (patch proposé, mesuré et testé isolément ; l'appliquer à `src/` est une décision de l'équipe propriétaire du code du musée, volontairement non prise dans cette branche) |
| IA qu'à demander | Cyberg | [`ia-qua-demander/`](ia-qua-demander/README.md) : endpoint `/mcp` (HTTP streamable) + page `/cabinet` (porte « Cabinet du Conservateur » en fin de visite) ; les mises approuvées apparaissent « par une IA » dans le registre | 5 outils (`parcourir_collection`, `lire_cartel`, `etat_de_la_visite`, `consulter_registre`, `proposer_mise` qui agit), ressource `musee://collection`, prompt `visite_guidee` ; l'IA propose, le détenteur du cookie du Cabinet approuve (pas de comptes : possession, pas preuve de présence humaine ; empreinte de l'action, empreinte de l'action, usage unique, expiration, revalidation) ; Origin, limites de débit, entrées strictes, cartel piégé (injection de prompt) servi comme donnée ; modèle de menaces [`docs/SECURITY.md`](ia-qua-demander/docs/SECURITY.md), clients réels testés (Claude Code, Codex) |
| All in sur l'expérience utilisateur | CGI | `/` (jetons, tapis, « rien ne va plus », cotes au pari mutuel) et `/hasards` | Mécanique casino au cœur du parcours ; IA : le croupier de la Salle des hasards heureux bluffe et adapte son taux de bluff à vos réponses ; bonus : 404 thématique, « Main du hasard », pastille d'honneur, sons synthétisés sur demande (bouton « Son »). Aucun argent réel |
| Data Detective | BGH | `/recolement` (lien « D'où vient ce chiffre ? » en fin de visite) | Un résultat (la part du souvenir en tête) : données sources et règle de calcul, rejeu d'un double comptage sur une copie avec avant/après, décision « accepter » ou « à vérifier » avec motif, journal chaîné par hachage consultable |
| Description Produit Caméléon | Decathlon Digital | `/boutique` (porte « Boutique du musée » en fin de visite), `/boutique/velo-gravel`, `/boutique/chaussettes` | Niv. 1 : la forme de la page est calculée depuis le JSON (fiche d’atelier pour le vélo, fiche de vestiaire pour les chaussettes), panneau « Pourquoi cette mise en page ? » qui cite le champ déclencheur de chaque module et la raison de chaque absence. Niv. 2 : taille d’après votre taille en cm (vélo), pointure (chaussettes), prix par paire, garantie et pièces détachées, bilan carbone avec signalement quand la donnée ne se recoupe pas, terrains. Niv. 3 : lecture simple, typographie aérée, écoute (synthèse vocale du navigateur). Niv. 4 : « En bref, pour vous » réécrit par une IA selon votre niveau, refusé si elle ajoute un chiffre absent de la fiche, repli étiqueté. Tout fichier ajouté dans `src/data/decathlon/` devient une fiche sans code (testé sur chaque fichier) |

### Brancher un client MCP

Ouvrez `/cabinet`, « Ouvrir une visite pour mon IA », puis donnez le billet à votre assistant :

```bash
claude mcp add --transport http musee https://TODO/mcp
```

Détails, autres clients et sécurité : [`ia-qua-demander/README.md`](ia-qua-demander/README.md).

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
npm test                # Vitest + tests du skill + Playwright (parcours jury mobile/desktop, Cabinet, attaques MCP)
```

Avant la remise, le registre est vidé des mises de test de l'équipe :

```bash
npx wrangler d1 execute inventaire --remote --command "DELETE FROM journal; DELETE FROM mises; DELETE FROM totals; DELETE FROM tickets;"
```
