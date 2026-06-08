import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import VerifiedBadge from '../components/ui/VerifiedBadge';
import CashlessBadge from '../components/insurance/CashlessBadge';
import EmergencyFloat from '../components/ui/EmergencyFloat';
import BookingModal from '../components/booking/BookingModal';
import { api } from '../lib/api';
import { generateDoctorSlots } from '../lib/slots';

const DOCTORS = [
  { id: '1', name: 'Dr. Anika Sharma', rating: '4.9', specialty: 'Cardiologist', experience: '18y exp', nextSlot: 'Today · 6:30 PM', price: 800 },
  { id: '2', name: 'Dr. Suresh Pillai', rating: '4.8', specialty: 'Orthopedics', experience: '22y exp', nextSlot: 'Today · 5:00 PM', price: 1200 },
  { id: '3', name: 'Dr. Meera Banerjee', rating: '4.9', specialty: 'Neurology', experience: '15y exp', nextSlot: 'Tomorrow · 10:00 AM', price: 950 },
  { id: '4', name: 'Dr. Amit Kapoor', rating: '4.7', specialty: 'Gastroenterology', experience: '12y exp', nextSlot: 'Today · 6:00 PM', price: 700 },
];

function nextDates(count = 5) {
  const today = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    out.push({ day: i === 0 ? 'Today' : days[d.getDay()], date: `${months[d.getMonth()]} ${d.getDate()}`, iso: d.toISOString().slice(0, 10), active: i === 0 });
  }
  return out;
}

