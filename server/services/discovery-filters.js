// IDs are from IGDB's website_types, external_game_sources and platforms catalogs.
export const STORE_FILTERS = new Map([
  ['steam', { websiteType: 13, externalSource: 1 }],
  ['epic', { websiteType: 16, externalSource: 26 }],
  ['gog', { websiteType: 17, externalSource: 5 }],
  ['ubisoft', { websitePrefix: 'https://store.ubisoft.com/' }],
]);

export const DEVICE_FILTERS = new Map([
  ['pc', { label: 'PC', ids: [3, 6, 13, 14] }],
  ['playstation', { label: 'PlayStation', ids: [7, 8, 9, 38, 46, 48, 165, 167, 390] }],
  ['xbox', { label: 'Xbox', ids: [11, 12, 49, 169] }],
  ['switch', { label: 'Nintendo Switch', ids: [130] }],
  ['mobile', { label: 'Mobile', ids: [34, 39, 55, 73, 74, 405, 417] }],
]);

const DEVICE_LABELS = new Map([
  ...[...DEVICE_FILTERS.values()].flatMap(({ label, ids }) => ids.map((id) => [id, label])),
  ...[4, 5, 18, 19, 20, 21, 22, 24, 33, 37, 41, 47, 51, 58, 87, 99, 131, 137, 159, 166, 306, 307, 416, 510]
    .map((id) => [id, 'Nintendo']),
  [508, 'Nintendo Switch 2'],
]);

export function getDeviceLabel(id) {
  return DEVICE_LABELS.get(id) ?? '기타';
}

function slugKey(value) {
  return value.normalize('NFKD').toLowerCase().replace(/[^a-z\d]/g, '');
}

export function getUbisoftProductUrl(game) {
  if (typeof game.slug !== 'string') return null;
  const key = slugKey(game.slug);
  if (!key) return null;

  for (const { url } of game.websites ?? []) {
    if (typeof url !== 'string' || !url.startsWith(STORE_FILTERS.get('ubisoft').websitePrefix)) continue;
    try {
      const product = new URL(url);
      const [, slug] = product.pathname.match(/^\/[a-z-]{2,8}\/([^/]+)\/[a-f\d]{24}\.html$/i) ?? [];
      if (slug && slugKey(decodeURIComponent(slug)) === key) return product.href;
    } catch {
      // Ignore a malformed website URL or path.
    }
  }
  return null;
}
