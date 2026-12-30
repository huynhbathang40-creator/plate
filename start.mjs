#!/usr/bin/env node
// Starts Plate on this computer only: `node start.mjs`. Needs Node 20+ and nothing else, because dist/ is ready to use.
// The security policy below stops the page from sending anything to another address.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const port = Number(process.env.PORT ?? 4300);
const url = `http://localhost:${port}`;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/ is missing. Run: npm install && npm run build');
  process.exit(1);
}

const server = createServer((req, res) => {
  let file;
  try {
    file = path.join(dist, path.normalize(decodeURIComponent(new URL(req.url ?? '/', url).pathname)));
  } catch {
    file = '';
  }
  if (file === dist + path.sep) file = path.join(dist, 'index.html');
  if (!file.startsWith(dist + path.sep) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': file.includes(`${path.sep}assets${path.sep}`) ? 'max-age=31536000, immutable' : 'no-cache',
  });
  createReadStream(file).pipe(res);
});

const open = () => {
  if (process.platform === 'darwin' && !process.env.PLATE_NO_OPEN)
    spawn('open', ['-a', 'Google Chrome', url], { stdio: 'ignore' }).on('error', () => undefined);
};
server.on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.error(`Port ${port} is in use. Plate may already be open at ${url}`);
  process.exit(1);
});
server.listen(port, 'localhost', () => {
  console.log(`Plate is running at ${url}\nKeep this window open. Press Control+C to stop.`);
  open();
});
