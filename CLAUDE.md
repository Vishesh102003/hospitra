# Hospitra — Claude Development Guide

## Project Overview

Hospitra is a healthcare marketplace ("Find The Right Care") connecting patients,
hospitals, diagnostic centers, ambulance/emergency services, and corporate health
programs. Single repo, two apps:

- **`/src`** — React 18 + Vite 5 SPA (plain JSX, **not** TypeScript)
- **`/server`** — Node.js + Express + MongoDB API (ESM, `"type": "module"`)

Node **≥18** required. This machine uses nvm — `nvm use v20.19.5` (set as default).

Run: `npm run dev:full` (frontend :8000 + backend :8182). Build: `npm run build`.
Backend tests: `cd server && npx vitest run` (currently 62 passing, 6 files).

---

## Core Principles

1. **DRY first**: search for an existing helper/component/util before adding one.
2. **Keep it simple**: flat, readable code over clever abstractions.
3. **No speculative fallbacks**: inspect the real data flow first; guard only
   actual failure points, not hypothetical ones.
4. **Match the surrounding code**: this codebase is plain JSX + ESM, no TS, no
   Redux. Follow the idioms already in the file you're editing.
5. **Parallel work**: batch independent reads / tool calls / agents into one
   message. Never serialize what can run together.
6. **Verify before claiming done**: run `npx vitest run` (server) and
   `npm run build` (frontend) when you touch their respective sides.

---

## Frontend Architecture (`/src`)

```
src/
├── main.jsx, App.jsx       # Router 6 + AnimatePresence page transitions
├── pages/                  # One file per route (Home, Search, *Dashboard, …)
├── components/
│   ├── layout/             # Navbar, Footer
│   ├── ui/                 # Reusable primitives — CHECK HERE before building new
│   └── booking/            # BookingModal
├── context/AuthContext.jsx # Auth state; tokens in localStorage
├── lib/
│   ├── api.js              # Single fetch wrapper — ALL API calls go through `api`
│   ├── safeLinks.js        # Open-redirect-safe href helper
│   └── googleMaps.js       # Maps loader
├── data/content.js         # Static marketing/content copy
└── utils/motionTokens.js   # Framer Motion shared tokens
```

Rules:

- **All network calls go through `src/lib/api.js`** (`api.*`). It handles the
  `{success, data}` envelope, friendly error mapping, and a single-flight 401
  refresh. Do not `fetch()` directly from pages.
- Page components are large and own their own data fetching + local state. When
  adding UI, prefer extracting into `components/ui/` if reusable.
- Tokens live in `localStorage` (`hospitra_token`, `hospitra_refresh`,
  `hospitra_user`). Be conscious this is XSS-exposed PII — never introduce
  `dangerouslySetInnerHTML` or render server strings as HTML.

---

## Backend Architecture (`/server`)

```
server/
├── env.js                  # MUST be imported first (layered .env loader)
├── observability.js        # Sentry init + logEvent() structured logs
├── index.js                # Express composition + global middleware
├── db/
│   ├── mongo.js            # Connection + ensureIndexes()
│   └── store.js            # Write-through Proxy: array semantics → Mongo upserts
├── state/index.js          # SINGLE SOURCE OF TRUTH — all collections + seed
├── middleware/             # requestId, validate, authz (auth/role/ok), errorHandler
├── utils/                  # auth (bcrypt+JWT), notify, messagebird, upload
├── helpers/                # pure fns: ids, phone, constants, enrichers,
│                           #   notifications, invoice, jobs, providerLookup
├── schemas/<feature>/      # express-validator chains, barrel-exported
└── routes/                 # feature routers + legacy marketplace.js (catch-all)
```

### Route / handler pattern

```js
router.post(
  "/resource",
  auth,
  role("provider", "admin"),
  resourceSchema,
  validate,
  (req, res) => {
    // ... mutate state ...
    ok(res, data, "Done.", 201); // success envelope from middleware/authz.js
  },
);
```

