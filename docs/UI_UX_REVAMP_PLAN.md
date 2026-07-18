# Hospitra UI/UX Revamp Plan — "Aurora Glass"

**Goal:** Give the entire webapp a visibly new identity — a polished, layered **glassmorphism** look
("Aurora Glass") — while changing **zero** backend behavior, API contracts, routes, labels, or copy.
This is a pure presentation-layer revamp executed on top of the existing token/class system.

**Design intelligence source:** `ui-ux-pro-max` skill (glassmorphism style spec, healthcare palettes,
Corporate Trust / Medical Clean typography pairings, UX rule priorities 1–10).

---

## 0. Hard Guardrails (read before every phase)

| # | Rule | How it's enforced |
|---|------|-------------------|
| G1 | **No backend changes.** No file under `/server` is touched. | Diff review per PR. |
| G2 | **No renaming on UI.** Every label, heading, button text, nav item, toast message stays byte-identical. Only classes/styles/markup structure change. | Grep visible strings before/after; snapshot key pages. |
| G3 | **No API-flow changes.** All calls stay through `src/lib/api.js`; no `fetch()` added; no payload/handler logic touched. Data fetching, state, and handlers in pages are copied over untouched when JSX is restyled. | Code review checklist per page. |
| G4 | **No vulnerabilities.** No `dangerouslySetInnerHTML`, no new deps with install scripts, no external font/script CDNs at runtime beyond existing Google Fonts pattern in `index.html`, no href injection (keep `safeLinks.js` usage). | `/security-scan` after each phase. |
| G5 | **No stale UI left behind.** Every phase ends with a sweep: any page still on the old look is listed and finished before the phase closes. Old classes are *restyled in place*, so pages can't be "half-migrated". | Phase exit checklist (§8). |
| G6 | **No bugs left behind.** `npm run build` green + manual smoke of every route at 375/768/1440 px after each phase. `cd server && npx vitest run` stays 62 passing (proves no accidental server touch). | Phase exit checklist (§8). |
| G7 | **Accessibility floor:** text contrast ≥ 4.5:1 on glass surfaces, visible focus rings, `prefers-reduced-motion` respected (block already exists in `index.css:74-81` — keep it working with new animations). | Contrast-check the token sheet once; spot check pages. |
| G8 | **Stack discipline:** no TypeScript, no Redux, no new UI framework. Tailwind 3 + Framer Motion + plain JSX only. Zero-or-minimal new deps (target: zero). | — |

**Key strategic insight that de-risks everything:** ~80% of the app's look is defined in exactly
four places — `src/index.css` (2,625 lines, all `.h-*` / `.hp-*` / `.card-*` / `.section-*` classes),
`tailwind.config.js` (palette, shadows, animations), `src/utils/motionTokens.js`, and
`src/components/ui/` + `Navbar`/`Footer`. **Restyling those in place re-skins most pages without
editing them**, which is how we avoid stale UI, broken flows, and regressions.

---

## 1. The New Visual Language — "Aurora Glass"

A calm, premium, medical-grade glass system: deep indigo brand retained for trust, shifted onto a
luminous teal-cyan atmosphere with frosted, layered surfaces.

### 1.1 Color tokens (CSS variables, single source of truth)

Defined once in `:root` in `index.css`; Tailwind palette in `tailwind.config.js` re-pointed at the
same values so both utility classes and custom CSS agree.

| Token | Value | Role |
|---|---|---|
| `--brand-600` | `#2a3990` → keep scale, cool it slightly toward `#2f3ba8` | Primary actions, links (keeps brand recognition, avoids "different app but same colors" flatness) |
| `--aqua-500` | `#0891B2` | New co-primary: medical cyan (from healthcare palette DB) — gradients, active states, glows |
| `--mint-500` | `#059669` | Success / health accent (WCAG-checked) |
| `--sun-400` | `#f5b740` | Existing brand amber, demoted to small highlights only |
| `--ink-900/700/500` | `#0b1226 / #334155 / #64748b` | Text hierarchy |
| `--rose-600` | `#dc2626` | Destructive/SOS (unchanged semantics) |
| **Glass surfaces** | | |
| `--glass-1` | `rgba(255,255,255,0.55)` + `blur(14px)` | Base cards |
| `--glass-2` | `rgba(255,255,255,0.72)` + `blur(18px)` | Elevated cards, popovers |
| `--glass-3` | `rgba(255,255,255,0.88)` + `blur(24px)` | Modals, navbar-on-scroll |
| `--glass-stroke` | `rgba(255,255,255,0.65)` outer + `rgba(148,163,184,0.22)` inner | 1px dual border = the "polished edge" |
| `--glass-highlight` | `linear-gradient(120deg, rgba(255,255,255,0.5), transparent 40%)` | Top-edge light reflection on every glass card |
| **Canvas** | Aurora mesh: layered radial gradients of aqua/indigo/mint at 6–10% opacity over `#f2f7fb` | Replaces current body gradient (`index.css:35-39`) — this is what makes glass *visible* |
| Dark-glass counterpart | `rgba(13,18,38,0.62)` panels for hero/footer/sidebar | Depth contrast between light-glass and dark-glass zones |

