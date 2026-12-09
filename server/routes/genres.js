import { Router } from 'express';
import { getIgdbGenres } from '../services/igdb.js';

const genresRouter = Router();
const KOREAN_NAMES = new Map([
  ['Point-and-click', '포인트 앤 클릭'], ['Fighting', '격투'], ['Shooter', '슈팅'],
  ['Music', '음악'], ['Platform', '플랫포머'], ['Puzzle', '퍼즐'], ['Racing', '레이싱'],
  ['Real Time Strategy (RTS)', '실시간 전략 (RTS)'], ['Role-playing (RPG)', 'RPG'],
  ['Simulator', '시뮬레이션'], ['Sport', '스포츠'], ['Strategy', '전략'],
  ['Turn-based strategy (TBS)', '턴제 전략 (TBS)'], ['Tactical', '전술'],
  ["Hack and slash/Beat 'em up", '핵 앤 슬래시'], ['Quiz/Trivia', '퀴즈'], ['Pinball', '핀볼'],
  ['Adventure', '어드벤처'], ['Indie', '인디'], ['Arcade', '아케이드'],
  ['Visual Novel', '비주얼 노벨'], ['Card & Board Game', '카드·보드게임'],
]);

genresRouter.get('/', async (_request, response) => {
  const genres = (await getIgdbGenres()).map(({ id, name }) => ({
    id,
    name,
    label: KOREAN_NAMES.get(name) ?? name,
  }));
  response.json({ count: genres.length, genres });
});

export default genresRouter;
