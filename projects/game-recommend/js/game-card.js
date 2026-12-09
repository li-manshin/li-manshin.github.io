import { gameDetailUrl } from './api.js';

const PLAY_MODES = new Map([
  [1, '싱글플레이'],
  [2, '멀티플레이'],
  [3, '협동'],
  [4, '화면 분할'],
]);

const DEVICE_GROUPS = [
  'PC', 'PlayStation', 'Xbox', 'Nintendo Switch', 'Nintendo Switch 2', 'Nintendo', 'Mobile', '기타',
];

const VISIBLE_STORES = 2;

// 판매처 유형과 실제 응답에서 확인한 상품 페이지 주소 형태를 함께 사용한다.
const STORE_RULES = [
  { name: 'Epic Games Store', types: ['epic', 'epic games store'], path: /^(?:store\.epicgames\.com\/(?:[\w-]+\/)?p\/|www\.epicgames\.com\/store\/(?:[\w-]+\/)?(?:p|product)\/).+$/i },
  { name: 'GOG', types: ['gog'], path: /^www\.gog\.com\/(?:[\w-]+\/)?game\/.+/i },
  { name: 'PlayStation Store', types: ['playstation', 'playstation store us'], path: /^store\.playstation\.com\/(?:[\w-]+\/)?(?:concept|product|games)\/.+/i },
  { name: 'Xbox Store', types: ['xbox', 'xbox marketplace', 'microsoft'], path: /^(?:www\.xbox\.com\/(?:[\w-]+\/)?games\/store\/|marketplace\.xbox\.com\/+[\w-]+\/product\/).+/i, requiresLink: true },
  { name: 'Nintendo eShop', types: ['nintendo'], path: /^www\.nintendo\.com\/(?:[\w-]+\/)?(?:games\/detail|store\/products)\/.+/i, requiresLink: true },
  { name: 'App Store', types: ['app store (ipad)', 'app store (iphone)', 'apple'], path: /^(?:itunes|apps)\.apple\.com\/(?:[\w-]+\/)?app\/(?:[^/]+\/)?id\d+\/?$/i, requiresLink: true },
  { name: 'Google Play', types: ['google play', 'android'], path: /^play\.google\.com\/store\/apps\/details$/i, queryKey: 'id', requiresLink: true },
  { name: 'Amazon', types: ['amazon'], path: /^(?:www\.)?amazon\.(?:com|co\.uk|co\.jp|de|es|fr|in|it|jp)\/dp\/[a-z\d]{10}\/?$/i, requiresLink: true },
];

export function textElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

export function webUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function uniqueNames(entries) {
  const names = new Map();
  for (const { name } of entries) {
    const label = name?.trim();
    if (label && !names.has(label.toLowerCase())) names.set(label.toLowerCase(), label);
  }
  return [...names.values()];
}

export function createGameImage(candidates, { className = '', lazy = true } = {}) {
  const cover = document.createElement('div');
  cover.className = `game-cover ${className}`.trim();
  const placeholder = textElement('span', '이미지 없음');
  cover.append(placeholder);

  const sources = candidates.filter(({ source }) => webUrl(source));
  if (!sources.length) return cover;

  const image = document.createElement('img');
  image.loading = lazy ? 'lazy' : 'eager';
  image.decoding = 'async';
  let current;

  function loadNext() {
    current = sources.shift();
    if (!current) {
      image.remove();
      placeholder.hidden = false;
      return;
    }

    image.alt = current.alt;
    image.src = current.source;
  }

  image.addEventListener('load', () => {
    if (current.landscape && image.naturalWidth <= image.naturalHeight) {
      loadNext();
      return;
    }

    image.classList.add('is-ready');
    placeholder.hidden = true;
  });
  image.addEventListener('error', loadNext);
  placeholder.hidden = true;
  cover.append(image);
  loadNext();
  return cover;
}

export function getStores(game) {
  const stores = new Map();
  if (game.steam) {
    const link = (game.steam.storeUrls ?? []).map(webUrl).find((url) =>
      url?.hostname === 'store.steampowered.com' && /^\/app\/\d+(?:\/|$)/.test(url.pathname));
    stores.set('Steam', link);
  }
  if (game.ubisoftStoreUrl) stores.set('Ubisoft', webUrl(game.ubisoftStoreUrl));

  const websites = game.websites.map(({ type, url }) => ({ type, url }));
  const externalGames = game.externalGames.map(({ source, url }) => ({ type: source, url }));
  for (const entry of [...websites, ...externalGames]) {
    const type = entry.type?.trim().toLowerCase();
    const rule = STORE_RULES.find(({ types }) => types.includes(type));
    if (!rule || stores.get(rule.name)) continue;

    const url = webUrl(entry.url);
    const productLink = url && rule.path.test(url.hostname + url.pathname)
      && (!rule.queryKey || url.searchParams.get(rule.queryKey));
    if (productLink) stores.set(rule.name, url);
    else if (!rule.requiresLink) stores.set(rule.name, null);
  }
  return stores;
}

