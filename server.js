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
  const nowIso = new Date().toISOString();
  const dec2026 = [
    ['sample_dec_03', 'Ayurvedic Winter Immunity Tips', '2026-12-03', ['Instagram', 'Facebook'], 'Published', 'Story', 'https://www.instagram.com/stories/wellness-immunity', 'Normal', 'Social Media Coordinator', '3-frame herbal immunity morning routine'],
    ['sample_2', 'Vaidyaratnam – Traditional Ayurvedic Wellness', '2026-12-07', ['Facebook', 'Instagram', 'YouTube'], 'Published', 'Video', 'https://www.youtube.com/watch?v=traditional-wellness', 'High', 'Videographer', 'Traditional formulation heritage reel'],
    ['sample_dec_10', 'Winter Dosha Balance – Vata Care Guide', '2026-12-10', ['Instagram', 'LinkedIn'], 'Published', 'Carousel', 'https://www.instagram.com/p/winter-vata-care', 'Normal', 'Graphic Designer', '5-slide Vata balancing checklist'],
    ['sample_1', "Doctor's Talk – Benefits of Ayurvedic Lifestyle", '2026-12-14', ['YouTube', 'Instagram'], 'Published', 'Video', 'https://www.youtube.com/watch?v=doctors-talk-lifestyle', 'High', 'Dr. Nair & Videographer', 'Weekly physician talk episode'],
    ['sample_3', 'Customer Testimonial – Client Experience', '2026-12-15', ['Instagram', 'TikTok'], 'Published', 'Video', 'https://www.instagram.com/reel/client-testimonial', 'Normal', 'Content Editor', 'Guest recovery interview'],
    ['sample_5', 'Daily Ayurvedic Health Tip', '2026-12-16', ['Instagram', 'Facebook'], 'Published', 'Story', 'https://www.instagram.com/stories/daily-health-tip', 'Normal', 'Marketing Manager', 'Warm water & ginger morning tip'],
    ['sample_4', 'Kerala Ayurvedic Massage – Treatment Experience', '2026-12-18', ['Instagram', 'Facebook', 'LinkedIn'], 'Scheduled', 'Carousel', '', 'High', 'Graphic Designer', 'Abhyanga & Shirodhara treatment highlights'],
    ['sample_dec_21', 'Winter Solstice Mindfulness & Pranayama', '2026-12-21', ['Instagram', 'Facebook'], 'Scheduled', 'Story', '', 'Normal', 'Yoga Instructor', 'Guided 2-minute breathing story'],
    ['sample_6', 'Christmas Wellness Offer', '2026-12-23', ['Instagram', 'Facebook', 'X (Twitter)'], 'Scheduled', 'Image', '', 'Urgent', 'Marketing Manager', 'Festive package banner & promo code'],
    ['sample_7', 'Ayurvedic Treatment Benefits', '2026-12-26', ['LinkedIn', 'X (Twitter)'], 'Postponed', 'Link Post', '', 'Normal', 'Copywriter', 'Blog article cross-post; confirm landing URL'],
    ['sample_dec_29', 'Year-End Detox & Rejuvenation Prep', '2026-12-29', ['YouTube', 'Instagram', 'TikTok'], 'Draft', 'Video', '', 'High', 'Videographer', 'Panchakarma New Year readiness reel'],
    ['sample_dec_31', 'New Year 2027 Holistic Wellness Pledge', '2026-12-31', ['Instagram', 'Facebook', 'LinkedIn'], 'Scheduled', 'Image', '', 'Normal', 'Graphic Designer', 'New Year greeting poster'],
  ];

  const y2027 = [
    ['plan_2027_01_05', 'New Year Panchakarma Detox Launch', '2027-01-05', ['YouTube', 'Instagram'], 'Scheduled', 'Video', '', 'High', 'Videographer', 'January flagship detox campaign'],
    ['plan_2027_01_12', "Doctor's Talk – Digestion & Agni", '2027-01-12', ['YouTube', 'Facebook'], 'Draft', 'Video', '', 'Normal', 'Dr. Nair', 'Gut fire & meal timing guidance'],
    ['plan_2027_01_19', 'Abhyanga Self-Massage Routine', '2027-01-19', ['Instagram', 'LinkedIn'], 'Draft', 'Carousel', '', 'Normal', 'Graphic Designer', 'Step-by-step morning oil massage'],
    ['plan_2027_01_26', 'Client Recovery Story – January', '2027-01-26', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Marketing Manager', 'Patient testimonial highlight'],
    ['plan_2027_02_04', 'Heart & Stress Relief Yoga Flow', '2027-02-04', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'Normal', 'Yoga Instructor', 'Gentle pranayama & restorative flow'],
    ['plan_2027_02_11', 'Herbal Immunity Tea Recipes', '2027-02-11', ['Instagram', 'Facebook'], 'Draft', 'Carousel', '', 'Normal', 'Graphic Designer', 'Tulsi, ginger, and turmeric infusions'],
    ['plan_2027_02_18', 'Patient Testimonial – Joint Pain Relief', '2027-02-18', ['Instagram', 'TikTok', 'YouTube'], 'Draft', 'Video', '', 'High', 'Content Editor', '21-day therapy testimonial'],
    ['plan_2027_02_25', 'Daily Pranayama Health Tip', '2027-02-25', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Social Media Coordinator', 'Nadi Shodhana quick tip'],
    ['plan_2027_03_04', 'Spring Kapha Detox Guide', '2027-03-04', ['Instagram', 'LinkedIn'], 'Draft', 'Carousel', '', 'Normal', 'Graphic Designer', 'Seasonal transition nutrition'],
    ['plan_2027_03_11', "Doctor's Talk – Seasonal Allergies", '2027-03-11', ['YouTube', 'Facebook'], 'Draft', 'Video', '', 'High', 'Dr. Nair', 'Natural Nasya & sinus care'],
    ['plan_2027_03_18', 'Shirodhara Calm Mind Session', '2027-03-18', ['Instagram', 'TikTok'], 'Draft', 'Video', '', 'Normal', 'Videographer', 'Treatment room live clip'],
    ['plan_2027_03_25', 'Spring Wellness Check-In', '2027-03-25', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Marketing Manager', 'Poll + Q&A sticker'],
    ['plan_2027_04_07', 'World Health Day – Holistic Ayurveda', '2027-04-07', ['Instagram', 'Facebook', 'LinkedIn'], 'Scheduled', 'Image', '', 'High', 'Graphic Designer', 'World Health Day campaign poster'],
    ['plan_2027_04_14', 'Vishu Wellness Greeting', '2027-04-14', ['Instagram', 'Facebook'], 'Draft', 'Image', '', 'Normal', 'Graphic Designer', 'Festival greeting poster'],
    ['plan_2027_04_21', 'Vaidyaratnam Herbal Heritage', '2027-04-21', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'Normal', 'Videographer', 'Authentic Ayurvedic medicine prep'],
    ['plan_2027_04_28', 'Morning Dinacharya Checklist', '2027-04-28', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Social Media Coordinator', 'Daily routine template story'],
    ['plan_2027_05_06', 'Summer Pitta Cooling Diet', '2027-05-06', ['Instagram', 'Facebook'], 'Draft', 'Carousel', '', 'Normal', 'Graphic Designer', 'Cooling foods & hydration slides'],
    ['plan_2027_05_13', "Doctor's Talk – Sleep & Insomnia", '2027-05-13', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'High', 'Dr. Nair', 'Evening herbal & yoga remedies'],
    ['plan_2027_05_20', 'Cooling Herbal Oils Explained', '2027-05-20', ['Instagram', 'TikTok'], 'Draft', 'Video', '', 'Normal', 'Content Editor', 'Short-form educational reel'],
    ['plan_2027_05_27', 'Hydration & Mindful Breathing', '2027-05-27', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Yoga Instructor', 'Afternoon cooling breath tip'],
    ['plan_2027_06_08', 'Monsoon Care Prep in Ayurveda', '2027-06-08', ['LinkedIn', 'X (Twitter)', 'Facebook'], 'Draft', 'Link Post', '', 'Normal', 'Copywriter', 'Pre-monsoon blog guide'],
    ['plan_2027_06_21', 'International Yoga Day Special', '2027-06-21', ['YouTube', 'Instagram', 'Facebook'], 'Scheduled', 'Video', '', 'Urgent', 'Yoga Instructor', 'Flagship June 21 yoga celebration video'],
    ['plan_2027_06_24', 'Patient Testimonial – Stress Recovery', '2027-06-24', ['Instagram', 'YouTube'], 'Draft', 'Video', '', 'Normal', 'Videographer', 'Corporate wellness guest story'],
    ['plan_2027_06_28', 'Yoga Asana Alignment Tip', '2027-06-28', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Yoga Instructor', 'Posture guide story'],
    ['plan_2027_07_06', 'Karkidaka Chikitsa – Monsoon Rejuvenation', '2027-07-06', ['YouTube', 'Instagram', 'Facebook'], 'Scheduled', 'Video', '', 'High', 'Videographer', 'Seasonal monsoon therapy launch'],
    ['plan_2027_07_14', "Doctor's Talk – Immunity in Monsoon", '2027-07-14', ['YouTube', 'Facebook'], 'Draft', 'Video', '', 'Normal', 'Dr. Nair', 'Monsoon preventive tips'],
    ['plan_2027_07_21', 'Herbal Kashayam Benefits', '2027-07-21', ['Instagram', 'LinkedIn'], 'Draft', 'Carousel', '', 'Normal', 'Graphic Designer', 'Traditional decoction guide'],
    ['plan_2027_07_28', "Monsoon Diet Do's & Don'ts", '2027-07-28', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Marketing Manager', 'Quick food guide story'],
    ['plan_2027_08_15', 'Onam Wellness & Gratitude Offer', '2027-08-15', ['Instagram', 'Facebook', 'X (Twitter)'], 'Draft', 'Image', '', 'High', 'Graphic Designer', 'Onam special festival poster'],
    ['plan_2027_08_20', 'Kerala Ayurvedic Massage – Deep Healing', '2027-08-20', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'Normal', 'Videographer', 'Pizhichil treatment showcase'],
    ['plan_2027_08_25', 'Client Experience – 14-Day Retreat', '2027-08-25', ['Instagram', 'TikTok'], 'Draft', 'Video', '', 'Normal', 'Content Editor', 'Retreat testimonial reel'],
    ['plan_2027_08_30', 'Post-Monsoon Reset Tip', '2027-08-30', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Social Media Coordinator', 'Herbal tea reminder'],
    ['plan_2027_09_07', 'Post-Summer Skin & Hair Care', '2027-09-07', ['Instagram', 'Facebook'], 'Draft', 'Carousel', '', 'Normal', 'Graphic Designer', 'Ayurvedic beauty & oil care'],
    ['plan_2027_09_14', "Doctor's Talk – Gut Health", '2027-09-14', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'High', 'Dr. Nair', 'Triphala & digestive wellness'],
    ['plan_2027_09_21', 'Guided Meditation for Focus', '2027-09-21', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'Normal', 'Yoga Instructor', '5-minute evening meditation'],
    ['plan_2027_09_28', 'Evening Wind-Down Ritual', '2027-09-28', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Social Media Coordinator', 'Sleep hygiene story'],
    ['plan_2027_10_12', 'National Ayurveda Day Feature', '2027-10-12', ['YouTube', 'Instagram', 'Facebook', 'LinkedIn'], 'Scheduled', 'Video', '', 'Urgent', 'Marketing Manager', 'Ayurveda Day flagship feature'],
    ['plan_2027_10_18', 'Navratri Mindful Fasting Guide', '2027-10-18', ['Instagram', 'Facebook'], 'Draft', 'Carousel', '', 'Normal', 'Graphic Designer', 'Sattvic fasting meals'],
    ['plan_2027_10_25', 'Vaidyaratnam Authentic Formulations', '2027-10-25', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'Normal', 'Videographer', 'Heritage formulation story'],
    ['plan_2027_10_29', 'Autumn Vata Balance Tip', '2027-10-29', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Social Media Coordinator', 'Warm oil & soup tip'],
    ['plan_2027_11_01', 'Diwali Festival Wellness Greeting', '2027-11-01', ['Instagram', 'Facebook', 'X (Twitter)'], 'Scheduled', 'Image', '', 'High', 'Graphic Designer', 'Diwali festive greeting poster'],
    ['plan_2027_11_10', "Doctor's Talk – Joint & Spine Care", '2027-11-10', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'Normal', 'Dr. Nair', 'Kati Basti therapy overview'],
    ['plan_2027_11_18', 'Nasya & Sinus Relief Therapy', '2027-11-18', ['Instagram', 'TikTok'], 'Draft', 'Video', '', 'Normal', 'Videographer', 'Winter respiratory care reel'],
    ['plan_2027_11_25', 'Gratitude & Breathwork Story', '2027-11-25', ['Instagram', 'Facebook'], 'Draft', 'Story', '', 'Normal', 'Yoga Instructor', 'Community gratitude prompt'],
    ['plan_2027_12_06', 'Winter Rejuvenation & Rasayana', '2027-12-06', ['YouTube', 'Instagram'], 'Draft', 'Video', '', 'High', 'Videographer', 'Chyawanprash & winter vitality'],
    ['plan_2027_12_14', 'Patient Year-End Transformation', '2027-12-14', ['Instagram', 'YouTube'], 'Draft', 'Video', '', 'Normal', 'Content Editor', '2027 client success highlight'],
    ['plan_2027_12_22', 'Christmas & Holiday Wellness Gift', '2027-12-22', ['Instagram', 'Facebook', 'LinkedIn'], 'Draft', 'Image', '', 'High', 'Graphic Designer', 'Gift voucher promotion'],
    ['plan_2027_12_30', '2028 Wellness Intentions', '2027-12-30', ['Instagram', 'Facebook'], 'Draft', 'Carousel', '', 'Normal', 'Marketing Manager', 'Holistic goals for 2028'],
  ];

  return [...dec2026, ...y2027].map(
    ([id, title, publishDate, channels, status, type, link, priority, assignee, notes]) => ({
      id,
      title,
      publishDate,
      channels,
      status,
      published: status === 'Published',
      type,
      link,
      priority,
      assignee,
      notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    })
  );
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
