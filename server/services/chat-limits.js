const MINUTE = 60_000;
const DAY = 86_400_000;

function setting(name, fallback, min, max) {
  const raw = process.env[name]?.trim();
  const value = /^\d+$/.test(raw ?? '') ? Number(raw) : NaN;
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;
}

export function chatLimits() {
  return {
    perIp: setting('CHAT_IP_REQUESTS_PER_MINUTE', 2, 1, 120),
    perMinute: setting('CHAT_REQUESTS_PER_MINUTE', 3, 1, 1200),
    perDay: setting('CHAT_REQUESTS_PER_DAY', 30, 1, 20_000),
    concurrent: setting('CHAT_MAX_CONCURRENT', 1, 1, 20),
    outputTokens: setting('CHAT_MAX_OUTPUT_TOKENS', 256, 128, 700),
    timeoutMs: setting('CHAT_TIMEOUT_MS', process.env.NODE_ENV === 'production' ? 30_000 : 15_000, 1000, 60_000),
  };
}

export function createChatQuota(limits) {
  let minute = -1;
  let day = -1;
  let minuteRequests = 0;
  let dayRequests = 0;
  let active = 0;
  const clients = new Map();

  return function reserve(ip) {
    const now = Date.now();
    const currentMinute = Math.floor(now / MINUTE);
    const currentDay = Math.floor(now / DAY);
    if (minute !== currentMinute) {
      minute = currentMinute;
      minuteRequests = 0;
      clients.clear();
    }
    if (day !== currentDay) {
      day = currentDay;
      dayRequests = 0;
    }

    const clientRequests = clients.get(ip) ?? 0;
    if (dayRequests >= limits.perDay) return { retryAfter: Math.ceil(((day + 1) * DAY - now) / 1000) };
    if (minuteRequests >= limits.perMinute || clientRequests >= limits.perIp) {
      return { retryAfter: Math.ceil(((minute + 1) * MINUTE - now) / 1000) };
    }
    if (active >= limits.concurrent) return { retryAfter: 2 };

    clients.set(ip, clientRequests + 1);
    minuteRequests += 1;
    dayRequests += 1;
    active += 1;
    return { release: () => { active -= 1; } };
  };
}
