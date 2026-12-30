import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getGcpConfig } from './services/gcpAuth.js';
import { cloudSaveStore, type SaveSlotDocument } from './services/firestoreStore.js';
import {
  generateCloudDialogue,
  generateCloudRewrite,
  type CloudDialogueRequest,
  type CloudRewriteRequest,
} from './services/geminiNarrative.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 8080);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream',
  '.symbols': 'application/octet-stream',
};

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJsonBody<T>(req: http.IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > 1_048_576) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return (text ? JSON.parse(text) : {}) as T;
}

function serveStaticFile(reqUrl: string, res: http.ServerResponse): void {
  if (!fs.existsSync(DIST_DIR)) {
    sendJson(res, 503, { error: 'Frontend dist/ not built yet. Run npm run build first.' });
    return;
  }

  const pathname = reqUrl.split('?')[0];
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // Do not return index.html for missing Unity WebGL build probes (so frontend probe accurately detects absence)
    if (pathname.startsWith('/unity-build/')) {
      sendJson(res, 404, { error: 'Unity WebGL build artifact not found' });
      return;
    }
    filePath = path.join(DIST_DIR, 'index.html');
  }

  // Handle Unity WebGL pre-compressed .gz / .br artifacts cleanly
  let contentEncoding: string | undefined;
  let effectivePath = filePath;
  if (filePath.endsWith('.gz')) {
    contentEncoding = 'gzip';
    effectivePath = filePath.slice(0, -3);
  } else if (filePath.endsWith('.br')) {
    contentEncoding = 'br';
    effectivePath = filePath.slice(0, -3);
  }

  const ext = path.extname(effectivePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl =
    pathname.startsWith('/assets/') || pathname.startsWith('/unity-build/Build/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache';

  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  };
  if (contentEncoding) {
    headers['Content-Encoding'] = contentEncoding;
  }

  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const method = req.method || 'GET';
  const url = req.url || '/';
  const pathname = url.split('?')[0];

  try {
    // 1. Health & Cloud Capability Check
    if (method === 'GET' && pathname === '/api/health') {
      const cfg = getGcpConfig();
      sendJson(res, 200, {
        ok: true,
        service: 'ink-destiny-3d',
        runtime: process.env.K_SERVICE ? 'cloud-run' : 'node-local',
        firestore: cfg.firestoreEnabled ? 'firestore' : 'memory',
        aiProvider: cfg.aiProvider,
        model: cfg.geminiModel,
      });
      return;
    }

    // 2. Vertex AI / Gemini Cloud Dialogue Endpoint
    if (method === 'POST' && pathname === '/api/dialogue') {
      const body = await readJsonBody<CloudDialogueRequest>(req);
      const result = await generateCloudDialogue(body);
      if (!result) {
        sendJson(res, 200, { fallback: true });
        return;
      }
      sendJson(res, 200, { fallback: false, result });
      return;
    }

    // 3. Vertex AI / Gemini Cloud Script Rewrite Endpoint
    if (method === 'POST' && pathname === '/api/rewrite') {
      const body = await readJsonBody<CloudRewriteRequest>(req);
      const result = await generateCloudRewrite(body);
      if (!result) {
        sendJson(res, 200, { fallback: true });
        return;
      }
      sendJson(res, 200, { fallback: false, result });
      return;
    }

    // 4. Cloud Save & Load (Firestore + local memory fallback)
    if (pathname.startsWith('/api/saves/')) {
      const slotId = decodeURIComponent(pathname.slice('/api/saves/'.length));
      if (method === 'GET') {
        const data = await cloudSaveStore.loadSlot(slotId);
        sendJson(res, 200, data);
        return;
      }
      if (method === 'PUT') {
        const body = await readJsonBody<SaveSlotDocument>(req);
        const saved = await cloudSaveStore.saveSlot({ ...body, slotId });
        sendJson(res, 200, saved);
        return;
      }
    }

    // 5. Community / Multi-Story Pack Catalog
    if (method === 'GET' && pathname === '/api/stories') {
      const list = await cloudSaveStore.listStories();
      sendJson(res, 200, list);
      return;
    }

    // 6. Serve Lightweight 3D Frontend Bundle
    if (method === 'GET' || method === 'HEAD') {
      serveStaticFile(url, res);
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    sendJson(res, 500, { error: message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const cfg = getGcpConfig();
  console.log(
    `[ink-destiny-3d] Cloud Run server listening on http://0.0.0.0:${PORT} (firestore=${cfg.firestoreEnabled}, ai=${cfg.aiProvider})`
  );
});
