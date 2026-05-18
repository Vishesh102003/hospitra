# Hospitra Operations Runbook

This document is for the on-call operator. It covers what to do **before** going
live, **during** an incident, and **periodically** as healthy operating practice.
The code-side hooks already exist in the repo — this runbook tells you how to
flip the ops-side switches that code can't flip for you.

---

## 0. ⚠️ Deployment constraint — SINGLE INSTANCE ONLY (read before scaling)

The API holds its data in an in-memory write-through store (`server/db/store.js`)
that is authoritative and is **never re-read from Mongo after boot**. Each
process also prunes Mongo of any `_id` not in *its own* memory on every flush.

**Consequence:** running **two or more API replicas against the same database
will silently delete each other's writes.** Do **not** horizontally scale, do
**not** put the API behind a load balancer that round-robins to multiple app
instances, and do **not** use k8s replica autoscaling for the `api` service.

- Run exactly **one** API container/process. The bundled `docker-compose.yml`
  already does this (single `api` service, bound to `127.0.0.1`).
- `/api/ready` always returns `ready:true` by design (the process only listens
  after boot completes) — it is a simple liveness ping, **not** a signal for
  rolling multiple replicas in/out of rotation.
- Monitoring *from* multiple regions (UptimeRobot probes, §3) is fine and
  encouraged — that is unrelated to running multiple app instances.
- Lifting this constraint requires the F3 work in `HOSPITRA_REVIEW.md`
  (Mongo-backed reads / instance-scoped flush) before any multi-instance deploy.

---

## 1. MessageBird — promote out of sandbox

The MessageBird workspace is currently in sandbox mode. In sandbox:

- **WhatsApp HSM templates** only deliver to phones explicitly added under
  *Channels → WhatsApp → Sandbox recipients*.
- **SMS Verify API** delivers to any number, but the originator (`Hospitra`)
  must be pre-approved per region.
- **Conversations API** rate limits are heavily throttled.

### Production checklist

