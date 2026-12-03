// @ts-check
import { io } from 'socket.io-client';
import { EVENTS } from '@unlockers/shared';

/**
 * Ouvre la connexion Socket.IO vers le serveur (vrai serveur ou mock, selon ce qui tourne
 * sur le port 3000, proxifié par Vite) et abonne l'écran à une salle.
 *
 * @param {string} code code de la salle (ex. `'TEST'`, toujours ouverte sur le mock)
 * @returns {import('socket.io-client').Socket}
 */
export function connectToServer(code) {
  const socket = io();

  socket.on('connect', () => {
    socket.emit(EVENTS.SCREEN_JOIN, { code });
  });

  return socket;
}
