import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_BODY_BYTES = 1024 * 1024;
const subscribers = new Map();

fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({ rooms: {}, createdAt: new Date().toISOString() }, null, 2));
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

function readDb() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (error) {
    console.error('Database read failed:', error);
    return { rooms: {}, createdAt: new Date().toISOString() };
  }
}

function writeDb(db) {
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > MAX_BODY_BYTES) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function safeString(value, max = 240) {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, max);
}

function normalizeTime(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.min(number, 24 * 60 * 60);
}

function roomId() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function commentId() {
  return crypto.randomBytes(8).toString('hex');
}

function guessMediaKind(url) {
  if (!url) return 'manual';
  if (/youtu\.be|youtube\.com/i.test(url)) return 'youtube';
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return 'direct-video';
  return 'external';
}

function publish(roomIdValue, event) {
  const set = subscribers.get(roomIdValue);
  if (!set) return;
  const payload = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
  for (const res of set) {
    try {
      res.write(payload);
    } catch {
      set.delete(res);
    }
  }
}

function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  const resolved = path.normalize(path.join(PUBLIC_DIR, pathname));

  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': mimeTypes[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600'
  });
  fs.createReadStream(filePath).pipe(res);
}

async function routeApi(req, res, url) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return true;
  }

  if (url.pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, app: 'Epicenter', time: new Date().toISOString() });
    return true;
  }

  if (url.pathname === '/api/rooms' && req.method === 'POST') {
    const body = await readBody(req);
    const id = roomId();
    const mediaUrl = safeString(body.mediaUrl, 1000);
    const room = {
      id,
      title: safeString(body.title, 80) || 'Untitled watch room',
      hostName: safeString(body.hostName, 60) || 'Host',
      mediaUrl,
      mediaKind: safeString(body.mediaKind, 40) || guessMediaKind(mediaUrl),
      description: safeString(body.description, 500),
      createdAt: new Date().toISOString(),
      state: {
        currentTime: normalizeTime(body.currentTime),
        isPlaying: false,
        lastUpdatedAt: Date.now(),
        lastUpdatedBy: 'system'
      },
      comments: []
    };
    const db = readDb();
    db.rooms[id] = room;
    writeDb(db);
    sendJson(res, 201, { room });
    return true;
  }

  const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)$/i);
  if (roomMatch && req.method === 'GET') {
    const db = readDb();
    const room = db.rooms[roomMatch[1].toUpperCase()];
    if (!room) return sendJson(res, 404, { error: 'Room not found' });
    sendJson(res, 200, { room });
    return true;
  }

  const commentsMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/comments$/i);
  if (commentsMatch && req.method === 'POST') {
    const id = commentsMatch[1].toUpperCase();
    const body = await readBody(req);
    const text = safeString(body.text, 1000);
    if (!text) return sendJson(res, 400, { error: 'Comment text is required' });

    const db = readDb();
    const room = db.rooms[id];
    if (!room) return sendJson(res, 404, { error: 'Room not found' });

    const comment = {
      id: commentId(),
      roomId: id,
      userName: safeString(body.userName, 60) || 'Guest',
      text,
      timestamp: normalizeTime(body.timestamp),
      spoiler: Boolean(body.spoiler),
      emoji: safeString(body.emoji, 12),
      createdAt: new Date().toISOString()
    };
    room.comments.push(comment);
    room.comments = room.comments.slice(-1000);
    writeDb(db);
    publish(id, { type: 'comment', comment, roomId: id });
    sendJson(res, 201, { comment });
    return true;
  }

  const stateMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/state$/i);
  if (stateMatch && req.method === 'POST') {
    const id = stateMatch[1].toUpperCase();
    const body = await readBody(req);
    const db = readDb();
    const room = db.rooms[id];
    if (!room) return sendJson(res, 404, { error: 'Room not found' });

    room.state = {
      currentTime: normalizeTime(body.currentTime),
      isPlaying: Boolean(body.isPlaying),
      lastUpdatedAt: Date.now(),
      lastUpdatedBy: safeString(body.userName, 60) || 'Guest'
    };
    writeDb(db);
    publish(id, { type: 'state', state: room.state, roomId: id });
    sendJson(res, 200, { state: room.state });
    return true;
  }

  const eventsMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/events$/i);
  if (eventsMatch && req.method === 'GET') {
    const id = eventsMatch[1].toUpperCase();
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ type: 'connected', roomId: id })}\n\n`);
    const set = subscribers.get(id) || new Set();
    set.add(res);
    subscribers.set(id, set);
    req.on('close', () => set.delete(res));
    return true;
  }

  return false;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) {
      const handled = await routeApi(req, res, url);
      if (!handled) sendJson(res, 404, { error: 'Not found' });
      return;
    }
    serveStatic(req, res, url);
  } catch (error) {
    console.error(error);
    sendJson(res, error.message === 'Invalid JSON' ? 400 : 500, { error: error.message || 'Server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Epicenter is running at http://localhost:${PORT}`);
});
