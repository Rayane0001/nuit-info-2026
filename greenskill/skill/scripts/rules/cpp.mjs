import { loop, matches, pack } from './shared.mjs';

export default pack('cpp', ['cpp'], [
  ['value-parameter', ['memory', 'cpu'], 'low', 'low', 'Paramètre de collection passé par valeur',
    'Une valeur peut copier son stockage lorsque l’appel reçoit une lvalue.',
    'Vérifier le transfert de propriété et envisager const& pour une lecture seule.',
    matches(/[(,]\s*(?:const\s+)?std::(?:vector\s*<[^<>]+>|string)\s+\w+\s*(?=[,)])/g)],
  ['endl-in-loop', ['io'], 'medium', 'high', 'Vidage de flux par itération',
    'std::endl force le vidage après le retour à la ligne.',
    'Écrire un retour à la ligne et vider le flux à la frontière requise.',
    loop(/<<\s*std::endl\b/g)],
], false);
