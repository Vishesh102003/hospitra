import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FilledIcon } from '../components/ui/FilledIcon';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const ADMIN_DATA = {
  gmvChart: [
    { time: '00:00', opd: 30, ipd: 20, diagnostics: 15, pharmacy: 10, er: 5 },
    { time: '02:00', opd: 25, ipd: 22, diagnostics: 12, pharmacy: 8, er: 4 },
    { time: '04:00', opd: 20, ipd: 25, diagnostics: 10, pharmacy: 6, er: 6 },
    { time: '06:00', opd: 40, ipd: 20, diagnostics: 20, pharmacy: 15, er: 8 },
    { time: '08:00', opd: 60, ipd: 25, diagnostics: 30, pharmacy: 25, er: 10 },
    { time: '10:00', opd: 80, ipd: 30, diagnostics: 40, pharmacy: 35, er: 12 },
    { time: '12:00', opd: 75, ipd: 28, diagnostics: 38, pharmacy: 30, er: 15 },
    { time: '14:00', opd: 65, ipd: 26, diagnostics: 35, pharmacy: 28, er: 10 },
    { time: '16:00', opd: 70, ipd: 25, diagnostics: 36, pharmacy: 32, er: 12 },
    { time: '18:00', opd: 85, ipd: 30, diagnostics: 45, pharmacy: 40, er: 14 },
    { time: '20:00', opd: 90, ipd: 32, diagnostics: 50, pharmacy: 45, er: 18 },
    { time: '22:00', opd: 50, ipd: 28, diagnostics: 25, pharmacy: 20, er: 12 },
    { time: 'Now', opd: 40, ipd: 25, diagnostics: 20, pharmacy: 15, er: 10 }
  ],
  verificationQueue: [
    { initials: 'SD', name: 'Sunshine Diagnostics', details: 'Lab · Mumbai · waiting 8h' },
    { initials: 'DR', name: 'Dr. Rohit Bhargava', details: 'Cardiologist · Pune · waiting 1d' },
    { initials: 'CC', name: 'City Care Hospital', details: 'Hospital · Hyderabad · waiting 2d' },
    { initials: 'MP', name: 'MediQuick Pharmacy', details: 'Pharmacy chain - 14 stores · waiting 3d' }
  ],
  liveActivity: [
    { city: 'Bangalore', bookings: '3,142', providers: '1,824', gmv: '₹1.24Cr', erEta: '6.8 min', status: 'Healthy', statusColor: 'bg-emerald-100 text-emerald-700' },
    { city: 'Mumbai', bookings: '2,584', providers: '1,648', gmv: '₹1.04Cr', erEta: '8.2 min', status: 'Healthy', statusColor: 'bg-emerald-100 text-emerald-700' },
    { city: 'Delhi NCR', bookings: '2,184', providers: '1,498', gmv: '₹0.94Cr', erEta: '9.1 min', status: 'Watch', statusColor: 'bg-amber-100 text-amber-700' },
    { city: 'Hyderabad', bookings: '1,486', providers: '984', gmv: '₹0.82Cr', erEta: '7.4 min', status: 'Healthy', statusColor: 'bg-emerald-100 text-emerald-700' },
    { city: 'Chennai', bookings: '1,242', providers: '812', gmv: '₹0.48Cr', erEta: '10.2 min', status: 'Watch', statusColor: 'bg-amber-100 text-amber-700' },
    { city: 'Pune', bookings: '984', providers: '614', gmv: '₹0.28Cr', erEta: '8.0 min', status: 'Healthy', statusColor: 'bg-emerald-100 text-emerald-700' },
    { city: 'Kolkata', bookings: '486', providers: '414', gmv: '₹0.18Cr', erEta: '12.4 min', status: 'Issue - ER capacity', statusColor: 'bg-rose-100 text-rose-700' }
  ],
  alerts: [
    { type: 'danger', title: 'ER ETA breach · Kolkata', details: 'Average 12.4 min — runbook 8 min · 23 min ago' },
    { type: 'danger', title: 'Refund spike · Sunshine Diagnostics', details: 'Refund rate 8.4% (30d) · 1h ago' },
    { type: 'warning', title: 'DPDP access request · IT Mumbai', details: 'Citizen requested data export · 3h ago' },
    { type: 'warning', title: 'Review takedown request', details: 'Manipal — alleges defamation · 6h ago' },
    { type: 'success', title: 'Payout delay - Razorpay', details: 'Resolved · 4 providers affected · 12h ago' }
  ]
};

