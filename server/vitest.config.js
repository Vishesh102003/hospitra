import { defineConfig } from 'vitest/config';

// Tests run with NODE_ENV=test and no Mongo URI (in-memory store). There is no
// seed/demo data: each test file boots an empty app with only the env Super
// Admin and provisions everything else through real API calls (see
// tests/helpers.js). The SMS provider is mocked per-file where OTP is tested.
export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.js'],
    setupFiles: ['./tests/setup.js'],
    pool: 'forks',
    singleFork: true,  // marketplace.js holds module-level state
    hookTimeout: 30_000,
    testTimeout: 15_000,
  },
});
