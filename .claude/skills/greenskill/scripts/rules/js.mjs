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

const assignment = String.raw`(?:(?:\*\*|>>[>]?|<<|&&|\|\||\?\?|[+*/%&|^-])?=(?!=|>)|\+\+|--)`;
const orderingCheck = "Effets de bord : vérifier l'ordre avant de paralléliser.";

function enclosingBlock(context, index) {
  let nearest = -1;
  for (const [open, close] of context.pairs) {
    if (context.code[open] === '{' && open < index && index < close) nearest = Math.max(nearest, open);
  }
  return nearest;
}

function localHelper(context, callee, call) {
  const { code, pairs } = context;
  const method = callee.startsWith('this.');
  const name = method ? callee.slice(5) : callee;
  if (!/^\w+$/.test(name)) return null;
  let classBody = -1;
  if (method) {
    for (const match of code.matchAll(/\bclass\b[^{};]*\{/g)) {
      const open = match.index + match[0].length - 1;
      if (open < call && call < pairs.get(open)) classBody = open;
    }
    if (classBody < 0) return null;
  }

  const declarations = method
    ? new RegExp(`(?:^|[;{}\\n])\\s*(?:(?:public|private|protected|static|async)\\s+)*${name}\\s*(?=\\()`, 'g')
    : new RegExp(`\\b(?:function\\s+${name}\\s*(?=\\()|(?:const|let|var)\\s+${name}\\s*=\\s*(?:async\\s+)?(?:function\\s*\\w*\\s*(?=\\()|(?=\\(|\\w+\\s*=>)))`, 'g');

  let nearest = null;
  for (const declaration of code.matchAll(declarations)) {
    const start = declaration.index + declaration[0].length;
    const scope = enclosingBlock(context, start);
    if (method ? scope !== classBody : scope >= call || (scope >= 0 && pairs.get(scope) < call)) continue;
    if (nearest && nearest.scope > scope) continue;
    const close = pairs.get(start);
    const bare = close === undefined ? /^\w+/.exec(code.slice(start))?.[0] : null;
    if (close === undefined && !bare) continue;
    const params = bare ?? code.slice(start + 1, close);
    const tail = close === undefined ? start + bare.length : close + 1;
    const suffix = /^\s*(=>\s*|(?=\{))/.exec(code.slice(tail));
    if (!suffix) continue;
    const body = tail + suffix[0].length;
    const stop = pairs.get(body);
    if (code[body] === '{' && stop !== undefined) {
      nearest = { scope, params, start: body + 1, end: stop };
    } else if (suffix[1]) {
      const expression = /[;\n]/.exec(code.slice(body));
      nearest = { scope, params, start: body, end: stop ?? (expression ? body + expression.index : code.length) };
    }
  }
  return nearest;
}

function mutatesSharedState(context, helper) {
  const body = context.code.slice(helper.start, helper.end);
  const local = new Map();
  for (const declaration of body.matchAll(/\b(let|const|var)\s+(\w+)\b/g)) {
    const scope = declaration[1] === 'var' ? -1 : enclosingBlock(context, helper.start + declaration.index);
    const scopes = local.get(declaration[2]) ?? [];
    scopes.push(scope);
    local.set(declaration[2], scopes);
  }

  const params = new Set([...helper.params.matchAll(/(?:^|,)\s*(?:\.\.\.)?(\w+)/g)].map(match => match[1]));
  const member = String.raw`(?:\s*\.\s*[\w$]+|\s*\[[^\]\n]+\])`;
  const target = `(?<![.\\w$])([a-zA-Z_]\\w*)((?:${member})*)`;
  const mutator = String.raw`\.\s*(?:push|pop|shift|unshift|splice|sort|reverse|fill|copyWithin|add|set|delete|clear)\s*\(`;
  const writes = body.matchAll(new RegExp(`${target}\\s*(?=${assignment}|${mutator})`, 'g'));
  const increments = body.matchAll(new RegExp(`(?:\\+\\+|--)\\s*${target}`, 'g'));
  for (const match of [...writes, ...increments]) {
    const [, name, access] = match;
    const following = body[match.index + match[0].length];
    if (name === 'this') return true;
    const offset = helper.start + match.index;
    const declaredHere = local.get(name)?.some(scope => scope < 0 || (scope < offset && offset < context.pairs.get(scope)));
    if (!declaredHere && !(params.has(name) && !access && following !== '.')) return true;
  }
  return false;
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
  const helper = localHelper(context, name, match.index);
  if (!helper) return false;
  const writeLike = /^(?:this\.)?(?:save|update|insert|delete|put|post|write|send)/i.test(name);
  if (writeLike || mutatesSharedState(context, helper)) return 'low';
  return /\b(?:fetch|axios\.get)\s*\(/.test(context.code.slice(helper.start, helper.end)) ? 'medium' : false;
}

function* awaitInLoop(context) {
  for (const match of context.code.matchAll(/\bawait\s+([\w$]+(?:\.[\w$]+)?)\s*\(/g)) {
    const confidence = awaitConfidence(context, match);
    if (!confidence) continue;
    const warning = confidence === 'low' ? { message: orderingCheck, fix: orderingCheck } : {};
    yield { index: match.index, end: match.index + match[0].length, confidence, ...warning };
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
