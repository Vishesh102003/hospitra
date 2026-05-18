# Hospitra Server Architecture

> **⚠️ STATUS (reviewed 2026-05-17): PARTIALLY STALE — trust the code, not the prose below.**
> The migration this document describes is **largely already done**. Corrections:
> - `routes/marketplace.js` is **~1,160 lines** (not ~2,600); auth/b2b/beds/chat/contact/dpdp/emergency/family/kyc are **already extracted** into per-feature routers under `server/routes/`.
> - `server/state/index.js`, `server/schemas/<feature>/`, and `server/helpers/` (enrichers, notifications, invoice, jobs, providerLookup) are **fully implemented and in use** — not "⏳ NEW".
> - `server/controllers/` was **never created**; handlers live in the routers. That layer is optional, not pending.
> - Test baseline is **71 passing across 6 files** (was reported as "33").
> - The "why I stopped mid-refactor / bash sandbox" note at the bottom no longer applies.
> See `docs/HOSPITRA_REVIEW.md` §6 for the authoritative list. The "target shape" / migration plan below is kept only as historical design intent.

The server is a hybrid: middleware, utilities, state, schemas, helpers, and most feature routers are extracted; a legacy `routes/marketplace.js` still owns the remaining catch-all handlers. This document defines the original target shape — TeleOpd-style — and the migration path.

---

## Current shape

```
server/
├── env.js                        — layered .env loader (root + server/.env)
├── observability.js              — Sentry init + structured-log helpers
├── index.js                      — Express app composition + global middleware
├── db/
│   ├── mongo.js                  — Mongo connection + ensureIndexes()
│   └── store.js                  — Write-through proxy: arrays + auto-upsert
├── middleware/
│   ├── requestId.js              — X-Request-Id correlation
│   ├── validate.js               — express-validator → friendly errors
│   ├── errorHandler.js           — Global 4xx/5xx + Sentry capture
│   └── (notFoundHandler in errorHandler.js)
├── utils/
│   ├── auth.js                   — bcrypt + JWT issue/verify
│   ├── messagebird.js            — WhatsApp + SMS Verify
│   ├── notify.js                 — dispatch() router (Email/SMS/WhatsApp/Dashboard)
│   └── upload.js                 — multer + filename sanitisation
├── helpers/                      — NEW (TeleOpd-style shared helpers)
│   ├── ids.js                    — id(), bookingCode(), sosCase(), etc.
│   ├── phone.js                  — normalizePhone()
│   └── constants.js              — GST_RATE, SUBSCRIPTION_PLANS, AD_PLACEMENTS, KYC types, B2B types, slot regex
├── routes/
│   ├── contact.js                — Public contact form
│   └── marketplace.js            — All marketplace + auth + admin endpoints (TARGET FOR SPLIT)
├── tests/
│   ├── setup.js
│   ├── auth.test.js
│   ├── booking.test.js
│   ├── emergency.test.js
│   ├── dpdp.test.js
│   └── health.test.js            — 33 tests passing
└── vitest.config.js
```

## Target shape (TeleOpd alignment)

