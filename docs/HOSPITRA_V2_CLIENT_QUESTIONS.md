# Hospitra v2 — Decisions Needed Before We Start

_Generated 2026-05-19 · Source: `docs/HOSPITRA_V2_PLAN.md` v0.4_

Please reply inline against each question with your choice. Recommended defaults are provided so you can skim and only override where you disagree. **The implementation timeline starts from when these decisions are locked.**

---

## How to read this

- 🔴 = **Gating** — work in that area cannot start until you decide.
- 🟠 = **Preferred** — we have a safe default; we will proceed with it if no reply within 2 business days.
- Each question has business context, our recommendation, and the implication of each option.

## Summary

| | Count |
|---|---|
| Total questions | 20 |
| 🔴 Gating | 9 |
| 🟠 Defaults OK | 11 |

Once locked, build kicks off immediately. ETA: **5–10 calendar weeks**; typical case **~7 weeks** to full v2 launch. See §23 of the plan for the breakdown.

---

## A. Provider & doctor contact handling (the marketplace rule)

### Q1. 🔴 Do we have ONE Hospitra WhatsApp business number to route every provider chat through?

**Context:** We're hiding direct contact numbers from provider profiles (your CRITICAL RULE). When a user taps "WhatsApp" on any storefront, the link should open a chat with **Hospitra's** number, prefilled `"I want to book at [Provider Name]"`. This is what lets you control and capture every lead — losing this is losing the monetisation premise.

- **A. ✅ Yes — here's the number: _________________** ← please fill in (E.164 format, e.g. `+918045678901`)
- B. Not yet — we'll fall back to per-provider WhatsApp (defeats lead-capture but unblocks launch)

**Our recommendation:** A. This is the keystone for monetisation.

---

### Q2. 🔴 Provider phone numbers — keep stored privately for ops/admin, or wipe entirely from the system?

**Context:** Today provider phone numbers are public via the API and shown on storefronts. The CRITICAL RULE means they must not be public — but should we keep them in the system for your ops team (calling a provider to follow up on a booking), with access restricted to admin?

- **A. ✅ Keep stored privately** — only admin sees them; public users never do.
- B. Wipe entirely — no number anywhere in the data model.

**Our recommendation:** A. You'll want them for ops; the data exposure is fixed by hiding from public responses, not by deleting the field.

---

### Q3. 🟠 Show a "Hospitra Verified" badge prominently on storefronts once KYC is approved?

**Context:** KYC verification already exists in the backend. Competitors (Practo, 1mg, Apollo 24/7) all surface a verified badge on listings — it builds trust and justifies higher commission to verified providers.

- **A. ✅ Yes — badge with tooltip explaining what was verified** (recommended).
- B. No — keep verification internal only.

---

## B. Booking & scheduling

### Q4. 🔴 Doctor availability — per-doctor working hours, or shared clinic hours?

**Context:** Some hospitals have multiple doctors with different schedules (e.g. a cardiologist who consults Tue/Thu only). Others use the hospital's general hours for everyone.

- **A. ✅ Per-doctor** — each doctor has their own working hours (Mon–Sun) and blackout dates.
- B. Per-clinic — all doctors share the hospital's hours.

**Our recommendation:** A. More accurate; supports specialists. Marginal extra UI cost (~15 min).

**Sub-question (4a):** If A, do you want per-weekday hours (Mon–Fri 9–13 + 15–18, Sat 10–14) or one block applied to every working day? **Our recommendation:** per-weekday — same UI cost, more flexibility.

---

### Q5. 🟠 Slot duration — fix at 15 minutes for v2, or make it configurable per doctor?

**Context:** Your brief specifies "15-minute slots", which is industry-standard for in-clinic visits. But some specialties need other durations: psychiatry consults are typically 30 min, certain diagnostics (sample collection) are 5–10 min.

- **A. ✅ Fix at 15 min for v2; configurable per doctor in v2.1** (recommended — saves ~30 min of work, avoids schema decisions).
- B. Make configurable now (5/10/15/20/30 min per doctor) — adds ~30 min to the booking ticket.

---

### Q6. 🟠 Patient reviews — prompt users to leave a review after every completed appointment?

**Context:** Backend already supports ratings. Competitors all prompt for reviews — drives search ranking and trust.

