// @ts-check
/**
 * Registre des modules de jeu.
 *
 * Ajouter un module = créer son dossier `modules/<module-id>/` puis l'ajouter ici.
 * Le format d'un module (config.json + server.js) est défini par Alan et Basma (S0),
 * voir `ModuleDefinition` dans `@unlockers/shared/types.js`.
 *
 * ⚠️ Ce fichier n'importe que la partie serveur : il ne doit jamais être embarqué côté client.
 */
import autopsyConfig from './autopsy/config.json' with { type: 'json' };
import autopsyServer from './autopsy/server.js';
import pharmacyConfig from './pharmacy/config.json' with { type: 'json' };
import pharmacyServer from './pharmacy/server.js';
import telegramConfig from './telegram/config.json' with { type: 'json' };
import telegramServer from './telegram/server.js';
import vaultConfig from './vault/config.json' with { type: 'json' };
import vaultServer from './vault/server.js';

/** @type {Array<{ config: import('@unlockers/shared/types.js').ModuleConfig, server: import('@unlockers/shared/types.js').ModuleDefinition }>} */
export const modules = [
  { config: pharmacyConfig, server: pharmacyServer }, // module 2 (Alan)
  { config: autopsyConfig, server: autopsyServer }, // Shanghai, autopsie (Alan)
  { config: telegramConfig, server: telegramServer }, // module 3 (Basma)
  { config: vaultConfig, server: vaultServer }, // module final (les 3)
];
