import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import Toast from '../components/ui/Toast';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import ProfileHoverCard from '../components/ui/ProfileHoverCard';
import NavTooltip from '../components/ui/NavTooltip';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { openBlobInNewTab } from '../lib/safeLinks';
import { NO_RATING_LABEL } from '../lib/ratings';
import { bookingServiceLabel } from '../lib/bookings';
import { EmptyState, Modal, PageHeader, StatusPill, Toolbar } from '../components/ui/WorkspaceUI';

const SIDEBAR_MENU = [
  { section: 'Operations', items: [
    { label: 'Verification', icon: 'shield-check' },
    { label: 'Users', icon: 'users' },
    { label: 'Providers', icon: 'building' },
    { label: 'Payments', icon: 'credit-card' },
    { label: 'Reports', icon: 'document-text' },
    { label: 'GMV & metrics', icon: 'chart-bar', active: true },
  ]},
  { section: 'Trust & safety', items: [
    { label: 'Disputes', icon: 'exclamation-circle' },
    { label: 'Reviews queue', icon: 'star' },
    { label: 'DPDP audit log', icon: 'document-text' },
  ]},
  { section: 'Corporate', items: [
    { label: 'Companies', icon: 'building' },
    { label: 'B2B pipeline', icon: 'building' },
  ]},
  { section: 'Platform', items: [
    { label: 'Content', icon: 'document' },
    { label: 'Universal packages', icon: 'box' },
    { label: 'Slot management', icon: 'clock' },
    { label: 'Configs', icon: 'cog' },
  ]}
];

