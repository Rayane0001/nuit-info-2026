import { concatInLoop, inLoop, loop, matches, pack } from './shared.mjs';

export default pack('cs', ['csharp'], [
  ['string-concat-loop', ['cpu', 'memory'], 'medium', 'high', 'Concaténation de chaînes dans une boucle',
    'Les chaînes immuables recopient le préfixe à chaque ajout.',
    'Employer StringBuilder puis appeler ToString une fois.',
    concatInLoop],
  ['count-gt-zero', ['cpu', 'db'], 'medium', 'medium', 'Comptage pour tester l’existence',
    'Count() peut énumérer la source ou demander un agrégat à la base.',
    'Utiliser Any() si seul le résultat booléen est nécessaire.',
    matches(/\.Count\s*\(\s*\)\s*>\s*0\b/g)],
  ['repeated-tolist', ['cpu', 'memory'], 'medium', 'medium', 'Matérialisation dans une boucle',
    'ToList ou ToArray peut recopier une collection à chaque itération.',
    'Matérialiser une fois si la source ne dépend pas de l’itération.',
    loop(/\.(?:ToList|ToArray)\s*\(\s*\)/g)],
  ['httpclient-in-loop', ['network', 'memory'], 'high', 'high', 'Nouveau HttpClient dans une boucle',
    'La création répétée peut empêcher la réutilisation des connexions.',
    'Réutiliser un client ou employer IHttpClientFactory.',
    loop(/\bnew\s+(?:System\.Net\.Http\.)?HttpClient\s*\(/g)],
  ['request-in-loop', ['network', 'db'], 'high', 'medium', 'Requête asynchrone dans une boucle',
    'Chaque itération peut déclencher un nouvel aller-retour.',
    'Examiner les possibilités de requêtes groupées et préserver l’ordre requis.',
    matches(/\.(?:GetAsync|PostAsync|SendAsync|ExecuteReader(?:Async)?|FindAsync)\s*\(|\b(?:db|context|_context|_db)\.\w+(?:\.Where\([^;\n]*?\))?\.FirstOrDefault(?:Async)?\s*\(/g, (ctx, match) => {
      if (!inLoop(ctx, match)) return false;
      if (!match[0].startsWith('.GetAsync')) return true;
      const prefix = ctx.code.slice(0, match.index);
      const receiver = /\b(\w+)\s*$/.exec(prefix)?.[1];
      if (!receiver) return true;
      const type = [...prefix.matchAll(new RegExp(`\\b(\\w*Cache)\\s+${receiver}\\b`, 'g'))].at(-1)?.[1];
      if (!type) return true;
      const local = new RegExp(`\\bclass\\s+${type}\\b[^{}]*\\{`).exec(ctx.code);
      if (!local) return true;
      const open = local.index + local[0].length - 1;
      const end = ctx.pairs.get(open);
      if (end === undefined) return true;
      const body = ctx.code.slice(open + 1, end);
      return !(/\bDictionary\s*</.test(body) && /\bGetAsync\s*\([^)]*\)\s*=>\s*Task\.FromResult\s*\(/.test(body));
    })],
]);
