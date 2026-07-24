import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

const root = path.resolve(process.argv[2] || 'dist');
const host = '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.mp4', 'video/mp4'],
]);

function insideRoot(file) {
  return file === root || file.startsWith(root + path.sep);
}

function sendText(response, status, text) {
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(text);
}

createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method || '')) {
    sendText(response, 405, 'Method Not Allowed');
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(
      new URL(request.url || '/', 'http://localhost').pathname,
    );
  } catch {
    sendText(response, 400, 'Bad Request');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = path.resolve(root, `.${pathname}`);
  if (!insideRoot(file)) {
    sendText(response, 403, 'Forbidden');
    return;
  }

  let info;
  try {
    info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
  } catch {
    sendText(response, 404, 'Not Found');
    return;
  }

  const extension = path.extname(file).toLowerCase();
  const headers = {
    'Content-Type': mime.get(extension) || 'application/octet-stream',
    'Content-Length': info.size,
  };
  let start = 0;
  let end = info.size - 1;
  let status = 200;

  if (extension === '.mp4') {
    headers['Accept-Ranges'] = 'bytes';
    const range = request.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        response.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
        response.end();
        return;
      }
      start = match[1] ? Number(match[1]) : 0;
      end = match[2] ? Number(match[2]) : info.size - 1;
      if (start > end || end >= info.size) {
        response.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
        response.end();
        return;
      }
      status = 206;
      headers['Content-Length'] = end - start + 1;
      headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
    }
  }

  response.writeHead(status, headers);
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(file, { start, end }).pipe(response);
}).listen(port, host, () => {
  console.log(`Pages preview listening on http://${host}:${port}`);
});
