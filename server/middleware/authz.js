// Auth + role-based access middleware.
// Verifies JWT, attaches `req.user`. Looks up users from state — circular?
// No: state has no dependency on middleware, only the reverse.
import { users } from '../state/index.js';
import { verifyAccessToken, issueTokens } from '../utils/auth.js';

export function auth(req, res, next) {
  const raw = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!raw) return res.status(401).json({ success: false, message: 'Authentication required.' });
  const decoded = verifyAccessToken(raw);
  if (!decoded?.sub) return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
  const found = users.find((item) => item.id === decoded.sub);
  if (!found) return res.status(401).json({ success: false, message: 'Account not found.' });
  req.user = found;
  next();
}

// Like `auth`, but never rejects: attaches req.user when a valid token is
// present, otherwise continues anonymously. For endpoints that work for both
// signed-in and anonymous callers (e.g. recording first-visit DPDP consent).
export function optionalAuth(req, res, next) {
  const raw = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (raw) {
    const decoded = verifyAccessToken(raw);
    const found = decoded?.sub && users.find((item) => item.id === decoded.sub);
    if (found) req.user = found;
  }
  next();
}

export function role(...roles) {
  return (req, res, next) =>
    req.user && roles.includes(req.user.role)
      ? next()
      : res.status(403).json({ success: false, message: 'Access denied.' });
}

// Convenience wrapper used by every route — keeps the success envelope DRY.
export function ok(res, data, message = 'OK', status = 200) {
  res.status(status).json({ success: true, message, data });
}

// Re-export token issuer so route files don't have to import utils/auth.js
// just for this one symbol.
export function tokenFor(item) {
  return issueTokens(item);
}
