# Hospitra UI/UX Deep Revamp Plan v2 — "Royal Aurora"

**Goal:** Complete the full-platform revamp by re-anchoring the entire visual identity on the
**actual Hospitra logo colors** (deep royal indigo + white "H-smile" mark), finishing every page
to the same standard, hardening the global systems (z-index, icons, a11y, performance), and
closing with a zero-bug QA regime.

**Supersedes:** `docs/UI_UX_REVAMP_PLAN.md` (v1 "Aurora Glass"). v1's foundation is **already
largely executed** — this plan builds on it, it does not restart it.

**Design intelligence source:** `ui-ux-pro-max` skill — Marketplace/Directory pattern
(search-is-the-CTA), "Accessible & Ethical" + "Trust & Authority" styles for healthcare,
UX rule priorities 1–10 (accessibility and touch CRITICAL).

---

## 0. Where We Are (measured 2026-07-17)

What v1 already delivered (verified in the working tree):

- Token sheet in `src/index.css` `:root` (brand/aqua/mint/ink, glass surfaces `--glass-1..3`,
  elevation `--e1..3`, `@supports` no-blur fallback).
- Lexend + Source Sans 3 loaded and preloaded in `index.html`; aurora body canvas applied.
- Page hex debt nearly paid: only `Emergency.jsx` (13), `About.jsx` (10), `Hospitals.jsx` (4),
  `Corporate.jsx` (3) still carry inline hex. `index.css` has 215 raw hex, but ~65 of those are
  the exempt NotFound TV scene (lines ~1506–1880) and ~35 are the token definitions themselves.
- Zero `fetch()` outside `src/lib/api.js`; zero `dangerouslySetInnerHTML`. Build green
  (`vite build` 1.9 s), server tests unaffected.
- `Toast` has `role="status"` + `aria-live="polite"`; `WorkspaceUI` has aria coverage;
  reduced-motion kill-switch at `index.css:128`.

What is **not** done — the subject of this plan:

| Gap | Evidence |
|---|---|
| Palette is aqua/cyan co-primary, not logo-anchored | Focus rings, scrollbar, glows, gradients all lean `#0891b2` cyan; logo is royal indigo `#2d3876` + white |
| Brand assets contradict each other | `public/favicon.svg` is **teal** (`#0d9488→#14b8a6`); `logo.svg` tile is `#2a3990`; master `logo.jpeg` measures `#2d3876`; `index.html` uses the JPEG as favicon |
| ~43 emoji used as icons across 12 files | `AdminDashboard` (12), `UserDashboard` (6), `ProviderStorefront`/`Emergency`/`CorporateDashboard` (4 each), `Services`/`ProviderDashboard`/`Compare` (3 each), `Subscriptions`/`PackageBooking`/`ProviderCard`/`BookingModal` (1 each) |
| Z-index zoo | `z-[10000]`, `z-[3000]`×3, `z-[2000]`, `z-[300]`, `z-[200]`, `z-[120]`×3, `z-[110]`×8, `z-[90]`, `z-[80]` alongside the sane 10/20/30/40/50 |
| No code splitting | `App.jsx` has no `React.lazy`/`Suspense`; single 705 KB JS chunk (162 KB gzip) for 36 routes |
| Navbar a11y | 0 `aria-*` attributes in `Navbar.jsx` (mobile menu state, current-page not announced) |
| No dark mode | Token sheet makes it cheap; still doubles QA (optional Phase 8) |

---

## 1. Brand Ground Truth — the Logo Is the Palette

Measured from `public/logo.jpeg` (dominant pixels `#2d3876` / `#2c3775`, mark `#ffffff`) and
`public/logo.svg` (tile `#2a3990`, wordmark `#1a235a`):

| Brand fact | Value | Role |
|---|---|---|
| **Hospitra Royal** | `#2d3876` | Canonical brand color (logo field) |
| **Wordmark Ink** | `#1a235a` | Deep navy — headings, footer, dark surfaces |
| **Mark White** | `#ffffff` | The H + smile — reversed content on royal |
| **The smile arc** | white curve + arrow | Signature motif (see §3) |

### 1.1 Logo-anchored primary ramp (replaces current `primary` scale)

Single source of truth: `:root` in `index.css`; `tailwind.config.js` `primary` re-pointed at the
same values. Ramp generated around the measured anchor, every step contrast-verified before merge:

