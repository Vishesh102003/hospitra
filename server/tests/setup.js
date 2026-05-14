// Vitest global setup — runs once before any test file.
// Forces test-mode env so the app boots without Mongo / MessageBird / Sentry.
process.env.NODE_ENV = 'test';
process.env.PORT = '0';  // never bind a real port; supertest passes the app directly.
process.env.MONGODB_URI = '';
process.env.DB_CONNECTION = '';
process.env.SENTRY_DSN = '';
process.env.MESSAGE_BIRD_KEY = '';      // forces /auth/send-otp into dev mode (returns devCode).
process.env.MESSAGE_BIRD_NAMESPACE = '';
process.env.MESSAGE_BIRD_CHANNEL = '';
// JWT secrets must be strong (>= 32 chars) or auth.js refuses to run.
process.env.JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-characters-long-for-vitest';
process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-that-is-also-at-least-32-chars-long-vitest';
process.env.JWT_ACCESS_TTL = '1h';
process.env.JWT_REFRESH_TTL = '7d';
process.env.BCRYPT_SALT_ROUNDS = '4';   // fast for tests (default 10 is too slow).
process.env.RATE_LIMIT_MAX = '10000';   // never trip the limiter in tests.
process.env.AUTH_RATE_LIMIT_MAX = '10000';
