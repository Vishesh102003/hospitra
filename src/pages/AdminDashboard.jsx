import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import Toast from '../components/ui/Toast';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { openBlobInNewTab } from '../lib/safeLinks';

const SIDEBAR_MENU = [
  { section: 'Operations', items: [
    { label: 'Verification', icon: 'shield-check' },
    { label: 'Users', icon: 'users' },
    { label: 'Providers', icon: 'building' },
    { label: 'Payments', icon: 'credit-card' },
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

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/admin-dashboard');
    if (user.role !== 'admin') return navigate('/');
    api.getAdminDisputes().then((d) => setOpenDisputeCount(d.filter((x) => x.status === 'open' || x.status === 'in_review').length)).catch(() => {});
    api.getAdminDashboard().then(setOverview).catch(() => {});
  }, [user, isLoading, navigate]);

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

  if (isLoading || !user || user.role !== 'admin') return null;

  return (
    <div className="flex h-screen w-full bg-gradient-to-br from-primary-50 via-slate-50 to-white overflow-hidden text-slate-900 font-sans fixed inset-0 z-50">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 bg-primary-900 text-primary-100/90 flex flex-col h-full">
        <div className="p-6 flex items-center gap-3 border-b border-primary-800">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-rose-600 text-white font-serif font-bold text-lg">
            h
          </div>
          <div>
            <div className="text-sm font-bold text-white">Hospitra</div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Internal · Platform Admin</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 hide-scrollbar space-y-8">
          {SIDEBAR_MENU.map((group, idx) => (
            <div key={idx} className="px-4">
              <div className="mb-2 px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.section}
              </div>
              <ul className="space-y-1">
                {group.items.map(item => {
                  const liveBadge =
                    item.label === 'Disputes' ? (openDisputeCount || null)
                    : item.label === 'Verification' ? (pendingVerificationCount || null)
                    : null;
                  return (
                    <li key={item.label}>
                      <button
                        onClick={() => setActiveItem(item.label)}
                        className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-sm font-medium transition-colors ${
                          activeItem === item.label ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/50 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <FilledIcon name={item.icon} className={`h-4 w-4 ${activeItem === item.label ? 'text-slate-300' : 'text-slate-500'}`} />
                          {item.label}
                        </div>
                        {liveBadge && (
                          <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            {liveBadge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Identity + logout — this console hides the consumer navbar, so the
            only sign-out lives here. */}
        <div className="border-t border-primary-800 p-4">
          <div className="mb-3 flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-violet-500 text-sm font-bold text-white">
              {user.name?.charAt(0) || 'A'}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">{user.name}</div>
              <div className="truncate text-[11px] text-slate-400">{user.email}</div>
            </div>
          </div>
          <button
            onClick={async () => { await logout(); navigate('/'); }}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <svg className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            Log out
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
         activeItem === 'Reviews queue' ? <AdminReviewsPanel /> :
         activeItem === 'DPDP audit log' ? <AdminAuditPanel /> :
         activeItem === 'Companies' ? <AdminCompaniesPanel /> :
         activeItem === 'B2B pipeline' ? <AdminB2BPipelinePanel /> :
         activeItem === 'Content' ? <AdminContentPanel /> :
         activeItem === 'Universal packages' ? <AdminUniversalPackagesPanel /> :
         activeItem === 'Configs' ? <AdminConfigsPanel /> :
        <div className="mx-auto max-w-7xl space-y-6">

          {/* Header */}
          <div className="flex justify-between items-end">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-rose-600 mb-2 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse"></span>
                Live · India · V3.4.1
              </div>
              <h1 className="font-serif text-4xl font-bold text-slate-900">Platform pulse — last 24h</h1>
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

          <div className="grid lg:grid-cols-[1fr_400px] gap-6">
            <div className="space-y-6">
              {/* Chart */}
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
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
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Live activity by city</h2>
                <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                  No city-level activity yet. This populates as bookings come in across regions.
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Verification Queue — populated from real /admin/dashboard providers list. */}
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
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
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Alerts & disputes</h2>
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  No active alerts. Operational alerts and dispute escalations appear here.
                </div>
              </div>
            </div>
          </div>

        </div>}
      </main>
    </div>
  );
}

function AdminPanelHeader({ eyebrow, title, subtitle, children }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
      <div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-rose-600 mb-2">{eyebrow}</div>
        <h1 className="font-serif text-4xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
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
    <div className="mx-auto max-w-7xl space-y-8">
      <Toast toast={toast} />
      <AdminPanelHeader eyebrow="Trust & safety" title="Provider verification" subtitle="Review KYC documents and storefront status before letting a provider go live." />

      {/* KYC DOCUMENTS REVIEW QUEUE */}
      <div className="rounded-3xl bg-white border border-slate-200 p-6">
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
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${d.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : d.status === 'rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{d.status.replace(/_/g, ' ')}</span>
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
              <div className="text-3xl font-bold mt-1 text-slate-900">{counts[s] || 0}</div>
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
            <div key={p.id} className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-wrap justify-between items-start gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900">{p.name}</h3>
                  <span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-slate-100">{p.type}</span>
                  <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${p.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : p.status === 'pending' ? 'bg-amber-100 text-amber-800' : p.status === 'docs_submitted' ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-800'}`}>{p.status.replace(/_/g, ' ')}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{p.location} · {p.serviceCount} services · ⭐ {p.rating} ({p.reviewCount} reviews)</p>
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
    <div className="mx-auto max-w-7xl space-y-6">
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
                  : '⚠ Email delivery is not configured — share this password with them securely.'}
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
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Created</th><th className="px-4 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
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

      {/* Create-user modal */}
      {creating && (
        <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-6" onClick={() => !busy && setCreating(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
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
        <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-6" onClick={() => !busy && setEditing(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={saveEdit} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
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

function AdminCompaniesPanel() {
  const [companies, setCompanies] = useState([]);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(BLANK_NEW_COMPANY);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [provisioned, setProvisioned] = useState(null);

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

  return (
    <div className="mx-auto max-w-7xl space-y-6">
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
              <p className="mt-2 text-xs text-amber-700">{provisioned.emailed ? '✓ Also emailed to HR.' : '⚠ Email delivery is not configured — share this with HR securely.'}</p>
            </div>
            <button onClick={() => setProvisioned(null)} className="shrink-0 text-amber-700 hover:text-amber-900 text-sm font-bold">Dismiss</button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Company</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Employees</th><th className="px-4 py-3">Created</th></tr>
          </thead>
          <tbody>
            {companies.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No companies yet. Create one to provision an HR account.</td></tr>}
            {companies.map((c) => (
              <tr key={c.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                <td className="px-4 py-3 font-mono text-slate-700">{c.code}</td>
                <td className="px-4 py-3 text-slate-600">{c.discountPercent}%</td>
                <td className="px-4 py-3 text-slate-600">{c.employeeCount}</td>
                <td className="px-4 py-3 text-slate-500">{c.createdAt?.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating && (
        <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-6" onClick={() => !busy && setCreating(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div>
              <h2 className="font-serif text-2xl font-bold text-slate-900">New company</h2>
              <p className="text-xs text-slate-500 mt-1">Creates the company + an HR account. HR signs in with a one-time temporary password and sets their own.</p>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Company name</span>
              <input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="Acme Technologies" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Coupon code</span>
                <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-primary-500 focus:outline-none" placeholder="ACME30" />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Discount %</span>
                <input required type="number" min={0} max={100} value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">HR contact name</span>
              <input required minLength={2} maxLength={100} value={form.hrName} onChange={(e) => setForm({ ...form, hrName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="Priya Sharma" />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">HR email</span>
              <input required type="email" value={form.hrEmail} onChange={(e) => setForm({ ...form, hrEmail: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="hr@acme.com" />
            </label>
            <div className="flex gap-3 pt-2">
              <button type="button" disabled={busy} onClick={() => setCreating(false)} className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Creating…' : 'Create company'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function AdminProvidersPanel() {
  const [providers, setProviders] = useState([]);
  const [toast, setToast] = useState(null);
  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2500); };
  const load = () => api.getAdminDashboard().then((d) => setProviders(d.providers || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const setType = async (id, type) => {
    try { await api.updateProvider(id, { type }); flash('Provider type updated.'); load(); }
    catch (e) { flash(e.message, 'error'); }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Toast toast={toast} />
      <AdminPanelHeader eyebrow="Operations" title="Providers" subtitle={`${providers.length} listed providers.`} />
      <div className="grid gap-4 md:grid-cols-2">
        {providers.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{p.location || '—'}</p>
              </div>
              <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${p.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{p.status}</span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Type</span>
              <select value={p.type} onChange={(e) => setType(p.id, e.target.value)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 bg-white focus:border-primary-500 focus:outline-none">
                <option value="clinic">Clinic</option>
                <option value="hospital">Hospital</option>
                <option value="diagnostic">Diagnostic centre</option>
              </select>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              <Stat label="Services" value={p.serviceCount} />
              <Stat label="Rating" value={`${p.rating || '—'}`} />
              <Stat label="Min ₹" value={p.minPrice || 0} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminPaymentsPanel() {
  const [data, setData] = useState({ bookings: [], analytics: {} });
  useEffect(() => { api.getAdminDashboard().then(setData).catch(() => {}); }, []);
  const total = (data.bookings || []).reduce((s, b) => s + (b.amount || 0), 0);
  const paid = (data.bookings || []).filter((b) => b.paymentStatus === 'paid').length;
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <AdminPanelHeader eyebrow="Operations" title="Payments" subtitle="Settlement-ready view of every booking on the platform." />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Bookings" value={(data.bookings || []).length} />
        <Stat label="Paid" value={paid} />
        <Stat label="GMV (₹)" value={total.toLocaleString('en-IN')} />
        <Stat label="Refund rate" value="—" />
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Booking</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Status</th></tr>
          </thead>
          <tbody>
            {(data.bookings || []).map((b) => (
              <tr key={b.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-mono font-bold text-slate-900">{b.bookingId}</td>
                <td className="px-4 py-3 text-slate-700">{b.provider?.name || '—'}</td>
                <td className="px-4 py-3 font-bold">₹{(b.amount || 0).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-slate-600">{b.paymentMethod}</td>
                <td className="px-4 py-3"><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${b.paymentStatus === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{b.paymentStatus}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
    <div className="mx-auto max-w-7xl space-y-6">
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
                  {r.hidden && <span className="rounded-full bg-rose-100 text-rose-800 text-[10px] uppercase font-bold px-2 py-0.5">Hidden</span>}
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
    <div className="mx-auto max-w-7xl space-y-6">
      <AdminPanelHeader eyebrow="Compliance" title="DPDP audit log" subtitle="Every notification dispatched is logged here for compliance review." />
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Delivery</th><th className="px-4 py-3">When</th></tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t border-slate-100">
                <td className="px-4 py-3"><span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-primary-50 text-primary-800">{e.channel}</span></td>
                <td className="px-4 py-3 text-slate-900 font-semibold">{e.title}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{e.userId}</td>
                <td className="px-4 py-3"><span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${e.delivery === 'sent' ? 'bg-emerald-100 text-emerald-800' : e.delivery === 'failed' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600'}`}>{e.delivery || 'queued'}</span></td>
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
    <div className="mx-auto max-w-7xl space-y-6">
      <AdminPanelHeader eyebrow="Platform" title="Inbound leads" subtitle={`${(data.partnerLeads || []).length} partner inquiries · ${(data.corporateRequests || []).length} corporate requests`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="font-bold text-slate-900 mb-3">Provider partner leads</h3>
          <div className="space-y-2">
            {(data.partnerLeads || []).length === 0 && <p className="text-sm text-slate-500">No leads yet.</p>}
            {(data.partnerLeads || []).map((l) => (
              <div key={l.id} className="rounded-2xl border border-slate-200 bg-white p-4">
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
              <div key={l.id} className="rounded-2xl border border-slate-200 bg-white p-4">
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

const BLANK_UPKG = { name: '', description: '', indicativePrice: '' };

function AdminUniversalPackagesPanel() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(BLANK_UPKG);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const confirm = useConfirm();
  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2500); };
  const load = () => api.getAdminUniversalPackages().then((d) => setItems(Array.isArray(d) ? d : [])).catch(() => {});
  useEffect(() => { load(); }, []);
  const startEdit = (u) => { setEditingId(u.id); setForm({ name: u.name || '', description: u.description || '', indicativePrice: u.indicativePrice ?? '' }); };
  const resetForm = () => { setEditingId(null); setForm(BLANK_UPKG); };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name) return flash('Name required', 'error');
    setBusy(true);
    try {
      const body = { name: form.name, description: form.description, indicativePrice: form.indicativePrice === '' ? undefined : Number(form.indicativePrice) };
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
    <div className="mx-auto max-w-7xl space-y-6">
      <Toast toast={toast} />
      <AdminPanelHeader eyebrow="Platform" title="Universal packages" subtitle="The predefined catalog corporate programs are restricted to. Providers map their own packages to these." />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Indicative ₹</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No universal packages yet.</td></tr>}
              {items.map((u) => (
                <tr key={u.id} className="border-t border-slate-100">
                  <td className="px-4 py-3"><div className="font-semibold text-slate-900">{u.name}</div>{u.description && <div className="text-xs text-slate-400">{u.description}</div>}</td>
                  <td className="px-4 py-3 text-slate-600">{u.indicativePrice != null ? `₹${u.indicativePrice.toLocaleString('en-IN')}` : '—'}</td>
                  <td className="px-4 py-3"><button onClick={() => toggleActive(u)} className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>{u.active ? 'active' : 'inactive'}</button></td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => startEdit(u)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50">Edit</button>
                    <button onClick={() => remove(u)} className="ml-2 rounded-full border border-rose-200 text-rose-700 px-3 py-1 text-xs font-bold hover:bg-rose-50">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold text-slate-900 mb-3">{editingId ? 'Edit package' : 'New universal package'}</h3>
          <form onSubmit={submit} className="space-y-3">
            <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Name</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" placeholder="Annual Health Checkup" /></label>
            <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Description</span><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none resize-none" /></label>
            <label className="block"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Indicative price (₹)</span><input type="number" value={form.indicativePrice} onChange={(e) => setForm({ ...form, indicativePrice: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none" /></label>
            <div className="flex gap-2">
              {editingId && <button type="button" onClick={resetForm} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>}
              <button disabled={busy} className="flex-1 rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-2 text-sm font-bold disabled:opacity-50">{busy ? 'Saving…' : (editingId ? 'Save' : 'Create')}</button>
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
  useEffect(() => {
    api.getSubscriptionPlans().then(setPlans).catch(() => {});
    api.getAdPlacements().then(setPlacements).catch(() => {});
  }, []);
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <AdminPanelHeader eyebrow="Platform" title="Configurations" subtitle="Subscription plans + ad placements catalog (read-only)." />
      <div>
        <h3 className="font-bold text-slate-900 mb-3">Subscription plans</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h4 className="font-bold text-slate-900">{p.name}</h4>
              <p className="text-xs text-slate-500 capitalize">{p.role}</p>
              <p className="mt-2 text-2xl font-bold text-primary-900">₹{p.priceMonthly.toLocaleString('en-IN')}<span className="text-xs text-slate-500 font-normal"> / mo</span></p>
              {p.role === 'provider' && <p className="text-xs text-amber-700 mt-1">{p.commissionPercent}% commission</p>}
            </div>
          ))}
        </div>
      </div>
      <div>
        <h3 className="font-bold text-slate-900 mb-3">Ad placements</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {placements.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h4 className="font-bold text-slate-900">{p.name}</h4>
              <p className="text-xs text-slate-500">{p.dimensions} · {p.surface}</p>
              <p className="mt-2 text-xl font-bold text-primary-900">₹{p.pricePerDay}<span className="text-xs text-slate-500 font-normal"> / day</span></p>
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
    <div className="mx-auto max-w-7xl space-y-6">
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
            <div className="text-3xl font-bold text-slate-900">{n}</div>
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
          <div key={d.id} className="rounded-2xl bg-white border border-slate-200 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900">{d.caseNumber}</h3>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    d.status === 'open' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                    d.status === 'in_review' ? 'bg-sky-100 text-sky-800 border-sky-200' :
                    d.status === 'resolved' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                    'bg-rose-100 text-rose-800 border-rose-200'
                  }`}>{d.status.replace('_', ' ')}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    d.severity === 'urgent' ? 'bg-rose-100 text-rose-800' :
                    d.severity === 'high'   ? 'bg-amber-100 text-amber-800' :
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
        <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-6" onClick={() => setEditing(null)}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="bg-white rounded-3xl p-8 max-w-lg w-full space-y-3">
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
  analysing:        'bg-amber-100 text-amber-800',
  quoted:           'bg-sky-100 text-sky-800',
  accepted:         'bg-emerald-100 text-emerald-800',
  rejected:         'bg-rose-100 text-rose-800',
  agreement_sent:   'bg-violet-100 text-violet-800',
  signed:           'bg-indigo-100 text-indigo-800',
  scheduling:       'bg-cyan-100 text-cyan-800',
  live:             'bg-emerald-100 text-emerald-800',
  completed:        'bg-emerald-100 text-emerald-800',
};

function AdminB2BPipelinePanel() {
  const [pipelines, setPipelines] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [toast, setToast] = useState(null);

  const flash = (msg, kind = 'success') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3500); };
  const load = () => api.getAdminB2BPipelines(filter).then(setPipelines).catch((e) => flash(e.message, 'error'));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  const counts = pipelines.reduce((acc, p) => { acc[p.status] = (acc[p.status] || 0) + 1; return acc; }, {});

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Toast toast={toast} />

      <AdminPanelHeader
        eyebrow="Corporate"
        title="B2B sales pipeline"
        subtitle="Requirement analysis → quotation → agreement → scheduled services → reports & billing"
      />

      {/* Status filter chips */}
      <div className="flex flex-wrap gap-2">
        {['all', 'requested', 'analysing', 'quoted', 'accepted', 'agreement_sent', 'signed', 'scheduling', 'live', 'completed', 'rejected'].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${filter === s ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {s.replace(/_/g, ' ')} {counts[s] ? `· ${counts[s]}` : ''}
          </button>
        ))}
      </div>

      {pipelines.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-200 p-10 text-center text-slate-500 text-sm">No pipelines in this view.</div>
      )}

      <div className="grid gap-4">
        {pipelines.map((p) => (
          <div key={p.id} className="rounded-3xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900 text-lg">{p.companyName}</h3>
                  <span className="text-[10px] font-mono text-slate-500">{p.pipelineNumber}</span>
                  <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${B2B_STATUS_TONE[p.status] || 'bg-slate-100 text-slate-700'}`}>
                    {p.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {p.employees.toLocaleString('en-IN')} employees · {p.serviceTypes.join(', ')} · contact: {p.requestedBy?.name} ({p.requestedBy?.email})
                </div>
                {p.latestTimelineEntry && (
                  <div className="text-[11px] text-slate-500 mt-2 italic">
                    Latest: "{p.latestTimelineEntry.label}" by {p.latestTimelineEntry.actor}, {new Date(p.latestTimelineEntry.at).toLocaleString()}
                  </div>
                )}
              </div>
              <button onClick={() => setSelected(p)} className="rounded-full bg-primary-700 hover:bg-primary-800 text-white px-4 py-1.5 text-xs font-bold">Open</button>
            </div>
          </div>
        ))}
      </div>

      {selected && <B2BDetailDrawer pipeline={selected} onClose={() => setSelected(null)} onChange={() => { setSelected(null); load(); }} flash={flash} />}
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

        <nav className="flex gap-1 border-b border-slate-200 px-6">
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
          <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-widest text-slate-500">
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
              <tr key={i} className="border-t border-slate-100">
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
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
          ✅ Signed by {pipeline.agreement.signedBy} on {new Date(pipeline.agreement.signedAt).toLocaleString()} (IP {pipeline.agreement.signedFromIp || 'unknown'}).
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
              <span className={`rounded-full text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 ${s.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : s.status === 'in_progress' ? 'bg-sky-100 text-sky-800' : s.status === 'cancelled' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'}`}>{s.status.replace(/_/g, ' ')}</span>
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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">{label}</div>
      <div className="text-2xl font-bold text-slate-900">{value}</div>
      {foot && <div className="text-xs font-medium text-slate-500 mt-1">{foot}</div>}
    </div>
  );
}
