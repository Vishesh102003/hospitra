// Single source of truth for resolving "the provider the current request acts on".
//
// SECURITY: Older code used `providers[0]` (the first seed provider) as a
// silent fallback when `req.user.providerId` was unset. That made it possible
// for any unattached provider account to read/write City Hospital data —
// classic IDOR. This helper closes that hole by:
//   - returning the user's own provider when they have one
//   - letting an admin target any provider explicitly via ?providerId=…
//   - otherwise returning null so the caller can respond with 400/403/404
//
// Callers should ALWAYS check the return value:
//   const provider = resolveActingProvider(req, providers);
//   if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
import { providers as allProviders } from '../state/index.js';

/**
 * @param {import('express').Request} req — must have `req.user` from `auth`.
 * @param {Array}   [providersStore] — optional override for tests; defaults to live state.
 * @param {string}  [explicitId] — caller-supplied provider id (e.g. from body) honoured ONLY for admins.
 * @returns {object|null}
 */
export function resolveActingProvider(req, providersStore = allProviders, explicitId = null) {
  // Provider users: only their own storefront, never a fallback.
  if (req.user?.role === 'provider') {
    const providerId = req.user.providerId || req.user.id;
    if (!providerId) return null;
    return providersStore.find((p) => p.id === providerId) || null;
  }
  // Admin users: may target any provider via explicit query/body param.
  if (req.user?.role === 'admin') {
    const adminTarget = explicitId || req.query.providerId || req.body?.providerId;
    if (adminTarget) return providersStore.find((p) => p.id === adminTarget) || null;
    // No explicit target: admin must specify; we don't pick one for them.
    return null;
  }
  return null;
}
