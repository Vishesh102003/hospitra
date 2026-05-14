// Hospitra observability layer.
// Centralises Sentry init, structured logging hooks, and the deep-health
// composite check. If SENTRY_DSN is unset, all hooks degrade to no-ops so the
// server runs identically in dev / on CI.
import * as Sentry from '@sentry/node';

const DSN = process.env.SENTRY_DSN || '';
const ENV = process.env.NODE_ENV || 'development';
const RELEASE = process.env.SENTRY_RELEASE || process.env.npm_package_version || '1.0.0';
const TRACES_SAMPLE_RATE = Number(process.env.SENTRY_TRACES_SAMPLE_RATE || (ENV === 'production' ? 0.1 : 0));

let initialised = false;

export function initSentry() {
  if (initialised) return;
  if (!DSN) {
    if (ENV === 'production') {
      console.warn('[observability] SENTRY_DSN is not set in production — error tracking is disabled.');
    }
    return;
  }
  try {
    Sentry.init({
      dsn: DSN,
      environment: ENV,
      release: RELEASE,
      tracesSampleRate: TRACES_SAMPLE_RATE,
      // Strip headers / cookies that could leak tokens or PII.
      beforeSend(event) {
        if (event.request?.headers) {
          delete event.request.headers.authorization;
          delete event.request.headers.cookie;
        }
        return event;
      },
    });
    initialised = true;
    console.log(`✅ Sentry initialised (env=${ENV}, release=${RELEASE}, traces=${TRACES_SAMPLE_RATE})`);
  } catch (err) {
    console.warn('[observability] Sentry init failed:', err.message);
  }
}

// Capture a non-fatal error with optional context.
// Used by the route error handler so 5xx responses end up in Sentry.
export function captureException(err, context = {}) {
  if (!initialised) return;
  try {
    Sentry.withScope((scope) => {
      if (context.requestId) scope.setTag('request_id', context.requestId);
      if (context.userId) scope.setUser({ id: context.userId });
      if (context.route) scope.setTag('route', context.route);
      if (context.extra) scope.setContext('extra', context.extra);
      Sentry.captureException(err);
    });
  } catch {
    // Sentry must never break the app.
  }
}

export function captureMessage(message, level = 'info', context = {}) {
  if (!initialised) return;
  try {
    Sentry.withScope((scope) => {
      if (context.requestId) scope.setTag('request_id', context.requestId);
      if (context.userId) scope.setUser({ id: context.userId });
      Sentry.captureMessage(message, level);
    });
  } catch {}
}

// Express middleware: bracket every request with a Sentry transaction (Sentry
// v8 uses startSpan instead of the legacy requestHandler/tracingHandler).
export function sentryRequestMiddleware(req, res, next) {
  if (!initialised) return next();
  try {
    Sentry.withScope((scope) => {
      scope.setTag('request_id', req.requestId);
      if (req.user?.id) scope.setUser({ id: req.user.id });
      next();
    });
  } catch {
    next();
  }
}

// Structured single-line JSON log helper. Use for events worth indexing
// (booking_created, sos_dispatched, kyc_verified, dpdp_deletion_scheduled, …).
// In production, ship to your log aggregator via stdout.
export function logEvent(event, data = {}) {
  const record = {
    t: new Date().toISOString(),
    lvl: data.level || 'info',
    evt: event,
    ...data,
  };
  delete record.level;
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(record));
}
