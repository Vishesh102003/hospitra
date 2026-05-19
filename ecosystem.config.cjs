// pm2 process definition for the Hospitra single-instance backend.
//
//   pm2 start ecosystem.config.cjs   (run from the repo root)
//
// The Express server serves BOTH the API and the built React SPA on PORT.
//
// ⚠️ SINGLE INSTANCE ONLY. The in-memory store in server/state/index.js is
//    authoritative (Mongo is a mirror). Running >1 instance — pm2 cluster
//    mode or instances > 1 — corrupts data. Keep exec_mode 'fork', instances 1.
//    See docker-compose.yml and docs/OPS_RUNBOOK.md §0.
//
// --experimental-top-level-await is REQUIRED on Node 14 (the target runtime):
// server/state/index.js uses top-level `await`, which is only unflagged on
// Node ≥16.4. Without the flag the ESM loader throws
// "SyntaxError: Unexpected reserved word" on boot.

module.exports = {
  apps: [
    {
      name: 'gohospitrapp',
      cwd: __dirname,
      script: 'server/index.js',
      node_args: '--experimental-top-level-await',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      max_memory_restart: '1024M',
      env: {
        NODE_ENV: 'production',
        PORT: 8182,
      },
    },
  ],
};
