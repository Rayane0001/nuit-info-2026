import { concatInLoop, loop, pack } from './shared.mjs';

export default pack('go', ['go'], [
  ['defer-in-loop', ['memory', 'io'], 'medium', 'high', 'defer dans une boucle',
    'Les appels différés s’accumulent jusqu’au retour de la fonction.',
    'Fermer la ressource par itération avec une fonction de portée dédiée.', loop(/\bdefer\s+\w/g)],
  ['concat-loop', ['cpu', 'memory'], 'medium', 'medium', 'Accumulation de chaînes dans une boucle',
    'La concaténation peut recopier les chaînes précédentes.',
    'Utiliser strings.Builder si les fragments sont accumulés séquentiellement.',
    concatInLoop],
], false);