- **A. ✅ Yes — in-app banner + WhatsApp message ~2 h after appointment end** (recommended).
- B. No — leave it user-initiated only.

---

## C. Discounts & payments

### Q7. 🔴 Coupon admin UI — build full admin CRUD now, or seed initial coupons in code and add the UI in v2.1?

**Context:** A full create/edit interface in the admin dashboard adds ~1.5 hours of work. If you only need 3–5 launch coupons (HOSPITRA10, FIRST20, …), seeding them in code is faster.

- **A. ✅ Seed JSON for launch; admin CRUD in v2.1** (recommended — saves ~90 min).
- B. Full admin CRUD now.

---

### Q8. 🟠 If a user qualifies for BOTH a coupon AND a corporate discount, do they stack?

**Context:** A user from Acme Corp (30% discount) tries coupon `SUMMER15` (15% off). Both, one, or larger-wins?

- **A. ✅ Larger wins** — no stacking; corporate discount wins on a tie (recommended — protects margins).
- B. They stack (30% + 15% = 40.5% off) — generous but expensive.

---

### Q9. 🔴 Payment policy for launch — "pay at center" only, or integrate an online gateway now?

**Context:** Today there is NO payment gateway. Bookings show as "pending payment" forever. Two options:

1. Launch as "pay at center / cash" — the booking confirms the appointment slot; payment happens at the provider on arrival. Simple and honest.
2. Integrate Razorpay/Stripe now — adds ~1–2 days of work + needs a payment provider account.

- **A. ✅ Pay-at-center for v2 + "online payments coming soon" banner** (recommended — gets v2 shipped faster; payment is a planned v2.1 work item).
- B. Integrate gateway as part of v2 — adds 1–2 days to the timeline plus account setup.

---

## D. Auto-location & search

### Q10. 🟠 If a user denies location access, what do we show?

- **A. ✅ Manual city picker** — searchable list of top 25 Indian cities (recommended; no third-party dependency).
- B. IP-based geolocation via a third-party service — slightly more accurate but adds a vendor + PII surface.

---

### Q11. 🟠 Search by doctor name in v2?

**Context:** Currently search is by specialty/location only. Adding doctor-name search is a small extension; ~30% of healthcare-marketplace queries are by doctor name (industry pattern).

- **A. ✅ Yes** (recommended — XS effort, high value).
- B. Defer to v2.1.

---

## E. Corporate

### Q12. 🟠 Two-cycle corporate page (Preventive + Continuous Care) — is this the right marketing frame?

**Context:** Chandan's brief specifies "Preventive Health Cycle" and "Continuous Care Cycle". Some B2B competitors (Plum, Onsurity) instead lead with "Group Insurance / Health Plans". We want to confirm the two-cycle framing matches your B2B sales pitch.

- **A. ✅ Keep two-cycle exactly as briefed** (recommended unless your sales team disagrees).
- B. Reframe around "Group Health Plans" — would change page copy + lead form fields.

---

## F. Legal & compliance

### Q13. 🔴 DPDP (India Digital Personal Data Protection Act, 2023) consent banner — implement now?

**Context:** Any new launch handling personal data in India needs explicit user consent capture. We don't have this banner today. Practo, 1mg, Apollo 24/7 all show this on first visit.

- **A. ✅ Yes — implement on first visit** (strongly recommended — legal exposure otherwise).
- B. Defer to v2.1.

---

### Q14. 🟠 WhatsApp reminder opt-in — explicit user-consent toggle in profile?

**Context:** Currently every user with a booking receives WhatsApp reminders. WhatsApp Business policy + DPDP both lean toward opt-in.

- **A. ✅ Yes — opt-in toggle in profile, default ON for new users** (recommended).
- B. No change — keep all-on.

---

## G. Platform architecture (the portal split)

### Q15. 🔴 Three portals — subdomains or subpaths?

**Context:** Your brief says `provider.gohospitra.com` and `corporate.gohospitra.com`. Two ways to implement:
- **Subdomains** (as briefed) — cleaner separation, better security/SEO; needs 2 DNS records (`A`/`CNAME`).
- **Subpaths** — `gohospitra.com/provider` and `gohospitra.com/corporate`; no DNS work; less clean separation.

- **A. ✅ Subdomains** (recommended, as briefed) — needs ops to add 2 DNS records.
- B. Subpaths — quicker to launch but mixes branding.

