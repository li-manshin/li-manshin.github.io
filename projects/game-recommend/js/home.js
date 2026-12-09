import { gameDetailUrl } from './api.js';
import { getDeviceGroups } from './game-card.js';

const hero = document.querySelector('#featured');
const stage = document.querySelector('#hero-stage');
const backdrop = document.querySelector('#hero-backdrop');
const headline = document.querySelector('#hero-title');
const summary = document.querySelector('#hero-summary');
const platforms = document.querySelector('#hero-platforms');
const action = document.querySelector('#hero-action');
const collage = document.querySelector('#hero-collage');
const controls = document.querySelector('#hero-controls');
const position = document.querySelector('#slide-position');
const dots = document.querySelector('#slide-dots');
const previous = document.querySelector('#hero-previous');
const next = document.querySelector('#hero-next');
const recommendations = document.querySelector('#recommendations');
const posters = document.querySelector('#poster-track');
const recommendationPrevious = document.querySelector('#recommendations-previous');
const recommendationNext = document.querySelector('#recommendations-next');
const genresSection = document.querySelector('#genres');
const genreGrid = document.querySelector('#genre-grid');
const discoverHeading = document.querySelector('#games-heading');

const GENRE_ART = new Map([
  ['Adventure', 25076],
  ['Role-playing (RPG)', 1942],
  ['Shooter', 1020],
  ['Puzzle', 72],
]);

const FEATURED_SUMMARIES = new Map([
  [1942, 'CD Projekt Red의 오픈 월드 액션 RPG. 광활한 판타지 세계에서 위쳐의 여정을 따라가세요.'],
  [1020, '로스 산토스를 무대로 펼쳐지는 오픈 월드 게임. 세 주인공의 시점을 오가며 서로 얽힌 이야기를 따라가세요.'],
  [72, '첼과 로봇 동료 휘틀리가 GLaDOS의 퍼즐을 마주합니다. 포털 건을 사용해 애퍼처 과학 연구소를 탈출하세요.'],
  [472, '원하는 캐릭터를 만들고 원하는 방식으로 모험하세요. 스카이림의 광활한 오픈 월드를 자유롭게 탐험할 수 있습니다.'],
  [732, '로스 산토스로 돌아온 칼 존슨. 가족과 친구들을 위해 산 안드레아스 전역을 누비며 잃었던 영향력을 되찾습니다.'],
]);

function text(tag, value, className) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  return element;
}

function screenshotSize(source, size) {
  if (!source?.startsWith('https://images.igdb.com/igdb/image/upload/t_screenshot_med/')) return source;
  return source.replace('/t_screenshot_med/', `/t_${size}/`);
}

function image(sources, lazy = false) {
  const wrapper = document.createElement('span');
  wrapper.className = 'game-art';
  const urls = [...new Set(sources.filter(Boolean))];
  if (!urls.length) return wrapper;

  const img = document.createElement('img');
  img.alt = '';
  img.loading = lazy ? 'lazy' : 'eager';
  img.decoding = 'async';
  function loadNext() {
    const url = urls.shift();
    if (url) img.src = url;
    else img.remove();
  }
  img.addEventListener('error', loadNext);
  wrapper.append(img);
  loadNext();
  return wrapper;
}

function popularImages(game) {
  const [first, second, third, fourth, fifth] = game.screenshotUrls;
  if (game.id === 1942) {
    return { backdrop: fifth ?? first, pill: third ?? first, collage: [game.coverUrl, third, first, fourth] };
  }
  return { backdrop: first, pill: third ?? first, collage: [game.coverUrl, second, third ?? first, fourth] };
}

function renderHeadline(game, pill) {
  const divider = game.title.indexOf(': ');
  const words = game.title.split(' ');
  const split = words.length > 3 ? 2 : 1;
  const primary = divider > 0 ? game.title.slice(0, divider) : words.slice(0, split).join(' ');
  const secondary = divider > 0 ? game.title.slice(divider + 2) : words.slice(split).join(' ');
  const topLine = text('span', primary, 'hero-title-line');
  const lowerLine = text('span', secondary, 'hero-title-line hero-title-secondary');
  headline.replaceChildren(topLine);
  if (secondary) headline.append(lowerLine);
  if (pill) {
    const thumbnail = image([pill]);
    thumbnail.classList.add('hero-title-art');
    const lastWord = secondary.lastIndexOf(' ');
    if (lastWord > 0) {
      lowerLine.replaceChildren(secondary.slice(0, lastWord), thumbnail, secondary.slice(lastWord));
    } else {
      (secondary ? lowerLine : topLine).append(thumbnail);
    }
  }
  headline.setAttribute('aria-label', game.title);
  headline.classList.toggle('hero-title-long', primary.length > 16);
}

function gameLink(link, id) {
  link.href = gameDetailUrl(id);
  link.dataset.gameDetail = '';
}

