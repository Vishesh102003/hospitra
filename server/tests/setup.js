// Vitest global setup — runs once before any test file.
// Forces test-mode env so the app boots without Mongo / MessageBird / Sentry.
process.env.NODE_ENV = 'test';
process.env.PORT = '0';  // never bind a real port; supertest passes the app directly.
process.env.MONGODB_URI = '';
process.env.DB_CONNECTION = '';
process.env.SENTRY_DSN = '';
// No SMS provider in tests. There is NO dev-OTP bypass anymore — tests that
// exercise the OTP flow mock ../utils/messagebird.js (the external boundary).
process.env.MESSAGE_BIRD_KEY = '';
process.env.MESSAGE_BIRD_NAMESPACE = '';
process.env.MESSAGE_BIRD_CHANNEL = '';
// The ONLY seeded account is the env Super Admin (the app refuses to boot
// without these). Every other account/provider/booking is provisioned through
// real API calls by the test helpers — there is no seed/demo data.
process.env.ADMIN_EMAIL = 'superadmin@hospitra.test';
process.env.ADMIN_PASSWORD = 'SuperAdminTestPassword!23';
// JWT secrets must be strong (>= 32 chars) AND not a placeholder, or auth.js
// refuses to run. NOTE: they must NOT start with "test"/"insecure"/etc. — those
// prefixes are rejected as placeholders (see utils/auth.js PLACEHOLDER_RX).
process.env.JWT_SECRET = 'ciSecretJwt-0123456789abcdef0123456789abcdef';
process.env.REFRESH_TOKEN_SECRET = 'ciSecretRefresh-0123456789abcdef0123456789ab';
process.env.JWT_ACCESS_TTL = '1h';
process.env.JWT_REFRESH_TTL = '7d';
process.env.BCRYPT_SALT_ROUNDS = '4';   // fast for tests (default 10 is too slow).
process.env.RATE_LIMIT_MAX = '10000';   // never trip the limiter in tests.
process.env.AUTH_RATE_LIMIT_MAX = '10000';
