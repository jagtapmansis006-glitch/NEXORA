require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');

const PORT = process.env.PORT || 3000;
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const N8N_BASE = (process.env.N8N_WEBHOOK_BASE || '').replace(/\/$/, '');
const N8N_KEY = process.env.N8N_API_KEY || '';
const MODEL = 'gemini-3.5-flash-lite';

for (const [k, v] of Object.entries({ SUPABASE_URL, SUPABASE_ANON_KEY: ANON_KEY, SUPABASE_SERVICE_KEY: SERVICE_KEY, N8N_WEBHOOK_BASE: N8N_BASE, N8N_API_KEY: N8N_KEY })) {
  if (!v) { console.error('Missing ' + k + ' in .env'); process.exit(1); }
}

const app = express();
const startedAt = Date.now();
const metrics = { requests_total: 0, errors_total: 0 };

// ---------- errors ----------
const CODES = { 400: 'bad_request', 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 409: 'conflict', 413: 'file_too_large', 415: 'unsupported_file_type', 422: 'unprocessable', 502: 'upstream_error', 504: 'upstream_timeout' };
class HttpError extends Error {
  constructor(status, message, details, code) {
    super(message);
    this.status = status;
    this.code = code || CODES[status] || 'internal_error';
    this.details = details || null;
  }
}
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- CORS + parsing + counters ----------
const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: origins.length ? origins : true,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  metrics.requests_total++;
  res.on('finish', () => { if (res.statusCode >= 400) metrics.errors_total++; });
  next();
});

// ---------- Supabase helpers ----------
async function supabaseAuth(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(SUPABASE_URL + '/auth/v1' + path, {
    method,
    headers: { apikey: ANON_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

// Database access with the service key. Always filter by student_id in the caller.
async function db(path, { method = 'GET', prefer } = {}) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    method,
    headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY, ...(prefer ? { Prefer: prefer } : {}) }
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) throw new HttpError(502, 'Database request failed', data);
  return data;
}

const authMsg = (d, fb) => d.msg || d.error_description || d.message || fb;

// ---------- n8n helper ----------
async function n8n(path, { method = 'POST', json, form, query } = {}) {
  let url = N8N_BASE + '/' + path;
  if (query) url += '?' + new URLSearchParams(query).toString();
  const headers = { 'x-api-key': N8N_KEY };
  let body;
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form; // fetch sets the multipart boundary itself
  let r;
  try {
    r = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(120000) });
  } catch (e) {
    if (e.name === 'TimeoutError') throw new HttpError(504, 'The AI service took too long to respond');
    throw new HttpError(502, 'Could not reach the AI service', String(e.message));
  }
  const text = await r.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text.slice(0, 500) }; }
  if (!r.ok) throw new HttpError(502, 'The AI service returned an error', { n8n_status: r.status, n8n_response: data });
  return data;
}

// ---------- validation ----------
function credentials(body) {
  const email = String((body || {}).email || '').trim().toLowerCase();
  const password = String((body || {}).password || '');
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'A valid email is required');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  return { email, password };
}
function docIds(v) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.some(x => typeof x !== 'string' || !/^[0-9a-fA-F-]{8,64}$/.test(x))) {
    throw new HttpError(400, 'document_ids must be an array of document id strings');
  }
  return v;
}
const isId = s => /^[0-9a-fA-F-]{8,64}$/.test(String(s));
const ALLOWED_MIME = new Set(['application/pdf', 'text/plain', 'text/markdown', 'image/png', 'image/jpeg', 'image/webp']);
const EXT_MIME = {
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};
function normalizeMime(file) {
  let mime = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
  if (!mime || mime === 'application/octet-stream' || !ALLOWED_MIME.has(mime)) {
    const name = String(file.originalname || '').toLowerCase();
    const dot = name.lastIndexOf('.');
    const ext = dot >= 0 ? name.slice(dot) : '';
    mime = EXT_MIME[ext] || '';
  }
  if (!ALLOWED_MIME.has(mime)) {
    throw new HttpError(415, 'Unsupported file type. Upload a PDF, a .txt or .md file, or a PNG, JPG or WEBP image.');
  }
  return mime;
}

async function cleanupFailedUpload(studentId, filename, startedIso) {
  const sid = encodeURIComponent(studentId);
  const docs = await db(
    'documents?select=id&student_id=eq.' + sid +
    '&filename=eq.' + encodeURIComponent(filename) +
    '&created_at=gte.' + encodeURIComponent(startedIso)
  );
  for (const row of (docs || [])) {
    const did = encodeURIComponent(row.id);
    const chunks = await db('chunks?select=id&document_id=eq.' + did + '&student_id=eq.' + sid + '&limit=1');
    if (!chunks || !chunks.length) {
      await db('concepts?document_id=eq.' + did + '&student_id=eq.' + sid, { method: 'DELETE' });
      await db('documents?id=eq.' + did + '&student_id=eq.' + sid, { method: 'DELETE' });
    }
  }
}

