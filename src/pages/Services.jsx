import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import { PageHero } from '../components/ui/PageHero';
import { AdSlot } from '../components/ui/AdSlot';
import BookingModal from '../components/booking/BookingModal';
import PackageCard from '../components/ui/PackageCard';
import { Switch } from '../components/ui/Switch';
import { Skeleton } from '../components/ui/Skeleton';
import { api } from '../lib/api';
import { generateDoctorSlots } from '../lib/slots';
import VerifiedBadge from '../components/ui/VerifiedBadge';
import { ratingInfo, NO_RATING_LABEL } from '../lib/ratings';
import { cardHover, cardTap } from '../utils/motionTokens';
import { useCity } from '../hooks/useCity';

const EMPTY_FILTERS = {
  q: '',
  location: '',
  specialty: '',
  serviceType: '',
  scope: '',
  distance: '',
  price: '',
  rating: '',
  emergency: '',
};

const FILTER_KEYS = Object.keys(EMPTY_FILTERS);

const SCOPE_OPTIONS = [
  { value: 'doctors', label: 'Doctors', icon: 'stethoscope', hint: 'Consultations and specialists' },
  { value: 'hospitals', label: 'Hospitals', icon: 'hospital', hint: 'Hospitals and clinics' },
  { value: 'labs', label: 'Lab tests', icon: 'beaker', hint: 'Diagnostics and reports' },
  { value: 'packages', label: 'Packages', icon: 'box', hint: 'Curated health bundles' },
];

const DISTANCE_OPTIONS = [
  { value: '2', label: 'Within 2 km' },
  { value: '5', label: 'Within 5 km' },
  { value: '10', label: 'Within 10 km' },
];

const PRICE_OPTIONS = [
  { value: '500', label: 'Rs 500' },
  { value: '1000', label: 'Rs 1,000' },
  { value: '2000', label: 'Rs 2,000' },
];

const RATING_OPTIONS = [
  { value: '4', label: '4.0+ rating' },
  { value: '4.5', label: '4.5+ rating' },
  { value: '4.8', label: '4.8+ rating' },
];

// Pure Hospitra branding — decorative icon shells always use the primary
// (logo) palette; emergency keeps its safety red as a functional signal.
function iconTone(icon) {
  return icon === 'emergency' ? 'bg-rose-50 text-rose-700' : 'bg-primary-50 text-primary-700';
}

// Brand-only avatar gradients (used in the packages-mode provider sidebar).
const AVATAR_PALETTES = [
  'from-primary-400 to-primary-600',
  'from-primary-500 to-primary-700',
  'from-primary-600 to-primary-800',
  'from-primary-300 to-primary-500',
];
function avatarGradient(name) {
  const idx = (name?.charCodeAt(0) || 72) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
}

const QUICK_SCOPES = [
  { value: 'doctors', label: 'Doctors', icon: 'stethoscope' },
  { value: 'hospitals', label: 'Hospitals', icon: 'hospital' },
  { value: 'labs', label: 'Lab Tests', icon: 'beaker' },
];

// Same entrance animation as the Home provider row (fadeUp + per-card delay),
// so storefront cards animate identically everywhere.
const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.5, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] } }),
};

function emptyFilters() {
  return { ...EMPTY_FILTERS };
}

function cleanFilters(next) {
  return Object.fromEntries(Object.entries(next).filter(([, value]) => value));
}

function getActiveFilters(next) {
  const scope = SCOPE_OPTIONS.find((item) => item.value === next.scope);
  return [
    next.q && { key: 'q', label: `Search: ${next.q}` },
    next.scope && { key: 'scope', label: scope?.label || next.scope },
    next.location && { key: 'location', label: next.location },
    next.specialty && { key: 'specialty', label: next.specialty },
    next.serviceType && { key: 'serviceType', label: next.serviceType },
    next.distance && { key: 'distance', label: `Within ${next.distance} km` },
    next.price && { key: 'price', label: `Under Rs ${Number(next.price).toLocaleString('en-IN')}` },
    next.rating && { key: 'rating', label: `${next.rating}+ rating` },
    next.emergency && { key: 'emergency', label: '24x7 emergency' },
  ].filter(Boolean);
}

