// @ts-check
/**
 * Fichiers statiques en production : un seul serveur sert tout (docs/PLAN.md, Architecture).
 *
 *   /        → build de l'écran commun   (screen/dist)
 *   /play    → build de la page téléphone (phone/dist, Vite avec `base: '/play/'`)
 *   /api/*   → API REST (routes déclarées avant)
 *   /socket.io → Socket.IO (intercepté par le serveur HTTP avant Express)
 *
 * Un dossier absent (front pas encore buildé) est simplement ignoré : `/` affiche alors une
 * page d'attente, pour que le déploiement marche avant la fin de l'écran et du téléphone.
 */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { PLAY_PATH } from '@unlockers/shared';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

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
  router.use(express.static(dir, { index: 'index.html', maxAge: '1h' }));
  // Toute autre URL sans extension → index.html (routes côté client, ?code=XXXX…)
  router.use((req, res, next) => {
    if (req.method !== 'GET' || /\.[a-z0-9]+$/i.test(req.path)) return next();
    res.sendFile(join(dir, 'index.html'));
  });
  return router;
}

/** Page affichée à `/` tant que l'écran commun n'est pas buildé. */
const WAITING_PAGE = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>UNLOCKERS</title></head>
<body style="font-family:system-ui,sans-serif;background:#0b0f19;color:#e8ecf4;display:grid;place-items:center;min-height:100vh;margin:0">
<main style="text-align:center;padding:16px"><h1>UNLOCKERS</h1>
<p>Le serveur tourne. L'écran commun n'est pas encore buildé (<code>screen/dist</code>).</p>
<p><a style="color:#3EF0FF" href="/api/health">/api/health</a></p></main></body></html>`;

/**
 * Branche les fronts buildés sur l'application Express.
 * @param {import('express').Express} app
 * @param {{ screen?: string | null, phone?: string | null }} [dirs]
 * @returns {{ screen: boolean, phone: boolean }} ce qui est servi
 */
export function mountStatic(app, dirs = DEFAULT_STATIC_DIRS) {
  const hasPhone = Boolean(dirs.phone && existsSync(join(dirs.phone, 'index.html')));
  const hasScreen = Boolean(dirs.screen && existsSync(join(dirs.screen, 'index.html')));

  if (hasPhone) app.use(PLAY_PATH, spa(/** @type {string} */ (dirs.phone)));
  if (hasScreen) app.use('/', spa(/** @type {string} */ (dirs.screen)));
  else app.get('/', (_req, res) => res.type('html').send(WAITING_PAGE));

  return { screen: hasScreen, phone: hasPhone };
}
