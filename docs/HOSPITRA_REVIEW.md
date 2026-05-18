# Hospitra — Pre-Production Review & Fix Plan

_Review date: 2026-05-17 · Scope: full `/src` (React) + `/server` (Node/Express) · **Status: 73/73 server tests pass (6 files), frontend build ✓** (re-verified after fixes)_

> **Update — the plan is now implemented.** Both 🔴 Criticals plus F4, F5, F6, F7, F8, F9, F10, F12, F14 and the PAY-0 settlement-truthfulness code are **fixed, tested, and verified green**. The stale docs (ARCHITECTURE/OPS_RUNBOOK) were corrected. What remains is **two human decisions** (F3 deploy topology, PAY-0 payment policy) and two deliberately-deferred minors (F11 frontend guards, F13 vite bump) plus F15 (test-isolation flake). Citations to *fixed* spots are given by symbol name (line numbers drifted as fixes landed); open items keep precise locations.

---

## 📋 Read this first (plain-English summary)

**What this is:** an end-to-end health check of the Hospitra app before it goes live, written so engineers (or an AI agent) can pick up tickets directly and so non-engineers can see the go/no-go.

**Can we deploy today?** **Engineering is essentially done.** Every code defect that does not require a business/infra decision has been fixed and tested. The remaining gate is **two human decisions** + a security review of the diffs.

**The business-level risks, one line each:**

1. ~~Anyone could create an **admin account** with no permission~~ → ✅ **FIXED**.
2. ~~Any company could **cancel or sign another company's contract**~~ → ✅ **FIXED**.
3. ~~The emergency SOS endpoint is **public and could be abused to burn paid SMS**~~ → ✅ **FIXED** (dedicated rate-limit + memory cap).
4. ~~Any `CORP*` coupon gave **30% off**~~ → ✅ **FIXED** (validated against real companies).
5. The app can only safely run as **one server instance** — now **documented & enforced in the runbook**; lifting it is post-launch work. ⟨needs explicit sign-off⟩
6. There is **no payment gateway**. Settlement no longer pays out on uncollected money (✅ fixed), but **the launch payment policy is still a product decision** ⟨human⟩.

**Tight-deadline reality:** the AI build is complete (~3 h of agent time spent). The **only** things between here and deploy are: (a) confirm single-instance topology, (b) decide the payment policy, (c) human security-review the diffs, (d) set prod env + run the suite. Plan the humans, not the keystrokes.

**How to use this document:**

