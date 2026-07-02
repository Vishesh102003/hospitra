import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import ScrollRow from '../components/ui/ScrollRow';
import PackageCard from '../components/ui/PackageCard';
import ProviderCard from '../components/ui/ProviderCard';
import DoctorCard from '../components/ui/DoctorCard';
import { api } from '../lib/api';
import { useCity } from '../hooks/useCity';
import { safeRelativeHref } from '../lib/safeLinks';
import { motion } from 'framer-motion';
import { hero } from '../data/content';

const SPECIALTIES = [
  { name: 'Cardiologist',  icon: 'heart',       shell: 'bg-rose-100 text-rose-700',       hover: 'hover:border-rose-300 hover:text-rose-700' },
  { name: 'Dermatologist', icon: 'user',        shell: 'bg-amber-100 text-amber-700',     hover: 'hover:border-amber-300 hover:text-amber-700' },
  { name: 'Pediatrician',  icon: 'user',        shell: 'bg-sky-100 text-sky-700',         hover: 'hover:border-sky-300 hover:text-sky-700' },
  { name: 'Dentist',       icon: 'stethoscope', shell: 'bg-violet-100 text-violet-700',   hover: 'hover:border-violet-300 hover:text-violet-700' },
  { name: 'Orthopedic',    icon: 'stethoscope', shell: 'bg-emerald-100 text-emerald-700', hover: 'hover:border-emerald-300 hover:text-emerald-700' },
  { name: 'Gynaecologist', icon: 'user',        shell: 'bg-fuchsia-100 text-fuchsia-700', hover: 'hover:border-fuchsia-300 hover:text-fuchsia-700' },
  { name: 'Psychiatrist',  icon: 'user',        shell: 'bg-teal-100 text-teal-700',       hover: 'hover:border-teal-300 hover:text-teal-700' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.5, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] } }),
};
const stagger = { show: { transition: { staggerChildren: 0.07 } } };



