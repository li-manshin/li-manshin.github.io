import { Router } from 'express';
import { getIgdbGames, getIgdbGenres } from '../services/igdb.js';
import { normalizeGame } from '../services/normalize-game.js';
import { DEVICE_FILTERS, STORE_FILTERS } from '../services/discovery-filters.js';

const gamesRouter = Router();
const QUERY_KEYS = new Set(['genres', 'limit', 'after', 'sort', 'store', 'device']);

function positiveInteger(value, max = 2_147_483_647) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value)) return null;
  const number = Number(value);
  return number <= max ? number : null;
}

function parseQuery(query) {
  if (Object.keys(query).some((key) => !QUERY_KEYS.has(key))) return null;
  const limit = query.limit === undefined ? 20 : positiveInteger(query.limit, 50);
  const after = query.after === undefined ? null : positiveInteger(query.after);
  const store = query.store ?? null;
  const device = query.device ?? null;
  const filtered = store !== null || device !== null || query.genres !== undefined || after !== null;
  const sort = query.sort ?? (filtered ? 'id' : 'popular');
  if (!limit || (query.after !== undefined && !after) || !['id', 'popular'].includes(sort)) return null;
  if (sort === 'popular' && filtered) return null;
  if ((store !== null && !STORE_FILTERS.has(store)) || (device !== null && !DEVICE_FILTERS.has(device))) return null;
  if (store !== null && device !== null) return null;

  let genres = [];
  if (query.genres !== undefined) {
    if (typeof query.genres !== 'string' || query.genres.length > 549) return null;
    const ids = query.genres.split(',').map((value) => positiveInteger(value));
    if (ids.length > 50 || ids.includes(null)) return null;
    genres = [...new Set(ids)].sort((a, b) => a - b);
  }
  return { genres, after, limit, sort, store, device };
}

function badQuery(response, message) {
  return response.status(400).json({ error: { code: 'INVALID_GAME_QUERY', message } });
}

gamesRouter.get('/', async (request, response) => {
  const query = parseQuery(request.query);
  if (!query) {
    return badQuery(response, 'genres는 쉼표로 구분한 장르 ID, limit은 1~50, after는 양의 게임 ID를 사용하세요. store와 device 중 지원되는 한 가지를 선택할 수 있으며, 필터와 커서는 id 정렬에서 사용할 수 있습니다.');
  }

  if (query.genres.length) {
    const known = new Set((await getIgdbGenres()).map(({ id }) => id));
    if (query.genres.some((id) => !known.has(id))) {
      return badQuery(response, '존재하는 IGDB 장르 ID를 사용하세요.');
    }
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

export default gamesRouter;
