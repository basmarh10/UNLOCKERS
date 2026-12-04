// @ts-check
import Phaser from 'phaser';
import { EVENTS } from '@unlockers/shared';

/** Scène affichée avant toute information du serveur (connexion, erreurs). */
export const CONNECTING_SCENE_KEY = 'ConnectingScene';

/**
 * Écran d'attente : valide la connexion Socket.IO et affiche les erreurs serveur
 * (salle introuvable, serveur injoignable, déconnexion). Le routeur de scènes
 * (`sceneRouter.js`) bascule vers le Lobby ou le Jeu dès la première information reçue.
 */
export class ConnectingScene extends Phaser.Scene {
  constructor() {
    super(CONNECTING_SCENE_KEY);
  }

  /** @param {{ socket: import('socket.io-client').Socket }} data */
  init(data) {
    this.socket = data.socket;
  }

  create() {
    this.statusText = this.add.text(32, 32, 'Connexion au serveur...', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#e8dcc0',
    });

    this.socket.on('connect', () => {
      this.statusText.setText("Connecté : en attente de l'état de la partie...");
    });

    this.socket.on(EVENTS.ERROR, (error) => {
      this.statusText.setText(`Erreur serveur : ${error.code}`);
    });

    this.socket.on('connect_error', () => {
      this.statusText.setText('Serveur injoignable.');
    });

    this.socket.on('disconnect', () => {
      this.statusText.setText('Déconnecté du serveur.');
    });
  }
}
