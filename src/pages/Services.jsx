import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import VerifiedBadge from '../components/ui/VerifiedBadge';
import { PageHero } from '../components/ui/PageHero';
import { AdSlot } from '../components/ui/AdSlot';
import BookingModal from '../components/booking/BookingModal';
import { api } from '../lib/api';
import { services as serviceCategories } from '../data/content';

export default function Services() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [catalog, setCatalog] = useState(null);
  const [results, setResults] = useState({ providers: [], services: [] });
  const [form, setForm] = useState({
    q: params.get('q') || '',
    location: params.get('location') || '',
    specialty: params.get('specialty') || '',
    serviceType: params.get('serviceType') || '',
    scope: params.get('scope') || '',
    distance: params.get('distance') || '',
    price: params.get('price') || '',
    rating: params.get('rating') || '',
    emergency: params.get('emergency') || '',
  });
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
    const current = Object.fromEntries(['q', 'location', 'specialty', 'serviceType', 'scope', 'distance', 'price', 'rating', 'emergency'].map((key) => [key, params.get(key) || '']));
    setForm(current);
    setLoading(true);
    api.searchMarketplace(current)
      .then((data) => { setResults(data); setLoading(false); })
      .catch((error) => { setMessage(error.message); setLoading(false); });
  }, [params]);

  const filters = catalog?.filters || {};

  const submit = (event) => {
    event.preventDefault();
    setParams(Object.fromEntries(Object.entries(form).filter(([, value]) => value)));
  };

  const clear = () => {
    setForm({ q: '', location: '', specialty: '', serviceType: '', scope: '', distance: '', price: '', rating: '', emergency: '' });
    setParams({});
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
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {serviceCategories.filter((s) => s.id !== 'ambulance').map((s, i) => {
            const palette = [
              { accent: '#10b981', bg: '#ecfdf5' },  // emerald
              { accent: '#06b6d4', bg: '#ecfeff' },  // cyan
              { accent: '#ec4899', bg: '#fdf2f8' },  // pink
              { accent: '#f97316', bg: '#fff7ed' },  // orange
              { accent: '#8b5cf6', bg: '#f5f3ff' },  // violet
            ][i % 5];
            return (
              <div key={s.id} className="flip-card" style={{ '--fc-accent': palette.accent, '--fc-bg': palette.bg }}>
                <div className="flip-front">
                  <FilledIcon name={s.icon} className="flip-icon" />
                  <h3 className="flip-front-title">{s.name}</h3>
                  <p className="flip-front-desc">{s.short}</p>
                </div>
                <div className="flip-content">
                  <h3 className="flip-title">{s.name}</h3>
                  <p className="flip-desc">{s.short}</p>
                  <ul className="mt-2 space-y-1">
                    {s.features.map(f => (
                      <li key={f} className="flex items-start gap-2 text-[11px] font-semibold text-white/95">
                        <FilledIcon name="check" className="mt-0.5 h-3 w-3 flex-none" /> {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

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
                <div key={u.id} className="rounded-2xl border border-indigo-100 bg-white p-5 flex flex-col">
                  <h3 className="font-bold text-slate-900">{u.name}</h3>
                  {u.description && <p className="mt-1 text-sm text-slate-500">{u.description}</p>}
                  {u.components?.length > 0 && (
                    <ul className="mt-3 space-y-1">
                      {u.components.slice(0, 5).map((c) => (
                        <li key={c} className="flex items-start gap-2 text-xs text-slate-600"><FilledIcon name="check" className="mt-0.5 h-3.5 w-3.5 flex-none text-indigo-500" /> {c}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-100">
                    <span className="font-bold text-indigo-700">{u.indicativePrice ? `From ₹${Number(u.indicativePrice).toLocaleString('en-IN')}` : 'Indicative'}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Available at partner providers</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">Universal packages are offered by partner hospitals & diagnostics — open a provider below to book one, or ask your employer about corporate eligibility.</p>
          </section>
        )}

        <form onSubmit={submit} className="h-card mt-10 p-5">
          <div className="grid gap-3 lg:grid-cols-[1fr_170px_170px_190px]">
            <input value={form.q} onChange={(event) => setForm({ ...form, q: event.target.value })} placeholder="Search doctors, hospitals, diagnostics..." className="h-input" />
            <Select value={form.location} onChange={(value) => setForm({ ...form, location: value })} label="Location" items={filters.locations || []} />
            <Select value={form.specialty} onChange={(value) => setForm({ ...form, specialty: value })} label="Specialty" items={filters.specialties || []} />
            <Select value={form.serviceType} onChange={(value) => setForm({ ...form, serviceType: value })} label="Service Type" items={filters.serviceTypes || []} />
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto_auto]">
            <Select value={form.distance} onChange={(value) => setForm({ ...form, distance: value })} label="Distance" items={['2', '5', '10']} suffix=" km" />
            <Select value={form.price} onChange={(value) => setForm({ ...form, price: value })} label="Price" items={['500', '1000', '2000']} prefix="Up to Rs " />
            <Select value={form.rating} onChange={(value) => setForm({ ...form, rating: value })} label="Rating" items={['4', '4.5', '4.8']} suffix="+" />
            <label className="flex items-center gap-3 rounded-2xl border border-slate-200 px-5 py-4 font-medium text-slate-700">
              <input type="checkbox" checked={form.emergency === 'true'} onChange={(event) => setForm({ ...form, emergency: event.target.checked ? 'true' : '' })} />
              Emergency
            </label>
            <div className="flex gap-2">
              <button className="h-primary-btn px-6 py-4">Apply</button>
              <button type="button" onClick={clear} className="h-outline-btn px-6 py-4">Clear</button>
            </div>
          </div>
        </form>

        {message && <div className="mt-6 rounded-2xl bg-rose-50 p-4 text-rose-700">{message}</div>}

        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            {loading && <ProviderSkeleton count={3} />}
            {!loading && results.providers.length === 0 && <EmptyState onClear={clear} />}
            {!loading && results.providers.map((provider) => (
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
              {results.services.slice(0, 8).map((service) => (
                <button key={service.id} onClick={() => setBooking({ provider: service.provider, service })} className="block w-full rounded-2xl border border-slate-200 p-4 text-left hover:border-primary-200">
                  <FilledIcon name="check" className="mb-3 h-4 w-4 text-emerald-600" />
                  <h3 className="font-semibold text-slate-950">{service.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{service.provider?.name}</p>
                  <p className="mt-2 font-semibold text-primary-700">{service.price ? `Rs ${service.price}` : 'Free discovery'}</p>
                </button>
              ))}
            </div>
          </aside>
        </div>
      </section>

      <BookingModal
        isOpen={Boolean(booking)}
        provider={booking?.provider}
        service={booking?.service}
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

function Select({ value, onChange, label, items, prefix = '', suffix = '' }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className="h-input">
      <option value="">{label}</option>
      {items.map((item) => <option key={item} value={item}>{prefix}{item}{suffix}</option>)}
    </select>
  );
}
