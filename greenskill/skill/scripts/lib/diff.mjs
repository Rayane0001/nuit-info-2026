const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function lines(bytes) {
  const text = decoder.decode(bytes);
  if (text.includes('\0')) throw Error('Binary input');
  return text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
}

function changes(before, after) {
  const edits = [];
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length && before[i] === after[j]) {
    edits.push([' ', before[i++]]);
    j++;
  }
  let endA = before.length;
  let endB = after.length;
  while (endA > i && endB > j && before[endA - 1] === after[endB - 1]) {
    endA--;
    endB--;
  }
  const width = endB - j + 1;
  const cells = (endA - i + 1) * width;
  if (cells <= 4_000_000) {
    const startA = i;
    const startB = j;
    const table = new Uint32Array(cells);
    const index = (a, b) => (a - startA) * width + b - startB;
    for (let a = endA - 1; a >= i; a--) {
      for (let b = endB - 1; b >= j; b--) {
        table[index(a, b)] = before[a] === after[b] ? 1 + table[index(a + 1, b + 1)]
          : Math.max(table[index(a + 1, b)], table[index(a, b + 1)]);
      }
    }
    while (i < endA && j < endB) {
      if (before[i] === after[j]) {
        edits.push([' ', before[i++]]);
        j++;
      } else if (table[index(i + 1, j)] >= table[index(i, j + 1)]) edits.push(['-', before[i++]]);
      else edits.push(['+', after[j++]]);
    }
  }
  // Large dissimilar regions use a replace hunk to bound the LCS table.
  while (i < endA) edits.push(['-', before[i++]]);
  while (j < endB) edits.push(['+', after[j++]]);
  while (i < before.length) edits.push([' ', before[i++]]);
  return edits;
}

function hunks(edits) {
  const windows = [];
  for (let i = 0; i < edits.length; i++) {
    if (edits[i][0] === ' ') continue;
    const start = Math.max(0, i - 3);
    const end = Math.min(edits.length, i + 4);
    const last = windows.at(-1);
    if (last && last[1] >= start) last[1] = end;
    else windows.push([start, end]);
  }
  const range = (start, count) => `${count ? start + 1 : start},${count}`;
  let offset = 0;
  let oldLine = 0;
  let newLine = 0;
  return windows.map(([start, end]) => {
    while (offset < start) {
      const [tag] = edits[offset++];
      if (tag !== '+') oldLine++;
      if (tag !== '-') newLine++;
    }
    const a = oldLine;
    const b = newLine;
    let body = '';
    while (offset < end) {
      const [tag, line] = edits[offset++];
      if (tag !== '+') oldLine++;
      if (tag !== '-') newLine++;
      body += tag + line + (line.endsWith('\n') ? '' : '\n\\ No newline at end of file\n');
    }
    return `@@ -${range(a, oldLine - a)} +${range(b, newLine - b)} @@\n${body}`;
  }).join('');
}

export function unifiedDiff(path, before, after) {
  if (before.equals(after)) return '';
  const label = (side) => {
    const name = `${side}/${path}`;
    return /[\t\n\r"\\]/.test(name) ? JSON.stringify(name) : name;
  };
  const oldName = label('a');
  const newName = label('b');
  let oldLines;
  let newLines;
  try {
    oldLines = lines(before);
    newLines = lines(after);
  } catch {
    return `Binary files ${oldName} and ${newName} differ\n`;
  }
  return `--- ${oldName}\n+++ ${newName}\n${hunks(changes(oldLines, newLines))}`;
}
