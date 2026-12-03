import { loop, pack } from './shared.mjs';

export default pack('rust', ['rust'], [
  ['clone-in-loop', ['memory', 'cpu'], 'low', 'low', 'Clone dans une boucle',
    'Selon le type, clone peut copier des allocations.',
    'Vérifier le type et emprunter la valeur si sa durée de vie le permet.',
    loop(/\.clone\s*\(\s*\)/g)],
  ['format-push-loop', ['memory', 'cpu'], 'medium', 'high', 'Chaîne formatée intermédiaire',
    'format! alloue avant la copie dans la chaîne cible.',
    'Écrire directement dans la chaîne avec write! et std::fmt::Write.',
    loop(/\.push_str\s*\(\s*&\s*format!\s*\(/g)],
], false);
