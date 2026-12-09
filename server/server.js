import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import chatRouter from './routes/chat.js';
import chartsRouter from './routes/charts.js';
import gamesRouter from './routes/games.js';
import genresRouter from './routes/genres.js';
import recommendationsRouter from './routes/recommendations.js';
import { IgdbServiceError } from './services/igdb.js';

const production = process.env.NODE_ENV === 'production';
if (!production) {
  dotenv.config({
    path: fileURLToPath(new URL('./.env', import.meta.url)),
    quiet: true,
  });
}

const app = express();
app.disable('x-powered-by');
const host = production ? '0.0.0.0' : '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const frontendDirectory = fileURLToPath(
  new URL('../projects/game-recommend/', import.meta.url),
);
const portfolioIndex = fileURLToPath(new URL('../index.html', import.meta.url));
const portfolioAssets = fileURLToPath(new URL('../portfolio/', import.meta.url));
const repositoryUrl = new URL('../', import.meta.url);

if (production) {
  const frontendOrigin = process.env.FRONTEND_ORIGIN?.trim();
  if (!/^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.github\.io$/.test(frontendOrigin ?? '')) {
    console.error('FRONTEND_ORIGIN must be the exact HTTPS GitHub Pages origin.');
    process.exit(1);
  }
  const methods = ['GET', 'HEAD', 'POST'];
  const frontendCors = cors({ origin: frontendOrigin, methods, allowedHeaders: ['Content-Type'], exposedHeaders: ['Retry-After'] });
  app.use('/api', (request, response, next) => {
    const origin = request.get('Origin');
    response.vary('Origin');
    if (origin === undefined) return next();
    if (origin !== frontendOrigin) return response.status(403).json({ error: 'Origin not allowed' });
    if (request.method === 'OPTIONS') {
      response.vary('Access-Control-Request-Method');
      response.vary('Access-Control-Request-Headers');
      const method = request.get('Access-Control-Request-Method');
      const headers = (request.get('Access-Control-Request-Headers') ?? '').toLowerCase().split(',').map((name) => name.trim()).filter(Boolean);
      if (!methods.includes(method) || headers.some((name) => name !== 'content-type')) {
        return response.status(403).json({ error: 'Preflight not allowed' });
      }
    }
    return frontendCors(request, response, next);
  });
} else {
  app.use('/api', cors({
    origin: /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/,
  }));
}

app.use('/api/chat', chatRouter);
app.use('/api', express.json());

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' });
});

app.use('/api/games', gamesRouter);
app.use('/api/genres', genresRouter);
app.use('/api/charts', chartsRouter);
app.use('/api/recommendations', recommendationsRouter);

if (!production) {
  app.get(['/', '/index.html'], (_request, response) => response.sendFile(portfolioIndex));
  for (const file of ['api-client.js', 'api-settings.js']) {
    const path = fileURLToPath(new URL(file, repositoryUrl));
    app.get(`/${file}`, (_request, response) => response.sendFile(path));
  }
  app.use('/portfolio', express.static(portfolioAssets));
  app.use('/projects/game-recommend', express.static(frontendDirectory));
}

app.use((_request, response) => {
  response.status(404).json({ error: 'Not found' });
});

app.use((error, _request, response, next) => {
  if (response.headersSent) {
    return next(error);
  }

  if (error instanceof IgdbServiceError) {
    if (error.retryAfter !== undefined) response.set('Retry-After', String(error.retryAfter));
    return response.status(error.status).json({ error: { code: error.code, message: error.message } });
  }

  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  const message = status === 500 ? 'Internal server error' : 'Request could not be processed';
  response.status(status).json({ error: message });
});

app.listen(port, host, (error) => {
  if (error) {
    console.error(`GAMAC 서버를 시작할 수 없습니다: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  console.log(`GAMAC: http://${host}:${port}/`);
});