// WEB-010: Ambulance tab removed (module hidden until complete).
const SEARCH_TABS = [
  { id: 'doctors', label: 'Doctors', icon: 'stethoscope', activeBg: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500', params: { scope: 'doctors' } },
  { id: 'hospitals', label: 'Hospitals', icon: 'hospital', activeBg: 'bg-rose-100 text-rose-700', dot: 'bg-rose-500', params: { scope: 'hospitals' } },
  { id: 'labs', label: 'Lab tests', icon: 'beaker', activeBg: 'bg-violet-100 text-violet-700', dot: 'bg-violet-500', params: { scope: 'labs' } },
  { id: 'packages', label: 'Packages', icon: 'box', activeBg: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500', params: { scope: 'packages' } },
];

const TRENDING = ['Cardiologist', 'Full body checkup', 'Orthopedic', 'Dermatologist', 'Diabetes panel'];

export default function Home() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('doctors');
  const [query, setQuery] = useState('');
  const [bannerAds, setBannerAds] = useState([]);
  const [hospitraPackages, setHospitraPackages] = useState([]);
  const [featuredProviders, setFeaturedProviders] = useState([]);
  const [popularDoctors, setPopularDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const { city, setCity } = useCity();
  const [editingCity, setEditingCity] = useState(false);

  useEffect(() => {
    api.getActiveAds({ surface: 'banner' }).then(setBannerAds).catch(() => {});
    api.getUniversalPackages().then(setHospitraPackages).catch(() => {});
    api.searchMarketplace({}).then((d) => {
      // Show featured providers first, then fill with the top-rated rest so the
      // row isn't near-empty when only a few providers are flagged "featured".
      const ranked = [...(d?.providers || [])].sort(
        (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (b.rating || 0) - (a.rating || 0),
      );
      setFeaturedProviders(ranked.slice(0, 8));
    }).catch(() => {});
    api.searchMarketplace({ scope: 'doctors' }).then((d) => {
      setPopularDoctors((d?.doctors || []).slice(0, 6));
    }).catch(() => {}).finally(() => setDoctorsLoading(false));
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const tab = SEARCH_TABS.find((item) => item.id === activeTab);
    Object.entries(tab?.params || {}).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    if (query) params.set('q', query);
    if (city) params.set('location', city);
    const qs = params.toString();
    navigate(qs ? `/services?${qs}` : '/services');
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-50 via-white to-primary-100/50 pt-28 pb-20">
        {/* Video Background */}
        <video
          autoPlay loop muted playsInline disablePictureInPicture
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover [image-rendering:high-quality]"
          style={{ filter: 'contrast(1.04) saturate(1.06)' }}
        >
          <source src="/metahos.mp4" type='video/mp4; codecs="avc1.640028"' />
          <source src="/metahos.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-gradient-to-r from-primary-50/90 via-white/70 to-primary-100/30"></div>
        
        <div className="h-wrap relative z-10 flex flex-col items-center justify-center min-h-[60vh] sm:min-h-[70vh]">
          <div className="max-w-4xl w-full pt-6 sm:pt-10 pb-10 sm:pb-16 text-center">

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="font-serif text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 md:text-7xl"
            >
              One Platform for<br />
              <span className="text-primary-700">All Your Healthcare Needs</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="mt-4 sm:mt-6 text-base sm:text-lg leading-relaxed text-slate-600 max-w-2xl mx-auto"
            >
              {hero.subheading}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-6 sm:mt-8 mx-auto flex w-full max-w-xs flex-col items-stretch gap-2 sm:max-w-none sm:flex-row sm:items-center sm:justify-center sm:gap-3"
            >
              <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} className="w-full sm:w-auto">
                <Link to={hero.primaryCta.href} className="btn-primary w-full sm:w-auto">
                  <FilledIcon name="calendar" className="h-4 w-4" /> {hero.primaryCta.label}
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} className="w-full sm:w-auto">
                <Link to={hero.secondaryCta.href} className="btn-outline w-full sm:w-auto">
                  <FilledIcon name="hospital" className="h-4 w-4" /> {hero.secondaryCta.label}
                </Link>
              </motion.div>
            </motion.div>

            {/* Search Widget */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="mt-10 mx-auto max-w-6xl w-[94%] rounded-[36px] bg-white/95 backdrop-blur-xl p-3 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.2)] ring-1 ring-slate-200/70 relative z-20 text-left"
            >
              <div className="flex flex-nowrap sm:flex-wrap gap-1 border-b border-slate-100 p-2 sm:justify-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {SEARCH_TABS.map(tab => {
                  const active = activeTab === tab.id;
                  return (
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative flex shrink-0 items-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-full px-3 sm:px-4 py-2 sm:py-2.5 text-[13px] sm:text-sm font-semibold transition-colors ${
                        active ? tab.activeBg : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="search-tab-active"
                          className={`absolute inset-0 rounded-full ${tab.activeBg.split(' ')[0]} -z-10`}
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        />
                      )}
                      <FilledIcon name={tab.icon} className="h-4 w-4" />
                      {tab.label}
                      {active && <span className={`h-1.5 w-1.5 rounded-full ${tab.dot}`} />}
                    </motion.button>
                  );
                })}
              </div>

              <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 p-3">
                <div className="flex-1 flex items-center border-r border-slate-100 pr-4 group hover:bg-slate-50/50 rounded-2xl px-3 py-1 transition-colors">
                  <div className="mr-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 group-hover:bg-rose-100 transition-colors">
                    <FilledIcon name="location" className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Where</div>
                    {editingCity ? (
                      <input
                        autoFocus
                        defaultValue={city || 'Bengaluru'}
                        onBlur={(e) => { setCity(e.target.value); setEditingCity(false); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setCity(e.target.value); setEditingCity(false); } }}
                        className="w-32 bg-transparent text-sm font-semibold text-slate-800 outline-none border-b border-primary-300"
                      />
                    ) : (
                      <button type="button" onClick={() => setEditingCity(true)} className="text-sm font-semibold text-slate-800 hover:text-primary-700 transition-colors">
                        {city || 'Bengaluru'}
                      </button>
                    )}
                  </div>
                  <button type="button" onClick={() => setEditingCity(true)} aria-label="Change city" className="ml-2">
                    <FilledIcon name="chevron-down" className="h-4 w-4 text-slate-400 group-hover:text-slate-700 transition-colors" />
                  </button>
                </div>

                <div className="flex-[2] flex items-center pl-2">
                  <div className="mr-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <FilledIcon name="search" className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search for cardiologist, CBC test"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400 font-medium"
                  />
                </div>

                <div className="flex gap-2">
                  <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} type="button" onClick={handleSearch} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:border-primary-300 hover:text-primary-700 hover:bg-primary-50 transition-colors">
                    <FilledIcon name="filter" className="h-4 w-4" /> Filters
                  </motion.button>
                  <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} type="submit" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-primary-600 to-primary-800 px-7 py-3 text-sm font-bold text-white hover:from-primary-700 hover:to-primary-900 shadow-lg shadow-primary-300/40">
                    <FilledIcon name="search" className="h-4 w-4" /> Search
                  </motion.button>
                </div>
              </form>
            </motion.div>

            <div className="mt-4 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-3 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-amber-600 font-semibold">
                <FilledIcon name="trending" className="h-3.5 w-3.5" /> Trending
              </span>
              <div className="flex flex-wrap justify-center gap-2">
                {TRENDING.map((t, i) => {
                  const tones = ['text-emerald-700 bg-emerald-50 border-emerald-200', 'text-rose-700 bg-rose-50 border-rose-200', 'text-violet-700 bg-violet-50 border-violet-200', 'text-orange-700 bg-orange-50 border-orange-200', 'text-amber-700 bg-amber-50 border-amber-200'];
                  return (
                    <Link key={t} to={`/services?q=${encodeURIComponent(t)}`} className={`rounded-full border px-2.5 py-1 font-semibold hover:shadow-sm transition-shadow ${tones[i % tones.length]}`}>
                      {t}
                    </Link>
                  );
                })}
              </div>
            </div>

          </div>
        </div>
      </section>

