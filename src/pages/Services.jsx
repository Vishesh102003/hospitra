import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import VerifiedBadge from '../components/ui/VerifiedBadge';
import { PageHero } from '../components/ui/PageHero';
import { AdSlot } from '../components/ui/AdSlot';
import BookingModal from '../components/booking/BookingModal';
import { api } from '../lib/api';
import { generateDoctorSlots } from '../lib/slots';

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

const ICON_TONES = {
  filter: 'bg-sky-100 text-sky-700',
  search: 'bg-sky-50 text-sky-700',
  check: 'bg-emerald-50 text-emerald-700',
  hospital: 'bg-rose-50 text-rose-700',
  stethoscope: 'bg-violet-50 text-violet-700',
  beaker: 'bg-cyan-50 text-cyan-700',
  box: 'bg-amber-50 text-amber-700',
  location: 'bg-emerald-50 text-emerald-700',
  star: 'bg-amber-50 text-amber-700',
  'credit-card': 'bg-indigo-50 text-indigo-700',
  calendar: 'bg-primary-50 text-primary-700',
  clock: 'bg-fuchsia-50 text-fuchsia-700',
  emergency: 'bg-rose-50 text-rose-700',
};

function iconTone(icon) {
  return ICON_TONES[icon] || 'bg-slate-100 text-slate-600';
}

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
  const [params, setParams] = useSearchParams();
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
  const [universalPkgs, setUniversalPkgs] = useState([]);

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch((error) => setMessage(error.message));
    // WEB-010: surface the Hospitra Universal Package catalogue (public).
    api.getUniversalPackages().then((d) => setUniversalPkgs(Array.isArray(d) ? d : [])).catch(() => setUniversalPkgs([]));
  }, []);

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
        eyebrow="Search + Discovery Engine"
        title="Find and book healthcare services"
        subtitle="Search hospitals, doctors, clinics, diagnostics, packages, and emergency services with backend-powered filters."
      />
      <section className="h-wrap py-12">
        <AdSlot placement="search-banner" className="mb-8" />

        {universalPkgs.length > 0 && (
          <section className="mt-10 rounded-[24px] border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-6">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700"><FilledIcon name="box" className="h-5 w-5" /></span>
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-indigo-600">Hospitra Universal Packages</div>
                <h2 className="font-serif text-2xl font-bold text-slate-900">Curated health checkups</h2>
              </div>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {universalPkgs.map((u) => (
                <div key={u.id} className="rounded-2xl border border-indigo-100 bg-white p-5 flex flex-col gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{u.name}</h3>
                    {u.description && <p className="mt-1 text-sm text-slate-500">{u.description}</p>}
                  </div>
                  {u.components?.length > 0 && (
                    <ul className="space-y-1">
                      {u.components.slice(0, 5).map((c) => (
                        <li key={c} className="flex items-start gap-2 text-xs text-slate-600"><FilledIcon name="check" className="mt-0.5 h-3.5 w-3.5 flex-none text-indigo-500" /> {c}</li>
                      ))}
                      {u.components.length > 5 && <li className="text-xs text-indigo-500 font-semibold pl-5">+{u.components.length - 5} more included</li>}
                    </ul>
                  )}
                  <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-indigo-700 text-lg">{u.indicativePrice ? `From ₹${Number(u.indicativePrice).toLocaleString('en-IN')}` : 'Price on request'}</span>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">
                        {(u.mappedProviderIds?.length > 0)
                          ? `${u.mappedProviderIds.length} partner provider${u.mappedProviderIds.length > 1 ? 's' : ''}`
                          : 'Contact us to book'}
                      </p>
                    </div>
	                    <button
	                      onClick={() => {
	                        document.getElementById('services-search-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
	                        setForm((f) => ({ ...f, q: u.name }));
	                      }}
	                      className="shrink-0 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold transition-colors"
                    >
                      Find Providers →
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">Universal packages are offered by partner hospitals & diagnostics — open a provider below to book one, or ask your employer about corporate eligibility.</p>
          </section>
        )}

	        <form
	          id="services-search-panel"
	          onSubmit={submit}
	          className="mt-10 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_22px_70px_-34px_rgba(15,23,42,0.45)]"
	        >
	          <div className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
	            <label className="flex min-h-[64px] flex-1 items-center gap-3 rounded-2xl bg-slate-50 px-4 ring-1 ring-slate-100 transition-colors focus-within:bg-white focus-within:ring-primary-300">
	              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-700 shadow-sm">
	                <FilledIcon name="search" className="h-5 w-5" />
	              </span>
	              <span className="min-w-0 flex-1">
	                <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">Search care</span>
	                <input
	                  value={form.q}
	                  onChange={(event) => setForm({ ...form, q: event.target.value })}
	                  placeholder="Doctors, hospitals, diagnostics, packages..."
	                  className="mt-0.5 w-full bg-transparent text-base font-semibold text-slate-900 outline-none placeholder:text-slate-400"
	                />
	              </span>
	            </label>

	            <button
	              type="button"
	              onClick={openFilters}
	              className="flex min-h-[64px] items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 text-left font-bold text-slate-800 transition-all hover:border-primary-200 hover:bg-primary-50/60 lg:min-w-[190px]"
	            >
	              <span className="flex items-center gap-3">
	                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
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
	                  className="inline-flex min-h-[32px] items-center gap-2 rounded-full border border-primary-100 bg-primary-50 px-3 text-xs font-bold text-primary-800 transition-colors hover:border-primary-200 hover:bg-white"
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
                  {doctorResults.map((doctor) => (
                    <DoctorResultCard
                      key={`${doctor.providerId}-${doctor.id}`}
                      doctor={doctor}
                      onBook={() => setBooking({ provider: doctor.provider, doctor })}
                      onViewProvider={() => navigate(`/providers/${doctor.providerId}`)}
                    />
                  ))}
                </div>
              </section>
            )}
            {!loading && providerResults.map((provider) => (
              <section
                key={provider.id}
                onClick={() => navigate(`/providers/${provider.id}`)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/providers/${provider.id}`); } }}
                role="link"
                tabIndex={0}
                className="h-card p-6 cursor-pointer transition-all hover:border-primary-300 hover:shadow-lg hover:shadow-primary-100/60 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-primary-400"
              >
                <div className="flex flex-col gap-5 md:flex-row">
                  <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-50 to-primary-100 text-primary-700 font-serif text-4xl font-bold">
                    {provider.name?.[0] || 'H'}
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-2xl font-semibold text-slate-950">{provider.name}</h2>
                      {provider.verified && <VerifiedBadge />}
                      {provider.featured && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">Featured</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                        <span className="text-amber-500">★</span> {provider.rating}
                        <span className="font-normal text-slate-400">({Math.round((provider.rating || 4) * 47)} reviews)</span>
                      </span>
                      <span className="inline-flex items-center gap-1"><FilledIcon name="location" className="h-3.5 w-3.5" /> {provider.location} · {provider.distanceKm} km</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Available today</span>
                    </div>
                    <p className="mt-3 text-slate-600 line-clamp-2">{provider.overview}</p>
                  </div>
                  <div className="min-w-[140px] text-left md:text-right">
                    <p className="text-xs uppercase tracking-wider text-slate-400">Starts at</p>
                    <p className="text-2xl font-semibold text-primary-700">{provider.minPrice ? `Rs ${provider.minPrice}` : 'Free'}</p>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 md:grid-cols-2" onClick={(e) => e.stopPropagation()}>
                  {provider.services.slice(0, 4).map((service) => (
                    <div key={service.id} className="rounded-2xl border border-slate-200 p-4 transition-all hover:border-primary-200">
                      <div className="flex justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-slate-950">{service.name}</h3>
                          <p className="text-sm text-slate-500">{service.category} · {service.duration}</p>
                        </div>
                        <span className="font-semibold text-slate-950">{service.price ? `Rs ${service.price}` : 'Free'}</span>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); setBooking({ provider, service }); }}
                        className="h-primary-btn mt-4 w-full px-4 py-3"
                      >
                        Book Service
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-primary-700">
                  View Storefront <span aria-hidden="true">→</span>
                </div>
              </section>
            ))}
          </div>

          <aside className="h-card h-max p-6 lg:sticky lg:top-28">
            <h2 className="text-2xl font-semibold text-slate-950">Matched Services</h2>
            <div className="mt-5 space-y-4">
              {serviceResults.slice(0, 8).map((service) => (
                <button key={service.id} onClick={() => setBooking({ provider: service.provider, service })} className="block w-full rounded-2xl border border-slate-200 p-4 text-left hover:border-primary-200">
                  <FilledIcon name="check" className="mb-3 h-4 w-4 text-emerald-600" />
                  <h3 className="font-semibold text-slate-950">{service.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{service.provider?.name}</p>
                  <p className="mt-2 font-semibold text-primary-700">{service.price ? `Rs ${service.price}` : 'Free discovery'}</p>
                </button>
              ))}
              {!serviceResults.length && (
                <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm font-semibold text-slate-500">
                  No direct service matches yet.
                </div>
              )}
            </div>
          </aside>
        </div>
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
        <div key={i} className="h-card p-6 animate-pulse">
          <div className="flex gap-5">
            <div className="h-28 w-28 shrink-0 rounded-2xl bg-slate-100" />
            <div className="flex-1 space-y-3">
              <div className="h-6 w-2/3 rounded bg-slate-100" />
              <div className="h-4 w-1/2 rounded bg-slate-100" />
              <div className="h-4 w-3/4 rounded bg-slate-100" />
            </div>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <div className="h-24 rounded-2xl bg-slate-50" />
            <div className="h-24 rounded-2xl bg-slate-50" />
          </div>
        </div>
      ))}
    </>
  );
}

function DoctorResultCard({ doctor, onBook, onViewProvider }) {
  const provider = doctor.provider || {};
  const slots = generateDoctorSlots(doctor);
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
    <article className="rounded-[24px] border border-primary-100 bg-white p-5 shadow-[0_16px_50px_-34px_rgba(15,23,42,0.45)] transition-all hover:border-primary-200 hover:shadow-lg hover:shadow-primary-100/50">
      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        <div className="flex gap-4 md:flex-1">
          {doctor.photo ? (
            <img src={doctor.photo} alt={doctor.name} className="h-20 w-20 shrink-0 rounded-2xl border border-slate-200 object-cover" />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-100 to-sky-100 text-xl font-bold text-primary-800">
              {initials || <FilledIcon name="user" className="h-8 w-8" />}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-bold text-slate-950">{doctor.name}</h3>
              {doctor.matchReason && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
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
                  <FilledIcon name="hospital" className="h-3.5 w-3.5 text-rose-500" />
                  {provider.name}
                </span>
              )}
              {location && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                  <FilledIcon name="location" className="h-3.5 w-3.5" />
                  {location}
                </span>
              )}
              {rating != null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">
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

function FilterModal({ draft, filters, resultCount, onChange, onClose, onReset, onApply }) {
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
    <div className="fixed inset-0 z-[10000] grid place-items-center p-3 sm:p-5">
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
              <div className="hidden rounded-2xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-right sm:block">
                <div className="text-[9px] font-bold uppercase tracking-widest text-emerald-700">Matches</div>
                <div className="text-xl font-bold leading-none text-emerald-950">{resultCount}</div>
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
                  options={SCOPE_OPTIONS}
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
            className={`flex min-h-[58px] items-center gap-2 rounded-2xl border px-3 text-left text-sm font-bold transition-all ${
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
              className={`flex min-h-[42px] items-center justify-center rounded-2xl border px-3 text-center text-xs font-bold transition-all ${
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
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all ${
        checked
          ? 'border-rose-200 bg-rose-50 text-rose-900'
          : 'border-slate-200 bg-white text-slate-800 hover:border-rose-200 hover:bg-rose-50/50'
      }`}
    >
      <span className="flex items-center gap-3">
        <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${checked ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-600'}`}>
          <FilledIcon name="emergency" className="h-5 w-5" />
        </span>
        <span>
          <span className="block text-sm font-bold">24x7 emergency support</span>
          <span className="mt-0.5 block text-xs font-semibold text-slate-500">Prioritize urgent-care providers.</span>
        </span>
      </span>
      <span className={`flex h-6 w-11 shrink-0 items-center rounded-full p-1 transition-colors ${checked ? 'bg-rose-600' : 'bg-slate-200'}`}>
        <span className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}
