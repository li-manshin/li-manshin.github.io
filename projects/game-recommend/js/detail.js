import { gamacUrl, getGameDetails, staticPreview } from './api.js';
import { createGameImage, createStoreItem, getDeviceGroups, getStores, playModes, textElement, uniqueNames, webUrl } from './game-card.js';

const element = (id) => document.getElementById(id);
const page = element('game-detail');
const content = element('detail-content');
const feedback = element('detail-feedback');
const status = element('detail-status');
const retry = element('detail-retry');
const back = element('detail-back');
const homeUrl = gamacUrl('./');
const integerId = new URLSearchParams(window.location.search).getAll('id');
const id = integerId.length === 1 && /^[1-9]\d{0,9}$/.test(integerId[0]) ? Number(integerId[0]) : 0;
const numberFormat = new Intl.NumberFormat('ko-KR');
const scoreFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone: 'UTC' });

element('detail-home').href = homeUrl;
back.href = gamacUrl('./#discover');
if (document.referrer && history.length > 1) {
  const from = new URL(document.referrer);
  const fromChart = from.pathname === gamacUrl('./charts.html').pathname;
  const fromRecommendation = from.pathname === gamacUrl('./recommend.html').pathname;
  const fromHome = [homeUrl.pathname, `${homeUrl.pathname}index.html`].includes(from.pathname);
  if (from.origin === homeUrl.origin && (fromHome || fromChart || fromRecommendation)) {
    if (fromChart || fromRecommendation) {
      back.textContent = fromChart ? '인기 차트로' : '랜덤 추천으로';
      back.href = from;
    }
    back.addEventListener('click', (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      history.back();
    });
  }
}

function externalLink(label, url) {
  const link = textElement('a', label);
  link.href = url.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function itemList(values) {
  const list = document.createElement('ul');
  for (const value of values) {
    const item = document.createElement('li');
    item.append(value);
    list.append(item);
  }
  return list;
}

function addFact(list, label, value) {
  const item = document.createElement('div');
  const definition = document.createElement('dd');
  definition.append(value || textElement('span', '정보 없음'));
  item.append(textElement('dt', label), definition);
  list.append(item);
}

function addGroup(container, title, body) {
  const group = document.createElement('div');
  group.append(textElement('h3', title), body);
  container.append(group);
}

function releaseDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return null;
  return dateFormat.format(date);
}

function screenshotSize(source, size) {
  return source.startsWith('https://images.igdb.com/igdb/image/upload/t_screenshot_med/')
    ? source.replace('/t_screenshot_med/', `/t_${size}/`)
    : source;
}

function renderHero(game, devices, modes, release) {
  const sourceCandidates = [
    ...(game.artworkUrls ?? []),
    ...game.screenshotUrls.flatMap((source) => [screenshotSize(source, '1080p'), source]),
    game.coverUrl,
  ];
  element('detail-backdrop').replaceChildren(createGameImage(
    [...new Set(sourceCandidates)].map((source) => ({ source, alt: '' })),
    { className: 'detail-backdrop', lazy: false },
  ));
  element('detail-cover').replaceChildren(createGameImage([{ source: game.coverUrl, alt: `${game.title} 표지` }],
    { className: 'detail-cover', lazy: false }));

  element('detail-title').textContent = game.title;
  element('detail-date').textContent = release ? `최초 출시 · ${release}` : '최초 출시일 정보 없음';
  const tags = uniqueNames([...game.genres, ...game.themes, ...game.keywords]).slice(0, 5);
  const tagList = element('detail-tags');
  tagList.replaceChildren(...tags.map((tag) => textElement('li', tag)));
  tagList.hidden = !tags.length;
  element('detail-platforms').textContent = devices.length ? devices.map(([name]) => name).join(' · ') : '지원 기기 정보 없음';
  element('detail-play').textContent = modes.length ? modes.join(' · ') : '플레이 방식 정보 없음';

  const stores = [...getStores(game)];
  const storeContainer = element('detail-stores');
  storeContainer.replaceChildren();
  if (stores.length) {
    const links = document.createElement('ul');
    links.className = 'store-links';
    links.setAttribute('aria-label', 'IGDB 등록 판매처');
    links.append(...stores.map(createStoreItem));
    storeContainer.append(links);
  }
  const note = textElement('p', stores.length ? 'IGDB 등록 판매처 · 현재 구매 가능 여부는 판매처에서 확인하세요.' : '판매처 정보 없음');
  note.className = 'detail-muted';
  storeContainer.append(note);
}

function renderAbout(game, release) {
  element('detail-summary').textContent = game.summary?.trim() ? game.summary : '등록된 게임 소개가 없습니다.';
  const storyline = game.storyline?.trim() && game.storyline.trim() !== game.summary?.trim() ? game.storyline : '';
  element('detail-storyline').textContent = storyline;
  element('detail-story').hidden = !storyline;

  const facts = element('detail-facts');
  facts.replaceChildren();
  addFact(facts, '개발사', uniqueNames(game.developers ?? []).join(', '));
  addFact(facts, '배급사', uniqueNames(game.publishers ?? []).join(', '));
  addFact(facts, '최초 출시일', release);

  const ratings = document.createElement('dl');
  ratings.className = 'detail-facts';
  for (const [key, label] of [['total', '종합'], ['users', '이용자'], ['critics', '평론가']]) {
    const { score, count } = game.ratings?.[key] ?? {};
    if (!Number.isFinite(score) && !Number.isFinite(count)) continue;
    const scoreText = Number.isFinite(score) ? `${scoreFormat.format(score)} / 100` : '평점 정보 없음';
    const countText = Number.isFinite(count) ? `평가 ${numberFormat.format(count)}건` : '평가 수 정보 없음';
    addFact(ratings, label, `${scoreText} · ${countText}`);
  }
  const rating = element('detail-rating');
  rating.replaceChildren();
  addGroup(rating, 'IGDB 평점', ratings.childElementCount ? ratings : textElement('p', '평점 및 평가 수 정보 없음'));
}

