import { loop, matches, pack } from './shared.mjs';

export default pack('c', ['c'], [
  ['strlen-in-loop-condition', ['cpu'], 'medium', 'medium', 'Longueur de chaîne dans la condition de boucle',
    'strlen peut reparcourir la chaîne avant chaque itération.',
    'Calculer la longueur une fois si la chaîne reste stable.',
    matches(/\bstrlen\s*\(\s*\w+\s*\)/g, (ctx, match) => {
      const range = ctx.loopsAt(match.index).at(-1);
      if (!range) return false;
      const open = ctx.code.indexOf('(', range.head);
      const close = ctx.pairs.get(open);
      if (close === undefined || match.index >= close) return false;
      if (range.kind === 'while') return true;
      const header = ctx.code.slice(open + 1, close);
      const parts = header.split(';');
      return parts.length === 3 && parts[1].includes(match[0]);
    })],
  ['allocation-in-loop', ['cpu', 'memory'], 'medium', 'medium', 'Allocation dans une boucle',
    'Les allocations temporaires répétées ajoutent un coût de gestion du tas.',
    'Réutiliser un tampon lorsque sa taille et sa durée de vie le permettent.',
    loop(/\b(?:malloc|calloc)\s*\(/g)],
  ['realloc-plus-one', ['cpu', 'memory'], 'medium', 'medium', 'Croissance d’un tampon par un seul élément',
    'La copie répétée d’un tampon croissant peut devenir quadratique.',
    'Suivre la capacité et adopter une croissance géométrique avec contrôle du débordement.',
    loop(/\brealloc\s*\(\s*\w+\s*,\s*\(?\s*\w+\s*\+\s*1\b/g)],
]);
