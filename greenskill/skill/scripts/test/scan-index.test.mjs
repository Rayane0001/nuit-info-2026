import assert from 'node:assert/strict';
import test from 'node:test';
import { bracketPairs, lex, loopRanges } from '../lib/lexer.mjs';
import { rules } from '../lib/scan.mjs';

function contextFor(source) {
  const { code, tokens } = lex(source, 'javascript');
  const pairs = bracketPairs(code);
  const ranges = loopRanges(code, 'javascript', pairs);
  const loopsAt = offset => ranges.filter(range => range.start <= offset && range.end > offset);
  return { code, tokens, pairs, loopsAt, loopAt: offset => loopsAt(offset).at(-1) };
}

const detect = (id, context) => [...rules.find(rule => rule.id === id).detect(context)];

test('await helper and loop bracket indexes walk the pair map at most twice per file', () => {
  const helper = 'async function load(id) { const result = await fetch(id); return result.json(); }\n';
  const loop = 'for (const id of ids) { rows.push(await load(id)); }\n';
  const context = contextFor(helper + loop.repeat(64));
  let pairWalks = 0;
  context.pairs[Symbol.iterator] = function () {
    pairWalks++;
    return this.entries();
  };
  assert.equal(detect('js.await-in-loop', context).length, 64);
  assert.ok(pairWalks <= 2, `pair map walked ${pairWalks} times`);
});

test('loop search checks a small array without walking unrelated literals', () => {
  const count = 64;
  const source = Array.from({ length: count }, (_, n) =>
    `const tags${n} = ['alpha', 'beta'];\nfor (const id of ids) { use(tags${n}.includes(id)); }\n`).join('');
  const context = contextFor(source);
  let tokenReads = 0;
  context.tokens = new Proxy(context.tokens, {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/.test(key)) tokenReads++;
      return Reflect.get(target, key, receiver);
    },
  });
  assert.equal(detect('js.find-in-loop', context).length, 0);
  assert.ok(tokenReads <= 20 * count, `read ${tokenReads} tokens for ${count} lookups`);
});
