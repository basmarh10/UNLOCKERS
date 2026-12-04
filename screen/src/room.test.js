// Salle de l'écran : reprise par ?code=, sinon création par POST /api/games, sinon mock.
import { describe, expect, it, vi } from 'vitest';
import { resolveRoom, MOCK_ROOM_CODE } from './room.js';

const ORIGIN = 'http://localhost:5173';

/** Faux `fetch` qui répond `body` avec le statut `status`. */
const fakeFetch = (status, body) =>
  vi.fn(async () => ({ ok: status >= 200 && status < 300, status, json: async () => body }));

describe('resolveRoom', () => {
  it('?code= dans l’URL : reprend cette salle sans en créer une', async () => {
    const fetch = fakeFetch(201, {});
    const room = await resolveRoom({ search: '?code=abcd', origin: ORIGIN, fetch });
    expect(room).toEqual({ code: 'ABCD', joinUrl: `${ORIGIN}/play?code=ABCD`, created: false });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sans code : crée la partie par POST /api/games', async () => {
    const fetch = fakeFetch(201, { code: 'XKCD', joinUrl: 'https://u.example/play?code=XKCD' });
    const room = await resolveRoom({ search: '', origin: ORIGIN, fetch });
    expect(fetch).toHaveBeenCalledWith('/api/games', { method: 'POST' });
    expect(room).toEqual({
      code: 'XKCD',
      joinUrl: 'https://u.example/play?code=XKCD',
      created: true,
    });
  });

  it('API injoignable : retombe sur la salle TEST du mock', async () => {
    const fetch = vi.fn(async () => {
      throw new Error('réseau');
    });
    const room = await resolveRoom({ search: '', origin: ORIGIN, fetch });
    expect(room.code).toBe(MOCK_ROOM_CODE);
    expect(room.created).toBe(false);
  });

  it('API en erreur (500) : retombe aussi sur TEST', async () => {
    const room = await resolveRoom({ search: '', origin: ORIGIN, fetch: fakeFetch(500, {}) });
    expect(room.code).toBe(MOCK_ROOM_CODE);
  });
});
