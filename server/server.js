import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import chatRouter from './routes/chat.js';
import gamesRouter from './routes/games.js';
import genresRouter from './routes/genres.js';
import { IgdbServiceError } from './services/igdb.js';

dotenv.config({
  path: fileURLToPath(new URL('./.env', import.meta.url)),
  quiet: true,
});

const app = express();
const host = '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const frontendDirectory = fileURLToPath(
  new URL('../projects/game-recommend/', import.meta.url),
);
const portfolioIndex = fileURLToPath(new URL('../index.html', import.meta.url));
const portfolioAssets = fileURLToPath(new URL('../portfolio/', import.meta.url));

if (process.env.NODE_ENV !== 'production') {
  app.use('/api', cors({
    origin: /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/,
  }));
}

app.use('/api', express.json());

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' });
});

app.use('/api/games', gamesRouter);
app.use('/api/genres', genresRouter);
app.use('/api/chat', chatRouter);

app.get(['/', '/index.html'], (_request, response) => response.sendFile(portfolioIndex));
app.use('/portfolio', express.static(portfolioAssets));
app.use('/projects/game-recommend', express.static(frontendDirectory));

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
