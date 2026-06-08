import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
// MediaPanel + Subscriptions/Ads quick links rely on `api`, `FilledIcon`
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { openBlobInNewTab } from '../lib/safeLinks';
import { generateDoctorSlots } from '../lib/slots';
import { FilledIcon } from '../components/ui/FilledIcon';
import Toast from '../components/ui/Toast';
import { useConfirm } from '../components/ui/ConfirmDialog';

const TABS = [
  { id: 'overview',     label: 'Overview',         icon: 'trending' },
  { id: 'bookings',     label: 'Bookings',         icon: 'calendar' },
  { id: 'services',     label: 'Services & pricing', icon: 'box' },
  { id: 'doctors',      label: 'Doctors',          icon: 'users' },
  { id: 'packages',     label: 'Packages',         icon: 'box' },
  { id: 'availability', label: 'Availability',     icon: 'clock' },
  { id: 'beds',         label: 'Bed availability', icon: 'hospital' },
  { id: 'verification', label: 'Verification (KYC)', icon: 'shield-check' },
  { id: 'reports',      label: 'Reports',          icon: 'document' },
  { id: 'media',        label: 'Media',            icon: 'box' },
  { id: 'settlements',  label: 'Settlements',      icon: 'trending' },
  { id: 'profile',      label: 'Profile',          icon: 'building' },
];