1. **Upgrade billing plan.** Log into the [MessageBird Dashboard](https://dashboard.messagebird.com/),
   go to *Billing → Plans*, choose at minimum the "Growth" plan. Sandbox
   keys keep working for testing.
2. **Submit WhatsApp HSM templates for approval.**
   - Template: `one_time_password_new` (the OTP template referenced by
     `MESSAGE_BIRD_TEMPLATE_ID`). Body: `Your Hospitra verification code is {{1}}. It expires in 5 minutes.`
   - Submit a second template for general notifications (booking confirmed,
     report ready, etc). Use the variable `{{1}}` for the title+message
     collapse currently happening in `server/utils/notify.js`.
   - Approval can take 24–72 hours per template.
3. **Verify the SMS originator.** Apply for `Hospitra` as an alphanumeric
   sender ID under *Channels → SMS → Originators*. India requires pre-approval
   under TRAI rules — submit DLT entity registration.
4. **Rotate the API key.** Generate a **production** API key in MessageBird
   (separate from the sandbox key). Update `MESSAGE_BIRD_KEY` in your deploy
   env. Do **not** commit it. Revoke the sandbox key once production is live.
5. **Update env values** in your deploy:
   ```
   MESSAGE_BIRD_KEY=<new live key>
   MESSAGE_BIRD_NAMESPACE=<from your live workspace>
   MESSAGE_BIRD_CHANNEL=<from your live workspace>
   MESSAGE_BIRD_SMS_FROM=Hospitra
   ```
6. **Smoke-test from production.** Send an OTP to a real Indian number you
   control. The dashboard's *Logs → Conversations* tab shows delivery status
   per attempt; "queued → sent → delivered" is the healthy chain.

### Failure modes

- **OTP request returns success but no SMS arrives.** Recipient not whitelisted
  (sandbox) OR template not approved (production). Check Dashboard logs.
- **WhatsApp template error 132001.** Template not approved in this language.
- **HTTP 401.** API key revoked or wrong workspace selected.

---

## 2. Sentry — error tracking

The server already integrates `@sentry/node`. It is **disabled** until
`SENTRY_DSN` is set; all hooks degrade to no-ops in dev/test.

### Setup (~10 minutes)

1. Create a Sentry project at https://sentry.io → "New project → Node.js".
   Name it `hospitra-api`.
2. Copy the DSN (looks like `https://abc@o123.ingest.sentry.io/456`).
3. Set in your deploy env:
   ```
   SENTRY_DSN=<your dsn>
   SENTRY_RELEASE=1.0.0   # bump on every deploy
   SENTRY_TRACES_SAMPLE_RATE=0.1
   NODE_ENV=production
   ```
4. Boot the server. You should see `✅ Sentry initialised` in the logs.
5. Trigger a test error: `curl https://api.hospitra.com/api/test-sentry-error`
   (write a one-off route that throws). Confirm it appears in the Sentry
   issue stream within 30 seconds. **Delete the test route.**
6. Configure alerts in Sentry → *Alerts → New Rule*:
   - **High severity:** any new issue → page on-call via PagerDuty
   - **Medium:** issue volume spike (10× baseline in 5 min) → Slack
   - **Daily digest:** all open issues → email engineering team

### What flows to Sentry today

- Every 5xx response (forwarded by `server/middleware/errorHandler.js`).
- Unhandled promise rejections at the process level.
- Slow requests (when `SENTRY_TRACES_SAMPLE_RATE > 0`).

What does **not** flow to Sentry: PII (Authorization headers and cookies are
stripped by `beforeSend` in `server/observability.js`).

---

## 3. Uptime monitoring

Pick **one** of: UptimeRobot (free tier), Better Uptime, Pingdom, Datadog
Synthetics. Configure two monitors:

| Monitor | URL | Expected | Frequency | Page on failure |
|---------|-----|----------|-----------|-----------------|
| **Liveness** | `https://api.hospitra.com/api/health` | HTTP 200, body contains `"success":true` | 60s | After 2 consecutive fails |
| **Deep health** | `https://api.hospitra.com/api/health/deep` | HTTP 200 | 5 min | After 1 failure |

The deep-health endpoint validates Mongo connectivity + JWT secret presence
and returns 503 with the failing dependency name if anything is wrong, so
the alert tells the on-call engineer exactly what broke.

**Run it from at least two regions** (US-East and AP-South for India ops) so
you can distinguish "site is down" from "monitor's region has a network
partition."

### Custom UptimeRobot config

```
Monitor type: HTTP(s) – Keyword
URL:          https://api.hospitra.com/api/health/deep
Keyword:      "success":true
Check interval: 5 minutes
Alert contacts: Slack #ops + PagerDuty on-call
```

---

## 4. Log aggregation

The server emits **two** log streams to stdout:

1. **Access logs** — morgan format with `request-id` token for correlation:
   ```
   ::ffff:127.0.0.1  abc-123-uuid  POST /api/marketplace/bookings  201  3.214 ms
   ```
2. **Structured event logs** — single-line JSON via `logEvent()`:
   ```json
   {"t":"2026-05-13T13:00:00Z","lvl":"info","evt":"booking_created","bookingId":"HSP123456","userId":"user-demo","amount":560}
   ```

Wire stdout to your aggregator of choice. Cheapest option: **Datadog Logs**
or **Grafana Loki** with a daily-rotation retention policy. The structured
events are designed to be queried (`evt:booking_created amount:>500`).

### Building dashboards

Useful queries to put on a single dashboard:
- p95 response time by route
- 5xx rate (last 1h, baselined vs same period last week)
- OTP delivery rate (`evt:otp_sent` count vs `evt:otp_failed`)
- New bookings per minute
- SOS dispatches per minute
- KYC documents pending review

---

## 5. Database backups

Mongo Atlas provides automated daily snapshots on M10+ clusters. **Verify**
this is enabled — free-tier (M0) does **not** include continuous backups.

1. Atlas → Cluster → Backup → "Continuous Cloud Backup" must be ON.
2. **Test a restore.** At least once per quarter, spin up a temporary cluster
   from yesterday's snapshot, run `db.bookings.count()`, confirm the row
   count matches production. Document the restore time; this is your RTO.
3. **Off-site copy.** Atlas backups live in the same AWS region as your
   primary. Set up a weekly `mongodump → s3://hospitra-dr-bucket` job for
   cross-region durability.

---

## 6. Secret rotation cadence

| Secret | Rotation | Owner |
|--------|----------|-------|
| Mongo admin password | quarterly | DBA |
| `JWT_SECRET` / `REFRESH_TOKEN_SECRET` | quarterly | Backend lead |
| `MESSAGE_BIRD_KEY` | quarterly | Ops |
| `VITE_GOOGLE_MAPS_API_KEY` | yearly (or on suspected key leak) | Ops |
| `SENTRY_DSN` | only on suspected leak | Backend lead |

To rotate without downtime:
1. Generate the new secret.
2. Add it to env alongside the old one (where the code supports dual-keys — JWT does not currently, so plan a brief window of forced re-logins).
3. Deploy. Verify health.
4. Remove the old secret from env. Redeploy.

For Mongo password rotation: Atlas supports "Database Users → Add password"
to issue a second active password, so you can rotate without downtime.

---

## 7. Incident response — first 10 minutes

When a page fires:

1. **Acknowledge** the page within 5 minutes.
2. **Check the incident channel** for context — your monitor will have posted
   the failing URL, response code, and last-known-good time.
3. **Open the deep-health endpoint** in your browser: `https://api.hospitra.com/api/health/deep`.
   It tells you which dependency is sick (Mongo / auth / MessageBird).
4. **Open Sentry** and filter to the last 30 minutes. Look for spike patterns —
   if a single error type accounts for >50% of the volume, you've found your
   needle.
5. **If Mongo:** check Atlas → Metrics. Common causes — quota exhaustion,
   IP allowlist regression, replica set election.
6. **If unsure of impact:** post in `#ops-status` *"Investigating — symptoms,
   no eta yet"*. Update every 10 minutes.
7. **If user-impacting:** post on status.hospitra.com (set up via
   Statuspage.io / BetterStack).
8. After resolution: write a postmortem within 5 business days. Template
   below.

### Postmortem template

```markdown
## Incident: <short title>
Date: <YYYY-MM-DD>
Duration: <start> → <end> (<minutes>)
Severity: SEV-<1|2|3>

### Impact
<who was affected, what couldn't they do, $$$ if known>

### Timeline (Asia/Kolkata)
- HH:MM — monitor fires
- HH:MM — on-call paged
- HH:MM — root cause identified
- HH:MM — mitigation deployed
- HH:MM — verified resolved

### Root cause
<technical, not blame>

### What went well
- ...

### What went poorly
- ...

### Action items
- [ ] <action> — owner — due
```