Contrast rules baked into tokens: body text on `--glass-1` is `--ink-900` (≥ 7:1); muted text
`--ink-500` only on `--glass-2/3`. Verify once with a contrast tool, then the whole app inherits it.

### 1.2 Typography

Swap Inter → **Lexend (headings) + Source Sans 3 (body)** — the "Corporate Trust" pairing
(healthcare/accessibility-optimized). One change in `index.html` (font link) +
`tailwind.config.js:6-12` (`font-display: Lexend`, `font-sans: Source Sans 3`) + `--font-ui` split
into `--font-display`/`--font-body` in `index.css`. `font-display: swap`, preload the two critical
weights only. Type scale unchanged (no layout shift); headings keep `-0.02em` tracking.

*This single change is the biggest "different app" signal for the lowest risk.*

### 1.3 Shape, depth, and light

- **Radius:** cards `20px`, modals/heros `28px`, pills `999px` (near current — avoids layout breakage).
- **Elevation scale (replaces ad-hoc shadows in `tailwind.config.js:123-133`):**
  `--e1` ambient `0 2px 12px rgba(15,23,42,.05)` → `--e2` card `0 12px 32px rgba(23,37,84,.10)` →
  `--e3` floating `0 24px 64px rgba(23,37,84,.16)` + colored glow `0 8px 32px rgba(8,145,178,.18)` on primary CTAs only.
- **Every glass card gets:** backdrop blur, dual border, top highlight, and a 0.5px inner
  `box-shadow: inset 0 1px 0 rgba(255,255,255,.7)` — this quartet is what reads as "polished glass" rather than "transparent div".
- **Backdrop-filter budget:** max ~8 blurred surfaces per viewport; large scrolling lists use
  *solid* `--glass-3`-colored cards (no blur) to keep 60fps — glass look, flat cost.
  `@supports not (backdrop-filter: blur(1px))` fallback: bump surface alpha to 0.92.

### 1.4 Motion (refined, not louder)

Keep `motionTokens.js` API identical (same export names → zero page edits), retune values:
- Standardize on `ease.out` `cubic-bezier(0.16,1,0.3,1)`, enters 240ms / exits 160ms, stagger 40ms.
- `cardHover`: `translateY(-4px)` + border brightens to aqua + glow — transform/opacity/box-shadow only.
- Replace teal hardcodes (`magneticGlow` rgba) with `var(--aqua-glow)`.
- `PageTransition` curtain: recolor to aurora gradient (soft aqua→indigo veil), shorten to 380ms total.
- Everything already funnels through the `prefers-reduced-motion` kill-switch — keep it.

---

## 2. Phase 1 — Foundation Retheme (the "80% flip")

*Touches: `index.css`, `tailwind.config.js`, `index.html`, `motionTokens.js`. No page files.*

1. **Aurora canvas:** replace `body` background (`index.css:35-40`) and `.h-page` wash (`:86-94`)
   with the aurora mesh; add a fixed, GPU-cheap `.aurora-layer` refinement to `AmbientBackground`
   (recolor `.ambient-orb-*` to aqua/indigo/mint, slower drift).
2. **Token block:** write the full §1.1 variable sheet into `:root`; re-point `tailwind.config.js`
   `primary/accent` scales and `backgroundImage` gradients (`grad-*`) at the new values.
3. **Restyle the core classes in place** (names unchanged — this is the no-stale-UI trick):
   - `.h-card`, `.h-card-interactive`, `.h-card-tight`, `.card-clean`, `.card-polish`,
     `.stat-card`, `.stats-card`, `.feature-card`, `.live-card`, `.premium-panel` → glass quartet (§1.3).
   - `.card-glass` → becomes the reference `--glass-2` implementation.
   - `.h-input` → frosted field: `--glass-2`, inner shadow, aqua focus ring (2px, offset 2px — keep `:focus-visible` visible).
   - `.btn-primary` / `.h-primary-btn` → indigo→aqua gradient pill + colored glow + press scale `0.98`.
   - `.btn-outline` / `.h-outline-btn` → glass chip with dual border.
   - `.h-chip`, `.h-sidebar`, `.section-eyebrow/title/subtitle`, `.gradient-text`, tone classes
     (`.tone-*`), icon shells (`.icon-shell-*`) → recolor onto tokens.
   - `.hp-pv-*`, `.hp-doc-*`, `.hp-pk-*`, `.package-glass-card__*` (Provider/Doctor/Package cards)
     → glass treatment + aqua shine sweep.