function renderMedia(game) {
  const media = element('detail-media');
  for (const group of media.querySelectorAll(':scope > div')) group.remove();
  for (const [title, sources] of [['스크린샷', game.screenshotUrls], ['아트워크', game.artworkUrls ?? []]]) {
    const urls = [...new Set(sources)].map(webUrl).filter(Boolean);
    if (!urls.length) continue;
    const images = urls.map((url, index) => {
      const label = `${game.title} ${title} ${index + 1}`;
      const link = externalLink('', webUrl(screenshotSize(url.href, '1080p')));
      link.setAttribute('aria-label', `${label} 크게 보기 (새 탭)`);
      const candidates = new Set([screenshotSize(url.href, 'screenshot_big'), url.href]);
      link.append(createGameImage([...candidates].map((source) => ({ source, alt: label })), { className: 'detail-media-image' }));
      return link;
    });
    const list = itemList(images);
    list.className = 'detail-media-grid';
    addGroup(media, title, list);
  }

  const videos = (game.videos ?? []).filter(({ id }) => typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id));
  if (videos.length) {
    const links = videos.map(({ id, name }) => externalLink(name?.trim() || 'YouTube에서 보기', new URL(`https://www.youtube.com/watch?v=${id}`)));
    const list = itemList(links);
    list.className = 'detail-videos';
    addGroup(media, 'IGDB 등록 영상', list);
  }
  media.hidden = media.childElementCount === 1;
}

function renderInfo(game, devices, modes) {
  const info = element('detail-info');
  info.replaceChildren();
  for (const [key, label] of [['genres', '장르'], ['themes', '테마'], ['keywords', '키워드']]) {
    addFact(info, label, uniqueNames(game[key]).join(', '));
  }
  addFact(info, '지원 기기', devices.length ? itemList(devices.map(([label, names]) => `${label} · ${names.join(', ')}`)) : null);
  const additionalModes = uniqueNames(game.gameModes.filter(({ id }) => ![1, 2, 3, 4].includes(id)));
  addFact(info, '플레이 방식', [...modes, ...additionalModes].join(', '));

  const platformNames = new Map(game.platforms.map(({ id, name }) => [id, name]));
  const multiplayer = new Set();
  for (const mode of game.multiplayerModes) {
    const options = [];
    if (mode.maxOnlinePlayers > 1) options.push(`온라인 최대 ${mode.maxOnlinePlayers}명`);
    if (mode.maxOfflinePlayers > 1) options.push(`오프라인 최대 ${mode.maxOfflinePlayers}명`);
    if (mode.onlineCoop === true) options.push('온라인 협동');
    if (mode.offlineCoop === true) options.push('오프라인 협동');
    if (options.length) multiplayer.add([platformNames.get(mode.platformId), ...options].filter(Boolean).join(' · '));
  }
  if (multiplayer.size) addFact(info, '멀티플레이 세부 정보', itemList(multiplayer));

  const officialUrls = game.websites.filter(({ typeId }) => typeId === 1).map(({ url }) => webUrl(url)).filter(Boolean);
  const sites = new Map(officialUrls.map((url) => [url.href, externalLink(url.hostname, url)]));
  addFact(info, '공식 웹사이트', sites.size ? itemList(sites.values()) : null);
}

function renderGame(game) {
  const devices = getDeviceGroups(game.platforms);
  const modes = playModes(game);
  const release = releaseDate(game.firstReleaseDate);
  renderHero(game, devices, modes, release);
  renderAbout(game, release);
  renderMedia(game);
  renderInfo(game, devices, modes);
  document.title = `${game.title} | GAMAC`;
  element('detail-preview').hidden = !staticPreview;
  content.hidden = false;
  feedback.hidden = true;
}

async function loadDetail() {
  page.setAttribute('aria-busy', 'true');
  status.textContent = '게임 정보를 불러오는 중입니다…';
  retry.hidden = true;
  try {
    if (id < 1 || id > 2_147_483_647) {
      status.textContent = '올바른 게임 ID가 포함된 주소로 접속해 주세요.';
      return;
    }
    const game = await getGameDetails(id);
    if (!game) {
      status.textContent = '발표용 데모에 이 게임의 상세 정보가 저장되어 있지 않습니다.';
    } else {
      renderGame(game);
    }
  } catch (error) {
    if (error.status === 404 && !staticPreview) {
      status.textContent = '해당 게임을 찾을 수 없습니다.';
    } else {
      status.textContent = error.status === 429 ? '요청이 많습니다. 잠시 후 다시 시도해 주세요.' : '게임 정보를 불러오지 못했습니다.';
      retry.hidden = false;
    }
  } finally {
    page.setAttribute('aria-busy', 'false');
  }
}

retry.addEventListener('click', loadDetail);
void loadDetail();
