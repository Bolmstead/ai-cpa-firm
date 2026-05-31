import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { config } from './config.js';
import { audit, db, initializeDatabase, json, nowIso, parseJsonColumn, randomId } from './database.js';
import {
  clearOAuthStateCookie,
  clearSessionCookie,
  createUser,
  getOAuthState,
  getUserByEmail,
  getUserById,
  hashPassword,
  maybeAuth,
  publicUserFields,
  requireAdmin,
  requireAuth,
  requireStaff,
  setOAuthStateCookie,
  setSessionCookie,
  verifyPassword
} from './auth.js';
import { createPresignedUpload } from './storage.js';

initializeDatabase();

const app = express();
const allowedOrigins = new Set(config.clientOrigins);

app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});
app.use((req, res, next) => {
  const mutating = ['POST', 'PATCH', 'DELETE', 'PUT'].includes(req.method);
  const origin = req.headers.origin;
  if (mutating && origin && !allowedOrigins.has(origin)) {
    return res.status(403).json({ error: 'Request origin is not allowed.' });
  }
  return next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ai-cpa-firm-portal' });
});

app.get('/api/me', maybeAuth, (req, res) => {
  res.json({ user: req.user || null });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!email || !password || String(password).length < 10) {
    return res.status(400).json({ error: 'Email and a password of at least 10 characters are required.' });
  }
  if (getUserByEmail(email)) {
    return res.status(409).json({ error: 'An account already exists for that email.' });
  }

  const user = createUser({ email, name });
  const now = nowIso();
  db.prepare(`
    INSERT INTO password_credentials (user_id, password_hash, created_at, updated_at)
    VALUES (?, ?, ?, ?)
  `).run(user.id, hashPassword(password), now, now);

  setSessionCookie(res, user.id);
  audit(user.id, 'auth.register', 'user', user.id);
  return res.status(201).json({ user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = email ? getUserByEmail(email) : null;
  const credential = user
    ? db.prepare('SELECT password_hash FROM password_credentials WHERE user_id = ?').get(user.id)
    : null;

  if (!user || !credential || !verifyPassword(password || '', credential.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  setSessionCookie(res, user.id);
  audit(user.id, 'auth.login', 'user', user.id);
  return res.json({ user });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  audit(req.user.id, 'auth.logout', 'user', req.user.id);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/google', (_req, res) => {
  if (!config.google.clientId || !config.google.clientSecret) {
    return res.status(503).send('Google OAuth is not configured.');
  }
  const state = crypto.randomBytes(24).toString('base64url');
  setOAuthStateCookie(res, state);
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', config.google.clientId);
  url.searchParams.set('redirect_uri', config.google.callbackUrl);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'select_account');
  return res.redirect(url.toString());
});

app.get('/api/auth/google/callback', async (req, res, next) => {
  try {
    const { code, state } = req.query;
    if (!code || !state || state !== getOAuthState(req)) {
      return res.status(400).send('Invalid OAuth state.');
    }
    clearOAuthStateCookie(res);

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: config.google.callbackUrl
      })
    });
    if (!tokenResponse.ok) {
      throw new Error(`Google token exchange failed with ${tokenResponse.status}`);
    }
    const token = await tokenResponse.json();
    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token.access_token}` }
    });
    if (!profileResponse.ok) {
      throw new Error(`Google profile lookup failed with ${profileResponse.status}`);
    }
    const profile = await profileResponse.json();
    if (!profile.email_verified) {
      return res.status(403).send('Google email must be verified.');
    }

    let user = getUserByEmail(profile.email);
    if (!user) {
      user = createUser({
        email: profile.email,
        name: profile.name,
        avatarUrl: profile.picture
      });
    } else {
      db.prepare('UPDATE users SET name = ?, avatar_url = ?, updated_at = ? WHERE id = ?').run(
        profile.name || user.name,
        profile.picture || user.avatar_url,
        nowIso(),
        user.id
      );
      user = getUserById(user.id);
    }

    const existingAccount = db
      .prepare('SELECT id FROM oauth_accounts WHERE provider = ? AND provider_account_id = ?')
      .get('google', profile.sub);
    const now = nowIso();
    if (!existingAccount) {
      db.prepare(`
        INSERT INTO oauth_accounts (id, user_id, provider, provider_account_id, email, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(randomId('oauth'), user.id, 'google', profile.sub, profile.email, now, now);
    }

    setSessionCookie(res, user.id);
    audit(user.id, 'auth.google_login', 'user', user.id);
    return res.redirect(`${config.clientOrigins[0]}/dashboard`);
  } catch (error) {
    return next(error);
  }
});