const STATUS_TONE = {
  pending:   'bg-amber-100 text-amber-800 border-amber-200',
  confirmed: 'bg-sky-100 text-sky-800 border-sky-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  rejected:  'bg-rose-100 text-rose-800 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function ProviderDashboard() {
  const { user, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = async () => { await logout(); navigate('/'); };
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(null);

  const showToast = (msg, kind = 'success') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 2600);
  };

  const load = () => api.getProviderDashboard().then(setData).catch(e => showToast(e.message, 'error'));

  useEffect(() => {
    if (isLoading) return;
    if (!user) navigate('/login?redirect=/provider-dashboard');
    else load();
  }, [isLoading, user, navigate]);

  const provider = data?.provider;
  const bookings = data?.bookings || [];
  const services = data?.services || [];
  const reports = data?.reports || [];

  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      pending: bookings.filter(b => b.status === 'pending').length,
      todays: bookings.filter(b => (b.date || '').slice(0, 10) === today).length,
      revenue: bookings.filter(b => ['confirmed', 'completed'].includes(b.status)).reduce((s, b) => s + (b.amount || 0), 0),
      total: bookings.length,
    };
  }, [bookings]);

  const setStatus = async (id, status) => {
    setBusy(id);
    try {
      await api.updateProviderBookingStatus(id, status);
      showToast(`Booking ${status}.`);
      await load();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-slate-50 to-white flex font-sans">
      <Toast toast={toast} />

      {/* Sidebar */}
      <aside className="hidden lg:flex w-[260px] bg-primary-900 text-primary-100/90 flex-col flex-shrink-0 h-screen sticky top-0">
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <img src="/logo.jpeg" alt="Hospitra" className="h-10 w-10 rounded-xl object-cover" />
            <div>
              <div className="font-bold text-base text-white leading-tight">Hospitra</div>
              <div className="text-[9px] font-bold tracking-widest text-slate-500 uppercase">Provider Console</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`relative w-full flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${tab === t.id ? 'text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
              {tab === t.id && <motion.span layoutId="pd-active" className="absolute inset-0 bg-white/10 rounded-xl" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
              <FilledIcon name={t.icon} className="h-4 w-4 relative" />
              <span className="relative">{t.label}</span>
              {t.id === 'bookings' && stats.pending > 0 && <span className="ml-auto relative bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{stats.pending}</span>}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-white/5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-amber-400 to-rose-500 text-white flex items-center justify-center font-bold text-sm">{provider?.name?.[0] || 'P'}</div>
            <div className="overflow-hidden">
              <div className="font-bold text-sm text-white truncate">{provider?.name || 'Provider'}</div>
              <div className="text-xs text-slate-500 truncate">{user?.email || provider?.location}</div>
            </div>
          </div>
          <button onClick={signOut} className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5 hover:text-white transition-colors">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            Log out
          </button>
        </div>
      </aside>

      {/* Main — navbar is hidden on this console; logout lives in the sidebar (desktop)
          and the header (mobile, where the sidebar is collapsed). */}
      <main className="flex-1 p-6 lg:p-10">
        <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold tracking-widest text-primary-700 uppercase mb-2 flex items-center gap-2">
              {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()} ·
              <span className="flex items-center gap-1 text-emerald-600"><span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span> LIVE</span>
            </div>
            <h1 className="font-serif text-3xl font-bold text-slate-900">{provider ? provider.name : 'Provider dashboard'}</h1>
            <p className="mt-1 text-slate-500">{provider?.overview}</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Link to="/subscriptions" className="rounded-full bg-amber-400 hover:bg-amber-300 text-primary-900 px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2">
              <FilledIcon name="trending" className="h-4 w-4" /> Plans
            </Link>
            <Link to="/ads-manager" className="rounded-full border border-primary-300 bg-white text-primary-800 hover:bg-primary-50 px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2">
              <FilledIcon name="star" className="h-4 w-4" /> Promote
            </Link>
            {/* Mobile tab pills */}
            <select value={tab} onChange={e => setTab(e.target.value)} className="lg:hidden h-input">
              {TABS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            <button onClick={load} className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2">
              <FilledIcon name="check" className="h-4 w-4" /> Refresh
            </button>
            {/* Mobile logout — the sidebar (which holds logout on desktop) is hidden < lg. */}
            <button onClick={signOut} className="lg:hidden rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
              Log out
            </button>
          </div>
        </header>

        {/* Stat cards */}
        <div className="grid gap-4 md:grid-cols-4 mb-8">
          <Stat label="Pending" value={stats.pending} icon="clock" tone="amber" />
          <Stat label="Today's bookings" value={stats.todays} icon="calendar" tone="sky" />
          <Stat label="Total bookings" value={stats.total} icon="box" tone="violet" />
          <Stat label="Revenue (₹)" value={stats.revenue.toLocaleString('en-IN')} icon="trending" tone="emerald" />
        </div>

        {tab === 'overview'     && <OverviewPanel bookings={bookings} services={services} setStatus={setStatus} busy={busy} />}
        {tab === 'bookings'     && <BookingsPanel bookings={bookings} setStatus={setStatus} busy={busy} />}
        {tab === 'services'     && <ServicesPanel services={services} reload={load} showToast={showToast} />}
        {tab === 'doctors'      && <DoctorsPanel reload={load} showToast={showToast} />}
        {tab === 'packages'     && <PackagesPanel services={services} showToast={showToast} />}
        {tab === 'availability' && <AvailabilityPanel services={services} reload={load} showToast={showToast} />}
        {tab === 'beds'         && <BedsPanel provider={provider} reload={load} showToast={showToast} />}
        {tab === 'verification' && <VerificationPanel showToast={showToast} />}
        {tab === 'reports'      && <ReportsPanel reports={reports} bookings={bookings} reload={load} showToast={showToast} />}
        {tab === 'media'        && <MediaPanel provider={provider} reload={load} showToast={showToast} />}
        {tab === 'settlements'  && <SettlementsPanel />}
        {tab === 'profile'      && <ProfilePanel provider={provider} reload={load} showToast={showToast} />}
      </main>
    </div>
  );
}

function Stat({ label, value, icon, tone }) {
  const tones = {
    amber:   'bg-amber-100 text-amber-700',
    sky:     'bg-sky-100 text-sky-700',
    violet:  'bg-violet-100 text-violet-700',
    emerald: 'bg-emerald-100 text-emerald-700',
  };
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center gap-4">
      <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${tones[tone]}`}>
        <FilledIcon name={icon} className="h-6 w-6" />
      </div>
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</div>
        <div className="text-2xl font-bold text-slate-900 mt-1">{value}</div>
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${STATUS_TONE[status] || 'bg-slate-100 text-slate-700'}`}>{status}</span>;
}

function OverviewPanel({ bookings, services, setStatus, busy }) {
  const recent = bookings.slice(0, 5);
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Card title="Recent bookings">
        {recent.length === 0 && <Empty msg="No bookings yet." />}
        {recent.map(b => <BookingRow key={b.id} b={b} setStatus={setStatus} busy={busy} compact />)}
      </Card>
      <Card title="Active services">
        {services.length === 0 && <Empty msg="Add a service to start accepting bookings." />}
        {services.slice(0, 6).map(s => (
          <div key={s.id} className="flex items-center justify-between py-2 border-b last:border-0 border-slate-100">
            <div>
              <div className="font-semibold text-slate-900">{s.name}</div>
              <div className="text-xs text-slate-500">{s.category} · {s.duration}</div>
            </div>
            <div className="font-semibold text-slate-900">{s.price ? `₹${s.price}` : 'Free'}</div>
          </div>
        ))}
      </Card>
    </div>
  );
}

function BookingsPanel({ bookings, setStatus, busy }) {
  const [filter, setFilter] = useState('all');
  const filtered = bookings.filter(b => filter === 'all' || b.status === filter);
  return (
    <Card title="All bookings">
      <div className="flex flex-wrap gap-2 mb-4">
        {['all', 'pending', 'confirmed', 'completed', 'rejected', 'cancelled'].map(s => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${filter === s ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
            {s} {s !== 'all' && `(${bookings.filter(b => b.status === s).length})`}
          </button>
        ))}
      </div>
      {filtered.length === 0 && <Empty msg="No bookings match this filter." />}
      <div className="space-y-3">
        {filtered.map(b => <BookingRow key={b.id} b={b} setStatus={setStatus} busy={busy} />)}
      </div>
    </Card>
  );
}

function BookingRow({ b, setStatus, busy, compact }) {
  const isBusy = busy === b.id;
  return (
    <div className="rounded-2xl border border-slate-200 p-4 hover:border-primary-200 transition-colors">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex-1 min-w-[200px]">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-slate-900">{b.userName || b.user?.name || 'Patient'}</h3>
            <StatusPill status={b.status} />
          </div>
          <div className="mt-1 text-sm text-slate-500">
            {b.service?.name || 'Service'} · {b.date} {b.slot && `at ${b.slot}`}
          </div>
          <div className="mt-1 text-xs text-slate-400">ID {b.bookingId} · ₹{b.amount || 0}</div>
        </div>
        {!compact && (
          <div className="flex flex-wrap gap-2">
            {b.status === 'pending' && (
              <>
                <button disabled={isBusy} onClick={() => setStatus(b.id, 'confirmed')} className="rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 py-1.5 text-xs font-bold text-white">Accept</button>
                <button disabled={isBusy} onClick={() => setStatus(b.id, 'rejected')} className="rounded-full border border-rose-200 hover:bg-rose-50 disabled:opacity-50 px-4 py-1.5 text-xs font-bold text-rose-700">Reject</button>
              </>
            )}
            {b.status === 'confirmed' && (
              <button disabled={isBusy} onClick={() => setStatus(b.id, 'completed')} className="rounded-full bg-primary-700 hover:bg-primary-800 disabled:opacity-50 px-4 py-1.5 text-xs font-bold text-white">Mark delivered</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Category (nature of the service) → the facilities/modalities that can deliver it.
// The two dropdowns are PAIRED: picking a Category constrains Type to coherent
// values, so nonsensical combos (e.g. Surgery + Ambulance) can't be saved. The old
// "Doctor" type is gone — doctors are a separate roster now, and a service is
// delivered by a facility (clinic / hospital / diagnostic / ambulance).
const SERVICE_CATEGORIES = {
  'Consultation': ['Clinic', 'Hospital'],
  'Diagnostics': ['Diagnostic', 'Hospital'],
  'Surgery': ['Hospital'],
  'Health packages': ['Clinic', 'Diagnostic', 'Hospital'],
  'Emergency': ['Ambulance', 'Hospital'],
};
const DEFAULT_SERVICE_FORM = { name: '', category: 'Consultation', serviceType: 'Clinic', price: '', duration: '30 min', preparation: '' };

function ServicesPanel({ services, reload, showToast }) {
  const [form, setForm] = useState(DEFAULT_SERVICE_FORM);
  const [adding, setAdding] = useState(false);
  const typeOptions = SERVICE_CATEGORIES[form.category] || [];
  // Changing category re-scopes Type: keep the current type if it's still valid,
  // otherwise fall back to the first allowed type for the new category.
  const onCategory = (category) => {
    const types = SERVICE_CATEGORIES[category] || [];
    setForm((f) => ({ ...f, category, serviceType: types.includes(f.serviceType) ? f.serviceType : (types[0] || '') }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return showToast('Service name required', 'error');
    setAdding(true);
    try {
      await api.addProviderService({ ...form, price: Number(form.price) || 0, availability: ['Today', 'Tomorrow'] });
      showToast('Service added.');
      setForm(DEFAULT_SERVICE_FORM);
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setAdding(false); }
  };

  const togglePrice = async (s, newPrice) => {
    try {
      await api.updateProviderService(s.id, { price: newPrice });
      showToast('Price updated.');
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card title="Active services">
        {services.length === 0 && <Empty msg="No services yet — add one on the right." />}
        <div className="space-y-3">
          {services.map(s => (
            <div key={s.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">{s.name}</h3>
                  <p className="text-sm text-slate-500">{s.category} · {s.serviceType} · {s.duration}</p>
                  {s.preparation && <p className="text-xs text-slate-400 mt-1">Prep: {s.preparation}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">₹</span>
                  <input
                    type="number"
                    defaultValue={s.price || 0}
                    onBlur={e => Number(e.target.value) !== s.price && togglePrice(s, Number(e.target.value))}
                    className="w-24 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-bold text-right focus:border-primary-500 focus:ring-2 focus:ring-primary-100 outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Add service">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Service name"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="h-input" placeholder="e.g. Cardiology consult" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><select value={form.category} onChange={e => onCategory(e.target.value)} className="h-input">{Object.keys(SERVICE_CATEGORIES).map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
            <Field label="Type"><select value={form.serviceType} onChange={e => setForm({ ...form, serviceType: e.target.value })} className="h-input">{typeOptions.map((t) => <option key={t} value={t}>{t}</option>)}</select></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price (₹)"><input type="number" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} className="h-input" placeholder="0" /></Field>
            <Field label="Duration"><input value={form.duration} onChange={e => setForm({ ...form, duration: e.target.value })} className="h-input" placeholder="30 min" /></Field>
          </div>
          <Field label="Preparation"><input value={form.preparation} onChange={e => setForm({ ...form, preparation: e.target.value })} className="h-input" placeholder="Fast 8 hours, etc." /></Field>
          <button disabled={adding} className="h-primary-btn w-full px-6 py-3 disabled:opacity-50">{adding ? 'Adding…' : 'Add service'}</button>
        </form>
      </Card>
    </div>
  );
}

const BLANK_DOCTOR = { name: '', specialty: '', experience: '', fee: '', nmcRegistration: '', email: '', revenueSharePercent: 0, bio: '', consultationMinutes: 30, availabilityWindows: [] };

function DoctorsPanel({ showToast }) {
  const [doctors, setDoctors] = useState([]);
  const [form, setForm] = useState(BLANK_DOCTOR);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const [invited, setInvited] = useState(null);

  const load = () => api.getProviderDoctors().then((d) => setDoctors(Array.isArray(d) ? d : [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const startEdit = (d) => {
    setEditingId(d.id);
    setForm({ name: d.name || '', specialty: d.specialty || '', experience: d.experience || '', fee: d.fee ?? '', nmcRegistration: d.nmcRegistration || '', email: d.email || '', revenueSharePercent: d.revenueSharePercent ?? 0, bio: d.bio || '', consultationMinutes: d.consultationMinutes || 30, availabilityWindows: Array.isArray(d.availabilityWindows) ? d.availabilityWindows : [] });
  };
  const resetForm = () => { setEditingId(null); setForm(BLANK_DOCTOR); };

  // Availability window editing (provider-managed; the doctor only views it).
  const setWindow = (i, key, val) => setForm((f) => ({ ...f, availabilityWindows: f.availabilityWindows.map((w, idx) => (idx === i ? { ...w, [key]: val } : w)) }));
  const addWindow = () => setForm((f) => ({ ...f, availabilityWindows: [...f.availabilityWindows, { start: '09:00', end: '13:00' }] }));
  const removeWindow = (i) => setForm((f) => ({ ...f, availabilityWindows: f.availabilityWindows.filter((_, idx) => idx !== i) }));
  const previewSlots = generateDoctorSlots({ consultationMinutes: Number(form.consultationMinutes) || 0, availabilityWindows: form.availabilityWindows });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return showToast('Doctor name required', 'error');
    setBusy(true);
    try {
      const body = {
        name: form.name, specialty: form.specialty, experience: form.experience,
        nmcRegistration: form.nmcRegistration, bio: form.bio,
        fee: form.fee === '' ? undefined : Number(form.fee),
        revenueSharePercent: Number(form.revenueSharePercent) || 0,
        email: form.email || undefined,
        consultationMinutes: Number(form.consultationMinutes) || 30,
        availabilityWindows: (form.availabilityWindows || []).filter((w) => w.start && w.end),
      };
      if (editingId) { await api.updateDoctor(editingId, body); showToast('Doctor updated.'); }
      else { await api.addDoctor(body); showToast('Doctor added.'); }
      resetForm();
      await load();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const remove = async (d) => {
    if (!(await confirm({ title: 'Remove doctor?', message: `${d.name} will be removed from your roster.`, confirmText: 'Remove', tone: 'danger' }))) return;
    try { await api.removeDoctor(d.id); showToast('Doctor removed.'); if (editingId === d.id) resetForm(); await load(); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const invite = async (d) => {
    if (!d.email) return showToast('Add an email to this doctor first.', 'error');
    if (d.userId && !(await confirm({ title: 'Reset doctor login?', message: `A new one-time temporary password will be generated for ${d.name}.`, confirmText: 'Reset login' }))) return;
    try {
      const res = await api.inviteDoctor(d.id);
      setInvited({ name: d.name, ...res });
      showToast(res?.emailed ? 'Login ready — emailed; copy shown.' : 'Login ready — share the password shown.');
      await load();
    } catch (e) { showToast(e.message, 'error'); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card title="Doctors">
        {invited?.temporaryPassword && (
          <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700">Login ready</div>
                <p className="mt-1 text-sm text-amber-900"><span className="font-bold">{invited.name}</span> ({invited.user?.email}) signs in with this temporary password:</p>
                <code className="mt-1 inline-block rounded-lg bg-white border border-amber-300 px-3 py-1.5 font-mono text-sm text-slate-900 select-all">{invited.temporaryPassword}</code>
                <p className="mt-2 text-xs text-amber-700">{invited.emailed ? '✓ Also emailed to the doctor.' : '⚠ Email not configured — share this securely.'}</p>
              </div>
              <button onClick={() => setInvited(null)} className="shrink-0 text-amber-700 hover:text-amber-900 text-sm font-bold">Dismiss</button>
            </div>
          </div>
        )}
        {doctors.length === 0 && <Empty msg="No doctors yet — add one on the right." />}
        <div className="space-y-3">
          {doctors.map(d => (
            <div key={d.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {d.name}
                    {d.userId && <span className="ml-2 rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px] font-bold uppercase">login active</span>}
                  </h3>
                  <p className="text-sm text-slate-500">{[d.specialty, d.experience, d.fee ? `₹${d.fee}` : null].filter(Boolean).join(' · ') || '—'}</p>
                  <p className="text-xs text-slate-400 mt-1">Revenue share: <span className="font-bold text-slate-600">{d.revenueSharePercent || 0}%</span>{d.consultationMinutes ? ` · ${d.consultationMinutes}-min × ${generateDoctorSlots(d).length} slots/day` : ' · no availability set'}{d.email ? ` · ${d.email}` : ''}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => invite(d)} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-3 py-1 text-xs font-bold">{d.userId ? 'Reset login' : 'Invite login'}</button>
                  <button onClick={() => startEdit(d)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50">Edit</button>
                  <button onClick={() => remove(d)} className="rounded-full border border-rose-200 text-rose-700 px-3 py-1 text-xs font-bold hover:bg-rose-50">Remove</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title={editingId ? 'Edit doctor' : 'Add doctor'}>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Full name"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="h-input" placeholder="Dr. Asha Verma" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Specialty"><input value={form.specialty} onChange={e => setForm({ ...form, specialty: e.target.value })} className="h-input" placeholder="Cardiology" /></Field>
            <Field label="Experience"><input value={form.experience} onChange={e => setForm({ ...form, experience: e.target.value })} className="h-input" placeholder="12y" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Consult fee (₹)"><input type="number" value={form.fee} onChange={e => setForm({ ...form, fee: e.target.value })} className="h-input" placeholder="500" /></Field>
            <Field label="Revenue share (%)"><input type="number" min={0} max={100} value={form.revenueSharePercent} onChange={e => setForm({ ...form, revenueSharePercent: e.target.value })} className="h-input" placeholder="40" /></Field>
          </div>
          <Field label="NMC registration"><input value={form.nmcRegistration} onChange={e => setForm({ ...form, nmcRegistration: e.target.value })} className="h-input" placeholder="NMC-12345" /></Field>
          <Field label="Email (for the login invite)"><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="h-input" placeholder="doctor@example.com" /></Field>
          <Field label="Bio"><textarea value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} className="h-input" rows={2} placeholder="Short bio shown on the storefront" /></Field>

          {/* Consultation length + daily availability windows → patient-facing slots. */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Consultation & availability</span>
              <span className="text-[11px] font-semibold text-slate-400">{previewSlots.length} slot{previewSlots.length === 1 ? '' : 's'}/day</span>
            </div>
            <Field label="Consultation length">
              <select value={form.consultationMinutes} onChange={e => setForm({ ...form, consultationMinutes: e.target.value })} className="h-input">
                {[15, 20, 30, 45, 60].map(m => <option key={m} value={m}>{m} minutes</option>)}
              </select>
            </Field>
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Daily availability</span>
              {form.availabilityWindows.length === 0 && <p className="text-xs text-slate-400">No windows yet — add one so patients can book this doctor.</p>}
              {form.availabilityWindows.map((w, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="time" value={w.start} onChange={e => setWindow(i, 'start', e.target.value)} className="h-input flex-1" />
                  <span className="text-slate-400 text-sm">to</span>
                  <input type="time" value={w.end} onChange={e => setWindow(i, 'end', e.target.value)} className="h-input flex-1" />
                  <button type="button" onClick={() => removeWindow(i)} aria-label="Remove window" className="shrink-0 rounded-full border border-rose-200 text-rose-600 w-9 h-9 text-lg leading-none hover:bg-rose-50">×</button>
                </div>
              ))}
              <button type="button" onClick={addWindow} className="text-xs font-bold text-primary-700 hover:text-primary-800">+ Add window</button>
            </div>
            {previewSlots.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {previewSlots.slice(0, 14).map(s => <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{s}</span>)}
                {previewSlots.length > 14 && <span className="text-[10px] text-slate-400 self-center">+{previewSlots.length - 14} more</span>}
              </div>
            )}
          </div>

          <div className="flex gap-2">
            {editingId && <button type="button" onClick={resetForm} className="rounded-full border border-slate-200 px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>}
            <button disabled={busy} className="h-primary-btn w-full px-6 py-3 disabled:opacity-50">{busy ? 'Saving…' : (editingId ? 'Save changes' : 'Add doctor')}</button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function PackagesPanel({ services, showToast }) {
  const [pkgs, setPkgs] = useState([]);
  const [universal, setUniversal] = useState([]);
  const [form, setForm] = useState({ name: '', description: '', serviceIds: [], price: '', universalPackageId: '' });
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();

  const load = () => {
    api.getProviderPackages().then((d) => setPkgs(Array.isArray(d) ? d : [])).catch(() => {});
    api.getUniversalPackages().then((d) => setUniversal(Array.isArray(d) ? d : [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const toggleService = (sid) => setForm((f) => ({ ...f, serviceIds: f.serviceIds.includes(sid) ? f.serviceIds.filter((x) => x !== sid) : [...f.serviceIds, sid] }));
  const startEdit = (p) => { setEditingId(p.id); setForm({ name: p.name || '', description: p.description || '', serviceIds: p.serviceIds || [], price: p.price ?? '', universalPackageId: p.universalPackageId || '' }); };
  const resetForm = () => { setEditingId(null); setForm({ name: '', description: '', serviceIds: [], price: '', universalPackageId: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return showToast('Package name required', 'error');
    if (form.serviceIds.length === 0) return showToast('Select at least one service', 'error');
    setBusy(true);
    try {
      const body = { name: form.name, description: form.description, serviceIds: form.serviceIds, price: Number(form.price) || 0, universalPackageId: form.universalPackageId || null };
      if (editingId) { await api.updatePackage(editingId, body); showToast('Package updated.'); }
      else { await api.addPackage(body); showToast('Package created.'); }
      resetForm(); load();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const remove = async (p) => {
    if (!(await confirm({ title: 'Remove package?', message: `${p.name} will be deleted.`, confirmText: 'Remove', tone: 'danger' }))) return;
    try { await api.removePackage(p.id); showToast('Package removed.'); if (editingId === p.id) resetForm(); load(); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const serviceName = (sid) => services.find((s) => s.id === sid)?.name || sid;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <Card title="Packages">
        {pkgs.length === 0 && <Empty msg="No packages yet — build one on the right." />}
        <div className="space-y-3">
          {pkgs.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {p.name}
                    {p.universalPackageId && <span className="ml-2 rounded-full bg-indigo-100 text-indigo-700 px-2 py-0.5 text-[10px] font-bold uppercase">corporate-eligible</span>}
                    {!p.active && <span className="ml-2 rounded-full bg-slate-100 text-slate-500 px-2 py-0.5 text-[10px] font-bold uppercase">inactive</span>}
                  </h3>
                  <p className="text-sm text-slate-500">{(p.serviceIds || []).map(serviceName).join(', ')}</p>
                  {p.description && <p className="text-xs text-slate-400 mt-1">{p.description}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-slate-900">₹{(p.price || 0).toLocaleString('en-IN')}</span>
                  <button onClick={() => startEdit(p)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50">Edit</button>
                  <button onClick={() => remove(p)} className="rounded-full border border-rose-200 text-rose-700 px-3 py-1 text-xs font-bold hover:bg-rose-50">Remove</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title={editingId ? 'Edit package' : 'Build package'}>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Package name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-input" placeholder="Annual Health Checkup" /></Field>
          <Field label="Description"><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="h-input" placeholder="What's included" /></Field>
          <div>
            <span className="block text-xs font-bold text-slate-900 mb-2 uppercase tracking-wide">Included services</span>
            {services.length === 0 && <p className="text-xs text-slate-400">Add services first (Services tab).</p>}
            <div className="max-h-44 overflow-y-auto space-y-1 rounded-xl border border-slate-200 p-2">
              {services.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-sm px-1 py-1">
                  <input type="checkbox" checked={form.serviceIds.includes(s.id)} onChange={() => toggleService(s.id)} />
                  <span className="text-slate-700">{s.name} <span className="text-slate-400">· ₹{s.price}</span></span>
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Bundle price (₹)"><input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="h-input" placeholder="1499" /></Field>
            <Field label="Universal package"><select value={form.universalPackageId} onChange={(e) => setForm({ ...form, universalPackageId: e.target.value })} className="h-input"><option value="">— None —</option>{universal.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></Field>
          </div>
          <p className="text-[11px] text-slate-400">Mapping to a universal package makes this bookable by corporate employees.</p>
          <div className="flex gap-2">
            {editingId && <button type="button" onClick={resetForm} className="rounded-full border border-slate-200 px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>}
            <button disabled={busy} className="h-primary-btn w-full px-6 py-3 disabled:opacity-50">{busy ? 'Saving…' : (editingId ? 'Save changes' : 'Create package')}</button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function AvailabilityPanel({ services, reload, showToast }) {
  // Simple slot toggling per service
  const [editing, setEditing] = useState(null);
  const [slots, setSlots] = useState('');

  const open = (s) => { setEditing(s); setSlots((s.availability || []).join(', ')); };

  const save = async () => {
    try {
      await api.updateServiceAvailability(editing.id, { slots: slots.split(',').map(x => x.trim()).filter(Boolean) });
      showToast('Availability updated.');
      setEditing(null);
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
  };

  return (
    <Card title="Availability per service">
      {services.length === 0 && <Empty msg="Add a service first." />}
      <div className="space-y-3">
        {services.map(s => (
          <div key={s.id} className="rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-900">{s.name}</h3>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(s.availability || []).map(x => (
                    <span key={x} className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">{x}</span>
                  ))}
                  {(s.availability || []).length === 0 && <span className="text-xs text-slate-400">No slots set</span>}
                </div>
              </div>
              <button onClick={() => open(s)} className="rounded-full border border-slate-200 hover:bg-slate-50 px-4 py-1.5 text-xs font-bold text-slate-700">Edit slots</button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-6" onClick={() => setEditing(null)}>
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-3xl p-8 max-w-lg w-full" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-slate-900">Slots for {editing.name}</h3>
            <p className="mt-1 text-sm text-slate-500">Comma-separated. Examples: <code className="text-slate-700">Today, Tomorrow, 09:00, 11:30</code></p>
            <textarea value={slots} onChange={e => setSlots(e.target.value)} className="h-input mt-4 min-h-[100px]" />
            <div className="mt-4 flex gap-2 justify-end">
              <button onClick={() => setEditing(null)} className="h-outline-btn px-5 py-2.5">Cancel</button>
              <button onClick={save} className="h-primary-btn px-5 py-2.5">Save</button>
            </div>
          </motion.div>
        </div>
      )}
    </Card>
  );
}

function ReportsPanel({ reports, bookings, reload, showToast }) {
  const [form, setForm] = useState({ bookingId: '', title: '', summary: '' });
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title) return showToast('Title required', 'error');
    setSubmitting(true);
    try {
      await api.uploadProviderReport(form);
      showToast('Report uploaded.');
      setForm({ bookingId: '', title: '', summary: '' });
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card title="Uploaded reports">
        {reports.length === 0 && <Empty msg="No reports uploaded yet." />}
        {reports.map(r => (
          <div key={r.id} className="rounded-2xl border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-900">{r.title}</h3>
            <p className="text-xs text-slate-500 mt-1">{r.userName || 'Patient'} · {r.bookingId || '—'}</p>
            <p className="mt-2 text-sm text-slate-600">{r.summary}</p>
          </div>
        ))}
      </Card>

      <Card title="Upload report">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Booking">
            <select value={form.bookingId} onChange={e => setForm({ ...form, bookingId: e.target.value })} className="h-input">
              <option value="">Select…</option>
              {bookings.map(b => <option key={b.id} value={b.bookingId || b.id}>{b.bookingId} — {b.userName || b.user?.name}</option>)}
            </select>
          </Field>
          <Field label="Title"><input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="h-input" placeholder="e.g. Lipid profile report" /></Field>
          <Field label="Summary"><textarea value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} className="h-input min-h-[100px]" placeholder="Findings, recommendations, etc." /></Field>
          <button disabled={submitting} className="h-primary-btn w-full px-6 py-3 disabled:opacity-50">{submitting ? 'Uploading…' : 'Upload report'}</button>
        </form>
      </Card>
    </div>
  );
}

function ProfilePanel({ provider, reload, showToast }) {
  const [form, setForm] = useState({ name: '', overview: '', location: '', phone: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (provider) setForm({
      name: provider.name || '',
      overview: provider.overview || '',
      location: provider.location || '',
      phone: provider.phone || '',
    });
  }, [provider]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateProviderProfile(form);
      showToast('Profile saved.');
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  return (
    <Card title="Storefront profile">
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        <Field label="Provider name"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="h-input" /></Field>
        <Field label="Phone"><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="h-input" /></Field>
        <Field label="Location" wide><input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} className="h-input" /></Field>
        <Field label="About / overview" wide><textarea value={form.overview} onChange={e => setForm({ ...form, overview: e.target.value })} className="h-input min-h-[120px]" /></Field>
        <div className="md:col-span-2">
          <button disabled={saving} className="h-primary-btn px-6 py-3 disabled:opacity-50">{saving ? 'Saving…' : 'Save profile'}</button>
        </div>
      </form>
    </Card>
  );
}

function MediaPanel({ provider, reload, showToast }) {
  const [busy, setBusy] = useState(null);

  const upload = async (file, kind) => {
    setBusy(kind);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind);
      await api.uploadProviderMedia(fd);
      showToast(`${kind} uploaded`);
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const remove = async (id) => {
    try { await api.deleteProviderMedia(id); showToast('Asset removed'); await reload(); }
    catch (e) { showToast(e.message, 'error'); }
  };

  if (!provider) return <Empty msg="Loading…" />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Storefront banner">
        {provider.banner ? (
          <div className="space-y-3">
            <img src={provider.banner.url} alt="Banner" className="w-full rounded-2xl object-cover aspect-[4/1]" />
            <button onClick={() => remove(provider.banner.id)} className="text-xs font-bold text-rose-700 hover:underline">Remove banner</button>
          </div>
        ) : (
          <UploadDrop label="Upload banner (1280×320 recommended)" accept="image/*" busy={busy === 'banner'} onFile={(f) => upload(f, 'banner')} />
        )}
      </Card>

      <Card title="Logo">
        {provider.logo ? (
          <div className="flex items-center gap-4">
            <img src={provider.logo.url} alt="Logo" className="h-20 w-20 rounded-2xl object-cover" />
            <button onClick={() => remove(provider.logo.id)} className="text-xs font-bold text-rose-700 hover:underline">Remove</button>
          </div>
        ) : (
          <UploadDrop label="Upload square logo" accept="image/*" busy={busy === 'logo'} onFile={(f) => upload(f, 'logo')} />
        )}
      </Card>

      <Card title="Photos">
        <div className="grid grid-cols-3 gap-2 mb-3">
          {(provider.photos || []).filter((p) => typeof p === 'object').map((p) => (
            <div key={p.id} className="relative">
              <img src={p.url} alt="" className="w-full aspect-square rounded-xl object-cover" />
              <button onClick={() => remove(p.id)} className="absolute top-1 right-1 rounded-full bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5">×</button>
            </div>
          ))}
        </div>
        <UploadDrop label="Add a photo" accept="image/*" busy={busy === 'photo'} onFile={(f) => upload(f, 'photo')} />
      </Card>

      <Card title="Storefront videos">
        <div className="space-y-2 mb-3">
          {(provider.videos || []).map((v) => (
            <div key={v.id} className="rounded-xl border border-slate-200 p-3">
              <video src={v.url} controls className="w-full rounded-lg" />
              <button onClick={() => remove(v.id)} className="mt-2 text-xs font-bold text-rose-700 hover:underline">Remove</button>
            </div>
          ))}
        </div>
        <UploadDrop label="Upload a tour video (MP4, max 25 MB)" accept="video/mp4,video/webm" busy={busy === 'video'} onFile={(f) => upload(f, 'video')} />
      </Card>
    </div>
  );
}

function UploadDrop({ label, accept, busy, onFile }) {
  return (
    <label className={`block rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${busy ? 'border-amber-300 bg-amber-50' : 'border-primary-200 hover:bg-primary-50/50'}`}>
      <p className="text-sm font-semibold text-primary-800">{busy ? 'Uploading…' : label}</p>
      <p className="text-xs text-slate-500 mt-1">Click to select a file</p>
      <input type="file" accept={accept} className="hidden" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
    </label>
  );
}

function SettlementsPanel() {
  const [data, setData] = useState(null);
  useEffect(() => { api.getProviderSettlements().then(setData).catch(() => {}); }, []);
  if (!data) return <Empty msg="Loading settlements…" />;
  const { summary, transactions } = data;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card title="Transactions">
        {transactions.length === 0 && <Empty msg="No completed bookings to settle yet." />}
        {transactions.map((t) => (
          <div key={t.bookingId} className="flex justify-between items-center py-2 border-b last:border-0 border-slate-100">
            <div>
              <div className="font-semibold text-slate-900 text-sm">{t.bookingId}</div>
              <div className="text-xs text-slate-500">{t.date} · {t.method}</div>
            </div>
            <div className="font-bold text-slate-900">₹{t.amount}</div>
          </div>
        ))}
      </Card>
      <Card title="Settlement summary">
        <div className="space-y-2 text-sm">
          <Row label="Gross revenue" value={`₹${summary.gross.toLocaleString('en-IN')}`} />
          <Row label="Platform commission (8%)" value={`-₹${summary.commission.toLocaleString('en-IN')}`} />
          <Row label="TDS (1%)" value={`-₹${summary.tds.toLocaleString('en-IN')}`} />
          <Row label="GST collected (18%)" value={`₹${summary.gst.toLocaleString('en-IN')}`} />
          <div className="border-t border-slate-200 pt-2 mt-2 flex justify-between font-bold text-slate-900">
            <span>Net payout</span><span>₹{summary.payout.toLocaleString('en-IN')}</span>
          </div>
          <p className="text-xs text-slate-500 pt-2">Cycle: {summary.settlementCycle}</p>
        </div>
      </Card>
    </div>
  );
}

function Row({ label, value }) {
  return <div className="flex justify-between"><span className="text-slate-600">{label}</span><span className="font-semibold text-slate-900">{value}</span></div>;
}

function Card({ title, children }) {
  return (
    <section className="rounded-3xl bg-white border border-slate-200 p-6">
      <h2 className="text-lg font-bold text-slate-900 mb-4">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, children, wide }) {
  return (
    <label className={`block ${wide ? 'md:col-span-2' : ''}`}>
      <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">{label}</span>
      {children}
    </label>
  );
}

function Empty({ msg }) {
  return <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-500 text-sm">{msg}</div>;
}

// ── BedsPanel — live ICU / general / emergency bed counts ────────────────
function BedsPanel({ provider, reload, showToast }) {
  const [beds, setBeds] = useState({ icu: 0, general: 0, emergency: 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (provider?.bedAvailability) {
      setBeds({
        icu: provider.bedAvailability.icu || 0,
        general: provider.bedAvailability.general || 0,
        emergency: provider.bedAvailability.emergency || 0,
      });
    }
  }, [provider?.bedAvailability?.icu, provider?.bedAvailability?.general, provider?.bedAvailability?.emergency]);

  if (provider?.type !== 'hospital') {
    return <Empty msg={`Bed availability only applies to hospitals. (Your storefront type is "${provider?.type || 'unknown'}".)`} />;
  }

  const adjust = (key, delta) => setBeds((b) => ({ ...b, [key]: Math.max(0, (b[key] || 0) + delta) }));

  const save = async () => {
    setSaving(true);
    try {
      await api.updateBeds(beds);
      showToast('Bed counts updated.');
      reload();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const BED_TYPES = [
    { key: 'icu',       label: 'ICU',       tone: 'bg-rose-100 text-rose-800',     hint: 'Intensive care beds' },
    { key: 'general',   label: 'General',   tone: 'bg-sky-100 text-sky-800',       hint: 'General ward beds' },
    { key: 'emergency', label: 'Emergency', tone: 'bg-amber-100 text-amber-800',   hint: 'Casualty / ER beds' },
  ];

  return (
    <Card title="Live bed availability">
      <p className="text-sm text-slate-500 mb-6">
        Keep these counts current — patients and SOS dispatch use them to triage. Emergency dispatches auto-decrement the emergency count when an admin acknowledges them.
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {BED_TYPES.map((t) => (
          <div key={t.key} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between mb-1">
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full ${t.tone}`}>{t.label}</span>
              <span className="text-xs text-slate-400">{t.hint}</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-3">
              <button type="button" onClick={() => adjust(t.key, -1)} className="h-10 w-10 rounded-full border border-slate-200 text-xl font-bold text-slate-700 hover:bg-slate-50">−</button>
              <input
                type="number"
                min="0"
                value={beds[t.key]}
                onChange={(e) => setBeds((b) => ({ ...b, [t.key]: Math.max(0, Number(e.target.value) || 0) }))}
                className="w-20 text-center font-serif text-3xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-primary-200 rounded-xl"
              />
              <button type="button" onClick={() => adjust(t.key, 1)} className="h-10 w-10 rounded-full bg-primary-700 text-white text-xl font-bold hover:bg-primary-800">+</button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
        <div className="text-xs text-slate-500">
          Last updated: {provider.bedsUpdatedAt ? new Date(provider.bedsUpdatedAt).toLocaleString() : '—'}
        </div>
        <button onClick={save} disabled={saving} className="rounded-full bg-primary-700 hover:bg-primary-800 disabled:opacity-50 text-white px-6 py-2.5 text-sm font-bold">
          {saving ? 'Saving…' : 'Save bed counts'}
        </button>
      </div>
    </Card>
  );
}

