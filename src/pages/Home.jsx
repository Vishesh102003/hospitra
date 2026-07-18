import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import ScrollRow from '../components/ui/ScrollRow';
import PackageCard from '../components/ui/PackageCard';
import ProviderCard from '../components/ui/ProviderCard';
import DoctorCard from '../components/ui/DoctorCard';
import Marquee from '../components/ui/Marquee';
import { api } from '../lib/api';
import { useCity } from '../hooks/useCity';
import { safeRelativeHref } from '../lib/safeLinks';
import { motion, useReducedMotion } from 'framer-motion';
import { hero, trustStrip } from '../data/content';

// Pure Hospitra branding — every decorative accent uses the primary (logo)
// palette. No per-item rainbow tones.
const SPECIALTIES = [
  { name: 'Cardiologist',  icon: 'heart' },
  { name: 'Dermatologist', icon: 'sparkle' },
  { name: 'Pediatrician',  icon: 'baby' },
  { name: 'Dentist',       icon: 'tooth' },
  { name: 'Orthopedic',    icon: 'bone' },
  { name: 'Gynaecologist', icon: 'female' },
  { name: 'Psychiatrist',  icon: 'chat' },
];

const HOW_IT_WORKS = [
  { icon: 'search', title: 'Search & compare', body: 'Find verified doctors, hospitals, labs, and packages in your city — compare ratings and prices side by side.' },
  { icon: 'calendar', title: 'Book instantly', body: 'Pick a slot that works for you and confirm in under a minute. No calls, no queues, zero booking fees.' },
  { icon: 'shield-check', title: 'Get trusted care', body: 'Walk in with your confirmation, and keep every report and health record in one place on Hospitra.' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.5, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] } }),
};
const stagger = { show: { transition: { staggerChildren: 0.07 } } };



// WEB-010: Ambulance tab removed (module hidden until complete).
const SEARCH_TABS = [
  { id: 'doctors', label: 'Doctors', icon: 'stethoscope', params: { scope: 'doctors' } },
  { id: 'hospitals', label: 'Hospitals', icon: 'hospital', params: { scope: 'hospitals' } },
  { id: 'labs', label: 'Lab tests', icon: 'beaker', params: { scope: 'labs' } },
  { id: 'packages', label: 'Packages', icon: 'box', params: { scope: 'packages' } },
];

const TRENDING = ['Cardiologist', 'Full body checkup', 'Orthopedic', 'Dermatologist', 'Diabetes panel'];

// Rotating examples shown in the search placeholder while it sits empty.
const PLACEHOLDER_QUERIES = ['cardiologist near you', 'full body checkup', 'CBC blood test', 'dentist appointment', 'diabetes panel'];

