import { defineConfig } from 'vitest/config';

// Tests run with NODE_ENV=test and no Mongo URI, so the store falls back to
// the in-memory seed state and every test starts from a clean baseline.
// Sentry stays disabled (no DSN). MessageBird is mocked at the http layer in
// tests/setup.js so OTP routes return deterministic dev-mode codes.
export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.js'],
    setupFiles: ['./tests/setup.js'],
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },  // marketplace.js holds module-level state
    hookTimeout: 30_000,
    testTimeout: 15_000,
  },
});