// ── VerificationPanel — KYC document upload + status ─────────────────────
const KYC_LABELS = {
  registration_cert:    'Registration certificate',
  gst_cert:             'GST certificate',
  pan_card:             'PAN card',
  accreditation:        'Hospital accreditation (NABH)',
  nabl_cert:            'NABL certification (lab)',
  practitioner_licence: 'Practitioner licence',
  insurance:            'Indemnity insurance',
  other:                'Other supporting document',
};

const STATUS_TONE_KYC = {
  pending_review: 'bg-amber-100 text-amber-800',
  verified:       'bg-emerald-100 text-emerald-800',
  rejected:       'bg-rose-100 text-rose-800',
};

function VerificationPanel({ showToast }) {
  const [kyc, setKyc] = useState(null);
  const [uploading, setUploading] = useState(null); // type currently uploading

  const load = () => api.getProviderKyc().then(setKyc).catch((e) => showToast(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const handleUpload = async (type, file) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return showToast('File too large (max 25 MB).', 'error');
    const form = new FormData();
    form.append('type', type);
    form.append('file', file);
    setUploading(type);
    try {
      await api.uploadKycDocument(form);
      showToast(`${KYC_LABELS[type]} uploaded for review.`);
      await load();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setUploading(null);
    }
  };

  const viewDoc = async (doc) => {
    try {
      const { blob } = await api.downloadKycDocument(doc.id);
      openBlobInNewTab(blob);
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  if (!kyc) return <Empty msg="Loading verification status…" />;

  return (
    <div className="space-y-6">
      <Card title="Verification status">
        <div className="flex items-center gap-4 mb-4">
          <div className="flex-1">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-1">Completion</div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${kyc.completionPercent}%` }} />
            </div>
          </div>
          <div className="font-serif text-3xl font-bold text-slate-900">{kyc.completionPercent}%</div>
        </div>
        <div className="text-xs text-slate-500">
          Storefront status: <span className="font-bold text-slate-800 uppercase tracking-wider">{kyc.providerStatus}</span>.
          Once all required docs are verified by Hospitra, your listing goes live automatically.
        </div>
      </Card>

      <Card title="Required documents">
        <div className="space-y-3">
          {kyc.checklist.map((item) => (
            <KycRow key={item.type} item={item} uploading={uploading === item.type} onUpload={(f) => handleUpload(item.type, f)} onView={viewDoc} />
          ))}
        </div>
      </Card>

      <Card title="Add another document">
        <div className="grid gap-3 md:grid-cols-2">
          {['practitioner_licence', 'insurance', 'other'].map((type) => (
            <label key={type} className="rounded-2xl border border-dashed border-slate-200 p-4 text-center cursor-pointer hover:border-primary-400 hover:bg-primary-50/30">
              <div className="text-sm font-bold text-slate-800">{KYC_LABELS[type]}</div>
              <div className="text-xs text-slate-500 mt-1">PDF, JPG, PNG · max 25 MB</div>
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => handleUpload(type, e.target.files?.[0])}
                disabled={uploading === type}
              />
            </label>
          ))}
        </div>
      </Card>
    </div>
  );
}

function KycRow({ item, uploading, onUpload, onView }) {
  const doc = item.doc;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-4">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="font-bold text-slate-900">{KYC_LABELS[item.type] || item.label}</h4>
          {item.required && <span className="text-[9px] font-bold uppercase tracking-widest text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">Required</span>}
          {doc && (
            <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${STATUS_TONE_KYC[doc.status] || 'bg-slate-100 text-slate-700'}`}>
              {doc.status.replace(/_/g, ' ')}
            </span>
          )}
        </div>
        {doc && (
          <div className="mt-1 text-xs text-slate-500">
            {doc.fileName} · uploaded {new Date(doc.uploadedAt).toLocaleString()}
            {doc.rejectionReason && (
              <div className="mt-1 text-rose-700 font-semibold">Rejection reason: {doc.rejectionReason}</div>
            )}
          </div>
        )}
        {!doc && <div className="mt-1 text-xs text-slate-500">Not uploaded yet.</div>}
      </div>
      <div className="flex items-center gap-2">
        {doc?.id && <button type="button" onClick={() => onView(doc)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">View</button>}
        <label className={`rounded-full text-xs font-bold cursor-pointer ${doc?.status === 'verified' ? 'border border-slate-200 text-slate-500 px-3 py-1.5 hover:bg-slate-50' : 'bg-primary-700 hover:bg-primary-800 text-white px-4 py-1.5'} ${uploading ? 'opacity-50 cursor-wait' : ''}`}>
          {uploading ? 'Uploading…' : doc ? 'Re-upload' : 'Upload'}
          <input
            type="file"
            accept=".pdf,image/*"
            className="hidden"
            onChange={(e) => onUpload(e.target.files?.[0])}
            disabled={uploading}
          />
        </label>
      </div>
    </div>
  );
}