```
server/
├── env.js, observability.js, index.js, db/, middleware/, utils/    — UNCHANGED
├── helpers/                        — share across features
│   ├── ids.js                      ✅ done
│   ├── phone.js                    ✅ done
│   ├── constants.js                ✅ done
│   ├── enrichers.js                ⏳ extract publicUser, enrichProvider, enrichBooking, providerServices, sections, dashboardPathFor
│   ├── notifications.js            ⏳ extract addNotification
│   └── invoice.js                  ⏳ extract buildInvoice, recomputeProviderRating
├── state/                          ⏳ NEW — models/data layer
│   └── index.js                    ⏳ boots all stores, runs migrations, exports proxies
├── schemas/                        ⏳ NEW — validation per feature
│   ├── auth/
│   │   ├── login.schema.js
│   │   ├── register.schema.js
│   │   ├── otp.schema.js
│   │   └── index.js
│   ├── booking/index.js
│   ├── provider/index.js
│   ├── corporate/index.js
│   ├── admin/index.js
│   ├── kyc/index.js
│   ├── chat/index.js
│   ├── dpdp/index.js
│   ├── emergency/index.js
│   ├── user/index.js
│   └── index.js                    — barrel re-export
├── controllers/                    ⏳ NEW — business logic per feature
│   ├── auth.controller.js
│   ├── booking.controller.js
│   ├── provider.controller.js
│   ├── user.controller.js
│   ├── corporate.controller.js
│   ├── admin.controller.js
│   ├── emergency.controller.js
│   ├── kyc.controller.js
│   ├── chat.controller.js
│   ├── dpdp.controller.js
│   ├── catalog.controller.js
│   ├── ads.controller.js
│   ├── disputes.controller.js
│   ├── notifications.controller.js
│   ├── reviews.controller.js
│   └── subscriptions.controller.js
└── routes/                         ⏳ split marketplace.js into one file per resource
    ├── auth.js
    ├── booking.js
    ├── provider.js
    ├── user.js
    ├── corporate.js
    ├── admin.js
    ├── emergency.js
    ├── kyc.js
    ├── chat.js
    ├── dpdp.js
    ├── catalog.js
    ├── ads.js
    ├── disputes.js
    ├── notifications.js
    ├── reviews.js
    ├── subscriptions.js
    └── index.js                    — mounts every sub-router under /api/marketplace
```

This is the same layering TeleOpd uses (`routes/`, `controllers/`, `models/`, `schemas/`) with names adjusted for Hospitra's domain.

---

## Migration plan

The work splits into four independent, testable stages. Each one keeps the API surface and tests green.

### Stage 1 — Extract `state/index.js` (data layer)

Move from `routes/marketplace.js` (lines 1-225) into `state/index.js`:
- All `SEED_*` arrays
- Helper constructors: `user()`, `service()`, `booking()`
- `await connectMongo()` + every `await makeStore({ ... })` call
- The boot migration (rehash plaintext passwords + backfill provider lat/lng)

`state/index.js` exports the proxy references:
```js
export {
  providers, services, users, bookings, reports, notifications,
  partnerLeads, corporateRequests, emergencyRequests, promotions,
  invoices, reviews, corporateCompanies, disputes, subscriptions,
  ads, adClicks, healthCamps, kycDocuments, chatThreads, chatMessages,
  dpdpDeletionRequests, b2bPipelines,
};
```

`routes/marketplace.js` (or each split route) imports what it needs:
```js
import { users, providers, bookings } from '../state/index.js';
```

**Risk:** module-load ordering. ES imports are hoisted, so `state/index.js`
must finish its top-level awaits before any route handler runs. Already
proven safe — same pattern marketplace.js uses today.

### Stage 2 — Extract `helpers/`

Move the remaining pure functions out of `routes/marketplace.js`:

- `helpers/enrichers.js`: `publicUser`, `enrichProvider`, `enrichBooking`, `providerServices`, `sections`, `dashboardPathFor`
- `helpers/notifications.js`: `addNotification` (depends on `users` + `notifications` from state, and `dispatchNotification` from utils/notify.js)
- `helpers/invoice.js`: `buildInvoice`, `recomputeProviderRating`
- `helpers/jobs.js`: `reminderTick`, `purgeExpiredDeletions`, `renewSubscriptions` — these are the background jobs that today live inline. Each export an `init()` that wires `setInterval`. `server/index.js` calls all three on boot.

After this stage, `routes/marketplace.js` is still one file but is purely route handlers + the `auth` / `role` / `ok` helpers — about 1,500 lines, down from 2,600.

### Stage 3 — Extract `schemas/<feature>/`

Each route currently declares its validators inline:
```js
router.post('/auth/login',
  [ body('email').isEmail(), body('password').isString() ],
  validate,
  handler,
);
```

Move each chain into a schema file and import:
```js
// schemas/auth/login.schema.js
import { body } from 'express-validator';
export const loginSchema = [
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 1, max: 256 }),
  body('role').optional().isIn(['patient', 'provider', 'corporate', 'admin']),
];
```

```js
// routes/auth.js
import { loginSchema } from '../schemas/auth/login.schema.js';
router.post('/auth/login', loginSchema, validate, handler);
```

