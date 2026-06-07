# Hospitra v2.0 — Build Tracker

Live, cross-turn record of the autonomous implementation loop. Updated after
every step. Authoritative over memory; if this and a chat summary disagree,
trust this file + `git log`.

- **Branch:** `feat/v2-sprint-1` → ✅ **merged into `main`** on 2026-06-02 (PR #4, merge commit `3c229a9`; all S0 + Phase 1–3 + post-review hardening commits `ddea5f9`…`dbc6377` are now on `main`).
- **Mode:** commit each verified step (no push) · build + test only (no deploy) · vendor surfaces built dark behind flags
- **Quality gate per step:** implement → `cd server && npx vitest run` green → `npm run build` green (if frontend touched) → self-review → fix → commit → update this tracker → next
- **Started:** 2026-05-30

---

## Status legend
✅ done & committed · 🔨 in progress · ⏭️ next · ⬜ pending · 🌒 built dark (flag OFF) · 🔒 blocked on vendor/client

---

## Phase 0 — Housekeeping
| # | Item | Status | Commit |
|---|---|---|---|
| 0a | Commit prior v2-sprint-1 UX work (V2-04/16/21) + docs | ✅ | `4b7a4f4` |
| 0b | Commit S0 security hardening | ✅ | `ddea5f9` |
| 0c | Create this tracker | ✅ | `9883714` |

## Phase 1 — Foundation (Week 1)
| # | Item | Status | Commit | Notes |
|---|---|---|---|---|
| S0-1 | Close corporate self-signup escalation | ✅ | `ddea5f9` | PUBLIC_SIGNUP_ROLES → patient+provider |
| S0-2 | Remove seeded admin password; env Super Admin | ✅ | `ddea5f9` | needs `ADMIN_EMAIL`/`ADMIN_PASSWORD` in prod |
| S0-3 | provider.type enum | ✅ | — | verified: no live write path; no code change |
| 1 | Feature-flag / kill-switch infrastructure | ✅ | `9883714` | helpers/flags.js + featureFlags/featureFlagAudit stores + routes/flags.js (public GET /flags, admin list/audit/PATCH) + env panic button; 9 tests |
| 2 | Portal split (V2-15) | ✅ | step 2 | Login portal-aware (consumer=patient, /provider-login, /corporate-login=password-only); role-guard on dedicated portals; routes + robots.txt disallow; unlinked per 1mg. Build green |
| 3 | MaxMind IP-geo + auto-city + override | ✅ | step 3 | helpers/geo.js (lazy maxmind, DPDP-clean, graceful null) + GET /geo/location + useCity hook (auto-detect + localStorage override) + Home hero city picker; `?city=` threaded into search (filter wiring in Phase 2). 5 tests |
| 4 | DPDP banner shell + consent + retention + PP/ToS interim | ✅ | step 4 | helpers/dpdp.js (purposes + retention + POLICY_VERSION); consents store; optionalAuth; GET /dpdp/policy + POST/GET /dpdp/consent; ConsentBanner (granular, anon+auth); Privacy + Terms interim pages + routes + footer links. enforced=flag (OFF). Enforcement→Phase 3. 4 tests |
| 5 | i18n scaffold (EN baseline) | ✅ | step 5 | dependency-free LocaleContext + useTranslation (react-i18next-shaped API for future swap); en/hi/kn dicts (hi/kn stubs → Phase 3); LanguageSwitcher gated behind LOCALE_*_BETA (hidden until flag on); locale persistence. Build green. **Phase 1 COMPLETE** |

## Phase 2 — Booking spine + dark surfaces (Week 2)
| # | Item | Status | Commit | Notes |
|---|---|---|---|---|
| 6 | Booking spine: 15-min slot + doctorId + conflict | ✅ | step 6 | optional doctorId on /bookings (hospital/clinic only; diagnostics 400 — unit booking); slot conflict guard → 409 (per-doctor / provider-wide); doctorId stored. Slot granularity is provider-availability-driven (free-form labels). 4 tests |
| 7 | Doctor directory (read-only, seeded profiles) | ✅ | step 7 | nmcRegistration on seed doctors; GET /doctors (flattened, verified-only, diagnostics excluded, searchable); read-only Doctors page + /doctors route + nav link; no book CTA (behind DOCTOR_BOOKING_ENABLED). 4 tests |
| 8 | Provider phone hiding (V2-11 CRITICAL RULE) | ✅ | step 8 | enrichProvider strips phone by default (includePrivate for owner/admin); enrichBooking strips embedded provider phone; all public surfaces (list/detail/search/compare/catalog/doctors/bookings) phone-free; storefront Contact routes via Hospitra. 4 tests |
| 9 | Ambulance lead capture (V2-13) | ✅ | step 9 | reused emergencyRequests flow (need='ambulance' + location); fixed nearbyProviders phone leak (V2-11); public GET /ambulance/providers (phone-free); lightweight /ambulance lead page (display + form, not live dispatch; 112-first safety note). nav/footer link → Phase 3 polish. 3 tests |
| 10 | Razorpay payment surface | ✅🌒 | step 10 | DARK behind PAYMENT_ENABLED: POST /payments/order (503 when off, idempotent per booking, env-keyed) + POST /payments/webhook (HMAC-SHA256 over rawBody verified BEFORE mutation, idempotent via paymentEvents); express.json captures rawBody; payment writes use persistItem (immediate, not debounced); RazorpayCheckout component renders null until flag on, wired into UserDashboard booking cards. 5 tests. ACTIVATE: PAYMENT_ENABLED + RAZORPAY_* env + real Orders API call |
| 11 | Hospitra Verified badge (V2-18) | ✅ | step 11 | reusable VerifiedBadge (shield-check); consolidated the ad-hoc "Verified" spans on Services + ProviderStorefront and added it to the doctor directory. Frontend-only; build green |
| 12 | Insurance display shell | ✅🌒 | step 12 | DARK behind INSURANCE_DISPLAY_ENABLED, display-only (Impl A): policy wallet CRUD (503 when off, policyNumber masked/PHI), curated cashless network endpoint; PolicyWallet (UserDashboard→My Profile) + CashlessBadge (storefront) render null until flag on. No Vitraya/claims/premium. 5 tests. ACTIVATE: counsel verbatim-approves copy + field-encrypt policyNumber |
| 13 | Telemed placeholder | ✅🌒 | step 13 | inert /telemedicine 'coming soon' page; flag-aware copy via public TELEMED_ENABLED (no video/state-machine/scheduling — v2.0.5/v2.1 under NMC); discreet footer link; no backend. Build green |
| 14 | HR credential delivery + force reset (V2-NEW-AZ) | ✅ | step 14 | mustChangePassword surfaced on login/me; POST /auth/change-password (verify current → set new → clear flag); POST /admin/users provisions patient/provider with temp password + delivery via notify (console in dev), role clamped (never admin). 5 tests. SPA force-reset screen → Phase 3 polish. **PHASE 2 COMPLETE** |

## Phase 3 — i18n + notifications + hardening (Week 3)
| # | Item | Status | Commit | Notes |
|---|---|---|---|---|
| 15 | HI/KN translations behind beta flags | ✅🌒 | step 15 | expanded EN baseline (nav/common/footer); first-pass HI+KN (beta, UNREVIEWED — medical-reviewer pass is v2.0.5); Navbar links + Footer headings now use t(); EN default+fallback; switcher dark until LOCALE_*_BETA on. Build green |
| 16 | WhatsApp EN templates + SMS fallback | ✅🌒 | step 16 | notify resolveChannel(): WhatsApp used only when WHATSAPP_EN on AND template approved, else falls back to SMS (never dropped); dispatch routes through it. Real Meta template IDs/creds are activation-time. 3 tests |
| 17 | Audit log on PHI-write paths | ✅ | step 17 | auditLog store + recordAudit() (append-only, capped, actor+action+entity-id only, no secrets/PII); wired into login, otp-verify, change-password, user.provision, booking.create, consent.record; admin GET /admin/audit-log (paginated). 3 tests |
| 18 | Visual polish pass | ✅ | step 18 | SPA force-reset: ChangePassword page + ForcePasswordReset guard (routes mustChangePassword users there) + AuthContext.changePassword + api.changePassword; deferred /ambulance footer link added. Build green |
| 19 | Lift test coverage to 115+ | ✅ | step 19 | already past target; topped up edge cases — change-password too-short 400, duplicate-provision 409, insurance policy delete. 135 passing |
| 20 | Internal security-scan + review pass | ✅ | step 20 | targeted anti-pattern scan + per-surface gate verification; no regressions; S0 closed, new admin/PHI/payment surfaces gated, revenue/PHI surfaces dark. Findings → docs/HOSPITRA_V2_SECURITY_REVIEW.md. **ALL ITEMS COMPLETE** |

---

## Dark-surface activation checklist (what unblocks each flag)
| Flag | Activate when | Owner |
|---|---|---|
| `PAYMENT_ENABLED` | Razorpay merchant KYC + Route sub-merchant live; real keys in env | client/founder |
| `TELEMED_ENABLED` | eMudhra DSC issued + NMC verification + on-call rota | client/ops |
| `INSURANCE_DISPLAY_ENABLED` | Counsel ratifies IRDAI display copy verbatim | counsel |
| `DOCTOR_BOOKING_ENABLED` | Telemed legal stack live | — |
| `LOCALE_HI_BETA` / `LOCALE_KN_BETA` | Translation batch reviewed | ops |
| `WHATSAPP_EN` | Meta template approval | ops |
| `DPDP_CONSENT_ENFORCED` | Counsel ratifies banner copy + retention schedule | counsel |

## Required production env (new this sprint)
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` (+ optional `ADMIN_PHONE`) — production Super Admin seed
- `HOSPITRA_DISABLE_ALL_FLAGGED=true` — global kill switch (panic button)
- `MAXMIND_DB_PATH` — GeoLite2 db (step 3)

## Test baseline
- Start of sprint: 78 passing (6 files)
- After step 1 (feature flags): 87 passing (7 files)
- After step 2 (portal split): 87 (frontend-only; build green)
- After step 3 (IP-geo): 92 passing (8 files)
- After step 4 (DPDP consent shell): 96 passing (8 files)
- After step 5 (i18n scaffold): 96 (frontend-only; build green) — **Phase 1 complete**
- After P2.6 (booking spine): 100 passing (8 files)
- After P2.7 (doctor directory): 104 passing (9 files)
- After P2.8 (provider phone hiding): 108 passing (10 files)
- After P2.9 (ambulance lead capture): 111 passing (10 files)
- After P2.10 (dark Razorpay payments): 116 passing (11 files)
- After P2.11 (verified badge): 116 (frontend-only; build green)
- After P2.12 (dark insurance shell): 121 passing (12 files)
- After P2.13 (dark telemed placeholder): 121 (frontend-only; build green)
- After P2.14 (HR creds + force reset): 126 passing (12 files) — **Phase 2 complete** (note: F15 cross-file flake can show transient failures; re-run is deterministic)
- After P3.15 (HI/KN translations): 126 (frontend-only; build green)
- After P3.16 (WhatsApp+SMS fallback): 129 passing (13 files)
- After P3.17 (PHI audit log): 132 passing (14 files)
- After P3.18 (polish: force-reset screen + ambulance link): 132 (frontend-only; build green)
- After P3.19 (coverage top-up): 135 passing (14 files)
- After P3.20 (security review): 135 passing + build green — **🎉 SPRINT COMPLETE (all 23 items done)**. Residual = vendor/legal activation checklist (not code).

---

## Deferred backlog — found 2026-06-07 (Superuser-guide accuracy review)

> ⚠️ This file predates the post-sprint **role-hierarchy work** (provider type, admin-created corporates, doctor roster + login + revenue share, packages + universal catalogue) shipped on `main` in commits `10a3165`…`c4c43d8`. Treat the phase tables above as historical; the items below are the live to-do list. Surfaced while fact-checking `docs/HOSPITRA_SUPERUSER_GUIDE.md` against the code — the **doc was corrected to match current behaviour**; the **code fixes are deferred** here on purpose (decision: "go with A for now, avoid unnecessary bug-fixing churn").

| # | Severity | Issue | Location | Fix |
|---|---|---|---|---|
| BL-1 | 🟠 Business | Provider/service **search does not filter by `verified`** — unverified providers appear in patient search and are bookable. Only the public doctor directory (`routes/doctors.js`) filters verified. Breaks the "verified-only" promise. | `server/routes/marketplace.js` ~L74–90 (`foundProviders` / `foundServices` filters) | Add a `verified` / `status==='verified'` predicate to the providers filter (and services via their provider). Confirm whether `pending` providers should be fully hidden or shown with a badge. |
| BL-2 | 🟠 Business | **Commission is a flat 8%**, ignoring the per-plan rate (Basic 12 / Pro 8 / Enterprise 5). `provider.commissionPercent` is set on subscribe but never used in settlement. Tiered pricing is a sales lever that currently does nothing. | `server/routes/marketplace.js:1012` (settlement) + `:348` (dashboard `commissionDue`); plan rate set at `:1230` | Replace the literal `0.08` in both places with `(provider.commissionPercent ?? 8)/100`. Add a settlement test per tier. |
| BL-3 | 🔒 Security | Admin **reset-password logs the plaintext temp password** (and target user id) to console — violates "never log secrets" (CLAUDE.md) + DPDP. | `server/routes/auth.js:655` (`console.log(... tempPassword)`) and `:616` | Remove both `console.log` lines. Then grep all provisioning endpoints (admin user create, `POST /admin/companies`, doctor invite) for any similar temp-password logging and scrub. |
| BL-4 | ⚪ Feature gap | No **self-service "Forgot password"** (no page, API, or route). Reset is admin-only. Doc now says so, but end-users will expect self-serve. | absent; only `POST /admin/users/:id/reset-password` (`auth.js:611`) | Add `POST /auth/forgot-password` (email reset token) + a frontend page + `api.forgotPassword`. |
| BL-5 | ⚪ Feature gap | No booking **reschedule** (only cancel). Marketing copy in `content.js` promises reschedule. | `cancelBooking` only (`src/lib/api.js:151`) | Add a reschedule endpoint (new date/slot, re-check slot conflict) + UI, or remove the marketing claim. |

**When picking these up:** keep the quality gate (server `npx vitest run` green + `npm run build` green if frontend touched), commit per item, and update `docs/HOSPITRA_SUPERUSER_GUIDE.md` to drop the matching "operational note" / "planned" caveat once the code lands.
