import { gamacUrl, getGames, getGenres, staticPreview } from './api.js';
import { createGenreFilter } from './filter.js';
import { createGameCard } from './game-card.js';
import { closeSearch } from './header.js';
import { renderHome, renderHomeGenres } from './home.js';

const gameGrid = document.querySelector('#game-grid');
const status = document.querySelector('#games-status');
const retry = document.querySelector('#games-retry');
const more = document.querySelector('#games-more');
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
const searchToggle = document.querySelector('#search-toggle');
const searchForm = document.querySelector('#game-search');
const searchInput = document.querySelector('#game-search-input');
const searchError = document.querySelector('#game-search-error');

const displayed = new Map();
const browseStorageKey = 'gamac-browse-results';
let selectedGenres = [];
let browseScope = null;
let searchTerm = '';
let nextPage = null;
let failedPage = null;
let pending;
let listLoaded = false;
let homeGames = [];
let catalog = [];
let filters;

function updateScope() {
  scopeStatus.hidden = !searchTerm && browseScope === null;
  scopeLabel.textContent = searchTerm ? `검색어 · ${searchTerm}` : browseScope
    ? `${browseScope.type === 'store' ? '판매처' : '지원 기기'} · ${browseScope.label}`
    : '';
  scopeReset.textContent = searchTerm ? '검색 초기화' : '탐색 초기화';
  for (const option of scopeOptions) {
    const selected = Boolean(browseScope && option.dataset[browseScope.type] === browseScope.value);
    option.setAttribute('aria-pressed', String(selected));
  }
}

function clearSearchError() {
  searchInput.removeAttribute('aria-invalid');
  searchError.hidden = true;
}

function clearSearchTerm() {
  searchTerm = '';
  searchInput.value = '';
  clearSearchError();
}

function focusBrowse() {
  discoverHeading.focus({ preventScroll: true });
  discoverHeading.scrollIntoView();
}

function resetBrowse() {
  const hadScope = Boolean(searchTerm) || browseScope !== null;
  if (hadScope) {
    clearSearchTerm();
    browseScope = null;
    updateScope();
  }
  if (selectedGenres.length) {
    if (filters) return filters.reset();
    selectedGenres = [];
    return loadPage(null);
  }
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
    }, selectedGenres);
    displayGenreCards();
  } catch {
    genreStatus.textContent = '장르 목록을 불러오지 못했습니다.';
    genreFeedback.hidden = false;
  }
}

function appendGames(games) {
  const cards = document.createDocumentFragment();
  for (const game of games) {
    if (displayed.has(game.id)) continue;
    cards.append(createGameCard(game));
    displayed.set(game.id, game);
  }
  gameGrid.append(cards);
}

function showListStatus() {
  const searching = searchTerm !== '';
  const emptyMessage = searching && nextPage !== null ? '이 페이지에 표시할 검색 결과가 없습니다.'
    : searching ? '검색 결과가 없습니다.' : '표시할 게임이 없습니다.';
  status.textContent = displayed.size ? `${searching ? '검색 결과' : '게임'} ${displayed.size}개`
    : emptyMessage;
  if (!displayed.size) status.dataset.state = 'empty';
  more.hidden = nextPage === null;
}

