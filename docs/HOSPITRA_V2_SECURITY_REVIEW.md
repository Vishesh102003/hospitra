# Hospitra v2 Sprint — Internal Security Review (P3.20)

Internal review pass over the `feat/v2-sprint-1` diff (S0 + Phase 1–3). Not a
substitute for the external penetration test, which is a v2.0.5 activation gate.

- **Reviewed at:** 2026-05-31
- **Branch:** `feat/v2-sprint-1` → merged into `main` on 2026-06-02 (PR #4, merge commit `3c229a9`)
- **Tests:** 135 passing
- **Method:** targeted scan for this codebase's known anti-patterns + per-surface gate verification

## Findings

| Check | Result |
|---|---|
| `{...req.body}` spread into a stored record (forbidden) | **Clean** — only `[...req.body.slots]` / `[...req.body.blackoutDates]` (explicit array-field copies, pre-existing) |
| `dangerouslySetInnerHTML` / HTML injection sink (XSS) | **Clean** — none in `src/` |
| Hardcoded secrets / API keys in source | **Clean** — all gateway keys read from `process.env` |
| New admin/privileged routes gated | **Clean** — `/admin/flags*`, `/admin/audit-log`, `/admin/users` all `auth + role('admin')` |
| Privilege escalation via public signup (S0-1) | **Closed** — `PUBLIC_SIGNUP_ROLES = ['patient','provider']`; `/admin/users` role-clamps, never mints admin |
| Seeded admin password in prod (S0-2) | **Closed** — demo seed gated to non-prod; prod admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD`, no default |
| Provider phone exposure (V2-11) | **Enforced** — stripped on all public payloads incl. bookings; owner/admin only |
| Payment webhook authenticity | **Enforced** — HMAC-SHA256 over raw body verified before any state mutation; idempotent; 401 on bad sig |
| Dark surfaces inactive by default | **Verified** — payments/insurance return 503 when their flag is off; telemed inert |
| PHI in insurance wallet | **Masked** on read (last-4); raw value flagged for field-encryption at activation (DPDP §11) |
| Audit log content | **Clean** — actor + action + entity id only; test asserts no password leak |
| Consent enforcement | Recorded but **not blocking** (DPDP_CONSENT_ENFORCED off by design until counsel ratifies copy) |

## Minor / accepted

- **Dev-only credential console log:** in dev (no SendGrid/SMTP), `notify.sendEmail`
  logs the message body, which for `/admin/users` provisioning includes the
  temporary password. This is the codebase's intentional degrade-to-console
  pattern and the temp password is already returned in the admin API response
  by design. *Hardening idea (non-blocking): redact credential-bearing bodies
  from the dev log.*
- **Single-instance Mongo (F3):** unchanged constraint; payment writes use
  immediate `persistItem` (not the debounced proxy) to avoid drop-on-crash.

## Residual (NOT code — activation gates)

These are vendor/legal, owned outside this sprint (see build tracker's activation
checklist): Razorpay merchant KYC + keys, eMudhra DSC + NMC verification (telemed),
counsel-ratified DPDP/IRDAI/PP-ToS copy, Meta WhatsApp template approval,
translation medical-reviewer pass, and the external penetration test.

## Verdict

No security regressions introduced by the sprint. The three S0 defects are
closed, all new privileged/PHI/payment surfaces are gated, and the
revenue/PHI-bearing surfaces ship dark behind flags. Safe to merge for an
internal/staging deploy; production go-live remains gated on the activation
checklist + external pentest.
