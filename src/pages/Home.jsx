import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EmergencyFloat from '../components/ui/EmergencyFloat';
import { FilledIcon } from '../components/ui/FilledIcon';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import { api } from '../lib/api';
import { motion } from 'framer-motion';
import { hero, services as serviceList, howItWorks, whyChoose } from '../data/content';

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



const SEARCH_TABS = [
  { id: 'doctors', label: 'Doctors', icon: 'stethoscope', activeBg: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
  { id: 'hospitals', label: 'Hospitals', icon: 'hospital', activeBg: 'bg-rose-100 text-rose-700', dot: 'bg-rose-500' },
  { id: 'labs', label: 'Lab tests', icon: 'beaker', activeBg: 'bg-violet-100 text-violet-700', dot: 'bg-violet-500' },
  { id: 'ambulance', label: 'Ambulance', icon: 'ambulance', activeBg: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500' },
  { id: 'packages', label: 'Packages', icon: 'box', activeBg: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' },
];

// Every card on Home uses a UNIQUE light-shade color; nothing repeats across
// Browse / Services / How-it-works / Why-choose grids. 18 distinct hues.
const BROWSE_CARDS = [
  { id: 'consult',   title: 'Consult a doctor',  desc: 'In-clinic & video',     highlight: '8,400+ doctors', tag: 'DOC', icon: 'stethoscope', accent: '#34d399', bg: '#ecfdf5', link: '/services' },
  { id: 'lab',       title: 'Lab tests at home', desc: 'Free sample pickup',    highlight: 'NABL labs',      tag: 'LAB', icon: 'beaker',      accent: '#a78bfa', bg: '#f5f3ff', link: '/services' },
  { id: 'hospital',  title: 'Find a hospital',   desc: 'Live bed availability', highlight: '560+ hospitals', tag: 'HSP', icon: 'hospital',    accent: '#38bdf8', bg: '#f0f9ff', link: '/hospitals' },
  { id: 'packages',  title: 'Health packages',   desc: 'Save up to 60%',        highlight: 'From ₹999',      tag: 'PKG', icon: 'box',         accent: '#fbbf24', bg: '#fffbeb', link: '/services' },
  { id: 'emergency', title: 'Emergency / SOS',   desc: 'Free dispatch',         highlight: 'Avg. 7 min',     tag: 'SOS', icon: 'ambulance',   accent: '#fb7185', bg: '#fff1f2', link: '/sos' },
];

const TRENDING = ['Cardiologist', 'Full body checkup', 'Orthopedic', 'Dermatologist', 'Diabetes panel'];

export default function Home() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('doctors');
  const [query, setQuery] = useState('');
  const [sections, setSections] = useState(null);
  const [bannerAds, setBannerAds] = useState([]);

  useEffect(() => {
    api.getCatalog().then((c) => setSections(c.sections || null)).catch(() => {});
    api.getActiveAds({ surface: 'banner' }).then(setBannerAds).catch(() => {});
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (query) {
      navigate(`/services?q=${query}`);
    } else {
      navigate('/services');
    }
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
        
        <div className="h-wrap relative z-10 flex flex-col items-center justify-center min-h-[70vh]">
          <div className="max-w-4xl w-full pt-10 pb-16 text-center">

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="font-serif text-5xl font-bold tracking-tight text-slate-900 md:text-7xl"
            >
              One Platform for<br />
              <span className="text-primary-700">All Your Healthcare Needs</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="mt-6 text-lg leading-relaxed text-slate-600 max-w-2xl mx-auto"
            >
              {hero.subheading}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}>
                <Link to={hero.primaryCta.href} className="inline-flex items-center gap-2 rounded-full bg-primary-700 px-8 py-3 text-sm font-bold text-white shadow-lg shadow-primary-200 hover:bg-primary-800">
                  <FilledIcon name="calendar" className="h-4 w-4" /> {hero.primaryCta.label}
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}>
                <Link to={hero.secondaryCta.href} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-8 py-3 text-sm font-bold text-slate-800 hover:bg-white">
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
              <div className="flex flex-wrap gap-1 border-b border-slate-100 p-2 justify-center">
                {SEARCH_TABS.map(tab => {
                  const active = activeTab === tab.id;
                  return (
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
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
                <div className="flex-1 flex items-center border-r border-slate-100 pr-4 group cursor-pointer hover:bg-slate-50/50 rounded-2xl px-3 py-1 transition-colors">
                  <div className="mr-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 group-hover:bg-rose-100 transition-colors">
                    <FilledIcon name="location" className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Where</div>
                    <div className="text-sm font-semibold text-slate-800">Bangalore · 560078</div>
                  </div>
                  <FilledIcon name="chevron-down" className="ml-2 h-4 w-4 text-slate-400 group-hover:text-slate-700 transition-colors" />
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
                  <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} type="button" className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:border-violet-300 hover:text-violet-700 hover:bg-violet-50/50 transition-colors">
                    <FilledIcon name="filter" className="h-4 w-4" /> Filters
                  </motion.button>
                  <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} type="submit" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-primary-600 to-primary-800 px-7 py-3 text-sm font-bold text-white hover:from-primary-700 hover:to-primary-900 shadow-lg shadow-primary-300/40">
                    <FilledIcon name="search" className="h-4 w-4" /> Search
                  </motion.button>
                </div>
              </form>
            </motion.div>

            <div className="mt-4 flex items-center justify-center gap-3 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-amber-600 font-semibold">
                <FilledIcon name="trending" className="h-3.5 w-3.5" /> Trending:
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

{/* Navy stat band with animated counters */}
      <section className="relative overflow-hidden bg-gradient-to-r from-primary-700 via-primary-800 to-primary-900 text-white py-12">
        <div className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:18px_18px]" />
        <motion.div
          aria-hidden
          className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="h-wrap relative z-10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            { v: '8400+',   l: 'Verified providers',  ico: 'shield-check' },
            { v: '1200000+', l: 'Patients served',    ico: 'heart' },
            { v: '0',        l: 'Booking fees (₹)',   ico: 'check' },
            { v: '24/7',     l: 'Emergency dispatch', ico: 'ambulance' },
          ].map((s, i) => (
            <motion.div
              key={s.l}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="flex flex-col items-center"
            >
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20">
                <FilledIcon name={s.ico} className="h-4 w-4 text-amber-300" />
              </div>
              <div className="font-serif text-3xl md:text-4xl font-bold">
                <AnimatedCounter value={s.v} className="" />
              </div>
              <div className="mt-1 text-xs uppercase tracking-widest text-primary-100/80">{s.l}</div>
            </motion.div>
          ))}
        </div>
      </section>

{/* Banner ad slot — populated from /ads/active when providers run banner campaigns */}
      {bannerAds.length > 0 && (
        <section className="h-wrap pt-12">
          <BannerAdCarousel ads={bannerAds.filter((a) => a.placementId === 'home-banner')} />
        </section>
      )}

      {/* PRD §5.1 named rails — Nearby Hospitals, Top Diagnostics, Popular Doctors,
          Health Packages, Emergency Services. Pulled from /catalog sections. */}
      {sections && (
        <section className="h-wrap py-12 space-y-12">
          <Rail title="Nearby hospitals"  subtitle="Sorted by distance" linkTo="/services?serviceType=Hospital%20Services">
            {(sections.nearbyHospitals || []).slice(0, 4).map((p) => <ProviderRailCard key={p.id} provider={p} />)}
          </Rail>
          <Rail title="Top diagnostics"  subtitle="Same-day reports & home collection" linkTo="/services?serviceType=Diagnostics">
            {(sections.topDiagnostics || []).slice(0, 4).map((p) => <ProviderRailCard key={p.id} provider={p} />)}
          </Rail>
          <Rail title="Popular doctors"  subtitle="Top-rated specialists" linkTo="/services?serviceType=Doctor%20Appointments">
            {(sections.popularDoctors || []).slice(0, 4).map((d, i) => <DoctorRailCard key={`${d.providerId}-${d.id || i}`} doctor={d} />)}
          </Rail>
          <Rail title="Health packages"  subtitle="Save up to 60%" linkTo="/services?serviceType=Diagnostics">
            {(sections.healthPackages || []).slice(0, 4).map((s) => <PackageRailCard key={s.id} pkg={s} />)}
          </Rail>
          <Rail title="Emergency services"  subtitle="24×7 trauma, ambulance & ER" linkTo="/sos">
            {(sections.emergencyServices || []).slice(0, 4).map((p) => <ProviderRailCard key={p.id} provider={p} emergency />)}
          </Rail>
        </section>
      )}

{/* Specialty quick-pick */}
      <section className="h-wrap pb-4">
        <div className="flex items-end justify-between border-b border-slate-100 pb-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-amber-600">Find by specialty</div>
            <h2 className="font-serif text-3xl font-bold text-slate-900 mt-2">30+ specialties. Verified, every one.</h2>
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

      {/* Browse section */}
      <section className="h-wrap py-20">
        <div className="flex items-end justify-between border-b border-slate-100 pb-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-primary-700">Browse · Marketplace</div>
            <h2 className="font-serif text-3xl font-bold text-slate-900 mt-2">What can we help you with today?</h2>
          </div>
          <Link to="/services" className="text-sm font-bold text-primary-700 hover:text-primary-800 flex items-center gap-1">
            See all services <FilledIcon name="arrow-right" className="h-4 w-4" />
          </Link>
        </div>

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-80px' }}
          variants={stagger}
          className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-5"
        >
          {BROWSE_CARDS.map((card, i) => (
            <motion.div key={card.id} custom={i} variants={fadeUp}>
              <Link
                to={card.link}
                className="uvc1 h-full flex flex-col"
                style={{ '--uvc-accent': card.accent, '--uvc-bg': card.bg }}
              >
                <span className="uvc-corner">
                  <FilledIcon name="arrow-right" className="h-4 w-4" />
                </span>
                <span className="uvc-icon">
                  <FilledIcon name={card.icon} className="h-6 w-6" />
                </span>
                <h3 className="uvc-title">{card.title}</h3>
                <p className="uvc-desc">{card.desc}</p>
                <span className="uvc-pill mt-auto">{card.highlight}</span>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </section>
      
      {/* Services overview */}
      <section className="h-wrap py-20 border-t border-slate-100">
        <div className="max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-widest text-primary-700">Services</div>
          <h2 className="font-serif text-4xl font-bold text-slate-900 mt-2">Everything healthcare, in one place.</h2>
        </div>
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-80px' }}
          variants={stagger}
          className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          {serviceList.map((s, i) => {
            // Distinct from Browse colors; light-shade (400-level) variants.
            const palette = [
              { color: '#2dd4bf', bg: '#f0fdfa', tag: 'CONS' },  // teal-400
              { color: '#22d3ee', bg: '#ecfeff', tag: 'LAB'  },  // cyan-400
              { color: '#f472b6', bg: '#fdf2f8', tag: 'CARE' },  // pink-400
              { color: '#fb923c', bg: '#fff7ed', tag: 'AMB'  },  // orange-400
              { color: '#facc15', bg: '#fefce8', tag: 'CORP' },  // yellow-400
            ];
            const a = palette[i] || palette[0];
            return (
              <motion.div key={s.id} custom={i} variants={fadeUp}>
                <Link to="/services" className="uvc1 h-full flex flex-col" style={{ '--uvc-accent': a.color, '--uvc-bg': a.bg }}>
                  <span className="uvc-corner"><FilledIcon name="arrow-right" className="h-4 w-4" /></span>
                  <span className="uvc-icon"><FilledIcon name={s.icon} className="h-6 w-6" /></span>
                  <h3 className="uvc-title">{s.name}</h3>
                  <p className="uvc-desc">{s.short}</p>
                  <ul className="mt-3 space-y-1.5">
                    {s.features.map(f => (
                      <li key={f} className="uvc-desc !mt-0 flex items-start gap-2 text-xs">
                        <FilledIcon name="check" className="mt-0.5 h-3.5 w-3.5 flex-none" /> {f}
                      </li>
                    ))}
                  </ul>
                  <span className="uvc-pill mt-auto">{a.tag}</span>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* How it works */}
      <section className="bg-slate-50 border-y border-slate-100 py-20">
        <div className="h-wrap">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-widest text-primary-700">How it works</div>
            <h2 className="font-serif text-4xl font-bold text-slate-900 mt-2">From search to care in four steps.</h2>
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
      <section className="h-wrap py-20">
        <div className="max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-widest text-primary-700">Why Hospitra</div>
          <h2 className="font-serif text-4xl font-bold text-slate-900 mt-2">Built for trust, speed, and transparency.</h2>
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
      <section className="h-wrap pb-20">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-primary-700 to-primary-900 p-12 text-center text-white shadow-xl shadow-primary-200/40"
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
            <Link to="/services" className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-3 text-sm font-bold text-primary-800 hover:bg-primary-50 shadow-lg">
              <FilledIcon name="calendar" className="h-4 w-4" /> Book Appointment
            </Link>
          </motion.div>
        </motion.div>
      </section>

      <EmergencyFloat />
    </div>
  );
}

function Rail({ title, subtitle, linkTo, children }) {
  return (
    <div>
      <div className="flex items-end justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="font-serif text-2xl md:text-3xl font-bold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        </div>
        <Link to={linkTo} className="text-sm font-bold text-primary-700 hover:text-primary-800 flex items-center gap-1">See all <FilledIcon name="arrow-right" className="h-4 w-4" /></Link>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
    </div>
  );
}

function ProviderRailCard({ provider, emergency }) {
  return (
    <Link to={`/providers/${provider.id}`} className="rounded-2xl border border-slate-200 bg-white p-4 hover:shadow-lg hover:shadow-primary-100 hover:border-primary-200 transition-all">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold text-slate-900 line-clamp-1">{provider.name}</h3>
        {emergency && <span className="rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold uppercase px-2 py-0.5">SOS</span>}
      </div>
      <p className="text-xs text-slate-500 mt-1 line-clamp-1">{provider.location}</p>
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-700 font-bold">★ {provider.rating}</span>
        <span className="text-slate-700 font-bold">{provider.minPrice ? `From ₹${provider.minPrice}` : 'Free discovery'}</span>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">{provider.distanceKm} km · {provider.serviceCount} services</p>
    </Link>
  );
}

function DoctorRailCard({ doctor }) {
  return (
    <Link to={`/providers/${doctor.providerId}`} className="rounded-2xl border border-slate-200 bg-white p-4 hover:shadow-lg hover:shadow-primary-100 hover:border-primary-200 transition-all">
      <div className="flex gap-3">
        <div className="h-10 w-10 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-bold">{doctor.name?.[0] || 'D'}</div>
        <div className="min-w-0">
          <h3 className="font-bold text-slate-900 line-clamp-1">{doctor.name}</h3>
          <p className="text-xs text-slate-500 line-clamp-1">{doctor.specialty}</p>
        </div>
      </div>
      <p className="text-xs text-slate-500 mt-2">{doctor.providerName}</p>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="text-amber-600 font-bold">★ {doctor.rating}</span>
        <span className="text-slate-700 font-bold">₹{doctor.fee}</span>
      </div>
    </Link>
  );
}

function PackageRailCard({ pkg }) {
  return (
    <Link to="/services" className="rounded-2xl border border-slate-200 bg-white p-4 hover:shadow-lg hover:shadow-primary-100 hover:border-primary-200 transition-all">
      <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700">{pkg.specialty}</div>
      <h3 className="font-bold text-slate-900 mt-1 line-clamp-2">{pkg.name}</h3>
      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{pkg.preparation}</p>
      <div className="mt-3 flex items-baseline justify-between">
        <span className="text-xl font-bold text-primary-900">₹{pkg.price}</span>
        <span className="text-[11px] text-slate-500">{pkg.duration}</span>
      </div>
    </Link>
  );
}

function BannerAdCarousel({ ads }) {
  if (!ads.length) return null;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {ads.slice(0, 2).map((ad) => (
        <a
          key={ad.id}
          href={ad.ctaUrl || `/providers/${ad.providerId}`}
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
