// @ts-check
/**
 * Connexion Socket.IO du téléphone. Même origine que la page : en dev, le proxy Vite
 * redirige /socket.io vers le serveur (port 3000).
 */
import { io } from 'socket.io-client';

export const socket = io();

const SESSION_KEY = 'unlockers.session';

/**
 * Session du joueur, gardée pour la reconnexion (veille, réseau perdu, rechargement).
 * sessionStorage plutôt que localStorage : une session par onglet, ce qui permet aussi
 * de tester à plusieurs joueurs dans le même navigateur.
 * @typedef {{ code: string, nickname: string, playerId?: string }} Session
 */

/** @returns {Session | null} */
export function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** @param {Session | null} session */
export function saveSession(session) {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Navigation privée : pas de reconnexion automatique, le jeu marche quand même.
  }
}
