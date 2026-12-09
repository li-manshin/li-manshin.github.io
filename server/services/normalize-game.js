import { getDeviceLabel, getUbisoftProductUrl, STORE_FILTERS } from './discovery-filters.js';

function list(value) {
  return Array.isArray(value) ? value : [];
}

function referenceId(value) {
  if (Number.isInteger(value)) return value;
  return value?.id ?? null;
}

function namedReferences(value) {
  return list(value).map((entry) => ({ id: referenceId(entry), name: entry?.name ?? null }));
}

function webUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function imageUrl(image, size) {
  const imageId = image?.image_id;
  if (typeof imageId !== 'string' || !/^[a-z0-9_-]+$/i.test(imageId)) return null;
  return `https://images.igdb.com/igdb/image/upload/t_${size}/${imageId}.jpg`;
}

function releaseDate(seconds) {
  if (!Number.isFinite(seconds)) return null;
  const date = new Date(seconds * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString().split('T')[0] : null;
}

function normalizeSteam(websites, externalGames) {
  const { websiteType, externalSource } = STORE_FILTERS.get('steam');
  const steamWebsites = websites.filter(({ typeId }) => typeId === websiteType);
  const steamExternalGames = externalGames.filter(({ sourceId }) => sourceId === externalSource);
  if (!steamWebsites.length && !steamExternalGames.length) return null;

  const appIds = new Set();
  const storeUrls = new Set();
  for (const entry of steamExternalGames) {
    if (typeof entry.uid === 'string' && /^\d+$/.test(entry.uid)) appIds.add(entry.uid);
  }
  for (const { url } of [...steamWebsites, ...steamExternalGames]) {
    if (!url) continue;
    const parsed = new URL(url);
    const app = parsed.pathname.match(/^\/app\/(\d+)(?:\/|$)/);
    if (parsed.hostname !== 'store.steampowered.com' || !app) continue;
    storeUrls.add(url);
    appIds.add(app[1]);
  }

  return { appIds: [...appIds], storeUrls: [...storeUrls] };
}

export function normalizeGame(game) {
  const websites = list(game.websites).map((website) => ({
    id: referenceId(website),
    typeId: referenceId(website?.type),
    type: website?.type?.type ?? null,
    url: webUrl(website?.url),
  }));
  const externalGames = list(game.external_games).map((entry) => ({
    id: referenceId(entry),
    sourceId: referenceId(entry?.external_game_source),
    source: entry?.external_game_source?.name ?? null,
    uid: entry?.uid ?? null,
    url: webUrl(entry?.url),
  }));

  return {
    id: game.id,
    title: game.name,
    summary: game.summary ?? null,
    coverUrl: imageUrl(game.cover, 'cover_big'),
    screenshotUrls: list(game.screenshots).map((image) => imageUrl(image, 'screenshot_med')).filter(Boolean),
    genres: namedReferences(game.genres),
    themes: namedReferences(game.themes),
    keywords: namedReferences(game.keywords),
    platforms: namedReferences(game.platforms).map((platform) => ({
      ...platform,
      deviceGroup: getDeviceLabel(platform.id),
    })),
    gameModes: namedReferences(game.game_modes),
    multiplayerModes: list(game.multiplayer_modes).map((mode) => ({
      id: referenceId(mode),
      platformId: referenceId(mode?.platform),
      onlineCoop: mode?.onlinecoop ?? null,
      offlineCoop: mode?.offlinecoop ?? null,
      maxOnlinePlayers: mode?.onlinemax ?? null,
      maxOfflinePlayers: mode?.offlinemax ?? null,
    })),
    firstReleaseDate: releaseDate(game.first_release_date),
    ratings: {
      users: { score: game.rating ?? null, count: game.rating_count ?? null },
      critics: { score: game.aggregated_rating ?? null, count: game.aggregated_rating_count ?? null },
      total: { score: game.total_rating ?? null, count: game.total_rating_count ?? null },
    },
    websites,
    externalGames,
    steam: normalizeSteam(websites, externalGames),
    ubisoftStoreUrl: getUbisoftProductUrl(game),
  };
}

export function normalizeGameDetail(game) {
  const companies = list(game.involved_companies);
  const videos = new Map();
  for (const video of list(game.videos)) {
    if (typeof video?.video_id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(video.video_id)) {
      videos.set(video.video_id, { id: video.video_id, name: video.name ?? null });
    }
  }

  return {
    ...normalizeGame(game),
    storyline: game.storyline ?? null,
    artworkUrls: [...new Set(list(game.artworks).map((image) => imageUrl(image, '1080p')).filter(Boolean))],
    developers: namedReferences(companies.filter((entry) => entry?.developer === true).map(({ company }) => company)),
    publishers: namedReferences(companies.filter((entry) => entry?.publisher === true).map(({ company }) => company)),
    videos: [...videos.values()],
  };
}
