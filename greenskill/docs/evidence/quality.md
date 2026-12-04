# Validation ciblée des règles

Les exemples de référence sont les huit paires dans `skill/scripts/test/fixtures/quality/`. Chaque paire vise une règle précise. On compte un résultat positif si cette règle émet au moins un constat, même quand d’autres règles se déclenchent. La colonne « avant » provient de la première exécution de ces tests sur `a30d4a8`. Le jeu est petit et visait des cas remarqués lors de l’audit. Les pourcentages décrivent ces exemples. Ces paires ont été écrites en même temps que la correction : ce n’est pas un jeu de validation indépendant, et 100 % ne vaut que pour elles.

| Cas | VP / FP / FN / VN avant | Précision avant | Rappel avant | VP / FP / FN / VN après | Précision après | Rappel après |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| JS, tableaux masqués | 0 / 1 / 1 / 0 | 0 % | 0 % | 1 / 0 / 0 / 1 | 100 % | 100 % |
| TS, tableaux masqués | 0 / 1 / 1 / 0 | 0 % | 0 % | 1 / 0 / 0 / 1 | 100 % | 100 % |
| Python, session de rendu | 1 / 1 / 0 / 0 | 50 % | 100 % | 1 / 0 / 0 / 1 | 100 % | 100 % |
| C#, cache local | 1 / 1 / 0 / 0 | 50 % | 100 % | 1 / 0 / 0 / 1 | 100 % | 100 % |
| Java, recherche en mémoire | 1 / 1 / 0 / 0 | 50 % | 100 % | 1 / 0 / 0 / 1 | 100 % | 100 % |
| C, allocations conservées | 1 / 1 / 0 / 0 | 50 % | 100 % | 1 / 0 / 0 / 1 | 100 % | 100 % |
| Svelte, état masqué | 1 / 1 / 0 / 0 | 50 % | 100 % | 1 / 0 / 0 / 1 | 100 % | 100 % |
| SQL, prédicat tautologique | 0 / 0 / 1 / 1 | — | 0 % | 1 / 0 / 0 / 1 | 100 % | 100 % |
| **Total** | **5 / 7 / 3 / 1** | **41,7 %** | **62,5 %** | **8 / 0 / 0 / 8** | **100 %** | **100 %** |

Le tableau JavaScript et TypeScript est résolu dans sa portée, avec le paramètre et la mutation attachés à leur propre liaison. Les exceptions Python, C# et Java reposent sur une implémentation locale reconnaissable : rendu local, dictionnaire et résultat déjà calculé, ou retour direct d’un flux sur une collection. En C, le constat est conservé si le tampon est libéré dans la boucle. L’exception porte sur une allocation stockée à l’index de l’itération et libérée ailleurs. En Svelte, l’écriture dans une variable locale qui masque l’état est ignorée. En SQL, `WHERE 1=1` seul ne rend pas la lecture bornée. Un vrai `AND` et un filtre SQL construit dynamiquement restent silencieux.

Régression vérifiée en comparant intégralement les constats et suppressions de 106 fixtures historiques, et le JSON des scans du musée et des démos après neutralisation de la durée et des compteurs de taille qui en dépendent. Aucun ajout, retrait ou changement de constat : musée `e5e31e3` 7 → 7, démos `a30d4a8` 8 → 8. Les dix corrections attendues ne concernent que les nouvelles fixtures de cet audit.
