'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || 4180);
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_FILE = path.join(DATA_DIR, 'planner-db.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const DEFAULT_CHANNELS = [
  { id: 'instagram', name: 'Instagram', color: '#C13584' },
  { id: 'facebook', name: 'Facebook', color: '#1877F2' },
  { id: 'x-twitter', name: 'X (Twitter)', color: '#1F2937' },
  { id: 'tiktok', name: 'TikTok', color: '#111827' },
  { id: 'youtube', name: 'YouTube', color: '#DC2626' },
  { id: 'linkedin', name: 'LinkedIn', color: '#0A66C2' },
];

const DEFAULT_SETTINGS = {
  weeklyTargets: { videos: 3, posts: 2, stories: 2 },
  rowsPerPage: 10,
};

function createInitialPosts() {
  return [];
}

function normalizePost(raw) {
  const validStatuses = ['Draft', 'Scheduled', 'Published', 'Postponed'];
  const validTypes = ['Image', 'Video', 'Carousel', 'Story', 'Link Post'];
  const validPriorities = ['Normal', 'High', 'Urgent'];

  const status = validStatuses.includes(raw.status) ? raw.status : 'Draft';
  const published = status === 'Published' ? true : Boolean(raw.published);
  const resolvedStatus = published ? 'Published' : status === 'Published' ? 'Scheduled' : status;

  return {
    id: raw.id || `post_${crypto.randomUUID()}`,
    title: String(raw.title || '').trim(),
    publishDate: /^\d{4}-\d{2}-\d{2}$/.test(raw.publishDate)
      ? raw.publishDate
      : new Date().toISOString().slice(0, 10),
    channels: Array.from(
      new Set((Array.isArray(raw.channels) ? raw.channels : []).map((c) => String(c).trim()).filter(Boolean))
    ),
    status: resolvedStatus,
    published,
    type: validTypes.includes(raw.type) ? raw.type : 'Image',
    link: String(raw.link || '').trim(),
    priority: validPriorities.includes(raw.priority) ? raw.priority : 'Normal',
    assignee: String(raw.assignee || '').trim(),
    notes: String(raw.notes || '').trim(),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function ensureDbFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      schemaVersion: 2,
      updatedAt: new Date().toISOString(),
      channels: DEFAULT_CHANNELS,
      settings: DEFAULT_SETTINGS,
      posts: createInitialPosts(),
    };
    writeDb(initial);
  }
}

function readDb() {
  ensureDbFile();
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  return JSON.parse(raw);
}

function writeDb(db) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const next = {
    schemaVersion: 2,
    updatedAt: new Date().toISOString(),
    channels: Array.isArray(db.channels) && db.channels.length > 0 ? db.channels : DEFAULT_CHANNELS,
    settings: {
      weeklyTargets: {
        videos: Number(db.settings?.weeklyTargets?.videos ?? 3),
        posts: Number(db.settings?.weeklyTargets?.posts ?? 2),
        stories: Number(db.settings?.weeklyTargets?.stories ?? 2),
      },
      rowsPerPage: Number(db.settings?.rowsPerPage ?? 10) || 10,
    },
    posts: Array.isArray(db.posts) ? db.posts.map(normalizePost) : [],
  };
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  return next;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) {
        reject(new Error('Request payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, urlPath) {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  try {
    if (urlPath === '/api/health' && req.method === 'GET') {
      const db = readDb();
      sendJson(res, 200, { ok: true, status: 'connected', updatedAt: db.updatedAt, postCount: db.posts.length });
      return;
    }

    if (urlPath === '/api/db' && req.method === 'GET') {
      const db = readDb();
      sendJson(res, 200, db);
      return;
    }

    if (urlPath === '/api/db' && req.method === 'PUT') {
      const body = await parseBody(req);
      if (!body || !Array.isArray(body.posts)) {
        sendJson(res, 400, { error: 'Invalid database payload: posts array required.' });
        return;
      }
      const saved = writeDb(body);
      sendJson(res, 200, saved);
      return;
    }

    if (urlPath === '/api/posts' && req.method === 'POST') {
      const body = await parseBody(req);
      if (!body || !String(body.title || '').trim()) {
        sendJson(res, 400, { error: 'Post title is required.' });
        return;
      }
      const db = readDb();
      const post = normalizePost({
        ...body,
        id: body.id || `post_${crypto.randomUUID()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      db.posts.push(post);
      const saved = writeDb(db);
      sendJson(res, 201, { post, updatedAt: saved.updatedAt });
      return;
    }

    if (urlPath.startsWith('/api/posts/')) {
      const postId = decodeURIComponent(urlPath.slice('/api/posts/'.length));
      const db = readDb();
      const idx = db.posts.findIndex((p) => p.id === postId);

      if (req.method === 'PATCH' || req.method === 'PUT') {
        if (idx === -1) {
          sendJson(res, 404, { error: 'Post not found.' });
          return;
        }
        const body = await parseBody(req);
        const updated = normalizePost({
          ...db.posts[idx],
          ...body,
          id: db.posts[idx].id,
          createdAt: db.posts[idx].createdAt,
          updatedAt: new Date().toISOString(),
        });
        db.posts[idx] = updated;
        const saved = writeDb(db);
        sendJson(res, 200, { post: updated, updatedAt: saved.updatedAt });
        return;
      }

      if (req.method === 'DELETE') {
        if (idx === -1) {
          sendJson(res, 404, { error: 'Post not found.' });
          return;
        }
        db.posts.splice(idx, 1);
        const saved = writeDb(db);
        sendJson(res, 200, { deletedId: postId, updatedAt: saved.updatedAt });
        return;
      }
    }

    if (urlPath === '/api/channels' && req.method === 'PUT') {
      const body = await parseBody(req);
      if (!Array.isArray(body.channels) || body.channels.length === 0) {
        sendJson(res, 400, { error: 'At least one channel is required.' });
        return;
      }
      const db = readDb();
      db.channels = body.channels;
      if (Array.isArray(body.posts)) {
        db.posts = body.posts;
      }
      const saved = writeDb(db);
      sendJson(res, 200, { channels: saved.channels, updatedAt: saved.updatedAt });
      return;
    }

    if (urlPath === '/api/settings' && req.method === 'PUT') {
      const body = await parseBody(req);
      const db = readDb();
      db.settings = {
        weeklyTargets: {
          videos: Number(body.weeklyTargets?.videos ?? db.settings.weeklyTargets.videos),
          posts: Number(body.weeklyTargets?.posts ?? db.settings.weeklyTargets.posts),
          stories: Number(body.weeklyTargets?.stories ?? db.settings.weeklyTargets.stories),
        },
        rowsPerPage: Number(body.rowsPerPage ?? db.settings.rowsPerPage) || 10,
      };
      const saved = writeDb(db);
      sendJson(res, 200, { settings: saved.settings, updatedAt: saved.updatedAt });
      return;
    }

    sendJson(res, 404, { error: 'API endpoint not found.' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
  }
}

function serveStatic(req, res, urlPath) {
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT_DIR, rel);

  // Prevent path traversal and block direct access to server/data files
  if (
    !fullPath.startsWith(ROOT_DIR) ||
    rel.startsWith('data') ||
    rel === 'server.js' ||
    rel.startsWith('.git')
  ) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

ensureDbFile();

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath.startsWith('/api/')) {
    void handleApi(req, res, urlPath);
  } else {
    serveStatic(req, res, urlPath);
  }
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`Social Media Content Planner backend running at http://127.0.0.1:${PORT}`);
  });
}

module.exports = { server, readDb, writeDb, DB_FILE };
