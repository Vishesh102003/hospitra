# Hospitra Home — UI/UX Enhancement Plan ("Finest" Redesign)

Status: proposal · Scope: `src/pages/Home.jsx` + reused `components/ui/` primitives only.
Design method: ui-ux-pro-max design-system pass (Marketplace/Directory pattern) adapted
to the Hospitra brand. **Brand constraint: palette stays anchored on the logo navy
`#2d3876` ("Hospitra Royal" scale in `tailwind.config.js`). Logo untouched.**

---

## 1. Design direction

**Style: "Clinical Luxe" — Aurora Glass refined toward premium-minimal.**
The current page already has good bones (glassmorphic search, brand gradients,
Framer Motion). What keeps it from feeling "finest" is: no trust/social-proof layer,
flat section rhythm (every section is `py-8` white), generic specialty pills, and a
hero where the video fights the text. The redesign keeps the glass language but adds
hierarchy, proof, and editorial polish.

- **Pattern** (from design DB, Marketplace/Directory): Hero (search-first) →
  Categories → Featured listings → **Trust/Safety** → CTA (become a partner).
  The search bar *is* the primary CTA; everything reduces friction to search.
- **Color**: Hospitra Royal navy (primary) + `mint` green as the single
  "health/success" accent (matches DB guidance: trust blue/navy + transaction green).
  `aqua` stays for subtle glass glows only. Never introduce purple/violet.
- **Typography**: keep the zero-cost system stack, but formalize the scale:
  hero `text-5xl → text-7xl` tracking-tight, section titles `text-3xl/4xl` serif,
  eyebrows `text-xs uppercase tracking-widest text-primary-600` (already the idiom —
  apply it consistently to every section).
- **Depth system**: exactly three elevations — `shadow-soft` (resting cards),
  `shadow-card-hover` (hover), `shadow-glass-lg` (hero widget + CTA banner only).
  No new shadow tokens.

---

## 2. Section-by-section blueprint

### 2.1 Hero (rebuild)

Problems today: video runs at full brightness under a light overlay (text contrast is
mood-dependent), two button CTAs compete with the search widget, no proof elements,
`min-h-[60vh]` + `pt-28` creates dead space on laptops.

- **Layering**: keep `metahos.mp4` but wrap in a stronger scrim —
  `bg-gradient-to-b from-white/95 via-white/75 to-white/40` plus a bottom fade into
  the page background so the hero "dissolves" into section 2 (no hard edge).
  Add `poster` + respect `prefers-reduced-motion` (pause video, show poster).
- **Headline**: keep copy from `data/content.js`, but set the second line in a
  navy→royal gradient text (`bg-grad-primary bg-clip-text text-transparent`) instead
  of flat `text-primary-700`. Add a small pill above it:
  `● Trusted by 8,400+ verified providers` (uses `heroStats` — currently unused).
- **Demote the two button CTAs**: search is the CTA (DB rule). Remove
  Book Now / Partner buttons from the hero center; "Partner with Hospitra" moves to
  the closing CTA band (its natural home per the Marketplace pattern).
- **Search widget** (keep structure, polish): slightly larger input (`py-4`,
  16px font — avoids iOS zoom), `Enter` hint chip, and animated placeholder that
  rotates through examples ("cardiologist", "CBC test", "full body checkup") —
  respecting reduced motion. Keep the `layoutId` tab highlight (it's already good).
- **Trust stat strip under the search bar**: replace the "Trending" row's position —
  Trending chips stay, then a 4-up stat row from `heroStats` using the existing
  `AnimatedCounter` component (currently unused on Home): 8,400+ providers · 1.2M+
  patients · ₹0 booking fees · 24×7 emergency.

### 2.2 Trust marquee (new, thin)

A single-line `Marquee` (existing component) of the `trustStrip` items +
`VerifiedBadge` icon between them, on `bg-primary-25`, directly under the hero.
Cheap, quiet, and it delivers the "Trust/Safety" slot the pattern requires early.

### 2.3 Specialty quick-pick (upgrade)

Today: 7 pills, 3 of which reuse the generic `user` icon.

- Move from pills to a **responsive icon-tile grid** (2×4 mobile → 8-up desktop):
  soft `bg-primary-25` tile, 28px icon in a navy roundel, label, count if available.
  Tiles scale `1.03` on hover with the existing `smooth` easing.
- Fix icon semantics in `FilledIcon` usage (heart → Cardiologist is fine; give
  Dermatologist/Pediatrician/Gynaecologist/Psychiatrist distinct glyphs — add to
  `FilledIcon.jsx` only if missing, SVG only, no emoji).
- Add an 8th "View all specialties →" tile linking to `/services`.

### 2.4 "How it works" (new — the biggest gap)

Marketplace UX research: reduce friction by showing the path. Three steps in a
`bg-grad-section` band: **Search & compare → Book instantly → Get care**. Each step:
numbered navy roundel, icon, one sentence. `stagger` reveal (30–50ms per item).
No new component needed — simple grid inside Home.

### 2.5 Listings rows (keep, re-rhythm)

Packages / Featured Providers / Popular Doctors rows stay on `ScrollRow` (works well).
Changes:
- Alternate section backgrounds — white / `bg-primary-25` / white — so the page has
  rhythm instead of one continuous white scroll.
- Increase vertical rhythm from uniform `py-8` to `py-14 sm:py-20` between major bands.
- Add skeletons to Packages and Providers rows (only Doctors has one today) —
  reuse the `hp-skel-card` pattern; reserve row height to kill CLS.
- Card hover: unify on `-translate-y-1 + shadow-card-hover` (200ms) across all three
  card types.

### 2.6 Testimonials / social proof (new)

DB rule: social proof before final CTA, 3–5 quotes, photo + name + context.
Three glass cards (`shadow-glass`, `bg-white/70 backdrop-blur`) with star row
(mint stars, not gold — stays on-brand), quote, patient first-name + city.
Static content in `data/content.js` until a reviews API exists.

### 2.7 Closing CTA band (upgrade)

Keep the navy gradient banner but split it into a **dual CTA**: left "Book an
appointment" (patient, `btn-white`), right "Partner with Hospitra" (provider,
outline-white) — this is where the Marketplace pattern's "become a host" CTA lives.
Keep the animated glow blob; add `motion-reduce:animate-none`.

