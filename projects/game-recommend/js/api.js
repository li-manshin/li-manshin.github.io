import { apiUrl, staticDemo } from '../../../api-client.js';

const forcedPreview = new URLSearchParams(window.location.search).get('preview') === 'static';
export const staticPreview = staticDemo || forcedPreview;

export function gamacUrl(path) {
  const url = new URL(path, window.location.href);
  if (forcedPreview) url.searchParams.set('preview', 'static');
  return url;
}

export function gameDetailUrl(id) {
  const url = gamacUrl('./detail.html');
  url.searchParams.set('id', String(id));
  return url;
}

async function getJson(path, signal) {
  const response = await fetch(apiUrl(path), { signal });

  if (!response.ok) {
    const error = new Error(`Request failed: HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export async function getGames({ sort = 'popular', genres = [], after = null, q, offset = 0, store, device, signal } = {}) {
  if (staticPreview) {
    if (q !== undefined) throw new Error('게임 검색에는 서버 연결이 필요합니다.');
    const { getPreviewGames } = await import('./demo-data.js');
    return getPreviewGames({ sort, genres, after, store, device, signal });
  }

  const query = q === undefined ? new URLSearchParams({ sort }) : new URLSearchParams({ q, offset });
  if (genres.length) query.set('genres', genres.join(','));
  if (after !== null) query.set('after', String(after));
  if (store) query.set('store', store);
  if (device) query.set('device', device);
  const data = await getJson(`/api/games?${query}`, signal);
  const next = q === undefined ? data.pagination?.nextCursor : data.pagination?.nextOffset;
  const position = q === undefined ? after : offset;
  if (!Array.isArray(data.games) || typeof data.pagination?.hasMore !== 'boolean'
    || (data.pagination.hasMore && (!Number.isInteger(next) || next <= position))) {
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

export async function getGameDetails(id) {
  if (staticPreview) {
    const { getPreviewGame } = await import('./demo-data.js');
    return getPreviewGame(id);
  }

  const { game } = await getJson(`/api/games/${id}`);
  if (game?.id !== id || typeof game.title !== 'string') throw new Error('게임 상세 응답 형식이 올바르지 않습니다.');
  return game;
}

export async function getChart(type, signal) {
  if (staticPreview) {
    const { getPreviewChart } = await import('./demo-data.js');
    return getPreviewChart(type, signal);
  }

  const chart = await getJson(`/api/charts?${new URLSearchParams({ type })}`, signal);
  if (chart.type !== type || !Array.isArray(chart.games) || chart.count !== chart.games.length) {
    throw new Error('인기 차트 응답 형식이 올바르지 않습니다.');
  }
  return chart;
}

export async function getRandomRecommendation({ genres, device, previousId, signal }) {
  if (staticPreview) {
    const { getPreviewRecommendation } = await import('./demo-data.js');
    return getPreviewRecommendation({ genres, device, previousId, signal });
  }
  const query = new URLSearchParams();
  if (genres.length) query.set('genres', genres.join(','));
  if (device) query.set('device', device);
  if (previousId !== null) query.set('previousId', String(previousId));
  const data = await getJson(`/api/recommendations/random?${query}`, signal);
  if (!Number.isInteger(data.scope?.candidateCount) || (data.game !== null && !Number.isInteger(data.game?.id))) {
    throw new Error('랜덤 추천 응답 형식이 올바르지 않습니다.');
  }
  return data;
}
