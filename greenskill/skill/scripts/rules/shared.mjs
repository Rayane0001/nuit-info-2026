export const javascript = ['javascript', 'typescript', 'svelte'];

export function pack(prefix, langs, rows, verified = true) {
  return rows.map(([slug, resources, severity, confidence, title, why, fix, detect]) => ({
    id: `${prefix}.${slug}`, langs, resources, severity, confidence, title, why, fix, verified, detect,
  }));
}

export function matches(pattern, predicate = () => true) {
  return function* (context) {
    for (const match of context.code.matchAll(pattern)) {
      if (predicate(context, match)) yield { index: match.index, end: match.index + match[0].length };
    }
  };
}

export const inLoop = (context, match) => Boolean(context.loopAt(match.index));
export const loop = pattern => matches(pattern, inLoop);

export function constantArgument(context, match) {
  const start = match.index + match[0].length;
  const token = context.tokens.find(item => item.start >= start && item.type === 'literal');
  return token && /^\s*$/.test(context.source.slice(start, token.start))
    && !token.raw.includes('${')
    && /^\s*[,)]/.test(context.code.slice(token.end));
}

export function stringAccumulator(context, match) {
  const scope = context.loopAt(match.index);
  if (!scope) return false;
  const name = match[1];
  const prefix = context.code.slice(0, scope.head);
  const binding = new RegExp(
    `(?:^|[^.\\w])(?:(String|string|var|let|const|int|long|double|float|boolean|bool)\\s+)?${name}\\b`
    + '(?:[ \\t]*:[ \\t]*(str|string|number))?(?:[ \\t]+(string|int))?[ \\t]*(:=|=(?!=)|(?=[;,)])|$)',
    'gm',
  );
  for (const candidate of [...prefix.matchAll(binding)].reverse()) {
    const [, type, annotation, goType, operator] = candidate;
    if ([...context.pairs].some(([open, end]) =>
      context.code[open] === '{' && open < candidate.index && candidate.index < end && end < scope.head)) continue;
    if (['String', 'string'].includes(type) || ['str', 'string'].includes(annotation) || goType === 'string') return true;
    if ((type && !['var', 'let', 'const'].includes(type)) || annotation || goType) return false;
    if (!operator) continue;
    const start = candidate.index + candidate[0].length;
    const token = context.tokens.find(item => item.start >= start);
    if (!token || !/^[ \t]*$/.test(context.source.slice(start, token.start))) return false;
    if (token.type !== 'literal' || !/^["'`]/.test(token.raw)) return false;
    if (token.raw.startsWith("'") && ['java', 'csharp'].includes(context.lang)) return false;
    return /^[ \t]*(?:[;\n\r}]|$)/.test(context.source.slice(token.end));
  }
  return false;
}

export const concatInLoop = matches(
  /(?<![.\w$])([a-zA-Z_]\w*)[ \t]*(?:\+=|=(?!=)[ \t]*\1[ \t]*\+(?![+=]))/g,
  stringAccumulator,
);


export function firstIndex(items, predicate) {
  let left = 0;
  let right = items.length;
  while (left < right) {
    const middle = Math.floor((left + right) / 2);
    if (predicate(items[middle])) right = middle;
    else left = middle + 1;
  }
  return left;
}
