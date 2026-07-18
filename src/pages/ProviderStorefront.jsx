import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FilledIcon } from '../components/ui/FilledIcon';
import VerifiedBadge from '../components/ui/VerifiedBadge';
import CashlessBadge from '../components/insurance/CashlessBadge';
import BookingModal from '../components/booking/BookingModal';
import Toast from '../components/ui/Toast';
import { api } from '../lib/api';
import { generateDoctorSlots } from '../lib/slots';
import { NO_RATING_LABEL } from '../lib/ratings';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import { stagger, fadeUp, popIn, spring, cardHover } from '../utils/motionTokens';

const DOCTORS = [
  { id: '1', name: 'Dr. Anika Sharma', rating: '4.9', specialty: 'Cardiologist', experience: '18y exp', nextSlot: 'Today · 6:30 PM', price: 800 },
  { id: '2', name: 'Dr. Suresh Pillai', rating: '4.8', specialty: 'Orthopedics', experience: '22y exp', nextSlot: 'Today · 5:00 PM', price: 1200 },
  { id: '3', name: 'Dr. Meera Banerjee', rating: '4.9', specialty: 'Neurology', experience: '15y exp', nextSlot: 'Tomorrow · 10:00 AM', price: 950 },
  { id: '4', name: 'Dr. Amit Kapoor', rating: '4.7', specialty: 'Gastroenterology', experience: '12y exp', nextSlot: 'Today · 6:00 PM', price: 700 },
];

