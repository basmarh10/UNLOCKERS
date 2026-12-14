// @ts-check

export const EPOCH_THEMES = {
  'shanghai-1941': { bg: [0x14201d, 0x070b0a], accent: 0xc9a24a, accentCss: '#c9a24a' },
  'florence-1503': { bg: [0x2e2118, 0x16100b], accent: 0xd08a4f, accentCss: '#d08a4f' },
  'neo-paris-2087': { bg: [0x161d33, 0x070a14], accent: 0x3ef0ff, accentCss: '#3ef0ff' },
};

/** @param {string | null} [epoch] */
export function themeFor(epoch) {
  const key = /** @type {keyof typeof EPOCH_THEMES} */ (epoch);
  return Object.hasOwn(EPOCH_THEMES, key) ? EPOCH_THEMES[key] : EPOCH_THEMES['shanghai-1941'];
}
