// @ts-check
import { defineConfig } from 'vite';

/**
 * Config Vite de l'écran commun.
 *
 * En dev, l'écran tourne sur son propre serveur (port 5173) et proxifie l'API REST
 * et Socket.IO vers le serveur (ou le mock), qui écoute sur le port 3000.
 * Voir le tableau « Programme / Dev / Prod » de docs/PLAN.md.
 */
export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
      },
    },
  },
});