const SIDEBAR_MENU = [
  { section: 'Operations', items: [
    { label: 'Verification', icon: 'shield-check', badge: '14' },
    { label: 'Users', icon: 'users' },
    { label: 'Providers', icon: 'building' },
    { label: 'Payments', icon: 'credit-card' },
    { label: 'GMV & metrics', icon: 'chart-bar', active: true },
  ]},
  { section: 'Trust & safety', items: [
    { label: 'Disputes', icon: 'exclamation-circle', badge: '5' },
    { label: 'Reviews queue', icon: 'star' },
    { label: 'DPDP audit log', icon: 'document-text' },
  ]},
  { section: 'Platform', items: [
    { label: 'Content', icon: 'document' },
    { label: 'Configs', icon: 'cog' },
  ]}
];

export default function AdminDashboard() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState('GMV & metrics');
  const [timeFilter, setTimeFilter] = useState('24h');
  const [openDisputeCount, setOpenDisputeCount] = useState(0);

  useEffect(() => {
    if (isLoading) return;
    if (!user) return navigate('/login?redirect=/admin-dashboard');
    if (user.role !== 'admin') return navigate('/');
    api.getAdminDisputes().then((d) => setOpenDisputeCount(d.filter((x) => x.status === 'open' || x.status === 'in_review').length)).catch(() => {});
  }, [user, isLoading, navigate]);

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
                  const liveBadge = item.label === 'Disputes' ? (openDisputeCount || null) : item.badge;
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
         activeItem === 'Content' ? <AdminContentPanel /> :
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

          {/* Top Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">GMV</div>
              <div className="text-2xl font-bold text-slate-900">₹4.82Cr</div>
              <div className="text-xs font-bold text-emerald-600 mt-1">↑ 18%</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Bookings</div>
              <div className="text-2xl font-bold text-slate-900">12,486</div>
              <div className="text-xs font-bold text-emerald-600 mt-1">↑ 14%</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">New users</div>
              <div className="text-2xl font-bold text-slate-900">8,142</div>
              <div className="text-xs font-bold text-emerald-600 mt-1">↑ 22%</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Active providers</div>
              <div className="text-2xl font-bold text-slate-900">6,284</div>
              <div className="text-xs font-bold text-emerald-600 mt-1">↑ 4%</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">ER dispatches</div>
              <div className="text-2xl font-bold text-slate-900">342</div>
              <div className="text-xs font-medium text-slate-500 mt-1">Avg 7.2 min</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Refund rate</div>
              <div className="text-2xl font-bold text-slate-900">1.4%</div>
              <div className="text-xs font-bold text-emerald-600 mt-1">↓ 0.3pp</div>
            </div>
          </div>

          <div className="grid lg:grid-cols-[1fr_400px] gap-6">
            <div className="space-y-6">
              {/* Chart */}
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="font-serif text-xl font-bold text-slate-900">GMV by category · 24h</h2>
                  <div className="flex gap-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    <span className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-primary-600"></div> OPD</span>
                    <span className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-slate-900"></div> IPD</span>
                    <span className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-emerald-600"></div> Diagnostics</span>
                    <span className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-amber-500"></div> Pharmacy</span>
                    <span className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-rose-600"></div> ER</span>
                  </div>
                </div>

                {/* Mock Bar Chart */}
                <div className="h-64 flex items-end justify-between gap-1 mt-4">
                  {ADMIN_DATA.gmvChart.map((col, i) => {
                    const total = col.opd + col.ipd + col.diagnostics + col.pharmacy + col.er;
                    const max = 220; // assumed max total for scaling
                    const scale = 240 / max; // 240px is max height approx
                    return (
                      <div key={i} className="flex-1 flex flex-col justify-end items-center group relative">
                        <div className="w-full flex flex-col justify-end transition-opacity hover:opacity-80" style={{ height: `${total * scale}px` }}>
                          <div className="w-full bg-rose-600 rounded-t-sm" style={{ height: `${col.er * scale}px` }}></div>
                          <div className="w-full bg-amber-500" style={{ height: `${col.pharmacy * scale}px` }}></div>
                          <div className="w-full bg-emerald-600" style={{ height: `${col.diagnostics * scale}px` }}></div>
                          <div className="w-full bg-slate-900" style={{ height: `${col.ipd * scale}px` }}></div>
                          <div className="w-full bg-primary-600 rounded-b-sm" style={{ height: `${col.opd * scale}px` }}></div>
                        </div>
                        {/* Time labels (show fewer to prevent crowding) */}
                        {i % 3 === 0 && <div className="absolute -bottom-6 text-[10px] font-bold text-slate-400">{col.time}</div>}
                      </div>
                    )
                  })}
                </div>
                <div className="mt-6 border-t border-slate-100"></div>
              </div>

              {/* Live Activity Table */}
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
                <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Live activity by city</h2>
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[10px] font-bold uppercase tracking-widest text-slate-500 border-b border-slate-100">
                      <th className="pb-3 pr-4">City</th>
                      <th className="pb-3 px-4">Bookings (24h)</th>
                      <th className="pb-3 px-4">Providers</th>
                      <th className="pb-3 px-4">GMV</th>
                      <th className="pb-3 px-4">ER Avg ETA</th>
                      <th className="pb-3 pl-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ADMIN_DATA.liveActivity.map((row, i) => (
                      <tr key={i} className="text-sm">
                        <td className="py-4 pr-4 font-bold text-slate-900">{row.city}</td>
                        <td className="py-4 px-4 text-slate-600">{row.bookings}</td>
                        <td className="py-4 px-4 text-slate-600">{row.providers}</td>
                        <td className="py-4 px-4 font-bold text-slate-900">{row.gmv}</td>
                        <td className="py-4 px-4 text-slate-600">{row.erEta}</td>
                        <td className="py-4 pl-4 text-right">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${row.statusColor}`}>
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-6">
              {/* Verification Queue */}
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="font-serif text-xl font-bold text-slate-900">Verification queue</h2>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">14 awaiting</span>
                </div>
                <div className="space-y-4">
                  {ADMIN_DATA.verificationQueue.map((item, i) => (
                    <div key={i} className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                          {item.initials}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{item.name}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{item.details}</div>
                        </div>
                      </div>
                      <button className="shrink-0 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50">
                        Review
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Alerts & Disputes */}
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-serif text-xl font-bold text-slate-900 mb-6">Alerts & disputes</h2>
                <div className="space-y-4">
                  {ADMIN_DATA.alerts.map((alert, i) => (
                    <div key={i} className="flex gap-4 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        alert.type === 'danger' ? 'bg-rose-100 text-rose-600' :
                        alert.type === 'warning' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'
                      }`}>
                        <FilledIcon name={alert.type === 'danger' ? 'exclamation-circle' : alert.type === 'warning' ? 'star' : 'check'} className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{alert.title}</div>
                        <div className="text-[11px] text-slate-500 mt-1">{alert.details}</div>
                      </div>
                    </div>
                  ))}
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
  const [busy, setBusy] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [toast, setToast] = useState(null);

  const flash = (m, k = 'success') => { setToast({ msg: m, kind: k }); setTimeout(() => setToast(null), 2500); };
  const load = () => api.getAdminDashboard().then((d) => setProviders(d.providers || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const updateStatus = async (id, status) => {
    setBusy(id);
    try { await api.updateProviderStatus(id, status); flash(`Provider ${status}`); load(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const filtered = providers.filter((p) => filter === 'all' || p.status === filter);
  const counts = { pending: providers.filter((p) => p.status === 'pending').length, verified: providers.filter((p) => p.status === 'verified').length, suspended: providers.filter((p) => p.status === 'suspended').length };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {toast && <div className={`fixed top-6 right-6 z-50 rounded-full px-5 py-2.5 text-sm font-semibold shadow-lg ${toast.kind === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}>{toast.msg}</div>}
      <AdminPanelHeader eyebrow="Trust & safety" title="Provider verification" subtitle="Review credentials, registrations, and compliance before letting a provider go live." />

      <div className="grid grid-cols-3 gap-4">
        {[['pending', 'Pending', 'amber'], ['verified', 'Verified', 'emerald'], ['suspended', 'Suspended', 'rose']].map(([s, label, tone]) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-2xl border p-5 text-left transition-colors ${filter === s ? 'border-primary-500 bg-primary-50' : 'border-slate-200 bg-white hover:border-primary-200'}`}>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</div>
            <div className={`text-3xl font-bold mt-1 text-${tone}-700`}>{counts[s] || 0}</div>
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        {['pending', 'verified', 'suspended', 'all'].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase ${filter === s ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600'}`}>{s}</button>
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
                <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${p.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : p.status === 'pending' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}`}>{p.status}</span>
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
  );
}

function AdminUsersPanel() {
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState('all');
  useEffect(() => { api.getAdminDashboard().then((d) => setUsers(d.users || [])).catch(() => {}); }, []);
  const filtered = users.filter((u) => filter === 'all' || u.role === filter);
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <AdminPanelHeader eyebrow="Operations" title="Users" subtitle={`${users.length} accounts on the platform.`} />
      <div className="flex gap-2">
        {['all', 'patient', 'provider', 'corporate', 'admin'].map((r) => (
          <button key={r} onClick={() => setFilter(r)} className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase ${filter === r ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600'}`}>{r}</button>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Created</th></tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3 text-slate-600">{u.phone}</td>
                <td className="px-4 py-3"><span className="rounded-full text-[10px] uppercase font-bold px-2 py-0.5 bg-primary-50 text-primary-800">{u.role}</span></td>
                <td className="px-4 py-3 text-slate-500">{u.createdAt?.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AdminProvidersPanel() {
  const [providers, setProviders] = useState([]);
  useEffect(() => { api.getAdminDashboard().then((d) => setProviders(d.providers || [])).catch(() => {}); }, []);
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <AdminPanelHeader eyebrow="Operations" title="Providers" subtitle={`${providers.length} listed providers.`} />
      <div className="grid gap-4 md:grid-cols-2">
        {providers.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{p.location} · {p.type}</p>
              </div>
              <span className={`rounded-full text-[10px] uppercase font-bold px-2 py-0.5 ${p.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{p.status}</span>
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
  const load = () => api.getAdminReviews().then((d) => setReviews((d || []).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')))).catch(() => {});
  useEffect(() => { load(); }, []);

  const hide = async (id) => {
    const reason = window.prompt('Reason for hiding (optional):', '');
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
    if (!window.confirm('Permanently delete this review?')) return;
    setBusy(id);
    try { await api.deleteReview(id); flash('Review deleted'); load(); }
    catch (e) { flash(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const filtered = reviews.filter((r) => filter === 'all' || (filter === 'visible' && !r.hidden) || (filter === 'hidden' && r.hidden));
  const counts = { all: reviews.length, visible: reviews.filter((r) => !r.hidden).length, hidden: reviews.filter((r) => r.hidden).length };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {toast && <div className={`fixed top-6 right-6 z-50 rounded-full px-5 py-2.5 text-sm font-semibold shadow-lg ${toast.kind === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}>{toast.msg}</div>}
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
      {toast && <div className={`fixed top-6 right-6 z-50 rounded-full px-5 py-2.5 text-sm font-semibold shadow-lg ${toast.kind === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}>{toast.msg}</div>}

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
