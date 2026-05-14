import { randomUUID } from 'crypto';

// Attach a unique correlation ID to every request — surfaced in error responses,
// access logs, and downstream notification jobs so we can trace a user-reported
// issue back to a specific server log line.
export function requestId(req, res, next) {
  const incoming = req.headers['x-request-id'];
  req.requestId = (typeof incoming === 'string' && incoming.length <= 64) ? incoming : randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  next();
}