app.get('/api/questionnaire/current', requireAuth, (_req, res) => {
  const row = db
    .prepare('SELECT id, tax_year, version, title, schema_json FROM questionnaire_templates WHERE is_active = 1 ORDER BY tax_year DESC, version DESC LIMIT 1')
    .get();
  res.json({
    template: {
      id: row.id,
      taxYear: row.tax_year,
      version: row.version,
      title: row.title,
      schema: JSON.parse(row.schema_json)
    }
  });
});

app.get('/api/questionnaire/submission', requireAuth, (req, res) => {
  const template = getActiveTemplate();
  const submission = getOrCreateSubmission(req.user.id, template);
  res.json({ submission });
});

app.patch('/api/questionnaire/submission', requireAuth, (req, res) => {
  const template = getActiveTemplate();
  const submission = getOrCreateSubmission(req.user.id, template);
  if (!['draft', 'changes_requested'].includes(submission.status)) {
    return res.status(409).json({ error: 'Submitted questionnaires cannot be edited unless changes are requested.' });
  }

  const answers = normalizeAnswers(req.body?.answers);
  const now = nowIso();
  db.prepare('UPDATE questionnaire_submissions SET answers_json = ?, updated_at = ? WHERE id = ?').run(
    json(answers),
    now,
    submission.id
  );
  audit(req.user.id, 'questionnaire.save_draft', 'questionnaire_submission', submission.id);
  res.json({ submission: getSubmissionById(submission.id) });
});

app.post('/api/questionnaire/submission/submit', requireAuth, (req, res) => {
  const template = getActiveTemplate();
  const submission = getOrCreateSubmission(req.user.id, template);
  const answers = normalizeAnswers(req.body?.answers);
  const validationErrors = validateRequiredFields(template.schema, answers);
  if (validationErrors.length > 0) {
    return res.status(400).json({ error: 'Required questionnaire fields are missing.', fields: validationErrors });
  }

  const now = nowIso();
  db.prepare(`
    UPDATE questionnaire_submissions
    SET answers_json = ?, status = 'submitted', submitted_at = COALESCE(submitted_at, ?), updated_at = ?
    WHERE id = ?
  `).run(json(answers), now, now, submission.id);

  db.prepare(`
    INSERT INTO tax_returns (id, user_id, questionnaire_submission_id, status, created_at, updated_at)
    VALUES (?, ?, ?, 'not_started', ?, ?)
    ON CONFLICT(questionnaire_submission_id) DO UPDATE SET updated_at = excluded.updated_at
  `).run(randomId('ret'), req.user.id, submission.id, now, now);

  audit(req.user.id, 'questionnaire.submit', 'questionnaire_submission', submission.id);
  res.json({ submission: getSubmissionById(submission.id) });
});

app.get('/api/documents', requireAuth, (req, res) => {
  const documents = db
    .prepare('SELECT * FROM documents WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user.id)
    .map(formatDocument);
  res.json({ documents });
});

app.post('/api/documents/presign', requireAuth, async (req, res, next) => {
  try {
    const { filename, contentType, byteSize, category, taxYear } = req.body || {};
    if (!filename || !contentType || !category) {
      return res.status(400).json({ error: 'Filename, content type, and category are required.' });
    }
    const docId = randomId('doc');
    const safeName = sanitizeFilename(filename);
    const year = Number(taxYear || 2025);
    const s3Key = `clients/${req.user.id}/${year}/${docId}/${safeName}`;
    const upload = await createPresignedUpload({
      key: s3Key,
      contentType,
      metadata: {
        user_id: req.user.id,
        document_id: docId,
        category: String(category)
      }
    });
    const now = nowIso();
    db.prepare(`
      INSERT INTO documents (
        id, user_id, uploaded_by_user_id, tax_year, category, original_filename,
        content_type, byte_size, s3_bucket, s3_key, status, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_upload', ?, ?)
    `).run(
      docId,
      req.user.id,
      req.user.id,
      year,
      String(category),
      String(filename),
      String(contentType),
      Number(byteSize || 0),
      upload.bucket,
      upload.key,
      now,
      now
    );
    audit(req.user.id, 'document.presign', 'document', docId, { category, taxYear: year });
    res.status(201).json({ upload, document: formatDocument(db.prepare('SELECT * FROM documents WHERE id = ?').get(docId)) });
  } catch (error) {
    next(error);
  }
});

app.post('/api/documents/:id/complete', requireAuth, (req, res) => {
  const document = db.prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!document) {
    return res.status(404).json({ error: 'Document not found.' });
  }
  const now = nowIso();
  db.prepare("UPDATE documents SET status = 'uploaded', uploaded_at = ?, updated_at = ? WHERE id = ?").run(
    now,
    now,
    document.id
  );
  audit(req.user.id, 'document.complete_upload', 'document', document.id);
  res.json({ document: formatDocument(db.prepare('SELECT * FROM documents WHERE id = ?').get(document.id)) });
});