4. **Hex debt paydown inside `index.css`:** convert the 312 raw hex/rgba values in these classes to
   `var(...)` as they're restyled (scrollbar `:53-58`, focus ring `:61-65`, selection `:48` included).
   `.not-found-tv-*` scene is exempt (self-contained art).
5. **Typography swap** (§1.2).
6. **Motion retune** (§1.4).

**Exit:** app already looks like a different product on all 30 routes; build green; server tests green;
routes smoke-tested; contrast spot-check on Home, Login, one dashboard.

---

## 3. Phase 2 — Chrome & Shared Components

*Touches: `components/layout/`, `components/ui/`. Still no page logic.*

| Component | Treatment |
|---|---|
| **Navbar** (already a floating pill) | Upgrade to true glass: `--glass-2` idle → `--glass-3` + `--e2` on scroll, dual border, aqua `layoutId` active indicator, gradient CTA with glow. Mobile sheet → `--glass-3` panel with staggered items. Same links, same labels. |
| **Footer** | Solid `bg-primary-900` → dark-glass aurora panel: deep indigo mesh + faint aqua orbs + frosted top divider; link hovers amber→aqua. Same columns/links. |
| **PageHero** | Dark-glass aurora hero: indigo mesh + aqua/mint orbs, frosted eyebrow chip, optional inset `--glass-1` slab for actions. Keep negative-top-margin/navbar clearance behavior exactly. |
| **WorkspaceUI** (PageHeader, Toolbar, StatusPill, Modal, Drawer, Empty/LoadingState) | The dashboard multiplier: glass Modal/Drawer (`--glass-3` + heavier scrim `rgba(11,18,38,0.55)` for legibility), frosted Toolbar, tinted-glass StatusPills, EmptyState loses emoji for an SVG (Heroicons already-consistent line style) per no-emoji-icons rule. Focus-trap/scroll-lock untouched. |
| **Toast / ConfirmDialog** | Glass pills/panels with semantic tinted borders (mint/rose/aqua); keep portals, z-indexes, promise API. Add `role="status"`/`aria-live="polite"` to Toast if missing. |
| **Skeleton** | Shimmer over frosted placeholder (`--glass-1` + aurora shimmer). |
| **ScrollProgress** | Aqua→indigo gradient bar. |
| **EmergencyFloat / SupportWidget** | Keep rose semantics (SOS must stay unmistakably red); frost the container, glow on hover; SupportWidget panel → `--glass-3`. |
| **DecorativeBlobs / PageTransition / AmbientBackground** | Recolor hardcoded maps to token values (aqua/indigo/mint/amber). |
| **VerifiedBadge, CardBadge, Switch, NavTooltip, ProfileHoverCard, FaqSection, Marquee, AdSlot** | Token/recolor pass; frosted tooltip & hover-card surfaces. |

**Z-index audit while here:** formalize the scale (content 0 / sticky 10 / nav 40 / float 50 /
drawer 60 / modal 70 / toast 80) — glass layering makes stacking bugs visible.

**Exit:** all shared chrome glassy; every widget checked on light + dark-glass backgrounds; build + smoke.

---

## 4. Phase 3 — Page Sweeps (grouped, thin diffs)

Pages inherit Phases 1–2 automatically; this phase fixes what's left: inline hex, bespoke sections,
and layout polish. **Rule: restyle JSX classNames only — never touch hooks, handlers, or `api.*` calls.**

**3a. Marketing/content** — `Home`, `About` (20 inline hex), `Services`, `Corporate` (6),
`Hospitals` (8), `Subscriptions`, `Contact`, `Doctors`, `Compare`, `Telemedicine`, `HealthRecords`,
`Ambulance`, `Disputes`, `AdsManager`, `Privacy`, `Terms`.
- Home: bento-style glass feature grid, frosted marquee edges (fade masks), glass search bar as hero
  CTA (marketplace pattern: search *is* the primary CTA), trust strip on frosted band.
- Replace all inline hex with token utilities; normalize section rhythm to an 8pt scale
  (py-16/24 desktop, py-10/14 mobile); one primary CTA per screen.

**3b. Auth** — `Login`, `ProviderLogin`, `AdminLogin`, `ChangePassword`.
- Centered `--glass-3` card floating over full aurora canvas; frosted inputs; same fields, same
  validation, same handlers. Password show/hide toggle if absent (a11y win, no flow change).

**3c. Booking/storefront** — `ProviderStorefront`, `PackageBooking`, `BookingConfirmation`,
`PaymentSuccess`, `BookingModal`.
- Glass step-indicator for the multi-step flow (visible progress = UX rule `multi-step-progress`),
  frosted summary sidebar, glow on the pay/confirm CTA. Flow logic untouched.

