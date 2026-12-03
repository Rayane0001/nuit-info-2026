import { matches, pack } from './shared.mjs';

export default pack('svelte', ['svelte'], [
  ['effect-write-read', ['cpu', 'render'], 'high', 'medium', 'Effet qui modifie son propre état dépendant',
    'Une lecture suivie d’une écriture peut relancer l’effet.',
    'Calculer les valeurs dérivées avec $derived ou déplacer l’écriture dans un gestionnaire.',
    matches(/\$effect\s*\(\s*\(\s*\)\s*=>\s*\{/g, (ctx, match) => {
      const open = match.index + match[0].length - 1;
      const end = ctx.pairs.get(open);
      if (end === undefined) return false;
      const start = open + 1;
      const body = ctx.code.slice(start, end);
      for (const state of ctx.code.matchAll(/\b(?:let|const)\s+(\w+)\s*=\s*\$state\s*\(/g)) {
        const name = state[1];
        const shadows = [...body.matchAll(new RegExp(`\\b(?:let|const|var)\\s+${name}\\b`, 'g'))]
          .filter(binding => start + binding.index !== state.index)
          .map(binding => {
            const offset = start + binding.index;
            let block = open;
            for (const [first, last] of ctx.pairs) {
              if (ctx.code[first] === '{' && block < first && first < offset && offset < last) block = first;
            }
            return [block - start, ctx.pairs.get(block) - start];
          });
        const visible = offset => !shadows.some(([first, last]) => first < offset && offset < last);
        const selfWrite = new RegExp(`(?<![.\\w])\\b${name}\\s*(?:\\+\\+|--|[+*/-]=|=(?!=)[^;\\n]*\\b${name}\\b)`, 'g');
        if ([...body.matchAll(selfWrite)].some(write => visible(write.index))) return true;
        const writes = new RegExp(`(?<![.\\w])\\b${name}\\s*=(?!=)`, 'g');
        const reads = new RegExp(`(?<![.\\w])\\b${name}\\b`, 'g');
        for (const write of body.matchAll(writes)) {
          if (visible(write.index) && [...body.slice(0, write.index).matchAll(reads)].some(read => visible(read.index))) return true;
        }
      }
      return false;
    })],
]);