async function loadPage(position) {
  pending?.abort();
  const request = new AbortController();
  pending = request;
  const appending = position !== null;
  const searching = searchTerm !== '';
  if (!appending) {
    displayed.clear();
    gameGrid.replaceChildren();
    nextPage = null;
    listLoaded = false;
  }
  gameGrid.setAttribute('aria-busy', 'true');
  status.removeAttribute('data-state');
  status.textContent = appending ? '다음 게임을 불러오는 중입니다…'
    : searching ? '게임을 검색하는 중입니다…' : '게임을 불러오는 중입니다…';
  retry.hidden = true;
  more.hidden = !appending;
  more.disabled = true;

  try {
    const criteria = searching ? { q: searchTerm, offset: position ?? 0 }
      : { sort: 'id', after: position, ...(browseScope && { [browseScope.type]: browseScope.value }) };
    const { games, pagination } = await getGames({ ...criteria, genres: selectedGenres, signal: request.signal });
    if (request !== pending) return false;

    appendGames(games);
    nextPage = pagination.hasMore ? (searching ? pagination.nextOffset : pagination.nextCursor) : null;
    listLoaded = true;
    showListStatus();
    return true;
  } catch (error) {
    if (request !== pending) return false;
    failedPage = position;
    status.textContent = error.status === 429
      ? '요청이 많습니다. 잠시 후 다시 시도해 주세요.'
      : searching ? '검색 결과를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'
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

document.querySelector('main').addEventListener('click', (event) => {
  if (!event.target.closest('a[data-game-detail]') || event.defaultPrevented || event.button !== 0
    || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

  // Keep the list out of history.state so large result sets can fall back to the restored filters.
  try {
    const key = crypto.randomUUID();
    const gamacBrowse = { key, selectedGenres, browseScope, searchTerm, scrollY: window.scrollY };
    history.replaceState({ ...history.state, gamacBrowse }, '');
    sessionStorage.removeItem(browseStorageKey);
    if (listLoaded) sessionStorage.setItem(browseStorageKey, JSON.stringify({ key, nextPage, games: [...displayed.values()] }));
  } catch {
    // The native navigation still works if storage is unavailable.
  }
});

document.addEventListener('browse-scope-change', (event) => {
  const { type, value } = event.detail;
  if (browseScope?.type !== type || browseScope.value !== value) {
    clearSearchTerm();
    browseScope = event.detail;
    updateScope();
    void loadPage(null);
  }
  focusBrowse();
});

searchToggle.disabled = staticPreview;
if (staticPreview) {
  document.querySelector('#charts-link').href = gamacUrl('./charts.html');
  document.querySelector('#random-link').href = gamacUrl('./recommend.html');
  document.querySelector('#demo-note').hidden = false;
  searchToggle.title = '게임 검색은 서버에 연결된 환경에서 사용할 수 있습니다.';
  searchToggle.setAttribute('aria-label', searchToggle.title);
}
searchInput.addEventListener('input', clearSearchError);
searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (staticPreview) return;
  const term = searchInput.value.trim();
  const invalid = !term || term.length > searchInput.maxLength || /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(term);
  if (invalid) {
    searchError.textContent = term ? '검색어는 줄바꿈 없이 120자까지 입력해 주세요.' : '게임 제목을 입력해 주세요.';
    searchError.hidden = false;
    searchInput.setAttribute('aria-invalid', 'true');
    searchInput.focus();
    return;
  }

  clearSearchError();
  searchInput.value = term;
  searchTerm = term;
  browseScope = null;
  closeSearch();
  updateScope();
  focusBrowse();
  void loadPage(null);
});

scopeReset.addEventListener('click', () => {
  focusBrowse();
  if (searchTerm) {
    clearSearchTerm();
    updateScope();
    void loadPage(null);
  } else {
    void resetBrowse();
  }
});

more.addEventListener('click', () => {
  if (!pending && nextPage !== null) void loadPage(nextPage);
});
retry.addEventListener('click', () => {
  if (!pending) void loadPage(failedPage);
});
homeRetry.addEventListener('click', loadHome);
genreRetry.addEventListener('click', loadCatalog);

async function start() {
  const returned = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
  const previous = returned ? history.state?.gamacBrowse : null;
  let savedList;
  if (previous) {
    ({ selectedGenres, browseScope, searchTerm } = previous);
    searchInput.value = searchTerm;
    updateScope();
    try {
      const saved = JSON.parse(sessionStorage.getItem(browseStorageKey));
      if (saved?.key === previous.key && Array.isArray(saved.games)) savedList = saved;
    } catch {
      // Reload the first page using the saved filters if the list is unavailable.
    }
  }

  if (savedList) {
    appendGames(savedList.games);
    nextPage = savedList.nextPage;
    listLoaded = true;
    showListStatus();
    gameGrid.setAttribute('aria-busy', 'false');
  }
  await Promise.all([loadHome(), loadCatalog(), savedList ? undefined : loadPage(null)]);
  if (previous) requestAnimationFrame(() => window.scrollTo({ top: previous.scrollY, behavior: 'instant' }));
}

void start();
