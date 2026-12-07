// @ts-check
import { EVENTS, GAME_STATUS, ERROR_CODES } from '@unlockers/shared';
import { GAME_SCENE_KEY } from './scenes/index.js';
import { setConnectionLost } from './audio.js';

/**
 * Bandeau de connexion : un calque DOM au-dessus de Phaser (pas une scène, pour ne dépendre
 * d'aucune scène existante — voir index.html, aucune autre utilisation du DOM à ce jour).
 *
 * Sans ce bandeau, une coupure réseau laisse l'écran figé sans explication (ConnectingScene.js
 * gère déjà la toute première connexion, mais sceneRouter.js ignore volontairement certains
 * événements de reprise — `lobby:update` pendant une partie, `game:state` non "playing" — car ce
 * sont, en temps normal, des signaux à ignorer (déconnexion d'un joueur, scène Fin déjà affichée).
 * Ce fichier ne change donc jamais le routage : il se contente d'informer l'utilisateur quand la
 * reconnexion ne suffit pas à elle seule à débloquer l'écran.
 *
 * Trois phases :
 * - 'connected'    : rien à afficher (état normal).
 * - 'reconnecting' : le socket vient de se déconnecter ; on attend sa reprise.
 * - 'resolved-error' : la reprise n'a pas pu rendre l'écran cohérent (salle introuvable, ou
 *   partie terminée pendant la coupure) — bandeau fixe avec un bouton pour recommencer.
 */

/** Délai après un `lobby:update` de reprise, pendant une partie, avant de conclure qu'aucun
 * `game:state` ne suivra (voir handlers.js : les deux sont émis dans le même tick côté serveur,
 * donc quelques centaines de ms suffisent largement à absorber la latence réseau). */
const RESYNC_GRACE_MS = 500;

/**
 * @param {{
 *   socket: import('socket.io-client').Socket,
 *   getActiveKey: () => string,
 * }} deps
 */
export function initConnectionBanner({ socket, getActiveKey }) {
  const { root, label, button } = buildBanner();
  document.body.appendChild(root);

  /** @type {'connected' | 'reconnecting' | 'resolved-error'} */
  let phase = 'connected';
  /** @type {ReturnType<typeof setTimeout> | null} */
  let pendingTimer = null;

  const clearPendingTimer = () => {
    if (pendingTimer !== null) clearTimeout(pendingTimer);
    pendingTimer = null;
  };

  const showReconnecting = () => {
    label.textContent = 'Connexion au serveur perdue, reconnexion…';
    button.style.display = 'none';
    root.style.display = 'flex';
    root.style.background = '#14201d';
    root.style.borderBottom = '2px solid #c9a24a';
  };

  const showStickyError = (/** @type {string} */ message) => {
    label.textContent = message;
    button.style.display = 'inline-block';
    root.style.display = 'flex';
    root.style.background = '#2a1210';
    root.style.borderBottom = '2px solid #e0624f';
  };

  const hide = () => {
    root.style.display = 'none';
  };

  const resolveConnected = () => {
    phase = 'connected';
    hide();
    setConnectionLost(false);
  };

  const resolveGameEndedWhileDisconnected = () => {
    phase = 'resolved-error';
    showStickyError("La partie s'est terminée pendant la coupure.");
    // setConnectionLost(true) reste : pas d'ambiance/tic-tac tant qu'on n'a pas rechargé.
  };

  socket.on('disconnect', () => {
    phase = 'reconnecting';
    clearPendingTimer();
    setConnectionLost(true);
    showReconnecting();
  });

  socket.on(EVENTS.LOBBY_UPDATE, () => {
    if (phase !== 'reconnecting') return;
    clearPendingTimer();
    if (getActiveKey() !== GAME_SCENE_KEY) {
      resolveConnected();
      return;
    }
    // Figé sur la scène Jeu : un `game:state` peut encore suivre dans le même tick serveur
    // (reprise normale, ou fin de partie manquée). S'il n'arrive pas, la salle a perdu sa partie
    // (ex. mock redémarré) : voir la précision de Sara sur l'ordre lobby:update / game:state.
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      resolveGameEndedWhileDisconnected();
    }, RESYNC_GRACE_MS);
  });

  socket.on(EVENTS.GAME_STATE, (/** @type {{ status: string }} */ state) => {
    if (phase !== 'reconnecting') return;
    clearPendingTimer();
    if (state.status === GAME_STATUS.PLAYING) {
      resolveConnected();
    } else {
      resolveGameEndedWhileDisconnected();
    }
  });

  socket.on(EVENTS.ERROR, (/** @type {{ code: string }} */ error) => {
    if (error.code !== ERROR_CODES.GAME_NOT_FOUND) return;
    phase = 'resolved-error';
    clearPendingTimer();
    setConnectionLost(true);
    showStickyError('Partie introuvable.');
  });
}

function buildBanner() {
  const root = document.createElement('div');
  Object.assign(root.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    right: '0',
    zIndex: '1000',
    display: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '16px',
    padding: '10px 16px',
    fontFamily: "'IBM Plex Sans', 'Segoe UI', sans-serif",
    fontSize: '14px',
    color: '#e8dcc0',
  });

  const label = document.createElement('span');
  root.appendChild(label);

  const button = document.createElement('button');
  button.textContent = 'Nouvelle partie';
  Object.assign(button.style, {
    display: 'none',
    padding: '4px 12px',
    fontFamily: "'IBM Plex Sans', 'Segoe UI', sans-serif",
    fontSize: '13px',
    color: '#0f1716',
    background: '#c9a24a',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  });
  button.addEventListener('click', () => {
    // Recharge sans `?code=` : room.js en créera une nouvelle.
    window.location.href = window.location.origin + window.location.pathname;
  });
  root.appendChild(button);

  return { root, label, button };
}
