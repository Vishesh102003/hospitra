# Hospitra v2.0 — 3-Week Launch Plan

**Target launch:** Friday, 19 June 2026
**Sprint window:** Monday 2 June → Friday 19 June 2026 (15 business days)
**Status:** Draft for client review
**Last updated:** 30 May 2026

---

## 1. Headline

We are committing to a 19 June 2026 launch of Hospitra v2.0. To make that date credible, three pieces of work that you locked in your v0.4 answers — live Razorpay payments, telemedicine, and IRDAI insurance display — ship as **built but inactive code** on launch day, and switch on in a follow-up release ("v2.0.5") around **10 July 2026**.

This is not a downscope of v2 overall. It is a sequencing call driven by external vendor lead times (Razorpay merchant verification, eMudhra digital signatures, Meta WhatsApp template approvals, healthtech legal counsel) that no amount of engineering speed can compress.

Everything else from the v2 plan — security hardening, the DPDP consent banner, the patient/provider/admin portal split, the booking spine, IP-based location, Hindi and Kannada language support, the read-only doctor directory, ambulance lead capture — ships **live** on 19 June.

---

## 2. Why 3 weeks is below the floor for full v2.0

The absolute minimum business-day floor for any feature that touches money or patient health information is **12 business days**, even with AI doing most of the build. That floor is set by external processes, not by code:

| Process | Lead time | Compressible? |
|---|---|---|
| Razorpay merchant KYC | 5–7 BD best case, 10–12 BD with one rejection cycle | No |
| eMudhra digital signature per doctor (required for telemed prescriptions by law) | 8–15 BD after doctor KYC collection | No |
| Healthtech legal counsel first deliverables (Privacy Policy, Terms, DPDP banner copy) | 10–20 BD even with rush retainer | Partial |
| IRDAI-compliant insurance display copy from counsel | 10–20 BD | No |
| Meta WhatsApp template approval | 7–15 BD per language batch, with 30–40% rejection rate on medical phrasing | Partial |
| NMC doctor registration verification (ops manual queue) | 1–2 BD per doctor | Partial |
| Doctor on-call panel sourcing + 4h SLA contracts | 10–20 BD | No |

We have 15 BD between 2 June and 19 June. 12 BD is the floor for one of these surfaces going live. Two or three of them landing in the same 15 BD window assumes zero rejections, perfect parallel scheduling, and counsel turning around in days — which we cannot promise on a healthcare app handling PHI and money.

The kill-switch architecture below is how we hold the 19 June date without faking compliance.

---

## 3. What ships LIVE on 19 June 2026

A real, DPDP-compliant Hospitra v2.0 that a patient or provider can use on launch day:

- **Three pre-existing security defects fixed** before any payment or PHI code touches the platform (these are CVE-class issues we identified in the security review)
- **Patient / Provider / Admin portal split** under one domain — `gohospitra.com`, `gohospitra.com/provider`, `gohospitra.com/admin/login`
- **DPDP consent banner** with granular health-data consent, retention schedule, and a published Privacy Policy and Terms of Service
- **India-first IP-based location** — auto city detection on homepage, manual override
- **15-minute slot booking spine** for diagnostic centres and hospital information (no doctor consult booking yet)
- **20 admin-curated read-only doctor profiles** with NMC registration numbers visible
- **Provider phone numbers hidden** per your CRITICAL RULE — all contact goes through Hospitra
- **Ambulance lead capture** (display + lead form, no live dispatch)
- **Hospitra Verified badge** on participating hospitals
- **English by default, Hindi and Kannada available as an opt-in beta toggle** in the user profile (first-pass DeepL translations, medical-reviewer pass scheduled for v2.1)
- **WhatsApp notifications in English** with SMS fallback for any template Meta has not approved by launch
- **115+ automated tests passing** (up from 76 today)
- **Sentry monitoring and alerting** live for the launch weekend

---

## 4. What is built but inactive on 19 June (flips on in v2.0.5)

This code ships and is in production, but is wrapped in a feature flag set to OFF. We switch each flag on as the corresponding external dependency clears. Target activation: **10 July 2026** (v2.0.5).

