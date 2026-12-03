import { concatInLoop, constantArgument, inLoop, loop, matches, pack } from './shared.mjs';

export default pack('java', ['java'], [
  ['string-concat-loop', ['cpu', 'memory'], 'medium', 'high', 'Concaténation de chaînes dans une boucle',
    'Chaque résultat intermédiaire peut recopier le préfixe.',
    'Accumuler avec StringBuilder puis appeler toString après la boucle.',
    concatInLoop],
  ['regex-in-loop', ['cpu', 'memory'], 'medium', 'high', 'Motif constant compilé dans une boucle',
    'La compilation peut être répétée à chaque itération.',
    'Compiler un Pattern avant la boucle et réutiliser son matcher.',
    matches(/\bPattern\.compile\s*\(|\.matches\s*\(/g,
      (ctx, match) => inLoop(ctx, match) && constantArgument(ctx, match))],
  ['list-membership', ['cpu'], 'medium', 'medium', 'Recherche répétée dans une ArrayList',
    'contains peut effectuer un parcours par élément traité.',
    'Utiliser un HashSet auxiliaire si les clés sont stables.',
    matches(/\b(\w+)\.contains\s*\(/g, (ctx, match) => {
      const range = ctx.loopsAt(match.index).at(-1);
      return range && new RegExp(`\\bArrayList\\s*(?:<[^>]+>\\s*)?${match[1]}\\b`).test(ctx.code.slice(0, range.head));
    })],
  ['explicit-boxing', ['memory', 'cpu'], 'medium', 'high', 'Allocation explicite d’un nombre encapsulé',
    'Le constructeur crée un objet même lorsque la valeur pourrait rester primitive.',
    'Conserver le type primitif si possible ou utiliser valueOf.',
    loop(/\bnew\s+(?:Integer|Long|Double|Float|Short|Byte)\s*\(/g)],
  ['query-in-loop', ['db', 'io'], 'high', 'medium', 'Requête JDBC ou dépôt dans une boucle',
    'Chaque élément peut déclencher une requête supplémentaire.',
    'Rechercher une requête groupée ou précharger les données nécessaires.',
    loop(/\.executeQuery\s*\(|\b\w*(?:[Rr]epository|[Rr]epo)\.find\w*\s*\(/g)],
  ['logger-concat', ['cpu', 'memory'], 'low', 'medium', 'Concaténation dans un appel de journalisation',
    'La chaîne est construite même lorsque le niveau est désactivé.',
    'Employer le format paramétré du logger ou garder l’appel derrière un test de niveau.',
    matches(/\b(?:log|logger)\.(?:trace|debug)\s*\(/g, (ctx, match) => {
      const open = match.index + match[0].length - 1;
      const end = ctx.pairs.get(open);
      if (end === undefined || /is(?:Debug|Trace)Enabled\s*\(/.test(ctx.code)) return false;
      return ctx.tokens.some(token => token.type === 'literal' && token.start > open && token.end < end
        && /^\s*\+/.test(ctx.code.slice(token.end, end)));
    })],
]);
