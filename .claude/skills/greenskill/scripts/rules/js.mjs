import { concatInLoop, constantArgument, inLoop, javascript, loop, matches, pack } from './shared.mjs';

const requestCall = /(?<![.\w])(?:fetch|axios\.(?:get|post)|(?:db|database|client|pool|connection)\.(?:query|execute|first|all)|(?:\w+\.)?(?:DB|db|database)\.prepare)\s*\(/g;

function* requestInLoop(context) {
  yield* loop(requestCall)(context);
  yield* matches(/(?<![.\w])([\w$]+)\.bind\s*\(/g, (ctx, match) => {
    if (!inLoop(ctx, match) || !/^\w+$/.test(match[1])) return false;
    const end = ctx.pairs.get(match.index + match[0].length - 1);
    if (end === undefined || !/^\s*\.(?:first|all|run)\s*\(/.test(ctx.code.slice(end + 1))) return false;
    const declaration = new RegExp(
      `\\b(?:const|let)\\s+${match[1]}\\s*=\\s*(?:\\w+\\.)*(?:DB|db|database)\\.prepare\\s*\\(`,
    );
    return declaration.test(ctx.code.slice(0, match.index));
  })(context);
}

function awaitConfidence(context, match) {
  const current = context.loopsAt(match.index).at(-1);
  if (!current || current.kind !== 'for') return false;
  const body = context.code.slice(current.head, current.end);
  if (/\b(?:break|continue|return|throw)\b/.test(body)) return false;
  const header = /^for\s*\(\s*(?:const|let|var)\s+(\w+)\s+of\b[^)]*\)/.exec(body);
  if (!header) return false;
  const statements = body.slice(header[0].length);
  const prefix = statements.slice(0, match.index - current.head - header[0].length);
  const assignment = String.raw`(?:(?:\*\*|>>[>]?|<<|&&|\|\||\?\?|[+*/%&|^-])?=(?!=|>)|\+\+|--)`;
  if (new RegExp(`(?:^|[\\n;{}])[^\\n;{}]*\\b\\w+\\s*${assignment}`).test(prefix)) return false;

  const start = match.index + match[0].length;
  const end = context.pairs.get(start - 1);
  if (end === undefined) return false;
  const args = context.code.slice(start, end).split(',').map(arg => arg.trim());
  if (!args.includes(header[1]) || args.some(arg => !/^\w+$/.test(arg))) return false;
  if (args.some(arg => new RegExp(
    `(?<![.\\w$])${arg}\\b\\s*${assignment}|(?:\\+\\+|--)\\s*${arg}\\b`,
  ).test(statements))) return false;

  for (const [open, close] of context.pairs) {
    if (open < current.head + header[0].length || close >= current.end) continue;
    if (!'{['.includes(context.code[open]) || !/^\s*=(?!=|>)/.test(context.code.slice(close + 1, current.end))) continue;
    const binding = context.code.slice(open + 1, close);
    if (args.some(arg => new RegExp(`\\b${arg}\\b(?!\\s*:)`).test(binding))) return false;
  }

  const name = match[1];
  if (name === 'fetch' || name === 'axios.get') return 'medium';
  if (!/^\w+$/.test(name)) return false;
  const writeLike = /^(?:save|update|insert|delete|put|post|write|send)/i.test(name);
  if (writeLike && new RegExp(
    `\\b(?:(?:const|let|var)\\s+${name}\\s*=\\s*(?:async\\s+)?(?:function\\b|\\([^)]*\\)\\s*=>|\\w+\\s*=>)|function\\s+${name}\\s*\\()`,
  ).test(context.code)) return 'low';
  const helper = new RegExp(`\\basync\\s+function\\s+${name}\\s*\\(`, 'g');
  for (const declaration of context.code.matchAll(helper)) {
    const close = context.pairs.get(declaration.index + declaration[0].length - 1);
    if (close === undefined) continue;
    const block = /^\s*\{/.exec(context.code.slice(close + 1));
    if (!block) continue;
    const open = close + block[0].length;
    const stop = context.pairs.get(open);
    if (stop !== undefined && /\b(?:fetch|axios\.get)\s*\(/.test(context.code.slice(open + 1, stop))) return 'medium';
  }
  return false;
}

function* awaitInLoop(context) {
  for (const match of context.code.matchAll(/\bawait\s+([\w$]+(?:\.get)?)\s*\(/g)) {
    const confidence = awaitConfidence(context, match);
    if (!confidence) continue;
    const message = confidence === 'low'
      ? "Appel d’écriture attendu à chaque itération : vérifier l'ordre avant tout changement."
      : undefined;
    yield { index: match.index, end: match.index + match[0].length, confidence, message };
  }
}

function* regexInLoop(context) {
  yield* matches(/\bnew\s+RegExp\s*\(/g, (ctx, match) => inLoop(ctx, match) && constantArgument(ctx, match))(context);
  for (const token of context.tokens) {
    if (token.type === 'regex' && context.loopsAt(token.start).length) {
      yield { index: token.start, end: token.end };
    }
  }
}

function* fullLodash(context) {
  for (const match of context.code.matchAll(/\bimport\s+(?:\w+|\*\s+as\s+\w+)\s+from\s*/g)) {
    const end = match.index + match[0].length;
    const token = context.tokens.find(item => item.start >= match.index && item.start < end);
    if (/^['"]lodash['"]$/.test(token?.raw ?? '')) yield { index: match.index, end: token.end };
  }
}

export default pack('js', javascript, [
  ['await-in-loop', ['network'], 'medium', 'medium', 'Requête attendue à chaque itération',
    'Les requêtes indépendantes peuvent accumuler leur latence.',
    'Vérifier l’ordre et les limites, puis grouper les requêtes ou borner la concurrence.',
    awaitInLoop],
  ['request-in-loop', ['network', 'db'], 'high', 'medium', 'Appel au réseau ou à la base dans une boucle',
    'Le nombre d’allers-retours peut croître avec la collection.',
    'Rechercher une API groupée ou mettre en cache les requêtes répétées.', requestInLoop],
  ['find-in-loop', ['cpu'], 'medium', 'medium', 'Recherche linéaire répétée',
    'Un parcours répété peut rendre le coût quadratique.',
    'Construire un Set ou une Map selon la sémantique de la recherche.',
    matches(/(?<![.\w])([\w$]+(?:\.[\w$]+)*)\.(?:find|includes|indexOf)\s*\(/g, (ctx, match) => {
      const range = ctx.loopsAt(match.index).at(-1);
      if (!range) return false;
      const receiver = match[1];
      const root = receiver.split('.')[0];
      if (!/^\w+$/.test(root)) return true;
      const header = ctx.code.slice(range.head, match.index);
      const binding = new RegExp(`(?:\\b${root}\\s+(?:of|in)\\b|\\b${root}\\s*\\)?\\s*=>|\\{#each[^}]+\\bas\\s+${root}\\b)`);
      if (binding.test(header)) return false;
      const declared = new RegExp(`\\bconst\\s+${root}\\s*=\\s*\\[`, 'g');
      const declaration = [...ctx.code.slice(0, range.head).matchAll(declared)].at(-1);
      if (receiver !== root || !declaration) return true;
      const open = declaration.index + declaration[0].length - 1;
      const close = ctx.pairs.get(open);
      if (close === undefined) return true;
      const literals = ctx.tokens.filter(token => token.type === 'literal' && token.start > open && token.end <= close);
      const contents = ctx.code.slice(open + 1, close);
      const smallLiteralList = literals.length <= 8 && /^\s*(?:,\s*){0,8}$/.test(contents)
        && !new RegExp(`\\b${root}(?:\\[|\\.(?:push|unshift|splice|concat|fill)\\s*\\()`).test(ctx.code);
      return !smallLiteralList;
    })],
  ['json-deep-clone', ['cpu', 'memory'], 'medium', 'high', 'Clonage par aller-retour JSON',
    'La sérialisation crée une représentation intermédiaire.',
    'Vérifier les types et la sémantique avant de cibler la copie ou d’utiliser structuredClone.',
    matches(/\bJSON\.parse\s*\(\s*JSON\.stringify\s*\(/g)],
  ['regex-in-loop', ['cpu', 'memory'], 'low', 'high', 'Expression régulière constante dans une boucle',
    'Chaque itération peut recréer l’objet RegExp.',
    'Réutiliser le motif si les drapeaux globaux ou sticky et lastIndex le permettent.', regexInLoop],
  ['missing-cleanup', ['cpu', 'memory'], 'medium', 'medium', 'Minuterie ou écouteur persistant',
    'Un composant remonté peut conserver ses anciens abonnements.',
    'Associer le démontage à clearInterval, removeEventListener ou un signal d’annulation.',
    matches(/\b(?:setInterval|(?:window|document)\.addEventListener)\s*\(/g, (ctx, match) => {
      const timer = match[0].startsWith('setInterval');
      const cleanup = timer ? /\bclearInterval\s*\(/ : /\b(?:removeEventListener|signal)\b/;
      const lifecycle = ctx.lang === 'svelte' || /\b(?:useEffect|componentDidMount)\s*\(/.test(ctx.code);
      return lifecycle && !cleanup.test(ctx.code) && !/\{\s*once\s*:\s*true\b/.test(ctx.code.slice(match.index));
    })],
  ['full-lodash-import', ['bundle'], 'low', 'high', 'Import global de Lodash',
    'Un import global peut inclure des fonctions inutilisées dans le bundle.',
    'Vérifier le bundle et importer les fonctions effectivement utilisées.', fullLodash],
  ['layout-in-loop', ['render'], 'medium', 'medium', 'Lecture de géométrie dans une boucle',
    'Une lecture après une mutation DOM peut forcer le recalcul du layout.',
    'Grouper les lectures puis les écritures.',
    loop(/\.(?:offsetWidth|offsetHeight|clientWidth|clientHeight|getBoundingClientRect\s*\()/g)],
  ['string-concat-loop', ['cpu', 'memory'], 'low', 'medium', 'Accumulation de chaînes dans une boucle',
    'Selon le moteur et l’usage du résultat, la concaténation peut multiplier les allocations.',
    'Comparer avec une accumulation de fragments suivie de join.', concatInLoop],
  ['gpu-in-render-loop', ['gpu', 'memory'], 'high', 'medium', 'Allocation graphique répétée',
    'Les allocations par image peuvent saturer le GPU et le ramasse-miettes.',
    'Réutiliser les ressources entre images et les libérer au démontage.',
    matches(/\.(?:createBuffer|createTexture)\s*\(|\bnew\s+THREE\.\w*(?:Geometry|Material)\s*\(/g,
      (ctx, match) => inLoop(ctx, match) || ctx.frames.some(([start, end]) => match.index > start && match.index < end))],
]);
