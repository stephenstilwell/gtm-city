import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicRoot = fileURLToPath(new URL('../public', import.meta.url));
const snapshot = new URL('../.local/market.json', import.meta.url);
const port = Number(process.env.PORT ?? 4173);
const privateMode = process.argv.includes('--private');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };

createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    if (pathname === '/private/market') {
      const host = request.headers.host;
      const { origin } = request.headers;
      if (!privateMode || ![`127.0.0.1:${port}`, `localhost:${port}`].includes(host) ||
          (origin && origin !== `http://${host}`) || !['same-origin', undefined].includes(request.headers['sec-fetch-site'])) {
        response.writeHead(404).end();
        return;
      }
      const body = await readFile(snapshot);
      const { expiresAt } = JSON.parse(body);
      if (expiresAt && !(Date.parse(expiresAt) > Date.now())) {
        response.writeHead(404, { 'Cache-Control': 'no-store' }).end();
        return;
      }
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(request.method === 'GET' ? body : undefined);
      return;
    }
    const path = resolve(publicRoot, '.' + (pathname === '/' ? '/index.html' : pathname));
    const type = types[extname(path)];
    if (!path.startsWith(publicRoot + sep) || !type) { response.writeHead(404).end(); return; }
    const body = await readFile(path);
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    response.end(request.method === 'GET' ? body : undefined);
  } catch (error) {
    response.writeHead(error instanceof URIError ? 400 : error.code === 'ENOENT' ? 404 : 500).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`GTM City: http://127.0.0.1:${port}${privateMode ? '/?private' : ''}`));
