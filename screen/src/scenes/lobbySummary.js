// @ts-check
/**
 * Textes et places de la scène Lobby, calculés à partir de `lobby:update`
 * (sans Phaser : testable avec Vitest).
 */
import { MAX_PLAYERS, MIN_PLAYERS, SLOTS } from '@unlockers/shared';

/**
 * Une place du lobby, occupée ou non.
 * @typedef {object} LobbySlot
 * @property {string} slot
 * @property {string | null} nickname  `null` si la place est libre
 * @property {boolean} connected
 */

/**
 * Les 4 places P1 à P4, dans l'ordre, avec le joueur qui les occupe.
 * @param {import('@unlockers/shared/types.js').PublicPlayer[]} players
 * @returns {LobbySlot[]}
 */
export function lobbySlots(players) {
  return SLOTS.map((slot) => {
    const player = players.find((p) => p.slot === slot);
    return player
      ? { slot, nickname: player.nickname, connected: player.connected }
      : { slot, nickname: null, connected: false };
  });
}

/**
 * Compteur, message d'état et bouton « Lancer » du lobby.
 * `canStart` vient du serveur, qui fait autorité : l'écran ne le recalcule pas.
 * @param {import('@unlockers/shared/types.js').LobbyUpdatePayload} payload
 * @returns {{ count: string, message: string, canStart: boolean }}
 */
export function lobbyStatus({ players, canStart }) {
  const connected = players.filter((p) => p.connected).length;
  const missing = MIN_PLAYERS - connected;
  let message;
  if (canStart && connected >= MAX_PLAYERS) message = 'Équipe complète : lancez la mission.';
  else if (canStart) message = 'Prêts ! Lancez la mission quand toute l’équipe est là.';
  else if (connected === 0) message = `En attente des agents : il en faut au moins ${MIN_PLAYERS}.`;
  else message = `Encore ${missing} agent${missing > 1 ? 's' : ''} et la mission peut commencer.`;
  return { count: `${connected} / ${MAX_PLAYERS}`, message, canStart };
}

/**
 * Adresse courte à taper sur un téléphone : sans `https://` ni `?code=…`.
 * @param {string} url
 * @returns {string}
 */
export function shortAddress(url) {
  const { host, pathname } = new URL(url);
  return `${host}${pathname}`.replace(/\/$/, '');
}