| Surface | Why it cannot go live on 19 June |
|---|---|
| **Live Razorpay payments** (single pilot hospital) | Razorpay merchant KYC + Route sub-merchant + pilot paperwork = 12–18 BD chain |
| **IRDAI insurance display surface** | Counsel verbatim copy on Web Aggregator boundary = 10–20 BD |
| **Async-text telemedicine** | eMudhra DSC + NMC verification + doctor on-call panel = 15+ BD serial chain, plus legal NMC memo |
| **Per-doctor "Book Consult" CTA** | Depends on telemedicine going live |
| **Coupon engine** | Depends on commission table + payment going live |

The kill-switch design means the code is reviewed, tested, and production-deployed on 19 June. We are not racing the clock to ship code in v2.0.5; we are only flipping flags as vendor dependencies clear.

---

## 5. What ships in v2.0.5 — target 10 July 2026

Three weeks after launch, in a hardening + activation sprint:

- Razorpay payments live for the pilot hospital (revenue capture begins)
- IRDAI insurance display surface (policy wallet + cashless-network badge on hospital cards)
- Async-text telemedicine with the first 4 NMC-registered, DSC-equipped doctors
- Hindi and Kannada flip from opt-in beta to default-on
- WhatsApp templates in Hindi and Kannada (first batch approvals)
- Provider self-serve doctor management (CRUD)
- Full DPDP audit log across all writes
- External penetration test findings remediated
- Counsel deliverables completed: NMC compliance memo, breach notification SOP, async-consult Terms

---

## 6. What stays v2.1 — target August–September 2026

Unchanged from the existing v2 plan:

- Live video telemedicine via 100ms (with recording, retention, NMC compliance)
- Vitraya cashless insurance transactions (the live pre-authorisation and claim path)
- Medical-reviewer translation pass for Hindi and Kannada
- Multi-provider Razorpay Route onboarding beyond the pilot
- Full doctor portal (calendar, payouts, patient history)
- Corporate two-cycle landing experience (pending your 27 May meeting outcome)
- Coupon engine beyond patient self-pay
- Ambulance live dispatch and SOS

---

## 7. The 3-week plan, week by week

### Week 1 — Foundation (Mon 2 June → Fri 5 June)

Closes the three P0 security defects, lands the portal split, deploys the DPDP banner shell, and stands up the feature-flag infrastructure that the rest of the plan depends on.

**Tickets shipped to staging by Friday 5 June:**

- Update v2 plan document to v0.6.0 with the full ticket map, gate calendar, and kill-switch matrix
- Close OTP corporate-bypass, seed admin password rotation, provider type enum validation (the three P0 defects from the security review)
- Feature-flag infrastructure with admin console, audit log per flip, and environment-variable hard-disable fallback
- Patient / Provider / Admin portal subpath split
- MaxMind self-hosted IP geolocation
- DPDP banner UI, granular consent toggles, retention schedule data model, Privacy Policy and Terms pages with engineering-drafted interim copy clearly labelled "pending counsel ratification"
- React-i18next framework with English baseline strings extracted

**Gate at end of Week 1:** all three security defects closed and merged with regression tests, kill-switch admin console flipping test flags with audit entries, portal split rendering on mobile and desktop, DPDP banner displaying interim copy, i18n framework booting English-only.

### Week 2 — Booking spine and dark surfaces (Mon 8 June → Fri 12 June)

The booking spine for diagnostics and hospital info goes live. Doctor directory ships read-only. Payment, telemedicine, and insurance code lands in production behind flags set to OFF.

**Tickets shipped to staging by Friday 12 June:**

- 15-minute slot model with conflict checking, booking confirmation flow for diagnostics and hospital info
- 20 admin-seeded doctor profiles with NMC registration numbers
- Provider phone number hiding across all surfaces
- Ambulance display and lead capture form
- Razorpay Checkout component wired to a stub merchant ID (`PAYMENT_ENABLED` flag OFF)
- Hospitra Verified badge component
- Insurance display surface with engineering interim copy (`INSURANCE_DISPLAY_ENABLED` flag OFF)
- Telemedicine "Coming v2.0.5" placeholder pages (`TELEMED_ENABLED` flag OFF)

**Counsel deliverable expected this week:** final DPDP banner copy, Privacy Policy, Terms of Service. If counsel delivers by 12 June, we swap their copy into the DPDP shell and flip consent enforcement ON. If counsel slips, the banner stays in interim mode and the booking spine downgrades to "request a callback" mode (no live consent capture) until v2.0.5.

