import { Router } from 'express';
import { CHART_LIMIT, DEFAULT_CHART_TYPE, getChartRule } from '../../projects/game-recommend/js/chart-rules.js';
import { getIgdbChart } from '../services/igdb.js';
import { normalizeGame } from '../services/normalize-game.js';

const chartsRouter = Router();

chartsRouter.get('/', async (request, response) => {
  const type = request.query.type ?? DEFAULT_CHART_TYPE;
  const rule = getChartRule(type);
  if (!rule || Object.keys(request.query).some((key) => key !== 'type')) {
    return response.status(400).json({
      error: { code: 'INVALID_CHART_TYPE', message: 'type에는 popular, top-rated, recent 중 하나를 지정하세요.' },
    });
  }

  const { records, period, fetchedAt } = await getIgdbChart(type, rule);
  const games = records.map((record, index) => ({ ...normalizeGame(record), rank: index + 1 }));
  return response.json({
    type,
    criteria: { ...rule, direction: 'desc', tieBreak: 'id asc', limit: CHART_LIMIT, period },
    fetchedAt,
    count: games.length,
    games,
  });
});

export default chartsRouter;
