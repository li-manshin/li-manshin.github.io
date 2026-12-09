import { getGames, getGenres } from './api.js';
import { createGenreFilter } from './filter.js';
import { createGameCard } from './game-card.js';
import { renderHome, renderHomeGenres } from './home.js';

const gameGrid = document.querySelector('#game-grid');
const status = document.querySelector('#games-status');
const retry = document.querySelector('#games-retry');
const more = document.querySelector('#games-more');
const spotlight = document.querySelector('#game-spotlight');
const homeFeedback = document.querySelector('#hero-feedback');
const homeStatus = document.querySelector('#hero-status');
const homeRetry = document.querySelector('#hero-retry');
const genreFeedback = document.querySelector('#genres-feedback');
const genreStatus = document.querySelector('#genres-status');
const genreRetry = document.querySelector('#genres-retry');
const scopeStatus = document.querySelector('#browse-scope');
const scopeLabel = document.querySelector('#browse-scope-label');
const scopeReset = document.querySelector('#scope-reset');
const scopeOptions = document.querySelectorAll('#main-navigation .mega-option');
const discoverHeading = document.querySelector('#games-heading');

const displayed = new Set();
let selectedGenres = [];
let browseScope = null;
let nextCursor = null;
let failedCursor = null;
let pending;
let homeGames = [];
let catalog = [];
let filters;
let jumpVersion = 0;

function clearSpotlight() {
  spotlight.replaceChildren();
  spotlight.hidden = true;
}

function updateScope() {
  scopeStatus.hidden = browseScope === null;
  scopeLabel.textContent = browseScope
    ? `${browseScope.type === 'store' ? '판매처' : '지원 기기'} · ${browseScope.label}`
    : '';
  for (const option of scopeOptions) {
    const selected = Boolean(browseScope && option.dataset[browseScope.type] === browseScope.value);
    option.setAttribute('aria-pressed', String(selected));
  }
}

function resetBrowse() {
  const hadScope = browseScope !== null;
  if (hadScope) {
    browseScope = null;
    updateScope();
  }
  if (selectedGenres.length) return filters.reset();
  if (hadScope) return loadPage(null);
}

function displayGenreCards() {
  if (homeGames.length && catalog.length) renderHomeGenres(homeGames, catalog, filters);
}

async function loadHome() {
  homeRetry.hidden = true;
  homeStatus.textContent = '게임을 불러오는 중입니다…';
  try {
    ({ games: homeGames } = await getGames());
    if (homeGames.length) {
      renderHome(homeGames);
      displayGenreCards();
      homeFeedback.hidden = true;
    } else {
      homeStatus.textContent = '표시할 인기 게임이 없습니다.';
    }
  } catch {
    homeStatus.textContent = '홈 게임을 불러오지 못했습니다.';
    homeRetry.hidden = false;
  }
}

async function loadCatalog() {
  genreFeedback.hidden = true;
  try {
    catalog = await getGenres();
    filters = createGenreFilter(document.querySelector('#genre-filters'), catalog, (selection) => {
      selectedGenres = selection;
      return loadPage(null);
    });
    displayGenreCards();
  } catch {
    genreStatus.textContent = '장르 목록을 불러오지 못했습니다.';
    genreFeedback.hidden = false;
  }
}

async function loadPage(after) {
  pending?.abort();
  const request = new AbortController();
  pending = request;
  const appending = after !== null;
  if (!appending) {
    displayed.clear();
    gameGrid.replaceChildren();
    clearSpotlight();
    nextCursor = null;
  }
  gameGrid.setAttribute('aria-busy', 'true');
  status.removeAttribute('data-state');
  status.textContent = appending ? '다음 게임을 불러오는 중입니다…' : '게임을 불러오는 중입니다…';
  retry.hidden = true;
  more.hidden = !appending;
  more.disabled = true;

  try {
    const { games, pagination } = await getGames({
      sort: 'id', genres: selectedGenres, after, signal: request.signal,
      ...(browseScope && { [browseScope.type]: browseScope.value }),
    });
    if (request !== pending) return false;

    const cards = document.createDocumentFragment();
    for (const game of games) {
      if (displayed.has(game.id)) continue;
      if (spotlight.querySelector('h3')?.id === `game-${game.id}`) clearSpotlight();
      cards.append(createGameCard(game));
      displayed.add(game.id);
    }
    gameGrid.append(cards);
    nextCursor = pagination.hasMore ? pagination.nextCursor : null;
    status.textContent = displayed.size ? `게임 ${displayed.size}개` : '표시할 게임이 없습니다.';
    if (!displayed.size) status.dataset.state = 'empty';
    more.hidden = nextCursor === null;
    return true;
  } catch (error) {
    if (request !== pending) return false;
    failedCursor = after;
    status.textContent = error.status === 429
      ? '요청이 많습니다. 잠시 후 다시 시도해 주세요.'
      : '게임 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
    more.hidden = true;
    retry.hidden = false;
    return false;
  } finally {
    if (request === pending) {
      pending = null;
      gameGrid.setAttribute('aria-busy', 'false');
      more.disabled = false;
    }
  }
}

document.querySelector('main').addEventListener('click', async (event) => {
  const link = event.target.closest('a[data-game-jump]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const id = Number(link.dataset.gameJump);
  const game = homeGames.find((entry) => entry.id === id);
  if (!game) return;
  event.preventDefault();
  const jump = ++jumpVersion;

  await resetBrowse();
  if (jump !== jumpVersion || selectedGenres.length || browseScope) return;

  let title = document.getElementById(`game-${id}`);
  if (!title) {
    clearSpotlight();
    const heading = document.createElement('p');
    heading.textContent = '선택한 게임';
    spotlight.append(heading, createGameCard(game));
    spotlight.hidden = false;
    title = spotlight.querySelector('h3');
  }
  document.getElementById('discover').scrollIntoView();
  title.focus({ preventScroll: true });
  title.scrollIntoView({ block: 'nearest' });
});

document.addEventListener('browse-scope-change', (event) => {
  const { type, value } = event.detail;
  if (browseScope?.type !== type || browseScope.value !== value) {
    browseScope = event.detail;
    updateScope();
    void loadPage(null);
  }
  discoverHeading.focus({ preventScroll: true });
  discoverHeading.scrollIntoView();
});

scopeReset.addEventListener('click', () => {
  discoverHeading.focus({ preventScroll: true });
  void resetBrowse();
});

more.addEventListener('click', () => {
  if (!pending && nextCursor !== null) void loadPage(nextCursor);
});
retry.addEventListener('click', () => {
  if (!pending) void loadPage(failedCursor);
});
homeRetry.addEventListener('click', loadHome);
genreRetry.addEventListener('click', loadCatalog);

void loadHome();
void loadCatalog();
void loadPage(null);