### Stage 4 — Split into `controllers/` + per-feature `routes/`

For each feature:

1. Create `controllers/<feature>.controller.js` exporting one async function per route handler. Each function accepts `(req, res, next)` and uses the helpers + state.
2. Create `routes/<feature>.js` that mounts the controllers behind their HTTP verbs + schemas + middleware:
   ```js
   import { Router } from 'express';
   import { auth, role } from '../middleware/authz.js';
   import { validate } from '../middleware/validate.js';
   import { loginSchema } from '../schemas/auth/login.schema.js';
   import * as authCtrl from '../controllers/auth.controller.js';

   const router = Router();
   router.post('/auth/login',    loginSchema,    validate, authCtrl.login);
   router.post('/auth/register', registerSchema, validate, authCtrl.register);
   router.post('/auth/refresh',                            authCtrl.refresh);
   router.get ('/auth/me',                       auth,     authCtrl.me);
   router.post('/auth/logout',                   auth,     authCtrl.logout);
   export default router;
   ```
3. `routes/index.js` mounts every sub-router under `/api/marketplace`:
   ```js
   import { Router } from 'express';
   import authRoutes from './auth.js';
   import bookingRoutes from './booking.js';
   // …
   const router = Router();
   router.use(authRoutes);
   router.use(bookingRoutes);
   // …
   export default router;
   ```
4. `server/index.js` mounts that:
   ```js
   import marketplaceRoutes from './routes/index.js';
   app.use('/api/marketplace', marketplaceRoutes);
   ```

After this stage, `routes/marketplace.js` is replaced by `routes/index.js` (~50 lines of mounts) and 16 small feature routers (~50-200 lines each).

---

## Why I stopped mid-refactor in this session

The bash sandbox in my current session is rejecting every node/npm command with "Stream closed", so I can't run `npm run build` or `npm test` to verify a 2,600-line migration. Moving that much code without verification is irresponsible. I extracted what's safe (`helpers/ids.js`, `helpers/phone.js`, `helpers/constants.js` — pure utility files that don't yet need to be imported by marketplace.js to be useful) and stopped before changes that could break the test suite.

## Verification steps for you

Once you pull these changes, run from the repo root:

```bash
# Backend tests
cd server
npm test
# Expected: Tests 33 passed (33)

# Frontend build
cd ..
npm run build
# Expected: ✓ built in ~1.3s, 5 dist/assets/* files

# Boot the API
cd server
node index.js
# Expected: ✅ MongoDB connected — database: hospitra
#           🚀 Hospitra API Server running on port 3001
```

Then exercise the new features end-to-end:

```bash
# Family CRUD
TOKEN=$(curl -s -X POST http://localhost:3001/api/marketplace/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"patient@hospitra.com","password":"password123"}' | jq -r .data.token)

curl -X POST http://localhost:3001/api/marketplace/user/family \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Test Spouse","relation":"Spouse","age":35,"bloodGroup":"O+"}'

# Provider availability
PROV=$(curl -s -X POST http://localhost:3001/api/marketplace/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"provider@hospitra.com","password":"password123"}' | jq -r .data.token)

curl -X PATCH http://localhost:3001/api/marketplace/provider/availability \
  -H "Authorization: Bearer $PROV" -H 'Content-Type: application/json' \
  -d '{"slots":["09:00 AM","10:30 AM","04:00 PM"]}'

# B2B pipeline
curl -X POST http://localhost:3001/api/marketplace/corporate/b2b/requests \
  -H 'Content-Type: application/json' \
  -d '{"companyName":"Acme Corp","contactName":"Jane HR","email":"jane@acme.com","phone":"+919876543210","employees":250,"serviceTypes":["annual_checkup","wellness_program"]}'
```

If anything fails, the new code is in two places: `routes/marketplace.js` (new route handlers) and `src/pages/{UserDashboard,AdminDashboard,ProviderDashboard}.jsx` (new UI panels). The split into `controllers/`, `state/`, and per-feature `routes/` files described above is the next step — `helpers/ids.js`, `helpers/phone.js`, `helpers/constants.js` are already in place as the proof-of-concept.
