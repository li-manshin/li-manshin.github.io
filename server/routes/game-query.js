import { getIgdbGenres } from '../services/igdb.js';

export function positiveInteger(value, max = 2_147_483_647) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value)) return null;
  const number = Number(value);
  return number <= max ? number : null;
}

export function parseGenreIds(value) {
  if (value === undefined) return [];
  if (typeof value !== 'string' || value.length > 549) return null;
  const ids = value.split(',').map((id) => positiveInteger(id));
  if (ids.length > 50 || ids.includes(null)) return null;
  return [...new Set(ids)].sort((a, b) => a - b);
}

export async function areKnownGenreIds(ids) {
  if (!ids.length) return true;
  const known = new Set((await getIgdbGenres()).map(({ id }) => id));
  return ids.every((id) => known.has(id));
}