export function playModes(game) {
  const modes = new Set(game.gameModes.map(({ id }) => id));
  if (game.multiplayerModes.some((mode) => mode.onlineCoop === true || mode.offlineCoop === true)) {
    modes.add(3);
  }
  if (modes.has(3) || modes.has(4)
    || game.multiplayerModes.some((mode) => mode.maxOnlinePlayers > 1 || mode.maxOfflinePlayers > 1)) {
    modes.add(2);
  }

  return [...PLAY_MODES].filter(([id]) => modes.has(id)).map(([, label]) => label);
}

function cardList(className, label) {
  const list = document.createElement('ul');
  list.className = className;
  list.setAttribute('aria-label', label);
  return list;
}

export function getDeviceGroups(platforms) {
  const groups = new Map();
  for (const { name, deviceGroup = '기타' } of platforms) {
    if (!name?.trim()) continue;
    if (!groups.has(deviceGroup)) groups.set(deviceGroup, []);
    groups.get(deviceGroup).push({ name });
  }
  return DEVICE_GROUPS.filter((label) => groups.has(label)).map((label) => [label, uniqueNames(groups.get(label))]);
}

function createDeviceList(platforms) {
  const list = cardList('device-groups', '지원 기기');
  for (const [label, names] of getDeviceGroups(platforms)) {
    const item = textElement('li', label);
    item.title = names.join(', ');
    list.append(item);
  }
  if (!list.childElementCount) list.append(textElement('li', '기기 미확인'));
  return list;
}

function createPlayModeList(game) {
  const list = cardList('play-modes', '플레이 방식');
  const modes = playModes(game);
  list.append(...(modes.length ? modes : ['플레이 방식 미확인']).map((mode) => textElement('li', mode)));
  return list;
}

export function createStoreItem([name, url]) {
  const item = document.createElement('li');
  if (!url) {
    item.append(textElement('span', name));
    return item;
  }

  const link = textElement('a', name);
  link.href = url.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  item.append(link);
  return item;
}

function createStoreActions(game) {
  const stores = [...getStores(game)];
  if (!stores.length) {
    const status = textElement('p', '판매처 미확인');
    status.className = 'store-status';
    return status;
  }

  const actions = document.createElement('div');
  actions.className = 'store-actions';
  const primary = cardList('store-links', '판매처');
  primary.append(...stores.slice(0, VISIBLE_STORES).map(createStoreItem));
  actions.append(primary);

  const remaining = stores.slice(VISIBLE_STORES);
  if (remaining.length) {
    const more = cardList('store-links store-more-links', '추가 판매처');
    more.id = `game-${game.id}-stores`;
    more.hidden = true;
    more.append(...remaining.map(createStoreItem));

    const toggle = textElement('button', `+${remaining.length}`);
    toggle.className = 'store-toggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', more.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', `판매처 ${remaining.length}곳 더 보기`);
    toggle.addEventListener('click', () => {
      more.hidden = !more.hidden;
      toggle.setAttribute('aria-expanded', String(!more.hidden));
      toggle.setAttribute('aria-label', more.hidden ? `판매처 ${remaining.length}곳 더 보기` : '추가 판매처 접기');
      toggle.textContent = more.hidden ? `+${remaining.length}` : '접기';
    });
    const item = document.createElement('li');
    item.append(toggle);
    primary.append(item);
    actions.append(more);
  }
  return actions;
}

export function createGameCard(game) {
  const card = document.createElement('article');
  card.className = 'game-card';
  const body = document.createElement('div');
  body.className = 'card-body';
  const title = document.createElement('h3');
  title.id = `game-${game.id}`;
  const link = textElement('a', game.title);
  link.className = 'game-card-link';
  link.href = gameDetailUrl(game.id);
  link.title = game.title;
  link.dataset.gameDetail = '';
  title.append(link);
  body.append(title);

  const tags = uniqueNames([...game.genres, ...game.themes, ...game.keywords]).slice(0, 5);
  if (tags.length) {
    const tagList = cardList('game-tags', '장르 및 특징');
    tagList.append(...tags.map((tag) => textElement('li', tag)));
    body.append(tagList);
  }

  const meta = document.createElement('div');
  meta.className = 'game-meta';
  meta.append(createDeviceList(game.platforms), createPlayModeList(game));
  body.append(meta, createStoreActions(game));

  const screenshots = [...new Set(game.screenshotUrls)].map((source) => ({
    source, alt: `${game.title} 스크린샷`, landscape: true,
  }));
  card.append(createGameImage([...screenshots, { source: game.coverUrl, alt: `${game.title} 표지` }]), body);
  return card;
}
