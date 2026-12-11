// @ts-check
/**
 * Configuration lue dans les variables d'environnement (modèle : `.env.example`).
 */
import { DEFAULT_RULES } from '@unlockers/shared';
import { STORY_EPOCHS } from './game/moduleLoader.js';

/**
 * @param {NodeJS.ProcessEnv} [env]
 */
export function loadConfig(env = process.env) {
  const port = Number(env.PORT ?? 3000);
  return {
    port,
    /** Fichier SQLite ; relatif au dossier depuis lequel le serveur est lancé. */
    dbFile: env.DB_FILE ?? './data/unlockers.db',
    /**
     * Base des liens pour rejoindre (`<publicUrl>/play?code=XXXX`) et du QR code.
     * Sur Render, `RENDER_EXTERNAL_URL` est fourni automatiquement (https://<service>.onrender.com).
     */
    publicUrl: (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || `http://localhost:${port}`).replace(
      /\/+$/,
      '',
    ),
    /** Servir les builds de l'écran (`/`) et du téléphone (`/play`) : oui sauf SERVE_STATIC=false. */
    serveStatic: env.SERVE_STATIC !== 'false',
    rules: {
      ...DEFAULT_RULES,
      durationSeconds: Number(env.GAME_DURATION ?? DEFAULT_RULES.durationSeconds),
      maxErrors: Number(env.MAX_ERRORS ?? DEFAULT_RULES.maxErrors),
      reconnectGraceMs: Number(env.RECONNECT_GRACE_MS ?? DEFAULT_RULES.reconnectGraceMs),
      /** Mode histoire (énigmes dans l'ordre des époques) : secondes par énigme, 0 = désactivé. */
      moduleSeconds: parseModuleSeconds(env.MODULE_DURATION),
      /** Époques jouées en mode histoire, séparées par des virgules (toutes si vide). */
      epochs: parseEpochs(env.GAME_EPOCHS),
    },
  };
}

/**
 * MODULE_DURATION : entier de 0 à 3600 (0 = mode d'origine). Une valeur invalide arrête le
 * serveur au démarrage plutôt que de lancer une démo avec un chrono qui n'expire jamais.
 * @param {string | undefined} raw
 */
export function parseModuleSeconds(raw) {
  if (raw === undefined || raw.trim() === '') return 240;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > 3600)
    throw new Error(`MODULE_DURATION invalide : « ${raw} » (entier de 0 à 3600 attendu)`);
  return value;
}

/**
 * GAME_EPOCHS : liste d'époques connues séparées par des virgules. Une faute de frappe
 * (« florance-1503 ») arrête le serveur : sinon la partie s'ouvrirait directement au coffre.
 * @param {string | undefined} raw
 * @returns {string[] | null}
 */
export function parseEpochs(raw) {
  const epochs = (raw ?? '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);
  if (epochs.length === 0) return null;
  const unknown = epochs.filter((e) => !STORY_EPOCHS.includes(e));
  if (unknown.length > 0)
    throw new Error(
      `GAME_EPOCHS invalide : ${unknown.join(', ')} (époques connues : ${STORY_EPOCHS.join(', ')})`,
    );
  return epochs;
}