---

### Q16. 🟠 Ship the portal split with the main v2 launch, or as a 2-week follow-up release?

**Context:** The portal split is the biggest architectural change (~1 week of work). Bundling delays the rest of v2; following up lets the rest of v2 ship faster.

- **A. ✅ Follow-up release 2 weeks after v2** (recommended — v2 ships ~2 weeks faster).
- B. Bundle into v2 — single launch but later.

---

## H. Multi-language

### Q17. 🔴 English only for v2, or add Hindi (and regional languages) before launch?

**Context:** Indian users — especially older patients — strongly prefer Hindi. Multi-language support adds ~3–5 days of engineering plus a translation effort.

- **A. ✅ English only for v2; Hindi in v2.1** (recommended — ships faster, validates product before investing in translation).
- B. Add Hindi for v2 launch — adds ~1 week to timeline.

---

## I. Out-of-scope confirmations (please confirm)

### Q18. 🟠 Telemedicine / video consultation — confirm out of scope for v2?

**Context:** Competitors (Practo, 1mg, MFine, Apollo 24/7) all have integrated video consultation. We don't. Major feature; ~2–3 weeks of work + needs a video service vendor.

- **A. ✅ Confirm out of scope; address in v3** (recommended).
- B. Add to v2 — adds 2–3 weeks to timeline.

---

### Q19. 🟠 Insurance integration (cashless treatment / claim filing) — confirm out of scope for v2?

**Context:** Significant insurer partnerships + claim workflows. Multi-week effort.

- **A. ✅ Confirm out of scope** (recommended).
- B. Add to v2 — adds 2–3 weeks plus partnership work.

---

### Q20. 🟠 Multi-instance scaling (multiple server replicas) — confirm acceptable to address in v2.1+?

**Context:** Today the platform runs as a single container. Fine for launch and most likely for the first ~10,000 daily active users. Lifting this constraint requires a data-layer rework (~1 week) that is genuinely better tackled when you have real traffic to size against.

- **A. ✅ Confirm — launch single-instance; address in v2.1 when traffic warrants** (recommended).
- B. Address now — adds ~1 week to v2 timeline.

---

## Decision tracker — please fill in and send back

| # | Question (short) | Your choice | Notes |
|---|------------------|-------------|-------|
| Q1 | Hospitra WhatsApp number | | |
| Q2 | Provider phone storage | | |
| Q3 | Verified badge prominence | | |
| Q4 | Doctor availability model | | |
| Q4a | Per-weekday vs single-block hours | | |
| Q5 | Slot duration (fix 15 vs configurable) | | |
| Q6 | Patient review prompt | | |
| Q7 | Coupon admin UI now or v2.1 | | |
| Q8 | Coupon vs corporate discount stacking | | |
| Q9 | Payment policy (pay-at-center vs gateway now) | | |
| Q10 | Location fallback (manual picker vs IP-geo) | | |
| Q11 | Search by doctor name | | |
| Q12 | Corporate two-cycle framing | | |
| Q13 | DPDP consent banner | | |
| Q14 | WhatsApp opt-in toggle | | |
| Q15 | Subdomain vs subpath | | |
| Q16 | Portal split timing (with v2 or follow-up) | | |
| Q17 | English-only vs add Hindi | | |
| Q18 | Telemedicine confirm OOS | | |
| Q19 | Insurance confirm OOS | | |
| Q20 | Multi-instance scaling confirm v2.1+ | | |

---

## What happens after you reply

1. **Day 0:** We lock the answers, freeze the plan as **v1.0**, and start Sprint 1 (foundation + CRITICAL RULE + DPDP banner).
2. **Weeks 1–6:** Four sprints, each with a build → review → fix cycle. You'll get a working preview at each sprint boundary.
3. **Week 6–7:** Cross-device QA, production deploy.

**ETA range:** 5–10 calendar weeks. Typical case: ~7 weeks. Best case (decisions in 2 BD, no scope creep): ~5 weeks. Conservative: ~10 weeks. Full breakdown in `docs/HOSPITRA_V2_PLAN.md` §23.

---

_Generated from `docs/HOSPITRA_V2_PLAN.md` v0.4. For engineering-level detail on any answer (API contracts, data-model deltas, wireframes), see that document — every question here cross-references to a ticket card._
