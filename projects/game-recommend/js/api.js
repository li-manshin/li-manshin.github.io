const staticPreview = window.location.hostname === 'li-manshin.github.io'
  || new URLSearchParams(window.location.search).get('preview') === 'static';
if (staticPreview) document.querySelector('#demo-note').hidden = false;

async function getJson(path, signal) {
  const response = await fetch(path, { signal });

  if (!response.ok) {
    const error = new Error(`Request failed: HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export async function getGames({ sort = 'popular', genres = [], after = null, store, device, signal } = {}) {
  if (staticPreview) {
    const { getPreviewGames } = await import('./demo-data.js');
    return getPreviewGames({ sort, genres, after, store, device, signal });
  }

  const query = new URLSearchParams({ sort });
  if (genres.length) query.set('genres', genres.join(','));
  if (after !== null) query.set('after', String(after));
  if (store) query.set('store', store);
  if (device) query.set('device', device);
  const data = await getJson(`/api/games?${query}`, signal);
  if (!Array.isArray(data.games) || typeof data.pagination?.hasMore !== 'boolean'
    || (data.pagination.hasMore && !Number.isInteger(data.pagination.nextCursor))) {
    throw new Error('게임 목록 형식이 올바르지 않습니다.');
  }

  return data;
}

export async function getGenres() {
  if (staticPreview) {
    const { getPreviewGenres } = await import('./demo-data.js');
    return getPreviewGenres();
  }

  const { genres } = await getJson('/api/genres');
  if (!Array.isArray(genres)) throw new Error('장르 목록 형식이 올바르지 않습니다.');
  return genres;
}