- `auth` attaches `req.user` from `state` after verifying the JWT.
- `role(...)` gates by `req.user.role`.
- `ok(res, data, message?, status?)` is the standard success response.
- Errors: `return res.status(4xx).json({ success:false, message })` or throw an
  `HttpError` (see `middleware/errorHandler.js`). 5xx is auto-forwarded to Sentry.

### Data layer (critical)

`state/index.js` exports proxied arrays (`users`, `providers`, `bookings`, …).

- Array mutations (`push`, `unshift`, `splice`, index/length set) auto-persist.
- **Nested mutations** (`booking.status = 'x'`) do NOT auto-persist — you must
  call `persistItem('bookings', booking)` (immediate) or `touch('bookings')`
  (debounced 150 ms). Forgetting this = silent data loss. Follow the existing
  call sites exactly.
- The in-memory array is authoritative; Mongo is a mirror. Reads never re-hit
  Mongo after boot. Do not assume cross-instance consistency.

### Validation

Each route pairs an express-validator chain (from `schemas/<feature>/`) with the
shared `validate` middleware. Add new fields to the schema file, not inline.
**Security**: never widen public auth schemas to accept elevated roles, and
never spread `req.body` blindly — use an explicit field allowlist (`pick()` /
the `ALLOWED` pattern already in the codebase).

### Migration note

`docs/ARCHITECTURE.md` describes a TeleOpd-style split of `marketplace.js` into
per-feature `routes/` + `controllers/`. It is **stale** — `state/`, `helpers/`,
`schemas/` and 9 feature routers are already extracted; `controllers/` was
never created and `marketplace.js` is ~1,160 lines (not 2,600). Trust the code
over that doc; update it if you touch this area.

---

## Cross-Cutting Rules

### Before writing code

- Read the file and its neighbors; match their style, error shape, and the
  `ok()` / `{success,false}` envelope.
- Check `components/ui/` and `helpers/` for an existing solution first.

### Security (this is a healthcare app with PII + DPDP obligations)

- Public `auth` register/OTP must not let callers self-assign `admin`/elevated
  roles. (This was a real defect — keep it fixed.)
- Enforce resource ownership on every `:id` route (the IDOR/`req.user.providerId`
  checks are load-bearing). Return 404 (not 403) where enumeration matters.
- HTML-escape any user input interpolated into emails.
- Never log secrets; `.env*` is deny-listed for reads by design.

### Anti-patterns

- Direct `fetch()` from React pages (use `api`).
- Mutating nested state without `persistItem`/`touch`.
- Spreading `req.body` into a stored record.
- Adding TypeScript, Redux, or new state libraries — not this stack.

---

## Slash Commands (in `.claude/commands/`) — use proactively

`/security-scan`, `/code-review`, `/review`, `/dry-check`, `/test-gen`,
`/new-feature`, `/new-module`, `/new-api`, `/pm-guide`, `/swarm`,
`/ruflo-status`, `/pretrain`.

## MCP: code-review-graph

`.mcp.json` registers the `code-review-graph` MCP server; `.claude/settings.json`
hooks already keep its graph updated on Edit/Write/Bash. When investigating
impact of a change or tracing dependencies across the codebase, query the graph
tools **before** broad manual grepping.

---

## Tech Stack Quick Reference

| Layer    | Choice                                                                                  |
| -------- | --------------------------------------------------------------------------------------- |
| Frontend | React 18, Vite 5, Tailwind 3, Framer Motion, React Router 6, React Helmet Async         |
| Backend  | Node ≥18 (v20.19.5), Express, MongoDB driver, express-validator, bcryptjs, jsonwebtoken |
| Auth     | JWT access (1d) + refresh (30d), bcrypt; secrets enforced ≥32 chars in prod             |
| Notify   | MessageBird (WhatsApp/SMS), SendGrid/SMTP email — all degrade to console in dev         |
| Tests    | Vitest + supertest (`server/tests/`)                                                    |
| Infra    | Docker + Nginx; Sentry (opt-in via `SENTRY_DSN`)                                        |
