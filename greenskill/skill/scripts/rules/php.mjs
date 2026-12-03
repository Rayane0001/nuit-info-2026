import { inLoop, loop, matches, pack } from './shared.mjs';

export default pack('php', ['php'], [
  ['count-in-condition', ['cpu'], 'low', 'medium', 'count répété dans une condition for',
    'Un objet Countable peut recalculer la taille à chaque appel.',
    'Calculer la taille avant la boucle si la collection est stable et le comptage coûteux.',
    matches(/\bfor\s*\([^;\n]*;[^;\n]*\bcount\s*\(\s*\$\w+\s*\)/g, inLoop)],
  ['query-in-loop', ['db'], 'high', 'medium', 'Requête de base de données dans une boucle',
    'Les requêtes peuvent générer un aller-retour par élément.',
    'Examiner les jointures ou les requêtes groupées.',
    loop(/\bmysqli_query\s*\(|\$(?:db|pdo|conn)\s*->\s*(?:query|exec)\s*\(/g)],
], false);