```
--royal-25:  #f6f7fb   /* page tints */
--royal-50:  #edeff8
--royal-100: #d9def0
--royal-200: #b3bde1
--royal-300: #8b99cf
--royal-400: #6375b8   /* decorative only (fails AA on white for text) */
--royal-500: #47589f   /* links, secondary interactive */
--royal-600: #354288   /* hovers, active states */
--royal-700: #2d3876   /* ← LOGO ANCHOR: primary buttons, brand fills, focus ring */
--royal-800: #1a235a   /* ← WORDMARK: headings, footer bg, dark-glass base */
--royal-900: #131945   /* deepest — hero/footer gradients */
```

### 1.2 Supporting palette (demotions and semantics)

- **Aqua/cyan → demoted from co-primary to "care accent".** Keep `--aqua-*` tokens but use only
  for: secondary data-viz series, telemedicine/live indicators, subtle gradient *ends*
  (royal→aqua). It leaves: focus rings, scrollbar, selection, primary glows — all become royal.
- **Mint `#059669`** — success/health only. **Rose `#dc2626`** — destructive/SOS only (SOS stays
  solid, never translucent). **Amber `#f5b740`** — star ratings and small highlights only.
- **Semantic tokens** (new, so components stop reaching for raw ramps):
  `--color-primary`, `--color-primary-hover`, `--color-ring`, `--color-success`,
  `--color-danger`, `--color-warning`, `--color-surface`, `--color-ink/-muted`.

### 1.3 Token-level re-anchor = the whole-app flip

Because v1 routed ~80% of the look through CSS vars, the re-anchor is a **~30-line token edit**
plus targeted fixes, not a page-by-page rewrite:

| Token / site | From (cyan era) | To (royal era) |
|---|---|---|
| `:focus-visible` outline (`index.css:118`) | `var(--aqua-700)` | `--royal-700` on light; white 2px on dark-glass surfaces |
| Scrollbar thumb gradient | brand→aqua | `--royal-700 → --royal-500` |
| `::selection` | `#a5f3fc` cyan | `--royal-100` bg / `--ink-900` text |
| `--card-hover-border` / `--card-hover-shadow` | cyan `rgba(34,211,238,…)` | `--royal-300` border + `--royal-glow` `0 8px 32px rgba(45,56,118,0.20)` |
| `--aqua-glow(-strong)` call sites | cyan glow | `--royal-glow`; keep a *small* aqua glow only on telemedicine "live" affordances |
| `grad-primary/-cta/-warm` (tailwind) | indigo→cyan | `#131945 → #2d3876 → #47589f` (royal monochrome depth); `grad-warm` may end in aqua at ≤20% stop |
| Aurora body canvas | cyan-dominant orbs | royal-dominant: `rgba(45,56,118,.10)` + `rgba(99,117,184,.08)` orbs, one mint orb ≤6%, one aqua orb ≤6% |
| `motionTokens.js` `magneticGlow` rgba | teal hardcode | `var(--royal-glow)` |
| Tailwind `primary` scale | `#3447a6/#2a3990…` | §1.1 ramp |
| `theme-color` meta (missing) | — | add `<meta name="theme-color" content="#2d3876">` |

**Contrast gates baked in:** body text on glass = `--ink-900` (≥7:1); `--royal-500` is the
lightest step allowed for text on white (verify ≥4.5:1); white text allowed only on ≥`--royal-600`;
muted `--ink-500` never on `--glass-1`.

---

## 2. Brand Asset Fixes — ❌ CANCELLED (owner directive 2026-07-17)

> **Do not modify the logo or its asset files.** `public/logo.jpeg`, `public/logo.svg`,
> `public/favicon.svg` and every logo usage (Navbar/Footer `<img src="/logo.jpeg">`,
> `index.html` icon links) stay exactly as they are. The items below are kept only as a
> record of what was proposed and explicitly rejected.

1. **Regenerate `public/favicon.svg`**: royal `#2d3876` rounded tile + white H-smile mark
   (adapt the mark paths from `logo.svg`). Delete the teal gradient version. Point
   `index.html` `<link rel="icon">` at it (keep JPEG only as `apple-touch-icon` fallback).