**Gate at end of Week 2:** booking spine green end-to-end on staging, doctor directory rendering 20 profiles, all five kill-switched surfaces verified OFF with no console errors, counsel-ratified copy in place or interim copy with PHI writes blocked.

### Week 3 — Hindi/Kannada beta, WhatsApp English, pre-launch QA, launch (Mon 15 June → Fri 19 June)

Hindi and Kannada land behind an opt-in beta toggle. WhatsApp English templates wire up with per-template SMS fallback. Internal security pass. Production cutover Friday at 17:00 IST.

**Tickets shipped to production by Friday 19 June 17:00 IST:**

- Hindi DeepL translations merged behind `LOCALE_HI_BETA` flag (opt-in toggle in user profile, English remains default)
- Kannada DeepL translations same pattern
- WhatsApp English templates wired per-flow with per-template SMS fallback (any rejected template falls to SMS for that flow only, not the whole notification system)
- WhatsApp opt-in toggle on user profile, SMS default
- Visual polish and final design QA across all live surfaces
- Lightweight DPDP audit log on PHI-write paths (booking, consent, auth) — full audit infrastructure defers to v2.0.5
- Lift test coverage from 105 to 115+
- Internal `/security-scan` and `/code-review` pass on full v2.0 diff, close all P0/P1
- Production deploy candidate cut Thursday 18 June end of day
- Staging smoke test Friday morning
- Production cutover Friday 19 June 17:00 IST

**Launch gate Friday 19 June:** all Week 1 + Week 2 gates still green, kill-switches verified OFF for payment / telemedicine / insurance / per-doctor booking, on-call rota confirmed for launch weekend, rollback rehearsed, Sentry alerts live, CDN warmed, DPDP banner state matching counsel delivery. If any gate is red, launch holds to Monday 22 June — we do not ship into a Saturday.

---

## 8. What we need from you in the next 48 hours

Three decisions block the Monday 2 June kickoff. Each one of them slips the launch one business day for one business day of delay.

**By end of day today, Friday 30 May:**

1. **Name your healthtech legal counsel firm.** This is the single biggest unblocker. If we do not have a named firm today, the DPDP banner ships with engineering-drafted interim copy at launch, the consent enforcement flag stays OFF, and the booking spine downgrades to "request a callback" mode instead of live booking confirmation.
2. **Authorise the Razorpay priority-onboarding fee (around ₹25–50k) and the counsel rush retainer.** Both spends are below your usual single-vendor purchase order threshold but we cannot charge either without your written sign-off, and both are gating Monday morning kickoff.

**By end of day Sunday 1 June:**

3. **Name the pilot hospital for the first v2.0.5 paid bookings.** We pre-draft the Route sub-merchant and provider agreement over the weekend so the hospital signatory can sign on Monday. Without a named pilot, the 10 July v2.0.5 payment go-live slips by at least 5 business days.

**Over the weekend, pre-collect:**

- Razorpay merchant KYC documents: CIN, PAN, GST certificate, bank proof, all director KYC (Aadhaar + PAN), MoA/AoA, board resolution authorising payment processing
- Pilot hospital documents: PAN, GST, bank proof, authorised-signatory KYC, board resolution

Perfect-form submission on Monday morning is the only way to keep Razorpay KYC inside the 5–7 BD priority lane and avoid a five-day rejection cycle that breaks v2.0.5.

---

## 9. Three written confirmations we need before Monday

For our records and yours, please confirm in writing (email, WhatsApp, or signed scan all work):

1. **Kill-switch launch architecture is approved.** Payment, telemedicine, insurance display, per-doctor booking, and coupons all ship in code but inactive on 19 June. They activate in v2.0.5 (around 10 July) as vendor gates clear. The public launch claim on 19 June is "DPDP-compliant booking marketplace for diagnostics, hospitals, and ambulance lead capture" — **not** "live payments, telemedicine, and insurance." Marketing and PR copy on launch day will match this and cannot promise what is inactive.
2. **No external penetration test sign-off pre-launch is accepted.** v2.0 ships on internal AI-driven `/security-scan` plus `/code-review` plus the three P0 closures. External pentest is booked for Week 3 execution in parallel; findings become v2.0.5 hardening backlog. Any zero-day discovered post-launch becomes an emergency v2.0.1 patch within 48 hours.
3. **Five open client questions are acknowledged as v2.0.5 decisions, not v2.0:** Q4 doctor portal scope, Q8a payment vendor (we are assuming Razorpay), Q12/Q26 corporate cycle framing, Q27 translation source (we are using DeepL first-pass), Q29 insurance implementation (we are assuming display-only, Option A). Their dependent surfaces all defer behind kill-switches so v2.0 launch is not blocked, but you do need to answer them before v2.0.5.

