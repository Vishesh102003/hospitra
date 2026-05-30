// Lightweight audit trail for PHI / auth write paths (DPDP §8 traceability).
//
// Records WHO did WHAT to WHICH entity — actor id + action + entity id only.
// Never logs secrets or PII values (no passwords, no policy numbers, no
// contact details). Append-only + capped; auditing must never break the
// request it traces, so failures are swallowed with a warning.
import { auditLog } from '../state/index.js';
import { id, now } from './ids.js';

const MAX_AUDIT = 10000;

export function recordAudit({ actorId = null, action, entity = null, entityId = null, meta = null }) {
  if (!action) return;
  try {
    auditLog.unshift({
      id: id('audit'),
      actorId: actorId || null,
      action,
      entity: entity || null,
      entityId: entityId || null,
      meta: meta || null, // keep to non-PII scalars (e.g. { role }) — never values
      at: now(),
    });
    if (auditLog.length > MAX_AUDIT) auditLog.splice(MAX_AUDIT);
  } catch (err) {
    console.warn('[audit] failed to record', err.message);
  }
}
