const blank = text => text.replace(/[^\r\n]/g, ' ');
const js = new Set(['javascript', 'typescript', 'svelte']);

function quotedEnd(source, start, quote, doubled = false) {
  let index = start + quote.length;
  while (index < source.length) {
    if (source.startsWith(quote, index)) {
      if (!doubled || !source.startsWith(quote, index + quote.length)) return index + quote.length;
      index += quote.length * 2;
    } else if (source[index] === '\\' && !doubled) {
      index += 2;
    } else {
      index++;
    }
  }
  return source.length;
}

function templateEnd(source, start) {
  let index = start + 1;
  while (index < source.length) {
    if (source[index] === '`') return index + 1;
    if (source[index] === '\\') {
      index += 2;
    } else if (source.startsWith('${', index)) {
      index += 2;
      let depth = 1;
      while (depth && index < source.length) {
        const opaque = tokenAt(source, index, 'javascript', '');
        if (opaque) {
          index = opaque.end;
          continue;
        }
        if (source[index] === '{') depth++;
        if (source[index] === '}') depth--;
        index++;
      }
    } else {
      index++;
    }
  }
  return index;
}

function tokenAt(source, index, lang, prefix) {
  const char = source[index];
  const pair = source.slice(index, index + 2);
  const lineComment = (pair === '//' && !['python', 'sql'].includes(lang))
    || (char === '#' && ['python', 'php'].includes(lang))
    || (pair === '--' && lang === 'sql');
  if (lineComment) {
    const end = source.indexOf('\n', index);
    return { type: 'comment', end: end < 0 ? source.length : end };
  }
  if (pair === '/*' && lang !== 'python') {
    let end = index + 2;
    let depth = 1;
    while (depth && end < source.length) {
      const delimiter = source.slice(end, end + 2);
      if (delimiter === '*/') {
        depth--;
        end += 2;
      } else if (delimiter === '/*' && lang === 'rust') {
        depth++;
        end += 2;
      } else {
        end++;
      }
    }
    return { type: 'comment', end };
  }
  if (lang === 'cpp' && char === 'R') {
    const raw = /^R"([^\s()\\]{0,16})\(/.exec(source.slice(index, index + 20));
    if (raw) {
      const close = ')' + raw[1] + '"';
      const end = source.indexOf(close, index + raw[0].length);
      return { type: 'literal', end: end < 0 ? source.length : end + close.length };
    }
  }
  if (char === '`' && js.has(lang)) {
    return { type: 'literal', end: templateEnd(source, index) };
  }
  if (lang === 'rust' && char === "'" && /^'[a-z_]\w*(?![\w'])/i.test(source.slice(index))) return null;
  if (lang === 'rust' && char === 'r') {
    const raw = /^r(#+)?"/.exec(source.slice(index, index + 100));
    if (raw) {
      const close = '"' + (raw[1] ?? '');
      const end = source.indexOf(close, index + raw[0].length);
      return { type: 'literal', end: end < 0 ? source.length : end + close.length };
    }
  }
  if (lang === 'sql' && char === '$') {
    const delimiter = /^\$(?:[a-z_]\w*)?\$/i.exec(source.slice(index, index + 130))?.[0];
    if (delimiter) {
      const end = source.indexOf(delimiter, index + delimiter.length);
      return { type: 'literal', end: end < 0 ? source.length : end + delimiter.length };
    }
  }
  if (char === '"' || char === "'" || (char === '`' && ['go', 'sql', 'php'].includes(lang))) {
    const triple = char.repeat(3);
    const quote = ['python', 'java', 'csharp'].includes(lang) && source.startsWith(triple, index)
      ? triple : char;
    const doubled = lang === 'sql' || (lang === 'csharp' && source[index - 1] === '@');
    return { type: 'literal', end: quotedEnd(source, index, quote, doubled) };
  }
  if (char === '/' && js.has(lang) && /(?:^|[=(:,;!?+&|{}\[]|\breturn)\s*$/.test(prefix)) {
    const regex = /^\/(?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^/\\[\r\n])+\/[a-z]*/i
      .exec(source.slice(index, index + 8192));
    if (regex) return { type: 'regex', end: index + regex[0].length };
  }
  return null;
}

function svelteCode(source, mask) {
  const selected = [];
  for (let index = 0; index < source.length;) {
    if (source.startsWith('<!--', index)) {
      const close = source.indexOf('-->', index + 4);
      index = close < 0 ? source.length : close + 3;
      continue;
    }
    const block = source[index] === '<' && /^<(script|style)\b[^>]*>/.exec(source.slice(index, index + 4096));
    if (block) {
      const start = index + block[0].length;
      const end = source.indexOf('</' + block[1], start);
      if (block[1] === 'script') selected.push([start, end < 0 ? source.length : end]);
      index = end < 0 ? source.length : end + block[1].length + 2;
      continue;
    }
    if (source[index] === '{') {
      let end = index + (/^\{[/#:]/.test(source.slice(index, index + 2)) ? 2 : 1);
      let depth = 1;
      while (end < source.length && depth) {
        const token = tokenAt(source, end, 'svelte', '');
        if (token) {
          end = token.end;
          continue;
        }
        if (source[end] === '{') depth++;
        if (source[end] === '}') depth--;
        end++;
      }
      selected.push([index, end]);
      index = end;
      continue;
    }
    index++;
  }
  let offset = 0;
  let output = '';
  for (const [start, end] of selected) {
    output += blank(source.slice(offset, start)) + mask(source.slice(start, end), start);
    offset = end;
  }
  return output + blank(source.slice(offset));
}

export function lex(source, lang) {
  const tokens = [];
  function mask(segment, offset = 0) {
    let output = '';
    let start = 0;
    for (let index = 0; index < segment.length;) {
      const token = tokenAt(segment, index, lang, segment.slice(Math.max(0, index - 80), index));
      if (!token) {
        index++;
        continue;
      }
      const raw = segment.slice(index, token.end);
      output += segment.slice(start, index) + blank(raw);
      tokens.push({ type: token.type, start: index + offset, end: token.end + offset, raw });
      index = start = token.end;
    }
    return output + segment.slice(start);
  }
  return { code: lang === 'svelte' ? svelteCode(source, mask) : mask(source), tokens };
}

export function bracketPairs(code) {
  const stack = [];
  const pairs = new Map();
  for (let index = 0; index < code.length; index++) {
    const char = code[index];
    if ('([{'.includes(char)) stack.push(index);
    const close = ')]}'.indexOf(char);
    if (close >= 0 && code[stack.at(-1)] === '([{'[close]) {
      pairs.set(stack.pop(), index);
    }
  }
  return pairs;
}

export function loopRanges(code, lang, pairs = bracketPairs(code)) {
  const ranges = [];
  const add = (head, end, kind, start = head) => {
    if (end > start) ranges.push({ head, start, end, kind });
  };
  if (lang === 'python') {
    const lines = [...code.matchAll(/[^\n]*\n|[^\n]+$/g)];
    for (const [index, line] of lines.entries()) {
      const match = /^(\s*)(for|while)\b[^\n]*:/.exec(line[0]);
      if (!match) continue;
      const indent = text => (text.match(/^[ \t]*/)[0]).replace(/\t/g, '        ').length;
      let next = index + 1;
      while (next < lines.length && (!lines[next][0].trim() || indent(lines[next][0]) > indent(match[1]))) next++;
      add(line.index + match[1].length, lines[next]?.index ?? code.length, match[2],
        match[2] === 'for' ? line.index + match[0].length : line.index + match[1].length);
    }
    for (const [open, close] of pairs) {
      if (!'[{('.includes(code[open])) continue;
      for (let index = open + 1; index < close; index++) {
        if (pairs.has(index)) index = pairs.get(index);
        else if (/\s/.test(code[index]) && /^for\s/.test(code.slice(index + 1, index + 5))) {
          add(open, close, 'comprehension');
          break;
        }
      }
    }
  } else {
    for (const match of code.matchAll(/\b(for|while|foreach)\s*\(|\bdo\s*\{/g)) {
      const open = match.index + match[0].length - 1;
      const close = pairs.get(open);
      if (close === undefined) continue;
      const body = match[1] ? close + 1 + (/^\s*/.exec(code.slice(close + 1))[0].length) : open;
      const statement = /[;\n]/.exec(code.slice(body));
      const end = pairs.get(body) ?? (statement ? body + statement.index : body);
      const header = code.slice(open + 1, close);
      const singleEvaluation = match[1] === 'foreach' || (match[1] === 'for' && !header.includes(';')
        && (/\b(?:of|in)\b/.test(header) || (lang === 'java' && header.includes(':'))));
      add(match.index, Math.max(close + 1, end + 1), match[1] ?? 'while', singleEvaluation ? body : match.index);
    }
    if (['go', 'rust'].includes(lang)) {
      for (const match of code.matchAll(/\b(for|while|loop)\b[^{}\n]*\{/g)) {
        const close = pairs.get(match.index + match[0].length - 1);
        if (close !== undefined) add(match.index, close, match[1] === 'for' ? 'for' : 'while');
      }
    }
    if (js.has(lang) || ['java', 'csharp'].includes(lang)) {
      for (const match of code.matchAll(/\.(?:forEach|map|reduce|filter|ForEach)\s*\(/g)) {
        const open = match.index + match[0].length - 1;
        const close = pairs.get(open);
        if (close === undefined) continue;
        let start = open + 1;
        start += /^\s*(?:async\s+)?/.exec(code.slice(start))[0].length;
        if (/^function\b/.test(code.slice(start, close))) {
          add(match.index, close, 'callback');
          continue;
        }
        const identifier = /^[\w$]+/.exec(code.slice(start, close));
        const afterParameters = code[start] === '(' ? (pairs.get(start) ?? close) + 1
          : start + (identifier?.[0].length ?? 0);
        if (/^\s*(?:=>|->)/.test(code.slice(afterParameters, close))) add(match.index, close, 'callback');
      }
    }
    if (lang === 'svelte') {
      const stack = [];
      for (const match of code.matchAll(/\{([#/]each)\b/g)) {
        if (match[1] === '#each') stack.push(match.index);
        else if (stack.length) add(stack.pop(), match.index, 'foreach');
      }
    }
  }
  return ranges.sort((left, right) => left.head - right.head);
}
