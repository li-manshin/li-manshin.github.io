import apiOrigin from './api-settings.js';

export const remoteApi = Boolean(apiOrigin);
export const staticDemo = window.location.protocol === 'file:' || (!remoteApi && (
  apiOrigin === '' || window.location.hostname.endsWith('.github.io')
));

export function apiUrl(path) {
  return remoteApi ? new URL(path, apiOrigin).href : path;
}
