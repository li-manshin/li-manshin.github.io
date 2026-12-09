import { CHART_LIMIT, getChartRule } from './chart-rules.js';

const PAGE_SIZE = 20;
let snapshot;

function loadSnapshot() {
  snapshot ??= fetch(new URL('../assets/demo-games.json', import.meta.url))
    .then((response) => {
      if (!response.ok) throw new Error(`Demo data request failed: HTTP ${response.status}`);
      return response.json();
    })
    .catch((error) => {
      snapshot = undefined;
      throw error;
    });
  return snapshot;
}

export async function getPreviewGames({ sort, genres, after, store, device, signal }) {
  const data = await loadSnapshot();
  signal?.throwIfAborted();

  const matches = sort === 'popular'
    ? data.featured.map((id) => data.games.find((game) => game.id === id))
    : data.games.filter((game) => (
      (after === null || game.id > after)
      && (!store || game.demoStores.includes(store))
      && (!device || game.demoDevices.includes(device))
      && (!genres.length || game.genres.some(({ id }) => genres.includes(id)))
    ));
  const games = matches.slice(0, PAGE_SIZE);
  const hasMore = sort !== 'popular' && matches.length > PAGE_SIZE;
  return { count: games.length, games, pagination: { limit: PAGE_SIZE, hasMore, nextCursor: hasMore ? games.at(-1).id : null } };
}

export async function getPreviewGenres() {
  const { genres } = await loadSnapshot();
  return genres;
}

export async function getPreviewGame(id) {
  const { games } = await loadSnapshot();
  return games.find((game) => game.id === id) ?? null;
}

export async function getPreviewChart(type, signal) {
  const data = await loadSnapshot();
  signal?.throwIfAborted();
  const rule = getChartRule(type);
  const now = Date.now();
  const from = now - (rule.releaseWindowDays ?? 0) * 86_400_000;
  const candidates = [...new Map(data.games.map((game) => [game.id, game])).values()].map((game) => {
    const rating = game.ratings?.total;
    return {
      game,
      count: rating?.count,
      metric: rule.metric === 'total_rating' ? rating?.score : rating?.count,
      release: Date.parse(game.firstReleaseDate),
    };
  }).filter(({ count, metric, release }) => Number.isInteger(count) && Number.isFinite(metric)
    && (!rule.releaseWindowDays || Number.isFinite(release)));

  const games = candidates.filter(({ count, release }) => count >= rule.minRatingCount
    && (!rule.releaseWindowDays || (release >= from && release <= now)))
    .sort((a, b) => b.metric - a.metric || a.game.id - b.game.id)
    .slice(0, CHART_LIMIT)
    .map(({ game }, index) => ({ ...game, rank: index + 1 }));
  return {
    type,
    games,
    count: games.length,
    unavailable: candidates.length === 0,
    fetchedAt: Number.isFinite(Date.parse(data.fetchedAt)) ? data.fetchedAt : null,
  };
}

export async function getPreviewRecommendation({ genres, device, previousId, signal }) {
  const data = await loadSnapshot();
  signal?.throwIfAborted();
  const now = Date.now();
  const candidates = [...new Map(data.games.map((game) => [game.id, game])).values()].filter((game) => {
    const count = game.ratings?.total?.count;
    const release = Date.parse(game.firstReleaseDate);
    return Number.isInteger(game.id) && game.id > 0 && game.title?.trim() && /^https?:\/\//i.test(game.coverUrl ?? '')
      && (!Number.isInteger(count) || count >= 10) && (!Number.isFinite(release) || release <= now)
      && (!device || game.demoDevices.includes(device))
      && (!genres.length || game.genres.some(({ id }) => genres.includes(id)));
  });
  const pool = candidates.length > 1 ? candidates.filter(({ id }) => id !== previousId) : candidates;
  const game = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  return {
    game,
    conditions: { genres, device },
    scope: { source: 'snapshot', candidateCount: candidates.length },
    fetchedAt: Number.isFinite(Date.parse(data.fetchedAt)) ? data.fetchedAt : null,
    repeatReason: game?.id === previousId ? 'only-candidate' : null,
  };
}
