import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { userDashboard } from '../data/content';
import { FilledIcon } from '../components/ui/FilledIcon';
import { spring } from '../utils/motionTokens';
import { bookingServiceLabel } from '../lib/bookings';

const USER_NAV_ICONS = {
  'My Bookings':     'calendar',
  'Reminders':       'bell',
  'My Reports':      'document-text',
  'Family':          'users',
  'Disputes':        'exclamation-circle',
  'My Profile':      'user',
  'Notifications':   'bell',
  'Payment History': 'credit-card',
  'Privacy & data':  'shield-check',
};
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { SkeletonCard, EmptyState } from '../components/ui/Skeleton';
import RazorpayCheckout from '../components/payments/RazorpayCheckout';
import PolicyWallet from '../components/insurance/PolicyWallet';
import Toast from '../components/ui/Toast';
import { useConfirm } from '../components/ui/ConfirmDialog';
import ProfileHoverCard from '../components/ui/ProfileHoverCard';
import NavTooltip from '../components/ui/NavTooltip';
import { NO_RATING_LABEL } from '../lib/ratings';
import { REPORT_TYPES, REPORT_FILE_ACCEPT, reportFileError, normalizeReportType } from '../lib/uploads';
import PaymentSuccess from '../components/ui/PaymentSuccess';