export default function ProviderStorefront() {
  const { id } = useParams();
  const navigate = useNavigate();
  // WEB-007: profile order is Doctors → Services → About → Photos → Reviews.
  const [activeTab, setActiveTab] = useState('Doctors');
  const [activeFilter, setActiveFilter] = useState('All');
  const [provider, setProvider] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, kind = 'success') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    if (!id) return;
    api.getProvider(id).then(setProvider).catch((err) => setError(err.message));
    api.getProviderReviews(id).then(setReviews).catch(() => setReviews([]));
  }, [id]);

  // Open the guided wizard. Pass a doctor / service / package to start the flow
  // further along; pass nothing to start at the doctor-selection step.
  const openWizard = ({ doctor = null, service = null, pkg = null } = {}) => {
    if (!provider) return navigate('/services');
    setSelectedDoctor(doctor);
    setSelectedService(service);
    setSelectedPackage(pkg);
    setBookingOpen(true);
  };
  const handleBook = (serviceId) => {
    const target = (provider?.services || []).find((s) => s.id === serviceId) || (provider?.services || [])[0] || null;
    openWizard({ service: target });
  };

  const saveProvider = () => {
    const key = 'hospitra_saved_providers';
    const saved = JSON.parse(window.localStorage.getItem(key) || '[]');
    if (!saved.includes(id)) window.localStorage.setItem(key, JSON.stringify([id, ...saved]));
    showToast(saved.includes(id) ? 'Already saved.' : 'Saved to your shortlist.');
  };

  const shareProvider = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: provider?.name || 'Hospitra provider', text: provider?.name || 'Hospitra provider', url });
        showToast('Shared.');
      } else {
        await navigator.clipboard.writeText(url);
        showToast('Link copied.');
      }
    } catch {
      showToast('Could not share this provider.', 'error');
    }
  };

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-slate-50 to-white pt-32 pb-20">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <h1 className="font-serif text-3xl font-bold text-slate-900">Provider not found</h1>
          <p className="mt-3 text-slate-600">{error}</p>
          <button onClick={() => navigate('/services')} className="mt-6 h-primary-btn px-6 py-3">Browse providers →</button>
        </div>
      </div>
    );
  }

  // Display data — use real provider fields, fall back to placeholder text
  const displayName = provider?.name || 'Provider';
  const displayLocation = provider?.location || '';
  const displayOverview = provider?.overview || '';
  const displayPhone = provider?.phone || '';
  const displayRating = provider?.rating || 0;
  const displayReviews = provider?.reviewCount || 0;
  const beds = provider?.bedAvailability;
  const minPrice = provider?.minPrice || 0;
  const doctorCount = (provider?.doctors || []).length;
  const serviceCount = provider?.serviceCount || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-slate-50 to-white">
      <Toast toast={toast} />
      {/* Hero Section with Brand Gradient */}
      <section className="relative h-[280px] bg-gradient-to-br from-[#131945] via-[#232c63] to-[#2d3876] pt-16 overflow-hidden">
        <div aria-hidden className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-primary-400/20 blur-3xl" />
        {/* Subtle dot pattern */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]"></div>
        
        <div className="h-wrap relative z-10 text-white pt-4">
          <div className="text-xs font-semibold text-primary-200 flex gap-2">
            <span>Home</span> <span>›</span> <span>{provider?.type === 'diagnostic' ? 'Diagnostics' : provider?.type === 'clinic' ? 'Clinics' : 'Hospitals'}</span> <span>›</span> <span className="text-white">{displayName}</span>
          </div>

          <div className="absolute right-0 top-16 hidden md:flex gap-2">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-16 w-20 rounded-lg bg-primary-400/20 backdrop-blur-sm border border-primary-400/30"></div>
            ))}
            <div className="h-16 w-20 rounded-lg bg-primary-800/40 backdrop-blur-sm border border-primary-400/30 flex items-center justify-center font-bold text-lg">+12</div>
          </div>
        </div>
      </section>

      {/* Main Content Area overlapping the hero */}
      <section className="h-wrap relative z-20 -mt-32">
        {/* Hospital Info Card */}
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={spring.soft} className="rounded-3xl bg-white/75 backdrop-blur-2xl border border-white/60 ring-1 ring-slate-200/50 p-8 shadow-glass-lg">
          <div className="flex flex-col lg:flex-row gap-6 justify-between items-start">
            <div className="flex gap-6">
              {/* Avatar Logo */}
              {provider?.logo?.url ? (
                <img src={provider.logo.url} alt={displayName} className="h-24 w-24 shrink-0 rounded-2xl object-cover border border-primary-100" />
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-primary-100 bg-primary-50 text-4xl font-serif font-bold text-primary-800">
                  {displayName.charAt(0)}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {provider?.verified && <VerifiedBadge />}
                  <CashlessBadge provider={provider} />
                  {provider?.featured && <span className="rounded border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">Featured</span>}
                  {provider?.emergency && <span className="rounded border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700">24×7 Emergency</span>}
                </div>

                <h1 className="font-serif text-3xl font-bold text-slate-900">{displayName}</h1>
                <p className="mt-1 text-sm text-slate-500">{displayOverview}</p>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-medium text-slate-600">
                  {displayRating > 0 ? (
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white">{displayRating}</span>
                      <span className="underline decoration-slate-300 underline-offset-2">{displayReviews.toLocaleString('en-IN')} review{displayReviews === 1 ? '' : 's'}</span>
                    </div>
                  ) : (
                    <span className="text-slate-400">{NO_RATING_LABEL}</span>
                  )}
                  {provider?.timings && <><div className="h-1 w-1 rounded-full bg-slate-300"></div><div className="flex items-center gap-1 text-emerald-600"><div className="h-2 w-2 rounded-full bg-emerald-500"></div> {provider.timings}</div></>}
                  {displayLocation && <><div className="h-1 w-1 rounded-full bg-slate-300"></div><div className="flex items-center gap-1"><FilledIcon name="location" className="h-4 w-4 text-slate-400" /> {displayLocation}</div></>}
                  {displayPhone && <><div className="h-1 w-1 rounded-full bg-slate-300"></div><div className="flex items-center gap-1"><FilledIcon name="phone" className="h-4 w-4 text-slate-400" /> {displayPhone}</div></>}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button onClick={saveProvider} className="press flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
                <FilledIcon name="heart" className="h-4 w-4" /> Save
              </button>
              <button onClick={shareProvider} className="press flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
                Share
              </button>
              <button onClick={() => openWizard()} className="press group flex items-center gap-2 rounded-full bg-gradient-to-br from-primary-700 to-primary-500 px-4 py-2 text-sm font-bold text-white hover:from-primary-800 hover:to-primary-700 shadow-glow-aqua">
                <FilledIcon name="calendar" className="h-4 w-4" /> Book
              </button>
            </div>
          </div>

          <motion.div variants={stagger(0.09)} initial="hidden" animate="visible" className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-6 border-t border-slate-100 pt-8">
            <motion.div variants={fadeUp}>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Beds Available</div>
              <div className="font-serif text-3xl font-bold text-emerald-600">{beds?.general != null ? <AnimatedCounter value={String(beds.general)} duration={1.4} /> : '—'}</div>
              <div className="text-xs font-medium text-slate-500 mt-1">{beds ? `ICU ${beds.icu ?? '—'} · ER ${beds.emergency ?? '—'}` : 'Live availability'}</div>
            </motion.div>
            <motion.div variants={fadeUp}>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Doctors</div>
              <div className="font-serif text-3xl font-bold text-slate-900"><AnimatedCounter value={String(doctorCount)} duration={1.4} /></div>
              <div className="text-xs font-medium text-slate-500 mt-1">across {(provider?.specialties || []).length} specialties</div>
            </motion.div>
            <motion.div variants={fadeUp}>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Services</div>
              <div className="font-serif text-3xl font-bold text-slate-900"><AnimatedCounter value={String(serviceCount)} duration={1.4} /></div>
              <div className="text-xs font-medium text-slate-500 mt-1">bookable now</div>
            </motion.div>
            <motion.div variants={fadeUp}>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">From</div>
              <div className="font-serif text-3xl font-bold text-slate-900">{minPrice ? <AnimatedCounter value={`₹${minPrice}`} duration={1.4} /> : 'Free'}</div>
              <div className="text-xs font-medium text-slate-500 mt-1">{provider?.type === 'diagnostic' ? 'per test' : 'per consult'}</div>
            </motion.div>
          </motion.div>
        </motion.div>

        {/* Tabs */}
        <div className="mt-6 flex overflow-x-auto border-b border-slate-200 hide-scrollbar">
          {[
            { id: 'Doctors',    label: `Doctors (${(provider?.doctors || []).length})` },
            { id: 'Services',   label: `Services (${provider?.serviceCount || 0})` },
            { id: 'About',      label: 'About' },
            { id: 'Photos',     label: 'Photos' },
            { id: 'Reviews',    label: `Reviews (${reviews.length})` },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative whitespace-nowrap px-6 py-4 text-sm font-bold transition-colors ${
                activeTab === tab.id
                  ? 'text-primary-700'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <motion.span
                  layoutId="storefront-tab-underline"
                  className="absolute inset-x-0 -bottom-px h-0.5 bg-gradient-to-r from-primary-600 to-primary-400"
                  transition={spring.snappy}
                />
              )}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px] pb-24">
          <div className="space-y-8 min-h-[400px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-8"
              >
                {activeTab === 'Doctors' && (
                  <DoctorsTab
                    provider={provider}
                    activeFilter={activeFilter}
                    setActiveFilter={setActiveFilter}
                    onBook={(doctor) => openWizard({ doctor })}
                  />
                )}
                {activeTab === 'Services' && (
                  <ServicesTab provider={provider} onBook={handleBook} onBookPackage={(pkg) => openWizard({ pkg })} />
                )}
                {activeTab === 'About' && (
                  <AboutTab provider={provider} reviews={reviews} onBookService={handleBook} />
                )}
                {activeTab === 'Photos' && (
                  <PhotosTab provider={provider} />
                )}
                {activeTab === 'Reviews' && (
                  <ReviewsTab provider={provider} reviews={reviews} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right Sidebar - Booking Widget → launches the guided wizard */}
          <div>
            <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={spring.soft} className="sticky top-24 rounded-3xl bg-white/75 backdrop-blur-2xl p-6 shadow-glass-lg border border-white/60 ring-1 ring-slate-200/50">
              <div className="text-xs font-bold uppercase tracking-widest text-primary-700 mb-1">Book an appointment</div>
              <h2 className="font-serif text-2xl font-bold text-slate-900">Confirm in 30 seconds</h2>
              <p className="mt-2 text-sm text-slate-500">Pick a doctor, choose a service or test, then a slot — all in one guided flow.</p>

              <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/60 border border-slate-200/60 p-3">
                  <div className="font-serif text-xl font-bold text-slate-900">{doctorCount}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Doctors</div>
                </div>
                <div className="rounded-xl bg-white/60 border border-slate-200/60 p-3">
                  <div className="font-serif text-xl font-bold text-slate-900">{serviceCount}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Services</div>
                </div>
                <div className="rounded-xl bg-white/60 border border-slate-200/60 p-3">
                  <div className="font-serif text-xl font-bold text-slate-900">{(provider?.packages || []).length}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Packages</div>
                </div>
              </div>

              <div className="mt-5 flex justify-between text-sm text-slate-600">
                <span>From</span>
                <span className="font-bold text-slate-900">{minPrice ? `₹${minPrice}` : 'Free'}</span>
              </div>
              <div className="mt-1 flex justify-between text-sm text-slate-600">
                <span>Booking fee</span>
                <span className="font-bold text-emerald-600">FREE</span>
              </div>

              <button
                onClick={() => openWizard()}
                disabled={!provider}
                className="press mt-6 w-full rounded-full bg-gradient-to-br from-primary-700 to-primary-500 py-4 text-sm font-bold text-white hover:from-primary-800 hover:to-primary-700 shadow-glow-aqua disabled:opacity-50"
              >
                Book appointment
              </button>
              <button
                onClick={() => setActiveTab('Doctors')}
                className="press mt-2 w-full rounded-full border border-slate-200 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Browse doctors
              </button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Sticky mobile booking CTA */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/85 backdrop-blur-xl border-t border-white/60 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Starts at</div>
          <div className="text-lg font-bold text-primary-700">{minPrice ? `₹${minPrice}` : 'Free'}</div>
        </div>
        <button
          onClick={() => openWizard()}
          disabled={!provider}
          className="press flex-1 rounded-full bg-gradient-to-br from-primary-700 to-primary-500 py-3.5 text-sm font-bold text-white hover:from-primary-800 hover:to-primary-700 shadow-glow-aqua disabled:opacity-50"
        >
          Book Now
        </button>
      </div>

      <BookingModal
        isOpen={bookingOpen}
        provider={provider}
        service={selectedService}
        services={provider?.services || []}
        doctor={selectedDoctor}
        pkg={selectedPackage}
        onClose={() => setBookingOpen(false)}
      />
    </div>
  );
}

function DoctorsTab({ provider, activeFilter, setActiveFilter, onBook }) {
  const doctors = provider?.doctors || [];
  const specialties = ['All', ...new Set(doctors.map((d) => d.specialty))];
  const filtered = activeFilter === 'All' ? doctors : doctors.filter((d) => d.specialty === activeFilter);

  if (!doctors.length) {
    return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No doctors listed for this provider yet.</div>;
  }

  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-widest text-primary-700">Doctors</div>
      <h2 className="font-serif text-2xl font-bold text-slate-900 mt-2">{doctors.length} doctor{doctors.length === 1 ? '' : 's'} across {new Set(doctors.map((d) => d.specialty)).size} specialt{new Set(doctors.map((d) => d.specialty)).size === 1 ? 'y' : 'ies'}</h2>

      <div className="mt-6 flex flex-wrap gap-2">
        {specialties.map((s) => (
          <button
            key={s}
            onClick={() => setActiveFilter(s)}
            className={`press relative rounded-full px-4 py-2 text-sm font-bold transition-colors border ${
              activeFilter === s ? 'border-transparent bg-gradient-to-br from-primary-700 to-primary-500 text-white shadow-glow-aqua' : 'border-white/60 bg-white/70 backdrop-blur-sm text-slate-600 hover:border-primary-300 hover:bg-white'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <motion.div
        key={activeFilter}
        variants={stagger(0.06)}
        initial="hidden"
        animate="visible"
        className="mt-6 grid gap-4 md:grid-cols-2"
      >
        {filtered.map((doctor) => (
          <motion.div key={doctor.id} variants={popIn} whileHover={cardHover} className="rounded-2xl border border-white/60 bg-white/75 backdrop-blur-xl shadow-glass p-5 flex flex-col justify-between hover:border-primary-300 hover:shadow-glow-aqua transition-shadow will-change-transform">
            <div className="flex gap-4">
              {doctor.photo ? (
                <img src={doctor.photo} alt={doctor.name} className="h-14 w-14 shrink-0 rounded-full object-cover border border-slate-200" />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700">
                  <FilledIcon name="user" className="h-6 w-6" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900">{doctor.name}</h3>
                  {doctor.rating ? <span className="flex items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white"><FilledIcon name="star" className="h-2.5 w-2.5" /> {doctor.rating}</span> : null}
                </div>
                <p className="text-sm text-slate-500 mt-0.5">{doctor.specialty}{doctor.experience ? ` · ${doctor.experience}` : ''}</p>
                {doctor.fee != null && <p className="text-xs font-bold text-primary-700 mt-0.5">Consultation ₹{doctor.fee}</p>}
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              {(() => {
                const n = (doctor.dailySlots || generateDoctorSlots(doctor)).length;
                return n > 0 ? (
                  <div className="flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <FilledIcon name="clock" className="h-3.5 w-3.5" /> {doctor.consultationMinutes}-min · {n} slots/day
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-slate-400">No slots published</div>
                );
              })()}
              <button onClick={() => onBook(doctor)} className="press rounded-full bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 shadow-sm shadow-amber-200">
                Book {doctor.fee ? `₹${doctor.fee}` : ''}
              </button>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}

function ServicesTab({ provider, onBook, onBookPackage }) {
  const services = provider?.services || [];
  const packages = provider?.packages || [];
  if (!services.length && !packages.length) return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No services published yet.</div>;
  const categories = [...new Set(services.map((s) => s.category))];
  return (
    <div className="space-y-8">
      {/* Health packages (WEB-004/010) — bundles bookable as a unit. */}
      {packages.length > 0 && (
        <div>
          <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2"><FilledIcon name="box" className="h-4 w-4 text-primary-600" /> Health Packages</h3>
          <motion.div variants={stagger(0.06)} initial="hidden" animate="visible" className="grid gap-3 md:grid-cols-2">
            {packages.map((pkg) => (
              <motion.div key={pkg.id} variants={fadeUp} whileHover={cardHover} className="rounded-2xl border border-primary-200/60 bg-white/70 backdrop-blur-xl shadow-glass p-5 flex justify-between items-start gap-3 will-change-transform">
                <div className="flex gap-3 min-w-0">
                  {pkg.image && <img src={pkg.image} alt={pkg.name} className="h-14 w-14 shrink-0 rounded-xl object-cover border border-primary-100" />}
                  <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-slate-900">{pkg.name}</h4>
                    {pkg.universalPackageId && <span className="rounded-full bg-primary-100 text-primary-700 px-2 py-0.5 text-[10px] font-bold uppercase">Corporate</span>}
                  </div>
                  {pkg.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{pkg.description}</p>}
                  {pkg.services?.length > 0 && (
                    <p className="text-xs text-slate-400 mt-1">
                      Includes: {pkg.services.slice(0, 4).map((s) => s.name).join(', ')}{pkg.services.length > 4 ? ` + ${pkg.services.length - 4} more` : ''}
                    </p>
                  )}
                  </div>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <div className="font-bold text-primary-700">₹{(pkg.price || 0).toLocaleString('en-IN')}</div>
                  <button onClick={() => onBookPackage(pkg)} className="press mt-2 rounded-full bg-primary-600 hover:bg-primary-700 text-white px-4 py-1.5 text-xs font-bold">Book Now</button>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      )}
      {categories.map((cat) => (
        <div key={cat}>
          <h3 className="font-bold text-slate-900 mb-3">{cat}</h3>
          <motion.div variants={stagger(0.06)} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.1 }} className="grid gap-3 md:grid-cols-2">
            {services.filter((s) => s.category === cat).map((svc) => (
              <motion.div key={svc.id} variants={fadeUp} whileHover={cardHover} className="rounded-2xl border border-white/60 bg-white/75 backdrop-blur-xl shadow-glass p-5 flex justify-between items-start hover:border-primary-300 will-change-transform">
                <div>
                  <h4 className="font-bold text-slate-900">{svc.name}</h4>
                  <p className="text-xs text-slate-500 mt-1">{svc.specialty} · {svc.duration}</p>
                  {svc.preparation && <p className="text-xs text-slate-400 mt-1">Prep: {svc.preparation}</p>}
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold text-primary-700">{svc.price ? `₹${svc.price}` : 'Free'}</div>
                  <button onClick={() => onBook(svc.id)} className="press mt-2 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-1.5 text-xs font-bold">Book</button>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      ))}
    </div>
  );
}

function ReviewsTab({ provider, reviews }) {
  if (!reviews.length) return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No reviews yet. Be the first to share your experience after a visit.</div>;
  const avg = reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length;
  const buckets = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.rating === star).length,
    pct: Math.round((reviews.filter((r) => r.rating === star).length / reviews.length) * 100),
  }));
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/60 bg-white/70 backdrop-blur-xl shadow-glass p-6 flex flex-col md:flex-row gap-6">
        <div className="text-center md:border-r md:pr-6 md:border-slate-200">
          <div className="font-serif text-5xl font-bold text-primary-900">{avg.toFixed(1)}</div>
          <div className="text-amber-500 text-sm mt-1">{'★'.repeat(Math.round(avg))}{'☆'.repeat(5 - Math.round(avg))}</div>
          <div className="text-xs text-slate-500 mt-1">{reviews.length} review{reviews.length === 1 ? '' : 's'}</div>
        </div>
        <div className="flex-1 space-y-1.5">
          {buckets.map((b, i) => (
            <div key={b.star} className="flex items-center gap-3 text-xs">
              <span className="font-semibold text-slate-700 w-4">{b.star}★</span>
              <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                <motion.div
                  className="h-full bg-amber-400"
                  initial={{ width: 0 }}
                  whileInView={{ width: `${b.pct}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: 0.1 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <span className="text-slate-500 w-8 text-right">{b.count}</span>
            </div>
          ))}
        </div>
      </div>
      <motion.div variants={stagger(0.06)} initial="hidden" animate="visible" className="space-y-3">
        {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
      </motion.div>
    </div>
  );
}

function ReviewCard({ review }) {
  return (
    <motion.div variants={fadeUp} className="rounded-2xl border border-white/60 bg-white/70 backdrop-blur-xl shadow-glass p-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-primary-50 text-primary-800 flex items-center justify-center font-bold">{review.userName?.[0] || 'A'}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">{review.userName || 'Anonymous'}</span>
            <span className="text-amber-500 text-xs">{'★'.repeat(review.rating || 0)}</span>
          </div>
          <span className="text-xs text-slate-400">{new Date(review.createdAt).toLocaleDateString()} · Booking {review.bookingId}</span>
        </div>
      </div>
      {review.comment && <p className="mt-3 text-sm text-slate-700">{review.comment}</p>}
    </motion.div>
  );
}

function PhotosTab({ provider }) {
  const banner = provider?.banner;
  const photos = (provider?.photos || []).filter((p) => typeof p === 'object');
  const videos = provider?.videos || [];
  if (!banner && !photos.length && !videos.length) {
    return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No photos or videos uploaded yet.</div>;
  }
  return (
    <div className="space-y-6">
      {banner && (
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Banner</h3>
          <img src={banner.url} alt="Banner" className="w-full rounded-2xl object-cover aspect-[4/1]" />
        </div>
      )}
      {photos.length > 0 && (
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Photos</h3>
          <motion.div variants={stagger(0.05)} initial="hidden" animate="visible" className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {photos.map((p) => <motion.img key={p.id} variants={popIn} whileHover={{ scale: 1.03 }} src={p.url} alt="" className="w-full aspect-square rounded-xl object-cover will-change-transform" />)}
          </motion.div>
        </div>
      )}
      {videos.length > 0 && (
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Tour videos</h3>
          <div className="space-y-3">
            {videos.map((v) => <video key={v.id} src={v.url} controls className="w-full rounded-2xl" />)}
          </div>
        </div>
      )}
    </div>
  );
}

function AboutTab({ provider, reviews = [], onBookService }) {
  if (!provider) return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">Loading…</div>;
  return (
    <div className="space-y-6">
      <Section label="About">{provider.overview || 'No description available.'}</Section>

      {provider.services?.length > 0 && (
        <div className="rounded-2xl border border-white/60 bg-white/70 backdrop-blur-xl shadow-glass p-5">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Top services</div>
          <div className="grid gap-3 md:grid-cols-2">
            {provider.services.slice(0, 4).map((svc) => (
              <button key={svc.id} onClick={() => onBookService?.(svc.id)} className="press text-left rounded-2xl border border-slate-200/70 bg-white/60 p-4 hover:border-primary-400 hover:shadow-glow-aqua transition-all">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-slate-900">{svc.name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{svc.category} · {svc.duration}</p>
                  </div>
                  <span className="font-bold text-primary-700">{svc.price ? `₹${svc.price}` : 'Free'}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
      <Section label="Address">{provider.address || provider.location || '—'}</Section>
      {provider.timings && <Section label="Timings">{provider.timings}</Section>}
      <Section label="Contact">Connect through Hospitra — book or enquire to reach this provider.</Section>
      {provider.specialties?.length > 0 && (
        <Section label="Specialties">
          <div className="flex flex-wrap gap-2 mt-1">
            {provider.specialties.map((s) => (
              <span key={s} className="rounded-full bg-primary-50 border border-primary-200 px-3 py-1 text-xs font-bold text-primary-800">{s}</span>
            ))}
          </div>
        </Section>
      )}
      {provider.bedAvailability && (
        <Section label="Bed availability">
          <div className="grid grid-cols-3 gap-3 mt-2">
            <Cell label="General" value={provider.bedAvailability.general} />
            <Cell label="ICU" value={provider.bedAvailability.icu} />
            <Cell label="Emergency" value={provider.bedAvailability.emergency} />
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ label, children }) {
  return (
    <div className="rounded-2xl border border-white/60 bg-white/70 backdrop-blur-xl shadow-glass p-5">
      <div className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">{label}</div>
      <div className="text-slate-700">{children}</div>
    </div>
  );
}

function Cell({ label, value }) {
  return (
    <div className="rounded-xl bg-primary-50 border border-primary-100 p-3 text-center">
      <div className="text-[10px] uppercase tracking-wider text-primary-700 font-bold">{label}</div>
      <div className="text-2xl font-bold text-primary-900 mt-1">{value}</div>
    </div>
  );
}
