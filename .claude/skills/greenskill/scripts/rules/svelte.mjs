import { matches, pack } from './shared.mjs';

export default pack('svelte', ['svelte'], [
  ['effect-write-read', ['cpu', 'render'], 'high', 'medium', 'Effet qui modifie son propre état dépendant',
    'Une lecture suivie d’une écriture peut relancer l’effet.',
    'Calculer les valeurs dérivées avec $derived ou déplacer l’écriture dans un gestionnaire.',
    matches(/\$effect\s*\(\s*\(\s*\)\s*=>\s*\{/g, (ctx, match) => {
      const open = match.index + match[0].length - 1;
      const body = ctx.code.slice(open + 1, ctx.pairs.get(open));
      for (const state of ctx.code.matchAll(/\b(?:let|const)\s+(\w+)\s*=\s*\$state\s*\(/g)) {
        const name = state[1];
        if (new RegExp(`\\b${name}\\s*(?:\\+\\+|--|[+*/-]=|=(?!=)[^;\\n]*\\b${name}\\b)`).test(body)) return true;
        const write = new RegExp(`\\b${name}\\s*=(?!=)`).exec(body);
        if (write && new RegExp(`\\b${name}\\b`).test(body.slice(0, write.index))) return true;
      }
      return false;
    })],
]);