function platformBadge(label) {
  const item = text('li', label);
  const icon = text('span', '', 'hero-device-icon');
  icon.dataset.device = label;
  icon.setAttribute('aria-hidden', 'true');
  item.prepend(icon);
  return item;
}

function renderFeatured(slides) {
  let current = 0;
  const buttons = slides.map((game, index) => {
    const dot = text('button', '');
    dot.type = 'button';
    dot.setAttribute('aria-label', `${index + 1}번째 인기 게임 · ${game.title}`);
    dot.addEventListener('click', () => render(index));
    return dot;
  });
  dots.replaceChildren(...buttons);
  controls.hidden = slides.length < 2;

  function render(index) {
    current = (index + slides.length) % slides.length;
    const game = slides[current];
    const media = popularImages(game);
    const art = image([screenshotSize(media.backdrop, '1080p'), media.backdrop, game.coverUrl]);
    const leadImage = art.querySelector('img');
    if (leadImage) leadImage.fetchPriority = 'high';
    backdrop.replaceChildren(art);
    renderHeadline(game, media.pill);
    summary.textContent = FEATURED_SUMMARIES.get(game.id) ?? game.summary ?? '';
    summary.hidden = !summary.textContent;
    platforms.replaceChildren(...getDeviceGroups(game.platforms).map(([label]) => platformBadge(label)));
    platforms.hidden = platforms.childElementCount === 0;
    gameLink(action, game.id);
    collage.replaceChildren(...media.collage.filter(Boolean).map((url) => image([url])));

    position.textContent = `${String(current + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    for (const [buttonIndex, button] of buttons.entries()) {
      if (buttonIndex === current) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  previous.onclick = () => render(current - 1);
  next.onclick = () => render(current + 1);
  hero.onkeydown = (event) => {
    if (slides.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    render(current + (event.key === 'ArrowLeft' ? -1 : 1));
  };
  render(0);
  stage.hidden = false;
}

function renderRecommendations(games) {
  const pool = games.length >= 13 ? games.slice(5) : games;
  const kstDay = Math.floor((Date.now() + 9 * 60 * 60 * 1000) / 86_400_000);
  const daily = Array.from({ length: Math.min(8, pool.length) }, (_, index) => pool[(kstDay + index) % pool.length]);

  posters.replaceChildren(...daily.map((game) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    const cover = image([game.coverUrl, game.screenshotUrls[0]], true);
    gameLink(link, game.id);
    link.append(cover, text('span', game.title, 'poster-title'));
    item.append(link);
    return item;
  }));
  recommendations.hidden = false;

  function updateArrows() {
    recommendationPrevious.disabled = posters.scrollLeft < 2;
    recommendationNext.disabled = posters.scrollLeft + posters.clientWidth >= posters.scrollWidth - 2;
  }

  function move(direction) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    posters.scrollBy({ left: direction * posters.clientWidth, behavior: reducedMotion ? 'instant' : 'smooth' });
  }

  recommendationPrevious.onclick = () => move(-1);
  recommendationNext.onclick = () => move(1);
  posters.onscroll = updateArrows;
  new ResizeObserver(updateArrows).observe(posters);
  updateArrows();
}

export function renderHomeGenres(games, genres, filters) {
  const catalog = genres.map((genre) => ({
    ...genre,
    games: games.filter((game) => game.genres.some(({ id }) => id === genre.id)),
  })).filter((genre) => genre.games.length).sort((a, b) => b.games.length - a.games.length);
  const picks = [...GENRE_ART.keys()].map((name) => catalog.find((genre) => genre.name === name)).filter(Boolean);
  const featuredGenres = [...new Set([...picks, ...catalog])].slice(0, 4);
  genreGrid.replaceChildren(...featuredGenres.map((genre) => {
    const game = genre.games.find(({ id }) => id === GENRE_ART.get(genre.name)) ?? genre.games[0];
    const media = popularImages(game);
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const art = image([screenshotSize(media.backdrop, 'screenshot_big'), media.backdrop, game.coverUrl]);
    const label = text('span', genre.label, 'genre-card-label');
    label.append(text('span', '↗', 'genre-card-arrow'));
    label.lastChild.setAttribute('aria-hidden', 'true');
    button.append(art, label);
    button.addEventListener('click', () => {
      filters.select(genre.id);
      discoverHeading.focus({ preventScroll: true });
      discoverHeading.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    });
    item.append(button);
    return item;
  }));
  genresSection.hidden = featuredGenres.length === 0;
}

export function renderHome(games) {
  const slides = games.slice(0, 5);
  const lead = slides.findIndex(({ id }) => id === 1942);
  if (lead > 0) slides.unshift(...slides.splice(lead, 1));
  renderFeatured(slides);
  renderRecommendations(games);
}
