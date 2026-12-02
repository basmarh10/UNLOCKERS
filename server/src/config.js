// @ts-check
/**
 * Configuration lue dans les variables d'environnement (modèle : `.env.example`).
 */
import { DEFAULT_RULES } from '@unlockers/shared';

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
    },
  };
}
