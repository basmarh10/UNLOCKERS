// @ts-check
/**
 * Fichiers statiques en production : un seul serveur sert tout (docs/PLAN.md, Architecture).
 *
 *   /        → build de l'écran commun   (screen/dist)
 *   /play    → build de la page téléphone (phone/dist, Vite avec `base: '/play/'`)
 *   /api/*   → API REST (routes déclarées avant)
 *   /socket.io → Socket.IO (intercepté par le serveur HTTP avant Express)
 *
 * Sans build de l'écran, `/` sert l'écran de test d'Alan s'il est livré avec le téléphone
 * (`phone/dist/dev.html`, thème 1941).
 *
 * Un dossier absent (front pas encore buildé) est remplacé par le **client de test**
 * (`server/playtest/`, d'après les maquettes) : on peut jouer en conditions réelles, en local
 * ou en ligne, avant la fin de l'écran Phaser et de la page téléphone.
 */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { PLAY_PATH } from '@unlockers/shared';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Client de test (écran + téléphone en HTML/JS simple) et contrat partagé qu'il importe. */
export const PLAYTEST_DIR = join(ROOT, 'server/playtest');
const SHARED_DIR = join(ROOT, 'shared');

/** Dossiers de build par défaut, à la racine du monorepo. */
export const DEFAULT_STATIC_DIRS = Object.freeze({
  screen: join(ROOT, 'screen/dist'),
  phone: join(ROOT, 'phone/dist'),
});

/**
 * Sert un build Vite (une page unique) : fichiers du dossier, sinon `index.html`.
 * @param {string} dir
 */
function spa(dir) {
  const router = express.Router();
  router.use(express.static(dir, { index: 'index.html', maxAge: '1h', setHeaders: cacheHeaders }));
  // Toute autre URL sans extension → index.html (routes côté client, ?code=XXXX…)
  router.use((req, res, next) => {
    if (req.method !== 'GET' || /\.[a-z0-9]+$/i.test(req.path)) return next();
    res.set('Cache-Control', NO_CACHE);
    res.sendFile(join(dir, 'index.html'));
  });
  return router;
}

/** La page est revalidée à chaque visite : après un déploiement, on a tout de suite la nouvelle version. */
const NO_CACHE = 'no-cache';

/**
 * Cache des fichiers servis. Les fichiers de `assets/` ont un nom qui change à chaque build
 * (empreinte Vite) : on peut les garder un an. Les pages HTML, elles, ne sont jamais gardées.
 * Le reste (sons, images publiques) garde le cache d'une heure.
 * @param {import('express').Response} res
 * @param {string} file
 */
function cacheHeaders(res, file) {
  if (file.endsWith('.html')) res.setHeader('Cache-Control', NO_CACHE);
  else if (/[\\/]assets[\\/]/.test(file))
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
}

/**
 * Branche les fronts buildés sur l'application Express.
 * @param {import('express').Express} app
 * @param {{ screen?: string | null, phone?: string | null }} [dirs]
 * @returns {{ screen: boolean, phone: boolean }} ce qui est servi
 */
export function mountStatic(app, dirs = DEFAULT_STATIC_DIRS) {
  const hasPhone = Boolean(dirs.phone && existsSync(join(dirs.phone, 'index.html')));
  const hasScreen = Boolean(dirs.screen && existsSync(join(dirs.screen, 'index.html')));

  if (!hasScreen || !hasPhone) {
    // Seuls les fichiers du contrat utiles au navigateur, jamais les modules (solutions)
    app.use('/playtest/shared', express.static(SHARED_DIR, { index: false, extensions: [] }));
    app.use('/playtest', express.static(PLAYTEST_DIR, { index: false }));
  }
  if (hasPhone) app.use(PLAY_PATH, spa(/** @type {string} */ (dirs.phone)));
  else
    app.get([PLAY_PATH, `${PLAY_PATH}/`], (_req, res) =>
      res.sendFile(join(PLAYTEST_DIR, 'play.html')),
    );
  // Sans écran buildé : l'écran de test d'Alan (livré avec le téléphone), sinon le client de test
  const phoneScreen = hasPhone ? join(/** @type {string} */ (dirs.phone), 'dev.html') : null;
  if (hasScreen) app.use('/', spa(/** @type {string} */ (dirs.screen)));
  else if (phoneScreen && existsSync(phoneScreen))
    app.get('/', (_req, res) => res.sendFile(phoneScreen));
  else app.get('/', (_req, res) => res.sendFile(join(PLAYTEST_DIR, 'screen.html')));

  return { screen: hasScreen, phone: hasPhone };
}
