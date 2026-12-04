import { concatInLoop, constantArgument, firstIndex, inLoop, javascript, loop, matches, pack } from './shared.mjs';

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

function blockIndex(context) {
  const events = [];
  for (const [open, close] of context.pairs) {
    if (context.code[open] === '{') events.push([open + 1, open], [close, -1]);
  }
  events.sort((left, right) => left[0] - right[0]);
  const stack = [];
  for (const event of events) {
    if (event[1] < 0) stack.pop();
    else stack.push(event[1]);
    event[1] = stack.at(-1) ?? -1;
  }
  return index => events[firstIndex(events, ([offset]) => offset > index) - 1]?.[1] ?? -1;
}

function helperIndex(context) {
  const { code, pairs } = context;
  const blockAt = blockIndex(context);
  const declarations = new Map();
  const classBodies = new Set();
  for (const match of code.matchAll(/\bclass\b[^{};]*\{/g)) {
    const open = match.index + match[0].length - 1;
    if (pairs.has(open)) classBodies.add(open);
  }
  function record(key, start, scope) {
    const close = pairs.get(start);
    const bare = close === undefined ? /^\w+/.exec(code.slice(start))?.[0] : null;
    if (close === undefined && !bare) return;
    const params = bare ?? code.slice(start + 1, close);
    const tail = close === undefined ? start + bare.length : close + 1;
    const suffix = /^\s*(=>\s*|(?=\{))/.exec(code.slice(tail));
    if (!suffix) return;
    let body = tail + suffix[0].length;
    let end = pairs.get(body);
    if (code[body] === '{' && end !== undefined) body++;
    else if (suffix[1]) {
      const expression = /[;\n]/.exec(code.slice(body));
      end ??= expression ? body + expression.index : code.length;
    } else return;
    const locations = declarations.get(key) ?? new Map();
    locations.set(scope, { scope, params, start: body, end });
    declarations.set(key, locations);
  }

  const direct = /(?=(\b(?:function\s+(\w+)\s*(?=\()|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:function\s*\w*\s*(?=\()|(?=\(|\w+\s*=>)))))/g;
  for (const match of code.matchAll(direct)) {
    const start = match.index + match[1].length;
    record(match[2] ?? match[3], start, blockAt(start));
  }
  if (classBodies.size) {
    const method = /(?=((?:^|[;{}\n])\s*(?:(?:public|private|protected|static|async)\s+)*(\w+)\s*)(?=\())/g;
    for (const match of code.matchAll(method)) {
      const start = match.index + match[1].length;
      const scope = blockAt(start);
      if (classBodies.has(scope)) record('this.' + match[2], start, scope);
    }
  }

  function find(callee, call) {
    const locations = declarations.get(callee);
    if (!locations) return undefined;
    const method = callee.startsWith('this.');
    for (let scope = blockAt(call); scope >= 0; scope = blockAt(scope)) {
      if (method) {
        if (classBodies.has(scope)) return locations.get(scope);
      } else if (locations.has(scope)) return locations.get(scope);
    }
    return method ? undefined : locations.get(-1);
  }
  return { find, blockAt };
}

function mutatesSharedState(context, helper, blockAt) {
  const body = context.code.slice(helper.start, helper.end);
  const local = new Map();
  for (const declaration of body.matchAll(/\b(let|const|var)\s+(\w+)\b/g)) {
    const scope = declaration[1] === 'var' ? -1 : blockAt(helper.start + declaration.index);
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

function awaitConfidence(context, match, lookup, brackets) {
  const current = context.loopAt(match.index);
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

  const startOfBody = current.head + header[0].length;
  const candidates = brackets();
  for (let index = firstIndex(candidates, ([open]) => open >= startOfBody); index < candidates.length; index++) {
    const [open, close] = candidates[index];
    if (open >= current.end) break;
    if (close >= current.end) continue;
    if (!'{['.includes(context.code[open]) || !/^\s*=(?!=|>)/.test(context.code.slice(close + 1, current.end))) continue;
    const binding = context.code.slice(open + 1, close);
    if (args.some(arg => new RegExp(`\\b${arg}\\b(?!\\s*:)`).test(binding))) return false;
  }

  const name = match[1];
  if (name === 'fetch' || name === 'axios.get') return 'medium';
  const index = lookup();
  const helper = index.find(name, match.index);
  if (!helper) return false;
  const writeLike = /^(?:this\.)?(?:save|update|insert|delete|put|post|write|send)/i.test(name);
  if (writeLike) return 'low';
  helper.confidence ??= mutatesSharedState(context, helper, index.blockAt) ? 'low'
    : /\b(?:fetch|axios\.get)\s*\(/.test(context.code.slice(helper.start, helper.end)) ? 'medium' : false;
  return helper.confidence;
}

function* awaitInLoop(context) {
  let helpers;
  let candidates;
  const lookup = () => helpers ??= helperIndex(context);
  const brackets = () => candidates ??= [...context.pairs]
    .filter(([open]) => '{['.includes(context.code[open]))
    .sort(([left], [right]) => left - right);
  for (const match of context.code.matchAll(/\bawait\s+([\w$]+(?:\.[\w$]+)?)\s*\(/g)) {
    const confidence = awaitConfidence(context, match, lookup, brackets);
    if (!confidence) continue;
    const warning = confidence === 'low' ? { message: orderingCheck, fix: orderingCheck } : {};
    yield { index: match.index, end: match.index + match[0].length, confidence, ...warning };
  }
}

function* regexInLoop(context) {
  yield* matches(/\bnew\s+RegExp\s*\(/g, (ctx, match) => inLoop(ctx, match) && constantArgument(ctx, match))(context);
  for (const token of context.tokens) {
    if (token.type === 'regex' && context.loopAt(token.start)) {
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

function arrayLookup(context) {
  const { code, pairs } = context;
  const blockAt = blockIndex(context);
  const scopes = new Map();
  function record(scope, name, binding) {
    const names = scopes.get(scope) ?? new Map();
    const positions = names.get(name) ?? [];
    positions.push(binding);
    names.set(name, positions);
    scopes.set(scope, names);
  }

  for (const match of code.matchAll(/\b(const|let|var)\s+(\w+)\b(?:[ \t]*:[^=;\n]+)?[ \t]*/g)) {
    const end = match.index + match[0].length;
    if (/^(?:of|in)\b/.test(code.slice(end))) continue;
    const array = match[1] === 'const' && /^=\s*\[/.exec(code.slice(end));
    record(blockAt(match.index), match[2], {
      index: match.index, open: array ? end + array[0].length - 1 : undefined,
    });
  }
  for (const [open, close] of pairs) {
    if (code[open] !== '(') continue;
    const body = /^\s*(=>\s*)?\{/.exec(code.slice(close + 1));
    if (!body) continue;
    const prefix = code.slice(Math.max(0, open - 120), open);
    if (!body[1] && !/\bfunction(?:\s+\w+)?\s*$/.test(prefix)) continue;
    const scope = close + body[0].length;
    for (const param of code.slice(open + 1, close).matchAll(/(?:^|,)\s*(?:\.\.\.)?(\w+)/g)) {
      record(scope, param[1], { index: -1 });
    }
  }
  for (const names of scopes.values()) {
    for (const positions of names.values()) positions.sort((left, right) => left.index - right.index);
  }

  function binding(name, at) {
    for (let scope = blockAt(at);; scope = blockAt(scope)) {
      const positions = scopes.get(scope)?.get(name);
      const entry = positions?.[firstIndex(positions, position => position.index >= at) - 1];
      if (entry || scope < 0) return entry;
    }
  }

  for (const match of code.matchAll(/(?<![.\w$])\b(\w+)(?:\[|\.(?:push|unshift|splice|concat|fill)\s*\()/g)) {
    const entry = binding(match[1], match.index);
    if (entry) entry.mutated = true;
  }
  return (name, at, before) => {
    const entry = binding(name, at);
    return entry && !entry.mutated && entry.open < before ? entry.open : undefined;
  };
}

function* findInLoop(context) {
  let arrayAt;
  const detect = matches(/(?<![.\w])([\w$]+(?:\.[\w$]+)*)\.(?:find|includes|indexOf)\s*\(/g, (ctx, match) => {
    const range = ctx.loopAt(match.index);
    if (!range) return false;
    const receiver = match[1];
    const root = receiver.split('.')[0];
    if (!/^\w+$/.test(root)) return true;
    const header = ctx.code.slice(range.head, match.index);
    const binding = new RegExp(`(?:\\b${root}\\s+(?:of|in)\\b|\\b${root}\\s*\\)?\\s*=>|\\{#each[^}]+\\bas\\s+${root}\\b)`);
    if (binding.test(header)) return false;
    if (receiver !== root) return true;
    arrayAt ??= arrayLookup(ctx);
    const open = arrayAt(root, match.index, range.head);
    const close = ctx.pairs.get(open);
    if (close === undefined) return true;
    const start = firstIndex(ctx.tokens, token => token.start > open);
    let literals = 0;
    for (let index = start; index < ctx.tokens.length && ctx.tokens[index].start < close; index++) {
      const token = ctx.tokens[index];
      if (token.type === 'literal' && token.end <= close && ++literals > 8) return true;
    }
    return !/^\s*(?:,\s*){0,8}$/.test(ctx.code.slice(open + 1, close));
  });
  yield* detect(context);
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
    findInLoop],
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
