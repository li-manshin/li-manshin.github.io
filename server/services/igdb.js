import { setTimeout as delay } from 'node:timers/promises';
import { DEVICE_FILTERS, getUbisoftProductUrl, STORE_FILTERS } from './discovery-filters.js';

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const IGDB_URL = 'https://api.igdb.com/v4';
const REQUEST_TIMEOUT_MS = 10_000;
const IGDB_REQUEST_INTERVAL_MS = 260;
const MAX_PENDING_REQUESTS = 16;
const MAX_CACHE_ENTRIES = 128;

const GAME_FIELDS = [
  'id', 'name', 'slug', 'summary', 'cover.image_id', 'screenshots.image_id',
  'genres.name', 'themes.name', 'keywords.name', 'platforms.name', 'game_modes.name',
  'multiplayer_modes.platform', 'multiplayer_modes.onlinecoop', 'multiplayer_modes.offlinecoop',
  'multiplayer_modes.onlinemax', 'multiplayer_modes.offlinemax',
  'first_release_date', 'rating', 'rating_count', 'aggregated_rating', 'aggregated_rating_count',
  'total_rating', 'total_rating_count', 'websites.type.type', 'websites.url',
  'external_games.external_game_source.name', 'external_games.uid', 'external_games.url',
];
let cachedToken;
let tokenRequest;
let igdbRetryAt = 0;
let nextRequestAt = 0;
let pendingRequests = 0;
let requestTail = Promise.resolve();
const cachedQueries = new Map();
const pendingQueries = new Map();

export class IgdbServiceError extends Error {
  constructor(status, code, message, { upstreamStatus, retryAfter } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.upstreamStatus = upstreamStatus;
    this.retryAfter = retryAfter;
  }
}

function rateLimitError(retryAfter, upstreamStatus) {
  return new IgdbServiceError(429, 'IGDB_RATE_LIMITED', 'IGDB 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.', {
    retryAfter, upstreamStatus,
  });
}

function retryDelay(header) {
  if (header && /^\d+$/.test(header)) {
    const seconds = Number(header);
    if (Number.isSafeInteger(seconds) && seconds * 1000 <= Number.MAX_SAFE_INTEGER - Date.now()) {
      return Math.max(1, seconds);
    }
  }

  const retryAt = Date.parse(header);
  return Number.isFinite(retryAt) ? Math.max(1, Math.ceil((retryAt - Date.now()) / 1000)) : 1;
}

async function postJson(url, provider, options) {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...options, method: 'POST', redirect: 'error', signal });

    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      if (provider === 'IGDB' && response.status === 429) {
        throw rateLimitError(retryDelay(response.headers.get('Retry-After')), response.status);
      }

      const authRejected = provider === 'TWITCH' && [400, 401, 403].includes(response.status);
      throw new IgdbServiceError(
        502,
        authRejected ? 'TWITCH_AUTH_FAILED' : `${provider}_REQUEST_FAILED`,
        authRejected ? 'Twitch 앱 인증에 실패했습니다. 서버의 Twitch 앱 설정을 확인하세요.' : `${provider} 요청에 실패했습니다.`,
        { upstreamStatus: response.status },
      );
    }

    return await response.json();
  } catch (error) {
    if (error instanceof IgdbServiceError) throw error;
    if (signal.aborted) {
      throw new IgdbServiceError(504, `${provider}_TIMEOUT`, `${provider} 응답 시간이 초과되었습니다.`);
    }
    if (error instanceof SyntaxError) {
      throw new IgdbServiceError(502, `${provider}_INVALID_RESPONSE`, `${provider} 응답 형식이 올바르지 않습니다.`);
    }
    throw new IgdbServiceError(502, `${provider}_NETWORK_ERROR`, `${provider}에 연결할 수 없습니다.`);
  }
}

async function issueToken(clientId, clientSecret) {
  const requestedAt = Date.now();
  const data = await postJson(TOKEN_URL, 'TWITCH', {
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
    }),
  });

  if (typeof data?.access_token !== 'string' || !data.access_token || !Number.isFinite(data.expires_in) || data.expires_in <= 0) {
    throw new IgdbServiceError(502, 'TWITCH_INVALID_RESPONSE', 'Twitch 토큰 응답 형식이 올바르지 않습니다.');
  }

  const lifetime = data.expires_in * 1000;
  cachedToken = {
    value: data.access_token,
    expiresAt: requestedAt + lifetime,
    renewalBuffer: Math.min(30_000, lifetime / 10),
  };
  return cachedToken;
}

function getToken(clientId, clientSecret) {
  if (cachedToken && Date.now() < cachedToken.expiresAt - cachedToken.renewalBuffer) {
    return cachedToken;
  }

  tokenRequest ??= issueToken(clientId, clientSecret).finally(() => {
    tokenRequest = undefined;
  });
  return tokenRequest;
}