---

## 10. Risks we are holding (so you know what we are owning)

- **DPDP banner ships with interim copy if counsel slips past 12 June.** Mitigation: we degrade UX (booking → callback mode) instead of collecting consent under non-compliant copy. This is the explicit DPDP §6-safe behaviour.
- **Razorpay zero-rejection assumption is OFF the critical path** because payments are kill-switched out of v2.0. But v2.0.5 payment go-live on 10 July slips one-for-one with any KYC rejection cycle.
- **No live revenue surface on 19 June.** Bookings work but money does not move through Hospitra until v2.0.5. You should plan for around three weeks of zero GMV through the launch window.
- **No live telemedicine of any kind on 19 June.** Doctor profiles are read-only with no Book Consult CTA visible. This is a competitive parity gap versus Practo, 1mg, and Tata 1mg that we accept to stay inside NMC Telemedicine 2020 compliance — telemedicine without a digitally-signed prescription is illegal in India.
- **No live insurance display on 19 June.** Marketing cannot mention insurance partnerships on launch day; first insurance copy is v2.0.5.
- **Hindi and Kannada are beta opt-in only at launch.** Users see English by default. Medical-reviewer translation pass is deferred to v2.1. We accept some SEO conversion drag on Hindi/Kannada organic search for around three weeks until v2.0.5 flips them to default-on.
- **Hindi and Kannada users receive SMS, not WhatsApp, on launch day.** Meta template approval for those languages does not fit the window. SMS cost per message is around 3–5× WhatsApp and engagement is lower; we accept this cost line through v2.0.5.
- **No external pentest sign-off pre-launch.** Internal `/security-scan` plus three P0 closures is the v2.0 security gate. External pentest runs in parallel during Week 3 and findings close in v2.0.5.
- **Only 20 admin-curated doctor profiles at launch** versus competitors with hundreds. Provider self-serve doctor management is v2.0.5; the doctor count grows from there.
- **Single pilot hospital for v2.0.5 payment go-live**, not 4–8. Provider 2–N onboarding is rolling through v2.0.5 and v2.1.
- **Test count grows from 76 to around 115 by launch,** not 150+. Implicit test debt of around 30–50 untested branches on PHI-write surfaces. v2.0.5 first sprint goal is closing this gap before any new feature work.

---

## 11. Timeline summary

| Date | Milestone |
|---|---|
| Fri 30 May (today) | Decisions due: counsel firm, Razorpay + counsel spend authorisation |
| Sun 1 June | Decision due: pilot hospital named; weekend doc collection complete |
| Mon 2 June 09:00 IST | Sprint kickoff. Razorpay KYC submitted. Counsel engagement letter signed. Meta WhatsApp templates submitted. DeepL pipeline started. |
| Fri 5 June | Week 1 gate: security closed, portal split live on staging, DPDP banner deployed |
| Fri 12 June | Week 2 gate: booking spine working, doctor directory live, dark surfaces verified inactive |
| Thu 18 June | Production deploy candidate cut |
| **Fri 19 June 17:00 IST** | **v2.0 production launch** |
| Mon 22 June | Fallback launch date if any Week 3 gate is red |
| Fri 10 Jul (target) | v2.0.5: payments live, insurance display live, async-text telemed first 4 doctors, Hindi/Kannada default-on |
| Aug–Sep 2026 | v2.1: live video telemed, Vitraya cashless transactions, medical-reviewer translation pass |

---

## 12. How to read this document

- If you are deciding whether to greenlight: read sections 1, 3, 4, 8.
- If you are wondering why we cannot do all of v2 in 3 weeks: read section 2.
- If you want the operational detail: read section 7.
- If you want the full risk picture before signing off: read sections 9 and 10.

Open to a 20-minute call any time today or tomorrow if it helps.
