import { Router } from 'express';
import { getIgdbGame, getIgdbGames, searchIgdbGames } from '../services/igdb.js';
import { normalizeGame, normalizeGameDetail } from '../services/normalize-game.js';
import { DEVICE_FILTERS, STORE_FILTERS } from '../services/discovery-filters.js';
import { areKnownGenreIds, parseGenreIds, positiveInteger } from './game-query.js';

const gamesRouter = Router();
const QUERY_KEYS = new Set(['genres', 'limit', 'after', 'sort', 'store', 'device', 'q', 'offset']);
const MAX_SEARCH_LENGTH = 120;
const MAX_OFFSET = 2_147_483_647;

function parseSearchTerm(value) {
  if (typeof value !== 'string') return null;
  const term = value.trim();
  if (!term || term.length > MAX_SEARCH_LENGTH || /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(term)) return null;
  return term;
}

function parseQuery(query) {
  if (Object.keys(query).some((key) => !QUERY_KEYS.has(key))) return null;
  const limit = query.limit === undefined ? 20 : positiveInteger(query.limit, 50);
  const after = query.after === undefined ? null : positiveInteger(query.after);
  const store = query.store ?? null;
  const device = query.device ?? null;
  const searching = query.q !== undefined;
  const term = searching ? parseSearchTerm(query.q) : null;
  const offset = query.offset === undefined || query.offset === '0' ? 0 : positiveInteger(query.offset, MAX_OFFSET);
  const filtered = store !== null || device !== null || query.genres !== undefined || after !== null;
  const sort = query.sort ?? (searching ? 'relevance' : filtered ? 'id' : 'popular');
  if (!limit || (query.after !== undefined && !after)) return null;
  if (searching) {
    if (!term || offset === null || sort !== 'relevance' || after !== null || store !== null || device !== null) return null;
  } else {
    if (query.offset !== undefined || !['id', 'popular'].includes(sort) || (sort === 'popular' && filtered)) return null;
    if ((store !== null && !STORE_FILTERS.has(store)) || (device !== null && !DEVICE_FILTERS.has(device))) return null;
    if (store !== null && device !== null) return null;
  }

  const genres = parseGenreIds(query.genres);
  if (!genres) return null;
  return { genres, after, limit, sort, store, device, term, offset };
}

function badQuery(response, message) {
  return response.status(400).json({ error: { code: 'INVALID_GAME_QUERY', message } });
}

gamesRouter.get('/', async (request, response) => {
  const query = parseQuery(request.query);
  if (!query) {
    return badQuery(response, '검색에는 q(앞뒤 공백 제거 후 1~120자), genres, limit, offset(0 이상의 정수)을 사용할 수 있습니다. 일반 탐색에는 genres, limit(1~50), after(양의 게임 ID), sort, store 또는 device를 사용하세요.');
  }

  if (!await areKnownGenreIds(query.genres)) {
    return badQuery(response, '존재하는 IGDB 장르 ID를 사용하세요.');
  }

  if (query.term !== null) {
    const { records, nextOffset } = await searchIgdbGames(query);
    const games = records.map(normalizeGame);
    return response.json({
      count: games.length,
      games,
      pagination: { limit: query.limit, hasMore: nextOffset !== null, nextCursor: null, offset: query.offset, nextOffset },
    });
  }

  const paginated = query.sort === 'id';
  const records = await getIgdbGames({ ...query, limit: query.limit + Number(paginated) });
  const games = records.slice(0, query.limit).map(normalizeGame);
  const hasMore = paginated && records.length > query.limit;
  response.json({
    count: games.length,
    games,
    pagination: { limit: query.limit, hasMore, nextCursor: hasMore ? games.at(-1).id : null },
  });
});

gamesRouter.get('/:id', async (request, response) => {
  const id = positiveInteger(request.params.id);
  if (id === null) {
    return response.status(400).json({ error: { code: 'INVALID_GAME_ID', message: '올바른 게임 ID를 입력해 주세요.' } });
  }

  const game = await getIgdbGame(id);
  if (!game) {
    return response.status(404).json({ error: { code: 'GAME_NOT_FOUND', message: '해당 게임을 찾을 수 없습니다.' } });
  }
  return response.json({ game: normalizeGameDetail(game) });
});

export default gamesRouter;
