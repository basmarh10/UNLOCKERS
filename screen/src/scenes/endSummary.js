// @ts-check
/**
 * Textes de la scène Fin, calculés à partir de `game:over` (sans Phaser : testable avec Vitest).
 */
import { END_REASON, GAME_RESULT } from '@unlockers/shared';

/** Phrase affichée sous le titre, selon la raison de la fin. */
const REASON_LABELS = Object.freeze({
  [END_REASON.FINAL_SOLVED]: 'Le module final est désamorcé.',
  [END_REASON.TIME_UP]: 'Le chrono est arrivé à zéro.',
  [END_REASON.TOO_MANY_ERRORS]: 'Trop d’erreurs : l’alarme a sonné.',
  [END_REASON.NOT_ENOUGH_PLAYERS]: 'Pas assez d’agents pour continuer.',
});

/**
 * Durée en `m:ss`.
 * @param {number} seconds
 * @returns {string}
 */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Textes de la scène Fin.
 * @param {import('@unlockers/shared/types.js').GameOverPayload} over
 * @param {number} [maxErrors]
 * @returns {{
 *   won: boolean, title: string, reason: string, time: string, errors: string,
 *   timeValue: string, errorsValue: string,
 * }}
 */
export function endSummary(over, maxErrors) {
  const won = over.result === GAME_RESULT.WON;
  const timeValue = formatDuration(over.time);
  const errorsValue = maxErrors === undefined ? `${over.errors}` : `${over.errors} / ${maxErrors}`;
  return {
    won,
    title: won ? 'MISSION RÉUSSIE' : 'MISSION ÉCHOUÉE',
    reason: REASON_LABELS[over.reason] ?? '',
    time: `Temps : ${timeValue}`,
    errors: `Erreurs : ${errorsValue}`,
    // Valeur seule (sans le label), pour les deux blocs TEMPS/ERREURS de la maquette noir et or
    // (EndScene.js) : `time`/`errors` ci-dessus restent inchangés pour ne rien casser ailleurs.
    timeValue,
    errorsValue,
  };
}
