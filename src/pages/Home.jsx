import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import { api } from '../lib/api';
import { useCity } from '../hooks/useCity';
import { safeRelativeHref } from '../lib/safeLinks';
import { motion } from 'framer-motion';
import { hero, howItWorks, whyChoose } from '../data/content';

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

const AVATAR_PALETTES = [
  'from-violet-500 to-purple-600',
  'from-rose-500 to-pink-600',
  'from-sky-500 to-cyan-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-500',
  'from-indigo-500 to-blue-600',
  'from-fuchsia-500 to-pink-500',
  'from-lime-500 to-emerald-500',
];
function avatarGradient(name) {
  const idx = (name?.charCodeAt(0) || 72) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
}

export default function Home() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('doctors');
  const [query, setQuery] = useState('');
  const [bannerAds, setBannerAds] = useState([]);
  const [hospitraPackages, setHospitraPackages] = useState([]);
  const [featuredProviders, setFeaturedProviders] = useState([]);
  const [popularDoctors, setPopularDoctors] = useState([]);
  const { city, setCity } = useCity();
  const [editingCity, setEditingCity] = useState(false);

  useEffect(() => {
    api.getActiveAds({ surface: 'banner' }).then(setBannerAds).catch(() => {});
    api.getUniversalPackages().then(setHospitraPackages).catch(() => {});
    api.searchMarketplace({}).then((d) => {
      setFeaturedProviders((d?.providers || []).filter((p) => p.featured).slice(0, 4));
    }).catch(() => {});
    api.searchMarketplace({ scope: 'doctors' }).then((d) => {
      setPopularDoctors((d?.doctors || []).slice(0, 6));
    }).catch(() => {});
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
                <Link to={hero.primaryCta.href} className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-primary-700 px-6 sm:px-8 py-3 text-sm font-bold text-white shadow-lg shadow-primary-200 hover:bg-primary-800">
                  <FilledIcon name="calendar" className="h-4 w-4" /> {hero.primaryCta.label}
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} className="w-full sm:w-auto">
                <Link to={hero.secondaryCta.href} className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-slate-200 bg-white/80 px-6 sm:px-8 py-3 text-sm font-bold text-slate-800 hover:bg-white">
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
                  <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} type="button" onClick={handleSearch} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:border-violet-300 hover:text-violet-700 hover:bg-violet-50/50 transition-colors">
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
        <section className="h-wrap pt-12">
          <BannerAdCarousel ads={bannerAds.filter((a) => a.placementId === 'home-banner')} />
        </section>
      )}

