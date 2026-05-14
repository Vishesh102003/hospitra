// Global error handler — last middleware, catches everything else.
// Maps known error types to safe HTTP statuses, hides internals in prod,
// forwards 5xx to Sentry for alerting.
//
// Usage in routes: throw an Error with .status / .code / .userMessage, or use
// the helpers below — `throw httpError(404, 'Provider not found.')`.
import { captureException } from '../observability.js';

export class HttpError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function httpError(status, message, options) {
  return new HttpError(status, message, options);
}

const FRIENDLY = {
  400: 'The request was invalid. Please check the inputs and try again.',
  401: 'Please sign in to continue.',
  403: "You don't have access to this action.",
  404: "We couldn't find that resource.",
  409: 'That already exists. Please use a different value.',
  413: 'That payload is too large.',
  415: 'That content type is not supported.',
  429: 'Too many requests. Please try again in a moment.',
  500: 'Hospitra hit an unexpected issue. Our team has been notified.',
  502: "Hospitra service is briefly unavailable. We're working on it.",
  503: 'Hospitra is briefly unavailable. Please retry in a minute.',
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  const isProd = process.env.NODE_ENV === 'production';
  const status = err.status || err.statusCode || 500;

  // Server-side log — full stack only ever appears in logs, never in response.
  const tag = `[${req.requestId || '-'}] ${req.method} ${req.originalUrl}`;
  if (status >= 500) {
    console.error(`${tag} → ${status}`, err.stack || err);
    // Forward unexpected 5xx errors to Sentry so on-call gets paged.
    captureException(err, {
      requestId: req.requestId,
      userId: req.user?.id,
      route: `${req.method} ${req.route?.path || req.originalUrl}`,
    });
  } else {
    console.warn(`${tag} → ${status} ${err.message}`);
  }

  // Multer file-size violations.
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ success: false, message: 'File is too large. Max 25 MB.', requestId: req.requestId });
  }

  // Prefer user-supplied message when status is a known 4xx; otherwise use the
  // safe friendly default and surface the requestId so support can correlate.
  const message = err.userMessage
    || (status < 500 && err.message) // 4xx errors safe to surface
    || FRIENDLY[status]
    || FRIENDLY[500];

  res.status(status).json({
    success: false,
    message,
    code: err.code,
    requestId: req.requestId,
    ...(isProd ? {} : { details: err.details, debug: err.message }),
  });
}

// 404 fallback for unknown API endpoints — placed after the route mounts.
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: 'That endpoint does not exist on Hospitra.',
    requestId: req.requestId,
  });
}