app.get('/api/admin/overview', requireAuth, requireStaff, (_req, res) => {
  const clients = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'client'").get().count;
  const submissions = db.prepare("SELECT COUNT(*) AS count FROM questionnaire_submissions WHERE status != 'draft'").get().count;
  const documents = db.prepare("SELECT COUNT(*) AS count FROM documents WHERE status = 'uploaded'").get().count;
  const returnsReady = db.prepare("SELECT COUNT(*) AS count FROM tax_returns WHERE status IN ('draft_ready', 'under_review')").get().count;
  res.json({ overview: { clients, submissions, documents, returnsReady } });
});

app.get('/api/admin/users', requireAuth, requireStaff, (_req, res) => {
  const users = db.prepare(`SELECT ${publicUserFields} FROM users ORDER BY created_at DESC`).all();
  res.json({ users });
});

app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, (req, res) => {
  const { role } = req.body || {};
  if (!['client', 'cpa', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role.' });
  }
  if (req.params.id === req.user.id && role !== 'admin') {
    return res.status(400).json({ error: 'You cannot remove your own admin access.' });
  }
  const now = nowIso();
  db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(role, now, req.params.id);
  audit(req.user.id, 'admin.update_role', 'user', req.params.id, { role });
  res.json({ user: getUserById(req.params.id) });
});

app.get('/api/admin/submissions', requireAuth, requireStaff, (_req, res) => {
  const submissions = db.prepare(`
    SELECT
      qs.id,
      qs.status,
      qs.tax_year,
      qs.submitted_at,
      qs.updated_at,
      qs.reviewed_at,
      qt.title AS template_title,
      qt.version AS template_version,
      u.id AS user_id,
      u.email AS user_email,
      u.name AS user_name,
      tr.status AS tax_return_status
    FROM questionnaire_submissions qs
    JOIN questionnaire_templates qt ON qt.id = qs.template_id
    JOIN users u ON u.id = qs.user_id
    LEFT JOIN tax_returns tr ON tr.questionnaire_submission_id = qs.id
    WHERE qs.status != 'draft'
    ORDER BY COALESCE(qs.submitted_at, qs.updated_at) DESC
  `).all();
  res.json({ submissions });
});

