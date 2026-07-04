// ⚠️  ./env MUST be the first import. ES module imports are hoisted, so any
// process.env reads inside modules below would otherwise see an empty env.
import './env.js';
import { initSentry, sentryRequestMiddleware, captureException } from './observability.js';
initSentry();  // No-op if SENTRY_DSN is unset.

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

import contactRoutes from './routes/contact.js';
import authRoutes from './routes/auth.js';
import familyRoutes from './routes/family.js';
import emergencyRoutes from './routes/emergency.js';
import b2bRoutes from './routes/b2b.js';
import dpdpRoutes from './routes/dpdp.js';
import kycRoutes from './routes/kyc.js';
import bedsRoutes from './routes/beds.js';
import chatRoutes from './routes/chat.js';
import flagsRoutes from './routes/flags.js';
import geoRoutes from './routes/geo.js';
import doctorsRoutes from './routes/doctors.js';
import doctorRoutes from './routes/doctor.js';
import paymentsRoutes from './routes/payments.js';
import insuranceRoutes from './routes/insurance.js';
import slotTemplateRoutes from './routes/slotTemplates.js';
import marketplaceRoutes from './routes/marketplace.js';
import { flushAll } from './db/store.js';
import { disconnectMongo, ensureIndexes } from './db/mongo.js';
import { requestId } from './middleware/requestId.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { initJobs, stopJobs } from './helpers/jobs.js';

// Best-effort: ensure indexes once the routes module has finished its top-level
// awaits (connectMongo, store seeding, password migration).
ensureIndexes().catch((err) => console.warn('[indexes]', err.message));

// Wire background jobs: reminders + subscription renewal + DPDP purge.
// Skipped in tests so 30 s timers don't keep the vitest process alive.
if (process.env.NODE_ENV !== 'test') initJobs();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8182;
const TRUST_PROXY_HOPS = process.env.TRUST_PROXY_HOPS;

// F8: default to 1 hop — the bundled nginx / a typical single reverse proxy.
// An explicit env value overrides; set TRUST_PROXY_HOPS=0 only when the Node
// process is directly internet-facing. Without a trust setting, behind a
// proxy the rate limiter keys every client to the proxy IP (one shared
// bucket — a single abuser locks everyone out, and XFF is spoofable).
let trustProxyHops = 1;
if (TRUST_PROXY_HOPS !== undefined && TRUST_PROXY_HOPS !== '') {
  const hops = Number(TRUST_PROXY_HOPS);
  if (Number.isInteger(hops) && hops >= 0) trustProxyHops = hops;
}
app.set('trust proxy', trustProxyHops);

app.get('/sitemap.xml', (req, res) => {
  const sitemapPath = join(__dirname, '..', 'public', 'sitemap.xml');
  res.setHeader('Content-Type', 'application/xml');
  res.sendFile(sitemapPath, (err) => { if (err) res.status(404).send('Sitemap not found'); });
});

app.get('/robots.txt', (req, res) => {
  const robotsPath = join(__dirname, '..', 'public', 'robots.txt');
  res.setHeader('Content-Type', 'text/plain');
  res.sendFile(robotsPath, (err) => { if (err) res.status(404).send('robots.txt not found'); });
});

// Helmet with a CSP that supports our actual third-party deps:
// - Google Maps JS SDK (maps.googleapis.com, maps.gstatic.com)
// - Inline styles used by some libraries (allowed via 'unsafe-inline' on style)
// - WebSockets to same origin for Vite HMR in dev (skipped via NODE_ENV check)
const isProd = process.env.NODE_ENV === 'production';
app.use(helmet({
  contentSecurityPolicy: isProd
    ? {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'", 'https://maps.googleapis.com', 'https://maps.gstatic.com', 'https://checkout.razorpay.com'],
          'script-src-elem': ["'self'", 'https://maps.googleapis.com', 'https://maps.gstatic.com', 'https://checkout.razorpay.com'],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
          'img-src': ["'self'", 'data:', 'blob:', 'https://maps.googleapis.com', 'https://maps.gstatic.com', 'https://*.googleusercontent.com'],
          'connect-src': ["'self'", 'https://maps.googleapis.com', 'https://*.googleapis.com'],
          'frame-src': ["'self'", 'https://www.google.com'],
          'worker-src': ["'self'", 'blob:'],
          'object-src': ["'none'"],
          'base-uri': ["'self'"],
          'form-action': ["'self'"],
          'frame-ancestors': ["'none'"],
        },
      }
    : false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
}));