export default function Home() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState('doctors');
  const [query, setQuery] = useState('');
  const [bannerAds, setBannerAds] = useState([]);
  const [hospitraPackages, setHospitraPackages] = useState([]);
  const [featuredProviders, setFeaturedProviders] = useState([]);
  const [popularDoctors, setPopularDoctors] = useState([]);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const { city, setCity } = useCity();
  const [editingCity, setEditingCity] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);

  // Cycle the example placeholder while the field is empty; hold still under
  // prefers-reduced-motion.
  useEffect(() => {
    if (reduceMotion) return undefined;
    const id = setInterval(() => setPlaceholderIdx((i) => (i + 1) % PLACEHOLDER_QUERIES.length), 3000);
    return () => clearInterval(id);
  }, [reduceMotion]);

  useEffect(() => {
    api.getActiveAds({ surface: 'banner' }).then(setBannerAds).catch(() => {});
    api.searchMarketplace({}).then((d) => {
      // Show featured providers first, then fill with the top-rated rest so the
      // row isn't near-empty when only a few providers are flagged "featured".
      const ranked = [...(d?.providers || [])].sort(
        (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (b.rating || 0) - (a.rating || 0),
      );
      setFeaturedProviders(ranked.slice(0, 8));
    }).catch(() => {}).finally(() => setProvidersLoading(false));
    api.searchMarketplace({ scope: 'doctors' }).then((d) => {
      setPopularDoctors((d?.doctors || []).slice(0, 6));
    }).catch(() => {}).finally(() => setDoctorsLoading(false));
  }, []);

  useEffect(() => {
    setPackagesLoading(true);
    api.getUniversalPackages(city).then(setHospitraPackages).catch(() => {}).finally(() => setPackagesLoading(false));
  }, [city]);

  const searchFor = (term) => {
    const params = new URLSearchParams();
    const tab = SEARCH_TABS.find((item) => item.id === activeTab);
    Object.entries(tab?.params || {}).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    if (term) params.set('q', term);
    if (city) params.set('location', city);
    const qs = params.toString();
    navigate(qs ? `/services?${qs}` : '/services');
  };

  const handleSearch = (e) => {
    e.preventDefault();
    searchFor(query);
  };

  // Local suggestions (marketplace pattern: popular searches reduce friction
  // to search) — filtered live as the user types; no API round-trip.
  const suggestQ = query.trim().toLowerCase();
  const trendingMatches = suggestQ ? TRENDING.filter((t) => t.toLowerCase().includes(suggestQ)) : TRENDING;
  const specialtyMatches = suggestQ ? SPECIALTIES.filter((s) => s.name.toLowerCase().includes(suggestQ)) : SPECIALTIES.slice(0, 4);

  const trustItems = trustStrip.map((t) => (
    <span key={t} className="mx-6 inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-primary-800">
      <FilledIcon name="shield-check" className="h-4 w-4 text-mint-600" /> {t}
    </span>
  ));

  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-50 via-white to-primary-100/50 pt-28 pb-16">
        {/* Video Background — skipped entirely under prefers-reduced-motion
            (the gradient section background stands in for it). */}
        {!reduceMotion && (
          <video
            autoPlay loop muted playsInline disablePictureInPicture
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover [image-rendering:high-quality]"
            style={{ filter: 'contrast(1.04) saturate(1.06)' }}
          >
            <source src="/metahos.mp4" type='video/mp4; codecs="avc1.640028"' />
            <source src="/metahos.mp4" type="video/mp4" />
          </video>
        )}
        {/* Scrim: strong at the top (headline contrast) fading toward the
            search widget, plus a bottom fade that dissolves into the page. */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/95 via-white/75 to-white/45"></div>
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white to-transparent"></div>

        <div className="h-wrap relative z-10 flex flex-col items-center justify-center min-h-[60vh] sm:min-h-[70vh]">
          <div className="max-w-4xl w-full pt-4 sm:pt-8 pb-10 sm:pb-14 text-center">

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="font-serif text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 md:text-7xl"
            >
              One Platform for<br />
              <span className="bg-grad-primary bg-clip-text text-transparent">All Your Healthcare Needs</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.22 }}
              className="mt-4 sm:mt-6 text-base sm:text-lg leading-relaxed text-slate-600 max-w-2xl mx-auto"
            >
              {hero.subheading}
            </motion.p>

            {/* Search Widget — the primary CTA of the page */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.34 }}
              className="mt-8 mx-auto w-full max-w-3xl relative z-20 text-left"
            >
              {/* Category chips — compact icon + label pills above the bar,
                  active state is a solid brand pill (shared layout animation). */}
              <div className="flex flex-nowrap sm:justify-center gap-2 px-1 pb-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {SEARCH_TABS.map(tab => {
                  const active = activeTab === tab.id;
                  return (
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 ${
                        active ? 'text-white' : 'bg-white/85 text-slate-600 ring-1 ring-slate-200/70 hover:text-primary-700 hover:ring-primary-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="search-tab-active"
                          className="absolute inset-0 rounded-full bg-primary-700 shadow-glow-aqua -z-10"
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        />
                      )}
                      <FilledIcon name={tab.icon} className="h-4 w-4" />
                      {tab.label}
                    </motion.button>
                  );
                })}
              </div>

              <div className="relative">

              <form
                onSubmit={handleSearch}
                className={`flex flex-col gap-1 rounded-[28px] bg-white p-2 shadow-pill ring-1 transition-shadow duration-300 sm:flex-row sm:items-center sm:gap-0 sm:rounded-full ${
                  searchFocused ? 'ring-primary-300/80' : 'ring-slate-200/70'
                }`}
              >
                <div className="group flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 transition-colors hover:bg-slate-50 sm:w-48 sm:py-2">
                  <FilledIcon name="location" className="h-5 w-5 shrink-0 text-primary-600" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Where</div>
                    {editingCity ? (
                      <input
                        autoFocus
                        defaultValue={city || 'Bengaluru'}
                        onBlur={(e) => { setCity(e.target.value); setEditingCity(false); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setCity(e.target.value); setEditingCity(false); } }}
                        className="w-28 bg-transparent text-base sm:text-sm font-semibold text-slate-900 outline-none border-b border-primary-400"
                      />
                    ) : (
                      <button type="button" onClick={() => setEditingCity(true)} className="block truncate text-sm font-semibold text-slate-900 hover:text-primary-700 transition-colors">
                        {city || 'Bengaluru'}
                      </button>
                    )}
                  </div>
                  <button type="button" onClick={() => setEditingCity(true)} aria-label="Change city" className="ml-auto">
                    <FilledIcon name="chevron-down" className="h-4 w-4 text-slate-400 transition-colors group-hover:text-slate-700" />
                  </button>
                </div>

                <div aria-hidden="true" className="mx-4 h-px bg-slate-100 sm:mx-0 sm:h-8 sm:w-px sm:shrink-0 sm:bg-slate-200" />

                <div className="flex flex-1 items-center gap-3 rounded-full px-4 py-2.5 sm:py-2">
                  <FilledIcon name="search" className="h-5 w-5 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    aria-label="Search doctors, hospitals, labs and packages"
                    placeholder={`Try “${PLACEHOLDER_QUERIES[placeholderIdx]}”`}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setSearchFocused(false)}
                    onKeyDown={(e) => { if (e.key === 'Escape') { setSearchFocused(false); e.target.blur(); } }}
                    className="w-full bg-transparent text-base sm:text-sm outline-none placeholder:text-slate-400 font-medium text-slate-900"
                  />
                  {query && (
                    <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
                      <FilledIcon name="plus" className="h-4 w-4 rotate-45" />
                    </button>
                  )}
                </div>

                <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }} type="submit" className="flex shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-br from-primary-600 via-primary-700 to-primary-500 px-7 py-3 text-sm font-bold text-white hover:from-primary-700 hover:via-primary-800 hover:to-primary-500 shadow-glow-aqua focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:ring-offset-2">
                  <FilledIcon name="search" className="h-4 w-4" /> Search
                </motion.button>
              </form>

              {/* Suggestions popover — trending searches + specialties, filtered
                  as the user types. mousedown is swallowed so the input keeps
                  focus until a suggestion actually navigates. */}
              {searchFocused && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  onMouseDown={(e) => e.preventDefault()}
                  className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-glass-lg"
                >
                  <div className="max-h-80 overflow-y-auto p-3">
                    {suggestQ && (
                      <button type="button" onClick={() => searchFor(query.trim())} className="flex w-full items-center gap-3 rounded-2xl bg-primary-25/80 px-3 py-3 text-left text-sm font-semibold text-primary-800 transition-colors hover:bg-primary-50">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-600 text-white">
                          <FilledIcon name="search" className="h-4 w-4" />
                        </span>
                        Search for “{query.trim()}”
                        <FilledIcon name="arrow-right" className="ml-auto h-4 w-4 text-primary-400" />
                      </button>
                    )}
                    {trendingMatches.length > 0 && (
                      <>
                        <div className="px-3 pt-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Trending</div>
                        {trendingMatches.map((t) => (
                          <button key={t} type="button" onClick={() => searchFor(t)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-primary-25 hover:text-primary-800">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                              <FilledIcon name="trending" className="h-4 w-4" />
                            </span>
                            {t}
                          </button>
                        ))}
                      </>
                    )}
                    {specialtyMatches.length > 0 && (
                      <>
                        <div className="px-3 pt-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Specialties</div>
                        {specialtyMatches.map((s) => (
                          <button key={s.name} type="button" onClick={() => navigate(`/services?specialty=${encodeURIComponent(s.name)}`)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-primary-25 hover:text-primary-800">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                              <FilledIcon name={s.icon} className="h-4 w-4" />
                            </span>
                            {s.name}
                          </button>
                        ))}
                      </>
                    )}
                    {suggestQ && trendingMatches.length === 0 && specialtyMatches.length === 0 && (
                      <p className="px-3 py-2 text-xs text-slate-500">Press Enter to search across doctors, hospitals, labs and packages.</p>
                    )}
                  </div>
                </motion.div>
              )}
              </div>
            </motion.div>

            <div className="mt-4 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-3 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-primary-700 font-semibold">
                <FilledIcon name="trending" className="h-3.5 w-3.5" /> Trending
              </span>
              <div className="flex flex-wrap justify-center gap-2">
                {TRENDING.map((t) => (
                  <Link key={t} to={`/services?q=${encodeURIComponent(t)}`} className="rounded-full border border-white/60 ring-1 ring-slate-200/50 bg-white/90 px-3 py-1.5 font-semibold text-slate-700 hover:border-primary-300 hover:text-primary-700 hover:shadow-glow-aqua transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
                    {t}
                  </Link>
                ))}
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Trust marquee — the care network, one quiet line */}
      <section aria-label="Verified on Hospitra" className="border-y border-primary-100/60 bg-primary-25 py-4">
        {reduceMotion ? (
          <div className="h-wrap flex flex-wrap items-center justify-center gap-y-2">{trustItems}</div>
        ) : (
          <Marquee speed={30}>{trustItems}</Marquee>
        )}
      </section>