app.get('/api/admin/submissions/:id', requireAuth, requireStaff, (req, res) => {
  const row = db.prepare(`
    SELECT
      qs.*,
      qt.title AS template_title,
      qt.version AS template_version,
      qt.schema_json,
      u.email AS user_email,
      u.name AS user_name
    FROM questionnaire_submissions qs
    JOIN questionnaire_templates qt ON qt.id = qs.template_id
    JOIN users u ON u.id = qs.user_id
    WHERE qs.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Submission not found.' });

  const documents = db.prepare('SELECT * FROM documents WHERE user_id = ? ORDER BY created_at DESC').all(row.user_id).map(formatDocument);
  const taxReturn = db.prepare('SELECT * FROM tax_returns WHERE questionnaire_submission_id = ?').get(row.id);

  res.json({
    submission: {
      id: row.id,
      templateId: row.template_id,
      templateTitle: row.template_title,
      templateVersion: row.template_version,
      taxYear: row.tax_year,
      status: row.status,
      reviewNotes: row.review_notes,
      submittedAt: row.submitted_at,
      reviewedAt: row.reviewed_at,
      user: {
        id: row.user_id,
        name: row.user_name,
        email: row.user_email
      },
      answers: JSON.parse(row.answers_json),
      templateSchema: JSON.parse(row.schema_json)
    },
    documents,
    taxReturn
  });
});

app.patch('/api/admin/submissions/:id/status', requireAuth, requireStaff, (req, res) => {
  const { status, reviewNotes } = req.body || {};
  if (!['submitted', 'in_review', 'changes_requested', 'accepted'].includes(status)) {
    return res.status(400).json({ error: 'Invalid questionnaire status.' });
  }
  const now = nowIso();
  db.prepare(`
    UPDATE questionnaire_submissions
    SET status = ?, review_notes = ?, reviewed_by_user_id = ?, reviewed_at = ?, updated_at = ?
    WHERE id = ?
  `).run(status, reviewNotes || null, req.user.id, now, now, req.params.id);
  audit(req.user.id, 'admin.update_submission_status', 'questionnaire_submission', req.params.id, { status });
  res.json({ submission: getSubmissionById(req.params.id) });
});

app.patch('/api/admin/tax-returns/:id', requireAuth, requireStaff, (req, res) => {
  const { status, notes } = req.body || {};
  if (!['not_started', 'queued', 'draft_ready', 'under_review', 'client_review', 'filed', 'blocked'].includes(status)) {
    return res.status(400).json({ error: 'Invalid tax return status.' });
  }
  const now = nowIso();
  db.prepare('UPDATE tax_returns SET status = ?, notes = ?, updated_at = ? WHERE id = ?').run(
    status,
    notes || null,
    now,
    req.params.id
  );
  audit(req.user.id, 'admin.update_tax_return', 'tax_return', req.params.id, { status });
  const taxReturn = db.prepare('SELECT * FROM tax_returns WHERE id = ?').get(req.params.id);
  res.json({ taxReturn });
});

const distPath = path.join(config.rootDir, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  console.error(error);
  res.status(status).json({
    error: status === 500 ? 'Unexpected server error.' : error.message
  });
});

const server = http.createServer(app);

server.on('close', () => {
  console.log('AI CPA portal API server closed.');
});

server.listen(config.port, config.host, () => {
  console.log(`AI CPA portal API listening on http://127.0.0.1:${config.port}`);
});

server.keepAliveTimeout = 65_000;
server.ref();
globalThis.portalServer = server;

function getActiveTemplate() {
  const row = db
    .prepare('SELECT id, tax_year, version, title, schema_json FROM questionnaire_templates WHERE is_active = 1 ORDER BY tax_year DESC, version DESC LIMIT 1')
    .get();
  return {
    id: row.id,
    taxYear: row.tax_year,
    version: row.version,
    title: row.title,
    schema: JSON.parse(row.schema_json)
  };
}

function getOrCreateSubmission(userId, template) {
  const existing = db
    .prepare('SELECT * FROM questionnaire_submissions WHERE user_id = ? AND template_id = ?')
    .get(userId, template.id);
  if (existing) return formatSubmission(existing);

  const now = nowIso();
  const id = randomId('qsub');
  db.prepare(`
    INSERT INTO questionnaire_submissions (
      id, template_id, user_id, tax_year, status, answers_json, created_at, updated_at
    )
    VALUES (?, ?, ?, ?, 'draft', ?, ?, ?)
  `).run(id, template.id, userId, template.taxYear, json(template.schema.defaultAnswers), now, now);
  return getSubmissionById(id);
}

function getSubmissionById(id) {
  return formatSubmission(db.prepare('SELECT * FROM questionnaire_submissions WHERE id = ?').get(id));
}

function formatSubmission(row) {
  if (!row) return null;
  return {
    id: row.id,
    templateId: row.template_id,
    userId: row.user_id,
    taxYear: row.tax_year,
    status: row.status,
    answers: parseJsonColumn(row, 'answers_json'),
    reviewNotes: row.review_notes,
    submittedAt: row.submitted_at,
    reviewedByUserId: row.reviewed_by_user_id,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function formatDocument(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    taxYear: row.tax_year,
    category: row.category,
    originalFilename: row.original_filename,
    contentType: row.content_type,
    byteSize: row.byte_size,
    s3Bucket: row.s3_bucket,
    s3Key: row.s3_key,
    status: row.status,
    uploadedAt: row.uploaded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function normalizeAnswers(answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    const error = new Error('Questionnaire answers must be a JSON object.');
    error.status = 400;
    throw error;
  }
  return answers;
}

function validateRequiredFields(schema, answers) {
  const missing = [];
  const visitField = (field, basePath = '') => {
    const fullPath = basePath ? `${basePath}.${field.path}` : field.path;
    if (field.type === 'repeater') {
      const rows = getAtPath(answers, fullPath);
      if (!Array.isArray(rows)) return;
      rows.forEach((item, index) => {
        field.fields.forEach((child) => {
          if (child.required && isEmpty(getAtPath(item, child.path))) {
            missing.push(`${fullPath}[${index}].${child.path}`);
          }
        });
      });
      return;
    }
    const value = getAtPath(answers, fullPath);
    if (field.required && isEmpty(value)) missing.push(fullPath);
    if (field.requiredTrue && value !== true) missing.push(fullPath);
  };

  schema.sections.forEach((section) => section.fields.forEach((field) => visitField(field)));
  return missing;
}

function getAtPath(object, pathValue) {
  return String(pathValue)
    .split('.')
    .reduce((current, part) => (current && Object.hasOwn(current, part) ? current[part] : undefined), object);
}

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function sanitizeFilename(filename) {
  const cleaned = String(filename).replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-');
  return cleaned.slice(0, 120) || 'document';
}
