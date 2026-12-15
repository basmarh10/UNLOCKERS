// Déploiement : fichiers statiques servis par le serveur unique, config Render (tâche Notion #49).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createServer } from '../src/app.js';
import { loadConfig } from '../src/config.js';

describe('production : un seul serveur sert l’écran, le téléphone et l’API', () => {
  let dir;
  let server;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'unlockers-static-'));
    for (const [name, title] of [
      ['screen', 'ECRAN'],
      ['phone', 'TELEPHONE'],
    ]) {
      mkdirSync(join(dir, name, 'assets'), { recursive: true });
      writeFileSync(join(dir, name, 'index.html'), `<!doctype html><title>${title}</title>`);
      writeFileSync(join(dir, name, 'assets', 'app.js'), `console.log('${title}')`);
    }
    server = createServer({
      staticDirs: { screen: join(dir, 'screen'), phone: join(dir, 'phone') },
    });
  });
  afterAll(async () => {
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('indique ce qui est servi', () => {
    expect(server.served).toEqual({ screen: true, phone: true });
  });

  it('/ → écran commun, avec ses fichiers', async () => {
    expect((await request(server.app).get('/')).text).toContain('ECRAN');
    const asset = await request(server.app).get('/assets/app.js');
    expect(asset.status).toBe(200);
    expect(asset.text).toContain('ECRAN');
  });

  it('/play?code=XXXX → page téléphone (lien du QR code), avec ses fichiers', async () => {
    // /play → /play/ en gardant le code (chemins relatifs des fichiers du build corrects)
    const redirect = await request(server.app).get('/play?code=AB2C');
    expect(redirect.status).toBe(301);
    expect(redirect.headers.location).toBe('/play/?code=AB2C');
    const page = await request(server.app).get('/play/?code=AB2C');
    expect(page.status).toBe(200);
    expect(page.text).toContain('TELEPHONE');
    expect((await request(server.app).get('/play/')).text).toContain('TELEPHONE');
    expect((await request(server.app).get('/play/assets/app.js')).text).toContain('TELEPHONE');
  });

  it('cache : la page est toujours revalidée, les fichiers du build gardés longtemps', async () => {
    for (const url of ['/', '/play/?code=AB2C', '/fin', '/index.html']) {
      expect((await request(server.app).get(url)).headers['cache-control']).toBe('no-cache');
    }
    const asset = await request(server.app).get('/assets/app.js');
    expect(asset.headers['cache-control']).toContain('immutable');
  });

  it('les routes inconnues sans extension renvoient la page (routes côté client)', async () => {
    expect((await request(server.app).get('/play/lobby')).text).toContain('TELEPHONE');
    expect((await request(server.app).get('/fin')).text).toContain('ECRAN');
  });

  it('un fichier manquant reste un 404, l’API reste en JSON', async () => {
    expect((await request(server.app).get('/assets/absent.js')).status).toBe(404);
    expect((await request(server.app).get('/api/health')).body.status).toBe('ok');
    const unknown = await request(server.app).get('/api/nope');
    expect(unknown.status).toBe(404);
    expect(unknown.body.code).toBe('NOT_FOUND');
  });
});

describe('production : fronts pas encore buildés → client de test', () => {
  it('/ → écran de test, /play → téléphone de test, contrat partagé servi, modules jamais', async () => {
    const server = createServer({ staticDirs: { screen: '/nulle/part', phone: '/nulle/part' } });
    expect(server.served).toEqual({ screen: false, phone: false });
    const home = await request(server.app).get('/');
    expect(home.status).toBe(200);
    expect(home.text).toContain('/playtest/screen.js');
    const play = await request(server.app).get('/play?code=AB2C');
    expect(play.status).toBe(200);
    expect(play.text).toContain('/playtest/play.js');
    expect((await request(server.app).get('/playtest/common.js')).status).toBe(200);
    const events = await request(server.app).get('/playtest/shared/events.js');
    expect(events.status).toBe(200);
    expect(events.text).toContain('screen:join');
    // Les solutions des modules ne sont jamais servies
    expect((await request(server.app).get('/playtest/modules/override/server.js')).status).toBe(
      404,
    );
    expect((await request(server.app).get('/modules/override/server.js')).status).toBe(404);
    await server.close();
  });

  it('téléphone buildé avec dev.html mais pas d’écran : / sert l’écran de test d’Alan', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'unlockers-devscreen-'));
    mkdirSync(join(dir, 'phone'));
    writeFileSync(join(dir, 'phone', 'index.html'), '<title>TELEPHONE</title>');
    writeFileSync(join(dir, 'phone', 'dev.html'), '<title>ECRAN 1941</title>');
    const server = createServer({ staticDirs: { screen: null, phone: join(dir, 'phone') } });
    expect((await request(server.app).get('/')).text).toContain('ECRAN 1941');
    expect((await request(server.app).get('/play/')).text).toContain('TELEPHONE');
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('sans staticDirs (dev, tests) : rien n’est servi hors API', async () => {
    const server = createServer();
    expect((await request(server.app).get('/')).status).toBe(404);
    await server.close();
  });
});

describe('config', () => {
  it('PUBLIC_URL d’abord, puis RENDER_EXTERNAL_URL, puis localhost', () => {
    expect(loadConfig({ PUBLIC_URL: 'https://a.test/' }).publicUrl).toBe('https://a.test');
    expect(loadConfig({ RENDER_EXTERNAL_URL: 'https://unlockers.onrender.com' }).publicUrl).toBe(
      'https://unlockers.onrender.com',
    );
    expect(loadConfig({ PORT: '4000' }).publicUrl).toBe('http://localhost:4000');
  });

  it('fichiers statiques servis par défaut, désactivables', () => {
    expect(loadConfig({}).serveStatic).toBe(true);
    expect(loadConfig({ SERVE_STATIC: 'false' }).serveStatic).toBe(false);
  });

  it('délai de reconnexion réglable (tests, démo)', () => {
    expect(loadConfig({}).rules.reconnectGraceMs).toBe(60_000);
    expect(loadConfig({ RECONNECT_GRACE_MS: '5000' }).rules.reconnectGraceMs).toBe(5000);
  });
});
