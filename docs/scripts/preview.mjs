import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const outputDirectory = resolve(
  fileURLToPath(new URL('../out/', import.meta.url)),
);
const port = Number(process.env.PORT ?? 4173);
const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.txt', 'text/x-component; charset=utf-8'],
  ['.woff2', 'font/woff2'],
]);

const resolveOutputFile = async (requestPath) => {
  const decodedPath = decodeURIComponent(requestPath);
  const requestFile = resolve(outputDirectory, `.${decodedPath}`);

  if (
    requestFile !== outputDirectory &&
    !requestFile.startsWith(`${outputDirectory}${sep}`)
  ) {
    return null;
  }

  const candidates = [requestFile];
  if (decodedPath.endsWith('/')) {
    candidates.push(resolve(requestFile, 'index.html'));
  } else if (!extname(decodedPath)) {
    candidates.push(`${requestFile}.html`, resolve(requestFile, 'index.html'));
  }

  for (const candidate of candidates) {
    try {
      const fileStats = await stat(candidate);
      if (fileStats.isFile()) return candidate;
    } catch {
      // Try the next static-export path candidate.
    }
  }

  return null;
};

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let requestPath;
  try {
    requestPath = new URL(request.url ?? '/', 'http://localhost').pathname;
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }

  let outputFile;
  try {
    outputFile = await resolveOutputFile(requestPath);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }

  if (!outputFile) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }

  response.writeHead(200, {
    'Cache-Control': 'no-store',
    'Content-Type':
      contentTypes.get(extname(outputFile)) ?? 'application/octet-stream',
  });

  if (request.method === 'HEAD') {
    response.end();
    return;
  }

  createReadStream(outputFile).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`Static docs preview: http://127.0.0.1:${port}\n`);
});
