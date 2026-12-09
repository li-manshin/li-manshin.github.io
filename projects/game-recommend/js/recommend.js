import { gamacUrl, gameDetailUrl, getGenres, getRandomRecommendation, staticPreview } from './api.js';
import { createGenreFilter } from './filter.js';
import { createGameCard } from './game-card.js';

const element = (id) => document.getElementById(id);
const form = element('recommend-form');
const submit = element('recommend-submit');
const device = element('recommend-device');
const status = element('recommend-status');
const scope = element('recommend-scope');
const card = element('recommend-card');
const detail = element('recommend-detail');
const retry = element('recommend-retry');
const genreStatus = element('recommend-genre-status');
const genreRetry = element('recommend-genre-retry');
const numberFormat = new Intl.NumberFormat('ko-KR');
const dateFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });
let genres = [];
let genreFilter;
let previousId = null;
let pending;

element('recommend-home').href = gamacUrl('./');
element('recommend-discover').href = gamacUrl('./#discover');
element('recommend-criteria').hidden = staticPreview;
element('recommend-preview').hidden = !staticPreview;

function resetResult() {
  pending?.abort();
  pending = undefined;
  previousId = null;
  submit.disabled = false;
  submit.textContent = '추천받기';
  card.setAttribute('aria-busy', 'false');
  card.replaceChildren();
  detail.hidden = true;
  retry.hidden = true;
  scope.hidden = true;
  status.textContent = '추천받기를 누르면 게임 한 개를 표시합니다.';
}

async function loadGenreCatalog() {
  genreRetry.hidden = true;
  genreStatus.hidden = false;
  genreStatus.textContent = '장르를 불러오는 중입니다…';
  try {
    genreFilter = createGenreFilter(element('recommend-genres'), await getGenres(), (selection) => {
      genres = selection;
      resetResult();
    });
    genreStatus.hidden = true;
  } catch {
    genreStatus.textContent = '장르를 불러오지 못했습니다.';
    genreRetry.hidden = false;
  }
}

async function recommend() {
  if (pending) return;
  const request = new AbortController();
  pending = request;
  submit.disabled = true;
  retry.hidden = true;
  card.setAttribute('aria-busy', 'true');
  status.textContent = '조건에 맞는 게임을 추천하는 중입니다…';
  try {
    const recommendation = await getRandomRecommendation({
      genres, device: device.value || null, previousId, signal: request.signal,
    });
    if (pending !== request) return;

    const { game, fetchedAt, repeatReason } = recommendation;
    const countText = `${staticPreview ? '스냅숏' : 'IGDB'} 후보 ${numberFormat.format(recommendation.scope.candidateCount)}개`;
    scope.textContent = fetchedAt ? `${countText} · 조회 ${dateFormat.format(new Date(fetchedAt))} (한국 시간)` : countText;
    scope.hidden = false;

    if (!game) {
      card.replaceChildren();
      detail.hidden = true;
      previousId = null;
      submit.textContent = '추천받기';
      status.textContent = '선택한 조건에 추천 가능한 게임이 없습니다.';
      return;
    }

    card.replaceChildren(createGameCard(game));
    detail.href = gameDetailUrl(game.id);
    detail.hidden = false;
    previousId = game.id;
    submit.textContent = '다시 추천받기';
    status.textContent = repeatReason === 'only-candidate'
      ? '이 조건의 후보가 한 개뿐이어서 같은 게임을 추천했습니다.' : `${game.title} 추천`;
  } catch (error) {
    if (pending !== request) return;
    status.textContent = error.status === 429 ? '요청이 많습니다. 잠시 후 다시 시도해 주세요.'
      : error.status === 400 ? '추천 조건을 확인해 주세요.' : '추천 결과를 불러오지 못했습니다.';
    retry.hidden = false;
  } finally {
    if (pending === request) {
      pending = undefined;
      submit.disabled = false;
      card.setAttribute('aria-busy', 'false');
    }
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void recommend();
});
device.addEventListener('change', resetResult);
retry.addEventListener('click', recommend);
genreRetry.addEventListener('click', loadGenreCatalog);
element('recommend-reset').addEventListener('click', () => {
  device.value = '';
  genreFilter?.reset();
  resetResult();
});
void loadGenreCatalog();
