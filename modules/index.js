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
import abacusConfig from './abacus/config.json' with { type: 'json' };
import abacusServer from './abacus/server.js';
import codexConfig from './codex/config.json' with { type: 'json' };
import codexServer from './codex/server.js';
import gearsConfig from './gears/config.json' with { type: 'json' };
import gearsServer from './gears/server.js';
import dronesConfig from './drones/config.json' with { type: 'json' };
import dronesServer from './drones/server.js';
import hologramsConfig from './holograms/config.json' with { type: 'json' };
import hologramsServer from './holograms/server.js';
import melodyConfig from './melody/config.json' with { type: 'json' };
import melodyServer from './melody/server.js';
import pigmentsConfig from './pigments/config.json' with { type: 'json' };
import pigmentsServer from './pigments/server.js';
import pharmacyConfig from './pharmacy/config.json' with { type: 'json' };
import pharmacyServer from './pharmacy/server.js';
import telegramConfig from './telegram/config.json' with { type: 'json' };
import telegramServer from './telegram/server.js';
import overrideConfig from './override/config.json' with { type: 'json' };
import overrideServer from './override/server.js';
import vaultConfig from './vault/config.json' with { type: 'json' };
import vaultServer from './vault/server.js';

/**
 * L'ordre compte : en mode histoire (serveur), les énigmes se jouent dans cet ordre à
 * l'intérieur de chaque époque. Le télégramme n'a pas d'époque : il n'est plus joué en mode
 * histoire, mais reste ici pour les tests du serveur de Basma.
 * @type {Array<{ config: import('@unlockers/shared/types.js').ModuleConfig, server: import('@unlockers/shared/types.js').ModuleDefinition }>}
 */
export const modules = [
  { config: pharmacyConfig, server: pharmacyServer }, // Shanghai, pharmacie (Alan)
  { config: autopsyConfig, server: autopsyServer }, // Shanghai, autopsie (Alan)
  { config: abacusConfig, server: abacusServer }, // Shanghai, boulier (Alan)
  { config: codexConfig, server: codexServer }, // Florence, codex miroir (Alan)
  { config: pigmentsConfig, server: pigmentsServer }, // Florence, pigments (Alan)
  { config: gearsConfig, server: gearsServer }, // Florence, engrenages (Alan)
  { config: dronesConfig, server: dronesServer }, // Néo-Paris, drones (Alan)
  { config: melodyConfig, server: melodyServer }, // Néo-Paris, mélodie (Alan)
  { config: hologramsConfig, server: hologramsServer }, // Néo-Paris, hologrammes (Alan)
  { config: telegramConfig, server: telegramServer }, // sans époque, hors mode histoire (Basma)
  { config: overrideConfig, server: overrideServer }, // Final, ordres croisés (Alan)
  // Deux finals possibles : le serveur en tire un au hasard (à trancher avec Basma).
  { config: vaultConfig, server: vaultServer }, // module final (les 3)
];
