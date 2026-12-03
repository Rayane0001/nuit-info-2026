import { matches, pack } from './shared.mjs';

function statements(pattern, predicate) {
  return matches(pattern, (ctx, match) => {
    const end = ctx.code.indexOf(';', match.index);
    return predicate(ctx.code.slice(match.index, end < 0 ? undefined : end), ctx, match);
  });
}

function whitespace(code, start) {
  return start + /^\s*/.exec(code.slice(start))[0].length;
}

function* selects(ctx, start, end, identifiers, inherited = new Set()) {
  const pending = [{ start, end, names: inherited }];
  while (pending.length) {
    const query = pending.pop();
    let cursor = whitespace(ctx.code, query.start);
    const withClause = /^WITH\b(?:\s+RECURSIVE\b)?/i.exec(ctx.code.slice(cursor, query.end));
    let names = query.names;
    if (withClause) {
      cursor = whitespace(ctx.code, cursor + withClause[0].length);
      names = new Set(names);
      const bodies = [];
      while (cursor < query.end) {
        const quotedEnd = identifiers.get(cursor);
        const name = quotedEnd ? ctx.source.slice(cursor + 1, quotedEnd - 1)
          : /^[a-z_]\w*/i.exec(ctx.code.slice(cursor, query.end))?.[0];
        if (!name) break;
        names.add(name.toLowerCase());
        cursor = whitespace(ctx.code, quotedEnd ?? cursor + name.length);
        if (ctx.code[cursor] === '(') {
          const columns = ctx.pairs.get(cursor);
          if (columns === undefined) break;
          cursor = whitespace(ctx.code, columns + 1);
        }
        const as = /^AS\b(?:\s+(?:NOT\s+)?MATERIALIZED\b)?/i.exec(ctx.code.slice(cursor, query.end));
        if (!as) break;
        const open = whitespace(ctx.code, cursor + as[0].length);
        const close = ctx.pairs.get(open);
        if (ctx.code[open] !== '(' || close === undefined || close >= query.end) break;
        bodies.push({ start: open + 1, end: close, names });
        cursor = whitespace(ctx.code, close + 1);
        if (ctx.code[cursor] !== ',') break;
        cursor = whitespace(ctx.code, cursor + 1);
      }
      pending.push(...bodies.reverse());
    }
    if (/^SELECT\b/i.test(ctx.code.slice(cursor, query.end))) yield { index: cursor, end: query.end, names };
  }
}

function* unboundedReads(ctx) {
  const identifiers = new Map(ctx.tokens.filter(token => token.type === 'literal' && /^["`]/.test(token.raw))
    .map(token => [token.start, token.end]));
  for (const statement of ctx.code.matchAll(/[^;]+/g)) {
    const stop = statement.index + statement[0].length;
    yield* unboundedSelects(ctx, statement.index, stop, identifiers);
  }
}

function* unboundedSelects(ctx, start, stop, identifiers) {
  for (const { index, end, names } of selects(ctx, start, stop, identifiers)) {
    let top = '';
    for (let offset = index; offset < end; offset++) {
      const close = ctx.pairs.get(offset);
      if (close !== undefined) {
        top += '()';
        offset = close;
      } else if (identifiers.has(offset)) {
        const name = ctx.source.slice(offset + 1, identifiers.get(offset) - 1).toLowerCase();
        top += names.has(name) ? ' cte_reference ' : ' sql_identifier ';
        offset = identifiers.get(offset) - 1;
      } else {
        top += ctx.code[offset];
      }
    }
    const table = /\bFROM\s+(\w+(?:\s*\.\s*\w+)*)\b/i.exec(top);
    if (!table || (table[1] === 'cte_reference' || names.has(table[1].toLowerCase())) || /^\s*\(/.test(top.slice(table.index + table[0].length))) continue;
    if (/\b(?:LIMIT|FETCH|TOP|GROUP\s+BY|INTO|UNION|EXCEPT|INTERSECT)\b/i.test(top)) continue;
    const predicate = /\bWHERE\b([\s\S]*?)(?=\bORDER\s+BY\b|$)/i.exec(top);
    if (predicate && !/^\s*1\s*=\s*1\s*$/.test(predicate[1])) continue;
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
