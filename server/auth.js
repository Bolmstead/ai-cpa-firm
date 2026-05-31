import crypto from 'node:crypto';
import { db, nowIso, randomId } from './database.js';
import { config } from './config.js';

const sessionCookie = 'portal_session';
const oauthStateCookie = 'portal_oauth_state';
const sessionDurationMs = 1000 * 60 * 60 * 24 * 7;

const base64url = (value) => Buffer.from(value).toString('base64url');
const fromBase64url = (value) => Buffer.from(value, 'base64url').toString('utf8');

export const publicUserFields = 'id, email, name, role, avatar_url, created_at, updated_at';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, expected] = String(storedHash || '').split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), actual);
}

export function roleForEmail(email) {
  return config.adminEmails.has(String(email).toLowerCase()) ? 'admin' : 'client';
}

export function signSession(userId) {
  const payload = {
    userId,
    exp: Date.now() + sessionDurationMs
  };
  const encodedPayload = base64url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySession(token) {
  const [encodedPayload, signature] = String(token || '').split('.');
  if (!encodedPayload || !signature) return null;
  const expected = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(encodedPayload)
    .digest('base64url');
  const signatureOk =
    expected.length === signature.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!signatureOk) return null;

  const payload = JSON.parse(fromBase64url(encodedPayload));
  if (!payload.exp || payload.exp < Date.now()) return null;
  return payload;
}

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: sessionDurationMs
  };
}

export function setSessionCookie(res, userId) {
  res.cookie(sessionCookie, signSession(userId), cookieOptions());
}

export function clearSessionCookie(res) {
  res.clearCookie(sessionCookie, { path: '/' });
}

export function setOAuthStateCookie(res, state) {
  res.cookie(oauthStateCookie, state, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 1000 * 60 * 10
  });
}

export function clearOAuthStateCookie(res) {
  res.clearCookie(oauthStateCookie, { path: '/' });
}

export function getOAuthState(req) {
  return req.cookies[oauthStateCookie];
}

export function getUserByEmail(email) {
  return db.prepare(`SELECT ${publicUserFields} FROM users WHERE email = ?`).get(String(email).toLowerCase());
}

export function getUserById(id) {
  return db.prepare(`SELECT ${publicUserFields} FROM users WHERE id = ?`).get(id);
}

export function createUser({ email, name, avatarUrl }) {
  const now = nowIso();
  const user = {
    id: randomId('usr'),
    email: String(email).trim().toLowerCase(),
    name: String(name || email).trim(),
    role: roleForEmail(email),
    avatarUrl: avatarUrl || null
  };

  db.prepare(`
    INSERT INTO users (id, email, name, role, avatar_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(user.id, user.email, user.name, user.role, user.avatarUrl, now, now);

  return getUserById(user.id);
}

export function requireAuth(req, res, next) {
  const payload = verifySession(req.cookies[sessionCookie]);
  if (!payload) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const user = getUserById(payload.userId);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  req.user = user;
  return next();
}

export function maybeAuth(req, _res, next) {
  const payload = verifySession(req.cookies[sessionCookie]);
  if (payload) {
    req.user = getUserById(payload.userId);
  }
  return next();
}

export function requireStaff(req, res, next) {
  if (!['admin', 'cpa'].includes(req.user?.role)) {
    return res.status(403).json({ error: 'Staff access required.' });
  }
  return next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  return next();
}