const allowedOrigins = [
  'http://localhost:8000',
  'http://localhost:5173',
  'https://hospitra.com',
  'https://www.hospitra.com',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  exposedHeaders: ['Content-Disposition', 'X-Request-Id'],
}));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX || 1500),
  standardHeaders: true,
  legacyHeaders: false,
  // Skip auth-protected dashboards & static uploads from the rate counter so
  // dashboards polling every few seconds don't hit the cap during normal use.
  // Exempt the payment webhook — Razorpay retries on non-2xx, and a retry storm
  // must not 429 (which would silently drop captures). It's authenticated by HMAC.
  skip: (req) => req.path === '/api/health' || req.path.startsWith('/uploads/') || req.path === '/api/marketplace/payments/webhook',
  message: { success: false, message: 'Too many requests, please try again later.' },
});

// Strict auth limiter — protects login/OTP from credential stuffing & SMS spam.
// 20 attempts / 10 min / IP. OTP send is heavier (paid SMS) so we keep it tight.
const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 20),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});

// F5: Emergency SOS is unauthenticated AND fans out paid SMS/WhatsApp + grows
// the emergencyRequests store, so it gets its own tight bucket. A real
// emergency needs one request; abuse needs many. Falls back to the auth limit
// in tests (AUTH_RATE_LIMIT_MAX is raised there) so the suite never trips it.
const emergencyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: Number(process.env.EMERGENCY_RATE_LIMIT_MAX || process.env.AUTH_RATE_LIMIT_MAX || 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many emergency requests from this device. If this is a real emergency, call 112 or the hospital directly.' },
});

app.use(limiter);
app.use('/api/marketplace/auth/send-otp', authLimiter);
app.use('/api/marketplace/auth/verify-otp', authLimiter);
app.use('/api/marketplace/auth/login', authLimiter);
app.use('/api/marketplace/auth/register', authLimiter);
app.use('/api/marketplace/emergency/request', emergencyLimiter);
app.use(requestId);
app.use(sentryRequestMiddleware);
// Custom morgan format that includes the request-id for log correlation.
morgan.token('rid', (req) => req.requestId || '-');
app.use(morgan(':remote-addr :rid :method :url :status :response-time ms'));
// JSON body is small (no file uploads here — those use multer). 100kb covers
// even the largest legitimate CSV bulk-employee paste.
// Capture the raw body so webhook handlers can verify HMAC signatures over the
// exact bytes (Razorpay payment webhook — see routes/payments.js).
app.use(express.json({ limit: '100kb', verify: (req, res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ extended: true, limit: '100kb', parameterLimit: 100, depth: 5 }));

// Serve uploaded media (provider photos/videos/banners)
app.use('/uploads', express.static(join(__dirname, '..', 'uploads'), {
  maxAge: '7d',
  immutable: true,
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  },
}));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Hospitra API is running',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
  });
});

// Deep health check — hits every dependency. Use this URL in UptimeRobot /
// Better Uptime / Pingdom etc. Returns 200 only when all checks pass; returns
// 503 with the first failing dependency name so PagerDuty alerts are specific.
app.get('/api/health/deep', async (req, res) => {
  const checks = {};
  let allOk = true;

  // Mongo: ping the connection.
  try {
    const { getDb } = await import('./db/mongo.js');
    const db = getDb();
    if (!db) {
      checks.mongo = { ok: false, reason: 'not connected' };
      allOk = false;
    } else {
      const start = Date.now();
      await db.command({ ping: 1 });
      checks.mongo = { ok: true, latencyMs: Date.now() - start };
    }
  } catch (err) {
    checks.mongo = { ok: false, reason: err.message };
    allOk = false;
  }

  // Auth: confirm JWT secret is set + bcrypt is loadable.
  try {
    const hasSecret = Boolean(process.env.JWT_SECRET) && process.env.JWT_SECRET.length >= 32;
    checks.auth = { ok: hasSecret, secretConfigured: hasSecret };
    if (!hasSecret) allOk = false;
  } catch (err) {
    checks.auth = { ok: false, reason: err.message };
    allOk = false;
  }

  // MessageBird key present?
  checks.messageBird = {
    ok: true,  // never block uptime on a notification channel
    configured: Boolean(process.env.MESSAGE_BIRD_KEY && process.env.MESSAGE_BIRD_NAMESPACE && process.env.MESSAGE_BIRD_CHANNEL),
  };

  // Sentry: optional, never block uptime on it.
  checks.sentry = { ok: true, configured: Boolean(process.env.SENTRY_DSN) };

  res.status(allOk ? 200 : 503).json({
    success: allOk,
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    uptimeSeconds: Math.floor(process.uptime()),
    checks,
  });
});

