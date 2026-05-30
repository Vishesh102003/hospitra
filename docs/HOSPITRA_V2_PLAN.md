# Hospitra v2 — Product Plan & Build Roadmap

> **Status: DRAFT v0.5.1** · Updated 2026-05-19 · _Living document — iterate on this before any code is written._
> Once the open decisions (§3) are locked, we promote this to v1.0 and start the sprints in §7.
> **v0.5 — architecture pivot (internally locked):** the platform splits roles **on a single domain with unlinked routes**, NOT across subdomains. `gohospitra.com` (root) serves the patient site and consolidates SEO; provider/corporate/admin portals live at unlinked subpaths inside the same SPA. Triggered by the in-chat decision: "no multiple subdomains — causes multiple deployments and apps". V2-15 effort drops from L (~6–8 h) to M (~2–3 h); decisions Q6 and Q21 resolved; Q7 recommendation flips (bundle into v2 launch — now feasible).
> **v0.5.1 — cleanup pass:** swept the doc for stale subdomain/host-aware references and brought every appendix in line with the v0.5 architecture (Glossary, §14 route/component map, §15 env vars, §16 telemetry, §18 SEO budget, §22 market positioning, §7 sprint exit conditions, milestone calendar). No new decisions, no scope change — just consistency repair.
> v0.4 added: market-research review (§22) with 5 new tickets (V2-18 to V2-22), calendar ETA (§23) with three scenarios, and 11 new decisions (Q15–Q25) sourced from the market scan + the new tickets. A simplified client-facing version of the decisions ships separately as `docs/HOSPITRA_V2_CLIENT_QUESTIONS.md`.

## 0. What this doc is for

A single source of truth for the v2 upgrade scope so engineering (human or AI) can pick up tickets without re-deriving intent. Everything below is **proposal**; comment / edit inline, then lock §3 decisions to move forward.

**It is not:** a design spec (no high-fidelity mockups), a delivery commitment (effort estimates are AI build time, not calendar time), or a replacement for the existing `HOSPITRA_REVIEW.md` (which covers the security/correctness fixes already shipped). v2 builds **on top of** that hardened base.

**Reading order suggested for a new engineer:** §2 TL;DR → §3 open decisions → §5 status board → the specific ticket card in §6 → the relevant appendix for contracts/data/wireframes.

---

## 1. Source requirements & current state

### 1.1 Source documents (synthesised here)

This plan merges two product inputs received from the team:

1. **Product brief** (May 2026) — the 6-theme screenshot covering bug fixes, mobile UI, search/booking, provider/doctor, corporate restructure, platform split.
2. **"Hospitra Platform — Complete Evaluation & Product Improvement Report" v1.0** — formal evaluation prepared by **Chandan T B** (May 2026). Adds: explicit list of current-state issues, **business outcomes** per area (now folded into each ticket card as `Outcome:`), the **CRITICAL** tag on the Platform Architecture split (§12), and cross-device **Testing Requirements** (§15).

Where the two documents differ, the more specific phrasing wins and is reflected verbatim in the ticket cards in §6.

### 1.2 Current-state issues identified by the evaluation

Carried in from Chandan's report §2–§3 — these are the problems each ticket below must demonstrably solve:

- **Poor mobile responsiveness** — text too small, layouts breaking on mobile, poor spacing/alignment, no clear visual hierarchy.
- **Buttons not functioning properly** across multiple pages (Book / WhatsApp / Call / form submits / nav).
- **No location-based personalisation** — the homepage shows the same listing to every visitor regardless of city.
- **UI inconsistency across pages** — divergent icons, typography, spacing, and CTA styles.
- **Banner leakage** — the homepage marketing banner currently appears on every page.
- **Provider direct contact exposed** in API + UI, bypassing the marketplace (lead leakage + monetisation impact).

### 1.3 Themes (verbatim from product brief)

1. **Urgent Bug Fixes** — buttons, homepage banner restricted to `/`.
2. **Mobile UI & Navigation Improvements** — layout sweep, simplified 4-item main menu, sticky bottom CTAs.
3. **Search, Services, & Booking** — auto-location, services-page redesign with distance-sorted providers, 15-minute slot booking, coupons + separate corporate discount.
4. **Provider & Doctor Profiles** — provider storefronts, **CRITICAL RULE: hide direct contact numbers** for hospitals, diagnostics, **and doctors**; nested doctor directory with availability.
5. **Corporate Page Restructure** — two-cycle layout (Preventive / Continuous Care — the latter nested under Health Packages), pricing + lead form.
6. **Platform Architecture Split** — role-portal separation on a single root domain `gohospitra.com` via **unlinked subpaths** (`/provider-login`, `/corporate-login`, `/admin/login`). The original brief specified three subdomains; v0.5 architecture pivot replaced that with the single-domain pattern (1mg model) — see V2-15. **Labelled CRITICAL by product.**

---

## 2. TL;DR

**~28 h of AI build time across 22 tickets in 4 short sprints (v0.5 totals).** The architecture decision (V2-15) is locked — single domain `gohospitra.com` with unlinked subpaths for non-patient portals (see §6 / Q6 / Q21). Only V2-11 still needs a product decision (Q1 — Hospitra WhatsApp number) before it can ship; everything else can begin once §3 is locked. Single-deployment is preserved end-to-end (compatible with `HOSPITRA_REVIEW.md` F3 — no horizontal scaling, no multi-host wiring).

**Key artefacts (this doc):** open decisions (§3) → ticket cards (§6) → API contracts (§12) → data-model deltas (§13) → route/component map (§14) → feature flags & env vars (§15) → telemetry events (§16) → CRITICAL-RULE compliance checklist (§17) → engineering budgets (§18) → dependency graph (§19) → wireframe stubs (§20) → glossary (§21).

---

## 3. Open decisions — **lock before execution**

Fill the "Decision" column, then move the ticket from `NEEDS_DECISION` to `TODO`.