{/* Banner ad slot — populated from /ads/active when providers run banner campaigns */}
      {bannerAds.length > 0 && (
        <section className="h-wrap pt-8">
          <BannerAdCarousel ads={bannerAds.filter((a) => a.placementId === 'home-banner')} />
        </section>
      )}

{/* Specialty quick-pick */}
      <section className="h-wrap py-14 sm:py-16">
        <div className="flex items-end justify-between border-b border-slate-100 pb-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-primary-600">Find by specialty</div>
            <h2 className="font-serif text-3xl font-bold text-slate-900 mt-2">Browse care by specialty.</h2>
          </div>
        </div>
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          variants={stagger}
          className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8"
        >
          {SPECIALTIES.map((s, i) => (
            <motion.div key={s.name} custom={i} variants={fadeUp} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link to={`/services?specialty=${encodeURIComponent(s.name)}`} className="group flex h-full flex-col items-center gap-3 rounded-3xl border border-slate-100 bg-primary-25/70 px-3 py-6 text-center transition-all hover:border-primary-200 hover:bg-white hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-primary-600 shadow-soft transition-colors group-hover:bg-primary-600 group-hover:text-white">
                  <FilledIcon name={s.icon} className="h-6 w-6" />
                </span>
                <span className="text-sm font-semibold text-slate-800">{s.name}</span>
              </Link>
            </motion.div>
          ))}
          <motion.div custom={SPECIALTIES.length} variants={fadeUp} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Link to="/services" className="group flex h-full flex-col items-center justify-center gap-3 rounded-3xl border border-primary-100 bg-white px-3 py-6 text-center transition-all hover:border-primary-300 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 text-white transition-transform group-hover:translate-x-0.5">
                <FilledIcon name="arrow-right" className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-primary-700">View all</span>
            </Link>
          </motion.div>
        </motion.div>
      </section>

      {/* Packages */}
      {(packagesLoading || hospitraPackages.length > 0) && (
        <section className="h-wrap py-14 sm:py-16">
          <ScrollRow
            title="Packages"
            subtitle="Curated and Managed by Hospitra · Available at partner hospitals & diagnostics."
            viewAllHref="/services?scope=packages"
          >
            {packagesLoading && hospitraPackages.length === 0 && Array.from({ length: 4 }).map((_, i) => (
              <div key={`pkg-skel-${i}`} className="w-[280px] shrink-0 snap-start">
                <DoctorCardSkeleton />
              </div>
            ))}
            {hospitraPackages.slice(0, 8).map((pkg, i) => (
              <motion.div key={pkg.id} custom={i} variants={fadeUp} className="w-[280px] shrink-0 snap-start">
                <PackageCard pkg={pkg} />
              </motion.div>
            ))}
          </ScrollRow>
        </section>
      )}

      {/* Featured Providers */}
      {(providersLoading || featuredProviders.length > 0) && (
        <section className="bg-primary-25/60 py-14 sm:py-16">
          <div className="h-wrap">
            <ScrollRow
              eyebrow="Featured Providers"
              title="Top-rated healthcare providers."
              viewAllHref="/services"
            >
              {providersLoading && featuredProviders.length === 0 && Array.from({ length: 4 }).map((_, i) => (
                <div key={`prov-skel-${i}`} className="w-[280px] shrink-0 snap-start">
                  <DoctorCardSkeleton />
                </div>
              ))}
              {featuredProviders.map((p, i) => (
                <motion.div key={p.id} custom={i} variants={fadeUp} className="w-[280px] shrink-0 snap-start">
                  <ProviderCard provider={p} />
                </motion.div>
              ))}
            </ScrollRow>
          </div>
        </section>
      )}

      {/* Popular Doctors */}
      {(doctorsLoading || popularDoctors.length > 0) && (
        <section className="h-wrap py-14 sm:py-16">
          <ScrollRow
            eyebrow="Popular Doctors"
            title="Consult top specialists."
            viewAllHref="/services?scope=doctors"
          >
            {doctorsLoading && popularDoctors.length === 0 && Array.from({ length: 4 }).map((_, i) => (
              <div key={`doc-skel-${i}`} className="w-[280px] shrink-0 snap-start">
                <DoctorCardSkeleton />
              </div>
            ))}
            {popularDoctors.map((d, i) => (
              <motion.div key={`${d.providerId}-${d.id}`} custom={i} variants={fadeUp} className="w-[280px] shrink-0 snap-start">
                <DoctorCard doctor={d} />
              </motion.div>
            ))}
          </ScrollRow>
        </section>
      )}

      {/* How it works */}
      <section className="bg-grad-section py-14 sm:py-20">
        <div className="h-wrap">
          <div className="text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-primary-600">How it works</div>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-slate-900 mt-2">Care in three simple steps.</h2>
          </div>
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            variants={stagger}
            className="mt-10 grid gap-6 md:grid-cols-3"
          >
            {HOW_IT_WORKS.map((step, i) => (
              <motion.div key={step.title} custom={i} variants={fadeUp} className="relative rounded-3xl border border-slate-100 bg-white p-8 shadow-soft transition-shadow hover:shadow-card-hover">
                <span className="absolute top-6 right-6 font-serif text-4xl font-bold text-primary-100" aria-hidden="true">{i + 1}</span>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                  <FilledIcon name={step.icon} className="h-6 w-6" />
                </span>
                <h3 className="mt-5 font-serif text-xl font-bold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.body}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA banner */}
      <section className="h-wrap py-14 sm:py-16">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-800 via-primary-700 to-primary-500 p-10 text-center text-white shadow-glass-lg"
        >
          {!reduceMotion && (
            <motion.div
              aria-hidden
              className="absolute -top-16 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl"
              animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.7, 0.4] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          <h2 className="font-serif text-3xl md:text-4xl font-bold relative">Start Your Healthcare Journey Today</h2>
          <p className="mt-3 text-primary-50/90 relative">Hospitra – Find The Right Care</p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row relative">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}>
              <Link to="/book" className="btn-white">
                <FilledIcon name="calendar" className="h-4 w-4" /> Book Appointment
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}>
              <Link to={hero.secondaryCta.href} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/40 px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
                <FilledIcon name="hospital" className="h-4 w-4" /> {hero.secondaryCta.label}
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </section>

      {/* Soft seam into the footer */}
      <div aria-hidden="true" className="h-12 bg-grad-section" />
    </div>
  );
}

function BannerAdCarousel({ ads }) {
  if (!ads.length) return null;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {ads.slice(0, 2).map((ad) => (
        <a
          key={ad.id}
          href={safeRelativeHref(ad.ctaUrl, `/providers/${ad.providerId}`)}
          onClick={() => api.trackAdClick(ad.id).catch(() => {})}
          className="group block rounded-3xl overflow-hidden bg-gradient-to-br from-primary-800 via-primary-700 to-primary-700 text-white relative shadow-glass-lg hover:shadow-glow-aqua transition-shadow"
        >
          {ad.creativeUrl && <img src={ad.creativeUrl} alt={ad.headline} className="absolute inset-0 w-full h-full object-cover opacity-30 group-hover:opacity-40 transition-opacity" />}
          <div className="relative z-10 p-6 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[10px] font-bold tracking-widest text-primary-200 uppercase">Sponsored · {ad.providerName}</div>
              <h3 className="mt-1 font-serif text-xl md:text-2xl font-bold">{ad.headline}</h3>
              {ad.body && <p className="mt-1 text-sm text-primary-100/90 line-clamp-1">{ad.body}</p>}
            </div>
            <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white text-primary-800 px-4 py-2 text-xs font-bold">{ad.ctaText || 'Book now'} →</span>
          </div>
        </a>
      ))}
    </div>
  );
}

// Shimmer placeholder shown while a listing row loads — mirrors the
// card layout (corner avatar, eyebrow, name, meta, bottom action bar).
function DoctorCardSkeleton() {
  return (
    <div className="hp-skel-card" aria-hidden="true">
      <div className="hp-skel-top">
        <div className="hp-skel hp-skel-avatar" />
        <div className="hp-skel-lines">
          <div className="hp-skel hp-skel-title" />
          <div className="hp-skel hp-skel-desc" />
        </div>
      </div>
      <div className="hp-skel hp-skel-block" />
      <div className="hp-skel hp-skel-footer" />
    </div>
  );
}
