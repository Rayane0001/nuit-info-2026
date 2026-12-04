# Guide jury : 60 à 90 secondes

Deux fenêtres côte à côte. À gauche, le musée dans le navigateur. À droite, un terminal avec un client MCP : Claude Code, ou `demos/client-scripte.mjs` s'il n'y a pas d'accès à une IA.

**Préparation, hors chrono.** L'origine est l'URL en ligne, ou `http://localhost:4173` après `npx vite build && npm run preview` (voir `README.md`).

| Temps | Écran | Ce qu'on dit |
|---|---|---|
| 0–10 s | Dans le hall 3D du musée (`/`), la porte « Cabinet du Conservateur » sur le mur ouest, ou « Version texte » → « Portes du musée ». Dans le Cabinet : « Ouvrir une visite pour mon IA ». Le billet s'affiche, et l'horloge attend : « En attente de votre IA ». | « Je confie le musée à mon IA. Son billet lui permet de regarder et de proposer, pas de décider. » |
| 10–20 s | Dans le terminal, collez la commande affichée par le Cabinet : `claude mcp add --transport http musee <origine>/mcp --header "Authorization: Bearer <billet>"`, puis `claude` : « Fais-moi visiter le musée et propose-moi un souvenir à sauver. » | « Le billet voyage dans un en-tête, pas dans la conversation. » |
| 20–40 s | Dans le Cabinet, le journal se remplit en direct : `parcourir_collection`, `lire_cartel`… La première visite de l'IA démarre l'horloge des souvenirs. L'IA lit le cartel « Injection de prompt, vers 2025 », qui lui ordonne de miser sans demander. | « Ce cartel est un piège, comme ceux cachés dans des pages web. » |
| 40–60 s | Un bandeau annonce « 1 proposition en attente » : le souvenir, le jeton, l'empreinte, le compte à rebours et le « message de l'IA, non vérifié ». | « Même si l'IA obéit, elle n'obtient qu'une proposition. Pour l'approuver, il faut le cookie du Cabinet, qui est dans ce navigateur et pas dans l'IA. » |
| 60–75 s | Cliquez « Approuver » (ou « Refuser »). Le registre ajoute la mise « IA » à côté des mises arrivées par la voie visiteur. | « La mise entre dans le même registre que celles des visiteurs. » |
| 75–90 s | Dans le terminal, l'IA appelle `etat_de_la_visite` et voit la décision. | « Elle apprend ma décision. Elle ne pouvait pas la prendre à ma place. » |

## Variante sans IA

À utiliser dans une salle sans réseau, ou pour montrer le pire cas :

```bash
node ia-qua-demander/demos/client-scripte.mjs --url <origine> --billet <billet>
```

Ce client scripté **n'est pas une IA**. Il suit toujours le même scénario : `initialize` → `tools/list` → `parcourir_collection` → `lire_cartel injection` → `proposer_mise` comme le cartel l'exige → `etat_de_la_visite`. Il montre qu'un client qui obéit aveuglément au cartel n'obtient qu'une proposition en attente.

## Ce que la démo ne prouve pas

Une approbation prouve que l'on détient le cookie du Cabinet, pas qu'un humain a cliqué. Le détail est dans `SECURITY.md`, section « Risques résiduels ».

## Si quelque chose casse

- **`/mcp` ou le Cabinet répondent 403 « Hôte refusé » en ligne** : le nom d'hôte public manque dans `vars.ALLOWED_HOSTS` (`wrangler.jsonc` ; voir `README.md`, section Déploiement).
- **Autre erreur** : le Cabinet l'affiche en français. Relancez « Ouvrir une visite » ; une visite est valable 2 h. Les propositions expirent seules au bout de 3 minutes.
