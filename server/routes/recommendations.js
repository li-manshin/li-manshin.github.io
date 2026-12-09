import { Router } from 'express';
import { DEVICE_FILTERS } from '../services/discovery-filters.js';
import { getIgdbRandomGame } from '../services/igdb.js';
import { normalizeGame } from '../services/normalize-game.js';
import { areKnownGenreIds, parseGenreIds, positiveInteger } from './game-query.js';

const recommendationsRouter = Router();
const queryKeys = new Set(['genres', 'device', 'previousId']);

recommendationsRouter.get('/random', async (request, response) => {
  const query = request.query;
  const genres = parseGenreIds(query.genres);
  const device = query.device ?? null;
  const previousId = query.previousId === undefined ? null : positiveInteger(query.previousId);
  if (Object.keys(query).some((key) => !queryKeys.has(key)) || !genres
    || (device !== null && !DEVICE_FILTERS.has(device)) || (query.previousId !== undefined && previousId === null)
    || !await areKnownGenreIds(genres)) {
    return response.status(400).json({
      error: { code: 'INVALID_RECOMMENDATION_QUERY', message: '유효한 IGDB 장르 ID, 지원 기기, 이전 게임 ID를 사용하세요.' },
    });
  }

  response.set('Cache-Control', 'no-store');
  const { record, scope, fetchedAt, repeatReason } = await getIgdbRandomGame({ genres, device, previousId });
  return response.json({ game: record ? normalizeGame(record) : null, conditions: { genres, device }, scope, fetchedAt, repeatReason });
});

export default recommendationsRouter;
