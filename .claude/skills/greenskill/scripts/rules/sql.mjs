import { matches, pack } from './shared.mjs';

function statements(pattern, predicate) {
  return matches(pattern, (ctx, match) => {
    const end = ctx.code.indexOf(';', match.index);
    return predicate(ctx.code.slice(match.index, end < 0 ? undefined : end), ctx, match);
  });
}

export default pack('sql', ['sql'], [
  ['select-star', ['db', 'network'], 'low', 'high', 'Projection SELECT *',
    'La projection peut transférer des colonnes inutilisées.',
    'Nommer les colonnes requises par le consommateur.',
    matches(/\bSELECT\s+(?:DISTINCT\s+)?(?:\w+\.)?\*\s*(?=FROM\b|,)/gi)],
  ['write-without-where', ['db', 'io'], 'high', 'medium', 'Écriture SQL sans filtre',
    'La requête peut modifier toutes les lignes de la table.',
    'Vérifier la portée et ajouter un filtre si l’opération cible un sous-ensemble.',
    statements(/\b(?:DELETE\s+FROM|UPDATE\s+[\w.]+\s+SET)\b/gi,
      statement => !/\b(?:WHERE|LIMIT|TOP)\b/i.test(statement))],
  ['leading-like-wildcard', ['db'], 'medium', 'high', 'Motif LIKE commençant par un joker',
    'Un index B-tree ordinaire ne peut généralement pas exploiter ce préfixe.',
    'Vérifier EXPLAIN et évaluer un index adapté à la recherche de sous-chaîne.',
    matches(/\b(?:LIKE|ILIKE)\b/gi, (ctx, match) => {
      const offset = match.index + match[0].length;
      const token = ctx.tokens.find(item => item.start >= offset && item.type === 'literal');
      return token && /^\s*$/.test(ctx.source.slice(offset, token.start)) && /^'[%_]/.test(token.raw);
    })],
  ['unbounded-select', ['db', 'network'], 'medium', 'medium', 'Lecture de table sans filtre ni limite',
    'Le résultat peut croître avec la table.',
    'Paginer les lectures interactives ou traiter les exports par flux.',
    statements(/\bSELECT\b/gi, statement => (
      /\bFROM\b/i.test(statement)
      && !/\b(?:WHERE|LIMIT|FETCH|TOP|GROUP\s+BY|COUNT|SUM|AVG|MIN|MAX|EXISTS|INTO)\b/i.test(statement)
      && !/\(/.test(statement)
    ))],
  ['function-in-where', ['db'], 'medium', 'medium', 'Transformation de colonne dans un filtre',
    'Une fonction sur la colonne peut empêcher l’usage d’un index ordinaire.',
    'Vérifier EXPLAIN et chercher un prédicat sargable ou un index d’expression.',
    matches(/\b(?:WHERE|AND|OR)\s+(?:LOWER|UPPER|DATE|YEAR|TRIM)\s*\(\s*[\w.]+\s*\)\s*(?:=|>=?|<=?|LIKE\b)/gi)],
]);
