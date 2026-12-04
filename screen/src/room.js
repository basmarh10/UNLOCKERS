// @ts-check
/**
 * Salle suivie par l'écran commun (docs/PLAN.md, « Déroulement d'une partie » : c'est l'écran
 * qui crée la partie et affiche son code).
 *
 * - `?code=XXXX` dans l'URL : l'écran reprend cette salle (rechargement de la page, ou salle
 *   ouverte à la main) ;
 * - sinon : il crée une partie avec `POST /api/games` ;
 * - si l'API ne répond pas : il retombe sur la salle `TEST`, toujours ouverte sur le mock.
 */
import { PLAY_PATH } from '@unlockers/shared';

/** Salle toujours ouverte sur le mock (voir server/mock/README.md). */
export const MOCK_ROOM_CODE = 'TEST';

/**
 * @typedef {object} ScreenRoom
 * @property {string} code     code de salle
 * @property {string} joinUrl  lien pour rejoindre depuis un téléphone
 * @property {boolean} created vrai si l'écran vient de créer la partie
 */

/**
 * Trouve (ou crée) la salle de l'écran.
 * @param {object} deps
 * @param {string} deps.search  `window.location.search`
 * @param {string} deps.origin  `window.location.origin`
 * @param {(url: string, init?: RequestInit) => Promise<{ ok: boolean, json: () => Promise<any> }>} deps.fetch
 * @returns {Promise<ScreenRoom>}
 */
export async function resolveRoom({ search, origin, fetch }) {
  const joinUrlFor = (/** @type {string} */ code) => `${origin}${PLAY_PATH}?code=${code}`;

  const fromUrl = new URLSearchParams(search).get('code')?.trim().toUpperCase();
  if (fromUrl) return { code: fromUrl, joinUrl: joinUrlFor(fromUrl), created: false };

  try {
    const res = await fetch('/api/games', { method: 'POST' });
    if (!res.ok) throw new Error(`POST /api/games : ${res.status}`);
    /** @type {import('@unlockers/shared/types.js').CreateGameResponse} */
    const body = await res.json();
    return { code: body.code, joinUrl: body.joinUrl, created: true };
  } catch {
    return { code: MOCK_ROOM_CODE, joinUrl: joinUrlFor(MOCK_ROOM_CODE), created: false };
  }
}