function igdbRequest(endpoint, query, clientId, token) {
  if (pendingRequests >= MAX_PENDING_REQUESTS) {
    throw new IgdbServiceError(503, 'IGDB_QUEUE_BUSY', '게임 조회가 지연되고 있습니다. 잠시 후 다시 시도해 주세요.', { retryAfter: 2 });
  }

  pendingRequests += 1;
  const request = requestTail.then(async () => {
    const remaining = igdbRetryAt - Date.now();
    if (remaining > 0) throw rateLimitError(Math.ceil(remaining / 1000));

    const wait = nextRequestAt - performance.now();
    if (wait > 0) await delay(Math.ceil(wait));
    nextRequestAt = performance.now() + IGDB_REQUEST_INTERVAL_MS;

    try {
      return await postJson(`${IGDB_URL}/${endpoint}`, 'IGDB', {
        headers: {
          Accept: 'application/json',
          'Client-ID': clientId,
          Authorization: `Bearer ${token.value}`,
        },
        body: query,
      });
    } catch (error) {
      if (error.code === 'IGDB_RATE_LIMITED') igdbRetryAt = Date.now() + error.retryAfter * 1000;
      throw error;
    }
  });
  requestTail = request.catch(() => {});
  return request.finally(() => {
    pendingRequests -= 1;
  });
}

async function loadRecords(endpoint, query) {
  const clientId = process.env.TWITCH_CLIENT_ID?.trim();
  const clientSecret = process.env.TWITCH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new IgdbServiceError(503, 'TWITCH_CREDENTIALS_MISSING', '서버에 TWITCH_CLIENT_ID와 TWITCH_CLIENT_SECRET을 설정하세요.');
  }

  const token = await getToken(clientId, clientSecret);
  let records;
  try {
    records = await igdbRequest(endpoint, query, clientId, token);
  } catch (error) {
    if (error.upstreamStatus !== 401) throw error;
    if (cachedToken === token) cachedToken = undefined;
    records = await igdbRequest(endpoint, query, clientId, await getToken(clientId, clientSecret));
  }

  if (!Array.isArray(records) || !records.every((record) => Number.isInteger(record?.id) && typeof record.name === 'string')) {
    throw new IgdbServiceError(502, 'IGDB_INVALID_RESPONSE', 'IGDB 목록 응답 형식이 올바르지 않습니다.');
  }

  return [...new Map(records.map((record) => [record.id, record])).values()];
}

function getRecords(endpoint, query, ttl) {
  const key = `${endpoint}:${query}`;
  const cached = cachedQueries.get(key);
  if (cached?.expiresAt > Date.now()) return Promise.resolve(cached.records);
  cachedQueries.delete(key);

  const pending = pendingQueries.get(key);
  if (pending) return pending;
  if (pendingQueries.size >= MAX_PENDING_REQUESTS) {
    return Promise.reject(new IgdbServiceError(503, 'IGDB_QUEUE_BUSY', '게임 조회가 지연되고 있습니다. 잠시 후 다시 시도해 주세요.', { retryAfter: 2 }));
  }
  const request = loadRecords(endpoint, query).then((records) => {
    if (cachedQueries.size >= MAX_CACHE_ENTRIES) cachedQueries.delete(cachedQueries.keys().next().value);
    cachedQueries.set(key, { records, expiresAt: Date.now() + ttl });
    return records;
  }).finally(() => {
    pendingQueries.delete(key);
  });
  pendingQueries.set(key, request);
  return request;
}

function queryGames(clauses, after, limit, order, fields = GAME_FIELDS) {
  const filters = after === null ? clauses : [...clauses, `id > ${after}`];
  const where = filters.length ? `where ${filters.join(' & ')}; ` : '';
  const query = `fields ${fields.join(',')}; ${where}sort ${order}; limit ${limit};`;
  return getRecords('games', query, 60_000);
}

async function queryClassifiedStoreGames(clauses, after, limit) {
  // Expanding card fields in the same IGDB query as the relationship filters can time out.
  const matches = await queryGames(clauses, after, limit, 'id asc', ['id', 'name']);
  if (!matches.length) return [];
  const ids = matches.map(({ id }) => id);
  return queryGames([`id = (${ids.join(',')})`], null, ids.length, 'id asc');
}

async function queryUbisoftGames(clauses, after, limit) {
  const result = [];
  const batchLimit = Math.max(25, limit);
  let cursor = after;
  while (result.length < limit) {
    const batch = await queryGames(clauses, cursor, batchLimit, 'id asc');
    result.push(...batch.filter(getUbisoftProductUrl));
    if (batch.length < batchLimit) break;
    cursor = batch.at(-1).id;
  }
  return result.slice(0, limit);
}

export function getIgdbGames({ genres, after, limit, sort, store, device }) {
  const clauses = [];
  if (sort === 'popular') clauses.push('total_rating_count > 0');
  if (genres.length) clauses.push(`genres = (${genres.join(',')})`);
  if (device) clauses.push(`platforms = (${DEVICE_FILTERS.get(device).ids.join(',')})`);
  if (store) {
    const { websiteType, externalSource, websitePrefix } = STORE_FILTERS.get(store);
    if (websitePrefix) {
      clauses.push(`websites.url ~ "${websitePrefix}"*`);
      return queryUbisoftGames(clauses, after, limit);
    }
    clauses.push(`(websites.type = ${websiteType} | external_games.external_game_source = ${externalSource})`);
    return queryClassifiedStoreGames(clauses, after, limit);
  }
  const order = sort === 'popular' ? 'total_rating_count desc' : 'id asc';
  return queryGames(clauses, after, limit, order);
}

export async function getIgdbGenres() {
  const genres = [];
  let after = 0;
  while (true) {
    const batch = await getRecords('genres', `fields id,name; where id > ${after}; sort id asc; limit 500;`, 3_600_000);
    genres.push(...batch);
    if (batch.length < 500) return genres;
    after = batch.at(-1).id;
  }
}
