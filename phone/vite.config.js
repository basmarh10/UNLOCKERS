import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const BACKEND = 'http://localhost:3000';

/**
 * Page téléphone (Alan). En dev : http://<IP-du-PC>:5174, avec un proxy vers le serveur.
 * En production, Basma la sert sous /play (d'où la base du build).
 */
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/play/' : '/',
  build: {
    rollupOptions: {
      // dev.html (écran de test d'Alan) est livré aussi : en attendant l'écran de Sara,
      // le serveur le sert à la racine (/), voir server/src/static.js.
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        dev: fileURLToPath(new URL('dev.html', import.meta.url)),
      },
    },
  },
  server: {
    port: 5174,
    strictPort: true,
    host: true, // accessible depuis les téléphones du même Wi-Fi
    proxy: {
      '/api': BACKEND,
      '/socket.io': { target: BACKEND, ws: true },
    },
  },
  plugins: [
    {
      // Le lien du QR code est /play?code=XXXX : en dev, on le sert comme la page d'accueil.
      name: 'unlockers-play-path',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && /^\/play(\/|\?|$)/.test(req.url)) {
            req.url = req.url.replace(/^\/play\/?/, '/');
          }
          next();
        });
      },
    },
  ],
}));
