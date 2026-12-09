import { gamacUrl, gameDetailUrl, getChart, staticPreview } from './api.js';
import { CHART_LIMIT, DEFAULT_CHART_TYPE, getChartRule } from './chart-rules.js';
import { createGameImage, textElement, uniqueNames } from './game-card.js';

const tabs = [...document.querySelectorAll('[role="tab"]')];
const panel = document.querySelector('#chart-panel');
const criteria = document.querySelector('#chart-criteria');
const time = document.querySelector('#chart-time');
const status = document.querySelector('#chart-status');
const retry = document.querySelector('#chart-retry');
const list = document.querySelector('#chart-games');
const quantity = new Intl.NumberFormat('ko-KR');
const rating = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const lookupTime = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' });
let active;
let pending;

document.querySelector('#chart-home').href = gamacUrl('./');
document.querySelector('#chart-discover').href = gamacUrl('./#discover');
document.querySelector('#chart-preview').hidden = !staticPreview;

function chartEntry(game, metric) {
  const entry = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'chart-entry';
  link.href = gameDetailUrl(game.id);
  const rank = textElement('span', `${game.rank}위`);
  rank.className = 'chart-rank';

  const screenshots = (game.screenshotUrls ?? []).map((source) => ({ source, alt: '', landscape: true }));
  const image = createGameImage([{ source: game.coverUrl, alt: '' }, ...screenshots], { className: 'chart-cover' });
  image.setAttribute('aria-hidden', 'true');

  const titleBlock = document.createElement('div');
  const title = textElement('h2', game.title);
  title.className = 'chart-title';
  titleBlock.append(title);
  const genres = uniqueNames(game.genres ?? []).slice(0, 3);
  if (genres.length) {
    const tags = document.createElement('ul');
    tags.className = 'game-tags';
    tags.setAttribute('aria-label', '주요 장르');
    tags.append(...genres.map((genre) => textElement('li', genre)));
    titleBlock.append(tags);
  }

  const stats = document.createElement('dl');
  stats.className = 'chart-stats';
  const { score, count } = game.ratings?.total ?? {};
  for (const [label, value, primary] of [
    ['IGDB 평점', Number.isFinite(score) ? `${rating.format(score)} / 100` : '정보 없음', metric === 'total_rating'],
    ['평가 건수', Number.isFinite(count) ? `${quantity.format(count)}건` : '정보 없음', metric === 'total_rating_count'],
    ['최초 출시일', game.firstReleaseDate || '정보 없음', false],
  ]) {
    const item = document.createElement('div');
    if (primary) item.dataset.primary = '';
    item.append(textElement('dt', label), textElement('dd', value));
    stats.append(item);
  }

  link.append(rank, image, titleBlock, stats);
  entry.append(link);
  return entry;
}

async function loadChart(type) {
  pending?.abort();
  const request = new AbortController();
  pending = request;
  const rule = getChartRule(type);
  criteria.textContent = rule.description;
  time.hidden = true;
  status.removeAttribute('data-state');
  status.textContent = '인기 차트를 불러오는 중입니다…';
  retry.hidden = true;
  list.setAttribute('aria-busy', 'true');
  list.replaceChildren();
  try {
    const chart = await getChart(type, request.signal);
    if (pending !== request) return;
    if (chart.unavailable) {
      status.dataset.state = 'message';
      status.textContent = '저장된 평가 또는 출시 정보가 부족해 이 차트를 표시할 수 없습니다.';
      return;
    }

    const date = new Date(chart.fetchedAt ?? Number.NaN);
    time.textContent = Number.isFinite(date.getTime()) ? `데이터 조회 · ${lookupTime.format(date)} (한국 시간)` : '데이터 조회 시각 정보 없음';
    time.hidden = false;
    if (chart.count === 0) {
      status.dataset.state = 'message';
      status.textContent = '집계 조건에 해당하는 게임이 없습니다.';
    } else {
      status.textContent = `${quantity.format(chart.count)}개 게임 · 최대 ${CHART_LIMIT}개`;
      list.append(...chart.games.map((game) => chartEntry(game, rule.metric)));
    }
  } catch (error) {
    if (pending !== request) return;
    status.dataset.state = 'message';
    status.textContent = error.status === 429 ? '요청이 많습니다. 잠시 후 다시 시도해 주세요.' : '인기 차트를 불러오지 못했습니다.';
    retry.hidden = false;
  } finally {
    if (pending === request) {
      pending = undefined;
      list.setAttribute('aria-busy', 'false');
    }
  }
}

function selectTab(tab, updateUrl = false) {
  const type = tab.dataset.type;
  if (type === active) return;
  active = type;
  for (const option of tabs) {
    option.tabIndex = option === tab ? 0 : -1;
    option.setAttribute('aria-selected', String(option === tab));
  }
  panel.setAttribute('aria-labelledby', tab.id);
  if (updateUrl) {
    const url = gamacUrl('./charts.html');
    url.searchParams.set('type', type);
    history.replaceState(history.state, '', url);
  }
  void loadChart(type);
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(tab, true));
  tab.addEventListener('keydown', (event) => {
    const destinations = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    const target = tabs[(destinations[event.key] + tabs.length) % tabs.length];
    for (const option of tabs) option.tabIndex = option === target ? 0 : -1;
    target.focus();
  });
});

retry.addEventListener('click', () => loadChart(active));
const requested = new URLSearchParams(window.location.search).get('type') ?? DEFAULT_CHART_TYPE;
selectTab(tabs.find(({ dataset }) => dataset.type === requested) ?? tabs[0]);