// ---------- auth middleware ----------
const requireAuth = wrap(async (req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!token) throw new HttpError(401, 'Missing Authorization: Bearer <token>');
  const r = await supabaseAuth('/user', { token });
  if (!r.ok || !r.data.id) throw new HttpError(401, 'Invalid or expired token');
  req.user = { id: r.data.id, email: r.data.email, name: (r.data.user_metadata || {}).name || null };
  next();
});

// ---------- public routes ----------
app.get('/health', (req, res) => {
  res.json({ status: 'ok', model: MODEL, uptime_seconds: Math.round((Date.now() - startedAt) / 1000), metrics });
});

app.post('/auth/register', wrap(async (req, res) => {
  const { email, password } = credentials(req.body);
  const name = String((req.body || {}).name || '').trim().slice(0, 100);
  const r = await supabaseAuth('/signup', { method: 'POST', body: { email, password, data: { name } } });
  if (!r.ok) throw new HttpError(r.status === 422 ? 409 : 400, authMsg(r.data, 'Registration failed'));
  if (!r.data.access_token) return res.status(202).json({ message: 'Registered. Confirm your email, then log in.' });
  res.status(201).json({ access_token: r.data.access_token, user: { id: r.data.user.id, email: r.data.user.email, name } });
}));

app.post('/auth/login', wrap(async (req, res) => {
  const { email, password } = credentials(req.body);
  const r = await supabaseAuth('/token?grant_type=password', { method: 'POST', body: { email, password } });
  if (!r.ok) throw new HttpError(401, authMsg(r.data, 'Invalid email or password'));
  const u = r.data.user;
  res.json({ access_token: r.data.access_token, user: { id: u.id, email: u.email, name: (u.user_metadata || {}).name || null } });
}));

// ---------- protected routes ----------
app.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

app.post('/upload', requireAuth, upload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Attach a file in the multipart field named "file"');
  if (req.file.size === 0) throw new HttpError(400, 'The file is empty');
  const mime = normalizeMime(req.file);
  const form = new FormData();
  form.append('student_id', req.user.id);
  form.append('file', new Blob([req.file.buffer], { type: mime }), req.file.originalname);
  const startedIso = new Date(Date.now() - 5000).toISOString();
  let out;
  try {
    out = await n8n('ingest-v2', { form });
    if (!out.document_id) throw new HttpError(502, 'Upload processing failed', out);
  } catch (err) {
    try { await cleanupFailedUpload(req.user.id, req.file.originalname, startedIso); } catch {}
    if (err instanceof HttpError && err.status === 502) {
      throw new HttpError(422, 'Could not process this file. It may be empty, unreadable or too large.', err.details);
    }
    throw err;
  }
  let doc = { id: out.document_id, filename: req.file.originalname, file_type: mime, created_at: null };
  const rows = await db('documents?select=id,filename,file_type,created_at&id=eq.' + encodeURIComponent(out.document_id) + '&student_id=eq.' + encodeURIComponent(req.user.id));
  if (rows && rows[0]) doc = rows[0];
  res.status(201).json({ document: doc, chunks: out.chunks, concepts: out.concepts });
}));

app.get('/documents', requireAuth, wrap(async (req, res) => {
  const rows = await db('documents?select=id,filename,file_type,created_at&student_id=eq.' + encodeURIComponent(req.user.id) + '&order=created_at.desc');
  res.json({ count: rows.length, documents: rows });
}));

app.delete('/documents/:id', requireAuth, wrap(async (req, res) => {
  const id = req.params.id;
  if (!isId(id)) throw new HttpError(400, 'Invalid document id');
  const sid = encodeURIComponent(req.user.id);
  const owned = await db('documents?select=id&id=eq.' + encodeURIComponent(id) + '&student_id=eq.' + sid);
  if (!owned.length) throw new HttpError(404, 'Document not found'); // same answer for "not yours"
  await db('chunks?document_id=eq.' + encodeURIComponent(id) + '&student_id=eq.' + sid, { method: 'DELETE' });
  await db('concepts?document_id=eq.' + encodeURIComponent(id) + '&student_id=eq.' + sid, { method: 'DELETE' });
  await db('documents?id=eq.' + encodeURIComponent(id) + '&student_id=eq.' + sid, { method: 'DELETE' });
  res.json({ deleted: true, id });
}));

