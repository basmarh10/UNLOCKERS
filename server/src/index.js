// @ts-check
/**
 * Point d'entrée du serveur : lit la configuration, ouvre la base SQLite, démarre
 * Express + Socket.IO sur un seul port (API `/api/*` et `/socket.io`).
 */
import { loadConfig } from './config.js';
import { createServer } from './app.js';
import { openDatabase } from './db/client.js';
import { createSqliteStore } from './db/sqliteStore.js';
import { DEFAULT_STATIC_DIRS } from './static.js';

const config = loadConfig();
const database = openDatabase(config.dbFile);
const server = createServer({
  publicUrl: config.publicUrl,
  rules: config.rules,
  store: createSqliteStore(database.db, config.rules),
  staticDirs: config.serveStatic ? DEFAULT_STATIC_DIRS : false,
});

server.httpServer.listen(config.port, () => {
  console.log(`[server] Prêt sur http://localhost:${config.port}`);
  console.log(
    `[server] API : /api/health · Liens pour rejoindre : ${config.publicUrl}/play?code=…`,
  );
  console.log(`[server] Base SQLite : ${config.dbFile}`);
  const { screen, phone } = server.served;
  console.log(
    `[server] Fronts servis : écran ${screen ? '/' : '(pas de build)'} · téléphone ${phone ? '/play' : '(pas de build)'}`,
  );
});

/** Arrêt propre (Ctrl+C, redémarrage de node --watch, hébergeur). */
async function shutdown() {
  await server.close();
  database.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