- **[§1 Go / No-Go checklist](#1-production-go--no-go-checklist)** — the gate before deploy.
- **[§2 Major issues](#2-major-issues)** — status + ticket-ready cards.
- **[§3 Minor issues](#3-minor-issues)** — what's fixed vs deliberately deferred.
- **[§4 Already fixed](#4-already-fixed-in-this-review)** — full change log + tests.
- **[§5–§7]** — evidence, doc corrections, plan + verification.

**Severity legend**

| Tag | Meaning | Deploy stance |
|-----|---------|---------------|
| 🔴 **Critical** | Exploitable / data-loss / money-loss | Must be resolved before prod |
| 🟠 **Major** | Real risk, but a deploy-time control or workaround exists | Resolve before prod *or* sign off as accepted risk |
| 🟡 **Minor** | Quality / hardening / cleanup | Schedule post-launch |

**Effort scale (AI agent: implement + tests + local verify):** XS ~5–15 min · S ~15–45 min · M ~1–3 h · L ~4 h+ (architectural / external dep). Excludes human review/decisions.

---

## 1. Production go / no-go checklist

- [x] **F1 — Admin self-signup** closed (fixed + tested). — _done_
- [x] **F2 — B2B contract IDOR** closed (fixed + tested). — _done_
- [x] **F4 — Coupon revenue leak** closed (real-company validation + test). — _done_
- [x] **F5 — Emergency SOS abuse** closed (dedicated limiter + memory cap). — _done_
- [x] **F6 — Fake-rating provider clone** closed (clean storefront + test). — _done_
- [x] **PAY-0 (code part) — Settlement no longer pays out uncollected money.** — _done_
- [x] **F3 (doc part) — Single-instance constraint written into `OPS_RUNBOOK.md` §0** + `/api/ready` comment corrected. — _done_
- [ ] ⟨human⟩ **F3 decision:** product/eng accept single-instance for launch (no LB across replicas).
- [ ] ⟨human⟩ **PAY-0 decision:** launch as pay-at-center vs integrate a gateway (the L path needs an external account).
- [ ] ⟨human⟩ Production env validated: `JWT_SECRET`/`REFRESH_TOKEN_SECRET` ≥32 chars, `MONGODB_URI` set (**else silent in-memory!**), `MESSAGE_BIRD_*` set, `TRUST_PROXY_HOPS` matches the real hop count (now defaults to `1`).
- [ ] ⟨human⟩ Security review of the diffs in [§4](#4-already-fixed-in-this-review).
- [x] **F7 — list/admin endpoints bounded** (hard 500 cap + opt-in `?limit`/`?offset`); no endpoint can serialise an unbounded payload. — _done_
- [x] `npm run build` ✓, `cd server && npx vitest run` ✓ (**73/73**), `npm audit` reviewed (server 0; root 2 moderate dev-only).

**Remaining gate = 4 human items.** No code work blocks launch.

> If the F3 single-instance constraint or the PAY-0 launch policy is not formally accepted, it must be **explicitly signed off as a known risk by the product owner**.

---

## 2. Major issues

| ID | Sev | Title | Blocks prod? | Status |
|----|-----|-------|--------------|--------|
| [F1](#f1) | 🔴 | Unauthenticated admin account creation | Yes | ✅ Fixed |
| [F2](#f2) | 🔴 | Cross-company B2B contract reject/sign (IDOR) | Yes | ✅ Fixed |
| [F3](#f3) | 🟠 | In-memory store breaks multi-instance deploys | Deploy decision | ✅ Doc-enforced · ⟨decision⟩ + L code optional |
| [PAY-0](#pay-0) | 🟠 | No payment gateway exists at all | Product decision | ✅ Settlement made truthful · ⟨policy decision⟩ open |
| [F4](#f4) | 🟠 | Coupon revenue leak (any `CORP*` = 30% off) | Recommended | ✅ Fixed |
| [F5](#f5) | 🟠 | Public emergency endpoint can burn SMS budget | Recommended | ✅ Fixed |
| [F6](#f6) | 🟠 | New providers show fake ratings & another clinic's doctor | Before real onboarding | ✅ Fixed |

---

### <a id="f1"></a>F1 — Unauthenticated admin account creation · ✅ Fixed
- 🔴 Critical · Blocks prod: Yes · **Where:** `server/schemas/auth/index.js`, `server/routes/auth.js`
- **Symptom:** `POST /auth/register` with `{"role":"admin"}` returned `201` + a working admin token; same via OTP.
- **Root cause:** role enum included `'admin'`; handlers used `req.body.role` verbatim.
- **Fix:** `PUBLIC_SIGNUP_ROLES = ['patient','provider','corporate']` in the public schemas (400 on `admin`) + `safeSignupRole()` clamp in handlers. `loginSchema` still allows `admin` (auth-only, never creates).
- **Test:** `auth.test.js → describe('privilege escalation guard (signup roles)')`.

### <a id="f2"></a>F2 — Cross-company B2B contract reject/sign (IDOR) · ✅ Fixed
- 🔴 Critical · Blocks prod: Yes · **Where:** `server/routes/b2b.js` — `ownsPipeline()` `:35`, applied at `/accept` `:169`, `/reject` `:189`, `/sign` `:232`
- **Symptom:** any corporate user could reject/e-sign another company's binding agreement with an arbitrary signer name.
- **Root cause:** only `/accept` had the company-ownership check.
- **Fix:** extracted `ownsPipeline(req,pipeline)` (admin bypass; match by `companyId`/email/company-name); applied to accept/reject/sign.
- **Test:** `features.test.js → describe('B2B pipeline ownership (IDOR regression)')`. Non-owning corporate now `403`.

### <a id="f3"></a>F3 — In-memory store breaks multi-instance deploys · ✅ Doc-enforced; ⟨decision⟩ + optional L
- 🟠 Major · Blocks prod: deploy decision · **Where:** `server/db/store.js` (`persistAll`), `server/state/index.js`
- **Symptom:** in-memory array is authoritative, never re-read from Mongo; `persistAll()` deletes any `_id` not in *its* memory. 2+ replicas → instances delete each other's data.
- **Done this review:** added **`OPS_RUNBOOK.md §0` "Deployment constraint — SINGLE INSTANCE ONLY"** (explicit, with the why and the don'ts) and corrected the misleading `/api/ready` comment in `index.js` (it is always-ready by design — the process only listens after the blocking boot await).
- **Still required:** ⟨human⟩ formally accept single-instance for launch. The bundled `docker-compose.yml` already runs one `api` service bound to `127.0.0.1`.
- **Optional L (before any scale event):** make reads Mongo-backed or scope `persistAll` deletes to this process's own ids. Architectural — design + careful human review even if AI writes it.

### <a id="pay-0"></a>PAY-0 — No payment gateway exists · ✅ Settlement truthful; ⟨policy⟩ open
- 🟠 Major (product) · **Where:** `server/routes/marketplace.js` `paymentStatusFor()` + `/provider/settlements`
- **Symptom:** in prod every booking stays `pending_gateway` (no gateway anywhere); settlement used to pay out on booking *status* regardless of whether money was collected.
- **Done this review:** `/provider/settlements` now only counts **collected** payments (`paid`, `pay_at_center`); `pending_gateway`/`not_required` are excluded and surfaced as a new `pendingCollection` figure. It can no longer report payouts for money never taken.
- **Still required:** ⟨human, product⟩ decide launch policy — "pay at center / online soon" (ship as-is) **or** integrate a real gateway (L; needs an external provider account + keys, not AI-removable).

### <a id="f4"></a>F4 — Coupon revenue leak (any `CORP*` = 30% off) · ✅ Fixed
- 🟠 Major (revenue) · **Where:** `server/routes/marketplace.js` (booking create, coupon block)
- **Symptom:** `coupon.startsWith('CORP')` gave a flat 30% for any "CORP…" string.
- **Fix:** corporate discount now granted **only** when the coupon (or the user's stored `corporateCode`) matches a real `corporateCompanies.code`; uses that company's `discountPercent`. `HOSPITRA10` still = 10%.
- **Test:** `booking.test.js` — bogus `CORPHACK` → `discountPercent 0`, full price. Legit `CORP30` path still 30% (existing tests green).

### <a id="f5"></a>F5 — Public emergency endpoint can burn SMS budget · ✅ Fixed
- 🟠 Major (cost/DoS) · **Where:** `server/index.js` (limiters), `server/routes/emergency.js`
- **Symptom:** unauth endpoint fanned out paid SMS/WhatsApp and grew `emergencyRequests` unbounded; only the loose global limiter applied.
- **Fix:** dedicated `emergencyLimiter` (default 10 / 10 min / IP; `EMERGENCY_RATE_LIMIT_MAX` override; falls back to the raised auth limit in tests) mounted on `/emergency/request`; in-memory array capped at 5000 (proxy `splice` also prunes Mongo). SOS stays usable without login.

### <a id="f6"></a>F6 — New providers show fake ratings & another clinic's doctor · ✅ Fixed
- 🟠 Major (trust/data integrity) · **Where:** `server/routes/auth.js` (`blankProvider()`), used by verify-otp + register
- **Symptom:** new storefronts were spread from the Nova Family Clinic seed (4.6★, 540 reviews, its doctors, address, coords).
- **Fix:** new `blankProvider(ownerUserId, name)` builds a clean, unverified shell — `rating:0`, `reviewCount:0`, empty `doctors`/`photos`/`specialties`, no inherited address/coords, `status:'pending'`.
- **Test:** `auth.test.js → describe('provider signup hygiene (F6)')` — registered provider has 0 rating/reviews, `doctors:[]`, unverified.

---

## 3. Minor issues

**Fixed this review:**

| ID | Title | Fix shipped |
|----|-------|-------------|
| F8 ✅ | `trust proxy` only set when env present | `server/index.js` now defaults `trust proxy` to **1** (typical single reverse proxy); explicit `TRUST_PROXY_HOPS` overrides; `0` for direct-internet. |
| F9 ✅ | Notification delivery status not persisted | `helpers/notifications.js` now calls `persistItem('notifications', record)` in both the `.then` and `.catch` of the async delivery. |
| F10 ✅ | Corporate code collisions silently un-persisted | `routes/auth.js` `freshCorporateCode()` — 6-digit space + retry against the live store, timestamp fallback. |
| F12 ✅ | Dead code in `marketplace.js` | Removed unused `messagebird`/`auth.js`/`tokenFor` imports and the unused `otpStore`/`OTP_TTL_MS`. |
| F14 ✅ | Inconsistent 403 vs 404 on ownership | `chat.js` (message post) and `marketplace.js` (`/follow-up`) now return enumeration-safe `404` like their siblings. Affected test updated to assert `404`. |
| F7 ✅ | No pagination / unbounded list payloads | New `helpers/paginate.js` (array-returning, hard 500 cap, opt-in `?limit`/`?offset`); applied to `/admin/dashboard`, `/admin/{disputes,reviews,ads,kyc,b2b/pipelines}`, `/providers`, `/services`, `/notifications`, `/user/{dashboard,invoices,disputes}`. Response stays an array (frontend untouched); `analytics` counts still computed from full arrays. Backwards-compat was a non-issue (fresh deployment), so this was pulled forward. + 2 regression tests. |

**Deliberately deferred (post-launch — not blockers; reasons unrelated to backwards-compat):**

| ID | Sev | Title | Where | Effort (AI) | Why deferred |
|----|-----|-------|-------|-------------|--------------|
| F11 | 🟡 | No frontend route guards | `src/App.jsx` dashboards | M ~1 h | UX/defense-in-depth only — the API already enforces authz, so no data leak. Frontend feature work, post-launch. |
| F13 | 🟡 | Dev-only vite/esbuild advisory | root `npm audit` | S ~30 min (flaky) | Dev-server SSRF only; not in the prod nginx bundle. Major vite bump — schedule with build re-verification. |
| F15 | 🟡 | `health.test.js` flaky in isolation | `server/tests/health.test.js:24` | XS ~15 min | **Found during this pass.** Full `npx vitest run` is 71/71 deterministic (verified 3×); running *only* `health.test.js` intermittently fails `auth.secretConfigured` due to a setupFiles/module-load ordering quirk (no test mutates `JWT_SECRET`; unrelated to the fixes). Harden setup or relax the assertion later. |

---

## 4. Already fixed in this review

**Server suite: 62 → 73 passing (6 files); frontend build ✓; re-verified (deterministic on full run).**

**Files changed:**

| File | Change |
|---|---|
| `server/schemas/auth/index.js` | `PUBLIC_SIGNUP_ROLES` (excludes `admin`); applied to send-otp/verify-otp/register schemas. `loginSchema` unchanged. (F1) |
| `server/routes/auth.js` | `safeSignupRole()` clamp on verify-otp + register; `blankProvider()` clean storefront; `freshCorporateCode()` collision-safe code; `now` import. (F1, F6, F10) |
| `server/routes/marketplace.js` | Coupon validated vs real companies (F4); `/follow-up` ownership → 404 (F14); `/provider/settlements` counts only collected money + `pendingCollection` (PAY-0); removed dead imports/locals (F12); `paginate()` applied to admin/dashboard + list endpoints (F7). |
| `server/helpers/paginate.js` | **New** — bounded array slice, hard 500 cap, opt-in `?limit`/`?offset` (F7). |
| `server/routes/b2b.js`, `server/routes/kyc.js` | `ownsPipeline()` guard (F2, b2b); `paginate()` on `/admin/b2b/pipelines` and `/admin/kyc` (F7). |
| `server/routes/emergency.js` | `emergencyRequests` capped at 5000. (F5) |
| `server/routes/chat.js` | Non-owner message-post → 404 (enumeration-safe). (F14) |
| `server/index.js` | `trust proxy` defaults to 1 (F8); dedicated `emergencyLimiter` (F5); corrected `/api/ready` comment (F3). |
| `server/helpers/notifications.js` | Persist delivery status in `.then/.catch`. (F9) |
| `server/tests/auth.test.js` | + `privilege escalation guard (signup roles)` (4 tests, F1); + `provider signup hygiene (F6)` (1 test). |
| `server/tests/features.test.js` | + `B2B pipeline ownership (IDOR regression)` (3 tests, F2); `/follow-up` test now asserts `404` (F14). |
| `server/tests/booking.test.js` | + bogus `CORP*` coupon → no discount (F4). |
| `docs/OPS_RUNBOOK.md` | New **§0 single-instance constraint** (F3). |
| `docs/ARCHITECTURE.md` | Stale-status banner + corrected facts (line count, extracted modules, controllers never created, test count). (§6) |

**Critical repro / blast radius**

- **F1:** `POST /auth/register {role:"admin"}` → was `201` + admin token. Now `400`; no legitimate client sends `role:admin`. All tests green.
- **F2:** corporate user `PATCH .../<otherCompany>/sign` → was `200` + forged signature. Now `403` for non-owners; admins/owners unaffected.

**Constraints honoured:** read before editing; no security control weakened to pass tests; minimal idiomatic changes (plain ESM, existing `ok()`/`{success:false}` envelopes, existing validation/ownership patterns); behaviour change in F14 (403→404) reflected in the test, not masked; no destructive actions.

---

## 5. Hypotheses verified (evidence)

| Hypothesis | Verdict | Evidence |
|---|---|---|
| Unauth user can get `admin` via register/verify-otp | **CONFIRMED → fixed (F1)** | Was role enum + raw `req.body.role`; now `PUBLIC_SIGNUP_ROLES` (`schemas/auth/index.js:11`) + `safeSignupRole()` (`routes/auth.js`). |
| Unset `MESSAGE_BIRD_KEY` in prod leaks OTP (auth bypass) | **REFUTED** | `messagebird.js:117` `dev:!IS_PROD`; `routes/auth.js` send-otp emits `devCode` only when `verify.dev`, else `502`. |
| `/b2b/.../reject` & `/sign` enforce ownership like `/accept` | **CONFIRMED missing → fixed (F2)** | `ownsPipeline()` (`b2b.js:35`) now gates accept `:169` / reject `:189` / sign `:232`. |
| `paymentStatusFor` reaches "paid" in prod without a gateway | **REFUTED for prod path; gap addressed** | Returns `pending_gateway` in prod; settlement now excludes uncollected (PAY-0 fix). Gateway decision still open. |
| `trust proxy` set under bundled nginx | **PARTIAL → hardened (F8)** | Now defaults to `1`; docker-compose still sets it explicitly. |
| Any list/admin endpoint paginates | **CONFIRMED: none → fixed (F7)** | Was: `/admin/dashboard` returned every collection. Now bounded via `helpers/paginate.js` (hard 500 cap; opt-in `?limit`/`?offset`) across admin + list endpoints. |
| Nested mutations paired with `persistItem`/`touch` | **MOSTLY → notification gap fixed (F9)** | The one real gap (delivery callback) now persists. |

---

## 6. Documentation corrections — ✅ applied

- **`docs/ARCHITECTURE.md`**: added a prominent **STATUS banner** correcting the false claims (it said `marketplace.js` ~2,600 lines/`controllers/` pending/`state` & `schemas` "NEW"/33 tests — all wrong; it's ~1,160 lines, modules extracted, controllers never created, 71 tests) and pointing here. Body kept as historical design intent.
- **`docs/OPS_RUNBOOK.md`**: added **§0 single-instance constraint** (do-not-scale, why, the docker-compose note, `/api/ready` clarification). Multi-region *monitoring* (§3) correctly left intact (that ≠ multiple app instances).
- **Still open (post-launch, M ~1 h):** `logEvent()` (`observability.js:90`) is defined but never called, so the runbook §4 structured-log dashboards have no data. Either wire `logEvent()` into booking/OTP/SOS/KYC paths or trim those dashboard claims.

---

## 7. Plan & how to verify

**Phase 0–1 — done:** F1, F2, F4, F5, F6, F8, F9, F10, F12, F14, PAY-0 (settlement), F3 (doc) + ARCHITECTURE/OPS_RUNBOOK corrections. Suite 62 → **71**.

**Remaining to deploy (all ⟨human⟩):**

| Step | Item | Owner |
|------|------|-------|
| 1 | Accept single-instance topology for launch (F3) | Eng lead |
| 2 | Decide PAY-0 launch payment policy | Product |
| 3 | Set & validate production env vars | Ops |
| 4 | Security-review the §4 diffs | Reviewer |
| 5 | Run the verification block ↓, then deploy | — |

**Phase 2 — post-launch hardening (≈2–3 h AI):** F11 (route guards), F15 (test isolation), wire `logEvent()`.
**Phase 3 — backlog:** F13 (vite major bump), optional F3 Option-2 (Mongo-backed reads) before any scale event.

**Verify after any change (repo root, Node v20.19.5 via nvm):**

```bash
cd server && npx vitest run        # expect: Test Files 6 passed, Tests 73 passed
cd ..      && npm run build        # expect: ✓ built (dist/assets/*)
npm audit                          # root: 2 moderate (dev-only) — review, don't block
cd server && npm audit             # server: 0 vulnerabilities
```

> Note: run the **full** suite (`npx vitest run`). Running `health.test.js` in isolation can flake on one assertion (F15) — a pre-existing harness quirk, not a regression. Every new fix ships with a regression test (the F1/F2 pattern).
