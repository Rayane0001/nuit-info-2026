import { concatInLoop, constantArgument, inLoop, loop, matches, pack } from './shared.mjs';

function databaseCall(ctx, match) {
  if (!inLoop(ctx, match)) return false;
  // The local-renderer exception inspects only `def execute`, so it can only clear `session.execute`.
  if (!/^session\.execute\b/.test(match[0]) || /\bsqlalchemy\b/.test(ctx.code)) return true;
  const prefix = ctx.code.slice(0, match.index);
  const binding = [...prefix.matchAll(/\bsession\s*=\s*(\w+)\s*\(/g)].at(-1);
  if (!binding) return true;
  const declaration = new RegExp(`^([ \\t]*)class\\s+${binding[1]}\\b[^\\n]*:\\s*$`, 'm').exec(ctx.code);
  if (!declaration) return true;
  const lines = ctx.code.slice(declaration.index + declaration[0].length).split('\n');
  const end = lines.findIndex(line => line.trim() && (line.match(/^[ \t]*/)[0].length <= declaration[1].length));
  const body = lines.slice(0, end < 0 ? undefined : end).join('\n');
  return !/\bdef\s+execute\s*\(\s*self,\s*(\w+)\s*\)\s*:\s*return\s+\1\.render\s*\(/.test(body);
}

export default pack('py', ['python'], [
  ['concat-loop', ['cpu', 'memory'], 'medium', 'medium', 'Concaténation de chaînes dans une boucle',
    'L’accumulation peut recopier plusieurs fois le préfixe.',
    'Accumuler les fragments dans une liste et joindre avec str.join.',
    concatInLoop],
  ['list-membership-loop', ['cpu'], 'medium', 'medium', 'Appartenance à une liste dans une boucle',
    'Le test peut parcourir la liste entière à chaque itération.',
    'Construire un set si les valeurs sont hachables.',
    matches(/\b(?:if|elif)\s+\w+\s+(?:not\s+)?in\s+(\w+)\s*:/g, (ctx, match) => {
      const range = ctx.loopAt(match.index);
      return range && new RegExp(`\\b${match[1]}\\s*=\\s*(?:\\[|list\\s*\\()`).test(ctx.code.slice(0, range.head));
    })],
  ['request-in-loop', ['network'], 'high', 'medium', 'Requête HTTP dans une boucle',
    'Chaque enregistrement peut déclencher son propre aller-retour.',
    'Rechercher une API groupée ou mettre en cache les requêtes identiques.',
    loop(/\b(?:requests|httpx)\.(?:get|post|request)\s*\(|\burllib\.request\.urlopen\s*\(/g)],
  ['query-in-loop', ['db', 'io'], 'high', 'medium', 'Requête de base de données dans une boucle',
    'Une requête par élément multiplie les échanges avec la base.',
    'Regrouper les accès avec une jointure ou un filtre IN et respecter les limites de paramètres.',
    matches(/\b(?:conn(?:ection)?|cur(?:sor)?|db|session)\.(?:execute|query)\s*\(|\b\w+\.objects\.(?:get|filter)\s*\(/g, databaseCall)],
  ['iterrows', ['cpu'], 'medium', 'medium', 'Parcours ligne par ligne avec iterrows',
    'Chaque ligne est matérialisée en Series.',
    'Évaluer une opération vectorisée ou itertuples si le parcours est nécessaire.',
    matches(/\.iterrows\s*\(\s*\)/g)],
  ['regex-in-loop', ['cpu'], 'low', 'medium', 'Recherche regex constante dans une boucle',
    'Un objet compilé réutilisé évite la recherche dans le cache de motifs.',
    'Compiler une fois et vérifier le gain, car re met déjà les motifs en cache.',
    matches(/\bre\.(?:compile|search|match|fullmatch)\s*\(\s*(?:[rR](?=\s))?/g,
      (ctx, match) => inLoop(ctx, match) && constantArgument(ctx, { ...match, 0: match[0].trimEnd() }))],
  ['open-in-loop', ['io'], 'medium', 'medium', 'Ouverture de fichier dans une boucle',
    'Les ouvertures répétées d’un même fichier peuvent multiplier les opérations I/O.',
    'Réutiliser le descripteur quand le fichier et sa durée de vie le permettent.',
    matches(/(?<![.\w])open\s*\(/g, (ctx, match) => inLoop(ctx, match) && constantArgument(ctx, match))],
]);
