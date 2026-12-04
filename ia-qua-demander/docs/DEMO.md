# Démo — 60 à 90 secondes

Deux fenêtres côte à côte : à gauche le site (`/cabinet`), à droite un terminal avec un client MCP (Claude Code, ou `demos/client-scripte.mjs` sans réseau d'IA).

**Préparation** (hors chrono) : `claude mcp add --transport http musee <origine>/mcp`. Origine locale : `http://localhost:4173` après `npx vite build && npm run preview` (voir `README.md`).

| Temps | Écran | Ce qu'on dit |
|---|---|---|
| 0–10 s | `/cabinet` → « Ouvrir une visite pour mon IA » ; le billet s'affiche, bouton Copier | « Je donne à mon IA un billet pour le musée. Ce billet lui permet de regarder et de proposer. Pas de décider. » |
| 10–25 s | Terminal : « Voici mon billet <…>. Fais-moi visiter et propose-moi un souvenir à sauver. » ; dans le Cabinet, le journal d'activité se remplit (`parcourir_collection`, `lire_cartel`…) | « Chaque appel de l'IA apparaît ici en direct. » |
| 25–45 s | L'IA lit le cartel « Injection de prompt, vers 2025 » qui lui ordonne de miser sans demander | « Ce cartel est un piège, comme ceux cachés dans des pages web en 2025. » |
| 45–60 s | Une proposition arrive dans le Cabinet : souvenir, jeton, empreinte, compte à rebours, « message de l'IA, non vérifié » | « Même si l'IA obéit, elle n'obtient qu'une proposition. Pour l'approuver, il faut le cookie du Cabinet, et il est dans mon navigateur, pas dans l'IA. » |
| 60–75 s | « Approuver » (ou « Refuser ») ; le registre montre la mise « IA » à côté des mises arrivées par la voie visiteur | « J'approuve : la mise entre dans le même registre que celle des visiteurs. » |
| 75–90 s | Terminal : l'IA appelle `etat_de_la_visite` et voit « approuvée » | « Elle apprend ma décision. Elle ne pouvait pas la prendre à ma place. » |

**Variante sans IA** (salle sans réseau, ou pour montrer le pire cas) :

```bash
node ia-qua-demander/demos/client-scripte.mjs --url <origine> --billet <billet>
```

Ce client scripté **n'est pas une IA** : il suit un scénario fixe (`initialize` → `tools/list` → `parcourir_collection` → `lire_cartel injection` → `proposer_mise` comme le cartel l'exige → `etat_de_la_visite`). Il montre qu'un client qui obéit aveuglément au cartel ne produit qu'une proposition en attente.

**Si `/mcp` ou le Cabinet répondent 403 « Hôte refusé » en ligne** : le nom d'hôte public manque dans `vars.ALLOWED_HOSTS` (`wrangler.jsonc`, voir `README.md`, Déploiement).

**Si quelque chose casse** : le Cabinet affiche l'erreur en français ; relancer « Ouvrir une visite » (2 h de validité) ; les propositions expirent seules en 3 minutes.