2. **Fix `public/logo.svg`**: unify tile to `#2d3876`; convert the `<text>Hospitra</text>`
   (Inter, may not be installed on viewers' machines) to a path or set
   `font-family` to the loaded Lexend stack; wordmark fill `#1a235a`.
3. **`index.html`**: add `theme-color`, `og:image` → logo, and verify preloaded font weights
   match actual usage (drop unused weights).
4. **Navbar/Footer/PageTransition** logo usage: one `<Logo />` component (`components/ui/`),
   SVG inline for crisp rendering + `currentColor` variants (full-color, all-white for dark
   surfaces, mark-only). No more mixed jpeg/svg usage.

---

## 3. Signature Motifs — make it unmistakably Hospitra

Generic glass looks like any 2026 SaaS. The logo gives us ownable elements:

- **The Smile Arc**: the logo's white curve+arrow becomes a reusable SVG motif —
  section-heading underline (short arc under `section-title` keywords), the loading spinner
  (arc sweep), empty-state illustration base, and the `PageTransition` reveal (arc wipe instead
  of flat curtain). One `SmileArc` component, `currentColor`, 3 sizes.
- **H-grid watermark**: ultra-faint (≤4% opacity) repeating H-mark pattern on dark-glass heroes
  and the footer — texture without noise.
- **Royal→white reversal rule**: primary CTAs are solid royal with white text (mirrors the
  logo's field/mark relationship); secondary actions are glass with royal text. One primary CTA
  per screen (marketplace pattern: on Home, the **search bar is the CTA**).
- **Verified-care badge**: `VerifiedBadge` recolored to royal field + white check — reads as a
  mini-logo, reinforcing trust in every listing card.

---

## 4. Global System Hardening (bug-preventing infrastructure)

### 4.1 Z-index scale (fixes a real stacking-bug class)

Formal tokens in `index.css`, then migrate every occurrence:

```
--z-raised: 10   /* in-card layers, sticky table headers */
--z-sticky: 20   /* sticky toolbars/filters */
--z-nav:    40   /* navbar */
--z-float:  50   /* EmergencyFloat, SupportWidget, ScrollProgress */
--z-drawer: 60   /* drawers, mobile nav sheet */
--z-modal:  70   /* Modal, ConfirmDialog, BookingModal */
--z-toast:  80   /* Toast */
--z-top:    90   /* ConsentBanner, SOS overlays — nothing above this */
```

Migration map (all found in current tree): `z-[10000]`, `z-[3000]`×3, `z-[2000]` → `--z-top`/
`--z-toast`/`--z-modal` per role; `z-[300]`, `z-[200]`, `z-[120]`×3, `z-[110]`×8, `z-[90]`,
`z-[80]` → nearest semantic tier. Exit grep: `grep -rE 'z-\[[0-9]{3,}\]' src/` returns 0.

### 4.2 Icon system — kill the 43 emoji

Per skill rule `no-emoji-icons` (emoji are font-dependent, untinatable, inconsistent
cross-platform):

- Extend the existing inline-SVG icon approach (`FilledIcon.jsx` pattern) — **no new dependency**;
  Heroicons-style 24px outline paths, stroke 1.75, `currentColor`.
- Replace file-by-file (counts from §0 table); `EmptyState` in `WorkspaceUI` gets a proper SVG
  illustration slot. Decorative emoji inside *copy strings* may stay only if genuinely textual
  (rule of thumb: if it sits in a `<span>` doing an icon's job, it goes).
- Exit grep: emoji scan over `src/pages src/components` returns 0 icon-role usages.

### 4.3 Accessibility hardening (WCAG 2.2 AA floor)

- **Navbar**: `aria-expanded`/`aria-controls` on the mobile toggle, `aria-current="page"` on the
  active link, Escape closes the sheet, focus returns to toggle. Add a **skip-to-content link**
  (first tabbable, visible on focus).
- **Focus ring**: royal 2px + 2px offset everywhere (§1.3); verify visible on glass, on royal
  fills (switch to white ring), and on images.
- **Forms** (Login, ChangePassword, Contact, BookingModal, dashboard editors): visible labels
  (no placeholder-only), inline validation on blur, error text under the field with
  `role="alert"`, `autocomplete`/`inputmode` attributes, password show/hide toggle,
  focus jumps to first invalid field on submit.
- **Touch targets** ≥44×44px: sweep icon buttons (table row actions, carousel arrows, close
  buttons) — pad hit areas, don't grow glyphs.
- **Tables/stats**: `font-variant-numeric: tabular-nums` on all numeric cells and stat tiles
  (prevents jitter with `AnimatedCounter`); `scope="col"` headers; `aria-sort` where sortable.
- **Motion**: every new animation goes through `motionTokens.js`; reduced-motion block stays the
  single kill-switch. Marquee gets pause-on-hover/focus.
- **Color-not-only**: status pills (`StatusPill`) pair color with icon or text — audit all
  tone classes.

### 4.4 Performance (the 705 KB problem)

- **Route-level code splitting**: `React.lazy` every route in `App.jsx` except `Home`;
  `Suspense` fallback = existing `Skeleton` page shell (no spinner flash, no CLS). Keep
  `AnimatePresence` transitions working (lazy inside the routed element, not around the router).
  Target: initial JS < 300 KB raw, dashboards load their own chunks.
- **Blur budget** (from v1, keep enforcing): ≤8 `backdrop-filter` surfaces per viewport; long
  lists use solid glass-toned cards.
- **Images**: explicit `width/height` or `aspect-ratio` on all `<img>` (CLS < 0.1),
  `loading="lazy"` below the fold.
- **Fonts**: already `display=swap` + preload — trim to used weights only.
- Budget check per phase: Lighthouse on Home + one dashboard: Perf ≥ 85, A11y ≥ 95, CLS < 0.1.

---

## 5. Page-by-Page Deep Pass

Rule unchanged from v1: **restyle JSX/classNames only — never touch hooks, handlers, `api.*`
calls, labels, or copy.** Pages inherit §1–4 automatically; this pass finishes bespoke sections.

### 5a. Emergency-critical (do first — highest stakes, most debt)
- **`Emergency.jsx`** (13 hex, 4 emoji, 512 lines): convert all hex to tokens at *higher*
  contrast than the rest of the app; SOS button solid rose, largest touch target on page, zero
  translucency on critical actions; emoji → SVG; test at 375px under stress-layout (long
  addresses, no location permission).
- **`EmergencyFloat` / `/sos` route**: same rules; float sits at `--z-float`, never occluded by
  toasts.

### 5b. Marketing/content — `Home`, `About` (10 hex), `Services` (1,183 lines), `Corporate` (3
hex), `Hospitals` (4 hex), `Subscriptions`, `Contact`, `Doctors`, `Compare`, `Telemedicine`,
`HealthRecords`, `Ambulance`, `Disputes`, `AdsManager`, `Privacy`, `Terms`.
- Home hero: glass search bar as the single primary CTA (marketplace pattern), popular-searches
  chips, trust strip (providers count, verified badge motif) on a frosted royal band.
- Smile-arc underlines on section headings; royal reversal rule on all CTAs; hex → tokens;
  section rhythm on the 8-pt scale (`py-16/24` desktop, `py-10/14` mobile).
- `Compare`: sticky first column + frosted sticky header; tabular-nums.

### 5c. Auth — `Login` (1 hex), `ProviderLogin`, `AdminLogin`, `ChangePassword`, `/corporate-login`.
- Centered `--glass-3` card over royal aurora; §4.3 form rules (labels, blur validation,
  password toggle, autocomplete); same fields/handlers byte-identical.

### 5d. Booking/commerce — `ProviderStorefront` (650), `PackageBooking` (678),
`BookingConfirmation`, `PaymentSuccess`, `BookingModal`.
- Multi-step progress indicator (skill rule `multi-step-progress`) in `BookingModal` and
  `PackageBooking`; frosted order-summary sidebar; royal glow on pay/confirm CTA only;
  success states use the smile-arc draw-in animation. Flow logic untouched.

### 5e. Dashboards — `AdminDashboard` (2,800 lines, 12 emoji), `ProviderDashboard` (2,082),
`CorporateDashboard` (1,103), `UserDashboard` (1,166), `DoctorDashboard`.
- Shared `.ws-sidebar` dark-glass rail (royal-900 base, white active pill) applied to all five;
  structure/labels stay per-dashboard as-is.
- Stat tiles: glass + tabular-nums + trend affordance; tables: frosted sticky header, row hover
  tint `--royal-25`, ≥44px row actions; emoji → SVG.
- **No refactor** of ProviderDashboard's tab system or any data flow — style only.
- Charts (if/where present): royal as first series, aqua second, mint third; legends + tooltips;
  never color-only encoding.

### 5f. NotFound — keep the retro-TV easter egg untouched except backdrop token.

**Exit per group:** routes smoke-tested 375/768/1440; `grep -rE '#[0-9a-fA-F]{3,6}' src/pages/<group>`
→ 0 (NotFound exempt); build green.

---

## 6. Optional Phase 8 — Dark Mode (explicit go/no-go)

The token sheet makes dark mode a `[data-theme="dark"]` re-map (royal ramp inverts to
lightened tints for text, `--glass-*` become `rgba(19,25,69,…)` navy glass, aurora canvas goes
deep-royal). **Not started without an explicit decision** — it doubles the QA matrix. Scoped
here so the token work in §1 doesn't have to be redone if approved.

---

## 7. Zero-Bug Regime

### 7.1 Hard guardrails (inherited from v1, still binding)
G1 no `/server` changes · G2 no visible-string changes · G3 all data flows through
`src/lib/api.js`, handlers untouched · G4 no `dangerouslySetInnerHTML`, no new deps, no new
CDNs · G5 no half-migrated pages at phase close · G6 build + tests green every phase ·
G7 a11y floor (contrast/focus/reduced-motion) · G8 no TS/Redux/new frameworks.

### 7.2 Automated exit gates (run at every phase close — these are commands, not vibes)

```bash
npm run build                                   # green, no new warnings
cd server && npx vitest run                     # still 62 passing (proves server untouched)
grep -rn 'dangerouslySetInnerHTML' src/         # 0
grep -rn 'fetch(' src/pages src/components      # 0
grep -rE 'z-\[[0-9]{3,}\]' src/                 # 0 after Phase 2
grep -rE '#[0-9a-fA-F]{3,6}' src/pages          # 0 except NotFound after Phase 4
grep -rlP '[\x{1F300}-\x{1FAFF}]' src/pages src/components  # 0 icon-role after Phase 2
```

### 7.3 Manual smoke matrix (every phase)
- All 36 routes load at **375 / 768 / 1440 px** — no horizontal scroll, nothing under the navbar,
  no invisible text on glass.
- Auth round-trip (login → dashboard → logout) for user/provider/admin; one booking reaches
  confirmation; SOS flow reachable and legible.
- Keyboard-only pass on Navbar, one form, one modal (focus visible, Escape works, no traps).
- macOS reduced-motion toggle: transitions collapse gracefully.
- Contrast spot-checks with a checker on the worst cases: muted text on `--glass-1`, white on
  `--royal-500` (must fail → not used), `--royal-500` text on white.

### 7.4 Rollout order

| Phase | Scope | Files | Risk | Est. |
|---|---|---|---|---|
| 1 | Token re-anchor (§1) + brand assets (§2) + motifs base (§3) | `index.css`, `tailwind.config.js`, `index.html`, `motionTokens.js`, `public/*`, new `Logo`/`SmileArc` | Low — reversible in one commit | 1 session |
| 2 | Z-index scale + icon system + Navbar/skip-link a11y (§4.1–4.3) | `components/`, targeted page lines | Low-med | 1–2 |
| 3 | Code splitting + perf budget (§4.4) | `App.jsx`, image sweep | Med (test transitions) | 1 |
| 4 | Emergency + marketing + auth sweeps (§5a–5c) | pages | Low | 1–2 |
| 5 | Booking/commerce (§5d) | pages + `BookingModal` | Med (revenue path — extra smoke) | 1 |
| 6 | Dashboards (§5e) | 5 large pages | Med (file size) | 2 |
| 7 | Full QA pass (§7.2–7.3) + Lighthouse + `/security-scan` | — | — | 0.5 |
| 8 | Dark mode (optional, needs explicit go) | tokens + QA | Med | 1–2 |

One branch/PR per phase so any regression bisects to a single layer.

---

*Prepared 2026-07-17 · grounded in: measured logo pixels (`#2d3876`), `public/logo.svg` /
`favicon.svg` audit, live token sheet in `src/index.css` (2,763 lines / 215 hex), per-page hex +
emoji + z-index census of all 31 page files and 32 ui components, 36-route inventory from
`App.jsx`, current bundle profile (705 KB main chunk), and the ui-ux-pro-max design database
(marketplace pattern, healthcare trust styles, UX rules 1–10).*
