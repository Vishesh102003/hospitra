# Hospitra — Production Deployment (Docker, single container)

One container: the **Express server (Node 14)** serves the **API** and the
**built React SPA**. No separate nginx. The frontend is built on a modern Node
in a throwaway build stage — only the static `dist/` ships.

## Quick start

```bash
cp .env.example .env
# edit .env — at minimum set MONGODB_URI, JWT_SECRET, REFRESH_TOKEN_SECRET
# (secrets MUST be >=32 chars and not placeholder/`test`/`change-me` values,
#  or the server refuses to boot in production)

docker compose build
docker compose up -d

curl http://localhost:8182/api/health      # {"success":true,...}
open  http://localhost:8182                 # the SPA
```

## Environment variables

**Required in production (the server refuses to boot without them):**

| Var | Purpose |
| --- | --- |
| `MONGODB_URI` | Mongo connection string |
| `JWT_SECRET` | ≥32 chars, not a placeholder |
| `REFRESH_TOKEN_SECRET` | ≥32 chars, not a placeholder |
| `ADMIN_EMAIL` | Super Admin login (seeded on first boot — Q1). **Boot fails if unset in prod.** |
| `ADMIN_PASSWORD` | Super Admin password (bcrypt-hashed on first load). **Boot fails if unset in prod.** |

Optional: `ADMIN_PHONE` (Super Admin phone).

**Operational / kill-switch:**

| Var | Purpose |
| --- | --- |
| `HOSPITRA_DISABLE_ALL_FLAGGED=true` | Global kill-switch — forces every feature flag OFF without a redeploy |
| `MAXMIND_DB_PATH` | GeoLite2-City.mmdb path; IP-geo degrades gracefully when unset |

**Feature-gated (set only when activating that dark surface — see the build tracker's activation checklist):**

| Var | Activates |
| --- | --- |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Payments (with `PAYMENT_ENABLED` flag) |
| `MESSAGE_BIRD_*` | WhatsApp templates (with `WHATSAPP_EN` flag) |
| `SENDGRID_API_KEY` / `SMTP_*` | Transactional email (else degrades to console in dev) |

Feature flags themselves (`PAYMENT_ENABLED`, `INSURANCE_DISPLAY_ENABLED`, `TELEMED_ENABLED`, `LOCALE_HI_BETA`, `LOCALE_KN_BETA`, `WHATSAPP_EN`, `DPDP_CONSENT_ENFORCED`) default OFF and are flipped at runtime via `PATCH /admin/flags/:key` — not env.

## What's in the image

| Stage      | Base             | Purpose                                                               |
| ---------- | ---------------- | --------------------------------------------------------------------- |
| `frontend` | `node:20-alpine` | `npm ci` + `npm run build` → `dist/` (Node version irrelevant)        |
| `backend`  | `node:14-alpine` | `npm install --production` for `server/`, runs Express on **Node 14** |

- Runs as a non-root `app` user, `tini` as PID 1 (so `docker stop` triggers the
  graceful shutdown — store flush + Mongo disconnect).
- `HEALTHCHECK` → `/api/health`. Runtime env via `env_file: .env`. Build-time
  `VITE_*` read by Compose from the same `.env` and passed as build args.
- Volumes persist `/app/uploads` and `/app/private_uploads`.

## Node 14 compatibility — what changed

The app code was already mostly Node-14-safe (optional chaining / nullish /
`crypto.randomInt` / `randomUUID` all OK on 14.17+). Changes made:

- **`server/package.json`** — pinned a Node-14-safe dependency set: `mongodb@4`,
  `helmet@6`, `express-rate-limit@6`, `@sentry/node@7`, `@sendgrid/mail@7`,
  `nodemailer@6`, `multer@1.4.5-lts`, `bcryptjs@2`, added `node-fetch@2`;
  removed unused `axios`/`razorpay`. `engines.node` → `>=14.17.0`.
- **`fetch` polyfill** — Node 14 has no global `fetch`; `node-fetch` is imported
  in `server/utils/messagebird.js` and `server/utils/notify.js`.
- **`express-rate-limit` v6** uses a default export — import updated in
  `server/index.js`.
- **Top-level `await`** in `server/state/index.js` is unflagged only from Node
  16.4+, so the container runs `node --experimental-top-level-await`.
- **Prod static fix** — unmatched `/api/*` GETs now fall through to the JSON
  404 handler instead of hanging (latent production bug, fixed).

> `multer@1.4.5-lts` carries an upstream advisory (multer 2.x is the patched
> line but needs newer Node). Accepted as the Node-14 trade-off; revisit if the
> runtime is ever upgraded.

## ⚠️ SINGLE INSTANCE ONLY

The in-memory store is authoritative (see `HOSPITRA_REVIEW.md` F3 /
`OPS_RUNBOOK.md` §0). Run exactly **one** container. Do **not** add
`deploy.replicas`, a round-robin load balancer across replicas, or k8s
autoscaling — multiple instances corrupt each other's data.

## Verification status

- `cd server && npx vitest run` → **73/73 (6 files)** on Node 20.
- Booted on **Node 14.17.2** in `NODE_ENV=production`: `/` serves the SPA
  (200 html), `/api/health` 200, `/api/marketplace/*` 200, unknown `/api/*`
  → 404 JSON (no hang), `SIGTERM` → graceful store flush.
- Docker image build itself was **not** run here (no Docker daemon in the
  authoring environment) — run `docker compose build` to produce it; the
  Node-14 runtime it depends on is verified above.
