import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
// MediaPanel + Subscriptions/Ads quick links rely on `api`, `FilledIcon`
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { openBlobInNewTab } from '../lib/safeLinks';
import { generateDoctorSlots, minutesToLabel, labelToMinutes, withoutExpiredSlots } from '../lib/slots';
import { FilledIcon } from '../components/ui/FilledIcon';
import Toast from '../components/ui/Toast';
import { Switch } from '../components/ui/Switch';
import ProfileHoverCard from '../components/ui/ProfileHoverCard';
import NavTooltip from '../components/ui/NavTooltip';
import { REPORT_TYPES, REPORT_FILE_ACCEPT, reportFileError } from '../lib/uploads';
import { bookingServiceLabel } from '../lib/bookings';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { PageHeader } from '../components/ui/WorkspaceUI';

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
  { id: 'insights',     label: 'Insights',         icon: 'trending' },
  { id: 'media',        label: 'Media',            icon: 'box' },
  { id: 'settlements',  label: 'Settlements',      icon: 'trending' },
  { id: 'profile',      label: 'Profile',          icon: 'building' },
];

const STATUS_TONE = {
  pending:   'bg-amber-400/20 text-amber-800 border-amber-200',
  confirmed: 'bg-primary-400/15 text-primary-500 border-sky-200',
  checked_in: 'bg-violet-500/15 text-violet-700 border-violet-200',
  in_progress: 'bg-indigo-500/15 text-indigo-700 border-indigo-200',
  completed: 'bg-emerald-500/15 text-emerald-700 border-emerald-200',
  rejected:  'bg-rose-500/15 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function ProviderDashboard() {
  const { user, isLoading, logout, dashboardPath } = useAuth();
  const navigate = useNavigate();
  const signOut = async () => { await logout(); navigate('/'); };
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  // Hover-intent rail: opens after a short pause and closes with a grace
  // period so grazing the sidebar does not flap it (mis-hover prevention).
  const [railHover, setRailHover] = useState(false);
  const railTimer = useRef(null);
  const railEnter = () => { clearTimeout(railTimer.current); railTimer.current = setTimeout(() => setRailHover(true), 180); };
  const railLeave = () => { clearTimeout(railTimer.current); railTimer.current = setTimeout(() => setRailHover(false), 320); };
  useEffect(() => () => clearTimeout(railTimer.current), []);
  const railCollapsed = sidebarCollapsed && !railHover;

  const showToast = (msg, kind = 'success') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 2600);
  };

  const load = () => api.getProviderDashboard().then(setData).catch(e => showToast(e.message, 'error'));

  useEffect(() => {
    if (isLoading) return;
    if (!user) navigate('/login?redirect=/provider-dashboard');
    else if (!['provider', 'admin'].includes(user.role)) navigate(dashboardPath || '/');
    else load();
  }, [isLoading, user, navigate, dashboardPath]);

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

  const doReschedule = async (id, body) => {
    setBusy(id);
    try {
      await api.rescheduleBooking(id, body);
      showToast('Booking rescheduled.');
      await load();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-gradient-to-br from-primary-50 via-slate-50 to-white flex font-sans fixed inset-0 z-50">
      <Toast toast={toast} />

      {/* Sidebar */}
      <aside onMouseEnter={railEnter} onMouseLeave={railLeave} className={`hidden lg:flex ${railCollapsed ? 'w-[72px] overflow-visible h-full bg-gradient-to-b from-[#2d3876] to-[#1a235a] border-r border-white/10 z-50' : 'w-[260px] overflow-hidden bg-gradient-to-b from-[#2d3876] to-[#1a235a] border-r border-white/10 h-full'} text-primary-100/90 flex-col flex-shrink-0 transition-all duration-300`}>
        {/* Logo + collapse toggle */}
        <div className={`flex items-center border-b border-white/10 ${railCollapsed ? 'flex-col gap-2 py-3 px-2' : 'justify-between p-5'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <img src="/logo.jpeg" alt="Hospitra" className="h-8 w-8 rounded-lg object-cover shrink-0" />
            {!railCollapsed && (
              <div className="min-w-0">
                <div className="font-bold text-sm text-white leading-tight truncate">Hospitra</div>
                <div className="text-[10px] font-bold tracking-widest text-primary-200/70 uppercase">Provider</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed(v => !v)}
            className="shrink-0 rounded-full p-1 hover:bg-white/10 text-primary-200/70 hover:text-white transition-colors"
            title={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              {railCollapsed
                ? <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                : <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />}
            </svg>
          </button>
        </div>

        <nav className={`flex-1 ${railCollapsed ? 'px-1 py-1' : 'p-3'} space-y-0.5 overflow-y-auto overflow-x-hidden hide-scrollbar`}>
          {TABS.map(t => (
            <ProviderNavItem
              key={t.id}
              tab={t}
              isActive={tab === t.id}
              onClick={() => setTab(t.id)}
              badge={t.id === 'bookings' && stats.pending > 0 ? stats.pending : null}
              collapsed={railCollapsed}
            />
          ))}
        </nav>

        <div className={`border-t border-white/5 ${railCollapsed ? 'p-2 space-y-1 items-center overflow-visible' : 'p-4 space-y-3'}`}>
          <div className={`flex items-center ${railCollapsed ? 'justify-center' : 'gap-3'}`}>
            <ProfileHoverCard name={provider?.name || user?.name} subtitle={user?.email || provider?.location} roleLabel="Provider" onLogout={signOut}>
              <div tabIndex={0} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-violet-500 text-sm font-bold text-white shadow-sm">{provider?.name?.[0] || 'P'}</div>
            </ProfileHoverCard>
            {!railCollapsed && (
              <div className="overflow-hidden">
                <div className="font-bold text-sm text-white truncate">{provider?.name || 'Provider'}</div>
                <div className="text-xs text-primary-200/70 truncate">{user?.email || provider?.location}</div>
              </div>
            )}
          </div>
          <button
            onClick={signOut}
            title={railCollapsed ? 'Log out' : undefined}
            className={`w-full flex items-center rounded-full font-semibold transition-colors ${railCollapsed ? 'justify-center py-1.5 text-rose-400 hover:bg-white/10' : 'px-4 py-2.5 text-sm border border-white/10 text-primary-100 hover:bg-white/5 hover:text-white justify-center gap-2'}`}
          >
            <svg className="h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            {!railCollapsed && 'Log out'}
          </button>
        </div>
      </aside>

      {/* Main — navbar is hidden on this console; logout lives in the sidebar (desktop)
          and the header (mobile, where the sidebar is collapsed). */}
      <main className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden p-4 sm:p-6 lg:p-10">
        <PageHeader
          className="mb-6 shrink-0 lg:mb-8"
          eyebrow={tab === 'overview' ? <span className="flex items-center gap-2">{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()} · <span className="flex items-center gap-1 text-emerald-600"><span className="h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />Live</span></span> : 'Provider workspace'}
          title={tab === 'overview' ? (provider ? provider.name : 'Provider dashboard') : (TABS.find((item) => item.id === tab)?.label || 'Dashboard')}
          description={tab === 'overview' ? provider?.overview : provider?.name}
          actions={<>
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
          </>}
        />

        {/* Overview stat cards — only on the Dashboard Home (BUG-1). Other
            modules (Bookings, Services, …) render their own content instead. */}
        {tab === 'overview' && (
          <div className="shrink-0 grid gap-4 md:grid-cols-4 mb-8">
            <Stat label="Pending" value={stats.pending} icon="clock" tone="amber" />
            <Stat label="Today's bookings" value={stats.todays} icon="calendar" tone="sky" />
            <Stat label="Total bookings" value={stats.total} icon="box" tone="violet" />
            <Stat label="Revenue (₹)" value={stats.revenue.toLocaleString('en-IN')} icon="trending" tone="emerald" />
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto pr-2 pb-2">
          {tab === 'overview'     && <OverviewPanel bookings={bookings} services={services} setStatus={setStatus} busy={busy} />}
          {tab === 'bookings'     && <BookingsPanel bookings={bookings} reports={reports} setStatus={setStatus} doReschedule={doReschedule} busy={busy} provider={provider} />}
          {tab === 'services'     && <ServicesPanel services={services} reload={load} showToast={showToast} />}
          {tab === 'doctors'      && <DoctorsPanel reload={load} showToast={showToast} />}
          {tab === 'packages'     && <PackagesPanel services={services} showToast={showToast} />}
          {tab === 'availability' && <AvailabilityPanel services={services} provider={provider} reload={load} showToast={showToast} />}
          {tab === 'beds'         && <BedsPanel provider={provider} reload={load} showToast={showToast} />}
          {tab === 'verification' && <VerificationPanel showToast={showToast} />}
          {tab === 'reports'      && <ReportsPanel reports={reports} bookings={bookings} reload={load} showToast={showToast} />}
          {tab === 'insights'     && <InsightsPanel bookings={bookings} services={services} provider={provider} />}
          {tab === 'media'        && <MediaPanel provider={provider} reload={load} showToast={showToast} />}
          {tab === 'settlements'  && <SettlementsPanel />}
          {tab === 'profile'      && <ProfilePanel provider={provider} reload={load} showToast={showToast} />}
        </div>
      </main>
    </div>
  );
}

// Dock-style sidebar item: CSS scale on hover when collapsed + tooltip
function ProviderNavItem({ tab, isActive, onClick, badge, collapsed }) {
  return (
    <NavTooltip disabled={!collapsed} label={`${tab.label}${badge ? ` · ${badge}` : ''}`}>
      <button
        onClick={onClick}
        className={`relative w-full flex items-center rounded-xl text-sm font-semibold transition-colors ${
          collapsed ? 'justify-center py-2' : 'gap-3 px-4 py-2.5'
        } ${isActive ? 'bg-white/15 text-white' : 'text-primary-200 hover:text-white hover:bg-white/10'}`}
      >
        <span
          className={`inline-flex shrink-0 items-center justify-center origin-bottom transition-all duration-300 ease-out ${
            collapsed ? 'group-hover/dock:scale-[1.15] group-hover/dock:-translate-y-1' : ''
          }`}
        >
          <FilledIcon name={tab.icon} className={`${collapsed ? 'h-6 w-6' : 'h-4 w-4'} shrink-0 ${isActive ? 'text-white drop-shadow-md' : 'text-primary-200'}`} />
        </span>
        {!collapsed && <span className="truncate">{tab.label}</span>}
        {badge && !collapsed && (
          <span className="ml-auto bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{badge}</span>
        )}
        {badge && collapsed && (
          <span className="absolute top-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-rose-500 flex items-center justify-center text-[8px] font-bold text-white leading-none">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </button>
    </NavTooltip>
  );
}

function Stat({ label, value, icon, tone }) {
  const tones = {
    amber:   'bg-amber-400/20 text-amber-700',
    sky:     'bg-primary-400/15 text-primary-500',
    violet:  'bg-violet-500/15 text-violet-700',
    emerald: 'bg-mint-500/15 text-emerald-700',
  };
  return (
    <div className="lift rounded-2xl bg-white/75 backdrop-blur-md border border-white/60 ring-1 ring-slate-200/50 shadow-glass p-5 flex items-center gap-4">
      <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${tones[tone]}`}>
        <FilledIcon name={icon} className="h-6 w-6" />
      </div>
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</div>
        <div className="text-2xl font-bold tabular-nums text-slate-900 mt-1"><AnimatedCounter value={value} duration={1.1} /></div>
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

function BookingsPanel({ bookings, reports, setStatus, doReschedule, busy, provider }) {
  const [filter, setFilter] = useState('all');
  const filtered = bookings.filter(b => filter === 'all' || b.status === filter);
  return (
    <Card title="All bookings">
      <div className="flex flex-wrap gap-2 mb-4">
        {['all', 'pending', 'confirmed', 'checked_in', 'in_progress', 'completed', 'rejected', 'cancelled'].map(s => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${filter === s ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
            {s} {s !== 'all' && `(${bookings.filter(b => b.status === s).length})`}
          </button>
        ))}
      </div>
      {filtered.length === 0 && <Empty msg="No bookings match this filter." />}
      <div className="space-y-3">
        {filtered.map(b => <BookingRow key={b.id} b={b} reports={reports} setStatus={setStatus} doReschedule={doReschedule} busy={busy} provider={provider} />)}
      </div>
    </Card>
  );
}

function BookingRow({ b, reports = [], setStatus, doReschedule, busy, compact, provider }) {
  const isBusy = busy === b.id;
  const pt = b.patient || {};
  const patientName = pt.name || b.userName || b.user?.name || 'Patient';
  const [showReschedule, setShowReschedule] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const [rescheduling, setRescheduling] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const canReschedule = !compact && ['pending', 'confirmed'].includes(b.status);
  const reportRequired = Boolean(b.universalPackageId && b.reportsRequired !== false);
  const providerReportUploaded = reports.some((report) =>
    (report.bookingId === b.bookingId || report.bookingId === b.id) &&
    report.uploadedBy === 'provider');
  const completionBlocked = b.status === 'in_progress' && reportRequired && !providerReportUploaded;

  useEffect(() => {
    if (!showReschedule || !newDate) return;
    let cancelled = false;
    setLoadingSlots(true);
    setNewSlot('');
    const doctorId = b.doctor?.id;
    // Unit bookings mirror the patient flow (ENH-4): subtract blocked/booked
    // slots and elapsed times instead of surfacing them and 409-ing at submit.
    const slotFetch = doctorId
      ? api.getDoctorSlots(b.providerId, doctorId, newDate)
      : api.getProviderUnavailableSlots(b.providerId, newDate)
          // Degrade like BookingModal: a failed lookup shows the full list
          // (submit still guards) rather than blocking rescheduling entirely.
          .catch(() => ({ unavailable: [] }))
          .then((res) => {
            const unavailable = new Set(res?.unavailable || []);
            return { slots: (provider?.availability || []).filter((s) => !unavailable.has(s)) };
          });
    slotFetch
      .then(res => { if (!cancelled) setAvailableSlots(withoutExpiredSlots(res?.slots || [], newDate)); })
      .catch(() => { if (!cancelled) setAvailableSlots([]); })
      .finally(() => { if (!cancelled) setLoadingSlots(false); });
    return () => { cancelled = true; };
  }, [newDate, showReschedule]);

  const submitReschedule = async () => {
    if (!newDate || !newSlot) return;
    setRescheduling(true);
    await doReschedule(b.id, { date: newDate, slot: newSlot });
    setRescheduling(false);
    setShowReschedule(false);
    setNewDate(''); setNewSlot(''); setAvailableSlots([]);
  };

  return (
    <div className="rounded-2xl border border-slate-200/60 bg-white/90 p-4 hover:border-primary-200 transition-colors">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3 flex-1 min-w-[200px]">
          <div className="shrink-0 h-10 w-10 rounded-full bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center text-primary-800 font-bold text-sm">
            {patientName.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-slate-900">{patientName}</h3>
              <StatusPill status={b.status} />
            </div>
            <div className="mt-0.5 text-sm text-slate-500 flex flex-wrap gap-3">
              {pt.age && <span>{pt.age}Y</span>}
              {pt.gender && <span>{pt.gender}</span>}
              {pt.phone && <span className="font-medium text-slate-700">{pt.phone}</span>}
            </div>
            <div className="mt-0.5 text-sm text-slate-500">
              {bookingServiceLabel(b)} · {b.date} {b.slot && `at ${b.slot}`}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">ID {b.bookingId} · ₹{b.amount || 0}</div>
          </div>
        </div>
        {!compact && (
          <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-2" aria-label={`Actions for booking ${b.bookingId}`}>
            {b.status === 'pending' && (
              <>
                <button disabled={isBusy} onClick={() => setStatus(b.id, 'confirmed')} className="min-h-11 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50">Accept</button>
                <button disabled={isBusy} onClick={() => setStatus(b.id, 'rejected')} className="min-h-11 rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Reject</button>
              </>
            )}
            {b.status === 'confirmed' && (
              <button disabled={isBusy} onClick={() => setStatus(b.id, 'checked_in')} className="min-h-11 rounded-full bg-violet-700 px-4 py-2 text-xs font-bold text-white hover:bg-violet-800 disabled:opacity-50">Check in patient</button>
            )}
            {b.status === 'checked_in' && (
              <button disabled={isBusy} onClick={() => setStatus(b.id, 'in_progress')} className="min-h-11 rounded-full bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800 disabled:opacity-50">Start service</button>
            )}
            {b.status === 'in_progress' && (
              <button disabled={isBusy || completionBlocked} title={completionBlocked ? 'Upload a provider report from the Reports tab before completion.' : undefined} onClick={() => setStatus(b.id, 'completed')} className="min-h-11 rounded-full bg-primary-700 px-4 py-2 text-xs font-bold text-white hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50">Complete service</button>
            )}
            {canReschedule && (
              <button
                onClick={() => {
                  if (showReschedule) { setNewDate(''); setNewSlot(''); setAvailableSlots([]); }
                  setShowReschedule((v) => !v);
                }}
                className="min-h-11 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {showReschedule ? 'Cancel' : 'Reschedule'}
              </button>
            )}
          </div>
        )}
      </div>
      {completionBlocked && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          Upload at least one patient report from the Reports tab before completing this package booking.
        </p>
      )}
      {showReschedule && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 border border-slate-200 space-y-3">
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">New date</span>
            <input type="date" value={newDate} min={new Date().toISOString().slice(0,10)} onChange={e => setNewDate(e.target.value)} className="h-input rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Available slots</span>
            {!newDate ? (
              <p className="text-xs text-slate-400">Select a date to see available slots.</p>
            ) : loadingSlots ? (
              <p className="text-xs text-slate-500">Loading slots…</p>
            ) : availableSlots.length === 0 ? (
              <p className="text-xs text-rose-600">No available slots on this date.</p>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {availableSlots.map(s => (
                  <button key={s} type="button" onClick={() => setNewSlot(s)} className={`rounded-lg py-1.5 text-xs font-bold transition-colors ${newSlot === s ? 'bg-primary-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-700 hover:border-primary-400 hover:text-primary-700'}`}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button disabled={rescheduling || !newDate || !newSlot} onClick={submitReschedule} className="rounded-full bg-primary-700 text-white px-4 py-2 text-xs font-bold disabled:opacity-50 hover:bg-primary-800">
            {rescheduling ? 'Saving…' : 'Confirm reschedule'}
          </button>
        </div>
      )}
    </div>
  );
}

// Category (nature of the service) → the facilities/modalities that can deliver it.
// The two dropdowns are PAIRED: picking a Category constrains Type to coherent
// values, so nonsensical combos can't be saved. Categories cover the full
// healthcare catalogue (WEB-006): consultations, general/lab/diagnostic tests,
// scans, surgery, packages, plus a free-form "Custom" for anything else.
const SERVICE_CATEGORIES = {
  'Consultation':    ['Clinic', 'Hospital', 'Video'],
  'General Test':    ['Clinic', 'Hospital', 'Diagnostic'],
  'Lab Test':        ['Diagnostic', 'Hospital', 'Home collection'],
  'Diagnostic Test': ['Diagnostic', 'Hospital'],
  'Scan':            ['Diagnostic', 'Hospital'],
  'Surgery':         ['Hospital'],
  'Health Package':  ['Clinic', 'Diagnostic', 'Hospital'],
  'Custom':          ['Clinic', 'Hospital', 'Diagnostic'],
};

// One-tap presets for the common catalogue (WEB-006). Clicking a chip prefills
// the form's name/category/type/duration; the provider just sets a price.
const SERVICE_PRESETS = [
  { group: 'General Tests',    category: 'General Test',    serviceType: 'Clinic',     duration: '15 min', items: ['Blood Pressure Check', 'Blood Sugar Test', 'BMI Assessment'] },
  { group: 'Lab Tests',        category: 'Lab Test',        serviceType: 'Diagnostic', duration: '20 min', items: ['CBC', 'Thyroid Profile', 'Lipid Profile', 'Urine Analysis'] },
  { group: 'Diagnostic Tests', category: 'Diagnostic Test', serviceType: 'Diagnostic', duration: '30 min', items: ['ECG', 'X-Ray', 'Ultrasound'] },
  { group: 'Scans',            category: 'Scan',            serviceType: 'Diagnostic', duration: '45 min', items: ['MRI', 'CT Scan'] },
];

const DEFAULT_SERVICE_FORM = { name: '', category: 'Consultation', customCategory: '', serviceType: 'Clinic', price: '', duration: '30 min', preparation: '' };

function ServicesPanel({ services, reload, showToast }) {
  const [form, setForm] = useState(DEFAULT_SERVICE_FORM);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const confirm = useConfirm();
  const typeOptions = SERVICE_CATEGORIES[form.category] || [];

  const onCategory = (category) => {
    const types = SERVICE_CATEGORIES[category] || [];
    setForm((f) => ({ ...f, category, serviceType: types.includes(f.serviceType) ? f.serviceType : (types[0] || '') }));
  };

  const applyPreset = (preset, name) => {
    const types = SERVICE_CATEGORIES[preset.category] || [];
    setForm((f) => ({ ...f, name, category: preset.category, serviceType: types.includes(preset.serviceType) ? preset.serviceType : (types[0] || ''), duration: preset.duration }));
  };

  const startEdit = (s) => {
    setEditingId(s.id);
    // A stored category outside the fixed catalogue is a provider-typed custom
    // one — select "Custom" and prefill the text box with it.
    const isCatalogue = Object.prototype.hasOwnProperty.call(SERVICE_CATEGORIES, s.category);
    const category = isCatalogue ? (s.category || 'Consultation') : 'Custom';
    const types = SERVICE_CATEGORIES[category] || [];
    setForm({ name: s.name || '', category, customCategory: isCatalogue ? '' : (s.category || ''), serviceType: types.includes(s.serviceType) ? s.serviceType : (types[0] || ''), price: s.price ?? '', duration: s.duration || '30 min', preparation: s.preparation || '' });
  };

  const cancelEdit = () => { setEditingId(null); setForm(DEFAULT_SERVICE_FORM); };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return showToast('Service name required', 'error');
    // "Custom" is a form affordance, not a category — what gets stored is the
    // provider-typed name.
    const category = form.category === 'Custom' ? form.customCategory.trim() : form.category;
    if (form.category === 'Custom' && category.length < 2) return showToast('Type your custom category name (min 2 characters).', 'error');
    const body = { name: form.name, category, serviceType: form.serviceType, duration: form.duration, preparation: form.preparation, price: Number(form.price) || 0 };
    setAdding(true);
    try {
      if (editingId) {
        await api.updateProviderService(editingId, body);
        showToast('Service updated.');
        setEditingId(null);
      } else {
        await api.addProviderService(body);
        showToast('Service added.');
      }
      setForm(DEFAULT_SERVICE_FORM);
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setAdding(false); }
  };

  const toggleVisible = async (s) => {
    setBusyId(s.id);
    try {
      await api.updateProviderService(s.id, { active: s.active === false });
      showToast(s.active === false ? 'Service is now live.' : 'Service hidden from patients.');
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusyId(null); }
  };

  const deleteService = async (s) => {
    if (!(await confirm({ title: 'Delete service?', message: `"${s.name}" will be removed from your storefront.`, confirmText: 'Delete', tone: 'danger' }))) return;
    setBusyId(s.id);
    try {
      await api.deleteProviderService(s.id);
      showToast('Service deleted.');
      if (editingId === s.id) cancelEdit();
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusyId(null); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card title="Your services">
        {services.length === 0 && <Empty msg="No services yet — add one on the right, or tap a quick-add test." />}
        <div className="space-y-3">
          {services.map(s => (
            <div key={s.id} className={`rounded-2xl border p-4 transition-colors ${s.active === false ? 'border-slate-200 bg-slate-50' : 'border-slate-200'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-slate-900">{s.name}</h3>
                    {s.active === false && <span className="rounded-full bg-slate-200 text-slate-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">Hidden</span>}
                  </div>
                  <p className="text-sm text-slate-500">{s.category} · {s.serviceType} · {s.duration}</p>
                  {s.preparation && <p className="text-xs text-slate-400 mt-1">Prep: {s.preparation}</p>}
                  <p className="text-[11px] text-slate-400 mt-1">{(s.availability || []).length} slot{(s.availability || []).length === 1 ? '' : 's'}/day</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="font-semibold text-slate-900">₹{s.price || 0}</span>
                  <span className="inline-flex items-center gap-1.5" title={s.active === false ? 'Hidden from patients' : 'Live'}>
                    <Switch
                      size="sm"
                      checked={s.active !== false}
                      disabled={busyId === s.id}
                      onChange={() => toggleVisible(s)}
                      label={s.active === false ? 'Make service live' : 'Hide service'}
                    />
                    <span className={`text-[11px] font-bold ${s.active === false ? 'text-slate-400' : 'text-emerald-600'}`}>{s.active === false ? 'Hidden' : 'Live'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(s)}
                    className="rounded-full border border-primary-200 text-primary-700 px-3 py-1.5 text-[11px] font-bold hover:bg-primary-50 press"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteService(s)}
                    disabled={busyId === s.id}
                    className="rounded-full border border-rose-200 text-rose-700 px-3 py-1.5 text-[11px] font-bold hover:bg-rose-50 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title={editingId ? 'Edit service' : 'Add service'}>
        {!editingId && (
          <div className="mb-4 rounded-2xl border border-primary-100 bg-primary-50/40 p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-primary-700 mb-2">Quick add</div>
            <div className="space-y-2.5">
              {SERVICE_PRESETS.map((p) => (
                <div key={p.group}>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{p.group}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.items.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => applyPreset(p, name)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${form.name === name ? 'border-primary-500 bg-primary-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-primary-300 hover:text-primary-700'}`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          <Field label="Service name"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="h-input" placeholder="e.g. Cardiology consult" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><select value={form.category} onChange={e => onCategory(e.target.value)} className="h-input">{Object.keys(SERVICE_CATEGORIES).map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
            <Field label="Type"><select value={form.serviceType} onChange={e => setForm({ ...form, serviceType: e.target.value })} className="h-input">{typeOptions.map((t) => <option key={t} value={t}>{t}</option>)}</select></Field>
          </div>
          {form.category === 'Custom' && (
            <Field label="Custom category name">
              <input value={form.customCategory} onChange={e => setForm({ ...form, customCategory: e.target.value })} maxLength={100} className="h-input" placeholder="e.g. Physiotherapy" />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price (₹)"><input type="number" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} className="h-input" placeholder="0" /></Field>
            <Field label="Duration"><input value={form.duration} onChange={e => setForm({ ...form, duration: e.target.value })} className="h-input" placeholder="30 min" /></Field>
          </div>
          <Field label="Preparation"><input value={form.preparation} onChange={e => setForm({ ...form, preparation: e.target.value })} className="h-input" placeholder="Fast 8 hours, etc." /></Field>
          <div className="flex gap-2">
            {editingId && <button type="button" onClick={cancelEdit} className="rounded-full border border-slate-200 px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>}
            <button disabled={adding} className="h-primary-btn flex-1 px-6 py-3 disabled:opacity-50">{adding ? 'Saving…' : (editingId ? 'Save changes' : 'Add service')}</button>
          </div>
        </form>
      </Card>
    </div>
  );
}

const BLANK_DOCTOR = { name: '', specialty: '', experience: '', fee: '', nmcRegistration: '', email: '', revenueSharePercent: 0, bio: '', photo: '', consultationMinutes: 30, availabilityWindows: [] };

function DoctorsPanel({ showToast }) {
  const [doctors, setDoctors] = useState([]);
  const [form, setForm] = useState(BLANK_DOCTOR);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const confirm = useConfirm();
  const [invited, setInvited] = useState(null);

  const load = () => api.getProviderDoctors().then((d) => setDoctors(Array.isArray(d) ? d : [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const startEdit = (d) => {
    setEditingId(d.id);
    setForm({ name: d.name || '', specialty: d.specialty || '', experience: d.experience || '', fee: d.fee ?? '', nmcRegistration: d.nmcRegistration || '', email: d.email || '', revenueSharePercent: d.revenueSharePercent ?? 0, bio: d.bio || '', photo: d.photo || '', consultationMinutes: d.consultationMinutes || 30, availabilityWindows: Array.isArray(d.availabilityWindows) ? d.availabilityWindows : [] });
  };
  const resetForm = () => { setEditingId(null); setForm(BLANK_DOCTOR); };

  // Doctor avatar upload — stores the file via the media endpoint (kind=doctor,
  // which does NOT pollute the storefront gallery) and keeps the returned URL on
  // the form so it's saved with the doctor on submit.
  const uploadPhoto = async (file) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return showToast('Image too large (max 25 MB).', 'error');
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', 'doctor');
      const res = await api.uploadProviderMedia(fd);
      const url = res?.asset?.url;
      if (!url) throw new Error('Upload failed.');
      setForm((f) => ({ ...f, photo: url }));
      showToast('Photo uploaded.');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setUploadingPhoto(false); }
  };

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
        photo: form.photo || undefined,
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
                <p className="mt-2 text-xs text-amber-700">{invited.emailed ? '✓ Also emailed to the doctor.' : <><FilledIcon name="exclamation-circle" className="inline w-3.5 h-3.5 -mt-0.5 mr-1" />Email not configured — share this securely.</>}</p>
              </div>
              <button onClick={() => setInvited(null)} className="shrink-0 text-amber-700 hover:text-amber-900 text-sm font-bold">Dismiss</button>
            </div>
          </div>
        )}
        {doctors.length === 0 && <Empty msg="No doctors yet — add one on the right." />}
        <div className="space-y-3">
          {doctors.map(d => (
            <div key={d.id} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex gap-3 min-w-0">
                  {d.photo ? (
                    <img src={d.photo} alt={d.name} className="h-12 w-12 shrink-0 rounded-full object-cover border border-slate-200" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700 font-bold">{d.name?.[0] || 'D'}</div>
                  )}
                  <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900">
                    {d.name}
                    {d.userId && <span className="ml-2 rounded-full bg-emerald-500/15 text-emerald-700 px-2 py-0.5 text-[10px] font-bold uppercase">login active</span>}
                  </h3>
                  <p className="text-sm text-slate-500">{[d.specialty, d.experience, d.fee ? `₹${d.fee}` : null].filter(Boolean).join(' · ') || '—'}</p>
                  <p className="text-xs text-slate-400 mt-1">Revenue share: <span className="font-bold text-slate-600">{d.revenueSharePercent || 0}%</span>{d.consultationMinutes ? ` · ${d.consultationMinutes}-min × ${(d.dailySlots || generateDoctorSlots(d)).length} slots/day` : ' · no availability set'}{d.email ? ` · ${d.email}` : ''}</p>
                  </div>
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
          {/* Profile photo (WEB-001/002) — first field; shown on the dashboard list + patient storefront. */}
          <Field label="Profile photo">
            <div className="flex items-center gap-3">
              {form.photo ? (
                <img src={form.photo} alt="Doctor" className="h-14 w-14 rounded-full object-cover border border-slate-200" />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400 font-bold">{form.name?.[0] || 'D'}</div>
              )}
              <div className="flex items-center gap-2">
                <label className={`rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${uploadingPhoto ? 'bg-slate-100 text-slate-400 cursor-wait' : 'bg-primary-700 text-white hover:bg-primary-800'}`}>
                  {uploadingPhoto ? 'Uploading…' : (form.photo ? 'Change photo' : 'Upload photo')}
                  <input type="file" accept="image/*" className="hidden" disabled={uploadingPhoto} onChange={(e) => uploadPhoto(e.target.files?.[0])} />
                </label>
                {form.photo && <button type="button" onClick={() => setForm((f) => ({ ...f, photo: '' }))} className="text-xs font-bold text-rose-600 hover:underline">Remove</button>}
              </div>
            </div>
          </Field>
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

const BLANK_PACKAGE = { name: '', description: '', serviceIds: [], price: '', image: '', slots: [], advanceDays: 0, dailyCapacity: 0, validFrom: '', validTo: '' };

function PackagesPanel({ services, showToast }) {
  const [pkgs, setPkgs] = useState([]);
  const [form, setForm] = useState(BLANK_PACKAGE);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [slotEditor, setSlotEditor] = useState(false);
  const confirm = useConfirm();
  // ENH-4 — package bookable slots are picked from Hospitra's master templates.
  const [templates, setTemplates] = useState([]);
  const packageGrid = gridForScope(templates, 'packages');

  const load = () => {
    api.getProviderPackages().then((d) => setPkgs(Array.isArray(d) ? d : [])).catch(() => {});
  };
  useEffect(() => { load(); api.getSlotTemplates().then((d) => setTemplates(Array.isArray(d) ? d : [])).catch(() => {}); }, []);

  const toggleService = (sid) => setForm((f) => ({ ...f, serviceIds: f.serviceIds.includes(sid) ? f.serviceIds.filter((x) => x !== sid) : [...f.serviceIds, sid] }));
  const toggleSlot = (label) => setForm((f) => ({ ...f, slots: f.slots.includes(label) ? f.slots.filter((x) => x !== label) : [...f.slots, label] }));
  const startEdit = (p) => { setEditingId(p.id); setForm({ name: p.name || '', description: p.description || '', serviceIds: p.serviceIds || [], price: p.price ?? '', image: p.image || '', slots: Array.isArray(p.slots) ? p.slots : [], advanceDays: p.advanceDays ?? 0, dailyCapacity: p.dailyCapacity ?? 0, validFrom: p.validFrom || '', validTo: p.validTo || '' }); };
  const resetForm = () => { setEditingId(null); setForm(BLANK_PACKAGE); setSlotEditor(false); };

  const uploadImage = async (file) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return showToast('Image too large (max 25 MB).', 'error');
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', 'package');
      const res = await api.uploadProviderMedia(fd);
      const url = res?.asset?.url;
      if (!url) throw new Error('Upload failed.');
      setForm((f) => ({ ...f, image: url }));
      showToast('Image uploaded.');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setUploadingImg(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return showToast('Package name required', 'error');
    if (form.serviceIds.length === 0) return showToast('Select at least one service', 'error');
    if (form.validFrom && form.validTo && form.validFrom > form.validTo) return showToast('Valid-from date must be before valid-to.', 'error');
    setBusy(true);
    try {
      const body = {
        name: form.name, description: form.description, serviceIds: form.serviceIds,
        price: Number(form.price) || 0,
        image: form.image || null, slots: form.slots,
        advanceDays: Number(form.advanceDays) || 0, dailyCapacity: Number(form.dailyCapacity) || 0,
        validFrom: form.validFrom || null, validTo: form.validTo || null,
      };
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
            <div key={p.id} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex gap-3 min-w-0">
                  {p.image && <img src={p.image} alt={p.name} className="h-14 w-14 shrink-0 rounded-xl object-cover border border-slate-200" />}
                  <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900">
                    {p.name}
                    {!p.active && <span className="ml-2 rounded-full bg-slate-100 text-slate-500 px-2 py-0.5 text-[10px] font-bold uppercase">inactive</span>}
                  </h3>
                  <p className="text-sm text-slate-500">{(p.serviceIds || []).map(serviceName).join(', ')}</p>
                  {p.description && <p className="text-xs text-slate-400 mt-1">{p.description}</p>}
                  <p className="text-[11px] text-slate-400 mt-1">
                    {(p.slots || []).length ? `${p.slots.length} slot${p.slots.length === 1 ? '' : 's'}/day` : 'storefront slots'}
                    {p.advanceDays ? ` · ${p.advanceDays}d notice` : ''}
                    {p.dailyCapacity ? ` · cap ${p.dailyCapacity}/day` : ''}
                    {(p.validFrom || p.validTo) ? ` · ${p.validFrom || '…'}→${p.validTo || '…'}` : ''}
                  </p>
                  </div>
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

          {/* Package cover image */}
          <Field label="Cover image">
            <div className="flex items-center gap-3">
              {form.image ? (
                <img src={form.image} alt="Package" className="h-14 w-14 rounded-xl object-cover border border-slate-200" />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-slate-400"><FilledIcon name="box" className="h-6 w-6" /></div>
              )}
              <div className="flex items-center gap-2">
                <label className={`rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${uploadingImg ? 'bg-slate-100 text-slate-400 cursor-wait' : 'bg-primary-700 text-white hover:bg-primary-800'}`}>
                  {uploadingImg ? 'Uploading…' : (form.image ? 'Change image' : 'Upload image')}
                  <input type="file" accept="image/*" className="hidden" disabled={uploadingImg} onChange={(e) => uploadImage(e.target.files?.[0])} />
                </label>
                {form.image && <button type="button" onClick={() => setForm((f) => ({ ...f, image: '' }))} className="text-xs font-bold text-rose-600 hover:underline">Remove</button>}
              </div>
            </div>
          </Field>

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
          <Field label="Bundle price (₹)"><input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="h-input" placeholder="1499" /></Field>

          {/* Availability windows + booking rules */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Availability & booking rules</span>
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Bookable slots</span>
                <button type="button" onClick={() => setSlotEditor((v) => !v)} className="text-xs font-bold text-primary-700 hover:text-primary-800">{slotEditor ? 'Done' : `Edit (${form.slots.length})`}</button>
              </div>
              {form.slots.length > 0 && !slotEditor && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {form.slots.slice(0, 10).map((s) => <span key={s} className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">{s}</span>)}
                </div>
              )}
              {form.slots.length === 0 && !slotEditor && <p className="mt-1 text-[11px] text-slate-400">No package slots — falls back to storefront availability.</p>}
              {slotEditor && (
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {packageGrid.map((label) => {
                    const on = form.slots.includes(label);
                    return <button key={label} type="button" onClick={() => toggleSlot(label)} className={`rounded-lg py-1.5 text-[11px] font-bold transition-colors ${on ? 'bg-primary-600 text-white' : 'border border-slate-200 text-slate-600 hover:border-primary-300'}`}>{label}</button>;
                  })}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Advance notice (days)"><input type="number" min={0} value={form.advanceDays} onChange={(e) => setForm({ ...form, advanceDays: e.target.value })} className="h-input" placeholder="0" /></Field>
              <Field label="Daily capacity"><input type="number" min={0} value={form.dailyCapacity} onChange={(e) => setForm({ ...form, dailyCapacity: e.target.value })} className="h-input" placeholder="0 = ∞" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Bookable from"><input type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} className="h-input" /></Field>
              <Field label="Bookable until"><input type="date" value={form.validTo} onChange={(e) => setForm({ ...form, validTo: e.target.value })} className="h-input" /></Field>
            </div>
          </div>

          <div className="flex gap-2">
            {editingId && <button type="button" onClick={resetForm} className="rounded-full border border-slate-200 px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>}
            <button disabled={busy} className="h-primary-btn w-full px-6 py-3 disabled:opacity-50">{busy ? 'Saving…' : (editingId ? 'Save changes' : 'Create package')}</button>
          </div>
        </form>
      </Card>
    </div>
  );
}

// Candidate booking times for the slot picker — every 30 min, 06:00–21:00.
// Labels are "HH:MM AM/PM" so they pass the server's SLOT_REGEX directly.
const SLOT_GRID = (() => {
  const out = [];
  for (let m = 6 * 60; m <= 21 * 60; m += 30) out.push(minutesToLabel(m));
  return out;
})();

// Sort key: chronological for "09:00 AM" labels; non-time labels sink to the end.
const slotToMinutes = (l) => labelToMinutes(l) ?? 1e9;

// ENH-4 — the master slot grid for a given scope, sourced from active Super
// Admin slot templates. Providers manage availability against THESE times
// (Hospitra creates → provider toggles). Falls back to the built-in 30-min grid
// only when Hospitra hasn't published any templates yet, so provider tooling
// never goes empty and existing storefronts keep working.
function gridForScope(templates, scope) {
  const fromTemplates = (templates || [])
    .filter((t) => t.active !== false && (!Array.isArray(t.appliesTo) || t.appliesTo.includes(scope)))
    .flatMap((t) => t.slots || []);
  const unique = [...new Set(fromTemplates)].sort((a, b) => slotToMinutes(a) - slotToMinutes(b));
  return unique.length ? unique : SLOT_GRID;
}
// One-tap presets the provider can drop onto a service — minute RANGES over
// the published grid (not fixed labels), so they adapt to whatever times
// Hospitra's templates generate instead of silently missing off-grid labels.
const SLOT_PRESETS = {
  'Morning (9–12)':  [9 * 60, 12 * 60],
  'Afternoon (2–5)': [14 * 60, 17 * 60],
  'Full day (9–5)':  [9 * 60, 17 * 60],
};

function AvailabilityPanel({ services, provider, reload, showToast }) {
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState([]); // ordered slot labels
  const [saving, setSaving] = useState(false);
  // ENH-4 — master slot times published by Super Admin (Hospitra). Providers can
  // only switch these on/off; they don't invent new slot structures.
  const [templates, setTemplates] = useState([]);
  useEffect(() => { api.getSlotTemplates().then((d) => setTemplates(Array.isArray(d) ? d : [])).catch(() => {}); }, []);
  // Diagnostic centres get the 'diagnostics' template scope; everyone else
  // manages service slots against the 'services' scope.
  const grid = gridForScope(templates, provider?.type === 'diagnostic' ? 'diagnostics' : 'services');
  const usingTemplates = grid !== SLOT_GRID;

  const open = (s) => { setEditing(s); setSelected([...(s.availability || [])]); };
  const toggle = (label) => setSelected((cur) => cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label]);
  // Presets select the published grid's times within a range — providers can't
  // introduce slots outside the master grid (ENH-4), and presets keep working
  // whatever times the grid actually contains.
  const applyPreset = ([startMin, endMin]) => setSelected((cur) => [
    ...new Set([...cur, ...grid.filter((l) => { const m = labelToMinutes(l); return m != null && m >= startMin && m < endMin; })]),
  ]);
  const clearAll = () => setSelected([]);

  // Sort by clock time for a tidy save (legacy non-time labels sink to the end).
  const orderedForSave = () => [...selected].sort((a, b) => slotToMinutes(a) - slotToMinutes(b));

  const save = async () => {
    if (selected.length === 0) return showToast('Pick at least one slot.', 'error');
    setSaving(true);
    try {
      await api.updateServiceAvailability(editing.id, { slots: orderedForSave() });
      showToast('Availability updated.');
      setEditing(null);
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
    <Card title="Availability per service">
      <p className="text-sm text-slate-500 mb-4">Each service has its own bookable time slots. Patients only ever see the times you switch on here.</p>
      {services.length === 0 && <Empty msg="Add a service first." />}
      <div className="space-y-3">
        {services.map(s => (
          <div key={s.id} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-slate-900">{s.name}</h3>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(s.availability || []).slice(0, 10).map(x => (
                    <span key={x} className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">{x}</span>
                  ))}
                  {(s.availability || []).length > 10 && <span className="text-xs text-slate-400 self-center">+{(s.availability || []).length - 10} more</span>}
                  {(s.availability || []).length === 0 && <span className="text-xs text-slate-400">No slots set</span>}
                </div>
              </div>
              <button onClick={() => open(s)} className="shrink-0 rounded-full border border-slate-200 hover:bg-slate-50 px-4 py-1.5 text-xs font-bold text-slate-700">Edit slots</button>
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {editing && (
          <div className="fixed inset-0 z-[70] bg-slate-900/50 flex items-center justify-center p-4 sm:p-6" onClick={() => setEditing(null)}>
            <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }} className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <h3 className="text-xl font-bold text-slate-900">Slots for {editing.name}</h3>
              <p className="mt-1 text-sm text-slate-500">Tap a time to switch it on or off. <span className="font-semibold text-slate-700">{selected.length}</span> selected.</p>
              {usingTemplates && <p className="mt-1 text-xs font-semibold text-primary-700">These times come from Hospitra's master slot templates.</p>}

              <div className="mt-4 flex flex-wrap gap-2">
                {Object.entries(SLOT_PRESETS).map(([label, range]) => (
                  <button key={label} type="button" onClick={() => applyPreset(range)} className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary-700 hover:bg-primary-100">+ {label}</button>
                ))}
                <button type="button" onClick={clearAll} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-50">Clear all</button>
              </div>

              <div className="mt-4 grid grid-cols-3 sm:grid-cols-4 gap-2">
                {grid.map((label) => {
                  const on = selected.includes(label);
                  return (
                    <button key={label} type="button" onClick={() => toggle(label)} className={`rounded-xl py-2 text-xs font-bold transition-colors ${on ? 'bg-primary-600 text-white shadow-sm shadow-primary-200' : 'border border-slate-200 bg-white text-slate-600 hover:border-primary-300 hover:text-primary-700'}`}>
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Any legacy/custom slots not on the master grid stay editable. */}
              {selected.some((s) => !grid.includes(s)) && (
                <div className="mt-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Other slots</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.filter((s) => !grid.includes(s)).map((s) => (
                      <button key={s} type="button" onClick={() => toggle(s)} className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700 hover:bg-amber-100">{s} ×</button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 flex gap-2 justify-end">
                <button onClick={() => setEditing(null)} className="h-outline-btn px-5 py-2.5">Cancel</button>
                <button onClick={save} disabled={saving} className="h-primary-btn px-5 py-2.5 disabled:opacity-50">{saving ? 'Saving…' : 'Save slots'}</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Card>

    <BlockedSlotsCard provider={provider} reload={reload} showToast={showToast} grid={grid} />
    </div>
  );
}

// Provider manually takes dates/times/slots off the market.
// Modes: "Full day" — block every slot on a date.
//        "After time" — block all slots from the chosen time onward.
//        "Specific slot" — block one slot.
function BlockedSlotsCard({ provider, reload, showToast, grid = SLOT_GRID }) {
  const [mode, setMode] = useState('specific'); // 'full' | 'after' | 'specific'
  const [date, setDate] = useState('');
  const [afterTime, setAfterTime] = useState(grid[6] || grid[0] || '09:00 AM');
  const [slot, setSlot] = useState(grid[6] || grid[0] || '09:00 AM');
  const [doctorId, setDoctorId] = useState('');
  const [busy, setBusy] = useState(false);

  // `grid` starts as the built-in fallback and switches to Hospitra's master
  // templates once api.getSlotTemplates() resolves upstream. Re-align the two
  // selects onto the live grid so we never submit a slot the grid doesn't hold
  // (stale fallback block, or "After a time" with indexOf === -1 → no targets).
  const gridKey = grid.join('|');
  useEffect(() => {
    const fallback = grid[6] || grid[0] || '09:00 AM';
    setAfterTime((cur) => (grid.includes(cur) ? cur : fallback));
    setSlot((cur) => (grid.includes(cur) ? cur : fallback));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridKey]);
  const doctors = provider?.doctors || [];
  const blocked = provider?.blockedSlots || [];
  const docName = (idv) => doctors.find((d) => d.id === idv)?.name || 'Any doctor';

  const slotsToBlock = () => {
    if (mode === 'full') return grid;
    if (mode === 'after') {
      const idx = grid.indexOf(afterTime);
      return idx === -1 ? [] : grid.slice(idx);
    }
    return [slot];
  };

  const block = async () => {
    if (!date) return showToast('Pick a date to block.', 'error');
    const targets = slotsToBlock();
    if (targets.length === 0) return showToast('No slots to block.', 'error');
    setBusy(true);
    try {
      await api.blockSlot({ date, slots: targets, doctorId: doctorId || null });
      showToast(targets.length === 1 ? 'Slot blocked.' : `${targets.length} slots blocked.`);
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const unblock = async (b) => {
    try { await api.unblockSlot({ date: b.date, slot: b.slot, doctorId: b.doctorId || null }); showToast('Slot unblocked.'); await reload(); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const unblockAll = async (dateVal) => {
    if (!blocked.some((b) => b.date === dateVal)) return;
    setBusy(true);
    try {
      await api.unblockSlot({ date: dateVal, allForDate: true });
      showToast(`All slots on ${dateVal} unblocked.`);
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  // Group blocked slots by date for nicer display
  const blockedByDate = blocked.slice().sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot)).reduce((acc, b) => {
    if (!acc[b.date]) acc[b.date] = [];
    acc[b.date].push(b);
    return acc;
  }, {});

  const MODE_LABELS = { specific: 'Specific slot', after: 'After a time', full: 'Full day' };

  return (
    <Card title="Slot blocking">
      <p className="text-sm text-slate-500 mb-4">Block date(s) or time(s) so patients cannot book them — for holidays, equipment downtime, or half-day unavailability.</p>

      {/* Mode selector */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {Object.entries(MODE_LABELS).map(([key, label]) => (
          <button key={key} type="button" onClick={() => setMode(key)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold border transition-colors ${mode === key ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] items-end">
        <Field label="Date">
          <input type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} className="h-input" />
        </Field>

        {mode === 'specific' && (
          <Field label="Time slot">
            <select value={slot} onChange={(e) => setSlot(e.target.value)} className="h-input">
              {grid.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        )}

        {mode === 'after' && (
          <Field label="Block from (inclusive)">
            <select value={afterTime} onChange={(e) => setAfterTime(e.target.value)} className="h-input">
              {grid.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        )}

        {mode === 'full' && (
          <Field label="Coverage">
            <div className="h-input flex items-center rounded-xl border border-amber-200 bg-amber-50 px-3 gap-2">
              <svg className="h-4 w-4 shrink-0 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <span className="text-sm font-medium text-amber-700">All {grid.length} slots</span>
            </div>
          </Field>
        )}

        <Field label="Doctor (optional)">
          <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="h-input">
            <option value="">Whole storefront</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>

        <button type="button" onClick={block} disabled={busy} className="h-primary-btn px-5 py-3 disabled:opacity-50">
          {busy ? 'Blocking…' : mode === 'full' ? 'Block full day' : mode === 'after' ? 'Block from time' : 'Block slot'}
        </button>
      </div>

      {/* Blocked slots grouped by date */}
      <div className="mt-6 space-y-4">
        {Object.keys(blockedByDate).length === 0 && <p className="text-xs text-slate-400">No blocked slots.</p>}
        {Object.entries(blockedByDate).map(([d, slots]) => (
          <div key={d}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-slate-700">{d}</span>
              <button onClick={() => unblockAll(d)} disabled={busy} className="rounded-full border border-rose-200 text-rose-700 px-3 py-1 text-[10px] font-bold hover:bg-rose-50 disabled:opacity-50">
                Unblock all ({slots.length})
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {slots.map((b, i) => (
                <div key={`${b.date}-${b.slot}-${b.doctorId || 'all'}-${i}`} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs">
                  <span className="font-semibold text-slate-800">{b.slot}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500">{docName(b.doctorId)}</span>
                  <button onClick={() => unblock(b)} className="ml-1 text-rose-500 hover:text-rose-700 font-bold leading-none" title="Unblock">×</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

// Business reporting (Booking / Revenue / Doctor-wise / Service-wise), computed
// from the dashboard's existing booking + service + doctor data. Revenue counts
// only confirmed + completed bookings (matches the settlement basis).
function InsightsPanel({ bookings, services, provider }) {
  const EARNED = new Set(['confirmed', 'completed']);
  const doctors = provider?.doctors || [];
  const serviceName = (sid) => services.find((s) => s.id === sid)?.name || (sid ? 'Other service' : 'Package / unit');
  const doctorName = (did) => doctors.find((d) => d.id === did)?.name || (did ? 'Other' : 'No doctor');

  const STATUSES = ['pending', 'confirmed', 'completed', 'rejected', 'cancelled'];
  const byStatus = STATUSES.map((s) => ({ status: s, count: bookings.filter((b) => b.status === s).length }));
  const revenue = bookings.filter((b) => EARNED.has(b.status)).reduce((sum, b) => sum + (b.amount || 0), 0);
  const collected = bookings.filter((b) => b.status === 'completed').reduce((sum, b) => sum + (b.amount || 0), 0);
  const month = new Date().toISOString().slice(0, 7);
  const revenueThisMonth = bookings.filter((b) => EARNED.has(b.status) && (b.date || '').slice(0, 7) === month).reduce((sum, b) => sum + (b.amount || 0), 0);

  // Group helper → [{ key, label, count, revenue }] sorted by revenue desc.
  const groupBy = (keyFn, labelFn) => {
    const map = new Map();
    for (const b of bookings) {
      const k = keyFn(b) || '—';
      const cur = map.get(k) || { key: k, label: labelFn(keyFn(b)), count: 0, revenue: 0 };
      cur.count += 1;
      if (EARNED.has(b.status)) cur.revenue += (b.amount || 0);
      map.set(k, cur);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue || b.count - a.count);
  };
  const byDoctor = groupBy((b) => b.doctorId, doctorName);
  const byService = groupBy((b) => b.serviceId, serviceName);
  const maxCount = Math.max(1, ...byStatus.map((s) => s.count));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Stat label="Total bookings" value={bookings.length} icon="box" tone="violet" />
        <Stat label="Revenue (₹)" value={revenue.toLocaleString('en-IN')} icon="trending" tone="emerald" />
        <Stat label="This month (₹)" value={revenueThisMonth.toLocaleString('en-IN')} icon="calendar" tone="sky" />
        <Stat label="Collected (₹)" value={collected.toLocaleString('en-IN')} icon="check" tone="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Booking report">
          {bookings.length === 0 ? <Empty msg="No bookings yet." /> : (
            <div className="space-y-2.5">
              {byStatus.map((s) => (
                <div key={s.status} className="flex items-center gap-3">
                  <span className="w-24 text-sm font-semibold capitalize text-slate-600">{s.status}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-primary-500" style={{ width: `${(s.count / maxCount) * 100}%` }} />
                  </div>
                  <span className="w-8 text-right text-sm font-bold text-slate-900">{s.count}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Revenue report">
          <div className="space-y-2 text-sm">
            <Row label="Confirmed + completed" value={`₹${revenue.toLocaleString('en-IN')}`} />
            <Row label="Collected (completed)" value={`₹${collected.toLocaleString('en-IN')}`} />
            <Row label="This month" value={`₹${revenueThisMonth.toLocaleString('en-IN')}`} />
            <Row label="Avg / earning booking" value={`₹${(() => { const n = bookings.filter((b) => EARNED.has(b.status)).length; return n ? Math.round(revenue / n).toLocaleString('en-IN') : 0; })()}`} />
          </div>
        </Card>

        <Card title="Doctor-wise report">
          {byDoctor.length === 0 ? <Empty msg="No bookings yet." /> : (
            <BreakdownTable rows={byDoctor} />
          )}
        </Card>

        <Card title="Service-wise report">
          {byService.length === 0 ? <Empty msg="No bookings yet." /> : (
            <BreakdownTable rows={byService} />
          )}
        </Card>
      </div>
    </div>
  );
}

function BreakdownTable({ rows }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 pb-1 border-b border-slate-100">
        <span>Name</span><span className="flex gap-6"><span>Bookings</span><span>Revenue</span></span>
      </div>
      {rows.map((r) => (
        <div key={r.key} className="flex items-center justify-between py-1.5 border-b last:border-0 border-slate-50">
          <span className="font-semibold text-slate-800 text-sm truncate pr-2">{r.label}</span>
          <span className="flex gap-6 text-sm shrink-0">
            <span className="w-16 text-right text-slate-600">{r.count}</span>
            <span className="w-20 text-right font-bold text-slate-900">₹{r.revenue.toLocaleString('en-IN')}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function ReportsPanel({ reports, bookings, reload, showToast }) {
  const confirm = useConfirm();
  const [form, setForm] = useState({ bookingId: '', title: '', summary: '', reportType: 'Lab Reports' });
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [fileUrl, setFileUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [replacingId, setReplacingId] = useState(null);
  const [sendingId, setSendingId] = useState(null);

  const selectedBooking = bookings.find(b => (b.bookingId || b.id) === form.bookingId);

  const uploadFile = async (file) => {
    if (!file) return;
    const fileErr = reportFileError(file);
    if (fileErr) return showToast(fileErr, 'error');
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.uploadProviderReportFile(fd);
      const storageKey = res?.storageKey;
      if (!storageKey) throw new Error('Upload failed.');
      setFileUrl(storageKey);
      setFileName(file.name);
      showToast('File uploaded.');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setUploadingFile(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title) return showToast('Title required', 'error');
    if (!fileUrl) return showToast('Upload a report file first.', 'error');
    setSubmitting(true);
    try {
      await api.uploadProviderReport({ ...form, storageKey: fileUrl || undefined });
      showToast('Report uploaded.');
      setForm({ bookingId: '', title: '', summary: '', reportType: 'Lab Reports' });
      setFileUrl(''); setFileName('');
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setSubmitting(false); }
  };

  const deleteReport = async (report) => {
    if (!(await confirm({ title: 'Delete report?', message: `"${report.title}" will be permanently deleted.`, confirmText: 'Delete', tone: 'danger' }))) return;
    setDeletingId(report.id);
    try {
      await api.deleteProviderReport(report.id);
      showToast('Report deleted.');
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setDeletingId(null); }
  };

  const replaceFile = async (reportId, file) => {
    const fileErr = reportFileError(file);
    if (fileErr) return showToast(fileErr, 'error');
    setReplacingId(reportId);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploadRes = await api.uploadProviderReportFile(fd);
      const storageKey = uploadRes?.storageKey;
      if (!storageKey) throw new Error('Upload failed.');
      await api.replaceProviderReportFile(reportId, storageKey);
      showToast('File replaced successfully.');
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setReplacingId(null); }
  };

  const sendReport = async (report) => {
    setSendingId(report.id);
    try {
      await api.sendProviderReport(report.id);
      showToast('Report sent to the patient.');
      await reload();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setSendingId(null); }
  };

  const bookingLabel = (b) => {
    const pt = b.patient || {};
    const name = pt.name || b.userName || 'Patient';
    const age = pt.age ? `${pt.age}Y` : '';
    const gender = pt.gender || '';
    const phone = pt.phone || '';
    const service = bookingServiceLabel(b);
    const date = b.date ? new Date(b.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
    return [name, [age, gender].filter(Boolean).join(' '), phone, b.bookingId, service, date].filter(Boolean).join(' | ');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <Card title="Uploaded reports">
        {reports.length === 0 && <Empty msg="No reports uploaded yet." />}
        <div className="space-y-3">
          {reports.map(r => (
            <div key={r.id} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900">{r.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{r.patientName || r.userName || 'Patient'} · {r.bookingId || '—'} · {r.reportType || 'Report'}</p>
                  {r.summary && <p className="mt-2 text-sm text-slate-600 line-clamp-2">{r.summary}</p>}
                  <p className="text-[10px] text-slate-400 mt-1">{r.uploadedAt ? new Date(r.uploadedAt).toLocaleDateString('en-IN') : ''}{r.sentAt ? ` · Sent ${new Date(r.sentAt).toLocaleDateString('en-IN')}` : ''}</p>
                </div>
                <div className="shrink-0 flex items-center gap-1.5 flex-wrap justify-end">
                  {r.hasFile && (
                    <button type="button" onClick={() => api.openReportFile(r.id, r.title).catch((e) => showToast(e.message, 'error'))} className="rounded-full bg-primary-600 text-white px-3 py-1.5 text-[11px] font-bold hover:bg-primary-700 transition-colors">View</button>
                  )}
                  {r.uploadedBy === 'patient' ? (
                    // Patient-owned document — providers can view but never modify it.
                    <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-3 py-1.5 text-[11px] font-bold">Patient upload</span>
                  ) : (
                    <>
                      <label className={`rounded-full border border-slate-200 bg-slate-50 text-slate-700 px-3 py-1.5 text-[11px] font-bold hover:bg-slate-100 cursor-pointer transition-colors ${replacingId === r.id ? 'opacity-50 pointer-events-none' : ''}`}>
                        {replacingId === r.id ? 'Uploading…' : r.hasFile ? 'Replace' : 'Upload'}
                        <input type="file" accept={REPORT_FILE_ACCEPT} className="hidden" disabled={!!replacingId} onChange={e => { const f = e.target.files?.[0]; if (f) replaceFile(r.id, f); e.target.value = ''; }} />
                      </label>
                      <button onClick={() => sendReport(r)} disabled={sendingId === r.id} className="rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 px-3 py-1.5 text-[11px] font-bold hover:bg-emerald-100 disabled:opacity-50 transition-colors">
                        {sendingId === r.id ? 'Sending…' : r.sentAt ? 'Resend' : 'Send to user'}
                      </button>
                      <button onClick={() => deleteReport(r)} disabled={deletingId === r.id} className="rounded-full border border-rose-100 bg-rose-50 text-rose-600 px-3 py-1.5 text-[11px] font-bold hover:bg-rose-100 disabled:opacity-50 transition-colors">
                        {deletingId === r.id ? '…' : 'Delete'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Upload report">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Booking">
            <select value={form.bookingId} onChange={e => setForm({ ...form, bookingId: e.target.value })} className="h-input">
              <option value="">Select patient booking…</option>
              {bookings.map(b => (
                <option key={b.id} value={b.bookingId || b.id}>{bookingLabel(b)}</option>
              ))}
            </select>
          </Field>

          {selectedBooking && (
            <div className="rounded-xl bg-primary-50 border border-primary-100 p-3 text-xs space-y-1">
              <div className="font-bold text-primary-800 text-[11px] uppercase tracking-wider mb-1.5">Patient Summary</div>
              {(() => {
                const pt = selectedBooking.patient || {};
                return (
                  <>
                    {(pt.name || selectedBooking.userName) && <div className="flex gap-2"><span className="text-primary-600 w-20">Name</span><span className="font-semibold text-slate-800">{pt.name || selectedBooking.userName}</span></div>}
                    {pt.age && <div className="flex gap-2"><span className="text-primary-600 w-20">Age</span><span className="font-semibold text-slate-800">{pt.age}Y</span></div>}
                    {pt.gender && <div className="flex gap-2"><span className="text-primary-600 w-20">Gender</span><span className="font-semibold text-slate-800">{pt.gender}</span></div>}
                    {pt.phone && <div className="flex gap-2"><span className="text-primary-600 w-20">Mobile</span><span className="font-semibold text-slate-800">{pt.phone}</span></div>}
                    <div className="flex gap-2"><span className="text-primary-600 w-20">Booking ID</span><span className="font-semibold text-slate-800">{selectedBooking.bookingId}</span></div>
                    <div className="flex gap-2"><span className="text-primary-600 w-20">Service</span><span className="font-semibold text-slate-800">{bookingServiceLabel(selectedBooking)}</span></div>
                    {selectedBooking.date && <div className="flex gap-2"><span className="text-primary-600 w-20">Date</span><span className="font-semibold text-slate-800">{selectedBooking.date}</span></div>}
                  </>
                );
              })()}
            </div>
          )}

          <Field label="Report type">
            <select value={form.reportType} onChange={e => setForm({ ...form, reportType: e.target.value })} className="h-input">
              {REPORT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Title"><input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="h-input" placeholder="e.g. Lipid profile report" /></Field>
          <Field label="Summary"><textarea value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} className="h-input min-h-[80px]" placeholder="Findings, recommendations, etc." /></Field>

          <Field label="Upload document">
            <label className={`block rounded-2xl border-2 border-dashed p-4 text-center cursor-pointer transition-colors ${uploadingFile ? 'border-amber-300 bg-amber-50' : fileUrl ? 'border-emerald-300 bg-emerald-50' : 'border-primary-200 hover:bg-primary-50/50'}`}>
              {uploadingFile ? (
                <p className="text-sm font-semibold text-amber-700">Uploading…</p>
              ) : fileUrl ? (
                <div>
                  <p className="text-sm font-semibold text-emerald-700">✓ {fileName}</p>
                  <button type="button" onClick={() => { setFileUrl(''); setFileName(''); }} className="mt-1 text-xs text-rose-600 font-bold hover:underline">Remove</button>
                </div>
              ) : (
                <>
                  <p className="text-sm font-semibold text-primary-800">Click to upload PDF or image</p>
                  <p className="text-xs text-slate-500 mt-1">PDF, JPG, PNG · max 10 MB</p>
                </>
              )}
              <input type="file" accept={REPORT_FILE_ACCEPT} className="hidden" disabled={uploadingFile} onChange={e => { const f = e.target.files?.[0]; if (f) uploadFile(f); }} />
            </label>
          </Field>

          <button disabled={submitting || uploadingFile} className="h-primary-btn w-full px-6 py-3 disabled:opacity-50">{submitting ? 'Uploading…' : 'Upload report'}</button>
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
          <Row label="Platform commission (10%)" value={summary.commission > 0 ? `-₹${summary.commission.toLocaleString('en-IN')}` : `₹${summary.commission.toLocaleString('en-IN')}`} />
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
    <section className="rounded-3xl bg-white/75 border border-white/60 ring-1 ring-slate-200/50 shadow-glass p-6">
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
    { key: 'icu',       label: 'ICU',       tone: 'bg-rose-500/15 text-rose-700',     hint: 'Intensive care beds' },
    { key: 'general',   label: 'General',   tone: 'bg-primary-400/15 text-primary-500',       hint: 'General ward beds' },
    { key: 'emergency', label: 'Emergency', tone: 'bg-amber-400/20 text-amber-800',   hint: 'Casualty / ER beds' },
  ];

  return (
    <Card title="Live bed availability">
      <p className="text-sm text-slate-500 mb-6">
        Keep these counts current — patients and SOS dispatch use them to triage. Emergency dispatches auto-decrement the emergency count when an admin acknowledges them.
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {BED_TYPES.map((t) => (
          <div key={t.key} className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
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
  pending_review: 'bg-amber-400/20 text-amber-800',
  verified:       'bg-emerald-500/15 text-emerald-700',
  rejected:       'bg-rose-500/15 text-rose-700',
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
    <div className="rounded-2xl border border-slate-200/60 bg-white/90 p-4 flex flex-wrap items-center gap-4">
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
