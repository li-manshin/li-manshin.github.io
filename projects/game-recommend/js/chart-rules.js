export const CHART_LIMIT = 20;
export const DEFAULT_CHART_TYPE = 'popular';

const rules = new Map([
  ['popular', {
    title: '역대 인기 게임',
    metric: 'total_rating_count',
    minRatingCount: 1,
    description: '평가가 1건 이상인 게임을 IGDB 종합 평가 건수가 많은 순으로 표시합니다.',
  }],
  ['top-rated', {
    title: '높은 평가를 받은 게임',
    metric: 'total_rating',
    minRatingCount: 100,
    description: '평가가 100건 이상인 게임을 IGDB 종합 평점이 높은 순으로 표시합니다.',
  }],
  ['recent', {
    title: '최근 출시 인기 게임',
    metric: 'total_rating_count',
    minRatingCount: 1,
    releaseWindowDays: 90,
    description: '조회 시각 기준 최근 90일 이내에 처음 출시되고 평가가 1건 이상인 게임을 IGDB 종합 평가 건수가 많은 순으로 표시합니다.',
  }],
]);

export function getChartRule(type) {
  return rules.get(type);
}