export default function ProviderStorefront() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Doctors');
  const [activeFilter, setActiveFilter] = useState('All');
  const [provider, setProvider] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);

  useEffect(() => {
    if (!id) return;
    api.getProvider(id).then(setProvider).catch((err) => setError(err.message));
    api.getProviderReviews(id).then(setReviews).catch(() => setReviews([]));
  }, [id]);

  const dates = nextDates(5);
  useEffect(() => { if (!selectedDate) setSelectedDate(dates[0]?.iso); /* eslint-disable-next-line */ }, [provider]);

  const handleBook = (serviceId) => {
    if (!provider) return navigate('/services');
    const target = (provider.services || []).find((s) => s.id === serviceId) || (provider.services || [])[0] || null;
    setSelectedDoctor(null); // service-level booking — not tied to a doctor
    setSelectedService(target);
    setBookingOpen(true);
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
      {/* Hero Section with Brand Gradient */}
      <section className="relative h-[280px] bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 pt-16 overflow-hidden">
        {/* Subtle dot pattern */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]"></div>
        
        <div className="h-wrap relative z-10 text-white pt-4">
          <div className="text-xs font-semibold text-primary-200 flex gap-2">
            <span>Home</span> <span>›</span> <span>{provider?.type === 'diagnostic' ? 'Diagnostics' : provider?.type === 'clinic' ? 'Clinics' : 'Hospitals'}</span> <span>›</span> <span className="text-white">{displayName}</span>
          </div>

          <div className="absolute right-0 top-16 hidden md:flex gap-2">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-16 w-20 rounded-lg bg-blue-500/20 backdrop-blur-sm border border-blue-400/30"></div>
            ))}
            <div className="h-16 w-20 rounded-lg bg-blue-900/40 backdrop-blur-sm border border-blue-400/30 flex items-center justify-center font-bold text-lg">+12</div>
          </div>
        </div>
      </section>

      {/* Main Content Area overlapping the hero */}
      <section className="h-wrap relative z-20 -mt-32">
        {/* Hospital Info Card */}
        <div className="rounded-[24px] bg-white p-8 shadow-xl shadow-slate-200/50">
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
                  {displayRating > 0 && (
                    <div className="flex items-center gap-1">
                      <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white">{displayRating}</span>
                      <span className="underline decoration-slate-300 underline-offset-2">{displayReviews.toLocaleString('en-IN')} reviews</span>
                    </div>
                  )}
                  {provider?.timings && <><div className="h-1 w-1 rounded-full bg-slate-300"></div><div className="flex items-center gap-1 text-emerald-600"><div className="h-2 w-2 rounded-full bg-emerald-500"></div> {provider.timings}</div></>}
                  {displayLocation && <><div className="h-1 w-1 rounded-full bg-slate-300"></div><div className="flex items-center gap-1"><FilledIcon name="location" className="h-4 w-4 text-slate-400" /> {displayLocation}</div></>}
                  {displayPhone && <><div className="h-1 w-1 rounded-full bg-slate-300"></div><div className="flex items-center gap-1"><FilledIcon name="phone" className="h-4 w-4 text-slate-400" /> {displayPhone}</div></>}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button className="flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
                <FilledIcon name="heart" className="h-4 w-4" /> Save
              </button>
              <button className="flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
                Share
              </button>
              <button className="flex items-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700 shadow-sm shadow-rose-200">
                <FilledIcon name="ambulance" className="h-4 w-4" /> SOS
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-6 border-t border-slate-100 pt-8">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Beds Available</div>
              <div className="font-serif text-3xl font-bold text-emerald-600">{beds?.general ?? '—'}</div>
              <div className="text-xs font-medium text-slate-500 mt-1">{beds ? `ICU ${beds.icu} · ER ${beds.emergency}` : 'Live availability'}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Doctors</div>
              <div className="font-serif text-3xl font-bold text-slate-900">{doctorCount}</div>
              <div className="text-xs font-medium text-slate-500 mt-1">across {(provider?.specialties || []).length} specialties</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Services</div>
              <div className="font-serif text-3xl font-bold text-slate-900">{serviceCount}</div>
              <div className="text-xs font-medium text-slate-500 mt-1">bookable now</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">From</div>
              <div className="font-serif text-3xl font-bold text-slate-900">{minPrice ? `₹${minPrice}` : 'Free'}</div>
              <div className="text-xs font-medium text-slate-500 mt-1">{provider?.type === 'diagnostic' ? 'per test' : 'per consult'}</div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex overflow-x-auto border-b border-slate-200 hide-scrollbar">
          {[
            { id: 'Overview',   label: 'Overview' },
            { id: 'Doctors',    label: `Doctors (${(provider?.doctors || []).length})` },
            { id: 'Services',   label: `Services (${provider?.serviceCount || 0})` },
            { id: 'Reviews',    label: `Reviews (${reviews.length})` },
            { id: 'Photos',     label: 'Photos' },
            { id: 'About',      label: 'About' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-6 py-4 text-sm font-bold transition-colors ${
                activeTab === tab.id
                  ? 'border-primary-600 text-primary-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px] pb-24">
          <div className="space-y-8 min-h-[400px]">
            {activeTab === 'Overview' && (
              <OverviewTab provider={provider} reviews={reviews} onBookService={handleBook} />
            )}
            {activeTab === 'Doctors' && (
              <DoctorsTab
                provider={provider}
                activeFilter={activeFilter}
                setActiveFilter={setActiveFilter}
                onBook={(doctor) => {
                  const svc = (provider?.services || []).find((s) => (s.specialty || '').toLowerCase() === (doctor.specialty || '').toLowerCase()) || (provider?.services || [])[0];
                  setSelectedDoctor(doctor);
                  setSelectedService(svc);
                  setBookingOpen(true);
                }}
              />
            )}
            {activeTab === 'Services' && (
              <ServicesTab provider={provider} onBook={handleBook} />
            )}
            {activeTab === 'Reviews' && (
              <ReviewsTab provider={provider} reviews={reviews} />
            )}
            {activeTab === 'Photos' && (
              <PhotosTab provider={provider} />
            )}
            {activeTab === 'About' && (
              <AboutTab provider={provider} />
            )}
          </div>

          {/* Right Sidebar - Booking Widget */}
          <div>
            <div className="sticky top-24 rounded-[24px] bg-white p-6 shadow-xl shadow-slate-200/50 border border-slate-100">
              <div className="text-xs font-bold uppercase tracking-widest text-primary-700 mb-1">Book a slot</div>
              <h2 className="font-serif text-2xl font-bold text-slate-900">Confirm in 30 seconds</h2>

              {/* Service picker */}
              <div className="mt-6">
                <div className="text-xs font-bold text-slate-500 mb-3">1 · SELECT A SERVICE</div>
                <select
                  value={selectedService?.id || ''}
                  onChange={(e) => setSelectedService((provider?.services || []).find((s) => s.id === e.target.value) || null)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold"
                >
                  <option value="">Choose service…</option>
                  {(provider?.services || []).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}{s.price ? ` · ₹${s.price}` : ' · Free discovery'}</option>
                  ))}
                </select>
              </div>

              {/* Date picker */}
              <div className="mt-5">
                <div className="text-xs font-bold text-slate-500 mb-3">2 · CHOOSE A DATE</div>
                <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-2">
                  {dates.map((d) => {
                    const active = selectedDate === d.iso;
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => setSelectedDate(d.iso)}
                        className={`flex shrink-0 flex-col items-center rounded-xl px-4 py-2 transition-colors ${
                          active ? 'bg-primary-700 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`text-xs font-bold ${active ? 'text-primary-100' : 'text-slate-400'}`}>{d.day}</span>
                        <span className="font-bold whitespace-nowrap">{d.date}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slot picker (from selected service or provider availability) */}
              <div className="mt-5">
                <div className="text-xs font-bold text-slate-500 mb-3">3 · CHOOSE A TIME</div>
                <div className="grid grid-cols-3 gap-2">
                  {((selectedService?.availability) || provider?.availability || []).map((slot) => {
                    const active = selectedSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                          active ? 'bg-primary-600 text-white shadow-md shadow-primary-200' : 'border border-slate-200 bg-white text-slate-700 hover:border-primary-400 hover:text-primary-700'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                  {!selectedService && !provider?.availability?.length && (
                    <p className="col-span-3 text-xs text-slate-500">Pick a service first to see slots.</p>
                  )}
                </div>
              </div>

              <div className="mt-7 border-t border-slate-100 pt-5 space-y-2">
                <div className="flex justify-between text-sm text-slate-600">
                  <span>{selectedService?.name || 'Consultation'}</span>
                  <span>{selectedService?.price ? `₹${selectedService.price}` : selectedService ? 'Free' : '—'}</span>
                </div>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Booking fee</span>
                  <span className="font-bold text-emerald-600">FREE</span>
                </div>
                <div className="mt-3 flex justify-between border-t border-slate-100 pt-3 items-center">
                  <span className="font-bold text-slate-900">You pay</span>
                  <span className="text-xl font-bold text-slate-900">{selectedService?.price ? `₹${selectedService.price}` : selectedService ? 'Free' : '—'}</span>
                </div>
              </div>

              <button
                onClick={() => { setSelectedDoctor(null); if (!selectedService) { const svc = (provider?.services || [])[0]; setSelectedService(svc || null); } setBookingOpen(true); }}
                disabled={!provider}
                className="mt-6 w-full rounded-full bg-primary-700 py-4 text-sm font-bold text-white hover:bg-primary-800 shadow-lg shadow-primary-200 disabled:opacity-50"
              >
                Proceed to Book
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky mobile booking CTA */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Starts at</div>
          <div className="text-lg font-bold text-primary-700">{minPrice ? `₹${minPrice}` : 'Free'}</div>
        </div>
        <button
          onClick={() => { setSelectedDoctor(null); setSelectedService((provider?.services || [])[0] || null); setBookingOpen(true); }}
          disabled={!provider}
          className="flex-1 rounded-full bg-primary-700 py-3.5 text-sm font-bold text-white hover:bg-primary-800 shadow-lg shadow-primary-200 disabled:opacity-50"
        >
          Book Now
        </button>
      </div>

      <EmergencyFloat />

      <BookingModal
        isOpen={bookingOpen}
        provider={provider}
        service={selectedService}
        services={provider?.services || []}
        doctor={selectedDoctor}
        onClose={() => setBookingOpen(false)}
      />
    </div>
  );
}

function OverviewTab({ provider, reviews, onBookService }) {
  if (!provider) return <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-500">Loading provider…</div>;
  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-slate-200 p-6">
        <h3 className="font-bold text-slate-900">About</h3>
        <p className="mt-2 text-slate-700 leading-relaxed">{provider.overview || '—'}</p>
        {provider.address && <p className="mt-3 text-sm text-slate-500">📍 {provider.address}</p>}
        {provider.timings && <p className="mt-1 text-sm text-slate-500">🕒 {provider.timings}</p>}
      </div>

      {provider.specialties?.length > 0 && (
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Specialties</h3>
          <div className="flex flex-wrap gap-2">
            {provider.specialties.map((s) => (
              <span key={s} className="rounded-full bg-primary-50 border border-primary-200 px-3 py-1 text-xs font-bold text-primary-800">{s}</span>
            ))}
          </div>
        </div>
      )}

      {provider.services?.length > 0 && (
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Top services</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {provider.services.slice(0, 4).map((svc) => (
              <button key={svc.id} onClick={() => onBookService(svc.id)} className="text-left rounded-2xl border border-slate-200 p-4 hover:border-primary-400 hover:shadow-md transition-all">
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

      {reviews.length > 0 && (
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Recent reviews ({reviews.length})</h3>
          <div className="space-y-3">
            {reviews.slice(0, 3).map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
        </div>
      )}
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
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors border ${
              activeFilter === s ? 'border-primary-700 bg-primary-700 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {filtered.map((doctor) => (
          <div key={doctor.id} className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between hover:shadow-lg hover:shadow-slate-100 transition-shadow">
            <div className="flex gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary-700">
                <FilledIcon name="user" className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900">{doctor.name}</h3>
                  {doctor.rating && <span className="flex items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white"><FilledIcon name="star" className="h-2.5 w-2.5" /> {doctor.rating}</span>}
                </div>
                <p className="text-sm text-slate-500 mt-0.5">{doctor.specialty}{doctor.experience ? ` · ${doctor.experience}` : ''}</p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              {(() => {
                const n = generateDoctorSlots(doctor).length;
                return n > 0 ? (
                  <div className="flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <FilledIcon name="clock" className="h-3.5 w-3.5" /> {doctor.consultationMinutes}-min · {n} slots/day
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-slate-400">No slots published</div>
                );
              })()}
              <button onClick={() => onBook(doctor)} className="rounded-full bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 shadow-sm shadow-amber-200">
                Book {doctor.fee ? `₹${doctor.fee}` : ''}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ServicesTab({ provider, onBook }) {
  const services = provider?.services || [];
  if (!services.length) return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No services published yet.</div>;
  const categories = [...new Set(services.map((s) => s.category))];
  return (
    <div className="space-y-8">
      {categories.map((cat) => (
        <div key={cat}>
          <h3 className="font-bold text-slate-900 mb-3">{cat}</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {services.filter((s) => s.category === cat).map((svc) => (
              <div key={svc.id} className="rounded-2xl border border-slate-200 bg-white p-5 flex justify-between items-start">
                <div>
                  <h4 className="font-bold text-slate-900">{svc.name}</h4>
                  <p className="text-xs text-slate-500 mt-1">{svc.specialty} · {svc.duration}</p>
                  {svc.preparation && <p className="text-xs text-slate-400 mt-1">Prep: {svc.preparation}</p>}
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold text-primary-700">{svc.price ? `₹${svc.price}` : 'Free'}</div>
                  <button onClick={() => onBook(svc.id)} className="mt-2 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-1.5 text-xs font-bold">Book</button>
                </div>
              </div>
            ))}
          </div>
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
      <div className="rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row gap-6">
        <div className="text-center md:border-r md:pr-6 md:border-slate-200">
          <div className="font-serif text-5xl font-bold text-primary-900">{avg.toFixed(1)}</div>
          <div className="text-amber-500 text-sm mt-1">{'★'.repeat(Math.round(avg))}{'☆'.repeat(5 - Math.round(avg))}</div>
          <div className="text-xs text-slate-500 mt-1">{reviews.length} review{reviews.length === 1 ? '' : 's'}</div>
        </div>
        <div className="flex-1 space-y-1.5">
          {buckets.map((b) => (
            <div key={b.star} className="flex items-center gap-3 text-xs">
              <span className="font-semibold text-slate-700 w-4">{b.star}★</span>
              <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-amber-400" style={{ width: `${b.pct}%` }} />
              </div>
              <span className="text-slate-500 w-8 text-right">{b.count}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
      </div>
    </div>
  );
}

function ReviewCard({ review }) {
  return (
    <div className="rounded-2xl border border-slate-200 p-4">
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
    </div>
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
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {photos.map((p) => <img key={p.id} src={p.url} alt="" className="w-full aspect-square rounded-xl object-cover" />)}
          </div>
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

function AboutTab({ provider }) {
  if (!provider) return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">Loading…</div>;
  return (
    <div className="space-y-6">
      <Section label="About">{provider.overview || 'No description available.'}</Section>
      <Section label="Address">{provider.address || provider.location || '—'}</Section>
      {provider.timings && <Section label="Timings">{provider.timings}</Section>}
      <Section label="Contact">{provider.phone || 'Connect through Hospitra — book or enquire to reach this provider.'}</Section>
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
    <div className="rounded-2xl border border-slate-200 p-5">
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