**3d. Dashboards** — `AdminDashboard`, `ProviderDashboard` (2,082 lines — restyle in place, do NOT
refactor its tab system in this project), `CorporateDashboard`, `UserDashboard`, `DoctorDashboard`.
- Unify *visual* sidebar treatment: dark-glass rail (UserDashboard's `bg-primary-900/90` sidebar is
  the model — extract its look into a `.ws-sidebar` class, apply everywhere) with aqua active pill.
  Navigation *structure/labels stay per-dashboard as-is* (no renames, no re-architecture).
- Stat cards → glass tiles with tabular figures (`font-variant-numeric: tabular-nums` — prevents
  number jitter); tables get frosted sticky headers + row hover tint; lists >50 rows keep existing
  render approach (no new virtualization dep — just cap blur usage per §1.3).
- `DoctorDashboard` gets the shared header/stat treatment so it stops looking like a different app.

**3e. Emergency** — `Emergency.jsx` (28 inline hex, bespoke SOS UI).
- Handle **last and alone**: high-stakes screen. Re-skin to tokens with *higher* contrast than the
  rest of the app (SOS button stays solid rose, biggest touch target on the page, no translucency
  on critical actions). Zero logic changes.

`NotFound` retro-TV scene: keep as-is (it's a deliberate easter egg), only swap page backdrop to aurora.

**Exit per group:** routes in the group smoke-tested (desktop + 375px), no inline hex left
(`grep -rE '#[0-9a-fA-F]{3,6}' src/pages/<group>` ≈ 0), build green.

---

## 5. What We Deliberately Do NOT Do

- No dark mode in this revamp (none exists today; the token sheet makes it a cheap follow-up, but
  shipping it now doubles the QA matrix — out of scope).
- No route, IA, or navigation-structure changes; no component API changes; no text/label changes (G2).
- No refactor of ProviderDashboard's 18-tab system or `marketplace.js` — style only.
- No new runtime deps (Framer Motion + Tailwind cover everything; icons stay Heroicons-style SVGs).
- No GSAP (skill suggested it; Framer Motion already does page transitions — adding a second
  animation lib violates DRY and bundle budget).

---

## 6. Performance & Quality Budget

- Blur surfaces ≤ 8 per viewport; lists use solid glass-toned cards.
- Animate only `transform`/`opacity`/`box-shadow`; no width/height/top/left animations.
- Fonts: 2 families × preloaded critical weights, `display: swap`; expect ≤ 60KB added, offset by
  dropping unused Inter weights.
- CLS: aurora background is a fixed layer (paints once); hero/media keep explicit dimensions.
- Lighthouse on Home + one dashboard after each phase: Performance ≥ 85, Accessibility ≥ 95, CLS < 0.1.

## 7. Rollout Order & Effort

| Phase | Scope | Risk | Est. sessions |
|---|---|---|---|
| 1 | Foundation retheme (4 files) | Low — reversible in one commit | 1–2 |
| 2 | Chrome + shared components | Low-med | 1–2 |
| 3a–3c | Marketing, auth, booking sweeps | Low | 2 |
| 3d | Dashboards | Medium (large files) | 2 |
| 3e | Emergency | Medium (critical UX) | 0.5 |
| QA | Full pass (§8) | — | 0.5 |

Each phase = its own branch/PR so any regression bisects to one layer.

## 8. Phase Exit Checklist (run every phase)

- [ ] `npm run build` passes; `cd server && npx vitest run` still 62 passing (proves server untouched)
- [ ] All affected routes manually loaded at 375 / 768 / 1440 px — no horizontal scroll, nothing under the navbar
- [ ] Auth round-trip works (login → dashboard → logout); one booking flow reaches confirmation
- [ ] Grep: no `dangerouslySetInnerHTML`, no raw `fetch(` in `src/pages` or `src/components`
- [ ] No renamed visible strings (spot-diff nav labels, buttons, headings)
- [ ] Focus rings visible on glass; `prefers-reduced-motion` verified (macOS toggle)
- [ ] Text on glass surfaces ≥ 4.5:1 (check the worst case: muted text on `--glass-1`)
- [ ] Stale-UI sweep: list any page still showing old palette/shadows → fix before closing phase
- [ ] `/security-scan` on the diff

---

*Prepared 2026-07-17 · grounded in: `src/index.css` (2,625 lines / 312 hex), `tailwind.config.js`,
`src/utils/motionTokens.js`, full `src/pages` + `src/components` inventory, and the ui-ux-pro-max
design database (glassmorphism spec, healthcare palettes #0891B2/#059669, Corporate Trust type pairing).*
