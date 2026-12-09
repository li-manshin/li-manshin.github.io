import { copyFile, lstat, mkdir, mkdtemp, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'dist');
const output = join(dist, 'pages');
const configuredOrigin = process.env.API_ORIGIN?.trim();
const apiOrigin = configuredOrigin ? URL.parse(configuredOrigin) : null;
if (configuredOrigin && (!apiOrigin || apiOrigin.protocol !== 'https:'
  || (configuredOrigin !== apiOrigin.origin && configuredOrigin !== `${apiOrigin.origin}/`))) {
  throw new Error('API_ORIGIN must be a public HTTPS origin without credentials, a path, query, or fragment.');
}

// Keep the Pages artifact limited to files the browser uses.
const files = [
  'api-client.js',
  'index.html',
  'portfolio/chat-profile.js',
  'portfolio/chat.js',
  'portfolio/contact.js',
  'portfolio/profile.js',
  'portfolio/profile.json',
  'portfolio/style.css',
  ...[
    'index.html',
    'charts.html',
    'detail.html',
    'recommend.html',
    'assets/demo-games.json',
    'css/charts.css',
    'css/detail.css',
    'css/header.css',
    'css/home.css',
    'css/recommend.css',
    'css/style.css',
    'js/api.js',
    'js/chart-rules.js',
    'js/charts.js',
    'js/demo-data.js',
    'js/detail.js',
    'js/filter.js',
    'js/game-card.js',
    'js/header.js',
    'js/home.js',
    'js/main.js',
    'js/recommend.js',
  ].map((file) => `projects/game-recommend/${file}`),
];

async function checkDirectory(path) {
  const entry = await lstat(path).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (entry && (!entry.isDirectory() || await realpath(path) !== path)) {
    throw new Error(`Expected an ordinary build directory: ${path}`);
  }
}

for (const file of files) {
  const source = join(root, file);
  if (!(await lstat(source)).isFile() || await realpath(source) !== source) {
    throw new Error(`Expected an ordinary site file: ${file}`);
  }
}

await mkdir(dist, { recursive: true });
await checkDirectory(dist);
await checkDirectory(output);
const staging = await mkdtemp(join(dist, 'pages-build-'));
try {
  for (const file of files) {
    const destination = join(staging, file);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(join(root, file), destination);
  }
  await writeFile(join(staging, 'api-settings.js'), `export default ${JSON.stringify(apiOrigin?.origin ?? '')};\n`);
  await checkDirectory(output);
  await rm(output, { recursive: true, force: true });
  await rename(staging, output);
} finally {
  await rm(staging, { recursive: true, force: true });
}

console.log(`Built ${files.length + 1} files in dist/pages/`);