{/* Banner ad slot — populated from /ads/active when providers run banner campaigns */}
      {bannerAds.length > 0 && (
        <section className="h-wrap pt-8">
          <BannerAdCarousel ads={bannerAds.filter((a) => a.placementId === 'home-banner')} />
        </section>
      )}

{/* Specialty quick-pick */}
      <section className="h-wrap py-8">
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
          className="mt-6 flex flex-wrap gap-3"
        >
          {SPECIALTIES.map((s, i) => (
            <motion.div key={s.name} custom={i} variants={fadeUp} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}>
              <Link to={`/services?specialty=${encodeURIComponent(s.name)}`} className={`group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:shadow-md transition-all ${s.hover}`}>
                <span className={`flex h-7 w-7 items-center justify-center rounded-full ${s.shell} group-hover:rotate-12 transition-transform`}>
                  <FilledIcon name={s.icon} className="h-3.5 w-3.5" />
                </span>
                {s.name}
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* Packages */}
      {hospitraPackages.length > 0 && (
        <section className="h-wrap py-8">
          <ScrollRow
            title="Packages"
            subtitle="Curated and Managed by Hospitra · Available at partner hospitals & diagnostics."
            viewAllHref="/services?scope=packages"
          >
            {hospitraPackages.slice(0, 8).map((pkg, i) => (
              <motion.div key={pkg.id} custom={i} variants={fadeUp} className="w-[280px] shrink-0 snap-start">
                <PackageCard pkg={pkg} />
              </motion.div>
            ))}
          </ScrollRow>
        </section>
      )}

      {/* Featured Providers */}
      {featuredProviders.length > 0 && (
        <section className="h-wrap py-8">
          <ScrollRow
            eyebrow="Featured Providers"
            title="Top-rated healthcare providers."
            viewAllHref="/services"
          >
            {featuredProviders.map((p, i) => (
              <motion.div key={p.id} custom={i} variants={fadeUp} className="w-[280px] shrink-0 snap-start">
                <ProviderCard provider={p} />
              </motion.div>
            ))}
          </ScrollRow>
        </section>
      )}

      {/* Popular Doctors */}
      {(doctorsLoading || popularDoctors.length > 0) && (
        <section className="h-wrap py-8">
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

      {/* CTA banner */}
      <section className="h-wrap py-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-700 to-primary-900 p-10 text-center text-white shadow-xl shadow-primary-200/40"
        >
          <motion.div
            aria-hidden
            className="absolute -top-16 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl"
            animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.7, 0.4] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <h2 className="font-serif text-3xl md:text-4xl font-bold relative">Start Your Healthcare Journey Today</h2>
          <p className="mt-3 text-primary-50/90 relative">Hospitra – Find The Right Care</p>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }} className="mt-6 inline-block relative">
            <Link to="/book" className="btn-white">
              <FilledIcon name="calendar" className="h-4 w-4" /> Book Appointment
            </Link>
          </motion.div>
        </motion.div>
      </section>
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
          className="group block rounded-3xl overflow-hidden bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 text-white relative shadow-xl shadow-primary-200/50 hover:shadow-primary-200 transition-shadow"
        >
          {ad.creativeUrl && <img src={ad.creativeUrl} alt={ad.headline} className="absolute inset-0 w-full h-full object-cover opacity-30 group-hover:opacity-40 transition-opacity" />}
          <div className="relative z-10 p-6 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[10px] font-bold tracking-widest text-amber-300 uppercase">Sponsored · {ad.providerName}</div>
              <h3 className="mt-1 font-serif text-xl md:text-2xl font-bold">{ad.headline}</h3>
              {ad.body && <p className="mt-1 text-sm text-primary-100/90 line-clamp-1">{ad.body}</p>}
            </div>
            <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-amber-400 text-primary-900 px-4 py-2 text-xs font-bold">{ad.ctaText || 'Book now'} →</span>
          </div>
        </a>
      ))}
    </div>
  );
}

// Shimmer placeholder shown while the Popular Doctors row loads — mirrors the
// doctor card layout (corner avatar, eyebrow, name, meta, bottom action bar).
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