| # | Question | Recommended default | **Decision** | Decided by · Date |
|---|----------|---------------------|--------------|-------------------|
| Q1 | **WhatsApp-via-Hospitra:** do we have ONE Hospitra WhatsApp business number to route every provider chat through? If yes, share the number. | Yes — single WA number; user link prefilled with `"I want to book at <provider>"`. | _____ | _____ |
| Q2 | **Provider's real phone number:** keep stored privately for ops/admin, or wipe from the data model? | Keep private (`admin`-only API response), redact from public. | _____ | _____ |
| Q3 | **Doctor availability model:** each doctor has their own working hours, or all doctors at a provider share the provider's hours? | **Per-doctor** working hours (more accurate; supports specialists who consult only certain days). | _____ | _____ |
| Q4 | **Coupon admin UX:** ship with full admin CRUD in `AdminDashboard.jsx`, or seed a JSON list for launch and add the UI later? | Seed JSON for launch (faster); admin CRUD in v2.1. | _____ | _____ |
| Q5 | **Auto-location fallback** (geolocation denied): manual city picker, or fall back to IP-geo via a third-party service? | Manual city picker — keeps PII surface small, no extra vendor. | _____ | _____ |
| Q6 | **Portal split topology:** one container + host-aware SPA + 3 subdomains pointed at the same backend, OR three separate deployments? | **RESOLVED (v0.5)** — neither. **Single deployment, single root domain `gohospitra.com`**, role-portal separation via **unlinked subpaths** inside the same SPA. Triggered by in-chat decision: "no multiple subdomains — causes multiple deployments and apps." | ✅ locked | 2026-05-19 |
| Q7 | **Sequencing of V2-15 (portal split):** bundle into the same launch as V2-01–14, or ship as a follow-up release behind a feature flag? | **Recommendation updated (v0.5):** **bundle into v2 launch**. V2-15 dropped from L to M after Q6 resolved to single-domain — now small enough to ride in S1 alongside V2-04 nav work. The earlier "follow-up release" default was driven by the L effort + DNS work that no longer exists. | _____ | _____ |
| Q8 | **Launch payment policy** (open from `HOSPITRA_REVIEW.md` PAY-0): pay-at-center / cash only, or integrate a gateway before launch? | Pay-at-center + "online payments coming soon" banner. | _____ | _____ |
| Q9 | **Coupon × corporate-discount precedence:** if a user qualifies for both, do they stack, or does one win? | Do **not** stack — apply the larger of the two; corporate discount wins on a tie. | _____ | _____ |
| Q10 | **Provider-side doctor onboarding:** can providers add/edit doctors from their dashboard, or admin-only for v2? | Provider dashboard CRUD (it's table-stakes for self-service onboarding). | _____ | _____ |
| Q11 | **Doctor working-hours granularity (sub-decision of Q3):** same hours every working day, or per-weekday (Mon–Sun) schedule? | Per-weekday schedule (`workingHours: { mon: [["09:00","13:00"],["15:00","18:00"]], tue: [...] }`). Slightly larger model; same UI cost. | _____ | _____ |
| Q12 | **Saved providers / favourites (V2-11 "Save" action):** local `localStorage` only, or backend-persisted per user? | Backend-persisted when logged in; falls back to `localStorage` for guests. | _____ | _____ |
| Q13 | **Coupon `discountFlat` rounding:** allow flat-rupee discounts (e.g. ₹100 off), or percentages only for v2? | Percentages only for v2; flat-rupee in v2.1. Simpler validation and avoids invoice rounding edge cases. | _____ | _____ |
| Q14 | **Mobile bottom-bar visibility on storefront/booking pages:** show on all non-dashboard pages (including booking flow), or hide once a booking flow has started? | Show everywhere except dashboards AND the active booking flow (to avoid an "Open WhatsApp" CTA mid-checkout). | _____ | _____ |
| Q15 | **Verified-provider badge prominence** (V2-18) — show on every storefront/card once KYC is approved? | Yes — `Hospitra Verified` badge with tooltip. Standard across Practo/1mg/Apollo. | _____ | _____ |
| Q16 | **Slot duration** — fix at 15 min for v2 or make per-doctor configurable now? | Fixed 15 min in v2; configurable in v2.1 (saves ~30 min of work and avoids extra schema decisions). | _____ | _____ |
| Q17 | **Patient-review prompt** (V2-19) — implement post-booking nudge? | Yes — in-app banner + WhatsApp ~2 h after appointment end. Drives review volume = better ranking + trust. | _____ | _____ |
| Q18 | **Search by doctor name** (V2-21) — include in v2? | Yes — XS effort, common query (~30% of searches per industry data). | _____ | _____ |
| Q19 | **DPDP consent banner** (V2-20) — implement on first visit? | Yes — India DPDP Act 2023 requirement; legal exposure if absent. | _____ | _____ |
| Q20 | **WhatsApp reminder opt-in** (V2-22) — explicit toggle in user profile? | Yes; default `on` for existing/new users. WA Business policy + DPDP both prefer opt-in. | _____ | _____ |
| Q21 | **Portal split topology — subdomain vs subpath** (sub-decision of Q6): Chandan's brief specifies `provider.gohospitra.com` style. Confirm subdomains over subpaths (`/provider`)? | **RESOLVED (v0.5)** — **subpath** (unlinked routes on the root domain). Industry precedent: 1mg (`1mg.com/partner-portal`). Avoids multi-deploy overhead + consolidates SEO at the root. | ✅ locked | 2026-05-19 |
| Q22 | **Multi-language scope** — English only for v2, or include Hindi? | English only for v2; Hindi in v2.1 (saves ~5–7 BD + translation effort). | _____ | _____ |
| Q23 | **Telemedicine** — confirm out of scope for v2 (defer to v3)? | Confirm OOS. Major effort; needs video-service vendor; ~2–3 weeks. | _____ | _____ |
| Q24 | **Insurance integration** — confirm out of scope for v2? | Confirm OOS. Significant insurer partnerships + claim workflows; defer to v3. | _____ | _____ |
| Q25 | **Multi-instance scaling** — confirm acceptable to launch on single container and address in v2.1+? | Confirm. Current model handles launch traffic; revisit at ~10K DAU. | _____ | _____ |

---

## 4. Conventions

**Status emoji:** `🟢 DONE` · `🟡 IN_PROGRESS` · `🔵 TODO` · `⚪ NEEDS_DECISION` · `⛔ BLOCKED`
**Product priority badge:** `🚨 PRODUCT-CRITICAL` (in addition to engineering severity).

**Severity** (engineering — used for prioritisation within a sprint): 🔴 Critical · 🟠 Major · 🟡 Minor.

**Effort** (AI agent: implement + tests + local verify): **XS** ~5–15 min · **S** ~15–45 min · **M** ~1–3 h · **L** ~4 h+. Excludes human review/decisions.

**Definition of Done — every ticket:**
- All affected code paths have a vitest regression (the F1/F2 pattern from the review).
- Full server suite stays green (currently **73/73**, 6 files).
- `npm run build` green; no new `npm audit` issues in `--omit=dev`.
- **Cross-device verification** (Chandan §15, see §8.1 matrix): Android (Chrome), iPhone (Safari), and at least three representative widths — ~360 px, ~768 px, ≥1024 px.
- **Acceptance criteria** in the ticket card all green (visual + behavioural).
- No regression in the existing security/correctness fixes (F1–F14, PAY-0).
- Telemetry events from §16 wired where applicable.
- For UI tickets: meets §18 engineering budgets (perf + a11y).

**Naming conventions used throughout this doc:**
- Ticket IDs: `V2-NN` zero-padded.
- Decision IDs: `Q##` (no leading zero).
- API paths: prefixed with `/api/marketplace/` (existing namespace; preserved for v2).
- Frontend routes: portal-scoped after V2-15; portal-neutral until then.
- Feature flags: `VITE_*` (frontend, build-time) or upper-snake env vars (backend, runtime).
- Telemetry event names: `snake_case`, present tense (e.g. `booking_confirmed`, not `booking_created_event`).

---

## 5. Quick-glance status board

| ID | Theme | Title | Sev | Effort | Status | Sprint |
|----|-------|-------|-----|--------|--------|--------|
| [V2-01](#v2-01) | §1 | Fix all CTAs (Book / WhatsApp / Call / form submits / nav links) | 🔴 | M ~2 h | 🔵 TODO | S1 |
| [V2-02](#v2-02) | §1 | Restrict homepage banner to `/` only | 🟠 | XS — audit | 🟢 DONE (audit · no leak) | S1 |
| [V2-03](#v2-03) | §2 | Mobile layout sweep (text size, spacing, hierarchy) | 🟠 | M ~3 h | 🔵 TODO | S1 |
| [V2-04](#v2-04) | §2 | Simplify main menu to 4 items + move rest to drawer/footer | 🟡 | S ~40 min | 🟡 IN_PROGRESS (top nav + drawer + `/book` stub done; `<UserMenu>` + footer reorg pending) | S1 |
| [V2-05](#v2-05) | §2 | Sticky mobile bottom bar (Book Appointment + WhatsApp) | 🟡 | S ~40 min | ⚪ NEEDS_DECISION (Q14) | S1 |
| [V2-06](#v2-06) | §3 | Auto-location ("Showing results near <City>" + Change Location) | 🟡 | S ~45 min | ⚪ NEEDS_DECISION (Q5) | S2 |
| [V2-07](#v2-07) | §3 | Services page: large category icons + distance-sorted providers | 🟡 | M ~1.5 h | 🔵 TODO | S2 |
| [V2-08](#v2-08) | §3 | 15-minute slot booking flow + server conflict check | 🔴 | L ~5 h | ⚪ NEEDS_DECISION (Q3, Q11) | S3 |
| [V2-09](#v2-09) | §3 | Coupon system (limits + expiries) | 🟠 | M ~2.5 h | ⚪ NEEDS_DECISION (Q4, Q9, Q13) | S3 |
| [V2-10](#v2-10) | §4 | Provider storefronts polish (Hospitals + Diagnostics) | 🟡 | S ~45 min | 🔵 TODO | S2 |
| [V2-11](#v2-11) | §4 | 🚨 **CRITICAL RULE** — hide provider/doctor phone; route every contact via Hospitra | 🔴 | M ~2 h | ⚪ NEEDS_DECISION (Q1, Q2, Q12) | S1 |
| [V2-12](#v2-12) | §4 | Doctor directory nested under provider + per-doctor booking | 🟠 | M ~2.5 h | ⚪ NEEDS_DECISION (Q3, Q10, Q11) | S3 |
| [V2-13](#v2-13) | §5 | Corporate page two-cycle layout (Preventive / Continuous-under-Packages) | 🟡 | S ~45 min | 🔵 TODO | S2 |
| [V2-14](#v2-14) | §5 | Pricing tiers + strengthened corporate lead form | 🟡 | S ~45 min | 🔵 TODO | S2 |
| [V2-15](#v2-15) | §6 | 🚨 Role-portal separation on a single domain (v0.5 — was "3-portal subdomain split") | 🟠 | **M ~2–3 h** (was L 6–8 h) | 🔵 TODO | **S1** (was S4) |
| [V2-16](#v2-16) | cross | Icon-system audit & consistency (cross-page) | 🟡 | S ~45 min | 🟢 DONE (`src/data/icons.js` central vocabulary — FilledIcon-based) | S2 |
| [V2-17](#v2-17) | cross | Visual-design polish pass (typography, color, micro-interactions) | 🟡 | M ~2 h | 🔵 TODO | S4 |
| [V2-18](#v2-18) | §4 ext | "Hospitra Verified" badge on storefronts (market-sourced) | 🟡 | S ~30 min | ⚪ NEEDS_DECISION (Q15) | S2 |
| [V2-19](#v2-19) | §3 ext | Post-booking review prompt (market-sourced) | 🟡 | S ~45 min | ⚪ NEEDS_DECISION (Q17) | S3 |
| [V2-20](#v2-20) | legal | DPDP consent banner (legal-sourced) | 🟠 | S ~45 min | ⚪ NEEDS_DECISION (Q19) | S1 |
| [V2-21](#v2-21) | §3 ext | Search by doctor name (market-sourced) | 🟡 | XS ~20 min | 🟢 DONE (backend `?doctor=` filter + 3 tests; UI input deferred to V2-07) | S2 |
| [V2-22](#v2-22) | legal/UX | WhatsApp reminder opt-in toggle (legal-sourced) | 🟡 | S ~45 min | ⚪ NEEDS_DECISION (Q20) | S2 |

**Totals (v0.4):** **22 tickets · ~31–37 h** of AI build time + human review.
🚨 = product-critical per Chandan §7 and §12. Five tickets added in v0.4 from the market-research scan (§22).

---

## 6. Per-ticket detail

> Each card is a self-contained ticket. **Where** lists touched files; **Tests** the vitest additions; **Outcome** the business success criteria from Chandan's evaluation; **Acceptance criteria** the concrete sign-off list; **Depends on / Unblocks** the inter-ticket edges; **Risk** any rollout concern.

### <a id="v2-01"></a>V2-01 — Fix all CTAs
- **Theme:** §1 · **Sev:** 🔴 · **Effort:** M ~2 h · **Status:** 🔵 TODO · **Sprint:** S1
- **Symptom:** "Book Appointment", "WhatsApp", "Call", form submit buttons, and some nav links are reported broken across pages.
- **Approach:** Page-by-page audit of `src/pages/*` and `src/components/**`. Verify every button has a real handler / route; WhatsApp uses `https://wa.me/<num>?text=...`; tel links use `tel:+...` (but see V2-11 — most provider "Call" buttons must be removed, not fixed); forms POST through `src/lib/api.js`.
- **Where:** all of `src/pages`, `src/components/layout/Navbar.jsx`, `src/components/layout/Footer.jsx`, `src/components/booking/BookingModal.jsx`.
- **Tests:** Smoke test of the Home → Book → Confirm happy path via supertest (already covered backend; frontend smoke deferred until Playwright lands).
- **Acceptance criteria:**
  - [ ] Every visible CTA on every public page either navigates, opens a modal, or POSTs successfully — none are no-ops.
  - [ ] WhatsApp links open in a new tab to `wa.me/...` with a non-empty prefilled message.
  - [ ] Form submits show a success/error state within 3 s; failed submits surface the server's `message`.
  - [ ] All `<a href="#">` placeholders are eliminated.
- **Depends on:** none (foundation).
- **Unblocks:** V2-11 reuses the WhatsApp link pattern.
- **Outcome:** Smooth user journey; increased trust (Chandan §14).
- **Risk:** low — pure UI wiring.

### <a id="v2-02"></a>V2-02 — Restrict homepage banner to `/`
- **Theme:** §1 · **Sev:** 🟠 · **Effort:** XS ~20 min · **Status:** 🔵 TODO · **Sprint:** S1
- **Symptom:** The marketing banner currently shows on every page.
- **Approach:** Locate the banner (likely a child of `Layout` in `src/App.jsx` or rendered by `Navbar.jsx`/`Home.jsx`). Either move it inside `Home.jsx`, or wrap with `useLocation().pathname === '/'`.
- **Where:** `src/App.jsx`, `src/pages/Home.jsx`, possibly `src/components/layout/Navbar.jsx`.
- **Tests:** Snapshot/visual check only.
- **Acceptance criteria:**
  - [ ] Banner renders on `/`.
  - [ ] Banner does NOT render on `/services`, `/contact`, `/hospitals`, `/corporate`, `/about`, `/login`, `/search`, any dashboard, any provider storefront.
- **Depends on:** none.
- **Outcome:** Clean UI; better page relevance (Chandan §13).

### <a id="v2-03"></a>V2-03 — Mobile layout sweep
- **Theme:** §2 · **Sev:** 🟠 · **Effort:** M ~3 h · **Status:** 🔵 TODO · **Sprint:** S1
- **Approach:** Systematic Tailwind pass across all `src/pages/*`. Bump `text-sm` → `text-base`/`text-lg` on `sm:` and below. Ensure tap targets ≥44px. Audit spacing (`px-*`, `py-*`, `gap-*`). Add `min-h-screen` consistency. Validate every page in Chrome mobile emulator (iPhone 12, Pixel 5) + per the testing matrix in §8.1.
- **Where:** all of `src/pages`, `src/components`. Possibly a `tailwind.config.js` token tweak for default body text size.
- **Tests:** none automated; manual visual checklist per page.
- **Acceptance criteria:**
  - [ ] Body text is ≥16 px at viewport ≤640 px.
  - [ ] All interactive elements have a minimum touch target of 44×44 px (per WCAG 2.5.5).
  - [ ] No horizontal scroll on any page at 360 px viewport.
  - [ ] Headings follow a clear hierarchy (H1 once per page, then H2 → H3, no skipped levels).
  - [ ] Contrast ratio ≥4.5:1 for body text, ≥3:1 for large text.
- **Depends on:** none.
- **Unblocks:** V2-04, V2-05 (built on the new baseline); V2-07 services-page redesign; V2-17 polish (final).
- **Outcome:** Improved usability; better engagement; higher conversion rates (Chandan §3).
- **Risk:** medium — desktop regressions if breakpoints applied carelessly. Use `sm:`/`md:`/`lg:` modifiers strictly.

### <a id="v2-04"></a>V2-04 — Simplify main menu to 4 items
- **Theme:** §2 · **Sev:** 🟡 · **Effort:** S ~40 min · **Status:** 🔵 TODO · **Sprint:** S1
- **Approach:** Edit `src/components/layout/Navbar.jsx` — top nav shows only: **Home**, **Services**, **Book Appointment**, **Contact**. Move *About / Hospitals / Corporate / Emergency / Login* into the hamburger drawer (mobile) and the footer (desktop). Login moves to a `<UserMenu>` button on the right of the top nav (login icon when logged out; avatar dropdown when logged in).
- **New route:** `/book` — a service-picker landing page (currently booking starts from a service tile). Stub to redirect to `/services` if no service selected.
- **Where:** `src/components/layout/Navbar.jsx`, `src/components/layout/Footer.jsx`, `src/App.jsx` (new `/book` route).
- **Tests:** none automated.
- **Acceptance criteria:**
  - [ ] Top nav (mobile + desktop) shows exactly: Home · Services · Book Appointment · Contact.
  - [ ] About / Hospitals / Corporate / Emergency reachable from the hamburger drawer AND the footer.
  - [ ] Login → `<UserMenu>` button visible top-right; shows avatar + dropdown when authed.
  - [ ] Clicking "Book Appointment" routes to `/book`; with no service in context, `/book` redirects to `/services`.
- **Depends on:** V2-03 (mobile baseline).
- **Outcome:** Reduced cognitive load; faster path to the booking funnel (Chandan §4).

### <a id="v2-05"></a>V2-05 — Sticky mobile bottom bar
- **Theme:** §2 · **Sev:** 🟡 · **Effort:** S ~40 min · **Status:** ⚪ NEEDS_DECISION (Q14) · **Sprint:** S1
- **Approach:** New `src/components/ui/MobileBottomBar.jsx`, mounted in `App.jsx` `Layout` with `md:hidden`. `position: fixed bottom-0`, respects `env(safe-area-inset-bottom)`, z-index above content. Two buttons: **Book Appointment** (route to `/book`) and **WhatsApp** (link to Hospitra WA — see Q1). Add `pb-20 md:pb-0` to main page containers so content doesn't sit under the bar. Hide on dashboard routes AND (per Q14 default) during the active booking flow.
- **Where:** new `src/components/ui/MobileBottomBar.jsx`, `src/App.jsx`.
- **Tests:** none automated.
- **Acceptance criteria:**
  - [ ] Bar visible on every public page at viewport ≤768 px except dashboards and `/book/*` checkout step.
  - [ ] Bar uses `safe-area-inset-bottom` (no clipping on iPhones with home indicator).
  - [ ] Tapping "Book Appointment" navigates to `/book`; tapping "WhatsApp" opens `wa.me/<HospitraNumber>` with prefilled message.
  - [ ] No content is hidden behind the bar (every page has `pb-20 md:pb-0` or equivalent).
- **Depends on:** V2-04 (the `/book` route).
- **Unblocks:** V2-11 reuses the WhatsApp link.
- **Outcome:** Persistent CTA visibility on mobile — drives conversion (Chandan §4).

### <a id="v2-06"></a>V2-06 — Auto-location on homepage
- **Theme:** §3 · **Sev:** 🟡 · **Effort:** S ~45 min · **Status:** ⚪ NEEDS_DECISION (Q5) · **Sprint:** S2
- **Approach:** Use browser **Geolocation API** + Google Maps **reverse geocode** (`VITE_GOOGLE_MAPS_API_KEY` already wired in `src/lib/googleMaps.js`). Cache city + lat/lng in `localStorage` (key: `hospitra_location`). Render `"Showing results near <City>"` + "Change Location" modal. If denied → per Q5 default: manual city picker (no IP-geo). Pass city/lat/lng to `/api/marketplace/search?lat=&lng=` (already supported).
- **Where:** `src/pages/Home.jsx`, new `src/components/ui/LocationPicker.jsx`, `src/lib/googleMaps.js`, new `src/lib/location.js` (read/write/subscribe to `hospitra_location`).
- **Tests:** none automated (browser geolocation hard to unit-test). Manually: allow + deny + cancel paths.
- **Acceptance criteria:**
  - [ ] Homepage shows `"Showing results near <City>"` within 2 s of permission grant.
  - [ ] "Change Location" opens a modal with a searchable city list (top 25 Indian metros pre-seeded).
  - [ ] On geolocation denial / unavailable, modal opens automatically (no silent fail).
  - [ ] Selected location persists across sessions via `localStorage`.
- **Depends on:** none.
- **Unblocks:** V2-07 (distance sort needs user lat/lng).
- **Outcome:** Personalised experience; faster booking decisions; increased conversions (Chandan §5).
- **Risk:** low — graceful fallback included.

### <a id="v2-07"></a>V2-07 — Services page redesign
- **Theme:** §3 · **Sev:** 🟡 · **Effort:** M ~1.5 h · **Status:** 🔵 TODO · **Sprint:** S2
- **Approach:** Redesign `src/pages/Services.jsx` as a grid of large icon tiles per `serviceType` (Doctor Appointments, Diagnostics, Hospital Services, Ambulance, Health Packages…). On click → filtered provider list **sorted by distance** (Haversine vs user lat/lng from V2-06). Reuse the formula from `server/routes/emergency.js`. Icons should match the new system in V2-16.
- **Where:** `src/pages/Services.jsx`, possibly extract `src/components/ui/ProviderCard.jsx` if not already.
- **Tests:** server already returns lat/lng; no new server changes needed.
- **Acceptance criteria:**
  - [ ] Category grid renders ≥6 categories, each with a large icon (≥48 px) + label + count of nearby providers.
  - [ ] Tapping a category filters the provider list inline (no full page reload).
  - [ ] Provider list is sorted by distance ascending when user location is known.
  - [ ] When location is unknown, list is sorted by rating descending and shows a "Set your location" prompt at the top.
- **Depends on:** V2-06 (location), V2-16 (icon system).
- **Outcome:** Faster discovery; reduced user effort; improved booking rate (Chandan §6).

### <a id="v2-08"></a>V2-08 — 15-minute slot booking flow
- **Theme:** §3 · **Sev:** 🔴 · **Effort:** L ~5 h · **Status:** ⚪ NEEDS_DECISION (Q3, Q11) · **Sprint:** S3
- **Approach:**
  - **Frontend** (`BookingModal.jsx` rewrite): flow is `Select Doctor → Date (calendar; honour blackoutDates) → 15-min Slot grid → Confirm`. Slots auto-generated from working hours in 15-min increments minus booked + blackouts. Visual disabled state for taken slots.
  - **Backend:** (a) extend `bookings` records to carry `doctorId` + 15-min slot strings (`"09:00"`, `"09:15"`, …); (b) add server-side conflict check on `POST /bookings` — reject `409` if `(providerId, doctorId, date, slot)` already booked; (c) availability source: depends on Q3 / Q11.
  - **Schema:** extend `schemas/booking/index.js` to validate `doctorId` (optional but required when provider has doctors), `slot` matches `/^([01]\d|2[0-3]):(00|15|30|45)$/`.
  - **Slot generation algorithm** (server-side helper, also reusable by frontend): for a given doctor + date, expand `workingHours[<weekday>]` into 15-min windows, subtract any window inside `blackoutDates`, subtract slots taken by existing `bookings` matching `(providerId, doctorId, date)`. Returns sorted `string[]`.
- **Where:** `src/components/booking/BookingModal.jsx`, `server/routes/marketplace.js` (booking create + new `GET /providers/:id/doctors/:docId/slots?date=`), `server/schemas/booking/index.js`, `server/state/index.js` (booking constructor + doctor model).
- **Tests:** vitest — double-book rejected `409`; slot-format validation `400`; happy path `201`; slots endpoint returns deterministic set; blackout date returns empty set.
- **Acceptance criteria:**
  - [ ] Booking modal opens with the doctor selector populated from `/providers/:id/doctors`.
  - [ ] Date picker disables past dates and any date in `doctor.availability.blackoutDates`.
  - [ ] Slot grid shows 15-min slots from `workingHours` for the selected weekday; already-booked slots are visibly disabled.
  - [ ] Confirming a free slot returns `201` and the slot becomes disabled for the next visitor (refresh).
  - [ ] Two clients attempting the same slot — second one gets `409` with a friendly message.
  - [ ] All existing booking tests still pass (no regression).
- **Depends on:** Q3 + Q11 locked. V2-12 model fields (doctor availability) needed for the frontend; can be parallel-developed with mock data.
- **Unblocks:** V2-12 frontend benefits from the slot grid component.
- **Outcome:** Organised scheduling; reduced manual coordination (Chandan §9).
- **Risk:** medium — booking is the critical path; behaviour change. Ship behind a feature flag (`VITE_FIFTEEN_MIN_SLOTS=true`) so it can be flipped on per provider during pilot.

### <a id="v2-09"></a>V2-09 — Coupon system
- **Theme:** §3 · **Sev:** 🟠 · **Effort:** M ~2.5 h · **Status:** ⚪ NEEDS_DECISION (Q4, Q9, Q13) · **Sprint:** S3
- **Approach:**
  - **New store:** `coupons` in `server/state/index.js` (full schema in §13).
  - **Public endpoint:** `POST /coupons/validate {code}` → returns validity, percent, and a human message (full contract §12.2).
  - **Apply at booking:** booking create accepts `couponCode`; server validates (active, within window, under usageLimit, under per-user limit) and increments `usedCount` atomically (single-instance → guarded increment + `persistItem`).
  - **Admin:** per Q4 — JSON seed for launch, full CRUD in v2.1.
  - **Corporate discount kept separate** (the F4-fixed path): per Q9 default — coupons do **NOT** stack with corporate discount; apply the larger of the two; corporate wins on a tie.
  - **Discount kind:** per Q13 default — percentages only for v2 (`discountFlat` deferred).
- **Where:** `server/state/index.js`, `server/routes/marketplace.js`, new `server/schemas/coupon/index.js`, optional `src/pages/AdminDashboard.jsx` (only if Q4 = CRUD).
- **Tests:** vitest — expired coupon `400`, exhausted limit `400`, per-user reuse `400`, happy path applies correct discount, corporate-vs-coupon precedence covered, invalid code `404`.
- **Acceptance criteria:**
  - [ ] `POST /coupons/validate` returns the discount percent for a valid code, or a typed error for each failure mode.
  - [ ] Booking with an applied coupon shows the discounted amount BEFORE confirmation.
  - [ ] An expired or limit-exhausted coupon is rejected at booking time (defence in depth, not just at validate).
  - [ ] A user who has a corporate code AND supplies a coupon receives the larger of the two discounts.
  - [ ] `coupons.usedCount` is correctly incremented exactly once per successful booking.
- **Depends on:** none (data layer independent).
- **Outcome:** Targeted promotions without revenue leak; richer growth toolkit (Chandan §10).

### <a id="v2-10"></a>V2-10 — Provider storefronts polish
- **Theme:** §4 · **Sev:** 🟡 · **Effort:** S ~45 min · **Status:** 🔵 TODO · **Sprint:** S2
- **Approach:** Audit `src/pages/ProviderStorefront.jsx` for: services list with **per-service Book CTA**, photos, ratings, distance from user, address (without phone — see V2-11). Verify newly-onboarded provider via `blankProvider()` (F6 fix) renders cleanly (no broken `null` fields, no fake ratings). Apply the V2-11 platform-action set on every CTA cluster.
- **Where:** `src/pages/ProviderStorefront.jsx`.
- **Tests:** existing F6 test already asserts new-provider hygiene.
- **Acceptance criteria:**
  - [ ] Each service row has a per-service "Book" button (not a single page-level CTA).
  - [ ] Phone number is absent from the rendered page (CRITICAL RULE).
  - [ ] Distance from user shown when location known (re-uses V2-06).
  - [ ] Brand-new provider (rating 0, no doctors) renders without console errors or empty placeholders.
- **Depends on:** V2-06 (distance), V2-11 (action set).
- **Outcome:** Professional storefront experience (Chandan §7).

### <a id="v2-11"></a>V2-11 — 🚨 CRITICAL RULE: hide provider & doctor direct contact
- **Theme:** §4 · **Sev:** 🔴 · **Effort:** M ~2 h · **Status:** ⚪ NEEDS_DECISION (Q1, Q2, Q12) · **Sprint:** S1
- **Why critical:** today the public `/providers/:id` response includes `provider.phone` — that's a data-exposure issue and a product anti-pattern (users bypass the marketplace, leaking leads). Chandan's report (§7) labels this the gating rule for monetisation. The rule applies to **hospitals, diagnostics, AND doctors** — no direct number anywhere user-facing.
- **Approach:**
  1. **Backend:** strip `phone` from public `enrichProvider()` (`server/helpers/enrichers.js`) and from any doctor sub-objects. Keep the field present in admin-only responses (`/admin/dashboard`, `/admin/providers/...`). Per Q2 default: keep stored privately.
  2. **Frontend:** remove phone display across `ProviderStorefront.jsx`, `Search.jsx`, `Compare.jsx`, `Hospitals.jsx`, and any future doctor pages (V2-12). Replace Call/WhatsApp buttons with the **allowed action set** (Chandan §7 verbatim):
     - **Book Appointment** → existing booking flow.
     - **WhatsApp** → Hospitra-mediated link per Q1 (Hospitra's WA business number with prefilled `"I want to book at <Provider Name>"`).
     - **Request Callback to us (Hospitra)** → new `POST /callback-requests` endpoint (contract §12.1).
     - **Share** (Web Share API), **Save** (per Q12: backend-persisted when logged in, localStorage fallback), **SOS** (existing).
  3. **Compliance audit:** complete the §17 checklist before marking done.
- **Where:** `server/helpers/enrichers.js`, `server/routes/marketplace.js` (new callback endpoint + saved-providers endpoints if Q12 = backend), new `server/schemas/callback/index.js`, new `server/schemas/saved/index.js`, `src/pages/ProviderStorefront.jsx`, `src/pages/Search.jsx`, `src/pages/Compare.jsx`, `src/pages/Hospitals.jsx`, `src/components/ui/ProviderCard.jsx`.
- **Tests:** vitest — `GET /api/marketplace/providers/:id` **must not** contain `phone`; admin-token request DOES contain `phone`; `POST /callback-requests` creates a record + notifies admin; saved-providers add/remove round-trip (if Q12 backend).
- **Acceptance criteria:**
  - [ ] No public API response anywhere contains `provider.phone` or `doctor.phone`. (Tested via grep on the JSON response body in tests.)
  - [ ] Admin token response DOES include `phone` for ops use.
  - [ ] Every provider/doctor card in the UI shows the 6-action set: Book, WhatsApp, Request Callback, Share, Save, SOS.
  - [ ] Callback request creates a record + admin notification.
  - [ ] §17 compliance checklist green.
- **Depends on:** V2-01 (button wiring pattern).
- **Unblocks:** V2-10, V2-12 (both rely on the action set).
- **Outcome:** Controlled lead flow; better monetisation; professional experience (Chandan §7).
- **Risk:** medium — removes a feature (direct call) that some users may expect. Mitigated by the platform-mediated alternatives; PR description must call this out and the FAQ should explain.

### <a id="v2-12"></a>V2-12 — Doctor directory + per-doctor booking
- **Theme:** §4 · **Sev:** 🟠 · **Effort:** M ~2.5 h · **Status:** ⚪ NEEDS_DECISION (Q3, Q10, Q11) · **Sprint:** S3
- **Required hierarchy** (Chandan §8 verbatim): `Hospital/Diagnostics → Hospital/Diagnostics Profile → Doctors → Doctor Profile`.
- **Approach:**
  - **New routes:** `/providers/:id/doctors` (list) and `/providers/:id/doctors/:doctorId` (profile + availability).
  - **API:** `GET /providers/:id/doctors`, `GET /providers/:id/doctors/:docId` (contracts §12.4). Per Q3 + Q11: extend `doctor` model with per-weekday `workingHours` and `blackoutDates` (§13). Per Q10: provider-dashboard CRUD (`POST/PATCH/DELETE /provider/doctors[/:id]`, contracts §12.5).
  - **Booking flow:** `BookingModal` (V2-08) accepts `doctorId`; server validates the doctor belongs to the provider.
  - **CRITICAL RULE (V2-11) applies** — doctor profile must NOT show a direct number; use the Hospitra-mediated actions.
- **Where:** `server/routes/marketplace.js`, `server/state/index.js` (doctor schema extension), `src/pages/ProviderStorefront.jsx`, new `src/pages/DoctorProfile.jsx`, `src/App.jsx` (new routes), provider dashboard doctor CRUD UI per Q10.
- **Tests:** vitest — list/get doctor, doctor 404, booking with valid + invalid doctorId, doctor public response carries no `phone`, provider CRUD ownership (a provider cannot edit another provider's doctors).
- **Acceptance criteria:**
  - [ ] `GET /providers/:id/doctors` returns all active doctors for the provider, sorted by name.
  - [ ] `GET /providers/:id/doctors/:docId` returns full doctor profile + availability; 404 if not found OR not owned by that provider.
  - [ ] Provider dashboard has Add Doctor / Edit / Delete UI; only the owning provider (or admin) can mutate.
  - [ ] Doctor profile page renders the 6-action set (no phone).
  - [ ] Booking with `doctorId` for a doctor that doesn't belong to `providerId` is rejected `400`.
- **Depends on:** V2-11 (action set), V2-08 (booking model).
- **Outcome:** Discoverable doctors per provider; deterministic per-doctor booking (Chandan §8).

### <a id="v2-13"></a>V2-13 — Corporate page two-cycle layout
- **Theme:** §5 · **Sev:** 🟡 · **Effort:** S ~45 min · **Status:** 🔵 TODO · **Sprint:** S2
- **Approach:** Redesign `src/pages/Corporate.jsx` with two hero cards:
  1. **Preventive Health Cycle** — checkups, vaccinations, diagnostics.
  2. **Continuous Care Cycle** — doctor consultations, diagnostics, emergency support. **This cycle must sit under the "Health Packages" section** (Chandan §11 verbatim) — i.e. the Continuous Care offering is presented as a packaged subscription, not a standalone CTA.
- Pull copy/lists from `src/data/content.js` (new sections).
- **Where:** `src/pages/Corporate.jsx`, `src/data/content.js`.
- **Tests:** none automated.
- **Acceptance criteria:**
  - [ ] Above-the-fold: two hero cards labelled Preventive Health Cycle and Continuous Care Cycle.
  - [ ] Continuous Care Cycle visually nested inside a "Health Packages" section (heading + container).
  - [ ] Each cycle lists its component services with the V2-16 icons.
  - [ ] Mobile layout stacks the two cycles vertically; tablet+ shows side-by-side.
- **Depends on:** V2-16 (icons).
- **Outcome:** Strong B2B positioning; higher deal conversions (Chandan §11).

### <a id="v2-14"></a>V2-14 — Corporate pricing + lead form
- **Theme:** §5 · **Sev:** 🟡 · **Effort:** S ~45 min · **Status:** 🔵 TODO · **Sprint:** S2
- **Approach:** Surface the existing 3 `plan-corporate-*` tiers (Starter / Growth / Scale from `SUBSCRIPTION_PLANS`) with a comparison table + strong primary CTA per Chandan §11. Strengthen the lead form (posts to existing `POST /corporate/b2b/requests`, already validates `serviceTypes`, `employees`). New optional fields: `decisionTimeline`, `currentVendor`, `locations[]`. Update `server/schemas/corporate/index.js` `b2bRequestSchema`.
- **Where:** `src/pages/Corporate.jsx`, `server/schemas/corporate/index.js`.
- **Tests:** vitest — extended fields accepted; required fields still enforced.
- **Acceptance criteria:**
  - [ ] Pricing table shows Starter / Growth / Scale with monthly price + included features pulled from `SUBSCRIPTION_PLANS`.
  - [ ] Lead form accepts new optional fields without breaking existing required validation.
  - [ ] Successful submit shows a clear acknowledgement + auto-resets after 5 s.
  - [ ] All existing B2B tests still pass.
- **Depends on:** V2-13 (shared page).
- **Outcome:** Strong B2B positioning; higher deal conversions (Chandan §11).

### <a id="v2-15"></a>V2-15 — 🚨 Role-portal separation on a single domain (v0.5 revision)
- **Theme:** §6 (architecture pivot v0.5) · **Sev:** 🟠 · **Effort:** **M ~2–3 h** (was L ~6–8 h pre-v0.5) · **Status:** 🔵 TODO · **Sprint:** **S1** (pulled forward from S4 — small enough to ride with the V2-04 nav work)
- **Product priority:** still **CRITICAL** per Chandan §12 — the separation requirement stands; only the *implementation* changed.
- **Architecture decision (locked v0.5):** Single deployment at **`gohospitra.com`** (root domain). NO subdomains for providers/corporates/admin. Patient discovery and marketing live at the root (consolidates SEO ranking authority); provider, corporate, and admin portals are dedicated **unlinked routes** inside the same SPA. Patients have zero UI cue to discover the portal URLs; they are shared via onboarding emails only. Industry precedent: 1mg (`1mg.com` + `1mg.com/partner-portal`). Closes Chandan's SEO-at-root requirement AND the developer's single-deployment requirement in one move.
- **Why this is dramatically smaller than the original L ticket:** the codebase **already has** every dashboard route, role-aware `dashboardPathFor()`, and server-side `role()` middleware. The original L estimate was driven by host-aware routing + new portal middleware + CORS multi-origin + DNS work — all eliminated by the single-domain decision. What remains is ~3 small additive changes.
- **Approach:**
  - **Add 2 dedicated login routes** in `src/App.jsx`:
    - `/provider-login` → render `Login.jsx` with a `portalContext="provider"` prop (or a thin `ProviderLogin.jsx` wrapper).
    - `/corporate-login` → ditto for corporate.
    - `/admin/login` → **already exists** as `AdminLogin.jsx`. No change.
  - **Post-login routing** is already handled — `dashboardPathFor(user)` in `AuthContext.jsx` sends each role to the right dashboard. Verify it ignores the entry URL (a provider who lands on `/login` still routes to `/provider-dashboard`).
  - **Optional role-greeting per portal** — `Login.jsx` shows "Provider Sign In" / "Corporate Sign In" copy when entered via the portal-specific URL, so providers feel they're at the right place. Pure cosmetic.
  - **Patient-nav leakage audit** — confirm `Navbar.jsx`, `Footer.jsx`, `MobileBottomBar.jsx` (when V2-05 lands), `Home.jsx` and search results contain **zero** links to `/provider-*`, `/corporate-*`, `/admin*`, or any dashboard route. V2-04 already removed dashboards from the top nav.
  - **`public/robots.txt`** — add `Disallow: /provider-* /corporate-* /admin* /user-dashboard* /me` so Google never indexes portal URLs (SEO equity stays concentrated on patient content; portals stay private to direct-URL access only).
  - **Server-side stays as-is** — no new middleware, no CORS expansion, no host parsing. The existing `role()` middleware + JWT already guarantee a patient hitting `/api/marketplace/admin/*` gets 403. F1/F2 fixes already prevent cross-role privilege escalation.
- **Where:**
  - `src/App.jsx` — add `/provider-login`, `/corporate-login` routes.
  - `src/pages/Login.jsx` — optional `portalContext` prop for the role-aware greeting (or extract `ProviderLogin.jsx` / `CorporateLogin.jsx` thin wrappers).
  - `src/components/layout/Navbar.jsx`, `Footer.jsx` — visual audit (no changes expected after V2-04).
  - `public/robots.txt` — new or updated file with portal `Disallow:` rules.
  - **Not touched:** `server/index.js`, `server/middleware/`, `server/routes/auth.js`, CORS config — unchanged.
- **Tests:**
  - vitest — `dashboardPathFor({role:'provider'})` returns `/provider-dashboard`; a `provider` JWT hitting `/api/marketplace/admin/dashboard` returns `401/403` (already covered by existing role-guard tests — verify no regression).
  - Visual / manual: open `gohospitra.com/provider-login` and `gohospitra.com/corporate-login` directly — login forms render; submitting valid creds lands on the right dashboard.
  - Audit: `grep -rn '/provider-\|/corporate-\|/admin-dashboard\|/user-dashboard' src/components/layout src/pages/Home.jsx` returns no patient-side links.
- **Acceptance criteria:**
  - [ ] Single domain `gohospitra.com` in DNS — no `provider.` / `corporate.` records added.
  - [ ] `gohospitra.com/provider-login` renders a login UI; valid provider creds → `/provider-dashboard`.
  - [ ] `gohospitra.com/corporate-login` mirrors the provider behaviour.
  - [ ] `gohospitra.com/admin/login` continues working unchanged.
  - [ ] Patient top nav, mobile drawer, footer, and homepage contain **zero** links to portal-login or dashboard URLs.
  - [ ] `curl https://gohospitra.com/robots.txt` returns the `Disallow:` rules for `/provider-*`, `/corporate-*`, `/admin*`, `/user-dashboard*`, `/me`.
  - [ ] A logged-in patient who manually types `/provider-dashboard` gets redirected to their own dashboard (or sees an "access denied" surface, depending on UX preference) — already enforced server-side; verify the client redirect path.
- **Depends on:** V2-04 (nav simplification — done; secondary items already off the desktop top nav).
- **Outcome:** SEO consolidated at root domain ✓ · provider/admin portal privacy preserved ✓ · single deployment ✓ — all three objectives (Chandan §12 SEO ask + Chandan's portal-separation ask + dev team's single-deploy ask) satisfied in one architecture. Also closes deferred `HOSPITRA_REVIEW.md` **F11** (frontend route guards) since role-based dashboard access is now the formal separation mechanism.
- **Risk:** **low.** Additive changes only (2 routes + 1 robots.txt + an audit). No middleware, CORS, or topology changes. Most of the work is in `App.jsx` (a 3-line route addition) and the audit. Can ship with high confidence in S1.

### <a id="v2-16"></a>V2-16 — Icon-system audit & consistency
- **Theme:** cross-cutting · **Sev:** 🟡 · **Effort:** S ~45 min · **Status:** 🔵 TODO · **Sprint:** S2
- **Why:** Chandan §16 calls out "Icons" as a high-priority item; current usage across pages is inconsistent.
- **Approach:** Standardise on **`@heroicons/react`** (already in deps) across CTAs, service categories, navigation, and dashboards. Create a central mapping in `src/data/icons.js` (e.g. `byServiceType`, `byAction`, `byChannel`) so future tickets reuse the same vocabulary. Replace any inline `<svg>` / emoji icons with the heroicon set. Coordinate with V2-07 (services large-icon grid) so both ship the same icon vocabulary.
- **Where:** new `src/data/icons.js`; touch points across `src/pages/*` and `src/components/ui/*`.
- **Tests:** none automated.
- **Acceptance criteria:**
  - [ ] One central `src/data/icons.js` exports a mapping per logical category.
  - [ ] No inline `<svg>` or emoji icons remain in `src/pages/*` outside `src/data/content.js`.
  - [ ] All CTAs in Navbar / Footer / MobileBottomBar / BookingModal use the icons from this map.
  - [ ] Bundle size delta from this ticket is negative or neutral (tree-shaking removes duplicates).
- **Depends on:** none.
- **Unblocks:** V2-07 (services grid), V2-13 (cycle cards).
- **Outcome:** Visual consistency; faster scanability; lower bundle size by eliminating duplicate SVGs.

### <a id="v2-17"></a>V2-17 — Visual-design polish pass
- **Theme:** cross-cutting · **Sev:** 🟡 · **Effort:** M ~2 h · **Status:** 🔵 TODO · **Sprint:** S4
- **Why:** Chandan §16 lists "Visual enhancements" as high priority; this is the final polish ticket after the functional work is done.
- **Approach:** Typography pass (consistent scale across pages), colour pass (consistent semantic tokens — primary/success/warn/danger), button-style consistency, card shadow scale, animation timing tokens (reuse `src/utils/motionTokens.js`), empty states, loading states (skeletons via existing `src/components/ui/Skeleton.jsx`). Document the final tokens in `tailwind.config.js` so future work stays consistent.
- **Where:** `tailwind.config.js`, `src/utils/motionTokens.js`, polish pass across `src/pages/*` and `src/components/ui/*`.
- **Tests:** none automated.
- **Acceptance criteria:**
  - [ ] Tailwind config documents semantic colour tokens (`primary`, `success`, `warning`, `danger`, `muted`).
  - [ ] All buttons use one of three styles (primary, secondary, ghost) — no ad-hoc styling.
  - [ ] Every list/grid has a defined empty state.
  - [ ] Every data-fetching page shows a skeleton while loading.
  - [ ] Animation timings come from `motionTokens.js`, not inline `transition-` values.
- **Depends on:** V2-01 to V2-16 (final pass).
- **Outcome:** Cohesive visual identity; perceived quality lift (Chandan §16).

### <a id="v2-18"></a>V2-18 — "Hospitra Verified" badge on storefronts
- **Theme:** §4 extension (market-research sourced — see §22) · **Sev:** 🟡 · **Effort:** S ~30 min · **Status:** ⚪ NEEDS_DECISION (Q15) · **Sprint:** S2
- **Why:** Every Indian healthcare marketplace (Practo, 1mg, Apollo 24/7) surfaces a verification badge prominently — drives trust and justifies higher commission to verified providers. KYC data is already collected; we just need to surface the status.
- **Approach:** Compute `isVerified = (provider.status === 'verified')` from the existing KYC promotion flow (`maybePromoteProvider` in `routes/kyc.js`). Render a tooltip-enabled badge on `ProviderStorefront.jsx`, `Search` cards, `Compare` page, and the doctor profiles (V2-12). Badge SVG from `@heroicons/react` (V2-16 icon system).
- **Where:** new `src/components/ui/VerifiedBadge.jsx`; touch points in `src/pages/{ProviderStorefront,Search,Compare,Hospitals}.jsx` and `src/components/ui/ProviderCard.jsx`.
- **Tests:** vitest — `enrichProvider()` for a verified provider returns `verified: true`; non-verified returns `false`. Frontend snapshot/visual.
- **Acceptance criteria:**
  - [ ] Verified badge visible within 200 ms of card render.
  - [ ] Tooltip explains what was verified (KYC docs).
  - [ ] Non-verified providers do NOT show the badge.
- **Depends on:** V2-10 (storefront polish), V2-16 (icon system).
- **Outcome:** Increased trust → higher conversion (market standard).

### <a id="v2-19"></a>V2-19 — Post-booking review prompt
- **Theme:** §3 extension (market-research sourced — see §22) · **Sev:** 🟡 · **Effort:** S ~45 min · **Status:** ⚪ NEEDS_DECISION (Q17) · **Sprint:** S3
- **Why:** Backend already supports ratings (`POST /bookings/:id/rate`). Industry pattern is to prompt the user immediately after their appointment time so reviews trickle in continuously.
- **Approach:** Add a banner to `UserDashboard.jsx` showing any completed-but-unrated bookings (computed as `status in ['completed','confirmed'] AND now > date+slot AND !item.rated`). One-click opens `RateBookingModal.jsx`; submits via existing `api.rateBooking()`. Optional: schedule a notification via `addNotification(userId, 'How was your visit?', ...)` from `helpers/jobs.js` (a new `reviewPromptTick` or extension of `reminderTick`).
- **Where:** `src/pages/UserDashboard.jsx`, new `src/components/ui/RateBookingModal.jsx`, `server/helpers/jobs.js`.
- **Tests:** vitest — completed unrated booking surfaces in the user dashboard data; rating submits and `item.rated = true`; rated bookings do NOT re-prompt.
- **Acceptance criteria:**
  - [ ] Dashboard shows a "Rate your recent visit" banner for any unrated completed booking.
  - [ ] Submitting closes the banner and triggers `recomputeProviderRating()`.
  - [ ] Notification (WA / in-app per Q17) sent ~2 h after appointment end time.
- **Depends on:** V2-08 (15-min booking for precise end-time); ok to ship with existing `date+slot` parsing.
- **Outcome:** More reviews → better search ranking + trust (market standard).

### <a id="v2-20"></a>V2-20 — DPDP consent banner (legal)
- **Theme:** legal / compliance (legal-sourced — see §22) · **Sev:** 🟠 · **Effort:** S ~45 min · **Status:** ⚪ NEEDS_DECISION (Q19) · **Sprint:** S1
- **Why:** India's DPDP Act 2023 requires explicit user consent for processing personal data. Banner missing today. Practo, 1mg, and Apollo 24/7 all show this on first visit. **Legal exposure if absent.**
- **Approach:** First-visit banner asking explicit consent to "data processing for service delivery, communications, and analytics". Stored in `localStorage` as `hospitra_dpdp_consent: {version, acceptedAt}`; re-show if `version` bumps. Link to a `/legal/privacy` page (stub if no policy text provided yet). Accept → store + dismiss; decline → show a follow-up explainer ("we can't provide bookings without consent").
- **Where:** new `src/components/ui/DpdpConsentBanner.jsx`, mount in `src/App.jsx` `Layout`; new route `/legal/privacy`.
- **Tests:** none automated; manual visit-and-accept flow.
- **Acceptance criteria:**
  - [ ] Banner shows on first visit; never again unless version bumps.
  - [ ] Banner does not block the page (bottom overlay, dismissable).
  - [ ] Accept records `{version, acceptedAt}` in `localStorage`.
  - [ ] Decline path shows the follow-up explainer without blocking navigation.
- **Depends on:** none — can ship first.
- **Outcome:** Legal compliance; reduced regulatory risk.

### <a id="v2-21"></a>V2-21 — Search by doctor name
- **Theme:** §3 extension (market-research sourced — see §22) · **Sev:** 🟡 · **Effort:** XS ~20 min · **Status:** ⚪ NEEDS_DECISION (Q18) · **Sprint:** S2
- **Why:** ~30% of healthcare-marketplace queries are by doctor name (industry data). Currently `/api/marketplace/search` only accepts `specialty` and `location`. Trivial to add.
- **Approach:** Extend the existing `GET /api/marketplace/search` handler to accept `?doctor=<name>`. Server filters providers whose `doctors[].name` matches (case-insensitive substring). UI: add a "Search by doctor name" input to `Search.jsx`.
- **Where:** `server/routes/marketplace.js` (existing `/search` handler), `src/pages/Search.jsx`.
- **Tests:** vitest — `?doctor=meera` matches `Dr. Meera Nair` and returns her provider; empty `?doctor=` is ignored.
- **Acceptance criteria:**
  - [ ] Empty `?doctor=` query is ignored (no filtering).
  - [ ] Non-empty query is case-insensitive substring match against `provider.doctors[].name`.
  - [ ] Existing search behaviour unchanged when `doctor` is absent.
- **Depends on:** none.
- **Outcome:** Captures the doctor-name search pattern; matches competitor UX.

### <a id="v2-22"></a>V2-22 — WhatsApp reminder opt-in toggle (legal)
- **Theme:** legal / UX (legal-sourced — see §22) · **Sev:** 🟡 · **Effort:** S ~45 min · **Status:** ⚪ NEEDS_DECISION (Q20) · **Sprint:** S2
- **Why:** WhatsApp Business policy + DPDP both prefer opt-in. Currently every user with a booking receives WhatsApp reminders without explicit consent.
- **Approach:** Add `user.notificationPrefs: { whatsapp: true, sms: true, email: true }` to the user model (default `true` for backwards compat with existing seeds). Expose toggles in `UserDashboard.jsx` profile section. `addNotification(..., channel)` consults the user's prefs and skips outbound dispatch if the channel is disabled (in-app notifications continue regardless).
- **Where:** `server/helpers/notifications.js` (consult prefs), `server/state/index.js` (extend user model + seed defaults), `src/pages/UserDashboard.jsx` (settings UI), new `PATCH /user/notification-prefs` endpoint + schema.
- **Tests:** vitest — `addNotification(channel:'WhatsApp')` on a user with `whatsapp:false` skips outbound dispatch but still records the in-app entry; `PATCH /user/notification-prefs` updates the field.
- **Acceptance criteria:**
  - [ ] User dashboard shows toggles for WhatsApp / SMS / Email reminders.
  - [ ] Disabling WhatsApp stops outbound WA dispatch immediately on the next notification.
  - [ ] In-app notifications continue regardless of channel prefs.
- **Depends on:** none.
- **Outcome:** DPDP + WhatsApp policy compliance; user trust.

---

## 7. Sequencing — 4 sprints (~31–37 h AI build total)

| Sprint | Tickets | AI build | Theme |
|--------|---------|----------|-------|
| **S1 — Foundation, CRITICAL RULE, DPDP, portal separation** | V2-01, V2-02, V2-03, V2-04, V2-05, V2-11, **V2-20**, **V2-15 (revised v0.5)** | ~10 h | Visible polish + the CRITICAL RULE data-exposure fix + legal compliance banner + role-portal separation on root domain (small after the v0.5 architecture pivot). |
| **S2 — Search, catalog, corp, icons, badges, opt-in** | V2-06, V2-07, V2-10, V2-13, V2-14, V2-16, **V2-18**, **V2-21**, **V2-22** | ~6 h | Pure frontend on the S1 mobile baseline; icon system supports the redesigned services page; verified badge + search-by-name + WA opt-in added from market scan. |
| **S3 — Booking core + reviews** | V2-08, V2-12, V2-09, **V2-19** | ~10.5 h | Biggest behavioural change; isolated to booking. Review prompt rides on top. |
| **S4 — Final polish** | V2-17 | ~2 h | Final design polish pass. (V2-15 moved to S1 after architecture pivot dropped its effort from L to M.) |

**Gates between sprints:** suite green (`73/73 + new tests`), build green, cross-device check (§8.1 testing matrix), human security review of the diffs (same as `HOSPITRA_REVIEW.md` §1), CRITICAL-RULE checklist (§17) green for any sprint that touched provider/doctor pages.

### Priority alignment with Chandan §16

Chandan's report flags the following as **high priority**: Mobile UI fixes, Button functionality, Booking system, Location system, Services page, Provider pages, Corporate page, Icons, Visual enhancements. The sequencing above ships **all of those** within S1–S3 — with the single caveat that the **Booking system (V2-08) is in S3** because it is L-effort and waits on Q3 (doctor-availability model). If Q3 is locked early, V2-08 can run in parallel with S2 — call this out as the one priority/sequence tension.

### Per-sprint exit conditions

| Sprint | Exit conditions |
|--------|-----------------|
| S1 | All S1 tickets green (incl. V2-15); CRITICAL-RULE checklist (§17) signed off; mobile sweep visually approved on 4 device classes (§8.1); FAQ updated to explain the no-direct-contact change; **V2-15 audit complete** — no provider/corporate/admin links anywhere in patient nav (Navbar, Footer, MobileBottomBar, Home); **`public/robots.txt`** rules live; provider/corporate/admin login URLs verified reachable by direct entry. |
| S2 | Location persistence verified across reload; services page deterministic; corporate page two-cycle visually approved; icon map adopted on every touched page. |
| S3 | Booking suite ≥10 new tests; double-book scenario manually reproduced and rejected; coupon precedence (Q9) demonstrated; doctor CRUD owner-check enforced. |
| S4 | Final polish pass approved by design. (Portal-separation work moved to S1 after the v0.5 architecture pivot — see V2-15 acceptance criteria there: 2 login routes live, `robots.txt` rules verified, patient-nav leakage audit complete.) |

---

## 8. Cross-cutting concerns

- **Mobile-first:** every UI ticket designs mobile first, scales up with `sm:`/`md:`/`lg:`.
- **Accessibility:** ≥44px tap targets, focus rings visible, ARIA on the sticky bottom bar and modals.
- **Single-instance constraint (F3) unchanged** — every change is compatible with one container.
- **Tests:** every backend change ships with a vitest regression (F1/F2 pattern). Target suite ≥73 + new tests, fully green throughout.
- **Performance:** see §18 for the explicit budget.
- **Observability:** wire `logEvent()` calls per §16 — closes the leftover `OPS_RUNBOOK` item.

### 8.1 Cross-device testing matrix (Chandan §15)

| Device class | Browser | Representative widths | When to run |
|--------------|---------|------------------------|-------------|
| Android phone | Chrome (latest) | ~360 px, ~412 px | every UI ticket |
| iPhone | Safari (latest iOS) | ~390 px (iPhone 14), ~430 px (Pro Max) | every UI ticket |
| Tablet | Safari + Chrome | ~768 px | sprint end |
| Desktop | Chrome + Safari | ≥1024 px, ≥1440 px | sprint end |

Acceptance: golden-path flows (Home → Search → Book → Confirm; Provider Storefront; Doctor Profile; Corporate lead form) must complete without overlap, clipping, or hidden CTAs on each class.

---

## 9. Risks & assumptions

| Type | Detail |
|------|--------|
| **Assumption** | Backwards compatibility is not required (fresh deployment, per earlier user note). No client migration plan. |
| **Assumption** | Single-instance deployment model retained (no horizontal scaling). |
| **Assumption** | Node 14 backend constraint stays for this release; v2 does not introduce any Node 16+ features (we already ran the audit when dockerizing). |
| **Risk** | V2-08 changes the booking critical path — pilot with a feature flag before flipping for all providers. |
| **Risk** | V2-15 portal split DNS/TLS work is ops-side and not in this codebase — track separately. |
| **Risk** | V2-11 removes a feature users may expect (direct phone link); the FAQ + PR description must explain. |
| **Risk** | V2-16 / V2-17 cross-cutting polish can creep; cap each at the stated effort and defer over-runs to v2.1. |
| **Risk** | V2-08 slot format change (`"09:00 AM"` → `"09:00"`) is a data-shape change; fresh deploy means no migration, but any seed/test data must be aligned in the same PR. |

---

## 10. Out of scope (avoid scope creep)

- Native mobile apps (web is mobile-first; no React Native / Flutter in v2).
- Online payment gateway (PAY-0 — separate product decision Q8).
- Multi-instance / horizontal scaling (F3 — separate engineering effort, not in v2).
- Migrating the in-memory store to Mongo-backed reads (also F3 follow-up).
- Internationalisation / multi-language (English only for v2).
- Granular RBAC beyond the existing 4 roles.
- Real-time slot updates via WebSocket (poll-on-open is sufficient for v2).
- Provider-side analytics dashboard (impressions/clicks already tracked on ads; aggregated dashboard deferred).

---

## 11. Revision log

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| v0.1 (DRAFT) | 2026-05-19 | initial | First pass synthesising the product brief screenshot; 15 tickets; 8 open questions. |
| v0.2 (DRAFT) | 2026-05-19 | merged Chandan T B evaluation | Added §1.1 source citation, §1.2 current-state issues, per-ticket **Outcome** lines, 🚨 product-critical badge on V2-11 + V2-15, explicit doctors-included scope on V2-11, exact hierarchy phrasing on V2-12, "Continuous-under-Health-Packages" on V2-13, new tickets V2-16 (icons) and V2-17 (visual polish), §8.1 cross-device testing matrix, Q9 (coupon × corporate stacking) and Q10 (provider-side doctor CRUD). |
| v0.3 (DRAFT) | 2026-05-19 | added depth for execution | Added per-ticket **Acceptance criteria** and **Depends on / Unblocks** edges; new sub-decisions Q11–Q14; per-sprint exit conditions; new appendices §12 API contracts, §13 data-model deltas, §14 route/component map, §15 feature flags/env vars, §16 telemetry events, §17 CRITICAL-RULE compliance checklist, §18 engineering budgets, §19 dependency graph, §20 wireframe stubs, §21 glossary. |
| v0.4 (DRAFT) | 2026-05-19 | market-research review + ETA | New §22 (Appendix K: market positioning review) — added 5 tickets from market scan: **V2-18** Verified badge, **V2-19** review prompt, **V2-20** DPDP banner, **V2-21** search-by-doctor, **V2-22** WhatsApp opt-in. New §23 (Appendix L: calendar ETA) with three scenarios. Added Q15–Q25 to §3 decisions. Updated §5 status board (22 tickets), §7 sequencing, totals to ~31–37 h. Client-facing simplified version of the decisions extracted to `docs/HOSPITRA_V2_CLIENT_QUESTIONS.md` (20 Qs, gating tags). |
| v0.5 (DRAFT) | 2026-05-19 | architecture pivot (single-domain) | Locked in-chat decision: "no multiple subdomains — multiple deployments + multiple apps." Q6 and Q21 RESOLVED → single deployment at root `gohospitra.com` with **unlinked subpaths** for provider/corporate/admin portals (1mg pattern). V2-15 rewritten and shrunk from L (~6–8 h subdomain split + DNS + CORS + host middleware) to **M (~2–3 h: 2 login routes + robots.txt + nav audit)**. Moved V2-15 from S4 → S1 (now small enough to ride with V2-04 nav work). Q7 recommendation flipped (bundle into v2 launch). Total dropped from ~33 h to ~28 h; typical ETA from ~7 weeks to **~6 weeks**. Pending Chandan's confirmation in chat (SEO at root requirement is fully satisfied by the decision). |
| v0.5.1 (DRAFT) | 2026-05-19 | v0.5 consistency cleanup | Removed/updated stale subdomain & host-aware references across the doc: TL;DR (§2) now reflects 22 tickets / ~28 h / v0.5 architecture; theme §6 description rewritten; §7 sprint exit conditions (S1 + S4) updated; §14 route/component map drops `src/lib/portal.js` and `server/middleware/portal.js` rows; §15 env vars removes `VITE_ENABLE_PORTAL_SPLIT`; §16 `portal_login_rejected` telemetry redefined as client-side role-mismatch signal (was host-mismatch); §18 SEO budget switched from per-subdomain robots files to single `public/robots.txt` with path-based `Disallow`; §21 Glossary "Portal" redefined as role-scoped audience (not subdomain); §22.2/§22.4 market-positioning rows updated (1mg is the full match, not Practo's three-portal pattern); §23 milestone calendar W7+2 follow-up release row marked obsolete + DNS-records dependency removed. Zero scope or decision changes; documentation now self-consistent under v0.5. |
| _v1.0_ | _pending_ | _decisions locked_ | _Move all `NEEDS_DECISION` → `TODO`, begin S1._ |

---

# Appendices

> Reference material — does not change tickets, but every ticket points back here for the contract / schema / wireframe it needs.

## §12 — Appendix A: API contracts for new endpoints

All new endpoints follow the existing envelope: success → `{ success: true, data, message?, requestId }`; failure → `{ success: false, message, code?, errors?, requestId }`. All paths are under `/api/marketplace/` (existing namespace; preserved for v2).

### 12.1 Callback requests (V2-11)

**`POST /callback-requests`** — public; optional auth.
- **Body** (validated by `schemas/callback/index.js`):
  ```json
  {
    "providerId": "provider-...",
    "doctorId":   "doc-...",            // optional
    "contact": {
      "name":  "Jane Patient",          // 2-100
      "phone": "+91-9876543210",        // 8-20
      "email": "jane@example.com"       // optional, valid
    },
    "note": "Prefer evening callback"   // optional, ≤500
  }
  ```
- **201**:
  ```json
  { "success": true,
    "data": { "id": "callback-...", "status": "pending", "createdAt": "...", "providerName": "..." },
    "message": "Our team will call you within 24 hours." }
  ```
- **400** validation; **404** unknown providerId/doctorId.
- **Side effects:** appends to `callbackRequests` store; `addNotification(admin, ...)`.

**`GET /admin/callback-requests`** — admin only; paginated via existing `paginate()` helper. Returns the list with `provider`, `doctor`, `user` names denormalised for the admin UI.

**`PATCH /admin/callback-requests/:id`** — admin only.
- **Body:** `{ "status": "contacted"|"resolved"|"closed", "note"?: "..." }`
- **200**: updated record.
- Status enum strictly validated.

### 12.2 Coupons (V2-09)

**`POST /coupons/validate`** — public.
- **Body:** `{ "code": "SUMMER10" }`
- **200 (valid):**
  ```json
  { "success": true,
    "data": { "valid": true, "discountPercent": 10, "appliesTo": "all|services|consultations" },
    "message": "10% off applied." }
  ```
- **200 (invalid):** `{ "success": true, "data": { "valid": false, "reason": "expired"|"exhausted"|"unknown"|"out_of_window" }, "message": "..." }`
- **400** schema fail (missing/empty code).

**`POST /admin/coupons`** (only if Q4 = CRUD now).
- **Body:** `{ code, discountPercent, validFrom, validUntil, usageLimit, perUserLimit, status }`
- **201**: created coupon. Code must be unique (`409` on conflict).

**`GET /admin/coupons?status=active|all`** — paginated.

**`PATCH /admin/coupons/:id`** — partial update (status, validUntil, usageLimit). Coupons cannot be deleted once `usedCount > 0` (audit trail); use `status: 'paused'`.

**`DELETE /admin/coupons/:id`** — only if `usedCount === 0`; else `409`.

### 12.3 Saved providers (V2-11, if Q12 = backend)

**`POST /user/saved-providers`** — auth required. Body: `{ providerId }`. 201; 409 if already saved.
**`GET /user/saved-providers`** — auth required. Returns list (paginated).
**`DELETE /user/saved-providers/:providerId`** — auth required. 200 idempotent.

### 12.4 Doctor directory (V2-12)

**`GET /providers/:id/doctors`** — public.
- **200:** `{ success: true, data: [ { id, name, specialty, experienceYears, photo, languages, consultationFee } ] }` — phone deliberately omitted (CRITICAL RULE).

**`GET /providers/:id/doctors/:doctorId`** — public.
- **200:** doctor profile (no phone) + `availability` block (`workingHours`, `blackoutDates`, `slotDurationMinutes: 15`).
- **404** if doctor not found OR not owned by that provider.

**`GET /providers/:id/doctors/:doctorId/slots?date=YYYY-MM-DD`** — public.
- **200:** `{ success: true, data: { date, slots: ["09:00","09:15","09:30",...] } }` — server-computed by the §13 slot-generation algorithm.
- **400** invalid date format; **404** unknown doctor; **200 + empty array** for a blackout date.

### 12.5 Provider-side doctor CRUD (V2-12, per Q10)

**`POST /provider/doctors`** — auth, role `provider|admin`.
- **Body:** `{ name, specialty, experienceYears, languages, consultationFee, photo?, workingHours, blackoutDates? }`
- **201:** created doctor. Server attaches `providerId` from `req.user.providerId` (admin may pass `providerId` explicitly).

**`PATCH /provider/doctors/:doctorId`** — auth; ownership check (provider may only edit their own doctors; admin bypass). 200 on success; 403/404 on mismatch.

**`DELETE /provider/doctors/:doctorId`** — auth; ownership check. Soft-delete (set `active: false`) if doctor has any future bookings; hard-delete otherwise.

### 12.6 Booking — extended (V2-08)

Existing `POST /bookings` extended to accept:
- `doctorId: string` — required when the selected provider has any doctors.
- `slot: string` — must match `/^([01]\d|2[0-3]):(00|15|30|45)$/`.
- `couponCode?: string` — optional; validated per §12.2 and applied.

New error codes:
- `409 SLOT_TAKEN` — `(providerId, doctorId, date, slot)` already booked.
- `400 INVALID_SLOT_FORMAT`.
- `400 COUPON_INVALID` — with `data.reason` (expired/exhausted/unknown).

---

## §13 — Appendix B: Data model deltas

All collections live in `server/state/index.js` (in-memory authoritative, mirrored to Mongo via the write-through proxy — F3). All new collections must be added to the proxy creation block alongside the existing ones.

### 13.1 `bookings` (modified, V2-08)

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `doctorId` | string | conditional | Required when the provider has any active doctors. |
| `slot` | string | yes | New format: `HH:MM` 24-hour, minute ∈ {00,15,30,45}. Old `"10:00 AM"` format is dropped — fresh deploy, no migration. |
| `couponCode` | string | no | Stored verbatim so settlement reports can attribute discounts. |
| `couponDiscountPercent` | number | no | Snapshot of the percent applied; protects against later coupon edits. |

### 13.2 `providers.doctors[]` (extended, V2-12)

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | string | yes | Existing. |
| `name`, `specialty`, `experience`, `fee`, `rating` | existing | — | unchanged. |
| `active` | boolean | yes | New — supports soft-delete; default `true`. |
| `phone` | string | no | Stored privately for admin (Q2). **Never** in public responses (CRITICAL RULE). |
| `workingHours` | object | yes (per Q3) | Per Q11: `{ mon: [["09:00","13:00"],["15:00","18:00"]], tue: [...], ..., sun?: [] }`. Empty array on a day = closed. |
| `blackoutDates` | string[] | no | ISO `YYYY-MM-DD` strings (leave, conference, etc.). |
| `slotDurationMinutes` | number | no | Defaults to `15`; reserved for v2.1 per-doctor override. |

### 13.3 `coupons` (new collection, V2-09)

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | string | yes | `coupon-<uuid>`. |
| `code` | string | yes, unique | Uppercase A–Z 0–9, 4–20 chars. |
| `discountPercent` | number | yes | 1–100. (Q13 defers `discountFlat`.) |
| `validFrom` | ISO datetime | yes | UTC. |
| `validUntil` | ISO datetime | yes | UTC; strictly > `validFrom`. |
| `usageLimit` | number | yes | Total redemptions allowed across all users. |
| `usedCount` | number | yes | Auto-managed; starts 0. |
| `perUserLimit` | number | yes | Default 1. |
| `status` | enum | yes | `active` \| `paused` \| `expired` (auto-flipped by a daily job in v2.1). |
| `appliesTo` | enum | no | `all` \| `services` \| `consultations`. Default `all`. |
| `createdAt`, `updatedAt` | ISO | yes | |

**Index:** `code` unique sparse (matches existing `corporateCompanies.code` pattern in `db/mongo.js`).

### 13.4 `callbackRequests` (new collection, V2-11)

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | string | yes | `callback-<uuid>`. |
| `providerId` | string | yes | FK to `providers`. |
| `doctorId` | string | no | FK to a doctor under `providerId`. |
| `userId` | string | no | Present when caller is logged in. |
| `contact` | `{name, phone, email?}` | yes | |
| `note` | string | no | ≤500 chars. |
| `status` | enum | yes | `pending` \| `contacted` \| `resolved` \| `closed`. |
| `createdAt`, `updatedAt` | ISO | yes | |
| `assignedTo` | string | no | Admin user id (manual assignment in v2.1). |

**Index:** `(providerId, createdAt -1)`, `status`.

### 13.5 `savedProviders` (new collection, V2-11 if Q12 = backend)

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | string | yes | |
| `userId` | string | yes | |
| `providerId` | string | yes | |
| `savedAt` | ISO | yes | |

**Index:** `(userId, providerId)` unique.

### 13.6 Slot-generation algorithm (server, shared)

```
function generateSlots(doctor, dateISO, existingBookings):
  weekday = weekdayOf(dateISO)              // 'mon' | 'tue' | ...
  if dateISO ∈ doctor.blackoutDates: return []
  windows = doctor.workingHours[weekday] || []   // [["09:00","13:00"], ...]
  slots = []
  for each [start, end] in windows:
    t = start
    while t < end:
      slots.push(t)
      t = addMinutes(t, doctor.slotDurationMinutes ?? 15)
  taken = existingBookings
    .filter(b => b.providerId == doctor.providerId
               && b.doctorId == doctor.id
               && b.date == dateISO
               && b.status not in ['cancelled','rejected'])
    .map(b => b.slot)
  return slots.filter(s => taken.includes(s) == false)
```

Server-side `POST /bookings` re-runs the same conflict check before insert — defence in depth.

---

## §14 — Appendix C: Frontend route & component map

### 14.1 Routes (post-v2)

| Route | Portal | Auth | Component | Status |
|-------|--------|------|-----------|--------|
| `/` | user | none | `Home` | exists |
| `/about` | user | none | `About` | exists |
| `/services` | user | none | `Services` (redesigned V2-07) | modified |
| `/hospitals` | user | none | `Hospitals` | exists |
| `/corporate` | user | none | `Corporate` (redesigned V2-13/14) | modified |
| `/contact` | user | none | `Contact` | exists |
| `/search` | user | none | `Search` | exists |
| `/book` | user | none | `BookLanding` (new V2-04) | new |
| `/book/:id` | user | none | `BookingConfirmation` | exists |
| `/login` | user | none | `Login` (portal-aware V2-15) | modified |
| `/admin/login` | user | none | `AdminLogin` | exists |
| `/providers/:id` | user | none | `ProviderStorefront` (V2-10) | modified |
| `/providers/:id/doctors` | user | none | `DoctorList` (V2-12) | new |
| `/providers/:id/doctors/:doctorId` | user | none | `DoctorProfile` (V2-12) | new |
| `/user-dashboard`, `/me` | user | patient | `UserDashboard` | exists |
| `/provider-dashboard` | **provider** | provider | `ProviderDashboard` | exists |
| `/corporate-dashboard` | **corporate** | corporate | `CorporateDashboard` | exists |
| `/admin-dashboard` | user | admin | `AdminDashboard` | exists |
| `/health-records`, `/compare`, `/subscriptions`, `/ads-manager`, `/disputes`, `/sos`, `/emergency` | user | mixed | existing | unchanged |

**V2-15 routing rule (v0.5):** every route lives on the same domain `gohospitra.com`. The "Portal" column above describes the *audience* a route is intended for, not a domain. Provider/corporate/admin dashboards are reachable only via direct URL entry (no patient-side links anywhere); patient-only nav (Navbar / MobileBottomBar / Footer / Home) must never link to those routes — audited per V2-15 acceptance criteria.

### 14.2 Components added/changed

| Component | Path | Status | Ticket |
|-----------|------|--------|--------|
| `MobileBottomBar` | `src/components/ui/MobileBottomBar.jsx` | new | V2-05 |
| `LocationPicker` | `src/components/ui/LocationPicker.jsx` | new | V2-06 |
| `BookLanding` (page) | `src/pages/BookLanding.jsx` | new | V2-04 |
| `DoctorList` (page) | `src/pages/DoctorList.jsx` | new | V2-12 |
| `DoctorProfile` (page) | `src/pages/DoctorProfile.jsx` | new | V2-12 |
| `SlotGrid` | `src/components/booking/SlotGrid.jsx` | new | V2-08 |
| `CouponInput` | `src/components/booking/CouponInput.jsx` | new | V2-09 |
| `CallbackRequestModal` | `src/components/ui/CallbackRequestModal.jsx` | new | V2-11 |
| `ProviderActions` (Book/WA/Callback/Share/Save/SOS bar) | `src/components/ui/ProviderActions.jsx` | new | V2-11 |
| `UserMenu` | `src/components/layout/UserMenu.jsx` | new | V2-04 |
| `Navbar` | `src/components/layout/Navbar.jsx` | modified | V2-04, V2-15 |
| `BookingModal` | `src/components/booking/BookingModal.jsx` | modified | V2-08 |
| `ProviderStorefront`, `Search`, `Compare`, `Hospitals` (pages) | `src/pages/*` | modified | V2-11 (CRITICAL RULE), V2-10 |

### 14.3 Lib additions

| Module | Purpose | Ticket |
|--------|---------|--------|
| `src/lib/location.js` | read/write/subscribe to `hospitra_location` | V2-06 |
| ~~`src/lib/portal.js`~~ | **NOT NEEDED (v0.5)** — single-domain pivot removed host-aware routing. Role-based redirect already in `dashboardPathFor()` (`src/context/AuthContext.jsx`). | V2-15 |
| `src/data/icons.js` | central icon map | V2-16 |

### 14.4 Server additions

| Module | Purpose | Ticket |
|--------|---------|--------|
| `server/schemas/callback/index.js` | callback-request validation | V2-11 |
| `server/schemas/coupon/index.js` | coupon validation | V2-09 |
| `server/schemas/saved/index.js` | saved-providers validation (if Q12 = backend) | V2-11 |
| `server/helpers/slots.js` | shared slot-generation algorithm | V2-08 |
| ~~`server/middleware/portal.js`~~ | **NOT NEEDED (v0.5)** — single-domain pivot removed host parsing. Existing `role()` middleware in `authz.js` already gates non-matching role access. | V2-15 |
| `server/state/index.js` | extends with `coupons`, `callbackRequests`, optional `savedProviders` | V2-09, V2-11 |
| `server/routes/marketplace.js` | new endpoints per §12 | V2-08/09/11/12 |
| ~~`server/routes/auth.js` (portal-aware)~~ | **OPTIONAL (v0.5)** — clearer error message when a wrong-role user logs in at a portal-specific entry. Existing role checks already enforce access at the API level. | V2-15 |

---

## §15 — Appendix D: Feature flags & environment variables introduced

### 15.1 Frontend (Vite, build-time)

| Variable | Default | Purpose | Ticket |
|----------|---------|---------|--------|
| `VITE_HOSPITRA_WHATSAPP_NUMBER` | _required_ | Single Hospitra WA number for §V2-11 contact routing. E.164 format, no `+`. | V2-11 |
| `VITE_FIFTEEN_MIN_SLOTS` | `false` | Feature-flag the new booking flow per provider pilot. | V2-08 |
| ~~`VITE_ENABLE_PORTAL_SPLIT`~~ | — | **REMOVED (v0.5)** — single-domain pivot eliminated the need to feature-flag host-aware routing. V2-15 ships unconditionally. | V2-15 |
| `VITE_DEFAULT_CITY` | `Bangalore` | Fallback city if user denies geolocation and skips picker. | V2-06 |

### 15.2 Backend (Node, runtime)

No new backend env vars required by v2; all behaviour is data-driven. The existing `EMERGENCY_RATE_LIMIT_MAX`/`RATE_LIMIT_MAX`/`AUTH_RATE_LIMIT_MAX` stand.

### 15.3 Compose / .env.example additions

Add to `.env.example` (and document in `docs/DEPLOY.md`):

```
# v2 — frontend build-time
VITE_HOSPITRA_WHATSAPP_NUMBER=
VITE_FIFTEEN_MIN_SLOTS=false
VITE_DEFAULT_CITY=Bangalore
# (VITE_ENABLE_PORTAL_SPLIT removed in v0.5 — single-domain pivot eliminated the host-aware routing flag)
```

---

## §16 — Appendix E: Telemetry events to wire (`logEvent`)

Each is a single-line JSON via `server/observability.js#logEvent(name, props)`. Closes the leftover wiring noted in `HOSPITRA_REVIEW.md` §6.

| Event | When | Props | Ticket |
|-------|------|-------|--------|
| `booking_created` | `POST /bookings` success | `bookingId, providerId, doctorId?, userId, amount, discountPercent, couponCode?` | V2-08 |
| `booking_slot_conflict` | `POST /bookings` 409 | `providerId, doctorId, date, slot, userId` | V2-08 |
| `coupon_validated` | `POST /coupons/validate` | `code, valid, reason?` | V2-09 |
| `coupon_redeemed` | `POST /bookings` with applied coupon | `code, bookingId, discountPercent` | V2-09 |
| `callback_requested` | `POST /callback-requests` | `providerId, doctorId?, hasUser` | V2-11 |
| `provider_phone_redacted` | startup (one-off, info) | `count` of providers with `phone` in store | V2-11 |
| `portal_login_rejected` | role mismatch at a portal-specific login entry (e.g. patient credentials at `/provider-login`). v0.5: fired client-side when the post-login `dashboardPathFor()` resolves to a different portal than the entry URL — informational, not blocking. | `portalEntry, role` | V2-15 |
| `otp_sent` / `otp_failed` / `sos_dispatched` / `kyc_verified` | already mentioned in `OPS_RUNBOOK` §4 | per call site | follow-up |

**Acceptance:** the dashboard queries described in `OPS_RUNBOOK.md` §4 must return non-empty results once v2 ships.

---

## §17 — Appendix F: CRITICAL RULE compliance checklist (V2-11)

Run this **on every page and every API response** before signing off V2-11. Re-run after any merge that touches provider/doctor surface.

### 17.1 API

- [ ] `GET /api/marketplace/providers` — no `phone` in any returned provider.
- [ ] `GET /api/marketplace/providers/:id` — no `phone`; no `phone` on any nested doctor.
- [ ] `GET /api/marketplace/search` — no `phone` in any provider/service in the response.
- [ ] `GET /api/marketplace/catalog` — no `phone` anywhere.
- [ ] `GET /api/marketplace/compare?ids=...` — no `phone`.
- [ ] `GET /api/marketplace/providers/:id/doctors` — no `phone`.
- [ ] `GET /api/marketplace/providers/:id/doctors/:docId` — no `phone`.
- [ ] `GET /api/marketplace/admin/*` (admin token) — `phone` PRESENT (admin needs it for ops).

Test pattern (one vitest case per public endpoint):
```js
expect(JSON.stringify(r.body)).not.toMatch(/"phone"\s*:/);
```

### 17.2 UI

- [ ] Provider storefront — no phone in header, in services list, in doctor cards.
- [ ] Search results — no phone in any provider card.
- [ ] Compare page — no phone column.
- [ ] Hospitals listing — no phone.
- [ ] Doctor list / Doctor profile — no phone.
- [ ] `tel:` links — eliminated from all user-facing pages (admin dashboard may keep them).
- [ ] Six-action set rendered on every provider/doctor surface: Book, WhatsApp, Request Callback, Share, Save, SOS.

### 17.3 Sign-off

- [ ] CRITICAL-RULE PR description explicitly lists every page audited.
- [ ] FAQ entry added: "Why can't I see the hospital's phone number?".

---

## §18 — Appendix G: Engineering budgets

### 18.1 Performance (mobile, mid-tier Android over 4G)

| Metric | Budget | Tool |
|--------|--------|------|
| JS bundle (gzip, initial) | ≤ 500 KB | Vite build output |
| LCP | ≤ 2.5 s | Lighthouse mobile |
| TTI | ≤ 4.0 s | Lighthouse mobile |
| CLS | ≤ 0.1 | Lighthouse mobile |
| Server p95 latency (cached route) | ≤ 150 ms | morgan log + ad-hoc benchmark |

If V2-15 (portal split) breaches the bundle budget, enable per-portal code-splitting (`React.lazy`).

### 18.2 Accessibility (WCAG 2.1 AA targets)

- All interactive elements have a visible focus indicator.
- Tap targets ≥ 44 × 44 px.
- Body contrast ≥ 4.5:1; large-text contrast ≥ 3:1.
- All form inputs have an associated `<label>`.
- All modals are focus-trapped and dismissable via `Escape`.
- Live regions used for async confirmations ("Booking confirmed").

### 18.3 SEO

- Each page has a unique `<title>` and `<meta name="description">` via `react-helmet-async`.
- `public/robots.txt` (single file, served from `gohospitra.com/robots.txt`) carries `Disallow: /provider-* /corporate-* /admin* /user-dashboard* /me` so portal URLs stay out of Google's index while patient discovery pages rank freely. Single-domain pivot (v0.5) means one robots file, not per-subdomain files.
- The main user portal keeps the existing sitemap; new routes (`/book`, `/providers/:id/doctors/:doctorId`) get sitemap entries.
- Canonical URLs set per page (avoid duplicate-content from filter params).

---

## §19 — Appendix H: Inter-ticket dependency graph

```
V2-01 (CTAs)  ────► V2-11 (CRITICAL RULE / contact actions)
                    │
                    ├────► V2-10 (storefront polish)
                    └────► V2-12 (doctor directory)

V2-03 (mobile sweep) ────► V2-04 (menu) ────► V2-05 (bottom bar)
                       └─► V2-17 (final polish)

V2-06 (auto-location) ────► V2-07 (services page)
                       └──► V2-10 (storefront — distance)

V2-08 (15-min slots) ────► V2-12 (doctor booking)
                       └─► uses V2-09 couponCode at booking time

V2-09 (coupons) — independent until V2-08 wires couponCode

V2-16 (icons) ────► V2-07 (services grid)
              └──► V2-13 (corporate cycles)

V2-13 (corporate two-cycle) ─── V2-14 (pricing + lead form) share Corporate.jsx

V2-04 (menu)  ────► V2-15 (portal split — Navbar)
V2-11 (CRIT)  ────► V2-15 (portal split — CRITICAL RULE survives split)

V2-15 ────► V2-17 final polish covers the portal nav too.
```

Tickets with **no dependencies**: V2-01, V2-02, V2-03, V2-06, V2-09, V2-16.
Tickets that **must** wait on a decision: V2-05 (Q14), V2-06 (Q5), V2-08 (Q3, Q11), V2-09 (Q4, Q9, Q13), V2-11 (Q1, Q2, Q12), V2-12 (Q3, Q10, Q11), V2-15 (Q6, Q7).

---

## §20 — Appendix I: Wireframe stubs (ASCII)

> Not high-fidelity — just enough for engineering to start. Design will iterate.

### 20.1 Mobile bottom bar (V2-05)

```
┌──────────────────────────────────────┐
│                                      │
│            page content              │
│                                      │
│           (scrolls)                  │
│                                      │
├──────────────────────────────────────┤  ← fixed
│  [📅 Book Appointment ]  [💬 WhatsApp ]│
└──────────────────────────────────────┘
                                         ↑ safe-area-inset-bottom
```

### 20.2 Location modal (V2-06)

```
┌─────────── Choose your city ──────×──┐
│  📍 Use my current location          │
│  ─────────────────────────────────── │
│  🔎 [ Search city... ]               │
│                                      │
│  Top cities                          │
│  • Bangalore        • Mumbai         │
│  • Delhi NCR        • Hyderabad      │
│  • Chennai          • Pune           │
│  ...                                 │
└──────────────────────────────────────┘
```

### 20.3 15-min slot grid (V2-08)

```
Doctor:  Dr Meera Nair ▼
Date:    Mon 26 May  ▼  (← calendar)
─────────────────────────────────────────
Morning            Afternoon       Evening
[09:00] [09:15]    [13:00] [13:15] [17:00]
[09:30] [09:45]    [13:30] [13:45] [17:15]
[10:00]·[10:15]    [14:00] [14:15] [17:30]
[10:30] [10:45]    [14:30]·[14:45] [17:45]
[11:00] [✕11:15]   [15:00] [✕15:15][18:00]
...                ...             ...
─────────────────────────────────────────
Selected: 10:15 — 15 min
[ Confirm booking ]    [ Cancel ]
```
(`·` = currently selected, `✕` = already booked, dim.)

### 20.4 Doctor profile (V2-12)

```
← Back to Bangalore City Hospital
┌─────────────────────────────────────┐
│  [photo]  Dr Arjun Smith            │
│           Cardiology · 14 yrs       │
│           ★ 4.9 · ₹800 consult fee  │
│                                     │
│  Languages: English, Hindi, Kannada │
│                                     │
│  Availability  Mon–Fri · 9–13, 16–18│
│  [ See open slots → ]               │
│                                     │
│  [📅 Book]  [💬 WA]  [☎ Callback]   │
│  [🔗 Share] [♡ Save] [🚨 SOS]       │
└─────────────────────────────────────┘
```
(Phone deliberately absent. Six-action set per CRITICAL RULE.)

### 20.5 Corporate two-cycle (V2-13)

```
─────────── HOSPITRA FOR COMPANIES ───────────

┌─── Preventive Health Cycle ──────────┐
│  🩺  Annual checkups                 │
│  💉  Vaccination drives              │
│  🧪  Diagnostics                     │
│           [ Get a quote → ]          │
└──────────────────────────────────────┘

─── Health Packages ────────────────────────

┌─── Continuous Care Cycle ────────────┐
│  👨‍⚕️ Doctor consultations            │
│  🧪  On-going diagnostics            │
│  🚑  Emergency support               │
│           [ Get a quote → ]          │
└──────────────────────────────────────┘

─── Pricing ────────────────────────────────
[ Starter ] [ Growth ] [ Scale ]   …feature compare…

─── Talk to us ─────────────────────────────
[ Company name ][ Employees ][ Locations ]
[ Service types ▼ ][ Decision timeline ▼ ]
[ Submit ]
```

---

## §21 — Appendix J: Glossary

| Term | Definition |
|------|------------|
| **Portal** | A *role-scoped audience* — patient, provider, corporate, admin. v0.5 implements every portal as **unlinked subpath routes on the same root domain** `gohospitra.com` (e.g. `/provider-login` → `/provider-dashboard`). No subdomains. Patient nav never links to non-patient routes; `robots.txt` keeps them out of Google. |
| **Storefront** | A provider's public profile page (`/providers/:id`). |
| **Cycle** | One of the two corporate offerings: Preventive Health Cycle or Continuous Care Cycle (the latter sits inside the Health Packages section). |
| **Slot** | A bookable 15-minute window, written `HH:MM` in 24-hour time (e.g. `"09:15"`). |
| **Callback request** | A user's ask for Hospitra to contact them about a provider — replaces direct call/WA per the CRITICAL RULE (V2-11). |
| **CRITICAL RULE** | Chandan §7: hide all direct contact numbers for hospitals, diagnostics, and doctors; route every contact via Hospitra-mediated actions. |
| **Single-instance** | The architectural constraint that exactly one API container runs at a time (see `HOSPITRA_REVIEW.md` F3 / `OPS_RUNBOOK.md` §0). |
| **F##** | A finding from the pre-existing `HOSPITRA_REVIEW.md` (e.g. F3, F11). |
| **V2-NN** | A v2 ticket in this document. |
| **Q##** | An open decision in §3. |
| **F4 corporate code path** | The validated-coupon path that grants the corporate discount (only when the user's `corporateCode` matches a real `corporateCompanies.code`). Kept separate from V2-09 coupons. |
| **CRUD** | Create / Read / Update / Delete. |
| **DoD** | Definition of Done (§4). |
| **CTA** | Call-to-action button. |
| **TLA** | Top-level `await` (used in `server/state/index.js`; needs `--experimental-top-level-await` on Node 14). |
| **Hospitra-mediated** | Any user interaction that flows through Hospitra's infrastructure (single WA number, callback form, in-app booking) rather than direct-to-provider. |
| **BD** | Business day (Mon–Fri). All §23 calendar estimates use business days. |
| **DAU** | Daily active users. Used as a scale milestone for when the single-instance constraint becomes pressing (§22.6). |

---

## §22 — Appendix K: Market positioning review

_Added in v0.4 to validate the plan against the Indian healthcare-marketplace landscape and ensure no important pattern is missing._

### 22.1 Competitive context (India)

For a patient-↔-hospital/diagnostic marketplace with a corporate-health offering, the most relevant comparables are:

| Player | What they do | Why it's relevant |
|--------|--------------|-------------------|
| **Practo** | Doctor discovery + appointment booking + online consult + health records | Closest analogue; defines the category UX in India |
| **1mg (Tata 1mg)** | Medicines + lab tests + doctor consult | Diagnostic flow + corporate health overlap |
| **Apollo 24/7** | Apollo's superapp — meds, doctors, diagnostics, video consult | Vertically-integrated incumbent benchmark |
| **MFine / DocsApp** | Telemedicine-led | Video consult patterns (relevant for v3 scoping) |
| **Plum Insurance / Onsurity** | Corporate health benefits | Direct competitor for the Hospitra corporate page (V2-13/14) |
| **Cure.fit** | Adjacent wellness | Design-language and mobile UX reference |
| **Zocdoc** (US) | Doctor discovery + booking | Original "Practo before Practo"; CRITICAL-RULE precedent |

### 22.2 What the v2 plan gets right (matches industry standard)

| Plan item | Why it's standard | Comparable |
|-----------|-------------------|------------|
| Provider storefronts with services + ratings + photos | Universal | Practo, 1mg, Apollo |
| Mobile-first + sticky bottom CTA (V2-05) | Universal on healthcare-app UX | All |
| Auto-location with city-level fallback (V2-06) | Universal | Practo, 1mg |
| **Hide direct contact → Hospitra-mediated** (V2-11) | Standard monetisation gate for marketplaces | Practo, Zocdoc |
| 15-min slot booking (V2-08) | Standard for in-clinic visits | Practo, 1mg |
| Coupon system with limits + expiries (V2-09) | Every consumer marketplace | All |
| Corporate B2B page with lead form (V2-13/14) | Established play | Plum, Onsurity, Practo Health |
| Single-domain role-portal pattern (V2-15 v0.5) | **1mg ships exactly this** — `1mg.com` for consumers + `1mg.com/partner-portal` for partners. Practo uses a provider subdomain but keeps consumer search at root for SEO. Our v0.5 pivot combines both lessons: root domain for SEO + unlinked subpath routes for portals. | 1mg (full match), Practo (partial — same SEO logic) |

### 22.3 Identified gaps — recommend ADDING (new v0.4 tickets)

| Gap | Why it matters | New ticket |
|-----|----------------|------------|
| No prominent "Verified" badge on storefronts | KYC exists but isn't surfaced; trust signals drive conversion; competitors all surface this | **V2-18** |
| No post-booking review prompt | Backend supports reviews but no UI trigger; reviews drive search ranking + trust | **V2-19** |
| No DPDP consent banner | India DPDP Act 2023 — legal requirement; competitors all show on first visit | **V2-20** |
| Search only by specialty/location, not doctor name | Industry-standard query (~30% of searches per published Practo data) | **V2-21** |
| WhatsApp reminders sent without explicit opt-in | WhatsApp Business policy + DPDP both lean to opt-in | **V2-22** |

Total added effort: ~3 h AI build (within the ~31–37 h v0.4 total).

### 22.4 Items worth surfacing to the client (decisions Q15–Q25)

| Topic | Why to raise | Decision |
|-------|--------------|----------|
| Slot duration fixed vs configurable per doctor | Psychiatry needs 30 min; certain diagnostics need 5–10 min | Q16 |
| ~~Subdomain vs subpath for portal split~~ | **RESOLVED in v0.5** — subpath on single root domain. See V2-15 ticket card + §3 decision Q21. | ~~Q21~~ ✅ |
| Two-cycle corporate framing | Most B2B competitors lead with "Group Plans / Insurance" instead | (client doc Q12) |
| Multi-language (English vs add Hindi) | Older Indian patients strongly prefer Hindi; ~5–7 BD cost | Q22 |
| Review prompt cadence and channel | In-app vs WA vs email; default ~2 h after appointment | Q17 |

### 22.5 Out of scope for v2 — but the market expects (defer to v3)

| Capability | Why deferred | Comparable that has it |
|------------|--------------|------------------------|
| **Telemedicine / video consultation** | ~2–3 weeks + video service vendor; major scope | Practo, 1mg, MFine, Apollo |
| **Insurance integration** (cashless, claim filing) | Significant insurer partnerships; multi-week | Practo, Plum, Apollo |
| **AI symptom-checker / triage** | Emerging differentiator; LLM-API + medical-content review | Apollo (Sage), Practo (symptom assessor) |
| **Medicine ordering / pharmacy** | Deliberately out of scope per Hospitra positioning | 1mg, PharmEasy, Apollo |
| **Lab test home collection flow** | Diagnostic providers exist in v2; home-collection UX does not | 1mg, PharmEasy |
| **Native mobile app (PWA at minimum)** | Web-first is fine for launch; PWA wrap is a v2.1 candidate | All |
| **Real-time slot updates via WebSocket** | Polling is fine until concurrent booking volume warrants | Practo (eventually) |

### 22.6 Architectural items to revisit beyond v2 (existing `HOSPITRA_REVIEW.md` follow-ups)

| Item | Why it can wait | When it becomes pressing |
|------|-----------------|--------------------------|
| Multi-instance scaling (F3) | Current single-instance handles launch traffic | ~10K DAU or any planned-zero-downtime requirement |
| Payment gateway (PAY-0) | "Pay at center" is honest + simple for v2 | When >30% of bookings expect online payment |
| Mongo-backed reads (lifts the single-instance constraint) | Same as F3 | Same trigger |
| Per-portal code splitting | Bundle is fine for launch (~440 KB gz, under §18.1 budget) | If bundle exceeds 500 KB gz |
| `logEvent()` wiring into booking/OTP/SOS/KYC paths | Mostly closed by V2 telemetry (§16) but the broader observability story can deepen | When you start building dashboards in earnest |

### 22.7 Recommendations — what to tell the client

- **Keep the plan's core direction** — every theme aligns with what Indian healthcare marketplaces do; no major scope cut recommended.
- **Add the 5 small market-sourced tickets** (V2-18 to V2-22) — total ~3 h of additional AI build; meaningful trust / legal / search uplift.
- **Confirm the v3 roadmap** (telemedicine, payment, multi-instance) is acknowledged separate so it doesn't bleed into v2 scope.
- **Be explicit about Hindi** — if a Hindi-first audience is the launch target, add ~1 week to the v2 timeline (Q22). Otherwise defer.
- **Surface the 11 new decisions** (Q15–Q25) so the client confirms the gaps and scope edges before we lock the plan.

---

## §23 — Appendix L: Calendar ETA

_Added in v0.4. Engineering effort (~31–37 h AI build for 22 tickets) is easy to estimate; calendar time depends on decision turnaround, review cycles, and QA — broken down below._

### 23.1 How we estimate calendar time

Calendar conversion factors:

| Factor | Assumption (typical case) |
|--------|---------------------------|
| AI build velocity (productive supervised) | ~6–8 h per business day |
| Client decision turnaround (Q1–Q25) | 3 BD (best 1, worst 10) |
| Human security review per sprint diff | 1 BD |
| Design feedback per sprint boundary | 0–1 BD |
| Cross-device QA per UI sprint (§8.1 matrix) | 1 BD |
| Fix cycle per sprint | 0–3 BD (typical 1) |
| Pre-prod / staging smoke / production deploy | 1 BD |

### 23.2 Per-sprint calendar estimate

| Phase | AI build hours | Calendar — **best** | Calendar — **typical** | Calendar — **conservative** |
|-------|----------------|----------------------|-------------------------|------------------------------|
| Decisions locked (client reply on Q1–Q25) | – | **1 BD** | **3 BD** | **10 BD** |
| **S1** Foundation + CRITICAL RULE + DPDP + portal separation (V2-01..05, V2-11, V2-20, **V2-15 v0.5**) | ~10 h | 5 BD | 7 BD | 11 BD |
| **S2** Search/catalog/corp/icons + verified badge + search-by-name + WA opt-in (V2-06, V2-07, V2-10, V2-13, V2-14, V2-16, V2-18, V2-21, V2-22) | ~6 h | 4 BD | 5 BD | 8 BD |
| **S3** Booking core + reviews (V2-08, V2-09, V2-12, V2-19) | ~10.5 h | 6 BD | 9 BD | 13 BD |
| **S4** Final design polish (V2-17 only — V2-15 absorbed into S1 after v0.5 pivot) | ~2 h | 1 BD | 2 BD | 3 BD |
| QA + UAT + production deploy | – | 1 BD | 3 BD | 5 BD |
| **TOTAL (rounded)** | **~28 h** _(was ~33 h)_ | **~18 BD ≈ 4 weeks** | **~29 BD ≈ 6 weeks** | **~50 BD ≈ 10 weeks** |

(Weeks computed as 5 BD = 1 week + small calendar buffer.)

### 23.3 Critical path

```
Q1, Q2, Q15 lock ──► S1 (Foundation + CRITICAL RULE + DPDP) ──► S2 ──► S3 ──► S4 ──► QA ──► Deploy
                                                                      ▲
                            Q4, Q5 must lock during S1/S2 to unblock S3 booking core
                            Q21 must lock during S2 to unblock S4 portal split
```

The booking core (S3) is the longest single block. Anything that delays Q4/Q5/Q11 (booking-related decisions) also delays S3.

### 23.4 What can accelerate the timeline

| Lever | Saving (vs typical 7-week) |
|-------|----------------------------|
| Lock all decisions within 2 BD | -2 BD |
| Skip V2-15 from v2 launch (defer per Q16) | -5 to -7 BD (move portal split to v2.1) |
| Skip V2-17 visual polish (defer to v2.1) | -2 BD |
| Approve sprint deliverables async (no synchronous review meetings) | -2 to -4 BD |
| Reduce cross-device QA to a single device pass | -1 to -2 BD (with quality risk) |

Maximum compression achievable while still shipping responsibly: **~4 weeks calendar**.

### 23.5 What can slow it down (risks)

| Risk | Calendar cost if it materialises |
|------|----------------------------------|
| Decisions take >5 BD to lock | +5 BD |
| Q5 = configurable slot durations (more work in V2-08) | +1–2 BD |
| Q17 = add Hindi to v2 launch | +5–7 BD (translation + UI) |
| Q9 = integrate payment gateway in v2 | +5–10 BD + external account |
| Design iteration on V2-17 takes 2+ rounds | +3–5 BD |
| Cross-device QA finds regressions | +2–4 BD per occurrence |
| Multi-language scope creep beyond Hindi | +5–10 BD |
| Q6 portal split = three separate deployments instead of one | +5 BD |

### 23.6 Recommended external commitment

For external / business communication we'd commit to (v0.5 update — V2-15 is now bundled because the architecture pivot dropped its effort):

- **v2 launch (V2-15 included as a single-domain unlinked-route implementation):** **5–6 weeks calendar** from decisions lock.
- Add **+1 week** if Q17 = include Hindi.
- Add **+1–2 weeks** if Q9 = integrate payment gateway in v2.

These commitments sit comfortably in the typical band with a small buffer for fix cycles. The v0.5 architecture pivot saved ~5 BD vs the pre-v0.5 estimate because the old V2-15 was a subdomain split with DNS/CORS/host-middleware work; the new V2-15 is just 2 login routes + a `robots.txt` + a nav-leakage audit.

### 23.7 Milestone calendar (typical 7-week scenario, V2-15 deferred per Q16)

Week 0 = decision-lock starts; assumes decisions locked by W1 end.

| Week | Milestone | What ships at the boundary |
|------|-----------|---------------------------|
| W1 | Decisions locked → Sprint 1 kicks off | Plan locked at v1.0 |
| W2 | S1 dev complete; design + security review; S2 starts | Mobile-first foundation + CRITICAL RULE in staging |
| W3 | S2 dev complete (search/catalog/corp/icons + badge + opt-in); review; S3 starts | Personalised browse experience in staging |
| W4 | S3 — booking core build (V2-08 the heavy item) | mid-sprint demo: doctor selector + 15-min grid |
| W5 | S3 dev complete (booking + coupons + doctors + reviews); review; S4 starts | End-to-end booking on staging |
| W6 | S4 dev complete (portal split + polish); review; QA | Pre-prod parity |
| W7 | UAT → production deploy. **Live.** | v2 publicly available — patient site + role-portal routes all on `gohospitra.com` |
| ~~W7+2~~ | **OBSOLETE (v0.5):** V2-15 is bundled into S1 after the single-domain pivot; no follow-up release needed. Row kept for revision history. | — |

For the **5-week optimistic** scenario: collapse W2-W3 (rapid decisions + async reviews), bundle QA into the last day of S4. Achievable if the client is highly responsive and the team is freed from synchronous meetings.

For the **10-week conservative** scenario: assume 2 BD of fix-cycle drag per sprint + 10 BD for decision turnaround + multiple design iterations on V2-17.

### 23.8 Dependencies on you (the client)

- Lock Q1–Q25 decisions (target: ≤ 3 BD).
- Provide the Hospitra WhatsApp business number (Q1) — gates V2-11 and V2-05.
- ~~Add 2 DNS records before W6 if Q15 = subdomains.~~ — **OBSOLETE (v0.5):** subdomain split was abandoned; only the root domain `gohospitra.com` is needed (already in place via `docker-compose`/DNS).
- Be available for one ~30-min review at each sprint boundary (4 total over 6 weeks) — or pre-approve async sign-off.
- Provide privacy-policy copy for `/legal/privacy` (V2-20) — can be a placeholder if pending legal review.
- Provide Razorpay credentials if Q9 = integrate gateway in v2 (else not needed).

If any of the above slips, every dependent ticket shifts by the same amount.

