// Barrel re-export for the schemas tree. Routes that only need one or two
// schemas should import from the feature subdir directly to keep the import
// tree clean; this barrel exists so a test can `import * as schemas from ...`
// for round-trip assertions.
export * as auth from './auth/index.js';
export * as booking from './booking/index.js';
export * as user from './user/index.js';
export * as provider from './provider/index.js';
export * as corporate from './corporate/index.js';
export * as admin from './admin/index.js';
export * as emergency from './emergency/index.js';
export * as kyc from './kyc/index.js';
export * as chat from './chat/index.js';