### 2.8 Footer seam

Add a thin gradient fade (`grad-section`) above the footer so the page ends softly.

---

## 3. Motion system (tighten, don't add)

All timings via `utils/motionTokens.js` — consolidate the per-file `fadeUp`/`stagger`
variants there and import (DRY: `Home.jsx` currently redefines them locally).

| Interaction | Spec |
| --- | --- |
| Section reveal | fade + 24px rise, 500ms, `[0.22,1,0.36,1]`, `once: true` |
| Stagger | 60–70ms per child, max ~6 children |
| Card hover | translateY(-4px) + shadow, 200ms; tap scale 0.97 |
| Hero entrance | H1 → sub → search → stats, 120ms cascade |
| Reduced motion | wrap page in a `useReducedMotion()` check: video paused, marquee stopped, reveals become plain fades |

Rules: transform/opacity only (no width/height animation — `blobMorph` stays off
this page), max 1–2 animated elements visible per viewport, exits faster than enters.

---

## 4. Accessibility & performance gate (pre-merge checklist)

- [ ] Text over hero video ≥4.5:1 in worst video frame (the stronger scrim guarantees it)
- [ ] All tap targets ≥44px (tab buttons, trending chips currently `py-1` — bump to `py-1.5 px-3` min)
- [ ] Search input font-size ≥16px on mobile (prevents iOS auto-zoom)
- [ ] `prefers-reduced-motion` honored everywhere (video, marquee, counters, reveals)
- [ ] Visible focus rings on tabs, chips, tiles, search (`focus-visible:ring-2 ring-primary-400`)
- [ ] Heading order: one `h1` (hero), sections `h2` — no skips
- [ ] Skeletons reserve height for all three listing rows (CLS < 0.1)
- [ ] Video: `preload="metadata"` + `poster` (currently `preload="auto"` — it's the heaviest asset on the page)
- [ ] No emoji icons; all glyphs via `FilledIcon` SVGs
- [ ] Verify at 375 / 768 / 1024 / 1440; no horizontal scroll
- [ ] `npm run build` passes

---

## 5. Implementation phases

| Phase | Work | Files |
| --- | --- | --- |
| 1. Hero + trust | Scrim/layout rebuild, demote CTAs, stat strip (AnimatedCounter), trust Marquee, video perf | `Home.jsx`, `data/content.js` |
| 2. Structure | Specialty grid + icon fixes, How-it-works band, section rhythm/backgrounds | `Home.jsx`, `FilledIcon.jsx` |
| 3. Proof + polish | Testimonials, dual CTA band, skeletons for all rows, unified hover | `Home.jsx`, `data/content.js` |
| 4. Motion + gate | Consolidate variants into `motionTokens.js`, reduced-motion pass, run §4 checklist | `motionTokens.js`, `Home.jsx` |

Each phase ships independently and is verifiable with `npm run dev:full` + `npm run build`.

**Explicitly out of scope**: logo (never modified), Navbar/Footer, routing, any API change.

## 6. Hard constraints (owner directive)

- **No renames** — keep every existing file name, component name, prop, CSS class,
  token, and export exactly as they are. Enhancements edit in place.
- **No extras** — implement only what this plan lists. No new dependencies, no new
  pages, no refactors beyond the sections above, no "while I'm here" changes.
- Existing copy in `data/content.js` is reused as-is unless a section above says otherwise.
