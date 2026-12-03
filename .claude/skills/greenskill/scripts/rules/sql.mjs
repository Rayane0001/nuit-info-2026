import { matches, pack } from './shared.mjs';

function statements(pattern, predicate) {
  return matches(pattern, (ctx, match) => {
    const end = ctx.code.indexOf(';', match.index);
    return predicate(ctx.code.slice(match.index, end < 0 ? undefined : end), ctx, match);
  });
}

function* unboundedReads(ctx) {
  const identifiers = new Map(ctx.tokens.filter(token => token.type === 'literal' && /^["`]/.test(token.raw))
    .map(token => [token.start, token.end]));
  for (const statement of ctx.code.matchAll(/[^;]+/g)) {
    const select = /^\s*SELECT\b/i.exec(statement[0]);
    if (!select) continue;
    const index = statement.index + select[0].length - 6;
    let top = '';
    for (let offset = index; offset < statement.index + statement[0].length; offset++) {
      const close = ctx.pairs.get(offset);
      if (close !== undefined) {
        top += '()';
        offset = close;
      } else if (identifiers.has(offset)) {
        top += ' sql_identifier ';
        offset = identifiers.get(offset) - 1;
      } else {
        top += ctx.code[offset];
      }
    }
    const table = /\bFROM\s+(\w+(?:\s*\.\s*\w+)*)\b/i.exec(top);
    if (!table || /^\s*\(/.test(top.slice(table.index + table[0].length))) continue;
    if (/\b(?:WHERE|LIMIT|FETCH|TOP|GROUP\s+BY|INTO|UNION|EXCEPT|INTERSECT)\b/i.test(top)) continue;
    if (/\b(?:COUNT|SUM|AVG|MIN|MAX|TOTAL|STRING_AGG|GROUP_CONCAT|ARRAY_AGG)\s*\(/i.test(top)) continue;
    const confidence = /\bORDER\s+BY\b/i.test(top) ? 'high' : 'medium';
    yield { index, end: index + 6, confidence };
  }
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
    'Le résultat peut croître avec la table et un tri peut être nécessaire selon le plan.',
    'Paginer les lectures interactives ou traiter les exports par flux.',
    unboundedReads],
  ['function-in-where', ['db'], 'medium', 'medium', 'Transformation de colonne dans un filtre',
    'Une fonction sur la colonne peut empêcher l’usage d’un index ordinaire.',
    'Vérifier EXPLAIN et chercher un prédicat sargable ou un index d’expression.',
    matches(/\b(?:WHERE|AND|OR)\s+(?:LOWER|UPPER|DATE|YEAR|TRIM)\s*\(\s*[\w.]+\s*\)\s*(?:=|>=?|<=?|LIKE\b)/gi)],
]);
