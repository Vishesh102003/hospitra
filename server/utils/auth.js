// Auth utilities — bcrypt password hashing + JWT access/refresh tokens.
// Pattern follows TeleOpd: jwt.sign({ payload }, SECRET, { expiresIn }).
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const ACCESS_SECRET = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET || ACCESS_SECRET;
const ACCESS_TTL = process.env.JWT_ACCESS_TTL || '1d';
const REFRESH_TTL = process.env.JWT_REFRESH_TTL || '30d';
const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS || 10);

// Reject obviously-bad secrets even when present — the prior placeholder
// strings ("replace-me-with-…") would happily sign tokens and silently
// match across every install of this repo, allowing trivial token forgery.
const PLACEHOLDER_RX = /^(replace-me|change-me|hospitra-dev|insecure|test|todo)/i;
function isInsecure(s) {
  if (!s) return true;
  if (s.length < 32) return true;
  if (PLACEHOLDER_RX.test(s)) return true;
  return false;
}

if (isInsecure(ACCESS_SECRET)) {
  const msg = '[auth] JWT_SECRET is missing, too short (<32 chars), or a placeholder — token forgery is trivial.';
  if (process.env.NODE_ENV === 'production') {
    throw new Error(msg + ' Refusing to start in production. Set a strong value (≥32 chars) in env.');
  }
  console.warn(msg + ' Falling back to a dev key — DO NOT USE THIS BUILD IN PRODUCTION.');
}
if (isInsecure(REFRESH_SECRET) && process.env.NODE_ENV === 'production') {
  throw new Error('[auth] REFRESH_TOKEN_SECRET is missing, too short, or a placeholder. Refusing to start in production.');
}

const DEV_SECRET = 'hospitra-dev-only-insecure-secret-do-not-use-in-prod';
const accessKey = isInsecure(ACCESS_SECRET) ? DEV_SECRET : ACCESS_SECRET;
const refreshKey = isInsecure(REFRESH_SECRET) ? (isInsecure(ACCESS_SECRET) ? DEV_SECRET : ACCESS_SECRET) : REFRESH_SECRET;

// ── Password hashing ─────────────────────────────────────────────────────
export async function hashPassword(plain) {
  if (!plain || typeof plain !== 'string') throw new Error('Password required.');
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain, hashed) {
  if (!plain || !hashed) return false;
  // bcrypt hashes always start with $2a/$2b/$2y. If the stored value is plain
  // (legacy seed before migration), compare directly so legacy demo accounts
  // keep working until they're rehashed on next login.
  if (typeof hashed === 'string' && !hashed.startsWith('$2')) {
    return hashed === plain;
  }
  try { return await bcrypt.compare(plain, hashed); } catch { return false; }
}

export function isHashed(value) {
  return typeof value === 'string' && /^\$2[aby]\$/.test(value);
}

// ── JWT signing & verification ───────────────────────────────────────────
function basePayload(user) {
  return {
    sub: user.id,
    role: user.role,
    name: user.name,
    providerId: user.providerId || null,
    companyId: user.companyId || null,
  };
}

export function signAccessToken(user) {
  return jwt.sign(basePayload(user), accessKey, { expiresIn: ACCESS_TTL, issuer: 'hospitra' });
}

export function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, type: 'refresh' }, refreshKey, { expiresIn: REFRESH_TTL, issuer: 'hospitra' });
}

export function verifyAccessToken(token) {
  try { return jwt.verify(token, accessKey, { issuer: 'hospitra' }); }
  catch { return null; }
}

export function verifyRefreshToken(token) {
  try { return jwt.verify(token, refreshKey, { issuer: 'hospitra' }); }
  catch { return null; }
}

// Issue both tokens for a user. Returns { token, refreshToken, expiresIn }.
export function issueTokens(user) {
  const token = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  return { token, refreshToken, accessTtl: ACCESS_TTL, refreshTtl: REFRESH_TTL };
}