export default function UserDashboard() {
  const { user, isLoading, dashboardPath, logout } = useAuth();
  // Context logout clears tokens + user state; api.logout() alone only hits the
  // server and leaves the session live in localStorage.
  const signOut = async () => { await logout(); navigate('/'); };
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [active, setActive] = useState('My Bookings');
  const [message, setMessage] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  // Hover-intent rail: opens after a short pause and closes with a grace
  // period so grazing the sidebar does not flap it (mis-hover prevention).
  const [railHover, setRailHover] = useState(false);
  const railTimer = useRef(null);
  const railEnter = () => { clearTimeout(railTimer.current); railTimer.current = setTimeout(() => setRailHover(true), 180); };
  const railLeave = () => { clearTimeout(railTimer.current); railTimer.current = setTimeout(() => setRailHover(false), 320); };
  useEffect(() => () => clearTimeout(railTimer.current), []);
  const railCollapsed = sidebarCollapsed && !railHover;

  const load = () => {
    api.getUserDashboard().then(setData).catch((error) => setMessage(error.message));
    api.getReminders().then(setReminders).catch(() => {});
  };

  useEffect(() => {
    if (isLoading) return;
    if (!user) navigate('/login?redirect=/user-dashboard');
    else if (!['patient', 'admin'].includes(user.role)) navigate(dashboardPath || '/');
    else load();
  }, [isLoading, user, navigate, dashboardPath]);

  const cancel = async (id) => {
    await api.cancelBooking(id);
    setMessage('Booking cancelled.');
    load();
  };

  // bookingId → documents the patient uploaded on it (one pass over reports).
  const documentsByBooking = useMemo(() => {
    const map = new Map();
    for (const r of data?.reports || []) {
      if (r.uploadedBy !== 'patient') continue;
      if (!map.has(r.bookingId)) map.set(r.bookingId, []);
      map.get(r.bookingId).push(r);
    }
    return map;
  }, [data?.reports]);

  return (
    <div className="flex h-screen w-full bg-gradient-to-br from-primary-50 via-slate-50 to-white overflow-hidden text-slate-900 font-sans fixed inset-0 z-50">
      {/* Sidebar */}
      <aside onMouseEnter={railEnter} onMouseLeave={railLeave} className={`hidden lg:flex ${railCollapsed ? 'w-[72px] overflow-visible h-full bg-gradient-to-b from-[#2d3876] to-[#1a235a] border-r border-white/10' : 'w-64 overflow-hidden bg-gradient-to-b from-[#2d3876] to-[#1a235a] border-r border-white/10 h-full'} shrink-0 text-primary-100/90 flex-col transition-all duration-300 relative z-50`}>
        {/* Logo + collapse toggle */}
        <div className={`flex items-center border-b ${railCollapsed ? 'border-white/10 flex-col gap-3 py-4 px-2' : 'border-primary-800 justify-between p-5'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <img src="/logo.jpeg" alt="Hospitra" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
            {!railCollapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold text-white">Hospitra</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-primary-200">User Dashboard</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed(v => !v)}
            className="shrink-0 rounded-lg p-1.5 hover:bg-slate-700 text-primary-100 hover:text-white transition-colors border border-transparent hover:border-slate-600"
            title={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              {railCollapsed
                ? <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                : <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />}
            </svg>
          </button>
        </div>

        {/* Nav */}
        <div className={`flex-1 ${railCollapsed ? 'py-3 space-y-2' : 'py-4 space-y-4'} overflow-y-auto overflow-x-hidden hide-scrollbar`}>
          <div className={railCollapsed ? 'px-1' : 'px-4'}>
            {!railCollapsed && <div className="mb-2 px-2 text-[10px] font-bold uppercase tracking-widest text-primary-200/70">Main menu</div>}
            <ul className="space-y-0.5">
              {userDashboard.map((item) => (
                <UserNavItem
                  key={item}
                  item={item}
                  isActive={active === item}
                  onClick={() => setActive(item)}
                  collapsed={railCollapsed}
                />
              ))}
            </ul>
          </div>
        </div>

        {/* Identity + logout */}
        <div className={`border-t ${railCollapsed ? 'border-white/10 p-3' : 'border-white/10 p-4'}`}>
          <div className={`flex items-center ${railCollapsed ? 'justify-center mb-2' : 'gap-3 px-2 mb-3'}`}>
            <ProfileHoverCard name={user?.name} subtitle={user?.email} roleLabel="Patient" onLogout={signOut}>
              <div tabIndex={0} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-violet-500 text-sm font-bold text-white shadow-sm">
                {user?.name?.charAt(0) || 'U'}
              </div>
            </ProfileHoverCard>
            {!railCollapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white">{user?.name || 'User'}</div>
              </div>
            )}
          </div>
          <button
            onClick={signOut}
            title={railCollapsed ? 'Log out' : undefined}
            className={`flex w-full items-center rounded-full text-sm font-medium transition-colors ${railCollapsed ? 'justify-center py-2 text-rose-400 hover:bg-white/10' : 'gap-3 px-2 py-2 text-primary-100 hover:bg-white/5 hover:text-white'}`}
          >
            <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            {!railCollapsed && 'Log out'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden p-8 lg:p-12">
        <header className="shrink-0 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-start gap-4">
            <button
              onClick={() => setSidebarCollapsed(v => !v)}
              className="lg:hidden mt-1 p-2 rounded-lg bg-white border border-slate-200 text-slate-600 shadow-sm"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-amber-600 mb-2 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600"></span>
                User Dashboard
              </div>
              <h1 className="font-serif text-4xl font-bold text-slate-900">My Hospitra</h1>
              <p className="mt-1 text-slate-500">{data?.profile?.name ? `Signed in as ${data.profile.name}` : 'Loading account activity…'}</p>
            </div>
          </div>
          <Link to="/services" className="press group inline-flex items-center gap-2 rounded-full bg-amber-400 hover:bg-amber-300 text-primary-900 px-6 py-3 text-sm font-bold shadow-lg shadow-amber-400/30 transition-colors">Book New Service <span className="nudge-x">→</span></Link>
        </header>

        {message && <div className="shrink-0 mb-6 rounded-2xl bg-primary-50 p-4 text-primary-700 border border-primary-100">{message}</div>}

        <div className="flex-1 min-h-0 overflow-y-auto pr-2 pb-2">
          <div className="h-card p-6">
          <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
          {active === 'My Bookings' && (
            <Panel title="My Bookings">
              {!data && (<><SkeletonCard /><SkeletonCard /></>)}
              {data && (data.bookings || []).length === 0 && (
                <EmptyState icon="calendar" title="No bookings yet" hint="Book your first consultation, diagnostic, or wellness package." action={<Link to="/services" className="h-primary-btn px-5 py-2.5 text-sm">Browse services</Link>} />
              )}
              {(data?.bookings || []).map((booking) => (
                <BookingRow
                  key={booking.id}
                  booking={booking}
                  documents={documentsByBooking.get(booking.bookingId) || []}
                  onCancel={() => cancel(booking.id)}
                  onChanged={(msg) => { setMessage(msg); load(); }}
                />
              ))}
            </Panel>
          )}
          {active === 'Reminders' && (
            <Panel title="Upcoming reminders">
              {reminders.length === 0 && <p className="text-sm text-slate-500">No upcoming appointments. Reminders go out 24 hours before via SMS, Email, and WhatsApp.</p>}
              {reminders.map((booking) => (
                <div key={booking.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <h3 className="font-semibold text-slate-950">{bookingServiceLabel(booking)}</h3>
                  <p className="mt-1 text-slate-700">{booking.provider?.name} — {booking.date} at {booking.slot}</p>
                  <p className="mt-1 text-xs text-amber-800">Reminder will be sent 24h before. Booking ID {booking.bookingId}</p>
                </div>
              ))}
            </Panel>
          )}
          {active === 'Disputes' && (
            <Panel title="Disputes & refunds">
              <p className="text-sm text-slate-600 mb-4">Have an issue with a booking? File a dispute — our admin team responds within 48 hours.</p>
              <Link to="/disputes" className="h-primary-btn px-6 py-3 text-sm">Open Resolution Centre →</Link>
            </Panel>
          )}
          {active === 'My Reports' && (
            <Panel title="My Reports">
              <ReportsPanel reports={data?.reports || []} />
            </Panel>
          )}
          {active === 'My Profile' && (
            <Panel title="My Profile">
              <ProfileEditor profile={data?.profile} onSaved={(msg) => { setMessage(msg); load(); }} />
              <PolicyWallet />
            </Panel>
          )}
          {active === 'Notifications' && (
            <Panel title="Notifications">
              {(data?.notifications || []).map((notification) => (
                <div key={notification.id} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
                  <p className="text-sm font-semibold text-primary-700">{notification.channel}</p>
                  <h3 className="font-semibold text-slate-950">{notification.title}</h3>
                  <p className="text-slate-600">{notification.message}</p>
                </div>
              ))}
            </Panel>
          )}
          {active === 'Payment History' && (
            <Panel title="Payment History">
              {(data?.payments || []).map((payment) => (
                <div key={payment.id} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
                  <h3 className="font-semibold text-slate-950">{payment.bookingId}</h3>
                  <p className="text-slate-600">{payment.providerName} - Rs {payment.amount} - {payment.status}</p>
                </div>
              ))}
            </Panel>
          )}
          {active === 'Family' && <FamilyPanel onChanged={load} />}
          {active === 'Privacy & data' && (
            <PrivacyPanel profile={data?.profile} onChanged={load} />
          )}
          </motion.div>
          </AnimatePresence>
        </div>
        </div>
      </main>
    </div>
  );
}

// Dock-style sidebar item: CSS scale on hover when collapsed + tooltip
function UserNavItem({ item, isActive, onClick, collapsed }) {
  return (
    <NavTooltip as="li" disabled={!collapsed} label={item}>
      <button
        onClick={onClick}
        className={`relative flex w-full items-center rounded-xl text-sm font-medium transition-colors ${
          collapsed ? 'py-2 justify-center' : 'px-2 py-2 justify-between'
        } ${isActive ? 'text-white' : 'text-primary-200 hover:text-white hover:bg-white/10'}`}
      >
        {isActive && (
          <motion.span
            layoutId="user-nav-active"
            className="absolute inset-0 rounded-xl bg-white/15"
            transition={spring.snappy}
          />
        )}
        <div className={`relative z-10 flex items-center ${collapsed ? '' : 'gap-3'}`}>
          <span
            className={`inline-flex shrink-0 items-center justify-center origin-bottom transition-all duration-300 ease-out ${
              collapsed ? 'group-hover/dock:scale-[1.15] group-hover/dock:-translate-y-1' : ''
            }`}
          >
            <FilledIcon
              name={USER_NAV_ICONS[item] || 'building'}
              className={`${collapsed ? 'h-6 w-6' : 'h-4 w-4'} shrink-0 ${isActive ? 'text-primary-300 drop-shadow-md' : 'text-slate-400'}`}
            />
          </span>
          {!collapsed && <span className="font-medium text-slate-300 group-hover/dock:text-white">{item}</span>}
        </div>
      </button>
    </NavTooltip>
  );
}

function Panel({ title, children }) {
  return (
    <div>
      <h2 className="text-2xl font-semibold text-slate-950">{title}</h2>
      <div className="mt-5 grid gap-4">{children}</div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-950">{value || '-'}</p>
    </div>
  );
}

function ProfileEditor({ profile, onSaved }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', age: '', gender: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) setForm({
      name: profile.name || '',
      phone: profile.phone || '',
      email: profile.email || '',
      age: profile.age || '',
      gender: profile.gender || '',
    });
  }, [profile]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateUserProfile(form);
      onSaved('Profile saved.');
    } catch (err) {
      onSaved(err.message);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
      <Field label="Full name"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="h-input" /></Field>
      <Field label="Phone"><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="h-input" /></Field>
      <Field label="Email"><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="h-input" /></Field>
      <Field label="Age"><input type="number" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} className="h-input" /></Field>
      <Field label="Gender" wide>
        <select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })} className="h-input">
          <option value="">Select…</option>
          <option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option>
        </select>
      </Field>
      <div className="md:col-span-2">
        <button disabled={saving} className="h-primary-btn px-6 py-3 disabled:opacity-50">{saving ? 'Saving…' : 'Save profile'}</button>
      </div>
    </form>
  );
}

// ── BookingRow ──────────────────────────────────────────────────────────
// Renders one booking with role-aware actions:
// - active bookings   → Cancel
// - confirmed/completed → Rate visit + Schedule follow-up
// - rejected with alternates → "Rebook with …" CTAs for the suggested providers
function BookingRow({ booking, documents = [], onCancel, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [showReschedule, setShowReschedule] = useState(false);
  const [paidFollowUp, setPaidFollowUp] = useState(null); // created follow-up → payment overlay

  const scheduleFollowUp = async (date, slot) => {
    setBusy(true);
    try {
      const created = await api.scheduleFollowUp(booking.id, { date, slot });
      if (created.amount > 0) setPaidFollowUp(created);
      onChanged(`Follow-up ${created.bookingId} scheduled for ${created.date}.`);
      setShowFollowUp(false);
    } catch (e) {
      onChanged(e.message);
    } finally { setBusy(false); }
  };

  const reschedule = async (date, slot) => {
    setBusy(true);
    try {
      const updated = await api.rescheduleBooking(booking.id, { date, slot });
      onChanged(`${updated.bookingId} moved to ${updated.date} at ${updated.slot}.`);
      setShowReschedule(false);
    } catch (e) {
      onChanged(e.message);
    } finally { setBusy(false); }
  };

  const STATUS_TONE = {
    pending:   'bg-amber-400/20 text-amber-800',
    confirmed: 'bg-primary-400/15 text-primary-500',
    completed: 'bg-emerald-500/15 text-emerald-700',
    cancelled: 'bg-slate-100 text-slate-700',
    rejected:  'bg-rose-500/15 text-rose-700',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring.soft}
      className="rounded-2xl border border-slate-200/60 bg-white/90 p-4"
    >
      {paidFollowUp && (
        <PaymentSuccess
          message={paidFollowUp.paymentMethod === 'PayAtCentre' ? 'Follow-up booked' : 'Payment successful'}
          amountLabel={`₹${Number(paidFollowUp.amount).toLocaleString('en-IN')}`}
          reference={paidFollowUp.bookingId}
          onClose={() => setPaidFollowUp(null)}
        />
      )}
      <div className="flex flex-col justify-between gap-3 md:flex-row">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-slate-950">{bookingServiceLabel(booking)}</h3>
            <span className={`rounded-full text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 ${STATUS_TONE[booking.status] || 'bg-slate-100 text-slate-700'}`}>
              {booking.status}
            </span>
            {booking.followUpOf && (
              <span className="rounded-full text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 bg-violet-500/15 text-violet-700">
                Follow-up
              </span>
            )}
          </div>
          <p className="mt-1 text-slate-600">{booking.provider?.name} — {booking.date} at {booking.slot}</p>
          <p className="mt-1 text-sm text-slate-500">Booking ID {booking.bookingId}</p>
          {booking.followUpOf && <p className="text-xs text-slate-400">Follow-up of {booking.followUpOf}</p>}
          {booking.rejectionReason && (
            <p className="mt-1 text-xs text-rose-700">Reason: {booking.rejectionReason}</p>
          )}
        </div>
        <div className="md:text-right space-y-2">
          <p className="font-semibold text-primary-700">{booking.amount ? `Rs ${booking.amount}` : 'Free'}</p>
          {/* P2.10: online payment — renders only when PAYMENT_ENABLED is on (dark by default) */}
          {booking.amount > 0 && booking.paymentStatus !== 'paid' && !['cancelled', 'rejected'].includes(booking.status) && (
            <RazorpayCheckout bookingId={booking.id} amountLabel={`Rs ${booking.amount}`} onSuccess={onChanged} />
          )}
          {['pending', 'confirmed'].includes(booking.status) && (
            <>
              <button onClick={() => setShowReschedule((v) => !v)} disabled={busy} className="press rounded-full border border-primary-200 px-4 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50 disabled:opacity-50">
                {showReschedule ? 'Close' : 'Reschedule'}
              </button>
              <button onClick={onCancel} disabled={busy} className="press rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50">
                Cancel
              </button>
            </>
          )}
          {booking.status === 'completed' && !booking.rated && (
            <RateBooking booking={booking} onRated={onChanged} />
          )}
          {booking.rated && <p className="text-xs text-amber-700">★ Rated {booking.userRating}/5</p>}
          {booking.status === 'completed' && (
            <button
              onClick={() => setShowFollowUp((v) => !v)}
              disabled={busy}
              className="press rounded-full border border-primary-200 px-4 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50 disabled:opacity-50"
            >
              {showFollowUp ? 'Cancel' : 'Schedule follow-up'}
            </button>
          )}
        </div>
      </div>

      {showFollowUp && (
        <FollowUpForm booking={booking} busy={busy} onSubmit={scheduleFollowUp} onCancel={() => setShowFollowUp(false)} />
      )}

      {showReschedule && (
        <RescheduleForm booking={booking} busy={busy} onSubmit={reschedule} onCancel={() => setShowReschedule(false)} />
      )}

      <BookingDocuments booking={booking} documents={documents} onChanged={onChanged} />

      {booking.status === 'rejected' && Array.isArray(booking.alternates) && booking.alternates.length > 0 && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-800 mb-2">
            Hospitra found {booking.alternates.length} similar {booking.alternates.length === 1 ? 'provider' : 'providers'} near you
          </p>
          <div className="grid gap-2 md:grid-cols-3">
            {booking.alternates.map((alt) => (
              <motion.div key={alt.id} whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }} transition={spring.card}>
                <Link
                  to={`/providers/${alt.id}`}
                  className="group block rounded-xl border border-emerald-200 bg-white p-3 hover:shadow-md transition-shadow"
                >
                  <h4 className="text-sm font-bold text-slate-900 line-clamp-1">{alt.name}</h4>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{alt.location}</p>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    {Number(alt.rating) > 0 ? <span className="font-bold text-amber-600">★ {alt.rating}</span> : <span className="text-slate-400">{NO_RATING_LABEL}</span>}
                    {Number(alt.distanceKm) > 0 && <span className="text-slate-600">{alt.distanceKm} km</span>}
                  </div>
                  <p className="mt-2 text-[10px] font-bold text-emerald-700 uppercase">Rebook here <span className="nudge-x">→</span></p>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

// Patient-managed documents on a booking (upload / replace / delete).
// Only files the user uploaded themselves (uploadedBy: 'patient') — provider
// reports stay read-only in My Reports.
function BookingDocuments({ booking, documents, onChanged }) {
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [docType, setDocType] = useState('Others');
  const [busyId, setBusyId] = useState(null); // 'new' while uploading, else the doc id being replaced/deleted

  const uploadFile = async (file) => {
    const fileErr = reportFileError(file);
    if (fileErr) throw new Error(fileErr);
    const fd = new FormData();
    fd.append('file', file);
    const uploaded = await api.uploadUserFile(fd);
    if (!uploaded?.storageKey) throw new Error('Upload failed.');
    return uploaded;
  };

  const add = async (file) => {
    setBusyId('new');
    try {
      const uploaded = await uploadFile(file);
      const title = (uploaded.originalName || file.name || '').slice(0, 200);
      await api.uploadUserDocument({ bookingId: booking.bookingId, title: title.length >= 2 ? title : 'Document', storageKey: uploaded.storageKey, reportType: docType });
      onChanged('Document uploaded.');
    } catch (e) { onChanged(e.message); }
    finally { setBusyId(null); }
  };

  const replace = async (doc, file) => {
    setBusyId(doc.id);
    try {
      const uploaded = await uploadFile(file);
      await api.replaceUserDocumentFile(doc.id, uploaded.storageKey);
      onChanged('Document replaced.');
    } catch (e) { onChanged(e.message); }
    finally { setBusyId(null); }
  };

  const remove = async (doc) => {
    if (!(await confirm({ title: 'Delete document?', message: `"${doc.title}" will be permanently deleted.`, confirmText: 'Delete', tone: 'danger' }))) return;
    setBusyId(doc.id);
    try {
      await api.deleteUserDocument(doc.id);
      onChanged('Document deleted.');
    } catch (e) { onChanged(e.message); }
    finally { setBusyId(null); }
  };

  return (
    <div className="mt-4 border-t border-slate-100 pt-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-700 hover:text-primary-800"
      >
        <FilledIcon name="document-text" className="h-3.5 w-3.5" />
        My documents{documents.length > 0 ? ` (${documents.length})` : ''}
        <span className="text-[10px]">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="mt-3 space-y-2">
          {documents.map((doc) => (
            <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 truncate max-w-[240px]">{doc.title}</p>
                <p className="text-[11px] text-slate-500">
                  {doc.reportType || 'Document'}
                  {doc.uploadedAt ? ` · ${new Date(doc.uploadedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                {doc.hasFile && (
                  <button type="button" onClick={() => api.openReportFile(doc.id, doc.title).catch((e) => onChanged(e.message))} className="rounded-full bg-primary-600 text-white px-3 py-1.5 text-[11px] font-bold hover:bg-primary-700 transition-colors">View</button>
                )}
                <label className={`rounded-full border border-slate-200 bg-white text-slate-700 px-3 py-1.5 text-[11px] font-bold hover:bg-slate-100 cursor-pointer transition-colors ${busyId === doc.id ? 'opacity-50 pointer-events-none' : ''}`}>
                  {busyId === doc.id ? 'Working…' : 'Replace'}
                  <input type="file" accept={REPORT_FILE_ACCEPT} className="hidden" disabled={!!busyId} onChange={(e) => { const f = e.target.files?.[0]; if (f) replace(doc, f); e.target.value = ''; }} />
                </label>
                <button onClick={() => remove(doc)} disabled={busyId === doc.id} className="rounded-full border border-rose-100 bg-rose-50 text-rose-600 px-3 py-1.5 text-[11px] font-bold hover:bg-rose-100 disabled:opacity-50 transition-colors">
                  Delete
                </button>
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            <select value={docType} onChange={(e) => setDocType(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700">
              {REPORT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <label className={`rounded-full border border-primary-200 text-primary-700 px-3 py-1.5 text-[11px] font-bold hover:bg-primary-50 cursor-pointer transition-colors ${busyId === 'new' ? 'opacity-50 pointer-events-none' : ''}`}>
              {busyId === 'new' ? 'Uploading…' : '+ Upload document'}
              <input type="file" accept={REPORT_FILE_ACCEPT} className="hidden" disabled={!!busyId} onChange={(e) => { const f = e.target.files?.[0]; if (f) add(f); e.target.value = ''; }} />
            </label>
            <span className="text-[10px] text-slate-400">PDF, JPG, PNG · max 10 MB</span>
          </div>
        </div>
      )}
    </div>
  );
}

function FollowUpForm({ booking, busy, onSubmit, onCancel }) {
  // Default to +14 days from the original visit, same slot.
  const defaultDate = (() => {
    const base = booking.date ? new Date(booking.date) : new Date();
    base.setDate(base.getDate() + 14);
    return base.toISOString().slice(0, 10);
  })();
  const [date, setDate] = useState(defaultDate);
  const [slot, setSlot] = useState(booking.slot || '');

  return (
    <div className="mt-3 rounded-xl bg-primary-50 border border-primary-200 p-3">
      <p className="text-xs font-bold uppercase tracking-widest text-primary-800 mb-2">Schedule follow-up at {booking.provider?.name}</p>
      <div className="grid gap-2 md:grid-cols-3">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm" />
        <input value={slot} onChange={(e) => setSlot(e.target.value)} placeholder="10:00 AM" className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm" />
        <div className="flex gap-2">
          <button
            onClick={() => onSubmit(date, slot)}
            disabled={busy || !date || !slot}
            className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 disabled:bg-slate-300 text-white px-4 py-1.5 text-xs font-bold"
          >
            {busy ? 'Scheduling…' : 'Confirm'}
          </button>
          <button onClick={onCancel} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold">Cancel</button>
        </div>
      </div>
    </div>
  );
}

function RescheduleForm({ booking, busy, onSubmit, onCancel }) {
  const [date, setDate] = useState(booking.date || new Date().toISOString().slice(0, 10));
  const [slot, setSlot] = useState(booking.slot || '');
  return (
    <div className="mt-3 rounded-xl bg-primary-50 border border-primary-200 p-3">
      <p className="text-xs font-bold uppercase tracking-widest text-primary-800 mb-2">Reschedule {booking.bookingId}</p>
      <div className="grid gap-2 md:grid-cols-3">
        <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm" />
        <input value={slot} onChange={(e) => setSlot(e.target.value)} placeholder="10:00 AM" className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm" />
        <div className="flex gap-2">
          <button
            onClick={() => onSubmit(date, slot)}
            disabled={busy || !date || !slot}
            className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 disabled:bg-slate-300 text-white px-4 py-1.5 text-xs font-bold"
          >
            {busy ? 'Saving…' : 'Confirm new time'}
          </button>
          <button onClick={onCancel} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold">Cancel</button>
        </div>
      </div>
    </div>
  );
}

function RateBooking({ booking, onRated }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await api.rateBooking(booking.id, { rating, comment });
      onRated('Thanks for the rating!');
      setOpen(false);
    } catch (e) { onRated(e.message); }
    finally { setSaving(false); }
  };

  if (!open) return <button onClick={() => setOpen(true)} className="rounded-full border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-700">Rate visit</button>;

  return (
    <div className="mt-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-left">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <motion.button key={value} whileTap={{ scale: 1.3 }} whileHover={{ scale: 1.15 }} transition={spring.bouncy} onClick={() => setRating(value)} className={`text-2xl ${value <= rating ? 'text-amber-500' : 'text-slate-300'}`}>★</motion.button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Optional feedback…" className="mt-2 w-full rounded-lg border border-slate-200 p-2 text-sm" />
      <div className="mt-2 flex gap-2">
        <button onClick={submit} disabled={saving} className="rounded-full bg-primary-600 text-white px-4 py-1.5 text-xs font-bold disabled:opacity-50">{saving ? 'Saving…' : 'Submit'}</button>
        <button onClick={() => setOpen(false)} className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold">Cancel</button>
      </div>
    </div>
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

// ── PrivacyPanel — DPDP Act 2023 §11 (portability + erasure) ──────────────
function PrivacyPanel({ profile, onChanged }) {
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [reason, setReason] = useState('');

  const flash = (msg, kind = 'success') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 4000);
  };

  const downloadExport = async () => {
    setBusy('export');
    try {
      const blob = await api.downloadDataExport();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hospitra-data-export-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      flash('Your data export was downloaded.');
    } catch (e) {
      flash(e.message || 'Could not generate export.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const submitDelete = async () => {
    if (confirmText !== 'DELETE MY ACCOUNT') {
      return flash('Please type DELETE MY ACCOUNT exactly to confirm.', 'error');
    }
    setBusy('delete');
    try {
      await api.requestAccountDeletion(reason);
      flash('Deletion scheduled. You have 30 days to change your mind.');
      setConfirmDelete(false);
      setConfirmText('');
      setReason('');
      onChanged?.();
    } catch (e) {
      flash(e.message || 'Could not schedule deletion.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const cancelDelete = async () => {
    setBusy('cancel');
    try {
      await api.cancelAccountDeletion();
      flash('Deletion cancelled — welcome back.');
      onChanged?.();
    } catch (e) {
      flash(e.message || 'Could not cancel deletion.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const pendingDeletion = profile?.pendingDeletion;
  const deletionDate = profile?.deletionScheduledAt;

  return (
    <Panel title="Privacy & data — your DPDP Act 2023 rights">
      <Toast toast={toast} />

      {pendingDeletion && (
        <div className="rounded-3xl border-2 border-rose-300 bg-rose-50 p-5">
          <h3 className="font-bold text-rose-900 text-lg flex items-center gap-2"><FilledIcon name="exclamation-circle" className="w-5 h-5 shrink-0" />Account deletion scheduled</h3>
          <p className="mt-2 text-sm text-rose-900">
            Your account will be permanently erased on{' '}
            <strong>{deletionDate ? new Date(deletionDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</strong>.
            You can cancel anytime before then.
          </p>
          <button onClick={cancelDelete} disabled={busy === 'cancel'} className="mt-4 rounded-full bg-rose-700 hover:bg-rose-800 text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50">
            {busy === 'cancel' ? 'Cancelling…' : 'Cancel deletion'}
          </button>
        </div>
      )}

      <div className="rounded-3xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-slate-900">Download a copy of your data</h3>
            <p className="mt-2 text-sm text-slate-600 max-w-prose">
              The Digital Personal Data Protection Act, 2023 gives you the right to obtain a copy of
              all personal data Hospitra holds about you. The export includes your bookings, reports,
              invoices, reviews, chat history, and family records as a single JSON file.
            </p>
          </div>
          <button onClick={downloadExport} disabled={busy === 'export'} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50 whitespace-nowrap">
            {busy === 'export' ? 'Preparing…' : 'Download my data'}
          </button>
        </div>
      </div>

      {!pendingDeletion && (
        <div className="rounded-3xl border border-rose-200 bg-rose-50/50 p-6">
          <h3 className="font-bold text-rose-900">Delete my Hospitra account</h3>
          <p className="mt-2 text-sm text-rose-900/90 max-w-prose">
            You can request permanent erasure of your account at any time. We'll schedule deletion for
            30 days from now — during that window you can sign back in and cancel. After 30 days, your
            personal data is anonymised; anonymised financial records may be retained up to 8 years to
            comply with India's tax (Income Tax Act, 1961) and medical-records retention rules.
          </p>
          {!confirmDelete ? (
            <button onClick={() => setConfirmDelete(true)} className="mt-4 rounded-full border-2 border-rose-300 text-rose-700 hover:bg-rose-100 px-5 py-2.5 text-sm font-bold">
              Request account deletion
            </button>
          ) : (
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Reason (optional — helps us improve)
                </span>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  className="w-full rounded-2xl border border-rose-200 px-4 py-2.5 text-sm outline-none focus:border-rose-400"
                  placeholder="Anything you'd like to share before you go…"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Type <code className="bg-slate-900 text-white px-2 py-0.5 rounded font-mono text-[10px]">DELETE MY ACCOUNT</code> to confirm
                </span>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  autoComplete="off"
                  className="w-full rounded-2xl border border-rose-300 px-4 py-2.5 text-sm font-mono outline-none focus:border-rose-500"
                />
              </label>
              <div className="flex gap-2 flex-wrap">
                <button onClick={submitDelete} disabled={busy === 'delete' || confirmText !== 'DELETE MY ACCOUNT'} className="rounded-full bg-rose-700 hover:bg-rose-800 disabled:bg-rose-300 text-white px-5 py-2.5 text-sm font-bold">
                  {busy === 'delete' ? 'Scheduling…' : 'Confirm — schedule deletion'}
                </button>
                <button onClick={() => { setConfirmDelete(false); setConfirmText(''); setReason(''); }} className="rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 px-5 py-2.5 text-sm font-bold">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-slate-500">
        Questions about your privacy rights? Email{' '}
        <a href="mailto:privacy@hospitra.com" className="underline font-bold">privacy@hospitra.com</a>{' '}
        or call +91-7676082181.
      </p>
    </Panel>
  );
}

// ── FamilyPanel — add / edit / remove dependents with unique IDs (PRD §7) ──
const RELATIONS = ['Spouse', 'Child', 'Parent', 'Sibling', 'Guardian', 'Other'];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];

function FamilyPanel({ onChanged }) {
  const [members, setMembers] = useState([]);
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);  // family member being edited, or 'new'
  const [toast, setToast] = useState(null);

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); };
  const load = () => api.getFamily().then(setMembers).catch((e) => flash(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const save = async (form) => {
    setBusy(true);
    try {
      if (editing === 'new') await api.addFamilyMember(form);
      else await api.updateFamilyMember(editing.id, form);
      flash(editing === 'new' ? 'Family member added.' : 'Family member updated.');
      setEditing(null);
      await load();
      onChanged?.();
    } catch (e) {
      flash(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id, name) => {
    if (!(await confirm({ title: 'Remove family member?', message: `${name}'s unique ID will be released.`, confirmText: 'Remove', tone: 'danger' }))) return;
    setBusy(true);
    try {
      await api.removeFamilyMember(id);
      flash('Family member removed.');
      await load();
      onChanged?.();
    } catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <Panel title="Family members">
      <Toast toast={toast} />

      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-slate-600 max-w-prose">
          Each dependent you add gets a unique Hospitra ID and a portable medical profile (allergies, conditions, blood group). Bookings made for them are tracked separately under your account.
        </p>
        {!editing && (
          <button onClick={() => setEditing('new')} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold whitespace-nowrap">
            + Add family member
          </button>
        )}
      </div>

      {editing && (
        <FamilyForm
          initial={editing === 'new' ? null : editing}
          busy={busy}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}

      {!editing && members.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500 text-sm">
          No family members yet. Add a spouse, child, or parent to start booking for them.
        </div>
      )}

      {!editing && members.map((m) => (
        <motion.div key={m.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -3 }} transition={spring.soft} className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5 flex flex-wrap items-start gap-4">
          <div className="h-12 w-12 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-bold text-lg shrink-0">
            {m.name?.[0]?.toUpperCase() || 'F'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-slate-900">{m.name}</h3>
              <span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-slate-100 text-slate-700">{m.relation}</span>
              {m.bloodGroup && <span className="rounded-full text-[10px] font-bold px-2 py-0.5 bg-rose-50 border border-rose-200 text-rose-700">{m.bloodGroup}</span>}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Unique ID:{' '}
              <button onClick={() => navigator.clipboard?.writeText(m.uniqueId || m.id)} className="font-mono font-bold text-primary-700 hover:text-primary-900">
                {m.uniqueId || m.id}
              </button>
              {m.age != null && <> · Age {m.age}</>}
              {m.phone && <> · {m.phone}</>}
            </div>
            {(m.allergies || m.conditions) && (
              <div className="mt-2 text-xs text-slate-600 space-y-0.5">
                {m.allergies && <div><span className="font-bold">Allergies:</span> {m.allergies}</div>}
                {m.conditions && <div><span className="font-bold">Conditions:</span> {m.conditions}</div>}
              </div>
            )}
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => setEditing(m)} disabled={busy} className="press rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-1.5 text-xs font-bold disabled:opacity-50">Edit</button>
            <button onClick={() => remove(m.id, m.name)} disabled={busy} className="press rounded-full border border-rose-200 text-rose-700 hover:bg-rose-50 px-4 py-1.5 text-xs font-bold disabled:opacity-50">Remove</button>
          </div>
        </motion.div>
      ))}
    </Panel>
  );
}

function FamilyForm({ initial, busy, onCancel, onSave }) {
  const [form, setForm] = useState(() => ({
    name: initial?.name || '',
    relation: initial?.relation || 'Child',
    age: initial?.age ?? '',
    phone: initial?.phone || '',
    bloodGroup: initial?.bloodGroup || 'Unknown',
    allergies: initial?.allergies || '',
    conditions: initial?.conditions || '',
  }));
  const submit = (e) => {
    e.preventDefault();
    if (!form.name || form.name.length < 2) return;
    const payload = { ...form };
    if (payload.age === '') delete payload.age;
    else payload.age = Number(payload.age);
    onSave(payload);
  };
  return (
    <form onSubmit={submit} className="rounded-3xl border border-primary-200 bg-primary-50/40 p-6 space-y-4">
      <h3 className="font-bold text-slate-900">{initial ? 'Edit family member' : 'Add family member'}</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Full name">
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5" />
        </Field>
        <Field label="Relation">
          <select value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5">
            {RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Age (years)">
          <input type="number" min="0" max="130" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5" />
        </Field>
        <Field label="Phone (optional)">
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5" />
        </Field>
        <Field label="Blood group">
          <select value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5">
            {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </Field>
        <Field label="Allergies" wide>
          <input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} placeholder="e.g. Penicillin, peanuts" className="w-full rounded-xl border border-slate-200 px-4 py-2.5" />
        </Field>
        <Field label="Chronic conditions" wide>
          <input value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value })} placeholder="e.g. Type 2 diabetes, hypertension" className="w-full rounded-xl border border-slate-200 px-4 py-2.5" />
        </Field>
      </div>
      <div className="flex gap-2 flex-wrap">
        <button type="submit" disabled={busy} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50">
          {busy ? 'Saving…' : initial ? 'Save changes' : 'Add member'}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 px-5 py-2.5 text-sm font-bold">Cancel</button>
      </div>
    </form>
  );
}

const REPORT_TYPE_FILTERS = ['All', ...REPORT_TYPES];

function ReportsPanel({ reports }) {
  const [typeFilter, setTypeFilter] = useState('All');

  const handleShare = async (report) => {
    try {
      const blob = await api.getReportFileBlob(report.id);
      const file = new File([blob], `${report.title || 'medical-report'}.pdf`, { type: blob.type || 'application/pdf' });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({
          title: report.title || 'Medical Report',
          text: `Here is the ${report.reportType || 'medical'} report from ${report.providerName || 'Hospitra'}.`,
          files: [file],
        });
      } else {
        await api.openReportFile(report.id, file.name, true);
      }
    } catch (e) {
      if (e.name !== 'AbortError') console.error('Error sharing report:', e);
    }
  };

  const filtered = typeFilter === 'All'
    ? reports
    : reports.filter((r) => normalizeReportType(r.reportType) === typeFilter);

  return (
    <div className="space-y-4">
      {reports.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPE_FILTERS.map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`press relative rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                typeFilter === t
                  ? 'text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {typeFilter === t && (
                <motion.span
                  layoutId="report-type-filter"
                  className="absolute inset-0 rounded-full bg-primary-700"
                  transition={spring.snappy}
                />
              )}
              <span className="relative z-10">{t}
              {t !== 'All' && (
                <span className="ml-1 opacity-60">
                  ({reports.filter((r) => normalizeReportType(r.reportType) === t).length})
                </span>
              )}
              </span>
            </button>
          ))}
        </div>
      )}

      {reports.length === 0 && (
        <EmptyState icon="document" title="No reports yet" hint="Reports uploaded by your providers will appear here after your appointments." />
      )}

      {reports.length > 0 && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
          No {typeFilter.toLowerCase()} reports yet.
        </div>
      )}

      {filtered.map((report) => (
        <motion.div key={report.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring.soft} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4 hover:border-primary-200 transition-colors">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-slate-950">{report.title}</h3>
                {report.reportType && (
                  <span className="rounded-full bg-primary-50 border border-primary-200 px-2 py-0.5 text-[10px] font-bold text-primary-700 uppercase tracking-wide">
                    {report.reportType}
                  </span>
                )}
                {report.uploadedBy === 'patient' && (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700 uppercase tracking-wide">
                    Uploaded by you
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-slate-700">{report.providerName}</p>
              {report.serviceName && (
                <p className="text-xs text-slate-500">{report.serviceName} · Booking {report.bookingId}</p>
              )}
              {report.summary && (
                <p className="mt-2 text-sm text-slate-500 line-clamp-2">{report.summary}</p>
              )}
              <p className="mt-1 text-[11px] text-slate-400">
                {report.uploadedAt
                  ? `Uploaded ${new Date(report.uploadedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                  : ''}
              </p>
            </div>
            {report.hasFile && (
              <div className="flex flex-col gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => api.openReportFile(report.id, report.title).catch(() => {})}
                  className="press rounded-full bg-primary-700 text-white px-4 py-1.5 text-xs font-bold hover:bg-primary-800 text-center"
                >
                  View
                </button>
                <button
                  type="button"
                  onClick={() => api.openReportFile(report.id, `${report.title || 'medical-report'}.pdf`, true).catch(() => {})}
                  className="press rounded-full border border-primary-200 text-primary-700 px-4 py-1.5 text-xs font-bold hover:bg-primary-50 text-center"
                >
                  Download
                </button>
                <button
                  onClick={() => handleShare(report)}
                  className="press rounded-full border border-primary-200 text-primary-700 px-4 py-1.5 text-xs font-bold hover:bg-primary-50 text-center"
                >
                  Share
                </button>
              </div>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
}
