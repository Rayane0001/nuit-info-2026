---
name: greenskill-analyser
description: Détecte, corrige et mesure les structures de code énergivores ou gourmandes en ressources (CPU, mémoire, réseau, SQL). S'active sur « réduis la consommation de … », « greenskill » ou « /greenskill-analyser ».
---

# GreenSkill — Sobriété prouvée par la mesure

Règle absolue : **pas de gain mesuré et de tests verts, pas de correctif conservé.** L'analyse repose sur les scripts embarqués afin de garder le coût en tokens du skill lui-même minimal.

## Protocole d'exécution

1. **Détecter hors contexte LLM**
   Exécuter `node .claude/skills/greenskill/scripts/detect.mjs <cible...>` (par défaut `src`). Ne jamais lire tout le dépôt dans le contexte : n'ouvrir que les tranches de fichiers signalées (`file`, `line`) et consulter `.claude/skills/greenskill/catalogue.md` pour l'identifiant `rule` correspondant.

2. **Proposer le correctif minimal**
   Préparer la correction décrite au catalogue ainsi que deux modules ESM temporaires isolant la fonction touchée (`before.mjs` et `after.mjs`, export par défaut synchrone ou asynchrone sur jeu de données représentatif).

3. **Mesurer avant / après**
   Exécuter `node .claude/skills/greenskill/scripts/measure.mjs <before.mjs> <after.mjs> 30`. Le script calcule la médiane en millisecondes, le delta mémoire tas (`heapUsed`) et le pourcentage de gain, et échoue (code ≠ 0) si `after` est plus lent ou égal. Supprimer ensuite les fichiers temporaires de benchmark.

4. **Conserver uniquement si gain prouvé et non-régression**
   Vérifier que :
   - `measure.mjs` sort en code `0` avec `gainPct > 0` ;
   - `detect.mjs` relancé sur les fichiers modifiés ne signale plus l'anti-pattern corrigé (budget de non-régression) ;
   - la suite de tests passe (`node --test .claude/skills/greenskill/scripts/` et tests applicatifs).
   En cas d'échec d'un seul critère, annuler immédiatement le correctif.

5. **Journaliser et déclarer le coût du skill**
   Ajouter une entrée dans `docs/greenskill-rapport.md` indiquant : fichier et ligne, identifiant de règle, médiane avant/après (`ms`), delta mémoire tas (`octets`), gain (`%`), statut des tests, et **estimation du coût en tokens de l'invocation du skill** (`tokens ≈ octets lus et produits dans le contexte / 4` : `SKILL.md` + sortie JSON de `detect.mjs` + extraits inspectés + diff émis). Rapporter aussi cette estimation dans la réponse finale.