{/* Specialty quick-pick */}
      <section className="h-wrap py-10">
        <div className="flex items-end justify-between border-b border-slate-100 pb-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-amber-600">Find by specialty</div>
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

      {/* Hospitra Universal Packages */}
      {hospitraPackages.length > 0 && (
        <section className="h-wrap py-16">
          <div className="flex items-end justify-between border-b border-slate-100 pb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <FilledIcon name="shield-check" className="h-4 w-4 text-indigo-500" />
                <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">Hospitra Universal Packages</span>
              </div>
              <h2 className="font-serif text-3xl font-bold text-slate-900 mt-1">Curated health checkups</h2>
              <p className="mt-1 text-sm text-slate-500">Curated and Managed by Hospitra · Available at partner hospitals &amp; diagnostics.</p>
            </div>
            <Link to="/services?scope=packages" className="shrink-0 text-sm font-bold text-primary-700 hover:text-primary-800">View all →</Link>
          </div>
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            variants={stagger}
            className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {hospitraPackages.slice(0, 8).map((pkg, i) => (
              <motion.div key={pkg.id} custom={i} variants={fadeUp} whileHover={{ y: -2 }}>
                <Link
                  to={`/services?scope=packages&q=${encodeURIComponent(pkg.name)}`}
                  className="group flex flex-col rounded-xl border border-slate-200 bg-white p-4 hover:border-indigo-300 hover:shadow-md transition-all h-full"
                >
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">{pkg.name}</h3>
                  {pkg.description && <p className="mt-1 text-xs text-slate-500 line-clamp-2">{pkg.description}</p>}
                  {pkg.components?.length > 0 && (
                    <p className="mt-2 text-[11px] text-slate-400">
                      {pkg.components.slice(0, 3).join(' · ')}
                      {pkg.components.length > 3 ? ` +${pkg.components.length - 3} more` : ''}
                    </p>
                  )}
                  <div className="mt-auto pt-2.5 flex items-center justify-between">
                    <span className="font-bold text-indigo-700 text-sm">
                      {pkg.indicativePrice ? `From ₹${pkg.indicativePrice.toLocaleString('en-IN')}` : 'Price varies'}
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </section>
      )}

      {/* Featured Providers */}
      {featuredProviders.length > 0 && (
        <section className="h-wrap py-12">
          <div className="flex items-end justify-between border-b border-slate-100 pb-6">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-rose-600">Featured Providers</div>
              <h2 className="font-serif text-3xl font-bold text-slate-900 mt-2">Top-rated healthcare providers.</h2>
            </div>
            <Link to="/services" className="shrink-0 text-sm font-bold text-primary-700 hover:text-primary-800">View all →</Link>
          </div>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={stagger} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProviders.map((p, i) => (
              <motion.div key={p.id} custom={i} variants={fadeUp} whileHover={{ y: -2 }}>
                <Link to={`/providers/${p.id}`} className="group flex flex-col rounded-xl border border-slate-200 bg-white p-4 hover:border-primary-300 hover:shadow-md transition-all h-full">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${avatarGradient(p.name)} text-white text-base font-bold shadow-sm`}>
                    {p.name?.[0] || 'H'}
                  </div>
                  <div className="mt-3 font-bold text-slate-900 group-hover:text-primary-700 transition-colors text-sm">{p.name}</div>
                  {p.location && <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">{p.location}</div>}
                  <div className="mt-auto pt-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-600">★ {p.rating}</span>
                    {p.verified && <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">Verified</span>}
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </section>
      )}

      {/* Popular Doctors */}
      {popularDoctors.length > 0 && (
        <section className="h-wrap py-12">
          <div className="flex items-end justify-between border-b border-slate-100 pb-6">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-violet-600">Popular Doctors</div>
              <h2 className="font-serif text-3xl font-bold text-slate-900 mt-2">Consult top specialists.</h2>
            </div>
            <Link to="/services?scope=doctors" className="shrink-0 text-sm font-bold text-primary-700 hover:text-primary-800">View all →</Link>
          </div>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={stagger} className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {popularDoctors.map((d, i) => (
              <motion.div key={`${d.providerId}-${d.id}`} custom={i} variants={fadeUp} whileHover={{ y: -2 }}>
                <Link to={`/providers/${d.providerId}`} className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-violet-300 hover:shadow-md transition-all">
                  {d.photo ? (
                    <img src={d.photo} alt={d.name} className="h-12 w-12 shrink-0 rounded-full object-cover border border-slate-200" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-100 to-sky-100 text-primary-800 font-bold text-sm">
                      {String(d.name || 'D').split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 group-hover:text-violet-700 transition-colors truncate">{d.name}</div>
                    <div className="text-xs text-slate-500 truncate">{[d.specialty, d.experience].filter(Boolean).join(' · ')}</div>
                    {d.fee != null && <div className="text-xs font-bold text-primary-700 mt-0.5">₹{d.fee} consultation</div>}
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </section>
      )}

      {/* How it works */}
      <section className="bg-slate-50 border-y border-slate-100 py-14">
        <div className="h-wrap">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-widest text-primary-700">How it works</div>
            <h2 className="font-serif text-3xl font-bold text-slate-900 mt-2">From search to care in four steps.</h2>
          </div>
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-80px' }}
            variants={stagger}
            className="mt-10 grid gap-6 md:grid-cols-4"
          >
            {howItWorks.map((step, i) => {
              // Unique to How-it-works section, no overlap with other Home grids.
              const meta = [
                { ico: 'search',  color: '#818cf8', bg: '#eef2ff' },  // indigo-400
                { ico: 'doctors', color: '#e879f9', bg: '#fdf4ff' },  // fuchsia-400
                { ico: 'check',   color: '#a3e635', bg: '#f7fee7' },  // lime-400
                { ico: 'heart',   color: '#f87171', bg: '#fef2f2' },  // red-400
              ][i];
              return (
                <motion.div key={step.step} custom={i} variants={fadeUp}>
                  <div className="uvc1 h-full flex flex-col" style={{ '--uvc-accent': meta.color, '--uvc-bg': meta.bg }}>
                    <span className="uvc-corner text-[10px] font-extrabold tracking-widest">{step.step}</span>
                    <span className="uvc-icon"><FilledIcon name={meta.ico} className="h-6 w-6" /></span>
                    <h3 className="uvc-title">{step.title}</h3>
                    <p className="uvc-desc">{step.desc}</p>
                    <span className="uvc-pill mt-auto">Step {step.step}</span>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* Why choose Hospitra */}
      <section className="h-wrap py-14">
        <div className="max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-widest text-primary-700">Why Hospitra</div>
          <h2 className="font-serif text-3xl font-bold text-slate-900 mt-2">Built for trust, speed, and transparency.</h2>
        </div>
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-80px' }}
          variants={stagger}
          className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4"
        >
          {whyChoose.map((item, i) => {
            // Unique to Why-choose section, no overlap with other Home grids.
            const meta = [
              { icon: 'shield-check', color: '#60a5fa', bg: '#eff6ff', tag: 'TRUST' },  // blue-400
              { icon: 'document',     color: '#c084fc', bg: '#faf5ff', tag: 'PRICE' },  // purple-400
              { icon: 'clock',        color: '#4ade80', bg: '#f0fdf4', tag: 'SPEED' },  // green-400
              { icon: 'secure',       color: '#a8a29e', bg: '#fafaf9', tag: 'DPDP'  },  // stone-400
            ][i];
            return (
              <motion.div key={item.title} custom={i} variants={fadeUp}>
                <div className="uvc1 h-full flex flex-col" style={{ '--uvc-accent': meta.color, '--uvc-bg': meta.bg }}>
                  <span className="uvc-corner"><FilledIcon name="check" className="h-4 w-4" /></span>
                  <span className="uvc-icon"><FilledIcon name={meta.icon} className="h-6 w-6" /></span>
                  <h3 className="uvc-title">{item.title}</h3>
                  <p className="uvc-desc">{item.desc}</p>
                  <span className="uvc-pill mt-auto">{meta.tag}</span>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* CTA banner */}
      <section className="h-wrap py-14">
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
            <Link to="/book" className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-3 text-sm font-bold text-primary-800 hover:bg-primary-50 shadow-lg">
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