// Readiness probe. NOTE: the process only begins listening AFTER state/index.js
// finishes its blocking top-level await (Mongo connect + store seed), so by the
// time this route can be reached the app is already ready — it always returns
// ready:true by design. Liveness/boot health is covered by /api/health/deep.
// (See HOSPITRA_REVIEW.md F3: this app is single-instance — not for LB rotation
// across multiple replicas.)
app.get('/api/ready', (req, res) => {
  res.json({ success: true, ready: true });
});

app.use('/api/contact', contactRoutes);
// Order: feature-specific routers first, then the legacy marketplace router as a catch-all.
// All share the /api/marketplace prefix.
app.use('/api/marketplace', authRoutes);
app.use('/api/marketplace', familyRoutes);
app.use('/api/marketplace', emergencyRoutes);
app.use('/api/marketplace', dpdpRoutes);
app.use('/api/marketplace', kycRoutes);
app.use('/api/marketplace', bedsRoutes);
app.use('/api/marketplace', chatRoutes);
app.use('/api/marketplace', flagsRoutes);
app.use('/api/marketplace', geoRoutes);
app.use('/api/marketplace', doctorsRoutes);
app.use('/api/marketplace', doctorRoutes);
app.use('/api/marketplace', paymentsRoutes);
app.use('/api/marketplace', insuranceRoutes);
app.use('/api/marketplace', b2bRoutes);
app.use('/api/marketplace', slotTemplateRoutes);
app.use('/api/marketplace', marketplaceRoutes);

// Production: this Express server also serves the built React SPA (single
// container — no separate nginx). `dist/` is produced by `npm run build` and
// placed next to the server in the image.
if (process.env.NODE_ENV === 'production') {
  const distPath = join(__dirname, '..', 'dist');
  app.use(express.static(distPath));
  // SPA fallback for non-API GET routes. API paths must fall through to the
  // 404 handler (calling next()), otherwise unmatched /api requests hang.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(join(distPath, 'index.html'));
  });
}

// 404 for any unmatched API path (must come BEFORE the error handler).
app.use('/api/*', notFoundHandler);

// Global error handler — anything thrown / next(err)'d ends up here.
app.use(errorHandler);

// Tests import this file via supertest and don't want a listening socket. The
// NODE_ENV=test branch is set by tests/setup.js (vitest).
let server;
if (process.env.NODE_ENV !== 'test') {
  server = app.listen(PORT, () => {
    console.log(`\n🚀 Hospitra API Server running on port ${PORT}`);
    console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`   Health: http://localhost:${PORT}/api/health\n`);
  });
}

// Graceful shutdown — flush any pending in-memory writes to Mongo before exit
// so we never lose the last few seconds of activity.
async function shutdown(signal) {
  console.log(`\n${signal} received — flushing stores before exit...`);
  try {
    stopJobs(); // cancel background timers so none writes after the flush
    await flushAll();
    await disconnectMongo();
  } catch (err) {
    console.error('Shutdown error:', err.message);
  }
  if (server) server.close(() => process.exit(0));
  // Hard kill if we hang for >5s.
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Surface otherwise-swallowed async failures (e.g. a persistItem promise that
// rejects, a notification dispatch) to logs + Sentry instead of vanishing.
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
  try { captureException(reason instanceof Error ? reason : new Error(String(reason)), { kind: 'unhandledRejection' }); } catch { /* ignore */ }
});

export default app;