export default function Services() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isBookMode = pathname === '/book';
  const [params, setParams] = useSearchParams();
  const { city } = useCity();
  const [catalog, setCatalog] = useState(null);
  const [results, setResults] = useState({ providers: [], doctors: [], services: [] });
  const [form, setForm] = useState(() => ({
    ...emptyFilters(),
    ...Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) || ''])),
  }));
  const [draftForm, setDraftForm] = useState(form);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [booking, setBooking] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [universalPackages, setUniversalPackages] = useState([]);
  const [pkgLoading, setPkgLoading] = useState(false);

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch((error) => setMessage(error.message));
  }, []);

  // Packages screen shows the Hospitra universal-package catalog as premium
  // cards (same card as Home), linking into the /packages/:id/book flow.
  useEffect(() => {
    if (form.scope !== 'packages') return;
    setPkgLoading(true);
    api.getUniversalPackages(form.location || city)
      .then((data) => setUniversalPackages(data || []))
      .catch(() => setUniversalPackages([]))
      .finally(() => setPkgLoading(false));
  }, [form.scope, form.location, city]);

  useEffect(() => {
    const current = Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) || '']));
    setForm(current);
    setLoading(true);
    api.searchMarketplace(current)
      .then((data) => { setResults({ providers: [], doctors: [], services: [], ...(data || {}) }); setLoading(false); })
      .catch((error) => { setMessage(error.message); setLoading(false); });
  }, [params]);

  const filters = catalog?.filters || {};
  const providerResults = results.providers || [];
  const doctorResults = results.doctors || [];
  const serviceResults = results.services || [];
  const activeFilters = useMemo(() => getActiveFilters(form), [form]);
  const activeFilterCount = activeFilters.filter((item) => item.key !== 'q').length;
  const resultCount = providerResults.length + doctorResults.length + serviceResults.length;

  const applyFilters = (nextForm) => {
    setForm(nextForm);
    setParams(cleanFilters(nextForm));
  };

  const submit = (event) => {
    event.preventDefault();
    applyFilters(form);
  };

  const clear = () => {
    const next = emptyFilters();
    setForm(next);
    setDraftForm(next);
    setParams({});
  };

  const openFilters = () => {
    setDraftForm(form);
    setFiltersOpen(true);
  };

  const updateDraft = (key, value) => {
    setDraftForm((current) => ({ ...current, [key]: value }));
  };

  const removeActiveFilter = (key) => {
    const next = { ...form, [key]: '' };
    applyFilters(next);
  };

  return (
    <main className="h-page bg-white">
      <PageHero
        eyebrow={isBookMode ? 'Book an Appointment' : form.scope === 'packages' ? 'Health Packages' : 'Search + Discovery'}
        title={isBookMode ? 'Find the right care' : form.scope === 'packages' ? 'Browse Health Packages' : 'Find and book healthcare services'}
        subtitle={isBookMode
          ? 'Search doctors, hospitals, and labs near you — book in seconds.'
          : form.scope === 'packages'
          ? 'Compare and book health packages from verified providers near you.'
          : 'Search hospitals, doctors, clinics, diagnostics, and emergency services with backend-powered filters.'}
      />
      <section className="h-wrap py-12">
        <AdSlot placement="search-banner" className="mb-8" />

        {/* Quick category pills — only on Book Appointment mode */}
        {isBookMode && (
          <div className="mt-8">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3">I&apos;m looking for…</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_SCOPES.map((qs) => {
                const active = form.scope === qs.value;
                return (
                  <motion.button
                    key={qs.value}
                    type="button"
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => applyFilters({ ...form, scope: active ? '' : qs.value })}
                    className={`press inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition-all ${
                      active
                        ? 'border-primary-500 bg-primary-600 text-white shadow-md shadow-primary-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700'
                    }`}
                  >
                    <FilledIcon name={qs.icon} className="h-4 w-4" />
                    {qs.label}
                    {active && <span className="ml-1 text-white/70">×</span>}
                  </motion.button>
                );
              })}
            </div>
          </div>
        )}

        <form
          id="services-search-panel"
          onSubmit={submit}
          className="mt-5 overflow-hidden rounded-[28px] border border-white/60 bg-white/75 backdrop-blur-xl ring-1 ring-slate-200/50 shadow-glass-lg"
        >
          <div className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
            <label className="flex min-h-[64px] flex-1 items-center gap-3 rounded-2xl bg-slate-50/80 px-4 ring-1 ring-slate-100 transition-colors focus-within:bg-white focus-within:ring-primary-400">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-700 shadow-sm">
                <FilledIcon name="search" className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">Search care</span>
                <input
                  value={form.q}
                  onChange={(event) => setForm({ ...form, q: event.target.value })}
                  placeholder={isBookMode ? 'Doctor name, condition, hospital…' : 'Doctors, hospitals, diagnostics, packages…'}
                  className="mt-0.5 w-full bg-transparent text-base font-semibold text-slate-900 outline-none placeholder:text-slate-400"
                />
              </span>
            </label>

            <button
              type="button"
              onClick={openFilters}
              className="flex min-h-[64px] items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 text-left font-bold text-slate-800 transition-all hover:border-primary-300 hover:bg-primary-50/60 lg:min-w-[190px]"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-500">
                  <FilledIcon name="filter" className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm">Filters</span>
                  <span className="block text-xs font-semibold text-slate-400">
                    {activeFilterCount ? `${activeFilterCount} active` : 'Refine results'}
                  </span>
                </span>
              </span>
              {activeFilterCount > 0 && (
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-700 px-2 text-xs font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button type="submit" className="inline-flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-primary-700 px-7 text-sm font-bold text-white shadow-lg shadow-primary-200 transition-colors hover:bg-primary-800">
              <FilledIcon name="search" className="h-4 w-4" />
              Search
            </button>
          </div>

          {activeFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3">
              <span className="mr-1 text-xs font-bold uppercase tracking-widest text-slate-400">Active</span>
              {activeFilters.map((item) => (
                <button
                  type="button"
                  key={item.key}
                  onClick={() => removeActiveFilter(item.key)}
                  className="press animate-pop-in inline-flex min-h-[32px] items-center gap-2 rounded-full border border-primary-100 bg-primary-50 px-3 text-xs font-bold text-primary-800 transition-colors hover:border-primary-200 hover:bg-white"
                  title={`Remove ${item.label}`}
                >
                  {item.label}
                  <span aria-hidden="true" className="text-primary-500">×</span>
                </button>
              ))}
              <button type="button" onClick={clear} className="ml-auto rounded-full px-3 py-1.5 text-xs font-bold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800">
                Clear all
              </button>
            </div>
          )}
        </form>

        {message && <div className="mt-6 rounded-2xl bg-rose-50 p-4 text-rose-700">{message}</div>}

        {/* Packages screen — premium Hospitra package grid (same card as Home) */}
        {form.scope === 'packages' ? (
          <div className="mt-10">
            {pkgLoading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="hp-pk-parent"><div className="hp-pk-card animate-pulse opacity-50" /></div>
                ))}
              </div>
            ) : universalPackages.length > 0 ? (
              // Children stagger themselves via cardVariants' custom={i} delay
              <motion.div initial="hidden" animate="show" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {universalPackages.map((pkg, i) => (
                  <motion.div key={pkg.id} custom={i} variants={cardVariants}>
                    <PackageCard pkg={pkg} />
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              <EmptyState onClear={clear} />
            )}
          </div>
        ) : (
        /* Results grid — always two-column: providers left, sidebar right */
        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            {loading && <ProviderSkeleton count={3} />}
            {!loading && resultCount === 0 && <EmptyState onClear={clear} />}
            {!loading && doctorResults.length > 0 && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-primary-600">Doctor profiles</p>
                    <h2 className="mt-1 text-2xl font-semibold text-slate-950">Best doctor matches</h2>
                  </div>
                  <span className="rounded-full border border-primary-100 bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary-800">
                    {doctorResults.length} profile{doctorResults.length === 1 ? '' : 's'} found
                  </span>
                </div>
                <div className="grid gap-4">
                  {doctorResults.map((doctor, i) => (
                    <motion.div key={`${doctor.providerId}-${doctor.id}`} custom={i} variants={cardVariants} initial="hidden" animate="show" whileHover={cardHover} whileTap={cardTap}>
                      <DoctorResultCard
                        doctor={doctor}
                        onBook={() => setBooking({ provider: doctor.provider, doctor })}
                        onViewProvider={() => navigate(`/providers/${doctor.providerId}`)}
                      />
                    </motion.div>
                  ))}
                </div>
              </section>
            )}
            <AnimatePresence>
              {!loading && providerResults.map((provider, i) => (
                /* Storefront card: original full layout, skinned with the Home
                   provider card's code (hp-pv shine/glow hover) resized to full
                   width via the --storefront modifier. */
                <motion.section
                  key={provider.id}
                  custom={i}
                  variants={cardVariants}
                  initial="hidden"
                  animate="show"
                  whileTap={{ scale: 0.99 }}
                  onClick={() => navigate(`/providers/${provider.id}`)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/providers/${provider.id}`); } }}
                  role="link"
                  tabIndex={0}
                  className="group hp-pv-card hp-pv-card--storefront cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-400"
                >
                  <div className="hp-pv-shine" />
                  <div className="hp-pv-glow" />
                  <div className="relative z-[2]">
                  {/* Provider card header */}
                  <div className="flex flex-col gap-5 p-6 md:flex-row">
                    {/* Gradient avatar */}
                    <div className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${avatarGradient(provider.name)} text-white font-serif text-3xl font-bold shadow-lg`}>
                      {provider.name?.[0] || 'H'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-slate-950 group-hover:text-primary-700 transition-colors">{provider.name}</h2>
                        {provider.verified && <VerifiedBadge />}
                        {provider.featured && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-primary-500 to-primary-700 px-2.5 py-0.5 text-xs font-bold text-white shadow-sm">
                            ★ Featured
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        {(() => {
                          const r = ratingInfo(provider);
                          return r.hasRating ? (
                            <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-800">
                              <span className="text-primary-500">★</span> {r.rating}
                              <span className="font-normal text-slate-400 text-xs">({r.reviewsLabel})</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-sm font-medium text-slate-400">{NO_RATING_LABEL}</span>
                          );
                        })()}
                        {/* Fixed maps host + encoded query — the pin opens the
                            address in Google Maps instead of being dead UI. */}
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(provider.location || provider.name || '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title="Open in Google Maps"
                          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-primary-700 hover:underline"
                        >
                          <FilledIcon name="location" className="h-3.5 w-3.5 text-primary-400" />
                          {provider.location}{Number(provider.distanceKm) > 0 && <> · <span className="font-semibold text-slate-700">{provider.distanceKm} km</span></>}
                        </a>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 border border-primary-100 px-2.5 py-0.5 text-xs font-bold text-primary-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary-500 animate-pulse" />
                          Available today
                        </span>
                      </div>
                      {provider.overview && <p className="mt-2 text-sm text-slate-500 line-clamp-2">{provider.overview}</p>}
                    </div>
                    <div className="shrink-0 text-left md:text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Starts at</p>
                      <p className="text-2xl font-bold text-primary-700">{provider.minPrice ? `Rs ${provider.minPrice}` : 'Free'}</p>
                    </div>
                  </div>

                  {/* Service / Package cards */}
                  <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-5" onClick={(e) => e.stopPropagation()}>
                    {form.scope === 'packages' ? (
                      <div className="grid gap-3 md:grid-cols-2">
                        {(provider.packages || []).length > 0 ? (
                          (provider.packages || []).slice(0, 4).map((pkg) => (
                            <motion.div
                              key={pkg.id}
                              whileHover={{ scale: 1.02, y: -2 }}
                              transition={{ duration: 0.18 }}
                              className="rounded-xl border border-primary-100 bg-white/90 p-3 shadow-sm hover:border-primary-300 hover:shadow-glow-aqua transition-shadow"
                            >
                              <div className="flex justify-between gap-2 mb-2">
                                <div>
                                  <div className="text-[10px] font-bold uppercase tracking-widest text-primary-500 mb-0.5">Health Package</div>
                                  <h3 className="text-sm font-bold text-slate-950">{pkg.name}</h3>
                                  {pkg.description && <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{pkg.description}</p>}
                                </div>
                                <span className="shrink-0 font-bold text-primary-700 text-xs">{pkg.price ? `Rs ${pkg.price}` : '—'}</span>
                              </div>
                              <button
                                onClick={(e) => { e.stopPropagation(); setBooking({ provider, pkg }); }}
                                className="w-full rounded-lg bg-primary-600 hover:bg-primary-700 text-white px-3 py-2 text-xs font-bold transition-colors"
                              >
                                Book Package
                              </button>
                            </motion.div>
                          ))
                        ) : (
                          <div className="md:col-span-2 rounded-2xl border border-dashed border-primary-200 bg-white p-5 text-center text-sm text-slate-500">
                            No packages listed for this provider.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid gap-3 md:grid-cols-2">
                        {provider.services.slice(0, 4).map((service) => (
                          <motion.div
                            key={service.id}
                            whileHover={{ scale: 1.02, y: -2 }}
                            transition={{ duration: 0.18 }}
                            className="rounded-xl border border-slate-200 bg-white/90 p-3 shadow-sm hover:border-primary-300 hover:shadow-glow-aqua transition-shadow"
                          >
                            <div className="flex justify-between gap-2 mb-2">
                              <div>
                                <h3 className="text-sm font-bold text-slate-950">{service.name}</h3>
                                <p className="text-xs text-slate-500 mt-0.5">{service.category}{service.duration ? ` · ${service.duration}` : ''}</p>
                              </div>
                              <span className="shrink-0 font-bold text-slate-800 text-xs">{service.price ? `Rs ${service.price}` : 'Free'}</span>
                            </div>
                            <button
                              onClick={(e) => { e.stopPropagation(); setBooking({ provider, service }); }}
                              className="w-full rounded-lg bg-primary-600 hover:bg-primary-700 text-white px-3 py-2 text-xs font-bold transition-colors"
                            >
                              Book Service
                            </button>
                          </motion.div>
                        ))}
                      </div>
                    )}
                    {form.scope !== 'packages' && (
                      <div className="mt-4 flex items-center justify-end">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-600 group-hover:text-primary-700">
                          View full storefront <span aria-hidden="true" className="nudge-x inline-block">→</span>
                        </span>
                      </div>
                    )}
                  </div>
                  </div>
                </motion.section>
              ))}
            </AnimatePresence>
          </div>

          {/* Sidebar — Providers (packages mode) or Matched Services */}
          <aside className="h-card flex flex-col lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] overflow-hidden p-0">
            {form.scope === 'packages' ? (
              <>
                {/* Pinned header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-primary-100 shrink-0 bg-primary-50/50">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-primary-500">Partner Providers</p>
                    <h2 className="text-xl font-bold text-slate-950">Offering Packages</h2>
                  </div>
                  {providerResults.length > 0 && (
                    <span className="rounded-full bg-primary-100 border border-primary-200 px-2.5 py-1 text-xs font-bold text-primary-700">
                      {providerResults.length}
                    </span>
                  )}
                </div>
                {/* Scrollable provider list — 3 visible at a time */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
                  {providerResults.length > 0 ? (
                    providerResults.map((p, i) => (
                      <motion.button
                        key={p.id}
                        custom={i}
                        variants={cardVariants}
                        initial="hidden"
                        animate="show"
                        onClick={() => navigate(`/providers/${p.id}`)}
                        whileHover={{ x: 3 }}
                        whileTap={{ scale: 0.98 }}
                        className="group press flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 p-4 text-left transition-all hover:border-primary-300 hover:shadow-glow-aqua hover:bg-primary-50/30"
                      >
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${avatarGradient(p.name)} text-white font-bold text-lg shadow-sm`}>
                          {p.name?.[0] || 'H'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-950 truncate">{p.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {Number(p.rating) > 0
                              ? <span className="text-xs text-primary-600 font-semibold">★ {p.rating}</span>
                              : <span className="text-xs text-slate-400">{NO_RATING_LABEL}</span>}
                            {p.verified && <span className="text-[10px] font-bold text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded-full">Verified</span>}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {(p.packages || []).length > 0
                              ? `${(p.packages || []).length} package${(p.packages || []).length > 1 ? 's' : ''} available`
                              : 'View packages'}
                          </p>
                        </div>
                        <span className="nudge-x shrink-0 text-primary-400 text-sm font-bold">→</span>
                      </motion.button>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-dashed border-primary-200 p-4 text-sm font-semibold text-slate-500">
                      No providers found for packages.
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                {/* Pinned header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
                  <h2 className="text-xl font-bold text-slate-950">Matched Services</h2>
                  {serviceResults.length > 0 && (
                    <span className="rounded-full bg-primary-50 border border-primary-100 px-2.5 py-1 text-xs font-bold text-primary-700">
                      {serviceResults.length}
                    </span>
                  )}
                </div>
                {/* Scrollable list */}
                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                  {serviceResults.slice(0, 8).map((service) => (
                    <button key={service.id} onClick={() => setBooking({ provider: service.provider, service })} className="press block w-full rounded-2xl border border-slate-200 bg-white/90 p-4 text-left transition-all hover:border-primary-300 hover:shadow-glow-aqua">
                      <FilledIcon name="check" className="mb-2 h-4 w-4 text-primary-500" />
                      <h3 className="font-semibold text-slate-950">{service.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">{service.provider?.name}</p>
                      <p className="mt-2 font-bold text-primary-700 text-sm">{service.price ? `Rs ${service.price}` : 'Free'}</p>
                    </button>
                  ))}
                  {!serviceResults.length && (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm font-semibold text-slate-500">
                      No direct service matches yet.
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
        )}
      </section>

      {filtersOpen && (
        <FilterModal
          draft={draftForm}
          filters={filters}
          resultCount={resultCount}
          onChange={updateDraft}
          onClose={() => setFiltersOpen(false)}
          onReset={() => setDraftForm(emptyFilters())}
          onApply={() => {
            applyFilters(draftForm);
            setFiltersOpen(false);
          }}
          hidePackagesScope={isBookMode}
        />
      )}

      <BookingModal
        isOpen={Boolean(booking)}
        provider={booking?.provider}
        service={booking?.service}
        doctor={booking?.doctor}
        pkg={booking?.pkg}
        services={booking?.provider?.services || []}
        onClose={() => setBooking(null)}
      />
    </main>
  );
}

function ProviderSkeleton({ count = 3 }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-card p-6">
          <div className="flex gap-5">
            <Skeleton className="h-28 w-28 shrink-0 rounded-2xl" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-6 w-2/3 rounded" />
              <Skeleton className="h-4 w-1/2 rounded" />
              <Skeleton className="h-4 w-3/4 rounded" />
            </div>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        </div>
      ))}
    </>
  );
}

function DoctorResultCard({ doctor, onBook, onViewProvider }) {
  const provider = doctor.provider || {};
  const slots = doctor.dailySlots || generateDoctorSlots(doctor);
  const initials = String(doctor.name || 'D')
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const rating = doctor.rating ?? doctor.providerRating;
  const feeLabel = doctor.fee != null ? `Rs ${Number(doctor.fee).toLocaleString('en-IN')}` : 'Fee at booking';
  const location = [doctor.location || provider.location, doctor.distanceKm ? `${doctor.distanceKm} km` : null].filter(Boolean).join(' · ');
  const slotLabel = slots.length > 0
    ? `${doctor.consultationMinutes || 30}-min · ${slots.length} slots/day`
    : 'Availability on request';

  return (
    <article className="rounded-[24px] border border-white/60 ring-1 ring-slate-200/50 bg-white/90 p-5 shadow-glass transition-all hover:border-primary-300 hover:shadow-glow-aqua">
      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        <div className="flex gap-4 md:flex-1">
          {doctor.photo ? (
            <img src={doctor.photo} alt={doctor.name} className="h-20 w-20 shrink-0 rounded-2xl border border-slate-200 object-cover" />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-100 to-primary-200 text-xl font-bold text-primary-800">
              {initials || <FilledIcon name="user" className="h-8 w-8" />}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-bold text-slate-950">{doctor.name}</h3>
              {doctor.matchReason && (
                <span className="rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold text-primary-700">
                  {doctor.matchReason}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm font-semibold text-primary-700">
              {[doctor.specialty, doctor.experience].filter(Boolean).join(' · ') || 'Doctor profile'}
            </p>
            {doctor.bio && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{doctor.bio}</p>}

            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-slate-600">
              {provider.name && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1">
                  <FilledIcon name="hospital" className="h-3.5 w-3.5 text-primary-500" />
                  {provider.name}
                </span>
              )}
              {location && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-primary-700">
                  <FilledIcon name="location" className="h-3.5 w-3.5" />
                  {location}
                </span>
              )}
              {Number(rating) > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-primary-700">
                  <FilledIcon name="star" className="h-3.5 w-3.5" />
                  {rating}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 md:w-56">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Consultation</p>
          <p className="mt-1 text-2xl font-bold text-primary-700">{feeLabel}</p>
          <div className="mt-3 flex items-start gap-2 text-xs font-bold text-slate-600">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${iconTone(slots.length ? 'clock' : 'calendar')}`}>
              <FilledIcon name={slots.length ? 'clock' : 'calendar'} className="h-3.5 w-3.5" />
            </span>
            <span>{slotLabel}{slots[0] ? ` · Next ${slots[0]}` : ''}</span>
          </div>
          <button
            type="button"
            onClick={onBook}
            disabled={!provider.id}
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-primary-700 px-4 text-sm font-bold text-white shadow-lg shadow-primary-100 transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            <FilledIcon name="calendar" className="h-4 w-4" />
            Book doctor
          </button>
          {provider.id && (
            <button
              type="button"
              onClick={onViewProvider}
              className="mt-2 inline-flex min-h-[38px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition-colors hover:border-primary-200 hover:text-primary-700"
            >
              Centre details
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function EmptyState({ onClear }) {
  return (
    <div className="h-card p-12 text-center">
      <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
        <FilledIcon name="search" className="h-8 w-8" />
      </div>
      <h3 className="mt-5 text-2xl font-semibold text-slate-900">No matches found</h3>
      <p className="mt-2 text-slate-500">Try widening your filters — distance, price, or rating — or clear them and start fresh.</p>
      <button onClick={onClear} className="h-primary-btn mt-6 px-6 py-3">Clear filters</button>
    </div>
  );
}

function FilterModal({ draft, filters, resultCount, onChange, onClose, onReset, onApply, hidePackagesScope }) {
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const active = getActiveFilters(draft);
  const locations = toOptions(filters.locations || []);
  const specialties = toOptions(filters.specialties || []);
  const serviceTypes = toOptions(filters.serviceTypes || []);
  const dateLabel = clock.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  const timeLabel = clock.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  return createPortal(
    <div className="fixed inset-0 z-[70] grid place-items-center p-3 sm:p-5">
      <button
        type="button"
        aria-label="Close filters"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-md"
      />

      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-modal-title"
        onSubmit={(event) => {
          event.preventDefault();
          onApply();
        }}
        className="relative z-10 flex max-h-[calc(100dvh-24px)] w-[min(980px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_30px_90px_-24px_rgba(15,23,42,0.65)] ring-1 ring-slate-200 sm:max-h-[calc(100dvh-48px)]"
      >
        <header className="shrink-0 border-b border-slate-100 px-4 py-4 sm:px-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconTone('filter')}`}>
                <FilledIcon name="filter" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-primary-600">Smart filters</div>
                <h2 id="filter-modal-title" className="mt-0.5 text-xl font-bold text-slate-950 sm:text-2xl">Refine your search</h2>
                <p className="mt-0.5 text-sm text-slate-500">Choose only what matters. Apply when the search feels right.</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden rounded-2xl border border-slate-200 bg-white px-3 py-2 md:block">
                <div className="flex items-center justify-end gap-2">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${iconTone('calendar')}`}>
                    <FilledIcon name="calendar" className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-xs font-bold text-slate-900">{dateLabel}</span>
                </div>
                <div className="mt-1 flex items-center justify-end gap-2">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${iconTone('clock')}`}>
                    <FilledIcon name="clock" className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">{timeLabel}</span>
                </div>
              </div>
              <div className="hidden rounded-2xl border border-primary-100 bg-primary-50 px-3 py-2 text-right sm:block">
                <div className="text-[9px] font-bold uppercase tracking-widest text-primary-700">Matches</div>
                <div className="text-xl font-bold leading-none text-primary-950">{resultCount}</div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-xl font-semibold leading-none text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
                aria-label="Close filter modal"
              >
                ×
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto bg-slate-50/70">
          <div className="space-y-4 p-4 sm:p-5">
            <FilterCard title="Search details" icon="search">
              <div className="mb-3 grid gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 md:hidden">
                <div className="flex items-center gap-2">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${iconTone('calendar')}`}>
                    <FilledIcon name="calendar" className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-xs font-bold text-slate-900">{dateLabel}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${iconTone('clock')}`}>
                    <FilledIcon name="clock" className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">{timeLabel}</span>
                </div>
              </div>
              <div className="space-y-4">
                <label className="flex min-h-[58px] items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 transition-colors focus-within:border-primary-200">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconTone('search')}`}>
                    <FilledIcon name="search" className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">Keyword</span>
                    <input
                      value={draft.q}
                      onChange={(event) => onChange('q', event.target.value)}
                      placeholder="Condition, doctor, test, hospital..."
                      className="mt-0.5 w-full bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400"
                    />
                  </span>
                </label>

                <PillGroup
                  value={draft.scope}
                  onChange={(value) => onChange('scope', value)}
                  options={hidePackagesScope ? SCOPE_OPTIONS.filter((o) => o.value !== 'packages') : SCOPE_OPTIONS}
                  emptyLabel="Any care"
                  columns="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
                />
              </div>
            </FilterCard>

            <FilterCard title="Provider details" icon="location">
              <div className="grid gap-3 md:grid-cols-3">
                <FilterSelect
                  label="Location"
                  icon="location"
                  value={draft.location}
                  onChange={(value) => onChange('location', value)}
                  options={locations}
                  placeholder="Any location"
                />
                <FilterSelect
                  label="Specialty"
                  icon="stethoscope"
                  value={draft.specialty}
                  onChange={(value) => onChange('specialty', value)}
                  options={specialties}
                  placeholder="Any specialty"
                />
                <FilterSelect
                  label="Service type"
                  icon="box"
                  value={draft.serviceType}
                  onChange={(value) => onChange('serviceType', value)}
                  options={serviceTypes}
                  placeholder="Any service"
                />
              </div>
            </FilterCard>

            <FilterCard title="Preferences" icon="star">
              <div className="grid gap-4 lg:grid-cols-3">
                <SegmentGroup
                  title="Distance"
                  icon="location"
                  value={draft.distance}
                  onChange={(value) => onChange('distance', value)}
                  options={DISTANCE_OPTIONS}
                  emptyLabel="Any"
                />
                <SegmentGroup
                  title="Price"
                  icon="credit-card"
                  value={draft.price}
                  onChange={(value) => onChange('price', value)}
                  options={PRICE_OPTIONS}
                  emptyLabel="Any"
                />
                <SegmentGroup
                  title="Rating"
                  icon="star"
                  value={draft.rating}
                  onChange={(value) => onChange('rating', value)}
                  options={RATING_OPTIONS}
                  emptyLabel="Any"
                />
              </div>

              <div className="mt-4">
                <EmergencyToggle
                  checked={draft.emergency === 'true'}
                  onChange={(checked) => onChange('emergency', checked ? 'true' : '')}
                />
              </div>
            </FilterCard>

            <SelectedFilters active={active} onRemove={(key) => onChange(key, '')} />
          </div>
        </div>

        <footer className="shrink-0 border-t border-slate-100 bg-white px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[44px] items-center justify-center rounded-2xl border border-slate-200 px-5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Reset filters
            </button>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="rounded-2xl bg-slate-50 px-4 py-2 text-sm font-bold text-slate-600 sm:hidden">
                {resultCount} current matches
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-2xl px-5 text-sm font-bold text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-primary-700 px-6 text-sm font-bold text-white shadow-lg shadow-primary-200 transition-colors hover:bg-primary-800"
              >
                <FilledIcon name="search" className="h-4 w-4" />
                Show results
              </button>
            </div>
          </div>
        </footer>
      </form>
    </div>,
    document.body,
  );
}

function toOptions(items) {
  return items
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .map((item) => ({ value: item, label: item }));
}

function FilterCard({ title, icon, children }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconTone(icon)}`}>
          <FilledIcon name={icon} className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-bold text-slate-950">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function PillGroup({ value, onChange, options, emptyLabel, columns = 'grid-cols-2' }) {
  const choices = [{ value: '', label: emptyLabel, icon: 'check' }, ...options];

  return (
    <div className={`grid gap-2 ${columns}`}>
      {choices.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value || 'any'}
            type="button"
            onClick={() => onChange(option.value)}
            className={`press flex min-h-[58px] items-center gap-2 rounded-2xl border px-3 text-left text-sm font-bold transition-all ${
              active
                ? 'border-primary-700 bg-primary-700 text-white shadow-lg shadow-primary-100'
                : 'border-slate-200 bg-white text-slate-700 hover:border-primary-200 hover:bg-primary-50/70'
            }`}
          >
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-white/15 text-white' : iconTone(option.icon || 'check')}`}>
              <FilledIcon name={option.icon || 'check'} className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block leading-tight">{option.label}</span>
              {option.hint && (
                <span className={`mt-0.5 hidden text-xs font-semibold leading-tight xl:block ${active ? 'text-white/75' : 'text-slate-400'}`}>
                  {option.hint}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function FilterSelect({ label, icon, value, onChange, options, placeholder }) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500">
        <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${iconTone(icon)}`}>
          <FilledIcon name={icon} className="h-3.5 w-3.5" />
        </span>
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold text-slate-800 outline-none transition-colors focus:border-primary-300 focus:bg-white"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

function SegmentGroup({ title, icon, value, onChange, options, emptyLabel }) {
  const choices = [{ value: '', label: emptyLabel }, ...options];

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500">
        <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${iconTone(icon)}`}>
          <FilledIcon name={icon} className="h-3.5 w-3.5" />
        </span>
        {title}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {choices.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={option.value || 'any'}
              type="button"
              onClick={() => onChange(option.value)}
              className={`press flex min-h-[42px] items-center justify-center rounded-2xl border px-3 text-center text-xs font-bold transition-all ${
                active
                  ? 'border-primary-700 bg-primary-700 text-white shadow-md shadow-primary-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-primary-200 hover:bg-primary-50/70'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SelectedFilters({ active, onRemove }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="shrink-0 text-xs font-bold uppercase tracking-widest text-slate-400">Selected</div>
        {active.length === 0 ? (
          <p className="text-sm font-semibold text-slate-500">No filters selected yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {active.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onRemove(item.key)}
                className="inline-flex min-h-[32px] items-center gap-2 rounded-full border border-primary-100 bg-primary-50 px-3 text-xs font-bold text-primary-800 transition-colors hover:bg-white"
                title={`Remove ${item.label}`}
              >
                {item.label}
                <span aria-hidden="true" className="text-primary-500">×</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function EmergencyToggle({ checked, onChange }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onChange(!checked)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChange(!checked); } }}
      className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all ${
        checked
          ? 'border-rose-200 bg-rose-50 text-rose-900'
          : 'border-slate-200 bg-white text-slate-800 hover:border-rose-200 hover:bg-rose-50/50'
      }`}
    >
      <span className="flex items-center gap-3">
        <motion.span
          animate={{ scale: checked ? [1, 1.12, 1] : 1 }}
          transition={{ duration: 0.3 }}
          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${checked ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-600'}`}
        >
          <FilledIcon name="emergency" className="h-5 w-5" />
        </motion.span>
        <span>
          <span className="block text-sm font-bold">24x7 emergency support</span>
          <span className="mt-0.5 block text-xs font-semibold text-slate-500">Prioritize urgent-care providers.</span>
        </span>
      </span>
      <span onClick={(e) => e.stopPropagation()}>
        <Switch checked={checked} onChange={onChange} size="md" label="24x7 emergency support" />
      </span>
    </div>
  );
}
