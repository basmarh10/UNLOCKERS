// @ts-check
/**
 * Outils communs au client de test (écran + téléphone) : agents, échappement, chrono, réseau.
 * Les noms d'événements viennent du contrat partagé, jamais écrits en dur.
 */
export { EVENTS, GAME_STATUS, MODULE_STATUS } from '/playtest/shared/index.js';

/** Agents liés aux places (docs/modules/README.md). */
export const AGENTS = {
  P1: {
    name: 'Byte',
    role: 'La hackeuse',
    color: 'var(--p1)',
    hex: '#3ef0ff',
    pitch: 'Tu captes les terminaux, les codes et les tables de chiffrement. Lis-les à voix haute.',
  },
  P2: {
    name: 'Crochet',
    role: 'Le crocheteur',
    color: 'var(--p2)',
    hex: '#ffd23e',
    pitch: 'Serrures, leviers et plaques gravées : tu tiens les clés. Partage-les.',
  },
  P3: {
    name: 'Mèche',
    role: "L'artificière",
    color: 'var(--p3)',
    hex: '#ff3ea5',
    pitch: 'Fils, détonateurs et schémas : tu sais comment ça marche. Explique.',
  },
  P4: {
    name: 'Vigie',
    role: 'Le guetteur',
    color: 'var(--p4)',
    hex: '#3eff8b',
    pitch: 'Caméras et rondes : tu vois ce que les autres ne voient pas. Raconte.',
  },
};

/** Nom affiché de chaque module connu. */
export const MODULE_NAMES = {
  pharmacy: 'La pharmacie',
  telegram: 'Le télégramme',
  vault: 'Coffre-fort',
  wires: 'Boîtier à fils',
  keypad: 'Digicode',
  lasers: 'Miroirs laser',
};

/** @param {unknown} value */
export function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

/** @param {number} seconds */
export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Connexion Socket.IO (client servi par le serveur lui-même). */
export function connect() {
  // @ts-ignore : io est chargé par /socket.io/socket.io.min.js
  return window.io({ transports: ['websocket', 'polling'] });
}

let toastTimer = 0;
/**
 * @param {string} message
 * @param {'error' | 'ok' | 'info'} [kind]
 */
export function toast(message, kind = 'error') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = message;
  el.dataset.kind = kind;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el?.classList.add('hidden'), 3200);
}

/** Libellé d'une fin de partie. */
export const END_TEXT = {
  final_solved: 'Le coffre est ouvert.',
  time_up: 'Le temps est écoulé. La sécurité arrive.',
  too_many_errors: 'Troisième erreur : l’alarme est déclenchée.',
  not_enough_players: 'Plus assez d’agents pour continuer.',
};
