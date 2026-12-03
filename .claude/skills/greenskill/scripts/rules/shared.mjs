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

export const inLoop = (context, match) => context.loopsAt(match.index).length > 0;
export const loop = pattern => matches(pattern, inLoop);

export function constantArgument(context, match) {
  const start = match.index + match[0].length;
  const token = context.tokens.find(item => item.start >= start && item.type === 'literal');
  return token && /^\s*$/.test(context.source.slice(start, token.start))
    && !token.raw.includes('${')
    && /^\s*[,)]/.test(context.code.slice(token.end));
}

export function accumulator(type, assignment) {
  return matches(assignment, (context, match) => {
    const scope = context.loopsAt(match.index).at(-1);
    if (!scope) return false;
    const prefix = context.code.slice(0, scope.head);
    const binding = new RegExp(`\\b${type}\\s+${match[1]}\\b`);
    return binding.test(prefix) && !new RegExp(`\\b${type}\\s+$`).test(context.code.slice(0, match.index));
  });
}