app.post('/chat', requireAuth, wrap(async (req, res) => {
  const b = req.body || {};
  const message = String(b.message || '').trim();
  if (!message) throw new HttpError(400, 'message is required');

  let history = '';
  if (typeof b.history === 'string') {
    history = b.history;
  } else if (Array.isArray(b.history)) {
    history = b.history
      .filter(m => m && m.content !== undefined && m.content !== null && String(m.content).trim())
      .map(m => (m.role === 'user' ? 'Student: ' : 'Tutor: ') + String(m.content).trim())
      .join('\n');
  }
  history = history.trim().slice(-4000);

  if (/\b(quiz|mcq|practice questions?|test me)\b/i.test(message)) {
    const m = message.match(/\b(10|[1-9])\b/);
    const count = m ? Math.min(10, Number(m[1])) : 5;
    const out = await n8n('quiz-v2', { json: { student_id: req.user.id, count, document_ids: docIds(b.document_ids) } });
    const questions = out.questions || [];
    return res.json({
      type: 'quiz',
      answer: 'Here are ' + questions.length + ' practice questions. Choose an answer for each one.',
      questions,
      conversation_id: b.conversation_id || null,
      sources: []
    });
  }

  if (/\b(my mistakes|mistake coach|wrong answers?)\b/i.test(message)) {
    const out = await n8n('mistake-coach-v2', { json: { student_id: req.user.id } });
    return res.json({
      type: 'mistakes',
      answer: out.coaching || '',
      mistakes_analyzed: out.mistakes_analyzed || 0,
      conversation_id: b.conversation_id || null,
      sources: []
    });
  }

  if (/\b(revision plan|what should i revise|weak (concepts?|areas?|topics?)|knowledge gaps?)\b/i.test(message)) {
    const out = await n8n('dashboard-v2', { method: 'GET', query: { student_id: req.user.id } });
    return res.json({
      type: 'plan',
      answer: out.revision_plan || '',
      mastery: out.mastery || [],
      weak_concepts: out.weak_concepts || [],
      conversation_id: b.conversation_id || null,
      sources: []
    });
  }

  const payload = { student_id: req.user.id, question: message, document_ids: docIds(b.document_ids) };
  if (history) payload.history = history;
  const out = await n8n('ask-v2', { json: payload });
  res.json({ type: 'answer', answer: out.answer, conversation_id: b.conversation_id || null, sources: out.sources || [] });
}));

app.post('/quiz', requireAuth, wrap(async (req, res) => {
  const b = req.body || {};
  const rawCount = b.count !== undefined ? b.count : b.num_questions;
  const count = rawCount === undefined ? 5 : Number(rawCount);
  if (!Number.isInteger(count) || count < 1 || count > 10) throw new HttpError(400, 'count must be a whole number from 1 to 10');
  const payload = { student_id: req.user.id, count, document_ids: docIds(b.document_ids) };
  if (b.concept) payload.concept = String(b.concept).slice(0, 200);
  const out = await n8n('quiz-v2', { json: payload });
  res.json({ questions: out.questions || [] });
}));

app.post('/evaluate', requireAuth, wrap(async (req, res) => {
  const b = req.body || {};
  const sel = String(b.selected_answer || '').trim().toUpperCase();
  if (!isId(b.question_id)) throw new HttpError(400, 'question_id is required');
  if (!/^[A-D]$/.test(sel)) throw new HttpError(400, 'selected_answer must be A, B, C or D');
  const out = await n8n('evaluate-v2', { json: { student_id: req.user.id, question_id: b.question_id, selected_answer: sel } });
  res.json(out);
}));

app.get('/dashboard', requireAuth, wrap(async (req, res) => {
  const out = await n8n('dashboard-v2', { method: 'GET', query: { student_id: req.user.id } });
  res.json({ mastery: out.mastery || [], weak_concepts: out.weak_concepts || [], revision_plan: out.revision_plan || '' });
}));

app.get('/mistakes', requireAuth, wrap(async (req, res) => {
  const out = await n8n('mistake-coach-v2', { json: { student_id: req.user.id } });
  res.json({ mistakes_analyzed: out.mistakes_analyzed || 0, coaching: out.coaching || '' });
}));

// ---------- 404 + error handler ----------
app.use((req, res) => {
  res.status(404).json({ error: { code: 'not_found', message: 'Not found: ' + req.method + ' ' + req.path, details: null } });
});

app.use((err, req, res, next) => {
  let e = err;
  if (err.type === 'entity.parse.failed') e = new HttpError(400, 'Invalid JSON body');
  else if (err.code === 'LIMIT_FILE_SIZE') e = new HttpError(413, 'File is larger than 20 MB');
  else if (err.name === 'MulterError') e = new HttpError(400, err.message);
  const status = e.status || 500;
  if (status >= 500 && !(e instanceof HttpError)) console.error(err);
  res.status(status).json({ error: { code: e.code || 'internal_error', message: status >= 500 && !(e instanceof HttpError) ? 'Internal server error' : e.message, details: e.details || null } });
});

app.listen(PORT, () => console.log('nexora-server running on http://localhost:' + PORT));
