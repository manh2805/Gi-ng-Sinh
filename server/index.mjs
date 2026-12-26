import { execFile } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const envPath = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envPath)) process.loadEnvFile(envPath);

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 1225);
const connectionString = process.env.SQL_CONNECTION_STRING || String.raw`Server=lpc:.\SQLEXPRESS;Database=GiangSinhCuaMinh;Integrated Security=true;Encrypt=false;Connect Timeout=5`;
const sqlScript = fileURLToPath(new URL('./sql-server.ps1', import.meta.url));
const roomId = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/effects.js', ['effects.js', 'text/javascript; charset=utf-8']],
  ['/thu.js', ['thu.js', 'text/javascript; charset=utf-8']],
  ['/assets/dem-giang-sinh.webp', ['assets/dem-giang-sinh.webp', 'image/webp']],
  ['/assets/dem-giang-sinh-mobile.webp', ['assets/dem-giang-sinh-mobile.webp', 'image/webp']],
]);

for (const font of ['lora.ttf', 'lora-italic.ttf', 'be-vietnam-pro.ttf', 'be-vietnam-pro-semibold.ttf']) {
  const path = `assets/fonts/${font}`;
  files.set(`/${path}`, [path, 'font/ttf']);
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function database(payload) {
  return new Promise((resolve, reject) => {
    const sql = execFile('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', sqlScript], {
      env: { ...process.env, SQL_CONNECTION_STRING: connectionString },
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 128 * 1024,
    }, (error, stdout) => {
      if (error) {
        reject(error);
        return;
      }
      try { resolve(JSON.parse(stdout)); } catch (parseError) { reject(parseError); }
    });
    sql.stdin.on('error', reject);
    sql.stdin.end(JSON.stringify(payload), 'utf8');
  });
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new HttpError(415, 'Yêu cầu phải dùng JSON.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 4096) {
      request.resume();
      throw new HttpError(413, 'Nội dung quá dài.');
    }
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!body || Array.isArray(body) || typeof body !== 'object') throw new Error('Object required');
    return body;
  } catch {
    throw new HttpError(400, 'Dữ liệu không hợp lệ.');
  }
}

const server = createServer({ requestTimeout: 20000 }, async (request, response) => {
  response.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');

  try {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = files.get(pathname);
    if (file && ['GET', 'HEAD'].includes(request.method)) {
      const [relativePath, contentType] = file;
      const path = new URL(`../public/${relativePath}`, import.meta.url);
      const info = await stat(path);
      response.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': info.size,
        'Cache-Control': relativePath.startsWith('assets/') ? 'public, max-age=3600' : 'no-cache',
      });
      if (request.method === 'HEAD') response.end();
      else createReadStream(path).on('error', () => response.destroy()).pipe(response);
      return;
    }

    if (request.method === 'GET' && pathname === '/api/health') {
      await database({ action: 'health' });
      sendJson(response, 200, { ok: true });
      return;
    }

    const match = /^\/api\/rooms\/([^/]+)(?:\/(round|wish))?$/.exec(pathname);
    if (!match || !roomId.test(match[1])) throw new HttpError(404, 'Không tìm thấy trang.');
    const [, room, action = 'state'] = match;
    if (action === 'state' && request.method === 'GET') {
      sendJson(response, 200, await database({ action, room }));
      return;
    }

    if (action === 'state' || request.method !== 'POST') throw new HttpError(405, 'Phương thức không hỗ trợ.');
    const { id, name, message, score } = await readJson(request);
    if (typeof id !== 'string' || !roomId.test(id)) throw new HttpError(400, 'Mã lượt gửi không hợp lệ.');
    const payload = { action, room, id };
    if (action === 'round') {
      if (!Number.isInteger(score) || score < 0 || score > 100) throw new HttpError(400, 'Điểm không hợp lệ.');
      payload.score = score;
    } else {
      if (typeof name !== 'string' || typeof message !== 'string' || !name.trim() || !message.trim() || name.trim().length > 32 || message.trim().length > 280) {
        throw new HttpError(400, 'Nhập tên và lời nhắn dài tối đa 280 ký tự.');
      }
      payload.name = name.trim();
      payload.message = message.trim();
    }
    sendJson(response, 200, await database(payload));
  } catch (error) {
    if (error instanceof HttpError) sendJson(response, error.status, { error: error.message });
    else {
      console.error(error.message);
      if (!response.headersSent) sendJson(response, 503, { error: 'Chưa kết nối được bộ nhớ. Thử lại sau nhé.' });
      else response.end();
    }
  }
});

server.listen(port, host, () => console.log(`Giáng sinh của mình đang chạy ở http://${host}:${port}`));