export default function AdminDashboard() {
  const { user, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState('GMV & metrics');
  const [timeFilter, setTimeFilter] = useState('24h');
  const [openDisputeCount, setOpenDisputeCount] = useState(0);
  // Live admin metrics — populated from /admin/dashboard. All numbers are real:
  // there is no hardcoded/theatre data on this dashboard.
  const [overview, setOverview] = useState(null);
  // Booking alert popup state
  const [bookingAlert, setBookingAlert] = useState(null); // { booking } | null
  const knownBookingIds = React.useRef(null); // null = not yet initialised

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/admin/login?redirect=/admin-dashboard');
    if (user.role !== 'admin') return navigate('/');
    api.getAdminDisputes().then((d) => setOpenDisputeCount(d.filter((x) => x.status === 'open' || x.status === 'in_review').length)).catch(() => {});
    api.getAdminDashboard().then((data) => {
      setOverview(data);
      // Seed known IDs on first load so existing bookings don't trigger alerts
      if (knownBookingIds.current === null) {
        knownBookingIds.current = new Set((data.bookings || []).map((b) => b.bookingId || b.id));
      }
    }).catch(() => {});
  }, [user, isLoading, navigate]);

  // Poll every 30 s for new bookings and surface an alert popup
  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    const interval = setInterval(() => {
      if (document.hidden) return; // don't refetch the heavy payload for a hidden tab
      api.getAdminDashboard().then((data) => {
        setOverview(data);
        if (knownBookingIds.current === null) {
          knownBookingIds.current = new Set((data.bookings || []).map((b) => b.bookingId || b.id));
          return;
        }
        const incoming = (data.bookings || []).filter((b) => !knownBookingIds.current.has(b.bookingId || b.id));
        if (incoming.length > 0) {
          // Show alert for the newest booking; add all new IDs to known set
          incoming.forEach((b) => knownBookingIds.current.add(b.bookingId || b.id));
          setBookingAlert(incoming[0]);
        }
      }).catch(() => {});
    }, 30000);
    return () => clearInterval(interval);
  }, [user]);

  // Derive the headline KPIs + the per-status verification queue from real data.
  const liveStats = React.useMemo(() => {
    if (!overview) return null;
    const a = overview.analytics || {};
    const bookings = overview.bookings || [];
    const today = new Date().toISOString().slice(0, 10);
    const rangeStart = (() => {
      const d = new Date();
      if (timeFilter === '24h') return today;
      if (timeFilter === '7d') { d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10); }
      if (timeFilter === '30d') { d.setDate(d.getDate() - 29); return d.toISOString().slice(0, 10); }
      if (timeFilter === 'QTD') {
        const quarterStartMonth = Math.floor(d.getMonth() / 3) * 3;
        return new Date(d.getFullYear(), quarterStartMonth, 1).toISOString().slice(0, 10);
      }
      return new Date(d.getFullYear(), 0, 1).toISOString().slice(0, 10);
    })();
    const inRange = (value) => {
      const day = (value || '').slice(0, 10);
      return day && day >= rangeStart && day <= today;
    };
    const rangedBookings = bookings.filter((b) => inRange(b.date || b.createdAt));
    const rangedEmergency = (overview.emergencyRequests || []).filter((e) => inRange(e.createdAt));
    const rangedUsers = (overview.users || []).filter((u) => u.role === 'patient' && inRange(u.createdAt));
    const grossRevenue = rangedBookings.reduce((sum, b) => sum + (b.amount || 0), 0);
    const todaysBookings = bookings.filter((b) => (b.date || '').slice(0, 10) === today).length;
    return {
      gmv: grossRevenue,
      bookings: rangedBookings.length,
      newUsers: rangedUsers.length,
      activeProviders: a.verifiedProviders ?? 0,
      erDispatches: rangedEmergency.length,
      todaysBookings,
      totalProviders: a.providers ?? 0,
      pendingLeads: a.leads ?? 0,
    };
  }, [overview, timeFilter]);

  const verificationQueue = React.useMemo(() => {
    if (!overview) return [];
    return (overview.providers || [])
      .filter((p) => p.status === 'pending' || p.status === 'docs_submitted')
      .slice(0, 8)
      .map((p) => ({
        initials: p.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
        name: p.name,
        details: `${p.type} · ${p.location} · ${p.status.replace(/_/g, ' ')}`,
        id: p.id,
      }));
  }, [overview]);

  // Sidebar "Verification" badge = providers awaiting review (same filter as the
  // queue above, but the full count, not the sliced list). Falsy → no badge.
  const pendingVerificationCount = React.useMemo(
    () => (overview?.providers || []).filter((p) => p.status === 'pending' || p.status === 'docs_submitted').length,
    [overview],
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  // Hover-intent rail: opens after a short pause and closes with a grace
  // period so grazing the sidebar does not flap it (mis-hover prevention).
  const [railHover, setRailHover] = useState(false);
  const railTimer = useRef(null);
  const railEnter = () => { clearTimeout(railTimer.current); railTimer.current = setTimeout(() => setRailHover(true), 180); };
  const railLeave = () => { clearTimeout(railTimer.current); railTimer.current = setTimeout(() => setRailHover(false), 320); };
  useEffect(() => () => clearTimeout(railTimer.current), []);
  const railCollapsed = sidebarCollapsed && !railHover;

  if (isLoading || !user || user.role !== 'admin') return null;

  return (
    <div className="flex h-screen w-full bg-gradient-to-br from-primary-50 via-slate-50 to-white overflow-hidden text-slate-900 font-sans fixed inset-0 z-50">
      {bookingAlert && (
        <BookingAlertPopup
          booking={bookingAlert}
          onClose={() => setBookingAlert(null)}
          onNavigateBookings={() => setActiveItem('Payments')}
        />
      )}
      {/* Sidebar */}
      <aside onMouseEnter={railEnter} onMouseLeave={railLeave} className={`hidden lg:flex ${railCollapsed ? 'w-[72px] overflow-visible h-full bg-gradient-to-b from-[#2d3876] to-[#1a235a] border-r border-white/10' : 'w-64 overflow-hidden bg-gradient-to-b from-[#2d3876] to-[#1a235a] border-r border-white/10 h-full'} shrink-0 text-primary-100/90 flex-col transition-all duration-300 relative z-50`}>
        {/* Logo + collapse toggle */}
        <div className={`flex items-center border-b ${railCollapsed ? 'border-white/10 flex-col gap-2 py-3 px-2' : 'border-primary-800 justify-between p-5'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <img src="/logo.jpeg" alt="Hospitra" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
            {!railCollapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold text-white">Hospitra</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-primary-200">Admin</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed(v => !v)}
            className="shrink-0 rounded-full p-1 hover:bg-white/10 text-primary-100 hover:text-white transition-colors border border-transparent hover:border-white/20"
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
        <div className={`flex-1 ${railCollapsed ? 'py-1 space-y-0.5' : 'py-4 space-y-4'} overflow-y-auto overflow-x-hidden hide-scrollbar`}>
          {SIDEBAR_MENU.map((group, idx) => (
            <div key={idx} className={railCollapsed ? 'px-1' : 'px-4'}>
              {railCollapsed
                ? idx > 0 && <div className="my-1 border-t border-white/10 mx-2" />
                : <div className="mb-2 px-2 text-[10px] font-bold uppercase tracking-widest text-primary-200/70">{group.section}</div>
              }
              <ul className="space-y-0.5">
                {group.items.map(item => {
                  const liveBadge =
                    item.label === 'Disputes' ? (openDisputeCount || null)
                    : item.label === 'Verification' ? (pendingVerificationCount || null)
                    : null;
                  return (
                    <AdminNavItem
                      key={item.label}
                      item={item}
                      isActive={activeItem === item.label}
                      onClick={() => setActiveItem(item.label)}
                      badge={liveBadge}
                      collapsed={railCollapsed}
                    />
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Identity + logout */}
        <div className={`border-t ${railCollapsed ? 'border-white/10 p-2' : 'border-white/10 p-4'}`}>
          <div className={`flex items-center ${railCollapsed ? 'justify-center mb-1' : 'gap-3 px-2 mb-3'}`}>
            <ProfileHoverCard name={user.name} subtitle={user.email} roleLabel="Super Admin" onLogout={async () => { await logout(); navigate('/'); }}>
              <div tabIndex={0} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-violet-500 text-sm font-bold text-white shadow-sm">
                {user.name?.charAt(0) || 'A'}
              </div>
            </ProfileHoverCard>
            {!railCollapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white">{user.name || 'Admin'}</div>
                <div className="truncate text-xs text-primary-200">{user.email}</div>
              </div>
            )}
          </div>
          <button
            onClick={async () => { await logout(); navigate('/'); }}
            title={railCollapsed ? 'Log out' : undefined}
            className={`flex w-full items-center rounded-full text-sm font-medium transition-colors ${railCollapsed ? 'justify-center py-1.5 text-rose-400 hover:bg-white/10' : 'gap-3 px-2 py-2 text-primary-100 hover:bg-white/5 hover:text-white'}`}
          >
            <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            {!railCollapsed && 'Log out'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8 lg:p-12">
        {activeItem === 'Disputes' ? <AdminDisputesPanel /> :
         activeItem === 'Verification' ? <AdminVerificationPanel /> :
         activeItem === 'Users' ? <AdminUsersPanel /> :
         activeItem === 'Providers' ? <AdminProvidersPanel /> :
         activeItem === 'Payments' ? <AdminPaymentsPanel /> :
         activeItem === 'Reports' ? <AdminReportsPanel /> :
         activeItem === 'Reviews queue' ? <AdminReviewsPanel /> :
         activeItem === 'DPDP audit log' ? <AdminAuditPanel /> :
         activeItem === 'Companies' ? <AdminCompaniesPanel /> :
         activeItem === 'B2B pipeline' ? <AdminB2BPipelinePanel /> :
         activeItem === 'Content' ? <AdminContentPanel /> :
         activeItem === 'Universal packages' ? <AdminUniversalPackagesPanel /> :
         activeItem === 'Slot management' ? <AdminSlotManagementPanel /> :
         activeItem === 'Configs' ? <AdminConfigsPanel /> :
        <div className="mx-auto max-w-[1600px] h-full flex flex-col w-full">
          <div className="shrink-0 space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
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
                  <div className="text-[10px] font-bold uppercase tracking-widest text-rose-600 mb-2 flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse"></span>
                    Live · India · V3.4.1
                  </div>
                  <h1 className="font-serif text-4xl font-bold text-slate-900">Platform pulse — last 24h</h1>
                </div>
              </div>
              
              <div className="flex gap-2">
                {['24h', '7d', '30d', 'QTD', 'YTD'].map(t => (
                  <button
                    key={t}
                    onClick={() => setTimeFilter(t)}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors border ${
                      timeFilter === t ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Top Stats — populated from /admin/dashboard. No more theatre numbers. */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <KpiTile label="GMV" value={liveStats ? `₹${liveStats.gmv.toLocaleString('en-IN')}` : '—'} foot={timeFilter} />
              <KpiTile label="Bookings" value={liveStats ? liveStats.bookings.toLocaleString('en-IN') : '—'} foot={timeFilter === '24h' && liveStats ? `${liveStats.todaysBookings} today` : timeFilter} />
              <KpiTile label="Patients" value={liveStats ? liveStats.newUsers.toLocaleString('en-IN') : '—'} foot={`new · ${timeFilter}`} />
              <KpiTile label="Active providers" value={liveStats ? liveStats.activeProviders.toLocaleString('en-IN') : '—'} foot={liveStats ? `of ${liveStats.totalProviders}` : ''} />
              <KpiTile label="ER dispatches" value={liveStats ? liveStats.erDispatches.toLocaleString('en-IN') : '—'} foot={timeFilter} />
              <KpiTile label="Pending leads" value={liveStats ? liveStats.pendingLeads.toLocaleString('en-IN') : '—'} foot="partner + corp" />
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto mt-6 pr-2 pb-2">
            <div className="grid lg:grid-cols-[1fr_400px] gap-6">
            <div className="space-y-6">
              {/* Chart */}
              <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="font-serif text-xl font-bold text-slate-900">GMV by category</h2>
                </div>
                <div className="h-64 flex flex-col items-center justify-center gap-2 text-center">
                  <FilledIcon name="chart-bar" className="h-8 w-8 text-slate-300" />
                  <p className="text-sm font-semibold text-slate-500">No GMV data yet</p>
                  <p className="text-xs text-slate-400 max-w-xs">Category-level revenue trends populate from live bookings once transactions start flowing.</p>
                </div>
              </div>

              {/* Live activity by city — populates from real bookings/providers. */}
              <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
                <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Live activity by city</h2>
                <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                  No city-level activity yet. This populates as bookings come in across regions.
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Verification Queue — populated from real /admin/dashboard providers list. */}
              <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="font-serif text-xl font-bold text-slate-900">Verification queue</h2>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">{verificationQueue.length} awaiting</span>
                </div>
                <div className="space-y-4">
                  {verificationQueue.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                      No providers in the verification queue. New signups will appear here.
                    </div>
                  )}
                  {verificationQueue.map((item, i) => (
                    <div key={item.id} className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                          {item.initials}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{item.name}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{item.details}</div>
                        </div>
                      </div>
                      <button onClick={() => setActiveItem('Verification')} className="shrink-0 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50">
                        Review
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Alerts & Disputes */}
              <div className="rounded-[24px] border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-6">
                <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Alerts & disputes</h2>
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  No active alerts. Operational alerts and dispute escalations appear here.
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>}
      </main>
    </div>
  );
}

// Dock-style sidebar item: CSS scale on hover when collapsed + tooltip
function AdminNavItem({ item, isActive, onClick, badge, collapsed }) {
  return (
    <NavTooltip as="li" disabled={!collapsed} label={`${item.label}${badge ? ` · ${badge}` : ''}`}>
      <button
        onClick={onClick}
        className={`flex w-full items-center rounded-xl text-sm font-medium transition-colors ${
          collapsed ? 'py-2 justify-center' : 'px-2 py-2 justify-between'
        } ${isActive ? 'bg-white/15 text-white' : 'text-primary-200 hover:text-white hover:bg-white/10'}`}
      >
        <div className={`flex items-center ${collapsed ? '' : 'gap-3'}`}>
          <span
            className={`inline-flex shrink-0 items-center justify-center origin-bottom transition-all duration-300 ease-out ${
              collapsed ? 'group-hover/dock:scale-[1.15] group-hover/dock:-translate-y-1' : ''
            }`}
          >
            <FilledIcon name={item.icon} className={`${collapsed ? 'h-6 w-6' : 'h-4 w-4'} shrink-0 ${isActive ? 'text-white drop-shadow-md' : 'text-primary-200'}`} />
          </span>
          {!collapsed && item.label}
        </div>
        {!collapsed && badge && (
          <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">{badge}</span>
        )}
        {collapsed && badge && (
          <span className="absolute top-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-rose-600 flex items-center justify-center text-[8px] font-bold text-white leading-none">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </button>
    </NavTooltip>
  );
}

function AdminPanelHeader({ eyebrow, title, subtitle, children }) {
  return <PageHeader eyebrow={eyebrow} title={title} description={subtitle} actions={children} className="mb-6" />;
}

function AdminVerificationPanel() {
  const [providers, setProviders] = useState([]);
  const [docs, setDocs] = useState([]);
  const [busy, setBusy] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [toast, setToast] = useState(null);
  const [docFilter, setDocFilter] = useState('pending_review');

  const flash = (m, k = 'success') => { setToast({ msg: m, kind: k }); setTimeout(() => setToast(null), 2500); };
  const loadProviders = () => api.getAdminDashboard().then((d) => setProviders(d.providers || [])).catch(() => {});
  const loadDocs = () => api.getAdminKyc(docFilter === 'all' ? 'all' : docFilter).then(setDocs).catch(() => {});
  useEffect(() => { loadProviders(); }, []);
  useEffect(() => { loadDocs(); }, [docFilter]);

  const updateStatus = async (id, status) => {
    setBusy(id);
    try { await api.updateProviderStatus(id, status); flash(`Provider ${status}`); loadProviders(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const confirm = useConfirm();

  const verifyDoc = async (docId) => {
    setBusy(docId);
    try { await api.verifyKycDocument(docId); flash('Document verified.'); await loadDocs(); await loadProviders(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const rejectDoc = async (docId) => {
    const reason = await confirm({ title: 'Reject document', message: 'This reason is shared with the provider.', input: true, inputLabel: 'Reason for rejection', inputPlaceholder: 'At least 3 characters…', required: true, minLength: 3, confirmText: 'Reject', tone: 'danger' });
    if (!reason || reason.trim().length < 3) return;
    setBusy(docId);
    try { await api.rejectKycDocument(docId, reason.trim()); flash('Document rejected.'); await loadDocs(); await loadProviders(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const viewDoc = async (docId) => {
    setBusy(docId);
    try {
      const { blob } = await api.downloadKycDocument(docId);
      openBlobInNewTab(blob);
    } catch (e) {
      flash(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const filtered = providers.filter((p) => filter === 'all' || p.status === filter);
  const counts = {
    pending: providers.filter((p) => p.status === 'pending').length,
    docs_submitted: providers.filter((p) => p.status === 'docs_submitted').length,
    verified: providers.filter((p) => p.status === 'verified').length,
    suspended: providers.filter((p) => p.status === 'suspended').length,
  };
  const docCount = docs.filter((d) => d.status === 'pending_review').length;

  return (
    <div className="mx-auto max-w-[1600px] h-full flex flex-col w-full">
      <div className="shrink-0 space-y-6 mb-6">
        <Toast toast={toast} />
        <AdminPanelHeader eyebrow="Trust & safety" title="Provider verification" subtitle="Review KYC documents and storefront status before letting a provider go live." />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-8 pr-2 pb-2">
        {/* KYC DOCUMENTS REVIEW QUEUE */}
        <div className="rounded-3xl bg-white/75 border border-white/60 ring-1 ring-slate-200/50 shadow-glass p-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="font-serif text-xl font-bold text-slate-900">KYC documents</h2>
              <p className="text-xs text-slate-500 mt-0.5">{docCount} awaiting review</p>
            </div>
            <div className="flex gap-2">
              {[['pending_review', 'Pending'], ['verified', 'Verified'], ['rejected', 'Rejected'], ['all', 'All']].map(([k, l]) => (
                <button key={k} onClick={() => setDocFilter(k)} className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${docFilter === k ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600'}`}>{l}</button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            {docs.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-500 text-sm">No documents match.</div>}
            {docs.map((d) => (
              <div key={d.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900">{d.provider}</span>
                    <span className="text-[10px] uppercase tracking-widest text-slate-500">{d.type.replace(/_/g, ' ')}</span>
                    <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${d.status === 'verified' ? 'bg-emerald-500/15 text-emerald-700' : d.status === 'rejected' ? 'bg-rose-500/15 text-rose-700' : 'bg-amber-400/20 text-amber-800'}`}>{d.status.replace(/_/g, ' ')}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {d.fileName} · {Math.round(d.size / 1024)} KB · uploaded {new Date(d.uploadedAt).toLocaleString()}
                    {d.rejectionReason && <div className="text-rose-700 mt-0.5">Rejected: {d.rejectionReason}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" disabled={busy === d.id} onClick={() => viewDoc(d.id)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">View</button>
                  {d.status !== 'verified' && (
                    <button disabled={busy === d.id} onClick={() => verifyDoc(d.id)} className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 text-xs font-bold disabled:opacity-50">Verify</button>
                  )}
                  {d.status !== 'rejected' && (
                    <button disabled={busy === d.id} onClick={() => rejectDoc(d.id)} className="rounded-full border border-rose-200 text-rose-700 hover:bg-rose-50 px-4 py-1.5 text-xs font-bold disabled:opacity-50">Reject</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* PROVIDER STATUS OVERVIEW */}
        <div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            {[
              ['pending', 'Pending', 'amber'],
              ['docs_submitted', 'Docs submitted', 'sky'],
              ['verified', 'Verified', 'emerald'],
              ['suspended', 'Suspended', 'rose'],
            ].map(([s, label]) => (
              <button key={s} onClick={() => setFilter(s)} className={`rounded-2xl border p-5 text-left transition-colors ${filter === s ? 'border-primary-500 bg-primary-50' : 'border-slate-200 bg-white hover:border-primary-200'}`}>
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</div>
                <div className="text-3xl font-bold tabular-nums mt-1 text-slate-900">{counts[s] || 0}</div>
              </button>
            ))}
          </div>

          <div className="flex gap-2 mb-3 flex-wrap">
            {['pending', 'docs_submitted', 'verified', 'suspended', 'all'].map((s) => (
              <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase ${filter === s ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600'}`}>{s.replace(/_/g, ' ')}</button>
            ))}
          </div>

          <div className="space-y-3">
            {filtered.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No providers in this bucket.</div>}
            {filtered.map((p) => (
              <div key={p.id} className="rounded-2xl bg-white/90 border border-slate-200/60 p-5 flex flex-wrap justify-between items-start gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900">{p.name}</h3>
                    <span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-slate-100">{p.type}</span>
                    <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${p.status === 'verified' ? 'bg-emerald-500/15 text-emerald-700' : p.status === 'pending' ? 'bg-amber-400/20 text-amber-800' : p.status === 'docs_submitted' ? 'bg-primary-400/15 text-primary-500' : 'bg-rose-500/15 text-rose-700'}`}>{p.status.replace(/_/g, ' ')}</span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                    <span>{p.location} · {p.serviceCount} services ·</span>
                    {Number(p.rating) > 0 ? <span className="inline-flex items-center gap-1"><FilledIcon name="star" className="h-3 w-3 text-amber-500" />{p.rating} ({p.reviewCount} reviews)</span> : NO_RATING_LABEL}
                  </p>
                  <p className="text-sm text-slate-700 mt-2 line-clamp-2">{p.overview}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {p.status !== 'verified' && <button disabled={busy === p.id} onClick={() => updateStatus(p.id, 'verified')} className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 text-xs font-bold disabled:opacity-50">Approve</button>}
                  {p.status !== 'pending' && <button disabled={busy === p.id} onClick={() => updateStatus(p.id, 'pending')} className="rounded-full border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-1.5 text-xs font-bold disabled:opacity-50">Mark pending</button>}
                  {p.status !== 'suspended' && <button disabled={busy === p.id} onClick={() => updateStatus(p.id, 'suspended')} className="rounded-full border border-rose-200 hover:bg-rose-50 text-rose-700 px-4 py-1.5 text-xs font-bold disabled:opacity-50">Suspend</button>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const BLANK_NEW_USER = { name: '', email: '', phone: '', role: 'patient', providerType: 'clinic' };

function AdminUsersPanel() {
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(BLANK_NEW_USER);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  // Holds the just-provisioned account so the admin can copy the one-time temp
  // password (dev/test only — in production it's emailed, never returned).
  const [provisioned, setProvisioned] = useState(null);

  const [editing, setEditing] = useState(null);            // user being edited
  const [editForm, setEditForm] = useState({ name: '', phone: '' });
  const confirm = useConfirm();

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); };
  const load = () => api.getAdminDashboard().then((d) => setUsers(d.users || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.createUser({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        role: form.role,
        providerType: form.role === 'provider' ? form.providerType : undefined,
      });
      setProvisioned(res);
      setCreating(false);
      setForm(BLANK_NEW_USER);
      flash(res?.emailed ? 'User created — emailed to them; copy shown below.' : 'User created — email not configured; share the password below.');
      load();
    } catch (err) { flash(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const openEdit = (u) => { setEditing(u); setEditForm({ name: u.name || '', phone: u.phone || '' }); };

  const resetPwd = async (u) => {
    if (!(await confirm({ title: 'Reset password?', message: `A new one-time temporary password will be generated for ${u.name}.`, confirmText: 'Reset password' }))) return;
    setBusy(true);
    try {
      const res = await api.resetUserPassword(u.id);
      setProvisioned(res);   // surfaces the new temp password in the banner above
      flash(res?.emailed ? 'Password reset — emailed; copy shown below.' : 'Password reset — share the password below.');
    } catch (err) { flash(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.updateUser(editing.id, { name: editForm.name.trim(), phone: editForm.phone.trim() });
      flash('User updated.');
      setEditing(null);
      load();
    } catch (err) { flash(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const filtered = users.filter((u) => filter === 'all' || u.role === filter);
  return (
    <div className="mx-auto max-w-[1600px] h-full flex flex-col w-full">
      <div className="shrink-0 space-y-6 mb-6">
        <Toast toast={toast} />
        <AdminPanelHeader eyebrow="Operations" title="Users" subtitle={`${users.length} accounts on the platform.`}>
          <button onClick={() => { setProvisioned(null); setCreating(true); }} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold shadow-sm">+ New user</button>
        </AdminPanelHeader>

        {/* One-time credential banner. The temp password is shown to the admin
            (admin-only) so they can share it securely; it's also emailed to the
            user. Dismissable; never persisted. */}
        {provisioned?.temporaryPassword && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700">Account provisioned</div>
                <p className="mt-1 text-sm text-amber-900"><span className="font-bold">{provisioned.user?.name}</span> ({provisioned.user?.email}) · role <span className="font-bold">{provisioned.user?.role}</span></p>
                <p className="mt-2 text-sm text-amber-900">Temporary password — they set their own on first sign-in:</p>
                <code className="mt-1 inline-block rounded-lg bg-white border border-amber-300 px-3 py-1.5 font-mono text-sm text-slate-900 select-all">{provisioned.temporaryPassword}</code>
                <p className="mt-2 text-xs text-amber-700">
                  {provisioned.emailed
                    ? '✓ Also emailed to the user.'
                    : <><FilledIcon name="exclamation-circle" className="inline w-3.5 h-3.5 -mt-0.5 mr-1" />Email delivery is not configured — share this password with them securely.</>}
                </p>
              </div>
              <button onClick={() => setProvisioned(null)} className="shrink-0 text-amber-700 hover:text-amber-900 text-sm font-bold">Dismiss</button>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          {['all', 'patient', 'provider', 'corporate', 'admin'].map((r) => (
            <button key={r} onClick={() => setFilter(r)} className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase ${filter === r ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600'}`}>{r}</button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-6 pr-2 pb-2">
        <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/80 backdrop-blur-sm text-left text-xs uppercase tracking-wider text-slate-500 sticky top-0 z-10 shadow-sm">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Created</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3 text-slate-600">{u.phone}</td>
                  <td className="px-4 py-3"><span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-primary-50 text-primary-800">{u.role}</span></td>
                  <td className="px-4 py-3 text-slate-500">{u.createdAt?.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openEdit(u)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50">Edit</button>
                    <button onClick={() => resetPwd(u)} disabled={busy} className="ml-2 rounded-full border border-amber-200 text-amber-700 px-3 py-1 text-xs font-bold hover:bg-amber-50 disabled:opacity-50">Reset password</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create-user modal */}
      {creating && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm sm:p-6" onClick={() => !busy && setCreating(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="max-h-[calc(100vh-2rem)] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-6 shadow-2xl sm:max-h-[calc(100vh-3rem)]">
            <div>
              <h2 className="font-serif text-2xl font-bold text-slate-900">New user</h2>
              <p className="text-xs text-slate-500 mt-1">Provisions a patient or provider account with a one-time temporary password. Admin accounts can't be created here.</p>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Full name</span>
              <input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="Asha Verma" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Email</span>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="asha@example.com" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Phone <span className="font-normal lowercase text-slate-400">(optional)</span></span>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="+91 90000 00000" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Role</span>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none bg-white">
                <option value="patient">Patient</option>
                <option value="provider">Provider (creates a blank storefront)</option>
              </select>
            </label>
            {form.role === 'provider' && (
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Provider type</span>
                <select value={form.providerType} onChange={(e) => setForm({ ...form, providerType: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none bg-white">
                  <option value="clinic">Clinic</option>
                  <option value="hospital">Hospital</option>
                  <option value="diagnostic">Diagnostic centre</option>
                </select>
              </label>
            )}
            <div className="flex gap-3 pt-2">
              <button type="button" disabled={busy} onClick={() => setCreating(false)} className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Creating…' : 'Create user'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit-user modal — name + phone only (email/role are immutable here). */}
      {editing && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm sm:p-6" onClick={() => !busy && setEditing(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={saveEdit} className="max-h-[calc(100vh-2rem)] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-6 shadow-2xl sm:max-h-[calc(100vh-3rem)]">
            <div>
              <h2 className="font-serif text-2xl font-bold text-slate-900">Edit user</h2>
              <p className="text-xs text-slate-500 mt-1">Update the display name and phone. Email and role can't be changed here.</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
              <div className="font-bold text-slate-800">{editing.email}</div>
              <div className="mt-0.5 uppercase tracking-wider text-slate-400">Role · {editing.role}</div>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Full name</span>
              <input required minLength={2} maxLength={100} value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Phone</span>
              <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="+91 90000 00000" />
            </label>
            <div className="flex gap-3 pt-2">
              <button type="button" disabled={busy} onClick={() => setEditing(null)} className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const BLANK_NEW_COMPANY = { name: '', code: '', discountPercent: 10, hrName: '', hrEmail: '' };

const COMPANY_STATUS_STYLE = { active: 'bg-emerald-500/15 text-emerald-700', suspended: 'bg-orange-400/20 text-orange-800', expired: 'bg-slate-200 text-slate-600', deleted: 'bg-red-200 text-red-900' };

function CompanyDetailDrawer({ company, onClose, onChanged, flash }) {
  const [tab, setTab] = useState('profile');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...company });
  const [busy, setBusy] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const confirm = useConfirm();

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await api.updateAdminCompany(company.id, form); flash('Company updated.'); onChanged(); setEditing(false); }
    catch (er) { flash(er.message, 'error'); }
    finally { setBusy(false); }
  };

  const setStatus = async (status) => {
    if (!(await confirm({ title: `${status.charAt(0).toUpperCase() + status.slice(1)} company?`, message: `Set "${company.name}" status to ${status}?`, confirmText: status.charAt(0).toUpperCase() + status.slice(1), tone: status === 'deleted' ? 'danger' : undefined }))) return;
    setBusy(true);
    try {
      if (status === 'deleted') await api.deleteAdminCompany(company.id);
      else await api.updateAdminCompanyStatus(company.id, status);
      flash(`Company ${status}.`); onChanged(); onClose();
    } catch (er) { flash(er.message, 'error'); }
    finally { setBusy(false); }
  };

  const TABS = [{ id: 'profile', label: 'Profile' }, { id: 'hr', label: 'HR & Admin Contact' }, { id: 'coupon', label: 'Coupon & Agreement' }];

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/60 flex items-center justify-end" onClick={onClose}>
      <div className="bg-white w-full max-w-2xl h-full overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="sticky top-0 bg-white border-b border-slate-200 p-5 flex items-start justify-between z-10">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Company Profile</div>
            <h2 className="font-serif text-2xl font-bold text-slate-900">{company.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="font-mono text-sm text-slate-500">{company.code}</span>
              <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${COMPANY_STATUS_STYLE[company.status] || 'bg-slate-100 text-slate-600'}`}>{company.status || 'active'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2" onClick={(e) => { if (!e.target.closest('[data-actions]')) setActionsOpen(false); }}>
            <div className="relative" data-actions>
              <button onClick={() => setActionsOpen((v) => !v)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Actions ▾</button>
              {actionsOpen && (
                <div className="absolute right-0 top-full mt-1 w-48 rounded-xl border border-slate-200 bg-white shadow-lg z-20 py-1">
                  <button onClick={() => { setEditing(true); setActionsOpen(false); }} className="block w-full text-left px-4 py-2.5 text-xs font-semibold hover:bg-slate-50">Edit Company</button>
                  {company.status !== 'suspended' && <button onClick={() => { setActionsOpen(false); setStatus('suspended'); }} className="block w-full text-left px-4 py-2.5 text-xs font-semibold hover:bg-orange-50 text-orange-700">Suspend</button>}
                  {company.status === 'suspended' && <button onClick={() => { setActionsOpen(false); setStatus('active'); }} className="block w-full text-left px-4 py-2.5 text-xs font-semibold hover:bg-emerald-50 text-emerald-700">Activate</button>}
                  <hr className="border-slate-100 my-1" />
                  <button onClick={() => { setActionsOpen(false); setStatus('deleted'); }} className="block w-full text-left px-4 py-2.5 text-xs font-semibold hover:bg-rose-50 text-rose-700">Delete Company</button>
                </div>
              )}
            </div>
            <button onClick={onClose} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold hover:bg-slate-50">Close ×</button>
          </div>
        </header>

        <nav className="flex gap-1 border-b border-slate-200 px-5">
          {TABS.map((t) => (<button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-3 text-xs font-bold uppercase tracking-widest ${tab === t.id ? 'text-primary-700 border-b-2 border-primary-700' : 'text-slate-500 hover:text-slate-700'}`}>{t.label}</button>))}
        </nav>

        <div className="p-6 space-y-5 text-sm">
          {tab === 'profile' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div><span className="text-xs text-slate-500">Company Name</span><p className="font-semibold">{company.name}</p></div>
                <div><span className="text-xs text-slate-500">Coupon Code</span><p className="font-mono font-bold">{company.code}</p></div>
                <div><span className="text-xs text-slate-500">Industry</span><p className="font-semibold">{company.industry || '—'}</p></div>
                <div><span className="text-xs text-slate-500">GST Number</span><p className="font-semibold">{company.gstNumber || '—'}</p></div>
                <div><span className="text-xs text-slate-500">CIN Number</span><p className="font-semibold">{company.cinNumber || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Website</span><p className="font-semibold">{company.website || '—'}</p></div>
                <div className="col-span-2"><span className="text-xs text-slate-500">Address</span><p className="font-semibold">{[company.address, company.city, company.state, company.pinCode].filter(Boolean).join(', ') || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Employees</span><p className="font-bold">{company.employeeCount || 0}</p></div>
                <div><span className="text-xs text-slate-500">Joined</span><p className="font-semibold">{company.createdAt?.slice(0, 10) || '—'}</p></div>
              </div>
              <div className="rounded-2xl bg-primary-50 border border-primary-200 p-4 grid grid-cols-3 gap-3">
                <div><span className="text-xs text-primary-600">Discount Type</span><p className="font-bold text-primary-900 capitalize">{company.discountType || 'percent'}</p></div>
                <div><span className="text-xs text-primary-600">Discount Value</span><p className="font-bold text-primary-900">{company.discountType === 'fixed' ? `₹${company.discountValue}` : `${company.discountPercent || company.discountValue || 0}%`}</p></div>
                <div><span className="text-xs text-primary-600">Coupon Valid Until</span><p className="font-bold text-primary-900">{company.couponValidity || '—'}</p></div>
              </div>
            </>
          )}
          {tab === 'hr' && (
            <div className="grid grid-cols-1 gap-6">
              <div>
                <h4 className="font-bold text-slate-900 mb-3">HR Contact</h4>
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div><span className="text-xs text-slate-500">Name</span><p className="font-semibold">{company.hrName || '—'}</p></div>
                  <div><span className="text-xs text-slate-500">Mobile</span><p className="font-semibold">{company.hrPhone || '—'}</p></div>
                  <div className="col-span-2"><span className="text-xs text-slate-500">Email</span><p className="font-semibold">{company.hrEmail || '—'}</p></div>
                </div>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 mb-3">Admin Contact</h4>
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div><span className="text-xs text-slate-500">Name</span><p className="font-semibold">{company.adminName || '—'}</p></div>
                  <div><span className="text-xs text-slate-500">Mobile</span><p className="font-semibold">{company.adminPhone || '—'}</p></div>
                  <div className="col-span-2"><span className="text-xs text-slate-500">Email</span><p className="font-semibold">{company.adminEmail || '—'}</p></div>
                </div>
              </div>
            </div>
          )}
          {tab === 'coupon' && (
            <div className="grid grid-cols-2 gap-4">
              <div><span className="text-xs text-slate-500">Coupon Code</span><p className="font-mono font-bold text-lg">{company.code}</p></div>
              <div><span className="text-xs text-slate-500">Usage Limit</span><p className="font-semibold">{company.usageLimit || 'Unlimited'}</p></div>
              <div><span className="text-xs text-slate-500">Coupon Valid Until</span><p className="font-semibold">{company.couponValidity || '—'}</p></div>
              <div><span className="text-xs text-slate-500">Agreement Start</span><p className="font-semibold">{company.agreementStart || '—'}</p></div>
              <div><span className="text-xs text-slate-500">Agreement End</span><p className="font-semibold">{company.agreementEnd || '—'}</p></div>
              <div><span className="text-xs text-slate-500">Status</span><p><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${COMPANY_STATUS_STYLE[company.status] || 'bg-slate-100'}`}>{company.status || 'active'}</span></p></div>
            </div>
          )}
        </div>

        {editing && (
          <div className="fixed inset-0 z-[70] bg-slate-900/60 flex items-center justify-center p-6" onClick={() => setEditing(false)}>
            <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[calc(100vh-3rem)] w-full max-w-2xl space-y-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-6 shadow-2xl">
              <h3 className="font-serif text-2xl font-bold text-slate-900">Edit {company.name}</h3>
              <div className="grid grid-cols-2 gap-3">
                {[['Company Name','name'],['Coupon Code','code'],['Industry','industry'],['GST Number','gstNumber'],['CIN Number','cinNumber'],['Website','website'],['Address','address'],['City','city'],['State','state'],['PIN Code','pinCode'],['HR Name','hrName'],['HR Email','hrEmail'],['HR Phone','hrPhone'],['Admin Name','adminName'],['Admin Email','adminEmail'],['Admin Phone','adminPhone'],['Agreement Start','agreementStart'],['Agreement End','agreementEnd'],['Coupon Valid Until','couponValidity'],['Usage Limit','usageLimit']].map(([label, key]) => (
                  <label key={key} className={`block ${key === 'address' ? 'col-span-2' : ''}`}>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</span>
                    <input value={form[key] || ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                  </label>
                ))}
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Discount Type</span>
                  <select value={form.discountType || 'percent'} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <option value="percent">Percent (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Discount Value</span>
                  <input type="number" value={form.discountPercent || form.discountValue || ''} onChange={(e) => setForm({ ...form, discountPercent: Number(e.target.value), discountValue: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setEditing(false)} className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold">Cancel</button>
                <button type="submit" disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-2.5 text-sm font-bold disabled:opacity-50">{busy ? 'Saving…' : 'Save changes'}</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

function AdminCompaniesPanel() {
  const [companies, setCompanies] = useState([]);
  const [creating, setCreating] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [form, setForm] = useState(BLANK_NEW_COMPANY);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [provisioned, setProvisioned] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); };
  const load = () => api.getAdminCompanies().then((d) => setCompanies(Array.isArray(d) ? d : [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.createCompany({
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        discountPercent: Number(form.discountPercent),
        hrName: form.hrName.trim(),
        hrEmail: form.hrEmail.trim(),
      });
      setProvisioned(res);
      setCreating(false);
      setForm(BLANK_NEW_COMPANY);
      flash(res?.emailed ? 'Company created — HR emailed; copy shown below.' : 'Company created — share the HR password below.');
      load();
    } catch (err) { flash(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const filtered = companies.filter((c) => {
    const matchStatus = statusFilter === 'all' || (c.status || 'active') === statusFilter;
    const q = search.toLowerCase();
    return matchStatus && (!q || (c.name || '').toLowerCase().includes(q) || (c.code || '').toLowerCase().includes(q));
  });

  const counts = ['active','suspended','expired','deleted'].reduce((acc, s) => ({ ...acc, [s]: companies.filter((c) => (c.status || 'active') === s).length }), {});

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <Toast toast={toast} />
      <AdminPanelHeader eyebrow="Corporate" title="Companies" subtitle={`${companies.length} corporate accounts.`}>
        <button onClick={() => { setProvisioned(null); setCreating(true); }} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold shadow-sm">+ New company</button>
      </AdminPanelHeader>

      {provisioned?.temporaryPassword && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700">Company provisioned</div>
              <p className="mt-1 text-sm text-amber-900"><span className="font-bold">{provisioned.company?.name}</span> · code <span className="font-mono font-bold">{provisioned.company?.code}</span> · {provisioned.company?.discountPercent}% discount</p>
              <p className="mt-2 text-sm text-amber-900">HR sign-in <span className="font-bold">{provisioned.hr?.email}</span> · temporary password:</p>
              <code className="mt-1 inline-block rounded-lg bg-white border border-amber-300 px-3 py-1.5 font-mono text-sm text-slate-900 select-all">{provisioned.temporaryPassword}</code>
              <p className="mt-2 text-xs text-amber-700">{provisioned.emailed ? '✓ Also emailed to HR.' : <><FilledIcon name="exclamation-circle" className="inline w-3.5 h-3.5 -mt-0.5 mr-1" />Email delivery is not configured — share this with HR securely.</>}</p>
            </div>
            <button onClick={() => setProvisioned(null)} className="shrink-0 text-amber-700 hover:text-amber-900 text-sm font-bold">Dismiss</button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 items-center">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search company or code…" className="rounded-full border border-slate-200 px-4 py-2 text-sm focus:border-primary-500 focus:outline-none w-52" />
        {['all', 'active', 'suspended', 'expired', 'deleted'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest ${statusFilter === s ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            {s} {s !== 'all' ? `(${counts[s] || 0})` : ''}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/80 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Company</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Employees</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Agreement End</th><th className="px-4 py-3">Actions</th></tr>
          </thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No companies match this filter.</td></tr>}
            {filtered.map((c) => (
              <tr key={c.id} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                <td className="px-4 py-3 font-semibold text-slate-900 cursor-pointer hover:text-primary-700" onClick={() => setSelectedCompany(c)}>{c.name}</td>
                <td className="px-4 py-3 font-mono text-slate-700">{c.code}</td>
                <td className="px-4 py-3 text-slate-600">{c.discountType === 'fixed' ? `₹${c.discountValue}` : `${c.discountPercent || 0}%`}</td>
                <td className="px-4 py-3 text-slate-600">{c.employeeCount}</td>
                <td className="px-4 py-3"><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${COMPANY_STATUS_STYLE[c.status || 'active']}`}>{c.status || 'active'}</span></td>
                <td className="px-4 py-3 text-slate-500">{c.agreementEnd || '—'}</td>
                <td className="px-4 py-3">
                  <button onClick={() => setSelectedCompany(c)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100">View</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm sm:p-6" onClick={() => !busy && setCreating(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="max-h-[calc(100vh-2rem)] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-6 shadow-2xl sm:max-h-[calc(100vh-3rem)]">
            <div>
              <h2 className="font-serif text-2xl font-bold text-slate-900">New company</h2>
              <p className="text-xs text-slate-500 mt-1">Creates the company + an HR account. HR signs in with a one-time temporary password.</p>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Company name</span>
              <input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="Acme Technologies" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Coupon code</span>
                <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono" placeholder="ACME30" />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Discount %</span>
                <input required type="number" min={0} max={100} value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">HR contact name</span>
              <input required minLength={2} maxLength={100} value={form.hrName} onChange={(e) => setForm({ ...form, hrName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="Priya Sharma" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">HR email</span>
              <input required type="email" value={form.hrEmail} onChange={(e) => setForm({ ...form, hrEmail: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="hr@acme.com" />
            </label>
            <div className="flex gap-3 pt-2">
              <button type="button" disabled={busy} onClick={() => setCreating(false)} className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Creating…' : 'Create company'}</button>
            </div>
          </form>
        </div>
      )}

      {selectedCompany && (
        <CompanyDetailDrawer
          company={selectedCompany}
          onClose={() => setSelectedCompany(null)}
          onChanged={() => { load(); setSelectedCompany(null); }}
          flash={flash}
        />
      )}
    </div>
  );
}

function AdminProvidersPanel() {
  const [providers, setProviders] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [density, setDensity] = useState(() => {
    try { return window.localStorage.getItem('hospitra_admin_density') || 'comfortable'; }
    catch { return 'comfortable'; }
  });
  const [page, setPage] = useState(1);
  const [editingProvider, setEditingProvider] = useState(null);
  const [editForm, setEditForm] = useState({ type: 'clinic', specialties: '' });
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState(null);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [provisioned, setProvisioned] = useState(null);
  const confirm = useConfirm();
  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2500); };
  const load = () => api.getAdminDashboard().then((d) => setProviders((d.providers || []).filter((p) => p.status !== 'deleted'))).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => {
    try { window.localStorage.setItem('hospitra_admin_density', density); }
    catch { /* Storage may be unavailable in private/restricted browser contexts. */ }
  }, [density]);

  const setStatus = async (id, status) => {
    setBusy(id);
    try { await api.updateProviderStatus(id, status); flash(`Provider ${status}.`); load(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const handleDelete = async (p) => {
    if (!(await confirm({ title: 'Delete provider?', message: `Are you sure you want to delete "${p.name}"? This action cannot be undone.`, confirmText: 'Delete', tone: 'danger' }))) return;
    setBusy(p.id);
    try { await api.deleteProvider(p.id); flash('Provider deleted.'); load(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const openEdit = (p) => { setEditingProvider(p); setEditForm({ type: p.type || 'clinic', specialties: (p.specialties || []).join(', ') }); };
  const submitEdit = async (e) => {
    e.preventDefault();
    setBusy(editingProvider.id);
    try {
      await api.updateProvider(editingProvider.id, { type: editForm.type, specialties: editForm.specialties.split(',').map((s) => s.trim()).filter(Boolean) });
      flash('Provider updated.'); setEditingProvider(null); load();
    } catch (er) { flash(er.message, 'error'); }
    finally { setBusy(null); }
  };

  const handleResetPassword = async (p) => {
    if (!(await confirm({ title: 'Reset password?', message: `Reset password for "${p.name}"? A new temporary password will be generated.`, confirmText: 'Reset' }))) return;
    setBusy(p.id);
    try {
      const ownerUser = p.ownerUserId || p.userId;
      if (ownerUser) {
        const res = await api.resetUserPassword(ownerUser);
        setProvisioned(res);
        flash(res?.emailed ? 'Password reset — emailed; copy shown below.' : 'Password reset — share the password below.');
      } else flash('No owner user linked to this provider.', 'error');
    } catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const filtered = providers.filter((p) => {
    const matchStatus = statusFilter === 'all' || p.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch = !q || (p.name || '').toLowerCase().includes(q) || (p.location || '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const counts = ['verified', 'pending', 'suspended', 'hidden', 'rejected'].reduce((acc, s) => ({ ...acc, [s]: providers.filter((p) => p.status === s).length }), {});
  const pageSize = density === 'compact' ? 15 : 9;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleProviders = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => { setPage(1); }, [search, statusFilter, density]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <Toast toast={toast} />
      <AdminPanelHeader eyebrow="Operations" title="Providers" subtitle={`${providers.length} active provider records. Deleted providers are retained only in the audit trail.`} />

      {provisioned?.temporaryPassword && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700">Password reset</div>
              <p className="mt-1 text-sm text-amber-900">Temporary password for the provider's owner account:</p>
              <code className="mt-1 inline-block rounded-lg bg-white border border-amber-300 px-3 py-1.5 font-mono text-sm text-slate-900 select-all">{provisioned.temporaryPassword}</code>
              <p className="mt-2 text-xs text-amber-700">
                {provisioned.emailed ? '✓ Also emailed to the user.' : <><FilledIcon name="exclamation-circle" className="inline w-3.5 h-3.5 -mt-0.5 mr-1" />Email not configured — share this password securely.</>}
              </p>
            </div>
            <button onClick={() => setProvisioned(null)} className="shrink-0 text-amber-700 hover:text-amber-900 text-sm font-bold">Dismiss</button>
          </div>
        </div>
      )}

      <Toolbar label="Search and filter providers">
        <label className="relative block min-w-0 sm:w-72">
          <span className="sr-only">Search providers</span>
          <FilledIcon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or location…" className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-100" />
        </label>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 sm:mt-0 sm:justify-end sm:pb-0" aria-label="Filter providers by status">
          {['all', 'verified', 'pending', 'suspended', 'hidden', 'rejected'].map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)} className={`shrink-0 rounded-full px-3 py-2 text-[10px] font-bold uppercase tracking-widest transition-colors ${statusFilter === s ? 'bg-primary-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-primary-50 hover:text-primary-700'}`}>
              {s} {s !== 'all' && counts[s] !== undefined ? `(${counts[s]})` : ''}
            </button>
          ))}
          <span className="mx-1 w-px shrink-0 bg-slate-200" aria-hidden="true" />
          {['comfortable', 'compact'].map((option) => (
            <button key={option} onClick={() => setDensity(option)} aria-pressed={density === option} className={`shrink-0 rounded-full px-3 py-2 text-[10px] font-bold uppercase tracking-widest ${density === option ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{option}</button>
          ))}
        </div>
      </Toolbar>

      {filtered.length === 0 && <EmptyState icon="building" title="No providers match" description="Try another name, location, or status filter." />}

      <div className={`grid md:grid-cols-2 xl:grid-cols-3 ${density === 'compact' ? 'gap-3' : 'gap-4'}`} onClick={() => setOpenDropdownId(null)}>
        {visibleProviders.map((p) => {
          const initials = p.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
          const statusBorder = { verified: 'border-l-emerald-400', pending: 'border-l-amber-400', suspended: 'border-l-orange-400', hidden: 'border-l-slate-300', rejected: 'border-l-rose-400' };
          return (
          <article key={p.id} className={`rounded-2xl border-l-4 border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${density === 'compact' ? 'p-3' : 'p-4'} ${statusBorder[p.status] || 'border-l-slate-200'}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-100 to-primary-200 text-primary-700 text-sm font-bold">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h3 className="line-clamp-2 font-bold leading-snug text-slate-900">{p.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{p.location || 'Address not provided'} · <span className="capitalize">{p.type}</span></p>
                  {p.specialties?.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {p.specialties.slice(0, 3).map((s) => (
                        <span key={s} className="rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide">{s}</span>
                      ))}
                      {p.specialties.length > 3 && <span className="text-[9px] text-slate-400">+{p.specialties.length - 3}</span>}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusPill tone={p.status === 'verified' ? 'success' : p.status === 'pending' ? 'warning' : p.status === 'rejected' ? 'danger' : 'neutral'}>{p.status}</StatusPill>
                <div className="relative">
                  <button
                    disabled={busy === p.id}
                    onClick={(e) => { e.stopPropagation(); setOpenDropdownId(openDropdownId === p.id ? null : p.id); }}
                    className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Actions ▾
                  </button>
                  {openDropdownId === p.id && (
                    <div className="absolute right-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                      <button onClick={() => { openEdit(p); setOpenDropdownId(null); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs font-medium hover:bg-slate-50"><FilledIcon name="document-text" className="h-4 w-4 text-slate-400" />Edit details</button>
                      <button onClick={() => { handleResetPassword(p); setOpenDropdownId(null); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs font-medium hover:bg-slate-50"><FilledIcon name="secure" className="h-4 w-4 text-slate-400" />Reset password</button>
                      <hr className="border-slate-100" />
                      {p.status !== 'hidden' && <button onClick={() => { setStatus(p.id, 'hidden'); setOpenDropdownId(null); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs font-medium text-slate-600 hover:bg-slate-50"><FilledIcon name="search" className="h-4 w-4" />Hide provider</button>}
                      {p.status !== 'suspended' && <button onClick={() => { setStatus(p.id, 'suspended'); setOpenDropdownId(null); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs font-medium text-orange-700 hover:bg-orange-50"><FilledIcon name="exclamation-circle" className="h-4 w-4" />Suspend provider</button>}
                      {(p.status === 'hidden' || p.status === 'suspended') && <button onClick={() => { setStatus(p.id, 'verified'); setOpenDropdownId(null); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50"><FilledIcon name="check" className="h-4 w-4" />Activate provider</button>}
                      <hr className="border-slate-100" />
                      <button onClick={() => { handleDelete(p); setOpenDropdownId(null); }} className="flex w-full items-center gap-2 rounded-b-xl px-4 py-2.5 text-left text-xs font-medium text-rose-700 hover:bg-rose-50"><FilledIcon name="exclamation-circle" className="h-4 w-4" />Delete provider</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-center"><div className="font-bold text-slate-900 text-base">{p.serviceCount || 0}</div><div className="text-[10px] text-slate-500 uppercase tracking-wide mt-0.5">Services</div></div>
              <div className="rounded-xl bg-amber-50 border border-amber-100 p-2.5 text-center"><div className="flex items-center justify-center gap-1 font-bold text-amber-800 text-base"><FilledIcon name="star" className="h-4 w-4" /> {p.rating || '—'}</div><div className="text-[10px] text-amber-600 uppercase tracking-wide mt-0.5">Rating</div></div>
              <div className="rounded-xl bg-primary-50 border border-primary-100 p-2.5 text-center"><div className="font-bold text-primary-800 text-base">₹{p.minPrice || 0}</div><div className="text-[10px] text-primary-600 uppercase tracking-wide mt-0.5">Min price</div></div>
            </div>
          </article>
          );
        })}
      </div>

      {filtered.length > pageSize && (
        <nav className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3" aria-label="Provider pages">
          <p className="text-xs text-slate-500">Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page === 1} className="min-h-11 rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40">Previous</button>
            <span className="min-w-16 text-center text-xs font-bold text-slate-600">{page} / {pageCount}</span>
            <button type="button" onClick={() => setPage((value) => Math.min(pageCount, value + 1))} disabled={page === pageCount} className="min-h-11 rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40">Next</button>
          </div>
        </nav>
      )}

      <Modal
        open={Boolean(editingProvider)}
        onClose={() => setEditingProvider(null)}
        closeDisabled={Boolean(editingProvider && busy === editingProvider.id)}
        title={editingProvider ? `Edit ${editingProvider.name}` : 'Edit provider'}
        description="Update the provider type and specialties shown across Hospitra."
        maxWidth="max-w-md"
        footer={editingProvider && <><button type="button" onClick={() => setEditingProvider(null)} className="min-h-11 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-bold">Cancel</button><button type="submit" form="edit-provider-form" disabled={busy === editingProvider.id} className="min-h-11 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-800 disabled:opacity-50">{busy === editingProvider.id ? 'Saving…' : 'Save'}</button></>}
      >
        {editingProvider && (
          <form id="edit-provider-form" onSubmit={submitEdit} className="space-y-4">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Type</span>
              <select value={editForm.type} onChange={(e) => setEditForm({ ...editForm, type: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="clinic">Clinic</option>
                <option value="hospital">Hospital</option>
                <option value="diagnostic">Diagnostic centre</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Specialties (comma-separated)</span>
              <input value={editForm.specialties} onChange={(e) => setEditForm({ ...editForm, specialties: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="Cardiology, Orthopaedics" />
            </label>
          </form>
        )}
      </Modal>
    </div>
  );
}

function BookingDetailModal({ bookingId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const confirm = useConfirm();
  const load = () => api.getAdminBooking(bookingId).then(setDetail).catch(() => setDetail(null)).finally(() => setLoading(false));
  useEffect(() => {
    setLoading(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  const cancellable = ['pending', 'confirmed'].includes(detail?.booking?.status);
  const cancelBooking = async () => {
    if (!(await confirm({ title: 'Cancel this booking?', message: `${detail.booking.bookingId} will be cancelled and the patient notified.`, confirmText: 'Cancel booking', tone: 'danger' }))) return;
    setCancelling(true);
    try { await api.cancelBooking(detail.booking.id || detail.booking.bookingId); await load(); }
    catch { /* detail view keeps prior state; admin can retry */ }
    finally { setCancelling(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/60 flex items-center justify-end" onClick={onClose}>
      <div className="bg-white w-full max-w-2xl h-full overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="sticky top-0 bg-white border-b border-slate-200 p-5 flex items-center justify-between z-10">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Booking Detail</div>
            <h2 className="font-serif text-2xl font-bold text-slate-900">{detail?.booking?.bookingId || bookingId}</h2>
          </div>
          <button onClick={onClose} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold hover:bg-slate-50">Close ×</button>
        </header>
        {loading && <div className="p-8 text-center text-slate-500">Loading…</div>}
        {!loading && !detail && <div className="p-8 text-center text-rose-600">Failed to load booking details.</div>}
        {!loading && detail && (
          <div className="p-6 space-y-6">
            {/* Patient */}
            <section>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-primary-700 mb-3">Patient Details</h3>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-slate-500">Name</span><p className="font-semibold">{detail.patient?.name || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Age</span><p className="font-semibold">{detail.patient?.age || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Gender</span><p className="font-semibold">{detail.patient?.gender || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Mobile</span><p className="font-semibold">{detail.patient?.phone || '—'}</p></div>
                <div className="col-span-2"><span className="text-xs text-slate-500">Email</span><p className="font-semibold">{detail.patient?.email || '—'}</p></div>
                <div><span className="text-xs text-slate-500">User ID</span><p className="font-mono text-xs text-slate-600">{detail.patient?.id || '—'}</p></div>
              </div>
            </section>
            {/* Booking */}
            <section>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-primary-700 mb-3">Booking Details</h3>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-slate-500">Booking ID</span><p className="font-mono font-bold">{detail.booking?.bookingId}</p></div>
                <div><span className="text-xs text-slate-500">Status</span><p><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${detail.booking?.status === 'completed' ? 'bg-emerald-500/15 text-emerald-700' : detail.booking?.status === 'cancelled' ? 'bg-rose-500/15 text-rose-700' : 'bg-amber-400/20 text-amber-800'}`}>{detail.booking?.status}</span></p></div>
                <div><span className="text-xs text-slate-500">Booked On</span><p className="font-semibold">{detail.booking?.createdAt?.slice(0, 10) || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Appointment Date</span><p className="font-semibold">{detail.booking?.date || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Slot</span><p className="font-semibold">{detail.booking?.slot || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Service</span><p className="font-semibold">{detail.booking?.serviceLabel || detail.service?.name || detail.package?.name || detail.universalPackage?.name || '—'}</p></div>
                {detail.booking?.completionDate && <div><span className="text-xs text-slate-500">Completed</span><p className="font-semibold">{detail.booking.completionDate?.slice(0, 10)}</p></div>}
              </div>
              {cancellable && (
                <button onClick={cancelBooking} disabled={cancelling} className="mt-3 rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                  {cancelling ? 'Cancelling…' : 'Cancel booking'}
                </button>
              )}
            </section>
            {/* Provider */}
            <section>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-primary-700 mb-3">Provider Details</h3>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2"><span className="text-xs text-slate-500">Name</span><p className="font-semibold">{detail.provider?.name || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Type</span><p className="font-semibold capitalize">{detail.provider?.type || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Status</span><p className="font-semibold">{detail.provider?.status || '—'}</p></div>
                <div className="col-span-2"><span className="text-xs text-slate-500">Address</span><p className="font-semibold">{detail.provider?.location || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Phone</span><p className="font-semibold">{detail.provider?.phone || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Email</span><p className="font-semibold">{detail.provider?.email || '—'}</p></div>
              </div>
            </section>
            {/* Payment */}
            <section>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-primary-700 mb-3">Payment Details</h3>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-slate-500">Method</span><p className="font-semibold">{detail.payment?.method || '—'}</p></div>
                <div><span className="text-xs text-slate-500">Status</span><p><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${detail.payment?.status === 'paid' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{detail.payment?.status || '—'}</span></p></div>
                <div><span className="text-xs text-slate-500">Amount</span><p className="font-bold">₹{(detail.payment?.amount || 0).toLocaleString('en-IN')}</p></div>
                <div><span className="text-xs text-slate-500">Discount</span><p className="font-semibold">₹{(detail.payment?.discount || 0).toLocaleString('en-IN')}</p></div>
                <div><span className="text-xs text-slate-500">Final Amount</span><p className="font-bold text-emerald-700">₹{(detail.payment?.finalAmount || 0).toLocaleString('en-IN')}</p></div>
                {detail.payment?.coupon && <div><span className="text-xs text-slate-500">Coupon</span><p className="font-mono font-bold">{detail.payment.coupon}</p></div>}
                {detail.payment?.transactionId && <div className="col-span-2"><span className="text-xs text-slate-500">Transaction ID</span><p className="font-mono text-xs">{detail.payment.transactionId}</p></div>}
              </div>
            </section>
            {/* Reports */}
            {detail.reports?.length > 0 && (
              <section>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-primary-700 mb-3">Reports</h3>
                <div className="space-y-2">
                  {detail.reports.map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3">
                      <div><p className="text-sm font-semibold">{r.title || r.reportType || 'Report'}</p><p className="text-xs text-slate-500">{[r.reportType, r.uploadedAt?.slice(0, 10)].filter(Boolean).join(' · ')}</p></div>
                      {r.hasFile && <button type="button" onClick={() => api.openReportFile(r.id, r.title || 'medical-report', true).catch(() => {})} className="rounded-full bg-primary-700 text-white px-3 py-1.5 text-xs font-bold hover:bg-primary-800">Download</button>}
                    </div>
                  ))}
                </div>
              </section>
            )}
            {/* Service delivery */}
            <section>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-primary-700 mb-3">Service Delivery</h3>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-slate-500">Service Delivered</span><p className="font-semibold">{detail.booking?.serviceDelivered ? 'Yes' : 'No'}</p></div>
                <div><span className="text-xs text-slate-500">Report Uploaded</span><p className="font-semibold">{detail.booking?.reportUploaded ? 'Yes' : 'No'}</p></div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function AdminPaymentsPanel() {
  const [data, setData] = useState({ bookings: [], analytics: {} });
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  useEffect(() => { api.getAdminDashboard().then(setData).catch(() => {}); }, []);

  const bookings = data.bookings || [];
  const total = bookings.reduce((s, b) => s + (b.amount || 0), 0);
  const paid = bookings.filter((b) => b.paymentStatus === 'paid').length;
  const cancelled = bookings.filter((b) => b.status === 'cancelled').length;

  const filtered = bookings.filter((b) => {
    const matchStatus = statusFilter === 'all' || b.paymentStatus === statusFilter || b.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch = !q || (b.bookingId || '').toLowerCase().includes(q) || (b.provider?.name || '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <AdminPanelHeader eyebrow="Operations" title="Payments" subtitle="Click any row to view full patient, provider, and payment details." />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Total Bookings</div>
          <div className="text-3xl font-bold tabular-nums text-slate-900 mt-1">{bookings.length}</div>
          <div className="mt-2 h-1 w-full rounded-full bg-slate-100"><div className="h-1 rounded-full bg-slate-400" style={{ width: '100%' }} /></div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">Paid</div>
          <div className="text-3xl font-bold tabular-nums text-emerald-800 mt-1">{paid}</div>
          <div className="mt-2 h-1 w-full rounded-full bg-emerald-100"><div className="h-1 rounded-full bg-emerald-500" style={{ width: bookings.length ? `${Math.round((paid / bookings.length) * 100)}%` : '0%' }} /></div>
        </div>
        <div className="rounded-2xl border border-primary-200 bg-primary-50 p-5">
          <div className="text-[10px] font-bold uppercase tracking-widest text-primary-600">Gross Revenue</div>
          <div className="text-2xl font-bold tabular-nums text-primary-800 mt-1">₹{total.toLocaleString('en-IN')}</div>
          <div className="mt-2 text-[10px] text-primary-500">Avg ₹{bookings.length ? Math.round(total / bookings.length).toLocaleString('en-IN') : 0} / booking</div>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <div className="text-[10px] font-bold uppercase tracking-widest text-rose-600">Cancelled</div>
          <div className="text-3xl font-bold tabular-nums text-rose-800 mt-1">{cancelled}</div>
          <div className="mt-2 h-1 w-full rounded-full bg-rose-100"><div className="h-1 rounded-full bg-rose-500" style={{ width: bookings.length ? `${Math.round((cancelled / bookings.length) * 100)}%` : '0%' }} /></div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search booking ID or provider…" className="rounded-full border border-slate-200 px-4 py-2 text-sm focus:border-primary-500 focus:outline-none w-60" />
        {['all', 'paid', 'not_required', 'pending', 'completed', 'cancelled'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest ${statusFilter === s ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{s.replace('_', ' ')}</button>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/80 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Booking</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Booking Status</th></tr>
          </thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No bookings match this filter.</td></tr>}
            {filtered.map((b) => (
              <tr key={b.id} className="border-t border-slate-200/60 hover:bg-primary-50/50 cursor-pointer" onClick={() => setSelectedBookingId(b.id || b.bookingId)}>
                <td className="px-4 py-3 font-mono font-bold text-primary-700 hover:underline">{b.bookingId}</td>
                <td className="px-4 py-3 text-slate-700">{b.provider?.name || '—'}</td>
                <td className="px-4 py-3 text-slate-500">{b.date || b.createdAt?.slice(0, 10) || '—'}</td>
                <td className="px-4 py-3 font-bold">₹{(b.amount || 0).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-slate-600">{b.paymentMethod || '—'}</td>
                <td className="px-4 py-3"><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${b.paymentStatus === 'paid' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{b.paymentStatus}</span></td>
                <td className="px-4 py-3"><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${b.status === 'completed' ? 'bg-emerald-500/15 text-emerald-700' : b.status === 'cancelled' ? 'bg-rose-500/15 text-rose-700' : 'bg-amber-400/20 text-amber-800'}`}>{b.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selectedBookingId && <BookingDetailModal bookingId={selectedBookingId} onClose={() => setSelectedBookingId(null)} />}
    </div>
  );
}

function AdminReviewsPanel() {
  const [reviews, setReviews] = useState([]);
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState(null);

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2500); };
  const confirm = useConfirm();
  const load = () => api.getAdminReviews().then((d) => setReviews((d || []).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')))).catch(() => {});
  useEffect(() => { load(); }, []);

  const hide = async (id) => {
    const reason = await confirm({ title: 'Hide review', message: 'Optionally note why (kept in the audit trail).', input: true, inputLabel: 'Reason (optional)', confirmText: 'Hide review' });
    if (reason === null) return;
    setBusy(id);
    try { await api.hideReview(id, reason); flash('Review hidden'); load(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };
  const restore = async (id) => {
    setBusy(id);
    try { await api.restoreReview(id); flash('Review restored'); load(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };
  const remove = async (id) => {
    if (!(await confirm({ title: 'Delete review?', message: 'This permanently deletes the review.', confirmText: 'Delete', tone: 'danger' }))) return;
    setBusy(id);
    try { await api.deleteReview(id); flash('Review deleted'); load(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const filtered = reviews.filter((r) => filter === 'all' || (filter === 'visible' && !r.hidden) || (filter === 'hidden' && r.hidden));
  const counts = { all: reviews.length, visible: reviews.filter((r) => !r.hidden).length, hidden: reviews.filter((r) => r.hidden).length };

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <Toast toast={toast} />
      <AdminPanelHeader eyebrow="Trust & safety" title="Reviews queue" subtitle={`${counts.visible} visible · ${counts.hidden} hidden · ${counts.all} total`} />

      <div className="flex gap-2">
        {['all', 'visible', 'hidden'].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${filter === s ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{s} ({counts[s]})</button>
        ))}
      </div>

      {filtered.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No reviews in this bucket.</div>}
      <div className="space-y-3">
        {filtered.map((r) => (
          <div key={r.id} className={`rounded-2xl border p-5 ${r.hidden ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-white'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900">{r.userName} → {r.provider || '—'}</h3>
                  {r.hidden && <span className="rounded-full bg-rose-500/15 text-rose-700 text-[10px] uppercase font-bold px-2 py-0.5">Hidden</span>}
                </div>
                <p className="text-xs text-slate-500 mt-1">Booking {r.bookingId} · {new Date(r.createdAt).toLocaleString()}</p>
              </div>
              <span className="text-amber-500 text-sm">{'★'.repeat(r.rating || 0)}</span>
            </div>
            {r.comment && <p className="mt-3 text-sm text-slate-700">{r.comment}</p>}
            {r.hiddenReason && <p className="mt-2 text-xs text-rose-700">Hidden because: {r.hiddenReason}</p>}
            <div className="mt-3 flex gap-2">
              {r.hidden ? (
                <button disabled={busy === r.id} onClick={() => restore(r.id)} className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 text-xs font-bold disabled:opacity-50">Restore</button>
              ) : (
                <button disabled={busy === r.id} onClick={() => hide(r.id)} className="rounded-full bg-amber-500 hover:bg-amber-600 text-white px-4 py-1.5 text-xs font-bold disabled:opacity-50">Hide</button>
              )}
              <button disabled={busy === r.id} onClick={() => remove(r.id)} className="rounded-full border border-rose-200 hover:bg-rose-50 text-rose-700 px-4 py-1.5 text-xs font-bold disabled:opacity-50">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminAuditPanel() {
  const [events, setEvents] = useState([]);
  useEffect(() => { api.getNotifications().then(setEvents).catch(() => {}); }, []);
  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <AdminPanelHeader eyebrow="Compliance" title="DPDP audit log" subtitle="Every notification dispatched is logged here for compliance review." />
      <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/80 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Delivery</th><th className="px-4 py-3">When</th></tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                <td className="px-4 py-3"><span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-primary-50 text-primary-800">{e.channel}</span></td>
                <td className="px-4 py-3 text-slate-900 font-semibold">{e.title}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{e.userId}</td>
                <td className="px-4 py-3"><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${e.delivery === 'sent' ? 'bg-emerald-500/15 text-emerald-700' : e.delivery === 'failed' ? 'bg-rose-500/15 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{e.delivery || 'queued'}</span></td>
                <td className="px-4 py-3 text-slate-500">{new Date(e.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AdminContentPanel() {
  const [data, setData] = useState({ partnerLeads: [], corporateRequests: [] });
  useEffect(() => { api.getAdminDashboard().then(setData).catch(() => {}); }, []);
  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <AdminPanelHeader eyebrow="Platform" title="Inbound leads" subtitle={`${(data.partnerLeads || []).length} partner inquiries · ${(data.corporateRequests || []).length} corporate requests`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Provider partner leads</h3>
          <div className="space-y-2">
            {(data.partnerLeads || []).length === 0 && <p className="text-sm text-slate-500">No leads yet.</p>}
            {(data.partnerLeads || []).map((l) => (
              <div key={l.id} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
                <h4 className="font-semibold text-slate-900">{l.name} ({l.providerType})</h4>
                <p className="text-xs text-slate-500">{l.email} · {l.phone}</p>
                {l.message && <p className="mt-2 text-sm text-slate-700">{l.message}</p>}
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Corporate requests</h3>
          <div className="space-y-2">
            {(data.corporateRequests || []).length === 0 && <p className="text-sm text-slate-500">No requests yet.</p>}
            {(data.corporateRequests || []).map((l) => (
              <div key={l.id} className="rounded-2xl border border-slate-200/60 bg-white/90 p-4">
                <h4 className="font-semibold text-slate-900">{l.company} ({l.employeeCount} employees)</h4>
                <p className="text-xs text-slate-500">{l.contactName} · {l.email} · {l.phone}</p>
                {l.message && <p className="mt-2 text-sm text-slate-700">{l.message}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const BLANK_UPKG = { name: '', description: '', indicativePrice: '', components: '', cities: '', consultationIncluded: false, reportsIncluded: true };

function PackageProviderMapper({ pkg, allProviders, onSave, flash }) {
  const [selected, setSelected] = useState(new Set(pkg.mappedProviderIds || []));
  const [busy, setBusy] = useState(false);
  const [providerSearch, setProviderSearch] = useState('');
  const toggle = (id) => setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const save = async () => {
    setBusy(true);
    try { await api.updateUniversalPackageProviders(pkg.id, [...selected]); flash('Provider mapping saved.'); onSave(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };
  const visible = allProviders.filter((p) => !providerSearch || p.name.toLowerCase().includes(providerSearch.toLowerCase()) || (p.location || '').toLowerCase().includes(providerSearch.toLowerCase()));
  const allVisibleSelected = visible.length > 0 && visible.every((p) => selected.has(p.id));
  const selectAll = () => setSelected((prev) => { const n = new Set(prev); visible.forEach((p) => n.add(p.id)); return n; });
  const deselectAll = () => setSelected((prev) => { const n = new Set(prev); visible.forEach((p) => n.delete(p.id)); return n; });
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">Select which providers participate in this package.</p>
      <input
        value={providerSearch}
        onChange={(e) => setProviderSearch(e.target.value)}
        placeholder="Search providers…"
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500">{selected.size} of {allProviders.length} selected</span>
        <div className="flex gap-2">
          <button type="button" onClick={selectAll} className="text-[10px] font-bold text-primary-700 hover:underline">Select all{providerSearch ? ' filtered' : ''}</button>
          <span className="text-slate-300">|</span>
          <button type="button" onClick={deselectAll} className="text-[10px] font-bold text-rose-600 hover:underline">Clear{providerSearch ? ' filtered' : ''}</button>
        </div>
      </div>
      <div className="max-h-56 overflow-y-auto space-y-1 border border-slate-200 rounded-xl p-2">
        {visible.length === 0 && <p className="text-xs text-slate-400 py-3 text-center">No providers match.</p>}
        {visible.map((p) => (
          <label key={p.id} className={`flex items-center gap-2.5 cursor-pointer rounded-lg px-2 py-1.5 transition-colors ${selected.has(p.id) ? 'bg-primary-50 border border-primary-100' : 'hover:bg-slate-50'}`}>
            <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="accent-primary-700 h-4 w-4" />
            <div className="min-w-0">
              <span className="text-sm font-semibold text-slate-800">{p.name}</span>
              <span className="ml-2 text-xs text-slate-400 capitalize">{p.type} · {p.location}</span>
            </div>
          </label>
        ))}
      </div>
      <button onClick={save} disabled={busy} className="w-full rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-2 text-sm font-bold disabled:opacity-50 transition-colors">{busy ? 'Saving…' : `Save mapping (${selected.size} providers)`}</button>
    </div>
  );
}

// Platform-wide report tracking (report flow: provider upload → auto-sync to
// user / corporate / super-admin dashboards). Read-only oversight list.
function AdminReportsPanel() {
  const [reports, setReports] = useState(null);
  const [typeFilter, setTypeFilter] = useState('All');
  useEffect(() => {
    api.getAdminReports().then((d) => setReports(Array.isArray(d) ? d : [])).catch(() => setReports([]));
  }, []);
  const types = ['All', ...new Set((reports || []).map((r) => r.reportType).filter(Boolean))];
  const visible = (reports || []).filter((r) => typeFilter === 'All' || r.reportType === typeFilter);
  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <AdminPanelHeader eyebrow="Operations" title="Reports" subtitle="Every report uploaded across the platform — synced to patients and admins; corporate dashboards receive aggregate counts only." />
      <div className="flex flex-wrap gap-2">
        {types.map((t) => (
          <button key={t} onClick={() => setTypeFilter(t)} className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${typeFilter === t ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{t}</button>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-white/80 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Report</th><th className="px-4 py-3">Patient</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Booking</th><th className="px-4 py-3">Uploaded</th><th className="px-4 py-3 text-right">File</th></tr>
          </thead>
          <tbody>
            {reports === null && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading reports…</td></tr>}
            {reports !== null && visible.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No reports uploaded yet.</td></tr>}
            {visible.map((r) => (
              <tr key={r.id} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{r.title}</div>
                  <div className="text-xs text-slate-400">{[r.reportType, r.packageName || r.serviceName].filter(Boolean).join(' · ')}</div>
                </td>
                <td className="px-4 py-3 text-slate-600">{r.patientName || '—'}</td>
                <td className="px-4 py-3 text-slate-600">{r.providerName || '—'}</td>
                <td className="px-4 py-3">
                  <div className="font-mono text-xs text-slate-600">{r.bookingId}</div>
                  {r.bookingStatus && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${r.bookingStatus === 'completed' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{r.bookingStatus}</span>}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.uploadedAt ? new Date(r.uploadedAt).toLocaleDateString('en-IN') : '—'}</td>
                <td className="px-4 py-3 text-right">
                  {r.hasFile ? <button type="button" onClick={() => api.openReportFile(r.id, r.title).catch(() => {})} className="rounded-full bg-primary-600 text-white px-3 py-1.5 text-[11px] font-bold hover:bg-primary-700">View</button> : <span className="text-xs text-slate-400">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AdminUniversalPackagesPanel() {
  const [items, setItems] = useState([]);
  const [allProviders, setAllProviders] = useState([]);
  const [form, setForm] = useState(BLANK_UPKG);
  const [editingId, setEditingId] = useState(null);
  const [mappingPkg, setMappingPkg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const confirm = useConfirm();
  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2500); };
  const load = () => api.getAdminUniversalPackages().then((d) => setItems(Array.isArray(d) ? d : [])).catch(() => {});
  useEffect(() => {
    load();
    api.getAdminDashboard().then((d) => setAllProviders((d.providers || []).filter((p) => p.status === 'verified' || p.status === 'pending'))).catch(() => {});
  }, []);
  const startEdit = (u) => { setEditingId(u.id); setForm({ name: u.name || '', description: u.description || '', indicativePrice: u.indicativePrice ?? '', components: (u.components || []).join(', '), cities: (u.cities || []).join(', '), consultationIncluded: Boolean(u.consultationIncluded), reportsIncluded: u.reportsIncluded !== false }); };
  const resetForm = () => { setEditingId(null); setForm(BLANK_UPKG); };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return flash('Name required', 'error');
    setBusy(true);
    try {
      const components = form.components ? form.components.split(',').map((s) => s.trim()).filter(Boolean) : [];
      const cities = form.cities ? form.cities.split(',').map((s) => s.trim()).filter(Boolean) : [];
      const body = { name: form.name, description: form.description, indicativePrice: form.indicativePrice === '' ? undefined : Number(form.indicativePrice), components, cities, consultationIncluded: form.consultationIncluded, reportsIncluded: form.reportsIncluded };
      if (editingId) { await api.updateUniversalPackage(editingId, body); flash('Updated.'); }
      else { await api.createUniversalPackage(body); flash('Created.'); }
      resetForm(); load();
    } catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };
  const toggleActive = async (u) => { try { await api.updateUniversalPackage(u.id, { active: !u.active }); load(); } catch (e) { flash(e.message, 'error'); } };
  const remove = async (u) => {
    if (!(await confirm({ title: 'Delete universal package?', message: `${u.name} will be removed from the catalog.`, confirmText: 'Delete', tone: 'danger' }))) return;
    try { await api.deleteUniversalPackage(u.id); flash('Deleted.'); if (editingId === u.id) resetForm(); load(); }
    catch (e) { flash(e.message, 'error'); }
  };
  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <Toast toast={toast} />
      <AdminPanelHeader eyebrow="Platform" title="Universal packages" subtitle="Admin-owned packages bookable by retail users and corporate employees. Map participating providers per package." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/80 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3">Package</th><th className="px-4 py-3">Indicative ₹</th><th className="px-4 py-3">Providers</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No universal packages yet.</td></tr>}
              {items.map((u) => (
                <tr key={u.id} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{u.name}</div>
                    {u.description && <div className="text-xs text-slate-400 truncate max-w-xs">{u.description}</div>}
                    {u.components?.length > 0 && <div className="text-[10px] text-slate-400 mt-0.5">{u.components.slice(0, 3).join(' · ')}{u.components.length > 3 ? ` +${u.components.length - 3}` : ''}</div>}
                    {u.cities?.length > 0 && <div className="text-[10px] text-primary-500 mt-0.5 flex items-center gap-1"><FilledIcon name="location" className="w-3 h-3 shrink-0" />{u.cities.join(', ')}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.indicativePrice != null ? `₹${u.indicativePrice.toLocaleString('en-IN')}` : '—'}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => setMappingPkg(u)} className="rounded-full border border-primary-200 text-primary-700 px-2 py-0.5 text-[10px] font-bold hover:bg-primary-50">
                      {(u.mappedProviderIds || []).length} mapped ›
                    </button>
                  </td>
                  <td className="px-4 py-3"><button onClick={() => toggleActive(u)} className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${u.active ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{u.active ? 'active' : 'inactive'}</button></td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => startEdit(u)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50">Edit</button>
                    <button onClick={() => remove(u)} className="ml-2 rounded-full border border-rose-200 text-rose-700 px-3 py-1 text-xs font-bold hover:bg-rose-50">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
            <h3 className="font-bold text-slate-900 mb-3">{editingId ? 'Edit package' : 'New universal package'}</h3>
            <form onSubmit={submit} className="space-y-3">
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Name</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="Annual Health Checkup" /></label>
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Description</span><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm resize-none" /></label>
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Tests included (comma-separated)</span><textarea rows={2} value={form.components} onChange={(e) => setForm({ ...form, components: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm resize-none" placeholder="CBC, Lipid profile, ECG, Chest X-ray" /></label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600"><input type="checkbox" checked={form.consultationIncluded} onChange={(e) => setForm({ ...form, consultationIncluded: e.target.checked })} className="rounded border-slate-300 text-primary-600 focus:ring-primary-500" /> Consultation included</label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600"><input type="checkbox" checked={form.reportsIncluded} onChange={(e) => setForm({ ...form, reportsIncluded: e.target.checked })} className="rounded border-slate-300 text-primary-600 focus:ring-primary-500" /> Reports included</label>
              </div>
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Indicative price (₹)</span><input type="number" value={form.indicativePrice} onChange={(e) => setForm({ ...form, indicativePrice: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Available cities (comma-separated, blank = all)</span><input value={form.cities} onChange={(e) => setForm({ ...form, cities: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="Bengaluru, Hyderabad" /></label>
              <div className="flex gap-2">
                {editingId && <button type="button" onClick={resetForm} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>}
                <button disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-2 text-sm font-bold disabled:opacity-50">{busy ? 'Saving…' : (editingId ? 'Save' : 'Create')}</button>
              </div>
            </form>
          </div>
          {mappingPkg && (
            <div className="rounded-2xl border border-primary-200 bg-primary-50 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-900">Map providers → <span className="text-primary-700">{mappingPkg.name}</span></h3>
                <button onClick={() => setMappingPkg(null)} className="text-xs text-slate-500 hover:text-slate-700">✕</button>
              </div>
              <PackageProviderMapper pkg={mappingPkg} allProviders={allProviders} onSave={() => { load(); setMappingPkg(null); }} flash={flash} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ENH-4 — Super Admin centralised slot management. Create master slot
// templates (window + duration); the backend auto-generates the individual
// times. Assign a template to PROVIDER-LEVEL scopes — diagnostics / packages /
// services. Never doctors (QA process decision, 2026-07-09): doctor slots
// always come from the doctor's own consultation length + windows.
const SLOT_SCOPE_OPTIONS = ['diagnostics', 'packages', 'services'];
const SLOT_DURATION_OPTIONS = [15, 30, 45, 60];
// appliesTo starts EMPTY on purpose: scope selection is a conscious choice
// (submit blocks on zero scopes), not a preselected default.
const BLANK_SLOT_TEMPLATE = { label: '', startTime: '08:00', endTime: '20:00', durationMinutes: 30, appliesTo: [], active: true };

function AdminSlotManagementPanel() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(BLANK_SLOT_TEMPLATE);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const confirm = useConfirm();
  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2500); };
  const load = () => api.getAdminSlotTemplates().then((d) => setItems(Array.isArray(d) ? d : [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const startEdit = (t) => {
    setEditingId(t.id);
    setForm({ label: t.label || '', startTime: t.startTime, endTime: t.endTime, durationMinutes: t.durationMinutes, appliesTo: Array.isArray(t.appliesTo) ? t.appliesTo : [...SLOT_SCOPE_OPTIONS], active: t.active !== false });
  };
  const resetForm = () => { setEditingId(null); setForm(BLANK_SLOT_TEMPLATE); };
  const toggleScope = (s) => setForm((f) => ({ ...f, appliesTo: f.appliesTo.includes(s) ? f.appliesTo.filter((x) => x !== s) : [...f.appliesTo, s] }));

  // Live preview of the slots this template will generate (client mirror of the
  // backend engine — 30-min style stepping through the window).
  const previewSlots = (() => {
    const [sh, sm] = form.startTime.split(':').map(Number);
    const [eh, em] = form.endTime.split(':').map(Number);
    const start = sh * 60 + sm, end = eh * 60 + em, dur = Number(form.durationMinutes) || 0;
    if (!Number.isFinite(start) || !Number.isFinite(end) || dur < 5 || end <= start) return [];
    const label = (mins) => { const h = Math.floor(mins / 60), mm = String(mins % 60).padStart(2, '0'); const ap = h < 12 ? 'AM' : 'PM'; const h12 = ((h + 11) % 12) + 1; return `${String(h12).padStart(2, '0')}:${mm} ${ap}`; };
    const out = []; for (let t = start; t + dur <= end; t += dur) out.push(label(t));
    return out.slice(0, 200);
  })();

  const submit = async (e) => {
    e.preventDefault();
    if (form.endTime <= form.startTime) return flash('End time must be after start time.', 'error');
    if (form.appliesTo.length === 0) return flash('Assign the template to at least one scope.', 'error');
    setBusy(true);
    try {
      const body = { label: form.label, startTime: form.startTime, endTime: form.endTime, durationMinutes: Number(form.durationMinutes), appliesTo: form.appliesTo, active: form.active };
      if (editingId) { await api.updateSlotTemplate(editingId, body); flash('Template updated.'); }
      else { await api.createSlotTemplate(body); flash('Template created.'); }
      resetForm(); load();
    } catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };
  const toggleActive = async (t) => { try { await api.updateSlotTemplate(t.id, { active: t.active === false }); load(); } catch (e) { flash(e.message, 'error'); } };
  const remove = async (t) => {
    if (!(await confirm({ title: 'Delete slot template?', message: `"${t.label}" will be removed.`, confirmText: 'Delete', tone: 'danger' }))) return;
    try { await api.deleteSlotTemplate(t.id); flash('Template deleted.'); if (editingId === t.id) resetForm(); load(); }
    catch (e) { flash(e.message, 'error'); }
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <Toast toast={toast} />
      <AdminPanelHeader eyebrow="Platform" title="Slot management" subtitle="Define master slot templates centrally. Hospitra sets the window + duration; the booking engine auto-generates the times. Providers manage availability against these — they don't create new slot structures." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="rounded-2xl border border-slate-200/60 bg-white/90 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/80 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3">Template</th><th className="px-4 py-3">Duration</th><th className="px-4 py-3">Applies to</th><th className="px-4 py-3">Slots</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No slot templates yet — create one on the right.</td></tr>}
              {items.map((t) => (
                <tr key={t.id} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{t.label}</div>
                    <div className="text-xs text-slate-400">{t.startTime} – {t.endTime}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{t.durationMinutes} min</td>
                  <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{(t.appliesTo || []).map((s) => <span key={s} className="rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[10px] font-bold capitalize">{s}</span>)}</div></td>
                  <td className="px-4 py-3">
                    <div className="text-slate-600">{(t.slots || []).length}</div>
                    {(t.slots || []).length > 0 && <div className="text-[10px] text-slate-400">{t.slots.slice(0, 3).join(' · ')}{t.slots.length > 3 ? ' …' : ''}</div>}
                  </td>
                  <td className="px-4 py-3"><button onClick={() => toggleActive(t)} className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${t.active !== false ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{t.active !== false ? 'active' : 'inactive'}</button></td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => startEdit(t)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50">Edit</button>
                    <button onClick={() => remove(t)} className="ml-2 rounded-full border border-rose-200 text-rose-700 px-3 py-1 text-xs font-bold hover:bg-rose-50">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-200/50 shadow-glass p-5">
          <h3 className="font-bold text-slate-900 mb-3">{editingId ? 'Edit template' : 'New slot template'}</h3>
          <form onSubmit={submit} className="space-y-3">
            <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Label (optional)</span><input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="Morning OPD" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Start time</span><input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">End time</span><input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
            </div>
            <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Slot duration</span>
              <select value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                {SLOT_DURATION_OPTIONS.map((m) => <option key={m} value={m}>{m === 60 ? '1 hour' : `${m} mins`}</option>)}
              </select>
            </label>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Assign to</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SLOT_SCOPE_OPTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => toggleScope(s)} className={`rounded-full border px-3 py-1 text-[11px] font-bold capitalize transition-colors ${form.appliesTo.includes(s) ? 'border-primary-500 bg-primary-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-primary-300'}`}>{s}</button>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Preview</span>
                <span className="text-[11px] font-semibold text-slate-400">{previewSlots.length} slot{previewSlots.length === 1 ? '' : 's'}</span>
              </div>
              {previewSlots.length === 0 ? (
                <p className="mt-1 text-[11px] text-rose-600">No slots — check the window and duration.</p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {previewSlots.slice(0, 16).map((s) => <span key={s} className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{s}</span>)}
                  {previewSlots.length > 16 && <span className="text-[10px] text-slate-400 self-center">+{previewSlots.length - 16} more</span>}
                </div>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active</label>
            <div className="flex gap-2">
              {editingId && <button type="button" onClick={resetForm} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>}
              <button disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-2 text-sm font-bold disabled:opacity-50">{busy ? 'Saving…' : (editingId ? 'Save' : 'Create template')}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function AdminConfigsPanel() {
  const [plans, setPlans] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [editing, setEditing] = useState(false);
  const [draftPlans, setDraftPlans] = useState([]);
  const [draftPlacements, setDraftPlacements] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2500); };

  const load = () => api.getAdminConfigs().then((cfg) => {
    setPlans(cfg?.subscriptionPlans || []);
    setPlacements(cfg?.adPlacements || []);
  }).catch(() => {});
  useEffect(() => { load(); }, []);

  const startEdit = () => {
    setDraftPlans(plans.map((p) => ({ ...p })));
    setDraftPlacements(placements.map((p) => ({ ...p })));
    setEditing(true);
  };
  const setPlanField = (id, key, value) => setDraftPlans((cur) => cur.map((p) => (p.id === id ? { ...p, [key]: value } : p)));
  const setPlacementField = (id, key, value) => setDraftPlacements((cur) => cur.map((p) => (p.id === id ? { ...p, [key]: value } : p)));

  const save = async () => {
    setBusy(true);
    try {
      await api.updateAdminConfigs({
        subscriptionPlans: draftPlans.map((p) => ({ ...p, priceMonthly: Number(p.priceMonthly) || 0, commissionPercent: Number(p.commissionPercent) || 0 })),
        adPlacements: draftPlacements.map((p) => ({ ...p, pricePerDay: Number(p.pricePerDay) || 0 })),
      });
      flash('Configuration saved.');
      setEditing(false);
      load();
    } catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const inputCls = 'w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm focus:border-primary-400 focus:ring-1 focus:ring-primary-200';
  return (
    <div className="mx-auto max-w-[1600px] space-y-8">
      <Toast toast={toast} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <AdminPanelHeader eyebrow="Platform" title="Configurations" subtitle="Subscription plans + ad placements catalog. Edits go live immediately." />
        {editing ? (
          <div className="flex gap-2">
            <button onClick={() => setEditing(false)} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>
            <button onClick={save} disabled={busy} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2 text-sm font-bold disabled:opacity-50">{busy ? 'Saving…' : 'Save changes'}</button>
          </div>
        ) : (
          <button onClick={startEdit} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2 text-sm font-bold">Edit configurations</button>
        )}
      </div>
      <div>
        <h3 className="font-bold text-slate-900 mb-3">Subscription plans</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {(editing ? draftPlans : plans).map((p) => (
            <div key={p.id} className={`rounded-2xl border bg-white p-4 ${editing ? 'border-primary-200' : 'border-slate-200'}`}>
              {editing ? (
                <div className="space-y-2">
                  <input value={p.name} onChange={(e) => setPlanField(p.id, 'name', e.target.value)} className={`${inputCls} font-bold`} />
                  <p className="text-xs text-slate-500 capitalize">{p.role}</p>
                  <label className="block text-xs font-bold text-slate-500">Price / month (₹)
                    <input type="number" min="0" value={p.priceMonthly} onChange={(e) => setPlanField(p.id, 'priceMonthly', e.target.value)} className={`${inputCls} mt-1`} />
                  </label>
                  {p.role === 'provider' && (
                    <label className="block text-xs font-bold text-slate-500">Commission %
                      <input type="number" min="0" max="100" value={p.commissionPercent} onChange={(e) => setPlanField(p.id, 'commissionPercent', e.target.value)} className={`${inputCls} mt-1`} />
                    </label>
                  )}
                </div>
              ) : (
                <>
                  <h4 className="font-bold text-slate-900">{p.name}</h4>
                  <p className="text-xs text-slate-500 capitalize">{p.role}</p>
                  <p className="mt-2 text-2xl font-bold text-primary-900">₹{Number(p.priceMonthly).toLocaleString('en-IN')}<span className="text-xs text-slate-500 font-normal"> / mo</span></p>
                  {p.role === 'provider' && <p className="text-xs text-primary-700 mt-1">{p.commissionPercent}% commission</p>}
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      <div>
        <h3 className="font-bold text-slate-900 mb-3">Ad placements</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {(editing ? draftPlacements : placements).map((p) => (
            <div key={p.id} className={`rounded-2xl border bg-white p-4 ${editing ? 'border-primary-200' : 'border-slate-200'}`}>
              {editing ? (
                <div className="space-y-2">
                  <input value={p.name} onChange={(e) => setPlacementField(p.id, 'name', e.target.value)} className={`${inputCls} font-bold`} />
                  <p className="text-xs text-slate-500">{p.dimensions} · {p.surface}</p>
                  <label className="block text-xs font-bold text-slate-500">Price / day (₹)
                    <input type="number" min="0" value={p.pricePerDay} onChange={(e) => setPlacementField(p.id, 'pricePerDay', e.target.value)} className={`${inputCls} mt-1`} />
                  </label>
                </div>
              ) : (
                <>
                  <h4 className="font-bold text-slate-900">{p.name}</h4>
                  <p className="text-xs text-slate-500">{p.dimensions} · {p.surface}</p>
                  <p className="mt-2 text-xl font-bold text-primary-900">₹{p.pricePerDay}<span className="text-xs text-slate-500 font-normal"> / day</span></p>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">{label}</div>
      <div className="font-bold text-slate-900 mt-1">{value}</div>
    </div>
  );
}

function AdminDisputesPanel() {
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ status: 'in_review', resolution: '', refundAmount: 0, note: '' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2500); };
  const load = () => api.getAdminDisputes().then(setList).catch(() => {});
  useEffect(() => { load(); }, []);

  const open = (d) => {
    setEditing(d);
    setForm({ status: d.status === 'open' ? 'in_review' : d.status, resolution: d.resolution || '', refundAmount: d.refundAmount || 0, note: '' });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.updateDispute(editing.id, form);
      flash(`Updated to ${form.status}`);
      setEditing(null);
      load();
    } catch (err) { flash(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const filtered = list.filter((d) => filter === 'all' || d.status === filter);
  const counts = ['open', 'in_review', 'resolved', 'rejected'].reduce((acc, s) => ({ ...acc, [s]: list.filter((d) => d.status === s).length }), {});

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <Toast toast={toast} />

      <div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-rose-600 mb-2">Resolution Centre</div>
        <h1 className="font-serif text-4xl font-bold text-slate-900">Disputes & refunds</h1>
        <p className="mt-1 text-slate-500">Resolve patient cases. Status changes notify both parties via email.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Object.entries(counts).map(([status, n]) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`rounded-2xl border p-5 text-left transition-colors ${filter === status ? 'border-primary-500 bg-primary-50' : 'border-slate-200 bg-white hover:border-primary-200'}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">{status.replace('_', ' ')}</div>
            <div className="text-3xl font-bold tabular-nums text-slate-900">{n}</div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {['all', 'open', 'in_review', 'resolved', 'rejected'].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${filter === s ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{s.replace('_', ' ')}</button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500">No disputes match this filter.</div>}
        {filtered.map((d) => (
          <div key={d.id} className="rounded-2xl bg-white/90 border border-slate-200/60 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900">{d.caseNumber}</h3>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    d.status === 'open' ? 'bg-amber-400/20 text-amber-800 border-amber-200' :
                    d.status === 'in_review' ? 'bg-primary-400/15 text-primary-500 border-sky-200' :
                    d.status === 'resolved' ? 'bg-emerald-500/15 text-emerald-700 border-emerald-200' :
                    'bg-rose-500/15 text-rose-700 border-rose-200'
                  }`}>{d.status.replace('_', ' ')}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    d.severity === 'urgent' ? 'bg-rose-500/15 text-rose-700' :
                    d.severity === 'high'   ? 'bg-amber-400/20 text-amber-800' :
                    'bg-slate-100 text-slate-600'
                  }`}>{d.severity}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{d.user} → {d.provider} · Booking {d.bookingId} · {d.category}</p>
              </div>
              <button onClick={() => open(d)} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-1.5 text-xs font-bold">Update</button>
            </div>
            <p className="mt-3 text-sm text-slate-700">{d.summary}</p>
            {d.resolution && <p className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900"><strong>Resolution:</strong> {d.resolution}{d.refundAmount ? ` · ₹${d.refundAmount} refund` : ''}</p>}
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm sm:p-6" onClick={() => setEditing(null)}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="max-h-[calc(100vh-2rem)] w-full max-w-lg space-y-3 overflow-y-auto overscroll-contain rounded-3xl bg-white p-6 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:p-8">
            <h3 className="text-xl font-bold text-slate-900">Update {editing.caseNumber}</h3>
            <p className="text-sm text-slate-600">{editing.summary}</p>
            <label className="block">
              <span className="block text-xs font-bold mb-1 uppercase tracking-wider">Status</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5">
                {['open', 'in_review', 'resolved', 'rejected'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="block text-xs font-bold mb-1 uppercase tracking-wider">Resolution note</span>
              <textarea value={form.resolution} onChange={(e) => setForm({ ...form, resolution: e.target.value })} rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2.5" />
            </label>
            <label className="block">
              <span className="block text-xs font-bold mb-1 uppercase tracking-wider">Refund amount (₹)</span>
              <input type="number" value={form.refundAmount} onChange={(e) => setForm({ ...form, refundAmount: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5" />
            </label>
            <label className="block">
              <span className="block text-xs font-bold mb-1 uppercase tracking-wider">Internal note (optional)</span>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-bold">Cancel</button>
              <button disabled={busy} type="submit" className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50">{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ── AdminB2BPipelinePanel — corporate sales pipeline manager (PRD §3) ─────
const B2B_STATUS_TONE = {
  requested:        'bg-slate-100 text-slate-700',
  analysing:        'bg-amber-400/20 text-amber-800',
  quoted:           'bg-primary-400/15 text-primary-500',
  accepted:         'bg-emerald-500/15 text-emerald-700',
  rejected:         'bg-rose-500/15 text-rose-700',
  agreement_sent:   'bg-violet-500/15 text-violet-700',
  signed:           'bg-indigo-500/15 text-indigo-700',
  scheduling:       'bg-primary-400/15 text-primary-500',
  live:             'bg-emerald-500/15 text-emerald-700',
  completed:        'bg-emerald-500/15 text-emerald-700',
};

const BLANK_B2B_LEAD = { companyName: '', contactName: '', designation: '', phone: '', email: '', location: '', employees: '', requirement: '', serviceTypes: '' };
const B2B_SERVICE_TYPE_OPTIONS = ['annual_checkup', 'wellness_program', 'on_site_clinic', 'vaccination', 'mental_health', 'dental_camp', 'eye_camp', 'teleconsultation'];

function AdminB2BPipelinePanel() {
  const [pipelines, setPipelines] = useState([]);
  const [allPipelines, setAllPipelines] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [leadForm, setLeadForm] = useState(BLANK_B2B_LEAD);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3500); };
  const load = () => {
    api.getAdminB2BPipelines('all').then(setAllPipelines).catch(() => {});
    api.getAdminB2BPipelines(filter).then(setPipelines).catch((e) => flash(e.message, 'error'));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  const counts = allPipelines.reduce((acc, p) => { acc[p.status] = (acc[p.status] || 0) + 1; return acc; }, {});
  const totalRevenue = allPipelines.reduce((s, p) => s + (p.quotation?.total || 0), 0);
  const signed = allPipelines.filter((p) => ['signed', 'scheduling', 'live', 'completed'].includes(p.status)).length;
  const active = allPipelines.filter((p) => !['rejected', 'completed'].includes(p.status)).length;

  const submitLead = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.createAdminB2BLead({
        companyName: leadForm.companyName.trim(),
        contactName: leadForm.contactName.trim(),
        designation: leadForm.designation.trim(),
        phone: leadForm.phone.trim(),
        email: leadForm.email.trim(),
        location: leadForm.location.trim(),
        employees: Number(leadForm.employees) || 0,
        requirement: leadForm.requirement.trim(),
        serviceTypes: leadForm.serviceTypes ? leadForm.serviceTypes.split(',').map((s) => s.trim()).filter(Boolean) : [],
      });
      flash('Lead created.'); setCreating(false); setLeadForm(BLANK_B2B_LEAD); load();
    } catch (er) { flash(er.message, 'error'); }
    finally { setBusy(false); }
  };

  const displayed = pipelines.filter((p) => {
    const q = search.toLowerCase();
    return !q || (p.companyName || '').toLowerCase().includes(q) || (p.requestedBy?.email || '').toLowerCase().includes(q);
  });

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <Toast toast={toast} />

      <AdminPanelHeader eyebrow="Corporate" title="B2B sales pipeline" subtitle="Manage corporate leads from prospect to signed client.">
        <button onClick={() => setCreating(true)} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold shadow-sm">+ New Lead</button>
      </AdminPanelHeader>

      {/* Dashboard metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Total Leads" value={allPipelines.length} />
        <Stat label="Active Opportunities" value={active} />
        <Stat label="Signed Clients" value={signed} />
        <Stat label="Pipeline Value (₹)" value={totalRevenue.toLocaleString('en-IN')} />
      </div>

      {/* Search + Status filter chips */}
      <div className="flex flex-wrap gap-2 items-center">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search company or email…" className="rounded-full border border-slate-200 px-4 py-2 text-sm focus:border-primary-500 focus:outline-none w-52" />
        {['all', 'requested', 'analysing', 'quoted', 'accepted', 'agreement_sent', 'signed', 'scheduling', 'live', 'completed', 'rejected'].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${filter === s ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {s.replace(/_/g, ' ')} {counts[s] ? `· ${counts[s]}` : ''}
          </button>
        ))}
      </div>

      {displayed.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-200 p-10 text-center text-slate-500 text-sm">
          No pipelines in this view. Use <strong>+ New Lead</strong> to create an admin-initiated corporate lead.
        </div>
      )}

      <div className="grid gap-4">
        {displayed.map((p) => (
          <div key={p.id} className="rounded-3xl border border-slate-200/60 bg-white/90 p-5">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900 text-lg">{p.companyName}</h3>
                  <span className="text-[10px] font-mono text-slate-500">{p.pipelineNumber}</span>
                  <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${B2B_STATUS_TONE[p.status] || 'bg-slate-100 text-slate-700'}`}>{p.status.replace(/_/g, ' ')}</span>
                  {p.initiatedByAdmin && <span className="rounded-full bg-violet-500/15 text-violet-700 text-[10px] font-bold px-2 py-0.5">Admin lead</span>}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {(p.employees || 0).toLocaleString('en-IN')} employees · {(p.serviceTypes || []).join(', ') || '—'} · contact: {p.requestedBy?.name} ({p.requestedBy?.email})
                </div>
                {p.quotation?.total && <div className="text-xs text-primary-700 font-semibold mt-1">Pipeline value: ₹{p.quotation.total.toLocaleString('en-IN')}</div>}
                {p.latestTimelineEntry && (
                  <div className="text-[11px] text-slate-500 mt-2 italic">
                    Latest: &ldquo;{p.latestTimelineEntry.label}&rdquo; by {p.latestTimelineEntry.actor}, {new Date(p.latestTimelineEntry.at).toLocaleString()}
                  </div>
                )}
              </div>
              <button onClick={() => setSelected(p)} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-1.5 text-xs font-bold">Open</button>
            </div>
          </div>
        ))}
      </div>

      {selected && <B2BDetailDrawer pipeline={selected} onClose={() => setSelected(null)} onChange={() => { setSelected(null); load(); }} flash={flash} />}

      {creating && (
        <div className="fixed inset-0 z-[70] bg-slate-900/50 flex items-center justify-center p-6" onClick={() => !busy && setCreating(false)}>
          <form onSubmit={submitLead} onClick={(e) => e.stopPropagation()} className="max-h-[calc(100vh-3rem)] w-full max-w-lg space-y-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-6 shadow-2xl">
            <div>
              <h2 className="font-serif text-2xl font-bold text-slate-900">New corporate lead</h2>
              <p className="text-xs text-slate-500 mt-1">Create an admin-initiated B2B lead. It enters the pipeline at the "Requested" stage.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[['Company Name *','companyName'],['Contact Person *','contactName'],['Designation','designation'],['Mobile Number','phone'],['Email *','email'],['Location/City','location'],['Employee Count','employees']].map(([label, key]) => (
                <label key={key} className={`block ${key === 'companyName' ? 'col-span-2' : ''}`}>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</span>
                  <input required={label.includes('*')} type={key === 'email' ? 'email' : key === 'employees' ? 'number' : 'text'} value={leadForm[key]} onChange={(e) => setLeadForm({ ...leadForm, [key]: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              ))}
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Service Types (comma-separated)</span>
              <input value={leadForm.serviceTypes} onChange={(e) => setLeadForm({ ...leadForm, serviceTypes: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="annual_checkup, wellness_program, vaccination" />
              <div className="mt-1 flex flex-wrap gap-1">
                {B2B_SERVICE_TYPE_OPTIONS.map((s) => (<button key={s} type="button" onClick={() => { const cur = leadForm.serviceTypes ? leadForm.serviceTypes.split(',').map((x) => x.trim()).filter(Boolean) : []; if (!cur.includes(s)) setLeadForm({ ...leadForm, serviceTypes: [...cur, s].join(', ') }); }} className="rounded-full bg-slate-100 text-slate-600 text-[10px] px-2 py-0.5 hover:bg-primary-100 hover:text-primary-700">{s.replace(/_/g, ' ')}</button>))}
              </div>
            </label>
            <label className="block col-span-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Requirement / Notes</span>
              <textarea rows={3} value={leadForm.requirement} onChange={(e) => setLeadForm({ ...leadForm, requirement: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm resize-none" placeholder="Describe the requirement, budget, timeline…" />
            </label>
            <div className="flex gap-3 pt-2">
              <button type="button" disabled={busy} onClick={() => setCreating(false)} className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-2.5 text-sm font-bold disabled:opacity-50">{busy ? 'Creating…' : 'Create lead'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function B2BDetailDrawer({ pipeline, onClose, onChange, flash }) {
  const [tab, setTab] = useState(() => {
    if (pipeline.status === 'requested') return 'analysis';
    if (pipeline.status === 'analysing') return 'quotation';
    if (pipeline.status === 'accepted') return 'agreement';
    if (['signed', 'scheduling', 'live'].includes(pipeline.status)) return 'schedule';
    return 'timeline';
  });

  const STAGES = [
    { id: 'analysis',  label: '1 · Analysis' },
    { id: 'quotation', label: '2 · Quotation' },
    { id: 'agreement', label: '3 · Agreement' },
    { id: 'schedule',  label: '4 · Schedule' },
    { id: 'timeline',  label: 'Timeline' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-stretch justify-end" onClick={onClose}>
      <div className="bg-white w-full max-w-3xl h-full overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <header className="sticky top-0 bg-white border-b border-slate-200 p-6 flex items-center justify-between gap-4 z-10">
          <div>
            <div className="font-mono text-[10px] text-slate-500">{pipeline.pipelineNumber}</div>
            <h2 className="font-serif text-2xl font-bold text-slate-900">{pipeline.companyName}</h2>
            <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 mt-1 inline-block ${B2B_STATUS_TONE[pipeline.status] || 'bg-slate-100 text-slate-700'}`}>{pipeline.status.replace(/_/g, ' ')}</span>
          </div>
          <button onClick={onClose} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold hover:bg-slate-50">Close ×</button>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 px-6" aria-label="B2B pipeline stages">
          {STAGES.map((s) => (
            <button key={s.id} onClick={() => setTab(s.id)} className={`px-4 py-3 text-xs font-bold uppercase tracking-widest ${tab === s.id ? 'text-primary-700 border-b-2 border-primary-700' : 'text-slate-500 hover:text-slate-700'}`}>
              {s.label}
            </button>
          ))}
        </nav>

        <div className="p-6 space-y-6">
          {tab === 'analysis'  && <B2BAnalysisForm pipeline={pipeline} onChange={onChange} flash={flash} />}
          {tab === 'quotation' && <B2BQuotationForm pipeline={pipeline} onChange={onChange} flash={flash} />}
          {tab === 'agreement' && <B2BAgreementForm pipeline={pipeline} onChange={onChange} flash={flash} />}
          {tab === 'schedule'  && <B2BScheduleForm pipeline={pipeline} onChange={onChange} flash={flash} />}
          {tab === 'timeline'  && <B2BTimeline pipeline={pipeline} />}
        </div>
      </div>
    </div>
  );
}

function B2BAnalysisForm({ pipeline, onChange, flash }) {
  const [notes, setNotes] = useState(pipeline.analysis?.notes || '');
  const [plan, setPlan] = useState(pipeline.analysis?.recommendedPlan || '');
  const [priority, setPriority] = useState(pipeline.analysis?.priority || 'normal');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (notes.length < 5) return flash('Add an analysis note (≥5 chars).', 'error');
    setBusy(true);
    try { await api.setB2BAnalysis(pipeline.id, { notes, recommendedPlan: plan, priority }); flash('Analysis saved.'); onChange(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-2xl bg-slate-50 p-4 text-sm">
        <p className="font-bold text-slate-900">Initial brief from {pipeline.requestedBy?.name}</p>
        <p className="text-slate-600 mt-1">{pipeline.notes || 'No additional notes provided.'}</p>
        <p className="text-xs text-slate-500 mt-2">{pipeline.employees.toLocaleString('en-IN')} employees · {pipeline.serviceTypes.join(', ')}</p>
      </div>
      <label className="block">
        <span className="block text-xs font-bold text-slate-700 uppercase tracking-widest mb-1.5">Analysis notes (internal)</span>
        <textarea required value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" placeholder="Headcount risk, scope, recommended providers, anticipated objections…" />
      </label>
      <label className="block">
        <span className="block text-xs font-bold text-slate-700 uppercase tracking-widest mb-1.5">Recommended plan</span>
        <input value={plan} onChange={(e) => setPlan(e.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" placeholder="e.g. Annual checkup + quarterly wellness camps + mental-health hotline" />
      </label>
      <label className="block">
        <span className="block text-xs font-bold text-slate-700 uppercase tracking-widest mb-1.5">Priority</span>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm">
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </label>
      <button type="submit" disabled={busy} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50">{busy ? 'Saving…' : pipeline.analysis ? 'Update analysis' : 'Save analysis'}</button>
    </form>
  );
}

function B2BQuotationForm({ pipeline, onChange, flash }) {
  const [items, setItems] = useState(pipeline.quotation?.lineItems || [{ service: '', qty: 1, unitPrice: 0 }]);
  const [validityDays, setValidityDays] = useState(30);
  const [terms, setTerms] = useState(pipeline.quotation?.terms || 'Standard Hospitra corporate-services agreement applies.');
  const [busy, setBusy] = useState(false);
  const subtotal = items.reduce((s, li) => s + (Number(li.qty || 0) * Number(li.unitPrice || 0)), 0);
  const gst = Math.round(subtotal * 0.18);
  const total = subtotal + gst;
  const submit = async (e) => {
    e.preventDefault();
    if (!items.length || items.some((li) => !li.service || !li.qty || !li.unitPrice)) return flash('Fill every line item.', 'error');
    setBusy(true);
    try { await api.setB2BQuotation(pipeline.id, { lineItems: items.map((li) => ({ service: li.service, qty: Number(li.qty), unitPrice: Number(li.unitPrice) })), validityDays: Number(validityDays), terms }); flash('Quotation sent.'); onChange(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {pipeline.quotation && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
          Existing quotation: <span className="font-mono font-bold">{pipeline.quotation.quoteNumber}</span> — total ₹{pipeline.quotation.total.toLocaleString('en-IN')}, valid until {pipeline.quotation.validUntil}.
          {pipeline.quotation.acceptedAt && ' Accepted ✓'}
          {pipeline.quotation.rejectedAt && ' Rejected ✗'}
        </div>
      )}
      <div className="rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/80 text-left text-[10px] uppercase tracking-widest text-slate-500">
            <tr>
              <th className="px-4 py-2">Service</th>
              <th className="px-4 py-2 w-20">Qty</th>
              <th className="px-4 py-2 w-32">Unit price (₹)</th>
              <th className="px-4 py-2 w-32 text-right">Subtotal</th>
              <th className="px-4 py-2 w-12"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((li, i) => (
              <tr key={i} className="border-t border-slate-200/60 hover:bg-primary-50/50">
                <td className="px-4 py-2"><input value={li.service} onChange={(e) => { const next = [...items]; next[i] = { ...next[i], service: e.target.value }; setItems(next); }} placeholder="Annual health checkup" className="w-full rounded-lg border border-slate-200 px-3 py-1.5" /></td>
                <td className="px-4 py-2"><input type="number" min="1" value={li.qty} onChange={(e) => { const next = [...items]; next[i] = { ...next[i], qty: e.target.value }; setItems(next); }} className="w-full rounded-lg border border-slate-200 px-3 py-1.5" /></td>
                <td className="px-4 py-2"><input type="number" min="0" value={li.unitPrice} onChange={(e) => { const next = [...items]; next[i] = { ...next[i], unitPrice: e.target.value }; setItems(next); }} className="w-full rounded-lg border border-slate-200 px-3 py-1.5" /></td>
                <td className="px-4 py-2 text-right font-bold">₹{(Number(li.qty || 0) * Number(li.unitPrice || 0)).toLocaleString('en-IN')}</td>
                <td className="px-4 py-2"><button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className="text-rose-600 hover:text-rose-800">×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={() => setItems([...items, { service: '', qty: 1, unitPrice: 0 }])} className="rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-1.5 text-xs font-bold">+ Add line item</button>

      <div className="grid gap-4 md:grid-cols-3 text-sm">
        <div className="rounded-2xl border border-slate-200 p-3"><div className="text-[10px] uppercase tracking-widest text-slate-500">Subtotal</div><div className="font-bold text-slate-900 text-lg">₹{subtotal.toLocaleString('en-IN')}</div></div>
        <div className="rounded-2xl border border-slate-200 p-3"><div className="text-[10px] uppercase tracking-widest text-slate-500">GST (18%)</div><div className="font-bold text-slate-900 text-lg">₹{gst.toLocaleString('en-IN')}</div></div>
        <div className="rounded-2xl bg-primary-700 text-white p-3"><div className="text-[10px] uppercase tracking-widest text-primary-100">Total</div><div className="font-bold text-lg">₹{total.toLocaleString('en-IN')}</div></div>
      </div>
      <label className="block">
        <span className="block text-xs font-bold text-slate-700 uppercase tracking-widest mb-1.5">Validity (days)</span>
        <input type="number" min="1" value={validityDays} onChange={(e) => setValidityDays(e.target.value)} className="w-32 rounded-xl border border-slate-200 px-4 py-2.5" />
      </label>
      <label className="block">
        <span className="block text-xs font-bold text-slate-700 uppercase tracking-widest mb-1.5">Terms</span>
        <textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={3} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
      </label>
      <button type="submit" disabled={busy} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50">{busy ? 'Sending…' : pipeline.quotation ? 'Re-send quotation' : 'Send quotation'}</button>
    </form>
  );
}

function B2BAgreementForm({ pipeline, onChange, flash }) {
  const [terms, setTerms] = useState(pipeline.agreement?.terms || `Hospitra agrees to provide ${pipeline.companyName} the services itemised in quotation ${pipeline.quotation?.quoteNumber || '<pending>'}. Payment terms: 30 days from invoice. Either party may terminate with 30 days written notice.`);
  const [startDate, setStartDate] = useState(pipeline.agreement?.startDate || '');
  const [endDate, setEndDate] = useState(pipeline.agreement?.endDate || '');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (terms.length < 50) return flash('Agreement terms must be at least 50 characters.', 'error');
    setBusy(true);
    try { await api.setB2BAgreement(pipeline.id, { terms, startDate, endDate }); flash('Agreement sent for signature.'); onChange(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };
  if (pipeline.status !== 'accepted' && !pipeline.agreement) {
    return <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">Quotation must be accepted by the corporate before drafting an agreement. Current status: <strong>{pipeline.status}</strong>.</div>;
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {pipeline.agreement?.signedAt && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-start gap-1.5">
          <FilledIcon name="check" className="w-3.5 h-3.5 mt-px shrink-0" />
          <span>Signed by {pipeline.agreement.signedBy} on {new Date(pipeline.agreement.signedAt).toLocaleString()} (IP {pipeline.agreement.signedFromIp || 'unknown'}).</span>
        </div>
      )}
      <label className="block">
        <span className="block text-xs font-bold text-slate-700 uppercase tracking-widest mb-1.5">Terms (≥50 chars)</span>
        <textarea required value={terms} onChange={(e) => setTerms(e.target.value)} rows={10} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-mono" />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Start date"><input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-2.5" /></Field>
        <Field label="End date"><input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-2.5" /></Field>
      </div>
      <button type="submit" disabled={busy || pipeline.agreement?.signedAt} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50">{busy ? 'Sending…' : pipeline.agreement ? 'Re-send agreement' : 'Send agreement for signature'}</button>
    </form>
  );
}

function B2BScheduleForm({ pipeline, onChange, flash }) {
  const [form, setForm] = useState({ type: pipeline.serviceTypes?.[0] || 'annual_checkup', date: '', location: pipeline.locations?.[0] || '', providerId: '', mode: 'on_site', notes: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!form.date || !form.location) return flash('Date and location required.', 'error');
    setBusy(true);
    try { await api.scheduleB2BService(pipeline.id, form); flash('Service scheduled.'); onChange(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(false); }
  };
  const updateStatus = async (svcId, status) => {
    try { await api.updateB2BScheduledService(pipeline.id, svcId, { status }); flash(`Service marked ${status}.`); onChange(); }
    catch (e) { flash(e.message, 'error'); }
  };
  if (!['signed', 'scheduling', 'live', 'completed'].includes(pipeline.status)) {
    return <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">Agreement must be signed before scheduling services. Current status: <strong>{pipeline.status}</strong>.</div>;
  }
  return (
    <div className="space-y-5">
      {(pipeline.scheduledServices || []).length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">Scheduled so far</h4>
          {(pipeline.scheduledServices || []).map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-3 text-sm">
              <span className="font-bold text-slate-900">{s.type.replace(/_/g, ' ')}</span>
              <span className="text-slate-500">{s.date}</span>
              <span className="text-slate-500">{s.location}</span>
              <span className={`rounded-full text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 ${s.status === 'completed' ? 'bg-emerald-500/15 text-emerald-700' : s.status === 'in_progress' ? 'bg-primary-400/15 text-primary-500' : s.status === 'cancelled' ? 'bg-rose-500/15 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>{s.status.replace(/_/g, ' ')}</span>
              <div className="ml-auto flex gap-1">
                {s.status === 'scheduled' && <button onClick={() => updateStatus(s.id, 'in_progress')} className="text-xs font-bold rounded-full bg-sky-600 hover:bg-sky-700 text-white px-3 py-1">Start</button>}
                {s.status === 'in_progress' && <button onClick={() => updateStatus(s.id, 'completed')} className="text-xs font-bold rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1">Complete</button>}
                {s.status !== 'cancelled' && s.status !== 'completed' && <button onClick={() => updateStatus(s.id, 'cancelled')} className="text-xs font-bold rounded-full border border-rose-200 text-rose-700 hover:bg-rose-50 px-3 py-1">Cancel</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="rounded-2xl border border-primary-200 bg-primary-50/30 p-5 space-y-4">
        <h4 className="font-bold text-slate-900">Schedule a new service execution</h4>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Service type">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5">
              {['annual_checkup', 'pre_employment', 'wellness_program', 'mental_health', 'on_site_clinic', 'vaccination_drive', 'health_camp', 'insurance_partnership'].map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
            </select>
          </Field>
          <Field label="Date"><input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5" /></Field>
          <Field label="Location"><input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Whitefield HQ, Bangalore" className="w-full rounded-xl border border-slate-200 px-4 py-2.5" /></Field>
          <Field label="Mode">
            <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5">
              <option value="on_site">On-site</option>
              <option value="off_site">Off-site</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </Field>
          <Field label="Provider ID (optional)"><input value={form.providerId} onChange={(e) => setForm({ ...form, providerId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-2.5" placeholder="provider-..." /></Field>
          <Field label="Notes" wide><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full rounded-xl border border-slate-200 px-4 py-2.5" /></Field>
        </div>
        <button type="submit" disabled={busy} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50">{busy ? 'Scheduling…' : 'Schedule service'}</button>
      </form>
    </div>
  );
}

function B2BTimeline({ pipeline }) {
  const events = pipeline.timeline || [];
  return (
    <div className="space-y-3">
      {events.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-slate-500 text-sm">No events yet.</div>}
      {[...events].reverse().map((e, i) => (
        <div key={i} className="rounded-xl border border-slate-200 p-4 text-sm">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="font-bold text-slate-900">{e.label}</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500">{e.actor}</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500">{new Date(e.at).toLocaleString()}</span>
          </div>
          {e.note && <div className="mt-2 text-slate-600">{e.note}</div>}
        </div>
      ))}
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

// Live KPI tile used by the GMV & metrics dashboard. Renders an em-dash while
// loading rather than a fake number, so an admin can tell at a glance whether
// they're looking at real data or a stub.
function KpiTile({ label, value, foot }) {
  return (
    <div className="lift rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md ring-1 ring-slate-200/50 shadow-glass p-5">
      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">{label}</div>
      <div className="text-2xl font-bold tabular-nums text-slate-900"><AnimatedCounter value={value} duration={1.1} /></div>
      {foot && <div className="text-xs font-medium text-slate-500 mt-1">{foot}</div>}
    </div>
  );
}

const BOOKING_STATUS_STYLE = {
  pending:   { bg: 'bg-amber-50 text-amber-700 border-amber-200',       dot: 'bg-amber-500', label: 'New Booking' },
  confirmed: { bg: 'bg-primary-400/10 text-primary-500 border-primary-200',             dot: 'bg-primary-400',   label: 'Confirmed' },
  completed: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', label: 'Completed' },
  cancelled: { bg: 'bg-slate-50 text-slate-600 border-slate-200',       dot: 'bg-slate-400', label: 'Cancelled' },
  rejected:  { bg: 'bg-rose-50 text-rose-700 border-rose-200',          dot: 'bg-rose-500',  label: 'Cancelled' },
};

function BookingAlertPopup({ booking, onClose, onNavigateBookings }) {
  const status = booking.status || 'pending';
  const style = BOOKING_STATUS_STYLE[status] || BOOKING_STATUS_STYLE.pending;
  const patientName = booking.patient?.name || booking.userName || 'Patient';
  const providerName = booking.provider?.name || booking.providerName || '—';
  const serviceName = bookingServiceLabel(booking);
  const bookingDate = booking.date ? new Date(booking.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
  const bookingTime = booking.slot ? `${bookingDate} at ${booking.slot}` : bookingDate;
  const bookingId = booking.bookingId || booking.id || '—';
  const amount = booking.amount ? `₹${booking.amount.toLocaleString('en-IN')}` : null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-end p-6 pointer-events-none">
      <div
        className="pointer-events-auto w-[340px] rounded-3xl bg-white shadow-[0_20px_60px_rgba(0,0,0,0.18)] border border-slate-100 overflow-hidden"
        style={{ animation: 'slideInRight 0.35s cubic-bezier(0.34,1.56,0.64,1)' }}
      >
        {/* Coloured top bar */}
        <div className="h-1 w-full bg-gradient-to-r from-primary-500 to-violet-500" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div className="flex items-center gap-2.5">
            <span className={`h-2.5 w-2.5 rounded-full ${style.dot} animate-pulse`} />
            <span className="text-[11px] font-black uppercase tracking-widest text-slate-500">New Booking</span>
          </div>
          <button
            onClick={onClose}
            className="h-7 w-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-700 transition-colors text-base leading-none"
          >×</button>
        </div>

        {/* Patient + status */}
        <div className="px-5 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 leading-tight">{patientName}</h3>
              <p className="text-sm text-slate-500 mt-0.5 truncate max-w-[200px]">{serviceName}</p>
            </div>
            <span className={`mt-0.5 shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${style.bg}`}>
              {style.label}
            </span>
          </div>
        </div>

        {/* Details grid */}
        <div className="mx-5 mb-4 rounded-2xl bg-slate-50 border border-slate-100 divide-y divide-slate-100 overflow-hidden text-sm">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-slate-500">Provider</span>
            <span className="font-semibold text-slate-900 text-right max-w-[55%] truncate">{providerName}</span>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-slate-500">Booking time</span>
            <span className="font-semibold text-slate-900 text-right">{bookingTime}</span>
          </div>
          {amount && (
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Amount</span>
              <span className="font-bold text-emerald-700">{amount}</span>
            </div>
          )}
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-slate-500">Booking ID</span>
            <span className="font-mono text-[11px] font-bold text-slate-600 bg-slate-200 rounded px-1.5 py-0.5">{bookingId}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 pb-5 flex gap-2">
          <button
            onClick={() => { onNavigateBookings?.(); onClose(); }}
            className="flex-1 rounded-full bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold py-2.5 transition-colors"
          >
            View Booking
          </button>
          <button
            onClick={onClose}
            className="rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold px-4 py-2.5 transition-colors"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
